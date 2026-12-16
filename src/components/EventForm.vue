<script setup>
// 행사 추가·수정 폼. event 가 있으면 수정, 없으면 새 행사.
// 저장은 부모가 처리한다: 검사를 통과하면 save 이벤트로 값을 올려 보내고, busy/error 로 진행 상태를 받는다.
import { computed, reactive, ref } from 'vue'
import ModalShell from './ModalShell.vue'
import { CATS } from '../config'

const props = defineProps({
  event: { type: Object, default: null },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
})
const emit = defineEmits(['save', 'cancel'])

const isEdit = computed(() => !!props.event)
const src = props.event || {}

const f = reactive({
  mode: src.undated ? 'undated' : 'dated',
  title: src.title || '',
  cats: [...(src.cats || [])],
  start: src.start || '',
  end: src.end || '',
  sort: src.sort || '',
  stamp: [(src.stamp && src.stamp[0]) || '예상', (src.stamp && src.stamp[1]) || '', (src.stamp && src.stamp[2]) || ''],
  when: src.when || '',
  estimate: !!src.estimate,
  time: src.time || '',
  place: src.place || '',
  ticket: src.ticket || '',
  price: src.price || '',
  link: src.link || '',
  linkLabel: src.linkLabel || '',
  notes: (src.notes || []).join('\n'),
  alerts: (src.alerts || []).map((a) => ({ kind: a.kind || '예매', date: a.date || '', time: a.time || '', text: a.text || '' })),
})

const localError = ref('')

const addAlert = () => f.alerts.push({ kind: '예매', date: '', time: '', text: '' })
const removeAlert = (i) => f.alerts.splice(i, 1)

function fail(msg) {
  localError.value = msg
}

function submit() {
  localError.value = ''
  const title = f.title.trim()
  if (!title) return fail('행사명을 입력해 주세요.')
  if (!f.cats.length) return fail('카테고리를 하나 이상 선택해 주세요.')

  const out = {
    title,
    cats: [...f.cats],
    undated: f.mode === 'undated',
    estimate: f.estimate,
    time: f.time.trim(),
    place: f.place.trim(),
    ticket: f.ticket.trim(),
    price: f.price.trim(),
    link: f.link.trim(),
    linkLabel: f.linkLabel.trim(),
    notes: f.notes.split('\n').map((n) => n.trim()).filter(Boolean),
  }

  if (out.link && !/^https?:\/\//i.test(out.link)) return fail('링크는 http:// 또는 https:// 로 시작해야 합니다.')

  if (out.undated) {
    if (!/^\d{4}-\d{2}$/.test(f.sort)) return fail('정렬용 예상 월을 선택해 주세요.')
    if (!f.stamp[1].trim()) return fail('스탬프 가운데 칸(큰 글자)을 입력해 주세요.')
    out.sort = f.sort
    out.stamp = f.stamp.map((s) => s.trim())
    out.when = f.when.trim()
  } else {
    if (!f.start) return fail('시작일을 입력해 주세요.')
    out.start = f.start
    out.end = f.end || f.start
    if (out.end < out.start) return fail('종료일이 시작일보다 빠릅니다.')
  }

  const alerts = []
  for (const a of f.alerts) {
    const empty = !a.date && !a.text.trim() && !a.time.trim()
    if (empty) continue
    if (!a.date || !a.text.trim()) return fail('예매·마감 알림은 날짜와 내용을 모두 입력해 주세요.')
    alerts.push({ kind: a.kind, date: a.date, ...(a.time.trim() ? { time: a.time.trim() } : {}), text: a.text.trim() })
  }
  out.alerts = alerts

  emit('save', out)
}
</script>

<template>
  <ModalShell :title="isEdit ? '행사 수정' : '행사 추가'" wide @close="emit('cancel')">
    <form class="form" novalidate @submit.prevent="submit">
      <label class="field">
        행사명
        <input v-model="f.title" type="text" required />
      </label>

      <fieldset>
        <legend>카테고리 <small>(처음 고른 것이 카드 색이 됩니다)</small></legend>
        <div class="checks">
          <label v-for="c in CATS" :key="c.id" class="check">
            <input v-model="f.cats" type="checkbox" :value="c.id" />
            <span class="dot" :style="{ background: `var(${c.varName})` }"></span>{{ c.label }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>날짜</legend>
        <div class="checks">
          <label class="check"><input v-model="f.mode" type="radio" value="dated" /> 날짜 확정</label>
          <label class="check"><input v-model="f.mode" type="radio" value="undated" /> 날짜 미정 (예상)</label>
        </div>

        <div v-if="f.mode === 'dated'" class="grid2">
          <label class="field">시작일<input v-model="f.start" type="date" /></label>
          <label class="field">종료일<input v-model="f.end" type="date" :min="f.start" /></label>
        </div>

        <div v-else class="stack">
          <label class="field">정렬용 예상 월<input v-model="f.sort" type="month" /></label>
          <div class="grid3">
            <label class="field">스탬프 위<input v-model="f.stamp[0]" type="text" placeholder="예상" /></label>
            <label class="field">스탬프 가운데<input v-model="f.stamp[1]" type="text" placeholder="7월" /></label>
            <label class="field">스탬프 아래<input v-model="f.stamp[2]" type="text" placeholder="중순" /></label>
          </div>
          <label class="field">예상 시기 설명<input v-model="f.when" type="text" placeholder="7월 중순 (07.17(토)~07.18(일) 전후)" /></label>
        </div>

        <label class="check"><input v-model="f.estimate" type="checkbox" /> ‘예상’ 태그 표시</label>
      </fieldset>

      <div class="grid2">
        <label class="field">시간<input v-model="f.time" type="text" placeholder="10:00~18:00" /></label>
        <label class="field">장소<input v-model="f.place" type="text" placeholder="미정이면 ‘미정’" /></label>
        <label class="field">예매처<input v-model="f.ticket" type="text" /></label>
        <label class="field">입장료<input v-model="f.price" type="text" /></label>
        <label class="field">링크<input v-model="f.link" type="url" placeholder="https://" /></label>
        <label class="field">링크 이름<input v-model="f.linkLabel" type="text" placeholder="티켓 예매" /></label>
      </div>

      <label class="field">
        메모 <small>(한 줄에 하나씩)</small>
        <textarea v-model="f.notes" rows="3"></textarea>
      </label>

      <fieldset>
        <legend>예매·마감 알림</legend>
        <div v-for="(a, i) in f.alerts" :key="i" class="alert-row">
          <select v-model="a.kind" aria-label="종류">
            <option>예매</option>
            <option>마감</option>
            <option>할인</option>
          </select>
          <input v-model="a.date" type="date" aria-label="날짜" />
          <input v-model="a.time" type="text" placeholder="시간 (선택)" aria-label="시간" />
          <input v-model="a.text" type="text" placeholder="예매 시작" aria-label="내용" />
          <button type="button" class="btn small" @click="removeAlert(i)">삭제</button>
        </div>
        <button type="button" class="btn small" @click="addAlert">+ 알림 추가</button>
      </fieldset>

      <p v-if="localError || error" class="err" role="alert">{{ localError || error }}</p>

      <div class="actions">
        <button type="button" class="btn" :disabled="busy" @click="emit('cancel')">취소</button>
        <button type="submit" class="btn primary" :disabled="busy">{{ busy ? '저장 중…' : '저장' }}</button>
      </div>
    </form>
  </ModalShell>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--muted);
  min-width: 0;
}
input[type='text'],
input[type='url'],
input[type='date'],
input[type='month'],
textarea,
select {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 9px 10px;
  min-width: 0;
  width: 100%;
}
textarea {
  resize: vertical;
}
input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
fieldset {
  border: 1px solid var(--line);
  border-radius: 8px;
  margin: 0;
  padding: 10px 12px 12px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
legend {
  font-size: 13px;
  color: var(--muted);
  padding: 0 6px;
}
legend small,
.field small {
  font-weight: 400;
}
.checks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--ink);
  cursor: pointer;
}
.check input {
  accent-color: var(--accent);
  width: 16px;
  height: 16px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.grid2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.alert-row {
  display: grid;
  grid-template-columns: 76px 140px minmax(0, 1fr) minmax(0, 1.4fr) auto;
  gap: 8px;
  align-items: center;
}
.err {
  margin: 0;
  color: var(--accent);
  font-size: 13px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
@media (max-width: 560px) {
  .grid2,
  .grid3 {
    grid-template-columns: minmax(0, 1fr);
  }
  .alert-row {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .alert-row input[aria-label='내용'] {
    grid-column: 1 / -1;
  }
}
</style>
