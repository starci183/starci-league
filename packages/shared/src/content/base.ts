import { log, removeStatus } from "../engine/combat.ts";
import type { Plugin } from "../engine/host.ts";

/** Rã Giáp: the carrier's armor counts this much less against physical hits. */
export const ARMOR_SHRED = 0.3;

/** Status id of Mù: the carrier's next basic attack misses (every hit of it), then Mù ends. */
export const BLIND = "blind";

/**
 * The shared statuses of the rules (LUAT_THE_BAI V2): content like everything else, so the engine only reads their flags.
 */
export const basePlugin: Plugin = {
  id: "base",
  statuses: [
    { id: "stun", name: "Choáng", blocksActions: true, crowdControl: true, harmful: true },
    { id: "silence", name: "Câm Lặng", blocksSkills: true, crowdControl: true, harmful: true },
    { id: "grievous", name: "Vết Thương Sâu", healingTaken: 0.5, harmful: true },
    {
      id: BLIND,
      name: "Mù",
      crowdControl: true,
      harmful: true,
      // A basic hit carries no skill id: every hit of the carrier's basic attack on an enemy misses.
      beforeHitDealt: (world, carrier, hit) => {
        if (hit.skillId !== null || hit.target.side === carrier.side || hit.cancelled) return;
        hit.cancelled = true;
        // A miss, not a conversion: the engine sends `missed` (Noctua's Owl Eyes counters and may give an E card on it).
        hit.missed = true;
        log(world, `${carrier.heroId} bị Mù, đánh trượt`);
      },
      // The attack is over (all its hits missed): Mù ends.
      onEvent: (world, carrier, event) => {
        if (event.type === "basicAttack" && event.attacker === carrier) removeStatus(world, carrier, BLIND);
      },
    },
    {
      id: "shred",
      name: "Rã Giáp",
      harmful: true,
      // Mitigation reads base armor, so the hit is scaled up as if the armor were ARMOR_SHRED lower.
      beforeHitTaken: (_world, carrier, hit) => {
        if (hit.type !== "physical") return;
        const armor = Math.max(0, carrier.base.armor);
        hit.amount *= (100 + armor) / (100 + armor * (1 - ARMOR_SHRED));
      },
    },
  ],
};
