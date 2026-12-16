// Supabase 연결. 주소와 anon 키는 .env.local 에서 읽는다. (Vue CLI 는 VUE_APP_ 로 시작하는 이름만 읽는다)
// Vite 프로젝트라면 process.env.VUE_APP_... 대신 import.meta.env.VITE_... 를 쓴다.
import { createClient } from '@supabase/supabase-js'

const url = process.env.VUE_APP_SUPABASE_URL
const key = process.env.VUE_APP_SUPABASE_ANON_KEY

// 설정이 없으면 서버 없이 내장 데이터(events.json)만 보여 주는 읽기 전용 모드로 동작한다.
export const hasSupabase = Boolean(url && key)
export const supabase = hasSupabase ? createClient(url, key) : null
