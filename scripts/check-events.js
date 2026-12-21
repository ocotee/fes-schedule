#!/usr/bin/env node
// src/events.json 형식 검사.
//   node scripts/check-events.js         검사만 (문제가 있으면 종료 코드 1)
//   node scripts/check-events.js --fix   id 없는 행사에 id 부여, 예매 일정 날짜순 정렬, 저장 형식 정리 후 검사
// npm run build 전에 자동으로 돈다 (package.json 의 prebuild). 검사에 실패하면 빌드도 멈춘다.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "..", "src", "events.json");
const FIX = process.argv.includes("--fix");

const ID_RE = /^[0-9a-z]{7}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const AS_OF_RE = /^\d{4}\.\d{2}\.\d{2}$/;
const ALERT_KINDS = ["예매", "마감", "할인"];

// 행사에 쓸 수 있는 항목. 여기 없는 이름은 오타(또는 개인 메모)로 보고 막는다.
const EVENT_KEYS = {
  id: "string",
  title: "string",
  cats: "array",
  start: "string",
  end: "string",
  undated: "boolean",
  sort: "string",
  stamp: "array",
  when: "string",
  estimate: "boolean",
  time: "string",
  place: "string",
  ticket: "string",
  price: "string",
  link: "string",
  linkLabel: "string",
  alerts: "array",
  notes: "array",
  source: "string", // 정보를 확인한 공식 출처 주소
  checkedAt: "string", // 마지막으로 공식 출처와 대조한 날 (YYYY-MM-DD)
};
const ALERT_KEYS = ["kind", "date", "time", "text"];

function isRealDate(s) {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const typeOf = (v) => (Array.isArray(v) ? "array" : typeof v);
// 글자가 아니거나 빈칸이면 true (숫자 등 잘못된 값에서 .trim() 오류로 멈추지 않게)
const blank = (v) => typeof v !== "string" || !v.trim();
const isHttps = (s) => /^https:\/\/\S+$/.test(s);
// 같은 날 예매 일정은 시각(HH:MM 으로 시작하면)순, 시각이 없거나 글로 적힌 것은 뒤로
const alertKey = (a) => `${a.date} ${/^\d{2}:\d{2}/.test(a.time ?? "") ? a.time : "99:99"}`;

// 저장 형식: 한 줄 100자 안에 들어가는 목록·객체는 한 줄로, 행사·meta 는 항상 펼친다.
const WIDTH = 100;
function inline(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(inline).join(", ") + "]";
  return "{ " + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + inline(x)).join(", ") + " }";
}
function format(v, ind = "", prefix = 0) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  const one = inline(v);
  const alwaysOpen = !Array.isArray(v) && ("title" in v || "asOf" in v || "events" in v);
  if (!alwaysOpen && ind.length + prefix + one.length <= WIDTH) return one;
  const ni = ind + "  ";
  if (Array.isArray(v)) return "[\n" + v.map((x) => ni + format(x, ni)).join(",\n") + "\n" + ind + "]";
  const body = Object.entries(v).map(([k, x]) => {
    const p = JSON.stringify(k) + ": ";
    return ni + p + format(x, ni, p.length);
  });
  return "{\n" + body.join(",\n") + "\n" + ind + "}";
}

function newId(used) {
  for (;;) {
    const id = Array.from(crypto.randomBytes(7), (b) => (b % 36).toString(36)).join("");
    if (!used.has(id)) return id;
  }
}

const raw = fs.readFileSync(FILE, "utf8");
let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  console.error(`✗ events.json 이 올바른 JSON 이 아니에요: ${e.message}`);
  process.exit(1);
}

// --fix: 고칠 수 있는 것부터 고친다
let fixed = [];
if (FIX && Array.isArray(data.events)) {
  const used = new Set(data.events.map((e) => e.id).filter(Boolean));
  for (const ev of data.events) {
    if (!ev.id) {
      ev.id = newId(used);
      used.add(ev.id);
      fixed.push(`id 부여: ${ev.id} — ${ev.title}`);
    }
    if (Array.isArray(ev.alerts)) {
      const sorted = [...ev.alerts].sort((a, b) => (alertKey(a) < alertKey(b) ? -1 : alertKey(a) > alertKey(b) ? 1 : 0));
      if (sorted.some((a, i) => a !== ev.alerts[i])) {
        ev.alerts = sorted;
        fixed.push(`예매 일정 정렬: ${ev.title}`);
      }
    }
  }
  // 줄바꿈(CRLF/LF)은 원래 파일을 따른다 (윈도우 git 설정에 따라 다름)
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const out = (format(data) + "\n").replace(/\n/g, eol);
  if (out !== raw) {
    fs.writeFileSync(FILE, out);
    if (!fixed.length) fixed.push("저장 형식 정리");
  }
}

const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

// meta
if (!data.meta || typeof data.meta !== "object") err("meta", "없어요");
else {
  if (!AS_OF_RE.test(data.meta.asOf ?? "")) err("meta.asOf", `YYYY.MM.DD 형식이어야 해요 (지금: ${data.meta.asOf})`);
  for (const k of ["notices", "undatedNotices"])
    if (!Array.isArray(data.meta[k]) || data.meta[k].some((s) => typeof s !== "string")) err(`meta.${k}`, "문자열 목록이어야 해요");
}

// cats
const catIds = new Set();
if (!Array.isArray(data.cats) || !data.cats.length) err("cats", "카테고리 목록이 비었어요");
else
  data.cats.forEach((c, i) => {
    if (!c.id || !c.label || !/^--c-[a-z]+$/.test(c.varName ?? "")) err(`cats[${i}]`, "id, label, varName(--c-이름) 이 필요해요");
    if (catIds.has(c.id)) err(`cats[${i}]`, `카테고리 id 중복: ${c.id}`);
    catIds.add(c.id);
  });

// events
const ids = new Map();
if (!Array.isArray(data.events)) err("events", "행사 목록이 없어요");
else
  data.events.forEach((ev, i) => {
    const where = `events[${i}] ${ev.title ?? "(제목 없음)"}`;

    for (const [k, v] of Object.entries(ev)) {
      if (!(k in EVENT_KEYS)) err(where, `모르는 항목 "${k}" (오타이거나 공개하면 안 되는 메모일 수 있어요)`);
      else if (typeOf(v) !== EVENT_KEYS[k]) err(where, `"${k}" 는 ${EVENT_KEYS[k]} 이어야 해요`);
    }

    if (!ev.id) err(where, "id 가 없어요 (node scripts/check-events.js --fix 로 붙일 수 있어요)");
    else if (!ID_RE.test(ev.id)) err(where, `id 는 소문자·숫자 7자여야 해요: ${ev.id}`);
    else if (ids.has(ev.id)) err(where, `id 중복: ${ev.id} (events[${ids.get(ev.id)}] 와 같음)`);
    else ids.set(ev.id, i);

    if (blank(ev.title)) err(where, "제목이 없어요");

    if (!Array.isArray(ev.cats) || !ev.cats.length) err(where, "카테고리가 없어요");
    else for (const c of ev.cats) if (!catIds.has(c)) err(where, `없는 카테고리: ${c}`);

    if (ev.undated) {
      if ("start" in ev || "end" in ev) err(where, "날짜 미정 행사에는 start/end 를 넣지 않아요");
      if (!MONTH_RE.test(ev.sort ?? "")) err(where, `sort 는 YYYY-MM 형식이어야 해요 (지금: ${ev.sort})`);
      if (!Array.isArray(ev.stamp) || ev.stamp.length !== 3 || ev.stamp.some((s) => typeof s !== "string"))
        err(where, "stamp 는 문자열 3개여야 해요 (예: [\"예상\", \"7월\", \"중순\"])");
      if (blank(ev.when)) err(where, "when (시기 설명) 이 없어요");
    } else {
      if (!isRealDate(ev.start ?? "")) err(where, `start 가 올바른 날짜(YYYY-MM-DD)가 아니에요: ${ev.start}`);
      if (!isRealDate(ev.end ?? "")) err(where, `end 가 올바른 날짜(YYYY-MM-DD)가 아니에요: ${ev.end}`);
      if (isRealDate(ev.start ?? "") && isRealDate(ev.end ?? "") && ev.start > ev.end) err(where, `시작(${ev.start})이 종료(${ev.end})보다 늦어요`);
      for (const k of ["sort", "stamp", "when"]) if (k in ev) err(where, `확정 행사에는 ${k} 를 넣지 않아요`);
    }

    if (ev.time !== undefined && blank(ev.time)) err(where, "time 은 비어 있지 않은 글자여야 해요");
    if (ev.link !== undefined && !isHttps(ev.link)) err(where, `link 는 https 주소여야 해요: ${ev.link}`);
    if (ev.linkLabel !== undefined && ev.link === undefined) err(where, "linkLabel 만 있고 link 가 없어요");
    if (ev.source !== undefined && !isHttps(ev.source)) err(where, `source 는 https 주소여야 해요: ${ev.source}`);
    if (ev.checkedAt !== undefined && !isRealDate(ev.checkedAt)) err(where, `checkedAt 은 YYYY-MM-DD 여야 해요: ${ev.checkedAt}`);
    if (Array.isArray(ev.notes) && ev.notes.some((n) => typeof n !== "string" || !n.trim())) err(where, "notes 에 빈 줄이나 문자열이 아닌 값이 있어요");

    if (Array.isArray(ev.alerts)) {
      ev.alerts.forEach((a, j) => {
        const w = `${where} alerts[${j}]`;
        for (const k of Object.keys(a)) if (!ALERT_KEYS.includes(k)) err(w, `모르는 항목 "${k}"`);
        if (!ALERT_KINDS.includes(a.kind)) err(w, `kind 는 ${ALERT_KINDS.join("·")} 중 하나여야 해요: ${a.kind}`);
        if (!isRealDate(a.date ?? "")) err(w, `date 가 올바른 날짜가 아니에요: ${a.date}`);
        if (a.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) err(w, "time 은 HH:mm 형식이어야 해요");
        if (blank(a.text)) err(w, "text 가 없어요");
      });
      for (let j = 1; j < ev.alerts.length; j++)
        if (alertKey(ev.alerts[j - 1]) > alertKey(ev.alerts[j])) {
          err(where, "예매 일정(alerts)이 날짜순이 아니에요 (--fix 로 정렬할 수 있어요)");
          break;
        }
    }
  });

for (const f of fixed) console.log(`• ${f}`);
if (errors.length) {
  console.error(`✗ events.json 문제 ${errors.length}건`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✓ events.json 검사 통과 (행사 ${data.events.length}개, 기준일 ${data.meta.asOf})`);
