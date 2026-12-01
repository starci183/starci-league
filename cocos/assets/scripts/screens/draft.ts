// The ban and pick screen before a match (rules in shared/draft.ts): each side bans 2 heroes, then the sides pick in a
// snake until each has 5. A bot side bans and picks on its own; the person clicks a free hero on their step.
// The bot's draft is content-free (shared/draft.ts `draftBotChoice`): it bans at random and picks to cover roles it lacks.
// Online, the server runs the draft: the screen shows the server's view of it (`RemoteDraft`) and sends the person's picks.
import type { Node } from "cc";
import { DRAFT_ORDER, createDraft, draftBotChoice, draftChoose, draftDone, draftStepHidden, draftTaken, draftTurn, type Draft, type HiddenPick } from "../shared/draft";
import type { PluginHost, Side } from "../shared/engine/index";
import { C, alpha, button, clear, image, onTap, rect, skin, text } from "../ui/kit";
import { drawCard, drawCardBack } from "../ui/card";

/** Who drafts each side: a person at this screen, a bot, or the other player of an online match (`remote`). */
export type Drafters = Record<Side, "person" | "bot" | "remote">;

/**
 * An online draft: the server's view of it from `me`'s seat (the other side's face-down pick veiled), updated after every
 * step; `choose` sends the person's ban or pick, which shows once the server sends the next view.
 */
export type RemoteDraft = { me: Side; current: () => Draft; choose: (heroId: string) => void; onUpdate: (fn: () => void) => void };

/** Extra options of the draft screen: an online draft, and the names shown for each side. */
export type DraftOptions = { remote?: RemoteDraft; names?: Partial<Record<Side, string>> };

/** A bot's choice for the current step (shared/draft.ts). */
const botChoice = (host: PluginHost, draft: Draft, side: Side): string => draftBotChoice(draft, side, (id) => host.heroes.get(id)?.role);

/** Pause before each bot step, so the draft can be followed. */
const BOT_DRAFT_MS = 700;

/** What the draft hands to the match: both rosters and each side's face-down last pick. */
export type DraftResult = { rosters: Record<Side, string[]>; hidden: Record<Side, HiddenPick | null> };

/**
 * Builds the draft screen; calls `onDone` when the last pick is made. Returns a cleanup. The screen is seen from `viewer`'s
 * seat: the other side's face-down last pick shows as a card back and its three candidates.
 */
export const buildDraft = (
  root: Node,
  host: PluginHost,
  drafters: Drafters,
  onDone: (result: DraftResult) => void,
  onBack: () => void,
  viewer: Side = "A",
  options: DraftOptions = {},
): (() => void) => {
  const { remote } = options;
  let draft = remote ? remote.current() : createDraft([...host.heroes.keys()].sort());
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const name = (id: string): string => host.heroes.get(id)?.name ?? id;
  const sideName = (side: Side): string =>
    options.names?.[side] ??
    (drafters.A === "bot" && drafters.B === "bot" ? `Bot ${side}` : drafters[side] === "bot" ? "Bot" : drafters.A === "person" && drafters.B === "person" ? `Người chơi ${side}` : drafters[side] === "remote" ? "Đối thủ" : "Bạn");

  /** The draft is over: show it a moment, then hand the rosters to the match. */
  let finished = false;
  const finish = (): void => {
    render();
    if (finished) return;
    finished = true;
    timer = setTimeout(() => alive && onDone({ rosters: { A: [...draft.picks.A], B: [...draft.picks.B] }, hidden: { ...draft.hidden } }), 1200);
  };

  const choose = (side: Side, heroId: string): void => {
    if (!alive) return;
    if (remote) {
      // Online: the server decides; the screen redraws when its next view arrives.
      if (side === remote.me && drafters[side] === "person") remote.choose(heroId);
      return;
    }
    try {
      draftChoose(draft, side, heroId);
    } catch {
      return;
    }
    if (draftDone(draft)) return finish();
    render();
    stepBot();
  };

  const stepBot = (): void => {
    const turn = draftTurn(draft);
    if (!alive || !turn || drafters[turn.side] !== "bot") return;
    timer = setTimeout(() => choose(turn.side, botChoice(host, draft, turn.side)), BOT_DRAFT_MS);
  };

  const render = (): void => {
    clear(root);
    rect(root, 1920, 1080, 0, 0, C.bg);
    image(root, "bg/menu", 1920, 1080, 0, 0);
    rect(root, 1920, 1080, 0, 0, alpha(C.bg, 170));
    const turn = draftTurn(draft);
    const hiddenStep = draftStepHidden(draft);
    const title = turn
      ? `${sideName(turn.side)} ${turn.action === "ban" ? "CẤM" : hiddenStep ? "CHỌN ÚP" : "CHỌN"} · bước ${draft.step + 1}/${DRAFT_ORDER.length}`
      : "Cấm/chọn xong · vào trận";
    /** A hero the viewer must not see as picked: the other side's face-down pick shows as its candidates instead. */
    const foeHidden = draft.hidden[viewer === "A" ? "B" : "A"];
    text(root, "Cấm / Chọn", 0, 500, { size: 54, title: true, color: C.gold });
    image(root, "skin/ornament/divider", 640, 40, 0, 455);
    text(root, title, 0, 415, { size: 30, title: true, color: turn?.action === "ban" ? C.enemy : C.pick });

    // The pool in 4 rows (22 heroes: 6 per row), so every hero fits between the two side panels.
    const pool = [...draft.pool];
    const cols = Math.max(5, Math.ceil(pool.length / 4));
    pool.forEach((id, i) => {
      const x = ((i % cols) - (cols - 1) / 2) * 175;
      const y = 250 - Math.floor(i / cols) * 205;
      const banned = draft.bans.A.includes(id) || draft.bans.B.includes(id);
      const candidateOf = (["A", "B"] as const).find((s) => draft.hidden[s]?.candidates.includes(id)) ?? null;
      const veiled = !!candidateOf && candidateOf !== viewer;
      let pickedBy: Side | null = draft.picks.A.includes(id) ? "A" : draft.picks.B.includes(id) ? "B" : null;
      if (veiled) pickedBy = null;
      const mine = turn && drafters[turn.side] === "person" && !draftTaken(draft, id);
      const frame = pickedBy === viewer ? "slot-ally" : pickedBy ? "slot-enemy" : banned ? "slot-bronze" : mine ? "slot-gold" : "slot-steel";
      // Hero cards are code-drawn frames (ui/card.ts); the old skin frame stays as the state ring around it.
      const card = skin(root, frame, 152, 204, x, y, 0.35);
      drawCard(card, { theme: "hero", art: `art/heroes/${id}/portrait`, name: name(id) }, 138, 0, 0);
      if (banned) {
        rect(card, 126, 126, 0, 14, alpha(C.bg, 190), undefined, 6);
        text(card, "CẤM", 0, 14, { size: 30, title: true, color: C.enemy });
      } else if (veiled) {
        rect(card, 126, 126, 0, 14, alpha(C.bg, 150), undefined, 6);
        text(card, "?", 0, 24, { size: 64, title: true, color: C.pick });
        text(card, "ứng viên úp", 0, -30, { size: 15, color: C.pick });
      } else if (candidateOf === viewer && !pickedBy) {
        rect(card, 140, 30, 0, -50, alpha(C.dark, 220), undefined, 4);
        text(card, "mồi", 0, -50, { size: 16, title: true, color: C.muted });
      } else if (pickedBy) {
        rect(card, 140, 30, 0, -50, alpha(pickedBy === viewer ? C.ally : C.enemy, 200), undefined, 4);
        text(card, sideName(pickedBy), 0, -50, { size: 16, title: true });
      }
      if (mine && turn) onTap(card, () => choose(turn.side, id));
    });

    // Each side's bans and picks.
    for (const side of ["A", "B"] as const) {
      const x = side === viewer ? -760 : 760;
      skin(root, "panel", 330, 760, x, 20, 0.35);
      text(root, sideName(side), x, 360, { size: 30, title: true, color: side === viewer ? C.ally : C.enemy });
      text(root, `Cấm: ${draft.bans[side].map(name).join(", ") || "—"}`, x, 310, { size: 18, color: C.muted, width: 290 });
      for (let i = 0; i < 5; i++) {
        const id = draft.picks[side][i];
        const y = 230 - i * 125;
        const slot = skin(root, id ? (side === viewer ? "slot-ally" : "slot-enemy") : "slot-steel", 270, 112, x, y, 0.35);
        const hidden = i === 4 ? draft.hidden[side] : null;
        if (hidden && side !== viewer) {
          // The other side's face-down last pick: a card back and its three candidates.
          drawCardBack(slot, 66, -96, 0);
          hidden.candidates.forEach((c, k) => image(slot, `art/heroes/${c}/portrait`, 50, 50, -20 + k * 58, 12));
          text(slot, "1 trong 3 · lật khi ra sân", 38, -34, { size: 14, color: C.pick });
        } else if (id) {
          if (hidden) text(slot, "úp", 110, 36, { size: 16, title: true, color: C.pick });
          image(slot, `art/heroes/${id}/portrait`, 92, 92, -80, 0);
          text(slot, name(id), 40, 10, { size: 22, title: true });
          text(slot, host.heroes.get(id)?.role ?? "", 40, -20, { size: 16, color: C.muted });
        } else text(slot, i === 4 ? "Lượt chọn úp" : `Lượt chọn ${i + 1}`, 0, 0, { size: 18, color: i === 4 ? C.pick : C.muted });
      }
    }
    button(root, "Menu", 140, 50, 850, 505, () => (cleanup(), onBack()), "ghost");
  };

  const cleanup = (): void => {
    alive = false;
    if (timer) clearTimeout(timer);
  };
  remote?.onUpdate(() => {
    if (!alive) return;
    draft = remote.current();
    if (draftDone(draft)) finish();
    else render();
  });
  // Handle for testing in the browser console: `__draft.choose("A", heroId)`, `__draft.draft`, `__draft.viewer`.
  (globalThis as Record<string, unknown>).__draft = {
    get draft() {
      return draft;
    },
    viewer,
    choose,
  };
  render();
  stepBot();
  return cleanup;
};
