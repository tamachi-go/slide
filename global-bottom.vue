<script setup lang="ts">
import { computed } from 'vue'
import { useNav } from '@slidev/client'
import { formatHashtag, useDeckHashtag } from './utils/hashtag'

const { currentLayout } = useNav()
const hashtag = useDeckHashtag()
const layoutsWithoutHashtag = new Set(['cover'])
const showHashtag = computed(() => !layoutsWithoutHashtag.has(currentLayout.value.toLowerCase()))
</script>

<template>
  <div v-if="showHashtag" class="hashtag">{{ formatHashtag(hashtag) }}</div>
</template>

<style scoped>
.hashtag {
  position: absolute;
  right: 28px;
  bottom: 18px;
  z-index: 50;
  color: var(--tamachi-ink);
  font-size: 16px;
  font-weight: 700;
}
</style>
