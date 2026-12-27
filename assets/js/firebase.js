/* ============================================================
   HomeDB — ClassMap HOME Firebase 연동 모듈 (v2 듀얼 모드)
   - 학교 세션이 없으면 모든 쓰기 함수는 조용히 no-op (열린 모드)
   - 학교 세션이 있으면 기존과 동일하게 Firebase 기록
   - DEMO(체험) 진입은 어떤 집계에도 기록하지 않는다
   - 개인정보 원칙:
     · events에는 개인 식별 정보 없음 (deviceId = 익명 랜덤 UUID)
     · check_done 이벤트에는 반(classNo)을 절대 기록하지 않음
     · certs에는 deviceId를 절대 넣지 않음
     · guide/ 열람은 어떤 기록도 남기지 않음
   ============================================================ */
(function () {
  'use strict';

  var SDK_BASE = 'https://www.gstatic.com/firebasejs/8.10.1/';
  var _initPromise = null;
  var _db = null;

  function hasConfig() {
    var c = window.PE_FIREBASE_CONFIG;
    return !!(c && c.databaseURL && c.apiKey);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function ensureInit() {
    if (_initPromise) return _initPromise;
    _initPromise = (function () {
      if (!hasConfig()) return Promise.resolve(null);
      return loadScript(SDK_BASE + 'firebase-app.js')
        .then(function () { return loadScript(SDK_BASE + 'firebase-database.js'); })
        .then(function () {
          if (!firebase.apps.length) firebase.initializeApp(window.PE_FIREBASE_CONFIG);
          _db = firebase.database();
          return _db;
        })
        .catch(function (e) {
          console.warn('[HomeDB] Firebase 초기화 실패 — 로컬 모드로 동작', e);
          return null;
        });
    })();
    return _initPromise;
  }

  function school()   { return sessionStorage.getItem('pe_school') || ''; }
  function isDemo()   { return school() === 'DEMO'; }
  function grade()    { return sessionStorage.getItem('pe_grade') || ''; }
  function classNo()  { return sessionStorage.getItem('pe_class') || ''; }
  function hasSchool(){ return !!school() && !isDemo(); }

  function deviceId() {
    var id = localStorage.getItem('pe_device');
    if (!id) {
      id = (crypto.randomUUID) ? crypto.randomUUID()
        : 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('pe_device', id);
    }
    return id;
  }

  /* 응답이 없을 때 끝없이 기다리지 않는다 */
  function within(p, ms) {
    return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms || 8000); })]);
  }

  /* 보낼 것을 먼저 이 기기에 적어 두고, 보낸 뒤에 지운다. 화면을 옮기거나 연결이 끊겨도 다음에 다시 보낸다.
     열쇠를 미리 정해 두므로 두 번 보내도 한 번만 남는다. */
  function readQ() { try { return JSON.parse(localStorage.getItem('pe_q') || '[]'); } catch (e) { return []; } }
  function writeQ(q) { if (q.length) localStorage.setItem('pe_q', JSON.stringify(q.slice(-50))); else localStorage.removeItem('pe_q'); }
  function newKey() {
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', b = new Uint8Array(20), s = '';
    crypto.getRandomValues(b);
    for (var i = 0; i < 20; i++) s += A[b[i] % 62];
    return s;
  }
  function enqueue(path, val) {
    var q = readQ(); q.push({ k: newKey(), p: path, v: val }); writeQ(q);
    return flush();
  }
  function flush() {
    if (!readQ().length) return Promise.resolve(true);
    return ensureInit().then(function (db) {
      if (!db) return false;
      return Promise.all(readQ().map(function (it) {
        var v = {}; for (var k in it.v) v[k] = it.v[k];
        v.ts = firebase.database.ServerValue.TIMESTAMP;
        var drop = function () { writeQ(readQ().filter(function (x) { return x.k !== it.k; })); };
        return within(db.ref(it.p + '/' + it.k).set(v)).then(drop, function (e) {
          if (/permission/i.test(String((e && (e.code || e.message)) || ''))) drop(); /* 이미 남았거나 받을 수 없는 기록 */
        });
      })).then(function () { return !readQ().length; });
    }).catch(function () { return false; });
  }

  /* 예전에는 학교를 구분하지 않고 한 번만 셌다. 예전 표시를 그 학교 것으로 옮긴다 (한 번만) */
  (function () {
    if (localStorage.getItem('pe_mig2')) return;
    var schools = [], ids = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i), m;
      if ((m = /^pe_first_enter_(.+)$/.exec(k))) schools.push(m[1]);
      if ((m = /^pe_evt_(m[1-6]|signs|social|mind|course_done)$/.exec(k))) ids.push(m[1]);
    }
    schools.forEach(function (s) { ids.forEach(function (id) { localStorage.setItem('pe_sent_' + s + '_' + id, '1'); }); });
    localStorage.setItem('pe_mig2', '1');
  })();

  function logEvent(type, opts) {
    opts = opts || {};
    if (!hasSchool() || !grade()) return Promise.resolve(false);
    if (opts.once) {
      var mark = 'pe_sent_' + school() + '_' + opts.once;
      if (localStorage.getItem(mark)) return Promise.resolve(false);
      localStorage.setItem(mark, '1');
    }
    var ev = { type: type, grade: grade(), deviceId: deviceId() };
    if (opts.contentId) ev.contentId = opts.contentId;
    if (opts.withClass && classNo() && classNo() !== 'none') ev.classNo = classNo();
    return enqueue('parentEdu/events/' + school(), ev);
  }

  function bumpCounter(path) {
    if (!hasSchool()) return Promise.resolve(false);
    return ensureInit().then(function (db) {
      if (!db) return false;
      return within(db.ref(path).set(firebase.database.ServerValue.increment(1))).then(function () { return true; });
    }).catch(function () { return false; });
  }

  var HomeDB = {
    isLive: hasConfig,
    isDemo: isDemo,
    hasSchool: hasSchool,
    deviceId: deviceId,

    verifySchool: function (code) {
      code = (code || '').trim().toUpperCase();
      if (code !== 'DEMO' && !/^[A-Z0-9_-]{3,20}$/.test(code)) return Promise.resolve(null);
      if (code === 'DEMO') return Promise.resolve({ name: '', demo: true });
      return ensureInit().then(function (db) {
        if (!db) return hasConfig() ? { failed: true } : null;
        return within(db.ref('parentEdu/schools/' + code).once('value')).then(function (snap) {
          var v = snap.val();
          return v ? { name: v.name || code, level: v.level || '', totalParents: v.totalParents || null } : null;
        });
      }).catch(function () { return { failed: true }; }); /* 연결 실패는 '없는 코드'와 다르게 알린다 */
    },

    logEnter: function () {
      if (!hasSchool() || sessionStorage.getItem('pe_entered') === school()) return Promise.resolve(false);
      sessionStorage.setItem('pe_entered', school());
      return logEvent('enter', { withClass: true });
    },

    logCheckDone: function (contentId) {
      return logEvent('check_done', { contentId: contentId, once: contentId });
    },

    logModuleDone: function (contentId) {
      return logEvent('module_done', { contentId: contentId, withClass: true, once: contentId });
    },

    /* 코드 없이 먼저 배운 뒤 학교 코드를 넣은 가정도 마친 단원이 세어지게 한다 */
    syncDone: function () {
      if (!hasSchool() || !window.PE) return;
      PE.modules.forEach(function (m) { if (PE.isDone(m)) HomeDB.logModuleDone(m); });
      if (PE.isCourseDone()) logEvent('course_done', { withClass: true, once: 'course_done' });
    },

    logCourseDone: function () {
      var key = 'pe_evt_course_done';
      if (localStorage.getItem(key)) return Promise.resolve(false);
      /* 과정 완료를 운영자에게 알림: 학교 이름과 학년만, 이름은 보내지 않음 (2026-12-27) */
      try {
        if (location.hostname === 'home.classmapcare.kr') fetch('https://claz.kr/api/course-done', {
          method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ school: hasSchool() ? (sessionStorage.getItem('pe_schoolName') || school()) : '', grade: grade() })
        }).catch(function () {});
      } catch (e) {}
      localStorage.setItem(key, String(Date.now()));
      return logEvent('course_done', { withClass: true, once: 'course_done' });
    },

    pushSurvey: function (q1, q2, q3) {
      if (!hasSchool()) return Promise.resolve(false);
      var row = { q1: q1, q2: q2 };
      if (q3 && q3.trim()) row.q3 = q3.trim().slice(0, 100);
      return enqueue('parentEdu/survey/' + school(), row);
    },

    /* 한 줄 의견에 사람을 알아볼 수 있는 번호가 들어갔는지 본다 */
    hasPersonal: function (s) {
      s = String(s || '');
      return /\d{6}\s*-\s*[1-8]\d{6}/.test(s) || /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/.test(s) || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(s);
    },

    /* 발급 건수만 셈. 학부모·자녀 이름은 서버로 보내지 않음 (2026-12-27 대표 결정) */
    logCert: function () {
      if (!hasSchool()) return Promise.resolve(false);
      return bumpCounter('parentEdu/stats/' + school() + '/certCount');
    },

    /* 학교 참여 현황. 비밀번호 확인과 집계는 서버가 하고, 여기로는 집계한 숫자만 온다 */
    getReport: function (code, pw, from, to) {
      return within(fetch('https://claz.kr/api/home-report', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', referrerPolicy: 'origin',
        body: JSON.stringify({ code: code, pw: pw, from: from || '', to: to || '' })
      }), 20000).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'network' }; });
    },

    logBlogView: function (slug) {
      if (!slug) return Promise.resolve(false);
      var codes = [];
      /* 2026-12 개편: '우리 학교 찾기' 소속 등록을 없앴다. 학교 코드로 들어온 경우에만 센다. */
      if (hasSchool()) codes.push(school());
      if (!codes.length) return Promise.resolve(false);
      var toLog = codes.filter(function (c) {
        var key = 'pe_blog_' + c + '_' + slug;
        if (localStorage.getItem(key)) return false;
        localStorage.setItem(key, String(Date.now()));
        return true;
      });
      if (!toLog.length) return Promise.resolve(false);
      return ensureInit().then(function (db) {
        if (!db) return false;
        return Promise.all(toLog.map(function (c) {
          return within(db.ref('parentEdu/blogViews/' + c + '/' + slug).set(firebase.database.ServerValue.increment(1)));
        })).then(function () { return true; });
      }).catch(function () { return false; });
    },

    /* 학교 등록 신청: 데이터베이스에 직접 쓰지 않고 서버로 보냄. 대표만 볼 수 있는 곳에 저장 (2026-12-27) */
    submitApplication: function (data) {
      var ERR = { school: '학교 이름을 확인해 주세요', level: '학교급을 선택해 주세요', total: '전체 가정 수를 확인해 주세요', name: '담당자 이름을 확인해 주세요',
        email: '이메일 주소를 확인해 주세요', agree: '개인정보 수집에 동의해 주세요', rrn: '주민등록번호는 적지 말아 주세요', busy: '신청이 많이 들어왔습니다. 한 시간 뒤에 다시 보내 주세요' };
      var fail = '신청을 보내지 못했습니다. classmap@claz.kr로 알려 주세요';
      return fetch('https://claz.kr/api/home-apply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      }).then(function (r) { return r.json(); }).then(function (r) {
        return r && r.ok ? { ok: true } : { ok: false, error: ERR[r && r.error] || fail };
      }).catch(function () { return { ok: false, error: fail }; });
    }
  };

  window.HomeDB = HomeDB;
  if (hasConfig() && readQ().length) flush(); /* 지난번에 못 보낸 것 */
  window.addEventListener('online', function () { if (hasConfig()) flush(); });
})();
