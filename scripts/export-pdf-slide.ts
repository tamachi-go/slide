#!/usr/bin/env node
import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { requireArgs } from './lib/args.ts'

const [name] = requireArgs(1, [
  '使い方: pnpm run export -- <ファイル名>',
  '例:     pnpm run export -- 2026-08-20-tamachi-go-01',
])

mkdirSync('output', { recursive: true })

const result = spawnSync(
  'pnpm',
  ['exec', 'slidev', 'export', '--output', `output/${name}.pdf`, '--per-slide'],
  { stdio: 'inherit' },
)

process.exit(result.status ?? 1)
