// Shared crowd-control looks (docs/VFX.md "Luật trình bày trạng thái", owner 2026-12-02): ONE look per control status, drawn by
// the board from the unit's statuses whatever caused it, for as long as the status lasts. Hero VFX never draw crowd control.
// Stun = golden stars circling over the head, on the top of the portrait ("quay quay"); Silence = a violet seal pulsing over the card's top; Root
// (Xích Chân) = an iron shackle with a short chain at the card's foot; Charm = no look here (static icon above the card only); Frost (Dấu Băng) = ice
// crystals shimmering on two corners; Blind is the dark band the board already draws over the eyes.
// The board redraws on every change, so each look is time-based (it continues seamlessly when it is rebuilt).
import { Color, Graphics, Node, tween, UITransform } from "cc";
import { image } from "../ui/kit";

/** The status ids with a shared look, in drawing order. */
// Charm (Say Mê) has NO animated look (owner 2026-12-05, Rinka R: "không có tym tym duy trì"): it is a lasting mark shown only by its
// static icon in the board's status row above the card (status/charm, screens/match.ts STATUS_ICON); no looping hearts.
export const CC_LOOKS = ["stun", "silence", "root", "borvik.frostmark"] as const;

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

const star = (g: Graphics, x: number, y: number, r: number, rot: number, c: Color): void => {
  g.fillColor = c;
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.3;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.close();
  g.fill();
};

/** Draws the animated parts of the looks at clock time `t`. */
const drawLooks = (g: Graphics, ids: string[], size: number, t: number): void => {
  g.clear();
  const h = size / 2;
  if (ids.includes("stun")) {
    // three stars on a flat ellipse above the card, the back half dimmer and smaller
    for (let i = 0; i < 3; i++) {
      const a = t * 3.2 + (i * Math.PI * 2) / 3;
      const depth = (Math.sin(a) + 1) / 2;
      // over the head: the top of the portrait, so the name and the icon row above the card stay clear
      const x = Math.cos(a) * h * 0.5;
      const y = h * 0.62 + Math.sin(a) * 9;
      star(g, x, y, 10 + 6 * depth, t * 4 + i, new Color(255, 214, 90, Math.round(170 + 85 * depth)));
      star(g, x, y, 4 + 2 * depth, t * 4 + i, new Color(255, 250, 220, 255));
    }
  }
  if (ids.includes("borvik.frostmark")) {
    const a = 170 + 70 * Math.sin(t * 3);
    for (const [x, y] of [[-h + 10, h - 10], [h - 10, -h + 10]] as const) {
      g.strokeColor = new Color(200, 235, 255, Math.round(a));
      g.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const r = (i * Math.PI) / 3;
        g.moveTo(x - Math.cos(r) * 10, y - Math.sin(r) * 10);
        g.lineTo(x + Math.cos(r) * 10, y + Math.sin(r) * 10);
      }
      g.stroke();
    }
  }
};

/** Runs `fn` every frame while `node` lives (a looping tween on a plain object; it stops itself once the node is gone). */
const everyFrame = (node: Node, fn: () => void): void => {
  const clock = { k: 0 };
  const tw = tween(clock)
    .to(1, { k: 1 }, {
      onUpdate: () => {
        if (!node.isValid) {
          tw.stop();
          return;
        }
        fn();
      },
    })
    .repeatForever()
    .start();
};

/**
 * Draws the shared looks of the control statuses in `ids` over a card centred at (x, y) of `size` px, under `parent`.
 * Painted icons (resources/status/<id>) are used for the still parts: the silence seal, the root shackle.
 */
export const ccLook = (parent: Node, ids: string[], x: number, y: number, size: number): void => {
  const has = (id: string): boolean => ids.includes(id);
  if (!CC_LOOKS.some(has)) return;
  const node = new Node("cc-look");
  node.layer = parent.layer;
  node.addComponent(UITransform).setContentSize(size + 60, size + 80);
  parent.addChild(node);
  node.setPosition(x, y);
  const g = node.addComponent(Graphics);
  const seal = has("silence") ? image(node, "status/silence", 40, 40, 0, size / 2 - 6) : null;
  everyFrame(node, () => {
    const t = now();
    drawLooks(g, ids, size, t);
    // the silence seal breathes
    if (seal?.isValid) seal.setScale(1 + 0.08 * Math.sin(t * 4), 1 + 0.08 * Math.sin(t * 4));
  });
  if (has("root")) {
    image(node, "status/root", 46, 46, -size / 2 + 14, -size / 2 + 8);
    image(node, "status/root", 46, 46, size / 2 - 14, -size / 2 + 8).setScale(-1, 1);
  }
};
