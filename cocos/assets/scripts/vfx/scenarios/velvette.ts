// Velvette's kit v2 (docs/heroes/velvette.md, 02/12) through the real engine. Imported by variants/velvette-vc.ts so the shared
// scenarios/all.ts stays untouched. P Turn the Tables has no engine event of its own (the redirect is a dice roll inside the
// enemy's basic attack), so the recorder plays it as the direct key `velvette_p` (gallery playDirect). The opposite enemy
// (Valbrand, a fighter) hits lane 2 so E's Quick window opens; Q and R force the enemy basics (their own hits are the engine's).
import { defineScenarios } from "../scenarios";
import type { ScenarioSetupApi } from "../sim";

const A = ["aurelle", "seluna", "velvette", "rinka", "lirien"];
const B = ["pyrra", "zephyra", "valbrand", "krillmaw", "mirri"];
const hit = { side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } } as const;
/** Gives the enemy a hand of basic attacks for Q to force. */
const hand = ({ world }: ScenarioSetupApi): void => {
  for (const cid of ["vfx-v1", "vfx-v2", "vfx-v3"]) world.state.players.B.hand.push({ cid, kind: "attack" });
};

defineScenarios("velvette", [
  { name: "Velvette Basic Coin", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "velvette", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Velvette Q Change of Fortune", slot: "q", board: { A, B }, setup: hand, chains: [[{ side: "A", hero: "velvette", key: "Q" }]] },
  { name: "Velvette E Redirect", slot: "e", board: { A, B }, chains: [[hit, { side: "A", hero: "velvette", key: "E" }]] },
  { name: "Velvette R Last Call", slot: "r", board: { A, B }, chains: [[{ side: "A", hero: "velvette", key: "R" }]] },
]);

// Mockup lineup and every-corner boards for the new shots (look.md "Every lane, every corner"). A is the bottom row, Velvette
// stands in lane 2 on the mockup board, lane 0 on L and lane 4 on Rr.
const M = { A: ["aurelle", "seluna", "velvette", "rinka", "lirien"], B: ["pyrra", "zephyra", "valbrand", "krillmaw", "mirri"] };
const L = { A: ["velvette", "aurelle", "seluna", "rinka", "lirien"], B: M.B };
const Rr = { A: ["aurelle", "seluna", "rinka", "lirien", "velvette"], B: M.B };

/** Fixes the dice: P's 15% roll and every random pick (forced attacker, redirect target) replay the same on each run. */
const seeded = (seed: number) => ({ world }: ScenarioSetupApi): void => {
  world.state.rngSeed = seed;
};
/** Q forces N = 1 + 0.001 * AP cards: AP 1000 is exactly 2 of the 3 attack cards in the enemy hand (no fraction roll). */
const handAp = (seed: number) => (api: ScenarioSetupApi): void => {
  hand(api);
  api.unit("A", "velvette").base.ap = 1000;
  api.world.state.rngSeed = seed;
};
/** Rapid Firecannon (dai_bac, anyTarget) lets a basic pick any enemy like a marksman: support Velvette and Mirri otherwise only hit their opposite lane. */
const cannon = (side: "A" | "B", hero: string) => ({ unit }: ScenarioSetupApi): void => {
  unit(side, hero).items = ["dai_bac"];
};
const velQ = { side: "A", hero: "velvette", key: "Q" } as const;
const velR = { side: "A", hero: "velvette", key: "R" } as const;
const velE = (lane: number) => ({ side: "A", hero: "velvette", key: "E", target: { side: "A", lane } }) as const;
const foe = (hero: string, lane: number) => ({ side: "B", hero, key: "basic", target: { side: "A", lane } }) as const;

defineScenarios("velvette", [
  { name: "vv mockup basic", slot: "basic", board: M, setup: cannon("A", "velvette"), chains: [[{ side: "A", hero: "velvette", key: "basic", target: { side: "B", lane: 3 } }]] },
  // P: seed 39 makes Zephyra's (B lane 1) basic at Seluna (A lane 1) bend onto Mirri (B lane 4), the far end of her row
  { name: "vv mockup P", slot: "p", board: M, setup: seeded(39), chains: [[foe("zephyra", 1)]] },
  { name: "vv mockup Q", slot: "q", board: M, setup: handAp(1), chains: [[velQ]] },
  { name: "vv mockup E", slot: "e", board: M, setup: seeded(1), chains: [[foe("pyrra", 3), velE(3)]] },
  { name: "vv mockup R", slot: "r", board: M, setup: seeded(1), chains: [[velR]] },

  { name: "vv corner basic left", slot: "basic", board: L, setup: cannon("A", "velvette"), chains: [[{ side: "A", hero: "velvette", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "vv corner basic right", slot: "basic", board: Rr, setup: cannon("A", "velvette"), chains: [[{ side: "A", hero: "velvette", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "vv corner E left", slot: "e", board: L, setup: seeded(1), chains: [[foe("pyrra", 4), velE(4)]] },
  { name: "vv corner E right", slot: "e", board: Rr, setup: (api) => { cannon("B", "mirri")(api); seeded(1)(api); }, chains: [[foe("mirri", 0), velE(0)]] },
  { name: "vv corner Q left", slot: "q", board: L, setup: handAp(1), chains: [[velQ]] },
  { name: "vv corner Q right", slot: "q", board: Rr, setup: handAp(1), chains: [[velQ]] },
  { name: "vv corner R left", slot: "r", board: L, setup: seeded(1), chains: [[velR]] },
  { name: "vv corner R right", slot: "r", board: Rr, setup: seeded(1), chains: [[velR]] },
  // P corners: seed 39 bends Pyrra (B lane 0) onto Mirri (B lane 4); seed 7 bends Mirri (B lane 4) onto Pyrra (B lane 0)
  { name: "vv corner P left", slot: "p", board: L, setup: seeded(39), chains: [[foe("pyrra", 1)]] },
  { name: "vv corner P right", slot: "p", board: Rr, setup: seeded(7), chains: [[foe("mirri", 1)]] },

  // Targets follow the unit: Velvette's basic is locked on Malus (B lane 1), Ravessa (B lane 2) answers with Buoc Bong and swaps
  // with him, so the basic must land on MALUS in lane 2. Velvette's own basic is not hit by her P; the seed keeps P quiet anyway.
  { name: "vv follow basic, Malus moves first", slot: "basic", board: { A: ["aurelle", "velvette", "seluna", "rinka", "lirien"], B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] }, setup: seeded(1),
    chains: [[{ side: "A", hero: "velvette", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
]);
