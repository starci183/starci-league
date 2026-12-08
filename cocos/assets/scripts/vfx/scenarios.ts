// Test scenarios of the VFX gallery (owner 2026-12-02): several engine set-ups per skill, run through the REAL engine
// (sim.ts simulateScenario). A scenario arranges the board (units, statuses, stacks), then plays cards chain by chain; a chain
// is built for real (each side may stack its own links), the gallery shows every link going on the chain with the shared
// chain ring, then resolves them last link first with each link's own effect, the triggered effects (reactions) and the
// status marks. Each hero adds its own file in vfx/scenarios/<hero>.ts and one import line in vfx/scenarios/all.ts.
import type { ScenarioDef } from "./sim";

export type { ScenarioDef, ScenarioPlay } from "./sim";

const SCENARIOS = new Map<string, ScenarioDef[]>();

/** Registers the scenarios of one hero (gallery order). */
export const defineScenarios = (hero: string, list: ScenarioDef[]): void => {
  SCENARIOS.set(hero, [...(SCENARIOS.get(hero) ?? []), ...list]);
};


export const scenariosOf = (hero: string): ScenarioDef[] => SCENARIOS.get(hero) ?? [];
export { defineReactions, reactionKey } from "./reactions";
