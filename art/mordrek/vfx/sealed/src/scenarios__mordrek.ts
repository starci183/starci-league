// Mordrek's gravedigger kit through the real engine (fighter: he only hits the card opposite him; E is Quick and answers an enemy
// basic attack aimed at him). Imported by variants/mordrek-vc.ts so the shared scenarios/all.ts stays untouched.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "mordrek", "clasp", "kaszhra"];
const B = ["krillmaw", "lirien", "malus", "mirri", "zephyra"];
const board = { A, B };
const prey = { side: "B", lane: 2 } as const;

defineScenarios("mordrek", [
  { name: "Đánh thường · nhát xẻng, đốt 1 lá", slot: "basic", board, chains: [[{ side: "A", hero: "mordrek", key: "basic", target: prey }]] },
  // P plays only as its own reaction after the link that gave Souls (mordrek.souls -> mordrek_p): the basic, then the burn and the soul.
  { name: "P · Grave Toll: đánh thường, đốt 1 lá, Hồn về Mordrek", slot: "p", board, chains: [[{ side: "A", hero: "mordrek", key: "basic", target: prey }]] },
  { name: "Q · Shovel Strike: chém, đốt 3 lá, hồi máu", slot: "q", board, setup: ({ unit }) => { unit("A", "mordrek").hp = 300; }, chains: [[{ side: "A", hero: "mordrek", key: "Q" }]] },
  {
    name: "E · Bury: đáp đòn đánh, Rã Giáp và Khiên",
    slot: "e", board,
    chains: [[{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "mordrek", key: "E" }]],
  },
  { name: "R · Last Rites: đốt 5 lá rồi chém chuẩn", slot: "r", board, setup: ({ unit }) => { unit("A", "mordrek").stacks["mordrek.souls"] = 30; }, chains: [[{ side: "A", hero: "mordrek", key: "R" }]] },
  { name: "Q · góc trái (làn 1)", slot: "q", board: { A: ["mordrek", "borvik", "aurelle", "clasp", "kaszhra"], B }, chains: [[{ side: "A", hero: "mordrek", key: "Q" }]] },
  { name: "R · góc phải (làn 5)", slot: "r", board: { A: ["aurelle", "borvik", "kaszhra", "clasp", "mordrek"], B }, setup: ({ unit }) => { unit("A", "mordrek").stacks["mordrek.souls"] = 30; }, chains: [[{ side: "A", hero: "mordrek", key: "R" }]] },
  { name: "E · góc phải (làn 5)", slot: "e", board: { A: ["aurelle", "borvik", "kaszhra", "clasp", "mordrek"], B }, chains: [[{ side: "B", hero: "zephyra", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "mordrek", key: "E" }]] },
  // Target follows the unit (owner 2026-12-04): Sylvaren (opposite) answers Q with Leafstep, swaps with Mirri, and Mirri takes the
  // hit in Sylvaren's old slot; the shovel must land where the struck unit stands NOW.
  { name: "Q · mục tiêu đổi chỗ (Sylvaren lướt)", slot: "q", board: { A, B: ["krillmaw", "lirien", "sylvaren", "mirri", "zephyra"] }, chains: [[{ side: "A", hero: "mordrek", key: "Q" }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 3 } }]] },
  // Clean unit-vs-slot test: Mordrek casts Q on Malus (opposite, lane 3). Ravessa (enemy lane 1) answers with Bước Bóng aimed at
  // Mordrek: she swaps with the ally facing him, so MALUS moves to lane 1 and Ravessa takes lane 3. Q must still strike MALUS in
  // lane 1 (engine target lock), not Ravessa in the lane-3 slot it was cast at. No tanks on Mordrek's side: Borvik / Clasp pull
  // single-target skills onto themselves (v3 run: Borvik took Bước Bóng, Ravessa swapped with Lirien). Checked with sim.ts.
  { name: "Q · mục tiêu bị đổi chỗ (Ravessa đổi với Malus)", slot: "q", board: { A: ["aurelle", "pyrra", "mordrek", "seluna", "noctua"], B: ["ravessa", "lirien", "malus", "mirri", "zephyra"] }, chains: [[{ side: "A", hero: "mordrek", key: "Q" }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]] },
  // Shield break in the real match flow: Mordrek answers Malus's attack with E (strike, burn, a 52 soul shield), then Malus's Q
  // (88) empties it in the next chain: mordrek_shield_break plays on MORDREK's card right after that hit (match-fx hook).
  // Checked with sim.ts (Zephyra's basic went to Kaszhra, so E had nothing to answer).
  { name: "E · khiên hồn bị phá (Malus đánh vỡ)", slot: "e", board: { A: ["aurelle", "pyrra", "mordrek", "seluna", "noctua"], B }, chains: [[{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "mordrek", key: "E" }], [{ side: "B", hero: "malus", key: "Q", target: { side: "A", lane: 2 } }]] },
  // Shield absorb: 30 souls make a 130 shield; Malus's first basic (48) and second (44) only dent it: mordrek_shield_absorb
  // ripples on Mordrek (v5 with 0 souls: the first basic left 4, so the second broke it).
  { name: "E · khiên hồn đỡ đòn (Malus đánh không vỡ)", slot: "e", board: { A: ["aurelle", "pyrra", "mordrek", "seluna", "noctua"], B }, setup: ({ unit }) => { unit("A", "mordrek").stacks["mordrek.souls"] = 30; }, chains: [[{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "mordrek", key: "E" }], [{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }]] },
]);
