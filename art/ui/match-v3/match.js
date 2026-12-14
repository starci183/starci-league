// Match screen v3 visualize: one 1920x1080 frame per state (?s=main|answer|resolve|draw|pick) + numbered legend.
const R = '../../../', CA = R + 'cocos/assets/resources/art/cards/', KIT = '../deck/kit/', ROLE = R + 'cocos/assets/resources/skin/roles/';
// card backs in the card-frame silhouette and size (owner 2026-12-10 "khung bài phải cùng size với bộ bài")
// owner 2026-12-10 "lá bài hơi dài? chỉ cần lá bài và tên, không cần mô tả": SHORT cards (deck/kit/short, text box sliced out)
// owner pick 2026-12-10: card design A (deck/kit/short-a) on board 5
const HAVE = () => true; // full card A set cut (deck/kit/short-a: attack spell item skill-q/e/r back-deck back-skill)
const AF = n => KIT + 'short-a/' + (HAVE(n) ? n : { item: 'spell', 'skill-e': 'skill-q', 'skill-r': 'skill-q', 'back-skill': '../short/back-skill' }[n]) + '.png';
// owner 2026-12-10 "bộ bài cùng 1 kiểu úp, đằng sau lá bài chiêu/đánh/rút như nhau": ONE card back for every pile
const BACK = AF('back-deck'), BACKS = BACK, BACK_RATIO = 495 / 324;
const S = new URLSearchParams(location.search).get('s') || 'main';
const IC = new URLSearchParams(location.search).get('ic') || 'A'; // status icon set v3 A/B/C (owner 2026-12-10 "vẽ đẹp hơn")
const STI = n => IC ? `${'../../../'}art/status-icons/v3/${IC}-${n}.png` : `${'../../../'}cocos/assets/resources/status/${n}.png`;
const sc = document.getElementById('sc');
{ const bg = new URLSearchParams(location.search).get('bg') || '5'; if (bg !== '0') sc.style.background = `#0b0f1e url(boards/board-${bg}.jpg) 0 0/1920px 1080px no-repeat`; } // 5 board options (owner 2026-12-10)
const h = (tag, cls, css, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; };
const add = (el, p = sc) => (p.appendChild(el), el);

// ---------- card faces (the locked one-frame family, art/ui/deck/kit) ----------
const ONE = { w: 324, h: 495, wx0: 17, wx1: 306, wy0: 83, wb: 416, nm: [428, 474], nx: [68, 256], mana: [37, 418], por: [283, 418, 27], cy: 40 };
const DECK = { w: 324, h: 495, wx0: 17, wx1: 306, wy0: 83, wb: 416, nm: [428, 474], nx: [34, 290], cy: 40 };
const DK = { attack: 'attack', spell: 'spell', 'spell-quick': 'spell', item: 'item' };
function card(c, W = 150) {
  const sk = c.f.startsWith('skill'), g = sk ? ONE : DECK, s = W / g.w, P = v => v * s, k = W / 200;
  const d = h('div', 'card', `width:${W}px;height:${P(g.h)}px`);
  const box = (x0, y0, x1, y1) => `left:${P(x0)}px;top:${P(y0)}px;width:${P(x1 - x0)}px;height:${P(y1 - y0)}px`;
  let x = `<img class="art" src="${c.art}" style="${box(g.wx0 - 4, g.wy0 - 20, g.wx1 + 4, g.wb + 20)}">`;
  const [px, py, pr] = g.por || [g.wx1, 0, 0];
  if (sk) x += `<img class="art" src="${R}art/${c.hero}/final/portrait.jpg" style="${box(px - pr - 3, py - pr - 3, px + pr + 3, py + pr + 3)};border-radius:50%;object-position:50% 22%">`;
  x += `<img src="${AF(sk ? c.f : DK[c.f])}" style="left:0;top:0;width:${W}px;height:${P(g.h)}px">`;
  x += `<div class="t cnm" style="${box(g.nx[0], g.nm[0], g.nx[1], g.nm[1])};font-size:${15 * k}px">${c.name}</div>`;
  if (sk) { const [mx, my] = g.mana; x += `<div class="t" style="${box(mx - 26, my - 26, mx + 26, my + 26)};font-family:Spectral;font-weight:700;font-size:${15 * k}px;color:#cfe0ff;text-shadow:0 0 8px rgba(80,140,255,.9),0 1px 2px #000">${c.mana}</div>`; }
  if (c.quick) { const D = 66 * W / 518; x += `<img src="${KIT}kinds/quick-medal.png" style="left:${P(g.w / 2) + 36 * k - D / 2}px;top:${P(g.cy) + 3 * k - D / 2}px;width:${D}px;height:${D}px">`; }
  if (c.temp) x += `<div class="tmp">Tạm</div>`;
  d.innerHTML = x; return d;
}
const C = {
  attack: { f: 'attack', art: CA + 'basic-attack.png', name: 'Đánh Thường', type: 'Đòn đánh', kc: '#f0a39a', fx: 'Đánh bằng Công của tướng' },
  lirienQ: { f: 'skill-q', hero: 'lirien', art: R + 'art/lirien/final/q-shard-bolt.png', name: 'Mũi Pha Lê', type: 'Chiêu Q · Lirien', kc: '#8fb8ff', fx: 'Bắn mũi pha lê vào 1 tướng địch', mana: 25 },
  barrier: { f: 'spell-quick', art: CA + 'barrier.png', name: 'Lá Chắn', type: 'Phép Nhanh', kc: '#ffe06a', fx: 'Khiên 80 + 10% máu tối đa', quick: 1 },
  aurelleE: { f: 'skill-e', hero: 'aurelle', art: R + 'art/aurelle/final/e-lucent-orb.png', name: 'Cầu Quang Minh', type: 'Chiêu E · Aurelle', kc: '#c9a2ff', fx: 'Sát thương phép lên 1 địch', mana: 25 },
  sword: { f: 'item', art: CA + 'long-sword.png', name: 'Kiếm Dài', type: 'Mảnh ghép', kc: '#f0b880', fx: '+15 Công · ghép 2 mảnh' },
  solQ: { f: 'skill-q', hero: 'solenne', art: R + 'art/solenne/final/q-sunrise-bash.png', name: 'Đập Bình Minh', type: 'Chiêu Q Nhanh · Solenne', kc: '#ffe06a', fx: 'Choáng kẻ đối diện 1 lượt', mana: 25, quick: 1 },
  frenzy: { f: 'spell', art: CA + 'frenzy.png', name: 'Cuồng Nộ', type: 'Phép Thường', kc: '#8fe39f', fx: '+30% sát thương lượt này' },
  lirienTmp: { f: 'skill-e', hero: 'lirien', art: R + 'art/lirien/final/e-crystal-ward.png', name: 'Khiên Pha Lê', type: 'Chiêu E Nhanh · Lirien', kc: '#ffe06a', fx: 'Chặn 1 chiêu nhắm đồng minh · 70%', mana: 0, quick: 1, temp: 1 },
  pyrraQ: { f: 'skill-q', hero: 'pyrra', art: R + 'art/pyrra/final/q-drum-shell.png', name: 'Pháo Ngông', type: 'Chiêu Q · Pyrra', kc: '#8fb8ff', fx: '', mana: 30 },
  noctQ: { f: 'skill-q', hero: 'noctua', art: R + 'art/noctua/final/q-needle-thrust.png', name: 'Mũi Kim', type: 'Chiêu Q Nhanh · Noctua', kc: '#ffe06a', fx: '', mana: 20, quick: 1 },
  solE: { f: 'skill-e', hero: 'solenne', art: R + 'art/solenne/final/e-dawn-riposte.png', name: 'Phản Đòn', type: 'Chiêu E Nhanh · Solenne', kc: '#ffe06a', fx: 'Phản lại một phần sát thương', mana: 30, quick: 1 },
  solR: { f: 'skill-r', hero: 'solenne', art: R + 'art/solenne/final/r-daybreak.png', name: 'Rạng Đông', type: 'Chiêu R · Solenne', kc: '#ff9a9a', fx: 'Sát thương phép lên mọi địch', mana: 60 },
};

// ---------- frame: top bar ----------
const PH = { draw: 0, pick: 0, demo: 0, main: 2, answer: 2, resolve: 2, target: 2, chain: 2, c4: 2, c1: 2, bld: 2 }[S];
function topBar() {
  const t = add(h('div', 'top'));
  t.innerHTML = `<div class="who"><img src="${R}art/velvette/final/portrait.jpg"><div><b>Bot · 6 mạng</b><div class="dots">${'<i></i>'.repeat(6)}<i class="off"></i></div></div></div>
  <div class="ehand">${`<img src="${BACK}">`.repeat(5)}<span>5 lá</span></div><div class="sp"></div>
  <div class="round"><div>Vòng 22<small>${S === 'answer' || S === 'resolve' || S === 'c4' ? 'Lượt của Bot' : 'Lượt của bạn'}</small></div></div>
  <div class="ph">${['1 Rút bài', '2 Chuẩn bị', '3 Chính', '4 Kết thúc'].map((p, i) => `<b class="${i === PH ? 'on' : i < PH ? 'done' : ''}"><span>${p}</span></b>`).join('')}</div>
  <div class="sp"></div><div class="icb" title="Nhật ký">☰</div><div class="icb">?</div>`;
}

// ---------- board ----------
const LX = i => 370 + i * 222, EY = 168, UY = 474;
const EN = [
  { id: 'pyrra', name: 'Pyrra', role: 'marksman', hp: [245, 340] },
  { id: 'borvik', name: 'Borvik', role: 'tank', hp: [500, 500], sh: 60 },
  { id: 'noctua', name: 'Noctua', role: 'fighter', hp: [310, 440] },
  { id: 'velvette', name: 'Velvette', role: 'support', hp: [360, 360] },
];
const US = [
  { id: 'lirien', name: 'Lirien', role: 'mage', hp: [330, 330] },
  { id: 'solenne', name: 'Solenne', role: 'tank', hp: [380, 500] },
  { id: 'valbrand', name: 'Valbrand', role: 'fighter', hp: [212, 450] },
  { id: 'aurelle', name: 'Aurelle', role: 'mage', hp: [320, 320] },
];
const HC = new URLSearchParams(location.search).get('hc'); // hero board card redesign a/b/c (owner 2026-12-10 "thiết kế lại thẻ tướng")
function heroHC(l, u, side) { // frame + holes measured by hero-card/cut.py into hero-card/layout.js
  const L = (window.HCL || {})[HC + '-' + side]; if (!L) return false;
  const s = Math.min(205 / L.w, 290 / L.h), W = L.w * s, H = L.h * s, ox = (205 - W) / 2, oy = 290 - H, r = o => o && { x: ox + o.x * s, y: oy + o.y * s, w: o.w * s, h: o.h * s };
  const w = r(L.win), hp = r(L.hp), so = r(L.sock), nmY = L.nm != null ? oy + L.nm * s : (hp ? hp.y - 20 : H - 40);
  const pct = 100 * u.hp[0] / u.hp[1];
  l.innerHTML = `<div class="zone"></div><div class="hero hc2">
   <div class="art" style="left:${ox}px;top:${oy}px;width:${W}px;height:${H}px;border-radius:0;clip-path:${L.win.poly}"><img src="${R}art/${u.id}/final/card.jpg" style="position:absolute;left:${w.x - ox}px;top:${w.y - oy}px;width:${w.w}px;height:${w.h}px;object-fit:cover;object-position:50% 16%"></div>
   <img class="fr" src="hero-card/${HC}-${side}.png" style="left:${ox}px;top:${oy}px;width:${W}px;height:${H}px">
   ${so ? `<img class="role" src="${ROLE}${u.role}.png" style="left:${so.x - 3}px;top:${so.y - 3}px;width:${so.w + 6}px;height:${so.h + 6}px">` : `<img class="role" src="${ROLE}${u.role}.png">`}
   <div class="nm" style="top:${nmY - 18}px">${u.name}</div>
   ${hp ? `<div class="hp ${side}" style="left:${hp.x}px;top:${hp.y}px;width:${hp.w}px;height:${hp.h}px;right:auto;border:0;background:#14081c;border-radius:${hp.h / 2}px"><i style="width:${pct}%"></i>${u.sh ? `<em style="left:${pct - 12}%;width:12%"></em>` : ''}<span style="line-height:${hp.h}px;font-size:${Math.min(15, hp.h - 2)}px">${u.hp[0]} / ${u.hp[1]}${u.sh ? ' · khiên ' + u.sh : ''}</span></div>` : ''}</div>`;
  return true;
}
function hero(u, x, y, side, opt = {}) {
  const l = add(h('div', 'lane ' + (opt.cls || ''), `left:${x}px;top:${y}px`));
  if (HC && heroHC(l, u, side)) { if (opt.tag) add(h('div', 'tg ' + opt.tag[0], 'top:-30px', opt.tag[1]), l); return l; }
  l.innerHTML = `<div class="zone"></div><div class="hero">
   <img class="art" src="${R}art/${u.id}/final/card.jpg"><div class="shade"></div>
   <img class="fr" src="kit5/slots/hero-${side}.png">
   <img class="role" src="${ROLE}${u.role}.png"><div class="nm">${u.name}</div>
   <div class="hp ${side}"><i style="width:${100 * u.hp[0] / u.hp[1]}%"></i>${u.sh ? `<em style="left:${100 * u.hp[0] / u.hp[1] - 12}%;width:12%"></em>` : ''}<span>${u.hp[0]} / ${u.hp[1]}${u.sh ? ' · khiên ' + u.sh : ''}</span></div></div>`;
  if (opt.tag) add(h('div', 'tg ' + opt.tag[0], 'top:-30px', opt.tag[1]), l);
  return l;
}
function locked(x, y, txt) { const l = add(h('div', 'lane', `left:${x}px;top:${y}px`)); l.innerHTML = `<img class="lockimg" src="kit5/slots/locked.png"><div class="lock">Mở vòng 30</div>`; }
function board(o = {}) {
  EN.forEach((u, i) => hero(u, LX(i), EY, 'en', (o.en || {})[i] || {}));
  US.forEach((u, i) => hero(u, LX(i), UY, 'us', (o.us || {})[i] || {}));
  locked(LX(4), EY); locked(LX(4), UY);
  // lane numbers on the centre line
}
function piles(o = {}) {
  const P = (x, y, w, inner, lb, cls = '') => { const p = add(h('div', 'pile ' + cls, `left:${x}px;top:${y}px;width:${w}px;height:${w * BACK_RATIO}px`)); p.innerHTML = `<div class="ped"></div>` + inner + `<div class="lb">${lb}</div>`; return p; };
  P(50, 176, 84, `<img src="${BACK}"><div class="cn">29</div>`, 'Bộ bài');
  P(160, 176, 84, '', 'Mộ<small>6 lá</small>').prepend(card({ f: 'spell', art: CA + 'blood-moon.png', name: 'Trăng Máu', type: 'Phép Thường', kc: '#8fe39f' }, 84));
  add(h('div', 'abs', 'left:270px;top:200px;font-family:Spectral;font-weight:700;font-size:16px;color:#ffb0a6;line-height:1.2', 'Mana Bot<br>120 / 200'));
  P(28, 470, 84, `<img src="${BACK}"><div class="cn">31</div>`, 'Bộ bài<small>1 lá mỗi lượt</small>', o.glowDeck ? 'glowpile' : '');
  P(124, 470, 84, `<img src="${BACKS}">`, 'Chiêu<small>1 lá mỗi lượt</small>', o.glowSkill ? 'glowpile' : '');
  P(220, 470, 84, '', 'Mộ<small>4 lá</small>').prepend(card({ f: 'spell', art: CA + 'ignite.png', name: 'Thiêu Đốt', type: 'Phép Thường', kc: '#8fe39f' }, 84));
  const m = add(h('div', 'mana')); // owner 2026-12-10 "mana đội như kiểu liquid đầy dần tới 200": the orb glass fills with liquid to mana/200
  const lv = 90 / 200, top = 149 - lv * 128;
  m.innerHTML = `<div class="orb"><div class="glass" data-top="${top - 21}"><div class="slosh back"></div><div class="slosh front"></div>${'<img class="bub">'.repeat(6)}</div><span>90</span><em>/ 200</em></div><div class="t">Mana đội<br>90 / 200<small>+5 mỗi lượt</small></div>`;
  // our lives (owner 2026-12-10 "thế mình còn bao nhiêu mạng đâu có?")
  add(h('div', 'me', '', `<img src="${R}art/solenne/final/portrait.jpg"><b>Bạn · 7 mạng</b><div class="dots">${'<i></i>'.repeat(7)}</div>`));
}
function hand(list, o = {}) {
  const hd = add(h('div', 'hand')), n = list.length, W = 140, span = 1190 - 0;
  list.forEach((c, i) => {
    const step = Math.min(168, (span - W) / Math.max(1, n - 1)), x = (span - (W + step * (n - 1))) / 2 + i * step;
    const rot = (i - (n - 1) / 2) * 2.2, dy = Math.abs(i - (n - 1) / 2) ** 2 * 3.5;
    const st = (o.state || [])[i] || '';
    const w = add(h('div', 'hc ' + st, `left:${x}px;transform:rotate(${st === 'sel' ? 0 : rot}deg) translateY(${st === 'sel' ? -40 : dy}px);z-index:${st === 'sel' ? 50 : i}`), hd);
    w.appendChild(card(c, W)); if (st === 'play' || st === 'sel') add(h('div', 'shine'), w);
    if (st === 'dim') w.style.filter = 'brightness(.38) saturate(.5)';
  });
  add(h('div', 'handinfo', '', o.info ?? '<b>Tay 6/6</b> · lá Tạm không tính'));
}

// ---------- right column ----------
function col(chain, status, act) {
  const c = add(h('div', 'col'));
  const ch = add(h('div', 'chain'), c);
  ch.innerHTML = `<div class="ch-h">Chuỗi · ${chain.length} lá<small>${chain.length ? 'mới nhất ở trên, giải từ trên xuống' : ''}</small></div>`;
  if (!chain.length) ch.innerHTML += `<div class="empty">Chuỗi trống.<br>Lá đầu tiên được dùng sẽ mở chuỗi;<br>đối thủ được trả lời bằng lá Nhanh.</div>`;
  chain.slice().reverse().forEach(l => {
    const e = add(h('div', 'lk ' + l.side + ' ' + (l.st || '')), ch);
    e.innerHTML = `<div class="no">${l.n}</div><div class="mini"></div><div class="tx"><b>${l.name}</b>${l.who}<br><i>${l.to}</i></div>${l.badge ? `<div class="st" style="${l.badge[1]}">${l.badge[0]}</div>` : ''}`;
    e.querySelector('.mini').appendChild(card(l.card, 58));
  });
  if (status) add(h('div', 'status ' + status[0], '', status[1]), ch);
  const a = add(h('div', 'act'), c); a.innerHTML = act; return c;
}

// ---------- arrows ----------
function arrows(list) {
  const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080);
  let x = `<defs>${['r', 'b', 'g'].map(k => `<marker id="m${k}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${{ r: '#ff6b5c', b: '#5fa8ff', g: '#e8be60' }[k]}"/></marker>`).join('')}</defs>`;
  list.forEach(a => {
    const col = { r: '#ff6b5c', b: '#5fa8ff', g: '#e8be60' }[a.c];
    const mx = (a.x1 + a.x2) / 2 + (a.bend || 0), my = (a.y1 + a.y2) / 2;
    x += `<path d="M${a.x1} ${a.y1} Q${mx} ${my} ${a.x2} ${a.y2}" stroke="${col}" stroke-width="6" fill="none" stroke-dasharray="${a.dash || '0'}" marker-end="url(#m${a.c})" style="filter:drop-shadow(0 0 6px ${col})"/>`;
    if (a.n) x += `<circle cx="${(a.x1 + 2 * mx + a.x2) / 4}" cy="${(a.y1 + 2 * my + a.y2) / 4}" r="17" fill="${a.c === 'r' ? '#e0574a' : '#2f7fe0'}" stroke="#fff" stroke-width="3"/><text x="${(a.x1 + 2 * mx + a.x2) / 4}" y="${(a.y1 + 2 * my + a.y2) / 4 + 7}" text-anchor="middle" font-family="Saira Condensed" font-weight="800" font-size="20" fill="#fff">${a.n}</text>`;
  });
  svg.innerHTML = x;
}
const CX = i => LX(i) + 102;
const N = (n, x, y) => add(h('div', 'n', `left:${x}px;top:${y}px`, n));
function legend(title, sub, items) {
  const lg = document.getElementById('lg');
  lg.innerHTML = `<h1>${title}</h1><div class="sub">${sub}</div>` + items.map((it, i) => `<div class="it"><div class="n">${i + 1}</div><div><h4>${it[0]}</h4><p>${it[1]}</p></div></div>`).join('');
}

// ================= states =================
topBar(); piles({ glowDeck: S === 'draw', glowSkill: S === 'draw' });
const HAND = [C.attack, C.lirienQ, C.barrier, C.aurelleE, C.sword, C.solQ, C.lirienTmp];

if (S === 'main') {
  board();
  hand(HAND, { state: ['play', 'play', 'play', 'play', 'play', 'play', 'play'], info: '<b>Tay 6/6</b> · lá Tạm không tính · <span style="color:var(--teal)">lá sáng xanh dùng được ngay</span>' });
  col([], ['m', 'Bước Chính của bạn: dùng lá, đánh, đeo đồ.'],
    `<div class="row"><div class="btn"><span>Kết thúc lượt</span></div></div><div class="sbtn off"><span>Chưa chọn lá nào</span></div><div class="hint">Chạm lá trên tay, rồi chạm tướng để nhắm.<br>Kéo lá lên sân cũng được.</div>`);
  add(h('div', 'banner', '', '<b style="font-family:Spectral;font-weight:700;color:var(--gold)">Lượt của bạn</b> · +5 mana · Lirien nhận 1 lá Tạm'));
  N(1, 56, 14); N(2, 1475, 62); N(3, 330, 300); N(4, 0, 470); N(5, 0, 690); N(6, 300, 840); N(7, 1480, 96); N(8, 1480, 790);
  legend('Màn trận · Bước Chính · kiểu Vàng & thạch anh tím', 'Bàn Rừng pha lê, lá mẫu A. Mọi thành phần trên bàn cùng một họ: khung vàng có cánh, ngọc thạch anh tím, nền nhung tím.', [
    ['Thanh trên của đối thủ', 'Ảnh, tên, số mạng bằng tim hồng ngọc (tim tối là mạng đã mất), số lá trên tay đối thủ là các lá úp.'],
    ['Vòng và 4 bước', '1 Rút bài · 2 Chuẩn bị · 3 Chính · 4 Kết thúc. Bước đang chạy sáng vàng, bước đã qua viền vàng. Dòng nhỏ ghi lượt của ai.'],
    ['Sân 5 đường', 'Hàng trên địch (khung ngọc đỏ), hàng dưới mình (khung ngọc lam). Thanh máu có khiên sọc xanh, biểu tượng vai trò góc trái. Đường chưa mở ghi vòng mở.'],
    ['Ba chồng bài của mình', '<em>Bộ bài</em> (rút 1 lá: phép hoặc mảnh ghép) · <em>Chiêu</em> (rút 1 lá: 50% chiêu, 50% Đánh thường) · <em>Mộ</em>. Mặt sau lá cùng khung, cùng cỡ với lá. Hai chồng rút là hai lựa chọn của bước Rút bài.'],
    ['Mana đội + bảng của mình', 'Quả cầu thạch anh trong lồng vàng, số ở giữa, +5 mỗi lượt. Góc dưới trái là bảng <em>Bạn</em>: avatar của mình và số mạng bằng tim, đối xứng với bảng Bot ở trên.'],
    ['Tay bài', 'Khung lá mới. Lá dùng được sáng viền xanh, lá Nhanh có tia sét, lá Tạm có nhãn cam. Dòng trên: Tay 6/6, lá Tạm không tính.'],
    ['Chuỗi luôn hiện', 'Không bao giờ là cửa sổ che sân. Trống thì ghi luật một dòng; có lá thì xếp mới nhất ở trên.'],
    ['Một chỗ cho nút', 'Nút vàng lớn nói việc tiếp theo (Kết thúc lượt). Nút phụ ở dưới. Nhật ký thu vào nút ☰ trên thanh trên để sân rộng hơn.'],
  ]);
}

if (S === 'answer') {
  board({ en: { 0: { cls: 'glow-g', tag: ['r', 'Đang dùng'] } }, us: { 0: { cls: 'glow-t' }, 1: { cls: 'glow-g', tag: ['g', 'Mục tiêu · Lá Chắn'] }, 2: { cls: 'glow-t' }, 3: { cls: 'glow-t' } } });
  arrows([{ x1: CX(0), y1: EY + 200, x2: CX(1) - 10, y2: UY + 40, c: 'r', n: 1, bend: -40 }]);
  add(h('div', 'banner', '', `<b class="r">Bot</b> dùng <b class="r">Pháo Ngông</b> nhắm <b>Solenne</b> · <b class="tl">Bạn trả lời?</b>`));
  hand(HAND, { state: ['dim', 'dim', 'sel', 'dim', 'dim', 'play', 'play'], info: '<b>Chỉ lá Nhanh dùng được</b> · lá khác tối đi' });
  col([{ n: 1, side: 'en', card: C.pyrraQ, name: 'Pháo Ngông', who: 'Pyrra (Bot)', to: '→ Solenne · 30 mana' }],
    ['t', 'Tới lượt bạn trả lời. Bạn đã chọn <b>Lá Chắn</b> và nhắm <b>Solenne</b>.'],
    `<div class="row"><div class="timer"><b>8</b></div><div class="btn teal"><span>Dùng Lá Chắn</span></div></div><div class="sbtn"><span>Bỏ qua</span></div><div class="sbtn"><span>Huỷ lá đã chọn</span></div>`);
  N(1, 360, 104); N(2, 600, 360); N(3, 560, 520); N(4, 630, 740); N(5, 1480, 96); N(6, 1480, 790);
  legend('Chuỗi · Tới lượt mình trả lời', 'Đối thủ vừa dùng chiêu. Sân không bị che: mình thấy ai đang đánh ai, chọn lá Nhanh, chạm tướng để nhắm, rồi bấm Dùng.', [
    ['Dải báo trên vạch giữa', 'Một dòng nói chuyện gì vừa xảy ra: ai dùng lá gì, nhắm ai, và câu hỏi "Bạn trả lời?". Tắt khi chuỗi giải xong.'],
    ['Mũi tên chuỗi', 'Mũi tên đỏ số 1 đi từ Pyrra (viền vàng, nhãn "Đang dùng") tới Solenne. Mỗi mắt chuỗi có số và mũi tên riêng, màu theo phe.'],
    ['Nhắm bằng cách chạm tướng', 'Lá đã chọn làm tướng hợp lệ sáng xanh. Tướng được chạm viền vàng, nhãn "Mục tiêu · Lá Chắn". Không có danh sách mục tiêu bên cạnh.'],
    ['Tay chỉ sáng lá Nhanh', 'Lá đang chọn nhô lên viền vàng. Lá Nhanh khác sáng xanh, lá thường tối hẳn. Dòng trên tay: "Chỉ lá Nhanh dùng được".'],
    ['Mắt chuỗi', 'Mỗi mắt là một hàng: số, lá thu nhỏ đúng khung, tên lá, ai dùng, nhắm ai. Viền trái đỏ là địch, lam là mình.'],
    ['Đồng hồ + Dùng', 'Vòng đếm 10 giây, hết giờ tự Bỏ qua. Nút xanh "Dùng Lá Chắn" chỉ bật khi đã nhắm. Bỏ qua và Huỷ là nút phụ.'],
  ]);
}

if (S === 'resolve') {
  board({ en: { 2: { cls: 'glow-g' } }, us: { 1: { cls: 'glow-g', tag: ['g', 'Khiên 130'] } } });
  arrows([{ x1: CX(0), y1: EY + 200, x2: CX(1) - 30, y2: UY + 50, c: 'r', n: 1, bend: -50, dash: '14 10' }, { x1: CX(2), y1: EY + 210, x2: CX(1) + 30, y2: UY + 50, c: 'r', n: 3, bend: 40, dash: '14 10' }]);
  add(h('div', 'banner', '', `<b class="g">Đang giải chuỗi</b> · lá 2: <b>Lá Chắn</b> cho Solenne khiên 130 · <span style="color:var(--muted)">còn lá 1</span>`));
  add(h('div', 'toast', `left:${CX(1) - 70}px;top:${UY + 120}px;border-color:#9cd0ff;color:#cfe6ff;font-family:Spectral;font-weight:700;font-size:26px`, '+130 khiên'));
  hand(HAND.filter(c => c !== C.barrier), { state: ['dim', 'dim', 'dim', 'dim', 'dim', 'dim'], info: '<b>Đang giải chuỗi</b> · chưa dùng lá được' });
  col([
    { n: 1, side: 'en', card: C.pyrraQ, name: 'Pháo Ngông', who: 'Pyrra (Bot)', to: '→ Solenne', badge: ['chờ', 'background:#2a3049;color:#c9c6bc'] },
    { n: 2, side: 'us', card: C.barrier, name: 'Lá Chắn', who: 'Bạn', to: '→ Solenne', st: 'res', badge: ['đang giải', 'background:#e8be60;color:#1a1204'] },
    { n: 3, side: 'en', card: C.noctQ, name: 'Mũi Kim', who: 'Noctua (Bot)', to: '→ Solenne · 52 sát thương', st: 'done', badge: ['xong', 'background:#2a3049;color:#c9c6bc'] },
  ], ['g', 'Hai bên đã bỏ qua. Chuỗi giải từ trên xuống: 3 xong, đang giải 2, còn 1.'],
    `<div class="row"><div class="btn ghost"><span>Đang giải chuỗi…</span></div></div><div class="hint">Không bấm được gì khi chuỗi đang giải.<br>Mỗi mắt dừng 0,8 giây để kịp nhìn hiệu ứng.</div>`);
  N(1, 1480, 96); N(2, 1480, 300); N(3, 360, 104); N(4, 520, 640); N(5, 1480, 790);
  legend('Chuỗi · Đang giải', 'Cả hai đã bỏ qua liên tiếp: chuỗi giải từ lá vào sau cùng. Mắt đang giải sáng vàng, mắt xong mờ đi, mắt chờ giữ nguyên.', [
    ['Ba trạng thái mắt chuỗi', '<em>đang giải</em> viền vàng sáng, <em>xong</em> mờ, <em>chờ</em> bình thường. Nhãn nhỏ góc phải ghi rõ.'],
    ['Thứ tự trên xuống', 'Mắt mới nhất ở trên cùng và giải trước, giống chồng lá Yu-Gi-Oh. Tiêu đề nhắc "giải từ trên xuống".'],
    ['Dải báo đổi nội dung', 'Mỗi mắt giải xong, dải trên vạch giữa đọc kết quả ("Lá Chắn cho Solenne khiên 130") và còn bao nhiêu mắt.'],
    ['Số nổi trên tướng', 'Kết quả hiện ngay trên tướng bị ảnh hưởng (khiên, máu, choáng), dùng bộ số sát thương đã có. Mũi tên các mắt còn lại chuyển nét đứt.'],
    ['Nút bị khoá', 'Nút lớn thành "Đang giải chuỗi…" màu xám, tay bài tối. Không ai thao tác được cho tới khi chuỗi xong.'],
  ]);
}

if (S === 'draw') {
  board();
  hand(HAND.slice(0, 5), { state: ['dim', 'dim', 'dim', 'dim', 'dim'], info: '<b>Tay 5/6</b>' });
  add(h('div', 'veil'));
  const BW = 170, BH = BW * BACK_RATIO;
  const D1 = add(h('div', 'dchoice', 'left:370px;top:226px'));
  D1.innerHTML = `<h3>Rút từ Bộ bài</h3><p>1 lá: phép hoặc mảnh ghép</p><div class="fan"></div><div class="odds"><b style="color:#cfe0ff;border-color:#5fa8ff">còn 31 lá</b></div>`;
  add(h('img', '', `position:absolute;left:${220 - BW / 2}px;top:-6px;width:${BW}px;height:${BH}px;filter:drop-shadow(0 10px 18px rgba(0,0,0,.7))`), D1.querySelector('.fan')).src = BACK;
  const D2 = add(h('div', 'dchoice dsel', 'left:950px;top:226px'));
  D2.innerHTML = `<h3>Rút Chiêu</h3><p>1 lá cho 1 tướng của bạn</p><div class="fan"></div><div class="odds"><b style="color:#d4b0ff;border-color:#a070ff">Chiêu 50%</b><b style="color:#f0a39a;border-color:#e0574a">Đánh thường 50%</b></div>`;
  add(h('img', '', `position:absolute;left:${220 - BW / 2}px;top:-6px;width:${BW}px;height:${BH}px;filter:drop-shadow(0 10px 18px rgba(0,0,0,.7))`), D2.querySelector('.fan')).src = BACKS;
  add(h('div', 'abs', 'left:0;right:0;top:84px;text-align:center;z-index:9;font-family:Spectral;font-weight:700;font-size:40px;color:var(--gold);text-shadow:0 2px 10px #000', 'Bước Rút bài · chọn một'));
  col([], ['m', 'Đang ở bước Rút bài. Chưa dùng được lá nào.'],
    `<div class="row"><div class="btn off"><span>Chọn cách rút trước</span></div></div><div class="hint">Lượt đầu tiên của mỗi bên không rút.<br>Hết bộ bài khi rút là thua.</div>`);
  N(1, 640, 84); N(2, 340, 230); N(3, 920, 230); N(4, 0, 440); N(5, 1480, 790);
  legend('Bước Rút bài · hai nguồn, mỗi nguồn 1 lá', 'Mỗi lượt (trừ lượt đầu) chọn MỘT trong hai: rút 1 lá từ Bộ bài, hoặc rút 1 lá Chiêu cho 1 tướng (50% chiêu của tướng đó, 50% Đánh thường). Bộ bài không có Đánh thường. Màn tối lại, sân vẫn thấy mờ phía sau để nhớ đang thiếu gì.', [
    ['Tiêu đề bắt chọn', 'Chữ lớn "Bước Rút bài · chọn một". Không làm gì khác được cho tới khi chọn.'],
    ['Ô Bộ bài', 'Một mặt sau lá Bộ bài, đúng khung và cỡ lá thật. Ghi "1 lá: phép hoặc mảnh ghép" và số lá còn lại. Chạm là rút luôn, lá bay lên tay viền vàng.'],
    ['Ô Chiêu', 'Một mặt sau lá Chiêu (tím), cùng cỡ. Tỉ lệ Chiêu 50% · Đánh thường 50%. Chạm để chuyển sang chọn tướng (màn kế).'],
    ['Hai chồng bài sáng theo', 'Chồng Bộ bài và Chiêu ở cột trái sáng xanh cùng lúc, dạy người mới rằng mỗi ô ứng với một chồng.'],
    ['Nút lớn bị khoá', '"Chọn cách rút trước" màu xám cho tới khi chọn. Dòng nhỏ nhắc: lượt đầu không rút, hết bộ bài khi rút là thua.'],
  ]);
}

if (S === 'pick') {
  board({ us: { 0: { cls: 'glow-t' }, 1: { cls: 'glow-g', tag: ['g', 'Đã chọn'] }, 2: { cls: 'glow-t' }, 3: { cls: 'glow-t' } } });
  sc.querySelectorAll('.lane').forEach((l, i) => { if (i < 4 || i === 8) l.classList.add('dim'); });
  const t = add(h('div', 'tray'));
  t.innerHTML = `<h4><img src="${R}art/solenne/final/portrait.jpg">Solenne nhận 1 lá<small>· 50% là chiêu của Solenne, 50% là Đánh thường</small></h4><div class="opts"></div>`;
  const o = t.querySelector('.opts');
  [[C.solQ, 'Q · 20%'], [C.solE, 'E · 20%'], [C.solR, 'R · 10%']].forEach(([c, p]) => { const e = add(h('div', 'opt'), o); e.appendChild(card(c, 124)); add(h("div", "pc", '', p), e); });
  add(h('div', 'plus', 'font-size:26px;margin:0 0 130px', 'hoặc'), o);
  const e = add(h('div', 'opt'), o); e.appendChild(card(C.attack, 124)); add(h('div', 'pc', '', 'Đánh · 50%'), e);
  add(h('div', 'abs', `left:330px;width:1150px;top:116px;text-align:center;z-index:5;font-size:21px`, '<span style="background:rgba(8,11,22,.9);padding:8px 22px;border-radius:12px;border:1.5px solid var(--teal)"><b style="font-family:Spectral;font-weight:700;color:var(--teal)">Chạm một tướng của bạn</b> để rút 1 lá Chiêu cho tướng đó</span>'));
  col([], ['m', 'Bước Rút bài · đang chọn tướng nhận chiêu.'],
    `<div class="row"><div class="btn"><span>Rút cho Solenne</span></div></div><div class="sbtn"><span>Quay lại</span></div><div class="hint">Mỗi tướng hiện đúng 3 lá chiêu của mình và lá Đánh thường.<br>Cinderclaw: chọn lá trong Mộ thay vì quay số.</div>`);
  N(1, 600, 104); N(2, 560, 420); N(3, 300, 760); N(4, 1120, 900); N(5, 1480, 790);
  legend('Rút Chiêu · chọn tướng', 'Chọn ô Chiêu xong thì chạm một tướng của mình trên sân. Khay dưới hiện 4 khả năng của đúng 1 lá sẽ rút: Q 20% · E 20% · R 10% (cộng lại 50% chiêu) hoặc Đánh thường 50%.', [
    ['Dải hướng dẫn', '"Chạm một tướng của bạn để rút chiêu cho tướng đó". Hàng địch tối đi để mắt chỉ nhìn hàng mình.'],
    ['Tướng hợp lệ sáng xanh', 'Tướng còn sống trên sân sáng xanh. Tướng được chạm viền vàng, nhãn "Đã chọn". Chạm tướng khác là đổi.'],
    ['Khay 4 khả năng', 'Thay chỗ tay bài: 3 lá Q/E/R thật của Solenne và lá Đánh thường, dưới mỗi lá là tỉ lệ. Người chơi biết chính xác mình có thể nhận gì.'],
    ['Đánh thường 50%', 'Chữ "hoặc" tách lá Đánh thường: một nửa số lần rút Chiêu ra đòn đánh, không kèm thêm lá nào.'],
    ['Nút Rút cho Solenne', 'Nút lớn đọc tên tướng đã chọn. Bấm thì 1 lá quay số lật ra rồi bay lên tay. "Quay lại" về màn chọn nguồn.'],
  ]);
}

// ================= demo: Draw Phase, 1 card from EACH source (owner 2026-12-10), VFX pass 2 ("hơi phèn, nghiên cứu vfx")
// Choreography (fx/NOTES.md): anticipation peel -> arc flight with trail -> showcase hold -> 3D flip + painted flare
// -> hand makes room -> arc into slot with squash-settle. Painted light pieces in fx/ (screen blend); code only moves/fades.
if (S === 'demo') {
  const t = +(new URLSearchParams(location.search).get('t') || 0);           // seconds, 0..3.8
  const FX = 'fx/', RAT = BACK_RATIO;
  const cl = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const io = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;           // ease in-out cubic
  const out = x => 1 - (1 - x) ** 3, inq = x => x * x * x;
  const back = x => { const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }; // overshoot
  const lerp = (a, b, k) => a + (b - a) * k, bez = (p0, p1, p2, k) => (1 - k) ** 2 * p0 + 2 * (1 - k) * k * p1 + k * k * p2;
  const spr = (name, x, y, w, op, rot = 0, extra = '', z = 13) => {         // painted light piece centred at x,y
    if (op <= 0.01) return;
    const i = add(h('img', '', `position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:translate(-50%,-50%) rotate(${rot}deg);opacity:${Math.min(1, op)};mix-blend-mode:screen;pointer-events:none;z-index:${z};${extra}`));
    i.src = FX + name + '.png';
  };
  const tapped = t >= .35, landed = t >= 3.05;
  board({ us: { 0: { cls: !tapped ? 'glow-t' : '' }, 1: { cls: tapped ? 'glow-g' : 'glow-t', tag: tapped ? ['g', 'Nhận lá Chiêu'] : null }, 2: { cls: !tapped ? 'glow-t' : '' }, 3: { cls: !tapped ? 'glow-t' : '' } } });
  const H6 = HAND.slice(0, 4).concat([C.frenzy, C.solQ]);
  hand(H6, { state: ['', '', '', '', 'new', 'new'], info: landed ? '<b>Tay 6/6</b> · 2 lá mới' : '<b>Tay 4/6</b>' });
  const hcs = [...sc.querySelectorAll('.hc')];
  // hand makes room: the 4 old cards slide from the 4-card fan to the 6-card fan
  const room = io(cl(2.25, 2.6)), lay = (i, n) => { const W = 140, span = 1190, step = Math.min(168, (span - W) / Math.max(1, n - 1)); return [(span - (W + step * (n - 1))) / 2 + i * step, (i - (n - 1) / 2) * 2.2, Math.abs(i - (n - 1) / 2) ** 2 * 3.5]; };
  hcs.slice(0, 4).forEach((e, i) => { const a = lay(i, 4), b = lay(i, 6); e.style.left = lerp(a[0], b[0], room) + 'px'; e.style.transform = `rotate(${lerp(a[1], b[1], room)}deg) translateY(${lerp(a[2], b[2], room)}px)`; });
  const sr = sc.getBoundingClientRect(), slot = hcs.slice(4).map(e => { const r = e.getBoundingClientRect(); return [r.left - sr.left + r.width / 2, r.top - sr.top + r.height / 2, lay(hcs.indexOf(e), 6)[1]]; });
  hcs.slice(4).forEach(e => { e.style.visibility = 'hidden'; });
  const msg = t < .35 ? '<b class="g">Bước Rút bài</b> · mỗi lượt <b>1 lá Bộ bài</b> + <b>1 lá Chiêu</b> · <b class="tl">chạm tướng nhận lá Chiêu</b>'
    : t < 2.3 ? '<b class="g">Đang rút</b> · 1 lá Bộ bài · 1 lá Chiêu cho <b>Solenne</b> (50% chiêu · 50% Đánh thường)'
    : '<b class="g">+1 Cuồng Nộ · +1 Đập Bình Minh</b> · sang bước Chuẩn bị';
  add(h('div', 'banner', '', msg));
  piles({});
  // tap on Solenne: ring ripple + sparkle
  const tp = cl(.3, .7); if (tp > 0 && tp < 1) { spr('ring', LX(1) + 94, UY + 130, 120 + 260 * out(tp), 1 - tp); spr('sparkle', LX(1) + 94, UY + 130, 160 * (1 - tp), (1 - tp) * 1.2); }
  // dim the board while cards are showcased
  const vo = Math.min(cl(.75, 1.1), 1 - cl(2.3, 2.7)) * .6;
  if (vo > 0) add(h('div', 'abs', `left:0;top:0;width:1920px;height:1080px;z-index:11;background:radial-gradient(ellipse at 45% 40%,rgba(4,6,14,${vo * .7}),rgba(4,6,14,${vo}) 75%)`));
  const CARDS = [
    { face: C.frenzy, back: BACK, from: [28 + 42, 470 + 42 * RAT], mid: [745, 400], t0: .55, flip: [1.3, 1.6], halo: 'halo-gold', col: '232,190,96', label: ['Từ Bộ bài', 't'] },
    { face: C.solQ, back: BACKS, from: [124 + 42, 470 + 42 * RAT], mid: [1035, 400], t0: .72, flip: [1.85, 2.15], halo: 'halo-violet', col: '190,140,255', label: ['Từ Chiêu', 'g'] },
  ];
  const WC = 200, WH = 140;
  CARDS.forEach((c, i) => {
    const lift = cl(c.t0 - .25, c.t0), fl = cl(c.t0, c.t0 + .45), go = cl(2.4 + i * .12, 2.82 + i * .12), settle = cl(2.82 + i * .12, 3.05 + i * .12);
    // state along the path
    const P = k => { const p0 = c.from, p2 = c.mid, p1 = [(p0[0] + p2[0]) / 2 - 40, Math.min(p0[1], p2[1]) - 200]; return [bez(p0[0], p1[0], p2[0], k), bez(p0[1], p1[1], p2[1], k)]; };
    const Q = k => { const p0 = c.mid, p2 = slot[i], p1 = [(p0[0] + p2[0]) / 2, p0[1] - 60]; return [bez(p0[0], p1[0], p2[0], k), bez(p0[1], p1[1], p2[1], k)]; };
    let x, y, w, rot, k;
    if (t < c.t0) { [x, y] = c.from; y -= 14 * out(lift); w = 84; rot = -8 * out(lift); }
    else if (go === 0) { k = io(fl); [x, y] = P(k); w = lerp(84, WC, out(fl)); rot = lerp(-8, 0, back(fl)) + Math.sin(fl * Math.PI) * -10; }
    else { k = io(go); [x, y] = Q(k); w = lerp(WC, WH, k); rot = lerp(0, slot[i][2], k) + Math.sin(go * Math.PI) * 8; }
    if (landed && settle >= 1) return; // the real hand card shows from here
    // flip
    const f = cl(c.flip[0], c.flip[1]), deg = 180 * io(f), faceUp = deg >= 90;
    const bump = 1 + .12 * Math.sin(f * Math.PI);
    // suspense on the skill card: shake + quick halo pulse before the flip
    let sx = 0; if (i === 1 && t > 1.4 && f === 0) { const a = cl(1.4, 1.85); sx = Math.sin(t * 90) * 5 * a; }
    // squash-settle in the hand
    let sq = ''; if (go >= 1) { const s2 = Math.sin(settle * Math.PI) * (1 - settle); sq = ` scale(${1 + .08 * s2},${1 - .1 * s2})`; }
    const H = w * RAT;
    // halo behind the card (breathing while showcased)
    if (fl > .6 && go < 1) { const br = .55 + .25 * Math.sin(t * (i === 1 && f === 0 ? 22 : 7)); spr(c.halo, x, y, w * 1.16, br * Math.min(1, (fl - .6) / .4) * (1 - go), rot, `height:${w * RAT * 1.1}px`, 12); }
    // trail: ghosts + painted comet streak along the velocity
    const moving = (fl > 0 && fl < 1) || (go > 0 && go < 1);
    if (moving) {
      const kk = go > 0 ? io(Math.max(0, go - .08)) : io(Math.max(0, fl - .08)), pp = go > 0 ? Q(kk) : P(kk);
      const vx = x - pp[0], vy = y - pp[1], sp = Math.hypot(vx, vy), ang = Math.atan2(vy, vx) * 180 / Math.PI;
      if (sp > 4) spr('streak', x - vx * .9, y - vy * .9, Math.min(520, 120 + sp * 3.2), Math.min(1, sp / 60) * .9, ang, '', 12);
      [.05, .1, .15].forEach((d, j) => {
        const kg = go > 0 ? io(Math.max(0, go - d)) : io(Math.max(0, fl - d)), g = go > 0 ? Q(kg) : P(kg);
        const gw = w * (1 - .04 * (j + 1)), gi = add(h('img', '', `position:absolute;left:${g[0] - gw / 2}px;top:${g[1] - gw * RAT / 2}px;width:${gw}px;height:${gw * RAT}px;opacity:${.22 - j * .06};z-index:12;filter:blur(${1 + j}px) brightness(1.4);transform:rotate(${rot}deg)`));
        gi.src = c.back;
      });
    }
    // the card itself: 3D flip with perspective
    const el = add(h('div', 'abs', `left:${x - w / 2 + sx}px;top:${y - H / 2}px;width:${w}px;height:${H}px;z-index:14;transform:perspective(1100px) rotate(${rot}deg) rotateY(${faceUp ? deg - 180 : deg}deg) scale(${bump})${sq};transform-origin:50% 50%;filter:drop-shadow(0 ${10 + 20 * (fl - go)}px ${18 + 10 * fl}px rgba(0,0,0,.7))`));
    if (faceUp) el.appendChild(card(c.face, w)); else add(h('img', '', `width:${w}px;height:${H}px;display:block`), el).src = c.back;
    // edge light sweeping across while it turns
    if (f > 0 && f < 1) add(h('div', 'abs', `left:0;top:0;width:100%;height:100%;border-radius:8px;background:linear-gradient(${100 + 60 * f}deg,transparent 30%,rgba(255,240,200,${.55 * Math.sin(f * Math.PI)}) 50%,transparent 70%);mix-blend-mode:screen`), el);
    // reveal burst at the face-up moment (painted flare + ring + sparkles flying out)
    const rv = cl(c.flip[0] + (c.flip[1] - c.flip[0]) * .5, c.flip[0] + (c.flip[1] - c.flip[0]) * .5 + .55);
    if (rv > 0 && rv < 1) {
      const big = i === 1 ? 1.35 : 1;
      spr('flare', x, y, (260 + 380 * out(rv)) * big, (1 - inq(rv)) * 1.1, rv * 40, '', 15);
      spr('ring', x, y, (150 + 520 * out(rv)) * big, (1 - rv) * .9, 0, '', 13);
      for (let s = 0; s < 9; s++) { const a = s / 9 * 6.283 + i, r = (60 + 230 * out(rv)) * big * (.7 + .3 * ((s * 37) % 7) / 7); spr('sparkle', x + Math.cos(a) * r, y + Math.sin(a) * r * .8, 70 * (1 - rv) + 10, (1 - rv) * 1.2, 0, '', 15); }
    }
    // label under the showcased card
    if (fl >= 1 && go === 0) {
      const lab = i === 0 ? (faceUp ? 'Từ Bộ bài · Cuồng Nộ' : 'Từ Bộ bài') : (faceUp ? 'Từ Chiêu · trúng chiêu Q!' : 'Chiêu 50% · Đánh thường 50%…');
      add(h('div', 'tg ' + c.label[1], `left:${x}px;top:${y + H / 2 + 26}px;font-size:19px;z-index:16`, lab));
    }
  });
  // landing: small ring under each new hand card + new-card shine
  [0, 1].forEach(i => { const lt = cl(2.82 + i * .12, 3.2 + i * .12); if (lt > 0 && lt < 1) spr('ring', slot[i][0], slot[i][1], 120 + 200 * out(lt), (1 - lt) * .8, 0, '', 60); });
  if (landed) hcs.slice(4).forEach((e, j) => { if (t >= 3.05 + j * .12) { e.style.visibility = 'visible'; e.classList.add('sel'); add(h('div', 'shine'), e); } });
  col([], ['m', t < 3.1 ? 'Bước Rút bài: tự rút 1 lá mỗi nguồn.' : 'Đã rút. Sang bước Chuẩn bị.'],
    `<div class="row"><div class="btn ${t < 3.1 ? 'ghost' : ''}"><span>${t < 3.1 ? 'Đang rút…' : 'Vào bước Chính'}</span></div></div><div class="hint">Lượt đầu của mỗi bên không rút.<br>Hết Bộ bài khi rút là thua.</div>`);
}

// ================= target: cast a skill by aiming straight on the board, no popup (owner 2026-12-10) =================
const RING = (x, y, w, op, tint, z = 9) => { const i = add(h('img', '', `position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:translate(-50%,-50%);opacity:${op};mix-blend-mode:screen;z-index:${z};filter:${tint}`)); i.src = 'fx/ring.png'; return i; };
const RED = 'hue-rotate(-38deg) saturate(2.2) brightness(1.1)', BLUE = 'hue-rotate(170deg) saturate(1.6)';
const HY = (side) => (side === 'en' ? EY : UY) + 140;
if (S === 'target') {
  board({ en: { 0: { cls: 'tgt-ok' }, 1: { cls: 'tgt-ok' }, 2: { cls: 'tgt-hot' }, 3: { cls: 'tgt-ok' } }, us: { 0: { cls: 'glow-g', tag: ['g', 'Đang ra chiêu'] }, 1: { cls: 'dimmed' }, 2: { cls: 'dimmed' }, 3: { cls: 'dimmed' } } });
  // valid targets: soft red reticle; hovered target: big reticle + damage preview
  [0, 1, 3].forEach(i => RING(CX(i), HY('en'), 230, .55, RED));
  RING(CX(2), HY('en'), 300, 1, RED, 12); RING(CX(2), HY('en'), 190, .8, RED, 12);
  const hp = sc.querySelectorAll('.lane')[2].querySelector('.hp'); hp.insertAdjacentHTML('beforeend', `<b class="ghost" style="left:${100 * 190 / 440}%;width:${100 * 120 / 440}%"></b>`);
  add(h('div', 'dmg', `left:${CX(2)}px;top:${HY('en') - 40}px`, '−120'));
  add(h('div', 'tg r', `left:${CX(2)}px;top:${EY - 34}px;transform:translateX(-50%);z-index:13`, 'Noctua · còn 190'));
  // aiming arrow: from the caster's card centre to the cursor, painted streak head + dotted curve
  const sx = CX(0), sy = HY('us'), tx = CX(2), ty = HY('en') + 20, mx = (sx + tx) / 2 - 60, my = Math.min(sy, ty) - 40;
  const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080);
  svg.innerHTML = `<path d="M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}" stroke="#ffd27a" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="2 16" style="filter:drop-shadow(0 0 8px #ffb347)"/>`;
  add(h('img', '', `position:absolute;left:${tx}px;top:${ty}px;width:70px;transform:translate(-50%,-50%);z-index:14;mix-blend-mode:screen`)).src = 'fx/sparkle.png';
  // the skill card rides with the cursor, small, above the target
  const fc = add(h('div', 'abs', `left:${tx + 70}px;top:${ty - 10}px;z-index:15;transform:rotate(6deg);filter:drop-shadow(0 12px 18px rgba(0,0,0,.7)) drop-shadow(0 0 10px rgba(232,190,96,.8))`)); fc.appendChild(card(C.lirienQ, 96));
  add(h('div', 'banner', '', `<b class="g">Mũi Pha Lê</b> · chạm <b class="r">1 tướng địch</b> để bắn · <span style="color:var(--muted)">thả về tay hoặc chuột phải để huỷ</span>`));
  hand(HAND, { state: ['dim', 'lift', 'dim', 'dim', 'dim', 'dim', 'dim'], info: '<b>Đang nhắm</b> · Mũi Pha Lê · 25 mana' });
  sc.querySelectorAll('.hc')[1].style.opacity = .35;
  sc.querySelector('.mana .orb').insertAdjacentHTML('beforeend', '<small>−25</small>');
  col([], ['m', 'Đang nhắm Mũi Pha Lê. Chưa vào chuỗi cho tới khi chọn xong mục tiêu.'],
    `<div class="row"><div class="btn ghost"><span>Chọn mục tiêu…</span></div></div><div class="sbtn"><span>Huỷ</span></div><div class="hint">Đấu sĩ chỉ nhắm được tướng đối diện:<br>các tướng khác tối hẳn, không có vòng.</div>`);
  N(1, 600, 104); N(2, 520, 330); N(3, 960, 250); N(4, 1110, 150); N(5, 300, 520); N(6, 640, 780); N(7, 40, 690);
  legend('Ra chiêu · nhắm thẳng trên sân', 'Không mở bảng phụ. Kéo lá (hoặc chạm lá rồi chạm tướng) là nhắm luôn trên bàn đấu; mục tiêu hợp lệ tự sáng.', [
    ['Dải báo', 'Tên chiêu, cần chạm gì ("1 tướng địch") và cách huỷ. Đổi theo chiêu: "1 đồng minh", "cả hàng", "tự động".'],
    ['Mục tiêu hợp lệ', 'Mỗi tướng chọn được có vòng ngắm đỏ mờ. Tướng không hợp lệ (phe mình với chiêu này) tối đi, không có vòng.'],
    ['Mục tiêu đang trỏ', 'Vòng ngắm to, sáng; thanh máu hiện phần sẽ mất (vạch trắng nhấp nháy) và số −120, nhãn "còn 190". Biết trước kết quả trước khi thả.'],
    ['Lá theo tay', 'Lá chiêu thu nhỏ đi theo ngón tay/chuột, đặt cạnh mục tiêu, viền vàng. Lá gốc trên tay mờ đi.'],
    ['Tướng ra chiêu', 'Lirien viền vàng, nhãn "Đang ra chiêu". Đường chấm vàng cong từ giữa thẻ Lirien tới mục tiêu.'],
    ['Tay bài', 'Các lá khác tối. Thả lá về tay = huỷ. Dòng trên tay ghi tên chiêu và mana.'],
    ['Mana xem trước', 'Quả cầu mana hiện "−25" ngay khi đang nhắm, trừ thật khi thả.'],
  ]);
}

// ================= chain: links shown on the board itself (owner 2026-12-10 "ux ui chain link") =================
if (S === 'chain') {
  board({ en: { 0: { cls: 'glow-r' }, 2: { cls: 'glow-r' } }, us: { 1: { cls: 'glow-b' } } });
  // link 1 Pyrra -> Solenne, link 2 Solenne (Lá Chắn on herself), link 3 Noctua -> Solenne (newest, resolves first)
  arrows([{ x1: CX(0), y1: HY('en') + 60, x2: CX(1) - 34, y2: UY + 46, c: 'r', n: 1, bend: -50 }, { x1: CX(2), y1: HY('en') + 60, x2: CX(1) + 34, y2: UY + 46, c: 'r', n: 3, bend: 50 }]);
  RING(CX(1), HY('us'), 250, .9, BLUE);
  // link badges on each unit involved (number in a gold ring, side colour)
  const LB = (n, x, y, c) => add(h('div', 'lbadge ' + c, `left:${x}px;top:${y}px`, n));
  LB(1, LX(0) + 6, EY + 6, 'r'); LB(3, LX(2) + 6, EY + 6, 'r'); LB('1·2·3', LX(1) + 120, UY + 6, 'b');
  sc.classList.add('chainmode');
  add(h('div', 'banner', '', `<b class="r">Bot</b> nối mắt 3: <b class="r">Mũi Kim</b> nhắm <b>Solenne</b> · <b class="tl">Bạn trả lời?</b>`));
  hand(HAND, { state: ['dim', 'dim', 'dim', 'dim', 'dim', 'play', 'play'], info: '<b>Chỉ lá Nhanh dùng được</b>' });
  col([
    { n: 1, side: 'en', card: C.pyrraQ, name: 'Pháo Ngông', who: 'Pyrra (Bot)', to: '→ Solenne' },
    { n: 2, side: 'us', card: C.barrier, name: 'Lá Chắn', who: 'Bạn', to: '→ Solenne' },
    { n: 3, side: 'en', card: C.noctQ, name: 'Mũi Kim', who: 'Noctua (Bot)', to: '→ Solenne · 52 sát thương', badge: ['mới', 'background:#e0574a;color:#fff'] },
  ], ['t', 'Tới lượt bạn trả lời mắt 3.'],
    `<div class="row"><div class="timer"><b>7</b></div><div class="btn teal"><span>Nối mắt 4</span></div></div><div class="sbtn"><span>Bỏ qua · cho chuỗi giải</span></div>`);
  N(1, 600, 104); N(2, 1480, 300); N(3, 330, 196); N(4, 600, 560); N(5, 1480, 96); N(6, 1480, 790);
  legend('Chuỗi · mắt xích nối nhau, sân chỉ rõ ai đánh ai', 'Mỗi lá dùng thêm là một mắt xích nối vào sợi xích bên phải. Trên sân: huy hiệu số trên tướng dùng và tướng bị nhắm, mũi tên mang số.', [
    ['Dải báo', 'Câu mới nhất: ai vừa nối mắt mấy, lá gì, nhắm ai, và "Bạn trả lời?".'],
    ['Sợi xích', 'Các mắt nối với nhau bằng mắt xích vàng dọc cột phải. Mắt mới nhất ở trên, lá to hơn, viền sáng màu phe. Giải từ trên xuống.'],
    ['Huy hiệu trên tướng', 'Tướng dùng lá có huy hiệu số (đỏ = địch). Tướng bị nhắm có huy hiệu các số nhắm vào nó ("1·2·3") và vòng sáng.'],
    ['Mũi tên có số', 'Mỗi mắt nhắm tướng có một mũi tên mang số của mắt, cùng màu phe.'],
    ['Mỗi mắt', 'Lá thật thu nhỏ, tên lá, ai dùng, nhắm ai và kết quả dự kiến. Mắt vừa nối có nhãn "mới".'],
    ['Trả lời hoặc bỏ qua', 'Đồng hồ 10 giây. "Nối mắt 4" khi đã chọn lá Nhanh và mục tiêu; "Bỏ qua" cho chuỗi giải.'],
  ]);
}

// ---------- mana liquid: painted wave bands (fx/liquid-*.png) scrolled, tilted and bobbed by code ----------
function orbLiquid(t) {
  document.querySelectorAll('.mana .glass').forEach(g => {
    const lv = +g.dataset.top, tilt = Math.sin(t * 2.3) * 7 + Math.sin(t * 5.1) * 1.5, bob = Math.sin(t * 3.1) * 2;
    const f = g.querySelector('.front'), b = g.querySelector('.back');
    f.style.cssText = `top:${lv + bob - 14}px;transform:rotate(${tilt}deg);background-position:${-t * 46}px 0,0 0`;
    b.style.cssText = `top:${lv - bob - 18}px;transform:rotate(${-tilt * 0.7}deg);background-position:${t * 30}px 0,0 0`;
    g.querySelectorAll('.bub').forEach((e, i) => {
      const per = 2.2 + i * 0.37, k = ((t + i * 0.83) % per) / per, x = 22 + ((i * 37) % 84), sz = 5 + (i * 3) % 9;
      const y = 128 - k * (128 - lv - 6); e.src = `fx/liquid-bub-${i % 4}.png`;
      e.style.cssText = `left:${x + Math.sin(t * 4 + i) * 4}px;top:${y}px;width:${sz}px;opacity:${Math.min(1, k * 4) * (1 - Math.max(0, k - .85) / .15)}`;
    });
  });
}
{ const tq = new URLSearchParams(location.search).get('t'); if (tq != null) orbLiquid(+tq); else { const t0 = performance.now(); const loop = () => { orbLiquid((performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); } }

// ================= chain 4 with interrupts: 5 UX directions (owner 2026-12-10 "chain 4 ... choáng cancel hiệu ứng trước, câm lặng ngắt chiêu, mù ngắt đánh thường") =================
// Bot's turn. 1 Bot·Pyrra Q Pháo Ngông → Lirien · 2 Bạn·Câm Lặng (phép Nhanh) → Pyrra · 3 Bot·Noctua Q Mũi Kim → Solenne · 4 Bạn·Solenne Q Đập Bình Minh → Choáng Noctua.
// Resolves 4→1: 4 stuns Noctua · 3 fizzles (Noctua stunned) · 2 silences Pyrra · 1 fizzles (Pyrra silenced).
if (S === 'c4') {
  const V = +(new URLSearchParams(location.search).get('v') || 1); sc.classList.add('c4'); sc.classList.add('ic');
  US.splice(0, 4, { id: 'lirien', name: 'Lirien', role: 'mage', hp: [330, 330] }, { id: 'valbrand', name: 'Valbrand', role: 'fighter', hp: [212, 450] },
    { id: 'solenne', name: 'Solenne', role: 'tank', hp: [380, 500] }, { id: 'aurelle', name: 'Aurelle', role: 'mage', hp: [320, 320] });
  const SIL = { f: 'spell-quick', art: CA + 'silence.png', name: 'Câm Lặng', type: 'Phép Nhanh', kc: '#ffe06a', quick: 1 };
  const L = [
    // wording rule (owner 2026-12-10 "bạn tới pyrra là sao?"): every link names WHO uses it with a face chip — a hero for skills, the player for spells
    { n: 1, side: 'en', card: C.pyrraQ, name: 'Pháo Ngông', who: 'Pyrra dùng', to: '→ Lirien · 90 sát thương', by: R + 'art/pyrra/final/portrait.jpg', short: 'Pyrra → Lirien' },
    { n: 2, side: 'us', card: SIL, name: 'Câm Lặng', who: 'Phép của bạn', to: '→ Pyrra', by: R + 'art/solenne/final/portrait.jpg', player: 1, short: 'Phép của bạn → Pyrra' },
    { n: 3, side: 'en', card: C.noctQ, name: 'Mũi Kim', who: 'Noctua dùng', to: '→ Solenne · 52 sát thương', by: R + 'art/noctua/final/portrait.jpg', short: 'Noctua → Solenne' },
    { n: 4, side: 'us', card: C.solQ, name: 'Đập Bình Minh', who: 'Solenne dùng', to: '→ Noctua · Choáng 1 lượt', by: R + 'art/solenne/final/portrait.jpg', short: 'Solenne → Noctua' },
  ];
  const SI = (lane, side, kind, opt = {}) => { const x = LX(lane) + 150, y = (side === 'en' ? EY : UY) + 4;
    const e = add(h('div', 'sicon ' + kind + (opt.ghost ? ' ghost' : ''), `left:${x}px;top:${y}px`, `<img src="${STI(kind === 'stun' ? 'stun' : 'silence')}">`));
    if (opt.lb) e.insertAdjacentHTML('beforeend', `<b>${opt.lb}</b>`); return e; };
  const NUM = (n, x, y, c) => add(h('div', 'num ' + c, `left:${x - 20}px;top:${y - 20}px`, n));
  const linkEls = () => [...sc.querySelectorAll('.lk')].reverse(); // index 0 = link 1
  const RULES = (y) => add(h('div', 'rules', `top:${y}px`, `<b>Cái gì ngắt mắt nào</b> (lúc mắt giải, không phải lúc dùng)
    <div class="r1"><div class="sicon"><img src="${R}cocos/assets/resources/status/stun.png"></div><div><b>Choáng</b> · mọi mắt của tướng đó hụt: chiêu và đánh thường.</div></div>
    <div class="r1"><div class="sicon"><img src="${R}cocos/assets/resources/status/silence.png"></div><div><b>Câm Lặng</b> · chỉ mắt chiêu hụt. Đánh thường vẫn ra.</div></div>
    <div class="r1"><div class="sicon"><img src="${R}cocos/assets/resources/status/root.png"></div><div><b>Xích Chân</b> · chỉ mắt đánh thường hụt.</div></div>
    <div class="r1"><div class="sicon"><img src="${R}cocos/assets/resources/status/blind.png"></div><div><b>Mù</b> · đánh thường vẫn ra nhưng <em>trượt</em>: 0 sát thương, không kích hiệu ứng trúng đòn.</div></div>
    <div class="r1"><div class="sicon" style="background:#300;font-size:15px">✕</div><div><b>Chết / mất mục tiêu</b> · mắt hụt; mục tiêu chết thì chỉ bỏ mục tiêu đó.</div></div>`));
  const ACT_WAIT = `<div class="row"><div class="btn off"><span>Đang giải</span></div></div><div class="sbtn"><span>Tua nhanh ⏩</span></div>`;

  if (V === 1) { // 1 · Xích dọc, mắt vỡ: the right-hand chain is the stage; a fizzled link cracks and is stamped HỤT with its cause
    board({ en: { 2: { cls: 'stunned glow-r' } }, us: { 2: { cls: 'glow-b' } } });
    SI(2, 'en', 'stun', { lb: 'Choáng' });
    arrows([{ x1: CX(2) - 10, y1: HY('en') + 60, x2: CX(2) - 10, y2: UY + 40, c: 'r', dash: '6 12' }, { x1: CX(0), y1: HY('en') + 60, x2: CX(0), y2: UY + 40, c: 'r', n: 1 }]);
    add(h('div', 'abs', `left:${CX(2) - 40}px;top:${(HY('en') + UY) / 2 + 10}px;font-size:56px;color:#ff5a4a;z-index:13;text-shadow:0 0 12px #000`, '✕'));
    col(L, ['m', 'Mắt 3 hụt. Kế tiếp: mắt 2 Câm Lặng → Pyrra.'], ACT_WAIT);
    const E = linkEls();
    E[3].classList.add('done'); E[3].querySelector('.tx').insertAdjacentHTML('beforeend', '<em class="why ok">Noctua bị Choáng</em>');
    E[2].classList.add('broke'); E[2].insertAdjacentHTML('beforeend', '<div class="crack"></div><div class="stamp">HỤT</div>');
    E[2].querySelector('.tx').insertAdjacentHTML('beforeend', '<em class="why">Noctua đang Choáng · không ra lá được</em>');
    // the stun icon flies from Noctua to the link it breaks
    const r = E[2].getBoundingClientRect();
    arrows([{ x1: LX(2) + 177, y1: EY + 30, x2: r.left - 6, y2: r.top + r.height / 2, c: 'g', bend: -30, dash: '3 10' }]);
    add(h('div', 'sicon stun', `left:${r.left - 60}px;top:${r.top + r.height / 2 - 27}px;transform:scale(.8)`, `<img src="${R}cocos/assets/resources/status/stun.png">`));
    add(h('div', 'banner', '', `Mắt 3 · <b class="r">Mũi Kim</b> <b class="r">hụt</b> · Noctua đang <b>Choáng</b>`));
    hand(HAND, { state: Array(7).fill('dim'), info: '<b>Đang giải chuỗi</b> · 4 → 1' });
    RULES(560).style.display = 'none';
    N(1, 600, 96); N(2, 1440, 360); N(3, 1440, 240); N(4, LX(2) + 200, EY - 20); N(5, CX(2) + 30, 400); N(6, 1480, 790);
    legend('Hướng 1 · Xích dọc, mắt vỡ', 'Sân giữ nguyên; mọi chuyện xảy ra ở sợi xích bên phải. Mỗi mắt giải xong thì mờ đi kèm kết quả; mắt bị ngắt nứt ra, đóng dấu HỤT và ghi lý do.', [
      ['Dải báo', 'Câu một dòng cho mắt đang giải: "Mắt 3 · Mũi Kim hụt · Noctua đang Choáng".'],
      ['Mắt đã giải', 'Mờ đi, dấu ✓ và kết quả xanh ("Noctua bị Choáng").'],
      ['Mắt bị ngắt', 'Lá xám, vết nứt, khung đỏ lệch nhẹ như bị đánh văng, dấu đỏ HỤT và lý do bằng chữ đỏ.'],
      ['Biểu tượng gây ngắt', 'Biểu tượng Choáng hiện trên Noctua (trên khung, theo luật biểu tượng tướng) rồi bay theo đường chấm vào đúng mắt nó phá.'],
      ['Mũi tên của mắt hụt', 'Mũi tên Noctua → Solenne đứt nét, dấu ✕ giữa đường: không có gì bay ra.'],
      ['Nút', 'Không bấm được khi đang giải; chạm để tua nhanh.'],
    ]);
  }

  if (V === 2) { // 2 · Báo trước: while the chain is still open, each link already shows what will happen if both pass
    board({ en: { 0: { cls: 'glow-r' }, 2: { cls: 'glow-r' } }, us: { 0: { cls: 'glow-b' }, 2: { cls: 'glow-b' } } });
    SI(2, 'en', 'stun', { ghost: 1, lb: 'sẽ Choáng' }); SI(0, 'en', 'sil', { ghost: 1, lb: 'sẽ Câm Lặng' });
    arrows([{ x1: CX(0), y1: HY('en') + 60, x2: CX(0), y2: UY + 40, c: 'r', n: 1, dash: '10 12' }, { x1: CX(2) - 20, y1: HY('en') + 60, x2: CX(2) - 20, y2: UY + 40, c: 'r', n: 3, dash: '10 12' },
      { x1: CX(2) + 30, y1: UY + 40, x2: CX(2) + 30, y2: HY('en') + 60, c: 'b', n: 4 }]);
    col(L, ['t', 'Nếu cả hai bỏ qua: mắt 3 và mắt 1 sẽ hụt.'], `<div class="row"><div class="timer"><b>6</b></div><div class="btn off"><span>Chờ Bot…</span></div></div><div class="hint">Bot còn được nối mắt 5 bằng lá Nhanh.</div>`);
    const E = linkEls();
    [[0, 'Pyrra sẽ bị Câm Lặng (mắt 2)'], [2, 'Noctua sẽ bị Choáng (mắt 4)']].forEach(([i, w]) => { E[i].classList.add('will'); E[i].insertAdjacentHTML('beforeend', '<div class="stamp soft">sẽ hụt</div>'); E[i].querySelector('.tx').insertAdjacentHTML('beforeend', `<em class="why">${w}</em>`); });
    E[3].querySelector('.tx').insertAdjacentHTML('beforeend', '<em class="why ok">giải trước · Choáng Noctua</em>'); E[1].querySelector('.tx').insertAdjacentHTML('beforeend', '<em class="why ok">Câm Lặng Pyrra</em>');
    // cause brackets inside the chain: 4 ⟶ 3, 2 ⟶ 1
    const bx = (a, b) => { const ra = E[a].getBoundingClientRect(), rb = E[b].getBoundingClientRect(); return { x1: ra.left + 4, y1: ra.top + ra.height / 2, x2: rb.left + 4, y2: rb.top + rb.height / 2, c: 'r', bend: -70 }; };
    arrows([bx(3, 2), bx(1, 0)]);
    add(h('div', 'banner', '', `Chuỗi 4 · nếu không ai trả lời: <b class="r">mắt 3</b> và <b class="r">mắt 1</b> sẽ hụt · <b class="tl">Bot đang nghĩ</b>`));
    hand(HAND, { state: ['dim', 'dim', 'dim', 'dim', 'dim', 'dim', 'play'], info: '<b>Chờ Bot</b> · bạn đã nối mắt 4' });
    N(1, 600, 96); N(2, 1440, 250); N(3, 1440, 380); N(4, LX(0) + 200, EY - 20); N(5, CX(2) + 70, 420); N(6, 1480, 790);
    legend('Hướng 2 · Báo trước khi giải', 'Trong lúc chuỗi còn mở, mỗi mắt đã hiện kết quả dự kiến nếu cả hai bỏ qua. Người chơi biết ngay "trả lời bằng Choáng thì Mũi Kim hụt" trước khi bấm.', [
      ['Dải báo', 'Tóm tắt kết quả cả chuỗi: mắt nào sẽ hụt, ai đang được trả lời.'],
      ['Mắt sẽ hụt', 'Khung đỏ nét đứt, nhãn "sẽ hụt" và lý do: "Noctua sẽ bị Choáng (mắt 4)". Cập nhật ngay khi có mắt mới.'],
      ['Ngoặc nhân quả', 'Đường cong đỏ bên trái sợi xích nối mắt gây ra với mắt bị ngắt: 4 → 3, 2 → 1.'],
      ['Biểu tượng mờ trên tướng', 'Choáng và Câm Lặng hiện mờ, viền đứt, chữ "sẽ…" trên Noctua và Pyrra.'],
      ['Mũi tên mờ', 'Mắt sẽ hụt có mũi tên đứt nét; mắt chắc chắn giải có mũi tên liền.'],
      ['Lượt trả lời', 'Đồng hồ của Bot; tay bạn chỉ còn lá Nhanh còn dùng được.'],
    ]);
  }

  if (V === 3) { // 3 · Xích trên sân: the chain is drawn on the board as gold chain lines between caster and target; a fizzle snaps its chain
    board({ en: { 2: { cls: 'stunned' } } });
    SI(2, 'en', 'stun', { lb: 'Choáng' });
    const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080); svg.style.zIndex = 12;
    const CH = (x1, y1, x2, y2, bend, op = 1, col = '#e8be60') => { const mx = (x1 + x2) / 2 + bend, my = (y1 + y2) / 2; return `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" stroke="#3a2205" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="16 8" opacity="${op}"/><path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" stroke="${col}" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="16 8" opacity="${op}" style="filter:drop-shadow(0 0 6px ${col})"/>`; };
    const ty = UY + 60, fy = HY('en') + 70;
    svg.innerHTML = CH(CX(0) - 30, fy, CX(0) - 30, ty, 0) + CH(CX(1) - 20, UY + 30, CX(0) + 40, fy, 0, 1, '#7fb8ff') +
      CH(CX(2) - 40, fy, CX(2) - 40, fy + 70, 0, .9) + CH(CX(2) - 40, ty - 60, CX(2) - 40, ty, 0, .9) +
      CH(CX(2) + 40, ty, CX(2) + 40, fy, 0, .35, '#7fb8ff');
    RING(CX(2) - 40, (fy + ty) / 2 - 10, 160, 1, RED, 13); add(h('img', '', `position:absolute;left:${CX(2) - 40}px;top:${(fy + ty) / 2 - 10}px;width:120px;transform:translate(-50%,-50%);z-index:14;mix-blend-mode:screen`)).src = 'fx/sparkle.png';
    NUM(1, CX(0) - 30, (fy + ty) / 2, 'r'); NUM(2, (CX(1) - 20 + CX(0) + 40) / 2, (UY + 30 + fy) / 2, 'b'); NUM('✕', CX(2) - 40, (fy + ty) / 2 + 60, 'x'); NUM('✓', CX(2) + 40, (fy + ty) / 2, 'b');
    add(h('div', 'abs', `left:${CX(2) - 40 - 130}px;top:${(fy + ty) / 2 + 92}px;width:260px;text-align:center;font-family:Spectral;font-weight:700;font-size:16px;color:#ffc4bc;z-index:14;background:rgba(60,6,6,.88);border:1.5px solid #ff5a4a;border-radius:10px;padding:3px 0`, 'Mắt 3 đứt · Noctua Choáng'));
    col(L, ['m', 'Xích 3 đứt. Kế tiếp: xích 2 (Câm Lặng → Pyrra).'], ACT_WAIT);
    const E = linkEls(); E[3].classList.add('done'); E[2].classList.add('broke'); E[2].insertAdjacentHTML('beforeend', '<div class="stamp">ĐỨT</div>');
    add(h('div', 'banner', '', `Xích 3 <b class="r">đứt</b> · Noctua đang <b>Choáng</b> nên Mũi Kim không bay ra`));
    hand(HAND, { state: Array(7).fill('dim'), info: '<b>Đang giải chuỗi</b>' });
    N(1, 600, 96); N(2, CX(0) + 30, 360); N(3, CX(2) - 140, 390); N(4, CX(2) + 70, 330); N(5, 1440, 240);
    legend('Hướng 3 · Xích trên sân', 'Mỗi mắt là một sợi xích vàng thật giữa tướng dùng và mục tiêu (xanh = mình, vàng = địch), số ở giữa. Mắt bị ngắt thì sợi xích đứt đôi ngay trên sân, tia lửa đỏ tại chỗ đứt.', [
      ['Dải báo', 'Một câu: xích nào đứt và vì sao.'],
      ['Xích còn chờ', 'Sợi xích sáng, số mắt ở giữa (1 đỏ Pyrra → Lirien, 2 xanh bạn → Pyrra).'],
      ['Xích đứt', 'Hai nửa xích tụt về hai đầu, tia lửa đỏ ở giữa, huy hiệu ✕ và chữ "Mắt 3 đứt · Noctua Choáng".'],
      ['Xích đã giải', 'Mắt 4 (Solenne → Noctua) mờ đi, huy hiệu ✓, rồi biến mất.'],
      ['Cột phải', 'Chỉ còn danh sách gọn để đếm mắt; chuyện chính diễn ra trên sân.'],
    ]);
  }

  if (V === 4) { // 4 · Sân khấu giữa bàn — OWNER PICK 2026-12-10 ("tất cả đều 4"): every chain resolves on this stage. Time-driven: ?t= seconds.
    const TQ = new URLSearchParams(location.search).get('t'), T = TQ == null ? 2.75 : +TQ;
    const D = 1.5, T0 = 0.6, ez = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u;
    const ORDER = [3, 2, 1, 0], FIZ = { 2: 'Noctua đang Choáng (mắt 4) · không ra lá được', 0: 'Pyrra đang Câm Lặng (mắt 2) · chiêu bị ngắt' };
    const OKT = { 3: 'Noctua bị Choáng 1 lượt', 1: 'Pyrra bị Câm Lặng tới hết lượt kế' };
    const stunAt = T0 + 0.45 * D, silAt = T0 + 2.45 * D;
    board({ en: { 2: { cls: T > stunAt ? 'stunned' : '' } } });
    col(L, null, ACT_WAIT);
    const dim = add(h('div', 'dimall')); dim.style.opacity = ez(T / T0);
    if (T > stunAt) { const e = SI(2, 'en', 'stun'); e.style.zIndex = 23; e.style.transform = `scale(${1 + .6 * Math.max(0, 1 - (T - stunAt) / .3)})`; }
    if (T > silAt) { const e = SI(0, 'en', 'sil'); e.style.zIndex = 23; e.style.transform = `scale(${1 + .6 * Math.max(0, 1 - (T - silAt) / .3)})`; }
    const cx = 900, cy = 470, BIG = 270;
    // where each link waits (fanned, left) and rests when done (right stack)
    const WAIT = n => ({ x: cx - 600 + (n - 1) * 140, y: cy + 30 - (n - 1) * 6, w: 140, r: -10 + (n - 1) * 3 });
    const DONE = k => ({ x: cx + 380 + k * 26, y: cy + 10 + k * 14, w: 118, r: 4 + k * 2 });
    const CENT = { x: cx, y: cy - 20, w: BIG, r: 0 };
    const place = (l, p, extra = {}) => { const hh = p.w * 495 / 324;
      const e = add(h('div', 'stage', `left:${p.x - p.w / 2}px;top:${p.y - hh / 2}px;width:${p.w}px;transform:rotate(${p.r}deg);z-index:${extra.z || 21};opacity:${extra.op ?? 1};${extra.f ? 'filter:' + extra.f : ''}`));
      e.appendChild(card(l.card, p.w)); add(h('div', 'num ' + (l.side === 'en' ? 'r' : 'b'), 'left:-14px;top:-14px', l.n), e);
      add(h('div', 'face ' + (l.side === 'en' ? 'r' : 'b') + (l.player ? ' pl' : ''), `width:${Math.max(36, p.w * .26)}px;height:${Math.max(36, p.w * .26)}px`, `<img src="${l.by}">`), e); return e; };
    const mix = (A, B, u) => ({ x: lerp(A.x, B.x, u), y: lerp(A.y, B.y, u), w: lerp(A.w, B.w, u), r: lerp(A.r, B.r, u) });
    let caption = null;
    ORDER.forEach((li, k) => {
      const l = L[li], u = (T - T0 - k * D) / D, fiz = li in FIZ;
      if (T < T0) { const p = WAIT(l.n), fromCol = { x: 1700, y: 300 + (4 - l.n) * 86, w: 50, r: 0 }; place(l, mix(fromCol, p, ez((T - (4 - l.n) * .08) / (T0 * .8)))); return; }
      if (u < 0) { place(l, WAIT(l.n)); return; }
      if (u >= 1) { place(l, DONE(k), { op: .6, z: 20, f: fiz ? 'grayscale(1) brightness(.55)' : 'none' }).insertAdjacentHTML('beforeend', `<div class="mark ${fiz ? 'x' : 'ok'}">${fiz ? '✕' : '✓'}</div>`); return; }
      // active link: 0-.22 fly to centre · .22-.72 result · .72-1 shrink to the done stack
      let p = u < .22 ? mix(WAIT(l.n), CENT, ez(u / .22)) : u < .72 ? CENT : mix(CENT, DONE(k), ez((u - .72) / .28));
      const hh = p.w * 495 / 324, v = ez((u - .28) / .2);
      if (!fiz) {
        place(l, p, { z: 22, f: `drop-shadow(0 0 ${30 * v}px #ffe7a8)` });
        if (u > .22 && u < .8) { RING(p.x, p.y, 380 + 200 * v, 1 - v * .6, l.side === 'us' ? BLUE : RED, 21); }
        
      } else {
        const sp = ez((u - .3) / .25);
        if (u > .14 && u < .34) { const lane = li === 2 ? 2 : 0, f = ez((u - .14) / .16), sx = LX(lane) + 177, sy = EY + 31;
          const e = add(h('div', 'sicon ' + (li === 2 ? 'stun' : 'sil'), `left:${lerp(sx, p.x, f) - 27}px;top:${lerp(sy, p.y, f) - 27}px;z-index:25;transform:scale(${1 + f * .6});box-shadow:0 0 ${20 + 30 * f}px #ffb347`, `<img src="${STI(li === 2 ? 'stun' : 'silence')}">`)); }
        [['polygon(0 0,58% 0,44% 48%,52% 100%,0 100%)', -1], ['polygon(58% 0,100% 0,100% 100%,52% 100%,44% 48%)', 1]].forEach(([cp, sg]) => {
          const e = add(h('div', 'stage', `left:${p.x - p.w / 2 + sg * 18 * sp}px;top:${p.y - hh / 2 + sg * 8 * sp}px;width:${p.w}px;clip-path:${u > .3 ? cp : 'none'};transform:rotate(${p.r + sg * 6 * sp}deg);z-index:22;filter:grayscale(${.9 * sp}) brightness(${1 - .35 * sp})`)); e.appendChild(card(l.card, p.w)); if (u <= .3) add(h('div', 'num ' + (l.side === 'en' ? 'r' : 'b'), 'left:-14px;top:-14px', l.n), e); });
        if (u > .3 && u < .36) add(h('img', '', `position:absolute;left:${p.x}px;top:${p.y}px;width:420px;transform:translate(-50%,-50%);z-index:23;mix-blend-mode:screen;opacity:${1 - (u - .3) / .06}`)).src = 'fx/flare.png';
        if (u > .38 && u < .8) { const sk = ez((u - .38) / .08); add(h('div', 'stage', `left:${p.x - 140}px;top:${p.y - 80}px;width:280px;z-index:24;opacity:${sk};transform:scale(${2.2 - 1.2 * sk})`, '<div class="seal" style="position:relative;left:auto;top:auto;transform:rotate(-12deg);display:inline-block;margin-left:40px">NGẮT</div>')); }
        
        if (u > .3 && u < .45) sc.style.transform = `translate(${Math.sin(u * 300) * 6}px,${Math.cos(u * 260) * 4}px)`;
      }
    });
    hand(HAND, { state: Array(7).fill('dim'), info: '' });
    if (TQ == null) {
      N(1, cx - 640, cy - 120); N(2, cx + 140, cy - 230); N(3, cx + 260, cy + 250); N(4, cx + 400, cy - 140); N(5, LX(2) + 210, EY - 20);
      legend('Hướng 4 · Sân khấu giữa bàn — chuẩn cho mọi chuỗi', 'Khi chuỗi bắt đầu giải, sân tối lại, các lá bay từ cột chuỗi ra giữa bàn. Từng lá bay vào giữa, giải (sáng) hoặc vỡ đôi (NGẮT), rồi về chồng "đã giải" bên phải. Clip: out/c4-stage.mp4.', [
        ['Mắt đang chờ', 'Lá xoè bên trái theo số, dòng ai → ai và "kế tiếp / chờ".'],
        ['Mắt đang giải', 'Lá to giữa bàn. Giải được: vòng sáng màu phe. Bị ngắt: chớp sáng, lá xám vỡ đôi, dấu đỏ NGẮT đập xuống, màn rung nhẹ.'],
        ['Lý do', 'Khung dưới lá: kết quả xanh, hoặc hụt vì sao và do mắt nào.'],
        ['Mắt đã giải', 'Chồng lá nhỏ bên phải, dấu ✓ hoặc HỤT.'],
        ['Biểu tượng trên tướng', 'Choáng / Câm Lặng bật lên trên tướng đúng lúc mắt gây ra giải, sáng xuyên lớp tối.'],
      ]);
    }
  }

  if (V === 5) { // 5 · Dòng nhân quả: a horizontal timeline in resolution order replaces the hand while resolving; each fizzle names its cause link
    board({ en: { 2: { cls: 'stunned' } } }); SI(2, 'en', 'stun', { lb: 'Choáng' });
    SI(0, 'en', 'sil', { lb: 'Câm Lặng' });
    col([], null, ACT_WAIT); sc.querySelector('.chain').style.opacity = .0;
    const RB = RULES(150); RB.style.left = '1530px'; RB.style.width = '350px';
    const t = add(h('div', 'tline')); const order = [3, 2, 1, 0];
    add(h('div', 'head', 'top:176px;left:0;font-size:14px;color:#c8b8e8', 'Trái → phải đúng thứ tự giải · mắt 4 giải trước'), t);
    const res = [['ok', '✓ Choáng Noctua'], ['x', '✕ Hụt · do mắt 4'], ['wait', 'đang giải…'], ['x', '✕ sẽ hụt · do mắt 2']];
    const SX = i => i * 262 + 10;
    order.forEach((li, i) => {
      const l = L[li], s2 = add(h('div', 'slot', `left:${SX(i)}px`), t);
      const cw = add(h('div', '', `position:absolute;left:0;top:0;${li === 2 ? 'filter:grayscale(.9) brightness(.6)' : ''}${li === 1 ? ';filter:drop-shadow(0 0 14px #ffe7a8)' : ''}`), s2); cw.appendChild(card(l.card, 86));
      add(h('div', 'num ' + (l.side === 'en' ? 'r' : 'b'), 'left:-12px;top:-12px;width:32px;height:32px;font-size:17px', l.n), s2);
      add(h('div', 'chip', '', `<b>${l.name}</b>${l.who}<br>${l.to}<br><span class="res ${res[i][0]}">${res[i][1]}</span>`), s2);
    });
    // cause arcs above the strip: 4 → 3 (done), 2 → 1 (dashed: about to happen)
    const ax = i => 330 + 60 + SX(i) + 43, ay = 788 + 30;
    const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080); svg.style.zIndex = 25;
    const ARC = (i, j, dash) => `<path d="M${ax(i)} ${ay} C${ax(i)} ${ay - 70} ${ax(j)} ${ay - 70} ${ax(j)} ${ay - 4}" stroke="#ff6b5c" stroke-width="5" fill="none" stroke-dasharray="${dash}" marker-end="url(#ma)" style="filter:drop-shadow(0 0 6px #ff6b5c)"/>`;
    svg.innerHTML = `<defs><marker id="ma" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ff6b5c"/></marker></defs>` + ARC(0, 1, '0') + ARC(2, 3, '9 9');
    const LBL = (i, j, tx) => add(h('div', 'abs', `left:${(ax(i) + ax(j)) / 2 - 90}px;top:${ay - 74}px;width:180px;text-align:center;font-family:Spectral;font-weight:700;font-size:14px;color:#ffc4bc;z-index:26;background:rgba(40,4,8,.9);border:1.5px solid #ff5a4a;border-radius:10px;padding:2px 0`, tx));
    LBL(0, 1, 'Choáng → ngắt mọi lá'); LBL(2, 3, 'Câm Lặng → ngắt chiêu');
    add(h('div', 'banner', '', `Mắt 2 · <b class="tl">Câm Lặng</b> → Pyrra · làm mắt 1 (Pháo Ngông) sẽ hụt`));
    N(1, 600, 96); N(2, 300, 800); N(3, 520, 700); N(4, 1500, 130);
    legend('Hướng 5 · Dòng nhân quả', 'Lúc giải chuỗi, tay bài thu xuống và một dải ngang hiện theo đúng thứ tự giải (trái → phải). Mỗi ô có kết quả; ô bị ngắt ghi "do mắt mấy", cung đỏ phía trên nối nguyên nhân với hậu quả. Bên trái là bảng luật ngắt.', [
      ['Dải báo', 'Mắt đang giải và hậu quả kéo theo.'],
      ['Dòng giải', 'Thứ tự đúng như máy giải: 4 → 3 → 2 → 1. Ô đang giải sáng vàng; ô đã giải có nhãn xanh ✓ hoặc đỏ ✕.'],
      ['Cung nhân quả', 'Cung đỏ nối mắt gây ra với mắt bị ngắt, ghi "Choáng → ngắt", "Câm Lặng → ngắt chiêu". Cung chưa xảy ra thì đứt nét.'],
      ['Bảng luật ngắt', 'Choáng ngắt mọi mắt của tướng; Câm Lặng ngắt chiêu; Xích Chân ngắt đánh thường; Mù để đánh thường trượt; chết thì hụt. Mở bằng nút ? hoặc hiện lần đầu gặp.'],
    ]);
  }
}

// ================= chain of ONE: a skill nobody answers (owner 2026-12-10 "chiêu k chain thì sao?") =================
// Rule: no centre stage for a 1-link chain. The card goes to the chain column, the other side gets its answer window,
// on pass the link resolves right on the board (caster VFX → target), no dimming. ?t= seconds, 0..4.2
if (S === 'c1') {
  const TQ = new URLSearchParams(location.search).get('t'), T = TQ == null ? 2.2 : +TQ;
  const ez = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u;
  sc.classList.add('c4'); const hit = T > 3.0, hpNow = hit ? 190 : 310;
  EN[2] = { ...EN[2], hp: [hpNow, 440] };
  board({ us: { 0: { cls: T < 3.6 ? 'glow-g' : '' } }, en: { 2: { cls: T > 1.0 && T < 3.6 ? 'tgt-hot' : '' } } });
  const link = { n: 1, side: 'us', card: C.lirienQ, name: 'Mũi Pha Lê', who: 'Lirien dùng', to: '→ Noctua · 120 sát thương' };
  const inCol = T > 0.9 && T < 3.6;
  col(inCol ? [link] : [], null, T < 1.0 ? `<div class="row"><div class="btn"><span>Kết thúc lượt</span></div></div>` :
    T < 2.4 ? `<div class="row"><div class="timer" style="border-color:#ff8a7a"><b>${Math.max(1, Math.ceil(10 - (T - 1) * 5))}</b></div><div class="btn off"><span>Lượt Bot</span></div></div>` :
    `<div class="row"><div class="btn off"><span>Đang giải</span></div></div>`);
  // 0 – .9: the card leaves the hand, rides to Lirien, then shrinks into the chain column
  const H0 = { x: 760, y: 930, w: 140, r: -2 }, AT = { x: CX(0), y: HY('us') - 20, w: 170, r: 0 }, COLP = { x: 1600, y: 280, w: 50, r: 0 };
  const mix = (A, B, u) => ({ x: lerp(A.x, B.x, u), y: lerp(A.y, B.y, u), w: lerp(A.w, B.w, u), r: lerp(A.r, B.r, u) });
  if (T < 0.9) { const p = T < .5 ? mix(H0, AT, ez(T / .5)) : mix(AT, COLP, ez((T - .5) / .4)); const e = add(h('div', 'stage', `left:${p.x - p.w / 2}px;top:${p.y - p.w * 495 / 324 / 2}px;width:${p.w}px;transform:rotate(${p.r}deg);filter:drop-shadow(0 0 16px #ffe7a8)`)); e.appendChild(card(C.lirienQ, p.w)); }
  if (T >= 0.9 && T < 3.6) { // aim line stays while the link waits
    const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080); svg.style.zIndex = 12;
    const sx = CX(0), sy = HY('us') - 40, tx = CX(2), ty = HY('en') + 30;
    svg.innerHTML = `<path d="M${sx} ${sy} Q${(sx + tx) / 2 - 40} ${Math.min(sy, ty) - 30} ${tx} ${ty}" stroke="#7fb8ff" stroke-width="6" fill="none" stroke-dasharray="2 14" stroke-linecap="round" opacity="${T > 2.4 ? .3 : .9}"/>`;
    add(h('div', 'num b', `left:${(sx + 2 * ((sx + tx) / 2 - 40) + tx) / 4 - 20}px;top:${(sy + 2 * (Math.min(sy, ty) - 30) + ty) / 4 - 20}px`, '1'));
  }
  // 2.4 – 3.0: the shot flies (painted streak), 3.0: hit flare + damage number
  if (T > 2.4 && T < 3.0) { const u = ez((T - 2.4) / .6), x = lerp(CX(0), CX(2), u), y = lerp(HY('us') - 40, HY('en') + 30, u);
    add(h('img', '', `position:absolute;left:${x}px;top:${y}px;width:380px;transform:translate(-50%,-50%) rotate(${Math.atan2(HY('en') - HY('us'), CX(2) - CX(0)) * 57.3}deg);z-index:14;mix-blend-mode:screen;filter:${BLUE}`)).src = 'fx/streak.png'; }
  if (T > 3.0 && T < 3.4) add(h('img', '', `position:absolute;left:${CX(2)}px;top:${HY('en')}px;width:${300 + (T - 3) * 400}px;transform:translate(-50%,-50%);z-index:14;mix-blend-mode:screen;opacity:${1 - (T - 3) / .4}`)).src = 'fx/flare.png';
  if (T > 3.0 && T < 4.2) add(h('div', 'dmg', `left:${CX(2)}px;top:${HY('en') - 40 - (T - 3) * 40}px;opacity:${1 - Math.max(0, T - 3.8) / .4}`, '−120'));
  const msg = T < 0.9 ? `<b class="g">Lirien</b> dùng <b>Mũi Pha Lê</b> → Noctua` : T < 2.0 ? `<b class="g">Lirien</b> dùng Mũi Pha Lê → Noctua · <b class="r">Bot có thể trả lời</b>` : T < 2.4 ? `<b class="r">Bot</b> bỏ qua · chuỗi giải` : T < 3.0 ? `Mũi Pha Lê bay tới <b>Noctua</b>` : `Mũi Pha Lê trúng <b>Noctua</b> · −120`;
  hand(T < 0.5 ? HAND : HAND.filter((_, i) => i !== 1), { info: '' });
  if (TQ == null) {
    N(1, 600, 96); N(2, 1440, 160); N(3, CX(1) - 20, 380); N(4, 1480, 790);
    legend('Chuỗi 1 mắt · chiêu không ai trả lời', 'Không có sân khấu, không tối sân. Lá về cột chuỗi, đối thủ có quyền trả lời, bỏ qua thì chiêu giải ngay trên bàn. Sân khấu giữa bàn chỉ bật khi chuỗi có từ 2 mắt.', [
      ['Dải báo', 'Ai dùng gì nhắm ai; rồi "Bot có thể trả lời"; rồi "Bot bỏ qua · chuỗi giải"; rồi kết quả.'],
      ['Cột chuỗi', 'Mắt 1 nằm đó trong lúc chờ. Nút đổi thành "Chờ Bot trả lời" kèm đồng hồ của Bot.'],
      ['Đường nhắm', 'Đường chấm xanh Lirien → Noctua, huy hiệu số 1, giữ nguyên tới khi giải.'],
      ['Khi giải', 'VFX bay từ giữa thẻ Lirien tới Noctua, chớp sáng, số −120, thanh máu tụt. Mắt rời cột chuỗi.'],
    ]);
  }
}

// ================= bld: using cards, aiming and building a chain BEFORE it resolves (owner 2026-12-10 "demo ux ui cách sử dụng bài, cách target để xây chain") =================
// Show, don't tell: no banners or captions; a pointer shows what the player does. Story: Lirien Q -> Noctua (1), Bot answers Noctua Q -> Solenne (2),
// you answer Solenne Q (auto-target: the hero opposite) -> Noctua (3), Bot passes, the chain closes and the stage takes over.
if (S === 'bld') {
  const TQ = new URLSearchParams(location.search).get('t'), T = TQ == null ? 7.6 : +TQ;
  const ez = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u, seg = (a, b) => ez((T - a) / (b - a));
  sc.classList.add('c4'); sc.classList.add('ic');
  US.splice(0, 4, { id: 'lirien', name: 'Lirien', role: 'mage', hp: [330, 330] }, { id: 'valbrand', name: 'Valbrand', role: 'fighter', hp: [212, 450] },
    { id: 'solenne', name: 'Solenne', role: 'tank', hp: [380, 500] }, { id: 'aurelle', name: 'Aurelle', role: 'mage', hp: [320, 320] });
  const P = R + 'art/', L = [
    { n: 1, side: 'us', card: C.lirienQ, name: 'Mũi Pha Lê', who: 'Lirien dùng', to: '→ Noctua · 120', by: P + 'lirien/final/portrait.jpg', at: 3.25 },
    { n: 2, side: 'en', card: C.noctQ, name: 'Mũi Kim', who: 'Noctua dùng', to: '→ Solenne · 52', by: P + 'noctua/final/portrait.jpg', at: 6.3 },
    { n: 3, side: 'us', card: C.solQ, name: 'Đập Bình Minh', who: 'Solenne dùng', to: '→ Noctua · Choáng', by: P + 'solenne/final/portrait.jpg', at: 9.7 },
  ];
  const closing = T > 11.6, phase = T < 3.4 ? 'aim1' : T < 5.6 ? 'bot1' : T < 6.5 ? 'botplay' : T < 9.0 ? 'ans' : T < 9.8 ? 'play3' : T < 11.6 ? 'bot2' : 'close';
  const hover1 = T > 1.4 && T < 2.0 ? 0 : T >= 2.0 && T < 3.0 ? 2 : -1;
  board({
    us: { 0: { cls: phase === 'aim1' && T > 0.8 ? 'glow-g' : '' }, 2: { cls: phase === 'play3' ? 'glow-g' : '' } },
    en: Object.fromEntries([0, 1, 2, 3].map(i => [i, { cls: (phase === 'aim1' && T > 0.8 && T < 3.0 ? (i === hover1 ? 'tgt-hot' : 'tgt-ok') : '') || (phase === 'play3' && i === 2 ? 'tgt-hot' : '') || ((phase === 'botplay' && i === 2) ? 'glow-r' : '') }])),
  });
  if (closing) sc.classList.add('dimall');
  // chain column: links appear when their card lands
  const shown = L.filter(l => T >= l.at - 0.35);
  const cnt = Math.max(1, Math.ceil(10 - (T - (phase === 'ans' ? 6.5 : phase === 'bot2' ? 9.8 : 3.4)) * (phase === 'ans' ? 4 : 5)));
  const ACT = phase === 'aim1' ? `<div class="row"><div class="btn"><span>Kết thúc lượt</span></div></div>`
    : phase === 'bot1' || phase === 'bot2' ? `<div class="row"><div class="timer" style="background:conic-gradient(#ff8a7a 0 ${cnt * 36}deg,#243049 ${cnt * 36}deg)"><b>${cnt}</b></div><div class="btn off"><span>Lượt Bot</span></div></div>`
    : phase === 'ans' ? `<div class="row"><div class="timer" style="background:conic-gradient(var(--teal) 0 ${cnt * 36}deg,#243049 ${cnt * 36}deg)"><b>${cnt}</b></div><div class="btn ${T > 7.6 ? 'teal' : 'off'}"><span>Bỏ qua</span></div></div>`
    : phase === 'close' ? `<div class="row"><div class="btn off"><span>Đang giải</span></div></div>` : `<div class="row"><div class="btn off"><span>…</span></div></div>`;
  col(shown, null, ACT); { const em = sc.querySelector('.chain .empty'); if (em) em.remove(); }
  const E = [...sc.querySelectorAll('.lk')].reverse();
  E.forEach((e, i) => { const l = shown[i]; add(h('div', 'face ' + (l.side === 'en' ? 'r' : 'b'), 'width:34px;height:34px', `<img src="${l.by}">`), e);
    if (T < l.at) e.style.opacity = 0; else if (T < l.at + .4) e.style.boxShadow = `0 0 0 3px ${l.side === 'en' ? '#ff6b5c' : '#5fa8ff'},0 0 26px ${l.side === 'en' ? 'rgba(255,90,70,.7)' : 'rgba(80,150,255,.7)'}`; });
  const colPt = i => { const r = E[i].querySelector('.mini').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };
  // hand: playable cards lit in the main phase; only Quick cards while answering
  const HS = { aim1: T < 0.5 ? ['', 'play', 'play', 'play', '', 'play', 'play'] : ['dim', T < 3.0 ? 'sel' : 'dim', 'dim', 'dim', 'dim', 'dim', 'dim'],
    ans: ['dim', 'dim', 'play', 'dim', 'dim', T > 8.0 ? 'sel' : 'play', 'play'] }[phase] || Array(7).fill('dim');
  hand(HAND, { state: HS, info: '' });
  const hcs = sc.querySelectorAll('.hc'); if (T > 0.8) hcs[1].style.opacity = 0; if (T > 8.6) hcs[5].style.opacity = 0;
  const hc = i => { const r = hcs[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // mana preview while aiming, then spent
  const mv = T < 3.1 ? 90 : T < 9.4 ? 65 : 40, orbS = sc.querySelector('.mana .orb > span'); if (orbS) orbS.textContent = mv; { const tt = sc.querySelector('.mana .t'); if (tt) tt.innerHTML = tt.innerHTML.replace('90 / 200', mv + ' / 200'); }
  if ((phase === 'aim1' && T > 0.8 && T < 3.1) || (phase === 'play3' && T < 9.4)) sc.querySelector('.mana .orb').insertAdjacentHTML('beforeend', '<small>−25</small>');
  const flyCard = (c, x, y, w, rot = 0, glow = '#ffe7a8', z = 22) => { const e = add(h('div', 'stage', `left:${x - w / 2}px;top:${y - w * 495 / 324 / 2}px;width:${w}px;transform:rotate(${rot}deg);z-index:${z};filter:drop-shadow(0 12px 18px rgba(0,0,0,.7)) drop-shadow(0 0 12px ${glow})`)); e.appendChild(card(c, w)); return e; };
  const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); svg.setAttribute('class', 'ov'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080); svg.style.zIndex = 12;
  let paths = '';
  const curve = (sx, sy, tx, ty, col, op = 1, dash = '2 14', w = 7) => { const mx = (sx + tx) / 2 - 50, my = Math.min(sy, ty) - 40; paths += `<path d="M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${op}" style="filter:drop-shadow(0 0 8px ${col})"/>`; return { x: (sx + 2 * mx + tx) / 4, y: (sy + 2 * my + ty) / 4 }; };
  // pointer path
  let ptr = null, press = false;
  const LI = { x: CX(0), y: HY('us') - 30 }, NO = { x: CX(2), y: HY('en') + 10 }, PY = { x: CX(0), y: HY('en') + 10 }, SO = { x: CX(2), y: HY('us') - 30 };
  if (phase === 'aim1') {
    const h1 = hc(1);
    if (T < 0.8) ptr = { x: lerp(980, h1.x, seg(0, .6)), y: lerp(1050, h1.y + 30, seg(0, .6)) }, press = T > 0.62;
    else if (T < 1.4) ptr = { x: lerp(h1.x, PY.x + 30, seg(.8, 1.4)), y: lerp(h1.y - 60, PY.y + 40, seg(.8, 1.4)) }, press = true;
    else if (T < 2.0) ptr = { x: PY.x + 30, y: PY.y + 40 }, press = true;
    else if (T < 2.6) ptr = { x: lerp(PY.x + 30, NO.x + 20, seg(2.0, 2.5)), y: NO.y + 40 }, press = true;
    else ptr = { x: NO.x + 20, y: NO.y + 40 }, press = T < 3.0;
    if (T > 0.8 && T < 3.0) { // dragging: dotted aim curve from Lirien's card centre, the card rides with the pointer, valid targets ringed
      curve(LI.x, LI.y, ptr.x, ptr.y, '#ffd27a');
      [0, 1, 2, 3].forEach(i => RING(CX(i), HY('en'), i === hover1 ? 300 : 220, i === hover1 ? 1 : .5, RED, 12));
      if (hover1 >= 0) { const hp = sc.querySelectorAll('.lane')[hover1].querySelector('.hp'), cur = EN[hover1].hp, d = hover1 === 2 ? 120 : 120;
        hp.insertAdjacentHTML('beforeend', `<b class="ghost" style="left:${100 * Math.max(0, cur[0] - d) / cur[1]}%;width:${100 * Math.min(d, cur[0]) / cur[1]}%"></b>`);
        add(h('div', 'dmg', `left:${CX(hover1)}px;top:${HY('en') - 40}px;z-index:16`, '−120')); }
      if (T < 1.4) { const u = seg(.8, 1.4); flyCard(C.lirienQ, lerp(h1.x, ptr.x + 70, u), lerp(h1.y - 60, ptr.y - 20, u), lerp(140, 96, u), 6); }
      else flyCard(C.lirienQ, ptr.x + 70, ptr.y - 20, 96, 6);
    }
    if (T >= 3.0) { // released on Noctua: snap flash, the card shrinks into the chain column as link 1
      const u = seg(3.0, 3.3), c0 = colPt(0); flyCard(C.lirienQ, lerp(NO.x + 70, c0.x, u), lerp(NO.y - 20, c0.y, u), lerp(96, c0.w, u), lerp(6, 0, u));
      if (T < 3.25) RING(NO.x, NO.y, 260 + (T - 3) * 300, 1 - (T - 3) * 3, BLUE, 13);
    }
  }
  // standing aim lines of the open links, numbered
  const line = (n, a, b, c, from) => { if (T < from) return; const m = curve(a.x, a.y, b.x, b.y, c, closing ? .25 : .85, '2 14', 6); add(h('div', 'num ' + (c === '#ff6b5c' ? 'r' : 'b'), `left:${m.x - 20}px;top:${m.y - 20}px;opacity:${closing ? .35 : 1}`, n)); };
  line(1, { x: LI.x, y: LI.y - 10 }, { x: NO.x - 30, y: NO.y + 20 }, '#5fa8ff', 3.3);
  line(2, { x: NO.x + 10, y: NO.y + 40 }, { x: SO.x + 10, y: SO.y - 10 }, '#ff6b5c', 6.35);
  line(3, { x: SO.x + 40, y: SO.y - 10 }, { x: NO.x + 40, y: NO.y + 40 }, '#5fa8ff', 9.75);
  // Bot answers: its card pops at the Bot plate, rides to Noctua, then joins the chain as link 2
  if (phase === 'botplay') { const c1 = colPt(1), B0 = { x: 150, y: 60 };
    if (T < 5.9) { const u = seg(5.6, 5.9); flyCard(C.noctQ, lerp(B0.x, NO.x, u), lerp(B0.y + 40, NO.y - 40, u), lerp(70, 130, u), 0, '#ff8a7a'); }
    else { const u = seg(5.9, 6.3); flyCard(C.noctQ, lerp(NO.x, c1.x, u), lerp(NO.y - 40, c1.y, u), lerp(130, c1.w, u), 0, '#ff8a7a'); } }
  // your answer: pointer to the Quick card Đập Bình Minh; it targets the hero opposite, so one tap plays it (no drag)
  if (phase === 'ans') { const h5 = hc(5); ptr = { x: lerp(1000, h5.x, seg(7.0, 7.9)), y: lerp(1050, h5.y + 20, seg(7.0, 7.9)) }; press = T > 8.4; }
  if (phase === 'play3') { const c2 = colPt(2), h5 = hc(5);
    RING(NO.x, NO.y, 290, 1, RED, 12); RING(NO.x, NO.y, 180, .8, RED, 12);
    if (T < 9.3) { const u = seg(9.0, 9.3); flyCard(C.solQ, lerp(h5.x, SO.x, u), lerp(h5.y - 60, SO.y - 60, u), lerp(140, 150, u), 0); curve(SO.x + 40, SO.y - 10, NO.x + 40, NO.y + 40, '#ffd27a', seg(9.0, 9.3)); }
    else { const u = seg(9.35, 9.7); flyCard(C.solQ, lerp(SO.x, c2.x, u), lerp(SO.y - 60, c2.y, u), lerp(150, c2.w, u), 0); }
    ptr = { x: h5.x, y: h5.y + 20 }; press = T < 9.1; }
  // Bot passes: its plate dims a moment with a pass mark; the chain closes and the stage begins (board dims, links lift out of the column)
  if (T > 11.0 && T < 12.2) add(h('div', 'abs', `left:150px;top:96px;z-index:30;font-family:Spectral;font-weight:700;font-size:20px;color:#cfd6e6;background:rgba(10,13,26,.85);border:1.5px solid #59627f;border-radius:10px;padding:4px 14px;opacity:${seg(11.0, 11.2) * (1 - seg(11.9, 12.2))}`, 'Bỏ qua'));
  if (closing) E.forEach((e, i) => { const u = seg(11.7 + i * .12, 12.3 + i * .12), c = colPt(i); e.style.opacity = 1 - u;
    flyCard(shown[i].card, lerp(c.x, 520 + i * 150, u), lerp(c.y, 540, u), lerp(c.w, 150, u), lerp(0, (i - 1) * 6, u), shown[i].side === 'en' ? '#ff8a7a' : '#8fc0ff', 24); });
  svg.innerHTML = paths;
  if (ptr) { const d = add(h('div', 'abs', `left:${ptr.x}px;top:${ptr.y}px;width:${press ? 30 : 38}px;height:${press ? 30 : 38}px;transform:translate(-50%,-50%);border-radius:50%;background:rgba(255,255,255,${press ? .55 : .3});border:3px solid #fff;box-shadow:0 0 14px rgba(255,255,255,.8),0 4px 10px #000;z-index:40`)); }
}
