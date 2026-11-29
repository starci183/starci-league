import type { Plugin } from "../engine/host.ts";

/** Rã Giáp: the carrier's armor counts this much less against physical hits. */
export const ARMOR_SHRED = 0.3;

/**
 * The shared statuses of the rules (LUAT_THE_BAI V2): content like everything else, so the engine only reads their flags.
 */
export const basePlugin: Plugin = {
  id: "base",
  statuses: [
    { id: "stun", name: "Choáng", blocksActions: true, crowdControl: true },
    { id: "silence", name: "Câm Lặng", blocksSkills: true, crowdControl: true },
    { id: "grievous", name: "Vết Thương Sâu", healingTaken: 0.5 },
    {
      id: "shred",
      name: "Rã Giáp",
      // Mitigation reads base armor, so the hit is scaled up as if the armor were ARMOR_SHRED lower.
      beforeHitTaken: (_world, carrier, hit) => {
        if (hit.type !== "physical") return;
        const armor = Math.max(0, carrier.base.armor);
        hit.amount *= (100 + armor) / (100 + armor * (1 - ARMOR_SHRED));
      },
    },
  ],
};
