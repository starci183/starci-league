// The client's small UI kit: every screen is built in code from these helpers (one scene, one Canvas).
// Images load from assets/resources as ImageAsset and are cached, so a screen can be rebuilt on every state change
// without flicker once an image has loaded.
import { Color, Graphics, ImageAsset, Label, Node, Sprite, SpriteFrame, TTFFont, UITransform, resources } from "cc";
import { KIT } from "./kit-slices";

/** The palette of the board: dark night blue with gold and teal accents. */
export const C = {
  bg: new Color(14, 18, 32, 255),
  panel: new Color(26, 32, 54, 235),
  panelSoft: new Color(38, 46, 74, 220),
  line: new Color(70, 82, 120, 255),
  text: new Color(236, 232, 220, 255),
  muted: new Color(150, 156, 178, 255),
  gold: new Color(232, 190, 96, 255),
  teal: new Color(84, 214, 196, 255),
  ally: new Color(80, 160, 255, 255),
  enemy: new Color(240, 92, 92, 255),
  hp: new Color(96, 210, 110, 255),
  shield: new Color(210, 220, 240, 255),
  mana: new Color(90, 140, 255, 255),
  pick: new Color(255, 214, 90, 255),
  dark: new Color(0, 0, 0, 160),
} as const;

/** Copies a colour with another alpha. */
export const alpha = (color: Color, a: number): Color => new Color(color.r, color.g, color.b, a);

const fonts = new Map<string, TTFFont>();

/** Loads the Alegreya fonts (Vietnamese glyphs included); a missing font falls back to the system font. */
export const loadFonts = (): Promise<void> =>
  Promise.all(
    ["fonts/Alegreya-Variable", "fonts/AlegreyaSC-Bold"].map(
      (path) =>
        new Promise<void>((resolve) => {
          resources.load(path, TTFFont, (err, font) => {
            if (!err && font) fonts.set(path, font);
            resolve();
          });
        }),
    ),
  ).then(() => undefined);

/** A bare node with a size and a position, added to `parent`. */
export const box = (name: string, parent: Node | null, w: number, h: number, x = 0, y = 0): Node => {
  const node = new Node(name);
  node.layer = parent?.layer ?? node.layer;
  node.addComponent(UITransform).setContentSize(w, h);
  node.setPosition(x, y);
  if (parent) parent.addChild(node);
  return node;
};

/** A filled, optionally outlined rounded rectangle. */
export const rect = (parent: Node, w: number, h: number, x: number, y: number, fill: Color, stroke?: Color, radius = 10, width = 3): Node => {
  const node = box("rect", parent, w, h, x, y);
  const g = node.addComponent(Graphics);
  g.fillColor = fill;
  g.roundRect(-w / 2, -h / 2, w, h, radius);
  g.fill();
  if (stroke) {
    g.lineWidth = width;
    g.strokeColor = stroke;
    g.roundRect(-w / 2, -h / 2, w, h, radius);
    g.stroke();
  }
  return node;
};

export type TextOpts = { size?: number; color?: Color; width?: number; title?: boolean; align?: "left" | "center" | "right"; /** Use the system font (symbols the game font lacks). */ system?: boolean };

/** A label; with `width` it wraps inside that width. */
export const text = (parent: Node, value: string, x = 0, y = 0, o: TextOpts = {}): Node => {
  const size = o.size ?? 22;
  const node = box("text", parent, o.width ?? 10, size * 1.3, x, y);
  const label = node.addComponent(Label);
  const font = fonts.get(o.title ? "fonts/AlegreyaSC-Bold" : "fonts/Alegreya-Variable");
  if (font && !o.system) {
    label.useSystemFont = false;
    label.font = font;
  }
  label.string = value;
  label.fontSize = size;
  label.lineHeight = size * 1.25;
  label.color = o.color ?? C.text;
  label.horizontalAlign = o.align === "left" ? Label.HorizontalAlign.LEFT : o.align === "right" ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
  if (o.width) {
    label.overflow = Label.Overflow.RESIZE_HEIGHT;
    node.getComponent(UITransform)?.setContentSize(o.width, size * 1.3);
  } else label.overflow = Label.Overflow.NONE;
  return node;
};

const frames = new Map<string, SpriteFrame | null>();
const waiting = new Map<string, Promise<SpriteFrame | null>>();

/** The sprite frame of an image under assets/resources (path without extension), cached; null when it is missing. */
export const frameOf = (path: string): Promise<SpriteFrame | null> => {
  if (frames.has(path)) return Promise.resolve(frames.get(path) ?? null);
  const pending = waiting.get(path);
  if (pending) return pending;
  const load = new Promise<SpriteFrame | null>((resolve) => {
    resources.load(path, ImageAsset, (err, image) => {
      const frame = !err && image ? SpriteFrame.createWithImage(image) : null;
      // Cache only successes: a failed load under heavy load must not leave an empty square for the whole page session
      // (dark status squares in VFX recordings, main 2026-12-05). A missing file is simply asked for again next render.
      if (frame) frames.set(path, frame);
      waiting.delete(path);
      resolve(frame);
    });
  });
  waiting.set(path, load);
  return load;
};

/** An image stretched to w×h; shows at once when cached, otherwise when it has loaded. */
export const image = (parent: Node, path: string, w: number, h: number, x = 0, y = 0): Node => {
  const node = box("image", parent, w, h, x, y);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  const show = (frame: SpriteFrame | null): void => {
    if (!frame || !node.isValid) return;
    sprite.spriteFrame = frame;
    node.getComponent(UITransform)?.setContentSize(w, h);
  };
  const cached = frames.get(path);
  if (cached !== undefined) show(cached);
  else void frameOf(path).then(show);
  return node;
};

/** 9-slice insets of the old game's UI skin (assets/resources/skin, from starci-league-2), by file name. */
const SLICES: Record<string, [number, number, number, number]> = {
  panel: [88, 88, 88, 88],
  "panel-soft": [72, 72, 72, 72],
  "slot-gold": [52, 52, 52, 52],
  "slot-ally": [52, 52, 52, 52],
  "slot-enemy": [52, 52, 52, 52],
  "slot-teal": [52, 52, 52, 52],
  "slot-bronze": [52, 52, 52, 52],
  "slot-steel": [52, 52, 52, 52],
  "btn-gold": [36, 44, 36, 44],
  "btn-primary": [36, 44, 36, 44],
  "btn-danger": [36, 44, 36, 44],
  "btn-disabled": [36, 44, 36, 44],
  "btn-pill": [24, 24, 24, 24],
  field: [28, 28, 28, 28],
  "notice-error": [28, 28, 28, 28],
  "notice-ok": [28, 28, 28, 28],
};

const sliced = new Map<string, SpriteFrame | null>();

/**
 * A skin piece of the old UI (panel, slot, button…) at w×h. Sliced pieces keep their border by 9-slice; the skin is
 * drawn at about 2× its shown size, so the sliced sprite is built at w/scale × h/scale and scaled down, shrinking the
 * border with it. The returned node is unscaled, so content added to it keeps its size.
 */
export const skin = (parent: Node, name: string, w: number, h: number, x = 0, y = 0, scale = 0.5): Node => {
  const holder = box(`skin-${name}`, parent, w, h, x, y);
  const insets = SLICES[name];
  const k = insets ? scale : 1;
  const node = box("sprite", holder, w / k, h / k);
  node.setScale(k, k);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  if (insets) sprite.type = Sprite.Type.SLICED;
  const show = (frame: SpriteFrame | null): void => {
    if (!frame || !node.isValid) return;
    sprite.spriteFrame = frame;
    node.getComponent(UITransform)?.setContentSize(w / k, h / k);
  };
  const cached = sliced.get(name);
  if (cached !== undefined) show(cached);
  else
    resources.load(`skin/${name}`, ImageAsset, (err, img) => {
      let frame: SpriteFrame | null = null;
      if (!err && img) {
        frame = SpriteFrame.createWithImage(img);
        if (insets) [frame.insetTop, frame.insetRight, frame.insetBottom, frame.insetLeft] = insets;
      }
      sliced.set(name, frame);
      show(frame);
    });
  return holder;
};

/** Calls `fn` when the node is tapped (touch or click). */
export const onTap = (node: Node, fn: () => void): Node => {
  node.on(Node.EventType.TOUCH_END, fn);
  return node;
};

export type ButtonKind = "primary" | "gold" | "ghost" | "danger";


/** A text button on the old skin; a disabled button is greyed and ignores taps. */
export const button = (parent: Node, label: string, w: number, h: number, x: number, y: number, fn: () => void, kind: ButtonKind = "primary", enabled = true): Node =>
  // match-v2 (2026-12-06): every screen's buttons use the painted kit (primary = teal, gold, danger = red, ghost = outline)
  kitButton(parent, label, w, h, x, y, fn, kind === "primary" ? "teal" : kind === "danger" ? "red" : kind, enabled, Math.min(24, h * 0.4));

/** A horizontal bar filled to `ratio` (0–1). */
export const bar = (parent: Node, w: number, h: number, x: number, y: number, ratio: number, fill: Color): Node => {
  const node = box("bar", parent, w, h, x, y);
  const g = node.addComponent(Graphics);
  g.fillColor = C.dark;
  g.rect(-w / 2, -h / 2, w, h);
  g.fill();
  g.fillColor = fill;
  g.rect(-w / 2, -h / 2, w * Math.max(0, Math.min(1, ratio)), h);
  g.fill();
  return node;
};

/** Removes every child of a node. */
export const clear = (node: Node): void => {
  for (const child of [...node.children]) child.destroy();
  node.removeAllChildren();
};

// ---------- match-v2 UI kit (art/ui/kit, 9-slice pieces in resources/skin/kit) ----------

const kitFrames = new Map<string, SpriteFrame | null>();

/**
 * A piece of the match-v2 kit ("panels/panel", "buttons/btn-gold", "cards/hero-ally"...) at w×h. Sliced pieces keep their
 * painted corners by 9-slice at `scale` of their painted size (the corners shrink with it); a `fixed` piece (round icon
 * button, timer ring, toggles) is never sliced, only stretched to w×h. The returned holder is unscaled, so children added to
 * it keep their size.
 */
export const kit = (parent: Node, name: string, w: number, h: number, x = 0, y = 0, scale = 0.5): Node => {
  const holder = box(`kit-${name}`, parent, w, h, x, y);
  const piece = KIT[name];
  const sliced = !!piece && !piece.fixed;
  const k = sliced ? scale : 1;
  const node = box("sprite", holder, w / k, h / k);
  node.setScale(k, k);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  if (sliced) sprite.type = Sprite.Type.SLICED;
  const show = (frame: SpriteFrame | null): void => {
    if (!frame || !node.isValid) return;
    sprite.spriteFrame = frame;
    node.getComponent(UITransform)?.setContentSize(w / k, h / k);
  };
  const cached = kitFrames.get(name);
  if (cached !== undefined) show(cached);
  else
    resources.load(`skin/kit/${name}`, ImageAsset, (err, img) => {
      let frame: SpriteFrame | null = null;
      if (!err && img) {
        frame = SpriteFrame.createWithImage(img);
        if (sliced && piece) [frame.insetTop, frame.insetRight, frame.insetBottom, frame.insetLeft] = piece.i;
      }
      kitFrames.set(name, frame);
      show(frame);
    });
  return holder;
};

export type KitButton = "gold" | "teal" | "red" | "ghost";

/** A text button on the match-v2 kit; disabled uses the kind's disabled piece and ignores taps; ghost is an outlined box. */
export const kitButton = (parent: Node, label: string, w: number, h: number, x: number, y: number, fn: () => void, kind: KitButton = "gold", enabled = true, size?: number): Node => {
  const node =
    kind === "ghost"
      ? rect(parent, w, h, x, y, alpha(C.bg, 200), enabled ? new Color(58, 79, 117, 255) : new Color(34, 50, 79, 255), 10, 2)
      : kit(parent, `buttons/btn-${kind}${enabled ? "" : "-disabled"}`, w, h, x, y, Math.min(0.6, h / 103));
  const dark = kind === "gold" || kind === "teal";
  text(node, label, 0, 1, { size: size ?? Math.min(22, h * 0.36), color: !enabled ? C.muted : dark ? new Color(26, 18, 4, 255) : C.text, title: true, width: w - 16 });
  if (enabled) onTap(node, fn);
  return node;
};

/** A kit bar: `frame` piece behind, `fill` piece clipped to `ratio` of the inner width (sliced, never squashed). */
export const kitBar = (parent: Node, frame: string, fill: string, w: number, h: number, x: number, y: number, ratio: number, scale = 0.3): Node => {
  const holder = kit(parent, frame, w, h, x, y, scale);
  const pad = Math.round(h * 0.22);
  const inner = w - pad * 2;
  const r = Math.max(0, Math.min(1, ratio));
  if (r > 0) kit(holder, fill, Math.max(h * 0.7, inner * r), h - pad * 2, -w / 2 + pad + Math.max(h * 0.7, inner * r) / 2, 0, scale);
  return holder;
};
