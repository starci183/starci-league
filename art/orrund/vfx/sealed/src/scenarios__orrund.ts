// Scenarios of Orrund (team-armour tank): basic, Q Núi Hút, E Vách Đá, R Núi Lở. P (Lõi Núi) has no engine event: it is played by key (orrund_p).
import { emit } from "../../shared/engine/combat";
import type { World } from "../../shared/engine/index";
import { defineScenarios } from "../scenarios";

/** Every skill scenario opens on a board already in play (owner 2026-12-05: "tại sao lại có nội tại trước vfx các chiêu?"): the
 *  dealt board counts as Orrund entering, so his P refreshed on the first traced event and its pulse played before every clip.
 *  One untraced Standby of his side here settles P (armour and icons shown) before the chains; the P pulse itself is played by
 *  key in the P gallery entries. The real match keeps its enter trigger. */
const inPlay = ({ world }: { world: World }): void => emit(world, { type: "standby", side: "A" });

const A = ["aurelle", "seluna", "orrund", "ravessa", "lirien"];
const B = ["pyrra", "zephyra", "krillmaw", "valbrand", "lirien"];

defineScenarios("orrund", [
  {
    name: "Đánh thường · đập đá",
    slot: "basic", board: { A, B }, setup: inPlay,
    chains: [[{ side: "A", hero: "orrund", key: "basic", target: { side: "B", lane: 2 } }]],
  },
  {
    name: "Q · Núi Hút kéo 3 địch trước mặt",
    slot: "q", board: { A, B }, setup: inPlay,
    chains: [[{ side: "A", hero: "orrund", key: "Q" }]],
  },
  {
    name: "E · Vách Đá đỡ đòn vật lý cho đồng minh",
    slot: "e", board: { A, B }, setup: inPlay,
    chains: [[
      { side: "B", hero: "valbrand", key: "basic", target: { side: "A", lane: 3 } },
      { side: "A", hero: "orrund", key: "E", target: { side: "A", lane: 3 } },
    ]],
  },
  {
    name: "R · Núi Lở dựng thành lũy",
    slot: "r", board: { A, B }, setup: inPlay,
    chains: [[{ side: "A", hero: "orrund", key: "R" }]],
  },
]);

// ---- corner scenarios (every lane, every corner): Orrund is a melee tank, so only the opposite lane matters ----
type SideId = "A" | "B";
const MATES = ["aurelle", "seluna", "ravessa", "lirien"];
/** A board where Orrund stands on side A in `lane` (the others fill the remaining lanes). */
const cornerBoard = (lane: number): { A: string[]; B: string[] } => {
  const mine = [...MATES];
  mine.splice(lane, 0, "orrund");
  return { A: mine, B };
};
const LEFT = { where: "góc trái", lane: 0 };
const RIGHT = { where: "góc phải", lane: 4 };
/** The physical attacker (Valbrand) stands opposite `lane` (Orrund E only answers a physical hit). */
const atk = (lane: number) => ({ side: "B" as SideId, hero: "valbrand", key: "basic" as const, target: { side: "A" as SideId, lane } });
const bWithValbrand = (lane: number): string[] => {
  const b = [...B];
  const at = b.indexOf("valbrand");
  [b[at], b[lane]] = [b[lane], b[at]];
  return b;
};

defineScenarios("orrund", [
  ...[LEFT, RIGHT].flatMap(({ where, lane }) => [
    {
      name: `Đánh thường · ${where}`,
      slot: "basic", board: cornerBoard(lane), setup: inPlay,
      chains: [[{ side: "A" as SideId, hero: "orrund", key: "basic" as const, target: { side: "B" as SideId, lane } }]],
    },
    {
      name: `Q · Orrund ${where}`,
      slot: "q", board: cornerBoard(lane), setup: inPlay,
      chains: [[{ side: "A" as SideId, hero: "orrund", key: "Q" as const }]],
    },
    {
      name: `R · Orrund ${where}`,
      slot: "r", board: cornerBoard(lane), setup: inPlay,
      chains: [[{ side: "A" as SideId, hero: "orrund", key: "R" as const }]],
    },
  ]),
  ...[LEFT, RIGHT].map(({ where, lane }) => ({
    name: `E · đồng minh ${where}`,
    slot: "e", board: { A, B: bWithValbrand(lane) }, setup: inPlay,
    chains: [[atk(lane), { side: "A" as SideId, hero: "orrund", key: "E" as const, target: { side: "A" as SideId, lane } }]],
  })),
]);

// Targets follow the UNIT (owner 2026-12-04): Orrund's basic is locked on Malus (opposite him, lane 2); the enemy Ravessa (lane 1)
// answers with Buoc Bong and swaps with Malus, so Malus stands in lane 1 when the fist lands: it must land on his NEW slot.
defineScenarios("orrund", [
  {
    name: "Đánh thường · mục tiêu đổi chỗ trước",
    slot: "basic", board: { A, B: ["pyrra", "ravessa", "malus", "valbrand", "lirien"] }, setup: inPlay,
    chains: [[
      { side: "A", hero: "orrund", key: "basic", target: { side: "B", lane: 2 } },
      { side: "B", hero: "ravessa", key: "E", target: { side: "A", lane: 2 } },
    ]],
  },
]);
