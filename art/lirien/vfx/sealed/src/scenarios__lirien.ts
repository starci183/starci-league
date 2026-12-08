// Real-engine scenarios; all ten lanes are occupied. No VFX-side damage, shard count or Prism cap.
// Loaded by heroes/lirien.ts so this lane does not need to edit the shared scenario import list.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "lirien", "clasp", "ravessa"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];
const PRISM = "lirien.prism";

defineScenarios("lirien", [
  {
    name: "Đánh thường · tia pha lê đơn", slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "lirien", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · mỗi mảnh làm Lăng Kính mạnh hơn", slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("B", "valbrand").stacks[PRISM] = 4; },
    chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · bắn liên tiếp vào một địch", slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "Q · dừng ngay khi mục tiêu bị hạ", slot: "q", board: { A, B },
    setup: ({ unit }) => { unit("B", "pyrra").hp = 1; },
    chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "Q · ba mảnh bị Khiên hấp thụ, không tích dấu", slot: "q", board: { A, B },
    setup: ({ unit }) => { unit("B", "pyrra").shield = 300; },
    chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "Q → Q · tích Lăng Kính qua hai chuỗi", slot: "q", board: { A, B },
    chains: [
      [{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 2 } }],
      [{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 2 } }],
    ],
  },
  {
    name: "E · Quick cứu đồng minh, trả mảnh cho kẻ tung", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 1 } },
      { side: "A", hero: "lirien", key: "E" },
    ]],
  },
  {
    name: "E · tự đỡ R, trả mảnh lên địch có Lăng Kính", slot: "e", board: { A, B },
    setup: ({ unit }) => { unit("B", "valbrand").stacks[PRISM] = 6; },
    chains: [[
      { side: "B", hero: "valbrand", key: "R", target: { side: "A", lane: 2 } },
      { side: "A", hero: "lirien", key: "E" },
    ]],
  },
  {
    name: "E · dừng trả mảnh khi kẻ tung bị hạ", slot: "e", board: { A, B },
    setup: ({ unit }) => { unit("B", "pyrra").hp = 1; },
    chains: [[
      { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 1 } },
      { side: "A", hero: "lirien", key: "E" },
    ]],
  },
  {
    name: "E · phe trên đỡ đồng minh, trả ba mảnh xuống", slot: "e",
    board: { A: B, B: A },
    chains: [[
      { side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 1 } },
      { side: "B", hero: "lirien", key: "E" },
    ]],
  },
  {
    name: "E · chuỗi ba mắt xích, Khiên bị vô hiệu", slot: "e",
    board: { A, B: ["pyrra", "zephyra", "valbrand", "noctua", "clasp"] },
    chains: [[
      { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 1 } },
      { side: "A", hero: "lirien", key: "E" },
      { side: "B", hero: "clasp", key: "E" },
    ]],
  },
  {
    name: "R · mưa pha lê lên năm địch chưa có dấu", slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "lirien", key: "R" }]],
  },
  {
    name: "R · Lăng Kính khác nhau trên từng địch", slot: "r", board: { A, B },
    setup: ({ unit }) => { B.forEach((hero, i) => { unit("B", hero).stacks[PRISM] = i * 3; }); },
    chains: [[{ side: "A", hero: "lirien", key: "R" }]],
  },
  {
    name: "R · chỉ ba địch còn sống nhận mảnh", slot: "r", board: { A, B },
    setup: ({ unit }) => {
      for (const hero of ["zephyra", "noctua"]) {
        unit("B", hero).hp = 0;
        unit("B", hero).respawnRound = 99;
      }
    },
    chains: [[{ side: "A", hero: "lirien", key: "R" }]],
  },
  {
    name: "E → Q → R · phản mảnh rồi thu hoạch Lăng Kính", slot: "r", board: { A, B },
    chains: [
      [
        { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 1 } },
        { side: "A", hero: "lirien", key: "E" },
      ],
      [{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 1 } }],
      [{ side: "A", hero: "lirien", key: "R" }],
    ],
  },
]);

// Mockup framing (art/lirien/vfx/mockup): the same ten heroes as board.png, Lirien in the TOP row (side B, lane 1) casting
// onto the bottom row (side A), so a hit frame lines up with fx-<skill>.png.
const mock = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
defineScenarios("lirien", [
  { name: "mockup · basic", slot: "basic", board: mock, chains: [[{ side: "B", hero: "lirien", key: "basic", target: { side: "A", lane: 1 } }]] },
  { name: "mockup · P", slot: "p", board: mock, setup: ({ unit }) => { unit("A", "borvik").stacks[PRISM] = 3; }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 1 } }]] },
  { name: "mockup · Q", slot: "q", board: mock, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 1 } }]] }, // lane 1 = Borvik: a tank next to the target would pull the skill (engine rule)
  { name: "mockup · E", slot: "e", board: { A: ["aurelle", "ravessa", "pyrra", "kaszhra", "zephyra"], B: mock.B }, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "lirien", key: "E" }]] }, // attacker in the mockup lane (Cinderclaw's), no tank beside her to pull the shards
  { name: "E · đỡ R của Krillmaw (trả mảnh)", slot: "e", board: { A: ["aurelle", "ravessa", "krillmaw", "kaszhra", "zephyra"], B: ["pyrra", "lirien", "malus", "mirri", "mordrek"] }, chains: [[{ side: "A", hero: "krillmaw", key: "R", target: { side: "B", lane: 1 } }, { side: "B", hero: "lirien", key: "E" }]] },
  // melee fallback: Kaszhra (assassin) Pounce strikes AT Lirien (nothing travels), so the pane answers with the crystal shards
  { name: "E · đỡ Pounce của Kaszhra (cận chiến, trả mảnh)", slot: "e", board: { A: ["aurelle", "ravessa", "kaszhra", "pyrra", "zephyra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] }, chains: [[{ side: "A", hero: "kaszhra", key: "E", target: { side: "B", lane: 1 } }, { side: "B", hero: "lirien", key: "E" }]] },
  // Cinderclaw Q picks several enemies, so Lirien cannot ward it (E answers only a skill that selects ONE champion)
  { name: "E · đỡ Q của Sylvaren (trả mảnh)", slot: "e", board: { A: ["aurelle", "ravessa", "sylvaren", "kaszhra", "zephyra"], B: ["pyrra", "lirien", "malus", "mirri", "mordrek"] }, chains: [[{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "lirien", key: "E" }]] },
  { name: "mockup · R", slot: "r", board: mock, chains: [[{ side: "B", hero: "lirien", key: "R" }]] },
]);

// Every lane, every corner (look.md): Lirien in a corner lane, targets that are tanks themselves (so no tank pull moves the hit).
const cornerA = ["borvik", "aurelle", "cinderclaw", "kaszhra", "clasp"];
const lirAt = (lane: number): string[] => {
  const o = ["krillmaw", "malus", "mirri", "mordrek"];
  o.splice(lane > 3 ? 4 : lane, 0, "lirien");
  return o.slice(0, 5);
};
defineScenarios("lirien", [
  { name: "corner · Q trái (làn 1 → 1)", slot: "q", board: { A: cornerA, B: lirAt(0) }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 0 } }]] },
  { name: "corner · Q phải (làn 5 → 5)", slot: "q", board: { A: cornerA, B: lirAt(4) }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 4 } }]] },
  { name: "corner · Q chéo dài (làn 1 → 5)", slot: "q", board: { A: cornerA, B: lirAt(0) }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 4 } }]] },
  { name: "corner · Q chéo dài (làn 5 → 1)", slot: "q", board: { A: cornerA, B: lirAt(4) }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 0 } }]] },
  // Targets follow the unit (owner 2026-12-04): Lirien Q aims at Kaszhra (lane 4); Ravessa answers with E on Mirri, which swaps
  // Ravessa with Kaszhra, so Kaszhra stands in lane 2 when the shards fly. They must land on Kaszhra there, never on lane 4.
  { name: "swap · Q theo mục tiêu sau khi đổi chỗ", slot: "q", board: { A: ["aurelle", "ravessa", "pyrra", "kaszhra", "zephyra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] }, chains: [[{ side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 3 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 3 } }]] },
  { name: "corner · basic trái (làn 1 → 1)", slot: "basic", board: { A: cornerA, B: lirAt(0) }, chains: [[{ side: "B", hero: "lirien", key: "basic", target: { side: "A", lane: 0 } }]] },
  { name: "corner · basic phải (làn 5 → 5)", slot: "basic", board: { A: cornerA, B: lirAt(4) }, chains: [[{ side: "B", hero: "lirien", key: "basic", target: { side: "A", lane: 4 } }]] },
  { name: "corner · R trái (Lirien làn 1)", slot: "r", board: { A: cornerA, B: lirAt(0) }, chains: [[{ side: "B", hero: "lirien", key: "R" }]] },
  { name: "corner · R phải (Lirien làn 5)", slot: "r", board: { A: cornerA, B: lirAt(4) }, chains: [[{ side: "B", hero: "lirien", key: "R" }]] },
  // E in the corners: Pyrra (ranged, single target) shoots Lirien in a corner lane, Lirien wards herself and sends it back
  { name: "corner · E trái (làn 1)", slot: "e", board: { A: ["pyrra", "aurelle", "ravessa", "kaszhra", "zephyra"], B: lirAt(0) }, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 0 } }, { side: "B", hero: "lirien", key: "E" }]] },
  { name: "corner · E phải (làn 5)", slot: "e", board: { A: ["aurelle", "ravessa", "kaszhra", "zephyra", "pyrra"], B: lirAt(4) }, chains: [[{ side: "A", hero: "pyrra", key: "Q", target: { side: "B", lane: 4 } }, { side: "B", hero: "lirien", key: "E" }]] },
]);
