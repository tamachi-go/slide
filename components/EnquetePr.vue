<script setup lang="ts">
const { path } = defineProps<{
  path: string
}>()
</script>

<template>
  <ImageCenter classes="h-420px" :path="path" />
</template>
