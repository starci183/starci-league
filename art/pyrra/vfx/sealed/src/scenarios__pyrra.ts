// Scenarios of Pyrra (kit docs/heroes/pyrra.md): the gun is the stack "pyrra.gun" (0 Rattler = Rattle Burst, 1 Drum Cannon = Drum Shell).
// Pyrra is a marksman: she may hit any enemy. Frenzy (P) grows when she hurts an enemy under half Health.
import { defineScenarios } from "../scenarios";
import type { ScenarioDef, ScenarioSetupApi, SimKey } from "../sim";

const A = ["aurelle", "seluna", "pyrra", "lirien", "rinka"];
const B = ["zephyra", "noctua", "valbrand", "krillmaw", "mirri"];
/**
 * A skill clip shows only that skill: Frenzy (P, the "pyrra.frenzy" stack reaction) grows only when Pyrra hurts an enemy that was under
 * half Health before the hit. Every non-P scenario puts all enemies at full Health and her Frenzy at 0, so no passive pulse plays in it.
 * Only the P scenarios (which lower Valbrand to 40) show the pulse, on its real trigger.
 */
const calm = ({ world, unit }: ScenarioSetupApi): void => {
  world.state.units.filter((u) => u.side === "B").forEach((u) => { u.hp = u.base.maxHp; });
  unit("A", "pyrra").stacks["pyrra.frenzy"] = 0;
};
const rattler = (api: ScenarioSetupApi): void => { calm(api); api.unit("A", "pyrra").stacks["pyrra.gun"] = 0; };
const cannon = (api: ScenarioSetupApi): void => { calm(api); api.unit("A", "pyrra").stacks["pyrra.gun"] = 1; };
/** The P scenarios: the gun without `calm`, then Valbrand is hurt below half so the pulse plays on its real trigger. */
const weak = (api: ScenarioSetupApi): void => { api.unit("A", "pyrra").stacks["pyrra.gun"] = 0; api.unit("B", "valbrand").hp = 40; };

defineScenarios("pyrra", [
  { name: "Đánh thường · Súng Ráp", slot: "basic", board: { A, B }, setup: rattler, chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Đánh thường · Pháo Trống", slot: "basic", board: { A, B }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 2 } }]] },
  {
    name: "P · Điên khi đánh kẻ yếu máu",
    slot: "p",
    board: { A, B },
    setup: weak,
    chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  { name: "Q · Rattle Burst", slot: "q", board: { A, B }, setup: rattler, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 2 } }]] },
  { name: "Q · Drum Shell nổ lan", slot: "q", board: { A, B }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 2 } }]] },
  {
    name: "E · Double Barrel phản đòn",
    slot: "e",
    board: { A, B },
    setup: calm,
    chains: [[{ side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "pyrra", key: "E" }]],
  },
  { name: "R · Grand Finale Súng Ráp", slot: "r", board: { A, B }, setup: rattler, chains: [[{ side: "A", hero: "pyrra", key: "R", target: { side: "B", lane: 2 } }]] },
  { name: "R · Grand Finale Pháo Trống", slot: "r", board: { A, B }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "R", target: { side: "B", lane: 2 } }]] },
]);

// Mockup framing (art/pyrra/vfx/mockup, lead 2026-12-04): B = the mockup's enemy row (Valbrand in lane 3 = the target), A = Pyrra in the middle.
// Corners: Pyrra in lane 1 hits lane 1, in lane 5 hits lane 5, and the longest diagonal lane 1 -> lane 5.
const MA = ["aurelle", "seluna", "pyrra", "lirien", "rinka"];
const MB = ["zephyra", "noctua", "valbrand", "krillmaw", "mirri"];
const mock = (name: string, slot: string, key: SimKey, setup: (api: ScenarioSetupApi) => void): ScenarioDef => ({
  name, slot, board: { A: MA, B: MB }, setup, chains: [[{ side: "A", hero: "pyrra", key, target: { side: "B", lane: 2 } }]],
});
const none = calm;

defineScenarios("pyrra", [
  mock("mockup · basic rattler", "basic", "basic", rattler),
  mock("mockup · basic cannon", "basic", "basic", cannon),
  mock("mockup · Q rattler", "q", "Q", rattler),
  mock("mockup · Q cannon", "q", "Q", cannon),
  { name: "mockup · E", slot: "e", board: { A: MA, B: MB }, setup: none, chains: [[{ side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "pyrra", key: "E" }]] },
  mock("mockup · R rattler", "r", "R", rattler),
  mock("mockup · R cannon", "r", "R", cannon),
  { name: "mockup · P", slot: "p", board: { A: MA, B: MB }, setup: weak, chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 2 } }]] },
]);

const C0 = ["pyrra", "seluna", "aurelle", "lirien", "rinka"];
const C4 = ["rinka", "lirien", "aurelle", "seluna", "pyrra"];
const corner = (label: string, slot: string, key: SimKey, setup: (api: ScenarioSetupApi) => void): void => {
  const one = (name: string, A: string[], lane: number): ScenarioDef => ({ name: `corner · ${label} ${name}`, slot, board: { A, B: MB }, setup, chains: [[{ side: "A" as const, hero: "pyrra", key, target: { side: "B" as const, lane } }]] });
  defineScenarios("pyrra", [one("left", C0, 0), one("right", C4, 4), one("diag", C0, 4)]);
};
corner("basic rattler", "basic", "basic", rattler);
corner("Q rattler", "q", "Q", rattler);
corner("Q cannon", "q", "Q", cannon);
corner("R cannon", "r", "R", cannon);

// E at the corners: the shooter stands in the lane across (left, right) or in the far corner (diag), Pyrra answers from lane 1 / lane 5
const cornerE = (name: string, A: string[], B: string[], lane: number, shooter = "valbrand"): void =>
  defineScenarios("pyrra", [{ name: `corner · E ${name}`, slot: "e", board: { A, B }, setup: none, chains: [[{ side: "B", hero: shooter, key: "basic", target: { side: "A", lane } }, { side: "A", hero: "pyrra", key: "E" }]] }]);
cornerE("left", C0, ["valbrand", "noctua", "zephyra", "krillmaw", "mirri"], 0);
cornerE("right", C4, ["mirri", "krillmaw", "zephyra", "noctua", "valbrand"], 4);
// the far corner needs a marksman shooter (the enemy Pyrra): melee and most ranged heroes only hit the lane in front of them
cornerE("diag", C0, ["mirri", "krillmaw", "valbrand", "zephyra", "pyrra"], 0, "pyrra");

// The target moves first: Pyrra's basic is locked on Malus (B lane 2); the enemy Ravessa (lane 3) answers with Buoc Bong and swaps with him,
// so Malus stands in lane 3 when the shot resolves and it must land on his NEW card. (Sylvaren's Leafstep is a redirect: no proof.)
defineScenarios("pyrra", [
  {
    name: "swap · target swaps first",
    slot: "basic",
    board: { A: MA, B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] },
    setup: rattler,
    chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]],
  },
]);

// Splash proofs (engine checked headless): Drum Cannon hits the unit in lane 3 and bursts onto the others (basic: "pyrra.splash" hops
// in the same link; Q and R: one hop per enemy). From the left corner the arcs cross most of the board.
defineScenarios("pyrra", [
  { name: "splash · basic cannon", slot: "basic", board: { A: C0, B: MB }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "basic", target: { side: "B", lane: 3 } }]] },
  { name: "splash · Q cannon", slot: "q", board: { A: C0, B: MB }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 3 } }]] },
  { name: "splash · R cannon", slot: "r", board: { A: C0, B: MB }, setup: cannon, chains: [[{ side: "A", hero: "pyrra", key: "R", target: { side: "B", lane: 3 } }]] },
]);
