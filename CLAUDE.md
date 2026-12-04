# 행사 일정 캘린더 — 안내사항

행사 대행사 디자이너가 쓰는 일정 관리 사이트입니다. 프로젝트(행사)마다 제작물의 디자인 → 시안 → 발주 → 도착까지를 묶어 보고, 행사일에서 거꾸로 계산한 마감을 캘린더와 체크리스트로 보여 줍니다.

Claude 아티팩트로 만들어 쓰던 것을 2026-12-04에 이 폴더로 옮겼습니다. 사용자와는 한국어로 대화합니다.

## 바로 실행

`index.html`을 크롬에서 열면 옮겨 온 데이터가 들어 있는 채로 뜹니다. 빌드도 설치도 없습니다.

```
python3 -m http.server 8000   # http://localhost:8000
```

지금 저장소는 **그 브라우저의 localStorage**입니다(`local-db.js`). 다른 기기와는 공유되지 않고, `file://`로 연 것과 `localhost`로 연 것은 서로 다른 저장소입니다. 하나를 정해서 쓰세요.

## 깃에 올리는 것과 안 올리는 것

사이트 코드만 깃에 올립니다. `data/` 폴더(기입한 데이터)는 `.gitignore`로 빼 두어 이 컴퓨터에만 있습니다. 데이터를 커밋하거나 코드 안에 옮겨 적지 마세요.

올려 둔 사이트에는 `data/seed.js`가 없어서 빈 채로 시작합니다. 설정 화면 맨 아래 "데이터"의 **가져오기**로 `data/export.json`이나 내보낸 파일을 넣고, **내보내기**로 지금 내용을 파일로 꺼냅니다(`local-db.js`의 `calendarBackup`, `calendarRestore`).

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 그릴 자리만 있는 뼈대. 화면은 전부 `app.js`가 그립니다 |
| `style.css` | 1 색·치수 → 2 기본 요소 → 3 뼈대 → 4 공용 부품 → 5 화면별 → 6 모바일 |
| `app.js` | 1 상수 → 2 도구 → 3 저장소 → 4 계산 → 5 공용 부품 → 6 화면 → 7 시작 |
| `local-db.js` | Claude 밖에서 쓰는 임시 저장소 (localStorage). 공유 저장소로 바꿀 때 갈아 끼우는 자리 |
| `data/export.json` | **옮겨 온 데이터 원본.** 지우거나 고치지 마세요 |
| `data/seed.js` | `export.json`과 같은 내용. 처음 열 때 저장소를 채우는 데만 씁니다 |

## 데이터

문서는 두 종류입니다. `export.json`의 `docs`에 `"문서 경로": 내용`으로 들어 있습니다.

**`config/main`** — 설정 하나
- `vendors[]` `{ id, name, type, make, ship, cutoff }` — type: `order` 발주 / `handoff` 파일 전달 / `self` 자체 인쇄. make·ship이 null이면 기본 소요일
- `products[]` `{ id, name, group, kind, size, note, vendor, base }` — 프로젝트를 만들 때 고르는 품목. base는 기본으로 체크되는 품목
- `defaults` `{ keyLead, confirm, make, ship, buffer, holidays }` — 영업일 기준 소요일
- `checklist[]` — 캘린더 화면의 체크리스트. 두 가지 모양
  - 배정한 일 `{ id, ref, time, today? }` — 마감 = 그 일의 마감일 + time. today는 "오늘로 올린 날짜"
  - 직접 적은 일 `{ id, text, target, done }`
- `v: 2` — 단계 번호 체계 버전

**`projects/{id}`** — 프로젝트 하나
- `name, date(행사일), venue, client, color, archived, order(끌어서 정한 순서)`
- `key` `{ stage, form, due, note }` — 키 디자인. 모든 프로젝트는 키 디자인을 확정한 뒤 나머지를 만듭니다
- `items[]` `{ id, name, kind, vendor, size, qty, spec, note, stage, designDue, orderDue, need, v }`
  - kind: 실사 / 지류 / PPT / 기타
  - vendor: 발주처 id, `""` 미지정, `"__none"` 발주 없음
  - designDue·orderDue·need를 적으면 계산한 날짜 대신 그 날짜를 씁니다
- `events[]` `{ id, type, date, time, place, checklist, done, files }` — type: meeting / visit / setup / day
- `todos[]` `{ id, text, due, done }`
- `guide` — 디자인 가이드(로고, 슬로건, 색 등), `files[]` — 첨부

**단계(stage)** 는 "지금 몇 번째 단계인지"입니다. 단계 수와 같으면 모두 끝난 것입니다.
- 공통: `0 디자인 → 1 시안 전달 → 2 시안 확정` (1·2에서 "수정"으로 0으로 돌아감)
- 그 뒤는 발주처 유형에 따라: order `3 발주 → 4 시안 체크 → 5 도착 확인` / handoff `3 파일 전달` / self `3 인쇄` / 발주 없음 `3 전달`

**ref** 는 할 일의 이름입니다: `프로젝트:key:단계`, `프로젝트:제작물id:단계`, `프로젝트:event:id`, `프로젝트:todo:id`. 체크리스트에 담긴 제작물·키 디자인은 단계가 아니라 그 일 전체를 따라갑니다(`flowKey`).

**주의 — 옛 데이터 변환.** `v`가 없는 제작물(프로젝트 `e1201`의 7개)은 "컨펌"이 한 단계이던 때 저장된 것입니다. `connect()`가 읽을 때 stage를 한 칸 밀어 줍니다. 데이터를 새 번호로 다시 저장하기 전에는 이 변환을 지우면 안 됩니다. 제작물에 남아 있는 `round`, `tbd`는 이제 쓰지 않는 칸입니다.

## Claude 전용이라 바꿔야 하는 곳

`app.js`는 세 가지를 `window.claude.use(이름)`으로 받습니다. 없으면 null로 두고 조용히 넘어가게 되어 있습니다.

| 이름 | 쓰는 곳 | 지금 | 할 일 |
|---|---|---|---|
| `db` | `connect()`, `write()` | `local-db.js`가 대신함 | 공유 저장소로 교체 (아래) |
| `assets` | `fileList()` — 사진·파일 첨부 | 없음 → 첨부 버튼이 숨겨짐 | 쓸지 사용자에게 묻기. 옮겨 온 첨부 파일은 없음 |
| `desktop` | `setupDesktop()`, `pinWindow()`, `appIcon()`, `state.widget/onTop/canInstall`, `body.widget` CSS, `index.html`의 `claude-artifacts-manifest` | 없음 → 아무 일도 안 함 | Claude 데스크톱 앱 전용. 지워도 됩니다 |

`app.js`가 저장소에서 쓰는 것은 `local-db.js` 머리말에 적힌 네 가지가 전부입니다. 저장소를 바꿀 때는 같은 모양을 내는 파일로 `local-db.js`만 갈아 끼우면 `app.js`의 화면 코드는 그대로입니다.

## 다음에 할 일

사용자가 옮긴 이유는 1번입니다. 2번은 여러 기기에서 쓰려면 필요합니다.

**1. 늘 위에 떠 있고 눌러서 쓸 수 있는 작은 체크리스트 창** — 만들었음 (2026-12-04)
- 체크리스트의 "작은 창" 버튼 → Document Picture-in-Picture 창(`togglePip`, `drawPip`, `pip.win`). 크롬·엣지 데스크톱 전용이고, 지원하지 않는 브라우저에서는 버튼이 안 보입니다
- 창 안에 `checklistPanel(tasks, true)`를 그립니다. 메모장처럼 한 줄에 하나(`miniGroup`, `body.pip` CSS): 제목 줄과 버튼 없이 체크박스 · 이름만 두고, 같은 프로젝트의 일들이 똑같이 가진 단계·남은 시간은 프로젝트 줄에 한 번만 적습니다. 일이 하나뿐인 프로젝트는 프로젝트 이름을 그 줄 앞에 붙입니다
- 창 안에서 되는 것은 체크(제작물은 다음 단계로 넘어감)와 "시안 체크부터"·"전체" 접기/펴기뿐입니다. 접은 상태는 사이트 화면과 같이 움직입니다(`setFold`). 추가·배정·마감 고치기·빼기·오늘로 올리기는 사이트 화면에서 합니다
- 작은 창의 밝기는 사이트 화면을 따르게 `data-theme`으로 못 박습니다(창 혼자 다크 모드로 뜨던 문제)
- 확인: 같은 구조의 빈 문서(iframe)에 그려서 접기/펴기, 체크, 빼기가 양쪽에 반영되는 것. 안 함: 실제 PiP 창을 띄우는 것(시험한 브라우저가 지원하지 않음)

**2. 여러 기기에서 같은 데이터 쓰기**
- 어디에 올릴지는 사용자에게 물으세요(웹게임을 올린 곳이 있습니다). HTTPS 정적 호스팅이면 어디든 됩니다
- 저장소 후보는 Firebase Firestore입니다. `db.doc().onSnapshot / set / delete`, `db.collection().onSnapshot` 모양이 compat SDK와 거의 같습니다(최신 모듈식 SDK는 `snap.exists()`가 함수인 점 등이 다름)
- 공개 주소에 올리면 로그인과 보안 규칙이 꼭 있어야 합니다. 없으면 누구나 읽고 지울 수 있습니다
- `data/export.json`의 `docs`를 경로 그대로 넣으면 이전이 끝납니다
- 파일 첨부는 따로 저장소가 필요합니다. Firebase Storage가 무료 요금제에서 되는지는 확인이 필요합니다

## 작업 원칙 (사용자가 정한 것)

- 화면에 부연 설명 글을 넣지 않습니다. 꼭 필요한 조건은 칸 이름이나 placeholder에 넣습니다
- 배치를 먼저 생각하고 놓습니다. 달력 크기는 지금 그대로 둡니다
- 단계 표시는 단순하고 차분하게: 점 줄 + 지금 단계만 색과 아이콘
- "수정 n회" 같은 횟수는 세지 않습니다
- 코드와 동작은 최소로. 묶을 수 있는 개념은 묶습니다(할 일 `tasksOf`, 양식 `FORMS`·`openForm`, 화면 조각 `h`). 프레임워크와 빌드 도구를 들이지 않습니다
- 주석은 한국어로, 왜 그런지를 적습니다
- 모바일에서도 편하게: 1100px 이하 한 줄 배치, 720px 이하 상단 메뉴

## 확인한 것과 안 한 것

- 확인: 이 폴더의 `index.html`을 크롬으로 열었을 때 프로젝트 8개(진행 7, 종료 1), 제작물 41개, 체크리스트 20개가 뜨고, 단계를 바꾼 뒤 새로 고쳐도 남아 있음
- 확인: 데이터의 체크리스트 ref, 발주처 id가 모두 실제 항목을 가리킴
- 안 함: 실제 Document PiP 창 띄우기, Firebase 연결, 사파리·파이어폭스
