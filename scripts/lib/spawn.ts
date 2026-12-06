import { spawnSync } from 'node:child_process'

export function runCommand(
  command: string,
  args: readonly string[],
  options: { cwd?: string } = {},
): number {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: options.cwd })
  if (result.error) {
    console.error(`エラー: ${command} を起動できませんでした (${result.error.message})`)
    return 1
  }
  return result.status ?? 1
}
