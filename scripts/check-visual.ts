#!/usr/bin/env node
// 終了コード: 0 = 差なし、1 = 差あり（デッキ・スライドの増減を含む）、2 = 比べられなかった
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Browser } from 'playwright-chromium'
import { diffPng } from './lib/png-diff.ts'
import {
  countSlides,
  launchBrowser,
  listDecks,
  newSlidePage,
  openSlide,
  serveDist,
} from './lib/slide-browser.ts'
import { runCommand } from './lib/spawn.ts'

// `slidev export --format png` を撮り直すと、表紙の X ロゴ（32x32 px）の中の 279 px がチャネルの差
// 最大 5 で揺れた。揺れはその範囲（差が CHANNEL_TOLERANCE 以下で、PIXEL_TOLERANCE px 以下）だけ許す。
// 色を少し変えたような差（差は小さいが広い）はピクセル数で、文字の変更（狭いが差は大きい）は差の大きさで拾う
const CHANNEL_TOLERANCE = 16
const PIXEL_TOLERANCE = 32 * 32

const OUTPUT_DIR = 'output/visual'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const ref = process.argv.slice(2).find(arg => arg !== '--') ?? 'origin/main'

class CheckError extends Error {}

function git(args: string[]): string {
  const result = spawnSync('git', args, { encoding: 'utf-8' })
  if (result.status !== 0)
    throw new CheckError(`git ${args.join(' ')} に失敗しました\n${result.stderr}`)
  return result.stdout.trim()
}

function run(command: string, args: string[], cwd?: string): void {
  if (runCommand(command, args, { cwd }) !== 0) {
    throw new CheckError(`${command} ${args.join(' ')} に失敗しました${cwd ? `（${cwd}）` : ''}`)
  }
}

type Shots = Map<string, Buffer[]>

async function capture(browser: Browser, projectDir: string): Promise<Shots> {
  const server = await serveDist(join(projectDir, 'dist'))
  const shots: Shots = new Map()
  try {
    const page = await newSlidePage(browser)
    for (const deck of listDecks(projectDir)) {
      const total = await countSlides(page, server.origin, deck)
      const images: Buffer[] = []
      for (let no = 1; no <= total; no++) {
        await openSlide(page, server.origin, deck, no)
        images.push(await page.screenshot())
      }
      shots.set(deck, images)
    }
    await page.context().close()
  } finally {
    await server.close()
  }
  return shots
}

interface Row {
  deck: string
  slide: string
  status: string
}

function compare(base: Shots, current: Shots): Row[] {
  rmSync(OUTPUT_DIR, { recursive: true, force: true })
  const rows: Row[] = []
  const save = (deck: string, name: string, image: Buffer) => {
    mkdirSync(join(OUTPUT_DIR, deck), { recursive: true })
    writeFileSync(join(OUTPUT_DIR, deck, name), image)
  }
  const decks = [...new Set([...base.keys(), ...current.keys()])].sort()
  for (const deck of decks) {
    const before = base.get(deck)
    const after = current.get(deck)
    if (!before || !after) {
      rows.push({
        deck,
        slide: '全体',
        status: before ? '今の作業ツリーにない' : '比較元にない（新しいデッキ）',
      })
      for (const [i, image] of (before ?? after ?? []).entries()) {
        save(deck, `${String(i + 1).padStart(2, '0')}-${before ? 'base' : 'current'}.png`, image)
      }
      continue
    }
    for (let i = 0; i < Math.max(before.length, after.length); i++) {
      const name = String(i + 1).padStart(2, '0')
      const a = before[i]
      const b = after[i]
      if (!a || !b) {
        rows.push({ deck, slide: name, status: a ? '今の作業ツリーにない' : '比較元にない' })
        save(deck, `${name}-${a ? 'base' : 'current'}.png`, (a ?? b)!)
        continue
      }
      const diff = diffPng(a, b, CHANNEL_TOLERANCE)
      if (diff.changedPixels <= PIXEL_TOLERANCE && diff.maxChannelDelta <= CHANNEL_TOLERANCE) {
        continue
      }
      rows.push({
        deck,
        slide: name,
        status: diff.sameSize
          ? `${diff.changedPixels} px が変わった（チャネルの差の最大 ${diff.maxChannelDelta}）`
          : '画像の大きさが違う',
      })
      save(deck, `${name}-base.png`, a)
      save(deck, `${name}-current.png`, b)
      if (diff.image) save(deck, `${name}-diff.png`, diff.image)
    }
  }
  return rows
}

function report(rows: Row[], sha: string): void {
  const head = `比較元 ${ref}（${sha.slice(0, 7)}）と今の作業ツリー`
  if (rows.length === 0) {
    console.log(`${head}: 見た目の差はありません`)
  } else {
    console.error(`${head}: 見た目の差が ${rows.length} 件あります（画像は ${OUTPUT_DIR}/）`)
    for (const row of rows) console.error(`  ${row.deck} スライド ${row.slide}: ${row.status}`)
  }
  const summary = process.env.GITHUB_STEP_SUMMARY
  if (!summary) return
  const lines = [`## 見た目の比較`, '', `${head}`, '']
  if (rows.length === 0) {
    lines.push('見た目の差はありません')
  } else {
    lines.push(
      `見た目の差が ${rows.length} 件あります。比較元・今・差分の画像は Artifact の \`slides-visual-diff\` にあります`,
      '',
      '| デッキ | スライド | 差 |',
      '| --- | --- | --- |',
      ...rows.map(row => `| ${row.deck} | ${row.slide} | ${row.status} |`),
    )
  }
  appendFileSync(summary, `${lines.join('\n')}\n`)
}

const workDir = mkdtempSync(join(tmpdir(), 'slide-visual-'))
const baseDir = join(workDir, 'base')
let worktreeAdded = false

function cleanup(): void {
  if (worktreeAdded) {
    spawnSync('git', ['worktree', 'remove', '--force', baseDir], { stdio: 'inherit' })
    worktreeAdded = false
  }
  rmSync(workDir, { recursive: true, force: true })
  spawnSync('git', ['worktree', 'prune'])
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    cleanup()
    process.exit(2)
  })
}

let exitCode = 2
try {
  const sha = git(['rev-parse', '--verify', `${ref}^{commit}`])
  git(['worktree', 'add', '--detach', baseDir, sha])
  worktreeAdded = true

  // node_modules は共有しない。比較元の lockfile で入れ直す（依存を上げる PR では比較元と今で版が違う）
  run('pnpm', ['install', '--frozen-lockfile'], baseDir)
  run('pnpm', ['run', 'build:all'], baseDir)
  run('pnpm', ['run', 'build:all'])

  const browser = await launchBrowser()
  let base: Shots
  let current: Shots
  try {
    ;[base, current] = await Promise.all([capture(browser, baseDir), capture(browser, '.')])
  } finally {
    await browser.close()
  }
  const rows = compare(base, current)
  report(rows, sha)
  exitCode = rows.length === 0 ? 0 : 1
} catch (error) {
  console.error(error instanceof CheckError ? error.message : error)
} finally {
  cleanup()
}
process.exit(exitCode)
