// Protector-kit scenarios use real engine cards; all five lanes are occupied.
// Borvik sits two lanes away from the protected carry, outside the generic tank pull's reach.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "seluna", "borvik", "ravessa", "lirien"];
const B = ["pyrra", "zephyra", "krillmaw", "valbrand", "lirien"];
const mockBoard = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };

defineScenarios("borvik", [
  {
    name: "Đánh thường · tiếp xúc băng",
    slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "borvik", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · trúng đòn đánh rồi chiêu, tích Song Giáp",
    slot: "p", board: { A, B },
    chains: [
      [{ side: "B", hero: "krillmaw", key: "basic", target: { side: "A", lane: 2 } }],
      [{ side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 2 } }],
    ],
  },
  {
    name: "Q · dựng Tường Băng",
    slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "borvik", key: "Q" }]],
  },
  {
    name: "Q · gánh từng phần của chiêu nhiều mục tiêu",
    slot: "q", board: { A, B },
    chains: [
      [{ side: "A", hero: "borvik", key: "Q" }],
      [{ side: "B", hero: "lirien", key: "R" }],
    ],
  },
  {
    name: "E · Quick cứu đồng minh cách hai đường",
    slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 4 } },
      { side: "A", hero: "borvik", key: "E" },
    ]],
  },
  {
    name: "E · Quick nhận đòn đánh ở đường xa",
    slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "krillmaw", key: "Q", target: { side: "A", lane: 0 } },
      { side: "A", hero: "borvik", key: "E" },
    ]],
  },
  {
    name: "Q và E · khiên tới trước đòn, Tường Băng còn hiệu lực",
    slot: "e", board: { A, B },
    chains: [
      [{ side: "A", hero: "borvik", key: "Q" }],
      [
        { side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 4 } },
        { side: "A", hero: "borvik", key: "E" },
      ],
    ],
  },
  {
    name: "R · Pháo Đài Băng nhận đòn từ hai đường xa",
    slot: "r", board: { A, B },
    chains: [
      [{ side: "A", hero: "borvik", key: "R" }],
      [{ side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 4 } }],
      [{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 0 } }],
    ],
  },
  {
    name: "R · giữ 1 Máu khi nhận nhiều đòn",
    slot: "r", board: { A, B },
    setup: ({ unit }) => { unit("A", "borvik").hp = 1; },
    chains: [
      [{ side: "A", hero: "borvik", key: "R" }],
      [{ side: "B", hero: "lirien", key: "R" }],
      [{ side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 4 } }],
    ],
  },
  // mockup framing (art/borvik/vfx/mockup): the ten heroes of board.png
  { name: "borvik mockup · basic", slot: "basic", board: mockBoard, chains: [[{ side: "A", hero: "borvik", key: "basic", target: { side: "B", lane: 1 } }]] },
  { name: "borvik mockup · P", slot: "p", board: mockBoard, chains: [[{ side: "B", hero: "krillmaw", key: "basic", target: { side: "A", lane: 1 } }], [{ side: "B", hero: "krillmaw", key: "Q", target: { side: "A", lane: 1 } }]] },
  { name: "borvik mockup · Q", slot: "q", board: mockBoard, chains: [[{ side: "A", hero: "borvik", key: "Q", target: { side: "A", lane: 0 } }]] },
  { name: "borvik mockup · E", slot: "e", board: mockBoard, chains: [[{ side: "B", hero: "krillmaw", key: "Q", target: { side: "A", lane: 3 } }, { side: "A", hero: "borvik", key: "E" }]] },
  { name: "borvik mockup · R", slot: "r", board: mockBoard, chains: [[{ side: "A", hero: "borvik", key: "R" }], [{ side: "B", hero: "mordrek", key: "Q", target: { side: "A", lane: 3 } }]] },
  // the passive share (2026-12-06): Krillmaw hits Aurelle (lane 0, beside Borvik): 20% goes to Borvik, then P plays
  { name: "borvik mockup · P share", slot: "p", board: mockBoard, chains: [[{ side: "B", hero: "krillmaw", key: "basic", target: { side: "A", lane: 0 } }]] },
  // every lane, every corner: Borvik in lane 1 (left corner) and lane 5 (right corner)
  ...(["left", "right"] as const).flatMap((w) => {
    const A = w === "left" ? ["borvik", "aurelle", "cinderclaw", "clasp", "kaszhra"] : ["aurelle", "clasp", "cinderclaw", "kaszhra", "borvik"];
    const me = w === "left" ? 0 : 4, other = w === "left" ? 3 : 1;
    const board = { A, B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
    return [
      { name: `borvik corner · basic ${w}`, slot: "basic" as const, board, chains: [[{ side: "A" as const, hero: "borvik", key: "basic" as const, target: { side: "B" as const, lane: me } }]] },
      { name: `borvik corner · Q ${w}`, slot: "q" as const, board, chains: [[{ side: "A" as const, hero: "borvik", key: "Q" as const, target: { side: "A" as const, lane: w === "left" ? 4 : 0 } }]] },
      { name: `borvik corner · E ${w}`, slot: "e" as const, board, chains: [[{ side: "B" as const, hero: "krillmaw", key: "Q" as const, target: { side: "A" as const, lane: other } }, { side: "A" as const, hero: "borvik", key: "E" as const }]] },
      { name: `borvik corner · R ${w}`, slot: "r" as const, board, chains: [[{ side: "A" as const, hero: "borvik", key: "R" as const }]] },
    ];
  }),
  { name: "borvik corner · Q rightnear", slot: "q" as const, board: { A: ["aurelle", "cinderclaw", "clasp", "borvik", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] }, chains: [[{ side: "A" as const, hero: "borvik", key: "Q" as const, target: { side: "A" as const, lane: 4 } }]] },
]);

// Targets follow the UNIT (owner 2026-12-04): Borvik aims at Sylvaren, who answers with Leafstep (E) and trades lanes first;
// the hit / the ice wall then lands on Sylvaren's NEW slot.
defineScenarios("borvik", [
  // Leafstep is a REDIRECT (Sylvaren hands the hit to Mirri at 60%), so it cannot prove "follow". Ravessa's Buoc Bong is a plain
  // move: Borvik's basic is locked on Malus (lane 1); the enemy Ravessa (lane 2) answers and swaps with Malus, so Malus stands in
  // lane 2 when the basic resolves; it must land on Malus there.
  { name: "borvik follow · basic, Malus moves first", slot: "basic", board: { A: mockBoard.A, B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "borvik", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
  // Q on Kaszhra (lane 4); our Ravessa (lane 2) answers with Buoc Bong at Mordrek (B lane 4) and swaps with Kaszhra, so Kaszhra
  // stands in lane 2 when the ice forms; it must form on Kaszhra's new card
  { name: "borvik follow · Q, ally moves first", slot: "q", board: { A: ["aurelle", "borvik", "ravessa", "clasp", "kaszhra"], B: mockBoard.B },
    chains: [[{ side: "A", hero: "borvik", key: "Q", target: { side: "A", lane: 4 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 4 } }]] },
]);

// Shield BREAK in one hit (2026-12-06 round): Borvik starts at -24 Song Giap (preview only), so Khien Bang is 100 - 96 = 4 and
// any hit of Mordrek empties it on Kaszhra
defineScenarios("borvik", [
  { name: "borvik mockup · Q break fast", slot: "q", board: mockBoard,
    setup: ({ unit }) => { unit("A", "borvik").stacks["borvik.twinArmor"] = -24; },
    chains: [
      [{ side: "A", hero: "borvik", key: "Q", target: { side: "A", lane: 4 } }],
      [{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }],
    ] },
]);

// Shield ABSORB + BREAK in a real match: Borvik's Tuong Bang on Kaszhra (lane 4), then Mordrek (opposite) hits 3 times: hit 1 dents it
// (borvik_shield_absorb), hit 2 empties it (borvik_shield_break), hit 3 lands on HP (checked headless: 55 absorbed, then 45 + 10 HP)
defineScenarios("borvik", [
  { name: "borvik mockup · Q break", slot: "q", board: mockBoard, chains: [
    // Kaszhra (lane 4) is not beside Borvik (lane 1): no tank pull, no Song Giap share, the hits land on the ice
    [{ side: "A", hero: "borvik", key: "Q", target: { side: "A", lane: 4 } }],
    [{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }],
    [{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }],
    [{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }],
  ] },
]);
