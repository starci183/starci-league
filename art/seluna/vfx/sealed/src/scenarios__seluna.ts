// Seluna's kit through the real engine (the Moon pool is gone: fixed Standby heal, Q and E equal, R heals everyone).
// Imported by heroes/seluna.ts, not the shared scenario list. P (Starlight Rise) starts in her Standby Phase, which a chain
// scenario cannot play: record it as key `seluna_p` (the variant heals the lowest ally when the gallery gives no hops).
import { defineScenarios, type ScenarioDef } from "../scenarios";

const A = ["malus", "sangrath", "seluna", "lirien", "krillmaw"];
const B = ["pyrra", "rinka", "valbrand", "aurelle", "mirri"];
const board = { A, B };
type Setup = NonNullable<ScenarioDef["setup"]>;
const hurt: Setup = ({ unit }) => { unit("A", "lirien").hp = 80; };
const hurtAll: Setup = ({ unit }) => { A.forEach((hero) => { unit("A", hero).hp = Math.round(unit("A", hero).base.maxHp * 0.5); }); };

defineScenarios("seluna", [
  {
    name: "Đánh thường · vệt sao nhỏ", slot: "basic", board,
    chains: [[{ side: "A", hero: "seluna", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · sao rơi hồi một đồng minh", slot: "q", board, setup: hurt,
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 3 } }]],
  },
  {
    name: "E · Quick cứu đồng minh dưới 30%", slot: "e", board,
    setup: ({ unit }) => { unit("A", "sangrath").hp = 120; },
    chains: [[{ side: "A", hero: "seluna", key: "E", target: { side: "A", lane: 1 } }]],
  },
  {
    name: "R · sao đêm hồi cả năm đồng minh", slot: "r", board, setup: hurtAll,
    chains: [[{ side: "A", hero: "seluna", key: "R" }]],
  },
]);

// ---- corner / lane scenarios (variant seluna): Seluna in lane 0, 2 or 4, targets at the edges, one swap-first chain ----
const MATES = ["malus", "sangrath", "krillmaw", "lirien"];
/** Side A with Seluna in `lane` and the four mates in the other lanes (the healed mate `hurtHero` ends up where `at` says). */
const lineup = (lane: number, last?: { hero: string; at: number }): string[] => {
  const mates = MATES.filter((h) => h !== last?.hero);
  const row: string[] = [];
  let m = 0;
  for (let l = 0; l < 5; l++) row.push(l === lane ? "seluna" : last && l === last.at ? last.hero : mates[m++]);
  return row;
};
const hurtAt = (hero: string): Setup => ({ unit }) => { unit("A", hero).hp = Math.round(unit("A", hero).base.maxHp * 0.2); };
const CORNERS: { tag: string; seluna: number; target: number }[] = [
  { tag: "lane 0 ← Seluna lane 2", seluna: 2, target: 0 },
  { tag: "lane 4 ← Seluna lane 2", seluna: 2, target: 4 },
  { tag: "Seluna lane 0 → lane 4 (xa nhất)", seluna: 0, target: 4 },
  { tag: "Seluna lane 4 → lane 0 (xa nhất)", seluna: 4, target: 0 },
];

defineScenarios("seluna", [
  ...(["Q", "E"] as const).flatMap((key) =>
    CORNERS.map(({ tag, seluna, target }) => ({
      name: `corner · ${key} ${tag}`,
      slot: key.toLowerCase(),
      board: { A: lineup(seluna, { hero: "lirien", at: target }), B },
      setup: hurtAt("lirien"),
      chains: [[{ side: "A", hero: "seluna", key, target: { side: "A", lane: target } }]],
    } as ScenarioDef)),
  ),
  {
    name: "corner · Q tự hồi (Seluna lane 2)", slot: "q", board: { A: lineup(2), B }, setup: hurtAt("seluna"),
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 2 } }]],
  },
  ...([[0, 0, "basic trái (lane 0 → 0)"], [4, 4, "basic phải (lane 4 → 4)"], [0, 4, "basic chéo (lane 0 → 4)"]] as const).map(([from, to, label]) => ({
    name: `corner · ${label}`, slot: "basic", board: { A: lineup(from), B },
    chains: [[{ side: "A", hero: "seluna", key: "basic", target: { side: "B", lane: to } }]],
  } as ScenarioDef)),
  {
    name: "corner · R Seluna lane 0", slot: "r", board: { A: lineup(0), B },
    setup: ({ unit }) => { lineup(0).forEach((hero) => { unit("A", hero).hp = Math.round(unit("A", hero).base.maxHp * 0.5); }); },
    chains: [[{ side: "A", hero: "seluna", key: "R" }]],
  },
  {
    name: "corner · R Seluna lane 4", slot: "r", board: { A: lineup(4), B },
    setup: ({ unit }) => { lineup(4).forEach((hero) => { unit("A", hero).hp = Math.round(unit("A", hero).base.maxHp * 0.5); }); },
    chains: [[{ side: "A", hero: "seluna", key: "R" }]],
  },
  // Swap first (Cinderclaw's proven setup): Ravessa stands on Seluna's side (no Borvik/Clasp), Seluna aims Q at Malus (lane 2) and Ravessa answers on the
  // same chain with E (Bước Bóng), moving Malus to another lane first: the star must land on Malus's NEW slot.
  {
    name: "swap · Q theo Malus sau khi Ravessa đổi chỗ (v2)", slot: "q",
    board: { A: ["seluna", "noctua", "malus", "lirien", "ravessa"], B: ["krillmaw", "pyrra", "mirri", "aurelle", "rinka"] }, setup: hurtAt("malus"),
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "ravessa", key: "E", target: { side: "B", lane: 2 } }]],
  },
  // Targets follow the unit: Seluna aims Q at Lirien (lane 0); an enemy Ravessa answers with E on that slot (the pull moves Lirien first), so the star must land on Lirien's NEW slot.
  {
    name: "swap · Q theo Lirien sau khi Ravessa kéo", slot: "q",
    board: { A: ["lirien", "rinka", "seluna", "malus", "krillmaw"], B: ["pyrra", "rinka", "ravessa", "aurelle", "mirri"] }, setup: hurtAt("lirien"),
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 0 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 0 } }]],
  },
  {
    name: "swap · Q theo Lirien sau khi Rinka đổi chỗ", slot: "q",
    board: { A: ["lirien", "rinka", "seluna", "malus", "krillmaw"], B }, setup: hurtAt("lirien"),
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 0 } }, { side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 0 } }]],
  },
]);
