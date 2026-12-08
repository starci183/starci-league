// Scenarios of Clasp (stolen-card kit): basic, P Spare Parts, Q Magnet Grab, E Overload Clamp, R Static Burst (vfx/scenarios.ts).
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "clasp", "ravessa", "lirien"];
const B = ["pyrra", "zephyra", "krillmaw", "valbrand", "mirri"];
/** Q steals from the foe hand: give side B a skill card and an attack card. */
const foeHand = (api: Parameters<NonNullable<Parameters<typeof defineScenarios>[1][number]["setup"]>>[0]): void => {
  api.world.state.players.B.hand = [{ cid: "fh1", kind: "attack" }, { cid: "fh2", kind: "attack" }, { cid: "fh3", kind: "attack" }, { cid: "fh4", kind: "attack" }];
};

defineScenarios("clasp", [
  {
    name: "Đánh thường · kẹp nam châm",
    slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "clasp", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · cướp một lá, thêm Phụ Tùng",
    setup: foeHand,
    slot: "p", board: { A, B },
    chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · cướp lá và gây sát thương",
    setup: foeHand,
    slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "E · Quick bắt chiêu giữa Chuỗi",
    slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "krillmaw", key: "Q", target: { side: "A", lane: 0 } },
      { side: "A", hero: "clasp", key: "E" },
    ]],
  },
  {
    name: "R · Xả Tĩnh Điện cả bàn",
    setup: foeHand,
    slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "clasp", key: "R" }]],
  },
]);

// Mockup framing (art/clasp/vfx/mockup): the same ten heroes as board.png, so a hit frame lines up with fx-<skill>.png.
const mock = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
defineScenarios("clasp", [
  { name: "mockup · basic", slot: "basic", board: mock, chains: [[{ side: "A", hero: "clasp", key: "basic", target: { side: "B", lane: 3 } }]] },
  // P is played as the key clasp_p on this board (Clasp stands in lane 2, where the gallery plays direct keys)
  { name: "mockup · P-board", slot: "p", board: { A: ["aurelle", "borvik", "clasp", "cinderclaw", "kaszhra"], B: mock.B }, chains: [] },
  { name: "mockup · P", setup: foeHand, slot: "p", board: mock, chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 3 } }]] },
  { name: "mockup · Q", setup: foeHand, slot: "q", board: mock, chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 3 } }]] },
  { name: "mockup · E", slot: "e", board: mock, chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 3 } }, { side: "A", hero: "clasp", key: "E" }]] },
  // corner lanes: Clasp stands in lane 1 / lane 5 so the foe opposite him is Krillmaw / Mordrek
  { name: "mockup · E-lane1", slot: "e", board: { A: ["clasp", "borvik", "cinderclaw", "aurelle", "kaszhra"], B: mock.B }, chains: [[{ side: "B", hero: "krillmaw", key: "Q", target: { side: "A", lane: 0 } }, { side: "A", hero: "clasp", key: "E" }]] },
  { name: "mockup · E-lane5", slot: "e", board: { A: ["aurelle", "borvik", "cinderclaw", "kaszhra", "clasp"], B: mock.B }, chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 4 } }, { side: "A", hero: "clasp", key: "E" }]] },
  { name: "mockup · R", setup: foeHand, slot: "r", board: mock, chains: [[{ side: "A", hero: "clasp", key: "R" }]] },
  // corner lanes for the hit pieces: Clasp in lane 1 / lane 5 hitting the foe opposite (basic) or the corner foe (Q steals a card too)
  { name: "mockup · Q-lane1", setup: foeHand, slot: "q", board: { A: ["clasp", "borvik", "cinderclaw", "aurelle", "kaszhra"], B: mock.B }, chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "mockup · Q-lane5", setup: foeHand, slot: "q", board: { A: ["aurelle", "borvik", "cinderclaw", "kaszhra", "clasp"], B: mock.B }, chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 4 } }]] },
  { name: "mockup · basic-lane1", slot: "basic", board: { A: ["clasp", "borvik", "cinderclaw", "aurelle", "kaszhra"], B: mock.B }, chains: [[{ side: "A", hero: "clasp", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "mockup · basic-lane5", slot: "basic", board: { A: ["aurelle", "borvik", "cinderclaw", "kaszhra", "clasp"], B: mock.B }, chains: [[{ side: "A", hero: "clasp", key: "basic", target: { side: "B", lane: 4 } }]] },
  // Targets follow the UNIT (owner 2026-12-04): Clasp's Q is locked on Malus (B lane 1); the ENEMY Ravessa (B lane 2) answers with
  // Buoc Bong (a plain move, no redirect) and trades lanes with Malus first, so the magnet must bite Malus in his NEW lane (lane 2).
  // Same shape as Borvik's "borvik follow · basic, Malus moves first"; verified headless via simulateScenario (art/clasp/vfx/_work/sim.ts).
  { name: "mockup · Q-swap", setup: foeHand, slot: "q", board: { A: mock.A, B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] }, chains: [[{ side: "A", hero: "clasp", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
]);
