// Motion trail (owner 2026-12-02: a thrown object gets a motion effect): code-only, no shader. For any painted piece flying along a
// line (kunai, dart, feather, card): a few fading GHOST copies of the piece along the path behind it (afterimages tinted by the
// ramp), a thin speed line from the tail to the piece, a slight stretch of the piece along its flight and a tiny glint at launch.
// No hero colour inside: the caller passes `ramp` (2 to 5 hex numbers dark -> light: ghosts = the middle stop, line = the
// second to last, line core = the last). Call `update(at, dir, t)` every frame AFTER placing the node, `done()` at the end.
//
// Params (all optional; defaults in brackets):
//   ramp [jade-white 0x1f9a6e .. 0xffffff]  ghosts [3] copies  spacing [24] px between ghosts  fade [0.5] opacity of the first ghost
//   streak [1] 0..1.5 speed-line strength (0 = none)  streakLen [3] line length in ghost spacings  stretch [1.18] scale along the flight
//   glint [1] 0..1.5 launch glint size (0 = none)  glintAt: point of the glint [the first `update` point]
import { instantiate, Sprite, UIOpacity, type Node } from "cc";
import { star } from "../helpers";
import { canvas } from "../kit";
import { col } from "../shape";
import type { Pt } from "../types";
import { fiveStops, type Ramp } from "./ramps";

export interface MotionOpts {
  ramp?: Ramp;
  ghosts?: number;
  spacing?: number;
  fade?: number;
  streak?: number;
  streakLen?: number;
  stretch?: number;
  glint?: number;
}

export interface MotionTrail {
  /** Call every frame after placing `node` (centre `at`, flying along `dir` radians, t 0..1 of the flight). */
  update: (at: Pt, dir: number, t: number) => void;
  /** Removes the ghosts and the line. */
  done: () => void;
}

const DEFAULT_RAMP: Ramp = [0x04261c, 0x1f9a6e, 0x3fe0a8, 0xd8fff0, 0xffffff];

export const motionTrail = (layer: Node, node: Node, o: MotionOpts = {}): MotionTrail => {
  const stops = fiveStops(o.ramp ?? DEFAULT_RAMP);
  const n = o.ghosts ?? 3;
  const gap = o.spacing ?? 24;
  const fade = o.fade ?? 0.5;
  const streak = o.streak ?? 1;
  const streakLen = o.streakLen ?? 3;
  const stretch = o.stretch ?? 1.18;
  const glint = o.glint ?? 1;
  const line = streak > 0 ? canvas(layer) : null;
  const ghosts: Node[] = [];
  let launched = false;
  for (let i = 0; i < n; i++) {
    const g = instantiate(node);
    g.setPosition(0, -4000);
    layer.insertChild(g, Math.max(0, node.getSiblingIndex()));
    const sp = g.getComponent(Sprite);
    if (sp) sp.color = col(stops[2], 1);
    const op = g.getComponent(UIOpacity);
    if (op) op.opacity = 0;
    ghosts.push(g);
  }
  return {
    update: (at, dir, t) => {
      if (!node.isValid) return;
      if (!launched) {
        launched = true;
        if (glint > 0) star(layer, at, 22 * glint, [stops[3], stops[4]], 0.14, dir + Math.PI / 4);
      }
      const sx = node.scale.x;
      node.setScale(sx * stretch, node.scale.y);
      const on = Math.min(1, t * 8) * (1 - Math.max(0, (t - 0.9) * 10));
      ghosts.forEach((g, i) => {
        if (!g.isValid) return;
        const d = gap * (i + 1) * (0.6 + 0.4 * Math.min(1, t * 4));
        g.setPosition(at.x - Math.cos(dir) * d, at.y - Math.sin(dir) * d);
        g.angle = node.angle;
        g.setScale(sx * stretch * (1 - 0.08 * (i + 1)), node.scale.y * (1 - 0.08 * (i + 1)));
        const op = g.getComponent(UIOpacity);
        if (op) op.opacity = Math.round(255 * fade * on * (1 - i / (n + 0.5)));
      });
      if (line) {
        line.g.clear();
        const len = gap * streakLen * (0.5 + 0.5 * Math.min(1, t * 4));
        const tail = { x: at.x - Math.cos(dir) * len, y: at.y - Math.sin(dir) * len };
        for (const [w, c, a] of [[7, stops[2], 0.25], [3.5, stops[3], 0.6], [1.6, stops[4], 0.95]] as const) {
          line.g.lineWidth = w * Math.min(1.5, streak);
          line.g.strokeColor = col(c, a * on);
          line.g.moveTo(tail.x, tail.y);
          line.g.lineTo(at.x, at.y);
          line.g.stroke();
        }
      }
    },
    done: () => {
      ghosts.forEach((g) => g.isValid && g.destroy());
      line?.done();
    },
  };
};
