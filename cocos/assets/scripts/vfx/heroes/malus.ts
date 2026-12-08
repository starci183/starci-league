// VFX of Malus, the Orchard Warden (kit: Táo Giải, Bùng Phấn, Khiên Hoa, Vườn Thiêng). Default: variants/malus-v5.ts, the
// owner-locked standard (2026-12-05 re-check: centre starts, painted-only flashes/glints, shield absorb/break hooks, HSL bounce replay). The earlier candidates stay
// selectable for comparison: `?variant=malus-v1` (Orchard gouache), malus-v2 (Living growth), malus-v3 (Seasons light).
import "../variants/malus-v5";
import { VARIANTS } from "../variants/index";

VARIANTS.get("malus-v5")?.install();
