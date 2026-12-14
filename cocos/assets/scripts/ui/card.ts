// Card frames drawn in code (owner, 2026-11-29: no frame images). The spec is art/frames/frames.html (CSS reference) and
// art/frames/cards.json: every rect is given on a 500×700 card, and each card type has a theme of colours. A card is
// built at any width; `k = width / 500` scales the spec. Cocos Graphics has no gradients, so the background gradient is
// drawn as stacked translucent bands and the gem as stacked circles.
import { Color, Graphics, Label, Mask, Node, UITransform } from "cc";
import { box, image, skin, text } from "./kit";

/** The colours of one card type (cards.json "themes"). */
type Theme = { c1: string; c2: string; rim: string; rim2: string; glow: string; plate: string; accent: string };

export type CardTheme =
  | "skill"
  | "skill-quick"
  | "basic"
  | "gold"
  | "item"
  | "item-combined"
  | "spell-normal"
  | "spell-quick"
  | "hero";

const THEMES: Record<CardTheme, Theme> = {
  skill: { c1: "#22306b", c2: "#0c1233", rim: "#a8b8ff", rim2: "#eef1ff", glow: "#4a63ff", plate: "#0d1438", accent: "#b9c6ff" },
  "skill-quick": { c1: "#0f4a50", c2: "#06191d", rim: "#5ee8d6", rim2: "#d8fffa", glow: "#1fd1bd", plate: "#062327", accent: "#7cf0e0" },
  basic: { c1: "#3a3d46", c2: "#16171c", rim: "#d9d3c2", rim2: "#fff8e6", glow: "#9aa0b3", plate: "#1b1c22", accent: "#e8dcc0" },
  gold: { c1: "#6b4a12", c2: "#2a1b05", rim: "#ffd36b", rim2: "#fff1c2", glow: "#ffb020", plate: "#2d1d06", accent: "#ffd978" },
  item: { c1: "#5a3a24", c2: "#22140b", rim: "#d79a63", rim2: "#ffe0c2", glow: "#c06a2a", plate: "#24150b", accent: "#e9b07c" },
  "item-combined": { c1: "#4b1f6e", c2: "#1a0a28", rim: "#f0c95e", rim2: "#fff0c4", glow: "#a25bff", plate: "#1d0b2d", accent: "#f3d27a" },
  "spell-normal": { c1: "#1f5a32", c2: "#0a2013", rim: "#8fe39f", rim2: "#e6ffe9", glow: "#2fbf5a", plate: "#0b2414", accent: "#9ff0ae" },
  "spell-quick": { c1: "#5e5110", c2: "#211c03", rim: "#ffe45c", rim2: "#fffbd0", glow: "#ffd21a", plate: "#251f04", accent: "#ffe878" },
  hero: { c1: "#6a1420", c2: "#26060b", rim: "#f2c65e", rim2: "#fff0c6", glow: "#ff4a5e", plate: "#2a070d", accent: "#f6d27e" },
};

/** The foot badge glyph of each spell kind (cards.json "spellFootBadge"). Spells are only normal or Quick (owner, 2026-11-29). */
const FOOT: Partial<Record<CardTheme, string>> = {
  "spell-normal": "✚",
  "spell-quick": "ϟ",
};

/** A colour from "#rrggbb" with an alpha (0–255). */
const hex = (h: string, a = 255): Color => new Color(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a);
/** A colour between two, t in 0–1. */
const mix = (a: Color, b: Color, t: number): Color =>
  new Color(Math.round(a.r + (b.r - a.r) * t), Math.round(a.g + (b.g - a.g) * t), Math.round(a.b + (b.b - a.b) * t), Math.round(a.a + (b.a - a.a) * t));

/** What a face-up card shows. */
export type CardFace = {
  /** A temporary card ("Tạm" tag on the short card). */
  temp?: boolean;
  theme: CardTheme;
  /** Image under assets/resources for the square art window (path without extension). */
  art?: string;
  name: string;
  /** The type line ("Chiêu · Lirien"). */
  type?: string;
  /** The description text. */
  desc?: string;
  /** The mana gem; 0 shows the grey "free" gem, undefined hides it. */
  mana?: number | string;
  /** The key box (Q, E, R). */
  key?: string;
  quick?: boolean;
  /** A small portrait of the hero who casts the card, on the art window's bottom-right corner (owner, 2026-11-29). */
  hero?: string;
  /** Scales the name and type line (the match hand: names readable at a glance, board v3 2026-12-06). */
  nameScale?: number;
};

/** Spec rect (top-left x, y, w, h on the 500×700 card) → centre point on a card of scale k. */
const at = (k: number, x: number, y: number, w = 0, h = 0): [number, number] => [(x + w / 2 - 250) * k, (350 - (y + h / 2)) * k];

/** Background, double rim and soft top light, shared by every card. */
const drawShell = (g: Graphics, k: number, t: Theme): void => {
  const w = 500 * k;
  const h = 700 * k;
  const r = 36 * k;
  // Outer glow.
  for (let i = 3; i >= 1; i--) {
    g.fillColor = hex(t.glow, 18);
    g.roundRect(-w / 2 - i * 3 * k, -h / 2 - i * 3 * k - 6 * k, w + i * 6 * k, h + i * 6 * k, r + i * 3 * k);
    g.fill();
  }
  // The 165° gradient c1 → c2 over the top 70%, as bands from the top: the first band is a rounded rect (its bottom
  // corners fall under the second band), the others plain rects; below them the c2 base shows.
  g.fillColor = hex(t.c2);
  g.roundRect(-w / 2, -h / 2, w, h, r);
  g.fill();
  const c1 = hex(t.c1);
  const c2 = hex(t.c2);
  const bands = 10;
  const step = (h * 0.7) / bands;
  g.fillColor = c1;
  g.roundRect(-w / 2, h / 2 - 2 * step, w, 2 * step, r);
  g.fill();
  for (let i = 1; i < bands; i++) {
    g.fillColor = mix(c1, c2, i / bands);
    g.rect(-w / 2, h / 2 - (i + 1) * step, w, step + 1);
    g.fill();
  }
  // Soft light over the top 30%.
  g.fillColor = new Color(255, 255, 255, 18);
  g.roundRect(-w / 2, h / 2 - h * 0.3, w, h * 0.3, r);
  g.fill();
  // Double rim: rim line, dark band, rim at 55%.
  g.lineWidth = 3 * k;
  g.strokeColor = hex(t.rim);
  g.roundRect(-w / 2 + 1.5 * k, -h / 2 + 1.5 * k, w - 3 * k, h - 3 * k, r);
  g.stroke();
  g.lineWidth = 6 * k;
  g.strokeColor = mix(hex(t.c2), new Color(0, 0, 0, 255), 0.15);
  g.roundRect(-w / 2 + 6 * k, -h / 2 + 6 * k, w - 12 * k, h - 12 * k, r - 4 * k);
  g.stroke();
  g.lineWidth = 3 * k;
  g.strokeColor = hex(t.rim, 140);
  g.roundRect(-w / 2 + 11 * k, -h / 2 + 11 * k, w - 22 * k, h - 22 * k, r - 8 * k);
  g.stroke();
};

/** The art window frame: rim line and a soft glow; the image itself is a sprite added on top. */
const drawArtFrame = (g: Graphics, k: number, t: Theme, x: number, y: number, s: number): void => {
  const [cx, cy] = at(k, x, y, s, s);
  const sw = s * k;
  for (let i = 3; i >= 1; i--) {
    g.fillColor = hex(t.glow, 26);
    g.roundRect(cx - sw / 2 - i * 4 * k, cy - sw / 2 - i * 4 * k, sw + i * 8 * k, sw + i * 8 * k, 22 * k + i * 4 * k);
    g.fill();
  }
  g.fillColor = new Color(0, 0, 0, 255);
  g.roundRect(cx - sw / 2, cy - sw / 2, sw, sw, 22 * k);
  g.fill();
};

/** Draws a face-up card under `parent`, `width` wide (height = width × 7/5), centred at (x, y). */
export const drawCard = (parent: Node, face: CardFace, width: number, x = 0, y = 0): Node => {
  const k = width / 500;
  const t = THEMES[face.theme];
  const node = box("card", parent, width, width * 1.4, x, y);
  const g = node.addComponent(Graphics);
  drawShell(g, k, t);
  const hero = face.theme === "hero";
  const art = hero ? { x: 24, y: 60, s: 452 } : { x: 24, y: 24, s: 452 };
  drawArtFrame(g, k, t, art.x, art.y, art.s);
  // Plate, type line, description.
  const plate = hero ? { x: 24, y: 560, w: 452, h: 72 } : { x: 24, y: 490, w: 452, h: 52 };
  const [px, py] = at(k, plate.x, plate.y, plate.w, plate.h);
  g.fillColor = hex(t.plate);
  g.roundRect(px - (plate.w * k) / 2, py - (plate.h * k) / 2, plate.w * k, plate.h * k, 16 * k);
  g.fill();
  g.lineWidth = 3 * k;
  g.strokeColor = hex(t.rim);
  g.roundRect(px - (plate.w * k) / 2, py - (plate.h * k) / 2, plate.w * k, plate.h * k, 16 * k);
  g.stroke();
  if (!hero) {
    const [, ty] = at(k, 24, 556, 452, 28);
    g.lineWidth = 2 * k;
    g.strokeColor = hex(t.rim, 115);
    g.moveTo(-226 * k, ty + 14 * k);
    g.lineTo(226 * k, ty + 14 * k);
    g.moveTo(-226 * k, ty - 14 * k);
    g.lineTo(226 * k, ty - 14 * k);
    g.stroke();
    const [, dy] = at(k, 24, 598, 452, 82);
    g.fillColor = new Color(5, 6, 16, 140);
    g.roundRect(-226 * k, dy - 41 * k, 452 * k, 82 * k, 16 * k);
    g.fill();
    g.lineWidth = 2 * k;
    g.strokeColor = hex(t.rim, 100);
    g.roundRect(-226 * k, dy - 41 * k, 452 * k, 82 * k, 16 * k);
    g.stroke();
  }
  // The art itself.
  const [ax, ay] = at(k, art.x, art.y, art.s, art.s);
  if (face.art) image(node, face.art, art.s * k, art.s * k, ax, ay);
  // The caster's small portrait on the art window's bottom-right corner, framed by the rim.
  if (face.hero && !hero) {
    const [hx, hy] = at(k, 476 - 70, 476 - 70);
    const ring = box("hero-ring", node, 150 * k, 150 * k, hx - 6 * k, hy + 6 * k).addComponent(Graphics);
    ring.fillColor = hex(t.c2);
    ring.roundRect(-64 * k, -64 * k, 128 * k, 128 * k, 18 * k);
    ring.fill();
    ring.lineWidth = 4 * k;
    ring.strokeColor = hex(t.rim);
    ring.roundRect(-64 * k, -64 * k, 128 * k, 128 * k, 18 * k);
    ring.stroke();
    image(node, face.hero, 116 * k, 116 * k, hx - 6 * k, hy + 6 * k);
  }
  // Overlays on top of the art: gem, key, Quick badge; the crown of a hero card.
  const g2 = box("marks", node, width, width * 1.4).addComponent(Graphics);
  if (face.mana !== undefined) {
    const [gx, gy] = at(k, 54, 54);
    const free = face.mana === 0;
    const layers: [number, string][] = free
      ? [[42, "#3a3548"], [34, "#6c6680"], [22, "#c9c3d9"], [8, "#ffffff"]]
      : [[42, "#0b2a86"], [34, "#1d4fd6"], [22, "#5fa2ff"], [8, "#d8ecff"]];
    g2.fillColor = hex(t.c2);
    g2.circle(gx, gy, 50 * k);
    g2.fill();
    g2.fillColor = hex(t.rim2);
    g2.circle(gx, gy, 46 * k);
    g2.fill();
    layers.forEach(([r, c], i) => {
      g2.fillColor = hex(c);
      g2.circle(gx - (i > 1 ? 10 * k : 0), gy + (i > 1 ? 10 * k : 0), r * k);
      g2.fill();
    });
    text(node, String(face.mana), gx, gy, { size: Math.max(10, 38 * k), title: true });
  }
  if (face.key) {
    const [kx, ky] = at(k, 416, 16, 68, 52);
    g2.fillColor = hex(t.c2);
    g2.roundRect(kx - 34 * k, ky - 26 * k, 68 * k, 52 * k, 14 * k);
    g2.fill();
    g2.lineWidth = 3 * k;
    g2.strokeColor = hex(t.rim);
    g2.roundRect(kx - 34 * k, ky - 26 * k, 68 * k, 52 * k, 14 * k);
    g2.stroke();
    text(node, face.key, kx, ky, { size: Math.max(10, 28 * k), title: true, color: hex(t.accent) });
  }
  if (face.quick) {
    const [qx, qy] = at(k, 416, 80, 68, 24);
    g2.fillColor = hex("#43d6c4");
    g2.roundRect(qx - 34 * k, qy - 12 * k, 68 * k, 24 * k, 10 * k);
    g2.fill();
    if (k > 0.22) text(node, "NHANH", qx, qy, { size: Math.max(8, 18 * k), title: true, color: hex("#032a26") });
  }
  if (hero) {
    // A small crown (three points on a band), rim2 with a glow.
    const [cx, cy] = at(k, 250, 30);
    g2.fillColor = hex(t.glow, 60);
    g2.circle(cx, cy, 30 * k);
    g2.fill();
    g2.fillColor = hex(t.rim2);
    g2.moveTo(cx - 24 * k, cy - 12 * k);
    g2.lineTo(cx - 24 * k, cy + 10 * k);
    g2.lineTo(cx - 12 * k, cy);
    g2.lineTo(cx, cy + 16 * k);
    g2.lineTo(cx + 12 * k, cy);
    g2.lineTo(cx + 24 * k, cy + 10 * k);
    g2.lineTo(cx + 24 * k, cy - 12 * k);
    g2.close();
    g2.fill();
  } else {
    // The little top bar of the frame.
    g2.fillColor = hex(t.rim2, 200);
    g2.roundRect(-46 * k, 350 * k - 12 * k - 6 * k, 92 * k, 12 * k, 6 * k);
    g2.fill();
  }
  const foot = FOOT[face.theme];
  if (foot) {
    const [fx, fy] = at(k, 250, 684);
    g2.fillColor = hex(t.c2);
    g2.moveTo(fx, fy + 20 * k);
    g2.lineTo(fx + 20 * k, fy);
    g2.lineTo(fx, fy - 20 * k);
    g2.lineTo(fx - 20 * k, fy);
    g2.close();
    g2.fill();
    g2.lineWidth = 3 * k;
    g2.strokeColor = hex(t.rim);
    g2.stroke();
    text(node, foot, fx, fy, { size: Math.max(8, 18 * k), color: hex(t.accent) });
  }
  // Texts.
  const ns = face.nameScale ?? 1;
  text(node, face.name, px, py, { size: Math.max(9, (hero ? 40 : 30) * k * ns), title: true, width: plate.w * k - 8 * k });
  if (!hero && face.type) {
    const [, ty] = at(k, 24, 556, 452, 28);
    text(node, face.type.toUpperCase(), 0, ty, { size: Math.max(7, 20 * k * Math.min(ns, 1.3)), title: true, color: hex(t.accent), width: 440 * k });
  }
  if (!hero && face.desc && k >= 0.3) {
    const [, dy] = at(k, 24, 598, 452, 82);
    // The text shrinks to fit the box.
    const d = text(node, face.desc, 0, dy, { size: Math.max(8, 22 * k), color: new Color(220, 215, 234, 255), width: 430 * k, align: "left" });
    const label = d.getComponent(Label);
    const ui = d.getComponent(UITransform);
    if (label && ui) {
      label.overflow = Label.Overflow.SHRINK;
      ui.setContentSize(430 * k, 76 * k);
    }
  }
  return node;
};

/** A single geometry for the hand, grave and face-down cards. */
export const BACK_RATIO = 1.46;
export const drawCardBack = (parent: Node, width: number, x = 0, y = 0, art = "skin/moon/back-a"): Node => {
  const node = box("card-back", parent, width, width * BACK_RATIO, x, y);
  image(node, art, width, width * BACK_RATIO);
  skin(node, "moon/card", width, width * BACK_RATIO, 0, 0, width / 340);
  return node;
};

/** Match the two inward top corners of the 9-slice. The portrait and the frame
 * share the same clear silhouette, even when a card is lifted over its neighbours. */
export const moonArt = (parent: Node, art: string, w: number, h: number, y: number, k = 1): Node => {
  const clip = box("illustration", parent, w, h, 0, y);
  clip.addComponent(Mask).type = Mask.Type.GRAPHICS_STENCIL;
  const g = clip.getComponent(Graphics)!;
  const l = -w/2, r = w/2, top = h/2, bottom = -h/2, bend = 11*k;
  g.clear();
  g.moveTo(l, bottom);
  g.lineTo(l, top-bend);
  g.quadraticCurveTo(l+bend*.83, top-bend*.83, l+bend, top);
  g.lineTo(r-bend, top);
  g.quadraticCurveTo(r-bend*.83, top-bend*.83, r, top-bend);
  g.lineTo(r, bottom);
  g.close();
  g.fill();
  const side = Math.max(w,h);
  if (art) image(clip,art,side,side);
  const shade = box("fade",clip,w,h).addComponent(Graphics);
  const step = 1.5*k;
  for(let i=0;i<24;i++){
    shade.fillColor = new Color(15,16,29,Math.round(140*(1-i/24)));
    shade.rect(l,bottom+i*step,w,step);
    shade.fill();
  }
  shade.fillColor = new Color(215,187,148);
  shade.rect(l,bottom,w,1.4*k);
  shade.fill();
  return clip;
};

export const drawShortCard = (parent: Node, face: CardFace, width: number, x = 0, y = 0): Node => {
  const h = width * BACK_RATIO;
  const k = width / 150;
  const node = skin(parent, "moon/label", width, h, x, y, 0.45 * k);
  moonArt(node,face.art ?? "",width - 4*k,h - 43*k,19.5*k,k);
  skin(node, "moon/card", width, h, 0, 0, 0.45 * k);
  const disc = (px: number, py: number) => image(node, "skin/moon/medal", 34 * k, 34 * k, px * k, py * k);
  const badge = (v: string, py: number) => text(disc(-54, py), v, 0, 0, { size: 19 * k, title: true, color: new Color(255, 239, 212) });
  if (face.theme === "basic") image(node, "skin/roles/fighter", 35 * k, 35 * k, -54 * k, 89 * k);
  else if (face.key) badge(face.key, 89);
  else image(disc(-54, 89), "skin/moon/spark", 21 * k, 21 * k);
  if (face.quick) image(disc(54, 89), "skin/moon/quick", 22 * k, 22 * k);
  if (face.hero) {
    const portrait = box("caster", disc(54, -48), 29 * k, 29 * k);
    portrait.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
    image(portrait, face.hero, 29 * k, 29 * k);
  }
  if (face.mana !== undefined && face.theme.startsWith("skill")) badge(face.mana === "?" ? "X" : String(face.mana), -48);
  if (face.temp) text(skin(node, "moon/label", 47 * k, 23 * k, 0, 88 * k, 0.22 * k), "Tạm", 0, 0, { title: true, size: 14 * k });
  const name = text(node, face.name, 0, -85 * k, { size: 20 * k, title: true, color: new Color(255, 239, 212), width: 130 * k });
  const label = name.getComponent(Label)!;
  label.enableWrapText = false;
  label.overflow = Label.Overflow.SHRINK;
  name.getComponent(UITransform)!.setContentSize(130 * k, 30 * k);
  return node;
};
