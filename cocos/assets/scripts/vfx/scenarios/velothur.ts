// Velothur's kit through the real engine (Q and E pick a foe; R and the basic need no more than the opposite foe).
// Imported by variants/velothur-vc.ts so the shared scenarios/all.ts stays untouched.
// The corner scenarios put him at lane 0 and lane 4 of side A (the lane of a hero = its place in the A list) so every effect is
// checked from a corner: root on his card centre, nothing off the board, far diagonals curve more.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "velothur", "clasp", "kaszhra"];
const B = ["krillmaw", "seluna", "lirien", "sangrath", "mordrek"];
const board = { A, B };
/** Velothur in the left corner (lane 0) and in the right corner (lane 4). */
const AL = ["velothur", "aurelle", "borvik", "clasp", "kaszhra"];
const AR = ["aurelle", "borvik", "clasp", "kaszhra", "velothur"];
const left = { A: AL, B };
const right = { A: AR, B };

defineScenarios("velothur", [
  { name: "Đánh thường · tia lửa nhỏ", slot: "basic", board, chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 2 } }]] },
  {
    name: "P · Unravel: đủ ba dấu thì nổ và lây", slot: "p", board,
    setup: ({ unit }) => { unit("B", "lirien").stacks["velothur.unravel"] = 2; unit("B", "mordrek").stacks["velothur.unravel"] = 2; unit("B", "seluna").stacks["velothur.unravel"] = 2; },
    chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  { name: "Q · Splitting Ray: tia chính tách nhánh", slot: "q", board, chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 2 } }]] },
  { name: "E · Abyss Rift: ba địch", slot: "e", board, chains: [[{ side: "A", hero: "velothur", key: "E", target: { side: "B", lane: 2 } }]] },
  { name: "R · Gaze of the Deep: mưa tia", slot: "r", board, chains: [[{ side: "A", hero: "velothur", key: "R" }]] },

  // ---- corners: Velothur at lane 0 (left) and lane 4 (right) ----
  { name: "Đánh thường · góc trái (ô 1) đánh địch ô 1", slot: "basic", board: left, chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "Đánh thường · góc phải (ô 5) đánh địch ô 5", slot: "basic", board: right, chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "Đánh thường · góc trái đánh chéo xa nhất (ô 5)", slot: "basic", board: left, chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "Đánh thường · góc phải đánh chéo xa nhất (ô 1)", slot: "basic", board: right, chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "Q · góc trái (ô 1) đánh địch ô 1", slot: "q", board: left, chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "Q · góc phải (ô 5) đánh địch ô 5", slot: "q", board: right, chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 4 } }]] },
  { name: "Q · góc trái đánh chéo xa nhất (ô 5)", slot: "q", board: left, chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 4 } }]] },
  { name: "Q · góc phải đánh chéo xa nhất (ô 1)", slot: "q", board: right, chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "E · góc trái, địch ở góc ô 1", slot: "e", board: left, chains: [[{ side: "A", hero: "velothur", key: "E", target: { side: "B", lane: 0 } }]] },
  { name: "E · góc phải, địch ở góc ô 5", slot: "e", board: right, chains: [[{ side: "A", hero: "velothur", key: "E", target: { side: "B", lane: 4 } }]] },
  { name: "R · góc trái: mưa tia từ tâm bàn", slot: "r", board: left, chains: [[{ side: "A", hero: "velothur", key: "R" }]] },
  { name: "R · góc phải: mưa tia từ tâm bàn", slot: "r", board: right, chains: [[{ side: "A", hero: "velothur", key: "R" }]] },

  // ---- targets follow the UNIT (owner 2026-12-04): the enemy Ravessa answers with Buoc Bong and swaps with the locked Malus,
  // so Malus stands in lane 2 when the hit resolves; the VFX must land on Malus there (position read at play time) ----
  { name: "velothur follow · basic, Malus moves first", slot: "basic", board: { A: ["aurelle", "velothur", "kaszhra", "clasp", "borvik"], B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "velothur", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
  { name: "velothur follow · Q, Malus moves first", slot: "q", board: { A, B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "velothur", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
]);
