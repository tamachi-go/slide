import { computed, type ComputedRef } from 'vue'
import { useNav } from '@slidev/client'
// SlideRoute の meta.slide の型は Slidev がこの宣言で vue-router の RouteMeta に足している
import type {} from '@slidev/client/shim-vue.d.ts'

const defaultHashtag = 'tamachigo'

export function formatHashtag(hashtag: string): string {
  return `#${hashtag}`
}

// 画像は docs/writing-slides.md の手順で作る。GitHub Pages はファイル名の大文字小文字を区別するので小文字にそろえる
export function hashtagQrPath(hashtag: string): string {
  return `/images/common/hashtag_qr_${hashtag.toLowerCase()}.png`
}

// slides.md は src で slides/<名前>.md を読むだけなので、デッキ先頭の frontmatter は headmatter でなく1枚目のスライドに入る
export function useDeckHashtag(): ComputedRef<string> {
  const { slides } = useNav()
  return computed(() => {
    const value: unknown = slides.value[0]?.meta.slide?.frontmatter.hashtag
    return value == null ? defaultHashtag : String(value)
  })
}
