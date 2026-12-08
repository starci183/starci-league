// Mockup helpers for the match-v2 UX visualize (HTML only, rendered to PNG with headless Chrome).
const ROOT = "../../../";
const P = (id) => `${ROOT}${id}/final/portrait.jpg`;
const S = (id) => `${ROOT}spells/${id}.png`;
const K = (hero, file) => `${ROOT}${hero}/final/${file}.png`;
const at = (x, y, w, h) => `left:${x}px;top:${y}px;${w ? `width:${w}px;` : ""}${h ? `height:${h}px;` : ""}`;
const CHIP = { stun: ["#ffd54a", "#241800"], shield: ["#cfe6ff", "#0a2040"], poison: ["#7be07b", "#062"], buff: ["#3fe0d0", "#032"], bad: ["#ff6b6b", "#300"] };
const chip = ([kind, text]) => `<div class="chip" style="background:${CHIP[kind][0]};color:${CHIP[kind][1]}">${text}</div>`;
/** A hero card on the board. */
const hero = (h) => {
  const pct = Math.round((h.hp / h.max) * 100), sh = h.shield ? Math.min(100 - pct, Math.round((h.shield / h.max) * 100)) : 0;
  return `<div class="hero ${h.foe ? "foe" : ""}" style="${at(h.x, h.y)}${h.css || ""}">
    <div class="pic ${h.dead ? "dead" : ""}" style="background-image:url(${P(h.id)})"></div>
    <div class="nm">${h.name}</div>
    <div class="hpbar"><div class="hp" style="width:${pct}%"></div>${sh ? `<div class="sh" style="left:${pct}%;width:${sh}%"></div>` : ""}<div class="t">${h.dead ? "Đã gục" : `${h.hp}/${h.max}${h.shield ? ` +${h.shield}` : ""}`}</div></div>
    <div class="chips">${(h.chips || []).map(chip).join("")}</div>
    <div style="position:absolute;top:-14px;left:50%;transform:translateX(-50%);padding:2px 10px;border-radius:10px;background:#10172b;border:2px solid #c9a24a;font-size:15px;font-weight:800;color:#f3cf6b;white-space:nowrap">${h.role}</div>
    ${h.dead ? `<div style="position:absolute;top:46px;left:0;right:0;text-align:center;font-size:24px;font-weight:900;color:#fff;filter:none;text-shadow:0 0 6px #000">Hồi sinh sau<br>${h.dead} vòng</div>` : ""}
  </div>`;
};
const locked = (x, y, text) => `<div class="lane" style="${at(x, y)};display:flex;align-items:center;justify-content:center;text-align:center;font-size:22px;color:#6f7aa0;font-weight:700;border-style:dashed">Đường khoá<br>${text}</div>`;
/** A card in hand or a chain icon. */
const card = (c) => `<div class="card ${c.cls || ""}" style="${at(c.x, c.y, c.w, c.h)}${c.css || ""}">
  <div class="art" style="background-image:url(${c.art})"></div>${c.mana !== undefined ? `<div class="mana">${c.mana}</div>` : ""}
  ${c.quick ? `<div class="qk">Nhanh</div>` : ""}${c.temp ? `<div class="tmp">Tạm</div>` : ""}
  <div class="cn">${c.name}</div><div class="ct">${c.type}</div></div>`;
const co = (n, x, y) => `<div class="co" style="${at(x, y)}">${n}</div>`;
const zone = (x, y, w, h) => `<div class="zone" style="${at(x, y, w, h)}"></div>`;
const mana = (cur, max, x, y, w, label) => `<div class="manabar" style="position:absolute;${at(x, y, w)}"><div class="f" style="width:${(cur / max) * 100}%"></div><div class="t">${label || `Mana ${cur}/${max}`}</div></div>`;
const PHASES = ["Rút bài", "Chuẩn bị", "Chính", "Kết thúc"];
const phase = (on) => `<div class="phase">${PHASES.map((p, i) => `<div class="ph ${i === on ? "on" : ""}">${i + 1}. ${p}</div>`).join("")}</div>`;
const link = (l, i, top) => `<div class="link ${l.side} ${l.st || ""}" style="top:${top}px"><div class="no">${i}</div><div class="ic" style="background-image:url(${l.art})"></div><div class="tx"><b>${l.name}</b><br>${l.text}</div></div>`;
const arrow = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) - 20, a = Math.atan2(dy, dx); return `<div class="arrow" style="${at(x1, y1, len)};transform:rotate(${a}rad)"></div>`; };
const legend = (items) => `<div class="legend">${items.map(([n, b, t]) => `<div class="li"><div class="co">${n}</div><div><b>${b}</b>: ${t}</div></div>`).join("")}</div>`;
const LX = (i) => 322 + i * 224;
const FOE_Y = 96, ME_Y = 474;
const FOES = () => [
  { lane: 1, id: "pyrra", name: "Pyrra", role: "Xạ thủ", hp: 210, max: 340, chips: [["stun", "Choáng 1"]] },
  { lane: 2, id: "ravessa", name: "Ravessa", role: "Sát thủ", hp: 320, max: 320 },
  { lane: 3, id: "mordrek", name: "Mordrek", role: "Đỡ đòn", hp: 0, max: 480, dead: 2 },
];
const MINE = () => [
  { lane: 1, id: "seluna", name: "Seluna", role: "Hỗ trợ", hp: 375, max: 375, chips: [["buff", "Tăng công 2"]] },
  { lane: 2, id: "aurelle", name: "Aurelle", role: "Pháp sư", hp: 250, max: 370, chips: [["poison", "Độc 2"]] },
  { lane: 3, id: "brannoch", name: "Brannoch", role: "Đấu sĩ", hp: 460, max: 460, shield: 0 },
];
const HAND = () => [
  { art: S("barrier"), name: "Lá Chắn", type: "Phép · 1 tướng mình", mana: 20, quick: true },
  { art: S("ignite"), name: "Thiêu Đốt", type: "Phép · 1 địch", mana: 25 },
  { art: K("seluna", "q-falling-star"), name: "Ánh Trăng", type: "Chiêu Q · Seluna", mana: 30 },
  { art: S("undying"), name: "Bất Khuất", type: "Phép · 1 tướng mình", mana: 35, quick: true },
  { art: K("brannoch", "e-timber-hook"), name: "Móc Gỗ", type: "Chiêu E · Brannoch", mana: 25 },
  { art: K("aurelle", "q-light-bind"), name: "Light Bind", type: "Chiêu Q · Aurelle", mana: 0, temp: true, quick: true },
];
/** The whole match screen. o: { phaseOn, turn, foes, mine, hand, links, chainNote, buttons, log, extra, foeMana, myMana } */
const board = (o) => {
  const foes = o.foes || FOES(), mine = o.mine || MINE(), hand = o.hand || HAND();
  const lanesHtml = [0, 1, 2, 3, 4].map((i) => {
    const f = foes.find((h) => h.lane === i), m = mine.find((h) => h.lane === i);
    const lockTxt = i === 0 ? "mở ở vòng 21" : "mở ở vòng 30";
    return (f ? `<div class="lane" style="${at(LX(i) - 8, FOE_Y - 6)}"></div>` + hero({ ...f, foe: true, x: LX(i), y: FOE_Y }) : locked(LX(i) - 8, FOE_Y - 6, lockTxt))
      + (m ? `<div class="lane" style="${at(LX(i) - 8, ME_Y - 6)}"></div>` + hero({ ...m, x: LX(i), y: ME_Y }) : locked(LX(i) - 8, ME_Y - 6, lockTxt))
      + `<div class="abs" style="${at(LX(i) - 8, 384, 212)};text-align:center;font-size:21px;font-weight:800;color:#8fe9ff">Đường ${i + 1}</div>`;
  }).join("");
  const links = o.links || [];
  const chain = `<div class="chainz" style="${at(1460, 92, 446, 470)}">
    <div style="padding:10px 16px;font-size:28px;font-weight:900;color:#ffd54a">CHUỖI <span style="font-size:19px;color:#c8d2f0;font-weight:600">· lá mới ở trên</span></div>
    ${links.length ? links.map((l, i) => link(l, i + 1, 60 + (links.length - 1 - i) * 106)).join("") : `<div style="position:absolute;top:200px;left:0;right:0;text-align:center;font-size:26px;color:#6f7aa0">Chưa có chuỗi</div>`}
    ${o.chainNote ? `<div style="position:absolute;bottom:10px;left:14px;right:14px;padding:8px;border-radius:10px;background:#0008;font-size:22px;font-weight:800;text-align:center;color:${o.chainNoteColor || "#3fe0d0"}">${o.chainNote}</div>` : ""}
  </div>`;
  const log = `<div class="chainz" style="${at(1460, 574, 446, 184)};padding:10px 16px;font-size:19px;line-height:27px;color:#c8d2f0">
    <div style="font-size:22px;font-weight:900;color:#ffd54a">NHẬT KÝ <span style="font-size:16px;color:#7d89b0">(chạm để xem hết)</span></div>
    ${(o.log || ["Seluna dùng Ánh Trăng lên Pyrra: 60 sát thương", "Pyrra bị Choáng 1 lượt", "Đối thủ rút 2 lá từ bộ bài", "Aurelle trúng Độc (2 lượt)"]).map((t) => `<div>• ${t}</div>`).join("")}</div>`;
  const handHtml = hand.map((c, i) => card({ ...c, x: 330 + i * 166, y: 836 })).join("");
  const lasting = hand.filter((c) => !c.temp).length;
  return `<div class="frame">
  <div class="top">
    <div class="btn ghost abs" style="${at(14, 12, 120, 52)};font-size:24px">Menu</div>
    <div class="abs" style="${at(150, 8, 520)};font-size:22px;font-weight:800;color:#ff8f8f">Đối thủ: Bot</div>
    <div class="abs" style="${at(150, 38, 600)};font-size:20px;color:#c8d2f0">Mạng <b style="color:#fff">6/7</b> · Trên tay <b style="color:#fff">5 lá</b>
      ${[0, 1, 2, 3, 4].map((i) => `<span style="display:inline-block;width:16px;height:24px;margin-left:3px;vertical-align:middle;border-radius:3px;border:2px solid #c9a24a;background:#283a6e"></span>`).join("")}</div>
    <div class="abs" style="${at(640, 6, 640)};text-align:center;font-size:24px;font-weight:900;color:${o.turnColor || "#5ee08a"}">${o.turn || "Vòng 13 · LƯỢT CỦA BẠN"}</div>
    <div class="abs" style="left:680px;top:38px">${phase(o.phaseOn ?? 2)}</div>
    <div class="abs" style="${at(1300, 8, 460)};font-size:22px;font-weight:800;text-align:right;color:#8fd0ff">Bạn: Mạng 7/7</div>
    <div class="abs" style="${at(1300, 38, 460)};font-size:20px;text-align:right;color:#c8d2f0">Mộ của bạn 6 lá</div>
    <div class="btn abs" style="${at(1844, 12, 60, 52)};border-radius:50%;font-size:32px">?</div>
  </div>
  <div class="chainz" style="${at(12, 92, 290, 368)};padding:12px">
    <div style="font-size:22px;font-weight:900;color:#ff8f8f">ĐỐI THỦ</div>
    ${mana(o.foeMana ?? 60, 200, 12, 44, 266, `Mana ${o.foeMana ?? 60}/200`)}
    <div class="pile" style="${at(16, 98)};transform:scale(.62);transform-origin:0 0"><div class="n">28</div></div>
    <div class="abs" style="${at(16, 220, 90)};font-size:17px;text-align:center">Bộ bài</div>
    <div class="abs" style="${at(110, 98, 82, 114)};border-radius:10px;border:3px solid #7d89b0;background:url(${S("frost")}) center/cover;opacity:.8"></div>
    <div class="abs" style="${at(104, 220, 96)};font-size:17px;text-align:center">Mộ 7</div>
    <div class="abs" style="${at(204, 98, 74, 114)};border-radius:10px;border:3px dashed #7d89b0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:14px;color:#7d89b0">Ô triệu hồi trống</div>
    <div class="abs" style="${at(200, 220, 84)};font-size:15px;text-align:center">Triệu hồi</div>
    <div class="abs" style="${at(16, 262, 260)};font-size:17px;line-height:24px;color:#c8d2f0">Chạm vào chồng bài hoặc mộ để xem số lá và lá trên cùng.</div>
  </div>
  <div class="chainz" style="${at(12, 470, 290, 290)};padding:12px">
    <div style="font-size:22px;font-weight:900;color:#8fd0ff">ĐỘI BẠN</div>
    <div class="abs" style="${at(16, 48, 120, 160)};border-radius:12px;border:3px solid #4fb6ff;background:#1c2442;text-align:center;font-size:17px;padding-top:6px">
      <div style="width:100px;height:90px;margin:0 auto;border-radius:8px;background:url(${S("sanctuary")}) center/cover"></div>Cây Táo<br><b>80/80</b></div>
    <div class="abs" style="${at(16, 214, 120)};font-size:16px;text-align:center">Ô triệu hồi phụ</div>
    <div class="abs" style="${at(156, 48, 120, 160)};border-radius:12px;border:3px solid #7d89b0;background:url(${S("ignite")}) center/cover"></div>
    <div class="abs" style="${at(156, 214, 120)};font-size:16px;text-align:center">Mộ: 6 lá</div>
  </div>
  <div class="abs" style="${at(322, 380, 1112, 90)};border-radius:40px;background:linear-gradient(90deg,#0d6d77,#21b8c0,#0d6d77);opacity:.35"></div>
  ${lanesHtml}
  ${mana(o.myMana ?? 85, 200, 330, 778, 820, `Mana đội bạn ${o.myMana ?? 85}/200 · +5 mỗi lượt`)}
  <div class="abs" style="${at(1164, 774, 280)};font-size:22px;font-weight:800;text-align:right;color:${lasting > 6 ? "#ff6b6b" : "#fff"}">Tay: ${lasting}/6 lá<br><span style="font-size:16px;color:#f3b06b;font-weight:600">lá Tạm không tính</span></div>
  ${handHtml}
  <div class="abs" style="${at(12, 772, 300)}">${o.piles || piles()}</div>
  ${chain}${log}
  <div class="abs" style="${at(1460, 774, 446, 300)}">${o.buttons ?? `<div class="btn gold abs" style="${at(0, 40, 446, 110)};font-size:38px">Kết thúc lượt</div>`}</div>
  ${o.extra || ""}
</div>`;
};
/** The two draw piles, bottom-left. */
const piles = (glow) => `
  <div class="pile" style="${at(10, 6)};${glow ? "box-shadow:0 0 26px 8px #ffd54a,6px 6px 0 #0a0f1e" : ""}"><div style="position:absolute;top:10px;left:0;right:0;text-align:center;font-weight:900;font-size:20px">BỘ BÀI</div><div class="n">29</div></div>
  <div class="pile" style="${at(156, 6)};background:repeating-linear-gradient(135deg,#5a2d6e,#5a2d6e 10px,#43205a 10px,#43205a 20px);${glow ? "box-shadow:0 0 26px 8px #ffd54a,6px 6px 0 #0a0f1e" : ""}"><div style="position:absolute;top:10px;left:0;right:0;text-align:center;font-weight:900;font-size:20px">CHIÊU</div><div class="n" style="font-size:30px">Q E R</div></div>
  <div class="abs" style="${at(0, 206, 150)};font-size:16px;line-height:20px;text-align:center">2 lá phép / đồ</div>
  <div class="abs" style="${at(146, 206, 160)};font-size:16px;line-height:20px;text-align:center">1 chiêu + 1 đánh</div>`;
/** A storyboard row: scaled board on the left, big caption on the right. */
const story = (n, title, lines, html) => `<div style="position:relative;height:720px;width:1920px;border-top:2px solid #2c3760">
  <div style="position:absolute;left:30px;top:24px;width:1190px;height:670px;overflow:hidden;border-radius:10px"><div style="transform:scale(.62);transform-origin:0 0;width:1920px">${html}</div></div>
  <div style="position:absolute;left:1250px;top:30px;width:640px">
    <div style="display:flex;gap:16px;align-items:center"><div class="co" style="position:static;width:64px;height:64px;font-size:34px">${n}</div><div style="font-size:38px;font-weight:900;color:#ffd54a;line-height:44px">${title}</div></div>
    ${lines.map((t) => `<div style="font-size:28px;line-height:38px;margin-top:16px">${t}</div>`).join("")}
  </div></div>`;
const GLOW = "box-shadow:0 0 26px 10px rgba(63,224,208,.9);border-color:#3fe0d0;";
const PICK = "box-shadow:0 0 30px 12px rgba(255,213,74,.95);border-color:#ffd54a;";
const banner = (t, x, y) => `<div class="banner" style="left:${x}px;top:${y}px">${t}</div>`;
