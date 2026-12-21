# fes-schedule

서브컬처 행사 일정 사이트. Vue 3 + Vue CLI, 서버 없는 정적 사이트로 GitHub Pages 에 공개되어 있다.

- 공개 주소: https://ocotee.github.io/fes-schedule/
- 저장소: `ocotee/fes-schedule` — `master` = 소스, `gh-pages` = 빌드 결과(배포본)
- 진행 상황·결정·남은 일: `docs/HANDOFF.md` 를 먼저 읽는다.

## 구조 (실제 화면에 쓰이는 것)

- `src/main.js` → `src/components/EventSchedule.vue`: 화면 루트. 검색·카테고리·기간 필터, 목록/캘린더 전환, 공유 링크(`#e-<id>`) 진입, 테마 토글, 토스트, 맨 위로 버튼
- `src/components/CalendarView.vue`: 월간 캘린더 (휴대폰은 색 점, 640px 이상은 이름 막대, 좌우 스와이프)
- `src/components/EventCard.vue`: 행사 카드 (「공유」「링크」 버튼 포함)
- `src/share.js`: 공유·링크 복사·행사별 링크·토스트
- `src/dateUtil.js`: 한국 시간 기준 날짜 계산. 날짜는 항상 `'YYYY-MM-DD'` 문자열로 다룬다
- `src/events.json`: 데이터 원본 (`meta`, `cats`, `events`). `EventSchedule.vue` 가 직접 import, `config.js` 는 카드·캘린더의 카테고리용
- `public/index.html`: 저장된 테마를 첫 화면 전에 적용하는 스크립트
- `scripts/check-events.js`: `events.json` 형식 검사, `--fix` 로 id 부여·예매 일정 정렬·저장 형식 정리

로그인·관리자 화면(Supabase) 코드는 12.17 에 지웠다. 사용자가 로그인 기능을 원하지 않으므로 다시 넣지 않는다.

## 명령

```bash
npm run serve        # 개발 서버 (미리보기는 .claude/launch.json 의 "fes-schedule")
npm run build        # dist/ 생성. 먼저 데이터 검사(prebuild), 빌드 중 eslint 도 돈다
npm run check        # events.json 형식 검사만
npm run check:fix    # id 없는 행사에 id 부여, 예매 일정 정렬, 저장 형식 정리 후 검사
```

배포는 수동이다 (12.17 사용자가 GitHub Actions 자동 배포를 지우기로 함. 다시 넣지 않는다). `npm run build` 가 데이터 검사를 먼저 돌리므로 검사에 실패하면 빌드도 멈춘다.

```bash
npm run build
cd dist && touch .nojekyll && git init -q -b gh-pages && git add -A && git commit -q -m "Deploy" \
  && git push -q -f https://github.com/ocotee/fes-schedule.git gh-pages; rm -rf .git; cd ..
gh api repos/ocotee/fes-schedule/pages/builds/latest --jq .status   # built 가 될 때까지
curl -s https://ocotee.github.io/fes-schedule/ | grep -o 'app\.[a-f0-9]*\.js'   # 로컬 dist/index.html 과 같으면 반영됨
```

소스 커밋·푸시와 배포는 별개다. 화면이나 데이터가 바뀌면 둘 다 한다.

배포가 반영된 걸 확인하면 `docs/DEPLOYS.md` 맨 위에 그 배포를 한 항목 적는다 (`gh-pages` 는 덮어써서 이력이 없다). 이 파일은 git 에서 빠져 있어 이 PC 에만 있다. 커밋·푸시하지 않는다 (사용자 결정). 파일이 없으면 새로 만든다. 형식은 그 파일 머리말 참고. 공지(`notices/`)를 만들 때도 이 기록을 먼저 본다.

## 데이터 규칙 (`src/events.json`)

- 새 행사에는 고유 `"id"` 를 반드시 붙인다 (소문자·숫자 7자, `npm run check:fix` 가 붙여 준다). 공유 링크가 이 id 를 쓰므로 한 번 붙인 id 는 날짜·제목이 바뀌어도 바꾸지 않는다.
- 데이터를 고치면 `meta.asOf` 를 그날 날짜(`YYYY.MM.DD`)로 바꾼다.
- 확정 행사는 `start`/`end`, 날짜 미정 행사는 `undated: true` + `sort`/`stamp`/`when`.
- 예매 일정은 `alerts: [{ kind: "예매"|"마감"|"할인", date, time?, text }]`, 날짜순으로. `time` 은 `HH:mm` 만 (그 시각이 지나야 「지남」 표시). 시각이 둘이면 항목을 나눈다.
- 공식 출처와 대조했으면 `source`(https 주소)와 `checkedAt`(`YYYY-MM-DD`)을 적는다. 카드에 「최종 확인 날짜」와 「공식 안내」 링크로 나온다 (없으면 「확인일 미기록」).
- 검사기가 모르는 항목 이름은 오류로 막는다. 새 항목이 필요하면 `scripts/check-events.js` 의 `EVENT_KEYS` 에도 추가한다.
- 공식 출처로 확인된 정보만 넣는다. 나무위키·블로그만 근거인 정보는 넣지 말고 사용자에게 "확인 필요"로 알린다.
- 개인 메모는 `events.json` 에 넣지 않는다 (사이트에 그대로 공개된다). 루트의 `memos.local.json`(git 무시)에 둔다.
- 고친 뒤 `npm run check` 로 검사한다.

## 화면 규칙

- 휴대폰(375px) 기준으로 먼저 확인한다. 누르는 요소는 높이 44px 이상(칩 40px), 입력창 글자는 16px 이상(아이폰 확대 방지).
- 색은 `:root` 의 CSS 변수(`--ink`, `--surface`, `--accent`, `--c-*`)만 쓴다. 라이트/다크/자동 세 테마 모두에서 확인한다.
- 화면 문구는 해요체 한국어.
- 브라우저 미리보기 창은 애니메이션·트랜지션이 멈춘 채 보일 수 있다. 투명도 애니메이션에 의존하지 않는다.

## 보조 도구

- `.claude/skills/update-notice`: "공지 만들어줘" → 지난 공지 이후 이용자가 체감하는 변경만 모아 `notices/YYYY-MM-DD.md` 로 저장.
- `docs/fes-schedule-구조.pptx`: 프로젝트 구조 설명 자료 (2026.12.17 기준).
