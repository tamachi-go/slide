<script setup lang="ts">
import { computed } from 'vue'
import { assetUrl } from '../utils/asset-url'

const props = withDefaults(
  defineProps<{
    path: string
    classes?: string
    alt?: string
  }>(),
  {
    classes: '',
    alt: '',
  },
)

const src = computed(() => assetUrl(props.path))
</script>

<template>
  <div class="mt-16px grid place-items-center">
    <img :class="classes" :src="src" :alt="alt" />
  </div>
</template>
