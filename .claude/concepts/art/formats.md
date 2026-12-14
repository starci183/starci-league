# Art formats and item rules (kept from the old rules, still valid)

> The only old art rules that survive (owner 2026-12-02: "luật cũ dẹp hết"); everything else about look and workflow is
> `icon.md`, `card.md`, `thinking.md`, `playbook.md`. VFX rules: `docs/VFX.md`.

## Formats

| Piece | Format | Used in |
|---|---|---|
| Hero card | `art/<id>/final/card.jpg`, 1024x1024 square (`card.md`) | the hero card window, ban/pick |
| 4 skill icons | painted 1024x1024, delivered also at 256x256 (Lanczos, `-256.png`); square, full bleed; judged at 256 and 64 px | cards, inspector, effect badges |
| VFX sprites | transparent PNG in `cocos/assets/resources/vfx/<id>/`, moved by `cocos/assets/scripts/vfx/heroes/<id>.ts` | in match |

New art follows the hero's current art (`art/<id>/final/`): same identity, same props, same skill ideas unless the kit
changed or the owner asks for a new one.

## Equipment art, owner 2026-12-12

Owner: "và redesign tất cả đồ với stumafo và luật kĩ trong .claude"
Owner: "đồ cơ bản effect nhạt nhòa hơn đồ ghép nhé trò"

Both tiers follow the same soft sfumato rendering. Give simple components a restrained local rim and quiet dark corners.
Keep the subject clear at 40 and 64 px. Completed pieces can use a stronger focal gem, luminous arcs and rich material
contrast. Review the two tiers side by side in the real crafting matrix. Use the item guides and one fresh paint per ID.

## Items on the hero (accessory audit before any piece is final)

- **Size**: every item (weapon, crown, earrings, belts, books, mirrors...) proportional to the body and the SAME size in
  every piece of that hero.
- **Axes**: every item follows the body part it sits on (head tilts -> crown tilts; forearm turns -> bracer turns); only
  hanging things hang straight down.
- **Perspective**: things around the body (crown, collar, belt, bracelet) follow that part's ellipse; far side smaller.
- **Light**: items lit by the same key light as the face.
- **Pairs and sides**: paired items match and stay on their side.
- **No invented items**: no jewellery or props the hero art does not have.
