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

// 한국 시간 기준 오늘 날짜
export const kstToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())
export const today = kstToday()

// 오늘부터 해당 날짜까지 남은 일수 (지났으면 음수)
export const daysUntil = (s) => Math.round((utc(s) - utc(today)) / DAY)

// 이미 끝난 행사인지 (날짜 미정 행사는 해당 없음)
export const isPast = (ev) => !ev.undated && utc(ev.end) < utc(today)
