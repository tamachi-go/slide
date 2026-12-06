#!/usr/bin/env node
import { mkdirSync } from 'node:fs'
import { requireArgs } from './lib/args.ts'
import { runCommand } from './lib/spawn.ts'

const [name] = requireArgs(1, [
  '使い方: pnpm run export -- <ファイル名>',
  '例:     pnpm run export -- 2026-08-20-tamachi-go-01',
])

mkdirSync('output', { recursive: true })

process.exit(
  runCommand('pnpm', ['exec', 'slidev', 'export', '--output', `output/${name}.pdf`, '--per-slide']),
)
