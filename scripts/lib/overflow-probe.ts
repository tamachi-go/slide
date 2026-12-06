/// <reference lib="dom" />

export interface OverflowFinding {
  kind: 'text' | 'image'
  where: string
  label: string
  // スライドの左上を原点にした、要素の箱と見えている範囲（px）
  box: { left: number; top: number; right: number; bottom: number }
  visible: { left: number; top: number; right: number; bottom: number } | null
  clippedBy: string
}

// page.evaluate で文字列化してブラウザ側で動かすので、外の変数や import を参照しない
export function probeOverflow(no: number): OverflowFinding[] {
  // 文字の箱の丸め誤差（小数の px）を許す
  const TOLERANCE = 1
  const REPLACED = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED'])

  const canvas = document.querySelector<HTMLElement>('#slide-content')
  const page = document.querySelector<HTMLElement>(`[data-slidev-no="${no}"]`)
  if (!canvas || !page) throw new Error(`スライド ${no} の要素が見つかりません`)
  const origin = canvas.getBoundingClientRect()

  type Rect = { left: number; top: number; right: number; bottom: number }

  function describe(el: Element): string {
    const tag = el.tagName.toLowerCase()
    const classes = [...el.classList].slice(0, 3).map(c => `.${c}`)
    return `${tag}${el.id ? `#${el.id}` : ''}${classes.join('')}`
  }

  function path(el: Element): string {
    const parts: string[] = []
    for (
      let cur: Element | null = el;
      cur && cur !== page && cur !== canvas;
      cur = cur.parentElement
    )
      parts.unshift(describe(cur))
    return parts.slice(-4).join(' > ')
  }

  // 自分と祖先のうち overflow で中身を切るものと、最後にスライドの枠（#slide-content、overflow: hidden）
  function clippers(el: Element): { name: string; rect: Rect }[] {
    const list: { name: string; rect: Rect }[] = []
    for (let cur: Element | null = el; cur && cur !== canvas; cur = cur.parentElement) {
      const style = getComputedStyle(cur)
      const clipX = style.overflowX !== 'visible'
      const clipY = style.overflowY !== 'visible'
      if (!clipX && !clipY) continue
      // overflow はブロックの箱にしか効かない（インラインの箱では clientWidth も 0 になる）
      if (style.display === 'inline' || style.display === 'contents') continue
      const r = cur.getBoundingClientRect()
      const left = r.left + cur.clientLeft
      const top = r.top + cur.clientTop
      list.push({
        name: describe(cur),
        rect: {
          left: clipX ? left : -Infinity,
          top: clipY ? top : -Infinity,
          right: clipX ? left + cur.clientWidth : Infinity,
          bottom: clipY ? top + cur.clientHeight : Infinity,
        },
      })
    }
    list.push({ name: 'スライドの枠', rect: origin })
    return list
  }

  function contains(outer: Rect, inner: Rect): boolean {
    return (
      inner.left >= outer.left - TOLERANCE &&
      inner.top >= outer.top - TOLERANCE &&
      inner.right <= outer.right + TOLERANCE &&
      inner.bottom <= outer.bottom + TOLERANCE
    )
  }

  function relative(r: Rect): Rect {
    const round = (v: number) => Math.round(v * 10) / 10
    return {
      left: round(r.left - origin.left),
      top: round(r.top - origin.top),
      right: round(r.right - origin.left),
      bottom: round(r.bottom - origin.top),
    }
  }

  function check(
    kind: OverflowFinding['kind'],
    owner: Element,
    clipFrom: Element,
    label: string,
    boxes: Iterable<DOMRect>,
  ): OverflowFinding | null {
    let box: Rect | null = null
    for (const b of boxes) {
      if (b.width === 0 && b.height === 0) continue
      box = box
        ? {
            left: Math.min(box.left, b.left),
            top: Math.min(box.top, b.top),
            right: Math.max(box.right, b.right),
            bottom: Math.max(box.bottom, b.bottom),
          }
        : { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
    }
    if (!box) return null
    const whole = box
    const cutBy = clippers(clipFrom).filter(c => !contains(c.rect, whole))
    if (cutBy.length === 0) return null
    const visible = { ...whole }
    for (const { rect } of cutBy) {
      visible.left = Math.max(visible.left, rect.left)
      visible.top = Math.max(visible.top, rect.top)
      visible.right = Math.min(visible.right, rect.right)
      visible.bottom = Math.min(visible.bottom, rect.bottom)
    }
    const shown = visible.left < visible.right && visible.top < visible.bottom
    return {
      kind,
      where: path(owner),
      label,
      box: relative(whole),
      visible: shown ? relative(visible) : null,
      clippedBy: cutBy.map(c => c.name).join(', '),
    }
  }

  const findings: OverflowFinding[] = []
  const roots = [page, ...[...canvas.children].filter(c => c.id !== 'slideshow')]

  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let node = walker.currentNode as Node | null; node; node = walker.nextNode()) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.trim()
        const parent = node.parentElement
        if (!text || !parent || !parent.checkVisibility({ visibilityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const finding = check('text', parent, parent, text.slice(0, 40), range.getClientRects())
        if (finding) findings.push(finding)
        continue
      }
      const el = node as Element
      if (!REPLACED.has(el.tagName.toUpperCase())) continue
      if (!el.checkVisibility({ visibilityProperty: true })) continue
      const label =
        el instanceof HTMLImageElement
          ? el.alt || el.getAttribute('src') || ''
          : el.tagName.toLowerCase()
      // 画像自身の overflow は中身を切るもので、自分の箱は切らないので親から見る
      const clipFrom = el.parentElement ?? canvas
      const finding = check('image', el, clipFrom, label, [el.getBoundingClientRect()])
      if (finding) findings.push(finding)
    }
  }
  return findings
}
