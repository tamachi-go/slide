<script setup lang="ts">
import { assetUrl } from '../utils/asset-url'

const {
  path,
  classes = 'w-full',
  alt = '',
} = defineProps<{
  path: string
  classes?: string
  alt?: string
}>()
</script>

<template>
  <div class="grid grid-cols-2 gap-8 items-start mt-4">
    <div>
      <slot />
    </div>
    <div>
      <img :class="classes" :src="assetUrl(path)" :alt="alt" />
    </div>
  </div>
</template>
