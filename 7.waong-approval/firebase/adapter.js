/* Firebase 연결 파일 (시험 모드: 로그인 없음)
   - 페이지(index.html)는 claude.ai 런타임과 같은 모양의 window.claude.use('db' | 'user' | 'assets')를 쓴다.
     이 파일은 그 모양을 Firestore로 채워서, 페이지 코드를 바꾸지 않고 외부에서도 동작하게 한다.
   - 로그인이 없어서 링크를 아는 누구나 신청을 보고, 신청하고, 결재할 수 있다. 시험용으로만 쓴다.
   - "내 신청"은 이 브라우저에서 만든 신청이다(브라우저마다 따로 만든 id로 구분). 다른 기기에서는 내 신청으로 보이지 않는다.
   - 시안 파일 올리기(assets)는 쓰지 않는다(링크로만 받는다).
   - firebase-config.js 에 설정이 있을 때만 index.html 이 이 파일을 불러온다. 접근 규칙은 firebase/firestore.rules */
(function () {
  var cfg = window.FIREBASE_CONFIG;
  if (!cfg || window.claude || !window.firebase) return;

  firebase.initializeApp(cfg);
  var fs = firebase.firestore();

  /* 브라우저마다 한 번 만들어 두는 id. 저장이 막힌 브라우저에서는 이번 방문 동안만 쓴다 */
  var uid = null;
  try { uid = localStorage.getItem('waong-uid'); } catch (e) {}
  if (!uid) {
    uid = 'w_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    try { localStorage.setItem('waong-uid', uid); } catch (e) {}
  }

  /* ---------- 오류를 페이지가 아는 코드로 ---------- */
  function mapErr(e) {
    var c = e && e.code;
    var code = c === 'permission-denied' || c === 'not-found' || c === 'invalid-argument' || c === 'failed-precondition' ? 'invalid_argument'
      : c === 'resource-exhausted' ? 'resource_exhausted' : 'unavailable';
    if (window.console) console.warn('[waong] Firestore 오류', c, e && e.message);
    return { code: code, message: (e && e.message) || '' };
  }
  function wrap(p) { return p.catch(function (e) { throw mapErr(e); }); }

  /* ---------- db: 경로 그대로 Firestore 에 ---------- */
  function snapDoc(s) {
    return { id: s.id, exists: s.exists, data: function () { return s.exists ? s.data() : undefined; },
      metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } };
  }
  function snapQuery(s) {
    var docs = s.docs.map(snapDoc);
    return { docs: docs, size: s.size, empty: s.empty, docChanges: function () { return []; }, metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } };
  }
  function docRef(path) {
    var r = fs.doc(path);
    return {
      id: r.id, path: path,
      get: function () { return wrap(r.get().then(snapDoc)); },
      set: function (d) { return wrap(r.set(d)); },
      update: function (d) { return wrap(r.update(d)); },
      delete: function () { return wrap(r.delete()); },
      onSnapshot: function (next, err) { return r.onSnapshot(function (s) { next(snapDoc(s)); }, function (e) { if (err) err(mapErr(e)); }); },
      collection: function (p) { return colRef(path + '/' + p); }
    };
  }
  function colRef(path, q) {
    var base = q || fs.collection(path);
    return {
      path: path,
      orderBy: function (f, d) { return colRef(path, base.orderBy(f, d || 'asc')); },
      where: function (f, o, v) { return colRef(path, base.where(f, o, v)); },
      limit: function (n) { return colRef(path, base.limit(n)); },
      doc: function (id) { return docRef(path + '/' + (id || fs.collection(path).doc().id)); },
      get: function () { return wrap(base.get().then(snapQuery)); },
      onSnapshot: function (next, err) { return base.onSnapshot(function (s) { next(snapQuery(s)); }, function (e) { if (err) err(mapErr(e)); }); }
    };
  }

  /* ---------- user: 로그인 없이 이 브라우저 ---------- */
  var user = {
    me: function () { return Promise.resolve({ id: uid, name: '', avatarUrl: '', color: '', email: null, isOwner: true, canEdit: true }); },
    id: function () { return Promise.resolve(uid); },
    isOwner: function () { return Promise.resolve(true); },
    canEdit: function () { return Promise.resolve(true); },
    can: function () { return Promise.resolve(true); },
    /* 이름은 신청서에 적은 신청자 칸을 쓴다. 여기서는 이 브라우저만 '나'로 알려 준다 */
    profiles: function (ids) {
      var o = {};
      [].concat(ids).forEach(function (i) { o[i] = { id: i, name: i === uid ? '나' : '', avatarUrl: '', color: '', email: null, isMe: i === uid, guest: false }; });
      return Promise.resolve(o);
    }
  };

  window.appTestMode = true;
  var api = { db: { doc: docRef, collection: function (p) { return colRef(p); } }, user: user, assets: null };
  window.claude = { use: function (n) { return Promise.resolve(api[n] || null); } };
})();
