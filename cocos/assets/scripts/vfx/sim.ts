// Plays one skill or basic attack through the REAL shared engine for the VFX gallery: a board with five heroes a side, every
// lane open, the caster in the middle lane of side A. The card is played with a legal action of the shared bot module, the
// chain is passed until it resolves, and the hits are read back: damage in engine order (a spy status records every
// `damageDealt` event with its source), then heals and shields from the HP / shield difference, moves and new statuses.
// The gallery turns them into ctx.to / ctx.hops, so a preview shows the engine's real targets and hit count.
import { allPlugins } from "../shared/content/index";
import { legalActions, type Action } from "../shared/bot/index";
import { applyAction } from "../shared/bot/action";
import type { Lane } from "../shared/index";
import { createGame, createHost, getHero, loadPlugin, RULES, type PluginHost, type Side, type Unit, type World } from "../shared/engine/index";

export type SimKey = "Q" | "E" | "R" | "basic";

/** One hit, heal or shield, with the slot it came from (`via`: the unit whose event it was; the caster otherwise). */
export interface SimHit {
  kind: "heal" | "shield" | "damage";
  side: Side;
  lane: number;
  amount: number;
  via?: { side: Side; lane: number };
}
export interface SimMove {
  heroId: string;
  side: Side;
  from: number;
  to: number;
}
export interface SimStatus {
  side: Side;
  lane: number;
  id: string;
}
export interface SimResult {
  ok: boolean;
  /** Why the engine refused (no legal play, a Quick that needs a chain...). */
  reason?: string;
  hits: SimHit[];
  moves: SimMove[];
  statuses: SimStatus[];
}
export interface SimOptions {
  hero: string;
  key: SimKey;
  /** Four allies for lanes 0, 1, 3, 4. */
  mates: string[];
  /** Five enemies for lanes 0..4. */
  foes: string[];
  /** The enemy lane to aim at when the skill picks a target (default: any legal target). */
  lane?: number;
  /** Mana to spend on a chosen-cost skill (Aurelle R). */
  spend?: number;
  /** Stacks to put on the caster before the play (Pyrra's gun: { "pyrra.gun": 1 }). */
  stacks?: Record<string, number>;
}

const SPY = "vfx.spy";
let spyHost: PluginHost | null = null;
let heard: { source: Unit | null; target: Unit; amount: number }[] = [];
let moved: { unit: Unit; from: number; to: number }[] = [];

/** A host with every content plugin plus the spy status that records damage and moves. */
const hostWithSpy = (): PluginHost => {
  if (spyHost) return spyHost;
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const seen = new Set<object>();
  loadPlugin(host, {
    id: "vfx-spy",
    statuses: [
      {
        id: SPY,
        name: "",
        onEvent: (_world, _carrier, event) => {
          if (seen.has(event)) return;
          seen.add(event);
          if (event.type === "damageDealt" && event.amount > 0) heard.push({ source: event.source, target: event.target, amount: event.amount });
          if (event.type === "unitMoved") moved.push({ unit: event.unit, from: event.from, to: event.to });
        },
      },
    ],
  });
  spyHost = host;
  return host;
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
    statuses: [{ id: SPY, turns: 99 }],
    stacks: {},
    respawnRound: null,
    cardlessUsed: false,
  };
};

const simulateInner = (o: SimOptions): SimResult => {
  const fail = (reason: string): SimResult => ({ ok: false, reason, hits: [], moves: [], statuses: [] });
  heard = [];
  moved = [];
  const host = hostWithSpy();
  const teamA = [o.hero, ...o.mates].slice(0, 5);
  const world = createGame(host, { seed: 20261129 + Math.floor(Math.random() * 1000), rosters: { A: teamA, B: o.foes.slice(0, 5) } });
  const { state } = world;
  state.openLanes = [0, 1, 2, 3, 4];
  state.units = [
    unitOf(world, "A", o.hero, 2),
    ...o.mates.slice(0, 4).map((h, i) => unitOf(world, "A", h, [0, 1, 3, 4][i] as Lane)),
    ...o.foes.slice(0, 5).map((h, i) => unitOf(world, "B", h, i as Lane)),
  ];
  state.phase = "main";
  // The engine's turn steps: the preview plays straight in the Main Phase with no discard waiting.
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
  const caster = state.units[0];
  Object.assign(caster.stacks, o.stacks ?? {});
  const foeUid = o.lane === undefined ? undefined : state.units.find((u) => u.side === "B" && u.lane === o.lane)?.uid;

  let act: Action | undefined;
  if (o.key === "basic") {
    const cid = `vfx-atk`;
    state.players.A.hand.push({ cid, kind: "attack" });
    const all = legalActions(world, "A").filter((a) => a.type === "attack" && a.attackerUid === caster.uid);
    act = all.find((a) => a.type === "attack" && a.targetUid === foeUid) ?? all.find((a) => a.type === "attack" && a.cardId === cid) ?? all[0];
  } else {
    const hero = getHero(host, o.hero);
    const cid = `vfx-${o.key}`;
    state.players.A.hand.push({ cid, kind: "skill", skillId: hero.skills[o.key].id, heroId: o.hero });
    const all = legalActions(world, "A").filter((a) => a.type === "skill" && a.cardId === cid);
    const spendOk = (a: Action) => o.spend === undefined || (a.type === "skill" && a.spend === o.spend);
    act = all.find((a) => a.type === "skill" && spendOk(a) && (!foeUid || a.targetUids.includes(foeUid))) ?? all.find(spendOk) ?? all[0];
  }
  if (!act) return fail("Engine không cho đánh lá này ở thế cờ demo (chiêu Quick cần chuỗi, hoặc thiếu điều kiện)");

  const before = new Map(state.units.map((u) => [u.uid, { hp: u.hp, shield: u.shield, statuses: new Set(u.statuses.map((s) => s.id)) }]));
  applyAction(world, "A", act);
  // Both sides pass until the chain resolves (the other side never answers in the preview).
  for (let guard = 0; state.chain.length > 0 && guard < 8; guard++) applyAction(world, state.priority ?? "A", { type: "pass" });

  const where = (u: Unit) => ({ side: u.side, lane: u.lane });
  const hits: SimHit[] = heard.map((h) => ({ kind: "damage", ...where(h.target), amount: Math.round(h.amount), via: h.source && h.source !== caster ? where(h.source) : undefined }));
  const statuses: SimStatus[] = [];
  for (const u of state.units) {
    const b = before.get(u.uid);
    if (!b) continue;
    if (u.hp > b.hp) hits.push({ kind: "heal", ...where(u), amount: Math.round(u.hp - b.hp) });
    if (u.shield > b.shield) hits.push({ kind: "shield", ...where(u), amount: Math.round(u.shield - b.shield) });
    for (const s of u.statuses) if (s.id !== SPY && !b.statuses.has(s.id)) statuses.push({ ...where(u), id: s.id });
  }
  return { ok: true, hits, moves: moved.map((m) => ({ heroId: m.unit.heroId, side: m.unit.side, from: m.from, to: m.to })), statuses };
};

/** Safe simulation: an engine error (a demo board the skill does not accept) returns an empty result instead of blocking the gallery. */
export const simulate = (o: SimOptions): SimResult => {
  try {
    return simulateInner(o);
  } catch (e) {
    return { ok: false, reason: (e as Error).message, hits: [], moves: [], statuses: [] };
  }
};
