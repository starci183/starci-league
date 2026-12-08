// Full-stun Solenne: every case runs real engine actions with all ten hero lanes occupied.
// Imported by heroes/solenne.ts to keep this lane out of the shared scenario import list.
import { defineScenarios } from "../scenarios";

// Solenne is the only tank: other tanks must not intercept the Quick test's intended target.
const A = ["lirien", "krillmaw", "solenne", "sylvaren", "rinka"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];

defineScenarios("solenne", [
  {
    name: "Đánh thường · vệt sáng cận chiến", slot: "basic", board: { A, B },
    chains: [[{ side: "A", hero: "solenne", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · đồng minh đánh thường thử Choáng", slot: "p", board: { A, B },
    chains: [[{ side: "A", hero: "rinka", key: "basic", target: { side: "B", lane: 4 } }]],
  },
  {
    name: "P · Lirien nhiều mảnh, tối đa ba lần thử", slot: "p", board: { A, B },
    chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · Krillmaw E rồi đánh lan", slot: "p", board: { A, B },
    chains: [
      [{ side: "A", hero: "krillmaw", key: "E" }],
      [{ side: "A", hero: "krillmaw", key: "basic", target: { side: "B", lane: 2 } }],
    ],
  },
  {
    name: "Q · Khiên Choáng kẻ đối diện", slot: "q", board: { A, B },
    chains: [[{ side: "A", hero: "solenne", key: "Q" }]],
  },
  {
    name: "Q → đồng minh đánh địch đang Choáng", slot: "p", board: { A, B },
    chains: [
      [{ side: "A", hero: "solenne", key: "Q" }],
      [{ side: "A", hero: "lirien", key: "basic", target: { side: "B", lane: 2 } }],
    ],
  },
  {
    name: "Q → Solenne đánh địch đang Choáng", slot: "p", board: { A, B },
    chains: [
      [{ side: "A", hero: "solenne", key: "Q" }],
      [{ side: "A", hero: "solenne", key: "basic", target: { side: "B", lane: 2 } }],
    ],
  },
  {
    name: "E · Quick chặn đòn đánh thường", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 2 } },
      { side: "A", hero: "solenne", key: "E" },
    ]],
  },
  {
    name: "E · Quick chặn chiêu đơn mục tiêu", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 2 } },
      { side: "A", hero: "solenne", key: "E" },
    ]],
  },
  {
    name: "E · kéo chiêu nhắm đồng minh liền kề rồi phản kích", slot: "e", board: { A, B },
    chains: [[
      { side: "B", hero: "zephyra", key: "Q", target: { side: "A", lane: 1 } },
      { side: "A", hero: "solenne", key: "E" },
    ]],
  },
  {
    name: "R · chọn đường giữa, Choáng hai bên", slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "solenne", key: "R", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "R · chọn đường biên trái", slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "solenne", key: "R", target: { side: "B", lane: 0 } }]],
  },
  {
    name: "R · chọn đường biên phải", slot: "r", board: { A, B },
    chains: [[{ side: "A", hero: "solenne", key: "R", target: { side: "B", lane: 4 } }]],
  },
]);

// Corner lanes (look.md "every lane, every corner"): Solenne is a melee tank and hits only the card opposite her, so the corners are
// lane 1 vs lane 1 and lane 5 vs lane 5. E: Solenne and the attacker both stand in lane 1 (Pyrra) / lane 5 (Mirri).
const A0 = ["solenne", "krillmaw", "lirien", "sylvaren", "rinka"];
const A4 = ["lirien", "krillmaw", "sylvaren", "rinka", "solenne"];
defineScenarios("solenne", [
  { name: "corner · basic L1", slot: "basic", board: { A: A0, B }, chains: [[{ side: "A", hero: "solenne", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "corner · basic L5", slot: "basic", board: { A: A4, B }, chains: [[{ side: "A", hero: "solenne", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "corner · Q L1", slot: "q", board: { A: A0, B }, chains: [[{ side: "A", hero: "solenne", key: "Q" }]] },
  { name: "corner · Q L5", slot: "q", board: { A: A4, B }, chains: [[{ side: "A", hero: "solenne", key: "Q" }]] },
  // P corners: Lirien's shards try the stun on the corner card (Solenne stays in the middle; P plays on the stunned card)
  { name: "corner · P L1", slot: "p", board: { A, B }, chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "corner · P L5", slot: "p", board: { A, B }, chains: [[{ side: "A", hero: "lirien", key: "Q", target: { side: "B", lane: 4 } }]] },
  {
    name: "corner · E attacker L1", slot: "e", board: { A: A0, B },
    chains: [[{ side: "B", hero: "pyrra", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "solenne", key: "E" }]],
  },
  {
    name: "corner · E attacker L5", slot: "e", board: { A: A4, B },
    chains: [[{ side: "B", hero: "mirri", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "solenne", key: "E" }]],
  },
]);

// Targets follow the UNIT (owner 2026-12-04): Solenne hits Sylvaren (lane 3 of her opposite row), who answers with Leafstep (E) and trades lanes with the
// ally in lane 2 first; her basic / Q must then land on his NEW slot. No other tank on the board (it would pull the single target).
const AS = ["lirien", "krillmaw", "solenne", "aurelle", "rinka"];
const BS = ["pyrra", "zephyra", "sylvaren", "noctua", "mirri"];
defineScenarios("solenne", [
  {
    name: "swap · basic, target swaps first", slot: "basic", board: { A: AS, B: BS },
    chains: [[{ side: "A", hero: "solenne", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 1 } }]],
  },
  {
    name: "swap · Q, target swaps first", slot: "q", board: { A: AS, B: BS },
    chains: [[{ side: "A", hero: "solenne", key: "Q" }, { side: "B", hero: "sylvaren", key: "E", target: { side: "B", lane: 1 } }]],
  },
]);
