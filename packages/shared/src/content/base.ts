import type { Plugin } from "../engine/host.ts";

/**
 * The shared statuses of the rules (LUAT_THE_BAI V2): content like everything else, so the engine only reads their flags.
 */
export const basePlugin: Plugin = {
  id: "base",
  statuses: [
    { id: "stun", name: "Choáng", blocksActions: true, crowdControl: true },
    { id: "silence", name: "Câm Lặng", blocksSkills: true, crowdControl: true },
    { id: "grievous", name: "Vết Thương Sâu", healingTaken: 0.5 },
  ],
};
