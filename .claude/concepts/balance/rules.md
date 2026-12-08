# Balance rules (locked by the owner)

> Source of the numbers: `docs/BALANCE.md` (method, bands, mid-game stacks, changes) and
> `packages/shared/src/content/balance.ts` (every number lives there). External method: `.claude/refs/external.md`
> section Balance.

- **Bands** (vs a test target 420 HP, 32 Armor, 32 MR, no items, Power 0): Q and E 20-40% (84-168), R single target
  50-70% (210-294), area Q/E total over 3 enemies 20-40%, board-wide R and team heal 50-150%.
- **Q and E equal in power** (2026-12-02).
- **Stats**: HP tank 500-550, fighter 400-500, others 300-400; Attack 60-90; Armor 28-39; MR 28-38.
  Mana: Q 15-25, E 25-35, R 50-70 (exceptions set by a kit are listed in BALANCE.md).
- **Stacking heroes** sit near the bottom of the band with 0 stacks and still under the top at the mid-game stack level
  (BALANCE.md table). **No stack caps**: tune the per-stack number and how stacks are lost.
- **Two nerf levers only** (2026-12-02): lower the coefficient to a probability (X,Y), or raise the mana cost.
  Mechanics do not change to nerf. New effects start at 1.
- **Supports flat**, tanks no extra damage (design pillars).
- A change is numbers in `balance.ts` + the hero doc's parameter table and examples + the test expectations, together.
