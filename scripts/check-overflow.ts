#!/usr/bin/env node
import { fileURLToPath } from 'node:url'
import { probeOverflow, type OverflowFinding } from './lib/overflow-probe.ts'
import {
  countSlides,
  launchBrowser,
  listDecks,
  newSlidePage,
  openSlide,
  serveDist,
} from './lib/slide-browser.ts'
import { startCommand } from './lib/spawn.ts'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

// node にだけシグナルが届いたとき、ビルドの pnpm を残さないよう転送してから終える
const build = startCommand('pnpm', ['run', 'build:all'])
const forward = (signal: NodeJS.Signals) => {
  build.kill(signal)
  void build.done.then(() => process.exit(1))
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, forward)
const buildStatus = await build.done
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.off(signal, forward)
if (buildStatus !== 0) process.exit(buildStatus)

function formatRect(r: OverflowFinding['box']): string {
  return `x ${r.left}〜${r.right}, y ${r.top}〜${r.bottom}`
}

const decks = listDecks('.')
if (decks.length === 0) {
  console.error('slides/ にデッキがありません')
  process.exit(1)
}

const server = await serveDist('dist')
const browser = await launchBrowser()
let problems = 0
try {
  const page = await newSlidePage(browser)
  for (const deck of decks) {
    const total = await countSlides(page, server.origin, deck)
    // JS が読み込めないなどでスライドが描かれないと 0 枚になり、何も確かめずに通ってしまう
    if (total === 0) {
      problems++
      console.error(`\n${deck}: スライドが 0 枚です（描画されていません）`)
      continue
    }
    // デッキの全スライドが最初から読み込まれるので、読み込みの失敗はデッキ全体として1回だけ出す
    const broken = new Map<string, number>()
    for (let no = 1; no <= total; no++) {
      for (const entry of await openSlide(page, server.origin, deck, no)) {
        if (!broken.has(entry)) broken.set(entry, no)
      }
      const findings = await page.evaluate(probeOverflow, no)
      if (findings.length === 0) continue
      problems += findings.length
      console.error(`\n${deck} スライド ${no}: ${findings.length} 件`)
      for (const f of findings) {
        const kind = f.kind === 'text' ? '文字' : '画像'
        const more = f.count > 1 ? ` ほか ${f.count - 1} 件` : ''
        console.error(`  ${kind}「${f.label}」${more} (${f.where})`)
        const visible = f.visible
          ? `見えている範囲 ${formatRect(f.visible)}`
          : 'まったく見えていない'
        console.error(
          `    箱 ${formatRect(f.box)} / ${visible} / ${f.sides}に切れている / 切っているもの: ${f.clippedBy}`,
        )
      }
    }
    if (broken.size > 0) {
      problems += broken.size
      console.error(`\n${deck} デッキ全体: 読み込めないものが ${broken.size} 件`)
      for (const [entry, no] of broken) {
        // 画像の要素から場所が分かったものは、そのスライド番号が入っている
        const where = /スライド \d+ の中/.test(entry) ? '' : `（最初に見つけたのはスライド ${no}）`
        console.error(`  ${entry}${where}`)
      }
    }
    console.log(`${deck}: ${total} 枚を確認しました`)
  }
} finally {
  await browser.close()
  await server.close()
}

if (problems > 0) {
  console.error(
    `\nスライドの枠（980x552）や overflow の指定で切れている文字・画像、読み込めないものが ${problems} 件あります`,
  )
  process.exit(1)
}
console.log('はみ出し・切れている文字や画像、読み込めないものはありません')
