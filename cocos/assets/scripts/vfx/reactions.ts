// Reactions (docs/VFX.md section 12): what a unit's OWN rules do inside another unit's link (a passive eating a crowd control,
// a shield bursting on its breaker, a tree bouncing a status) is not part of that link's effect. The match screen and the
// gallery split those hits off and play them after the link: with the key mapped here from the engine skill id they carry,
// else as the acting unit's passive `<hero>_p`.
const REACTIONS = new Map<string, string>();

/** Maps engine skill ids to VFX keys, e.g. { "malus.e": "malus_wardbreak", "malus.r": "malus_bounce" }. */
export const defineReactions = (map: Record<string, string>): void => {
  for (const [skillId, key] of Object.entries(map)) REACTIONS.set(skillId, key);
};

export const reactionKey = (skillId: string | null | undefined): string | undefined => (skillId ? REACTIONS.get(skillId) : undefined);

/** Stack gains with no hit of their own (Aurelle's Lumen AP from team mana, Krillmaw's Hunger): engine stack id -> VFX key.
 * The match screen plays the key on the unit whose stack grew during a change, once per change, after its links. */
const STACK_REACTIONS = new Map<string, string>();

export const defineStackReactions = (map: Record<string, string>): void => {
  for (const [stackId, key] of Object.entries(map)) STACK_REACTIONS.set(stackId, key);
};

export const stackReactions = (): ReadonlyMap<string, string> => STACK_REACTIONS;

/** Statuses gained with or without a hit (Rinka's Hồ Ly Lướt charge): engine status id -> VFX key, played once on the unit that gained it. */
const STATUS_REACTIONS = new Map<string, string>();

export const defineStatusReactions = (map: Record<string, string>): void => {
  for (const [statusId, key] of Object.entries(map)) STATUS_REACTIONS.set(statusId, key);
};

export const statusReactions = (): ReadonlyMap<string, string> => STATUS_REACTIONS;
