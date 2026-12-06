<script setup lang="ts">
const { note = '' } = defineProps<{
  note?: string
}>()
</script>

<template>
  <SplitImage
    path="/images/common/tamachi_area.png"
    alt="田町駅を中心に半径約20kmの円と「田」の字を重ねた地図"
  >
    <div class="text-[1.6rem]">
      田町駅から半径約20km(20060102150405nm)の<br />Golangコミュニティ
      <ul>
        <li>Golangに限らずGopherのためになる話ならOK</li>
        <li>気軽に登壇できる場所</li>
        <li>初参加・Go初学者も歓迎!</li>
        <li v-if="note">{{ note }}</li>
      </ul>
    </div>
  </SplitImage>
</template>
