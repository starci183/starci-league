// Tiffany scenarios (vfx-gen concept): an ally is hurt first so every damage she deals also shows the Fan Love heal hop.
// Imported by variants/tiffany-vc.ts to keep this lane out of the shared scenario import list.
import { defineScenarios } from "../scenarios";

const A = ["seluna", "mirri", "tiffany", "lirien", "ravessa"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];
const board = { A, B };
const hurt = ({ unit }: { unit: (side: "A" | "B", hero: string) => { hp: number } }): void => { unit("A", "mirri").hp -= 150; };

defineScenarios("tiffany", [
  {
    name: "Đánh thường · nốt nhạc nhỏ", slot: "basic", board, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "P · Fan Love hồi cho đồng minh yếu nhất", slot: "p", board, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · Encore Note nảy sang địch thứ hai", slot: "q", board, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "Q", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "E · Healing Ballad mọi địch", slot: "e", board, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "E" }]],
  },
  {
    name: "R · Grand Concert mọi địch", slot: "r", board, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "R" }]],
  },
]);

// ---- corner scenarios (every lane, every corner): Tiffany at A0 and A4; basic and Q aim at the far opposite corner (the longest diagonal) ----
type Corner = { where: string; board: { A: string[]; B: string[] }; far: number };
const CORNERS: Corner[] = [
  { where: "dưới trái (A0)", board: { A: ["tiffany", "mirri", "seluna", "lirien", "ravessa"], B }, far: 4 },
  { where: "dưới phải (A4)", board: { A: ["seluna", "mirri", "lirien", "ravessa", "tiffany"], B }, far: 0 },
];
defineScenarios(
  "tiffany",
  CORNERS.flatMap(({ where, board: cb, far }) => [
    { name: `corner · basic ${where}`, slot: "basic", board: cb, setup: hurt, chains: [[{ side: "A" as const, hero: "tiffany", key: "basic" as const, target: { side: "B" as const, lane: far } }]] },
    { name: `corner · Q ${where}`, slot: "q", board: cb, setup: hurt, chains: [[{ side: "A" as const, hero: "tiffany", key: "Q" as const, target: { side: "B" as const, lane: far } }]] },
    { name: `corner · E ${where}`, slot: "e", board: cb, setup: hurt, chains: [[{ side: "A" as const, hero: "tiffany", key: "E" as const }]] },
    { name: `corner · R ${where}`, slot: "r", board: cb, setup: hurt, chains: [[{ side: "A" as const, hero: "tiffany", key: "R" as const }]] },
  ]),
);

// Targets follow the unit (owner 2026-12-04): Tiffany's Q is locked on Malus (B lane 1); the ENEMY Ravessa (B lane 2) answers with
// Buoc Bong (a plain move, not a redirect like Leafstep) and swaps with Malus, so Malus stands in lane 2 when the Q resolves; the note
// must fly to Malus at his NEW card (read from the unit when it plays), never to lane 1. Template: borvik "follow · basic".
defineScenarios("tiffany", [
  {
    name: "swap · Q", slot: "q", board: { A, B: ["krillmaw", "malus", "ravessa", "mirri", "mordrek"] }, setup: hurt,
    chains: [[{ side: "A", hero: "tiffany", key: "Q", target: { side: "B", lane: 1 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 1 } }]],
  },
]);
