<script setup lang="ts">
import { assetUrl } from '../utils/asset-url'

const {
  path,
  classes = '',
  alt = '',
} = defineProps<{
  path: string
  classes?: string
  alt?: string
}>()
</script>

<template>
  <div class="mt-16px grid place-items-center">
    <img :class="classes" :src="assetUrl(path)" :alt="alt" />
  </div>
</template>
