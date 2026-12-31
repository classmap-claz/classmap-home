/* ============================================================
   nav.js — ClassMap HOME 공통 네비게이션 렌더러
   모든 페이지에서 <div id="site-nav"></div> 위치에 헤더 삽입
   depth: 0 = 루트, 1 = 하위폴더 (check/, course/, guide/, blog/, school/)
   ============================================================ */
(function () {
  'use strict';

  var NAV_ITEMS = [
    { label: '배우기', href: 'course/index.html', dir: 'course/' },
    { label: '살펴보기', href: 'check/index.html', dir: 'check/' },
    { label: '급할 때', href: 'guide/index.html', dir: 'guide/' },
    { label: '읽을거리', href: 'blog/index.html', dir: 'blog/' }
  ];

  function renderNav(depth) {
    var prefix = depth === 1 ? '../' : depth === -1 ? '/' : '';   /* -1: 404처럼 어느 주소에서나 뜨는 화면 */
    var mount = document.getElementById('site-nav');
    if (!mount) return;

    var currentPath = location.pathname;

    var linksHtml = NAV_ITEMS.map(function (item) {
      var href = prefix + item.href;
      var isActive = item.dir ? currentPath.indexOf('/' + item.dir) > -1 : /(\/|\/index\.html)$/.test(currentPath) && !/\/(check|course|guide|blog|school)\//.test(currentPath);
      return '<a href="' + href + '" class="nav-link' + (isActive ? ' active' : '') + '">' + item.label + '</a>';
    }).join('');

    var schoolChip = '<span class="school-chip" style="display:none"></span>';

    mount.innerHTML =
      '<header class="top-header">' +
        '<div class="inner">' +
          '<div class="nav-left">' +
            '<a href="' + prefix + 'index.html" class="brand">ClassMap <span class="home-mark">HOME</span></a>' +
            '<button class="nav-toggle" aria-label="메뉴 열기" id="navToggle">' +
              '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
            '</button>' +
          '</div>' +
          '<nav class="nav-links" id="navLinks">' + linksHtml + '</nav>' +
          schoolChip +
        '</div>' +
      '</header>';

    var toggle = document.getElementById('navToggle');
    var links = document.getElementById('navLinks');
    if (toggle && links) {
      toggle.addEventListener('click', function () {
        links.classList.toggle('open');
        toggle.setAttribute('aria-label', links.classList.contains('open') ? '메뉴 닫기' : '메뉴 열기');
      });
      links.addEventListener('click', function (e) {
        if (e.target.classList.contains('nav-link')) {
          links.classList.remove('open');
        }
      });
    }

    if (window.PE) PE.renderSchoolChip();
    a11y();
  }

  /* 고른 단추를 색뿐 아니라 화면 읽기 프로그램에도 알린다 */
  var TOGGLES = '.level-tab, .tag-pill, .unit-level button, .pick-tabs button, .scale-btn, .today-box .today-opt';
  function a11y() {
    var w = document.querySelector('.wrap'); if (w && !document.querySelector('main')) w.setAttribute('role', 'main');
    function sync() {
      Array.prototype.forEach.call(document.querySelectorAll(TOGGLES), function (b) {
        var v = String(b.classList.contains('on') || b.classList.contains('active'));
        if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v);
      });
      var t = document.getElementById('navToggle'), l = document.getElementById('navLinks');
      if (t && l) t.setAttribute('aria-expanded', String(l.classList.contains('open')));
    }
    sync();
    new MutationObserver(sync).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }

  function renderFooter(depth) {
    var prefix = depth === 1 ? '../' : depth === -1 ? '/' : '';   /* -1: 404처럼 어느 주소에서나 뜨는 화면 */
    /* 글과 그림을 긁거나 저장하지 못하게 한다. 학교가 써야 하는 자료와 처리방침은 그대로 둔다 */
    if (!/\/school\/|privacy/.test(location.pathname)) {
      document.body.classList.add('no-copy');
      ['contextmenu', 'dragstart', 'copy', 'cut'].forEach(function (n) {
        document.addEventListener(n, function (ev) {
          var t = ev.target; t = t && t.nodeType === 3 ? t.parentElement : t;
          if (t && t.closest && t.closest('input, textarea, select, a[href^="tel:"], a[href^="mailto:"]')) return;
          if (n === 'contextmenu' && t && t.closest && t.closest('a')) return;
          ev.preventDefault();
        });
      });
    }
    var mount = document.getElementById('site-footer');
    if (!mount) return;

    mount.innerHTML =
      '<footer class="site-footer">' +
        '<div class="f-brand">CLAZ | ClassMap HOME</div>' +
        '<div class="f-links"><a href="' + prefix + 'about.html">만든 사람과 근거</a> · ' +
        '<a href="' + prefix + 'privacy.html">개인정보 처리방침</a> · ' +
        '<a href="' + prefix + 'school/index.html">학교용</a></div>' +
        '문의: <a href="mailto:classmap@claz.kr">classmap@claz.kr</a><br>그림은 AI로 제작했습니다.<br>글과 그림을 허락 없이 옮겨 쓰지 말아 주세요. © 주식회사 클래즈' +
      '</footer>';
  }

  /* 완료했을 때 색종이. 휴대폰에서 '동작 줄이기'를 켠 사람에게는 보이지 않는다 */
  window.PEMotion = {
    calm: function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; },
    confetti: function (n) {
      if (this.calm()) return;
      var box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
      var c = ['#D9533B', '#2B4C8C', '#E8A13C', '#34A87C', '#F4B8A8'];
      for (var i = 0; i < n; i++) {
        var s = document.createElement('i');
        s.style.cssText = 'left:' + (Math.random() * 100) + '%;background:' + c[i % 5] + ';animation-delay:' + (Math.random() * 0.3) + 's;animation-duration:' + (1.2 + Math.random() * 0.8) + 's;--x:' + (Math.random() * 120 - 60) + 'px';
        box.appendChild(s);
      }
      document.body.appendChild(box); setTimeout(function () { box.remove(); }, 2600);
    },
    /* 누른 순간의 반응. 한 번 움직이고 클래스를 떼어, 화면을 오가도 다시 움직이지 않는다 */
    play: function (el, name) {
      el.classList.remove('mv-' + name); void el.offsetWidth; el.classList.add('mv-' + name);
    }
  };

  document.addEventListener('animationend', function (e) { if (!e.pseudoElement) e.target.classList.remove('mv-' + e.animationName); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.today-box .today-opt, .scale-btn');
    if (b) PEMotion.play(b, 'press');
  });

  window.HomeNav = { render: renderNav, renderFooter: renderFooter };
})();
