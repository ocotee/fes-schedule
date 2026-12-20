// 카드·캘린더가 쓰는 카테고리 목록. 원본은 events.json 의 cats.
import data from './events.json'

export const CATS = data.cats

// 모르는 카테고리는 마지막(기타) 색·이름으로 보여 준다
export const catById = (id) => CATS.find((c) => c.id === id) || CATS[CATS.length - 1]
export const catVar = (id) => `var(${catById(id).varName})`
