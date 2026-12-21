// 행사 공유와 행사별 링크. 링크 모양은 https://.../fes-schedule/#e-<행사 id>
import { reactive } from 'vue'
import { parts, wd } from './dateUtil'

export const HASH_PREFIX = '#e-'

// 화면 아래에 잠깐 뜨는 안내 문구
export const toast = reactive({ text: '', key: 0 })
let timer = null
export function showToast(text) {
  toast.text = text
  toast.key++
  clearTimeout(timer)
  timer = setTimeout(() => (toast.text = ''), 2200)
}

export const eventUrl = (ev) => {
  const { origin, pathname } = window.location
  return `${origin}${pathname}${HASH_PREFIX}${ev.id}`
}

// 주소의 #e-xxx 에서 행사 id 를 꺼낸다 (없으면 null)
export const idFromHash = (hash = window.location.hash) =>
  hash.startsWith(HASH_PREFIX) ? decodeURIComponent(hash.slice(HASH_PREFIX.length)) : null

const dateText = (ev) => {
  if (ev.undated) return ev.when || '날짜 미정'
  const a = parts(ev.start)
  const s = `${a.m}.${a.d}(${wd(ev.start)})`
  if (ev.end === ev.start) return s
  const b = parts(ev.end)
  return `${s} ~ ${b.m}.${b.d}(${wd(ev.end)})`
}

export const shareText = (ev) =>
  [ev.title, `📅 ${ev.estimate ? '(예상) ' : ''}${dateText(ev)}`, ev.place && !ev.place.includes('미정') ? `📍 ${ev.place}` : '']
    .filter(Boolean)
    .join('\n')

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 클립보드 API 를 못 쓰는 환경(오래된 브라우저, http)용
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

// 휴대폰이면 기기 공유 창(카카오톡 등)을 띄우고, 안 되면 링크를 복사한다
export async function shareEvent(ev) {
  const url = eventUrl(ev)
  const text = shareText(ev)
  if (navigator.share) {
    try {
      await navigator.share({ title: ev.title, text, url })
      return
    } catch (e) {
      if (e && e.name === 'AbortError') return // 사용자가 공유 창을 닫음
    }
  }
  showToast((await copy(`${text}\n${url}`)) ? '링크를 복사했어요' : '복사하지 못했어요')
}

export async function copyEventLink(ev) {
  showToast((await copy(eventUrl(ev))) ? '링크를 복사했어요' : '복사하지 못했어요')
}
