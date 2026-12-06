#!/usr/bin/env node
// 終了コード: 0 = 差なし、3 = 差あり（デッキ・スライドの増減を含む）、2 = 比べられなかった。
// 1 は Node が捕まえる前に落ちたとき（import の失敗など）に出るので、差ありには使わない
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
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
import { startCommand, type RunningCommand } from './lib/spawn.ts'

// `slidev export --format png` を撮り直すと、表紙の X ロゴ（32x32 px）の中の 279 px がチャネルの差
// 最大 5 で揺れた（この撮り方では 5 回撮り直して揺れは 0）。実測より余裕を持たせ、差が
// CHANNEL_TOLERANCE 以下で、かつ PIXEL_TOLERANCE px 以下なら同じとみなす。
// 色を少し変えたような差（差は小さいが広い）はピクセル数で、文字の変更（狭いが差は大きい）は差の大きさで拾う
const CHANNEL_TOLERANCE = 16
const PIXEL_TOLERANCE = 32 * 32

const EXIT_SAME = 0
const EXIT_ERROR = 2
const EXIT_CHANGED = 3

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

let running: RunningCommand | null = null

async function run(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<void> {
  running = startCommand(command, args, options)
  const status = await running.done
  running = null
  if (status !== 0) {
    const where = options.cwd ? `（${options.cwd}）` : ''
    throw new CheckError(`${command} ${args.join(' ')} に失敗しました${where}`)
  }
}

type Shots = Map<string, Buffer[]>

async function capture(
  browser: Browser,
  projectDir: string,
): Promise<{ shots: Shots; broken: string[] }> {
  const decks = listDecks(projectDir)
  if (decks.length === 0) throw new CheckError(`${projectDir}/slides にデッキがありません`)
  const server = await serveDist(join(projectDir, 'dist'))
  const shots: Shots = new Map()
  const broken: string[] = []
  try {
    const page = await newSlidePage(browser)
    for (const deck of decks) {
      const total = await countSlides(page, server.origin, deck)
      // JS が読み込めないなどでスライドが描かれないと 0 枚になり、比べるものがなくなる
      if (total === 0) throw new CheckError(`${projectDir} の ${deck} のスライドが 0 枚です`)
      const images: Buffer[] = []
      // デッキの全スライドが最初から読み込まれるので、読み込みの失敗はデッキ全体として1回だけ出す
      const seen = new Map<string, number>()
      for (let no = 1; no <= total; no++) {
        for (const problem of await openSlide(page, server.origin, deck, no)) {
          if (!seen.has(problem)) seen.set(problem, no)
        }
        images.push(await page.screenshot())
      }
      for (const [problem, no] of seen) {
        // 画像の要素から場所が分かったものは、そのスライド番号が入っている
        const where = /スライド \d+ の中/.test(problem)
          ? ''
          : `（最初に見つけたのはスライド ${no}）`
        broken.push(`${deck} デッキ全体: ${problem}${where}`)
      }
      shots.set(deck, images)
    }
    await page.context().close()
  } finally {
    await server.close()
  }
  return { shots, broken }
}

interface Row {
  deck: string
  slide: string
  status: string
}

function compare(base: Shots, current: Shots): Row[] {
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

// 正常に判定できたときだけ 0・3 にする。後片付けの失敗などで Node が自然に終わっても 0 にならない
process.exitCode = EXIT_ERROR

const WORK_PREFIX = 'slide-visual-'

function removeWorktree(dir: string): boolean {
  const result = spawnSync('git', ['worktree', 'remove', '--force', dir], { stdio: 'inherit' })
  if (result.status === 0) return true
  console.error(`警告: 一時の worktree ${dir} を消せませんでした`)
  return false
}

// kill -9 などで後片付けできなかった前回の一時 worktree を知らせる。
// 消すのは人に任せる（似た名前の別の worktree を巻き込まないよう、自動では消さない）
function warnStaleBaseDirs(): void {
  try {
    const tmp = realpathSync(tmpdir())
    const list = spawnSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf-8' })
    const stale: string[] = []
    for (const entry of list.stdout.split('\n\n')) {
      const dir = entry.match(/^worktree (.+)$/m)?.[1]
      if (!dir || basename(dir) !== 'base') continue
      const workDir = dirname(dir)
      if (dirname(workDir) !== tmp || !basename(workDir).startsWith(WORK_PREFIX)) continue
      let pid: number
      try {
        pid = Number(readFileSync(join(workDir, 'pid'), 'utf-8'))
      } catch {
        continue
      }
      if (!pid || isAlive(pid)) continue
      const force = /^locked/m.test(entry) ? '-f -f' : '--force'
      stale.push(
        `  git -C ${quote(process.cwd())} worktree remove ${force} ${quote(dir)} && rm -rf ${quote(workDir)}`,
      )
    }
    if (stale.length > 0) {
      console.error('警告: 前回の一時 worktree が残っています。次のコマンドで消してください')
      for (const line of stale) console.error(line)
    }
  } catch (error) {
    console.error('警告: 前回の一時 worktree を確かめられませんでした', error)
  }
}

// 貼り付けて使うコマンドなので、空白などを含むパスでも別の場所を指さないよう単一引用符で囲む
function quote(path: string): string {
  return `'${path.replaceAll("'", "'\\''")}'`
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

warnStaleBaseDirs()
rmSync(OUTPUT_DIR, { recursive: true, force: true })
const workDir = mkdtempSync(join(tmpdir(), WORK_PREFIX))
writeFileSync(join(workDir, 'pid'), String(process.pid))
const baseDir = join(workDir, 'base')
let worktreeAdded = false
let browser: Browser | null = null

// 後片付けに失敗したら false。一時の worktree が残るので、判定の結果にかかわらず 2 で終える
function cleanup(): boolean {
  try {
    let removed = true
    if (worktreeAdded) {
      worktreeAdded = false
      removed = removeWorktree(baseDir)
    }
    rmSync(workDir, { recursive: true, force: true })
    return removed
  } catch (error) {
    console.error('警告: 後片付けに失敗しました', error)
    return false
  }
}

let aborting = false

// シグナルや捕まえていない例外でも、子プロセスを止めて一時の worktree を消してから 2 で終える
async function abort(reason: unknown): Promise<void> {
  if (aborting) return
  aborting = true
  try {
    console.error(reason)
    const child = running
    if (child) {
      child.kill('SIGTERM')
      const timeout = new Promise(resolve => setTimeout(resolve, 10_000).unref())
      await Promise.race([child.done, timeout])
      child.kill('SIGKILL')
    }
    await browser?.close().catch(() => {})
    cleanup()
  } finally {
    process.exit(EXIT_ERROR)
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => void abort(`${signal} を受けたので中断します`))
}
process.on('uncaughtException', error => void abort(error))
process.on('unhandledRejection', error => void abort(error))

try {
  const sha = git(['rev-parse', '--verify', `${ref}^{commit}`])
  git(['worktree', 'add', '--detach', baseDir, sha])
  worktreeAdded = true

  // node_modules は共有しない。比較元の lockfile で入れ直す（依存を上げる PR では比較元と今で版が違う）。
  // 撮影には今の作業ツリーの playwright を使うので、比較元のブラウザは落とさない
  await run('pnpm', ['install', '--frozen-lockfile'], {
    cwd: baseDir,
    env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' },
  })
  await run('pnpm', ['run', 'build:all'], { cwd: baseDir })
  await run('pnpm', ['run', 'build:all'])

  browser = await launchBrowser()
  // 並行して撮ると、2 コアの CI ランナーや負荷の高いときに読み込み待ちが切れやすいので順番に撮る
  const base = await capture(browser, baseDir)
  const current = await capture(browser, '.')
  await browser.close()
  browser = null

  // 読み込めないものがあっても、差分の画像は残してから失敗にする
  const rows = compare(base.shots, current.shots)
  report(rows, sha)
  for (const problem of base.broken) console.error(`比較元で読み込めないもの: ${problem}`)
  for (const problem of current.broken) console.error(`読み込めないもの: ${problem}`)
  if (current.broken.length === 0) process.exitCode = rows.length === 0 ? EXIT_SAME : EXIT_CHANGED
} catch (error) {
  console.error(error instanceof CheckError ? error.message : error)
} finally {
  await browser?.close().catch(() => {})
  if (!cleanup()) process.exitCode = EXIT_ERROR
}
process.exit()
