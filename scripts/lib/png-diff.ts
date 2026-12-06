import { PNG } from 'pngjs'

export interface PngDiff {
  sameSize: boolean
  // チャネル（RGBA）のどれかが少しでも違うピクセルの数
  changedPixels: number
  // 全ピクセルでのチャネルの差の最大値（0〜255）
  maxChannelDelta: number
  image: Buffer | null
}

// 差分の画像では、チャネルの差が strongDelta を超えるピクセルを赤、それ以下の差を橙、
// 差のないところを比較元を薄くした灰色で描く
export function diffPng(base: Buffer, current: Buffer, strongDelta: number): PngDiff {
  const a = PNG.sync.read(base)
  const b = PNG.sync.read(current)
  if (a.width !== b.width || a.height !== b.height) {
    return { sameSize: false, changedPixels: Infinity, maxChannelDelta: 255, image: null }
  }
  const out = new PNG({ width: a.width, height: a.height })
  let changedPixels = 0
  let maxChannelDelta = 0
  for (let i = 0; i < a.data.length; i += 4) {
    let delta = 0
    for (let c = 0; c < 4; c++) {
      delta = Math.max(delta, Math.abs(a.data[i + c]! - b.data[i + c]!))
    }
    maxChannelDelta = Math.max(maxChannelDelta, delta)
    if (delta > strongDelta) {
      changedPixels++
      out.data.set([255, 0, 0, 255], i)
    } else if (delta > 0) {
      changedPixels++
      out.data.set([255, 160, 0, 255], i)
    } else {
      const gray = (a.data[i]! * 0.299 + a.data[i + 1]! * 0.587 + a.data[i + 2]! * 0.114) | 0
      const faded = 255 - ((255 - gray) >> 2)
      out.data.set([faded, faded, faded, 255], i)
    }
  }
  return { sameSize: true, changedPixels, maxChannelDelta, image: PNG.sync.write(out) }
}
