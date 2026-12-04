/* ==========================================================================
   임시 저장소 (Claude 밖에서 사이트를 바로 띄우기 위한 것)
   --------------------------------------------------------------------------
   app.js는 저장소를 window.claude.use('db')로 받습니다. Claude 밖에는 그게
   없으므로, 같은 모양의 저장소를 이 브라우저의 localStorage 위에 만들어 줍니다.
   처음 열면 data/seed.js(옮겨 온 데이터)로 채웁니다.

   여러 기기가 함께 쓰는 저장소(Firebase 등)로 바꿀 때는 이 파일만 갈아 끼우면
   됩니다. app.js가 쓰는 것은 아래 네 가지가 전부입니다.
     db.doc(path).onSnapshot(fn)         fn({ exists, data() })
     db.doc(path).set(data)              문서를 통째로 덮어씀
     db.doc(path).delete()
     db.collection(name).onSnapshot(fn)  fn({ docs: [{ id, data() }] })
   ========================================================================== */

(() => {
  if (window.claude?.use) return;                 // Claude 안에서는 원래 저장소를 씁니다

  const KEY = 'calendar-db';                      // localStorage에 { '문서 경로': 내용 } 한 덩어리로 둡니다
  const load = () => JSON.parse(localStorage.getItem(KEY) || 'null');
  let docs = load();
  if (!docs) { docs = structuredClone(window.SEED?.docs || {}); localStorage.setItem(KEY, JSON.stringify(docs)); }

  const watchers = new Set();                     // 내용이 바뀔 때마다 부를 함수들
  const notify = () => watchers.forEach(fn => fn());
  const watch = fn => { watchers.add(fn); queueMicrotask(fn); return () => watchers.delete(fn); };
  const save = () => { localStorage.setItem(KEY, JSON.stringify(docs)); notify(); };
  // 다른 탭이나 창에서 바꾼 내용도 바로 반영합니다.
  addEventListener('storage', e => { if (e.key === KEY) { docs = load() || {}; notify(); } });

  const copy = value => structuredClone(value);
  const db = {
    doc: path => ({
      onSnapshot: fn => watch(() => fn({ exists: path in docs, data: () => copy(docs[path]) })),
      set: async data => { docs[path] = copy(data); save(); },
      delete: async () => { delete docs[path]; save(); },
    }),
    collection: name => ({
      onSnapshot: fn => watch(() => fn({
        docs: Object.keys(docs).filter(path => path.startsWith(name + '/'))
          .map(path => ({ id: path.slice(name.length + 1), data: () => copy(docs[path]) })),
      })),
    }),
  };

  // 내보내기: 지금 내용을 data/export.json과 같은 모양의 파일로 내려받습니다. (설정 화면의 버튼)
  window.calendarBackup = () => {
    const file = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), docs }, null, 2)], { type: 'application/json' });
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'calendar-backup.json' }).click();
  };
  // 가져오기: 내보낸 파일(또는 data/export.json)로 저장소를 통째로 바꿉니다.
  // 데이터는 깃에 올리지 않으므로, 올려 둔 사이트에서는 이 방법으로 데이터를 넣습니다.
  window.calendarRestore = async file => {
    const next = JSON.parse(await file.text()).docs;
    if (!next?.['config/main']) throw new Error('캘린더 데이터 파일이 아닙니다');
    docs = next; save();
  };

  window.claude = { use: async name => name === 'db' ? db : null };   // 파일 첨부(assets)와 데스크톱 기능은 없음
})();
