/* ==========================================================================
   행사 일정 캘린더
   --------------------------------------------------------------------------
   위에서 아래로 읽으면 됩니다.
     1. 상수       단계, 일정 종류, 입력 양식, 도트 아이콘
     2. 도구       화면 조각 만들기(h), 날짜 계산
     3. 저장소     상태(state)와 저장(commit)
     4. 계산       마감 역산 → 할 일 목록 → 타임라인 표시
     5. 공용 부품  여러 화면이 함께 쓰는 조각
     6. 화면       캘린더 / 프로젝트 / 설정
     7. 시작       주소(#)에 맞는 화면 그리기

   핵심 개념은 두 가지입니다.
     - 할 일(task): 제작물 단계, 미팅, 외근, 기타 할 일을 모두 같은 모양으로
       바꿔서(tasksOf) 캘린더와 목록이 똑같이 그립니다.
     - 양식(FORMS): 입력 칸 목록만 적으면 입력 창과 보기 화면이 함께 생깁니다.
       칸을 추가하려면 FORMS나 EVENTS에 한 줄만 더하면 됩니다.
   ========================================================================== */


/* ---------- 1. 상수 ------------------------------------------------------ */

// 모든 디자인은 "디자인 → 시안 전달"을 피드백 받을 때마다 되풀이하다가 "시안 확정"으로 넘어갑니다.
const DRAFT = ['디자인', '시안 전달', '시안 확정'];
const LOOP  = ['시안 전달', '시안 확정'];     // 이 단계에서는 "수정"을 눌러 디자인으로 되돌아갈 수 있습니다
// 발주처 유형에 따라 시안 확정 뒤에 이어지는 단계
const STAGES = {
  order:   [...DRAFT, '발주', '시안 체크', '도착 확인'],   // 발주처에 주문
  handoff: [...DRAFT, '파일 전달'],                        // 설치 업체에 파일만 전달
  self:    [...DRAFT, '인쇄'],                             // 자체 프린터
  none:    [...DRAFT, '전달'],                             // 발주 없음 (PPT처럼 만들어서 넘기기만 하는 것)
};
// 키 디자인: 모든 프로젝트는 키 디자인(보통 A2 포스터)을 확정한 뒤에 나머지 디자인을 만듭니다.
const KEY_STEPS = DRAFT;
const EMPTY_KEY = { stage: 0, form: 'A2 포스터', due: '', note: '' };
const VENDOR_TYPES = [['order', '발주'], ['handoff', '파일 전달'], ['self', '자체 인쇄']];

// 단계마다: 어느 마감일을 쓰는지(due), 캘린더에 어떤 꼬리표로 보이는지(tag, 없으면 캘린더에 안 보임)
const STEP = {
  '디자인':    { due: 'design', tag: '디자인' },
  '시안 전달': { due: 'design' },
  '시안 확정': { due: 'order' },
  '발주':      { due: 'order',  tag: '발주' },
  '파일 전달': { due: 'order',  tag: '전달' },
  '전달':      { due: 'order',  tag: '전달' },
  '인쇄':      { due: 'order',  tag: '인쇄' },
  '시안 체크': { due: 'proof' },
  '도착 확인': { due: 'arrive', tag: '도착' },
};

// 단계의 생김새: 색과 선 아이콘. 캘린더 카드와 프로젝트 화면이 같은 모양을 씁니다.
const LOOK = {
  '디자인':    { color: '#2F6FD0', icon: 'pencil' },
  '시안 전달': { color: '#D9822B', icon: 'chat' },
  '시안 확정': { color: '#1F8A5B', icon: 'check' },
  '발주':      { color: '#7A4FD0', icon: 'send' },
  '파일 전달': { color: '#7A4FD0', icon: 'send' },
  '전달':      { color: '#7A4FD0', icon: 'send' },
  '인쇄':      { color: '#7A4FD0', icon: 'send' },
  '시안 체크': { color: '#1F8A8A', icon: 'search' },
  '도착 확인': { color: '#9A6212', icon: 'box' },
};
// 선 아이콘의 그림 (16×16 칸에 그린 선)
const LINES = {
  pencil: 'M3 13l1-4 7-7 3 3-7 7z',
  chat:   'M2 3h12v8H7l-3 3v-3H2z',
  check:  'M3 8.5l3.5 3.5L13 4.5',
  send:   'M2 8l12-6-4 12-2-5z',
  search: 'M7 2a5 5 0 1 0 0 10a5 5 0 0 0 0-10zM11 11l3 3',
  box:    'M2 5l6-3 6 3v6l-6 3-6-3zM2 5l6 3 6-3M8 8v6',
};
const KINDS  = ['실사', '지류', 'PPT', '기타'];                // 제작물 구분. 타임라인의 실사 마감 / 지류 마감은 앞의 둘로 가립니다
const GROUPS = ['배너', '현수막', '폼보드', '지류', '부스물', '기타'];  // 체크리스트 묶음
// 사이즈 칸에서 고를 수 있는 규격 (직접 적어도 됩니다)
const SIZES  = ['A1 (594×841)', 'A2 (420×594)', 'A3 (297×420)', 'A4 (210×297)', 'A5 (148×210)', 'B4 (257×364)', 'B5 (182×257)'];
const COLORS = ['#1F3F8F', '#5B4BB5', '#2F7D4F', '#B4472E', '#1F7C8A', '#8A5A12'];

// 모든 일정이 함께 쓰는 칸
const WHEN = [
  { key: 'date',  label: '날짜', type: 'date', required: true },
  { key: 'time',  label: '시간', type: 'time' },
  { key: 'place', label: '장소' },
];

// 미팅·외근 탭의 일정 종류. fields에 한 줄을 더하면 입력 칸과 보기 화면이 함께 늘어납니다.
const EVENTS = {
  meeting: { name: '미팅', tag: '미팅', fields: [...WHEN,
    { key: 'people',    label: '참석자·담당자 연락처', type: 'textarea' },
    { key: 'record',    label: '녹음본 위치', placeholder: '파일 경로나 링크' },
    { key: 'minutes',   label: '회의록', type: 'textarea' },
    { key: 'decisions', label: '결정 사항', type: 'textarea' },
    { key: 'received',  label: '받은 자료', type: 'textarea' },
  ] },
  visit: { name: '사전 견학', tag: '견학', fields: [...WHEN,
    { key: 'info',    label: '행사장 정보', type: 'textarea' },
    { key: 'contact', label: '현장 담당자 연락처' },
    { key: 'measure', label: '현장 실측', type: 'textarea' },
  ] },
  setup: { name: '사전 설치', tag: '설치', fields: [...WHEN,
    { key: 'checklist', label: '설치 체크리스트', type: 'textarea' },
  ] },
  day: { name: '행사 당일', tag: '행사', fields: [...WHEN,
    { key: 'checklist', label: '당일 체크리스트', type: 'textarea' },
    { key: 'memo',      label: '행사 후 메모', type: 'textarea' },
  ] },
};

// 선택 칸의 보기(설정에 따라 달라지므로 함수)
const NONE = '__none';   // 발주처 칸에서 "발주 없음"을 뜻하는 값
const vendorOptions = () => [['', '미지정'], [NONE, '발주 없음'], ...state.config.vendors.map(v => [v.id, v.name])];
const pick = list => () => list.map(x => [x, x]);
const NEW  = '__new';    // 선택 칸에서 "새로 추가"를 뜻하는 값
// 이름만으로 발주처를 새로 만들고 그 id를 돌려줍니다. (유형과 기간은 설정에서 고칩니다)
function createVendor(name) {
  const vendor = { id: newId(), name, type: 'order', make: null, ship: null, cutoff: '' };
  state.config.vendors.push(vendor); commitConfig();
  return vendor.id;
}
const KEEP = '__keep';   // 일괄 수정에서 "바꾸지 않음"을 뜻하는 값

// 입력 양식. { key 저장 이름, label 화면 이름, type 칸 종류, placeholder 칸 안의 예시, choices 골라 넣을 보기,
//             create 선택 칸에서 "새로 추가"를 골랐을 때 이름으로 새 항목을 만드는 함수 }
const FORMS = {
  project: [
    { key: 'name',   label: '행사명', required: true },
    { key: 'date',   label: '행사일', type: 'date', required: true },
    { key: 'venue',  label: '행사장' },
    { key: 'client', label: '클라이언트' },
    { key: 'color',  label: '프로젝트 색', type: 'color' },
    { key: 'archived', label: '종료된 프로젝트로 보관', type: 'check' },
  ],
  item: [
    { key: 'name',   label: '품목', required: true },
    { key: 'vendor', label: '발주처', type: 'select', options: vendorOptions, create: createVendor },
    { key: 'kind',   label: '구분', type: 'select', options: pick(KINDS) },
    { key: 'size',   label: '사이즈 (mm)', choices: SIZES },
    { key: 'qty',    label: '수량' },
    { key: 'spec',   label: '사양 메모', type: 'textarea' },
    { key: 'note',   label: '메모' },
    { key: 'designDue', label: '디자인 마감일 (비우면 자동)', type: 'date' },
    { key: 'orderDue',  label: '발주 마감일 (비우면 자동)', type: 'date' },
    { key: 'need',   label: '도착 필요일 (비우면 자동)', type: 'date' },
    { key: 'tbd',    label: '사전 견학 후 사이즈 확정', type: 'check' },
  ],
  // 일괄 수정: "그대로 두기"이거나 비워 둔 칸은 바꾸지 않습니다.
  bulk: [
    { key: 'vendor', label: '발주처', type: 'select', options: () => [[KEEP, '그대로 두기'], ...vendorOptions()], create: createVendor },
    { key: 'kind',   label: '구분', type: 'select', options: () => [[KEEP, '그대로 두기'], ...pick(KINDS)()] },
    { key: 'designDue', label: '디자인 마감일 (비우면 그대로)', type: 'date' },
    { key: 'orderDue',  label: '발주 마감일 (비우면 그대로)', type: 'date' },
    { key: 'need',   label: '도착 필요일 (비우면 그대로)', type: 'date' },
    { key: 'auto',   label: '직접 넣은 날짜를 지우고 자동 계산으로 되돌리기', type: 'check' },
  ],
  key: [
    { key: 'form', label: '형태', choices: ['A2 포스터', 'A1 포스터', 'X배너', '웹 배너'] },
    { key: 'due',  label: '확정 마감일 (비우면 자동)', type: 'date' },
    { key: 'note', label: '메모', type: 'textarea' },
  ],
  goal: [   // 배정한 일: 날짜는 그 일의 마감일을 따르고 시각만 정합니다
    { key: 'time', label: '마감 시각', type: 'time', required: true },
  ],
  free: [   // 프로젝트와 상관없이 직접 적는 일
    { key: 'text',   label: '할 일', required: true },
    { key: 'target', label: '마감', type: 'datetime-local', required: true },
  ],
  todo: [
    { key: 'text', label: '할 일', required: true },
    { key: 'due',  label: '기한 (비우면 행사일)', type: 'date' },
  ],
  guide: [
    { key: 'visual',  label: '키 비주얼 설명' },
    { key: 'main',    label: '주색', type: 'colors', placeholder: '네이비 #1F3F8F' },
    { key: 'point',   label: '포인트 색', type: 'colors' },
    { key: 'zones',   label: '구역·역할별 색 구분', type: 'colors' },
    { key: 'title',   label: '타이틀 표기' },
    { key: 'slogan',  label: '슬로건' },
    { key: 'chars',   label: '캐릭터·일러스트' },
    { key: 'logos',   label: '주최·주관 로고 띠', type: 'textarea' },
    { key: 'paths',   label: '작업 파일 위치', type: 'textarea' },
    { key: 'memo',    label: '메모', type: 'textarea' },
  ],
  vendor: [
    { key: 'name',   label: '발주처', required: true },
    { key: 'type',   label: '유형', type: 'select', options: () => VENDOR_TYPES },
    { key: 'make',   label: '제작 기간 (영업일, 비우면 기본값)', type: 'number' },
    { key: 'ship',   label: '배송 기간 (영업일, 비우면 기본값)', type: 'number' },
    { key: 'cutoff', label: '당일 접수 마감 시각' },
  ],
  product: [
    { key: 'name',   label: '품목', required: true },
    { key: 'group',  label: '묶음', type: 'select', options: pick(GROUPS) },
    { key: 'kind',   label: '구분', type: 'select', options: pick(KINDS) },
    { key: 'vendor', label: '기본 발주처', type: 'select', options: vendorOptions, create: createVendor },
    { key: 'size',   label: '기본 사이즈 (mm)', choices: SIZES },
    { key: 'note',   label: '사양 메모' },
    { key: 'base',   label: '기본 세트에 포함', type: 'check' },
  ],
  defaults: [
    { key: 'keyLead',  label: '키 디자인 확정 후 나머지 디자인 기간 (영업일)', type: 'number' },
    { key: 'confirm',  label: '시안 전달부터 확정까지 기간 (영업일)', type: 'number' },
    { key: 'make',     label: '제작 기간 (영업일)', type: 'number' },
    { key: 'ship',     label: '배송 기간 (영업일)', type: 'number' },
    { key: 'buffer',   label: '행사 전 여유 (영업일)', type: 'number' },
    { key: 'holidays', label: '공휴일', type: 'textarea', placeholder: '2026-12-25' },
  ],
};

// 타임라인의 도트 아이콘. 글자 하나가 점 하나입니다. (. 은 빈칸, p 는 프로젝트 색)
const DOT_COLORS = { s: '#F2B632', X: 'var(--ink)', o: '#fff', l: '#9AA3B2', c: '#F2B632', y: '#4FA3E3', r: '#EF6F53', w: '#F6E3C0', p: 'currentColor' };
const DOTS = {
  key:    ['....X....', '...XsX...', 'XXXXsXXXX', 'XsssssssX', '.XsssssX.', '..XsssX..', '.XssXssX.', '.XsX.XsX.', 'XXX...XXX'],
  design: ['......XX.', '.....XrrX', '....XyrrX', '...XyyyX.', '..XyyyX..', '.XyyyX...', 'XwyyX....', 'XwwX.....', 'XXX......'],
  paper:  ['XXXXXX...', 'XooooXX..', 'XooooXoX.', 'XooooXXXX', 'XoooooooX', 'XollllloX', 'XoooooooX', 'XollllloX', 'XoooooooX', 'XXXXXXXXX'],
  print:  ['X.........X', 'XXXXXXXXXXX', 'XcccccccccX', 'XcooooooocX', 'XcccccccccX', 'XcooooocccX', 'XcccccccccX', 'XXXXXXXXXXX', 'X.........X', 'X.........X'],
  visit:  ['..XXXXX..', '.XrrrrrX.', 'XrrXXXrrX', 'XrrXoXrrX', 'XrrXXXrrX', '.XrrrrrX.', '..XrrrX..', '...XrX...', '....X....'],
  day:    ['XX.......', 'XpXXX....', 'XpppXXX..', 'XpppppXX.', 'XpppppppX', 'XpppppXX.', 'XpppXXX..', 'XpXXX....', 'XX.......', 'X........', 'X........'],
};
// 점 그림을 SVG 글자로 한 번만 바꿔 둡니다. (위 상수만 쓰므로 안전합니다)
const ICONS = Object.fromEntries(Object.entries(DOTS).map(([name, rows]) => [name,
  `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" width="${rows[0].length * 2}" height="${rows.length * 2}" shape-rendering="crispEdges">` +
  rows.map((row, y) => [...row].map((c, x) => DOT_COLORS[c] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${DOT_COLORS[c]}"/>` : '').join('')).join('') +
  '</svg>']));


/* ---------- 2. 도구 ------------------------------------------------------ */

const $ = id => document.getElementById(id);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// 화면 조각 만들기: h('button', { class: 'btn', onclick: fn }, '저장')
// 글자는 항상 텍스트로 들어가므로 입력한 내용이 코드로 실행될 일이 없습니다.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'style') for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else if (key in el) el[key] = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat(Infinity).filter(c => c != null && c !== false));
  return el;
}
const button = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, label);

// 날짜는 모두 '2026-11-27' 글자로 다룹니다. (글자끼리 크기 비교가 곧 날짜 비교)
const pad     = n => String(n).padStart(2, '0');
const iso     = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate  = s => new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10));
const today   = () => iso(new Date());
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const gap     = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);        // a에서 b까지 며칠
const short   = s => s ? `${+s.slice(5, 7)}.${+s.slice(8, 10)} ${'일월화수목금토'[toDate(s).getDay()]}` : '미정';
const dday    = s => { const n = gap(today(), s); return n === 0 ? '오늘' : n > 0 ? `D-${n}` : `${-n}일 지남`; };

// 목표 시간까지 남은 시간: 하루 이상이면 일, 한 시간 이상이면 시간, 그보다 짧으면 분으로 보여 줍니다.
function untilText(target) {
  const minutes = Math.round((new Date(target) - Date.now()) / 60000), size = Math.abs(minutes);
  const amount = size >= 1440 ? `${Math.floor(size / 1440)}일` : size >= 60 ? `${Math.floor(size / 60)}시간` : `${size}분`;
  return amount + (minutes >= 0 ? ' 남음' : ' 지남');
}
// 체크리스트에 담긴 제작물·키 디자인은 단계가 아니라 그 일 전체를 따라갑니다.
// 단계 번호를 떼어 같은 일인지 가립니다. (미팅·외근·기타 할 일은 단계가 없어 그대로)
const flowKey = ref => /:(event|todo):/.test(ref) ? ref : ref.replace(/:\d+$/, ':flow');
const END_OF_DAY = '18:00';   // 배정한 일의 기본 마감 시각
const isPast = target => new Date(target) < Date.now();
// 직접 적는 일의 기본 마감: 오늘 18시 (18시가 지났으면 내일 18시)
const defaultTarget = () => { const d = new Date(); if (d.getHours() >= 18) d.setDate(d.getDate() + 1); return iso(d) + 'T18:00'; };

// 영업일 n일 이동(음수면 과거로). 주말과 설정의 공휴일은 건너뜁니다.
function workday(start, n) {
  const holidays = new Set((state.config.defaults.holidays || '').match(/\d{4}-\d{2}-\d{2}/g) || []);
  const isOff = s => [0, 6].includes(toDate(s).getDay()) || holidays.has(s);
  let day = start;
  for (let left = Math.abs(n); left > 0;) { day = addDays(day, Math.sign(n)); if (!isOff(day)) left--; }
  while (isOff(day)) day = addDays(day, -1);     // 쉬는 날에 걸리면 앞당깁니다
  return day;
}

function flash(message) {
  $('flash').textContent = message; $('flash').hidden = false;
  clearTimeout(flash.timer); flash.timer = setTimeout(() => $('flash').hidden = true, 5000);
}


/* ---------- 3. 저장소 ---------------------------------------------------- */

// 설정이 비어 있을 때의 뼈대. (실제 품목과 발주처는 저장소에 들어 있습니다)
// checklist: 캘린더 화면의 체크리스트. 항목은 두 가지입니다.
//   배정한 일    { id, ref, time }            마감 = 그 일의 마감일 + time (일의 마감일이 바뀌면 따라 바뀝니다)
//   직접 적은 일 { id, text, target, done }   마감 = target
const EMPTY_CONFIG  = { vendors: [], products: [], checklist: [], defaults: { keyLead: 3, confirm: 2, make: 2, ship: 1, buffer: 1, holidays: '' } };
const EMPTY_PROJECT = { name: '', date: '', color: COLORS[0], key: EMPTY_KEY, items: [], events: [], todos: [], files: [], guide: {} };

// 이 기기에만 남기는 작은 기억(접어 둔 묶음 등). 저장소를 못 쓰는 환경에서는 조용히 넘어갑니다.
function recall(key) { try { return JSON.parse(localStorage.getItem('cal:' + key)); } catch { return null; } }
function remember(key, value) { try { localStorage.setItem('cal:' + key, JSON.stringify(value)); } catch {} }

const state = {
  config: EMPTY_CONFIG,
  projects: [],
  month: today().slice(0, 7),   // 캘린더가 보여 주는 달
  tab: 'status',                // 프로젝트 화면의 탭
  picked: new Set(),            // 일괄 수정하려고 고른 제작물 id
  opened: new Set(),            // 캘린더 화면에서 펼쳐 둔 프로젝트 id
  folded: new Set(recall('folded') || []),   // 체크리스트에서 접어 둔 묶음 이름 ('proof', 'rest'). 이 기기에 기억합니다
  widget: false,                // 데스크톱 앱 창(체크리스트만 보이는 위젯)인지
  onTop: false,                 // 위젯 창이 항상 위에 고정됐는지
  canInstall: false,            // 이 화면에서 데스크톱 앱으로 설치할 수 있는지
  ready: false,
};
let desktop = null; // 데스크톱 앱 기능 (설치한 앱의 창에서만 창 제어가 됩니다)
let db = null;      // 데이터 저장소 (없으면 이 화면에서만 임시로 동작)
let assets = null;  // 사진·파일 저장소 (없으면 첨부 버튼을 숨김)

async function connect() {
  const use = name => window.claude?.use?.(name) ?? Promise.resolve(null);
  [db, assets] = await Promise.all([use('db'), use('assets')]);
  if (!db) { state.ready = true; flash('저장소에 연결되지 않아 바꾼 내용이 저장되지 않습니다.'); return render(); }

  const fail = e => flash(`저장소를 읽지 못했습니다 (${e.code})`);
  const slow = setTimeout(() => state.ready || flash('데이터를 아직 불러오지 못했습니다. 잠시 기다려 주세요.'), 10000);
  // 저장소 내용이 바뀔 때마다(내가 저장했을 때 포함) 상태를 갈아 끼우고 다시 그립니다.
  db.doc('config/main').onSnapshot(snap => {
    clearTimeout(slow);
    const saved = snap.exists ? structuredClone(snap.data()) : {};
    // 예전에 담아 둔 체크리스트 항목도 같은 이유로 단계 번호를 한 칸 밉니다. (제작물 단계를 가리키는 ref만)
    if (!saved.v) (saved.checklist || []).forEach(entry => {
      const m = entry.ref?.match(/^(.+):([^:]+):(\d+)$/);
      if (m && !['key', 'event', 'todo'].includes(m[2]) && +m[3] >= 1) entry.ref = `${m[1]}:${m[2]}:${+m[3] + 1}`;
    });
    saved.v = 2;
    state.config = { ...EMPTY_CONFIG, ...saved, checklist: saved.checklist || [], defaults: { ...EMPTY_CONFIG.defaults, ...saved.defaults } };
    state.ready = true; render();
  }, fail);
  db.collection('projects').onSnapshot(snap => {
    state.projects = snap.docs.map(d => ({ ...EMPTY_PROJECT, ...structuredClone(d.data()), id: d.id }));
    state.projects.forEach(p => p.items.forEach(item => {
      item.stage ||= 0;                                    // 단계가 비어 있으면 처음부터
      // 예전 저장분(v 없음)은 "컨펌" 한 단계였습니다. 시안 전달·시안 확정 두 단계로 늘어난 만큼 번호를 한 칸 밉니다.
      if (!item.v) { if (item.stage >= 1) item.stage += 1; item.v = 2; }
    }));
    state.projects.forEach(p => p.key = { ...EMPTY_KEY, ...p.key });           // 키 디자인 칸이 없던 프로젝트 채우기
    render();
  }, fail);
}

// 저장은 문서 하나당 한 번에 하나씩 차례로 보냅니다.
const queue = {};
function write(path, data) {
  if (!db) return render();
  const send = () => data ? db.doc(path).set(JSON.parse(JSON.stringify(data))) : db.doc(path).delete();
  queue[path] = (queue[path] || Promise.resolve()).then(send).catch(e => flash(`저장하지 못했습니다 (${e.code})`));
}
function commit(project) {                       // 프로젝트 하나를 통째로 저장
  if (!db && !state.projects.includes(project)) state.projects.push(project);
  const { id, ...data } = project;
  write('projects/' + id, data);
}
function removeProject(project) {
  if (!db) state.projects = state.projects.filter(p => p !== project);
  write('projects/' + project.id, null);
  location.hash = 'calendar';
}
const commitConfig = () => write('config/main', state.config);
// 프로젝트를 보여 줄 순서: 끌어서 정한 순서(order)가 먼저, 정한 적이 없으면 행사일 순
const sortedProjects = () => [...state.projects].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.date.localeCompare(b.date));


/* ---------- 4. 계산 ------------------------------------------------------ */

// 제작물의 발주처. "발주 없음"은 시안 확정 뒤에 전달만 남고 제작·배송 기간이 없습니다.
const vendorOf = item => item.vendor === NONE ? { name: '발주 없음', type: 'none', make: 0 }
  : state.config.vendors.find(v => v.id === item.vendor) || { name: '미지정', type: 'order' };
const vendorName = id => vendorOf({ vendor: id }).name;
const stagesOf = item => STAGES[vendorOf(item).type] || STAGES.order;

// 마감 역산: 도착 필요일에서 배송·제작·시안 확정 기간을 거꾸로 뺍니다.
//   행사일 ─(여유)→ 도착 ─(배송+제작)→ 발주(= 시안 확정 마감) ─(확정 기간)→ 디자인(= 시안 전달 마감)
// 제작물에 직접 적은 날짜(도착 필요일, 발주 마감일, 디자인 마감일)가 있으면 그 날짜를 먼저 씁니다.
function schedule(project, item) {
  const d = state.config.defaults, v = vendorOf(item);
  const make   = v.make ?? d.make;
  const ship   = v.type === 'order' ? (v.ship ?? d.ship) : 0;      // 전달·자체 인쇄·발주 없음은 배송 없음
  const arrive = item.need || workday(project.date, -d.buffer);
  const order  = item.orderDue || workday(arrive, -(make + ship));
  return { design: item.designDue || workday(order, -d.confirm), order, proof: workday(order, 1), arrive };
}

// 키 디자인 마감: 확정은 직접 적은 날짜가 먼저, 없으면 가장 이른 디자인 마감에서 keyLead 영업일 앞.
// 디자인·시안 전달은 확정에서 확정 기간만큼 앞입니다. (제작물이 아직 없으면 기본 소요일로 가늠합니다)
function keyDue(project) {
  const d = state.config.defaults;
  const firstDesign = project.items.map(item => schedule(project, item).design).sort()[0] || schedule(project, {}).design;
  const confirm = project.key.due || workday(firstDesign, -d.keyLead);
  return { make: workday(confirm, -d.confirm), confirm };
}

// 단계 흐름: holder(제작물이나 키 디자인)의 stage(지금 단계)를 읽고 바꿉니다.
const flowOf = (holder, names, save) => ({
  names, at: holder.stage,
  go(n) { holder.stage = n; save(); },                                             // n번 단계로 이동
  redo() { holder.stage = 0; save(); },                                            // 피드백을 받아 다시 디자인으로
});

// 프로젝트의 모든 것을 "할 일" 목록으로 바꿉니다.
//   { ref 고유 이름, project, date, text, tag, done, now(지금 할 차례), end(끝을 알리는 일), toggle() }
// 절차가 있는 일(키 디자인, 제작물)은 index(몇 번째 단계인지)와 flow(flowOf 참고)도 가집니다.
function tasksOf(project) {
  const save = () => commit(project);
  const key = project.key, keyDates = keyDue(project);
  const keySteps = KEY_STEPS.map((name, i) => ({
    ref: `${project.id}:key:${i}`, index: i,
    project, date: name === '시안 확정' ? keyDates.confirm : keyDates.make, text: `키 디자인 ${name}`, short: '키 디자인', tag: name === '시안 확정' ? '키' : undefined,
    kind: 'key', done: i < key.stage, now: i === key.stage, end: i === KEY_STEPS.length - 1, step: name,
    flow: flowOf(key, KEY_STEPS, save),
  }));
  const steps = project.items.flatMap(item => {
    const due = schedule(project, item), names = stagesOf(item);
    return names.map((name, i) => ({
      ref: `${project.id}:${item.id}:${i}`, index: i,
      project, item, date: due[STEP[name].due], text: `${item.name} ${name}`, short: item.name, tag: STEP[name].tag,
      kind: STEP[name].due, done: i < item.stage, now: i === item.stage, end: i === names.length - 1, step: name,
      flow: flowOf(item, names, save),
    }));
  });
  const events = project.events.map(ev => ({
    ref: `${project.id}:event:${ev.id}`,
    project, date: ev.date, text: EVENTS[ev.type].name + (ev.place ? ` · ${ev.place}` : ''), short: project.name,
    tag: EVENTS[ev.type].tag, kind: ev.type, solid: true, done: !!ev.done, now: true, end: true,
    toggle() { ev.done = !ev.done; save(); },
  }));
  const todos = project.todos.map(td => ({
    ref: `${project.id}:todo:${td.id}`,
    project, date: td.due || project.date, text: td.text, short: td.text, tag: '할 일', kind: 'todo',
    done: !!td.done, now: true, end: true,
    toggle() { td.done = !td.done; save(); },
  }));
  return [...keySteps, ...steps, ...events, ...todos];
}

// 타임라인에 찍을 표시: 키 디자인 확정, 디자인 마감, 지류 마감, 실사 마감, 사전 견학, 행사
function milestones(project) {
  const tasks = tasksOf(project);
  const first = test => tasks.filter(test).map(t => t.date).sort()[0];
  return [
    { icon: 'key',    name: '키 디자인 확정', date: keyDue(project).confirm },
    { icon: 'design', name: '디자인 마감', date: first(t => t.kind === 'design') },
    { icon: 'paper',  name: '지류 마감',   date: first(t => t.kind === 'order' && t.item.kind === '지류') },
    { icon: 'print',  name: '실사 마감',   date: first(t => t.kind === 'order' && t.item.kind === '실사') },
    ...project.events.filter(ev => ev.type === 'visit').map(ev => ({ icon: 'visit', name: '사전 견학', date: ev.date })),
    { icon: 'day',    name: '행사',        date: project.date },
  ].filter(m => m.date);
}


/* ---------- 5. 공용 부품 -------------------------------------------------- */

function icon(name) { const el = h('span', { class: 'ico' }); el.innerHTML = ICONS[name]; return el; }

function lineIcon(name) {
  const el = h('span', { class: 'li' });
  el.innerHTML = `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${LINES[name]}"/></svg>`;
  return el;
}

// 단계 줄: 단계마다 점 하나. 끝낸 단계는 채운 점, 남은 단계는 빈 점, 지금 단계만 그 단계의 색과 아이콘으로 강조합니다.
//   flow는 flowOf가 만든 흐름, compact면 지금 단계만 이름을 보여 줌
// 끝낸 단계를 누르면 그 단계로 되돌아가고, 지금·남은 단계를 누르면 그 단계까지 끝낸 것으로 넘어갑니다.
// 시안 전달·시안 확정 단계에서는 "↺ 수정"으로 디자인 단계로 돌아갑니다.
function stepTrack({ names, at, go, redo }, compact = false) {
  return h('div', { class: 'track' + (compact ? ' compact' : '') },
    names.map((name, i) => h('button', {
      type: 'button', title: name, class: 'stp' + (i < at ? ' done' : i === at ? ' now' : ''),
      style: { '--s': LOOK[name].color }, onclick: () => go(i < at ? i : i + 1),
    }, i === at ? lineIcon(LOOK[name].icon) : h('i', { class: 'pt' }), h('span', { class: 'lb' }, name))),
    LOOP.includes(names[at]) && button('↺ 수정', redo, 'tiny'),
    at >= names.length && h('b', { class: 'alldone' }, lineIcon('check'), '완료'));
}

// 체크리스트에 담기 버튼. 이미 담긴 일은 "담김"으로만 보여 줍니다. (마감 시각은 기본값으로 들어가고 체크리스트에서 바꿉니다)
function goalButton(task) {
  const list = state.config.checklist;
  if (task.done) return null;
  if (list.some(entry => entry.ref && flowKey(entry.ref) === flowKey(task.ref))) return h('small', { class: 'held' }, '담김');
  return button('+ 체크리스트', e => { e.preventDefault(); list.push({ id: newId(), ref: task.ref, time: END_OF_DAY }); commitConfig(); render(); }, 'tiny');
}

// 할 일 한 줄. 미팅·외근·기타 할 일은 체크박스, 절차가 있는 일은 "‹ 단계 줄 ›"로 보여 줍니다.
function taskRow(task, withProject = false, extra = null) {
  const late = !task.done && task.date < today();
  const cls = 'task' + (task.done ? ' done' : '') + (late ? ' late' : '');
  const name = withProject && h('b', { style: { color: task.project.color } }, task.project.name + ' ');
  const when = h('time', { class: task.date === today() && !task.done ? 'is-today' : '' },
    task.date === today() ? '오늘' : short(task.date) + (late ? ' 지남' : ''));
  if (!task.flow) return h('label', { class: cls },
    h('input', { type: 'checkbox', checked: task.done, onchange: () => task.toggle() }), h('span', {}, name, task.text), when, extra);

  const { names, at, go } = task.flow;                       // at이 names 길이와 같으면 모두 끝난 것
  const here = task.now || (task.done && task.end);          // 이 줄이 지금 단계를 가리키는가 (달력에서는 아닐 수 있음)
  return h('div', { class: cls + ' flow' },
    h('div', { class: 'head' }, h('span', {}, name, task.short, !here && ` (${task.step} 마감)`), when, extra),
    h('div', { class: 'flowbar' },
      at > 0 && button('‹', () => go(at - 1), 'tiny'),                    // 이전 단계로 되돌리기
      stepTrack(task.flow, true),
      at < names.length && button('›', () => go(at + 1), 'tiny')));       // 지금 단계를 끝내고 다음으로
}

// 마감 타임라인 바. 아이콘에 마우스를 대거나 누르면 무슨 마감이고 며칠인지 뜹니다.
function timeline(project) {
  if (!project.date) return null;
  const marks = milestones(project);
  const start = [today(), ...marks.map(m => m.date)].sort()[0];
  const at = date => Math.min(100, Math.max(0, gap(start, date) / Math.max(1, gap(start, project.date)) * 100));
  const sameDay = {};                                   // 같은 날 마감은 한 자리에 묶습니다
  for (const m of marks) (sameDay[m.date] ||= []).push(m);
  return h('div', { class: 'timeline' },
    h('i', { class: 'passed', style: { width: at(today()) + '%' } }),
    h('i', { class: 'now', style: { left: at(today()) + '%' } }),
    Object.entries(sameDay).map(([date, group]) => h('button', {
      type: 'button',
      class: 'pin' + (date < today() ? ' past' : '') + (at(date) > 66 ? ' tip-right' : at(date) < 34 ? ' tip-left' : ''),
      style: { left: at(date) + '%', color: project.color },
      'data-tip': group.map(m => `${m.name} ${short(date)} · ${dday(date)}`).join('\n'),
    }, group.map(m => icon(m.icon)))));
}

// 색 칸: "네이비 #1F3F8F" 같은 줄에서 색을 찾아 견본으로 보여 줍니다.
const swatches = text => h('div', { class: 'swatches' }, text.split('\n').filter(Boolean).map(line => {
  const hex = line.match(/#[0-9a-fA-F]{6}\b/)?.[0];
  return h('span', { class: 'swatch' }, hex && h('i', { style: { background: hex } }), line);
}));

// 양식의 칸 중 내용이 있는 것만 "이름: 내용"으로 보여 줍니다.
const fieldList = (fields, value) => h('dl', { class: 'fields' },
  fields.filter(f => !WHEN.includes(f) && value[f.key]).map(f => h('div', {},
    h('dt', {}, f.label),
    h('dd', {}, f.type === 'colors' ? swatches(value[f.key]) : value[f.key]))));

// 사진·파일 첨부. holder.files 배열에 { id, name, type }을 쌓습니다.
function fileList(holder, save, label = '사진·파일 추가') {
  const files = holder.files ||= [];
  const add = async e => {
    for (const file of e.target.files) {
      try { const up = await assets.upload(file); files.push({ id: up.id, name: file.name, type: up.contentType }); }
      catch (err) { flash(`${file.name}: 올리지 못했습니다 (${err.code}). 사진, PDF, mp4, 텍스트만 20MB까지 됩니다.`); }
    }
    save();
  };
  const remove = file => { files.splice(files.indexOf(file), 1); assets?.delete(file.id).catch(() => {}); save(); };
  return h('div', { class: 'files' },
    files.map(file => h('figure', {},
      h('a', { href: '/_blob/' + file.id, target: '_blank' },
        file.type?.startsWith('image/') ? h('img', { src: '/_blob/' + file.id, alt: file.name, loading: 'lazy' }) : file.name),
      button('×', () => remove(file), 'tiny'))),
    assets && h('label', { class: 'btn' }, label, h('input', { type: 'file', multiple: true, hidden: true, onchange: add })));
}

// 입력 창 열고 닫기 (창 하나를 모든 양식과 목록이 함께 씁니다)
function openDialog(title, ...body) {
  $('dlg').replaceChildren(h('header', {}, h('h2', {}, title), button('×', closeDialog, 'tiny')), ...body);
  if (!$('dlg').open) $('dlg').showModal();
}
const closeDialog = () => $('dlg').close();

// 양식 창: 칸 목록(fields)과 현재 값(value)을 받아 저장할 때 onSave(새 값)를 부릅니다.
// back을 주면 저장하거나 취소한 뒤 그 함수를 불러 이전 창으로 돌아갑니다.
function openForm({ title, fields, value = {}, onSave, onDelete, back }) {
  const close = () => { closeDialog(); back?.(); };   // back이 있으면 닫은 뒤 이전 창으로 돌아갑니다
  const inputs = {};
  const rows = fields.map(f => {
    const v = value[f.key] ?? '';
    const input = inputs[f.key] =
      f.type === 'select' ? h('select', {}, f.options().map(([val, text]) => h('option', { value: val, selected: val === v }, text))) :
      f.type === 'check'  ? h('input', { type: 'checkbox', checked: !!v }) :
      f.type === 'textarea' || f.type === 'colors' ? h('textarea', { rows: 3, value: v, placeholder: f.placeholder }) :
      h('input', { type: f.type || 'text', value: v, required: f.required, placeholder: f.placeholder });
    input.id = 'f-' + f.key;
    // choices가 있는 칸은 아래에 고르기 목록이 붙고, 고르면 칸에 그대로 적힙니다.
    const chooser = f.choices && h('select', { 'aria-label': f.label + ' 규격 고르기', onchange: e => { if (e.target.value) input.value = e.target.value; } },
      h('option', { value: '' }, '목록에서 고르기'), f.choices.map(c => h('option', {}, c)));
    // create가 있는 선택 칸은 맨 아래에 "새로 추가"가 붙고, 고르면 이름을 적는 칸이 나타납니다.
    const fresh = f.create && (inputs[f.key + NEW] = h('input', { type: 'text', hidden: true, placeholder: '새 ' + f.label + ' 이름' }));
    if (fresh) {
      input.append(h('option', { value: NEW }, '+ 새로 추가'));
      input.addEventListener('change', () => { fresh.hidden = input.value !== NEW; if (!fresh.hidden) fresh.focus(); });
    }
    return h('label', { class: 'field' + (f.type === 'check' ? ' inline' : '') }, h('span', {}, f.label), input, fresh, chooser);
  });
  const read = f => {
    const el = inputs[f.key];
    if (el.value === NEW) { const name = inputs[f.key + NEW].value.trim(); return name ? f.create(name) : (value[f.key] ?? ''); }   // 이름을 안 적었으면 원래 값
    return f.type === 'check' ? el.checked : f.type === 'number' ? (el.value === '' ? null : +el.value) : el.value.trim();
  };
  const submit = e => {
    e.preventDefault();
    onSave(Object.fromEntries(fields.map(f => [f.key, read(f)])));
    close();
  };
  // 삭제는 실수를 막으려고 두 번 눌러야 합니다.
  const del = onDelete && button('삭제', e => {
    if (e.target.dataset.sure) { onDelete(); close(); }
    else { e.target.dataset.sure = 1; e.target.textContent = '한 번 더 누르면 삭제'; }
  }, 'danger');
  openDialog(title, h('form', { class: 'form', onsubmit: submit }, rows,
    h('footer', {}, del, button('취소', close), h('button', { class: 'btn primary' }, '저장'))));
}

// 손잡이(⋮⋮)를 끌어 순서를 바꿉니다. 마우스와 터치 모두 됩니다. (제작물 줄과 프로젝트 카드가 함께 씁니다)
//   selector: 순서를 바꿀 조각의 CSS 선택자,  grid: 여러 칸으로 놓인 배치면 true
//   drop(to): 놓았을 때 부르는 함수. to는 "끌던 것을 뺀 나머지" 가운데 몇 번째 자리인지입니다.
function dragToReorder(e, selector, grid, drop) {
  const grip = e.currentTarget, row = grip.closest(selector);
  const others = [...row.parentNode.querySelectorAll(selector)].filter(r => r !== row);
  let to = null;                                            // 놓일 자리 (움직이지 않았으면 null)
  try { grip.setPointerCapture(e.pointerId); } catch {}     // 손잡이 밖으로 나가도 계속 따라오게
  row.classList.add('dragging');
  // 포인터가 이 조각을 지나쳤는가: 한 줄 목록은 세로 가운데, 여러 칸 배치는 읽는 순서(위→아래, 왼→오른쪽)로 봅니다.
  const passed = (r, ev) => {
    const box = r.getBoundingClientRect();
    return grid ? ev.clientY > box.bottom || (ev.clientY > box.top && ev.clientX > box.left + box.width / 2)
                : ev.clientY > box.top + box.height / 2;
  };
  const move = ev => {
    to = others.filter(r => passed(r, ev)).length;          // 지나친 조각의 수가 곧 놓일 자리
    others.forEach(r => r.classList.remove('drop-before', 'drop-after'));
    others[to] ? others[to].classList.add('drop-before') : others[to - 1]?.classList.add('drop-after');
  };
  const stop = () => grip.removeEventListener('pointermove', move);
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', () => { stop(); to === null ? render() : drop(to); }, { once: true });
  grip.addEventListener('pointercancel', () => { stop(); render(); }, { once: true });
}
const grip = (label, ondrag) => h('button', { type: 'button', class: 'grip', 'aria-label': label + ' 순서 바꾸기', onpointerdown: ondrag }, '⋮⋮');
// 배열에서 item을 빼서 to 자리에 다시 넣습니다.
const moveTo = (list, item, to) => { list.splice(list.indexOf(item), 1); list.splice(to, 0, item); return list; };

// 목록에 넣고 빼는 저장을 한 줄로: edit(목록, 대상, 새 값) / 대상이 없으면 새로 추가
const upsert = (list, target, values, extra = {}) => target ? Object.assign(target, values) : list.push({ id: newId(), ...extra, ...values });
const drop   = (list, target) => list.splice(list.indexOf(target), 1);


/* ---------- 6. 화면 ------------------------------------------------------ */

/* 6-1. 메뉴 */
function navView(hash) {
  const link = (to, label, color) => h('a', { href: '#' + to, class: hash === to ? 'on' : '' }, color && h('i', { class: 'dot', style: { background: color } }), label);
  const [active, archived] = [false, true].map(flag => sortedProjects().filter(p => !!p.archived === flag));
  return [
    h('h1', {}, '행사 일정'),
    link('calendar', '캘린더'), link('settings', '설정'),
    h('h2', {}, '진행 중인 프로젝트'),
    active.map(p => link('p-' + p.id, p.name, p.color)),
    button('+ 프로젝트', () => editProject(), 'ghost'),
    archived.length > 0 && h('details', {}, h('summary', {}, `종료된 프로젝트 ${archived.length}`), archived.map(p => link('p-' + p.id, p.name, p.color))),
  ].flat().filter(Boolean);
}

/* 6-2. 캘린더 + 전체 프로젝트 현황 */
function calendarView() {
  const active = sortedProjects().filter(p => !p.archived);
  const tasks = active.flatMap(tasksOf);
  // 카드를 끌어 놓으면 새 순서대로 번호(order)를 매기고, 번호가 바뀐 프로젝트만 저장합니다.
  const reorder = (project, to) => {
    moveTo(active, project, to).forEach((p, i) => { if (p.order !== i) { p.order = i; commit(p); } });
    render();
  };
  // 배치: 왼쪽 위 달력, 왼쪽 아래 프로젝트(한 줄씩), 오른쪽 체크리스트
  return h('div', { class: 'split' },
    monthGrid(tasks.filter(t => t.tag)),
    checklistPanel(tasks),
    h('section', { class: 'cards' },
      h('h2', {}, `진행 중인 프로젝트 ${active.length}개`),
      active.length ? active.map(p => projectCard(p, reorder)) : h('p', { class: 'empty' }, '진행 중인 프로젝트 없음')));
}

// 체크리스트: 위에는 오늘(오늘 마감 + 오늘 하려고 올린 일), 아래에는 나머지 전체. 프로젝트의 일을 배정하거나 직접 적어 넣습니다.
//   tasks: 진행 중인 프로젝트의 모든 할 일. 배정한 항목은 ref로 그 할 일을 가리킵니다.
function checklistPanel(tasks) {
  const list = state.config.checklist;
  const { views, today: todayRows, proof, rest, dueToday, pinned, save } = checklistViews(tasks);

  const editGoal = v => v.entry.ref
    ? openForm({ title: `마감 ${short(v.target.slice(0, 10))}`, fields: FORMS.goal, value: { time: v.target.slice(11) },
        onSave: values => { Object.assign(v.entry, values); delete v.entry.target; save(); } })
    : openForm({ title: '할 일', fields: FORMS.free, value: v.entry, onSave: values => { Object.assign(v.entry, values); save(); } });
  const addFree = () => openForm({ title: '할 일 추가', fields: FORMS.free, value: { target: defaultTarget() },
    onSave: values => { list.push({ id: newId(), ...values, done: false }); save(); } });

  // 오늘 하기 버튼: 마감이 남은 일을 오늘 구역으로 올리거나 다시 내립니다. 올린 날짜를 적어 두므로 다음 날이면 저절로 풀립니다.
  const pin = v => dueToday(v) ? h('i') : button(pinned(v) ? '↓ 내리기' : '↑ 오늘', () => { v.entry.today = pinned(v) ? '' : today(); save(); }, 'tiny');
  // 한 줄: 체크박스 | 이름 + 지금 단계(옆으로 나란히) | 오늘 하기 | 남은 시간 | 빼기
  const row = v => h('div', { class: 'goal' + (v.done ? ' done' : '') },
    h('input', { type: 'checkbox', checked: v.done, disabled: v.gone, onchange: v.check, 'aria-label': v.text + ' 끝냄' }),
    h('span', { class: 'what' }, v.name, v.task?.flow && !v.done && stepTrack(v.task.flow, true)),
    pin(v),
    h('button', { type: 'button', class: 'until' + (v.late ? ' late' : ''), 'data-until': v.target, title: '마감 ' + v.target.replace('T', ' '), onclick: () => editGoal(v) }, untilText(v.target)),
    button('×', () => { drop(list, v.entry); save(); }, 'tiny'));
  // 프로젝트 이름(옆에 D-day)을 한 번만 달고 그 아래에 그 프로젝트의 일을 늘어놓습니다. 직접 적은 일은 "기타"로 묶습니다.
  const grouped = rows => byProject(rows).map(([project, group]) => [
    h('h4', { style: project && { color: project.color } }, project ? [project.name, h('span', { class: 'dday', style: { '--c': project.color } }, dday(project.date))] : '기타'),
    group.map(row)]);
  const part = (title, rows) => [h('h3', {}, `${title} ${rows.length}`), rows.length ? grouped(rows) : h('p', { class: 'empty' }, '없음')];
  // 접었다 펼 수 있는 묶음. 접어 둔 상태는 이 기기에 기억합니다.
  const fold = (key, title, rows) => rows.length > 0 && h('details', {
    class: 'waitbox', open: !state.folded.has(key), ontoggle: e => setFold(key, !e.target.open),
  }, h('summary', {}, `${title} ${rows.length}`), grouped(rows));

  const finished = views.filter(v => v.done);
  return h('aside', { class: 'goals' },
    h('header', {}, h('h2', {}, '체크리스트'),
      finished.length > 0 && button('끝낸 것 지우기', () => { finished.forEach(v => drop(list, v.entry)); save(); }),
      state.canInstall && button('모니터에 고정', () => desktop.install.request().catch(() => {})),
      state.widget && !state.onTop && button('항상 위에 고정', () => pinWindow()),
      !state.widget && document.pictureInPictureEnabled && button(pip.open ? '작은 창 닫기' : '작은 창', togglePip),
      button('직접 추가', addFree), button('남은 일 배정', () => openAssign(tasks), 'primary')),
    part('오늘', todayRows),                         // 오늘 마감인 일 + 오늘 하려고 올린 일
    fold('proof', '시안 체크부터', proof),
    fold('rest', '전체', rest));
}

// 체크리스트 항목을 그릴 모양으로 풀고 세 구역으로 나눕니다. 사이트 화면과 작은 고정 창이 함께 씁니다.
//   한 항목: { entry, task, name 이름, step 지금 단계, done, late 마감 지남, target 마감, check() }
//   구역: today(오늘 마감 + 오늘 하려고 올린 일), proof(그중 시안 체크부터), rest(나머지 전체)
function checklistViews(tasks) {
  const find = new Map(tasks.map(t => [t.ref, t]));
  const save = () => { commitConfig(); render(); };
  const view = entry => {
    if (!entry.ref) return { entry, name: entry.text, text: entry.text, done: !!entry.done, target: entry.target, check() { entry.done = !entry.done; save(); } };
    let task = find.get(entry.ref);
    // 제작물·키 디자인은 지금 단계를 따라갑니다. 시안 확정을 끝내면 같은 줄이 발주로 넘어가고, 마감도 그 단계의 마감일로 바뀝니다.
    // 모든 단계를 끝냈으면 마지막 단계를 끝낸 것으로 보여 줍니다.
    if (task?.flow) task = find.get(entry.ref.replace(/\d+$/, Math.min(task.flow.at, task.flow.names.length - 1)));
    const time = entry.time || entry.target?.slice(11, 16) || END_OF_DAY;     // 예전 방식(target)으로 담긴 항목도 읽습니다
    if (!task) return { entry, name: '프로젝트에서 지워진 일', text: '프로젝트에서 지워진 일', done: false, gone: true, target: `${today()}T${time}` };
    // 체크하면 그 단계까지 끝낸 것으로, 풀면 그 단계로 되돌립니다.
    const check = () => task.flow ? task.flow.go(task.done ? task.index : task.index + 1) : task.toggle();
    return { entry, task, name: task.flow ? task.short : task.text, step: task.flow && !task.done ? task.step : '', text: task.text, done: task.done, target: `${task.date}T${time}`, check };
  };
  const views = state.config.checklist.map(view).sort((a, b) => a.target.localeCompare(b.target));
  views.forEach(v => { v.late = isPast(v.target) && !v.done; });
  // 오늘 마감: 마감이 오늘이거나, 마감이 지났는데 아직 끝내지 않은 것
  const dueToday = v => v.target.slice(0, 10) === today() || (!v.done && v.target.slice(0, 10) < today());
  const pinned = v => v.entry.today === today();                                // 오늘 하려고 올린 것
  // 시안 체크 단계이거나 그 뒤인 일은 오늘 구역 맨 아래에 따로 모읍니다.
  const afterProof = v => { const names = v.task?.flow?.names || [], at = names.indexOf('시안 체크'); return at >= 0 && v.task.flow.at >= at; };
  const inToday = views.filter(v => dueToday(v) || pinned(v));
  return { views, today: inToday.filter(v => !afterProof(v)), proof: inToday.filter(afterProof), rest: views.filter(v => !dueToday(v) && !pinned(v)), dueToday, pinned, save };
}
// 줄들을 프로젝트별로 묶습니다: [[프로젝트(없으면 null), 줄들], ...]
function byProject(rows) {
  const groups = new Map();
  for (const v of rows) { const project = v.task?.project || null; groups.set(project, [...(groups.get(project) || []), v]); }
  return [...groups];
}
// 묶음을 접거나 폅니다. 이 기기에 기억하고, 작은 고정 창에도 반영합니다.
function setFold(key, folded) {
  folded ? state.folded.add(key) : state.folded.delete(key);
  remember('folded', [...state.folded]); drawPip();
}

/* 작은 고정 창: 크롬의 "PIP(화면 속 화면)" 창에 체크리스트를 띄웁니다. 이 창은 다른 창 위에 늘 떠 있습니다.
   웹 페이지를 그대로 띄울 수는 없어서, 체크리스트를 캔버스에 그림으로 그리고 그 그림을 영상처럼 내보냅니다.
   그래서 작은 창 안에서는 누를 수 없고(보기 전용), 창의 ⏮ ⏭ 버튼으로 두 묶음을 접고 폅니다. */
const pip = { open: false, canvas: document.createElement('canvas'), video: Object.assign(document.createElement('video'), { muted: true, playsInline: true }) };

async function togglePip() {
  if (pip.open) return document.exitPictureInPicture().catch(() => {});
  try {
    drawPip(true);
    pip.video.srcObject = pip.canvas.captureStream();
    await pip.video.play();
    await pip.video.requestPictureInPicture();
    pip.open = true;
    // 작은 창의 ⏮ = "시안 체크부터" 접기/펴기, ⏭ = "전체" 접기/펴기
    navigator.mediaSession?.setActionHandler('previoustrack', () => setFold('proof', !state.folded.has('proof')));
    navigator.mediaSession?.setActionHandler('nexttrack', () => setFold('rest', !state.folded.has('rest')));
    pip.video.addEventListener('leavepictureinpicture', () => {
      pip.open = false; pip.video.srcObject?.getTracks().forEach(track => track.stop()); pip.video.srcObject = null; render();
    }, { once: true });
    drawPip(); setTimeout(drawPip, 400);                    // 영상이 시작된 뒤에 한 번 더 그려야 첫 화면이 나옵니다
  } catch (e) { flash(`작은 창을 띄우지 못했습니다 (${e.name})`); }
  render();
}

// 체크리스트를 캔버스에 그립니다. 내용이 바뀔 때마다(render), 그리고 30초마다 다시 그립니다.
function drawPip(force = false) {
  if (!pip.open && !force) return;
  const W = 400, PAD = 14, LINE = 26, SCALE = 2;
  const css = getComputedStyle(document.documentElement), color = name => css.getPropertyValue(name).trim();
  const font = (weight, size) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  const { today: todayRows, proof, rest } = checklistViews(sortedProjects().filter(p => !p.archived).flatMap(tasksOf));
  // 1) 그릴 줄을 순서대로 모읍니다: 구역 제목 / 프로젝트 이름 / 할 일
  const lines = [];
  const section = (title, rows, key) => {
    const folded = key && state.folded.has(key);
    if (key && !rows.length) return;
    lines.push({ kind: 'title', text: `${key ? (folded ? '▸ ' : '▾ ') : ''}${title} ${rows.length}` });
    if (!folded) for (const [project, group] of byProject(rows)) {
      lines.push({ kind: 'project', text: project ? project.name : '기타', tag: project && dday(project.date), color: project?.color });
      group.forEach(v => lines.push({ kind: 'row', v }));
    }
  };
  section('오늘', todayRows); section('시안 체크부터', proof, 'proof'); section('전체', rest, 'rest');
  // 2) 줄 수에 맞춰 캔버스 크기를 정하고 그립니다
  const canvas = pip.canvas, g = canvas.getContext('2d');
  canvas.width = W * SCALE; canvas.height = Math.max(160, lines.length * LINE + PAD * 2) * SCALE;
  g.scale(SCALE, SCALE); g.textBaseline = 'middle';
  g.fillStyle = color('--surface'); g.fillRect(0, 0, W, canvas.height);
  const fit = (text, max) => { let t = text; while (t.length > 1 && g.measureText(t).width > max) t = t.slice(0, -2) + '…'; return t; };   // 넘치면 말줄임
  lines.forEach((line, i) => {
    const y = PAD + i * LINE + LINE / 2;
    if (line.kind === 'title') {
      g.fillStyle = color('--line'); g.fillRect(PAD, y - LINE / 2 + 2, W - PAD * 2, 1);
      g.font = font(700, 12); g.fillStyle = color('--sub'); g.fillText(line.text, PAD, y + 2);
    } else if (line.kind === 'project') {
      g.font = font(700, 12); g.fillStyle = line.color || color('--sub');
      const name = fit(line.text, W - PAD * 2 - 60); g.fillText(name, PAD, y + 2);
      if (line.tag) {                                       // D-day 꼬리표
        const x = PAD + g.measureText(name).width + 6; g.font = font(700, 10);
        const w = g.measureText(line.tag).width + 10;
        g.beginPath(); g.roundRect(x, y - 6, w, 15, 3); g.fill();
        g.fillStyle = '#fff'; g.fillText(line.tag, x + 5, y + 2);
      }
    } else {
      const v = line.v, until = untilText(v.target);
      g.strokeStyle = color('--sub'); g.lineWidth = 1.2; g.strokeRect(PAD + 1, y - 6, 12, 12);          // 체크박스
      if (v.done) { g.beginPath(); g.moveTo(PAD + 3, y); g.lineTo(PAD + 6, y + 3); g.lineTo(PAD + 11, y - 4); g.stroke(); }
      g.font = font(700, 12); g.textAlign = 'right';                                                    // 남은 시간 (오른쪽)
      g.fillStyle = v.done ? color('--sub') : v.late ? color('--warn') : color('--ink'); g.fillText(until, W - PAD, y);
      const room = W - PAD * 2 - 22 - g.measureText(until).width - 10;
      g.textAlign = 'left'; g.font = font(500, 13); g.fillStyle = v.done ? color('--sub') : color('--ink');
      const name = fit(v.name, room - (v.step ? 70 : 0)); g.fillText(name, PAD + 22, y);                // 이름
      if (v.step) { g.font = font(700, 12); g.fillStyle = LOOK[v.step].color; g.fillText(v.step, PAD + 22 + g.measureText(name).width + 14, y); }   // 지금 단계
    }
  });
}

// 배정 창: 남은 일을 프로젝트별로 보여 주고, 고른 것을 체크리스트에 담습니다. 마감일은 각 일의 마감일, 시각만 여기서 정합니다.
function openAssign(tasks) {
  const list = state.config.checklist, taken = new Set(list.filter(entry => entry.ref).map(entry => flowKey(entry.ref))), chosen = new Set();
  const time = h('input', { type: 'time', id: 'f-time', value: END_OF_DAY });
  const box = h('div', { class: 'list' });
  const pick = task => h('label', { class: 'pickrow' },
    h('input', { type: 'checkbox', checked: chosen.has(task.ref), onchange: e => e.target.checked ? chosen.add(task.ref) : chosen.delete(task.ref) }),
    h('span', {}, h('b', {}, task.text)), h('small', {}, short(task.date)));
  const fill = () => {
    const open = tasks.filter(t => !t.done && !taken.has(flowKey(t.ref)) && t.now);
    const groups = new Map();                              // 프로젝트별로 묶기
    for (const t of open) groups.set(t.project, [...(groups.get(t.project) || []), t]);
    box.replaceChildren(...[...groups].map(([project, group]) => h('fieldset', {}, h('legend', { style: { color: project.color } }, project.name), group.map(pick))),
      ...(open.length ? [] : [h('p', { class: 'empty' }, '남은 일 없음')]));
  };
  const add = () => {
    chosen.forEach(ref => list.push({ id: newId(), ref, time: time.value || END_OF_DAY }));
    commitConfig(); closeDialog(); render();
  };
  fill();
  openDialog('남은 일 배정',
    h('div', { class: 'form' },
      h('label', { class: 'field' }, h('span', {}, '마감 시각 (날짜는 각 일의 마감일)'), time),
      box,
      h('footer', {}, button('취소', closeDialog), button('체크리스트에 담기', add, 'primary'))));
}

function monthGrid(tasks) {
  const first = state.month + '-01';
  const start = addDays(first, -toDate(first).getDay());                     // 그 주 일요일부터
  const weeks = Math.ceil((toDate(first).getDay() + new Date(+first.slice(0, 4), +first.slice(5, 7), 0).getDate()) / 7);
  const move  = n => { const d = toDate(first); d.setMonth(d.getMonth() + n); state.month = iso(d).slice(0, 7); render(); };

  const cell = date => {
    const dayTasks = tasks.filter(t => t.date === date);
    const chips = {};                                   // 같은 프로젝트·같은 꼬리표는 칩 하나로 묶습니다
    for (const t of dayTasks) (chips[t.project.id + t.tag] ||= []).push(t);
    return h('button', {
      type: 'button',
      class: 'cell' + (date === today() ? ' today' : '') + (date.slice(0, 7) !== state.month ? ' other' : ''),
      onclick: () => dayTasks.length && openDialog(short(date), h('div', { class: 'list' }, dayTasks.map(t => taskRow(t, true)))),
    },
      h('span', { class: 'num' }, +date.slice(8)),
      Object.values(chips).map(group => h('span', {
        class: 'chip' + (group[0].solid ? ' solid' : '') + (group.every(t => t.done) ? ' done' : '') + (group.some(t => !t.done && t.date < today()) ? ' late' : ''),
        style: { '--c': group[0].project.color },
      }, h('b', {}, group[0].tag), h('span', {}, group[0].short + (group.length > 1 ? ` 외 ${group.length - 1}` : '')))));
  };

  return h('section', { class: 'calendar' },
    h('header', {},
      h('h2', {}, `${+first.slice(0, 4)}년 ${+first.slice(5, 7)}월`),
      button('‹', () => move(-1)), button('오늘', () => { state.month = today().slice(0, 7); render(); }), button('›', () => move(1))),
    h('div', { class: 'grid' },
      [...'일월화수목금토'].map(d => h('span', { class: 'dow' }, d)),
      Array.from({ length: weeks * 7 }, (_, i) => cell(addDays(start, i)))));
}

// 프로젝트 한 줄: 이름 | D-day | 타임라인 | 지금 할 일 하나 | 남은 일 수. 줄을 누르면 남은 일이 모두 펼쳐집니다.
function projectCard(project, reorder) {
  const tasks = tasksOf(project).sort((a, b) => a.date.localeCompare(b.date));
  const left = tasks.filter(t => !t.done && t.now), done = tasks.filter(t => t.done && t.end).reverse();
  const next = left[0];
  const remember = e => e.target.open ? state.opened.add(project.id) : state.opened.delete(project.id);   // 다시 그려도 펼친 상태 유지
  return h('details', { class: 'card', style: { '--c': project.color }, open: state.opened.has(project.id), ontoggle: remember },
    h('summary', {},
      grip(project.name, e => dragToReorder(e, '.card', false, to => reorder(project, to))),
      h('a', { href: '#p-' + project.id }, project.name),
      h('span', { class: 'dday' }, dday(project.date)),
      timeline(project),
      h('span', { class: 'next' + (next && next.date < today() ? ' late' : '') }, next ? [h('b', {}, next.text), h('time', {}, short(next.date))] : '남은 일 없음'),
      next && goalButton(next),
      h('span', { class: 'count' }, `남은 일 ${left.length}`)),
    h('div', { class: 'todos' },
      left.map(t => taskRow(t, false, goalButton(t))),
      done.length > 0 && h('details', {}, h('summary', {}, `끝낸 일 ${done.length}`), done.map(t => taskRow(t)))));
}

/* 6-3. 프로젝트: 진행 현황 / 미팅·외근 / 디자인 가이드 */
function projectView(project) {
  const tabs = { status: ['진행 현황', statusTab], events: ['미팅·외근', eventsTab], guide: ['디자인 가이드', guideTab] };
  return h('div', { class: 'project', style: { '--c': project.color } },
    h('header', {},
      h('div', {},
        h('h2', {}, project.name, h('span', { class: 'dday' }, dday(project.date))),
        h('p', {}, [`행사일 ${short(project.date)}`, project.venue, project.client].filter(Boolean).join(' · '))),
      button('수정', () => editProject(project))),
    timeline(project),
    h('div', { class: 'tabs' }, Object.entries(tabs).map(([key, [label]]) =>
      button(label, () => { state.tab = key; render(); }, state.tab === key ? 'on' : ''))),
    tabs[state.tab][1](project));
}

// 프로젝트 만들기·고치기. 새로 만들면 행사 당일 일정을 넣고 바로 제작물 체크리스트를 엽니다.
function editProject(project) {
  const isNew = !project;
  project ||= { ...structuredClone(EMPTY_PROJECT), id: newId(), color: COLORS[state.projects.length % COLORS.length] };
  openForm({
    title: isNew ? '새 프로젝트' : '프로젝트 수정', fields: FORMS.project, value: project,
    onDelete: !isNew && (() => removeProject(project)),
    onSave(values) {
      Object.assign(project, values);
      const day = project.events.find(ev => ev.type === 'day');           // 행사 당일 일정은 행사일을 따라갑니다
      day ? day.date = project.date : project.events.push({ id: newId(), type: 'day', date: project.date, place: project.venue });
      commit(project);
      if (isNew) { location.hash = 'p-' + project.id; setTimeout(() => openChecklist(project)); }
    },
  });
}

function statusTab(project) {
  const itemRow = item => {
    const due = schedule(project, item), names = stagesOf(item);
    const hand = key => item[key] ? ' (직접)' : '';          // 직접 넣은 날짜 표시
    const choose = e => { e.target.checked ? state.picked.add(item.id) : state.picked.delete(item.id); render(); };
    return h('div', { class: 'item' },
      grip(item.name, e => dragToReorder(e, '.item', false, to => { moveTo(project.items, item, to); commit(project); render(); })),
      h('input', { type: 'checkbox', class: 'pick', checked: state.picked.has(item.id), onchange: choose, 'aria-label': item.name + ' 선택' }),
      h('button', { type: 'button', class: 'name', onclick: () => editItem(project, item) },
        h('b', {}, item.name), item.tbd && h('em', {}, '견학 후 사이즈 확정'),
        h('small', {}, [item.size, item.qty].filter(Boolean).join(' · ')),
        item.spec && h('small', { class: 'spec' }, item.spec),
        item.note && h('small', {}, '메모: ' + item.note)),
      // 구분(실사·지류)과 발주처는 색 꼬리표로 보여 줍니다. 발주처가 없으면 빨간 점선.
      h('div', { class: 'badges' },
        h('span', { class: 'badge kind' + KINDS.indexOf(item.kind) }, item.kind || '기타'),
        h('span', { class: 'badge vendor' + (item.vendor ? '' : ' none') }, vendorOf(item).name)),
      stepTrack(flowOf(item, names, () => commit(project))),
      h('small', { class: 'dates' }, `디자인 ${short(due.design)}${hand('designDue')} · ${names[3]} ${short(due.order)}${hand('orderDue')}` + (names.length > 4 ? ` · 도착 ${short(due.arrive)}${hand('need')}` : '')));
  };
  const todoRow = (td, task) => h('div', { class: 'todo' }, taskRow(task), button('수정', () => editTodo(project, td), 'tiny'));
  const todoTasks = tasksOf(project).filter(t => t.kind === 'todo');
  // 키 디자인 줄: 디자인 → 시안 전달 → 시안 확정. 확정 전에는 아래 제작물 단계를 흐리게 보여 줍니다.
  const key = project.key, keyDates = keyDue(project), keyDone = key.stage >= KEY_STEPS.length;
  const keyRow = h('div', { class: 'keyrow' },
    h('button', { type: 'button', class: 'name', onclick: () => editKey(project) },
      h('b', {}, icon('key'), ' 키 디자인'), h('small', {}, key.form), key.note && h('small', {}, '메모: ' + key.note)),
    stepTrack(flowOf(key, KEY_STEPS, () => commit(project))),
    h('small', { class: 'dates' }, `디자인 ${short(keyDates.make)} · 확정 ${short(keyDates.confirm)}${key.due ? ' (직접)' : ''}`));
  const picked = project.items.filter(item => state.picked.has(item.id));
  const pickAll = () => { picked.length === project.items.length ? state.picked.clear() : project.items.forEach(item => state.picked.add(item.id)); render(); };
  return h('section', {},
    h('div', { class: 'bar' }, h('h3', {}, '키 디자인')),
    keyRow,
    h('div', { class: 'bar' }, h('h3', {}, `제작물 ${project.items.length}`),
      picked.length > 0 && button(`선택한 ${picked.length}개 일괄 수정`, () => editBulk(project, picked), 'primary'),
      project.items.length > 0 && button(picked.length === project.items.length ? '선택 해제' : '전체 선택', pickAll),
      button('체크리스트에서 추가', () => openChecklist(project)), button('직접 추가', () => editItem(project))),
    h('div', { class: keyDone ? '' : 'waiting' }, project.items.length ? project.items.map(itemRow) : h('p', { class: 'empty' }, '제작물 없음')),
    h('div', { class: 'bar' }, h('h3', {}, `기타 할 일 ${project.todos.length}`), button('할 일 추가', () => editTodo(project))),
    project.todos.map((td, i) => todoRow(td, todoTasks[i])));
}

const editKey = project => openForm({
  title: '키 디자인', fields: FORMS.key, value: project.key,
  onSave: values => { Object.assign(project.key, values); commit(project); },
});
const editItem = (project, item) => openForm({
  title: item ? '제작물 수정' : '제작물 추가', fields: FORMS.item, value: item || { kind: KINDS[0] },
  onSave(values) {
    if (values.kind === 'PPT' && !values.vendor) values.vendor = NONE;     // PPT는 발주처를 안 골랐으면 발주 없음으로
    upsert(project.items, item, values, { stage: 0, v: 2 }); commit(project);
  },
  onDelete: item && (() => { drop(project.items, item); commit(project); }),
});
// 고른 제작물을 한꺼번에 고칩니다. 바꾼 칸만 반영하고, "삭제"는 고른 것을 모두 지웁니다.
const editBulk = (project, items) => openForm({
  title: `제작물 ${items.length}개 일괄 수정`, fields: FORMS.bulk, value: { vendor: KEEP, kind: KEEP },
  onSave({ auto, ...values }) {
    const change = Object.fromEntries(Object.entries(values).filter(([key, v]) => v !== KEEP && (v !== '' || key === 'vendor')));
    if (auto) Object.assign(change, { designDue: '', orderDue: '', need: '' });
    items.forEach(item => Object.assign(item, change));
    state.picked.clear(); commit(project);
  },
  onDelete() { items.forEach(item => drop(project.items, item)); state.picked.clear(); commit(project); },
});
const editTodo = (project, todo, preset = {}) => openForm({
  title: todo ? '할 일 수정' : '할 일 추가', fields: FORMS.todo, value: todo || preset,
  onSave: values => { upsert(project.todos, todo, values); commit(project); },
  onDelete: todo && (() => { drop(project.todos, todo); commit(project); }),
});

// 제작물 체크리스트: 설정의 품목 프리셋을 묶음별로 보여 주고, 체크한 것을 한꺼번에 넣습니다.
// keep은 { 품목 id: 수량 }으로, 창을 다시 열 때 체크해 둔 것을 되살립니다.
function openChecklist(project, keep = {}) {
  const rows = state.config.products.map(product => {
    const check = h('input', { type: 'checkbox', checked: product.id in keep, onchange: () => summary() });
    const qty = h('input', { type: 'text', placeholder: '수량', class: 'qty', value: keep[product.id] || '' });
    const vendor = vendorName(product.vendor);
    return { product, check, qty, el: h('label', { class: 'pickrow' }, check, h('span', {}, h('b', {}, product.name), h('small', {}, [vendor, product.size, product.note].filter(Boolean).join(' · '))), qty) };
  });
  const picked = () => rows.filter(r => r.check.checked).map(r => ({
    id: newId(), stage: 0, v: 2, name: r.product.name, vendor: r.product.vendor, kind: r.product.kind, size: r.product.size, spec: r.product.note, qty: r.qty.value.trim(),
  }));
  // 체크할 때마다 가장 이른 마감을 미리 보여 줍니다.
  const info = h('p', { class: 'note' });
  const summary = () => {
    const due = picked().map(item => schedule(project, item));
    const first = key => short(due.map(d => d[key]).sort()[0]);
    info.textContent = due.length ? `${due.length}개 선택 · 가장 이른 디자인 마감 ${first('design')} · 가장 이른 발주 마감 ${first('order')}` : '';
  };
  // 체크리스트에 품목을 영구 추가합니다. 설정의 품목 프리셋에 저장되어 다른 프로젝트에서도 계속 나옵니다.
  // 추가한 뒤에는 체크해 둔 것을 그대로 둔 채 이 창으로 돌아오고, 새 품목은 체크된 상태로 나옵니다.
  const addProduct = () => {
    const kept = Object.fromEntries(rows.filter(r => r.check.checked).map(r => [r.product.id, r.qty.value]));
    openForm({
      title: '체크리스트에 품목 추가', fields: FORMS.product, value: { group: GROUPS[0], kind: KINDS[0] },
      onSave(values) { const product = { id: newId(), ...values }; state.config.products.push(product); commitConfig(); kept[product.id] = ''; },
      back: () => openChecklist(project, kept),
    });
  };
  const checkBase = () => { rows.forEach(r => r.check.checked ||= !!r.product.base); summary(); };
  const add = () => { project.items.push(...picked()); commit(project); closeDialog(); };
  summary();
  openDialog('제작물 체크리스트',
    h('div', { class: 'form' },
      h('div', { class: 'bar' }, button('기본 세트 체크', checkBase), button('+ 체크리스트에 품목 영구 추가', addProduct)),
      GROUPS.map(group => [rows.filter(r => r.product.group === group)].filter(g => g.length).map(g => h('fieldset', {}, h('legend', {}, group), g.map(r => r.el)))),
      rows.length === 0 && h('p', { class: 'empty' }, '품목 없음'),
      info,
      h('footer', {}, button('취소', closeDialog), button('선택한 제작물 넣기', add, 'primary'))));
}

function eventsTab(project) {
  const edit = (type, ev) => openForm({
    title: EVENTS[type].name, fields: EVENTS[type].fields, value: ev || { place: project.venue },
    onSave: values => { upsert(project.events, ev, values, { type }); if (type === 'day') project.date = values.date; commit(project); },
    onDelete: ev && type !== 'day' && (() => { drop(project.events, ev); commit(project); }),
  });
  // 견학 뒤에 사이즈를 정할 품목과, 견학이 디자인 마감보다 늦을 때의 경고
  const sizeCheck = ev => {
    const waiting = project.items.filter(item => item.tbd);
    const late = waiting.filter(item => schedule(project, item).design < ev.date);
    return waiting.length > 0 && h('div', { class: 'sizecheck' },
      h('dt', {}, '견학 후 사이즈를 정할 품목'),
      waiting.map(item => button(`${item.name} ${item.size || '사이즈 미정'}`, () => editItem(project, item))),
      late.length > 0 && h('p', { class: 'warn' }, `견학이 디자인 마감보다 늦습니다: ${late.map(i => i.name).join(', ')}`));
  };
  const card = ev => h('article', { class: 'event' + (ev.done ? ' done' : '') },
    h('header', {},
      h('b', { class: 'tag' }, EVENTS[ev.type].name),
      h('strong', {}, [short(ev.date), ev.time, ev.place].filter(Boolean).join(' · ')),
      button('수정', () => edit(ev.type, ev), 'tiny')),
    fieldList(EVENTS[ev.type].fields, ev),
    ev.type === 'visit' && sizeCheck(ev),
    fileList(ev, () => commit(project), ev.type === 'meeting' ? '회의록·자료 추가' : '사진 추가'),
    ev.type === 'meeting' && button('요청받은 일을 할 일로 추가', () => editTodo(project, null, { text: `(${short(ev.date)} 미팅) ` }), 'ghost'));
  return h('section', {},
    h('div', { class: 'bar' }, h('h3', {}, '미팅·외근'), button('미팅 추가', () => edit('meeting'), 'primary'), button('사전 견학 추가', () => edit('visit')), button('사전 설치 추가', () => edit('setup'))),
    [...project.events].sort((a, b) => a.date.localeCompare(b.date)).map(card));
}

function guideTab(project) {
  const save = () => commit(project);
  return h('section', {},
    h('div', { class: 'bar' }, h('h3', {}, '디자인 가이드'), button('수정', () => openForm({
      title: '디자인 가이드', fields: FORMS.guide, value: project.guide,
      onSave: values => { Object.assign(project.guide, values); save(); },
    }), 'primary')),
    fieldList(FORMS.guide, project.guide),
    !Object.values(project.guide).some(Boolean) && h('p', { class: 'empty' }, '내용 없음'),
    h('h3', {}, '키 비주얼·캐릭터 이미지'),
    fileList(project, save, '이미지 추가'));
}

/* 6-4. 설정: 품목 프리셋 / 발주처 / 기본 소요일 */
function settingsView() {
  const { vendors, products, defaults } = state.config;
  // 목록 하나를 고치는 양식 (품목과 발주처가 함께 씁니다)
  const edit = (list, fields, title, target, fresh = {}) => openForm({
    title, fields, value: target || fresh,
    onSave: values => { upsert(list, target, values); commitConfig(); },
    onDelete: target && (() => { drop(list, target); commitConfig(); }),
  });
  const row = (onclick, name, ...details) => h('button', { type: 'button', class: 'row', onclick }, h('b', {}, name), h('small', {}, details.filter(Boolean).join(' · ')));
  const typeName = v => VENDOR_TYPES.find(t => t[0] === v.type)?.[1];
  const days = (label, n) => `${label} ${n == null ? '기본값' : n + '일'}`;
  return h('div', { class: 'settings' },
    h('section', {},
      h('div', { class: 'bar' }, h('h3', {}, `품목 프리셋 ${products.length}`), button('품목 추가', () => edit(products, FORMS.product, '품목', null, { group: GROUPS[0], kind: KINDS[0] }), 'primary')),
      GROUPS.map(group => [products.filter(p => p.group === group)].filter(g => g.length).map(g => [
        h('h4', {}, group),
        g.map(p => row(() => edit(products, FORMS.product, '품목', p), p.name, vendorName(p.vendor), p.size, p.note, p.base && '기본 세트')),
      ]))),
    h('section', {},
      h('div', { class: 'bar' }, h('h3', {}, `발주처 ${vendors.length}`), button('발주처 추가', () => edit(vendors, FORMS.vendor, '발주처', null, { type: 'order' }), 'primary')),
      vendors.map(v => row(() => edit(vendors, FORMS.vendor, '발주처', v), v.name, typeName(v), days('제작', v.make), v.type === 'order' && days('배송', v.ship), v.cutoff && `접수 마감 ${v.cutoff}`)),
      h('div', { class: 'bar' }, h('h3', {}, '기본 소요일'), button('수정', () => openForm({
        title: '기본 소요일', fields: FORMS.defaults, value: defaults,
        onSave: values => { Object.assign(defaults, values); commitConfig(); },
      }))),
      h('p', { class: 'note' }, `키 디자인 확정 후 ${defaults.keyLead}일 · 시안 확정 ${defaults.confirm}일 · 제작 ${defaults.make}일 · 배송 ${defaults.ship}일 · 행사 전 여유 ${defaults.buffer}일`),
      // 데이터가 이 브라우저에만 있을 때(local-db.js): 파일로 꺼내고 넣어서 다른 주소·기기로 옮깁니다.
      window.calendarRestore && h('div', { class: 'bar' }, h('h3', {}, '데이터'),
        button('내보내기', window.calendarBackup),
        h('label', { class: 'btn' }, '가져오기', h('input', { type: 'file', accept: '.json', hidden: true, onchange: restoreData })))));
}
async function restoreData(event) {
  const file = event.target.files[0];
  event.target.value = '';                                  // 같은 파일을 다시 골라도 반응하도록
  if (!file || (state.projects.length && !confirm('지금 데이터를 이 파일의 내용으로 바꿉니다.'))) return;
  try { await window.calendarRestore(file); flash('데이터를 가져왔습니다.'); }
  catch (e) { flash(`가져오지 못했습니다 (${e.message})`); }
}


/* ---------- 7. 시작 ------------------------------------------------------ */

// 주소의 # 뒤를 보고 화면을 고릅니다: #calendar, #settings, #p-프로젝트ID
function render() {
  const hash = location.hash.slice(1) || 'calendar';
  const project = state.projects.find(p => 'p-' + p.id === hash);
  drawPip();                                                // 작은 고정 창이 떠 있으면 함께 갱신
  // 데스크톱 앱 창(위젯)에서는 메뉴 없이 체크리스트만 보여 줍니다.
  document.body.classList.toggle('widget', state.widget);
  if (state.widget) return $('view').replaceChildren(
    state.ready ? checklistPanel(sortedProjects().filter(p => !p.archived).flatMap(tasksOf)) : h('p', { class: 'empty' }, '불러오는 중'));
  $('nav').replaceChildren(...navView(hash));
  $('view').replaceChildren(
    !state.ready ? h('p', { class: 'empty' }, '불러오는 중') :
    project ? projectView(project) :
    hash === 'settings' ? settingsView() : calendarView());
}

/* 데스크톱 위젯: 이 사이트를 Claude 데스크톱 앱에서 "앱으로 설치"하면 체크리스트만 뜨는 작은 창이 됩니다.
   같은 저장소를 쓰므로 사이트에서 바꾼 내용이 바로 반영되고, 위젯에서 체크한 것도 사이트에 반영됩니다. */
const WIDGET_WINDOW = { frame: false, alwaysOnTop: true, dragHeight: 0, width: 400, height: 560, minWidth: 300, minHeight: 160 };

async function setupDesktop() {
  desktop = await (window.claude?.use?.('desktop') ?? null);
  if (!desktop?.window) {                                   // 앱 창이 아님: 설치할 수 있으면 버튼만 보여 줍니다
    state.canInstall = (await desktop?.install.state().catch(() => null)) === 'available';
    return state.canInstall && render();
  }
  state.widget = true; render();
  desktop.app.dock.setIcon(appIcon()).catch(() => {});
  // 이미 허락받았으면 바로 고정합니다. 아직이면 "항상 위에 고정" 버튼을 눌렀을 때 묻습니다.
  if ((await desktop.permissions.state('overlay').catch(() => null)) === 'granted') pinWindow();
}

// 테두리 없이 항상 위에 뜨는 창으로 바꿉니다. 처음 한 번은 화면 오른쪽 위로 옮깁니다. (그 뒤로는 옮겨 둔 자리 유지)
async function pinWindow() {
  try {
    const result = await desktop.window.setOptions(WIDGET_WINDOW);
    if (result.applied === 'next_open') return flash('앱을 닫았다가 다시 열면 항상 위에 고정됩니다.');
    state.onTop = true;
    if (!result.reloading && !recall('placed')) { await desktop.window.place({ anchor: 'top_right', margin: 12 }); remember('placed', true); }
  } catch (e) { flash(`창을 고정하지 못했습니다 (${String(e.message).split(':')[0]})`); }
  render();
}

// 앱 아이콘: 남색 바탕에 흰 체크
function appIcon() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = canvas.getContext('2d');
  g.fillStyle = '#1B2030'; g.beginPath(); g.roundRect(0, 0, 256, 256, 56); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 28; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(70, 134); g.lineTo(112, 176); g.lineTo(190, 88); g.stroke();
  return canvas.toDataURL('image/png');
}

addEventListener('hashchange', render);
// 체크리스트의 남은 시간은 화면을 다시 그리지 않고 글자만 30초마다 바꿉니다.
setInterval(() => { document.querySelectorAll('[data-until]').forEach(el => { el.textContent = untilText(el.dataset.until); }); drawPip(); }, 30000);
render();
connect();
setupDesktop();
