/* 읽을거리 카드 넘기기. 손으로 미는 것은 브라우저가 하고, 여기서는 단추·막대·움직임만 맡는다 */
(function () {
  'use strict';
  var box = document.querySelector('.reel');
  if (!box) return;
  var track = box.querySelector('.reel-track'), S = [].slice.call(track.children), at = -1;
  var bar = document.createElement('div'), nav = document.createElement('div');
  bar.className = 'reel-bar';
  bar.setAttribute('aria-hidden', 'true');
  S.forEach(function () { bar.appendChild(document.createElement('i')); });
  nav.className = 'reel-nav';
  nav.innerHTML = '<button type="button" class="reel-prev" aria-label="이전 장">‹</button><button type="button" class="reel-next"></button>';
  box.appendChild(bar);
  box.appendChild(nav);
  var prev = nav.firstChild, next = nav.lastChild;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function show(i) {
    if (i === at) return;
    at = i;
    S.forEach(function (s, k) { s.classList.toggle('on', k === i); });
    [].forEach.call(bar.children, function (b, k) { b.classList.toggle('on', k <= i); });
    prev.disabled = i === 0;
    next.textContent = i === S.length - 1 ? '자세히 읽기' : '다음';
    var img = S[i + 1] && S[i + 1].querySelector('img');
    if (img) img.loading = 'eager';
  }
  /* 단추로 넘길 때는 바로 표시를 바꾸고, 미끄러지는 동안의 중간 값은 무시한다 */
  var hold = 0;
  function spot() { return Math.max(0, Math.min(S.length - 1, Math.round(track.scrollLeft / track.clientWidth))); }
  function go(i) { clearTimeout(hold); hold = setTimeout(function () { hold = 0; show(spot()); }, 900); show(i); track.scrollTo({ left: i * track.clientWidth, behavior: calm ? 'auto' : 'smooth' }); }
  function more() {
    var h = document.getElementById('more'), d = document.querySelector('.qa');
    if (d) d.open = true;
    if (h) { h.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); }
  }
  track.addEventListener('scroll', function () { if (!hold) show(spot()); }, { passive: true });
  track.addEventListener('pointerdown', function () { clearTimeout(hold); hold = 0; });
  track.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); go(Math.max(0, Math.min(S.length - 1, at + d))); }
  });
  prev.addEventListener('click', function () { go(at - 1); });
  next.addEventListener('click', function () { if (at === S.length - 1) more(); else go(at + 1); });
  box.classList.add('go');
  show(0);
})();
