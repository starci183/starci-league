// Plays the VFX of one match change (docs/VFX.md, section 5): the engine events of the change are cut into one group per
// resolved chain link (a skill or a basic attack), and each group plays its hero's effect with the real hits in engine
// order. The caller's part of the contract lives here too: the Quick chain ring before an answer, the number and HP change
// on every beat, death flashes, and the marks of new statuses at the end. Hits another unit's own rules made inside a link (a
// passive, a shield burst, a bounce: vfx/reactions.ts) play after that link as their own effect (docs/VFX.md section 12).
import { Director, director, Node, Sprite } from "cc";
import type { GameEvent } from "../shared/engine/events";
import type { DamageType, GameState, PluginHost, Side, Unit } from "../shared/engine/index";
import { Color, Graphics, Label, UIOpacity, tween, Vec3 } from "cc";
import { C, text } from "../ui/kit";
import { hasApply, negated, quickRing, STATUS_APPLY, statusMark } from "../vfx/motifs";
import { paletteOf } from "../vfx/palettes";
import { engineOf, type Pt } from "../vfx/particles";
import { attackedHook, basicKey, dodgeHook, hasCustom, LEADS_FORCED, playSkill, OWN_DODGE, redirectHook, SELF_MOVING, skillKey } from "../vfx/registry";
import { hslAdjust, type Hsl } from "../vfx/fx/hsl";
import { flash, ring, wait } from "../vfx/helpers";
import { reactionKey, stackReactions, statusReactions } from "../vfx/reactions";
import { moveUnit, swapUnits, trailOf } from "../vfx/swap";
import type { Hop, Rows } from "../vfx/types";

/** Engine status ids drawn with another motif name. */
// Noctua's Lantern (Đèn Dụ, on herself while she takes a redirected attack) keeps the lantern mote of the old Lit mark.
const MARK: Record<string, string> = { "borvik.frostmark": "frostmark", "noctua.lantern": "lit" };
/**
 * Casts whose OWN passive rolls a status per hit (Solenne basic/R/E: each hit may stun through "solenne.p"): their status hits stay in the
 * hops as beats, so each status lands at the end of the wave or stab that rolled it (VFX first, state after) instead of after the cast.
 * Opt-in per key: other variants count hops as hits.
 */
const STATUS_BEATS = new Set(["solenne_r", "solenne_e", "basic_solenne"]);
/**
 * A hero passive that procs on the caster's own link (Sangrath's Blood Price pays HP and drains on each of his basics): its VFX key
 * plays once right after that link's VFX, never nested in it (look.md "no nested VFX"). Opt-in per link key.
 */
const AFTER_LINK: Record<string, string> = { basic_sangrath: "sangrath_blood_price" };
/**
 * Casts whose strikes land ON the card centre (Solenne E: three light tips and a star burst there): their numbers pop beside the
 * card instead of over it (damage to the right, status names to the left), so they never cover the blade or the star. Opt-in per key.
 */
const SIDE_NUMBERS = new Set(["solenne_e"]);
/** How far beside the slot centre a side number sits: ~1 card out, at the card side edge and past it (a board card is ~120 px, SLOT_W 150). */
const SIDE_DX = 125;

/** One resolved link: its caster, its VFX key and the hits it made, in order. */
type Hit = { kind: Hop["kind"] | "status"; sourceUid: string | null; targetUid: string; amount: number; skillId?: string | null; statusId?: string; fromUid?: string; /** Damage type for the number colour (see dmgTypeOf). */ dmg?: DamageType; /** A critical strike (engine `crit` event right after the hit). */ crit?: boolean; /** What the plain Shield took from this hit. */ absorbed?: number };
/** A lane change the engine made inside a link (a swap is two of them). */
type Move = { uid: string; from: number; to: number };
/** A wave of slot marks (Sylvaren's arrows) detonating at a Standby: the owner's side, the enemy lane and the mark source. */
type Wave = { side: Side; lane: number; source: string | null; owner: string | null };
type Group = { spellSide?: Side; costs?: { uid: string; amount: number; remaining: number; beforeHit: number }[]; /** The chain link (its place in the resolve order of this change, engine `linkResolving`) the group belongs to. */ link?: number; casterUid: string | null; key: string | null; quick: boolean; targetUids?: string[]; hits: Hit[]; died: string[]; originUid?: string; answeredKey?: string; moves?: Move[]; wave?: Wave };

export type FxBoard = {
  host: PluginHost;
  layer: Node;
  /** The state shown while the effects play; beats change its HP and Shields. */
  shown: GameState;
  /** The board point of a unit's slot. */
  slot: (side: Side, lane: number) => Pt;
  /** Redraws the board from `shown`. */
  redraw: () => void;
  /**
   * The chain stage (screens/chain-stage.ts), when the change resolves a chain of 2+ links: awaited before the effect of each
   * link (its place in the resolve order), and with null once every link has played.
   */
  onLink?: (seq: number | null) => Promise<void>;
};

/** The hero whose skill this is (for the VFX key), and the skill's slot. */
const ownerOf = (host: PluginHost, skillId: string): { hero: string; slot: string } | null => {
  for (const hero of host.heroes.values()) {
    for (const slot of ["Q", "E", "R"] as const) if (hero.skills[slot].id === skillId) return { hero: hero.id, slot };
  }
  return null;
};

/**
 * Shield breaks (owner rule, .claude/concepts/vfx/look.md "Shield skills: two separate VFX moments"). The engine keeps ONE
 * plain Shield pool per unit and its events do not name who gave what is left, so the givers are remembered here from
 * `shielded` events, across changes, until the pool is empty. A `damageDealt` EMPTIES the pool when its `shieldAbsorbed` is
 * > 0 and either HP was lost too (the hit went through the Shield) or the tracked pool reached 0. Each giver with a
 * registered `<giverHeroId>_shield_break` then plays it once on the unit's slot, right after the link that made the hit.
 * A hit that only dents the Shield plays the giver's `<giverHeroId>_shield_absorb` instead (if registered). Limits: a typed (item) Shield's `shielded` counts into the tracked pool.
 * A Shield cast with ANOTHER hero's skill (Copycat, a stolen skill: the link's `skillResolved` names the giver as caster and a
 * skill of another hero) breaks with the ORIGINAL hero's key, recoloured in the caster's COPY_HUE (none = original colours).
 */
type ShieldBreak = { uid: string; keys: { key: string; hsl?: Hsl }[] };
/** Who gave each unit's current plain Shield, in giving order: the hero whose skill it was, and the copier that cast it. */
const shieldGivers = new Map<string, { hero: string; by?: string }[]>();
/** The damage events of the change being played that emptied (break key) or dented (absorb key) a Shield with a registered key. */
const shieldBreaks = new WeakMap<GameEvent, ShieldBreak>();
/** The breaks tagged on a hit by groupsOf: the event's own hit, or the link's previous hit when the Shield took the whole hit. */
const hitBreaks = new WeakMap<Hit, ShieldBreak[]>();
/** Breaks with no hit to ride on (a fully absorbed first hit of a link): played after the last link. */
let looseBreaks: ShieldBreak[] = [];
/** A Shield passed on by a break (Zephyra's P): the `shielded` event -> the unit whose Shield emptied (its hop starts there). */
const shieldPassedFrom = new WeakMap<GameEvent, string>();
/** Walks a change's events over the shown (before) Shields and fills `shieldBreaks`. */
const findShieldBreaks = (host: PluginHost, shown: GameState, events: GameEvent[]): void => {
  looseBreaks = [];
  const pool = new Map(shown.units.map((u) => [u.uid, u.shield] as const));
  for (const u of shown.units) if (u.shield <= 0) shieldGivers.delete(u.uid);
  // the last emptying hit of the current link: a Shield given right after it by someone else than the hitter is passed on from that unit
  let emptiedBy: { uid: string; hitter?: string } | null = null;
  for (const [i, e] of events.entries()) {
    if (["skillResolved", "basicAttack", "spellResolved", "slotMarkDetonated"].includes(e.type)) emptiedBy = null;
    if (e.type === "shielded" && e.amount > 0) {
      if (emptiedBy && e.target.uid !== emptiedBy.uid && e.source?.uid !== emptiedBy.hitter) shieldPassedFrom.set(e, emptiedBy.uid);
      pool.set(e.target.uid, (pool.get(e.target.uid) ?? 0) + e.amount);
      const givers = shieldGivers.get(e.target.uid) ?? [];
      // the link this Shield belongs to closes with the next skillResolved / basicAttack / spellResolved / slotMarkDetonated
      const link = events.slice(i + 1).find((x) => ["skillResolved", "basicAttack", "spellResolved", "slotMarkDetonated"].includes(x.type));
      const own = link?.type === "skillResolved" && link.caster.uid === e.source?.uid ? ownerOf(host, link.skillId)?.hero : undefined;
      const giver = e.source ? { hero: own ?? e.source.heroId, by: own && own !== e.source.heroId ? e.source.heroId : undefined } : null;
      if (giver && !givers.some((g) => g.hero === giver.hero && g.by === giver.by)) givers.push(giver);
      shieldGivers.set(e.target.uid, givers);
    } else if (e.type === "damageDealt" && e.shieldAbsorbed > 0) {
      const left = (pool.get(e.target.uid) ?? 0) - e.shieldAbsorbed;
      const emptied = e.amount > 0 || left <= 0;
      pool.set(e.target.uid, emptied ? 0 : left);
      // a dent (part absorbed, Shield left): each giver's `<giverHeroId>_shield_absorb` plays once on the unit, same timing as a break
      const keys = (shieldGivers.get(e.target.uid) ?? []).map((g) => ({ key: `${g.hero}_shield_${emptied ? "break" : "absorb"}`, hsl: g.by ? COPY_HUE[g.by] : undefined })).filter((k) => hasCustom(k.key));
      if (emptied) shieldGivers.delete(e.target.uid);
      if (emptied) emptiedBy = { uid: e.target.uid, hitter: e.source?.uid };
      if (keys.length) shieldBreaks.set(e, { uid: e.target.uid, keys });
    }
  }
};

/** Cuts the events of a change into resolved links; hits outside a link (passives, burns) form groups of their own. */
const groupsOf = (host: PluginHost, events: GameEvent[]): Group[] => {
  const groups: Group[] = [];
  let open: Group = { casterUid: null, key: null, quick: false, hits: [], died: [] };
  // the chain link resolving now (engine `linkResolving`, counted in this change), stamped on every group pushed
  let seq = -1;
  const push = (g: Group): void => {
    groups.push(seq >= 0 ? { ...g, link: seq } : g);
  };
  const close = (casterUid: string | null, key: string | null, quick: boolean): void => {
    if (open.hits.some((h) => h.kind !== "status") || key) push({ ...open, casterUid: casterUid ?? open.casterUid, key, quick });
    open = { casterUid: null, key: null, quick: false, hits: [], died: [] };
  };
  for (const e of events) {
    if (e.type === "hpPaid") {
      (open.costs ??= []).push({ uid: e.unit.uid, amount: e.amount, remaining: e.remaining, beforeHit: open.hits.length });
      continue;
    }
    if (e.type === "linkResolving") {
      // what the previous link left open (hits with no closing event) stays with that link; lone statuses ride on
      if (open.hits.some((h) => h.kind !== "status")) close(null, null, false);
      seq++;
      continue;
    }
    // The engine's damageDealt carries no damage type: a basic attack is physical, a skill takes its caster's damage type,
    // a slot-mark wave its own (patched below); true damage is only known for those waves (no engine change, 2026-12-06).
    if (e.type === "damageDealt" && (e.amount > 0 || e.shieldAbsorbed > 0)) open.hits.push({ kind: "damage", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount, skillId: e.skillId, dmg: e.skillId === null ? "physical" : (e.source?.damageType ?? "physical"), absorbed: e.shieldAbsorbed });
    else if (e.type === "crit") {
      const last = [...open.hits].reverse().find((h) => h.kind === "damage" && h.targetUid === e.target.uid);
      if (last) last.crit = true;
    }
    else if (e.type === "healed" && e.amount > 0) open.hits.push({ kind: "heal", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount });
    else if (e.type === "shielded" && e.amount > 0) open.hits.push({ kind: "shield", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount, fromUid: shieldPassedFrom.get(e) });
    else if (e.type === "statusApplied") open.hits.push({ kind: "status", sourceUid: e.sourceUid ?? null, targetUid: e.target.uid, amount: 0, skillId: e.skillId, statusId: e.id });
    else if (e.type === "unitDied") open.died.push(e.unit.uid);
    else if (e.type === "unitMoved") (open.moves ??= []).push({ uid: e.unit.uid, from: e.from, to: e.to });
    else if (e.type === "basicAttack") {
      // the attacked unit: the effect aims at it when the shot made no hit (Sylvaren's arrow plants a slot mark instead)
      open.targetUids = [e.target.uid];
      close(e.attacker.uid, basicKey(e.attacker.heroId), false);
    }
    else if (e.type === "slotMarkDetonated") {
      // one wave of arrow marks (its damage hit is already in `open`, reactions inside it come after): the hits before it
      // stay a group of their own, the wave plays the mark owner's arrow fall on the slot ("sylvaren_mark", meta.owner)
      let at = -1;
      for (let i = open.hits.length - 1; i >= 0 && e.target; i--) {
        const h = open.hits[i];
        if (h.kind === "damage" && h.targetUid === e.target.uid && h.skillId === e.skillId) {
          at = i;
          break;
        }
      }
      if (at < 0) at = open.hits.length;
      const waveHit = open.hits[at];
      if (waveHit && waveHit.kind === "damage") waveHit.dmg = e.damageType;
      const before = open.hits.slice(0, at);
      if (before.some((h) => h.kind !== "status")) push({ ...open, hits: before, died: [] });
      const wave: Wave = { side: e.side, lane: e.lane, source: e.markSource, owner: e.source?.heroId ?? null };
      push({ casterUid: e.source?.uid ?? null, key: "sylvaren_mark", quick: false, hits: open.hits.slice(at), died: open.died, wave });
      open = { casterUid: null, key: null, quick: false, hits: [], died: [] };
    }
    else if (e.type === "spellResolved") {
      // A spell has no caster: its effect plays on its targets (neutral palette, "spell_<id>" key).
      const quick = host.spells.get(e.spellId)?.speed === "quick";
      push({ ...open, casterUid: null, spellSide: e.side, key: `spell_${e.spellId}`, quick, targetUids: e.targets.map((u) => u.uid) });
      open = { casterUid: null, key: null, quick: false, hits: [], died: [] };
    } else if (e.type === "skillResolved") {
      const owner = ownerOf(host, e.skillId);
      const quick = host.skills.get(e.skillId)?.speed === "quick";
      // the skill's chosen targets: the effect aims at them when the link made no hit (Ravessa E: the foe she steps in front of)
      open.targetUids = e.targets.map((u) => u.uid);
      close(e.caster.uid, owner ? skillKey(owner.hero, owner.slot) : null, quick);
    }
    // a hit that emptied a Shield (findShieldBreaks) tags its break on its own hit, or on the link's previous hit when it lost no HP
    const broke = shieldBreaks.get(e);
    const rider = broke && open.hits.slice().reverse().find((h) => h.kind !== "status");
    if (broke && rider) hitBreaks.set(rider, [...(hitBreaks.get(rider) ?? []), broke]);
    else if (broke) looseBreaks.push(broke);
  }
  close(null, null, false);
  return groups;
};

/**
 * Splits off, after each link, what other units' own rules did inside it (vfx/reactions.ts): hits whose source is not the
 * link's caster. A hit whose skill id has a reaction key plays that key; the rest of a unit's hits play as its passive.
 */
const splitReactions = (host: PluginHost, shown: GameState, groups: Group[]): (Group & { reaction?: boolean })[] => {
  const heroOf = (uid: string | null): string | undefined => shown.units.find((u) => u.uid === uid)?.heroId;
  const out: (Group & { reaction?: boolean })[] = [];
  for (const g of groups) {
    if (!g.casterUid) {
      // Hits dealt right after a link resolved (Crystal Ward's returned shards come after the answered skill's
      // skillResolved) carry no caster: a hit with a reaction key still plays that key, starting from the unit the
      // previous link hit on the reaction's behalf (the protected ally), instead of the source's basic attack.
      const prev = out.at(-1);
      const rest: Hit[] = [];
      const extra = new Map<string, Group & { reaction: boolean }>();
      for (const h of g.hits) {
        const rk = reactionKey(h.skillId);
        if (!rk || !h.sourceUid) {
          rest.push(h);
          continue;
        }
        const origin = prev?.hits.slice().reverse().find((x) => x.sourceUid === h.targetUid && x.targetUid !== h.targetUid)?.targetUid;
        const r = extra.get(rk) ?? { casterUid: h.sourceUid, key: rk, quick: false, hits: [], died: [], reaction: true, originUid: origin, answeredKey: prev?.key ?? undefined };
        r.hits.push(h);
        extra.set(rk, r);
      }
      if (!extra.size) {
        // a casterless group of one hero's Shields only (a Standby Shield, a Shield passed on by a break) plays that hero's
        // registered `<hero>_p` as a reaction (hop from the unit whose Shield emptied, if any), never its basic attack
        const giver = g.hits[0]?.sourceUid ?? null;
        const pk = giver && heroOf(giver) && g.hits.every((h) => h.kind === "shield" && h.sourceUid === giver) ? skillKey(heroOf(giver) as string, "p") : null;
        if (pk && hasCustom(pk) && !g.moves?.length && !g.wave) out.push({ ...g, casterUid: giver, key: pk, reaction: true, originUid: g.hits[0].fromUid });
        else out.push(g);
        continue;
      }
      const reactions = [...extra.values()];
      if (rest.length || g.moves?.length || g.wave) out.push({ ...g, hits: rest });
      else reactions[reactions.length - 1].died.push(...g.died);
      out.push(...reactions);
      continue;
    }
    const own: Hit[] = [];
    const extra = new Map<string, Group & { reaction: boolean }>();
    for (const [hi, h] of g.hits.entries()) {
      const rk = reactionKey(h.skillId);
      const ownSkill = g.key !== null && rk !== undefined && h.sourceUid === g.casterUid;
      if ((h.sourceUid === g.casterUid || h.sourceUid === null) && !(rk && !ownSkill && h.sourceUid !== g.casterUid)) {
        if (!rk || ownSkill) {
          own.push(h);
          continue;
        }
      }
      const hero = heroOf(h.sourceUid);
      const key = rk ?? (hero && host.heroes.has(hero) ? skillKey(hero, "p") : null);
      if (!key) {
        own.push(h);
        continue;
      }
      // where the reaction starts: the unit the reaction's target hit in this link (the ally whose Bloom it broke, the ally whose
      // crowd control bounces back), so the effect flies from that ally to the target, not from the reaction's owner
      // a Shield passed on by a break (findShieldBreaks) starts at the unit whose Shield emptied
      const origin = (rk ? g.hits.slice(0, hi).reverse().find((x) => x.sourceUid === h.targetUid && x.targetUid !== h.targetUid)?.targetUid : undefined) ?? h.fromUid;
      const r = extra.get(key) ?? { casterUid: h.sourceUid, key, quick: false, hits: [], died: [], reaction: true, originUid: origin, answeredKey: g.key ?? undefined };
      r.hits.push(h);
      extra.set(key, r);
    }
    out.push({ ...g, hits: own }, ...extra.values());
  }
  return out;
};

/** A caster that plays ANOTHER hero's skill (Copycat: Mirri casts clasp_r) recolours that skill in its own hue; no entry = original colours. */
// sat 1.6: low-saturation sources (Clasp R) come out violet, not pale. The shared vfx-hsl effect is not touched; a true minimum-saturation floor would need a shader param.
const COPY_HUE: Record<string, Hsl> = { mirri: { toward: 285, pull: 0.85, sat: 1.6 } };

/** Plays `key` inside a wrapper node whose sprites are recoloured by `hsl` every frame (the lirien-vc.ts replay pattern). */
const playRecoloured = async (layer: Node, key: string, from: Pt, to: Pt[], rows: Rows, opts: Parameters<typeof playSkill>[5], hsl: Hsl): Promise<void> => {
  const wrap = new Node("copy-recolour");
  wrap.layer = layer.layer;
  layer.addChild(wrap);
  const recolour = (n: Node): void => {
    const sp = n.getComponent(Sprite);
    if (sp) hslAdjust(sp, hsl);
    n.children.forEach(recolour);
  };
  const tick = (): void => {
    if (wrap.isValid) recolour(wrap);
  };
  director.on(Director.EVENT_AFTER_UPDATE, tick);
  await playSkill(wrap, key, from, to, rows, opts);
  void wait(layer, 1.2).then(() => {
    director.off(Director.EVENT_AFTER_UPDATE, tick);
    if (wrap.isValid) wrap.destroy();
  });
};

/** Numbers still floating per slot: a multi-hit skill (Ravessa R, 3 hits a card) must not stack its numbers on one spot. */
const floating = new Map<string, number>();

/** LoL-style number colours (owner 2026-12-06, art/ui/dmg-numbers/dmg-visual.png). */
const NUM = {
  physical: new Color(255, 190, 64, 255),
  magic: new Color(240, 52, 64, 255),
  true: new Color(250, 250, 255, 255),
  heal: new Color(96, 232, 92, 255),
  shield: new Color(170, 214, 255, 255),
  status: new Color(255, 224, 138, 255),
} as const;
type NumLook = keyof typeof NUM;
/** How far above the slot point (the hero card's portrait) a number starts: over the card's top edge, never on the face. */
const NUM_LIFT = 132;

/** A starburst behind a critical number. */
const starburst = (parent: Node, r: number, color: Color): void => {
  const g = parent.addComponent(Graphics);
  const spikes = 14;
  g.fillColor = new Color(color.r, color.g, color.b, 150);
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rr = i % 2 ? r * 0.45 : r * (0.85 + ((i * 37) % 5) * 0.05);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.7;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.close();
  g.fill();
  g.fillColor = new Color(255, 245, 200, 120);
  g.circle(0, 0, r * 0.38);
  g.fill();
};

/**
 * A combat number that pops up over a hero card and floats away: chunky title font, dark outline, soft glow; physical gold,
 * magic crimson, true white; a critical is 1.6x, tilted, with a starburst behind; heal green; Shield pale blue. While other
 * numbers still float on the same card it steps aside (0, -40, +40, ...).
 */
export const floatNumber = (layer: Node, at: Pt, value: string, look: NumLook = "physical", lift = 0, crit = false, lifetime = crit ? 1.25 : 1.05): void => {
  (globalThis as Record<string, unknown>).__lastNumber = Date.now(); // test aid: screenshots catch a number in flight
  const key = `${Math.round(at.x)},${Math.round(at.y)}`;
  const n = floating.get(key) ?? 0;
  floating.set(key, n + 1);
  // numbers in flight on the same card stack upwards (never sideways onto the next lane's numbers); the enemy row stays under the
  // step strip (y 420 at most)
  const SPOT: [number, number][] = [[0, 0], [66, 24], [-66, 24], [0, 50]];
  const [dx, dy] = SPOT[n % SPOT.length] as [number, number];
  // at the card's top-right (board final 2026-12-06)
  const x = at.x + 52 + dx;
  const y0 = Math.min(386, Math.min(at.y + NUM_LIFT, 410) + lift + dy + Math.floor(n / SPOT.length) * 50);
  const color = NUM[look];
  const holder = new Node("dmg-number");
  holder.layer = layer.layer;
  layer.addChild(holder);
  holder.setPosition(x, y0);
  if (crit) {
    const burst = new Node("crit-burst");
    burst.layer = layer.layer;
    holder.addChild(burst);
    starburst(burst, 78, NUM.physical);
  }
  const size = look === "status" ? 26 : crit ? 76 : 48;
  const node = text(holder, crit ? `${value}!` : value, 0, 0, { size, num: look !== "status", title: look === "status", color });
  const label = node.getComponent(Label);
  if (label) {
    label.enableOutline = true;
    label.outlineColor = new Color(24, 10, 4, 255);
    label.outlineWidth = crit ? 5 : 4;
    label.enableShadow = true;
    label.shadowColor = new Color(color.r, color.g, color.b, 150);
    label.shadowBlur = 10;
    label.shadowOffset.set(0, 0);
  }
  if (crit) holder.angle = 8;
  const fade = holder.addComponent(UIOpacity);
  holder.setScale(0.4, 0.4, 1);
  const pop = crit ? 1.25 : 1.15;
  tween(holder)
    .to(0.12, { scale: new Vec3(pop, pop, 1) }, { easing: "backOut" })
    .to(0.1, { scale: new Vec3(1, 1, 1) })
    .start();
  let done = false;
  void engineOf(layer).after(lifetime, (t) => {
    if (holder.isValid) holder.setPosition(x, y0 + 48 * Math.min(1, t * 1.2));
    if (fade.isValid && t > 0.65) fade.opacity = Math.round(255 * Math.max(0, 1 - (t - 0.65) / 0.35));
    if (t >= 1 && !done) {
      done = true;
      floating.set(key, Math.max(0, (floating.get(key) ?? 1) - 1));
      if (holder.isValid) holder.destroy();
    }
  });
};

/** The number(s) of one damage hit: the HP lost in its type colour, and what a Shield absorbed as a pale blue "(-N)". */
const damageNumbers = (layer: Node, p: Pt, hit: Hit, lifetime?: number): void => {
  if (hit.amount > 0) floatNumber(layer, p, `-${Math.round(hit.amount)}`, hit.dmg ?? "physical", 0, !!hit.crit, lifetime);
  if (hit.absorbed && hit.absorbed > 0) floatNumber(layer, p, `(-${Math.round(hit.absorbed)})`, "shield", 0, false, lifetime);
};

/**
 * Plays every link of a change on `board.layer`, updating `board.shown` beat by beat. `after` is the real state once the
 * change is done, used for the status marks. Resolves when the last effect has landed.
 */
export const playChangeFx = async (board: FxBoard, events: GameEvent[], after: GameState): Promise<void> => {
  const { host, layer, shown } = board;
  // statuses each unit had before the change: addStatus fills `shown` while links play, so status reactions compare against this
  const hadStatus = new Map(shown.units.map((u) => [u.uid, new Set(u.statuses.map((x) => x.id))]));
  // VFX first, state after (owner 2026-12-05): a mark with an apply moment (motifs hasApply: stun) plays it BEFORE its status lands
  // on the shown unit (its look and icon). `marked` = unit|status whose mark already played in this change (the closing marks skip
  // them); `pending` = the delayed adds still running (never added twice, awaited before the change ends).
  const marked = new Set<string>();
  const pending = new Map<string, Promise<void>>();
  const markOf = (id: string): string => MARK[id] ?? id;
  const unitOf = (uid: string | null): Unit | undefined => (uid ? shown.units.find((u) => u.uid === uid) : undefined);
  const at = (uid: string | null): Pt | null => {
    const u = unitOf(uid);
    return u ? board.slot(u.side, u.lane) : null;
  };
  /** Puts a status on the shown unit (with the turns it has once the change is done). A status already gone by then (used up
   *  in the same change, e.g. Orrund's guard rock) keeps the hit's skill and source, so its icon shows (orrund lead 2026-12-05). */
  const addStatus = (unit: Unit, id: string, hit?: Hit): void => {
    if (!id || unit.statuses.some((st) => st.id === id)) return;
    const real = after.units.find((u) => u.uid === unit.uid)?.statuses.find((st) => st.id === id);
    unit.statuses.push(real ? { ...real } : { id, turns: 1, skillId: hit?.skillId ?? undefined, sourceUid: hit?.sourceUid ?? undefined });
  };
  /** Drops from the shown unit the statuses it no longer has once the change is done. */
  const dropGone = (unit: Unit): void => {
    const real = after.units.find((u) => u.uid === unit.uid);
    if (real) unit.statuses = unit.statuses.filter((st) => real.statuses.some((r) => r.id === st.id));
  };
  /**
   * The lane changes of a link (docs/VFX.md section 14): a swap (two units trading lanes) lifts the link's caster (or the first
   * mover) and slides the other; a lone move lifts its unit. The hero's own trail rides on the lifted card (vfx/swap.ts
   * trailOf). Then the shown lanes follow the engine, so the later links of the chain start from the new slots.
   */
  const playMoves = async (moves: Move[], casterUid: string | null): Promise<void> => {
    const left = [...moves];
    while (left.length) {
      const m = left.shift() as Move;
      const unit = unitOf(m.uid);
      if (!unit) continue;
      const pi = left.findIndex((o) => o.from === m.to && o.to === m.from && unitOf(o.uid)?.side === unit.side);
      const pair = pi >= 0 ? left.splice(pi, 1)[0] : null;
      const other = pair ? unitOf(pair.uid) : undefined;
      if (pair && other) {
        const [a, b] = other.uid === casterUid ? [other, unit] : [unit, other];
        const [ma, mb] = a === unit ? [m, pair] : [pair, m];
        const pal = paletteOf(a.heroId);
        await swapUnits(layer, { hero: a.heroId, pos: board.slot(a.side, ma.from) }, { hero: b.heroId, pos: board.slot(b.side, mb.from) }, pal, { trail: trailOf(a.heroId, layer, pal) });
        a.lane = ma.to as Unit["lane"];
        b.lane = mb.to as Unit["lane"];
      } else {
        const pal = paletteOf(unit.heroId);
        await moveUnit(layer, unit.heroId, board.slot(unit.side, m.from), board.slot(unit.side, m.to), pal, { trail: trailOf(unit.heroId, layer, pal) });
        unit.lane = m.to as Unit["lane"];
      }
      board.redraw();
    }
  };
  /**
   * One wave of slot marks detonating at a Standby (engine `slotMarkDetonated`): the owner's arrows fall on the enemy slot of
   * the wave's lane, one beat for its hit (none when it fizzles). No cast ring and no chain ring: it is not a link.
   */
  const playWave = async (group: Group, caster: Unit | undefined): Promise<void> => {
    const w = group.wave as Wave;
    const foeSide: Side = w.side === "A" ? "B" : "A";
    const slot = board.slot(foeSide, w.lane);
    const from = caster ? board.slot(caster.side, caster.lane) : board.slot(w.side, w.lane);
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(w.side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(foeSide, l)) };
    const hits = group.hits.filter((h) => h.kind !== "status");
    const hops: Hop[] = hits.map((h) => ({ from: slot, to: at(h.targetUid) ?? slot, kind: h.kind as Hop["kind"] }));
    const beat = (i: number): void => {
      const hit = hits[i];
      const target = unitOf(hit?.targetUid ?? null);
      if (!hit || !target) return;
      const p = board.slot(target.side, target.lane);
      if (hit.kind === "damage") {
        const absorbed = Math.min(target.shield, hit.amount);
        target.shield -= absorbed;
        target.hp = Math.max(0, target.hp - (hit.amount - absorbed));
        damageNumbers(layer, p, hit);
      } else if (hit.kind === "heal") {
        target.hp = Math.min(target.base.maxHp, target.hp + hit.amount);
        floatNumber(layer, p, `+${Math.round(hit.amount)}`, "heal");
      } else {
        target.shield += hit.amount;
        floatNumber(layer, p, `+${Math.round(hit.amount)}`, "shield", 52);
      }
      board.redraw();
    };
    await playSkill(layer, group.key ?? "sylvaren_mark", from, [slot], rows, { hops: hops.length ? hops : [], meta: { form: w.source ?? undefined, owner: w.owner ?? undefined }, onBeat: beat });
  };
  /** Plays shield breaks in order, each key once, on the shielded unit's current slot (findShieldBreaks). */
  const playBreaks = async (breaks: ShieldBreak[]): Promise<void> => {
    for (const b of breaks) {
      const unit = unitOf(b.uid);
      if (!unit) continue;
      const p = board.slot(unit.side, unit.lane);
      const foe: Side = unit.side === "A" ? "B" : "A";
      const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(unit.side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(foe, l)) };
      for (const k of b.keys) await (k.hsl ? playRecoloured(layer, k.key, p, [p], rows, {}, k.hsl) : playSkill(layer, k.key, p, [p], rows));
    }
  };
  findShieldBreaks(host, shown, events);
  const list = splitReactions(host, shown, groupsOf(host, events));
  // Cards burnt off the opposing deck by a burning skill (meta.count; additive 2026-12-06, Mordrek Q/E/R: the engine rolls a
  // fractional count like 3.5 into 3 or 4): the opposing deck's size before minus after the change, set only when that link is the
  // only burning link of the change (else undefined: the effect keeps its own default). Every other key: undefined, as before.
  const BURN_KEYS = new Set(["mordrek_q", "mordrek_e", "mordrek_r"]);
  const burnCountOf = (group: (typeof list)[number]): number | undefined => {
    if (!group.key || !BURN_KEYS.has(group.key) || list.filter((g) => !!g.key && BURN_KEYS.has(g.key)).length !== 1) return undefined;
    const caster = unitOf(group.casterUid);
    if (!caster) return undefined;
    const foe: Side = caster.side === "A" ? "B" : "A";
    const burnt = shown.players[foe].deck.length - after.players[foe].deck.length;
    return burnt > 0 ? burnt : undefined;
  };
  // Noctua R (additive 2026-12-06): the attack cards Moonlit Ball really spends = the opposing hand's attack cards before minus after
  // the change; the larger of that and the forced attack links already in this change (the old count). Only the noctua_r key reads it.
  const spentAttacksOf = (group: (typeof list)[number], links: number): number => {
    const caster = unitOf(group.casterUid);
    if (!caster) return links;
    const foe: Side = caster.side === "A" ? "B" : "A";
    const attacks = (s: typeof shown): number => s.players[foe].hand.filter((c) => c.kind === "attack").length;
    return Math.max(links, attacks(shown) - attacks(after));
  };
  // Velvette Q/R (registry LEADS_FORCED): the forced basics come before the skill in the events; play the skill first (cause, then
  // effect), then each forced basic as its attacker's own attack on the ally the engine named. Reactions inside the run move with it.
  const forcedRuns = new Map<object, (Group & { reaction?: boolean })[]>();
  const forcedGroups = new Set<object>();
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (!g.key || !LEADS_FORCED.has(g.key) || g.reaction) continue;
    const side = unitOf(g.casterUid)?.side;
    let j = i;
    while (j > 0) {
      const b = list[j - 1];
      const a = unitOf(b.casterUid);
      const t = unitOf(b.targetUids?.[0] ?? null);
      if (b.reaction) { j--; continue; }
      if (!b.key?.startsWith("basic_") || !a || a.side === side || !t || t.side !== a.side) break;
      j--;
    }
    while (j < i && list[j].reaction) j++;
    if (j === i) continue;
    const run = list.slice(j, i);
    for (const b of run) forcedGroups.add(b);
    forcedRuns.set(g, run);
    list.splice(j, i - j + 1, g, ...run);
  }
  const forcedHopsOf = (g: object): Hop[] | undefined => forcedRuns.get(g)?.filter((b) => !b.reaction).map((b) => ({ from: at(b.casterUid) ?? { x: 0, y: 0 }, to: at(b.targetUids?.[0] ?? null) ?? { x: 0, y: 0 }, kind: "damage" as const }));
  const copiedBy = new Set<string>();
  const dodgesShown = new Set<object>();
  for (const [gi, group] of list.entries()) {
    // the chain stage brings this group's link to the centre (and plays the fizzled links before it) first
    if (board.onLink && group.link !== undefined) await board.onLink(group.link);
    // The stage tears the actual negated spell. Do not split a second generic
    // spell card on the battlefield before the rejected link is shown.
    if (board.onLink && group.key === "spell_counterspell") continue;
    const caster = unitOf(group.casterUid) ?? unitOf(group.hits[0]?.sourceUid ?? null);
    if (group.wave) {
      await playWave(group, caster);
      await playBreaks(group.hits.flatMap((h) => hitBreaks.get(h) ?? []));
      continue;
    }
    const from = (caster && board.slot(caster.side, caster.lane)) ?? at(group.hits[0]?.targetUid ?? group.targetUids?.[0] ?? null)
      ?? (group.key === "spell_foresight" && group.spellSide ? board.slot(group.spellSide,2) : null);
    if (!from) continue;
    const side: Side = caster?.side ?? group.spellSide ?? "A";
    const other: Side = side === "A" ? "B" : "A";
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
    // statuses are beats only inside a reaction (Malus's Pest mark); in a link they are the board's looks and marks
    const reacting = !!group.reaction;
    const ownStatuses = group.hits.filter((h) => h.kind === "status").map((h) => h.statusId ?? "");
    const ownHits = group.hits;
    const statusBeats = !reacting && STATUS_BEATS.has(group.key ?? "");
    if (!reacting && !statusBeats) group.hits = group.hits.filter((h) => h.kind !== "status");
    const sideNumbers = !reacting && SIDE_NUMBERS.has(group.key ?? "");
    const beside = (p: Pt, dir: number): Pt => (sideNumbers ? { x: p.x + dir * SIDE_DX, y: p.y } : p);
    const hops: Hop[] = group.hits.map((h, i) => ({ from: (reacting && i > 0 ? at(group.hits[i - 1].targetUid) : reacting && group.originUid ? at(group.originUid) : at(h.sourceUid)) ?? from, to: at(h.targetUid) ?? from, kind: h.kind === "status" ? "damage" : h.kind, skillId: h.skillId }));
    const hitTo = [...new Map(group.hits.map((h) => [h.targetUid, at(h.targetUid)])).values()].filter((p): p is Pt => !!p);
    // a link with no hit (a jump, a pure status) aims at the targets the engine chose
    const to = hitTo.length || reacting ? hitTo : (group.targetUids ?? []).map(at).filter((p): p is Pt => !!p);
    // Sylvaren E (a Quick answer) plants a trap mark on the attacker's slot: the attacker is the caster of the next enemy link
    if (group.key === "sylvaren_e") {
      const next = list.slice(gi + 1).find((g) => !g.reaction && !g.wave && unitOf(g.casterUid)?.side !== caster?.side);
      const foe = at(next?.casterUid ?? null);
      if (foe) to.push(foe);
    }
    const heroId = caster?.heroId ?? "";
    const separate = !reacting && hasCustom("sangrath_price") &&
      ["basic_sangrath", "sangrath_q", "sangrath_e", "sangrath_r"].includes(group.key ?? "");
    // The caster gathers its power first (owner, 2026-11-30: a skill should read as a whole cast): a ring in its palette
    // closes on its card and flashes, then the skill plays. A basic attack skips it.
    if (caster && group.key && !group.key.startsWith("basic_") && !reacting && !separate) {
      const pal = paletteOf(heroId);
      ring(layer, from, [pal.main, pal.core], 170, 70, 0.45);
      flash(layer, from, [pal.core, pal.main], 40, 120, 0.4, 0.8);
      await wait(layer, 0.4);
    }
    if (group.quick && caster && !separate) await quickRing(layer, from, paletteOf(heroId));
    // A link that resolved with no hit and no key (dodged, negated) shows the shared negate motif on its caster.
    // Owner 2026-12-03: a hero with its own dodge effect (OWN_DODGE) shows only that; the shared motif stays for everyone else.
    if (!group.key && !group.hits.length) {
      const ownDodge = (group.targetUids ?? []).some((uid) => OWN_DODGE.has(unitOf(uid)?.heroId ?? ""));
      if (!ownDodge) await negated(layer, from);
      else {
        // the dodging hero plays its own dodge (vfx/registry.ts setDodgeHook)
        const dodger = unitOf((group.targetUids ?? []).find((uid) => OWN_DODGE.has(unitOf(uid)?.heroId ?? "")) ?? null);
        const hook = dodger ? dodgeHook(dodger.heroId) : undefined;
        if (dodger && hook) await hook(layer, from, at(dodger.uid) ?? from);
      }
      continue;
    }
    // a self-moving effect (SELF_MOVING) has dragged the cards itself: the shown lanes follow at its first beat, without a second animation
    const selfMoves = !!group.key && SELF_MOVING.has(group.key) && !reacting;
    let movedSilently = false;
    const applyMovesSilently = (): void => {
      if (movedSilently || !group.moves?.length) return;
      movedSilently = true;
      for (const m of group.moves) {
        const u = unitOf(m.uid);
        if (u) u.lane = m.to as Unit["lane"];
      }
      board.redraw();
    };
    const beat = (i: number): void => {
      if (selfMoves) applyMovesSilently();
      const hit = group.hits[i];
      const target = unitOf(hit?.targetUid ?? null);
      if (!hit || !target) return;
      const p = board.slot(target.side, target.lane);
      if (hit.kind === "status") {
        // a reaction's status (Malus's Pest) shows on the board as its icon from this beat on; its name floats only when it is new
        // on the unit (a refresh, e.g. Solenne P stunning twice in one action, does not announce again)
        const sid = hit.statusId ?? "";
        const key = `${target.uid}|${sid}`;
        const fresh = !target.statuses.some((st) => st.id === sid) && !pending.has(key);
        if (fresh) floatNumber(layer, beside(p, -1), host.statuses.get(sid)?.name ?? "", "status", -30);
        // a link's status beat (STATUS_BEATS) or a reaction's (Solenne P on an ally's hit) plays the shared mark (stun...) here; a mark
        // with an apply moment plays it first and the status (look, icon) lands STATUS_APPLY later
        if (fresh && (statusBeats || reacting) && hasApply(markOf(sid))) {
          marked.add(key);
          void statusMark(layer, p, markOf(sid));
          pending.set(key, wait(layer, STATUS_APPLY).then(() => {
            pending.delete(key);
            addStatus(target, sid, hit);
            board.redraw();
          }));
          return;
        }
        if (fresh && statusBeats) {
          marked.add(key);
          void statusMark(layer, p, markOf(sid));
        }
        if (pending.has(key)) return;
        addStatus(target, sid, hit);
        board.redraw();
        return;
      }
      // a reaction that heals (an Apple eaten) ends the crowd control it answered: the board drops what `after` no longer has
      if (reacting) dropGone(target);
      if (hit.kind === "damage") {
        const absorbed = Math.min(target.shield, hit.absorbed ?? 0);
        target.shield -= absorbed;
        target.hp = Math.max(0, target.hp - hit.amount);
        damageNumbers(layer, beside(p, 1), hit, separate ? .3 : undefined);
      } else if (hit.kind === "heal") {
        target.hp = Math.min(target.base.maxHp, target.hp + hit.amount);
        floatNumber(layer, beside(p, 1), `+${Math.round(hit.amount)}`, "heal", 0, false, separate ? .46 : undefined);
      } else {
        target.shield += hit.amount;
        floatNumber(layer, beside(p, 1), `+${Math.round(hit.amount)}`, "shield", 52);
      }
      board.redraw();
    };
    // a Quick answer shows who it protects: the targets of the enemy link it answers (the next link, resolved after it)
    let protect: Pt[] | undefined;
    // the caster of the link a Quick answer answers (Solenne E strikes it): its slot now, read when the effect plays
    let attacker: Pt | undefined;
    if (group.quick && caster && !reacting) {
      const answered = list.slice(gi + 1).find((g) => !g.reaction && !g.wave && g.casterUid && unitOf(g.casterUid)?.side !== caster.side);
      // the resolved link keeps the targets it was PLAYED on (the redirect only changes where the hit lands)
      const resolved = events.find((e) => e.type === "chainResolved");
      const played = resolved && resolved.type === "chainResolved" ? resolved.links.find((l) => l.casterUid === answered?.casterUid) : undefined;
      const spots = (played?.targetUids ?? answered?.targetUids ?? []).map(at).filter((p): p is Pt => !!p && Math.hypot(p.x - from.x, p.y - from.y) > 5);
      if (spots.length) protect = spots;
      // else the enemy link the chain resolved (a link the answer negated has no group of its own)
      const foeUid = answered?.casterUid ?? (resolved && resolved.type === "chainResolved" ? resolved.links.find((l) => l.casterUid !== caster.uid && unitOf(l.casterUid)?.side !== caster.side)?.casterUid : undefined);
      attacker = foeUid ? at(foeUid) ?? undefined : undefined;
    }
    // Owner 2026-12-03: a hero may play something BEFORE an attack aimed at it (Noctua R burns one discarded card per forced attack);
    // see vfx/registry.ts setAttackedHook.
    if (!reacting && group.key?.startsWith("basic_")) {
      const tgt = unitOf(group.targetUids?.[0] ?? null);
      const hook = tgt ? attackedHook(tgt.heroId) : undefined;
      if (tgt && hook) await hook(layer, from, at(tgt.uid) ?? from);
      // a basic that lands on the attacker's OWN ally, not forced (LEADS_FORCED) and not bent by a Quick answer just before it, was
      // turned by a passive (Velvette P): the living hero of the other side that registered a redirect hook plays it first
      const prev = list[gi - 1];
      const answeredBefore = !!prev && prev.quick && unitOf(prev.casterUid)?.side !== side;
      if (tgt && caster && tgt.side === side && tgt.uid !== caster.uid && !forcedGroups.has(group) && !answeredBefore) {
        const owner = shown.units.find((u) => u.side !== side && u.hp > 0 && !!redirectHook(u.heroId));
        const rh = owner ? redirectHook(owner.heroId) : undefined;
        if (owner && rh) await rh(layer, from, at(tgt.uid) ?? from, at(owner.uid) ?? from);
      }
    }
    // Copy path: a caster playing another hero's skill (Mirri via Copycat) first plays its own `<hero>_copy` intro on the unit it
    // copies from, then the skill itself recoloured (COPY_HUE). Mirri's own `<hero>_r` link right after the copy plays nothing extra.
    const keyHero = group.key && !group.key.startsWith("basic_") ? group.key.slice(0, group.key.lastIndexOf("_")) : "";
    const copying = !!caster && !reacting && !!keyHero && keyHero !== heroId;
    // a Quick answer that negated a link: that link's VFX key (meta.negated, Clasp E shows the countered card's real face)
    const negatedLink = group.quick && caster && !reacting ? (() => { const r = events.find((e) => e.type === "chainResolved"); const l = r && r.type === "chainResolved" ? r.links.find((x) => !!x.mod?.negate && x.casterUid !== caster.uid) : undefined; const o = l ? ownerOf(host, l.skillId) : null; return o ? skillKey(o.hero, o.slot) : undefined; })() : undefined;
    if (separate && caster && group.key) {
      // One awaited effect per event. A heal is never synthesized from net HP.
      const payments = group.costs ?? [];
      let lastTarget = at(group.targetUids?.[0] ?? null) ?? from;
      let played = false;
      for (let j = 0; j <= group.hits.length; j++) {
        for (const cost of payments.filter(v => v.beforeHit === j)) {
          const owner = unitOf(cost.uid);
          if (!owner) continue;
          const origin = board.slot(owner.side, owner.lane);
          await playSkill(layer, "sangrath_price", origin, [origin], rows, { onBeat: () => {
            owner.hp = cost.remaining;
            floatNumber(layer, origin, "-" + cost.amount, "magic", 0, false, .32);
            board.redraw();
          } });
        }
        const h = group.hits[j];
        if (!h) continue;
        const target = at(h.targetUid) ?? from;
        if (h.kind === "damage") lastTarget = target;
        const healing = h.kind === "heal";
        if (healing && !(h.amount > 0)) continue;
        const key = healing ? "sangrath_return" : group.key;
        await playSkill(layer, key, healing ? lastTarget : from, [target], rows, { onBeat: () => beat(j) });
        played = true;
      }
      if (!played && payments.length) await playSkill(layer, group.key, from, [lastTarget], rows);
    } else if (!copying && !reacting && caster && group.key === skillKey(heroId, "r") && copiedBy.has(caster.uid)) {
      copiedBy.delete(caster.uid);
    } else if (copying && caster) {
      const src = shown.units.find((u) => u.heroId === keyHero && u.side !== caster.side);
      const srcAt = (src && board.slot(src.side, src.lane)) ?? to[0];
      if (hasCustom(`${heroId}_copy`) && srcAt) {
        await playSkill(layer, `${heroId}_copy`, from, [srcAt], rows, { meta: { owner: heroId } });
        copiedBy.add(caster.uid);
      }
      const hsl = COPY_HUE[heroId];
      const opts = { hops: hops.length ? hops : undefined, meta: { forced: forcedHopsOf(group), form: heroId === "pyrra" && caster?.stacks?.["pyrra.gun"] === 1 ? "cannon" : undefined, answer: group.quick || undefined, answered: reacting ? group.answeredKey : undefined, negated: negatedLink, below: reacting ? undefined : list.slice(gi + 1).filter((g) => !g.reaction && !g.wave).length, statuses: ownStatuses.length ? ownStatuses : undefined, protect, attacker, count: group.key === "noctua_r" ? spentAttacksOf(group, list.slice(gi + 1).filter((g) => !g.reaction && !g.wave && !!g.key?.startsWith("basic_") && (g.targetUids ?? []).includes(group.casterUid ?? "")).length) : burnCountOf(group) }, onBeat: beat };
      if (hsl) await playRecoloured(layer, group.key as string, from, to, rows, opts, hsl);
      else await playSkill(layer, group.key as string, from, to, rows, opts);
    } else {
      await playSkill(layer, group.key ?? basicKey(heroId), from, to, rows, { hops: hops.length ? hops : undefined, meta: { forced: forcedHopsOf(group), form: heroId === "pyrra" && caster?.stacks?.["pyrra.gun"] === 1 ? "cannon" : undefined, answer: group.quick || undefined, answered: reacting ? group.answeredKey : undefined, negated: negatedLink, below: reacting ? undefined : list.slice(gi + 1).filter((g) => !g.reaction && !g.wave).length, statuses: ownStatuses.length ? ownStatuses : undefined, protect, attacker, count: group.key === "noctua_r" ? spentAttacksOf(group, list.slice(gi + 1).filter((g) => !g.reaction && !g.wave && !!g.key?.startsWith("basic_") && (g.targetUids ?? []).includes(group.casterUid ?? "")).length) : burnCountOf(group) }, onBeat: beat });
    }
    // a passive that procs on the caster's own link plays its beat once AFTER the link's VFX, never inside it (AFTER_LINK, opt-in)
    const afterKey = !separate && !reacting && caster ? AFTER_LINK[group.key ?? ""] : undefined;
    if (afterKey && hasCustom(afterKey)) await playSkill(layer, afterKey, from, to, rows);
    // a dodge (OWN_DODGE, owner 2026-12-05): a negated link leaves no event of its own, so the link this Quick answer negated plays the
    // dodger's own dodge right after the answer (vfx/registry.ts setDodgeHook); once per link
    if (group.quick && caster && !reacting && OWN_DODGE.has(heroId)) {
      const hook = dodgeHook(heroId);
      const resolved = events.find((e) => e.type === "chainResolved");
      const dodged = resolved && resolved.type === "chainResolved" ? resolved.links.find((l) => !!l.mod?.negate && l.casterUid !== caster.uid && l.targetUids.includes(caster.uid) && !dodgesShown.has(l)) : undefined;
      if (hook && dodged) {
        dodgesShown.add(dodged);
        await hook(layer, at(dodged.casterUid) ?? from, at(caster.uid) ?? from);
      }
    }
    // the Shields this link's hits emptied break now, after its effect and before its status marks (findShieldBreaks)
    await playBreaks(ownHits.flatMap((h) => hitBreaks.get(h) ?? []));
    // the link's statuses land now: their flash, then the board's shared look and icon (docs/VFX.md, presentation rule)
    if (!reacting) {
      const landed = ownHits.filter((h) => h.kind === "status");
      // VFX first, state after: the marks play, a mark with an apply moment holds STATUS_APPLY, then the statuses land together
      const toAdd: { target: Unit; h: Hit }[] = [];
      let apply = false;
      for (const h of landed) {
        const target = unitOf(h.targetUid);
        const key = `${h.targetUid}|${h.statusId ?? ""}`;
        if (!target || target.statuses.some((st) => st.id === h.statusId) || pending.has(key) || toAdd.some((x) => x.target === target && x.h.statusId === h.statusId)) continue;
        toAdd.push({ target, h });
        // no nested / doubled VFX (look.md "no nested VFX"): a hero's own status applied by a skill with its own VFX already had
        // its apply moment inside that VFX, so the neutral glint is skipped; shared marks (stun, silence...) still play.
        const maker = h.skillId ? ownerOf(host, h.skillId) : null;
        if (!MARK[h.statusId ?? ""] && (h.statusId ?? "").includes(".") && maker && hasCustom(skillKey(maker.hero, maker.slot))) continue;
        marked.add(key);
        apply ||= hasApply(markOf(h.statusId ?? ""));
        void statusMark(layer, board.slot(target.side, target.lane), markOf(h.statusId ?? ""));
      }
      if (apply) await wait(layer, STATUS_APPLY);
      toAdd.forEach(({ target, h }) => addStatus(target, h.statusId ?? "", h));
      if (landed.length) {
        board.redraw();
        // a crowd control holds a moment on the board (its shared look and icon) before anything answers it
        if (landed.some((h) => host.statuses.get(h.statusId ?? "")?.crowdControl)) await wait(layer, 0.6);
      }
    }
    if (group.moves?.length && !reacting) {
      if (selfMoves) applyMovesSilently();
      else await playMoves(group.moves, caster?.uid ?? null);
    }
  }
  await playBreaks(looseBreaks);
  // the stage plays the links left (fizzled ones at the end of the chain) and leaves
  if (board.onLink) await board.onLink(null);
  // A lasting state that ENDED in this change (look.md "Every state change has a VFX; a dent does not", owner 2026-12-05 final):
  // each engine `statusRemoved` plays `<status id, "." -> "_">_<reason>` once on its unit (reasons break / expire / consume /
  // dispel; e.g. orrund_wall_break), its icon going only after it. match-fx only dispatches: the art lives in the hero who made the
  // state; no key registered, a death or a plain removal = the icon just goes. Icons themselves never get VFX.
  for (const e of events) {
    if (e.type !== "statusRemoved" || !["break", "expire", "consume", "dispel"].includes(e.reason)) continue;
    const key = `${e.id.replace(/\./g, "_")}_${e.reason}`;
    const unit = unitOf(e.target.uid);
    const real = after.units.find((u) => u.uid === e.target.uid);
    if (!unit || !real || real.hp <= 0 || !hasCustom(key)) continue;
    const p = board.slot(unit.side, unit.lane);
    const foe: Side = unit.side === "A" ? "B" : "A";
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(unit.side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(foe, l)) };
    await playSkill(layer, key, p, [p], rows);
    // VFX first, state after (look.md "VFX first, state changes after"): the icon goes only once the end VFX has played
    unit.statuses = unit.statuses.filter((st) => st.id !== e.id);
    board.redraw();
  }
  // Auras (look.md "Auras: VFX every Standby, an icon on everyone who receives" + "Every state change has a VFX", owner
  // 2026-12-05): an engine `auraPulse` (the giver's side's Standby, or the giver entering the board) plays `<hero>_p` once on the giver, its targets = every
  // receiver. Owner 2026-12-05 "P kích hoạt vào standby" + "vào lun cũng có nhé": the aura's VFX plays ONLY at that pulse (Standby or entry), plus the
  // loss when the giver dies: from `auraChanged`, net per card over the change, cards that lose it (n -> 0, still alive) while
  // the giver is dead play `<hero>_p_end`; every other change (a gain, a level change, a borrowed copy ending) is the icon only.
  // Played after the links; the icons are the board's `after` (VFX first). match-fx only reports.
  const auraRows = (side: Side): Rows => {
    const foe: Side = side === "A" ? "B" : "A";
    return { ally: [0, 1, 2, 3, 4].map((l) => board.slot(side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(foe, l)) };
  };
  const slotNow = (u: Unit): Pt => { const real = after.units.find((x) => x.uid === u.uid) ?? u; return board.slot(real.side, real.lane); };
  const pulsed = new Set<string>();
  for (const e of events) {
    if (e.type !== "auraPulse" || !e.given.length) continue;
    const key = skillKey(e.source.heroId, "p");
    if (!hasCustom(key) || pulsed.has(e.source.uid)) continue;
    pulsed.add(e.source.uid);
    await playSkill(layer, key, slotNow(e.source), e.given.map((g) => slotNow(g.target)), auraRows(e.source.side));
  }
  const auras = new Map<string, { source: Unit; cards: Map<string, { unit: Unit; from: number; to: number }> }>();
  for (const e of events) {
    if (e.type !== "auraChanged") continue;
    const g = auras.get(e.source.uid) ?? { source: e.source, cards: new Map() };
    const c = g.cards.get(e.target.uid) ?? { unit: e.target, from: e.from, to: e.to };
    c.to = e.to;
    g.cards.set(e.target.uid, c);
    auras.set(e.source.uid, g);
  }
  for (const { source, cards } of auras.values()) {
    const alive = (u: Unit): boolean => (after.units.find((x) => x.uid === u.uid)?.hp ?? 0) > 0;
    if (alive(source)) continue;
    const off = [...cards.values()].filter((c) => c.from > 0 && c.to === 0 && alive(c.unit));
    const key = `${source.heroId}_p_end`;
    if (off.length && hasCustom(key)) await playSkill(layer, key, slotNow(source), off.map((c) => slotNow(c.unit)), auraRows(source.side));
  }
  // (the moves of a link play right after it, inside the loop: see playMoves)
  // A card a passive brought to a side's hand (Mirri's Wishing Glass): `<hero>_wish` plays ONCE per change, on a hero of that side that cast in
  // this change, when a card id entered the side's hand (a played card leaves it in the same change, so the size alone can stay equal). Only opaque card ids are compared, never the contents of the opponent's hand.
  for (const side of ["A", "B"] as const) {
    const had = new Set(shown.players[side].hand.map((c) => c.cid));
    if (!after.players[side].hand.some((c) => !had.has(c.cid))) continue;
    const wisher = list.map((g) => unitOf(g.casterUid)).find((u): u is Unit => !!u && u.side === side && hasCustom(`${u.heroId}_wish`));
    if (!wisher) continue;
    const p = board.slot(wisher.side, wisher.lane);
    const other: Side = side === "A" ? "B" : "A";
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
    await playSkill(layer, `${wisher.heroId}_wish`, p, [p], rows);
  }
  // A Shell taken from the graveyard in the Draw Phase (Cinderclaw's Scrap Shell, additive 2026-12-05): a new hand card marked
  // `shell` whose hero registered `<hero>_shell` plays that key once on the hero (the card rising from the grave into the hand).
  for (const side of ["A", "B"] as const) {
    const had = new Set(shown.players[side].hand.map((c) => c.cid));
    const shell = after.players[side].hand.find((c) => !had.has(c.cid) && c.kind === "skill" && (c as { shell?: boolean }).shell === true);
    const owner = shell && shell.kind === "skill" ? after.units.find((u) => u.side === side && u.heroId === shell.heroId) : undefined;
    if (!owner || !hasCustom(`${owner.heroId}_shell`)) continue;
    const p = board.slot(owner.side, owner.lane);
    const other: Side = side === "A" ? "B" : "A";
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
    await playSkill(layer, `${owner.heroId}_shell`, p, [p], rows);
  }
  // Stack gains with no hit of their own (vfx/reactions.ts defineStackReactions): the key plays on the unit whose stack grew.
  for (const [stackId, key] of stackReactions()) {
    for (const unit of after.units) {
      const before = shown.units.find((u) => u.uid === unit.uid);
      if (!before || (unit.stacks[stackId] ?? 0) <= (before.stacks[stackId] ?? 0)) continue;
      const p = board.slot(unit.side, unit.lane);
      const other: Side = unit.side === "A" ? "B" : "A";
      const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(unit.side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
      await playSkill(layer, key, p, [p], rows);
    }
  }
  // Statuses gained that have a reaction (vfx/reactions.ts defineStatusReactions): the key plays once on the unit that gained it.
  for (const [statusId, key] of statusReactions()) {
    for (const unit of after.units) {
      const before = shown.units.find((u) => u.uid === unit.uid);
      if (!before || !unit.statuses.some((s) => s.id === statusId) || hadStatus.get(unit.uid)?.has(statusId)) continue;
      const p = board.slot(unit.side, unit.lane);
      const other: Side = unit.side === "A" ? "B" : "A";
      const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(unit.side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
      await playSkill(layer, key, p, [p], rows);
    }
  }
  // Marks of the statuses the change added, on their units, together (those whose mark already played in a beat are skipped).
  await Promise.all(pending.values());
  const marks: Promise<void>[] = [];
  for (const unit of after.units) {
    const before = shown.units.find((u) => u.uid === unit.uid);
    const had = new Set(before?.statuses.map((s) => s.id) ?? []);
    for (const status of unit.statuses) {
      if (!had.has(status.id) && !marked.has(`${unit.uid}|${status.id}`)) marks.push(statusMark(layer, board.slot(unit.side, unit.lane), MARK[status.id] ?? status.id));
    }
  }
  await Promise.all(marks);
};
