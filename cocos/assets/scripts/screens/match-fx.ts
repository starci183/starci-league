// Plays the VFX of one match change (docs/VFX.md, section 5): the engine events of the change are cut into one group per
// resolved chain link (a skill or a basic attack), and each group plays its hero's effect with the real hits in engine
// order. The caller's part of the contract lives here too: the Quick chain ring before an answer, the number and HP change
// on every beat, death flashes, and the marks of new statuses at the end.
import type { Node } from "cc";
import type { GameEvent } from "../shared/engine/events";
import type { GameState, PluginHost, Side, Unit } from "../shared/engine/index";
import { C, text } from "../ui/kit";
import { negated, quickRing, statusMark } from "../vfx/motifs";
import { paletteOf } from "../vfx/palettes";
import { engineOf, type Pt } from "../vfx/particles";
import { basicKey, playSkill, skillKey } from "../vfx/registry";
import { flash, ring, wait } from "../vfx/helpers";
import type { Hop, Rows } from "../vfx/types";

/** Engine status ids drawn with another motif name. */
// Noctua's Lantern (Đèn Dụ, on herself while she takes a redirected attack) keeps the lantern mote of the old Lit mark.
const MARK: Record<string, string> = { "borvik.frostmark": "frostmark", "noctua.lantern": "lit" };

/** One resolved link: its caster, its VFX key and the hits it made, in order. */
type Group = { casterUid: string | null; key: string | null; quick: boolean; targetUids?: string[]; hits: { kind: Hop["kind"]; sourceUid: string | null; targetUid: string; amount: number }[]; died: string[] };

export type FxBoard = {
  host: PluginHost;
  layer: Node;
  /** The state shown while the effects play; beats change its HP and Shields. */
  shown: GameState;
  /** The board point of a unit's slot. */
  slot: (side: Side, lane: number) => Pt;
  /** Redraws the board from `shown`. */
  redraw: () => void;
};

/** The hero whose skill this is (for the VFX key), and the skill's slot. */
const ownerOf = (host: PluginHost, skillId: string): { hero: string; slot: string } | null => {
  for (const hero of host.heroes.values()) {
    for (const slot of ["Q", "E", "R"] as const) if (hero.skills[slot].id === skillId) return { hero: hero.id, slot };
  }
  return null;
};

/** Cuts the events of a change into resolved links; hits outside a link (passives, burns) form groups of their own. */
const groupsOf = (host: PluginHost, events: GameEvent[]): Group[] => {
  const groups: Group[] = [];
  let open: Group = { casterUid: null, key: null, quick: false, hits: [], died: [] };
  const close = (casterUid: string | null, key: string | null, quick: boolean): void => {
    if (open.hits.length || key) groups.push({ ...open, casterUid: casterUid ?? open.casterUid, key, quick });
    open = { casterUid: null, key: null, quick: false, hits: [], died: [] };
  };
  for (const e of events) {
    if (e.type === "damageDealt" && e.amount > 0) open.hits.push({ kind: "damage", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount });
    else if (e.type === "healed" && e.amount > 0) open.hits.push({ kind: "heal", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount });
    else if (e.type === "shielded" && e.amount > 0) open.hits.push({ kind: "shield", sourceUid: e.source?.uid ?? null, targetUid: e.target.uid, amount: e.amount });
    else if (e.type === "unitDied") open.died.push(e.unit.uid);
    else if (e.type === "basicAttack") close(e.attacker.uid, basicKey(e.attacker.heroId), false);
    else if (e.type === "spellResolved") {
      // A spell has no caster: its effect plays on its targets (neutral palette, "spell_<id>" key).
      const quick = host.spells.get(e.spellId)?.speed === "quick";
      groups.push({ ...open, casterUid: null, key: `spell_${e.spellId}`, quick, targetUids: e.targets.map((u) => u.uid) });
      open = { casterUid: null, key: null, quick: false, hits: [], died: [] };
    } else if (e.type === "skillResolved") {
      const owner = ownerOf(host, e.skillId);
      const quick = host.skills.get(e.skillId)?.speed === "quick";
      close(e.caster.uid, owner ? skillKey(owner.hero, owner.slot) : null, quick);
    }
  }
  close(null, null, false);
  return groups;
};

/** A number that floats up from a slot and fades. */
const floatNumber = (layer: Node, at: Pt, value: string, color = C.text): void => {
  const node = text(layer, value, at.x, at.y + 40, { size: 38, title: true, color });
  void engineOf(layer).after(0.9, (t) => {
    if (node.isValid) node.setPosition(at.x, at.y + 40 + 70 * t);
    if (t >= 1 && node.isValid) node.destroy();
  });
};

/**
 * Plays every link of a change on `board.layer`, updating `board.shown` beat by beat. `after` is the real state once the
 * change is done, used for the status marks. Resolves when the last effect has landed.
 */
export const playChangeFx = async (board: FxBoard, events: GameEvent[], after: GameState): Promise<void> => {
  const { host, layer, shown } = board;
  const unitOf = (uid: string | null): Unit | undefined => (uid ? shown.units.find((u) => u.uid === uid) : undefined);
  const at = (uid: string | null): Pt | null => {
    const u = unitOf(uid);
    return u ? board.slot(u.side, u.lane) : null;
  };
  for (const group of groupsOf(host, events)) {
    const caster = unitOf(group.casterUid) ?? unitOf(group.hits[0]?.sourceUid ?? null);
    const from = (caster && board.slot(caster.side, caster.lane)) ?? at(group.hits[0]?.targetUid ?? group.targetUids?.[0] ?? null);
    if (!from) continue;
    const side: Side = caster?.side ?? "A";
    const other: Side = side === "A" ? "B" : "A";
    const rows: Rows = { ally: [0, 1, 2, 3, 4].map((l) => board.slot(side, l)), foe: [0, 1, 2, 3, 4].map((l) => board.slot(other, l)) };
    const hops: Hop[] = group.hits.map((h) => ({ from: at(h.sourceUid) ?? from, to: at(h.targetUid) ?? from, kind: h.kind }));
    const to = [...new Map(group.hits.map((h) => [h.targetUid, at(h.targetUid)])).values()].filter((p): p is Pt => !!p);
    const heroId = caster?.heroId ?? "";
    // The caster gathers its power first (owner, 2026-11-30: a skill should read as a whole cast): a ring in its palette
    // closes on its card and flashes, then the skill plays. A basic attack skips it.
    if (caster && group.key && !group.key.startsWith("basic_")) {
      const pal = paletteOf(heroId);
      ring(layer, from, [pal.main, pal.core], 170, 70, 0.45);
      flash(layer, from, [pal.core, pal.main], 40, 120, 0.4, 0.8);
      await wait(layer, 0.4);
    }
    if (group.quick && caster) await quickRing(layer, from, paletteOf(heroId));
    // A link that resolved with no hit and no key (dodged, negated) shows the shared negate motif on its caster.
    if (!group.key && !group.hits.length) {
      await negated(layer, from);
      continue;
    }
    const beat = (i: number): void => {
      const hit = group.hits[i];
      const target = unitOf(hit?.targetUid ?? null);
      if (!hit || !target) return;
      const p = board.slot(target.side, target.lane);
      if (hit.kind === "damage") {
        const absorbed = Math.min(target.shield, hit.amount);
        target.shield -= absorbed;
        target.hp = Math.max(0, target.hp - (hit.amount - absorbed));
        floatNumber(layer, p, `-${Math.round(hit.amount)}`, C.enemy);
      } else if (hit.kind === "heal") {
        target.hp = Math.min(target.base.maxHp, target.hp + hit.amount);
        floatNumber(layer, p, `+${Math.round(hit.amount)}`, C.hp);
      } else {
        target.shield += hit.amount;
        floatNumber(layer, p, `+${Math.round(hit.amount)}`, C.shield);
      }
      board.redraw();
    };
    await playSkill(layer, group.key ?? basicKey(heroId), from, to, rows, { hops: hops.length ? hops : undefined, meta: group.quick ? { answer: true } : undefined, onBeat: beat });
  }
  // Marks of the statuses the change added, on their units, together.
  const marks: Promise<void>[] = [];
  for (const unit of after.units) {
    const before = shown.units.find((u) => u.uid === unit.uid);
    const had = new Set(before?.statuses.map((s) => s.id) ?? []);
    for (const status of unit.statuses) {
      if (!had.has(status.id)) marks.push(statusMark(layer, board.slot(unit.side, unit.lane), MARK[status.id] ?? status.id));
    }
  }
  await Promise.all(marks);
};
