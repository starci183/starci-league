// Kaszhra's kit through the real engine. Imported by variants/kaszhra-vc.ts so the shared scenarios/all.ts stays untouched.
// P (Isolated Prey) starts in her Standby Phase, which a chain scenario cannot play: record it as key `p`.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "seluna", "kaszhra", "rinka", "lirien"];
const B = ["pyrra", "zephyra", "ravessa", "valbrand", "mirri"];
const prey = { side: "B", lane: 2 } as const;

defineScenarios("kaszhra", [
  { name: "Đánh thường · nhát chém lá", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "kaszhra", key: "basic", target: prey }]] },
  { name: "Q · Leaf Reap chém kẻ đối diện", slot: "q", board: { A, B }, chains: [[{ side: "A", hero: "kaszhra", key: "Q" }]] },
  { name: "E · Pounce lên một địch", slot: "e", board: { A, B }, chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 3 } }]] },
  {
    name: "R · Leaf Veil né đòn nhắm mình",
    slot: "r", board: { A, B },
    chains: [[{ side: "B", hero: "ravessa", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "kaszhra", key: "R" }]],
  },
]);

// Mockup framing (art/kaszhra/vfx/mockup): the same ten heroes as board.png (P is recorded as the key `p`).
const mock = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
defineScenarios("kaszhra", [
  { name: "mockup · basic", slot: "basic", board: mock, chains: [[{ side: "A", hero: "kaszhra", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "mockup · Q", slot: "q", board: mock, chains: [[{ side: "A", hero: "kaszhra", key: "Q" }]] },
  { name: "mockup · E", slot: "e", board: mock, chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 2 } }]] },
  { name: "mockup · R", slot: "r", board: mock, chains: [[{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "kaszhra", key: "R" }]] },
]);

// Corners (look.md "Every lane, every corner"): Kaszhra in lane 0 or lane 4 hits the enemy in the same / far lane.
const left = { A: ["kaszhra", "aurelle", "borvik", "cinderclaw", "clasp"], B: mock.B };
defineScenarios("kaszhra", [
  { name: "corner · basic left", slot: "basic", board: left, chains: [[{ side: "A", hero: "kaszhra", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "corner · basic right", slot: "basic", board: mock, chains: [[{ side: "A", hero: "kaszhra", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "corner · Q left", slot: "q", board: left, chains: [[{ side: "A", hero: "kaszhra", key: "Q" }]] },
  { name: "corner · Q right", slot: "q", board: mock, chains: [[{ side: "A", hero: "kaszhra", key: "Q" }]] },
  { name: "corner · E diag", slot: "e", board: left, chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 4 } }]] },
  { name: "corner · E left", slot: "e", board: left, chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 0 } }]] },
  {
    name: "corner · R left",
    slot: "r", board: { A: left.A, B: ["mordrek", "lirien", "malus", "mirri", "krillmaw"] },
    chains: [[{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "kaszhra", key: "R" }]],
  },
]);

// Targets follow the unit: Q locks the unit opposite Kaszhra at cast; side B answers in the same chain with Sylvaren's quick swap, which resolves first
// (later links resolve first), so Q lands on that ORIGINAL unit (Sylvaren, lane 2) in its NEW slot (lane 0).
const swapB = { A: ["aurelle", "seluna", "kaszhra", "clasp", "lirien"], B: ["pyrra", "zephyra", "sylvaren", "noctua", "mirri"] };
defineScenarios("kaszhra", [
  {
    name: "swap · Q",
    slot: "q", board: swapB,
    chains: [[{ side: "A", hero: "kaszhra", key: "Q" }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 0 } }]],
  },
  {
    // E is unit-targeted: Sylvaren (lane 2) answers with Leafstep to lane 0, so the X must land on Sylvaren's NEW slot
    name: "swap · E",
    slot: "e", board: swapB,
    chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 2 } }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 0 } }]],
  },
]);
