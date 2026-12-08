// Current Aurelle kit, real engine scenarios. Import through her variant to keep shared scenarios/all.ts untouched.
// P scenarios exercise the actual manaSpent/AP rule. The shared match renderer still needs to dispatch aurelle_study;
// it currently ignores manaSpent. Scenario meta is also not forwarded by scenario-match.ts: E safely uses its base size.
// R scenarios resolve the R skill; the current runner cannot exercise the separate sunbeam hero-action button.
import { defineScenarios as defineAll, type ScenarioDef } from "../scenarios";

// Every Aurelle scenario keeps its engine world on globalThis.__aurelleScenarioWorld (lead-v1, 2026-12-06): the variant "aurelle"
// reads the chain to skip the Lumen Study book when her OWN link paid the mana (no nested passive in her skill clips).
const defineScenarios = (hero: string, list: ScenarioDef[]): void =>
  defineAll(hero, list.map((d) => ({ ...d, setup: (api) => { (globalThis as Record<string, unknown>).__aurelleScenarioWorld = api.world; d.setup?.(api); } })));

const A = ["seluna", "mirri", "aurelle", "lirien", "ravessa"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];
const board = { A, B };

defineScenarios("aurelle", [
  {
    name: "Đánh thường · tia sáng vào thẻ đối diện",
    slot: "basic", board,
    chains: [[{ side: "A", hero: "aurelle", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · đồng đội trả 25 mana: học 10 Phép",
    slot: "p", board,
    setup: ({ unit }) => { unit("A", "mirri").hp -= 80; },
    chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 1 } }]],
  },
  {
    name: "P · địch trả mana: không học Phép",
    slot: "p", board,
    chains: [[{ side: "B", hero: "zephyra", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · Light Bind: Xích Chân chung",
    slot: "q", board,
    chains: [[{ side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 4 } }]],
  },
  {
    name: "Q · Nhanh đáp đòn đánh: Xích Chân làm đòn hụt",
    slot: "q", board,
    chains: [[
      { side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 2 } },
    ]],
  },
  {
    name: "Q · Nhanh đáp chiêu địch: chiêu vẫn giải quyết",
    slot: "q", board,
    chains: [[
      { side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 3 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 0 } },
    ]],
  },
  {
    name: "Q · tự lồng Chuỗi E rồi Q",
    slot: "q", board,
    chains: [[
      { side: "A", hero: "aurelle", key: "E", target: { side: "B", lane: 0 }, meta: { manaSpentThisTurn: 40 } },
      { side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 4 } },
    ]],
  },
  {
    name: "E · một mình: M = 25",
    slot: "e", board,
    chains: [[{ side: "A", hero: "aurelle", key: "E", target: { side: "B", lane: 0 }, meta: { manaSpentThisTurn: 25 } }]],
  },
  {
    name: "E · đồng đội Q trước: M = 50",
    slot: "e", board,
    setup: ({ unit }) => { unit("A", "mirri").hp -= 80; },
    chains: [
      [{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 1 } }],
      [{ side: "A", hero: "aurelle", key: "E", target: { side: "B", lane: 4 }, meta: { manaSpentThisTurn: 50 } }],
    ],
  },
  {
    name: "R · Sunbeam: 120 mana, tia chéo từ trên",
    slot: "r", board,
    chains: [[{ side: "A", hero: "aurelle", key: "R", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "R rồi E · lượt dồn M = 145",
    slot: "r", board,
    chains: [
      [{ side: "A", hero: "aurelle", key: "R", target: { side: "B", lane: 2 } }],
      [{ side: "A", hero: "aurelle", key: "E", target: { side: "B", lane: 4 }, meta: { manaSpentThisTurn: 145 } }],
    ],
  },
  {
    name: "R · địch đáp Nhanh trên Chuỗi",
    slot: "r", board: { A, B: ["pyrra", "zephyra", "valbrand", "noctua", "aurelle"] },
    chains: [[
      { side: "A", hero: "aurelle", key: "R", target: { side: "B", lane: 2 } },
      { side: "B", hero: "aurelle", key: "Q", target: { side: "A", lane: 2 } },
    ]],
  },
]);

// Mockup framing (art/aurelle/vfx/mockup): the same ten heroes as board.png, so a hit frame lines up with fx-<skill>.png.
const mock = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
defineScenarios("aurelle", [
  { name: "mockup · basic", slot: "basic", board: mock, chains: [[{ side: "A", hero: "aurelle", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "mockup · P", slot: "p", board: { A: ["aurelle", "seluna", "cinderclaw", "clasp", "kaszhra"], B: mock.B }, chains: [[{ side: "A", hero: "seluna", key: "Q", target: { side: "A", lane: 2 } }]] },
  { name: "mockup · Q", slot: "q", board: { A: mock.A, B: ["krillmaw", "mordrek", "malus", "mirri", "lirien"] }, /* Lirien reflects Q: he stands out of the way */ chains: [[{ side: "A", hero: "aurelle", key: "Q", target: { side: "B", lane: 1 } }]] },
  { name: "mockup · E", slot: "e", board: mock, chains: [[{ side: "A", hero: "aurelle", key: "E", target: { side: "B", lane: 2 }, meta: { manaSpentThisTurn: 50 } }]] },
  { name: "mockup · R", slot: "r", board: mock, chains: [[{ side: "A", hero: "aurelle", key: "R", target: { side: "B", lane: 2 } }]] },
  // every lane, every corner: left corner (lane 1), right corner (lane 5), longest diagonal (Lirien stands in lane 3: he reflects Q)
  ...(["basic", "Q", "E", "R"] as const).flatMap((k) => {
    const B = ["krillmaw", "mirri", "lirien", "malus", "mordrek"];
    const meta = k === "E" ? { manaSpentThisTurn: 50 } : undefined;
    const A0 = ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], A4 = ["kaszhra", "clasp", "cinderclaw", "borvik", "aurelle"];
    const one = (name: string, A: string[], lane: number) => ({ name, slot: k.toLowerCase(), board: { A, B }, chains: [[{ side: "A" as const, hero: "aurelle", key: k, target: { side: "B" as const, lane }, ...(meta ? { meta } : {}) }]] });
    return [one(`corner · ${k} left`, A0, 0), one(`corner · ${k} right`, A4, 4), one(`corner · ${k} diag`, A0, 4)];
  }),
]);

// Targets follow the UNIT (owner 2026-12-04/05, "Khoá theo tướng"; verified headless 2026-12-05 with _work/sim-follow.ts; the basic
// always hits the opposite card, so only Q and E can prove it): Aurelle locks a skill on Malus (B lane 1); the enemy Ravessa
// (B lane 2) answers with Buoc Bong at Borvik and swaps lanes with Malus first, so Malus stands in lane 2 when Aurelle's link
// resolves; the shot must land on Malus there (template: borvik follow · basic). Leafstep is a redirect: never used here.
const followB = ["krillmaw", "malus", "ravessa", "mirri", "mordrek"];
defineScenarios("aurelle", (["Q", "E"] as const).map((k) => ({
  name: `aurelle follow · ${k}, Malus moves first`, slot: k.toLowerCase(), board: { A: mock.A, B: followB },
  chains: [[
    { side: "A" as const, hero: "aurelle", key: k, target: { side: "B" as const, lane: 1 }, ...(k === "E" ? { meta: { manaSpentThisTurn: 50 } } : {}) },
    { side: "B" as const, hero: "ravessa", key: "E" as const, target: { side: "A" as const, lane: 1 } },
  ]],
})));
