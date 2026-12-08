import type { MarkDef } from "../engine/host.ts";
import { LUMEN as AURELLE_LUMEN } from "./heroes/aurelle.ts";
import { TWIN_ARMOR } from "./heroes/borvik.ts";
import { MOMENTUM } from "./heroes/brannoch.ts";
import { PARTS } from "./heroes/clasp.ts";
import { HUNGER } from "./heroes/krillmaw.ts";
import { PRISM } from "./heroes/lirien.ts";
import { APPLES } from "./heroes/malus.ts";
import { SOULS } from "./heroes/mordrek.ts";
import { SHOW_P as ORRUND_P, SHOW_Q as ORRUND_Q, SHOW_R as ORRUND_R } from "./heroes/orrund.ts";
import { FRENZY, GUN } from "./heroes/pyrra.ts";
import { DEMON_AD } from "./heroes/sangrath.ts";
import { LIGHT as SELUNA_LIGHT } from "./heroes/seluna.ts";
import { UNRAVEL } from "./heroes/velothur.ts";
import { TAILWIND } from "./heroes/zephyra.ts";

/**
 * The stacks players see (owner, 2026-11-29: an effect is a square with the icon of the skill behind it and a number).
 * Every other stack a hero keeps is bookkeeping (turn flags, accumulators) and stays hidden. Statuses always show; their
 * icon comes from the skill that applied them (`Status.skillId`).
 */
export const MARKS: MarkDef[] = [
  { key: AURELLE_LUMEN, heroId: "aurelle", slot: "P", name: "Phép Đã Học" },
  { key: TWIN_ARMOR, heroId: "borvik", slot: "P", name: "Giáp Đôi" },
  { key: MOMENTUM, heroId: "brannoch", slot: "P", name: "Đà" },
  { key: PARTS, heroId: "clasp", slot: "P", name: "Linh Kiện" },
  { key: HUNGER, heroId: "krillmaw", slot: "P", name: "Đói" },
  { key: PRISM, heroId: "lirien", slot: "P", name: "Lăng Kính" },
  { key: APPLES, heroId: "malus", slot: "P", name: "Táo" },
  { key: SOULS, heroId: "mordrek", slot: "P", name: "Linh Hồn" },
  // the aura armour every ally gets (owner 2026-12-05: everyone who receives shows the icon, no number; the amount is in the tooltip)
  { key: ORRUND_P, heroId: "orrund", slot: "P", name: "Lõi Núi · Giáp", plain: true },
  { key: ORRUND_Q, heroId: "orrund", slot: "Q", name: "Núi Hút · Giáp", plain: true },
  { key: ORRUND_R, heroId: "orrund", slot: "R", name: "Núi Lở · Giáp", plain: true },
  { key: FRENZY, heroId: "pyrra", slot: "P", name: "Điên" },
  { key: GUN, heroId: "pyrra", slot: "Q", name: "Súng" },
  { key: DEMON_AD, heroId: "sangrath", slot: "R", name: "Công Quỷ" },
  { key: SELUNA_LIGHT, heroId: "seluna", slot: "P", name: "Ánh Sao" },
  { key: UNRAVEL, heroId: "velothur", slot: "P", name: "Tháo Gỡ" },
  { key: TAILWIND, heroId: "zephyra", slot: "P", name: "Thuận Gió" },
];
