// Rinka's real-engine gallery scenarios (variant rinka-vc). Rinka stands opposite lane 2; E swaps her with the ally in lane 0.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "rinka", "clasp", "lirien"];
const B = ["pyrra", "zephyra", "valbrand", "noctua", "mirri"];
const board = { A, B };

defineScenarios("rinka", [
  { name: "Danh thuong · lua ho ly", slot: "basic", board, chains: [[{ side: "A", hero: "rinka", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Q · Fan Gust", slot: "q", board, chains: [[{ side: "A", hero: "rinka", key: "Q", target: { side: "B", lane: 2 } }]] },
  { name: "E · Spirit Swap", slot: "e", board, chains: [[{ side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 0 } }]] },
  { name: "R · Enthrall", slot: "r", board, chains: [[{ side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 3 } }]] },
]);

// Mockup framing (art/rinka/vfx/mockup, lead 2026-12-04): the board of the lead's mockup frames, one hit per skill.
defineScenarios("rinka", [
  { name: "mockup · basic", slot: "basic", board, chains: [[{ side: "A", hero: "rinka", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "mockup · Q", slot: "q", board, chains: [[{ side: "A", hero: "rinka", key: "Q", target: { side: "B", lane: 3 } }]] },
  { name: "mockup · E", slot: "e", board, chains: [[{ side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 0 } }]] },
  { name: "mockup · R", slot: "r", board, chains: [[{ side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 3 } }]] },
  // every lane, every corner: left corner (lane 1), right corner (lane 5), longest diagonal (Rinka lane 1 -> foe lane 5)
  ...(["basic", "Q", "R"] as const).flatMap((k) => {
    const A0 = ["rinka", "aurelle", "borvik", "clasp", "lirien"];
    const A4 = ["lirien", "clasp", "borvik", "aurelle", "rinka"];
    const one = (name: string, AA: string[], lane: number) => ({ name, slot: k.toLowerCase(), board: { A: AA, B }, chains: [[{ side: "A" as const, hero: "rinka", key: k, target: { side: "B" as const, lane } }]] });
    return [one(`corner · ${k} left`, A0, 0), one(`corner · ${k} right`, A4, 4), ...(k === "basic" ? [] : [one(`corner · ${k} diag`, A0, 4)])];
  }),
  // E at the corners: Rinka in lane 1 swaps with the ally in lane 2, Rinka in lane 5 with the ally in lane 4
  { name: "corner · E left", slot: "e", board: { A: ["rinka", "aurelle", "borvik", "clasp", "lirien"], B }, chains: [[{ side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 1 } }]] },
  { name: "corner · E right", slot: "e", board: { A: ["lirien", "clasp", "borvik", "aurelle", "rinka"], B }, chains: [[{ side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 3 } }]] },
]);

// Targets follow the UNIT (owner 2026-12-04): Rinka aims Q / R at Kaszhra (B lane 3); Ravessa answers with E and trades lanes with her (same setup as Lirien's swap-q; Sylvaren's Leafstep redirects to the ally instead, so it is not a follow test)
// with her first; the Q / R then lands on Kaszhra's NEW slot (lane 1). Verified headless via simulateScenario (art/rinka/vfx/_work/sim.ts).
const BS = ["krillmaw", "ravessa", "malus", "kaszhra", "mordrek"];
defineScenarios("rinka", [
  { name: "follow · Q, target swaps first", slot: "q", board: { A, B: BS }, chains: [[{ side: "A", hero: "rinka", key: "Q", target: { side: "B", lane: 3 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 3 } }]] },
  { name: "follow · R, target swaps first", slot: "r", board: { A, B: BS }, chains: [[{ side: "A", hero: "rinka", key: "R", target: { side: "B", lane: 3 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 3 } }]] },
]);

// P Hồ Ly Lướt: Rinka changes lane (E swaps her with the ally in lane 0), so she gains the fox-dash charge.
defineScenarios("rinka", [
  { name: "P · Hồ Ly Lướt (đổi đường bằng E)", slot: "p", board, chains: [[{ side: "A", hero: "rinka", key: "E", target: { side: "A", lane: 0 } }]] },
]);
