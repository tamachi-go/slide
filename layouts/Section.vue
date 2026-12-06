<template>
  <div
    class="section-layout w-full h-full flex flex-col items-center justify-center px-20 text-center relative overflow-hidden"
  >
    <div class="bar" />
    <div class="content relative z-10 max-w-160">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.section-layout {
  background: var(--tamachi-teal);
}

.bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 12px;
  background: var(--tamachi-teal-dark);
}

.content :deep(h1) {
  font-size: 2.75rem;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.3;
  margin: 0;
}

.content :deep(p) {
  margin-top: 0.5rem;
  font-size: 1.1rem;
  color: var(--tamachi-teal-pale);
}
</style>
