// A match that plays a VFX gallery scenario (vfx/scenarios.ts) on the REAL match screen (screens/match.ts): the board is set up
// as the scenario says, then its plays are applied one by one through the shared engine, and every change goes to the screen
// exactly like a change of a real match (card to the chain, chain ring and link numbers, effects, numbers, statuses, icons).
// Nobody controls a side: the runner acts, and waits until the screen has finished playing each change.
import { getHero, createGame, drawHeroSkill, RULES, type Card, type Side, type Unit, type World } from "../shared/engine/index";
import { STARTER_DECKS } from "../shared/content/starter-decks";
import { applyAction, legalActions, type Action } from "../shared/bot/index";
import type { Lane } from "../shared/index";
import type { ScenarioDef, ScenarioPlay } from "../vfx/sim";
import { contentHost, recordEvents, type Change, type LocalMatch } from "./local-match";

export type ScenarioMatch = LocalMatch & {
  /** Plays the scenario's chains; resolves when the screen has shown the last change. */
  run: () => Promise<void>;
  /** A play the engine refused, for the caption. */
  refused: string[];
};

const unitOf = (world: World, side: Side, heroId: string, lane: Lane): Unit => {
  const hero = getHero(world.host, heroId);
  return {
    uid: `${side}-${heroId}`,
    heroId,
    side,
    lane,
    role: hero.role,
    damageType: hero.damageType,
    base: { ...hero.stats },
    hp: hero.stats.maxHp,
    shield: 0,
    statuses: [],
    stacks: {},
    respawnRound: null,
    cardlessUsed: false,
  };
};

/**
 * Gives both sides the cards of a real match in round 6 (owner 2026-12-05: "vfx demo sao không có bài trên tay, mộ"): a starter
 * deck (spells and items), a hand of 4 (two skill cards of own heroes the scenario never plays, a spell, an item) and a graveyard
 * holding two spells already played. No basic attack in the hands (Velvette Q / Noctua R force the attack cards a scenario puts
 * there), no skill card in the graves (Cinderclaw's Scrap counts them), and no engine RNG is used, so every scenario resolves
 * exactly as before. A scenario's own setup runs after this and may replace any of it.
 */
export const dressSides = (world: World, def: ScenarioDef): void => {
  const { state } = world;
  // the engine offers one play per identical skill card, so a dressed copy of a skill the scenario casts would hide the
  // scenario's own card: the hand only holds skills of heroes the scenario never plays
  const played = new Set(def.chains.flat().map((p) => p.hero));
  (["A", "B"] as const).forEach((side, si) => {
    const p = state.players[side];
    let n = 0;
    const cid = (): string => `dress-${side}-${n++}`;
    const deck = (STARTER_DECKS[si * 3 % STARTER_DECKS.length] ?? STARTER_DECKS[0])?.cards ?? [];
    const cards: Card[] = deck.map((c): Card => (c.kind === "spell" ? { cid: cid(), kind: "spell", spellId: c.spellId } : { cid: cid(), kind: "item", itemId: c.itemId }));
    const take = (kind: "spell" | "item"): Card[] => {
      const i = cards.findIndex((c) => c.kind === kind && !p.hand.concat(p.grave).some((h) => h.kind === kind && JSON.stringify({ ...h, cid: 0 }) === JSON.stringify({ ...c, cid: 0 })));
      return i >= 0 ? cards.splice(i, 1) : [];
    };
    const free = [1, 3, 0, 4, 2].flatMap((lane) => state.units.filter((x) => x.side === side && x.lane === lane && !played.has(x.heroId)));
    const skill = (i: number, slot: "Q" | "E"): Card[] => {
      const u = free[i];
      const s = u ? getHero(world.host, u.heroId).skills[slot] : undefined;
      return u && s ? [{ cid: cid(), kind: "skill", skillId: s.id, heroId: u.heroId }] : [];
    };
    p.hand = [];
    p.grave = [];
    // one by one, so `take` sees what is already placed and every card shown differs
    for (const pick of [() => take("spell"), () => take("spell")]) p.grave.push(...pick());
    for (const pick of [() => skill(0, "Q"), () => take("spell"), () => skill(1, "E"), () => take("item")]) p.hand.push(...pick());
    p.deck = cards;
  });
};

/** A world in the Main Phase of side A with the scenario's board, full mana, a dressed hand, deck and graveyard (dressSides). */
export const scenarioWorld = (def: ScenarioDef, dress = true): World => {
  const host = contentHost();
  const world = createGame(host, { seed: 20261202, rosters: { A: def.board.A.slice(0, 5), B: def.board.B.slice(0, 5) } });
  const { state } = world;
  state.openLanes = [0, 1, 2, 3, 4];
  state.units = [
    ...def.board.A.slice(0, 5).map((h, i) => unitOf(world, "A", h, i as Lane)),
    ...def.board.B.slice(0, 5).map((h, i) => unitOf(world, "B", h, i as Lane)),
  ];
  state.phase = "main";
  state.step = "main";
  state.pendingDiscard = null;
  state.turn = "A";
  state.round = 6;
  for (const side of ["A", "B"] as const) {
    const p = state.players[side];
    p.hand = [];
    p.mana = RULES.mana.max;
    p.pendingSummon = undefined;
    p.turnsTaken = 3;
  }
  if (dress) dressSides(world, def);
  const unit = (side: Side, heroId: string): Unit => {
    const u = state.units.find((x) => x.side === side && x.heroId === heroId);
    if (!u) throw new Error(`Kịch bản: không có ${heroId} ở phe ${side}`);
    return u;
  };
  def.setup?.({ world, unit });
  return world;
};

export const scenarioMatch = (def: ScenarioDef, dress = true): ScenarioMatch => {
  const world = scenarioWorld(def, dress);
  const { state } = world;
  const listeners: ((change: Change) => void)[] = [];
  let busy: Promise<void> = Promise.resolve();
  let stopped = false;
  let n = 0;
  const refused: string[] = [];

  const apply = (side: Side, action: Action): void => {
    const before = structuredClone(state);
    const events = recordEvents(() => applyAction(world, side, action));
    const change: Change = { side, action, before, events };
    listeners.forEach((fn) => fn(change));
  };
  /** Applies, then waits until the screen has played the change (it registers its work with `hold` while notified). */
  const step = async (side: Side, action: Action): Promise<void> => {
    if (stopped) return;
    apply(side, action);
    await busy;
  };

  const actionOf = (play: ScenarioPlay): Action | undefined => {
    const caster = state.units.find((u) => u.side === play.side && u.heroId === play.hero);
    if (!caster) return undefined;
    const cid = `scn-${n++}`;
    const aimed = play.target ? state.units.find((u) => u.side === play.target?.side && u.lane === play.target?.lane)?.uid : undefined;
    if (play.key === "basic") {
      state.players[play.side].hand.push({ cid, kind: "attack" });
      const all = legalActions(world, play.side).filter((a) => a.type === "attack" && a.attackerUid === caster.uid && a.cardId === cid);
      return all.find((a) => a.type === "attack" && (!aimed || a.targetUid === aimed)) ?? all[0];
    }
    const skill = getHero(world.host, play.hero).skills[play.key];
    state.players[play.side].hand.push({ cid, kind: "skill", skillId: skill.id, heroId: play.hero });
    const all = legalActions(world, play.side).filter((a) => a.type === "skill" && a.cardId === cid);
    return all.find((a) => a.type === "skill" && (!aimed || a.targetUids.includes(aimed))) ?? (aimed ? undefined : all[0]);
  };

  const run = async (): Promise<void> => {
    // an optional Draw Phase skill-pile card first (ScenarioDef.draw, Cinderclaw's Scrap Shell). The Draw Phase is automatic
    // since 2026-12-10 (no draw action), so the scenario gives the hero's skill-pile card straight (`drawHeroSkill`) and
    // reports it as a change of its own (labelled endStandby: the turn then rests in its Main Phase).
    if (def.draw && !stopped) {
      const side = def.draw.side;
      state.turn = side;
      state.priority = null;
      state.step = "main";
      const hero = state.units.find((u) => u.side === side && u.heroId === def.draw?.hero);
      if (hero) {
        const before = structuredClone(state);
        const events = recordEvents(() => drawHeroSkill(world, side, hero));
        listeners.forEach((fn) => fn({ side, action: { type: "endStandby" }, before, events }));
        await busy;
      }
    }
    for (const plays of def.chains) {
      for (const play of plays) {
        if (stopped) return;
        // stacking an own link: the other side passes first (one pass hands priority back without resolving)
        if (state.chain.length > 0 && state.priority !== play.side) await step(state.priority ?? play.side, { type: "pass" });
        if (state.chain.length === 0 && state.turn !== play.side) {
          state.turn = play.side;
          state.priority = null;
        }
        state.players[play.side].mana = RULES.mana.max;
        const act = actionOf(play);
        if (!act) {
          refused.push(`${play.hero} ${play.key}`);
          continue;
        }
        await step(play.side, act);
      }
      for (let guard = 0; state.chain.length > 0 && guard < 12 && !stopped; guard++) await step(state.priority ?? "A", { type: "pass" });
    }
  };

  return {
    world,
    mode: { kind: "watch", level: "normal" },
    controlled: () => null,
    legal: () => [],
    act: () => "Kịch bản đang chạy",
    onChange: (fn) => listeners.push(fn),
    hold: (p) => {
      busy = busy.then(() => p).catch(() => undefined);
    },
    stop: () => {
      stopped = true;
    },
    run,
    refused,
  };
};
