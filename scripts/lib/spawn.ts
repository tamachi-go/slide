import { spawnSync } from 'node:child_process'

export function runCommand(command: string, args: readonly string[]): number {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) {
    console.error(`エラー: ${command} を起動できませんでした (${result.error.message})`)
    return 1
  }
  return result.status ?? 1
}
