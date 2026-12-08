// Noctua's new kit (docs/heroes/noctua.md, 02/12) through the real engine. Imported by variants/noctua-vc.ts so the shared
// scenarios/all.ts stays untouched. Owl Eyes' dice are forced with the hidden dodge-chance stack `noctua.rRamp` (+1 = always dodges,
// -1 = never; the engine clears it when the chain ends). The opposite enemy (Valbrand, lane 2) attacks her, so Q and E windows open.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "seluna", "noctua", "rinka", "lirien"];
const B = ["pyrra", "zephyra", "valbrand", "krillmaw", "mirri"];
const hit = { side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } } as const;

defineScenarios("noctua", [
  { name: "Noctua · Đánh thường kim đâm", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "noctua", key: "basic", target: { side: "B", lane: 2 } }]] },
  {
    name: "Noctua · P Owl Eyes né rồi đâm trả",
    slot: "p", board: { A, B },
    setup: ({ unit }) => { unit("A", "noctua").stacks["noctua.rRamp"] = 1; },
    chains: [[hit]],
  },
  {
    name: "Noctua · Q Needle Thrust sau khi né",
    slot: "q", board: { A, B },
    setup: ({ unit }) => { unit("A", "noctua").stacks["noctua.rRamp"] = 1; },
    chains: [[hit, { side: "A", hero: "noctua", key: "Q" }]],
  },
  {
    name: "Noctua · E Night Glide lướt khỏi đòn",
    slot: "e", board: { A, B },
    setup: ({ unit }) => { unit("A", "noctua").stacks["noctua.rRamp"] = -1; },
    chains: [[hit, { side: "A", hero: "noctua", key: "E" }]],
  },
  {
    name: "Noctua · R Moonlit Ball ép đánh thường",
    slot: "r", board: { A, B },
    setup: ({ world, unit }) => {
      // Deterministic: her Attack is so high every forced attack is dodged (dodge chance p1 + p2 x Attack > 1); Valbrand has the Health to take
      // the counter-stabs, so the clip shows three full exchanges.
      unit("A", "noctua").base.ad = 1200;
      const foe = unit("B", "valbrand");
      foe.base.maxHp = 5000; foe.hp = 5000;
      const hand = world.state.players.B.hand;
      for (const cid of ["vfx-n1", "vfx-n2", "vfx-n3"]) hand.push({ cid, kind: "attack" });
    },
    chains: [[{ side: "A", hero: "noctua", key: "R" }]],
  },
]);

// ---- corner scenarios (every lane, every corner): Noctua is a fighter, so only the opposite lane matters ----
type SideId = "A" | "B";
const MATES = ["aurelle", "seluna", "rinka", "lirien"];
const FOES = ["pyrra", "zephyra", "krillmaw", "mirri"];
/** A board where Noctua stands on `side` in `lane`, and Valbrand stands opposite her. */
const cornerBoard = (side: SideId, lane: number): { A: string[]; B: string[] } => {
  const mine = [...MATES];
  mine.splice(lane, 0, "noctua");
  const theirs = [...FOES];
  theirs.splice(lane, 0, "valbrand");
  return side === "A" ? { A: mine, B: theirs } : { A: theirs, B: mine };
};
const SPOTS: { where: string; side: SideId; lane: number }[] = [
  { where: "dưới trái (A0)", side: "A", lane: 0 },
  { where: "dưới phải (A4)", side: "A", lane: 4 },
  { where: "trên giữa (B2)", side: "B", lane: 2 },
  { where: "trên trái (B0)", side: "B", lane: 0 },
];
const other = (s: SideId): SideId => (s === "A" ? "B" : "A");

defineScenarios(
  "noctua",
  SPOTS.flatMap(({ where, side, lane }) => {
    const foe = other(side);
    const hitAt = { side: foe, hero: "valbrand", key: "basic", target: { side, lane } } as const;
    return [
      {
        name: `corner · basic ${where}`,
        slot: "basic",
        board: cornerBoard(side, lane),
        chains: [[{ side, hero: "noctua", key: "basic", target: { side: foe, lane } }]],
      },
      {
        name: `corner · P ${where}`,
        slot: "p",
        board: cornerBoard(side, lane),
        setup: ({ unit }) => { unit(side, "noctua").stacks["noctua.rRamp"] = 1; },
        chains: [[hitAt]],
      },
      {
        name: `corner · Q ${where}`,
        slot: "q",
        board: cornerBoard(side, lane),
        setup: ({ unit }) => { unit(side, "noctua").stacks["noctua.rRamp"] = 1; },
        chains: [[hitAt, { side, hero: "noctua", key: "Q" }]],
      },
      {
        name: `corner · E ${where}`,
        slot: "e",
        board: cornerBoard(side, lane),
        setup: ({ unit }) => { unit(side, "noctua").stacks["noctua.rRamp"] = -1; },
        chains: [[hitAt, { side, hero: "noctua", key: "E" }]],
      },
      {
        name: `corner · R ${where}`,
        slot: "r",
        board: cornerBoard(side, lane),
        setup: ({ world, unit }) => {
          unit(side, "noctua").base.ad = 1200;
          const v = unit(foe, "valbrand");
          v.base.maxHp = 5000; v.hp = 5000;
          const hand = world.state.players[foe].hand;
          for (const cid of ["vfx-n1", "vfx-n2", "vfx-n3"]) hand.push({ cid, kind: "attack" });
        },
        chains: [[{ side, hero: "noctua", key: "R" }]],
      },
    ];
  }),
);

// Targets follow the unit: Rinka swaps Noctua into another lane first, then Noctua attacks the enemy now opposite her (the effect must land on that real card).
defineScenarios("noctua", [
  {
    name: "follow · Noctua bị Rinka đổi làn rồi đánh",
    slot: "basic",
    board: { A: ["rinka", "noctua", "aurelle", "seluna", "lirien"], B: ["valbrand", "pyrra", "zephyra", "krillmaw", "mirri"] },
    chains: [
      [{ side: "A", hero: "rinka", key: "E" }],
      [{ side: "A", hero: "noctua", key: "basic" }],
    ],
  },
]);

// Targets follow the unit (enemy side): enemy Ravessa's E swaps her into the lane opposite Noctua (Valbrand moves to Ravessa's old lane), then she attacks and Noctua answers with Q;
// the counter-stab must land on the card where Ravessa NOW stands, never on the lane she left.
defineScenarios("noctua", [
  {
    name: "follow · Ravessa địch đổi chỗ kẻ bị Q nhắm",
    slot: "q",
    board: { A, B: ["pyrra", "ravessa", "valbrand", "krillmaw", "mirri"] },
    setup: ({ unit }) => { unit("A", "noctua").stacks["noctua.rRamp"] = 1; },
    chains: [[{ side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }], [{ side: "B", hero: "ravessa", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "noctua", key: "Q" }]],
  },
]);
