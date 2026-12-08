// Scenarios of Ravessa (v3 kit, owner 2026-12-02): Q Chém Ngọc grows with the links below it, E Bước Bóng, R Sen Ngọc only as
// link 3 or later, passive Lá Bài Rơi gives her side a card of hers when a chain where she played link 3+ resolves.
import { defineScenarios } from "../scenarios";

// no tanks on her side: Borvik and Clasp pull the enemy skills aimed at her
const A = ["aurelle", "seluna", "ravessa", "lirien", "rinka"];
const B = ["pyrra", "zephyra", "noctua", "valbrand", "mirri"];

defineScenarios("ravessa", [
  {
    name: "P · mắt xích 3 (ba lá Nhanh của phe nàng): dấu Lưỡi Ngọc",
    slot: "p",
    board: { A, B },
    chains: [[
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 1 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 3 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 4 } },
    ]],
  },
  { name: "Đánh thường · đòn đơn", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "ravessa", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Q · chuỗi trống (mắt xích 1)", slot: "q", board: { A, B }, chains: [[{ side: "A", hero: "ravessa", key: "Q" }]] },
  {
    name: "Q · mắt xích 2 (đáp chiêu địch)",
    slot: "q",
    board: { A, B },
    chains: [[{ side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 1 } }, { side: "A", hero: "ravessa", key: "Q" }]],
  },
  {
    name: "Q · ba Q liền nhau (mắt xích 3, 2, 1: đòn to dần theo số mắt xích bên dưới)",
    slot: "q",
    board: { A, B },
    chains: [[
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "Q" },
    ]],
  },
  {
    name: "E · nhảy tới đối mặt xạ thủ địch",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "E · nhảy tới đối mặt Zephyra (giữa bàn)",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 1 } }]],
  },
  {
    name: "E · đáp chiêu nhắm nàng (Bóng đỡ)",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "R · mắt xích 3 sau chiêu địch và Q, rồi lá Nội tại",
    slot: "r",
    board: { A, B },
    chains: [[
      { side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 1 } },
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "R" },
    ]],
  },
  {
    name: "R · mắt xích 3 sau hai lá Nhanh của đồng minh",
    slot: "r",
    board: { A, B },
    chains: [[
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 1 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 3 } },
      { side: "A", hero: "ravessa", key: "R" },
    ]],
  },
  {
    name: "R · chỉ Sen Ngọc (Q, Q rồi R)",
    slot: "r",
    board: { A, B },
    chains: [[
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "R" },
    ]],
  },
  {
    name: "R · tự lồng chuỗi: Q, E, R rồi lá Nội tại",
    slot: "r",
    board: { A, B },
    chains: [[
      { side: "A", hero: "ravessa", key: "Q" },
      { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 0 } },
      { side: "A", hero: "ravessa", key: "R" },
    ]],
  },
]);

// Mockup framing (art/ravessa/vfx/mockup): the same ten heroes as the mockup board, so a hit frame lines up with fx-<skill>.png.
// E starts with Ravessa one lane left: the swap puts her (and Borvik) where the mockup shows them when the hit lands.
const mockA = ["aurelle", "borvik", "ravessa", "clasp", "kaszhra"];
const mockB = ["krillmaw", "lirien", "malus", "mirri", "mordrek"];
const mock = { A: mockA, B: mockB };
defineScenarios("ravessa", [
  { name: "mockup · basic", slot: "basic", board: mock, chains: [[{ side: "A", hero: "ravessa", key: "basic", target: { side: "B", lane: 2 } }]] },
  {
    name: "mockup · P",
    slot: "p",
    board: mock,
    chains: [[
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 1 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 3 } },
      { side: "A", hero: "ravessa", key: "Q" },
    ]],
  },
  { name: "mockup · Q", slot: "q", board: mock, chains: [[{ side: "A", hero: "ravessa", key: "Q" }]] },
  {
    name: "mockup · E",
    slot: "e",
    board: { A: ["aurelle", "ravessa", "borvik", "clasp", "kaszhra"], B: mockB },
    chains: [[{ side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "mockup · R",
    slot: "r",
    board: mock,
    chains: [[
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 1 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 3 } },
      { side: "A", hero: "ravessa", key: "R" },
    ]],
  },
]);

const others = ["aurelle", "borvik", "clasp", "kaszhra"];
const withRav = (i: number): string[] => { const a = others.slice(); a.splice(i, 0, "ravessa"); return a; };
const laneE = (name: string, at: number, to: number) => ({
  name, slot: "e" as const, board: { A: withRav(at), B: mockB },
  chains: [[{ side: "A" as const, hero: "ravessa", key: "E" as const, target: { side: "B" as const, lane: to } }]],
});
const laneR = (name: string, at: number) => ({
  name, slot: "r" as const, board: { A: withRav(at), B: mockB },
  chains: [[
    { side: "A" as const, hero: "aurelle", key: "Q" as const, target: { side: "B" as const, lane: Math.max(0, at - 1) } },
    { side: "A" as const, hero: "aurelle", key: "Q" as const, target: { side: "B" as const, lane: Math.min(4, at + 1) } },
    { side: "A" as const, hero: "ravessa", key: "R" as const },
  ]],
});
defineScenarios("ravessa", [
  laneE("lane · E mid 2>0", 2, 0),
  laneE("lane · E mid 2>4", 2, 4),
  laneE("lane · E diag 4>0", 4, 0),
  laneE("lane · E diag 0>4", 0, 4),
  laneR("lane · R left", 0),
  laneR("lane · R right", 4),
]);
const laneQ = (name: string, at: number) => ({
  name, slot: "q" as const, board: { A: withRav(at), B: mockB },
  chains: [[{ side: "A" as const, hero: "ravessa", key: "Q" as const }]],
});
defineScenarios("ravessa", [laneQ("lane · Q left", 0), laneQ("lane · Q right", 4)]);
// corner lanes for the basic attack and the passive (owner 2026-12-04: every skill starts at the card centre in every lane)
const laneB = (name: string, at: number) => ({
  name, slot: "basic" as const, board: { A: withRav(at), B: mockB },
  chains: [[{ side: "A" as const, hero: "ravessa", key: "basic" as const, target: { side: "B" as const, lane: at } }]],
});
const laneP = (name: string, at: number) => ({
  name, slot: "p" as const, board: { A: withRav(at), B: mockB },
  chains: [[
    { side: "A" as const, hero: "aurelle", key: "Q" as const, target: { side: "B" as const, lane: Math.max(0, at - 1) } },
    { side: "A" as const, hero: "aurelle", key: "Q" as const, target: { side: "B" as const, lane: Math.min(4, at + 1) } },
    { side: "A" as const, hero: "ravessa", key: "Q" as const },
  ]],
});
defineScenarios("ravessa", [laneB("lane · basic left", 0), laneB("lane · basic right", 4), laneP("lane · P left", 0), laneP("lane · P right", 4)]);
// targets follow the UNIT (owner 2026-12-04): the foe in front (Sylvaren, lane 3) answers with Leafstep (E) and swaps into lane 1 first; Ravessa's
// basic and Q must still land on Sylvaren at his NEW card, read from his uid when they play
const swapB = ["pyrra", "zephyra", "sylvaren", "valbrand", "mirri"];
defineScenarios("ravessa", [
  {
    name: "swap · basic follows Sylvaren", slot: "basic", board: { A, B: swapB },
    chains: [[{ side: "A", hero: "ravessa", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "swap · Q follows Sylvaren", slot: "q", board: { A, B: swapB },
    chains: [[{ side: "A", hero: "ravessa", key: "Q" }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 0 } }]],
  },
]);
// non-redirect move (coordinator 2026-12-05): Rinka (her ally, lane 1) stacks R on Malus (opposite, lane 3); R resolves first and pulls
// Malus to lane 1, then Ravessa's basic / Q resolve. Shows where the engine lands them (owner decision on "opposite" pending).
const pullA = ["rinka", "aurelle", "ravessa", "lirien", "seluna"];
defineScenarios("ravessa", [
  {
    name: "pull · basic after Rinka R", slot: "basic", board: { A: pullA, B: mockB },
    chains: [[{ side: "A", hero: "ravessa", key: "basic", target: { side: "B", lane: 2 } }, { side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "pull · Q after Rinka R", slot: "q", board: { A: pullA, B: mockB },
    chains: [[{ side: "A", hero: "ravessa", key: "Q" }, { side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 2 } }]],
  },
]);
// move proof (mirror of Lirien's swap-q): Ravessa's Q is locked on Malus (opposite, lane 3); the ENEMY Ravessa (lane 2) answers with
// Bước Bóng on our Ravessa, which swaps her with Malus, so Malus stands in lane 2 when the stab lands; it must land on Malus there.
defineScenarios("ravessa", [
  {
    name: "move · Q follows Malus", slot: "q",
    board: { A: ["aurelle", "seluna", "ravessa", "lirien", "kaszhra"], B: ["krillmaw", "ravessa", "malus", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "ravessa", key: "Q" }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
  {
    name: "move · basic follows Malus", slot: "basic",
    board: { A: ["aurelle", "seluna", "ravessa", "lirien", "kaszhra"], B: ["krillmaw", "ravessa", "malus", "mirri", "mordrek"] },
    chains: [[{ side: "A", hero: "ravessa", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
]);
// her dodge (OWN_DODGE, owner 2026-12-05): Pyrra's Q is aimed at Ravessa; she answers with Shadow Step and the shot is dodged
// ("Một mắt xích bị né"); her own dodge plays: a shadow afterimage in the lane she left, the blow passing through it
defineScenarios("ravessa", [
  {
    name: "dodge · Pyrra Q misses her", slot: "e", board: { A, B },
    chains: [[{ side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 0 } }]],
  },
]);
