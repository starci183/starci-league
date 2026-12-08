// Scenarios of Malus (v4 kit): P Táo Giải, Q Bùng Phấn, E Khiên Hoa, R Vườn Thiêng (vfx/scenarios.ts).
// Enemy crowd control is made certain for the preview: Zephyra's Q stun (X,Y chance by AP) gets AP 300.
import { defineScenarios } from "../scenarios";

// no Borvik on Malus's side: his taunt pulls enemy links onto himself (2026-12-05 re-check)
const A = ["aurelle", "rinka", "malus", "clasp", "lirien"];
const B = ["kaszhra", "zephyra", "noctua", "valbrand", "mirri"];
const APPLES = "malus.apples";
const sure = (api: Parameters<NonNullable<Parameters<typeof defineScenarios>[1][number]["setup"]>>[0], apples = 3): void => {
  api.unit("A", "malus").stacks[APPLES] = apples;
  api.unit("B", "zephyra").base.ap = 300;
};

defineScenarios("malus", [
  {
    name: "P · đồng minh bị Choáng : ăn Táo",
    slot: "p",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "B", hero: "valbrand", key: "Q" }]],
  },
  {
    name: "P · đồng minh bị Câm Lặng : ăn Táo",
    slot: "p",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "B", hero: "valbrand", key: "Q" }]],
  },
  {
    name: "P · khống chế thứ hai cùng lượt : không ăn",
    slot: "p",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "B", hero: "valbrand", key: "Q" }], [{ side: "B", hero: "valbrand", key: "Q" }]],
  },
  {
    // no Apple left: the stun stays, shown by the board's shared look (stars circling) and its icon
    name: "P · hết Táo: Choáng ở lại (hiệu ứng chung + icon)",
    slot: "p",
    board: { A, B },
    setup: (api) => sure(api, 0),
    chains: [[{ side: "B", hero: "valbrand", key: "Q" }]],
  },
  {
    name: "Q lên địch không có Phấn Hoa",
    slot: "q",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 1 } }]],
  },
  {
    // the whole story through the engine: Zephyra stuns an ally, the Apple eats it and sprinkles her with Phấn Hoa, then Q (Bùng Phấn)
    name: "Q lên địch có Phấn Hoa",
    slot: "q",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [
      [{ side: "B", hero: "valbrand", key: "Q" }],
      [{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 3 } }],
    ],
  },

  {
    name: "E · Khiên Hoa đỡ đòn và còn",
    slot: "e",
    board: { A, B },
    setup: (api) => {
      sure(api);
      // a light blow, under the Bloom's 80
      api.unit("B", "kaszhra").base.ad = 15;
    },
    chains: [[{ side: "B", hero: "kaszhra", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "malus", key: "E", target: { side: "A", lane: 0 } }]],
  },
  {
    name: "E · Khiên vỡ: hoa nổ vào kẻ đánh",
    slot: "e",
    board: { A, B },
    setup: (api) => {
      sure(api);
      // a blow bigger than the Bloom's 90: the shield breaks and bursts on Kaszhra
      api.unit("B", "kaszhra").base.ad = 260;
    },
    chains: [[{ side: "B", hero: "kaszhra", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "malus", key: "E", target: { side: "A", lane: 0 } }]],
  },
  {
    name: "E · lời đáp Quick trên chuỗi (địch Choáng đồng minh)",
    slot: "e",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "B", hero: "valbrand", key: "Q" }, { side: "A", hero: "malus", key: "E", target: { side: "A", lane: 1 } }]],
  },
  {
    name: "R · trồng Cây Hộ Vệ",
    slot: "r",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "A", hero: "malus", key: "R" }]],
  },
  {
    name: "R · cây đứng: Choáng bị ăn và dội về kẻ dùng",
    slot: "r",
    board: { A, B },
    setup: (api) => sure(api),
    chains: [[{ side: "A", hero: "malus", key: "R" }], [{ side: "B", hero: "valbrand", key: "Q" }]],
  },
]);

// ---- 2026-12-05 re-check: every lane, every corner (left = lane 1, right = lane 5, longest diagonal) ----
const A0 = ["malus", "aurelle", "rinka", "clasp", "lirien"];
const A4 = ["lirien", "clasp", "rinka", "aurelle", "malus"];
defineScenarios("malus", [
  { name: "corner · basic left", slot: "basic", board: { A: A0, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "corner · basic right", slot: "basic", board: { A: A4, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "corner · Q left", slot: "q", board: { A: A0, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "corner · Q right", slot: "q", board: { A: A4, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 4 } }]] },
  { name: "corner · Q diag", slot: "q", board: { A: A0, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 4 } }]] },
  // P: Valbrand silences the ally in the far corner; the Apple flies from Malus to that ally
  { name: "corner · P left", slot: "p", board: { A: A4, B: ["valbrand", "kaszhra", "noctua", "zephyra", "mirri"] }, setup: (api) => sure(api), chains: [[{ side: "B", hero: "valbrand", key: "Q" }]] },
  { name: "corner · P right", slot: "p", board: { A: A0, B: ["kaszhra", "mirri", "noctua", "zephyra", "valbrand"] }, setup: (api) => sure(api), chains: [[{ side: "B", hero: "valbrand", key: "Q" }]] },
  // E: an enemy basic aims at the ally in the far corner, Malus answers Quick with the Bloom Shield there
  { name: "corner · E left", slot: "e", board: { A: A4, B }, setup: (api) => sure(api), chains: [[{ side: "B", hero: "kaszhra", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "malus", key: "E", target: { side: "A", lane: 0 } }]] },
  { name: "corner · E right", slot: "e", board: { A: A0, B }, setup: (api) => sure(api), chains: [[{ side: "B", hero: "mirri", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "malus", key: "E", target: { side: "A", lane: 4 } }]] },
  { name: "corner · R left", slot: "r", board: { A: A0, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "R" }]] },
  { name: "corner · R right", slot: "r", board: { A: A4, B }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "R" }]] },
]);

// ---- targets follow the unit (borvik.ts template): Malus (lane 2) locks on Zephyra (B lane 2); the enemy Ravessa (B lane 3) answers
// with Buoc Bong at Malus and swaps with Zephyra, so Zephyra stands in lane 3 when the hit resolves; it must land on her there ----
const BF = ["krillmaw", "zephyra", "ravessa", "mirri", "mordrek"];
const AF = ["aurelle", "malus", "rinka", "clasp", "lirien"];
defineScenarios("malus", [
  { name: "malus follow · basic, Zephyra moves first", slot: "basic", board: { A: AF, B: BF }, setup: (api) => sure(api),
    chains: [[{ side: "A", hero: "malus", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
  { name: "malus follow · Q, Zephyra moves first", slot: "q", board: { A: AF, B: BF }, setup: (api) => sure(api),
    chains: [[{ side: "A", hero: "malus", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
]);

// basic at the middle lanes (the poster's framing)
defineScenarios("malus", [
  { name: "basic · đối diện", slot: "basic", board: { A, B: ["kaszhra", "zephyra", "valbrand", "noctua", "mirri"] }, setup: (api) => sure(api), chains: [[{ side: "A", hero: "malus", key: "basic", target: { side: "B", lane: 2 } }]] },
]);
