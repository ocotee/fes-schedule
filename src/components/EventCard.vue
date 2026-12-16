<script setup>
// 행사 한 건을 티켓 모양 카드로 그린다.
import { computed } from 'vue'
import { CATS } from '../config'
import { parts, wd, fmtDate, daysUntil, isPast } from '../dateUtil'
import { shareEvent, copyEventLink } from '../share'

const props = defineProps({
  ev: { type: Object, required: true },
  editable: { type: Boolean, default: false }, // 관리자에게만 수정·삭제 버튼을 보여 준다
  highlight: { type: Boolean, default: false }, // 공유 링크로 들어온 행사를 잠깐 강조
})
const emit = defineEmits(['edit', 'remove'])

const catById = (id) => CATS.find((c) => c.id === id)
const catVar = (id) => `var(${catById(id).varName})`

const past = computed(() => isPast(props.ev))

// 왼쪽 날짜 스탬프
const stamp = computed(() => {
  const ev = props.ev
  if (ev.undated) return { top: ev.stamp[0], big: ev.stamp[1], sub: ev.stamp[2], small: true }
  const a = parts(ev.start)
  const b = parts(ev.end)
  let sub = ''
  if (ev.end !== ev.start) {
    sub = a.m === b.m && a.y === b.y ? `→ ${b.d}일 (${wd(ev.end)})` : `→ ${b.m}.${b.d} (${wd(ev.end)})`
  }
  return { top: `${a.m}월 · ${wd(ev.start)}`, big: a.d, sub, small: false }
})

// 오른쪽 위 배지: D-day / 진행 중 / 종료 / 날짜 미정
const dday = computed(() => {
  const ev = props.ev
  if (ev.undated) return { text: '날짜 미정', cls: '' }
  if (past.value) return { text: '종료', cls: '' }
  const diff = daysUntil(ev.start)
  if (diff <= 0) return { text: '진행 중', cls: 'live' }
  return { text: `D-${diff}`, cls: diff <= 14 ? 'soon' : '' }
})

// 예매 오픈·마감 알림
const alerts = computed(() =>
  (props.ev.alerts ?? []).map((a) => {
    const diff = daysUntil(a.date)
    const done = diff < 0
    return {
      kind: a.kind,
      text: a.text,
      done,
      when: fmtDate(a.date) + (a.time ? ` ${a.time}` : ''),
      tail: done ? (a.kind === '예매' ? '오픈됨' : '지남') : diff === 0 ? '오늘' : `D-${diff}`,
    }
  }),
)

// 정보 줄: 값이 있는 것만, '미정'이 들어 있으면 흐리게
const rows = computed(() => {
  const ev = props.ev
  return [
    ev.undated ? ['예상 시기', ev.when] : ['시간', ev.time],
    ['장소', ev.place],
    ['예매처', ev.ticket],
    ['입장료', ev.price],
  ]
    .filter(([, v]) => v)
    .map(([label, value]) => ({ label, value, tbd: value.includes('미정') }))
})
</script>

<template>
  <article
    :id="ev.id ? `e-${ev.id}` : undefined"
    class="ticket"
    :class="{ past, highlight }"
    :style="{ '--cat': catVar(ev.cats[0]) }"
  >
    <div class="stamp">
      <span class="mo">{{ stamp.top }}</span>
      <span class="day" :class="{ small: stamp.small }">{{ stamp.big }}</span>
      <span v-if="stamp.sub" class="to">{{ stamp.sub }}</span>
    </div>

    <div class="body">
      <div class="top">
        <h3 class="title">{{ ev.title }}</h3>
        <span class="dday" :class="dday.cls">{{ dday.text }}</span>
      </div>

      <div class="tags">
        <span v-for="id in ev.cats" :key="id" class="tag" :style="{ '--tc': catVar(id) }">
          {{ catById(id).label }}
        </span>
        <span v-if="ev.estimate" class="tag est">예상</span>
      </div>

      <div v-for="a in alerts" :key="a.kind + a.when" class="alert" :class="{ done: a.done }">
        <b>{{ a.kind }}</b>{{ a.when }} {{ a.text }} · <span class="d">{{ a.tail }}</span>
      </div>

      <dl v-if="rows.length" class="info">
        <template v-for="r in rows" :key="r.label">
          <dt>{{ r.label }}</dt>
          <dd :class="{ tbd: r.tbd }">{{ r.value }}</dd>
        </template>
      </dl>

      <ul v-if="ev.notes && ev.notes.length" class="notes">
        <li v-for="n in ev.notes" :key="n">{{ n }}</li>
      </ul>

      <div class="actions">
        <a v-if="ev.link" class="link" :href="ev.link" target="_blank" rel="noopener noreferrer">
          {{ ev.linkLabel || '자세히 보기' }} ↗
        </a>
        <template v-if="ev.id">
          <button type="button" class="act" :aria-label="`${ev.title} 공유하기`" @click="shareEvent(ev)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
            공유
          </button>
          <button type="button" class="act" :aria-label="`${ev.title} 링크 복사`" @click="copyEventLink(ev)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>
            링크
          </button>
        </template>
      </div>

      <div v-if="editable" class="admin-actions">
        <button type="button" class="btn small" @click="emit('edit', ev)">수정</button>
        <button type="button" class="btn small danger" @click="emit('remove', ev)">삭제</button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.ticket {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}
.ticket.past {
  opacity: 0.55;
}
.stamp {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14px 6px;
  border-right: 2px dashed var(--line);
  text-align: center;
  background: color-mix(in srgb, var(--cat, var(--accent)) 9%, transparent);
}
.stamp .mo {
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 0.04em;
}
.stamp .day {
  font-family: var(--f-display);
  font-size: 36px;
  font-weight: 700;
  line-height: 1.05;
  color: var(--cat, var(--accent));
  font-variant-numeric: tabular-nums;
}
.stamp .day.small {
  font-size: 22px;
  line-height: 1.3;
}
.stamp .to {
  font-size: 11px;
  color: var(--muted);
  margin-top: 2px;
}
.body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
.title {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.35;
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.dday {
  font-family: var(--f-display);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--line);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.dday.soon {
  color: var(--bg);
  background: var(--accent);
  border-color: var(--accent);
}
.dday.live {
  color: var(--c-doujin);
  border-color: var(--c-doujin);
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 500;
  color: var(--tc);
  background: color-mix(in srgb, var(--tc) 13%, transparent);
}
.tag.est {
  color: var(--muted);
  background: transparent;
  border: 1px dashed var(--muted);
}
.info {
  margin: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 3px 12px;
  font-size: 13.5px;
}
.info dt {
  color: var(--muted);
  white-space: nowrap;
}
.info dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.info dd.tbd {
  color: var(--muted);
}
.notes {
  margin: 0;
  padding-left: 16px;
  font-size: 13px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.alert {
  font-size: 13px;
  padding: 6px 10px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  color: var(--ink);
}
.alert b {
  color: var(--accent);
  margin-right: 4px;
}
.alert .d {
  color: var(--accent);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.alert.done {
  background: transparent;
  border: 1px solid var(--line);
  color: var(--muted);
}
.alert.done b,
.alert.done .d {
  color: var(--muted);
  font-weight: 500;
}
.link {
  font-size: 14px;
  color: var(--accent);
  font-weight: 500;
  text-decoration: none;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 14px;
  margin-top: 2px;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  border-radius: 8px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}
.actions .link {
  margin-top: 0;
}
.act {
  font: inherit;
  font-size: 14px;
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  border-radius: 8px;
  min-height: 44px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.act svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.act:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
@media (hover: hover) {
  .act:hover {
    color: var(--ink);
    border-color: var(--muted);
  }
}
.ticket {
  scroll-margin-top: 16px;
}
.ticket.highlight {
  opacity: 1;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 35%, transparent);
}
@media (prefers-reduced-motion: no-preference) {
  .ticket {
    transition: box-shadow 0.6s, border-color 0.6s;
  }
}
.admin-actions {
  display: flex;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}
.link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
@media (max-width: 480px) {
  .ticket {
    grid-template-columns: 68px minmax(0, 1fr);
  }
  .stamp .day {
    font-size: 30px;
  }
  .stamp .day.small {
    font-size: 18px;
  }
  .body {
    padding: 12px;
  }
}
</style>
