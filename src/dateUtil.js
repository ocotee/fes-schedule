import { computed, ref } from 'vue'

// 날짜 도우미: 모두 'YYYY-MM-DD' 문자열을 UTC 기준 숫자로 바꿔 계산한다.
// Date 를 그대로 쓰면 시간대 때문에 하루씩 어긋나는 경우가 있어서 이렇게 통일했다.

const WD = ['일', '월', '화', '수', '목', '금', '토']
const DAY = 86400000

export const utc = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export const parts = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}

export const wd = (s) => WD[new Date(utc(s)).getUTCDay()]

export const pad = (n) => String(n).padStart(2, '0')

// '2027-01-03' -> '2027.01.03(일)'
export const fmtDate = (s) => {
  const p = parts(s)
  return `${p.y}.${pad(p.m)}.${pad(p.d)}(${wd(s)})`
}

// '2027-01' -> '2027년 1월'
export const fmtMonth = (k) => `${k.slice(0, 4)}년 ${Number(k.slice(5))}월`

// 한국 표준시 기준으로 분이 바뀔 때만 화면을 갱신한다.
const kstMinute = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16)
const now = ref(kstMinute())
export const refreshClock = () => { now.value = kstMinute() }
export const today = computed(() => now.value.slice(0, 10))
export const daysUntil = (s) => Math.round((utc(s) - utc(today.value)) / DAY)
export const isPast = (ev) => !ev.undated && ev.end < today.value

// 시각이 발표되지 않은 일정은 당일 내내 '오늘'로 표시한다.
export const alertPassed = (a) => a.time
  ? now.value >= a.date + 'T' + a.time
  : today.value > a.date
