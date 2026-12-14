import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAction, legalActions } from "../bot/index.ts";
import { resolveSkill } from "../engine/cast.ts";
import { attackSpeedOf, dealDamage, hasStatus, kill } from "../engine/combat.ts";
import { attack, chooseSummon, combineItems, createGame, endTurn, equipItem, pass } from "../engine/game.ts";
import { createHost, loadPlugin, type World } from "../engine/host.ts";
import { addItemStats } from "../engine/items.ts";
import { RULES } from "../engine/rules.ts";
import type { Side, Unit } from "../engine/types.ts";
import { ITEM_BALANCE as IB } from "./balance.ts";
import { allPlugins } from "./index.ts";
import { ASHES, ITEM_RECIPES, ITEMS } from "./items.ts";

const duel = (a: string, b: string): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

const giveItem = (world: World, side: Side, itemId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "item", itemId });
  return cid;
};

/** Puts an item on a unit without the card flow (for effect tests on either side). */
const wear = (world: World, unit: Unit, itemId: string): void => {
  (unit.items ??= []).push(itemId);
  addItemStats(unit, world.host.items.get(itemId)!);
};

const mitigated = (amount: number, defense: number) => Math.round((amount * 100) / (100 + defense));

test("unequip: returns the exact middle card, rejects stale slots, wrong side and open chain", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  const base = ua.base.ad;
  const ids = ["long-sword", "kiem_tu_than", "long-sword"].map(id => {
    const cid = giveItem(world, "A", id);
    equipItem(world, "A", cid, ua.uid);
    return cid;
  });
  const remove = legalActions(world, "A").find(a => a.type === "unequip" && a.slot === 1);
  assert.ok(remove && remove.type === "unequip");
  const count = world.state.players.A.hand.length;
  assert.throws(() => applyAction(world, "B", remove));
  assert.throws(() => applyAction(world, "A", { ...remove, slot: 0 }));
  assert.throws(() => applyAction(world, "A", { ...remove, cardId: ids[0]! }));
  applyAction(world, "A", remove);
  assert.throws(() => applyAction(world, "A", remove));
  assert.deepEqual(ua.itemCardIds, [ids[0], ids[2]]);
  assert.equal(world.state.players.A.hand.length, count + 1);
  assert.equal(world.state.players.A.hand.at(-1)?.cid, ids[1]);
  const first = legalActions(world, "A").find(a => a.type === "unequip" && a.slot === 0)!;
  applyAction(world, "A", first);
  assert.throws(() => applyAction(world, "A", first));
  applyAction(world, "A", legalActions(world, "A").find(a => a.type === "unequip")!);
  assert.equal(ua.base.ad, base);
  assert.deepEqual(ua.items, []);
  equipItem(world, "A", ids[1]!, ua.uid);
  const active = legalActions(world, "A").find(a => a.type === "unequip")!;
  world.state.players.A.hand.push({ cid: "basic-test", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "basic-test");
  assert.throws(() => applyAction(world, "A", active), /Chuỗi/);
  assert.ok(!legalActions(world, "A").some(a => a.type === "unequip"));
  assert.deepEqual(ua.itemCardIds, [ids[1]]);
});

test("unequip: passive bonuses disappear, consumption persists, HP gear cannot heal by cycling", () => {
  const { world, ua } = duel("mirri", "valbrand");
  for (const id of ["mu_rabadon", "giap_thien_than", "giants-belt", "recurve-bow"]) {
    const base = { ...ua.base };
    const hp = ua.hp;
    const cid = giveItem(world, "A", id);
    equipItem(world, "A", cid, ua.uid);
    const remove = legalActions(world, "A").find(a => a.type === "unequip")!;
    if (id === "giants-belt") {
      const full = ua.hp;
      ua.hp = 1;
      assert.throws(() => applyAction(world, "A", remove));
      assert.deepEqual(ua.items, [id]);
      ua.hp = full;
    }
    if (id === "giap_thien_than") ua.stacks["item.giap_thien_than.used"] = 1;
    applyAction(world, "A", remove);
    assert.deepEqual(ua.base, base);
    assert.equal(ua.hp, hp);
    equipItem(world, "A", cid, ua.uid);
    if (id === "giap_thien_than") assert.equal(ua.stacks["item.giap_thien_than.used"], 1);
    applyAction(world, "A", remove);
    assert.equal(ua.hp, hp);
  }
});

test("items: 8 components and 36 finished items, every finished item has a recipe of two components", () => {
  assert.equal(ITEMS.filter((i) => i.component).length, 8);
  assert.equal(ITEMS.filter((i) => !i.component).length, 36);
  const components = new Set(ITEMS.filter((i) => i.component).map((i) => i.id));
  for (const item of ITEMS.filter((i) => !i.component)) {
    assert.ok(item.recipe && components.has(item.recipe[0]) && components.has(item.recipe[1]), item.id);
    assert.deepEqual(item.recipe, ITEM_RECIPES[item.id]);
  }
});

test("combine: 2 component cards in hand become one finished item card, no gold (owner, 2026-11-30)", () => {
  const { world } = duel("mirri", "valbrand");
  const hand = () => world.state.players.A.hand;
  const sword = giveItem(world, "A", "long-sword");
  const bow = giveItem(world, "A", "recurve-bow");
  assert.throws(() => combineItems(world, "A", sword, sword), /khác nhau/);
  const card = combineItems(world, "A", bow, sword);
  assert.deepEqual(card.kind === "item" && card.itemId, "cuong_dao");
  assert.ok(hand().includes(card));
  assert.ok(![sword, bow].some((cid) => hand().some((c) => c.cid === cid)));
  // A finished item is no component: it does not combine again.
  const other = giveItem(world, "A", "tear");
  assert.throws(() => combineItems(world, "A", card.cid, other), /không ghép được/);
});

test("equip: stats are added (HP × itemScale, max and current), at most 3 items, they stay through death", () => {
  const { world, ua } = duel("mirri", "valbrand");
  const before = { ...ua.base, hp: ua.hp };
  equipItem(world, "A", giveItem(world, "A", "giap_warmog"), ua.uid);
  const hp = Math.round(IB.giap_warmog.stats.maxHp * RULES.itemScale.maxHp);
  assert.equal(hp, 500); // owner 2026-11-30: item HP counts as written (no ×0.4)
  assert.equal(ua.base.maxHp, before.maxHp + hp);
  assert.equal(ua.hp, before.hp + hp);
  equipItem(world, "A", giveItem(world, "A", "kiem_tu_than"), ua.uid);
  assert.equal(ua.base.ad, before.ad + IB.kiem_tu_than.stats.ad);
  equipItem(world, "A", giveItem(world, "A", "recurve-bow"), ua.uid);
  assert.equal(attackSpeedOf(world, ua), RULES.baseAttackSpeed + IB["recurve-bow"].stats.attackSpeed);
  assert.throws(() => equipItem(world, "A", giveItem(world, "A", "cloak"), ua.uid), /3 món/);
  assert.deepEqual(ua.items, ["giap_warmog", "kiem_tu_than", "recurve-bow"]);
  kill(world, ua, null);
  assert.equal(ua.items?.length, 3);
  assert.equal(ua.respawnRound, world.state.round + RULES.respawnRounds);
  assert.throws(() => equipItem(world, "A", giveItem(world, "A", "cloak"), ua.uid), /trên sân/);
});

test("crit: a 100% crit basic attack deals RULES.critDamage times its damage", () => {
  const { world, ua, ub } = duel("valbrand", "valbrand");
  ua.base.crit = 1;
  const cid = `test-${world.state.nextId++}`;
  world.state.players.A.hand.push({ cid, kind: "attack" });
  const hp = ub.hp;
  attack(world, "A", ua.uid, ub.uid, cid);
  pass(world, "B");
  pass(world, "A");
  assert.equal(hp - ub.hp, mitigated(ua.base.ad * RULES.critDamage, ub.base.armor));
});

test("Giáp Gai: a basic attack hit on the wearer deals p1 + p2 × armor magic back", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  wear(world, ub, "ao_choang_gai");
  const hp = ua.hp;
  dealDamage(world, ua, ub, 50, "physical", null);
  assert.equal(hp - ua.hp, mitigated(IB.ao_choang_gai.p1 + IB.ao_choang_gai.p2 * ub.base.armor, ua.base.mr));
  // A skill hit is no attack: no thorns.
  const hp2 = ua.hp;
  dealDamage(world, ua, ub, 50, "magic", "mirri.q");
  assert.equal(ua.hp, hp2);
});

test("Áo Choàng Bóng Tối: the first death leaves the wearer at p1 HP, the second is a real death", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  wear(world, ub, "ao_choang_bong_toi");
  dealDamage(world, ua, ub, 99999, "true", null);
  assert.equal(ub.hp, IB.ao_choang_bong_toi.p1);
  assert.equal(ub.respawnRound, null);
  assert.equal(world.state.players.B.livesLost, 0);
  dealDamage(world, ua, ub, 99999, "true", null);
  assert.notEqual(ub.respawnRound, null);
  assert.equal(world.state.players.B.livesLost, 1);
});

test("Móc Diệt Thủy Quái: the p1-th basic hit in a row on one enemy adds p2 + p3 × AD true damage", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  wear(world, ua, "sat_thu_kraken");
  const lost: number[] = [];
  for (let i = 0; i < 3; i++) {
    const hp = ub.hp;
    dealDamage(world, ua, ub, 40, "physical", null);
    lost.push(hp - ub.hp);
  }
  assert.equal(lost[0], lost[1]);
  assert.equal((lost[2] ?? 0) - (lost[0] ?? 0), Math.round(IB.sat_thu_kraken.p2 + IB.sat_thu_kraken.p3 * ua.base.ad));
});

test("Mặt Nạ Liandry: a damaging skill puts Ashes on the target, which burns p1 × its max HP at its turn start", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  wear(world, ua, "mat_na_liandry");
  resolveSkill(world, ua, "mirri.q", "own", [ub]);
  assert.ok(hasStatus(ub, ASHES));
  const hp = ub.hp;
  endTurn(world, "A"); // B's turn starts: the Ashes burn once
  assert.equal(hp - ub.hp, mitigated(IB.mat_na_liandry.p1 * ub.base.maxHp, ub.base.mr));
});

test("Mũ Rabadon: the wearer's total AP is raised by p1; Giáp Máu Warmog heals p1 × max HP at its turn start", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  equipItem(world, "A", giveItem(world, "A", "mu_rabadon"), ua.uid);
  assert.equal(ua.base.ap, IB.mu_rabadon.stats.ap + Math.round(IB.mu_rabadon.stats.ap * IB.mu_rabadon.p1));
  equipItem(world, "A", giveItem(world, "A", "oversized-rod"), ua.uid);
  const raw = IB.mu_rabadon.stats.ap + IB["oversized-rod"].stats.ap;
  assert.equal(ua.base.ap, raw + Math.round(raw * IB.mu_rabadon.p1));

  wear(world, ub, "giap_warmog");
  ub.hp -= 200; // lost outside a hit: Warmog saw no damage in A's turn
  const hp = ub.hp;
  endTurn(world, "A");
  assert.equal(ub.hp - hp, Math.round(IB.giap_warmog.p1 * ub.base.maxHp));
});
