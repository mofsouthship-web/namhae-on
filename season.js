/* 금어기(월별) · 금지체장(어종별) — 수산자원관리법 시행령 별표 1·2 */
(function () {
  let tab = 'ban', month = new Date().getMonth() + 1, sq = '', open = null;
  try { tab = localStorage.getItem('season.tab') || 'ban'; } catch (e) {}
  const now = new Date(), TM = now.getMonth() + 1, TD = now.getDate();
  const md = (m, d) => m * 100 + d;
  const inPer = (p, m, d) => { const a = md(p[0], p[1]), b = md(p[2], p[3]), x = md(m, d); return a <= b ? x >= a && x <= b : x >= a || x <= b; };
  const monthsOf = (p) => { const s = new Set(); let m = p[0]; for (let i = 0; i < 12; i++) { s.add(m); if (m === p[2]) break; m = m % 12 + 1; } return s; };
  const inMonth = (it, m) => it.per.some((p) => monthsOf(p).has(m));
  const today = (it) => inPer(it.per[0], TM, TD);
  const bar = (it) => { const main = monthsOf(it.per[0]), alt = new Set(); it.per.slice(1).forEach((p) => monthsOf(p).forEach((m) => !main.has(m) && alt.add(m)));
    return `<div class="mbar">${Array.from({ length: 12 }, (_, i) => `<i class="${main.has(i + 1) ? 'on' : alt.has(i + 1) ? 'alt' : ''}${i + 1 === month ? ' cur' : ''}">${i + 1}</i>`).join('')}</div>`; };
  const tags = (it) => (it.notice ? '<em class="tg ntc">고시</em>' : '') + (it.area ? '<em class="tg area">지역·해역 한정</em>' : '') + (month === TM && today(it) && !it.notice && !it.area ? '<em class="tg now">오늘 금어기</em>' : '');
  const nl = (s) => esc(s || '').replace(/\n/g, '<br>');
  const norm = (s) => String(s).replace(/\(.*?\)/g, '');
  const pairBan = (N, name) => { for (const g of N.ban) for (const it of g.items) { const a = norm(it.name), b = norm(name); if (a === b || a.startsWith(b) || b.split('·').some((x) => x === a)) return it; } return null; };
  const pairSize = (N, name) => { for (const g of N.size) for (const it of g.items) { const a = norm(it.name), b = norm(name); if (a === b || b.startsWith(a) || a.split('·').some((x) => x === b)) return it; } return null; };

  function banHTML(N) {
    const groups = N.ban.map((g) => ({ g: g.group, items: g.items.filter((it) => month === 0 || inMonth(it, month)) })).filter((x) => x.items.length);
    const cnt = groups.reduce((s, x) => s + x.items.length, 0);
    return `<div class="mchips">${Array.from({ length: 12 }, (_, i) => `<button data-s="m" data-v="${i + 1}" class="${month === i + 1 ? 'on' : ''}${i + 1 === TM ? ' tm' : ''}">${i + 1}월</button>`).join('')}<button data-s="m" data-v="0" class="all${month === 0 ? ' on' : ''}">전체</button></div>
      <div class="shead2">${month ? `<b>${month}월</b> 금어기 <b>${cnt}</b>종${month === TM ? ' <small>(이번 달)</small>' : ''}` : `전체 <b>${cnt}</b>종`}</div>
      ${groups.map((x) => `<h3 class="sgrp">${esc(x.g)} <small>${x.items.length}</small></h3>${x.items.map((it) => `
        <div class="srow"><div class="sline"><b>${esc(it.name)}</b><span class="sper">${esc(it.text)}</span></div>
          <div class="stags">${tags(it)}</div>${bar(it)}${it.note ? `<div class="snote2">${nl(it.note)}</div>` : ''}
          ${(() => { const z = pairSize(N, it.name); return z ? `<div class="spair">금지체장 · ${esc(z.size)}</div>` : ''; })()}</div>`).join('')}`).join('') || '<div class="empty">이 달에는 금어기 어종이 없습니다.</div>'}
      <div class="slegend"><i class="on"></i>금어기 <i class="alt"></i>예외(업종·해역별) 기간 · <em class="tg ntc">고시</em> 매년 고시로 정하는 기간은 해당 고시를 확인</div>
      <div class="lbl">관련법령</div>${lawLink(N.banLaw, 'lawchip')}`;
  }
  function sizeHTML(N) {
    const t = sq.trim();
    const groups = N.size.map((g) => ({ g: g.group, items: g.items.filter((it) => !t || it.name.includes(t)) })).filter((x) => x.items.length);
    return `<input id="sq" class="sq" type="search" placeholder="어종 검색 (예: 감성돔)" value="${esc(sq)}" autocomplete="off">
      <div id="slist">${listSize(N, groups)}</div>
      <h3 class="sgrp">체장 재는 법</h3>${tableHtml({ head: ['구분', '측정 기준'], rows: N.measure })}
      <div class="lbl">관련법령 <small>(별표 2를 누르면 체장 계측 부도까지 볼 수 있습니다)</small></div>${lawLink(N.sizeLaw, 'lawchip')}`;
  }
  function listSize(N, groups) {
    return groups.map((x) => `<h3 class="sgrp">${esc(x.g)} <small>${x.items.length}</small></h3><div class="stbl">${x.items.map((it) => {
      const b = pairBan(N, it.name), k = it.name;
      return `<button class="szrow${open === k ? ' open' : ''}" data-s="o" data-v="${esc(k)}"><span class="szn">${esc(it.name)}</span><span class="szv">${esc(it.size)}</span>
        ${it.note ? `<span class="snote2">${nl(it.note)}</span>` : ''}
        ${open === k ? `<span class="spair">${b ? `금어기 · ${esc(b.text)}${b.note ? `<br><small>${nl(b.note)}</small>` : ''}` : '금어기 규정 없음 (별표 1에 없는 어종)'}</span>` : ''}</button>`; }).join('')}</div>`).join('') || '<div class="empty">찾는 어종이 금지체장 목록에 없습니다.</div>';
  }

  window.viewSeason = function (N) {
    CUR = N.id;
    const paintS = () => { const b = document.getElementById('sbody'); if (b) b.innerHTML = tab === 'ban' ? banHTML(N) : sizeHTML(N); bind(); };
    const bind = () => { const i = document.getElementById('sq'); if (i) i.oninput = (e) => { sq = e.target.value; const t = sq.trim(); document.getElementById('slist').innerHTML = listSize(N, N.size.map((g) => ({ g: g.group, items: g.items.filter((it) => !t || it.name.includes(t)) })).filter((x) => x.items.length)); }; };
    $('#app').innerHTML = `${crumbs(N.id, false)}
      <article class="detail"><h2>${esc(N.title)}</h2>${starBtn(N.id)}<p class="sver">${esc(N.ver)}</p></article>
      <div class="stabs"><button data-s="t" data-v="ban" class="${tab === 'ban' ? 'on' : ''}">금어기 (월별)</button><button data-s="t" data-v="size" class="${tab === 'size' ? 'on' : ''}">금지체장 (어종별)</button></div>
      <div id="sbody"></div>`;
    paintS();
    window.__seasonPaint = paintS;
    scrollTo(0, 0);
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]'); if (!b || !window.__seasonPaint) return;
    if (b.dataset.s === 't') { tab = b.dataset.v; try { localStorage.setItem('season.tab', tab); } catch (x) {} document.querySelectorAll('.stabs button').forEach((x) => x.classList.toggle('on', x.dataset.v === tab)); }
    else if (b.dataset.s === 'm') month = Number(b.dataset.v);
    else if (b.dataset.s === 'o') { open = open === b.dataset.v ? null : b.dataset.v; const y = scrollY; window.__seasonPaint(); scrollTo(0, y); return; }
    const y = scrollY; window.__seasonPaint(); scrollTo(0, y);
  });
  if (/^#\/n\/season/.test(location.hash) && typeof route === 'function' && typeof DATA !== 'undefined' && DATA) route();   // season.js가 app.js보다 늦게 로드된 경우
})();
