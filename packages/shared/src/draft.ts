import type { Side } from "./engine/types.ts";

/**
 * Ban and pick before a match, LoL style (rules of the old game, starci-league-2 `draft.ts`): each side bans 2 heroes
 * in turn (A, B, A, B), then the sides pick in a snake (A · B B · A A · B B · A A · B) until each has 5. The five picked
 * heroes are the side's roster, in pick order. Content-free: it only knows hero ids.
 *
 * The last pick of each side is face down (owner, 2026-11-29): the other side only sees three candidates, the real hero
 * and two decoys drawn from the heroes still free, in random order. All three candidates are taken: leaving the decoys
 * free would leak the real one (picking it would be refused).
 * The hero shows itself when it is summoned (every summon is face down until both sides reveal).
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

/** Decoys shown beside a face-down last pick. */
export const DRAFT_DECOYS = 2;

/** A face-down pick: the hero, and the candidates the other side sees (the hero and its decoys, shuffled). */
export type HiddenPick = { heroId: string; candidates: string[] };

/** A draft in progress: the heroes on offer, the step reached, the bans, each side's picks and face-down last picks. */
export type Draft = {
  pool: string[];
  step: number;
  bans: Record<Side, string[]>;
  picks: Record<Side, string[]>;
  hidden: Record<Side, HiddenPick | null>;
};

/** Starts a draft over a pool of hero ids. */
export const createDraft = (pool: string[]): Draft => ({
  pool: [...pool],
  step: 0,
  bans: { A: [], B: [] },
  picks: { A: [], B: [] },
  hidden: { A: null, B: null },
});

/** Whether the current step is a side's face-down last pick. */
export const draftStepHidden = (draft: Draft): boolean => {
  const turn = draftTurn(draft);
  return !!turn && turn.action === "pick" && draft.picks[turn.side].length === ROSTER_SIZE - 1;
};

/** The step to play now, or null when the draft is over. */
export const draftTurn = (draft: Draft): DraftStep | null => DRAFT_ORDER[draft.step] ?? null;

/** Whether a hero is already banned, picked, or a candidate of a face-down pick. */
export const draftTaken = (draft: Draft, heroId: string): boolean =>
  [...draft.bans.A, ...draft.bans.B, ...draft.picks.A, ...draft.picks.B, ...(draft.hidden.A?.candidates ?? []), ...(draft.hidden.B?.candidates ?? [])].includes(heroId);

/** Heroes still free to ban or pick. */
export const draftOpen = (draft: Draft): string[] => draft.pool.filter((id) => !draftTaken(draft, id));

/**
 * Plays the current step for `side`; throws (Vietnamese message) when it is not that side's step or the hero is taken.
 * `random` (0 ≤ x < 1) draws the decoys of a face-down last pick.
 */
export const draftChoose = (draft: Draft, side: Side, heroId: string, random: () => number = Math.random): void => {
  const turn = draftTurn(draft);
  if (!turn) throw new Error("Cấm/chọn đã xong");
  if (turn.side !== side) throw new Error("Chưa tới lượt của bạn");
  if (!draft.pool.includes(heroId)) throw new Error("Không có tướng này");
  if (draftTaken(draft, heroId)) throw new Error("Tướng này đã bị cấm hoặc đã được chọn");
  if (draftStepHidden(draft)) {
    const free = draftOpen(draft).filter((id) => id !== heroId);
    const decoys: string[] = [];
    while (decoys.length < DRAFT_DECOYS && free.length) decoys.push(free.splice(Math.floor(random() * free.length), 1)[0] as string);
    const candidates = [heroId, ...decoys];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j] as string, candidates[i] as string];
    }
    draft.hidden[side] = { heroId, candidates };
  }
  (turn.action === "ban" ? draft.bans : draft.picks)[side].push(heroId);
  draft.step++;
};

/** Whether both rosters are complete. */
export const draftDone = (draft: Draft): boolean => draftTurn(draft) === null;

/**
 * A bot's choice for the current step, content-free: a random ban, or a pick that adds a role the side lacks (random among
 * those). `roleOf` names a hero's role; `random` (0 ≤ x < 1) makes it repeatable in tests.
 */
export const draftBotChoice = (draft: Draft, side: Side, roleOf: (heroId: string) => string | undefined, random: () => number = Math.random): string => {
  const open = draftOpen(draft);
  const pick = <T>(xs: T[]): T => xs[Math.floor(random() * xs.length)] as T;
  if (draftTurn(draft)?.action === "ban") return pick(open);
  const have = new Set(draft.picks[side].map(roleOf));
  const fresh = open.filter((id) => !have.has(roleOf(id)));
  return pick(fresh.length ? fresh : open);
};

/**
 * The draft as one side may see it (online play): the other side's face-down last pick shows only its candidates, its
 * real hero becomes "?" in both its picks and its hidden pick.
 */
export const draftViewFor = (draft: Draft, side: Side): Draft => {
  const foe: Side = side === "A" ? "B" : "A";
  const hidden = draft.hidden[foe];
  const picks = { A: [...draft.picks.A], B: [...draft.picks.B] };
  if (hidden) picks[foe] = picks[foe].map((id) => (id === hidden.heroId ? HIDDEN_HERO : id));
  return {
    pool: [...draft.pool],
    step: draft.step,
    bans: { A: [...draft.bans.A], B: [...draft.bans.B] },
    picks,
    hidden: { [side]: draft.hidden[side] && { ...draft.hidden[side] }, [foe]: hidden && { heroId: HIDDEN_HERO, candidates: [...hidden.candidates] } } as Draft["hidden"],
  };
};

/** The hero id that stands for the other side's face-down pick in a `draftViewFor`. */
export const HIDDEN_HERO = "?";
