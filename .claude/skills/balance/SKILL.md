---
name: balance
description: Measure and tune hero numbers for starci-league (bands, nerfs, buffs, Q vs E, mana). Use when asked about balance, a hero being too strong or weak, or numbers ("cân bằng", "mạnh quá", "nerf", "buff", "balance <hero>").
---

# balance: measure and tune

Map: `.claude/README.md`. Read first, in order:
1. `.claude/concepts/balance/rules.md`: bands, stats, the two nerf levers, no caps, Q = E.
2. `.claude/concepts/balance/method.md`: report -> bands -> bot sims -> change -> verify.
3. `.claude/refs/external.md` section **Balance** (MUST: the Riot framework for reading win rate, sample size and new-hero
   learning curves before calling a hero too strong).
4. `docs/BALANCE.md` (current tables and history), `packages/shared/src/content/balance.ts` (the numbers).

## Flow
1. Run `npx tsx scripts/balance-report.ts`; for the heroes asked about, put the main value next to its band.
2. If outside the band or the owner reports it plays too strong: propose the smallest change with one of the two levers
   (coefficient -> probability, or mana), with the before/after number. WAIT for the owner's OK.
3. Apply in `balance.ts`, the hero doc's parameter table and examples, and the tests together; `npm test` green.
4. Log the change and why in `docs/BALANCE.md`; show the owner the before/after table.
