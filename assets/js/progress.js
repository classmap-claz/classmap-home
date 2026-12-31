/* ============================================================
   PE — ClassMap HOME 세션·진행 상태 공통 모듈 (v2 듀얼 모드)
   - 학교 세션 없이도 진단(check/) 사용 가능
   - 코스(course/) 진입 시에만 학교 세션 필수
   ============================================================ */
(function () {
  'use strict';

  /* 2026-12 개편: 6단원. 저장 이름(m1~m5)은 예전 그대로 두고 새 단원만 m6으로 더했다.
     화면에 보이는 순서는 아래 배열 순서(1~6단원)다. 예전 학습자의 기록이 그대로 이어진다. */
  var COURSE_MODULES = ['m1', 'm2', 'm6', 'm3', 'm4', 'm5'];
  var LEGACY_MODULES = ['m1', 'm2', 'm3', 'm4', 'm5'];
  var CONTENT_TITLES = {
    signs:  '신호 살펴보기',
    social: '관계 습관 살펴보기',
    mind:   '마음 맞히기',
    m1: '1단원 관심 · 신호 알아차리기',
    m2: '2단원 경청 · 캐묻지 않고 듣기',
    m6: '3단원 관계 · 집에서 기르는 관계의 힘',
    m3: '4단원 디지털 · 화면 속 학교폭력',
    m4: '5단원 절차 · 일이 생겼을 때의 절차',
    m5: '6단원 대처 · 우리 자녀가 학교폭력에 관련됐을 때'
  };
  /* 단원 이름(교과목처럼). 화면에 크게 보이고, 위 제목의 뒷부분은 작은 설명으로 쓴다 */
  var UNIT_NAMES = { m1: '관심', m2: '경청', m6: '관계', m3: '디지털', m4: '절차', m5: '대처' };
  var CONTENT_DESC = {
    m1: '자녀가 말 대신 보내는 신호',
    m2: '첫 반응이 다음 대화를 정합니다',
    m6: '공감, 거절, 도움 청하기',
    m3: '단체 대화방, 사진, 게임',
    m4: '신고부터 심의위원회까지',
    m5: '피해, 가해 통보, 목격'
  };
  var CONTENT_LINKS = {
    signs: 'check/signs.html', social: 'check/social.html', mind: 'check/mind.html',
    m1: 'course/m1.html', m2: 'course/m2.html', m3: 'course/m3.html',
    m4: 'course/m4.html', m5: 'course/m5.html', m6: 'course/m6.html'
  };

  var PE = {
    modules: COURSE_MODULES,
    titles: CONTENT_TITLES,
    names: UNIT_NAMES,
    links: CONTENT_LINKS,
    desc: CONTENT_DESC,
    unitNo: function (id) { return COURSE_MODULES.indexOf(id) + 1; },
    nextOf: function (id) { var i = COURSE_MODULES.indexOf(id); return i >= 0 && i < COURSE_MODULES.length - 1 ? COURSE_MODULES[i + 1] : null; },

    /* 학교급: 'elem'(초등) / 'mid'(중학교) / 'high'(고등학교). 직접 고른 값이 먼저, 없으면 고른 학년에서 정한다. */
    level: function () {
      var v = localStorage.getItem('pe_level');
      if (v === 'elem' || v === 'mid' || v === 'high') return v;
      var g = PE.grade();
      if (g) return g.charAt(0) === '초' ? 'elem' : g.charAt(0) === '고' ? 'high' : 'mid';
      return '';
    },
    setLevel: function (v) { if (v === 'elem' || v === 'mid' || v === 'high') localStorage.setItem('pe_level', v); },
    /* 보는 분: 'mom' / 'dad' / 'other'. 고르지 않아도 된다. 이 기기에만 두고 어디에도 보내지 않는다 */
    who: function () { return localStorage.getItem('pe_who') || ''; },
    setWho: function (v) { if (v) localStorage.setItem('pe_who', v); else localStorage.removeItem('pe_who'); },
    levelLabel: function (v) { v = v || PE.level(); return v === 'elem' ? '초등학교' : v === 'mid' ? '중학교' : v === 'high' ? '고등학교' : ''; },

    school:     function () { return sessionStorage.getItem('pe_school') || ''; },
    schoolName: function () { return sessionStorage.getItem('pe_schoolName') || ''; },
    grade:      function () { return sessionStorage.getItem('pe_grade') || ''; },
    classNo:    function () { return sessionStorage.getItem('pe_class') || ''; },
    isDemo:     function () { return PE.school() === 'DEMO'; },
    hasSession: function () { return !!PE.school(); },

    /* 단원은 주소로 바로 열어도 읽을 수 있다. 고른 학교가 없으면 코드 없이 시작한 것으로 본다 */
    requireCourseSession: function () {
      if (!PE.school()) sessionStorage.setItem('pe_school', 'DEMO');
      return true;
    },
    start: function (code, name, g, cls) {
      var v = { pe_school: code, pe_schoolName: name || '', pe_grade: g, pe_class: cls || 'none' };
      for (var k in v) sessionStorage.setItem(k, v[k]);
      localStorage.setItem('pe_last', JSON.stringify(v)); /* 다음에 열 때 이어서 하기 위해 이 기기에만 둔다 */
    },
    leave: function () {
      ['pe_school', 'pe_schoolName', 'pe_grade', 'pe_class'].forEach(function (k) { sessionStorage.removeItem(k); });
      localStorage.removeItem('pe_last'); localStorage.removeItem('pe_who');
    },
    /* 새 학기에 처음부터 다시 배우기: 이 기기의 진행 표시만 지운다. 학교에 이미 전달된 숫자는 그대로다 */
    resetCourse: function () {
      Object.keys(localStorage).filter(function (k) { return /^pe_(done_|today_|tried_|sent_|cnt_|evt_(m\d|course)|survey_done|cert_)/.test(k); })
        .forEach(function (k) { localStorage.removeItem(k); });
      sessionStorage.removeItem('pe_entered');
    },

    renderSchoolChip: function () {
      var el = document.querySelector('.school-chip');
      if (!el) return;
      if (PE.schoolName() && location.pathname.indexOf('/guide/') < 0) { /* 급할 때 화면에는 학교 이름을 띄우지 않는다 */
        el.textContent = PE.schoolName();
        el.style.display = '';
      } else {
        el.style.display = 'none';
      }
    },

    markDone: function (id) {
      if (!localStorage.getItem('pe_done_' + id)) {
        localStorage.setItem('pe_done_' + id, String(Date.now()));
      }
    },
    isDone: function (id) { return !!localStorage.getItem('pe_done_' + id); },
    doneAt: function (id) {
      var t = localStorage.getItem('pe_done_' + id);
      return t ? new Date(Number(t)) : null;
    },
    courseProgress: function () {
      return COURSE_MODULES.filter(function (m) { return PE.isDone(m); }).length;
    },
    /* 5단원 과정을 이미 마친 학습자(완료 표시가 남아 있음)는 새 단원이 생겨도 '마친 사람'으로 둔다. */
    isLegacyDone: function () {
      return !!localStorage.getItem('pe_evt_course_done') &&
        LEGACY_MODULES.every(function (m) { return PE.isDone(m); });
    },
    isCourseDone: function () { return PE.courseProgress() === COURSE_MODULES.length || PE.isLegacyDone(); },
    courseDoneDate: function () {
      var latest = 0;
      COURSE_MODULES.forEach(function (m) {
        var t = Number(localStorage.getItem('pe_done_' + m) || 0);
        if (t > latest) latest = t;
      });
      return latest ? new Date(latest) : null;
    },

    /* 1학기 3월~8월, 2학기 9월~이듬해 2월. 학교는 학기마다 참여를 센다 */
    termOf: function (d) { var m = d.getMonth() + 1, y = d.getFullYear(); return m < 3 ? (y - 1) + '-2' : y + (m < 9 ? '-1' : '-2'); },
    isPastTerm: function (now) {
      var d = PE.isCourseDone() && PE.courseDoneDate();
      return !!d && PE.termOf(d) !== PE.termOf(now || new Date());
    },

    fmtDate: function (d) {
      if (!d) return '';
      return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    }
  };

  /* 지난번에 고른 학교와 학년을 이어서 쓴다 */
  try {
    var last = JSON.parse(localStorage.getItem('pe_last') || 'null');
    if (last && last.pe_school && !PE.school()) for (var key in last) sessionStorage.setItem(key, last[key]);
  } catch (e) {}

  window.PE = PE;
})();
