#!/usr/bin/env node
import { existsSync, writeFileSync } from 'node:fs'
import { requireArgs } from './lib/args.ts'

const [name] = requireArgs(1, [
  '使い方: pnpm run switch -- <スライド名>',
  '例:     pnpm run switch -- 20260820',
])

const filePath = `slides/${name}.md`

if (!existsSync(filePath)) {
  console.error(`エラー: スライドファイル "${filePath}" が見つかりません`)
  process.exit(1)
}

writeFileSync('slides.md', `---\nsrc: ${filePath}\ncolorSchema: light\n---\n`)
console.log(`slides.md を ${filePath} に切り替えました`)
