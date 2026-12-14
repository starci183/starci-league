import { pass } from "../src/engine/game.ts";
import type { World } from "../src/engine/host.ts";

/** Fixtures unrelated to fighter openings pass priority on those links only. */
export function passOpening(world: World): void {
  const { state } = world;
  if (state.step !== "standby" || !state.chain.length || !state.chain.every(l => l.attack?.cardless)) return;
  while (state.priority && state.chain.length) pass(world, state.priority);
}
