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
import { runCommand } from './lib/spawn.ts'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const buildStatus = runCommand('pnpm', ['run', 'build:all'])
if (buildStatus !== 0) process.exit(buildStatus)

function formatRect(r: OverflowFinding['box']): string {
  return `x ${r.left}〜${r.right}, y ${r.top}〜${r.bottom}`
}

const server = await serveDist('dist')
const browser = await launchBrowser()
let problems = 0
try {
  const page = await newSlidePage(browser)
  for (const deck of listDecks('.')) {
    const total = await countSlides(page, server.origin, deck)
    for (let no = 1; no <= total; no++) {
      await openSlide(page, server.origin, deck, no)
      const findings = await page.evaluate(probeOverflow, no)
      if (findings.length === 0) continue
      problems += findings.length
      console.error(`\n${deck} スライド ${no}: ${findings.length} 件`)
      for (const f of findings) {
        const kind = f.kind === 'text' ? '文字' : '画像'
        console.error(`  ${kind}「${f.label}」 (${f.where})`)
        const visible = f.visible
          ? `見えている範囲 ${formatRect(f.visible)}`
          : 'まったく見えていない'
        console.error(`    箱 ${formatRect(f.box)} / ${visible} / 切っているもの: ${f.clippedBy}`)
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
    `\nスライドの枠（980x552）や overflow の指定で切れている文字・画像が ${problems} 件あります`,
  )
  process.exit(1)
}
console.log('はみ出し・切れている文字や画像はありません')
