// Valbrand scenarios on the real engine: every lane is occupied; every blow hits only the opposite card. Corner boards put him in lane 1 and lane 5.
// Imported by heroes/valbrand.ts to keep this lane out of the shared scenarios/all.ts file.
import { getHero } from "../../shared/engine/index";
import { defineScenarios } from "../scenarios";
import type { ScenarioSetupApi } from "../sim";

const A = ["aurelle", "seluna", "valbrand", "lirien", "ravessa"];
const B = ["pyrra", "zephyra", "rinka", "noctua", "mirri"];
// corner boards: Valbrand at lane 1 (index 0) or lane 5 (index 4), every lane occupied; he only hits the opposite card
const A1 = ["valbrand", "seluna", "aurelle", "lirien", "ravessa"];
const A5 = ["aurelle", "seluna", "lirien", "ravessa", "valbrand"];
// Malus stands opposite Valbrand (lane 3); the enemy Ravessa (lane 2) answers with Bước Bóng (E) aimed at Valbrand's lane and swaps WITH Malus,
// so Malus is in lane 2 when the blow resolves (checked headless: the engine logs the move, then the damage on Malus in B lane 2).
const BS = ["krillmaw", "ravessa", "malus", "mirri", "mordrek"];

/** The gallery creates units directly. Replay their summon and no-skill turn-end hooks for an honest fixture. */
const ready = ({ world, unit }: ScenarioSetupApi, quietTurns = 0, wounded = false): void => {
  const knight = unit("A", "valbrand");
  const passive = getHero(world.host, "valbrand").passive;
  passive?.onEvent?.(world, knight, { type: "summoned", unit: knight });
  for (let i = 0; i < quietTurns; i++) {
    passive?.onEvent?.(world, knight, { type: "turnEnd", side: "A" });
    world.state.players.A.turnsTaken++;
    world.state.players.B.turnsTaken++;
  }
  if (wounded) knight.hp = Math.max(1, knight.hp - 80);
};

/** Corner scenarios: one slot per Valbrand lane, nothing else on the chain. */
const corner = (slot: "basic" | "q" | "e" | "r", lane: 0 | 4) => ({
  name: `valbrand ${slot === "basic" ? "basic" : slot.toUpperCase()} corner ${lane === 0 ? "L · góc trái (làn 1)" : "R · góc phải (làn 5)"}`,
  slot, board: { A: lane === 0 ? A1 : A5, B }, setup: (api: ScenarioSetupApi) => ready(api, 0, slot === "e"),
  chains: [[slot === "basic"
    ? { side: "A" as const, hero: "valbrand", key: "basic" as const, target: { side: "B" as const, lane } }
    : { side: "A" as const, hero: "valbrand", key: slot.toUpperCase() as "Q" | "E" | "R" }]],
});

defineScenarios("valbrand", [
  {
    name: "valbrand basic mid · đánh thường chém chéo qua thẻ đối diện",
    slot: "basic", board: { A, B }, setup: (api) => ready(api),
    chains: [[{ side: "A", hero: "valbrand", key: "basic" }]],
  },
  {
    // P has no hit: it plays through the stack reaction when a skill-free turn earns the +10% next basic attack (once per change).
    // The gallery runner cannot end a turn, so this scenario shows that boosted basic attack; the P effect itself plays by key (valbrand_p).
    name: "valbrand basic boosted · đòn đánh kế tiếp được cộng 10% (P)",
    slot: "basic", board: { A, B }, setup: (api) => ready(api, 1),
    chains: [[{ side: "A", hero: "valbrand", key: "basic" }]],
  },
  {
    name: "valbrand Q mid · chém đối diện và Câm Lặng chung",
    slot: "q", board: { A, B }, setup: (api) => ready(api),
    chains: [[{ side: "A", hero: "valbrand", key: "Q" }]],
  },
  {
    name: "valbrand E mid · xoáy kiếm quanh thẻ đối diện rồi hồi máu",
    slot: "e", board: { A, B }, setup: (api) => ready(api, 0, true),
    chains: [[{ side: "A", hero: "valbrand", key: "E" }]],
  },
  {
    name: "valbrand R mid · phán quyết giáng xuống thẻ đối diện",
    slot: "r", board: { A, B }, setup: (api) => ready(api),
    chains: [[{ side: "A", hero: "valbrand", key: "R" }]],
  },
  corner("basic", 0), corner("basic", 4), corner("q", 0), corner("q", 4), corner("e", 0), corner("e", 4), corner("r", 0), corner("r", 4),
  // Targets follow the unit (owner 2026-12-05): the blow is locked on Malus; Ravessa swaps with him first, the VFX lands on Malus's NEW card.
  {
    name: "valbrand swap Q · Q theo Malus sau khi Ravessa đổi chỗ",
    slot: "q", board: { A, B: BS }, setup: (api) => ready(api),
    chains: [[{ side: "A", hero: "valbrand", key: "Q" }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
  {
    name: "valbrand swap basic · đánh thường theo Malus sau khi Ravessa đổi chỗ",
    slot: "basic", board: { A, B: BS }, setup: (api) => ready(api),
    chains: [[{ side: "A", hero: "valbrand", key: "basic", target: { side: "B", lane: 2 } }, { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } }]],
  },
]);
