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
  child: ChildProcess
  // 終了コード。シグナルで終わったときや起動できなかったときは 1
  done: Promise<number>
  // 子とその子孫（pnpm から起動された vite など）にシグナルを送る
  kill(signal: NodeJS.Signals): void
}

// 別のプロセスグループで起動する。端末の Ctrl+C は親にだけ届くので、親が kill で転送する
export function startCommand(
  command: string,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): RunningCommand {
  const child = spawn(command, args, {
    stdio: 'inherit',
    cwd: options.cwd,
    env: options.env,
    detached: true,
  })
  const done = new Promise<number>(resolve => {
    child.once('error', error => {
      console.error(`エラー: ${command} を起動できませんでした (${error.message})`)
      resolve(1)
    })
    child.once('exit', code => resolve(code ?? 1))
  })
  return {
    child,
    done,
    kill(signal) {
      if (child.pid === undefined || child.exitCode !== null) return
      try {
        process.kill(-child.pid, signal)
      } catch {
        // すでに終わっている
      }
    },
  }
}
