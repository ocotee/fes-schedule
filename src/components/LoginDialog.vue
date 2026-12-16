<script setup>
// 관리자 로그인 창. 계정은 Supabase 대시보드에서 만든 이메일·비밀번호를 쓴다.
import { ref } from 'vue'
import ModalShell from './ModalShell.vue'
import { signIn } from '../auth'

const emit = defineEmits(['close'])

const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function submit() {
  busy.value = true
  error.value = ''
  const message = await signIn(email.value.trim(), password.value)
  busy.value = false
  if (message) error.value = message
  else emit('close')
}
</script>

<template>
  <ModalShell title="관리자 로그인" @close="emit('close')">
    <form class="form" @submit.prevent="submit">
      <label>
        이메일
        <input v-model="email" type="email" required autocomplete="username" />
      </label>
      <label>
        비밀번호
        <input v-model="password" type="password" required autocomplete="current-password" />
      </label>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <button type="submit" class="btn primary" :disabled="busy">{{ busy ? '로그인 중…' : '로그인' }}</button>
    </form>
  </ModalShell>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--muted);
}
input {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  min-width: 0;
}
input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.err {
  margin: 0;
  color: var(--accent);
  font-size: 13px;
}
</style>
