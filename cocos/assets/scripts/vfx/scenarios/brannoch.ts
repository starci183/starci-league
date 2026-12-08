// Brannoch's hunter kit through the real engine. Every lane is occupied; every attack aims opposite.
// Imported by heroes/brannoch.ts so this lane does not need a second shared import-list edit.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "seluna", "brannoch", "rinka", "lirien"];
const B = ["pyrra", "zephyra", "ravessa", "valbrand", "mirri"];
const prey = { side: "B", lane: 2 } as const;
// corner boards: Brannoch at lane 1 (index 0) or lane 5 (index 4), every lane occupied; he only hits the opposite card
const A1 = ["brannoch", "seluna", "aurelle", "rinka", "lirien"];
const A5 = ["aurelle", "seluna", "lirien", "rinka", "brannoch"];
const prey1 = { side: "B", lane: 0 } as const;
const prey5 = { side: "B", lane: 4 } as const;
const hurt = ({ unit }: { unit: (side: "A" | "B", hero: string) => { hp: number; stacks: Record<string, number> } }): void => {
  const hunter = unit("A", "brannoch");
  hunter.hp = 180;
  hunter.stacks["brannoch.momentum"] = 12;
};

defineScenarios("brannoch", [
  {
    name: "Đánh thường · tăng Đà không cần tung chiêu",
    slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "brannoch", key: "basic", target: prey }]],
  },
  {
    // the prey was marked in an earlier round (hidden key brannoch.prey.<uid> = that round + 1), so this hit gives Momentum and P plays
    name: "P · một đòn tăng Đà",
    slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("A", "brannoch").stacks[`brannoch.prey.${unit("B", "ravessa").uid}`] = 0; },
    chains: [[{ side: "A", hero: "brannoch", key: "basic", target: prey }]],
  },
  {
    name: "P · nối đòn đánh, Q và E trên cùng con mồi",
    slot: "p", board: { A, B },
    setup: ({ unit }) => {
      const target = unit("B", "ravessa");
      target.base.maxHp = 1400; target.hp = 1400;
      unit("A", "brannoch").hp = 180;
      unit("A", "brannoch").stacks[`brannoch.prey.${target.uid}`] = 0; // marked in an earlier round: every hit here gains Momentum
    },
    chains: [
      [{ side: "A", hero: "brannoch", key: "basic", target: prey }],
      [{ side: "A", hero: "brannoch", key: "Q" }],
      [{ side: "A", hero: "brannoch", key: "E" }],
    ],
  },
  {
    name: "P · con mồi đổi đường, đứt chuỗi Đà",
    slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("A", "brannoch").stacks["brannoch.momentum"] = 8; },
    chains: [
      [{ side: "A", hero: "brannoch", key: "basic", target: prey }],
      [{ side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 0 } }],
      [{ side: "A", hero: "brannoch", key: "Q" }],
    ],
  },
  {
    // target lock (docs/ENGINE.md "Khoá theo tướng"): Pyrra stands opposite Brannoch when his Q goes on the chain; Ravessa then answers
    // with Shadow Step onto Brannoch's lane and swaps with Pyrra (lane 3 to lane 1). The Q stays locked on Pyrra, in her new lane,
    // and Ravessa (now opposite) takes nothing
    name: "Q · Khoá theo tướng: Pyrra bị đổi đường khi Q đã trên chuỗi",
    slot: "q", board: { A, B: ["ravessa", "zephyra", "pyrra", "valbrand", "mirri"] },
    chains: [[
      { side: "A", hero: "brannoch", key: "Q" },
      { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } },
    ]],
  },
  {
    name: "P · bị hạ khi đang có Đà",
    slot: "p", board: { A, B },
    setup: ({ unit }) => {
      const hunter = unit("A", "brannoch");
      hunter.hp = 1; hunter.stacks["brannoch.momentum"] = 11;
    },
    chains: [[{ side: "B", hero: "ravessa", key: "basic", target: { side: "A", lane: 2 } }]],
  },
  {
    name: "Q · chém rồi hồi máu theo Đà",
    slot: "q", board: { A, B },
    setup: ({ unit }) => {
      const hunter = unit("A", "brannoch");
      hunter.hp = 180; hunter.stacks["brannoch.momentum"] = 12;
    },
    chains: [[{ side: "A", hero: "brannoch", key: "Q" }]],
  },
  {
    name: "Q · Quick tạo khiên trước nhát chém",
    slot: "q", board: { A, B },
    setup: ({ unit }) => { unit("A", "brannoch").hp = 180; },
    chains: [[
      { side: "A", hero: "brannoch", key: "Q" },
      { side: "B", hero: "zephyra", key: "E", target: prey },
    ]],
  },
  {
    name: "E · kéo tướng ở đường khác",
    slot: "e", board: { A, B },
    chains: [[{ side: "A", hero: "brannoch", key: "E", target: { side: "B", lane: 4 } }]],
  },
  {
    name: "E · móc một lần",
    slot: "e", board: { A, B },
    chains: [[{ side: "A", hero: "brannoch", key: "E" }]],
  },
  {
    name: "E · giữ con mồi đối diện rồi đánh tiếp",
    slot: "e", board: { A, B },
    chains: [
      [{ side: "A", hero: "brannoch", key: "E" }],
      [{ side: "A", hero: "brannoch", key: "basic", target: prey }],
    ],
  },
  {
    name: "E · Quick che con mồi, Xích Chân dùng hình chung",
    slot: "e", board: { A, B },
    chains: [[
      { side: "A", hero: "brannoch", key: "E" },
      { side: "B", hero: "zephyra", key: "E", target: prey },
    ]],
  },
  {
    name: "E · khóa đường chặn con mồi nhảy",
    slot: "e", board: { A, B },
    chains: [
      [{ side: "A", hero: "brannoch", key: "E" }],
      [{ side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 0 } }],
    ],
  },
  {
    name: "R · nhát đốn vào con mồi đầy máu",
    slot: "r", board: { A, B },
    setup: ({ unit }) => {
      const target = unit("B", "ravessa");
      target.base.maxHp = 1000; target.hp = 1000;
    },
    chains: [[{ side: "A", hero: "brannoch", key: "R" }]],
  },
  {
    name: "R · 12 Đà, hạ gục và lá R về tay",
    slot: "r", board: { A, B },
    setup: ({ unit }) => {
      unit("A", "brannoch").stacks["brannoch.momentum"] = 12;
      unit("B", "ravessa").hp = 60;
    },
    chains: [[{ side: "A", hero: "brannoch", key: "R" }]],
  },
  {
    name: "R · chuỗi Quick che chắn trước nhát đốn",
    slot: "r", board: { A, B },
    chains: [[
      { side: "A", hero: "brannoch", key: "R" },
      { side: "B", hero: "zephyra", key: "E", target: prey },
    ]],
  },
  { name: "Test · lane 1 · Đánh thường", slot: "basic", board: { A: A1, B }, chains: [[{ side: "A", hero: "brannoch", key: "basic", target: prey1 }]] },
  { name: "Test · lane 5 · Đánh thường", slot: "basic", board: { A: A5, B }, chains: [[{ side: "A", hero: "brannoch", key: "basic", target: prey5 }]] },
  { name: "Test · lane 1 · Q", slot: "q", board: { A: A1, B }, setup: hurt, chains: [[{ side: "A", hero: "brannoch", key: "Q" }]] },
  { name: "Test · lane 5 · Q", slot: "q", board: { A: A5, B }, setup: hurt, chains: [[{ side: "A", hero: "brannoch", key: "Q" }]] },
  { name: "Test · lane 1 · R", slot: "r", board: { A: A1, B }, chains: [[{ side: "A", hero: "brannoch", key: "R" }]] },
  { name: "Test · lane 5 · R", slot: "r", board: { A: A5, B }, chains: [[{ side: "A", hero: "brannoch", key: "R" }]] },
  { name: "Test · lane 1 · P", slot: "p", board: { A: A1, B }, setup: ({ unit }) => { unit("A", "brannoch").stacks[`brannoch.prey.${unit("B", "pyrra").uid}`] = 0; }, chains: [[{ side: "A", hero: "brannoch", key: "basic", target: prey1 }]] },
  { name: "Test · lane 1 · E kéo từ đường 2", slot: "e", board: { A: A1, B }, chains: [[{ side: "A", hero: "brannoch", key: "E", target: { side: "B", lane: 1 } }]] },
  { name: "Test · lane 5 · E kéo từ đường 4", slot: "e", board: { A: A5, B }, chains: [[{ side: "A", hero: "brannoch", key: "E", target: { side: "B", lane: 3 } }]] },
  { name: "Test · lane 1 → 5 · E kéo xa", slot: "e", board: { A: A1, B }, chains: [[{ side: "A", hero: "brannoch", key: "E", target: prey5 }]] },
  { name: "Test · lane 5 → 1 · E kéo xa", slot: "e", board: { A: A5, B }, chains: [[{ side: "A", hero: "brannoch", key: "E", target: prey1 }]] },
]);
