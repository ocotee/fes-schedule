// 서버와 주고받는 모든 요청이 여기에 모여 있다.
// 화면 쪽에서는 { title, start, end, ... } 모양을 쓰고, DB 는 { start_date, end_date, ... } 모양이라 서로 바꿔 준다.
import { supabase } from './supabase'

const blank = (v) => {
  const s = (v ?? '').toString().trim()
  return s === '' ? null : s
}

// DB 한 행 -> 화면에서 쓰는 행사
export const fromRow = (r) => ({
  id: r.id,
  title: r.title,
  cats: r.cats,
  undated: r.undated,
  start: r.start_date,
  end: r.end_date,
  sort: r.sort_key,
  stamp: r.stamp,
  estimate: r.estimate,
  when: r.when_text,
  time: r.time_text,
  place: r.place,
  ticket: r.ticket,
  price: r.price,
  link: r.link,
  linkLabel: r.link_label,
  notes: r.notes ?? [],
  alerts: r.alerts ?? [],
})

// 화면의 행사 -> DB 한 행
export const toRow = (ev) => ({
  title: ev.title.trim(),
  cats: ev.cats,
  undated: !!ev.undated,
  start_date: ev.undated ? null : ev.start,
  end_date: ev.undated ? null : ev.end || ev.start,
  sort_key: ev.undated ? ev.sort : null,
  stamp: ev.undated ? ev.stamp : null,
  estimate: !!ev.estimate,
  when_text: blank(ev.when),
  time_text: blank(ev.time),
  place: blank(ev.place),
  ticket: blank(ev.ticket),
  price: blank(ev.price),
  link: blank(ev.link),
  link_label: blank(ev.linkLabel),
  notes: (ev.notes ?? []).filter((n) => n.trim()),
  alerts: ev.alerts ?? [],
})

const friendly = (error) => {
  if (error.code === '42501' || /row-level security/i.test(error.message)) {
    return '권한이 없습니다. 관리자 계정으로 로그인했는지 확인해 주세요.'
  }
  return error.message
}

// supabase-js 는 실패해도 예외를 던지지 않고 { error } 로 돌려주므로, 여기서 예외로 바꿔 한 곳에서 처리한다.
const check = ({ data, error }) => {
  if (error) throw new Error(friendly(error))
  return data
}

// ---- 행사 CRUD ----

export async function fetchEvents() {
  const rows = check(
    await supabase.from('events').select('*').order('start_date', { ascending: true, nullsFirst: false }),
  )
  return rows.map(fromRow)
}

export async function createEvent(ev) {
  check(await supabase.from('events').insert(toRow(ev)))
}

// 권한이 없는 수정·삭제는 오류 없이 "0행 처리"로 끝나기 때문에, 돌려받은 행 수를 꼭 확인해야 한다.
export async function updateEvent(id, ev) {
  const rows = check(await supabase.from('events').update(toRow(ev)).eq('id', id).select('id'))
  if (!rows.length) throw new Error('수정하지 못했습니다. 권한이 없거나 이미 삭제된 행사입니다.')
}

export async function deleteEvent(id) {
  const rows = check(await supabase.from('events').delete().eq('id', id).select('id'))
  if (!rows.length) throw new Error('삭제하지 못했습니다. 권한이 없거나 이미 삭제된 행사입니다.')
}

// ---- 관리자 관리 ----

export async function listAdmins() {
  return check(await supabase.rpc('list_admins'))
}

export async function addAdmin(email) {
  check(await supabase.rpc('add_admin', { target_email: email }))
}

export async function removeAdmin(userId) {
  check(await supabase.rpc('remove_admin', { target_user: userId }))
}
