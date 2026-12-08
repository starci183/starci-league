// Mirri's real-engine gallery stories. Imported by heroes/mirri.ts to stay inside this hero's lane.
// Full five-hero rows; a downed opposite remains in its lane. No target is invented in the summon slot.
import { defineScenarios, type ScenarioDef } from "../scenarios";

const A = ["aurelle", "rinka", "mirri", "noctua", "pyrra"];
const foes = (opposite = "lirien"): string[] => ["kaszhra", "seluna", opposite, "velothur", "sangrath"];
type Setup = NonNullable<ScenarioDef["setup"]>;
const injured: Setup = ({ unit }) => { unit("A", "mirri").hp = 140; };
// Seed the real RNG, not the passive chance. 7's first roll succeeds at the approved 25% rate.
const wish = (deckCard: boolean): Setup => ({ world }) => {
  world.state.rngSeed = 7;
  world.state.players.A.deck = deckCard
    ? [{ cid: "mirri-wish-deck-r", kind: "skill", heroId: "mirri", skillId: "mirri.r" }]
    : [];
};

defineScenarios("mirri", [
  {
    name: "Đánh thường · tia phép nhỏ", slot: "basic", board: { A, B: foes() },
    chains: [[{ side: "A", hero: "mirri", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · chọn địch khác đường", slot: "q", board: { A, B: foes() },
    chains: [[{ side: "A", hero: "mirri", key: "Q", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "E · trúng đối diện rồi hồi máu", slot: "e", board: { A, B: foes() }, setup: injured,
    chains: [[{ side: "A", hero: "mirri", key: "E" }]],
  },
  {
    name: "E · đầy máu, không bịa nhịp hồi", slot: "e", board: { A, B: foes() },
    chains: [[{ side: "A", hero: "mirri", key: "E" }]],
  },
  {
    name: "P · Q câu Copycat từ bộ bài", slot: "p", board: { A, B: foes() }, setup: wish(true),
    chains: [[{ side: "A", hero: "mirri", key: "Q", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "P · E tạo Copycat khi bộ hết R", slot: "p", board: { A, B: foes() },
    setup: (api) => { wish(false)(api); injured(api); },
    chains: [[{ side: "A", hero: "mirri", key: "E" }]],
  },
  {
    name: "R · sao chép Lirien đánh nhiều địch", slot: "r", board: { A, B: foes() },
    chains: [[{ side: "A", hero: "mirri", key: "R" }]],
  },
  {
    name: "R · Quick đáp Q địch, sao chép Lirien", slot: "r", board: { A, B: foes() },
    chains: [[
      { side: "B", hero: "seluna", key: "Q", target: { side: "A", lane: 2 } },
      { side: "A", hero: "mirri", key: "R" },
    ]],
  },
  {
    name: "R · hai Copycat Quick cùng chuỗi", slot: "r", board: { A, B: foes() },
    chains: [[
      { side: "B", hero: "seluna", key: "Q", target: { side: "A", lane: 2 } },
      { side: "A", hero: "mirri", key: "R" },
      { side: "A", hero: "mirri", key: "R" },
    ]],
  },
  {
    name: "R · sao chép hồi máu cả đội giữa chuỗi", slot: "r",
    board: { A, B: ["kaszhra", "lirien", "seluna", "velothur", "sangrath"] },
    setup: ({ unit }) => { for (const hero of A) unit("A", hero).hp = 140; },
    chains: [[
      { side: "B", hero: "lirien", key: "Q", target: { side: "A", lane: 2 } },
      { side: "A", hero: "mirri", key: "R" },
    ]],
  },
  {
    // Regression probe: the shared runner currently chooses its first legal action, with no inner target.
    // Once it forwards the copied skill's target choice this produces the original R's single hit.
    name: "R · sao chép R chọn một địch", slot: "r", board: { A, B: foes("valbrand") },
    chains: [[{ side: "A", hero: "mirri", key: "R" }]],
  },
  {
    name: "R · sao chép Cây vào ô triệu hồi", slot: "r", board: { A, B: foes("malus") },
    chains: [[{ side: "A", hero: "mirri", key: "R" }]],
  },
  {
    name: "R · Mirri đối diện: không dùng được", slot: "r", board: { A, B: foes("mirri") },
    chains: [[{ side: "A", hero: "mirri", key: "R" }]],
  },
  {
    name: "R · đối diện gục: không dùng được", slot: "r", board: { A, B: foes() },
    setup: ({ unit }) => { const foe = unit("B", "lirien"); foe.hp = 0; foe.respawnRound = 8; },
    chains: [[{ side: "A", hero: "mirri", key: "R" }]],
  },
]);

// Mockup framing (art/mirri/vfx/mockup, board.png): the same ten heroes as board.png, Mirri TOP row lane 4 (side B, lane 3),
// casting DOWN, so a recorded hit frame lines up 1:1 with fx-<skill>.png. Then every lane, every corner, on both sides.
const mock = { A: ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "mordrek"] };
const wishB: Setup = ({ world }) => {
  world.state.rngSeed = 7;
  world.state.players.B.deck = [{ cid: "mirri-wish-deck-rb", kind: "skill", heroId: "mirri", skillId: "mirri.r" }];
};
// Seed 2: the first six rolls all miss 25%, so a basic/Q/E/R clip never carries a nested Wishing Glass (a skill clip shows only that skill).
const noWish: Setup = ({ world }) => { world.state.rngSeed = 2; };
const injuredB: Setup = ({ unit, world }) => { unit("B", "mirri").hp = 140; world.state.rngSeed = 2; };
defineScenarios("mirri", [
  { name: "mirri mockup · basic", slot: "basic", board: mock, setup: noWish, chains: [[{ side: "B", hero: "mirri", key: "basic", target: { side: "A", lane: 4 } }]] },
  { name: "mirri mockup · P", slot: "p", board: mock, setup: wishB, chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 1 } }]] },
  { name: "mirri mockup · Q", slot: "q", board: mock, setup: noWish, chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 1 } }]] },
  { name: "mirri mockup · E", slot: "e", board: mock, setup: injuredB, chains: [[{ side: "B", hero: "mirri", key: "E" }]] },
  { name: "mirri mockup · R", slot: "r", board: mock, setup: noWish, chains: [[{ side: "B", hero: "mirri", key: "R" }]] },
  // Corners: Mirri in lane 1 / 3 / 5 of the bottom row (side A, casting UP) and lane 1 of the top row (side B, casting DOWN).
  ...(["basic", "P", "Q", "E", "R"] as const).flatMap((k) => {
    const slot = k === "basic" ? "basic" : k.toLowerCase();
    const B = ["krillmaw", "seluna", "malus", "velothur", "mordrek"];
    const A0 = ["mirri", "borvik", "cinderclaw", "clasp", "kaszhra"], A2 = ["kaszhra", "borvik", "mirri", "clasp", "aurelle"], A4 = ["kaszhra", "borvik", "cinderclaw", "clasp", "mirri"];
    const aim = k === "basic" || k === "Q" || k === "P";
    // P is seen through a Q that draws the Copycat from the deck (seeded passive roll)
    const key = k === "P" ? "Q" : k;
    const setup = k === "P" ? wish(true) : noWish;
    const setupB = k === "P" ? wishB : noWish;
    const one = (name: string, A: string[], lane: number) => ({ name, slot, board: { A, B }, setup,
      chains: [[{ side: "A" as const, hero: "mirri", key, ...(aim ? { target: { side: "B" as const, lane } } : {}) }]] });
    const top = (name: string, lane: number) => ({ name, slot, board: { A: mock.A, B: ["mirri", "lirien", "malus", "velothur", "mordrek"] }, setup: setupB,
      chains: [[{ side: "B" as const, hero: "mirri", key, ...(aim ? { target: { side: "A" as const, lane } } : {}) }]] });
    return [one(`mirri corner · ${k} left`, A0, 0), one(`mirri corner · ${k} middle`, A2, 2), one(`mirri corner · ${k} right`, A4, 4), one(`mirri corner · ${k} diag`, A0, 4), top(`mirri corner · ${k} top-left diag`, 4)];
  }),
  // Targets follow the UNIT (owner 2026-12-04): Sylvaren answers with Leafstep (E) and trades lanes first; Mirri's skill must land on his NEW slot.
  { name: "mirri swap · Q follows Sylvaren", slot: "q", board: { A: ["aurelle", "sylvaren", "cinderclaw", "clasp", "kaszhra"], B: mock.B },
    chains: [[{ side: "B", hero: "mirri", key: "Q", target: { side: "A", lane: 1 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 3 } }]] },
  { name: "mirri swap · E follows Sylvaren", slot: "e", board: { A: ["aurelle", "borvik", "cinderclaw", "sylvaren", "kaszhra"], B: mock.B }, setup: injuredB,
    chains: [[{ side: "B", hero: "mirri", key: "E" }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 1 } }]] },
]);
