// Board test scenarios (dev only, owner 2026-12-07 "check the 5 remaining parts"): a playable local match against the bot whose
// board is arranged so every layer of the match screen shows at once, without waiting for autoplay luck. Opened with
// `?scenario=stress` in the preview URL or `__app.scenario("stress")` in the console.
//
// No rule is bent: the units are placed on the board the way the VFX gallery places them (net/scenario-match.ts unitOf), then
// every effect comes from the engine itself, through the same legal actions a player has (skills, spells, items, attacks,
// endTurn, the Draw Phase choice). Only one thing is an engine call instead of a play, a public engine function:
//   - the 4th slot-mark group on one cell (`placeSlotMark` with no source, the engine's "independent hit" form), because one
//     Sylvaren can only make three source groups (passive, Q, R) and the "+N" chip needs four;
import { STARTER_DECKS } from "../shared/content/starter-decks";
import { applyAction, legalActions, type Action } from "../shared/bot/index";
import { applyStatus, placeSlotMark } from "../shared/engine/combat";
import { getHero, RULES, type DeckCard, type Side, type Unit, type World } from "../shared/engine/index";
import type { Lane } from "../shared/index";
import { startLocalMatch, type LocalMatch } from "./local-match";

/** The board of the stress scenario: side A (the person, bottom row) and side B (the bot), lanes 0..4. */
const STRESS = {
  A: ["zephyra", "orrund", "valbrand", "malus", "aurelle"],
  B: ["ravessa", "pyrra", "sylvaren", "velvette", "clasp"],
} as const;

export const PRACTICE = {
  duel: "Nối chuỗi", guard: "Đỡ chiêu", draw: "Rút và bỏ", grave: "Tay và Mộ", gear: "Trang bị",
  chain8: "Chuỗi 8 lá",
} as const;
export type Drill = keyof typeof PRACTICE;
export const drills = Object.keys(PRACTICE) as Drill[];
export const BOARD_SCENARIOS = ["stress", "chain", "chain4", "chain1fizzle", "main", ...drills] as const;
export type BoardScenario = (typeof BOARD_SCENARIOS)[number];

const unitOf = (world: World, side: Side, heroId: string, lane: Lane): Unit => {
  const hero = getHero(world.host, heroId);
  return {
    uid: `${side}-${heroId}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
};

/** Plays on a world with no screen attached: each helper adds the card to the hand, finds the engine's legal action, applies it. */
const player = (world: World) => {
  const { state } = world;
  let n = 0;
  const unit = (side: Side, heroId: string): Unit => {
    const u = state.units.find((x) => x.side === side && x.heroId === heroId && !x.token);
    if (!u) throw new Error(`stress: no ${heroId} on side ${side}`);
    return u;
  };
  /** Resolves the open chain (both sides pass). */
  const settle = (): void => {
    for (let guard = 0; state.chain.length > 0 && guard < 16; guard++) applyAction(world, state.priority ?? state.turn, { type: "pass" });
  };
  const ready = (side: Side): void => {
    const p = state.players[side];
    p.mana = RULES.mana.max;
    p.actsThisTurn = 0;
  };
  const run = (side: Side, what: string, act: Action | undefined): boolean => {
    if (!act) {
      console.info(`[scenario] engine refused ${what}`);
      return false;
    }
    applyAction(world, side, act);
    settle();
    return true;
  };
  return {
    unit,
    settle,
    /** A hero's skill card, aimed at `target` when given. */
    cast: (side: Side, hero: string, key: "Q" | "E" | "R", target?: Unit): boolean => {
      ready(side);
      const skill = getHero(world.host, hero).skills[key];
      const cid = `stress-${n++}`;
      state.players[side].hand.push({ cid, kind: "skill", skillId: skill.id, heroId: hero });
      const all = legalActions(world, side).filter((a) => a.type === "skill" && a.cardId === cid);
      const act = all.find((a) => a.type === "skill" && (!target || a.targetUids.includes(target.uid))) ?? (target ? undefined : all[0]);
      const ok = run(side, `${hero} ${key}`, act);
      if (!ok) state.players[side].hand = state.players[side].hand.filter((c) => c.cid !== cid);
      return ok;
    },
    /** A basic attack with an attack card. */
    attack: (side: Side, hero: string, target: Unit): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      const attacker = unit(side, hero);
      state.players[side].hand.push({ cid, kind: "attack" });
      const act = legalActions(world, side).find((a) => a.type === "attack" && a.cardId === cid && a.attackerUid === attacker.uid && a.targetUid === target.uid);
      const ok = run(side, `${hero} attack`, act);
      if (!ok) state.players[side].hand = state.players[side].hand.filter((c) => c.cid !== cid);
      return ok;
    },
    /** A spell card, aimed at `target` when given. */
    spell: (side: Side, spellId: string, target?: Unit): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      state.players[side].hand.push({ cid, kind: "spell", spellId });
      const act = legalActions(world, side).find((a) => a.type === "spell" && a.cardId === cid && (!target || a.targetUids.includes(target.uid)));
      return run(side, `spell ${spellId}`, act);
    },
    equip: (side: Side, hero: string, itemId: string): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      const wearer = unit(side, hero);
      state.players[side].hand.push({ cid, kind: "item", itemId });
      return run(side, `${hero} wears ${itemId}`, legalActions(world, side).find((a) => a.type === "equip" && a.cardId === cid && a.unitUid === wearer.uid));
    },
  };
};

/**
 * The stress board (round 6, side A's Main Phase, empty chain):
 *   - B's turn first: Sylvaren marks Orrund's cell with his basic attack (passive), Q and R (R also marks lanes 2 and 3), one
 *     independent mark more (4 groups on one cell: "+N"); Trăng Máu on side A.
 *   - B ends its turn; A's Draw Phase (deck) and Standby run for real (Orrund's Mountain Core refreshes on the whole side).
 *   - A's turn: Thánh Địa (whole side), Thánh Quang (a Shield on every ally), Malus R (Cây Hộ Vệ token), Orrund Q
 *     (Núi Hút band on the 3 enemy cells in front of him), Valbrand wears 3 items (Tim Băng and Giáp Vai Nguyệt Thần bands),
 *     Aurelle wears 3 items, and Pyrra (B, lane 1) gets 5+ effects from four spells and Aurelle's Q.
 *   - Velvette (B) adds her passive aura over side A: side A's column holds 4 whole-side effects ("+N").
 */
const stress = (world: World): void => {
  const { state } = world;
  const p = player(world);
  state.openLanes = [0, 1, 2, 3, 4];
  state.units = [
    ...STRESS.A.map((h, i) => unitOf(world, "A", h, i as Lane)),
    ...STRESS.B.map((h, i) => unitOf(world, "B", h, i as Lane)),
  ];
  state.phase = "main";
  state.step = "main";
  state.pendingDiscard = null;
  state.round = 6;
  state.turn = "B";
  state.priority = null;
  for (const side of ["A", "B"] as const) {
    const pl = state.players[side];
    pl.hand = [];
    pl.mana = RULES.mana.max;
    pl.pendingSummon = undefined;
    pl.turnsTaken = 3;
  }
  // ---- B's turn
  // Orrund (a tank) draws Sylvaren's single-target shots, so every group lands on his cell (lane 1); R also marks lanes 2 and 3
  const orrund = p.unit("A", "orrund");
  const sylvaren = p.unit("B", "sylvaren");
  p.attack("B", "sylvaren", orrund);
  p.cast("B", "sylvaren", "Q", orrund);
  p.cast("B", "sylvaren", "R");
  placeSlotMark(world, sylvaren, orrund.lane, 40, "physical", "sylvaren.q");
  p.spell("B", "blood-moon");
  state.players.B.hand = [];
  applyAction(world, "B", { type: "endTurn" });
  // ---- A's turn: the Draw Phase drew on its own (owner, 2026-12-10), then Standby and Main
  for (let guard = 0; guard < 6 && (state.turn as Side) === "A" && (state.step as string) !== "main"; guard++) {
    const legal = legalActions(world, "A");
    const act = legal.find((a) => a.type === "endStandby") ?? legal[0];
    if (!act) break;
    applyAction(world, "A", act);
  }
  p.settle();
  p.spell("A", "sanctuary");
  p.spell("A", "holy-light");
  p.cast("A", "malus", "R");
  const pyrra = p.unit("B", "pyrra");
  p.cast("A", "orrund", "Q");
  for (const item of ["giap_warmog", "tim_bang", "khien_hu_vo"]) p.equip("A", "valbrand", item);
  for (const item of ["mu_rabadon", "quy_thu", "truong_truong_sinh"]) p.equip("A", "aurelle", item);
  // Pyrra: 4+ effects on one hero: four spells and Aurelle's Q, all aimed at her
  for (const spellId of ["frost", "blind", "ignite", "silence"]) p.spell("A", spellId, pyrra);
  p.cast("A", "aurelle", "Q", pyrra);
  // a playable hand for the shots: two skill cards and a spell, full mana
  state.players.A.hand = [
    { cid: "stress-h1", kind: "skill", skillId: getHero(world.host, "zephyra").skills.Q.id, heroId: "zephyra" },
    { cid: "stress-h2", kind: "skill", skillId: getHero(world.host, "valbrand").skills.E.id, heroId: "valbrand" },
    { cid: "stress-h3", kind: "spell", spellId: "holy-light" },
  ];
  state.players.A.mana = RULES.mana.max;
  state.players.A.actsThisTurn = 0;
};

/**
 * The stress board with an OPEN chain of two links waiting on the person (the chain panel, its answer timer, the arrows):
 * A plays Aurelle's Q (Xích Ánh Sáng) on Velvette, B answers with a Quick card of its own (the first legal one among its
 * heroes' Quick skills), then priority is A's. Every link is a legal action; nothing resolves.
 */
const chain = (world: World): void => {
  stress(world);
  const { state } = world;
  const at = (side: Side, heroId: string): Unit | undefined => state.units.find((u) => u.side === side && u.heroId === heroId && !u.token);
  const velvette = at("B", "velvette");
  state.players.A.mana = RULES.mana.max;
  const qCard = { cid: "chain-a1", kind: "skill" as const, skillId: getHero(world.host, "aurelle").skills.Q.id, heroId: "aurelle" };
  state.players.A.hand.push(qCard);
  const first = legalActions(world, "A").find((a) => a.type === "skill" && a.cardId === qCard.cid && (!velvette || a.targetUids.includes(velvette.uid)));
  if (!first) return void console.info("[scenario] chain: Aurelle Q refused");
  applyAction(world, "A", first);
  state.players.B.mana = RULES.mana.max;
  for (const hero of ["sylvaren", "velvette", "ravessa", "clasp", "pyrra"]) {
    for (const slot of ["E", "Q", "R"] as const) {
      const skill = getHero(world.host, hero).skills[slot];
      if (skill.speed !== "quick") continue;
      state.players.B.hand.push({ cid: `chain-b-${hero}-${slot}`, kind: "skill", skillId: skill.id, heroId: hero });
    }
  }
  if (state.priority === "B") {
    const answer = legalActions(world, "B").find((a) => a.type === "skill");
    if (answer) applyAction(world, "B", answer);
    else console.info("[scenario] chain: B has no legal Quick answer");
  }
  // the unused Quick cards leave B's hand again (they were only offered to find a legal answer)
  state.players.B.hand = state.players.B.hand.filter((c) => !c.cid.startsWith("chain-b-"));
};

/**
 * The centre-stage check (match UX lock 4.5, owner 2026-12-10): an OPEN chain of four links waiting on the person, two of which
 * will fizzle. 1 A: Aurelle Q on Velvette; 2 B: Câm Lặng (Quick spell) on Aurelle; 3 A: a Quick skill of another A hero;
 * 4 B: Câm Lặng on that hero. Passing resolves 4 (silence) → 3 fizzles → 2 (silence) → 1 fizzles. Every link is a legal action.
 */
const chain4 = (world: World): void => {
  stress(world);
  const { state } = world;
  const at = (side: Side, heroId: string): Unit | undefined => state.units.find((u) => u.side === side && u.heroId === heroId && !u.token);
  const ready = (side: Side): void => {
    state.players[side].mana = RULES.mana.max;
    state.players[side].actsThisTurn = 0;
  };
  const silence = (target: Unit | undefined, cid: string): boolean => {
    ready("B");
    state.players.B.hand.push({ cid, kind: "spell", spellId: "silence" });
    const act = legalActions(world, "B").find((a) => a.type === "spell" && a.cardId === cid && !!target && a.targetUids.includes(target.uid));
    if (!act) return void console.info("[scenario] chain4: silence refused"), false;
    applyAction(world, "B", act);
    return true;
  };
  const velvette = at("B", "velvette");
  const aurelle = at("A", "aurelle");
  ready("A");
  const qCard = { cid: "chain4-a1", kind: "skill" as const, skillId: getHero(world.host, "aurelle").skills.Q.id, heroId: "aurelle" };
  state.players.A.hand.push(qCard);
  const first = legalActions(world, "A").find((a) => a.type === "skill" && a.cardId === qCard.cid && (!velvette || a.targetUids.includes(velvette.uid)));
  if (!first) return void console.info("[scenario] chain4: Aurelle Q refused");
  applyAction(world, "A", first);
  if (!silence(aurelle, "chain4-b2")) return;
  ready("A");
  for (const hero of ["valbrand", "zephyra", "malus", "orrund"]) {
    for (const slot of ["E", "Q", "R"] as const) {
      const skill = getHero(world.host, hero).skills[slot];
      if (skill.speed === "quick") state.players.A.hand.push({ cid: `chain4-a-${hero}-${slot}`, kind: "skill", skillId: skill.id, heroId: hero });
    }
  }
  const third = legalActions(world, "A").find((a) => a.type === "skill" && a.cardId.startsWith("chain4-a-"));
  state.players.A.hand = state.players.A.hand.filter((c) => !c.cid.startsWith("chain4-a-") || (third?.type === "skill" && c.cid === third.cardId));
  if (!third || third.type !== "skill") return void console.info("[scenario] chain4: A has no legal Quick skill");
  applyAction(world, "A", third);
  const caster3 = state.units.find((u) => u.uid === third.casterUid);
  // Malus's apples would eat the Silence (setup state, like the units themselves): link 3 must break for the check
  const malus = at("A", "malus");
  if (malus) delete malus.stacks["malus.apples"];
  silence(caster3, "chain4-b4");
};

/**
 * A chain of ONE link that fizzles (owner 2026-12-10): A plays Aurelle Q on Velvette, then Aurelle is stunned (an engine call,
 * as `placeSlotMark` above: no card of the starter decks stuns without a second link). Nobody answers (B's hand is emptied);
 * when both pass the link breaks by the chain column, no stage.
 */
const chain1fizzle = (world: World): void => {
  stress(world);
  const { state } = world;
  const at = (side: Side, heroId: string): Unit | undefined => state.units.find((u) => u.side === side && u.heroId === heroId && !u.token);
  const velvette = at("B", "velvette");
  const aurelle = at("A", "aurelle");
  state.players.A.mana = RULES.mana.max;
  state.players.A.actsThisTurn = 0;
  const qCard = { cid: "chain1-a1", kind: "skill" as const, skillId: getHero(world.host, "aurelle").skills.Q.id, heroId: "aurelle" };
  state.players.A.hand.push(qCard);
  const first = legalActions(world, "A").find((a) => a.type === "skill" && a.cardId === qCard.cid && (!velvette || a.targetUids.includes(velvette.uid)));
  if (!first || !aurelle) return void console.info("[scenario] chain1fizzle: Aurelle Q refused");
  applyAction(world, "A", first);
  // Malus's apples would eat the stun
  const malus = at("A", "malus");
  if (malus) delete malus.stacks["malus.apples"];
  applyStatus(world, aurelle, "stun", 1);
  state.players.B.hand = [];
};

/**
 * A clean Main Phase close to the approved arena mockup (art/ui/match-v3/match.html?s=main): four heroes a side on lanes 1–4,
 * lane 5 still sealed, some HP lost, a Shield on Borvik, no lasting effects, team mana 90 (Bot 120), the Bot one life down, a
 * hand of six cards plus a Temporary one, five cards in the Bot's hand. Set up directly, like the stress board's units.
 */
const main = (world: World): void => {
  const { state } = world;
  const roster = { A: ["lirien", "solenne", "valbrand", "aurelle"], B: ["pyrra", "borvik", "noctua", "velvette"] } as const;
  state.openLanes = [0, 1, 2, 3] as Lane[];
  state.units = [
    ...roster.A.map((h, i) => unitOf(world, "A", h, i as Lane)),
    ...roster.B.map((h, i) => unitOf(world, "B", h, i as Lane)),
  ];
  const hurt: Record<string, number> = { "B-pyrra": 0.72, "B-noctua": 0.7, "A-solenne": 0.76, "A-valbrand": 0.47 };
  for (const u of state.units) u.hp = Math.round(u.base.maxHp * (hurt[u.uid] ?? 1));
  const borvik = state.units.find((u) => u.uid === "B-borvik");
  if (borvik) borvik.shield = 60;
  state.phase = "main";
  state.step = "main";
  state.pendingDiscard = null;
  state.round = 6;
  state.turn = "A";
  state.priority = null;
  state.chain = [];
  for (const side of ["A", "B"] as const) {
    const pl = state.players[side];
    pl.pendingSummon = undefined;
    pl.turnsTaken = 3;
    pl.actsThisTurn = 0;
  }
  state.players.A.mana = 90;
  state.players.B.mana = 120;
  state.players.B.livesLost = 1;
  const skill = (cid: string, hero: string, key: "Q" | "E" | "R", temp = false) => ({ cid, kind: "skill" as const, skillId: getHero(world.host, hero).skills[key].id, heroId: hero, ...(temp ? { temp: true } : {}) });
  state.players.A.hand = [
    { cid: "main-h1", kind: "attack" },
    skill("main-h2", "lirien", "Q"),
    { cid: "main-h3", kind: "spell", spellId: "barrier" },
    skill("main-h4", "aurelle", "E"),
    { cid: "main-h5", kind: "item", itemId: "long-sword" },
    skill("main-h6", "solenne", "Q"),
    skill("main-h7", "lirien", "E", true),
  ];
  state.players.B.hand = state.players.B.hand.slice(0, 5);
  state.players.A.grave = [{ cid: "main-g1", kind: "spell", spellId: "ignite" }];
  state.players.B.grave = [{ cid: "main-g2", kind: "spell", spellId: "blood-moon" }];
};

const BUILD = { stress, chain, chain4, chain1fizzle, main };

// Offer the same opening each time. The player decides when (or if) to answer.
// All bot moves still go through the normal legal action list and match driver.
const practice = (name: Drill, decks: Record<Side, DeckCard[]>): LocalMatch => {
  const A = name === "grave" ? ["mordrek","brannoch","sangrath","clasp","cinderclaw"]
    : ["malus","seluna","sangrath","lirien","aurelle"];
  const B = ["pyrra","zephyra","valbrand","noctua","mirri"];
  const match = startLocalMatch({ kind:"bot",level:"normal" }, {A,B}, decks, SCENARIO_SEED, (world,side) => {
    const s = world.state;
    if (s.round !== 6 || side !== "B") return;
    const moves = legalActions(world,side);
    if (s.chain.length) {
      const top = s.chain.at(-1);
      if (name === "chain8" && top?.side === "A") {
        // Respond to the actual play. A different choice or passing can shorten the chain.
        const reply = (id: string, uid?: string) => moves.find(a =>
          (a.type === "spell" || a.type === "skill") && a.cardId === "lesson-" + id &&
          (!uid || a.targetUids.includes(uid))) ?? moves.find(a => a.type === "pass");
        if (top.skillId === "sangrath.q") return reply("valbrandE");
        if (top.skillId === "sangrath.e") return reply("silence", "A-sangrath");
        if (top.skillId === "counterspell") return reply("exhaust", "A-sangrath");
        if (top.skillId === "barrier") return reply("bot-counter");
      }
      if (name === "duel" && top?.side === "A" && top.skillId === "sangrath.q") {
        const reply = moves.find(a=>a.type==="spell" && a.cardId==="lesson-silence" && a.targetUids.includes(top.casterUid));
        if (reply) return reply;
      }
      return moves.find(a=>a.type==="pass");
    }
    if(name==="guard") return moves.find(a=>a.type==="skill" && a.cardId==="lesson-strike")
      ?? moves.find(a=>a.type==="endTurn");
    return moves.find(a=>a.type==="endTurn");
  });
  const {world} = match;
  const s = world.state;
  s.units = [...A.map((h,i)=>unitOf(world,"A",h,i as Lane)),...B.map((h,i)=>unitOf(world,"B",h,i as Lane))];
  s.openLanes = [0,1,2,3,4];
  s.round=6;
  s.phase="main";
  s.step="main";
  s.turn=name==="guard" ? "B":"A";
  for(const p of Object.values(s.players)){
    p.pendingSummon=undefined;
    p.turnsTaken=3;
    p.mana=RULES.mana.max;
    p.hand=[];
  }
  const skill = (heroId:string,slot:"Q"|"E"|"R") => ({
    cid: "lesson-"+heroId+slot, kind:"skill" as const, heroId, skillId:getHero(world.host,heroId).skills[slot].id
  });
  const spell = (spellId:string) => ({cid:"lesson-"+spellId,kind:"spell" as const,spellId});
  const item = (itemId:string) => ({cid:"lesson-"+itemId,kind:"item" as const,itemId});
  const attack = {cid:"lesson-basic",kind:"attack" as const};
  const {A:me,B:foe}=s.players;
  foe.hand=[spell("ignite"),item("recurve-bow"),skill("zephyra","Q")];
  if(name==="duel")foe.hand.push(spell("silence"));
  if(name==="guard")foe.hand.push({...skill("valbrand","Q"),cid:"lesson-strike"});
  if (name === "chain8") {
    me.hand = [skill("sangrath","Q"), skill("sangrath","E"), spell("counterspell"), spell("barrier"), attack, skill("lirien","E")];
    foe.hand = [skill("valbrand","E"), spell("silence"), spell("exhaust"), {...spell("counterspell"),cid:"lesson-bot-counter"}];
  } else if(name==="grave"){
    player(world).unit("B","zephyra").hp=12;
    me.hand=[skill("clasp","Q"),skill("clasp","R"),skill("mordrek","Q"),skill("brannoch","R"),skill("cinderclaw","Q"),attack];
  }else if(name==="draw"){
    player(world).cast("A","malus","R");
    me.actsThisTurn=0;
    me.mana=RULES.mana.max;
    me.grave=[];
    me.hand=[spell("sacrifice"),spell("foresight"),spell("ignite"),item("long-sword"),skill("sangrath","Q"),skill("seluna","Q"),{...attack,temp:true}];
  }else if(name==="gear"){
    me.hand=[item("long-sword"),item("recurve-bow"),item("giants-belt"),item("chain-vest"),attack,skill("sangrath","Q")];
    player(world).equip("A","sangrath","kiem_tu_than");
  }else {
    me.hand=[skill("seluna","Q"),skill("sangrath","Q"),skill("sangrath","E"),skill("sangrath","R"),skill("lirien","E"),
      name==="guard" ? spell("barrier") : spell("counterspell")];
  }
  return match;
};

/** The seed of every board scenario's match. */
const SCENARIO_SEED = 20261207;

/** A local match against the bot on the scenario's board (its own Main Phase, empty chain). */
export const startBoardScenario = (name: BoardScenario): LocalMatch => {
  const rosters = { A: [...STRESS.A], B: [...STRESS.B] };
  const decks: Record<Side, DeckCard[]> = { A: STARTER_DECKS[0]?.cards ?? [], B: STARTER_DECKS[1]?.cards ?? [] };
  // A fixed seed: the deck shuffles, crits and dodges of the setup are the same on every load (owner 2026-12-07: "deterministic").
  if (drills.includes(name as Drill)) return practice(name as Drill,decks);
  const match = startLocalMatch({ kind: "bot", level: "normal" }, rosters, decks, SCENARIO_SEED);
  BUILD[name as keyof typeof BUILD](match.world);
  return match;
};
