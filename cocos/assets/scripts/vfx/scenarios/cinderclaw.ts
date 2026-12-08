// Cinderclaw's kit through the real engine (E is Quick: it answers an enemy basic attack aimed at her; R needs no target).
// Imported by variants/cinderclaw-vc.ts so the shared scenarios/all.ts stays untouched.
import { defineScenarios } from "../scenarios";

const A = ["aurelle", "borvik", "cinderclaw", "clasp", "kaszhra"];
const B = ["krillmaw", "lirien", "malus", "mirri", "mordrek"];
const board = { A, B };
// Q: Cinderclaw one lane left and Lirien, Malus, Mirri in lanes 0-2, so the engine's first three-target choice is the mockup's trio, laid out as in the mockup (one lane to the left).
const boardQ = { A: ["aurelle", "cinderclaw", "borvik", "clasp", "kaszhra"], B: ["lirien", "malus", "mirri", "krillmaw", "mordrek"] };

// Corner tests (owner 2026-12-04): Cinderclaw in lane 1 and in lane 5 (fighters hit the opposite lane).
const at = (lane: number): { A: string[]; B: string[] } => {
  const others = ["aurelle", "lirien", "noctua", "kaszhra"];
  const A = [...others];
  A.splice(lane, 0, "cinderclaw");
  return { A, B };
};
const corner = (lane: number): { A: string[]; B: string[] } => (lane === 1 ? at(0) : { A: [...at(4).A], B });
const cornerQ = (lane: number): { A: string[]; B: string[] } => ({ A: corner(lane).A, B: ["lirien", "malus", "mirri", "krillmaw", "mordrek"] });

defineScenarios("cinderclaw", [
  { name: "Test · lane 1 · Đánh thường", slot: "basic", board: corner(1), chains: [[{ side: "A", hero: "cinderclaw", key: "basic", target: { side: "B", lane: 0 } }]] },
  { name: "Test · lane 5 · Đánh thường", slot: "basic", board: corner(5), chains: [[{ side: "A", hero: "cinderclaw", key: "basic", target: { side: "B", lane: 4 } }]] },
  { name: "Test · lane 1 · Q", slot: "q", board: cornerQ(1), chains: [[{ side: "A", hero: "cinderclaw", key: "Q", target: { side: "B", lane: 0 } }]] },
  { name: "Test · lane 5 · Q", slot: "q", board: cornerQ(5), chains: [[{ side: "A", hero: "cinderclaw", key: "Q", target: { side: "B", lane: 2 } }]] },
  { name: "Test · lane 1 · E", slot: "e", board: corner(1), chains: [[{ side: "B", hero: "krillmaw", key: "basic", target: { side: "A", lane: 0 } }, { side: "A", hero: "cinderclaw", key: "E" }]] },
  { name: "Test · lane 5 · E", slot: "e", board: corner(5), chains: [[{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 4 } }, { side: "A", hero: "cinderclaw", key: "E" }]] },
  { name: "Test · lane 1 · R", slot: "r", board: corner(1), chains: [[{ side: "A", hero: "cinderclaw", key: "R" }]] },
  { name: "Test · lane 5 · R", slot: "r", board: corner(5), chains: [[{ side: "A", hero: "cinderclaw", key: "R" }]] },
]);

defineScenarios("cinderclaw", [
  { name: "Đánh thường · quả cầu lửa", slot: "basic", board, chains: [[{ side: "A", hero: "cinderclaw", key: "basic", target: { side: "B", lane: 2 } }]] },
  { name: "Q · Flame Pipe: ba địch", slot: "q", board: boardQ, chains: [[{ side: "A", hero: "cinderclaw", key: "Q", target: { side: "B", lane: 1 } }]] },
  {
    name: "E · Magma Shell: đáp đòn đánh",
    // Noctua instead of Borvik beside him: Borvik's tank pull would take the enemy basic onto himself
    slot: "e", board: { A: ["aurelle", "noctua", "cinderclaw", "clasp", "kaszhra"], B },
    chains: [[{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "cinderclaw", key: "E" }]],
  },
  { name: "R · Eruption: cả bàn địch", slot: "r", board, chains: [[{ side: "A", hero: "cinderclaw", key: "R" }]] },
  // The target moves first: Ravessa's quick E (Bước Bóng; no tank beside him, Borvik/Clasp would pull the aim) swaps her with the unit Cinderclaw aimed at (Malus, lane 3 -> lane 5), so the fireball must land on Malus at his NEW slot.
  {
    name: "Test · mục tiêu đổi chỗ",
    slot: "basic",
    board: { A: ["aurelle", "noctua", "cinderclaw", "lirien", "kaszhra"], B: ["krillmaw", "lirien", "malus", "mirri", "ravessa"] },
    chains: [[{ side: "A", hero: "cinderclaw", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
  // Shield BREAK: E forms the shell, then enemy basics hit until one empties it; the match plays cinderclaw_shield_break once on his card after that hit, the burn gobs fly on every hit that ate into it.
  {
    name: "E · Magma Shell vỡ khiên",
    slot: "e",
    board: { A: ["aurelle", "noctua", "cinderclaw", "lirien", "kaszhra"], B },
    chains: [
      [{ side: "B", hero: "malus", key: "basic", target: { side: "A", lane: 2 } }, { side: "A", hero: "cinderclaw", key: "E" }],
      [{ side: "B", hero: "mordrek", key: "basic", target: { side: "A", lane: 2 } }],
      [{ side: "B", hero: "krillmaw", key: "basic", target: { side: "A", lane: 2 } }],
      [{ side: "B", hero: "lirien", key: "basic", target: { side: "A", lane: 2 } }],
    ],
  },
]);

// P Scrap Shell (lead brief 2026-12-05, new kit): his side's graveyard holds Q/E cards of his allies; in the Draw Phase side A chooses
// "rút chiêu" for Cinderclaw, so he takes the best graveyard Q/E as a Shell (match-fx plays cinderclaw_shell: the card rises from the
// grave, the basalt shell closes on it, it drops into the hand).
defineScenarios("cinderclaw", [
  {
    name: "P · Scrap Shell: nhặt Vỏ ở Draw Phase",
    slot: "p",
    board,
    setup: ({ world }) => {
      const g = world.state.players.A.grave;
      g.push({ cid: "scn-g1", kind: "skill", skillId: "aurelle.q", heroId: "aurelle" });
      g.push({ cid: "scn-g2", kind: "skill", skillId: "clasp.e", heroId: "clasp" });
      g.push({ cid: "scn-g3", kind: "skill", skillId: "borvik.q", heroId: "borvik" });
    },
    draw: { side: "A", hero: "cinderclaw" },
    chains: [],
  },
]);

