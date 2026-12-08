<script setup lang="ts">
import { computed } from 'vue'
import { assetUrl } from '../utils/asset-url'
import { formatHashtag, hashtagQrPath, useDeckHashtag } from '../utils/hashtag'

const hashtag = useDeckHashtag()
const gopherSrc = assetUrl('/images/common/gopher_only.png')
const hashtagQrSrc = computed(() => assetUrl(hashtagQrPath(hashtag.value)))
</script>

<template>
  <div
    class="cover-layout w-full h-full flex flex-col justify-center px-20 relative overflow-hidden"
  >
    <div class="stripe" />
    <img :src="gopherSrc" class="gopher" alt="" />
    <div class="absolute right-8 top-8 z-20 w-52 text-center">
      <XHashtag :hashtag="hashtag" />
      <img
        :src="hashtagQrSrc"
        class="mt-0 w-full"
        :alt="`Xのハッシュタグ ${formatHashtag(hashtag)} のページを開くQRコード`"
      />
    </div>
    <div class="content relative z-10 max-w-140">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.cover-layout {
  background: #ffffff;
}

.stripe {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    135deg,
    var(--tamachi-teal) 0%,
    var(--tamachi-teal) 38%,
    transparent 38.5%
  );
  opacity: 0.12;
}

.gopher {
  position: absolute;
  right: 40px;
  bottom: 30px;
  width: 280px;
  opacity: 0.94;
  transform: rotate(-6deg);
}

.content :deep(h1) {
  font-size: 3rem;
  font-weight: 800;
  color: var(--tamachi-ink);
  line-height: 1.2;
  margin: 0;
}

.content :deep(p) {
  font-size: 1.25rem;
  color: var(--tamachi-teal-dark);
}
</style>
