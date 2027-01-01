// 剝剝看的入口：展廳。一次看一台，像站在展台前；上面分類、下面一排縮圖，左右滑或按箭頭換下一台。
// 分類只有兩大類（交通工具、動物）；看「全部」時縮圖也照這兩類分成兩組。加新的一台在 entry.js 的 CATALOG 多加一筆。
import {L, H, HP, getLang, setLang} from './i18n.js';
import {LOGO} from './logo.js';
import {SITE_CREDITS, LINK} from './credits.js';
import {sysMenu, bindSys, ICON2, spring} from './ui.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STR = {
  all: ['全部', 'All'],
  look: ['走近看', 'Take a look'],
  layers: ['層', 'layers'],
  parts: ['個零件', 'parts'],
  more: ['更多', 'More'],
  unofficial: ['非官方作品', 'Unofficial'],
};

let keepCat = 'all'; // 從哪一類走進去的，回展廳時還在那一類

/**
 * 畫出入口頁。cats：分類；items：每一台（{id, cat, no, brand, name, img, layers, parts}）。
 * onOpen(id) 走進那一台；onDwell(id) 在這一台停了一下（先在背後準備它的檔案，按下去就不用等）。回傳 {dispose}。
 */
export function startHome({cats, items, onOpen, onDwell, lastId}) {
  const ac = new AbortController();
  const sig = {signal: ac.signal};
  const app = document.getElementById('app');
  const $ = (s) => app.querySelector(s);
  let dwell = 0;
  const S = {cat: lastId ? keepCat : 'all', i: 0};
  const list = () => (S.cat === 'all' ? items : items.filter((x) => x.cat === S.cat));
  // 上次看的不在這一類（例如直接改網址、從「比大小」走到別頁）就回到全部
  if (lastId && !list().some((x) => x.id === lastId)) S.cat = 'all';
  S.i = Math.max(0, list().findIndex((x) => x.id === lastId));

  app.innerHTML = `
<div class="home">
  <header class="htop">
    <a class="brand" href="#" aria-label="Peelback">${LOGO('')}</a>
    <div class="hright">
      <a class="round" id="hIntro" href="#intro">${ICON2.play}</a>
      ${sysMenu({sound: false, view: false})}
    </div>
  </header>
  <nav class="htabs" id="htabs" role="tablist"><span class="seg-ind"></span>
    ${cats.map((c) => `<button role="tab" data-c="${c.id}"><span></span></button>`).join('')}
  </nav>
  <section class="stage" id="stage">
    <div class="num" aria-hidden="true"><b id="hNum"></b><span id="hTot"></span></div>
    <button class="round nav l" id="hPrev">${ICON2.left}</button>
    <button class="round nav r" id="hNext">${ICON2.right}</button>
    <div class="plinth"></div>
    <div class="hero" id="hHero"></div>
    <div class="hlabel" id="hLabel"></div>
  </section>
  <div class="strip" id="strip"></div>
  <a class="hcred" id="hCred" href="${SITE_CREDITS}" target="_blank" rel="noopener"></a>
</div>`;

  function renderTexts() {
    $('.brand .word span').innerHTML = H('剝剝看');
    for (const b of app.querySelectorAll('#htabs button')) {
      const c = cats.find((x) => x.id === b.dataset.c);
      b.querySelector('span').innerHTML = HP(c.id === 'all' ? STR.all : c.name);
    }
    $('#hCred').innerHTML = `${HP(STR.unofficial)}・<span class="u">${HP(LINK)}</span>`;
    $('#hIntro').setAttribute('aria-label', L('看介紹', 'Watch the intro'));
    $('#hIntro').title = L('看介紹', 'Watch the intro');
    $('#hPrev').setAttribute('aria-label', L('上一個', 'Previous'));
    $('#hNext').setAttribute('aria-label', L('下一個', 'Next'));
    show(0, true);
    renderStrip();
    moveInd();
  }
  const moveInd = () => {
    const g = $('#htabs');
    const on = g.querySelector('button.on');
    const ind = g.querySelector('.seg-ind');
    if (!on) return;
    ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    ind.style.width = on.offsetWidth + 'px';
    ind.style.height = on.offsetHeight + 'px';
    on.scrollIntoView?.({inline: 'nearest', block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth'});
  };
  function renderStrip() {
    const th = (x, i) => `<button class="th${i === S.i ? ' on' : ''}" data-i="${i}" aria-label="No.${x.no} ${L(...x.brand)} ${L(...x.name)}"><span class="no">No.${x.no}</span><img src="${x.img}" alt="" draggable="false"></button>`;
    const L2 = list().map((x, i) => [x, i]);
    // 每一類一組；只看一類時不用再寫一次類別名字（位置留著，換分類時上面的車才不會跳）
    $('#strip').classList.toggle('one', S.cat !== 'all');
    $('#strip').innerHTML = cats
      .map((c) => [c, L2.filter(([x]) => x.cat === c.id)])
      .filter(([, g]) => g.length)
      .map(([c, g]) => `<div class="sgrp"><small>${HP(c.name)}</small><div>${g.map(([x, i]) => th(x, i)).join('')}</div></div>`)
      .join('');
    for (const b of app.querySelectorAll('#strip .th')) b.onclick = () => go(+b.dataset.i - S.i);
    showThumb(true);
  }

  /** 縮圖一排放不下時，把現在這一台捲到中間 */
  const showThumb = (instant) => {
    const box = $('#strip'), on = box.querySelector('.th.on');
    if (on) box.scrollTo({left: on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: instant || REDUCED ? 'auto' : 'smooth'});
  };
  /** 換到第 i 台：舊的往旁邊滑走、新的從另一邊滑進來（彈簧） */
  function show(dir, instant = false) {
    const L2 = list();
    const hero = $('#hHero');
    const lab = $('#hLabel');
    $('#hPrev').hidden = $('#hNext').hidden = L2.length < 2;
    S.i = (S.i + L2.length) % L2.length;
    const x = L2[S.i];
    $('#hNum').textContent = x.no;
    $('#hTot').textContent = '/ ' + String(items.length).padStart(2, '0');
    hero.innerHTML = `<img src="${x.img}" alt="" draggable="false">`;
    lab.innerHTML = `<small>${HP(x.brand)}</small><h1>${HP(x.name)}</h1>
      <p class="meta"><b>${x.layers}</b>${H(L(STR.layers[0], ' ' + STR.layers[1]))}<i></i><b>${x.parts}</b>${H(L((x.unit || STR.parts)[0], ' ' + (x.unit || STR.parts)[1]))}</p>
      <button class="cta" id="hGo">${ICON2.layers}<span>${HP(STR.look)}</span></button>`;
    $('#hGo').onclick = () => onOpen(x.id);
    // 一台一台快速翻過去的不抓；省流量模式不抓
    clearTimeout(dwell);
    if (!navigator.connection?.saveData) dwell = setTimeout(() => onDwell?.(x.id), 900);
    for (const b of app.querySelectorAll('#strip .th')) b.classList.toggle('on', +b.dataset.i === S.i);
    showThumb(instant);
    animIn(hero, lab, dir, instant);
  }
  function animIn(hero, lab, dir, instant) {
    if (REDUCED || instant) return;
    const dx = dir === 0 ? 0 : dir > 0 ? 90 : -90;
    spring(hero, [{transform: `translateX(${dx}px) scale(${dir ? 0.92 : 0.96})`, opacity: 0}, {transform: 'none', opacity: 1}], 620);
    spring(lab, [{transform: 'translateY(14px)', opacity: 0}, {transform: 'none', opacity: 1}], 520, 60);
  }
  const go = (d) => {
    const L2 = list();
    if (L2.length < 2 && d) return;
    S.i += d;
    show(Math.sign(d) || 1);
  };
  function setCat(id) {
    S.cat = keepCat = id;
    S.i = 0;
    for (const b of app.querySelectorAll('#htabs button')) b.setAttribute('aria-pressed', String(b.classList.toggle('on', b.dataset.c === id)));
    moveInd();
    renderStrip();
    show(1);
  }

  for (const b of app.querySelectorAll('#htabs button')) b.onclick = () => b.dataset.c !== S.cat && setCat(b.dataset.c);
  $('#hPrev').onclick = () => go(-1);
  $('#hNext').onclick = () => go(1);
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    // Enter 只在焦點不在按鈕、連結上時才進車（不然在「上一台」或分類上按 Enter 也會進去）
    else if (e.key === 'Enter' && list()[S.i] && !e.target.closest?.('button, a, input')) onOpen(list()[S.i].id);
  }, sig);
  // 左右滑換下一台
  let sx = null;
  $('#stage').addEventListener('pointerdown', (e) => (sx = e.clientX), sig);
  addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const d = e.clientX - sx;
    sx = null;
    if (Math.abs(d) > 50) go(d < 0 ? 1 : -1);
  }, sig);
  $('#hHero').addEventListener('click', () => list()[S.i] && onOpen(list()[S.i].id), sig);
  addEventListener('resize', moveInd, sig);

  bindSys(app, {sig, onLang: renderTexts});
  for (const b of app.querySelectorAll('#htabs button')) b.setAttribute('aria-pressed', String(b.classList.toggle('on', b.dataset.c === S.cat)));
  renderTexts();
  if (!REDUCED) spring(app.querySelector('.home'), [{opacity: 0, transform: 'scale(0.985)'}, {opacity: 1, transform: 'none'}], 520);

  return {
    dispose() {
      clearTimeout(dwell);
      ac.abort();
      app.innerHTML = '';
    },
  };
}
export {getLang, setLang};
