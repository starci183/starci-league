// The team mana orb of the match arena (owner 2026-12-10: "mana đội như kiểu liquid đầy dần tới 200", blue, never violet):
// Moon rim with separate liquid levels for each side. The liquid is painted
// (art/ui/match-v3/fx/liquid-*.png, baked blue into resources/skin/kit5/fx); code only scrolls, tilts, bobs and fades the
// pieces, after orbLiquid() of the approved mockup (art/ui/match-v3/match.js). Motion runs on one wall clock, so the
// orb rebuilt by a render keeps the same wave phase, and the level eases from the last shown level to the new one.
import { _decorator, Color, Component, Graphics, Mask, Node, UIOpacity } from "cc";
import { box, image, text } from "./kit";

const { ccclass } = _decorator;

/** The mockup's orb box (150×173) and its glass (a 128 circle whose centre sits 1.5 px over the box centre). */
const ORB = { w: 150, h: 173, glass: 128, glassDy: 1.5 } as const;
/** Painted wave tiles at the mockup's size: width of one tile, height of the band + body (the pivot is 14 px below the top). */
const FRONT = { path: "skin/kit5/fx/liquid-front", w: 282, h: 190 } as const;
const BACK = { path: "skin/kit5/fx/liquid-back", w: 301, h: 190 } as const;
const BUBBLES = 6;

const clock = (): number => performance.now() / 1000;

@ccclass("ManaLiquid")
class ManaLiquid extends Component {
  target = 0;
  level: { value?: number } = {};
  front: Node | null = null;
  back: Node | null = null;
  frontTiles: Node[] = [];
  backTiles: Node[] = [];
  bubbles: Node[] = [];

  update(dt: number): void {
    const from = this.level.value ?? this.target;
    const shownLevel = Math.abs(this.target - from) < 0.001 ? this.target : from + (this.target - from) * Math.min(1, dt * 3);
    this.level.value = shownLevel;
    const t = clock();
    const G = ORB.glass;
    // glass coordinates of the mockup (top-left origin, y down): lv = the surface line
    const lv = G - shownLevel * G;
    const tilt = Math.sin(t * 2.3) * 7 + Math.sin(t * 5.1) * 1.5;
    const bob = Math.sin(t * 3.1) * 2;
    const toY = (gy: number): number => G / 2 - gy;
    if (this.front) {
      this.front.setPosition(0, toY(lv + bob));
      this.front.angle = -tilt;
      const off = -((t * 46) % FRONT.w);
      this.frontTiles.forEach((n, k) => n.setPosition(off + (k - 1) * FRONT.w + FRONT.w / 2, 14 - FRONT.h / 2));
    }
    if (this.back) {
      this.back.setPosition(0, toY(lv - bob - 4));
      this.back.angle = tilt * 0.7;
      const off = (t * 30) % BACK.w;
      this.backTiles.forEach((n, k) => n.setPosition(off + (k - 2) * BACK.w + BACK.w / 2, 14 - BACK.h / 2));
    }
    this.bubbles.forEach((n, i) => {
      const per = 2.2 + i * 0.37;
      const k = ((t + i * 0.83) % per) / per;
      const sz = 5 + ((i * 3) % 9);
      const x = 22 + ((i * 37) % 84) + Math.sin(t * 4 + i) * 4;
      const y = G - k * (G - lv - 6);
      n.setPosition(x + sz / 2 - G / 2, toY(y + sz / 2));
      const op = n.getComponent(UIOpacity);
      if (op) op.opacity = Math.round(255 * Math.min(1, k * 4) * (1 - Math.max(0, k - 0.85) / 0.15));
    });
  }
}

/**
 * The orb at (x, y), `scale` of the mockup's 150×173 size, filled to `mana / max`; the mana number (Saira) and "/ max" sit on
 * the glass. Returns the orb node.
 */
export const manaOrb = (parent: Node, mana: number, max: number, x: number, y: number, scale = 1, level: { value?: number } = {}): Node => {
  const orb = box("mana-orb", parent, ORB.w, ORB.h, x, y);
  orb.setScale(scale, scale);
  image(orb, "skin/moon/mana", 144, 144, 0, ORB.glassDy);
  const G = ORB.glass;
  const glass = box("mana-glass", orb, G, G, 0, ORB.glassDy);
  glass.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
  // the empty glass behind the liquid: a deep blue-black (the mockup's radial #14325a → #040c1c, two flat discs)
  const g = box("glass-bg", glass, G, G).addComponent(Graphics);
  g.fillColor = new Color(4, 12, 28, 255);
  g.circle(0, 0, G / 2);
  g.fill();
  g.fillColor = new Color(20, 50, 90, 150);
  g.circle(-G * 0.1, G * 0.2, G * 0.3);
  g.fill();
  const liquid = glass.addComponent(ManaLiquid);
  liquid.level = level;
  liquid.target = Math.max(0, Math.min(1, mana / Math.max(1, max)));
  const layer = (name: string, piece: typeof FRONT | typeof BACK, tiles: number): [Node, Node[]] => {
    const holder = box(name, glass, 1, 1);
    const list: Node[] = [];
    for (let k = 0; k < tiles; k++) list.push(image(holder, piece.path, piece.w + 1, piece.h));
    return [holder, list];
  };
  [liquid.back, liquid.backTiles] = layer("liquid-back", BACK, 3);
  [liquid.front, liquid.frontTiles] = layer("liquid-front", FRONT, 3);
  for (let i = 0; i < BUBBLES; i++) {
    const sz = 5 + ((i * 3) % 9);
    const b = image(glass, `skin/kit5/fx/liquid-bub-${i % 4}`, sz, sz);
    b.addComponent(UIOpacity).opacity = 0;
    liquid.bubbles.push(b);
  }
  liquid.update(0);
  // soft inner shadow at the rim so the liquid sits inside the glass
  const rim = box("glass-rim", glass, G, G).addComponent(Graphics);
  for (let i = 0; i < 5; i++) {
    rim.lineWidth = 3;
    rim.strokeColor = new Color(0, 0, 0, 70 - i * 13);
    rim.circle(0, 0, G / 2 - 1 - i * 2.5);
    rim.stroke();
  }
  text(orb, String(mana), 0, 6, { size: 42, num: true, color: new Color(255, 255, 255, 255), outline: 4 });
  text(orb, `/ ${max}`, 0, -26, { size: 17, num: true, color: new Color(214, 234, 255, 255), outline: 2 });
  return orb;
};

