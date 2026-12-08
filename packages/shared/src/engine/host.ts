import type { GameEvent } from "./events.ts";
import type { SpellDef } from "./spell.ts";
import type { Role } from "./rules.ts";
import type { SkillModule } from "./skill.ts";
import type { ChainLink, DamageType, GameState, Stats, Status, Unit } from "./types.ts";

/**
 * A hit on its way to a target, before mitigation. Hooks may change the amount, the type, or cancel it,
 * and may deal damage of their own (a reflect) through the world they receive.
 */
export type Hit = {
  source: Unit | null;
  target: Unit;
  amount: number;
  type: DamageType;
  skillId: string | null;
  cancelled: boolean;
  /** A critical strike (the engine already multiplied `amount` by RULES.critDamage); a hook may set or clear it. */
  crit?: boolean;
  /**
   * Set together with `cancelled` by a hook that makes the hit MISS (Blind, Noctua's Owl Eyes), as opposed to a hook that
   * turns it into something else (Sylvaren's slot mark). A cancelled hit marked `missed` sends the `missed` event.
   */
  missed?: boolean;
};

/** A status on its way to a unit: `beforeStatusTaken` hooks may cancel it (Quicksilver Sash). */
export type StatusLanding = { target: Unit; id: string; turns: number; sourceUid?: string; skillId?: string; cancelled: boolean };

/** A heal or a Shield on its way to a target: `beforeHeal` / `beforeShield` hooks may change the amount. */
export type Restore = { source: Unit | null; target: Unit; amount: number };

/** The game state together with the plugin host it runs on. Every engine function takes a world. */
export type World = {
  host: PluginHost;
  state: GameState;
  /** Synchronous damage scope; nested casts restore their caller's scope when they finish. */
  damageAction?: { id: string; hits: Map<string, number> };
  /** The chain link resolving now (set by the engine around `resolveLink`), for `inFront`. */
  resolving?: ChainLink;
};

/** Reactions a plugin may attach to a unit (a hero's passive) or to a status it carries. */
export type UnitHooks = {
  /** Once on the caster at resolution of a basic attack or single-target skill; a returned unit replaces its target. */
  retargetLink?: (world: World, carrier: Unit, link: ChainLink) => Unit | undefined;
  /** On every living unit of the OTHER side, at resolution of a basic attack or single-target skill by an enemy of the
   *  carrier; a returned unit replaces its target (Velvette's passive turns enemy attacks onto their own allies). */
  retargetOpponentLink?: (world: World, carrier: Unit, caster: Unit, link: ChainLink) => Unit | undefined;
  /** Called for every game event while the carrier is alive; filter on the carrier yourself. */
  onEvent?: (world: World, carrier: Unit, event: GameEvent) => void;
  /** Called before a hit lands on the carrier (the hit's target is the carrier). */
  beforeHitTaken?: (world: World, carrier: Unit, hit: Hit) => void;
  /** Called before a hit the carrier deals lands. */
  beforeHitDealt?: (world: World, carrier: Unit, hit: Hit) => void;
  /**
   * Called when the carrier would die; return true to prevent the death (the hook sets the HP it comes back with). The unit does
   * not die, its side loses no life and no killer gets credit.
   */
  preventDeath?: (world: World, carrier: Unit) => boolean;
  /** Called when the carrier dies (it is already dead: `onEvent` no longer reaches it), e.g. to drop a stack it loses on death. */
  onDeath?: (world: World, carrier: Unit) => void;
  /**
   * Called on every living unit before any heal lands (like `onEvent`, filter yourself: `h.target` is who gets it). Change
   * `h.amount` to boost or cut it (Seluna's Holy Light boosts every heal her side receives).
   */
  beforeHeal?: (world: World, carrier: Unit, h: Restore) => void;
  /** Same for a Shield (Zephyra's Tailwind thickens every Shield her side receives). */
  beforeShield?: (world: World, carrier: Unit, s: Restore) => void;
  /**
   * Attack speed added to `attacker`'s basic attacks (1 = +100%), summed over every living unit's hooks when the attack
   * resolves, on top of `base.attackSpeed`. Filter yourself: a self bonus checks `attacker === carrier` (Pyrra's Rattler),
   * a team bonus checks the side (Zephyra's Tailwind on shielded allies).
   */
  attackSpeedBonus?: (world: World, carrier: Unit, attacker: Unit) => number;
  /**
   * Called on every living unit before any hit lands, after the source's and the target's own hooks (filter yourself): an aura
   * that changes hits between other units (Frozen Heart, Abyssal Mask).
   */
  beforeAnyHit?: (world: World, carrier: Unit, hit: Hit) => void;
  /**
   * Called at resolution for every unit an enemy skill or basic-attack link is about to land on (its targets resolved from its
   * spec, after redirects and partial dodges; not spells, not trigger links, not a link that fizzles): return true to take the
   * carrier out of that link (the hook consumes whatever made it dodge). A link that loses every target this way does nothing.
   * Ravessa's Shadow.
   */
  dodgeLink?: (world: World, carrier: Unit, link: ChainLink, caster: Unit) => boolean;
  /** Called before a status lands on the carrier; set `cancelled` to refuse it (Quicksilver Sash). */
  beforeStatusTaken?: (world: World, carrier: Unit, s: StatusLanding) => void;
};

/** A status as content: its name, the generic flags the engine checks, and optional hooks. */
export type StatusDef = UnitHooks & {
  id: string;
  name: string;
  /** Does not tick down at turn end; still removed by cleanse or death. */
  permanent?: boolean;
  /** No square on the board: a declared mark already shows this state with the same skill icon (Orrund's Q/R armour). */
  hidden?: boolean;
  /** The carrier cannot play cards or attack (stun). */
  blocksActions?: boolean;
  /** The carrier cannot cast skills (silence). */
  blocksSkills?: boolean;
  /** Heals and shields on the carrier are multiplied by this (grievous wounds: 0.5). */
  healingTaken?: number;
  /** Crowd control (stun, silence...): a recycled cast does not apply it. */
  crowdControl?: boolean;
  /** Enemies cannot pick the carrier as a single target, nor hit it with a basic attack (Stealth); all-enemy skills still hit. */
  untargetable?: boolean;
  /** The carrier's allies cannot heal or shield it (Isolation); its own heals and shields still work. */
  blocksAllyHelp?: boolean;
  /** The carrier cannot make basic attacks (root); skills still work. */
  blocksAttacks?: boolean;
  /** The carrier cannot change lanes, including swaps, pulls and jumps. */
  blocksMovement?: boolean;
  /** Enemies' single-target skills and basic attacks must pick the carrier while it is targetable (taunt). */
  taunts?: boolean;
  /** The carrier's basic attacks must hit the unit that applied this status while it is alive and targetable (taunted by it). */
  drawsAttacksToSource?: boolean;
  /** Damage never takes the carrier below 1 HP (undying). */
  cannotDie?: boolean;
  /** No harmful status can be applied to the carrier (stone form). */
  blocksStatuses?: boolean;
  /** A debuff (hiệu ứng xấu): cleanses remove it, Kaszhra's passive reads it. Every status should say true or false. */
  harmful?: boolean;
  /**
   * One instance per source: `applyStatus` keeps a separate entry for each `sourceUid` (Rinka's and Mirri's Charms on one prey)
   * instead of refreshing the one entry of that id. The hooks still run once per carrier, not once per entry.
   */
  perSource?: boolean;
  /** Called whenever an entry of this status leaves the carrier: expiry, death, a cleanse or any `removeStatus`. */
  onRemove?: (world: World, carrier: Unit, status: Status) => void;
};

/**
 * An action a hero offers besides its cards (Cinderclaw picks a Shell). The engine checks the common conditions (the side's own
 * turn, the action's step, no open chain, the unit alive and free to act); `run` checks its own and throws a RuleError to refuse.
 * `step` is the turn step it belongs to: "main" (default, "trong Main Phase của bạn": Cinderclaw's Shell, Malus's Apple; taken
 * from the Standby it ends the Standby) or "standby" ("trong Standby Phase của bạn": Pyrra's gun; while such an action is
 * possible the side's Standby waits for a Main-Phase move or `endStandby`).
 */
export type HeroAction = {
  id: string;
  name: string;
  step?: "standby" | "main";
  /**
   * Every argument list `run` would accept right now (for the bot and the client's pickers), e.g. Pyrra's [["rattler"], ["cannon"]].
   * Empty when the action has no valid use now. Optional: an action without it takes no arguments.
   */
  options?: (world: World, unit: Unit) => string[][];
  run: (world: World, unit: Unit, args: string[]) => void;
};

/** What a trigger link's `resolve` receives (see `TriggerDef`). */
export type TriggerContext = {
  world: World;
  /** The unit whose effect it is (a passive's hero, a status's carrier, an item's wearer, a token). */
  carrier: Unit;
  /** The targets chosen when it triggered, re-checked now (alive; a redirect or a partial dodge already applied). */
  targets: Unit[];
  /** The link itself (its `answers`, its `mod`). */
  link: ChainLink;
  /** Deals damage from the carrier, scaled by an answer's `damageScale`, tagged `TriggerDef.skillId`. Returns the HP lost. */
  deal: (target: Unit, amount: number, type: DamageType) => number;
  /** Applies a status from the carrier, tagged `TriggerDef.skillId`. */
  status: (target: Unit, id: string, turns: number) => void;
  log: (text: string) => void;
};

/**
 * A triggered effect that goes on the chain (Yu-Gi-Oh style): content calls `activateTrigger(world, carrier, id, targets)` from
 * a hook (a Standby trigger aimed at an enemy), the targets are chosen then, the opponent gets priority and may answer with a
 * Quick card, and `resolve` runs when the link resolves (negated, dodged or redirected like any link; it fizzles when the carrier
 * is gone). Effects that choose no target resolve in the hook itself, off the chain.
 */
export type TriggerDef = {
  id: string;
  name: string;
  /** The skill or item id its damage and statuses are tagged with (the client shows that icon); absent = none. */
  skillId?: string;
  resolve: (ctx: TriggerContext) => void;
};

/** A playable hero as content: stats, passive hooks and its three skill modules. */
export type HeroDef = {
  id: string;
  name: string;
  role: Role;
  damageType: Exclude<DamageType, "true">;
  stats: Stats;
  passive?: UnitHooks;
  actions?: HeroAction[];
  /**
   * Replaces the hero's Draw Phase `skill` choice (Cinderclaw's Scrap Shell, owner 2026-12-05): when `options` lists anything,
   * `chooseDraw({ kind: "skill", heroId, pick })` calls `take` with the chosen option (absent `pick` = the first option) in place
   * of rolling a new skill card; the side still gets the usual lasting basic-attack card. An empty list falls back to the
   * normal roll. `options` are ids the bot and the client offer as `pick`, best first (the bot takes the first).
   */
  drawPick?: {
    options: (world: World, unit: Unit) => string[];
    take: (world: World, unit: Unit, pick: string) => void;
  };
  /**
   * The multiplier of every amount a `recycled` cast by this hero deals, heals or shields, read when the cast resolves
   * (it multiplies the link's `amp`). Cinderclaw's Shell: 1 + p2 × Scrap (owner, 2026-12-05). Absent = 1.
   */
  recycledPower?: (world: World, caster: Unit) => number;
  /**
   * Only the value 0 is read (through `cardSlots`): a slot set to 0 never comes as a card: no Draw-Phase skill card, no mage
   * temporary card, no support card, no item's free card (Aurelle's R is a cardless hero action, the Sunbeam button). Skill
   * cards are no longer put in the deck (owner, 2026-12-02), so other counts mean nothing.
   */
  deckCopies?: Partial<Record<"Q" | "E" | "R", number>>;
  /** The hero never crits: its hits roll no crit whatever its crit chance (Krillmaw turns crit into Hunger). */
  noCrit?: boolean;
  skills: { Q: SkillModule; E: SkillModule; R: SkillModule };
};

/** An item as content: the stats it adds and optional hooks on its wearer. */
export type ItemDef = UnitHooks & {
  id: string;
  name: string;
  stats: Partial<Stats>;
  /** A component can be handed out as a reward card and combined; a finished item cannot. */
  component?: boolean;
  /** A finished item: the two component ids that combine into it (`combineItems`, no gold). */
  recipe?: [string, string];
  /** The wearer's basic attack may hit any targetable enemy, like a marksman (Taunt still applies). */
  anyTarget?: boolean;
};

/** A bundle of content loaded into a host. */
/**
 * A counter shown to the players: a unit stack the client draws as the icon of `heroId`'s `slot` with the count. Stacks
 * not declared as marks are a plugin's own bookkeeping and stay hidden. The engine never reads marks.
 */
/** `plain`: the icon alone, no number (owner 2026-12-05 "icon first, a number only when it is really needed"); the amount goes in the tooltip. */
export type MarkDef = { key: string; heroId: string; slot: "P" | "Q" | "E" | "R"; name: string; plain?: boolean };

export type Plugin = {
  id: string;
  heroes?: HeroDef[];
  skills?: SkillModule[];
  statuses?: StatusDef[];
  items?: ItemDef[];
  spells?: SpellDef[];
  marks?: MarkDef[];
  triggers?: TriggerDef[];
};

/** The registry a game runs on. The engine reads content only through it. */
export type PluginHost = {
  plugins: string[];
  heroes: Map<string, HeroDef>;
  skills: Map<string, SkillModule>;
  statuses: Map<string, StatusDef>;
  items: Map<string, ItemDef>;
  spells: Map<string, SpellDef>;
  /** Player-facing counters by stack key (see `MarkDef`). */
  marks: Map<string, MarkDef>;
  /** Triggered effects that go on the chain (see `TriggerDef`). */
  triggers: Map<string, TriggerDef>;
};

/** An empty host. */
export const createHost = (): PluginHost => ({
  plugins: [],
  heroes: new Map(),
  skills: new Map(),
  statuses: new Map(),
  items: new Map(),
  spells: new Map(),
  marks: new Map(),
  triggers: new Map(),
});

const put = <T extends { id: string }>(map: Map<string, T>, value: T, kind: string): void => {
  if (map.has(value.id)) throw new Error(`duplicate ${kind} id ${value.id}`);
  map.set(value.id, value);
};

/** Loads a plugin into a host; every id must be new, so two plugins never silently override each other. */
export const loadPlugin = (host: PluginHost, plugin: Plugin): PluginHost => {
  if (host.plugins.includes(plugin.id)) throw new Error(`plugin ${plugin.id} already loaded`);
  for (const hero of plugin.heroes ?? []) {
    put(host.heroes, hero, "hero");
    for (const skill of Object.values(hero.skills)) put(host.skills, skill, "skill");
  }
  for (const skill of plugin.skills ?? []) put(host.skills, skill, "skill");
  for (const status of plugin.statuses ?? []) put(host.statuses, status, "status");
  for (const item of plugin.items ?? []) put(host.items, item, "item");
  for (const spell of plugin.spells ?? []) put(host.spells, spell, "spell");
  for (const mark of plugin.marks ?? []) host.marks.set(mark.key, mark);
  for (const trigger of plugin.triggers ?? []) put(host.triggers, trigger, "trigger");
  host.plugins.push(plugin.id);
  return host;
};

/**
 * Loads a plugin from source text: the code runs as a function body that receives `api` and must `return` a Plugin.
 * Server side only, for trusted content (it is plain JavaScript, not a sandbox).
 */
export const loadPluginSource = (host: PluginHost, source: string, api: Record<string, unknown>): PluginHost => {
  const factory = new Function("api", `"use strict";\n${source}`) as (api: Record<string, unknown>) => Plugin;
  return loadPlugin(host, factory(api));
};

const need = <T>(map: Map<string, T>, id: string, kind: string): T => {
  const value = map.get(id);
  if (!value) throw new Error(`unknown ${kind} ${id}`);
  return value;
};

/** The spell with this id; an unknown id throws. */
export const getSpell = (host: PluginHost, id: string): SpellDef => need(host.spells, id, "spell");

/** The hero with this id; an unknown id throws so a typo fails loudly. */
export const getHero = (host: PluginHost, id: string): HeroDef => need(host.heroes, id, "hero");
/** The skill module with this id. */
export const getSkill = (host: PluginHost, id: string): SkillModule => need(host.skills, id, "skill");
/** The trigger with this id. */
export const getTrigger = (host: PluginHost, id: string): TriggerDef => need(host.triggers, id, "trigger");
/** The status definition with this id. */
export const getStatus = (host: PluginHost, id: string): StatusDef => need(host.statuses, id, "status");

/** The hero a skill belongs to: the hero whose kit lists it. */
export const heroOfSkill = (host: PluginHost, skillId: string): string | null => {
  for (const hero of host.heroes.values()) if (Object.values(hero.skills).some((s) => s.id === skillId)) return hero.id;
  return null;
};
