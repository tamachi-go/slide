type RequiredArgs<N extends number, Acc extends string[] = []> = Acc['length'] extends N
  ? [...Acc, ...string[]]
  : RequiredArgs<N, [...Acc, string]>

// `pnpm run <script> -- <引数>` だと `--` がそのまま渡ってくるので、位置引数から外す
export function requireArgs<N extends number>(count: N, usage: readonly string[]): RequiredArgs<N> {
  const args = process.argv.slice(2).filter(arg => arg !== '--')

  if (args.length < count || args.slice(0, count).some(arg => !arg)) {
    for (const line of usage) console.error(line)
    process.exit(1)
  }

  // 先頭 count 個がそろっていることは上で確かめている
  return args as RequiredArgs<N>
}
