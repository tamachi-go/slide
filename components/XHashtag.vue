<script setup lang="ts">
import { computed } from 'vue'
import { assetUrl } from '../utils/asset-url'
import { formatHashtag, useDeckHashtag } from '../utils/hashtag'

const { hashtag: hashtagProp } = defineProps<{
  hashtag?: string
}>()

const deckHashtag = useDeckHashtag()
const hashtag = computed(() => hashtagProp ?? deckHashtag.value)
const logoSrc = assetUrl('/images/common/x_logo.png')
</script>

<template>
  <div
    class="flex items-center justify-center gap-2 text-sm font-bold text-[color:var(--tamachi-teal-dark)]"
  >
    <img :src="logoSrc" class="h-4 w-4" alt="X" />
    <span>{{ formatHashtag(hashtag) }}</span>
  </div>
</template>
