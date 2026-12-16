// 카테고리, 안내 문구, 내장 데이터. events.json 은 서버에 연결하지 못할 때 보여 주는 기본 데이터이기도 하다.
import data from './events.json'

export const CATS = data.cats
export const META = data.meta
export const FALLBACK_EVENTS = data.events
