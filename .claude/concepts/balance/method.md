# Balance method

1. **Measure**: `npx tsx scripts/balance-report.ts` (`--json` for raw numbers): every hero built by the real engine, each
   Q/E/R and a basic attack resolved on the chain, 1 and 3 enemies, 60 seeds, Quick answers vs a 140 true-damage skill.
2. **Compare to the bands** in `rules.md`; stacking heroes at 0 and mid-game stacks.
3. **Simulate**: bot vs bot games (`packages/shared/src/bot/`, test "bot vs bot") over many seeds; read win rate per
   hero and how often each skill is played. Like Riot's framework: win rate is the main power signal, but a small
   sample or a new hero's learning curve can mislead; pick/ban signals come later with real players.
4. **Change** with the two levers only, smallest step first; write why in `docs/BALANCE.md` (table "Tham số đã đổi").
5. **Verify**: `npm test` (expectations follow the new numbers), re-run the report, show the owner a before/after table.

## Order: VFX first, balance after (owner 2026-12-05)
"tỉ lệ thắng tính sau, chốt vfx rồi thầy lên kế hoạch cân bằng sau". While a hero's VFX is not locked, win rates are only
recorded, never acted on: no number changes in a VFX lane. The owner plans the balance pass after the VFX are locked.
