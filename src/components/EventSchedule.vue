<template>
  <div class="wrap">
    <header>
      <div class="title-row">
        <h1>서브컬처 행사 일정</h1>
        <button
          type="button"
          class="theme-btn"
          :aria-label="`화면 테마: ${THEMES[theme].label}. 눌러서 바꾸기`"
          :title="`테마: ${THEMES[theme].label}`"
          @click="cycleTheme"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <template v-if="theme === 'light'">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </template>
            <path v-else-if="theme === 'dark'" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
            <template v-else>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3a9 9 0 0 1 0 18z" class="fill" />
            </template>
          </svg>
          <span class="theme-label">{{ THEMES[theme].short }}</span>
        </button>
      </div>
      <p class="asof">
        정리 기준 {{ META.asOf }} · 확정 {{ dated.length - estimatedCount }}개 · 날짜 예상 {{ estimatedCount }}개 · 날짜 미정
        {{ undated.length }}개
      </p>
    </header>

    <div v-if="nextEvent" class="next">
      <span class="label">다음 행사</span>
      <b>{{
        daysUntil(nextEvent.start) <= 0
          ? "진행 중"
          : `D-${daysUntil(nextEvent.start)}`
      }}</b>
      <span>
        {{ nextEvent.title }} · {{ parts(nextEvent.start).m }}.{{
          parts(nextEvent.start).d
        }}({{ wd(nextEvent.start) }})
      </span>
    </div>

    <div class="controls">
      <div class="views" role="tablist" aria-label="보기 방식">
        <button
          v-for="v in VIEWS"
          :key="v.id"
          type="button"
          role="tab"
          class="view-btn"
          :aria-selected="state.view === v.id"
          @click="state.view = v.id"
        >
          {{ v.label }}
        </button>
      </div>

      <div class="fields" :class="{ single: state.view === 'cal' }">
        <input
          v-model="state.q"
          class="search"
          type="search"
          placeholder="행사명, 장소, 예매처로 검색"
          aria-label="행사 검색"
          autocomplete="off"
        />
        <select
          v-if="state.view === 'list'"
          v-model="state.month"
          class="select"
          aria-label="기간"
        >
          <option value="all">전체 기간</option>
          <option v-for="m in monthOptions" :key="m.value" :value="m.value">
            {{ m.label }}
          </option>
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
          <span
            v-if="c.varName"
            class="dot"
            :style="{ '--dot': `var(${c.varName})` }"
          ></span>
          {{ c.label }}
        </button>
      </div>

      <label v-if="state.view === 'list'" class="toggle">
        <input v-model="state.hidePast" type="checkbox" />
        지난 행사 숨기기
      </label>
    </div>

    <!-- 캘린더 보기 -->
    <template v-if="state.view === 'cal'">
      <CalendarView :events="calEvents" :initial-month="calendarMonth" @month="state.month = $event" />
      <button
        v-if="undatedCount"
        type="button"
        class="undated-link"
        @click="showUndated"
      >
        날짜 미정 행사 {{ undatedCount }}개는 목록에서 보기 →
      </button>
    </template>

    <template v-else>
    <div v-if="isEmpty" class="empty">조건에 맞는 행사가 없습니다.</div>

    <!-- 날짜가 있는 일정: 월별 -->
    <section v-for="g in groups" :key="g.key" class="month">
      <h2>
        {{ g.label }}<span class="count">{{ g.items.length }}개</span>
      </h2>
      <EventCard
        v-for="(ev, i) in g.items"
        :key="g.key + i"
        :ev="ev"
        :highlight="ev.id === highlightId"
      />
    </section>

    <!-- 날짜 미정: 과거 기록으로 추정한 예상 시기 -->
    <section v-if="undatedList.length" class="month">
      <h2>
        날짜 미정 · 과거 기록에 따른 예상 시기<span class="count"
          >{{ undatedList.length }}개</span
        >
      </h2>
      <p class="undated-note">
        <span v-for="n in META.undatedNotices" :key="n">※ {{ n }}</span>
      </p>
      <EventCard
        v-for="(ev, i) in undatedList"
        :key="'u' + i"
        :ev="ev"
        :highlight="ev.id === highlightId"
      />
    </section>
    </template>

    <div class="toast-wrap" aria-live="polite">
      <div v-if="toast.text" :key="toast.key" class="toast">{{ toast.text }}</div>
    </div>

    <!-- 긴 목록을 내려간 뒤 검색·필터로 바로 돌아가는 버튼 -->
    <button
      v-show="showTop"
      type="button"
      class="to-top"
      aria-label="맨 위로"
      @click="scrollTop"
    >
      ↑
    </button>

    <footer>
      <ul>
        <li v-for="n in META.notices" :key="n">{{ n }}</li>
      </ul>
    </footer>
  </div>
</template>

<script setup>
// 일정 화면 전체: 검색·필터 상태를 들고, 걸러낸 행사를 월별로 묶어 카드로 보여 준다.
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { toast, showToast, idFromHash } from "@/share";
import data from "@/events.json";
import EventCard from "@/components/EventCard.vue";
import CalendarView from "@/components/CalendarView.vue";
import { utc, parts, wd, daysUntil, isPast, fmtMonth, today } from "@/dateUtil";

const { cats: CATS, events: EVENTS, meta: META } = data;
const FILTERS = [{ id: "all", label: "전체" }, ...CATS];

const dated = EVENTS.filter((e) => !e.undated);
const estimatedCount = dated.filter((e) => e.estimate).length;
const undated = EVENTS.filter((e) => e.undated);

// 보기 방식: 마지막으로 고른 것을 기억한다
const VIEWS = [
  { id: "list", label: "목록" },
  { id: "cal", label: "캘린더" },
];
const savedView = (() => {
  try {
    return localStorage.getItem("fes-view") === "cal" ? "cal" : "list";
  } catch {
    return "list";
  }
})();

// 사용자가 조작하는 값
const state = reactive({
  q: "",
  cat: "all",
  month: "all",
  hidePast: true,
  view: savedView,
});

watch(
  () => state.view,
  (v) => {
    try {
      localStorage.setItem("fes-view", v);
    } catch {
      /* 저장할 수 없는 환경이면 무시 */
    }
  },
);

const months = new Set(dated.flatMap((e) => [e.start.slice(0, 7), e.end.slice(0, 7)]));
const hasMonth = computed(() => !["all", "undated"].includes(state.month));
const calendarMonth = computed(() => hasMonth.value ? state.month : today.value.slice(0, 7));
const monthOptions = computed(() => {
  const options = new Set(months);
  if (hasMonth.value) options.add(state.month);
  return [...options].sort().map((k) => ({ value: k, label: fmtMonth(k) }));
});

const normalize = (text) => text.toLowerCase().replace(/\s+/g, "")
  .replaceAll("킨텍스", "kintex").replaceAll("코엑스", "coex")
  .replaceAll("벡스코", "bexco").replaceAll("엑스코", "exco")
  .replaceAll("일페", "일러스타페스").replaceAll("서울코믹월드", "서코")
  .replaceAll("부산코믹월드", "부코").replaceAll("코코페", "코스앤코믹");
const query = computed(() => normalize(state.q));

// 카테고리·검색어 조건
const matches = (ev) => {
  if (state.cat !== "all" && !ev.cats.includes(state.cat)) return false;
  const q = query.value;
  if (q) {
    const hay = [ev.title, ev.place, ev.ticket, ev.when, ...(ev.notes ?? [])]
      .filter(Boolean).map(normalize).join(" ");
    if (!hay.includes(q)) return false;
  }
  return true;
};

// 날짜가 있는 일정: 걸러서 시작일 순으로 정렬한 뒤 월별로 묶는다
const groups = computed(() => {
  if (state.month === "undated") return [];
  const items = dated
    .filter((ev) => {
      if (state.hidePast && isPast(ev)) return false;
      // 달을 넘기는 행사(12.31~1.1 등)는 걸친 달 모두에 보인다 (캘린더 개수와 같은 기준)
      if (
        state.month !== "all" &&
        !(ev.start.slice(0, 7) <= state.month && state.month <= ev.end.slice(0, 7))
      )
        return false;
      return matches(ev);
    })
    .sort((a, b) => utc(a.start) - utc(b.start));

  const map = new Map();
  for (const ev of items) {
    const key = state.month === "all" ? ev.start.slice(0, 7) : state.month;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(ev);
  }
  return [...map].map(([key, list]) => ({
    key,
    label: fmtMonth(key),
    items: list,
  }));
});

const nextEvent = computed(() => {
  if (state.view === "list" && state.month === "undated") return null;
  const month = state.view === "cal" ? calendarMonth.value : state.month;
  return dated.filter((e) => !e.estimate && !isPast(e) && matches(e) &&
    (month === "all" || (e.start.slice(0, 7) <= month && month <= e.end.slice(0, 7))))
    .sort((a, b) => a.start.localeCompare(b.start))[0];
});

// 날짜 미정(예상) 일정: 예상 시기 순
const undatedList = computed(() => {
  if (state.month !== "all" && state.month !== "undated") return [];
  return undated
    .filter(matches)
    .sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
});

// "맨 위로" 버튼: 한 화면 넘게 내려가면 보인다
const showTop = ref(false);
const onScroll = () => {
  showTop.value = window.scrollY > window.innerHeight;
};
const scrollTop = () => {
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
};
// 공유 링크(#e-행사id)로 들어오면: 그 행사가 보이도록 조건을 풀고, 카드로 스크롤해서 잠깐 강조한다
const highlightId = ref(null);
let highlightTimer = null;
const openFromHash = () => {
  const id = idFromHash();
  if (!id) return;
  const ev = EVENTS.find((e) => e.id === id);
  if (!ev) {
    showToast("행사를 찾을 수 없어요. 일정이 바뀌었을 수 있어요.");
    return;
  }
  state.view = "list";
  state.q = "";
  state.cat = "all";
  state.month = ev.undated ? "undated" : "all";
  if (isPast(ev)) state.hidePast = false;
  highlightId.value = id;
  nextTick(() => {
    const el = document.getElementById(`e-${id}`);
    if (el) el.scrollIntoView({ block: "center" });
  });
  clearTimeout(highlightTimer);
  highlightTimer = setTimeout(() => (highlightId.value = null), 3000);
};

// 화면 테마: 시스템 설정 → 라이트 → 다크 순으로 바뀐다. 첫 화면 깜빡임은 index.html 에서 미리 막는다.
const THEMES = {
  system: { label: "시스템 설정", short: "자동" },
  light: { label: "라이트 모드", short: "라이트" },
  dark: { label: "다크 모드", short: "다크" },
};
const ORDER = ["system", "light", "dark"];
const theme = ref(
  (() => {
    try {
      const t = localStorage.getItem("fes-theme");
      return THEMES[t] ? t : "system";
    } catch {
      return "system";
    }
  })(),
);
const applyTheme = (t) => {
  if (t === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
};
const cycleTheme = () => {
  theme.value = ORDER[(ORDER.indexOf(theme.value) + 1) % ORDER.length];
  applyTheme(theme.value);
  try {
    localStorage.setItem("fes-theme", theme.value);
  } catch {
    /* 저장할 수 없는 환경이면 이번 방문에만 적용 */
  }
  showToast(THEMES[theme.value].label);
};
applyTheme(theme.value);

onMounted(() => {
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll);
  window.removeEventListener("hashchange", openFromHash);
});

// 캘린더: 지난 행사도 달력에는 그대로 보여 준다 (검색·카테고리 조건만 적용)
const calEvents = computed(() => dated.filter(matches));
const undatedCount = computed(() => undated.filter(matches).length);
const showUndated = () => {
  state.view = "list";
  state.month = "undated";
};

const isEmpty = computed(
  () => !groups.value.length && !undatedList.value.length,
);
</script>

<style>
/* 전역: 색 토큰과 라이트/다크 테마. 카드 안에서도 var(--ink) 처럼 이름만 쓰면 테마를 따라간다. */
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
  --f-display: "Space Grotesk", "Noto Sans KR", system-ui, sans-serif;
  --f-body: "Noto Sans KR", system-ui, -apple-system, "Segoe UI", sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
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
:root[data-theme="dark"] {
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
  padding: 28px max(16px, env(safe-area-inset-right, 0px)) 56px
    max(16px, env(safe-area-inset-left, 0px));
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
  min-height: 44px;
  font: inherit;
  font-size: 16px; /* 16px 보다 작으면 아이폰이 입력할 때 화면을 확대한다 */
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.views {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 3px;
  gap: 3px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.theme-btn {
  flex: none;
  font: inherit;
  font-size: 12px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  min-height: 44px;
  min-width: 44px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.theme-btn svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.theme-btn .fill {
  fill: currentColor;
  stroke: none;
}
.theme-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.toast-wrap {
  position: fixed;
  left: 0;
  right: 0;
  bottom: max(84px, calc(env(safe-area-inset-bottom, 0px) + 72px));
  display: flex;
  justify-content: center;
  pointer-events: none;
  z-index: 20;
}
.toast {
  background: var(--ink);
  color: var(--bg);
  font-size: 14px;
  padding: 10px 16px;
  border-radius: 999px;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
  max-width: calc(100vw - 32px);
}
@media (prefers-reduced-motion: no-preference) {
  .toast {
    animation: toast-in 0.2s ease-out;
  }
}
/* 투명도는 건드리지 않는다: 애니메이션이 멈춘 환경에서도 문구가 보이게 */
@keyframes toast-in {
  from {
    transform: translateY(8px);
  }
}
.to-top {
  position: fixed;
  right: max(16px, env(safe-area-inset-right, 0px));
  bottom: max(20px, env(safe-area-inset-bottom, 0px));
  z-index: 10;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: var(--ink);
  color: var(--bg);
  font-size: 20px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
}
.to-top:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.view-btn {
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  min-height: 42px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.view-btn[aria-selected="true"] {
  background: var(--ink);
  color: var(--bg);
}
.view-btn:focus-visible,
.undated-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.fields.single {
  grid-template-columns: minmax(0, 1fr);
}
.undated-link {
  font: inherit;
  font-size: 13px;
  color: var(--muted);
  background: none;
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
}
.search:focus-visible,
.select:focus-visible,
.chip:focus-visible,
.toggle input:focus-visible {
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
  min-height: 40px;
  padding: 6px 14px;
  white-space: nowrap;
  flex: none;
  -webkit-tap-highlight-color: transparent;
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
.chip[aria-pressed="true"] {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}
.chip[aria-pressed="true"] .dot {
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
  min-height: 44px;
  padding-right: 8px;
}
.toggle input {
  accent-color: var(--accent);
  width: 20px;
  height: 20px;
  margin: 0;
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
  content: "";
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
}
footer ul {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
@media (max-width: 480px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
  /* 카테고리 칩: 두 줄로 쌓지 않고 한 줄에서 옆으로 밀어 본다 */
  .row {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    margin: 0 -16px;
    padding: 2px 16px;
    scroll-padding: 0 16px;
  }
  .row::-webkit-scrollbar {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .chip {
    transition: background 0.15s, color 0.15s;
  }
}
</style>
