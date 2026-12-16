<script setup>
// 일정 화면 전체: 서버에서 행사를 불러오고, 검색·필터 상태를 들고, 관리자라면 추가·수정·삭제까지 연결한다.
import { computed, onMounted, reactive, ref } from 'vue'
import EventCard from './components/EventCard.vue'
import EventForm from './components/EventForm.vue'
import LoginDialog from './components/LoginDialog.vue'
import AdminPanel from './components/AdminPanel.vue'
import { CATS, META, FALLBACK_EVENTS } from './config'
import { utc, parts, wd, daysUntil, isPast } from './dateUtil'
import { hasSupabase } from './supabase'
import { auth, initAuth, signOut } from './auth'
import { fetchEvents, createEvent, updateEvent, deleteEvent } from './api'

const FILTERS = [{ id: 'all', label: '전체' }, ...CATS]

// ---- 행사 데이터 ----
const events = ref([])
const loading = ref(true)
const usingFallback = ref(false) // 서버 대신 내장 데이터를 보여 주는 중인지
const loadError = ref('')

async function load() {
  loading.value = true
  if (!hasSupabase) {
    events.value = FALLBACK_EVENTS
    usingFallback.value = true
    loading.value = false
    return
  }
  try {
    events.value = await fetchEvents()
    usingFallback.value = false
    loadError.value = ''
  } catch (e) {
    events.value = FALLBACK_EVENTS
    usingFallback.value = true
    loadError.value = e.message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  initAuth()
  load()
})

const dated = computed(() => events.value.filter((e) => !e.undated))
const undated = computed(() => events.value.filter((e) => e.undated))

// ---- 검색·필터 ----
const state = reactive({ q: '', cat: 'all', month: 'all', hidePast: true })

const monthOptions = computed(() =>
  [...new Set(dated.value.map((e) => e.start.slice(0, 7)))].sort().map((k) => ({
    value: k,
    label: `${k.slice(0, 4)}년 ${Number(k.slice(5))}월`,
  })),
)

const nextEvent = computed(
  () => dated.value.filter((e) => !isPast(e)).sort((a, b) => utc(a.start) - utc(b.start))[0] ?? null,
)

const matches = (ev) => {
  if (state.cat !== 'all' && !ev.cats.includes(state.cat)) return false
  const q = state.q.trim().toLowerCase()
  if (q) {
    const hay = [ev.title, ev.place, ev.ticket, ev.when, ...(ev.notes ?? [])].join(' ').toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

const groups = computed(() => {
  if (state.month === 'undated') return []
  const items = dated.value
    .filter((ev) => {
      if (state.hidePast && isPast(ev)) return false
      if (state.month !== 'all' && ev.start.slice(0, 7) !== state.month) return false
      return matches(ev)
    })
    .sort((a, b) => utc(a.start) - utc(b.start))

  const map = new Map()
  for (const ev of items) {
    const key = ev.start.slice(0, 7)
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(ev)
  }
  return [...map].map(([key, list]) => ({
    key,
    label: `${key.slice(0, 4)}년 ${Number(key.slice(5))}월`,
    items: list,
  }))
})

const undatedList = computed(() => {
  if (state.month !== 'all' && state.month !== 'undated') return []
  return undated.value.filter(matches).sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0))
})

const isEmpty = computed(() => !groups.value.length && !undatedList.value.length)

// ---- 관리자 기능 ----
// 서버에서 불러온 데이터일 때만 수정할 수 있다. (내장 데이터에는 id 가 없다)
const canEdit = computed(() => auth.isAdmin && !usingFallback.value)

const showLogin = ref(false)
const showAdmins = ref(false)
const form = reactive({ open: false, target: null, busy: false, error: '' })
const notice = reactive({ text: '', isError: false })
let noticeTimer = null

function flash(text, isError = false) {
  notice.text = text
  notice.isError = isError
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.text = ''), 4000)
}

function openCreate() {
  form.target = null
  form.error = ''
  form.open = true
}
function openEdit(ev) {
  form.target = ev
  form.error = ''
  form.open = true
}
function closeForm() {
  if (form.busy) return
  form.open = false
}

async function onSave(payload) {
  const editing = !!form.target
  form.busy = true
  form.error = ''
  try {
    if (editing) await updateEvent(form.target.id, payload)
    else await createEvent(payload)
    await load()
    form.open = false
    flash(editing ? '수정했습니다.' : '추가했습니다.')
  } catch (e) {
    form.error = e.message
  } finally {
    form.busy = false
  }
}

async function onRemove(ev) {
  if (!window.confirm(`"${ev.title}" 행사를 삭제할까요? 되돌릴 수 없습니다.`)) return
  try {
    await deleteEvent(ev.id)
    await load()
    flash('삭제했습니다.')
  } catch (e) {
    flash(e.message, true)
  }
}
</script>

<template>
  <div class="wrap">
    <header>
      <h1>서브컬처 행사 일정</h1>
      <p class="asof">
        정리 기준 {{ META.asOf }} · 확정 {{ dated.length }}개 · 날짜 미정 {{ undated.length }}개
      </p>
    </header>

    <!-- 관리자 바: 로그인한 경우에만 -->
    <div v-if="auth.user" class="adminbar">
      <span class="who">
        {{ auth.user.email }}
        <em v-if="!auth.isAdmin"> · 관리자 권한이 없는 계정입니다</em>
        <em v-else-if="usingFallback"> · 서버에 연결되지 않아 수정할 수 없습니다</em>
      </span>
      <div class="adminbtns">
        <button v-if="canEdit" type="button" class="btn small primary" @click="openCreate">+ 행사 추가</button>
        <button v-if="auth.isAdmin" type="button" class="btn small" @click="showAdmins = true">관리자 관리</button>
        <button type="button" class="btn small" @click="signOut">로그아웃</button>
      </div>
    </div>

    <p v-if="usingFallback" class="banner">
      <template v-if="!loading && !hasSupabase">서버가 연결되지 않아 내장 데이터를 보여 줍니다. (.env.local 설정이 필요합니다)</template>
      <template v-else-if="!loading">서버에서 행사를 불러오지 못해 내장 데이터를 보여 줍니다. {{ loadError }}</template>
    </p>
    <p v-if="notice.text" class="toast" :class="{ bad: notice.isError }" role="status">{{ notice.text }}</p>

    <div v-if="nextEvent" class="next">
      <span class="label">다음 행사</span>
      <b>{{ daysUntil(nextEvent.start) <= 0 ? '진행 중' : `D-${daysUntil(nextEvent.start)}` }}</b>
      <span>
        {{ nextEvent.title }} · {{ parts(nextEvent.start).m }}.{{ parts(nextEvent.start).d }}({{ wd(nextEvent.start) }})
      </span>
    </div>

    <div class="controls">
      <div class="fields">
        <input
          v-model="state.q"
          class="search"
          type="search"
          placeholder="행사명, 장소, 예매처로 검색"
          aria-label="행사 검색"
          autocomplete="off"
        />
        <select v-model="state.month" class="select" aria-label="기간">
          <option value="all">전체 기간</option>
          <option v-for="m in monthOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
          <option value="undated">날짜 미정 (예상)</option>
        </select>
      </div>

      <div class="row" role="group" aria-label="카테고리">
        <button
          v-for="c in FILTERS"
          :key="c.id"
          type="button"
          class="chip"
          :aria-pressed="state.cat === c.id"
          @click="state.cat = c.id"
        >
          <span v-if="c.varName" class="dot" :style="{ '--dot': `var(${c.varName})` }"></span>
          {{ c.label }}
        </button>
      </div>

      <label class="toggle">
        <input v-model="state.hidePast" type="checkbox" />
        지난 행사 숨기기
      </label>
    </div>

    <div v-if="loading" class="empty">불러오는 중…</div>
    <div v-else-if="isEmpty" class="empty">
      {{ events.length ? '조건에 맞는 행사가 없습니다.' : '등록된 행사가 없습니다.' }}
    </div>

    <!-- 확정 일정: 월별 -->
    <section v-for="g in groups" :key="g.key" class="month">
      <h2>
        {{ g.label }}<span class="count">{{ g.items.length }}개</span>
      </h2>
      <EventCard
        v-for="(ev, i) in g.items"
        :key="ev.id || g.key + i"
        :ev="ev"
        :editable="canEdit"
        @edit="openEdit"
        @remove="onRemove"
      />
    </section>

    <!-- 날짜 미정: 과거 기록으로 추정한 예상 시기 -->
    <section v-if="undatedList.length" class="month">
      <h2>
        날짜 미정 · 과거 기록에 따른 예상 시기<span class="count">{{ undatedList.length }}개</span>
      </h2>
      <p class="undated-note">
        <span v-for="n in META.undatedNotices" :key="n">※ {{ n }}</span>
      </p>
      <EventCard
        v-for="(ev, i) in undatedList"
        :key="ev.id || 'u' + i"
        :ev="ev"
        :editable="canEdit"
        @edit="openEdit"
        @remove="onRemove"
      />
    </section>

    <footer>
      <ul>
        <li v-for="n in META.notices" :key="n">{{ n }}</li>
      </ul>
      <button v-if="hasSupabase && !auth.user" type="button" class="adminlink" @click="showLogin = true">관리자 로그인</button>
    </footer>

    <LoginDialog v-if="showLogin" @close="showLogin = false" />
    <AdminPanel v-if="showAdmins" @close="showAdmins = false" />
    <EventForm
      v-if="form.open"
      :event="form.target"
      :busy="form.busy"
      :error="form.error"
      @save="onSave"
      @cancel="closeForm"
    />
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&family=Space+Grotesk:wght@500;700&display=swap');

/* 전역: 색 토큰과 라이트/다크 테마. 카드·팝업 안에서도 var(--ink) 처럼 이름만 쓰면 테마를 따라간다. */
:root {
  --bg: #f2f4f8;
  --surface: #ffffff;
  --ink: #141a2e;
  --muted: #5b6479;
  --line: #d5dbe8;
  --accent: #e0307a;
  --c-cos: #d12a72;
  --c-kura: #a86200;
  --c-doujin: #0b7f78;
  --c-anime: #7a3fc4;
  --c-game: #2a55cc;
  --c-etc: #5b6479;
  --f-display: 'Space Grotesk', 'Noto Sans KR', system-ui, sans-serif;
  --f-body: 'Noto Sans KR', system-ui, -apple-system, 'Segoe UI', sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
    --bg: #0f1322;
    --surface: #171c30;
    --ink: #edf0f8;
    --muted: #9aa3ba;
    --line: #2a3150;
    --accent: #ff5c9e;
    --c-cos: #ff6aa8;
    --c-kura: #f2a93b;
    --c-doujin: #3ccfc4;
    --c-anime: #b792ff;
    --c-game: #7aa0ff;
    --c-etc: #9aa3ba;
    color-scheme: dark;
  }
}
:root[data-theme='dark'] {
  --bg: #0f1322;
  --surface: #171c30;
  --ink: #edf0f8;
  --muted: #9aa3ba;
  --line: #2a3150;
  --accent: #ff5c9e;
  --c-cos: #ff6aa8;
  --c-kura: #f2a93b;
  --c-doujin: #3ccfc4;
  --c-anime: #b792ff;
  --c-game: #7aa0ff;
  --c-etc: #9aa3ba;
  color-scheme: dark;
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--f-body);
  font-size: 15px;
  line-height: 1.55;
  padding: 28px max(16px, env(safe-area-inset-right, 0px)) 56px max(16px, env(safe-area-inset-left, 0px));
}

/* 모든 컴포넌트가 함께 쓰는 버튼 */
.btn {
  font: inherit;
  font-size: 14px;
  padding: 8px 14px;
  border-radius: 8px;
  cursor: pointer;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
}
.btn.small {
  font-size: 13px;
  padding: 5px 10px;
}
.btn.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--bg);
  font-weight: 700;
}
.btn.danger {
  color: var(--accent);
  border-color: var(--accent);
}
.btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>

<style scoped>
.wrap {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}
header {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
h1 {
  font-family: var(--f-display);
  font-size: clamp(26px, 6vw, 36px);
  line-height: 1.15;
  margin: 0;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
.asof {
  color: var(--muted);
  font-size: 13px;
  margin: 0;
}
.adminbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--accent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--accent) 8%, transparent);
  font-size: 13px;
}
.who {
  min-width: 0;
  overflow-wrap: anywhere;
}
.who em {
  color: var(--muted);
  font-style: normal;
}
.adminbtns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.banner {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--muted);
  border: 1px dashed var(--muted);
  border-radius: 8px;
}
.toast {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  border-radius: 8px;
  border: 1px solid var(--c-doujin);
  color: var(--c-doujin);
}
.toast.bad {
  border-color: var(--accent);
  color: var(--accent);
}
.next {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border: 1px solid var(--line);
  background: var(--surface);
  border-radius: 8px;
  font-size: 14px;
}
.next b {
  font-family: var(--f-display);
  color: var(--accent);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.next .label {
  color: var(--muted);
  font-size: 12px;
  letter-spacing: 0.06em;
}
.controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 190px);
  gap: 10px;
}
.search,
.select {
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  font: inherit;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.search:focus-visible,
.select:focus-visible,
.chip:focus-visible,
.toggle input:focus-visible,
.adminlink:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.chip {
  font: inherit;
  font-size: 13px;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.chip .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--dot, var(--muted));
}
.chip[aria-pressed='true'] {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}
.chip[aria-pressed='true'] .dot {
  box-shadow: 0 0 0 1.5px var(--bg);
}
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
  cursor: pointer;
  align-self: flex-start;
}
.toggle input {
  accent-color: var(--accent);
  width: 16px;
  height: 16px;
}
.month {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 22px;
}
.month h2 {
  font-family: var(--f-display);
  font-size: 15px;
  font-weight: 700;
  margin: 6px 0 0;
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: var(--muted);
  letter-spacing: 0.04em;
}
.month h2 .count {
  font-size: 12px;
  font-weight: 500;
}
.month h2::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
  align-self: center;
}
.undated-note {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--muted);
  border: 1px dashed var(--muted);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.empty {
  text-align: center;
  color: var(--muted);
  padding: 40px 0;
  border: 1px dashed var(--line);
  border-radius: 10px;
}
footer {
  font-size: 12.5px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
footer ul {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.adminlink {
  font: inherit;
  font-size: 12.5px;
  align-self: flex-start;
  background: none;
  border: none;
  padding: 0;
  color: var(--muted);
  text-decoration: underline;
  cursor: pointer;
}
@media (max-width: 480px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .chip {
    transition: background 0.15s, color 0.15s;
  }
}
</style>
