/* Firebase 연결 파일 (시험 모드: 로그인 없음)
   - 페이지(index.html)는 claude.ai 런타임과 같은 모양의 window.claude.use('db' | 'user' | 'assets')를 쓴다.
     이 파일은 그 모양을 Firestore로 채워서, 페이지 코드를 바꾸지 않고 외부에서도 동작하게 한다.
   - 로그인이 없어서 링크를 아는 누구나 신청을 보고, 신청하고, 결재할 수 있다. 시험용으로만 쓴다.
   - "내 신청"은 이 브라우저에서 만든 신청이다(브라우저마다 따로 만든 id로 구분). 다른 기기에서는 내 신청으로 보이지 않는다.
   - 시안 파일은 Firestore 의 drafts 문서에 넣는다(무료 요금제용, 아래 assets 설명 참고).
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

  /* ---------- assets: 첨부 파일을 Firestore 문서에 저장 ----------
     Firebase Storage 는 유료 요금제가 필요해서, 무료 요금제에서 쓸 수 있게 파일을 문서(drafts/<id>)에 데이터로 넣는다.
     문서 한 개는 1MB까지라서 사진(JPG, PNG, GIF, WEBP)은 줄여서(긴 변 1600px부터, 품질을 낮춰 가며) JPEG로 넣고,
     나머지 파일(SVG, PDF, Word, 한글, 엑셀, PPT, ZIP 등)은 원본 그대로 잘라서 여러 문서에 나눠 넣는다(10MB까지).
     첫 조각은 drafts/<id> 에, 다음 조각은 drafts/<id>_1, drafts/<id>_2 ... 에 둔다. */
  var MAX_CHARS = 900000;          // 문서 한 개에 넣을 데이터 글자 수 상한 (1MB 문서 한도 아래)
  var RAW_MAX = 10 * 1024 * 1024;  // 원본 그대로 넣는 파일 한 개의 상한
  var EXT_TYPES = {
    pdf: 'application/pdf', svg: 'image/svg+xml', txt: 'text/plain', csv: 'text/csv', zip: 'application/zip',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    hwp: 'application/x-hwp', hwpx: 'application/hwp+zip'
  };
  function readAsDataURL(blob) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(blob); });
  }
  function loadImage(blob) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); ok(img); };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('image')); };
      img.src = url;
    });
  }
  function shrinkImage(blob) {
    return loadImage(blob).then(function (img) {
      var sides = [1600, 1280, 1024, 800], quals = [0.85, 0.72, 0.6, 0.5];
      for (var i = 0; i < sides.length; i++) {
        var scale = Math.min(1, sides[i] / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        var g = c.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);   // 투명 배경 PNG 를 JPEG 로 바꿀 때 흰 바탕
        g.drawImage(img, 0, 0, c.width, c.height);
        for (var j = 0; j < quals.length; j++) {
          var d = c.toDataURL('image/jpeg', quals[j]);
          if (d.length <= MAX_CHARS) return { data: d, type: 'image/jpeg' };
        }
      }
      throw { code: 'too_large', message: '이미지를 줄여도 너무 커요. 링크로 공유해 주세요.' };
    });
  }
  var assets = {
    upload: function (blob) {
      var name = blob.name || '';
      var ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1];
      ext = ext ? ext.toLowerCase() : '';
      var type = blob.type || EXT_TYPES[ext] || '';
      var make;
      if (/^image\/(png|jpeg|gif|webp)$/.test(type)) {
        make = shrinkImage(blob);
      } else if (EXT_TYPES[ext] || type === 'application/pdf' || type === 'image/svg+xml') {
        var t = EXT_TYPES[ext] || type;
        make = blob.size > RAW_MAX
          ? Promise.reject({ code: 'too_large', message: (name || '파일') + ' 파일이 10MB를 넘어요. 이 페이지에서는 파일 하나를 10MB까지 올릴 수 있어요. 더 큰 파일은 링크로 공유해 주세요.' })
          : readAsDataURL(new Blob([blob], { type: t })).then(function (d) { return { data: d, type: t }; });
      } else {
        make = Promise.reject({ code: 'unsupported_type', message: (name || '파일') + ' 파일은 올릴 수 없는 형식이에요. 이미지, PDF, Word, 한글, 엑셀, PPT, ZIP 파일을 올릴 수 있어요.' });
      }
      return make.then(function (r) {
        var ref = fs.collection('drafts').doc();
        var chunks = [];
        for (var i = 0; i < r.data.length; i += MAX_CHARS) chunks.push(r.data.slice(i, i + MAX_CHARS));
        var now = Date.now();
        // 뒤 조각을 먼저 넣고, 마지막에 첫 문서를 넣어 다 올라간 뒤에만 파일이 보이게 한다
        var rest = chunks.slice(1).map(function (c, k) {
          return wrap(fs.doc('drafts/' + ref.id + '_' + (k + 1)).set({ data: c, part: k + 1, createdAt: now }));
        });
        return Promise.all(rest)
          .then(function () { return wrap(ref.set({ data: chunks[0], type: r.type, name: (name || '첨부 파일').slice(0, 200), size: blob.size, parts: chunks.length, createdAt: now })); })
          .then(function () { return { id: 'fs:' + ref.id, url: chunks.length === 1 ? r.data : '', sizeBytes: blob.size, contentType: r.type }; });
      });
    }
  };
  /* 저장된 파일의 주소: 조각을 모아 이 브라우저 안의 blob 주소로 바꾼다(새 탭에서 PDF도 열리게) */
  var urlCache = {};
  window.appDraftUrl = function (id) {
    if (urlCache[id]) return urlCache[id];
    var key = id.replace(/^fs:/, '');
    urlCache[id] = fs.doc('drafts/' + key).get().then(function (s) {
      if (!s.exists) throw new Error('missing');
      var head = s.data(), n = head.parts || 1, gets = [];
      for (var i = 1; i < n; i++) gets.push(fs.doc('drafts/' + key + '_' + i).get());
      return Promise.all(gets).then(function (parts) {
        var data = head.data + parts.map(function (p) { return p.exists ? p.data().data : ''; }).join('');
        return fetch(data).then(function (r) { return r.blob(); }).then(function (b) { return URL.createObjectURL(b); });
      });
    });
    urlCache[id].catch(function () { delete urlCache[id]; });
    return urlCache[id];
  };
  window.appAnyDocs = true;
  window.appFileHelp = '이미지, PDF, Word, 한글, 엑셀, PPT, ZIP 파일을 10개까지 넣을 수 있어요. 사진은 자동으로 줄여서 올리고, 나머지 파일은 하나에 10MB까지예요.';

  window.appTestMode = true;
  var api = { db: { doc: docRef, collection: function (p) { return colRef(p); } }, user: user, assets: assets };
  window.claude = { use: function (n) { return Promise.resolve(api[n] || null); } };
})();
