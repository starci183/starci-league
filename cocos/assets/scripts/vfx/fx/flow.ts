// UV-scrolling trail (docs/VFX.md section 11): a ribbon that follows a path (a polyline of points) with a greyscale texture
// flowing along it, coloured by a gradient-map ramp, tapering from a tail width to a head width. It is drawn as one stretched
// sprite per path segment, each told where it sits on the whole path, so the texture, the taper and the reveal run continuously
// across joints. Code drives `reveal` (how far the head has grown), `cut` (how far the tail has withdrawn) and `scroll`.
// Without the effect the segments show as plain tinted sprites revealed segment by segment.
// Usable by any hero: a vine or root growing (Malus), a slash path (Ravessa Q), a current (Krillmaw)...
import { Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import type { Pt } from "../types";
import { fxMaterial, hexColor, setFx, useMaterial } from "./materials";
import { fiveStops, type Ramp } from "./ramps";

export interface FlowOpts {
  /** A greyscale, horizontally tileable strip under assets/resources (path without extension). */
  texture: string;
  ramp: Ramp;
  /** Strip height in px (the widest the ribbon can be). */
  width: number;
  /** Half-widths at the head and the tail, as parts of the strip height (0..0.5). */
  head?: number;
  tail?: number;
  /** Texture repeats per 100 px of path. */
  density?: number;
  additive?: boolean;
}

export interface Flow {
  /** reveal = head end 0..1, cut = tail end 0..1, scroll = texture offset (repeats), alpha 0..1. */
  set: (reveal: number, cut: number, scroll: number, alpha?: number) => void;
  done: () => void;
  /** The point at path parameter s (0..1): to place a tip light or a carried object. */
  at: (s: number) => Pt;
  shader: boolean;
}

export const flowPath = (layer: Node, pts: Pt[], o: FlowOpts): Flow => {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = Math.max(1, lens.reduce((a, b) => a + b, 0));
  const reps = (total / 100) * (o.density ?? 0.6);
  const stops = fiveStops(o.ramp).map((c) => hexColor(c));
  let acc = 0;
  const segs = lens.map((len, i) => {
    const a = pts[i];
    const b = pts[i + 1];
    const s0 = acc / total;
    acc += len;
    const s1 = acc / total;
    // overlap the joints a little so a bent path shows no gap
    const over = Math.min(o.width * 0.25, len * 0.5);
    const node = image(layer, o.texture, len + over, o.width, (a.x + b.x) / 2, (a.y + b.y) / 2);
    node.angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const sprite = node.getComponent(Sprite) as Sprite;
    const op = node.addComponent(UIOpacity);
    op.opacity = 0;
    const ext = over / 2 / total;
    const m = fxMaterial("vfx-flow", o.additive ?? true, {
      c0: stops[0], c1: stops[1], c2: stops[2], c3: stops[3], c4: stops[4],
      flow: [s0 - ext, s1 + ext, 0, reps],
      shape: [o.head ?? 0.16, o.tail ?? 0.42, 0, 0],
    });
    if (m) useMaterial(sprite, m);
    else sprite.color = stops[3];
    return { node, op, m, s0, s1, f0: s0 - ext, f1: s1 + ext };
  });
  const shader = segs.every((s) => s.m);
  const at = (s: number): Pt => {
    const d = Math.max(0, Math.min(1, s)) * total;
    let run = 0;
    for (let i = 0; i < lens.length; i++) {
      if (run + lens[i] >= d || i === lens.length - 1) {
        const t = lens[i] ? Math.min(1, (d - run) / lens[i]) : 0;
        return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
      }
      run += lens[i];
    }
    return pts[pts.length - 1];
  };
  return {
    shader,
    at,
    set: (reveal, cut, scroll, alpha = 1) => {
      for (const s of segs) {
        if (!s.node.isValid) continue;
        if (s.m) {
          s.op.opacity = Math.round(255 * Math.max(0, Math.min(1, alpha)));
          setFx(s.m, "shape", [o.head ?? 0.16, o.tail ?? 0.42, reveal, cut]);
          setFx(s.m, "flow", [s.f0, s.f1, scroll, reps]);
        } else {
          const on = reveal >= s.s1 && cut <= s.s0;
          s.op.opacity = on ? Math.round(255 * alpha) : 0;
        }
      }
    },
    done: () => segs.forEach((s) => s.node.isValid && s.node.destroy()),
  };
};

