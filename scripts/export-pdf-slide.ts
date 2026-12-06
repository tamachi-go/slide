#!/usr/bin/env node
import { mkdirSync } from 'node:fs'
import { requireArgs } from './lib/args.ts'
import { runCommand } from './lib/spawn.ts'

const [name] = requireArgs(1, [
  '使い方: pnpm run export -- <ファイル名>',
  '例:     pnpm run export -- 20260820',
])

mkdirSync('output', { recursive: true })

process.exit(
  runCommand('pnpm', ['exec', 'slidev', 'export', '--output', `output/${name}.pdf`, '--per-slide']),
)
