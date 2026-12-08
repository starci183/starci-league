// Real-engine setups for the current kit; no invented P cast or Quick speed on Krillmaw's normal skills.
// Hunger is a stack mutation (no dedicated engine VFX event): P cases show its real death triggers and retained stacks.
import { defineScenarios, type ScenarioDef } from "../scenarios";

const A = ["aurelle", "borvik", "krillmaw", "clasp", "lirien"];
const B = ["pyrra", "zephyra", "noctua", "valbrand", "mirri"];
const QUICK = ["pyrra", "zephyra", "noctua", "borvik", "lirien"];

defineScenarios("krillmaw", [
  {
    name: "Đánh thường · tia nước ngắn",
    slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "Đánh thường · hai phát với Đói",
    slot: "basic", board: { A, B },
    setup: ({ unit }) => {
      unit("A", "krillmaw").base.attackSpeed = 2;
      unit("A", "krillmaw").stacks["krillmaw.hunger"] = 8;
    },
    chains: [[{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "P · địch bị hạ nuôi Đói",
    slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("B", "valbrand").hp = 1; },
    chains: [[{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "P · đồng minh bị hạ nuôi Đói",
    slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("A", "aurelle").hp = 1; },
    chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 0 } }]],
  },
  {
    name: "P · bị hạ giữ Đói và nhận thêm",
    slot: "p", board: { A, B },
    setup: ({ unit }) => {
      unit("A", "krillmaw").hp = 1;
      unit("A", "krillmaw").stacks["krillmaw.hunger"] = 8;
    },
    chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 2 } }]],
  },
  {
    name: "Q · bọt axit và Rã Giáp",
    slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "krillmaw", key: "Q", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "Q · chuỗi có Quick phản pha lê",
    slot: "q", board: { A, B: QUICK },
    chains: [[
      { side: "A", hero: "krillmaw", key: "Q", target: { side: "B", lane: 4 } },
      { side: "B", hero: "lirien", key: "E" },
    ]],
  },
  {
    name: "E · chỉ nạp pháo, chưa gây sát thương",
    slot: "e", board: { A, B },
    chains: [[{ side: "A", hero: "krillmaw", key: "E" }]],
  },
  {
    name: "E · xả nước lan lên năm địch",
    slot: "e", board: { A, B },
    setup: ({ unit }) => { unit("A", "krillmaw").stacks["krillmaw.hunger"] = 12; },
    chains: [
      [{ side: "A", hero: "krillmaw", key: "E" }],
      [{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 3 } }],
    ],
  },
  {
    name: "E · hai phát, bỏ qua địch đã bị hạ",
    slot: "e", board: { A, B },
    setup: ({ unit }) => {
      unit("A", "krillmaw").base.attackSpeed = 2;
      unit("A", "krillmaw").stacks["krillmaw.hunger"] = 8;
      unit("B", "zephyra").hp = 0;
      unit("B", "zephyra").respawnRound = 9;
    },
    chains: [
      [{ side: "A", hero: "krillmaw", key: "E" }],
      [{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 3 } }],
    ],
  },
  {
    name: "E · đòn đánh gặp Quick bảo vệ",
    slot: "e", board: { A, B: QUICK },
    chains: [
      [{ side: "A", hero: "krillmaw", key: "E" }],
      [
        { side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 0 } },
        { side: "B", hero: "borvik", key: "E" },
      ],
    ],
  },
  {
    name: "R · cột nước đầu trận",
    slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "krillmaw", key: "R", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "R · cột nước với 30 Đói",
    slot: "r", board: { A, B },
    setup: ({ unit }) => { unit("A", "krillmaw").stacks["krillmaw.hunger"] = 30; },
    chains: [[{ side: "A", hero: "krillmaw", key: "R", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "R · hạ gục nhận Đói từ R và P",
    slot: "r", board: { A, B },
    setup: ({ unit }) => { unit("B", "valbrand").hp = 1; },
    chains: [[{ side: "A", hero: "krillmaw", key: "R", target: { side: "B", lane: 3 } }]],
  },
]);

// ---- variant "krillmaw" (art/krillmaw/vfx, 2026-12-05) ----
// Mockup framing (art/krillmaw/vfx/_work/board.png): Krillmaw bottom row middle (A lane 2), Malus opposite, so a hit frame lines up
// 1:1 with mockup/fx-<slot>.png. Then corners (Krillmaw in lane 0 / 4, near and longest diagonal), one swap proof and the copies.
const MA = ["aurelle", "ravessa", "krillmaw", "kaszhra", "zephyra"];
const MB = ["pyrra", "lirien", "malus", "mirri", "mordrek"];
const at = (lane: number): string[] => {
  const a = ["aurelle", "ravessa", "kaszhra", "zephyra"];
  a.splice(lane, 0, "krillmaw");
  return a;
};
type K = "basic" | "Q" | "R";
const shot = (name: string, slot: string, A: string[], key: K, lane: number): ScenarioDef =>
  ({ name, slot, board: { A, B: MB }, chains: [[{ side: "A" as const, hero: "krillmaw", key: key as K, target: { side: "B" as const, lane } }]] });
const eOf = (name: string, A: string[], lane: number): ScenarioDef =>
  ({ name, slot: "e", board: { A, B: MB }, chains: [[{ side: "A" as const, hero: "krillmaw", key: "E" as const }], [{ side: "A" as const, hero: "krillmaw", key: "basic" as const, target: { side: "B" as const, lane } }]] });
const pOf = (name: string, A: string[], lane: number): ScenarioDef =>
  ({ name, slot: "p", board: { A, B: MB }, setup: ({ unit }) => { unit("B", MB[lane]).hp = 1; },
    chains: [[{ side: "A" as const, hero: "krillmaw", key: "basic" as const, target: { side: "B" as const, lane } }]] });
defineScenarios("krillmaw", [
  shot("km mockup · basic", "basic", MA, "basic", 2),
  pOf("km mockup · P", MA, 2),
  shot("km mockup · Q", "q", MA, "Q", 3),
  eOf("km mockup · E", MA, 2),
  shot("km mockup · R", "r", MA, "R", 1),
  ...([0, 4] as const).flatMap((l) => {
    const side = l === 0 ? "left" : "right";
    const far = 4 - l;
    return [
      shot(`km corner · basic ${side}`, "basic", at(l), "basic", l),
      shot(`km corner · basic ${side} diag`, "basic", at(l), "basic", far),
      pOf(`km corner · P ${side}`, at(l), l),
      shot(`km corner · Q ${side}`, "q", at(l), "Q", l),
      shot(`km corner · Q ${side} diag`, "q", at(l), "Q", far),
      eOf(`km corner · E ${side}`, at(l), l),
      shot(`km corner · R ${side}`, "r", at(l), "R", l),
      shot(`km corner · R ${side} diag`, "r", at(l), "R", far),
    ];
  }),
  // Targets follow the UNIT: the basic is locked on Malus (B lane 1); the enemy Ravessa (B lane 2) answers with Bước Bóng and swaps
  // with Malus, so Malus stands in lane 2 when the shot resolves: the bubble must land on Malus there (borvik.ts template).
  { name: "km follow · basic, Malus moves first", slot: "basic", board: { A: ["aurelle", "borvik", "krillmaw", "kaszhra", "zephyra"], B: ["pyrra", "malus", "ravessa", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]] },
  // Copies replay R recoloured (HSL): Mirri (opposite, B lane 2) copies Krillmaw's R onto Aurelle (A lane 0).
  { name: "km copy · Mirri copies R", slot: "r", board: { A: MA, B: ["pyrra", "lirien", "mirri", "malus", "mordrek"] },
    chains: [[{ side: "B", hero: "mirri", key: "R" }]] },
]);
