// `pnpm run <script> -- <引数>` だと `--` がそのまま渡ってくるので、位置引数から外す
export function requireArgs(count: number, usage: readonly string[]): string[] {
  const args = process.argv.slice(2).filter(arg => arg !== '--')

  if (args.length < count || args.slice(0, count).some(arg => !arg)) {
    for (const line of usage) console.error(line)
    process.exit(1)
  }

  return args
}
