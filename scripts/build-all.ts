#!/usr/bin/env node
// slides/*.md の全デッキを dist/ にビルドし、アーカイブ一覧ページを生成する
// GitHub Pages 公開（deploy-pages.yml）と PR のビルドチェック（build.yml）で共通利用
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

mkdirSync('dist/slides', { recursive: true })

const names = readdirSync('slides')
  .filter(f => f.endsWith('.md'))
  .map(f => f.replace(/\.md$/, ''))
  .sort()

for (const name of names) {
  run('pnpm', ['run', 'switch', '--', name])
  run('pnpm', [
    'exec',
    'slidev',
    'build',
    '--base',
    `/slide/slides/${name}/`,
    '--out',
    `dist/slides/${name}`,
    '--router-mode',
    'hash',
  ])
}

run(process.execPath, ['scripts/generate-index.ts'])
