/// <reference lib="dom" />
import { createServer } from 'node:http'
import { readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, sep } from 'node:path'
import { chromium, type Browser, type Page, type Request, type Response } from 'playwright-chromium'

// slidev の既定の canvas（canvasWidth 980・aspectRatio 16/9）と、`slidev export` の既定の scale
export const SLIDE_WIDTH = 980
export const SLIDE_HEIGHT = 552
const DEVICE_SCALE_FACTOR = 2

// build:all が `--base /slide/slides/<名前>/` でビルドするので、同じパスで配信する
const PAGES_BASE = '/slide/'

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

export interface DistServer {
  origin: string
  close(): Promise<void>
}

export async function serveDist(distDir: string): Promise<DistServer> {
  const root = normalize(distDir)
  const server = createServer(async (req, res) => {
    let pathname: string
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
    } catch {
      res.writeHead(400).end()
      return
    }
    if (!pathname.startsWith(PAGES_BASE)) {
      res.writeHead(404).end()
      return
    }
    let file = normalize(join(root, pathname.slice(PAGES_BASE.length)))
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end()
      return
    }
    if (pathname.endsWith('/')) file = join(file, 'index.html')
    try {
      const body = await readFile(file)
      res.writeHead(200, {
        'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(() => resolve())),
  }
}

// build:all は dist/ を消さずに上書きするので、消したデッキが dist/ に残る。デッキは slides/ から決める
export function listDecks(projectDir: string): string[] {
  return readdirSync(join(projectDir, 'slides'))
    .filter(file => file.endsWith('.md'))
    .map(file => file.replace(/\.md$/, ''))
    .sort()
}

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch()
}

export async function newSlidePage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: SLIDE_WIDTH, height: SLIDE_HEIGHT },
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    colorScheme: 'light',
  })
  // playwright の既定の 30 秒では、負荷の高いとき（load 27 程度）に読み込み待ちが切れたことがある
  context.setDefaultTimeout(90_000)
  context.setDefaultNavigationTimeout(90_000)
  return context.newPage()
}

function slideUrl(origin: string, deck: string, no: number): string {
  // `slidev export` と同じ print=true の表示。ナビゲーションなどの UI が消える
  return `${origin}${PAGES_BASE}slides/${deck}/?print=true#/${no}`
}

export async function countSlides(page: Page, origin: string, deck: string): Promise<number> {
  await page.goto(slideUrl(origin, deck, 1), { waitUntil: 'networkidle' })
  return page.locator('#slideshow > .slidev-page').count()
}

// `slidev export` の待ち方に、Web フォントと画像のデコード待ちを足したもの。
// 読み込めなかったもの（dist への 4xx・通信の失敗、表示できない画像）を返す
export async function openSlide(
  page: Page,
  origin: string,
  deck: string,
  no: number,
): Promise<string[]> {
  // ハッシュだけ違う URL への goto は読み込み直しにならず、前のスライドからの遷移の途中が写るため
  await page.goto('about:blank')
  const broken = new Set<string>()
  const local = (url: string) => (url.startsWith(origin) ? url.slice(origin.length) : null)
  const onResponse = (response: Response) => {
    const path = local(response.url())
    if (path && response.status() >= 400) broken.add(`${response.status()} ${path}`)
  }
  const onFailed = (request: Request) => {
    const path = local(request.url())
    if (path) broken.add(`読み込めない ${path}（${request.failure()?.errorText ?? ''}）`)
  }
  page.on('response', onResponse)
  page.on('requestfailed', onFailed)
  try {
    await page.goto(slideUrl(origin, deck, no), { waitUntil: 'networkidle' })
    await page.locator(`[data-slidev-no="${no}"]`).waitFor()
    await page.waitForFunction(() => !document.querySelector('.slidev-slide-loading'))
    const brokenImages = await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, image => image.decode().catch(() => {})))
      // src が空だと currentSrc がページの URL になるので、要素の情報で画像を示す
      return Array.from(document.images)
        .filter(image => image.complete && image.naturalWidth === 0)
        .map(image => ({
          src: image.getAttribute('src') ? image.currentSrc || image.src : '',
          element: [
            `img${[...image.classList].map(c => `.${c}`).join('')}`,
            image.alt && `alt="${image.alt}"`,
            image.closest('[data-slidev-no]')?.getAttribute('data-slidev-no') &&
              `スライド ${image.closest('[data-slidev-no]')?.getAttribute('data-slidev-no')} の中`,
          ]
            .filter(Boolean)
            .join(' '),
        }))
    })
    for (const { src, element } of brokenImages) {
      const path = src ? local(src) : null
      if (path && [...broken].some(entry => entry.includes(path))) continue
      broken.add(`表示できない画像 ${path ?? (src || '(src が空)')}（${element}）`)
    }
  } finally {
    page.off('response', onResponse)
    page.off('requestfailed', onFailed)
  }
  return [...broken]
}
