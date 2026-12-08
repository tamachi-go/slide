import { computed, type ComputedRef } from 'vue'
import { useNav } from '@slidev/client'
// SlideRoute の meta.slide の型は Slidev がこの宣言で vue-router の RouteMeta に足している
import type {} from '@slidev/client/shim-vue.d.ts'

export const defaultHashtag = 'tamachigo'

export function formatHashtag(hashtag: string): string {
  return `#${hashtag}`
}

// 画像は pnpm run qr で https://x.com/hashtag/<タグ>?src=hashtag_click&f=live から作る
export function hashtagQrPath(hashtag: string): string {
  return `/images/common/hashtag_qr_${hashtag}.png`
}

// slides.md は src で slides/<名前>.md を読むだけなので、デッキ先頭の frontmatter は headmatter でなく1枚目のスライドに入る
export function useDeckHashtag(): ComputedRef<string> {
  const { slides } = useNav()
  return computed(() => {
    const value: unknown = slides.value[0]?.meta.slide?.frontmatter.hashtag
    return value == null ? defaultHashtag : String(value)
  })
}
