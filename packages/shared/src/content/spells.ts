import {
  dealDamage,
  drawCards,
  getSkill,
  healUnit,
  isAlive,
  removeStatus,
  removeStatusWhere,
  removeToken,
  RULES,
  swapLanes,
  type ChainLink,
  type Plugin,
  type Side,
  type SpellDef,
  type StatusDef,
  type Unit,
  type World,
} from "../engine/index.ts";
import { BLIND } from "./base.ts";

/**
 * Every number of the 30 spells (art/spells/BRIEF.md), so a buff or nerf edits only this table. `cost` is mana from the
 * side's shared pool (costs are a first pass: the brief leaves them for later).
 */
export const SPELL_BALANCE = {
  heal: { cost: 20, base: 100, maxHp: 0.1 },
  flash: { cost: 15 },
  ignite: { cost: 25, perTurn: 40, turns: 2 },
  exhaust: { cost: 25, dealt: 0.6 },
  barrier: { cost: 20, base: 80, maxHp: 0.1 },
  cleanse: { cost: 20 },
  smite: { cost: 20, damage: 150 },
  teleport: { cost: 40, hp: 0.5 },
  stealth: { cost: 25 },
  shroud: { cost: 30, turns: 2 },
  trueSight: { cost: 15 },
  counterspell: { cost: 30 },
  silence: { cost: 30 },
  root: { cost: 20 },
  taunt: { cost: 20 },
  blind: { cost: 20 },
  frost: { cost: 20, turns: 2, basic: 0.85, skill: 0.92 },
  stoneForm: { cost: 30 },
  undying: { cost: 35 },
  frenzy: { cost: 20, dealt: 1.3, taken: 1.2 },
  haste: { cost: 25, attackSpeed: 1 },
  holyLight: { cost: 30, shield: 40 },
  manaSpring: { cost: 0, mana: 30 },
  foresight: { cost: 10, look: 3 },
  switcheroo: { cost: 20 },
  sacrifice: { cost: 0, draw: 2 },
  spikeTrap: { cost: 15, damage: 60 },
  netTrap: { cost: 20 },
  sanctuary: { cost: 30, maxHp: 0.05, turns: 3 },
  bloodMoon: { cost: 35 },
} as const;
const B = SPELL_BALANCE;

// ---------- durations ----------

/**
 * Turns for a status that must last "until the end of the target's next turn" (hết lượt kế). Statuses count down at the end
 * of their carrier's side's turn, so a target whose side is acting now needs one more.
 */
const untilNextTurn = (world: World, target: Unit): number => (world.state.turn === target.side ? 2 : 1);

/** A status that leaves at the start of the next turn of any side ("until the end of this turn"). */
const endsThisTurn = (def: StatusDef): StatusDef => ({
  ...def,
  onEvent: (world, carrier, event) => {
    def.onEvent?.(world, carrier, event);
    if (event.type === "turnStart") removeStatus(world, carrier, def.id);
  },
});

/** A status that leaves at the start of its carrier's side's next turn. */
const endsAtOwnTurnStart = (def: StatusDef): StatusDef => ({
  ...def,
  onEvent: (world, carrier, event) => {
    def.onEvent?.(world, carrier, event);
    if (event.type === "turnStart" && event.side === carrier.side) removeStatus(world, carrier, def.id);
  },
});

/** A long duration for statuses that remove themselves (see `endsThisTurn`, `endsAtOwnTurnStart`). */
const SELF_REMOVED = 99;

// ---------- statuses the spells leave ----------

export const SPELL_STATUS = {
  burn: "spell.burn",
  exhaust: "spell.exhaust",
  shroud: "shroud",
  root: "root",
  taunt: "taunt",
  /** The other side of a taunt: the carrier's basic attacks must hit the unit that applied it (shared Khiêu Khích look). */
  taunted: "taunted",
  chill: "chill",
  stone: "spell.stone",
  undying: "spell.undying",
  frenzy: "spell.frenzy",
  haste: "spell.haste",
  sanctuary: "spell.sanctuary",
} as const;
const S = SPELL_STATUS;

export const spellStatuses: StatusDef[] = [
  {
    id: S.burn,
    name: "Thiêu Đốt",
    harmful: true,
    // Burns in each Standby Phase of its carrier's side.
    onEvent: (world, carrier, event) => {
      if (event.type === "standby" && event.side === carrier.side && isAlive(carrier)) {
        // No source unit: a spell's burn.
        dealDamage(world, null, carrier, B.ignite.perTurn, "magic", "ignite");
      }
    },
  },
  {
    id: S.exhaust,
    name: "Kiệt Sức",
    harmful: true,
    beforeHitDealt: (_world, _carrier, hit) => {
      hit.amount *= B.exhaust.dealt;
    },
  },
  {
    id: S.shroud,
    name: "Ẩn Thân",
    untargetable: true,
    harmful: false,
    // Revealed by its own basic attack or skill.
    onEvent: (world, carrier, event) => {
      if ((event.type === "basicAttack" && event.attacker === carrier) || (event.type === "skillResolved" && event.caster === carrier)) {
        removeStatus(world, carrier, S.shroud);
      }
    },
  },
  { id: S.root, name: "Xích Chân", blocksAttacks: true, crowdControl: true, harmful: true },
  { id: S.taunt, name: "Khiêu Khích", taunts: true, harmful: false },
  {
    id: S.taunted,
    name: "Khiêu Khích",
    drawsAttacksToSource: true,
    harmful: true,
    // the pull ends with its source: a dead taunter leaves no icon behind
    onEvent: (world, carrier) => {
      const status = carrier.statuses.find((s) => s.id === S.taunted);
      const source = status?.sourceUid ? world.state.units.find((u) => u.uid === status.sourceUid) : undefined;
      if (status && (!source || !isAlive(source))) removeStatus(world, carrier, S.taunted, undefined, "expire");
    },
  },
  {
    id: S.chill,
    name: "Buốt",
    harmful: true,
    beforeHitDealt: (_world, _carrier, hit) => {
      hit.amount *= hit.skillId === null ? B.frost.basic : B.frost.skill;
    },
  },
  endsAtOwnTurnStart({
    id: S.stone,
    name: "Hóa Đá",
    blocksActions: true,
    blocksStatuses: true,
    harmful: false,
    beforeHitTaken: (_world, _carrier, hit) => {
      hit.cancelled = true;
    },
  }),
  endsThisTurn({ id: S.undying, name: "Bất Khuất", cannotDie: true, harmful: false }),
  endsThisTurn({
    id: S.frenzy,
    name: "Cuồng Nộ",
    harmful: false,
    beforeHitDealt: (_world, _carrier, hit) => {
      hit.amount *= B.frenzy.dealt;
    },
    beforeHitTaken: (_world, _carrier, hit) => {
      hit.amount *= B.frenzy.taken;
    },
  }),
  endsThisTurn({
    id: S.haste,
    name: "Liên Kích",
    harmful: false,
    attackSpeedBonus: (_world, carrier, attacker) => (attacker === carrier ? B.haste.attackSpeed : 0),
  }),
  {
    id: S.sanctuary,
    name: "Thánh Địa",
    harmful: false,
    onEvent: (world, carrier, event) => {
      if (event.type === "standby" && event.side === carrier.side && isAlive(carrier)) {
        healUnit(world, null, carrier, carrier.base.maxHp * B.sanctuary.maxHp);
      }
    },
  },
];


// ---------- answer conditions of the Quick spells ----------

/** The top link of the open chain when it belongs to the other side, else null. */
const enemyTop = (world: World, side: Side): ChainLink | null => {
  const top = world.state.chain.at(-1);
  return top && top.side !== side ? top : null;
};

/** An enemy skill on top of the chain that targets exactly one hero, and that hero is ours. */
const singleTargetSkillOnUs = (world: World, side: Side): boolean => {
  const top = enemyTop(world, side);
  if (!top || top.attack || top.spell || top.trigger || top.targetUids.length !== 1) return false;
  const kind = getSkill(world.host, top.skillId).target.kind;
  if (kind !== "oneEnemy" && kind !== "opposite") return false;
  const target = world.state.units.find((u) => u.uid === top.targetUids[0]);
  return !!target && target.side === side;
};

/** An enemy basic attack on top of the chain aimed at one of our heroes. */
const attackOnUs = (world: World, side: Side): ChainLink | null => {
  const top = enemyTop(world, side);
  if (!top?.attack) return null;
  const target = world.state.units.find((u) => u.uid === top.targetUids[0]);
  return target && target.side === side ? top : null;
};

/** Negates the link a spell answers. */
const negate = (link: ChainLink | null, spellId: string): void => {
  if (link) link.mod = { damageScale: 1, reflect: 0, byUid: "", bySkillId: spellId, negate: true };
};

const playerOf = (world: World, side: Side) => world.state.players[side];

/** Card order a Foresight keeps: the first skill card, else spell, attack, item. */
const FORESIGHT_ORDER = ["skill", "spell", "attack", "item"];

// ---------- the 30 spells ----------

export const spells: SpellDef[] = [
  {
    id: "heal",
    name: "Hồi Máu",
    speed: "normal",
    cost: B.heal.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.heal(u, B.heal.base + u.base.maxHp * B.heal.maxHp)),
  },
  {
    id: "flash",
    name: "Hoán Vị",
    speed: "normal",
    cost: B.flash.cost,
    target: "twoAllies",
    resolve: (ctx) => {
      const [a, b] = ctx.targets;
      if (a && b) swapLanes(ctx.world, a, b);
    },
  },
  {
    id: "ignite",
    name: "Thiêu Đốt",
    speed: "normal",
    cost: B.ignite.cost,
    target: "oneEnemy",
    resolve: (ctx) => {
      for (const u of ctx.targets) {
        ctx.status(u, S.burn, B.ignite.turns);
        ctx.status(u, "grievous", B.ignite.turns);
      }
    },
  },
  {
    id: "exhaust",
    name: "Kiệt Sức",
    speed: "quick",
    cost: B.exhaust.cost,
    target: "oneEnemy",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.exhaust, untilNextTurn(ctx.world, u))),
  },
  {
    id: "barrier",
    name: "Lá Chắn",
    speed: "quick",
    cost: B.barrier.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.shield(u, B.barrier.base + u.base.maxHp * B.barrier.maxHp)),
  },
  {
    id: "cleanse",
    name: "Thanh Tẩy",
    speed: "quick",
    cost: B.cleanse.cost,
    target: "oneAlly",
    resolve: (ctx) => {
      for (const u of ctx.targets) removeStatusWhere(ctx.world, u, (s) => ctx.world.host.statuses.get(s.id)?.harmful === true, "dispel");
    },
  },
  {
    id: "smite",
    name: "Trừng Phạt",
    speed: "normal",
    cost: B.smite.cost,
    target: "enemyToken",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.deal(u, B.smite.damage, "true")),
  },
  {
    id: "teleport",
    name: "Hồi Sinh",
    speed: "normal",
    cost: B.teleport.cost,
    target: "deadAlly",
    resolve: (ctx) => {
      for (const u of ctx.targets) {
        u.respawnRound = null;
        u.hp = Math.round(u.base.maxHp * B.teleport.hp);
        ctx.log(`${u.heroId} quay lại ngay với ${Math.round(B.teleport.hp * 100)}% máu`);
      }
    },
  },
  {
    id: "stealth",
    name: "Tàng Hình",
    speed: "quick",
    cost: (world, side) => (singleTargetSkillOnUs(world, side) ? B.stealth.cost : null),
    target: "none",
    resolve: (ctx) => negate(ctx.answered, ctx.spellId),
  },
  {
    id: "shroud",
    name: "Ẩn Thân",
    speed: "normal",
    cost: B.shroud.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.shroud, B.shroud.turns)),
  },
  {
    id: "true-sight",
    name: "Mắt Thần",
    speed: "quick",
    cost: B.trueSight.cost,
    target: "none",
    resolve: (ctx) => {
      const foe = ctx.side === "A" ? "B" : "A";
      for (const u of ctx.world.state.units) {
        if (u.side !== foe) continue;
        removeStatusWhere(ctx.world, u, (s) => ctx.world.host.statuses.get(s.id)?.untargetable === true, "dispel");
      }
    },
  },
  {
    id: "counterspell",
    name: "Phá Phép",
    speed: "quick",
    cost: (world, side) => (enemyTop(world, side)?.spell ? B.counterspell.cost : null),
    target: "none",
    resolve: (ctx) => negate(ctx.answered, ctx.spellId),
  },
  {
    id: "silence",
    name: "Câm Lặng",
    speed: "quick",
    cost: B.silence.cost,
    target: "oneEnemy",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, "silence", untilNextTurn(ctx.world, u))),
  },
  {
    id: "root",
    name: "Xích Chân",
    speed: "normal",
    cost: B.root.cost,
    target: "oneEnemy",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.root, untilNextTurn(ctx.world, u))),
  },
  {
    id: "taunt",
    name: "Khiêu Khích",
    speed: "normal",
    cost: B.taunt.cost,
    target: "oneAlly",
    // Through the opponent's next turn: the carrier's own side is acting, so one more turn.
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.taunt, untilNextTurn(ctx.world, u))),
  },
  {
    id: "blind",
    name: "Mù Lòa",
    speed: "normal",
    cost: B.blind.cost,
    target: "oneEnemy",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, BLIND, untilNextTurn(ctx.world, u))),
  },
  {
    id: "frost",
    name: "Băng Giá",
    speed: "normal",
    cost: B.frost.cost,
    target: "oneEnemy",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.chill, B.frost.turns)),
  },
  {
    id: "stone-form",
    name: "Hóa Đá",
    speed: "quick",
    cost: B.stoneForm.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.stone, SELF_REMOVED)),
  },
  {
    id: "undying",
    name: "Bất Khuất",
    speed: "quick",
    cost: B.undying.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.undying, SELF_REMOVED)),
  },
  {
    id: "frenzy",
    name: "Cuồng Nộ",
    speed: "normal",
    cost: B.frenzy.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.frenzy, SELF_REMOVED)),
  },
  {
    id: "haste",
    name: "Liên Kích",
    speed: "normal",
    cost: B.haste.cost,
    target: "oneAlly",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.haste, SELF_REMOVED)),
  },
  {
    id: "holy-light",
    name: "Thánh Quang",
    speed: "normal",
    cost: B.holyLight.cost,
    target: "allAllies",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.shield(u, B.holyLight.shield)),
  },
  {
    id: "mana-spring",
    name: "Suối Mana",
    speed: "normal",
    cost: B.manaSpring.cost,
    target: "none",
    resolve: (ctx) => {
      const p = playerOf(ctx.world, ctx.side);
      p.mana = Math.min(RULES.mana.max, p.mana + B.manaSpring.mana);
    },
  },
  {
    id: "foresight",
    name: "Tiên Tri",
    speed: "normal",
    cost: B.foresight.cost,
    target: "none",
    // Looks at the top cards and takes the best kind (first skill card, else spell, attack, item); the rest stay on top.
    resolve: (ctx) => {
      const p = playerOf(ctx.world, ctx.side);
      const top = p.deck.slice(0, B.foresight.look);
      const pick = FORESIGHT_ORDER.map((kind) => top.findIndex((c) => c.kind === kind)).find((i) => i >= 0);
      if (pick === undefined) return;
      const [card] = p.deck.splice(pick, 1);
      if (!card) return;
      p.hand.push(card);
    },
  },
  {
    id: "switcheroo",
    name: "Đánh Tráo",
    speed: "normal",
    cost: B.switcheroo.cost,
    target: "twoEnemies",
    resolve: (ctx) => {
      const [a, b] = ctx.targets;
      if (a && b) swapLanes(ctx.world, a, b);
    },
  },
  {
    id: "sacrifice",
    name: "Hiến Tế",
    speed: "normal",
    cost: B.sacrifice.cost,
    target: "ownToken",
    resolve: (ctx) => {
      for (const u of ctx.targets) removeToken(ctx.world, u, null);
      drawCards(ctx.world, ctx.side, B.sacrifice.draw);
    },
  },
  {
    id: "spike-trap",
    name: "Phản Gai",
    speed: "quick",
    cost: (world, side) => (attackOnUs(world, side) ? B.spikeTrap.cost : null),
    target: "none",
    resolve: (ctx) => {
      const attacker = ctx.world.state.units.find((u) => u.uid === ctx.answered?.casterUid);
      if (attacker && isAlive(attacker)) ctx.deal(attacker, B.spikeTrap.damage, "physical");
    },
  },
  {
    id: "net-trap",
    name: "Lưới Bắt",
    speed: "quick",
    cost: (world, side) => (attackOnUs(world, side) ? B.netTrap.cost : null),
    target: "none",
    // The attack still lands; its attacker is rooted until the end of its next turn.
    resolve: (ctx) => {
      const attacker = ctx.world.state.units.find((u) => u.uid === ctx.answered?.casterUid);
      if (attacker && isAlive(attacker)) ctx.status(attacker, S.root, untilNextTurn(ctx.world, attacker));
    },
  },
  {
    id: "sanctuary",
    name: "Thánh Địa",
    speed: "normal",
    cost: B.sanctuary.cost,
    target: "allAllies",
    // Heals at the start of the side's next 3 turns; the current turn's end counts one down first.
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, S.sanctuary, B.sanctuary.turns + (ctx.world.state.turn === u.side ? 1 : 0))),
  },
  {
    id: "blood-moon",
    name: "Trăng Máu",
    speed: "normal",
    cost: B.bloodMoon.cost,
    target: "allEnemies",
    resolve: (ctx) => ctx.targets.forEach((u) => ctx.status(u, "grievous", untilNextTurn(ctx.world, u))),
  },
];

/** The spells as one content plugin (loaded after the base statuses: they use stun, silence, grievous, blind). */
export const spellsPlugin: Plugin = { id: "spells", spells, statuses: spellStatuses };
