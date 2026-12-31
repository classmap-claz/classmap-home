/* 단원 화면 공통 동작: 학교급 전환, 오늘 해 볼 한 가지, 확인 문항, 완료 처리 */
window.UnitPage = (function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  function init(cfg) {
    HomeNav.render(1);
    HomeNav.renderFooter(1);
    PE.requireCourseSession();
    HomeDB.logEnter();
    var id = cfg.id;
    var level = PE.level() || 'elem';
    var finished = PE.isDone(id);

    /* 고른 보호자에 맞춰 첫 장면의 그림과 부르는 말을 바꾼다 */
    all('.cuts[data-alt]').forEach(function (el) {
      var w = el.getAttribute('data-alt');
      if (w !== PE.who()) return;
      el.querySelectorAll('img').forEach(function (i) { i.src = i.getAttribute('src').replace(/_(\d)\.webp/, '_' + w + '_$1.webp'); });
      var tail = el.getAttribute('data-tail').split(' ');
      el.querySelectorAll('.say').forEach(function (p) { p.style.setProperty('--x', tail[0]); p.classList.remove('tl', 'tr'); p.classList.add(tail[1]); p.innerHTML = p.innerHTML.replace(/(엄마|아빠),/, w === 'dad' ? '아빠,' : '엄마,'); });
    });

    function showLevel(lv) {
      level = lv;
      all('[data-level]').forEach(function (el) { var d = el.getAttribute('data-level'); el.classList.toggle('hidden', d !== lv && d !== 'both'); });
      all('.unit-level button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-set-level') === lv); });
      markToday();
      if (!finished) mountQuiz();
      collect(); showStep(0);
    }
    all('.unit-level button').forEach(function (b) {
      b.addEventListener('click', function () { PE.setLevel(b.getAttribute('data-set-level')); showLevel(b.getAttribute('data-set-level')); });
    });

    /* 한 화면에 한 가지씩: 고른 학교급의 조각만 차례로 보여 준다 (2026-12-27) */
    var steps = [], cur = 0;
    function collect() {
      steps = all('.step').filter(function (el) {
        var box = el.closest('[data-level]');
        return !box || !box.classList.contains('hidden');
      });
    }
    /* 지난 단원에서 고른 실천을 첫 화면에서 한 번 묻는다. 답은 이 기기에만 남는다 */
    (function () {
      var prev = PE.modules[PE.modules.indexOf(id) - 1];
      var pick = prev && localStorage.getItem('pe_today_' + prev);
      if (!pick || localStorage.getItem('pe_tried_' + prev)) return;
      var box = document.createElement('div');
      box.className = 'card'; box.id = 'lastPick';
      var p = document.createElement('p'); p.className = 'small'; p.textContent = '지난번에 고른 것';
      var q = document.createElement('p'); q.style.margin = '4px 0 8px'; q.textContent = pick;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn-copy'; b.textContent = '해 봤습니다';
      b.addEventListener('click', function () { localStorage.setItem('pe_tried_' + prev, '1'); box.remove(); });
      box.appendChild(p); box.appendChild(q); box.appendChild(b);
      $('.step-nav').insertAdjacentElement('afterend', box); box.classList.add('mv-rise');
    })();

    var entering;
    function showStep(i) {
      var back = i < cur;
      cur = Math.max(0, Math.min(i, steps.length - 1));
      all('.step').forEach(function (el) { el.classList.toggle('hidden', el !== steps[cur]); });
      /* 들어올 때마다 차례로 나타나게 한다. 모양은 style.css의 '움직임' */
      var st = steps[cur], items;
      st.classList.remove('enter', 'back'); void st.offsetWidth;
      /* 조각이 많아도 마지막 것이 0.7초 안에 나오기 시작하도록 간격을 줄인다 */
      items = st.querySelectorAll('.module-body > *:not(ul):not(ol), .module-body li, .cut, .heart, .art, .today-box > *');
      Array.prototype.forEach.call(items, function (el, k) { el.style.setProperty('--d', (k * Math.min(0.14, 0.7 / items.length)).toFixed(2) + 's'); });
      st.classList.add('enter'); if (back) st.classList.add('back');
      clearTimeout(entering); entering = setTimeout(function () { st.classList.remove('enter', 'back'); }, 1200);
      $('#stepCount').textContent = (cur + 1) + ' / ' + steps.length;
      $('#stepBar').style.width = ((cur + 1) / steps.length * 100) + '%';
      document.body.classList.toggle('unit-in', cur !== 0);
      $('#stepNext').classList.toggle('hidden', cur === steps.length - 1);
      $('#stepPrev').classList.toggle('hidden', cur === 0);
      var lp = $('#lastPick'); if (lp) lp.classList.toggle('hidden', cur !== 0);
      var lv = $('.unit-level'); if (lv) lv.classList.toggle('hidden', cur !== 0);
    }
    function go(i) { showStep(i); window.scrollTo(0, 0); steps[cur].setAttribute('tabindex', '-1'); steps[cur].setAttribute('role', 'group'); steps[cur].setAttribute('aria-label', steps.length + '개 가운데 ' + (cur + 1) + '번째 화면'); steps[cur].focus({ preventScroll: true }); }
    $('#stepNext').addEventListener('click', function () { go(cur + 1); });
    $('#stepPrev').addEventListener('click', function () { go(cur - 1); });

    /* 대화 연습: 말을 고르면 자녀의 반응이 이어진다. 고른 것은 저장하지 않는다 */
    all('.rp').forEach(function (box) {
      var talk = JSON.parse(box.getAttribute('data-talk')), n = 0, line = 0;
      var log = document.createElement('div'), ask = document.createElement('div');
      log.setAttribute('role', 'log'); log.className = 'rp-log'; ask.className = 'rp-ask';
      box.appendChild(log); box.appendChild(ask);
      function add(cls, who, text) {
        var d = document.createElement('div'), s = document.createElement('span'), p = document.createElement('span');
        d.className = 'rp-b ' + cls; s.className = 'lb'; s.textContent = who; p.textContent = text;
        d.appendChild(s); d.appendChild(p);
        d.style.setProperty('--d', (line++ * 0.25) + 's'); /* 한 번 고를 때 이어지는 말을 한 줄씩 */
        log.appendChild(d); d.classList.add('mv-pop'); return d;
      }
      function button(text, fn) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'today-opt'; b.textContent = text;
        b.addEventListener('click', fn); ask.appendChild(b); return b;
      }
      function see(el) { el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }
      function turn() {
        ask.textContent = '';
        if (n === talk.length) {
          var e = document.createElement('p'); e.className = 'small'; e.textContent = '연습을 마쳤습니다. 만든 장면이라 실제 자녀는 다르게 답할 수 있습니다.'; ask.appendChild(e);
          button('처음부터 다시', function () { n = 0; line = 0; log.textContent = ''; add('kid', '자녀', talk[0][0]); turn(); log.setAttribute('tabindex', '-1'); log.focus({ preventScroll: true }); see(log); });
          return;
        }
        var t = talk[n], two = [[t[1], true], [t[2], false]];
        if (Math.random() < 0.5) two.reverse();
        two.forEach(function (c) {
          var b = button(c[0][0], function () {
            line = 0;
            if (!c[1]) {
              b.disabled = true;
              add('me off', '나', c[0][0]); add('kid', '자녀', c[0][1]); see(add('tip', '도움말', c[0][2]));
              var rest = ask.querySelector('button:not(:disabled)'); if (rest) rest.focus({ preventScroll: true });
              return;
            }
            add('me', '나', c[0][0]); var last = add('kid', '자녀', c[0][1]);
            n += 1;
            if (n < talk.length) last = add('kid', '자녀', talk[n][0]);
            turn(); see(last);
            var f = ask.querySelector('button'); if (f) f.focus({ preventScroll: true });
          });
        });
      }
      add('kid', '자녀', talk[0][0]); turn();
    });

    /* 오늘 해 볼 한 가지: 이 기기에만 저장한다 */
    function markToday() {
      var saved = localStorage.getItem('pe_today_' + id) || '';
      all('.today-box .today-opt').forEach(function (b) { b.classList.toggle('on', b.textContent === saved); });
    }
    all('.today-box .today-opt').forEach(function (b) {
      b.addEventListener('click', function () { localStorage.setItem('pe_today_' + id, b.textContent); markToday(); });
    });

    function mountQuiz() {
      var pool = cfg.quiz[level] || cfg.quiz.both;
      ModuleQuiz({
        mount: '#quiz', pick: 3,
        questions: pool.map(function (q) { return { scene: q[0], q: q[1], options: q[2], answer: 0, explain: q[3] }; }),
        onComplete: function () {
          finished = true;
          PE.markDone(id);
          HomeDB.logModuleDone(id);
          if (PE.isCourseDone()) HomeDB.logCourseDone();
          showDone(true);
        }
      });
    }

    function showDone(scroll) {
      var box = $('#doneBox');
      var next = PE.nextOf(id);
      var html = '<h2 style="color:var(--ok);">' + (window.PEIcon ? PEIcon('check') : '') + ' ' + PE.unitNo(id) + '단원을 마쳤습니다</h2>';
      if (PE.isCourseDone()) {
        html += '<p class="desc">여섯 단원을 모두 마쳤습니다.</p><a class="btn btn-primary mt16" href="survey.html">의견 남기고 학습 확인서 받기</a>';
      } else if (next && !PE.isDone(next)) {
        html += '<a class="btn btn-primary mt16" href="' + next + '.html">다음: ' + PE.unitNo(next) + '단원 ' + PE.names[next] + '</a>';
      } else {
        html += '<p class="desc">아직 마치지 않은 단원이 있습니다.</p>';
      }
      html += '<a class="text-link" href="index.html">단원 목록</a>';
      box.innerHTML = html;
      box.classList.remove('hidden');
      if (scroll && window.PEMotion) { PEMotion.play(box, 'rise'); PEMotion.confetti(PE.isCourseDone() ? 90 : 24); }
      if (scroll) box.scrollIntoView({ behavior: window.PEMotion && PEMotion.calm() ? 'auto' : 'smooth', block: 'center' });
      if (scroll) { box.setAttribute('tabindex', '-1'); box.focus({ preventScroll: true }); }
    }

    showLevel(level);
    if (finished) {
      $('#quiz').innerHTML = '<p class="small">이미 마친 단원입니다.</p>';
      showDone(false);
    }
  }
  return { init: init };
})();
