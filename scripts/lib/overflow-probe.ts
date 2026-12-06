/// <reference lib="dom" />

type Rect = { left: number; top: number; right: number; bottom: number }

export interface OverflowFinding {
  kind: 'text' | 'image'
  where: string
  label: string
  // 同じ箱の中で同じものに切られている文字・画像をまとめた数
  count: number
  // スライドの左上を原点にした、要素の箱（まとめたものは全体を囲む箱）と見えている範囲（px）
  box: Rect
  visible: Rect | null
  clippedBy: string
  // 切れている向き（上・下・左・右）
  sides: string
}

// page.evaluate で文字列化してブラウザ側で動かすので、外の変数や import を参照しない
export function probeOverflow(no: number): OverflowFinding[] {
  // 文字の箱の丸め誤差（小数の px）を許す
  const TOLERANCE = 1
  const REPLACED = new Set(['img', 'svg', 'image', 'video', 'canvas', 'iframe', 'object', 'embed'])

  const canvas = document.querySelector<HTMLElement>('#slide-content')
  const page = document.querySelector<HTMLElement>(`[data-slidev-no="${no}"]`)
  if (!canvas || !page) throw new Error(`スライド ${no} の要素が見つかりません`)
  const origin = canvas.getBoundingClientRect()

  // mermaid の図などは shadow root の中にあるので、その外へは host をたどる
  function parentOf(el: Element): Element | null {
    if (el.parentElement) return el.parentElement
    const root = el.parentNode
    return root instanceof ShadowRoot ? root.host : null
  }

  function describe(el: Element): string {
    const tag = el.tagName.toLowerCase()
    const classes = [...el.classList].slice(0, 3).map(c => `.${c}`)
    return `${tag}${el.id ? `#${el.id}` : ''}${classes.join('')}`
  }

  function path(el: Element): string {
    const parts: string[] = []
    for (let cur: Element | null = el; cur && cur !== page && cur !== canvas; cur = parentOf(cur))
      parts.unshift(describe(cur))
    return parts.slice(-4).join(' > ')
  }

  function paintContained(style: CSSStyleDeclaration): boolean {
    return /\b(paint|strict|content)\b/.test(style.contain)
  }

  // position: absolute・fixed の要素を位置づける箱。これより内側の祖先の overflow はその要素を切らない
  function containingBlock(el: Element, position: string): Element | null {
    for (let cur = parentOf(el); cur && cur !== canvas; cur = parentOf(cur)) {
      const style = getComputedStyle(cur)
      const establishes =
        style.transform !== 'none' ||
        style.perspective !== 'none' ||
        style.filter !== 'none' ||
        style.backdropFilter !== 'none' ||
        /\b(layout|paint|strict|content)\b/.test(style.contain) ||
        style.contentVisibility !== 'visible' ||
        /\b(transform|perspective|filter)\b/.test(style.willChange)
      if (establishes) return cur
      if (position === 'absolute' && style.position !== 'static') return cur
    }
    return null
  }

  type Clipper = { name: string; rect: Rect; hidden: boolean }

  // el から上へ、中身を切る箱（overflow が visible 以外か contain: paint）と、最後にスライドの枠。
  // includeSelf が false なら el 自身は見ない（画像の overflow は自分の中身を切るだけ）
  function clippers(el: Element, includeSelf: boolean): Clipper[] {
    const list: Clipper[] = []
    let skipUntil: Element | null = null
    for (let cur: Element | null = el; cur && cur !== canvas; cur = parentOf(cur)) {
      if (skipUntil && cur !== skipUntil) continue
      skipUntil = null
      const style = getComputedStyle(cur)
      const contained = paintContained(style) || style.contentVisibility !== 'visible'
      const clipX = contained || style.overflowX !== 'visible'
      const clipY = contained || style.overflowY !== 'visible'
      // overflow はインラインの箱には効かない（置換要素の svg には効く）
      const inline = style.display === 'inline' || style.display === 'contents'
      const box =
        cur instanceof HTMLElement
          ? !inline && { width: cur.offsetWidth, height: cur.offsetHeight }
          : cur instanceof SVGSVGElement &&
            !cur.ownerSVGElement && { width: cur.clientWidth, height: cur.clientHeight }
      if ((cur !== el || includeSelf) && (clipX || clipY) && box) {
        const r = cur.getBoundingClientRect()
        // client* は拡大・縮小（Slidev の zoom や <Transform :scale>）の前の値なので倍率を掛ける
        const sx = box.width ? r.width / box.width : 1
        const sy = box.height ? r.height / box.height : 1
        const left = r.left + cur.clientLeft * sx
        const top = r.top + cur.clientTop * sy
        list.push({
          name: describe(cur),
          rect: {
            left: clipX ? left : -Infinity,
            top: clipY ? top : -Infinity,
            right: clipX ? left + cur.clientWidth * sx : Infinity,
            bottom: clipY ? top + cur.clientHeight * sy : Infinity,
          },
          // sr-only や KaTeX の読み上げ用の MathML の形（absolute・fixed で、切る向きに 1px 以下）。
          // height: 0 などで本文が消えた崩れは absolute でないので報告する
          hidden:
            (style.position === 'absolute' || style.position === 'fixed') &&
            ((clipX && cur.clientWidth <= 1) || (clipY && cur.clientHeight <= 1)),
        })
      }
      if (style.position === 'absolute' || style.position === 'fixed') {
        skipUntil = containingBlock(cur, style.position) ?? canvas
      }
    }
    list.push({ name: 'スライドの枠', rect: origin, hidden: false })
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

  function union(a: Rect | null, b: Rect): Rect {
    if (!a) return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
    return {
      left: Math.min(a.left, b.left),
      top: Math.min(a.top, b.top),
      right: Math.max(a.right, b.right),
      bottom: Math.max(a.bottom, b.bottom),
    }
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

  const FLOW_BLOCKS = new Set(['block', 'list-item', 'flex', 'grid', 'table', 'flow-root'])

  // 指摘をまとめる単位。いちばん近いブロックの箱だが、inline-block や表のセル・行、svg などの中に
  // あるときはその外のブロックまで上がる（KaTeX の内部の span、表の各セル、図の各ラベル、箇条書きの各項目を1件にまとめるため）
  function groupAnchor(el: Element): Element {
    let anchor: Element | null = null
    for (let cur: Element | null = el; cur && cur !== page; cur = parentOf(cur)) {
      const display = getComputedStyle(cur).display
      // svg（mermaid の図など）の中は図ごと1件にする
      if (cur instanceof SVGElement) anchor = null
      else if (FLOW_BLOCKS.has(display)) anchor ??= cur
      else if (display !== 'inline' && display !== 'contents') anchor = null
    }
    if (anchor && getComputedStyle(anchor).display === 'list-item' && anchor.parentElement) {
      return anchor.parentElement
    }
    return anchor ?? el
  }

  const groups = new Map<string, OverflowFinding>()
  // クラスのない別々の要素が同じ path() になるので、要素そのものでまとめる
  const ids = new Map<Element, number>()
  function idOf(el: Element): number {
    let id = ids.get(el)
    if (id === undefined) ids.set(el, (id = ids.size))
    return id
  }

  function check(
    kind: OverflowFinding['kind'],
    owner: Element,
    includeSelf: boolean,
    label: string,
    boxes: Iterable<DOMRect>,
  ): void {
    let box: Rect | null = null
    for (const b of boxes) {
      if (b.width === 0 && b.height === 0) continue
      box = union(box, b)
    }
    if (!box) return
    const all = clippers(owner, includeSelf)
    if (all.some(c => c.hidden)) return
    const whole = box
    const cutBy = all.filter(c => !contains(c.rect, whole))
    if (cutBy.length === 0) return
    const visible = { ...whole }
    for (const { rect } of cutBy) {
      visible.left = Math.max(visible.left, rect.left)
      visible.top = Math.max(visible.top, rect.top)
      visible.right = Math.min(visible.right, rect.right)
      visible.bottom = Math.min(visible.bottom, rect.bottom)
    }
    const shown = visible.left < visible.right && visible.top < visible.bottom ? visible : null
    const clippedBy = cutBy.map(c => c.name).join(', ')
    const clip = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
    for (const { rect } of cutBy) {
      clip.left = Math.max(clip.left, rect.left)
      clip.top = Math.max(clip.top, rect.top)
      clip.right = Math.min(clip.right, rect.right)
      clip.bottom = Math.min(clip.bottom, rect.bottom)
    }
    const sides = [
      whole.top < clip.top - TOLERANCE && '上',
      whole.bottom > clip.bottom + TOLERANCE && '下',
      whole.left < clip.left - TOLERANCE && '左',
      whole.right > clip.right + TOLERANCE && '右',
    ]
      .filter(Boolean)
      .join('・')
    const anchor = kind === 'image' ? owner : groupAnchor(owner)
    const where = path(anchor)
    const key = `${kind}\n${idOf(anchor)}\n${clippedBy}\n${sides}`
    const group = groups.get(key)
    if (group) {
      group.count++
      group.box = union(group.box, whole)
      if (shown) group.visible = union(group.visible, shown)
      return
    }
    groups.set(key, { kind, where, label, count: 1, box: whole, visible: shown, clippedBy, sides })
  }

  function visit(node: Node): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim()
      const parent = node.parentElement
      if (!text || !parent) return
      if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return
      const range = document.createRange()
      range.selectNodeContents(node)
      check('text', parent, true, text.slice(0, 40), range.getClientRects())
      return
    }
    if (!(node instanceof Element)) return
    // display: contents は自分の箱がないだけで子孫は描かれる。display: none などは子孫も描かれない
    const contents = getComputedStyle(node).display === 'contents'
    if (!contents && !node.checkVisibility()) return
    if (
      !contents &&
      REPLACED.has(node.tagName.toLowerCase()) &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      const label =
        node instanceof HTMLImageElement
          ? node.alt || node.getAttribute('src') || ''
          : node.tagName.toLowerCase()
      check('image', node, false, label, [node.getBoundingClientRect()])
    }
    for (const child of node.childNodes) visit(child)
    if (node.shadowRoot) for (const child of node.shadowRoot.childNodes) visit(child)
  }

  visit(page)
  for (const child of canvas.children) if (child.id !== 'slideshow') visit(child)

  return [...groups.values()].map(finding => ({
    ...finding,
    box: relative(finding.box),
    visible: finding.visible ? relative(finding.visible) : null,
  }))
}
