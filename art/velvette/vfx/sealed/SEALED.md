# Velvette VFX: SEALED

Date: 2026-12-06 (lead D). Variant `velvette-vc`. Basic + Q from leadD-v3, E + corners from leadD-v2, P and R from the 2026-12-05 clips
(code unchanged since). Default: `LOCKED.velvette = "velvette-vc"` in `cocos/assets/scripts/vfx/variants/latest.ts`. Changing anything here needs the owner's word.

## What changed in this optimize pass (owner rules 2026-12-05)
- E only REDIRECTS (docs/heroes/velvette.md): the gold comet that dashed from Velvette to the ally and the arrowhead that flew up to the
  enemy row are gone. Now: a short flare on her card, then the halo + gold crescent parry ON the protected ally (halo created first, so
  it sits behind the crescent), a small arrowhead flick that turns toward the enemy row on the spot (< 0.3 W), then the enemy's own blow
  plays to its new target.
- Q: the wine blob no longer flies from her goblet to the enemy hand (the text only forces the cards). The goblet toast plays on her card,
  a flash + wine splash plays at the enemy hand, then the forced attack cards fly hand -> attacker -> grave.
- The basic/Q wine splash strip was repainted fresh with imagegen (rounded bottoms); the old strip was cut flat by its kit canvas edge
  (old: art/velvette/vfx/kit/assets/_old-cut-splash.png; old sheets: art/velvette/vfx/_work/leadD-old-sheets/).

## Slots
| Slot | Force | What plays | Clip |
|---|---|---|---|
| Basic | LIGHT | a wine drop flies (ranged support) and bursts as the new 4-stage splash on the target | clips/basic.mp4, basic-left/right |
| P Lật Kèo | redirect hook | coin toss over the attacker, coin flip, coin flies to the unit the engine hit | clips/p.mp4 |
| Q Đổi Vận | card zone | goblet toast on her card, splash at the enemy hand, forced cards fly to the attackers then the grave | clips/q.mp4 |
| E Đổi Hướng | redirect | flare on her card, crescent parry on the ally, on-the-spot arrow flick, the attacker's own blow to its new target | clips/e.mp4, e-left/right |
| R Chầu Cuối | whole board | toast goblet at the board centre, wine crown, ribbons to every forced attacker | clips/r.mp4 |

## Remaining gaps
1. Q reads less "wow" than fx-q.png: the mockup's wine stream swirling up into the enemy row is gone (travel the text doesn't describe).
2. E crescent is smaller than the mockup's sweep; the arrow flick is faint.
3. P: the coin still tosses from Velvette's card to the attacker (the passive's own cause; the audit did not flag it). Owner to decide.
4. R ribbon roots end flat at their box edge, but the root always sits under the goblet (covered).

## Contents
- `clips/`: <slot>.mp4 with <slot>-peak-vs-mockup.jpg + <slot>-cutcheck.jpg (P/R stills compare the 880x495 board crop with the mockup's same crop).
- `src/`: velvette-vc.ts, sheet-kit.ts, sheetkit.ts, malus-common.ts, scenarios__velvette.ts, latest.ts. `sheets/`: live copies are in cocos/assets/resources/vfx/velvette/.
