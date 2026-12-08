// VFX of Sylvaren, the Greenwood Archer. Default: variants/sylvaren-v1.ts "Greenwood arrows" (owner 2026-12-02; docs/VFX.md
// sections 13-15): arrows plant leaf-rune marks on enemy SLOTS, the marks detonate in waves at his next Standby
// ("sylvaren_mark", played by screens/match-fx.ts on the engine's slotMarkDetonated), E dashes with the shared lift/slide move
// and leaves a hunter's snare, R rains a volley of arrows on three slots. Gallery scenarios: vfx/scenarios/sylvaren.ts.
import "../variants/sylvaren-v1";
import "../scenarios/sylvaren";
import { VARIANTS } from "../variants/index";

VARIANTS.get("sylvaren-v1")?.install();
