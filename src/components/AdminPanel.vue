<script setup>
// 관리자 목록 보기, 추가, 삭제. 추가하려는 사람은 Supabase 대시보드에서 먼저 계정을 만들어 둬야 한다.
import { onMounted, ref } from 'vue'
import ModalShell from './ModalShell.vue'
import { addAdmin, listAdmins, removeAdmin } from '../api'
import { auth } from '../auth'

const emit = defineEmits(['close'])

const admins = ref([])
const email = ref('')
const busy = ref(false)
const error = ref('')

async function load() {
  try {
    admins.value = await listAdmins()
  } catch (e) {
    error.value = e.message
  }
}
onMounted(load)

async function add() {
  busy.value = true
  error.value = ''
  try {
    await addAdmin(email.value)
    email.value = ''
    await load()
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

async function remove(a) {
  if (!window.confirm(`${a.email} 의 관리자 권한을 삭제할까요?`)) return
  error.value = ''
  try {
    await removeAdmin(a.user_id)
    await load()
  } catch (e) {
    error.value = e.message
  }
}
</script>

<template>
  <ModalShell title="관리자 관리" @close="emit('close')">
    <ul class="list">
      <li v-for="a in admins" :key="a.user_id">
        <span class="mail">{{ a.email }}<em v-if="a.user_id === auth.user?.id"> (나)</em></span>
        <button v-if="a.user_id !== auth.user?.id" type="button" class="btn small danger" @click="remove(a)">삭제</button>
      </li>
    </ul>

    <form class="add" @submit.prevent="add">
      <label>
        관리자로 추가할 이메일
        <input v-model="email" type="email" required placeholder="example@email.com" />
      </label>
      <button type="submit" class="btn primary" :disabled="busy">추가</button>
    </form>
    <p class="hint">먼저 Supabase 대시보드 Authentication &gt; Users 에서 사용자를 만들어 두어야 합니다.</p>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </ModalShell>
</template>

<style scoped>
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.mail {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 14px;
}
.mail em {
  color: var(--muted);
  font-style: normal;
}
.add {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}
.add label {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--muted);
}
.add input {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  min-width: 0;
}
.add input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.hint {
  margin: 0;
  font-size: 12.5px;
  color: var(--muted);
}
.err {
  margin: 0;
  color: var(--accent);
  font-size: 13px;
}
</style>
