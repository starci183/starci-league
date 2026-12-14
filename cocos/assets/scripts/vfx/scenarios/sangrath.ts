// Scenarios of Sangrath (owner 2026-12-02 kit): every skill and each basic pays his current HP; a fighter, he hits only the enemy
// opposite. E is a Quick blood Shield against a single-target attack (no damage back); R pays half his HP for the Demon form.
// Imported by heroes/sangrath.ts.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "seluna", "sangrath", "lirien", "rinka"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];

defineScenarios("sangrath", [
  { name: "Đánh thường · trả Máu, chém kẻ đối diện, hút máu", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "sangrath", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Q · Blood Slash", slot: "q", board: { A, B }, chains: [[{ side: "A", hero: "sangrath", key: "Q" }]] },
  { name: "P + R · Blood Price & Demon Reborn", slot: "p", board: { A, B }, chains: [
    [{ side: "A", hero: "sangrath", key: "basic", target: { side: "B", lane: 2 } }],
    [{ side: "A", hero: "sangrath", key: "R" }],
  ] },
  { name: "Q · Khiên chặn hết, không hồi", slot: "q", board: { A, B }, setup: ({ unit }) => { unit("B", "valbrand").shield = 500; }, chains: [[{ side: "A", hero: "sangrath", key: "Q" }]] },
  {
    name: "Q · ở nửa Máu (Công và hút máu cao)",
    slot: "q",
    board: { A, B },
    setup: ({ unit }) => {
      unit("A", "sangrath").hp = 210;
    },
    chains: [[{ side: "A", hero: "sangrath", key: "Q" }]],
  },
  {
    name: "E · Khiên máu đáp đòn đánh của Valbrand",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "sangrath", key: "E" }]],
  },
  {
    name: "E · đáp Q của Pyrra",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "sangrath", key: "E" }]],
  },
  { name: "R · hoá Quỷ (chỉ R)", slot: "r", board: { A, B }, chains: [[{ side: "A", hero: "sangrath", key: "R" }]] },
  { name: "R · hoá Quỷ, rồi Q", slot: "r", board: { A, B }, chains: [[{ side: "A", hero: "sangrath", key: "R" }], [{ side: "A", hero: "sangrath", key: "Q" }]] },
  // ---- added 2026-12-05 (VFX lead): P once, every corner (a fighter hits only the opposite lane), shield break, target follows the unit ----
  { name: "P · Giá Máu (một phát đánh thường)", slot: "p", board: { A, B }, chains: [[{ side: "A", hero: "sangrath", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "E · khiên vỡ (Máu thấp, Q của Pyrra phá hết khiên)", slot: "e", board: { A, B }, setup: ({ unit }) => { unit("A", "sangrath").hp = 120; }, chains: [[{ side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "sangrath", key: "E" }]] },
  // Target follows the unit (owner 2026-12-04; template scenarios/borvik.ts): the basic is locked on Valbrand (opposite, B lane 2); the
  // enemy Ravessa (B lane 3) answers with Buoc Bong aimed at Sangrath and swaps with Valbrand, so Valbrand stands in lane 3 when the
  // basic resolves; the chop must land on Valbrand there (Leafstep is a redirect, never use it for this proof).
  { name: "follow · đánh thường, Valbrand đổi chỗ trước", slot: "basic", board: { A, B: ["pyrra", "zephyra", "valbrand", "ravessa", "mirri"] }, chains: [[{ side: "A", hero: "sangrath", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]] },
  { name: "follow · Q, Valbrand đổi chỗ trước", slot: "q", board: { A, B: ["pyrra", "zephyra", "valbrand", "ravessa", "mirri"] }, chains: [[{ side: "A", hero: "sangrath", key: "Q" }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]] },
  ...([0, 4] as const).flatMap((lane) => {
    const a = ["aurelle", "seluna", "lirien", "rinka"];
    a.splice(lane, 0, "sangrath");
    const where = lane === 0 ? "góc trái (làn 1)" : "góc phải (làn 5)";
    return [
      { name: `Đánh thường · ${where}`, slot: "basic", board: { A: a, B }, chains: [[{ side: "A" as const, hero: "sangrath", key: "basic" as const, target: { side: "B" as const, lane } }]] },
      { name: `Q · ${where}`, slot: "q", board: { A: a, B }, chains: [[{ side: "A" as const, hero: "sangrath", key: "Q" as const }]] },
      { name: `E · ${where}`, slot: "e", board: { A: a, B }, chains: [[{ side: "B" as const, hero: B[lane], key: "basic" as const, target: { side: "A" as const, lane } }, { side: "A" as const, hero: "sangrath", key: "E" as const }]] },
      { name: `R · ${where}`, slot: "r", board: { A: a, B }, chains: [[{ side: "A" as const, hero: "sangrath", key: "R" as const }]] },
    ];
  }),
]);
