#!/usr/bin/env node

import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import QRCode from 'qrcode'
import { requireArgs } from './lib/args.ts'

const [url, outputPath] = requireArgs(2, [
  '使い方: pnpm run qr -- <URL> <出力パス(public/images/からの相対パス)>',
  '例:     pnpm run qr -- https://tamachi-go.github.io/slide/ 20260827/slide_qr.png',
])

const filePath = `public/images/${outputPath}`

mkdirSync(dirname(filePath), { recursive: true })

await QRCode.toFile(filePath, url, {
  width: 660,
  margin: 2,
})

console.log(`${filePath} を生成しました (${url})`)
