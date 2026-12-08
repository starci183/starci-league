// The summon slot ("ô triệu hồi phụ", owner 2026-12-02): a side's token (Malus's tree...) stands on one of the two round stone
// circles in the board's river, in the same rectangular frame as the hero cards (9-slice skin) stretched to a landscape 16:9
// box, with an HP bar and number under it like the heroes. The bottom side uses the LEFT circle, the top side the RIGHT one
// (each player's own left, mirrored). ONE place to move or resize it: the match screen draws the token with `drawToken`, and
// the VFX (Malus R) draws the very same node to pop it in, so the hand-over shows no jump. Board coordinates, measured on the
// board art (bg/board): circles at about (-230, 35) and (175, 35), ~115 wide.
import { Color, type Node } from "cc";
import { C, alpha, box, image, rect, skin, text } from "./kit";

export const TOKEN_SLOT = {
  // match-v2 (2026-12-06): the slots live in the corner panels of the left column (canvas our-token / enemy-token)
  // board v3 (2026-12-06): left of the field, on each side of the mat's middle line
  bottom: { x: -820, y: 92 },
  top: { x: -820, y: 196 },
  /** The token picture inside the frame (16:9); the frame adds 7 px each side. Sized to sit between the rows of cards. */
  w: 100,
  h: 56,
};

/** The slot centre of a side: `bottom` = the side drawn on the bottom row. */
export const tokenSlotOf = (bottom: boolean): { x: number; y: number } => (bottom ? TOKEN_SLOT.bottom : TOKEN_SLOT.top);

/** The 16:9 sprite of a token (transparent), under assets/resources (`malus.tree` -> `tokens/malus-tree`). */
export const tokenArt = (heroId: string): string => `tokens/${heroId.replace(/\./g, "-")}`;

/** Names of tokens (the engine gives a token kind, not a hero with a name). */
const TOKEN_NAMES: Record<string, string> = { "malus.tree": "Cây Hộ Vệ" };
export const tokenName = (heroId: string): string => TOKEN_NAMES[heroId] ?? "Vật triệu hồi";

const SHIELD = new Color(236, 240, 248, 255);

export interface TokenLook {
  heroId: string;
  /** The frame skin, as the heroes': "slot-ally", "slot-enemy" or "slot-gold" (clickable). */
  frame: string;
  hp: number;
  maxHp: number;
  shield?: number;
  hpColor: Color;
}

/**
 * Draws a token at (x, y) under `parent`: the frame, the picture, the HP bar and the HP number, all children of ONE returned
 * node (its size is the frame), so the board can make it clickable and an effect can scale the whole token.
 */
export const drawToken = (parent: Node, look: TokenLook, x: number, y: number): Node => {
  const { w, h } = TOKEN_SLOT;
  const node = box("token", parent, w + 14, h + 14, x, y);
  skin(node, look.frame, w + 14, h + 14, 0, 0, 0.35);
  image(node, tokenArt(look.heroId), w, h, 0, 0);
  // HP bar and number under the frame, like a hero's (track, HP, plain Shield)
  const bw = w - 10;
  const by = -h / 2 - 17;
  rect(node, bw + 4, 14, 0, by, alpha(C.bg, 230), C.line, 3, 1);
  const shield = look.shield ?? 0;
  const total = Math.max(look.maxHp, look.hp + shield);
  const hw = (bw * Math.max(0, look.hp)) / total;
  if (hw > 0) rect(node, hw, 10, -bw / 2 + hw / 2, by, look.hpColor, undefined, 1);
  const sw = (bw * shield) / total;
  if (sw > 0) rect(node, sw, 10, -bw / 2 + hw + sw / 2, by, SHIELD, undefined, 1);
  text(node, `${Math.round(look.hp)}/${look.maxHp}${shield > 0 ? ` +${Math.round(shield)}` : ""}`, 0, by - 15, { size: 13 });
  return node;
};
