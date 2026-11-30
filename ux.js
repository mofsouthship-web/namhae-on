/* 앱 느낌 개선: 화면 전환·터치 반응·뒤로 버튼·시트 애니메이션·토스트 */
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const app = document.getElementById('app');
  const TABS = ['#/', '', '#/board', '#/search', '#/fav'];
  const isTab = (h) => TABS.includes(h);
  const stack = [location.hash];

  // ---- 화면 전환 ----
  function play(cls) {
    if (RM) return;
    app.classList.remove('ux-fwd', 'ux-back', 'ux-fade'); void app.offsetWidth; app.classList.add(cls);
    stagger(app.querySelectorAll('.ncard, .fcard, .bigcard, .srow, .bitem, .chk, .szrow'));
  }
  function stagger(list) {
    if (RM) return;
    [...list].slice(0, 14).forEach((el, i) => { el.classList.remove('ux-rise'); void el.offsetWidth; el.style.animationDelay = i * 28 + 'ms'; el.classList.add('ux-rise'); });
  }
  window.addEventListener('hashchange', () => {
    const h = location.hash;
    let dir;
    if (isTab(h)) { dir = 'ux-fade'; stack.length = 0; stack.push(h); }
    else if (stack.length > 1 && stack[stack.length - 2] === h) { dir = 'ux-back'; stack.pop(); }
    else { dir = 'ux-fwd'; stack.push(h); }
    play(dir); backBtn(); tabInd();
  });

  // ---- 상단 뒤로 버튼 ----
  const header = document.querySelector('header');
  const bb = document.createElement('button'); bb.className = 'ux-backbtn'; bb.setAttribute('aria-label', '뒤로'); bb.innerHTML = '‹';
  header.insertBefore(bb, header.firstChild);
  function parentHash() {
    const m = location.hash.match(/^#\/n\/(.+)$/);
    if (m && typeof PARENT !== 'undefined') { const p = PARENT[decodeURIComponent(m[1])]; return p ? '#/n/' + p : '#/'; }
    if (/^#\/board\//.test(location.hash)) return '#/board';
    return '#/';
  }
  function backBtn() { header.classList.toggle('ux-hasback', !isTab(location.hash)); }
  bb.addEventListener('click', () => { if (stack.length > 1) history.back(); else location.hash = parentHash(); });

  // ---- 하단 탭 표시 막대 ----
  const bar = document.getElementById('tabbar'); const ind = document.createElement('i'); ind.className = 'ux-ind'; bar.appendChild(ind);
  function tabInd() {
    requestAnimationFrame(() => { const a = bar.querySelector('a.on'); if (!a) return; ind.style.width = a.offsetWidth * 0.36 + 'px'; ind.style.transform = `translateX(${a.offsetLeft + a.offsetWidth * 0.32}px)`; });
  }
  addEventListener('resize', tabInd);

  // ---- 터치 반응 ----
  document.addEventListener('click', (e) => {
    if (e.target.closest('.mchips button, .stabs button')) setTimeout(() => stagger(document.querySelectorAll('#sbody .srow, #sbody .szrow')), 0);
  }, true);

  // ---- 시트(별표·조문) / 확대 이미지 닫기 애니메이션 + 아래로 끌어 닫기 ----
  function closeSheet(bg) {
    if (bg.classList.contains('ux-out')) return;
    if (RM) { bg.remove(); return; }
    bg.classList.add('ux-out'); setTimeout(() => bg.remove(), 220);
  }
  document.addEventListener('click', (e) => {
    const bg = e.target.closest('.sheetbg');
    if (bg && (e.target === bg || e.target.closest('.sx'))) { e.stopPropagation(); closeSheet(bg); }
  }, true);
  let sy = null, sh = null;
  document.addEventListener('touchstart', (e) => {
    const s = e.target.closest('.sheet'); if (!s) return;
    const body = s.querySelector('.sbody');
    if (e.target.closest('.shead') || !body || body.scrollTop <= 0) { sy = e.touches[0].clientY; sh = s; s.style.transition = 'none'; }
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!sh) return; const d = e.touches[0].clientY - sy;
    if (d > 0) sh.style.transform = `translateY(${d}px)`;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!sh) return; const d = (e.changedTouches[0].clientY - sy), s = sh; sh = null;
    s.style.transition = ''; 
    if (d > 110) { s.style.transform = 'translateY(100%)'; const bg = s.closest('.sheetbg'); bg.classList.add('ux-out'); setTimeout(() => bg.remove(), 220); }
    else s.style.transform = '';
  });

  // ---- 토스트 (alert 대신) ----
  let tw;
  window.toast = function (msg) {
    if (!tw) { tw = document.createElement('div'); tw.className = 'ux-toasts'; document.body.appendChild(tw); }
    const t = document.createElement('div'); t.className = 'ux-toast'; t.textContent = String(msg); tw.appendChild(t);
    setTimeout(() => { t.classList.add('ux-gone'); setTimeout(() => t.remove(), 300); }, 2600);
  };
  window.alert = window.toast;

  backBtn(); tabInd(); setTimeout(() => play('ux-fade'), 30);
})();
