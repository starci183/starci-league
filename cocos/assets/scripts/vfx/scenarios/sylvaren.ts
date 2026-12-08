// Scenarios of Sylvaren (owner 2026-12-02 kit): basic, Q and R plant Arrow Marks on enemy slots (no damage now), E answers a
// single-target attack by dashing lanes with an ally and leaving a snare (a passive mark) on the attacker's slot; R is a volley
// of arrows into the slot opposite and the two beside it (no vines, no Root). The marks detonate at his
// side's next Standby (one "sylvaren_mark" wave per stack, passive -> Q -> R): the gallery plays a wave with the extra key
// "Dấu Tên nổ" (scenarios do not end turns yet). Imported by heroes/sylvaren.ts.
import { defineScenarios } from "../scenarios";

// No tank on his side: a tank pulls single-target attacks and skills onto itself (role privilege), so Sylvaren would never
// be the one targeted and Leafstep (E) could not answer.
const A = ["aurelle", "ravessa", "sylvaren", "lirien", "rinka"];
const B = ["pyrra", "zephyra", "noctua", "valbrand", "mirri"];

defineScenarios("sylvaren", [
  { name: "Đánh thường · cắm Dấu Tên lên ô địch", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "basic", target: { side: "B", lane: 1 } }]] },
  { name: "Q · một mũi tên gai vào ô", slot: "q", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 2 } }]] },
  {
    name: "Q · cắm dấu Q, rồi đánh thường cùng ô",
    slot: "q",
    board: { A, B },
    chains: [[{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 3 } }], [{ side: "A", hero: "sylvaren", key: "basic", target: { side: "B", lane: 3 } }]],
  },
  {
    name: "E · bị Pyrra nhắm, lướt đổi đường với Ravessa, đặt bẫy",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 1 } }]],
  },
  {
    name: "E · đáp chiêu Q của Pyrra",
    slot: "e",
    board: { A, B },
    chains: [[{ side: "B", hero: "pyrra", key: "Q", target: { side: "A", lane: 2 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 3 } }]],
  },
  { name: "R · loạt tên cắm ba ô trước mặt", slot: "r", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "R" }]] },
  {
    name: "R · sau Q và đánh thường (ba chồng trên ô giữa)",
    slot: "r",
    board: { A, B },
    chains: [
      [{ side: "A", hero: "sylvaren", key: "basic", target: { side: "B", lane: 2 } }],
      [{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 2 } }],
      [{ side: "A", hero: "sylvaren", key: "R" }],
    ],
  },
]);

// Mockup framing (art/sylvaren/vfx/mockup, lead 2026-12-04): the same ten heroes as board.png, so a hit frame lines up with
// fx-<skill>.png. P (the mark bursting at Standby) has no engine scenario: the recorder plays the key "sylvaren_mark".
defineScenarios("sylvaren", [
  { name: "mockup · basic", slot: "basic", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "mockup · Q", slot: "q", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 1 } }]] },
  { name: "mockup · E", slot: "e", board: { A, B }, chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 1 } }]] },
  { name: "mockup · R", slot: "r", board: { A, B }, chains: [[{ side: "A", hero: "sylvaren", key: "R" }]] },
  // every lane, every corner: left corner (lane 1), right corner (lane 5), longest diagonal
  ...(["basic", "Q", "R"] as const).flatMap((k) => {
    const A0 = ["sylvaren", "ravessa", "aurelle", "lirien", "rinka"], A4 = ["rinka", "lirien", "aurelle", "ravessa", "sylvaren"];
    const one = (name: string, AA: string[], lane: number) => ({ name, slot: k.toLowerCase(), board: { A: AA, B }, chains: [[{ side: "A" as const, hero: "sylvaren", key: k, ...(k === "R" ? {} : { target: { side: "B" as const, lane } }) }]] });
    return [one(`corner · ${k} left`, A0, 0), one(`corner · ${k} right`, A4, 4), ...(k === "R" ? [] : [one(`corner · ${k} diag`, A0, 4)])];
  }),
  // E at the corners: Sylvaren in lane 1 trades with the ally in lane 2, the attacker stands in the far corner (and back)
  { name: "corner · E left", slot: "e", board: { A: ["sylvaren", "ravessa", "aurelle", "lirien", "rinka"], B: ["mirri", "zephyra", "noctua", "valbrand", "pyrra"] }, chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 1 } }]] },
  { name: "corner · E right", slot: "e", board: { A: ["rinka", "lirien", "aurelle", "ravessa", "sylvaren"], B }, chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "sylvaren", key: "E", target: { side: "A", lane: 3 } }]] },
]);

// Targets follow the unit: Rinka's R pulls Pyrra (lane 1) in front of her (lane 5), then Sylvaren's Q hits that SAME unit in its new lane.
defineScenarios("sylvaren", [
  {
    name: "follow · Q after swap",
    slot: "q",
    board: { A: ["aurelle", "ravessa", "sylvaren", "lirien", "rinka"], B: ["pyrra", "zephyra", "noctua", "valbrand", "mirri"] },
    chains: [[{ side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 0 } }], [{ side: "A", hero: "sylvaren", key: "Q", target: { side: "B", lane: 4 } }]],
  },
]);
