import type { Side } from "./engine/types.ts";

/**
 * Ban and pick before a match, LoL style (rules of the old game, starci-league-2 `draft.ts`): each side bans 2 heroes
 * in turn (A, B, A, B), then the sides pick in a snake (A · B B · A A · B B · A A · B) until each has 5. The five picked
 * heroes are the side's roster, in pick order. Content-free: it only knows hero ids.
 */
export const DRAFT_BANS = 2;
export const ROSTER_SIZE = 5;

export type DraftAction = "ban" | "pick";
export type DraftStep = { side: Side; action: DraftAction };

/** The snake order of picks: A, then B B, A A, … ending on B. */
const snake = (perSide: number): Side[] => Array.from({ length: perSide * 2 }, (_, i) => (Math.floor((i + 1) / 2) % 2 === 0 ? "A" : "B"));

/** Every step of the draft in order: 4 alternating bans, then 10 snake picks. */
export const DRAFT_ORDER: DraftStep[] = [
  ...Array.from({ length: DRAFT_BANS * 2 }, (_, i): DraftStep => ({ side: i % 2 === 0 ? "A" : "B", action: "ban" })),
  ...snake(ROSTER_SIZE).map((side): DraftStep => ({ side, action: "pick" })),
];

/** A draft in progress: the heroes on offer, the step reached, the bans and each side's picks. */
export type Draft = { pool: string[]; step: number; bans: Record<Side, string[]>; picks: Record<Side, string[]> };

/** Starts a draft over a pool of hero ids. */
export const createDraft = (pool: string[]): Draft => ({ pool: [...pool], step: 0, bans: { A: [], B: [] }, picks: { A: [], B: [] } });

/** The step to play now, or null when the draft is over. */
export const draftTurn = (draft: Draft): DraftStep | null => DRAFT_ORDER[draft.step] ?? null;

/** Whether a hero is already banned or picked by either side. */
export const draftTaken = (draft: Draft, heroId: string): boolean =>
  [...draft.bans.A, ...draft.bans.B, ...draft.picks.A, ...draft.picks.B].includes(heroId);

/** Heroes still free to ban or pick. */
export const draftOpen = (draft: Draft): string[] => draft.pool.filter((id) => !draftTaken(draft, id));

/** Plays the current step for `side`; throws (Vietnamese message) when it is not that side's step or the hero is taken. */
export const draftChoose = (draft: Draft, side: Side, heroId: string): void => {
  const turn = draftTurn(draft);
  if (!turn) throw new Error("Cấm/chọn đã xong");
  if (turn.side !== side) throw new Error("Chưa tới lượt của bạn");
  if (!draft.pool.includes(heroId)) throw new Error("Không có tướng này");
  if (draftTaken(draft, heroId)) throw new Error("Tướng này đã bị cấm hoặc đã được chọn");
  (turn.action === "ban" ? draft.bans : draft.picks)[side].push(heroId);
  draft.step++;
};

/** Whether both rosters are complete. */
export const draftDone = (draft: Draft): boolean => draftTurn(draft) === null;
