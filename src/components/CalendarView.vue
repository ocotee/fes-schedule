<script setup>
// 월간 캘린더: 날짜를 누르면 그날 열리는 행사를 아래에 카드로 보여 준다.
// 좁은 화면(휴대폰)에서는 칸에 색 점만, 넓은 화면에서는 행사 이름 막대를 그린다.
import { computed, nextTick, ref, watch } from "vue";
import EventCard from "@/components/EventCard.vue";
import { catVar } from "@/config";
import { parts, wd, today, pad, fmtMonth } from "@/dateUtil";

const emit = defineEmits(["month"])
const props = defineProps({
  initialMonth: { type: String, required: true },
  events: { type: Array, required: true }, // 날짜가 있는 행사만 (검색·카테고리 조건 적용 후)
});

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const MAX_IN_CELL = 3;

const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// 보고 있는 달 { y, m } 과 고른 날짜 'YYYY-MM-DD'
const view = ref(parts(props.initialMonth + "-01"));
const selected = ref(today.value);

const monthKey = computed(() => `${view.value.y}-${pad(view.value.m)}`);
const monthLabel = computed(() => fmtMonth(monthKey.value));

// 하루에 걸쳐 있는 행사들 (여러 날 행사는 기간 안의 모든 날에 들어간다)
const sorted = computed(() =>
  [...props.events].sort(
    (a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end) || a.title.localeCompare(b.title),
  ),
);
const eventsOn = (day) => sorted.value.filter((ev) => ev.start <= day && day <= ev.end);

// 달력 칸: 앞뒤 달의 날짜까지 채워 주 단위로 자른다
const weeks = computed(() => {
  const { y, m } = view.value;
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const total = Math.ceil((first + last) / 7) * 7;
  const cells = [];
  for (let i = 0; i < total; i++) {
    const dt = new Date(Date.UTC(y, m - 1, 1 - first + i));
    const day = ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    const list = eventsOn(day);
    cells.push({
      day,
      d: dt.getUTCDate(),
      dow: dt.getUTCDay(),
      inMonth: dt.getUTCMonth() + 1 === m,
      isToday: day === today.value,
      isPast: day < today.value,
      list,
      shown: list.slice(0, MAX_IN_CELL).map((ev) => ({
        ev,
        color: catVar(ev.cats[0]),
        isStart: ev.start === day || dt.getUTCDay() === 0,
        isEnd: ev.end === day || dt.getUTCDay() === 6,
      })),
      more: Math.max(0, list.length - MAX_IN_CELL),
    });
  }
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
});

const monthCount = computed(
  () => props.events.filter((ev) => ev.start.slice(0, 7) <= monthKey.value && monthKey.value <= ev.end.slice(0, 7)).length,
);

// 달을 옮기면, 오늘이 그 달이면 오늘을, 아니면 첫 행사 날(없으면 1일)을 고른다
const pickDefault = () => {
  if (today.value.slice(0, 7) === monthKey.value) return (selected.value = today.value);
  const { y, m } = view.value;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (let d = 1; d <= last; d++) {
    const day = ymd(y, m, d);
    if (eventsOn(day).length) return (selected.value = day);
  }
  selected.value = ymd(y, m, 1);
};

pickDefault();
watch(monthKey, (month) => emit("month", month));
watch(today, (day, old) => {
  if (selected.value === old) goToday();
});

const go = (delta) => {
  const dt = new Date(Date.UTC(view.value.y, view.value.m - 1 + delta, 1));
  view.value = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1 };
  pickDefault();
};
const goToday = () => {
  view.value = { y: parts(today.value).y, m: parts(today.value).m };
  selected.value = today.value;
};

const pick = (cell) => {
  if (!cell.inMonth) {
    const p = parts(cell.day);
    view.value = { y: p.y, m: p.m };
  }
  selected.value = cell.day;
  // 휴대폰에서는 결과가 달력 아래 화면 밖에 뜨기 쉬워서, 행사가 있는 날이면 결과 쪽으로 살짝 내려 준다
  if (cell.list.length) {
    nextTick(() => {
      const el = dayList.value;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top > window.innerHeight - 160) {
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: top - window.innerHeight / 3, behavior: smooth ? "smooth" : "auto" });
      }
    });
  }
};
const dayList = ref(null);

const selectedList = computed(() => eventsOn(selected.value));
const selectedLabel = computed(() => {
  const p = parts(selected.value);
  return `${p.m}월 ${p.d}일 (${wd(selected.value)})`;
});

const cellLabel = (c) => {
  const p = parts(c.day);
  return `${p.m}월 ${p.d}일 ${WEEK[c.dow]}요일${c.isToday ? ", 오늘" : ""}, 행사 ${c.list.length}개`;
};

// 휴대폰에서 좌우로 밀어 달 넘기기
let touch = null;
const onTouchStart = (e) => {
  const t = e.changedTouches[0];
  touch = { x: t.clientX, y: t.clientY };
};
const onTouchEnd = (e) => {
  if (!touch) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touch.x;
  const dy = t.clientY - touch.y;
  touch = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
};
</script>

<template>
  <section class="cal" aria-label="행사 캘린더">
    <div class="bar">
      <button type="button" class="nav" aria-label="이전 달" @click="go(-1)">‹</button>
      <h2 aria-live="polite">
        {{ monthLabel }}<span class="count">{{ monthCount }}개</span>
      </h2>
      <button type="button" class="nav" aria-label="다음 달" @click="go(1)">›</button>
      <button type="button" class="today-btn" @click="goToday">오늘</button>
    </div>

    <div class="grid" role="grid" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
      <div class="row head" role="row">
        <span v-for="(w, i) in WEEK" :key="w" role="columnheader" :class="{ sun: i === 0, sat: i === 6 }">{{ w }}</span>
      </div>
      <div v-for="(week, wi) in weeks" :key="wi" class="row" role="row">
        <button
          v-for="c in week"
          :key="c.day"
          type="button"
          role="gridcell"
          class="cell"
          :class="{ out: !c.inMonth, today: c.isToday, past: c.isPast, sel: c.day === selected, sun: c.dow === 0, sat: c.dow === 6 }"
          :aria-selected="c.day === selected"
          :aria-label="cellLabel(c)"
          @click="pick(c)"
        >
          <span class="num">{{ c.d }}</span>

          <!-- 휴대폰: 색 점 -->
          <span v-if="c.list.length" class="dots" aria-hidden="true">
            <span v-for="s in c.shown" :key="s.ev.title + s.ev.start" class="dot" :style="{ '--cat': s.color }"></span>
            <span v-if="c.more" class="plus">+{{ c.more }}</span>
          </span>

          <!-- 넓은 화면: 행사 이름 막대 -->
          <span v-if="c.list.length" class="bars" aria-hidden="true">
            <span
              v-for="s in c.shown"
              :key="s.ev.title + s.ev.start"
              class="ebar"
              :class="{ start: s.isStart, end: s.isEnd }"
              :style="{ '--cat': s.color }"
              >{{ s.isStart ? (s.ev.estimate ? "[예상] " : "") + s.ev.title : "" }}</span
            >
            <span v-if="c.more" class="more">+{{ c.more }}개</span>
          </span>
        </button>
      </div>
    </div>

    <div ref="dayList" class="day-list">
      <h3>
        {{ selectedLabel }}<span class="count">{{ selectedList.length ? `행사 ${selectedList.length}개` : "" }}</span>
      </h3>
      <p v-if="!selectedList.length" class="none">이 날은 행사가 없습니다.</p>
      <EventCard v-for="ev in selectedList" :key="ev.title + ev.start" :ev="ev" />
    </div>
  </section>
</template>

<style scoped>
.cal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.bar h2 {
  flex: 1;
  margin: 0;
  text-align: center;
  font-family: var(--f-display);
  font-size: 18px;
  display: flex;
  justify-content: center;
  align-items: baseline;
  gap: 8px;
}
.count {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
  font-family: var(--f-body);
}
.nav,
.today-btn {
  font: inherit;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
  min-height: 44px;
  -webkit-tap-highlight-color: transparent;
}
.nav {
  width: 44px;
  font-size: 22px;
  line-height: 1;
}
.today-btn {
  font-size: 13px;
  padding: 0 12px;
  order: -1;
}
.nav:focus-visible,
.today-btn:focus-visible,
.cell:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.grid {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
  touch-action: pan-y;
}
.row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.row + .row {
  border-top: 1px solid var(--line);
}
.head span {
  text-align: center;
  font-size: 12px;
  color: var(--muted);
  padding: 8px 0;
}
.sun {
  color: #e5484d;
}
.sat {
  color: #3e7bfa;
}
.head .sun,
.head .sat {
  font-weight: 700;
}

.cell {
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
  border-left: 1px solid var(--line);
  padding: 6px 0 6px;
  min-height: 58px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  min-width: 0;
}
.cell:first-child {
  border-left: 0;
}
.cell.sun .num {
  color: #e5484d;
}
.cell.sat .num {
  color: #3e7bfa;
}
.cell.out {
  opacity: 0.38;
}
.cell.past:not(.out) .num {
  opacity: 0.55;
}
.num {
  font-family: var(--f-display);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  width: 26px;
  height: 26px;
  line-height: 26px;
  border-radius: 50%;
  text-align: center;
}
.cell.today .num {
  background: var(--accent);
  color: #fff;
  opacity: 1;
  font-weight: 700;
}
.cell.sel {
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  box-shadow: inset 0 0 0 2px var(--accent);
}

.dots {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
  justify-content: center;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--cat);
}
.plus {
  font-size: 10px;
  color: var(--muted);
  line-height: 1;
}
.bars {
  display: none;
}

.day-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.day-list h3 {
  font-family: var(--f-display);
  font-size: 15px;
  margin: 4px 0 0;
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.none {
  margin: 0;
  text-align: center;
  color: var(--muted);
  padding: 22px 0;
  border: 1px dashed var(--line);
  border-radius: 10px;
  font-size: 14px;
}

/* 넓은 화면: 점 대신 행사 이름 막대 */
@media (min-width: 640px) {
  .cell {
    min-height: 96px;
    align-items: stretch;
    padding: 4px 0 6px;
  }
  .num {
    align-self: flex-start;
    margin-left: 4px;
  }
  .dots {
    display: none;
  }
  .bars {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ebar {
    min-height: 16.5px;
    font-size: 11px;
    line-height: 1.5;
    padding: 0 5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
    color: var(--cat);
    background: color-mix(in srgb, var(--cat) 16%, transparent);
  }
  .ebar.start {
    margin-left: 3px;
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;
    box-shadow: inset 2px 0 0 var(--cat);
  }
  .ebar.end {
    margin-right: 3px;
    border-top-right-radius: 4px;
    border-bottom-right-radius: 4px;
  }
  .more {
    font-size: 11px;
    color: var(--muted);
    text-align: left;
    padding-left: 6px;
  }
}
@media (hover: hover) {
  .cell:hover:not(.sel) {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
}
</style>
