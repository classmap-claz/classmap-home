/* 학교 참여 현황 화면. 서버가 집계해 준 숫자만 그린다. 비밀번호는 화면을 닫거나 30분 동안 쓰지 않으면 지워진다 */
window.SchoolReport = (function () {
  'use strict';
  var UNITS = ['1단원 관심', '2단원 경청', '3단원 관계', '4단원 디지털', '5단원 절차', '6단원 대처'];
  var CHECKS = { signs: '신호 살펴보기', social: '관계 습관 살펴보기', mind: '마음 맞히기' };
  var ERR = { auth: '학교 코드나 비밀번호가 맞지 않습니다.', input: '학교 코드와 비밀번호를 확인해 주세요.', locked: '여러 번 틀려 잠시 잠겼습니다. 15분 뒤에 다시 해 주세요.', period: '기간을 확인해 주세요.' };
  var FAIL = '연결하지 못했습니다. 잠시 뒤 다시 해 주세요.';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function n0(v) { return Math.max(0, Math.round(Number(v) || 0)); }
  function pct(a, b) { return b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0; }
  function kday(ms) { return new Date(ms + 9 * 36e5).toISOString().slice(0, 10); }
  function dot(d) { return String(d).replace(/-/g, '.'); }

  /* 1학기 3월~8월, 2학기 9월~이듬해 2월 */
  function terms(today) {
    var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)), sy = m < 3 ? y - 1 : y, second = m < 3 || m > 8;
    function t(yy, half) {
      var leap = new Date(Date.UTC(yy + 1, 2, 0)).getUTCDate();
      return half === 1 ? { name: yy + '학년도 1학기', from: yy + '-03-01', to: yy + '-08-31' } : { name: yy + '학년도 2학기', from: yy + '-09-01', to: (yy + 1) + '-02-' + leap };
    }
    return second ? [t(sy, 2), t(sy, 1)] : [t(sy, 1), t(sy - 1, 2)];
  }

  function bar(label, v, max, tail) {
    v = n0(v);
    return '<div class="bar-row"><span class="bl">' + esc(label) + '</span><span class="bt" aria-hidden="true"><span class="bf" style="width:' + (max ? v / max * 100 : 0) + '%"></span></span><span class="bn">' + v + (tail || '') + '</span></div>';
  }
  function kpi(v, label, tail) { return '<div class="kpi"><div class="kv">' + n0(v) + '</div><div class="kl">' + label + '</div>' + (tail ? '<div class="ks">' + tail + '</div>' : '') + '</div>'; }
  function none(t) { return '<p class="small">' + t + '</p>'; }

  function insight(d, total) {
    var out = [];
    if (!d.joined) return ['아직 들어온 분이 없습니다. <a href="kit.html">가정에 보낼 자료</a>를 보내 주세요.'];
    var u = d.units.map(n0), worst = 0, at = -1;
    for (var i = 0; i < 5; i++) if (u[i] >= 5) { var drop = 1 - u[i + 1] / u[i]; if (drop > worst) { worst = drop; at = i; } }
    if (total && pct(d.started, total) < 40) out.push('한 단원 이상 마친 수가 전체 가정의 약 ' + pct(d.started, total) + '%\u2060입니다. 안내를 한 번 더 보내 보세요.');
    if (at >= 0 && worst >= 0.15) out.push((at + 1) + '단원을 마치고 ' + (at + 2) + '단원을 마치지 않은 경우가 가장 많습니다(' + Math.round(worst * 100) + '%).');
    var g = d.grades.slice().sort(function (a, b) { return a.joined - b.joined; });
    if (g.length > 1 && g[0].joined < g[g.length - 1].joined * 0.3) out.push(esc(g[0].grade) + ' 참여가 가장 적습니다. 그 학년에 따로 안내해 보세요.');
    return out;
  }

  function view(r, term) {
    var d = r.data, total = n0(r.school.total), name = esc(r.school.name), sv = d.survey, maxU = Math.max.apply(null, d.units.concat([1]));
    var period = term.from ? dot(term.from) + ' ~ ' + dot(term.to) : d.first ? dot(d.first) + ' ~ ' + dot(d.last) : '기록 없음';
    var tips = insight(d, total), maxG = Math.max.apply(null, d.grades.map(function (g) { return g.joined; }).concat([1])), maxD = Math.max.apply(null, d.days.map(function (x) { return x[1]; }).concat([1]));
    $('rTitle').textContent = r.school.name + ' 참여 현황';
    $('rSub').textContent = term.name + ' · ' + new Date(r.at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' }) + ' 기준';
    $('rBody').innerHTML =
      '<div class="kpi-grid">' + kpi(d.joined, '들어온 수') + kpi(d.started, '한 단원 이상<br>마친 수', total ? '전체 가정의<br>약 ' + pct(d.started, total) + '%' : '') + kpi(d.done, '여섯 단원을<br>모두 마친 수', total ? '전체 가정의<br>약 ' + pct(d.done, total) + '%' : '') + '</div>' +
      '<p class="small">휴대폰이나 컴퓨터 한 대를 하나로 셉니다. 부모가 각자 배우면 둘로 셉니다.</p>' +
      '<p class="small" style="margin-bottom:16px;">' + (d.certs == null ? '' : '학습 확인서는 모두 ' + n0(d.certs) + '번 만들었습니다. ') + '참여 기록과 의견은 기록된 날부터 1년이 지나면 지워집니다. 필요한 결과는 그 전에 인쇄해 두세요.</p>' +
      (tips.length ? '<div class="card tips"><h2>먼저 볼 것</h2><ul class="g-check">' + tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="card"><h2>단원별로 마친 수</h2>' + d.units.map(function (v, i) { return bar(UNITS[i], v, maxU); }).join('') + '</div>' +
      '<div class="card"><h2>학년별로 들어온 수</h2>' + (d.grades.length ? d.grades.map(function (g) { return bar(g.grade, g.joined, maxG); }).join('') : none('아직 기록이 없습니다.')) + '</div>' +
      '<details class="fold"><summary>반별로 들어온 수</summary>' + (d.classes.length ? '<table><thead><tr><th>학년·반</th><th>들어옴</th><th>모두 마침</th></tr></thead><tbody>' + d.classes.map(function (c) {
        return '<tr><td>' + esc(c.grade) + ' ' + n0(c.no) + '반</td>' + (c.few ? '<td colspan="2">셋보다 적음</td>' : '<td>' + n0(c.joined) + '</td><td>' + n0(c.done) + '</td>') + '</tr>'; }).join('') + '</tbody></table><p class="small mt8">들어온 수가 셋보다 적은 반은 누구인지 짐작할 수 있어 숫자를 보여 주지 않습니다. 학부모가 반을 고른 경우만 셉니다.</p>' : none('반을 고른 분이 아직 없습니다.')) + '</details>' +
      '<details class="fold"><summary>날짜별로 들어온 수</summary>' + (d.days.length ? d.days.map(function (x) { return bar(dot(x[0]).slice(5), x[1], maxD); }).join('') + '<p class="small">날짜별 수는 다른 날 다시 들어오면 그날에도 셉니다.</p>' : none('아직 기록이 없습니다.')) + '</details>' +
      '<details class="fold"><summary>살펴보기를 마친 수</summary>' + Object.keys(CHECKS).map(function (k) { return bar(CHECKS[k], d.checks[k], Math.max(n0(d.checks.signs), n0(d.checks.social), n0(d.checks.mind), 1)); }).join('') + '<p class="small">무엇이라고 답했는지는 학교도 저희도 받지 않습니다.</p></details>' +
      (d.reads ? '<details class="fold"><summary>많이 읽은 글</summary>' + (d.reads.length ? '<ol class="reads">' + d.reads.map(function (x) { return '<li><a href="../blog/' + encodeURIComponent(x[0]) + '.html">' + esc(titles[x[0]] || x[0]) + '</a> ' + n0(x[1]) + '번</li>'; }).join('') + '</ol>' : none('아직 기록이 없습니다.')) + '</details>' : '') +
      '<div class="card"><h2>학부모 의견</h2>' + (sv.trust == null ? none('의견이 ' + n0(sv.n) + '건입니다. 다섯 건이 모이면 평균과 글을 보여 드립니다.') :
        bar('학교의 예방과 대응을 신뢰한다', sv.trust, 0).replace(/<span class="bn">.*/, '<span class="bn">' + esc(sv.trust) + '점</span></div>').replace('width:0%', 'width:' + sv.trust * 20 + '%') +
        bar('자녀를 이해하는 데 도움이 되었다', sv.help, 0).replace(/<span class="bn">.*/, '<span class="bn">' + esc(sv.help) + '점</span></div>').replace('width:0%', 'width:' + sv.help * 20 + '%') +
        '<p class="small">5점 만점, ' + n0(sv.n) + '건</p>' + (sv.texts.length ? '<details class="basis"><summary>학교에 바라는 점 ' + sv.texts.length + '건</summary><ul>' + sv.texts.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></details>' : '')) + '</div>';

    $('onePage').innerHTML = '<h2>학부모 학교폭력 예방교육 참여 결과</h2><p class="small tc">' + name + ' · 뽑은 날 ' + dot(kday(r.at)) + '</p><table class="kv">' +
      '<tr><th>교육 내용</th><td>ClassMap HOME 학부모 학교폭력 예방교육 여섯 단원 (관심(신호 알아차리기), 경청(캐묻지 않고 듣기), 관계(집에서 기르는 관계의 힘), 디지털(화면 속 학교폭력), 절차(일이 생겼을 때의 절차), 대처(우리 자녀가 학교폭력에 관련됐을 때))</td></tr>' +
      '<tr><th>법에서 정한 내용</th><td>학교폭력 징후 판별: 1단원, 4단원<br>학교폭력 발생 시 대응요령: 2단원, 5단원, 6단원<br>가정에서의 인성교육: 3단원</td></tr>' +
      '<tr><th>방법</th><td>온라인, 가정에서 각자 학습</td></tr><tr><th>기간</th><td>' + (term.from ? term.name + ' (' + period + ')' : period) + '</td></tr>' +
      '<tr><th>참여</th><td>' + '한 단원 이상 마친 수 ' + n0(d.started) + (total ? ' (전체 ' + total + '가정의 약 ' + pct(d.started, total) + '%)' : '') + '<br>여섯 단원을 모두 마친 수 ' + n0(d.done) + (total ? ' (약 ' + pct(d.done, total) + '%)' : '') + '<br>들어온 수 ' + n0(d.joined) + '</td></tr>' +
      '<tr><th>단원별로 마친 수</th><td>' + d.units.map(function (v, i) { return (i + 1) + '단원 ' + n0(v); }).join(', ') + '</td></tr>' +
      (d.grades.length ? '<tr><th>학년별로 들어온 수</th><td>' + d.grades.map(function (g) { return esc(g.grade) + ' ' + n0(g.joined); }).join(', ') + '</td></tr>' : '') +
      '<tr><th>학부모 의견</th><td>' + (sv.help == null ? '응답이 ' + n0(sv.n) + '건이어서 평균을 내지 않았습니다.' : '자녀를 이해하는 데 도움이 되었다 ' + sv.help + '점 (5점 만점, ' + n0(sv.n) + '건)') + '</td></tr></table>' +
      '<p class="small">휴대폰이나 컴퓨터 한 대를 하나로 센 추정치입니다. 한 가정에서 두 대를 쓰면 둘로 셉니다. 학부모의 이름은 받지 않았습니다. 관련 규정은 학교폭력예방법 제15조와 같은 법 시행령 제17조입니다. 이 결과를 학부모 교육 실적으로 인정할지는 학교가 정합니다.</p>';
  }

  function csv(r, term) {
    var d = r.data, rows = [['학교', r.school.name], ['기간', term.from ? term.from + ' ~ ' + term.to : '전체'], ['들어온 수(기기 기준)', d.joined], ['한 단원 이상 마친 수', d.started], ['여섯 단원을 모두 마친 수', d.done], [], ['단원', '마친 수']];
    d.units.forEach(function (v, i) { rows.push([UNITS[i], v]); });
    rows.push([], ['학년', '들어온 수', '모두 마친 수']); d.grades.forEach(function (g) { rows.push([g.grade, g.joined, g.done]); });
    rows.push([], ['학년', '반', '들어온 수', '모두 마친 수']); d.classes.forEach(function (c) { rows.push(c.few ? [c.grade, c.no, '셋보다 적음', ''] : [c.grade, c.no, c.joined, c.done]); });
    return '\ufeff' + rows.map(function (x) { return x.map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; /* 엑셀이 식으로 읽지 않게 */ return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  }

  var titles = {}, now = null, term = null;
  function tools() {
    $('btnOne').addEventListener('click', function () { document.body.classList.add('print-one'); setTimeout(function () { window.print(); }, 150); });
    window.addEventListener('afterprint', function () { document.body.classList.remove('print-one'); });
    $('btnCsv').addEventListener('click', function () {
      var u = URL.createObjectURL(new Blob([csv(now, term)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
      a.href = u; a.download = '학부모예방교육_참여현황.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    });
    return fetch('../blog/posts.json').then(function (r) { return r.json(); }).then(function (p) { p.forEach(function (x) { titles[x.slug] = x.title; }); }).catch(function () {});
  }

  function live() {
    var code = '', pw = '', idle = null, list = terms(kday(Date.now())).concat([{ name: '처음부터 전체', from: '', to: '' }]), ready = tools();
    if (window.top !== window.self) { document.body.textContent = ''; return; } /* 다른 사이트가 이 화면을 감싸지 못하게 */
    $('termSel').innerHTML = list.map(function (t, i) { return '<option value="' + i + '">' + t.name + '</option>'; }).join('');
    function out(msg) { code = pw = ''; now = null; $('adminPw').value = ''; $('rBody').textContent = ''; $('onePage').textContent = ''; $('reportStep').classList.add('hidden'); $('authStep').classList.remove('hidden'); $('authMsg').textContent = msg || ''; clearTimeout(idle); }
    function touch() { if (!code) return; clearTimeout(idle); idle = setTimeout(function () { out('30분 동안 쓰지 않아 닫았습니다. 다시 열어 주세요.'); }, 30 * 6e4); }
    ['click', 'keydown', 'scroll'].forEach(function (e) { window.addEventListener(e, touch, { passive: true }); });
    function load() {
      var t = list[Number($('termSel').value) || 0], first = !now;
      $('btnAuth').disabled = $('termSel').disabled = true; $('authMsg').textContent = first ? '불러오는 중입니다.' : ''; $('rMsg').textContent = first ? '' : '불러오는 중입니다.';
      Promise.all([HomeDB.getReport(code, pw, t.from, t.to), ready]).then(function (a) {
        var r = a[0]; $('btnAuth').disabled = $('termSel').disabled = false; $('rMsg').textContent = '';
        if (!r || !r.ok) { var m = ERR[r && r.error] || FAIL; if (first) out(m); else { $('rMsg').textContent = m; $('termSel').value = String(list.indexOf(term)); } return; }
        now = r; term = t; $('adminPw').value = ''; $('authMsg').textContent = '';
        $('authStep').classList.add('hidden'); $('reportStep').classList.remove('hidden'); view(r, t); if (first) window.scrollTo(0, 0); touch();
      });
    }
    $('authForm').addEventListener('submit', function (e) {
      e.preventDefault(); code = $('schoolCode').value.trim().toUpperCase(); pw = $('adminPw').value;
      if (!code || !pw) { $('authMsg').textContent = ERR.input; return; } now = null; load();
    });
    $('termSel').addEventListener('change', load); $('btnRefresh').addEventListener('click', load); $('btnOut').addEventListener('click', function () { out(''); });
  }

  /* 화면 예시: 만든 숫자를 같은 화면에 넣는다 */
  function sample() {
    var days = []; [31, 38, 27, 14, 9, 6, 4, 29, 19, 12, 8, 6, 6, 5].forEach(function (v, i) { days.push(['2027-03-' + String(8 + i).padStart(2, '0'), v]); });
    now = { school: { name: '해나루초등학교 (예시)', total: 420 }, at: Date.UTC(2027, 2, 22, 1), data: { joined: 168, started: 152, done: 104, certs: null, first: '2027-03-08', last: '2027-03-21', days: days,
      grades: [['초1', 38, 25], ['초2', 33, 21], ['초3', 31, 20], ['초4', 27, 16], ['초5', 22, 13], ['초6', 17, 9]].map(function (g) { return { grade: g[0], joined: g[1], done: g[2] }; }),
      classes: [{ grade: '초1', no: 1, joined: 14, done: 9 }, { grade: '초1', no: 2, joined: 11, done: 8 }, { grade: '초1', no: 3, few: true }, { grade: '초2', no: 1, joined: 13, done: 8 }],
      units: [149, 138, 127, 118, 109, 104], checks: { signs: 71, social: 43, mind: 36 }, reads: null,
      survey: { n: 62, trust: 4.1, help: 4.4, texts: ['저녁 시간에 볼 수 있어 좋았습니다.', '학기 초에 한 번 더 안내해 주세요.'] } } };
    term = terms('2027-03-22')[0]; tools(); view(now, term);
  }
  return { live: live, sample: sample, _terms: terms, _csv: csv };
})();
