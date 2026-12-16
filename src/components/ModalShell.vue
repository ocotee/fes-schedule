<script setup>
// 로그인, 행사 편집, 관리자 관리 창이 함께 쓰는 팝업 틀.
import { onBeforeUnmount, onMounted } from 'vue'

defineProps({
  title: { type: String, required: true },
  wide: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])

const onKey = (e) => {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden' // 팝업 뒤 화면이 같이 스크롤되지 않게
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="overlay">
    <div class="dialog" :class="{ wide }" role="dialog" aria-modal="true" :aria-label="title">
      <header class="dlg-head">
        <h2>{{ title }}</h2>
        <button type="button" class="x" aria-label="닫기" @click="emit('close')">✕</button>
      </header>
      <div class="dlg-body"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(10, 14, 28, 0.55);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  overflow-y: auto;
  padding: 24px max(16px, env(safe-area-inset-right, 0px)) 24px max(16px, env(safe-area-inset-left, 0px));
}
.dialog {
  width: 100%;
  max-width: 420px;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 12px;
  margin: auto 0;
}
.dialog.wide {
  max-width: 640px;
}
.dlg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line);
}
.dlg-head h2 {
  margin: 0;
  font-family: var(--f-display);
  font-size: 17px;
}
.x {
  font: inherit;
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
}
.x:focus-visible {
  outline: 2px solid var(--accent);
}
.dlg-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>
