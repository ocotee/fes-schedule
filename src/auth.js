// 로그인 상태를 한 곳에서 관리한다. 어느 컴포넌트에서든 auth.user, auth.isAdmin 으로 읽을 수 있다.
import { reactive } from 'vue'
import { supabase, hasSupabase } from './supabase'

export const auth = reactive({
  ready: false, // 처음 로그인 상태 확인이 끝났는지
  user: null, // 로그인한 사용자 (없으면 null)
  isAdmin: false, // admins 테이블에 들어 있는 계정인지
})

// admins 테이블은 "본인 행만" 읽을 수 있게 막혀 있어서, 행이 보이면 관리자다.
async function refreshAdmin() {
  if (!auth.user) {
    auth.isAdmin = false
    return
  }
  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', auth.user.id)
    .maybeSingle()
  auth.isAdmin = !error && !!data
}

export async function initAuth() {
  if (!hasSupabase) {
    auth.ready = true
    return
  }
  const { data } = await supabase.auth.getSession()
  auth.user = data.session ? data.session.user : null
  await refreshAdmin()
  auth.ready = true

  supabase.auth.onAuthStateChange((_event, session) => {
    auth.user = session ? session.user : null
    // 이 콜백 안에서 바로 await 하면 supabase-js 가 멈출 수 있어서 한 박자 뒤에 실행한다.
    setTimeout(refreshAdmin, 0)
  })
}

// 성공하면 '' , 실패하면 화면에 보여 줄 오류 문구를 돌려준다.
export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (!error) return ''
  if (/invalid login credentials/i.test(error.message)) return '이메일 또는 비밀번호가 맞지 않습니다.'
  return error.message
}

export async function signOut() {
  await supabase.auth.signOut()
}
