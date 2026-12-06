<script setup lang="ts">
const { path, alt = '' } = defineProps<{
  path: string
  alt?: string
}>()
</script>

<template>
  <ImageCenter classes="h-420px" :path="path" :alt="alt" />
</template>
