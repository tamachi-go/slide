import { spawn, spawnSync, type ChildProcess } from 'node:child_process'

export function runCommand(command: string, args: readonly string[]): number {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) {
    console.error(`エラー: ${command} を起動できませんでした (${result.error.message})`)
    return 1
  }
  return result.status ?? 1
}

export interface RunningCommand {
  // 終了コード。シグナルで終わったときや起動できなかったときは 1
  done: Promise<number>
  kill(signal: NodeJS.Signals): void
}

// 親と同じプロセスグループで起動する（端末の Ctrl+C は子にも届き、pnpm は自分が終わるときに子を片付ける）。
// 親だけにシグナルが送られたときは kill で転送する
export function startCommand(
  command: string,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): RunningCommand {
  const child: ChildProcess = spawn(command, args, {
    stdio: 'inherit',
    cwd: options.cwd,
    env: options.env,
  })
  const done = new Promise<number>(resolve => {
    child.once('error', error => {
      console.error(`エラー: ${command} を起動できませんでした (${error.message})`)
      resolve(1)
    })
    child.once('exit', code => resolve(code ?? 1))
  })
  return {
    done,
    kill(signal) {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal)
    },
  }
}
