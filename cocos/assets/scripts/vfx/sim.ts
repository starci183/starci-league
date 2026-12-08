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
/** The scenario runner's listener (set once it is used), fed every engine event the spy hears. */
let scenarioTap: ((world: World, event: Parameters<NonNullable<NonNullable<ReturnType<typeof getHero>["passive"]>["onEvent"]>>[2]) => void) | null = null;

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
        onEvent: (world, _carrier, event) => {
          if (seen.has(event)) return;
          seen.add(event);
          scenarioTap?.(world, event);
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

// ---- Scenarios (vfx/scenarios.ts): several engine set-ups per skill, chains built for real ----

/** One card played in a scenario: by `side`'s hero `hero`, its skill `key` (or a basic attack), aimed at `target`. */
export interface ScenarioPlay {
  side: Side;
  hero: string;
  key: SimKey;
  /** The unit aimed at (side and lane); absent = the skill's own target rule picks (opposite, self, every enemy...). */
  target?: { side: Side; lane: number };
  /** Meta the effect reads (a form, ...) passed to the VFX of this link. */
  meta?: Record<string, unknown>;
}
export interface ScenarioSetupApi {
  world: World;
  /** The unit of hero `heroId` on `side`. */
  unit: (side: Side, heroId: string) => Unit;
}
export interface ScenarioDef {
  /** Vietnamese name, shown in the gallery and used in `&scenario=<name>`. */
  name: string;
  /** The slot the scenario tests ("basic" | "p" | "q" | "e" | "r"). */
  slot: string;
  /** Heroes of side A and side B by lane 0..4 (A lane 2 is the gallery's caster slot). */
  board: { A: string[]; B: string[] };
  /** Arranges the board before the plays: stacks, statuses, stats. */
  setup?: (api: ScenarioSetupApi) => void;
  /**
   * A Draw Phase skill choice played before the chains (the gallery match only): `side` chooses "rút chiêu" for `hero`
   * (Cinderclaw's Scrap Shell takes a graveyard Q/E as a Shell; match-fx plays `<hero>_shell`). Optional, additive.
   */
  draw?: { side: Side; hero: string };
  /**
   * The plays, chain by chain: every inner list is one chain (its plays become links 1..N in order; a side may stack its own
   * links, the other side then passes in between), resolved before the next chain starts. A chain whose first play is the
   * other side's acts in that side's turn.
   */
  chains: ScenarioPlay[][];
}
/** One thing the engine did, with where it happened and who caused it. */
export interface ScenarioEvent {
  kind: "damage" | "heal" | "shield" | "status" | "move" | "summon" | "card";
  side: Side;
  lane: number;
  heroId: string;
  amount?: number;
  /** Status id (status) or skill id of the cause (damage, status). */
  id?: string;
  skillId?: string;
  /** The unit that caused it. */
  by?: { side: Side; lane: number; heroId: string };
  from?: number;
}
export interface ScenarioLink {
  play: ScenarioPlay;
  side: Side;
  lane: number;
  /** The engine accepted the play as this link (false: refused, the reason is in `note`). */
  placed: boolean;
  quick: boolean;
  note?: string;
  /** What this link did when it resolved (in engine order); empty when negated, dodged or fizzled. */
  events: ScenarioEvent[];
}
export interface ScenarioChain {
  links: ScenarioLink[];
  /** What happened after the whole chain resolved (cards given, triggers). */
  tail: ScenarioEvent[];
}
export interface ScenarioResult {
  ok: boolean;
  reason?: string;
  chains: ScenarioChain[];
  /** The engine log lines of the run (for the status line). */
  log: string[];
}

let trace: { bucket: number | "tail"; e: ScenarioEvent }[] | null = null;
let afterChain = false;
let traceState: World["state"] | null = null;

const evOf = (world: World, event: Parameters<NonNullable<NonNullable<ReturnType<typeof getHero>["passive"]>["onEvent"]>>[2]): ScenarioEvent | null => {
  const at = (u: Unit) => ({ side: u.side, lane: u.lane, heroId: u.heroId });
  const byUid = (uid?: string) => (uid ? world.state.units.find((u) => u.uid === uid) : undefined);
  switch (event.type) {
    case "damageDealt":
      return event.amount > 0 ? { kind: "damage", ...at(event.target), amount: Math.round(event.amount), skillId: event.skillId ?? undefined, by: event.source ? at(event.source) : undefined } : null;
    case "healed":
      return event.amount > 0 ? { kind: "heal", ...at(event.target), amount: Math.round(event.amount), by: event.source ? at(event.source) : undefined } : null;
    case "shielded":
      return event.amount > 0 ? { kind: "shield", ...at(event.target), amount: Math.round(event.amount), by: event.source ? at(event.source) : undefined } : null;
    case "statusApplied": {
      if (event.id === SPY) return null;
      const by = byUid(event.sourceUid);
      return { kind: "status", ...at(event.target), id: event.id, skillId: event.skillId, by: by ? at(by) : undefined };
    }
    case "unitMoved":
      return { kind: "move", ...at(event.unit), lane: event.to, from: event.from };
    case "summoned":
      return { kind: "summon", ...at(event.unit) };
    default:
      return null;
  }
};

/** Hooks the spy (hostWithSpy) uses to feed the scenario trace. */
const traceEvent = (world: World, event: Parameters<typeof evOf>[1]): void => {
  // the bot's legal-move search plays actions on copies of the world: only the scenario's own world counts
  if (!trace || world.state !== traceState) return;
  if (event.type === "chainResolved") afterChain = true;
  const e = evOf(world, event);
  if (e) trace.push({ bucket: afterChain ? "tail" : world.state.chain.length, e });
};

const scenarioInner = (def: ScenarioDef): ScenarioResult => {
  const fail = (reason: string): ScenarioResult => ({ ok: false, reason, chains: [], log: [] });
  const host = hostWithSpy();
  scenarioTap = traceEvent;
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
  const unit = (side: Side, heroId: string): Unit => {
    const u = state.units.find((x) => x.side === side && x.heroId === heroId);
    if (!u) throw new Error(`Kịch bản: không có ${heroId} ở phe ${side}`);
    return u;
  };
  def.setup?.({ world, unit });
  traceState = state;
  const chains: ScenarioChain[] = [];
  let n = 0;
  for (const plays of def.chains) {
    trace = [];
    afterChain = false;
    const links: ScenarioLink[] = [];
    for (const play of plays) {
      const caster = unit(play.side, play.hero);
      if (state.chain.length > 0 && state.priority !== play.side) applyAction(world, state.priority ?? play.side, { type: "pass" });
      if (state.chain.length === 0 && state.turn !== play.side) {
        state.turn = play.side;
        state.priority = null;
      }
      state.players[play.side].mana = RULES.mana.max;
      const cid = `vfx-s${n++}`;
      const aimed = play.target ? state.units.find((u) => u.side === play.target?.side && u.lane === play.target?.lane)?.uid : undefined;
      let act: Action | undefined;
      let quick = false;
      if (play.key === "basic") {
        state.players[play.side].hand.push({ cid, kind: "attack" });
        const all = legalActions(world, play.side).filter((a) => a.type === "attack" && a.attackerUid === caster.uid && a.cardId === cid);
        act = all.find((a) => a.type === "attack" && (!aimed || a.targetUid === aimed)) ?? all[0];
      } else {
        const skill = getHero(host, play.hero).skills[play.key];
        quick = skill.speed === "quick";
        state.players[play.side].hand.push({ cid, kind: "skill", skillId: skill.id, heroId: play.hero });
        const all = legalActions(world, play.side).filter((a) => a.type === "skill" && a.cardId === cid);
        act = all.find((a) => a.type === "skill" && (!aimed || a.targetUids.includes(aimed))) ?? (aimed ? undefined : all[0]);
      }
      const link: ScenarioLink = { play, side: play.side, lane: caster.lane, placed: !!act, quick, events: [] };
      if (!act) link.note = `Engine không cho ${play.hero} ${play.key} ở đây`;
      else applyAction(world, play.side, act);
      links.push(link);
    }
    // place index of every link that went on the chain = its index among placed links
    const placed = links.filter((l) => l.placed);
    const handBefore = new Set((["A", "B"] as const).flatMap((sd) => state.players[sd].hand.map((c) => c.cid)));
    for (let guard = 0; state.chain.length > 0 && guard < 12; guard++) applyAction(world, state.priority ?? "A", { type: "pass" });
    const tail: ScenarioEvent[] = [];
    for (const t of trace) {
      if (t.bucket === "tail") tail.push(t.e);
      else placed[t.bucket]?.events.push(t.e);
    }
    // cards a side received when the chain finished (a passive giving a card, Ravessa's Fallen Blades)
    for (const sd of ["A", "B"] as const) {
      for (const c of state.players[sd].hand) {
        if (handBefore.has(c.cid) || c.kind !== "skill") continue;
        const owner = state.units.find((u) => u.side === sd && u.heroId === c.heroId);
        tail.push({ kind: "card", side: sd, lane: owner?.lane ?? 2, heroId: c.heroId, skillId: c.skillId });
      }
    }
    chains.push({ links, tail });
  }
  trace = null;
  return { ok: true, chains, log: state.log.slice(-12) };
};

/** Runs a scenario through the real engine; an engine error returns `ok: false` instead of breaking the gallery. */
export const simulateScenario = (def: ScenarioDef): ScenarioResult => {
  try {
    return scenarioInner(def);
  } catch (e) {
    trace = null;
    return { ok: false, reason: (e as Error).message, chains: [], log: [] };
  }
};
