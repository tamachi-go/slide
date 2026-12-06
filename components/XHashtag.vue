<script setup lang="ts">
import { assetUrl } from '../utils/asset-url'

const logoSrc = assetUrl('/images/common/x_logo.png')
</script>

<template>
  <div
    class="flex items-center justify-center gap-2 text-sm font-bold text-[color:var(--tamachi-teal-dark)]"
  >
    <img :src="logoSrc" class="h-4 w-4" alt="X" />
    <span>#tamachigo</span>
  </div>
</template>
