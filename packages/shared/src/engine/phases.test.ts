import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { CANNON, GUN, RATTLER } from "../content/heroes/pyrra.ts";
import { ISOLATED_PREY } from "../content/heroes/kaszhra.ts";
import { HUNGER } from "../content/heroes/krillmaw.ts";
import { hasStatus } from "./combat.ts";
import { activateTrigger, attack, chooseSummon, createGame, discardCards, endStandby, endTurn as endTurnRaw, heroAction, pass, playSkill, chooseDraw, RuleError } from "./game.ts";
import { RULES } from "./rules.ts";
import { createHost, loadPlugin, type HeroDef, type PluginHost, type World } from "./host.ts";
import type { SkillModule } from "./skill.ts";
import type { Lane } from "../index.ts";
import type { Side, Unit } from "./types.ts";


/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6); when the next turn
 * waits in its Draw Phase (owner, 2026-12-02), takes the `deck` choice so the turn goes on as the old "draw 1" did (also for a
 * turn still waiting there, after a summon round).
 */
const endTurn = (world: World, side: Side): void => {
  if (world.state.step === "draw" && world.state.turn === side) chooseDraw(world, side, { kind: "deck" });
  endTurnRaw(world, side);
  const pending = world.state.pendingDiscard;
  if (pending?.side === side) {
    const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
    discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
  }
  if (world.state.step === "draw" && !world.state.winner) chooseDraw(world, world.state.turn, { kind: "deck" });
};

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane; A's first turn has begun. */
const duel = (a: string, b: string, host = contentHost()): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const addUnit = (world: World, side: Side, heroId: string, lane: Lane): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

/** A content-free probe hero that records every event with the turn step it arrived in. */
const probeHost = (seen: string[]): PluginHost => {
  const skill = (id: string, slot: "Q" | "E" | "R"): SkillModule => ({ id: `${id}.${slot}`, slot, name: slot, speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => {} });
  const probe = (id: string): HeroDef => ({
    id,
    name: "Probe",
    role: "fighter",
    damageType: "physical",
    stats: { maxHp: 500, ad: 50, ap: 0, armor: 0, mr: 0 },
    passive: {
      onEvent: (world, carrier, event) => {
        if (carrier.side !== "A") return;
        if (event.type === "turnStart" || event.type === "standby" || event.type === "turnEnd") seen.push(`${event.type}:${event.side}@${world.state.step}`);
      },
    },
    skills: { Q: skill(id, "Q"), E: skill(id, "E"), R: skill(id, "R") },
  });
  return loadPlugin(createHost(), { id: "probe", heroes: [probe("probe"), probe("probe2")] });
};

test("turn flow: Draw Phase (turnStart bookkeeping), Standby Phase (standby event), Main Phase, End Phase (turnEnd)", () => {
  const seen: string[] = [];
  const world = createGame(probeHost(seen), { seed: 3, rosters: { A: ["probe"], B: ["probe2"] } });
  assert.equal(world.state.phase, "summon");
  assert.equal(world.state.step, null, "no turn step during the hidden summon");
  chooseSummon(world, "A", { heroId: "probe", lane: 2 });
  chooseSummon(world, "B", { heroId: "probe2", lane: 2 });
  assert.deepEqual(seen, ["turnStart:A@draw", "standby:A@standby"]);
  assert.equal(world.state.step, "main", "nothing pending in the Standby: straight to the Main Phase");
  const handB = world.state.players.B.hand.length;
  endTurn(world, "A");
  assert.deepEqual(seen.slice(2), ["turnEnd:A@end", "turnStart:B@draw", "standby:B@standby"]);
  assert.equal(world.state.turn, "B");
  assert.equal(world.state.step, "main");
  assert.equal(world.state.players.B.hand.length, handB, "B's first turn draws nothing (its Draw Phase ran before the Standby)");
});

test("Standby trigger aimed at an enemy: Isolated Prey goes on the chain, the Standby waits for it, normal plays wait for the Main Phase", () => {
  const { world, ua: kaszhra, ub: valbrand } = duel("kaszhra", "valbrand");
  assert.equal(world.state.step, "standby");
  const link = world.state.chain.at(-1);
  assert.ok(link?.trigger && link.skillId === ISOLATED_PREY && link.casterUid === kaszhra.uid);
  assert.deepEqual(link.targetUids, [valbrand.uid], "the prey is chosen when it triggers");
  assert.equal(world.state.priority, "B", "the opponent may answer first");
  assert.throws(() => endTurn(world, "A"), /Chuỗi chưa giải quyết xong/);
  assert.throws(() => attack(world, "A", kaszhra.uid, valbrand.uid, giveAttack(world, "A")), /Chưa tới quyền|Quick/);
  pass(world, "B");
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "kaszhra.e", "kaszhra"), kaszhra.uid, [valbrand.uid]), /Quick/);
  pass(world, "A");
  assert.equal(world.state.chain.length, 0);
  assert.equal(world.state.step, "main", "the chain resolved and nothing else waits: Main Phase");
  attack(world, "A", kaszhra.uid, valbrand.uid, giveAttack(world, "A"));
  assert.equal(world.state.chain.length, 1, "attacks are Main-Phase plays");
});

test("Quick answer in the Standby: the targeted enemy Kaszhra dodges Isolated Prey with Leaf Veil", () => {
  const { world, ub: foe } = duel("kaszhra", "kaszhra");
  assert.equal(world.state.step, "standby");
  assert.deepEqual(world.state.chain.at(-1)?.targetUids, [foe.uid]);
  playSkill(world, "B", giveSkill(world, "B", "kaszhra.r", "kaszhra"), foe.uid);
  assert.equal(world.state.chain.length, 2, "the answer stacks on the trigger");
  assert.equal(world.state.step, "standby");
  pass(world, "A");
  pass(world, "B");
  assert.equal(hasStatus(foe, "isolated"), false, "she left the trigger's targets");
  assert.ok(hasStatus(foe, "stealth"));
  assert.equal(world.state.step, "main");
});

test("a trigger link re-checks its targets and fizzles when its carrier is gone", () => {
  const { world, ua: kaszhra, ub: valbrand } = duel("kaszhra", "valbrand");
  pass(world, "B");
  pass(world, "A");
  valbrand.statuses = [];
  activateTrigger(world, kaszhra, ISOLATED_PREY, [valbrand]);
  kaszhra.hp = 0;
  kaszhra.respawnRound = world.state.round + 3;
  pass(world, "B");
  pass(world, "A");
  assert.equal(hasStatus(valbrand, "isolated"), false);
  assert.match(world.state.log.at(-1) ?? "", /bị hụt/);
  activateTrigger(world, valbrand, ISOLATED_PREY, []);
  assert.equal(world.state.chain.length, 0, "no target: nothing goes on the chain");
});

test("Pyrra chooses her gun only in her side's Standby Phase; the Standby waits for her choice", () => {
  const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
  assert.equal(world.state.step, "standby", "a Standby choice is pending");
  heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]);
  assert.equal(pyrra.stacks[GUN], CANNON);
  assert.equal(world.state.step, "standby", "she may still change her mind");
  endStandby(world, "A");
  assert.equal(world.state.step, "main");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["rattler"]), /Standby/);
  assert.throws(() => endStandby(world, "A"), /Standby/);
  endTurn(world, "A");
  assert.throws(() => heroAction(world, "B", pyrra.uid, "chooseGun", ["rattler"]), /không hành động/, "not on the opponent's turn");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["rattler"]), /Chưa tới lượt/);
  while (world.state.turn !== "A") endTurn(world, world.state.turn);
  assert.equal(world.state.step, "standby");
  // A refused Main-Phase move changes nothing: the Standby stays.
  assert.throws(() => attack(world, "A", pyrra.uid, pyrra.uid, giveAttack(world, "A")), /mục tiêu/);
  assert.equal(world.state.step, "standby");
  heroAction(world, "A", pyrra.uid, "chooseGun", ["rattler"]);
  assert.equal(pyrra.stacks[GUN], RATTLER);
  // A Main-Phase play ends the Standby by itself.
  attack(world, "A", pyrra.uid, valbrand.uid, giveAttack(world, "A"));
  assert.equal(world.state.step, "main");
  pass(world, "B");
  pass(world, "A");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]), /Standby/);
});

test("Main-Phase hero actions: one taken from the Standby ends it; a refused one leaves the Standby as it was", () => {
  // Cinderclaw's once-a-turn Shell pick was the content example; it became his Draw Phase choice (owner, 2026-12-05), so a
  // content-free hero with a Main-Phase action stands in for it.
  const host = contentHost();
  const skill = (slot: "Q" | "E" | "R"): SkillModule => ({ id: `mainprobe.${slot}`, slot, name: slot, speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => {} });
  loadPlugin(host, {
    id: "mainprobe",
    heroes: [{
      id: "mainprobe", name: "Main Probe", role: "fighter", damageType: "physical",
      stats: { maxHp: 500, ad: 50, ap: 0, armor: 0, mr: 0 },
      actions: [{
        id: "mark",
        name: "Mark",
        run: (_world, unit, [arg]) => {
          if (arg !== "ok") throw new RuleError("Cần chọn 1 lá chiêu");
          unit.stacks["mainprobe.mark"] = 1;
        },
      }],
      skills: { Q: skill("Q"), E: skill("E"), R: skill("R") },
    }],
  });
  const { world, ua: pyrra } = duel("pyrra", "valbrand", host);
  const probe = addUnit(world, "A", "mainprobe", 1);
  assert.equal(world.state.step, "standby");
  assert.throws(() => heroAction(world, "A", probe.uid, "mark", ["none"]), /lá chiêu/);
  assert.equal(world.state.step, "standby", "the refused action changed nothing");
  heroAction(world, "A", probe.uid, "mark", ["ok"]);
  assert.equal(world.state.step, "main", "it is a Main-Phase action");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]), /Standby/);
});

test("Standby effects listen to `standby`, not to `turnStart`: Krillmaw's Hunger grows once per own Standby Phase", () => {
  const { world, ua: krillmaw } = duel("krillmaw", "valbrand");
  const first = krillmaw.stacks[HUNGER] ?? 0;
  assert.ok(first > 0, "his first Standby");
  endTurn(world, "A");
  assert.ok(world.state.players.B.turnsTaken === 1, "B's turn");
  assert.equal(krillmaw.stacks[HUNGER] ?? 0, first, "not in the enemy's Standby");
  while (world.state.turn !== "A") endTurn(world, world.state.turn);
  assert.ok((krillmaw.stacks[HUNGER] ?? 0) > first);
});

test("hand limit 6 (owner, 2026-12-02; was 8), Yu-Gi-Oh style: nothing burns; above 6 lasting cards the End Phase waits for discardCards, then the turn passes", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const a = world.state.players.A;
  a.hand = Array.from({ length: RULES.handLimit + 2 }, (_, i) => ({ cid: `h-${i}`, kind: "attack" as const }));
  // A temporary card never counts and cannot be discarded (this one lasts through B's turn).
  a.hand.push({ cid: "temp-1", kind: "skill", skillId: "valbrand.q", heroId: "valbrand", temp: true, tempUntil: "B" });
  endTurnRaw(world, "A");
  assert.deepEqual(world.state.pendingDiscard, { side: "A", count: 2 });
  assert.equal(world.state.turn, "A");
  assert.equal(world.state.step, "end");
  assert.throws(() => endTurnRaw(world, "A"), /Phải bỏ 2 lá/);
  assert.throws(() => attack(world, "A", valbrand.uid, lirien.uid, giveAttack(world, "A")), /Phải bỏ/);
  a.hand.pop();
  assert.throws(() => discardCards(world, "B", ["h-0", "h-1"]), /Không có lá nào phải bỏ/);
  assert.throws(() => discardCards(world, "A", ["h-0"]), /Chọn đúng 2 lá/);
  assert.throws(() => discardCards(world, "A", ["h-0", "h-0"]), /một lần/);
  assert.throws(() => discardCards(world, "A", ["h-0", "nope"]), /Không có lá này/);
  assert.throws(() => discardCards(world, "A", ["h-0", "temp-1"]), /Lá tạm/);
  discardCards(world, "A", ["h-3", "h-7"]);
  assert.equal(world.state.pendingDiscard, null);
  assert.deepEqual(a.grave.slice(-2).map((c) => c.cid), ["h-3", "h-7"], "discarded cards go to the graveyard");
  assert.equal(a.hand.filter((c) => !(c.kind === "skill" && c.temp)).length, RULES.handLimit);
  assert.equal(world.state.turn, "B", "the turn passed");
  assert.equal(world.state.step, "main");
  // Exactly 6 lasting cards: no discard step.
  const b = world.state.players.B;
  b.hand = Array.from({ length: RULES.handLimit }, (_, i) => ({ cid: `b-${i}`, kind: "attack" as const }));
  endTurnRaw(world, "B");
  assert.equal(world.state.pendingDiscard, null);
  assert.ok(!b.grave.some((c) => c.cid.startsWith("b-")), "nothing discarded at exactly the limit");
});

test("drawing and receiving cards never burn: a full hand still takes the draw", () => {
  const { world } = duel("valbrand", "lirien");
  const b = world.state.players.B;
  b.hand = Array.from({ length: RULES.handLimit }, (_, i) => ({ cid: `b-${i}`, kind: "attack" as const }));
  const grave = b.grave.length;
  endTurn(world, "A");
  while (world.state.players.B.turnsTaken < 2) {
    endTurn(world, world.state.turn);
    if (world.state.pendingDiscard) {
      const side = world.state.pendingDiscard.side;
      const ids = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp)).slice(0, world.state.pendingDiscard.count).map((c) => c.cid);
      discardCards(world, side, ids);
    }
  }
  assert.equal(b.grave.length, grave, "B's second turn drew into a full hand and burnt nothing");
  assert.ok(b.hand.length > RULES.handLimit);
});
