# Engine system design

The rules engine lives in `packages/shared/src/engine/`. The server runs it and the client renders its state; neither re-implements a rule.
The game rules are the V3 rules of the old repo (`starci-league-2/docs/LUAT_THE_BAI.md`) with the owner's changes listed in `rules.ts`
(respawn after **3 rounds**, so a team that wins a fight has time to sweep).

## The engine is a host, content is plugins

`packages/shared/src/engine/` knows the rules (turns, lanes, chain, damage, death, respawn, win) and nothing about any hero,
skill, status or item. Content arrives as plugins: `loadPlugin(host, plugin)` for code in `packages/shared/src/content/`, or
`loadPluginSource(host, code, api)` for plugin code kept as text (server side, trusted content: it is evaluated, not sandboxed).
A plugin is `{ id, heroes?, skills?, statuses?, items? }`; ids must be unique across plugins.

The engine reaches content only through hooks:

| Hook | Where it is declared | Called |
|---|---|---|
| `onEvent(world, carrier, event)` | a hero's `passive`, a status, an item | for every event while the carrier is alive (`skillResolved`, `damageDealt`, `basicAttack`, `unitDied`, `turnStart`, `standby`, `turnEnd`, `summoned` (a hero's first placement from the roster, not a respawn: Ravessa's deck fetch), `unitMoved`, `manaSpent`, `healed`, `shielded`, `spellResolved`, `tokenGone`, `crit`, `itemEquipped`) |
| event `standby` | the engine | a side's **Standby Phase** starts (`{ side }`, filter on it yourself). Every effect whose text says "Trong Standby Phase của bạn" (or "đầu lượt của bạn") listens here, not on `turnStart`: Tiffany's Fans, Malus's Apples and tree, Krillmaw's Hunger, Kaszhra's Isolated Prey, Liandry's Ashes, Áo Choàng Lửa, Lời Thề Hiệp Sĩ, Warmog, Bùa Xanh, the Ignite burn and Sanctuary spells. An effect that chooses no target resolves in the hook; one aimed at an enemy goes on the chain (`activateTrigger`) |
| event `turnStart` | the engine | engine bookkeeping at the end of the side's Draw Phase, before `standby`: statuses that last "until the start of the next turn" leave here (`endsThisTurn`, `endsAtOwnTurnStart` in `content/spells.ts`), Gargoyle and Redemption reset their per-turn counters. No card-text effect listens to it |
| `activateTrigger(world, carrier, triggerId, targets)` + `Plugin.triggers: TriggerDef[]` | content (`game.ts` exports it) | a triggered effect as a chain link (`ChainLink.trigger: true`, `skillId` = the `TriggerDef` id, `casterUid` = the unit whose effect it is, `targetUids` chosen now; no link without a target). The carrier's opponent gets priority and may answer with a Quick card; `targetedNow` / `aimedAtSide` / `topLinkIsSingleTarget` see its fixed targets (Lirien's Crystal Ward, Stealth and Clasp's Overload Clamp answer skill cards only). At resolution it fizzles when the carrier is gone (a stun does not stop it), its targets are re-checked, a negate / redirect / partial dodge / `damageScale` / reflect applies as on any link, then `TriggerDef.resolve({ world, carrier, targets, link, deal, status, log })` runs (`deal` and `status` are tagged `TriggerDef.skillId`). Kaszhra's Isolated Prey (the roll happens at resolution), Malus's Guardian strike, Áo Choàng Lửa's Hỏa Quyển |
| `beforeHitDealt(world, carrier, hit)` | same | before a hit the carrier deals lands; may change or cancel it |
| `beforeHitTaken(world, carrier, hit)` | same | before a hit lands on the carrier (Crystal Ward reflects here) |
| `onDeath(world, carrier)` | same | once when the carrier dies (`onEvent` no longer reaches a dead unit) |
| `beforeHeal(world, carrier, h)` / `beforeShield(world, carrier, s)` | same | on **every living unit** before any heal / Shield lands (`h`/`s` = `{ source, target, amount }`, change `amount`; filter on the target yourself). Then the target's `healingTaken` multiplier, then the event `healed` / `shielded` `{ source, target, amount }` with what really landed. `healUnit(world, source, target, amount)` / `shieldUnit(...)` take the source and refuse an ally's help to an Isolated unit (`blocksAllyHelp`). Seluna's Holy Light boosts and counts every heal her side receives; Zephyra's Tailwind thickens and counts every Shield |
| `attackSpeedBonus(world, carrier, attacker)` | same | on every living unit when a basic attack resolves; the sum is added to `attacker.base.attackSpeed` (`attackSpeedOf`) before the hit count is rolled. `base.attackSpeed` stays the hero's base. Pyrra's Rattler and Rinka's Essence (self: `attacker === carrier`), Zephyra's Tailwind (shielded allies) |
| `StatusDef.onRemove(world, carrier, status)` | a status | whenever an entry leaves its carrier: expiry at the end of its side's turn, death (statuses leave before `onDeath`), or `removeStatus(world, unit, id, sourceUid?)` / `removeStatusWhere`, which every removal in engine and content goes through (Zephyra's Eye takes its AD/AP back here) |
| `StatusDef.harmful` | a status | the debuff label (every content status says `true` or `false`): cleanses (Malus's Apple) and Kaszhra's passive read it |
| `StatusDef.perSource` | a status | `applyStatus` keeps one entry per `(id, sourceUid)` instead of refreshing the one entry of that id (Rinka's Charm, Noctua's Lit). Hooks still run once per carrier: `hooksOf` lists each status definition once |
| `ctx.answer({ damageScale, reflect })` | a Quick skill module | marks the link it answers (`ChainLink.answers`, the top of the chain when it was played): that link deals `damageScale` of its damage, then the answering unit deals back `reflect` of what it would have dealt (Lirien Crystal Ward: 0.7 and 0.6) |
| `ctx.answer({ ..., exclude: [uid] })` | a Quick skill module | a partial dodge (`LinkMod.excludeUids`): at resolution the answered link's targets are resolved from its target spec (auto specs like `allEnemies` too), the excluded units are taken out, and the rest is passed as fixed targets; a basic attack on an excluded unit hits nothing (Kaszhra R, Ravessa E) |
| `ctx.answer({ ..., redirect: true, redirectTo: uid })` | a Quick skill module | a redirect onto another unit (`LinkMod.redirectUid`): the answered link's targets become that unit instead of the answering one (Borvik's Bulwark omits it and takes the hit himself); a fallen redirect target leaves the link's own targets. Sylvaren's Leafstep pushes a hit aimed at him onto an ally he picks, at `damageScale` |
| `ctx.markSlot(lane, amount, type)` + `placeSlotMark` / `detonateSlotMarks` | a skill module, a hook | **slot marks** (`GameState.slotMarks: SlotMark[]`, public): a delayed hit on an enemy SLOT (a lane of the other side), not on a unit. `ctx.markSlot` applies the cast's `amp`, `damageScale` and borrowed damage type; the amount is fixed when placed. At the start of the owner's side's Standby Phase, before the `standby` event and off the chain, every mark of that side hits the living enemy hero standing in its lane then (looked up mark by mark; empty slot: nothing), dealt from its owner even when dead, then all are removed. Marks on one slot stack. Sylvaren's arrows |
| source-cancelled hits | the engine (`dealDamage`) | a hit cancelled by its source's `beforeHitDealt` (Blind, Sylvaren's Seedling Arrows) stops there: the target's `beforeHitTaken` and `beforeAnyHit` never see it |
| `ChainLink.cardCid` | the engine | the card `playSkill` played for the link (absent for an attack); Clasp's Overload Clamp takes exactly that card from the graveyard |
| `summonToken(world, owner, { kind, maxHp, armor?, mr?, expiresTurns? })` | content | the side's summon slot (law: "Ô triệu hồi phụ"): one token per side (`token: true`, `lane: TOKEN_LANE` = -1, no passive, never acts), a new one replaces the old. Every role's basic attack may hit it, `oneEnemy` / `upToEnemies` may not unless the skill sets `targetsTokens`, `allEnemies` hits it, `allAllies` / `oneAlly` / `opposite` never see it, `aliveOf` lists heroes only (`tokenOf` finds the token). It never counts for lives: killed, expired (`expiresTurns` of its side's turn ends) or replaced, it leaves the board (`removeToken`, event `tokenGone`, no `unitDied`). Malus's Orchard Guardian tree |
| role rules in `game.ts` | the engine | Taunt: while the enemy has a living, targetable tank, a marksman's basic attack must hit a tank (`attackTargets`). A support's first summon (not a respawn) brings 1 Q and 1 E card of its own into the hand, taken from the deck if there, else created (a full hand still takes them: the End Phase discards) |
| `HeroDef.actions` + `heroAction(world, side, unitUid, actionId, args)` | a hero | a hero action besides cards, on the side's own turn with no open chain. `HeroAction.step` = `"main"` (default: "Một lần mỗi lượt, trong Main Phase của bạn": Cinderclaw's `pickShell`, Malus's `giveApple`; taken from the Standby it ends the Standby, a refused one changes nothing) or `"standby"` (only while `GameState.step` is `"standby"`: Pyrra's `chooseGun`) |
| `HeroAction.options(world, unit)` | a hero action | every argument list `run` accepts now (Pyrra `[["rattler"],["cannon"]]`, Malus ally uids, Cinderclaw [discard, pick] pairs); empty = no valid use; read by the bot and the client pickers |
| `StatusDef.crowdControl` | a status | a `recycled` cast (a Shell card, `origin: "recycled"`, cost − the card's `discount`) does not apply it |
| `GameState.step` + `endStandby(world, side)` | the engine | the turn step: `"draw"`, `"standby"`, `"main"`, `"end"` (null during the hidden summon); a turn rests in `"draw"` (waiting for `chooseDraw`, owner 2026-12-02), `"standby"` or `"main"` (see Turn flow). `Player.actsThisTurn` is now only a counter of the side's plays this turn |
| `SkillModule.spend` + `playSkill(..., spend)` | a skill | a chosen mana cost (Aurelle's Sunbeam); the module reads `ctx.spent`; a copy spends the minimum |
| event `manaSpent` | the engine | emitted whenever a side pays mana from its pool (Aurelle learns Light from it) |
| `content/targeting.ts` | content helpers | `targetedNow` ("Quick khi bị nhắm") and `otherEnemies` (random splash targets) |
| status flags `blocksActions`, `blocksSkills`, `healingTaken`, `untargetable`, `blocksAllyHelp` | a status | read by the engine when checking an action, a target or a heal |
| `combineItems(world, side, cardA, cardB)` / `equipItem(world, side, card, unitUid)` | the engine (`game.ts`) | law V2 items: 2 component cards in hand (no gold, owner 2026-11-30) → the finished item card of `ItemDef.recipe`; equipping is a play on an own living hero with a free slot (`RULES.itemSlots` 3), stats go into `base` (HP × `RULES.itemScale`), `Unit.items` keeps them through death, event `itemEquipped`. A worn item's hooks join `hooksOf` (each id once). Content: `content/items.ts`, numbers `ITEM_BALANCE`, text `docs/ITEMS.md` |
| crit | the engine | a basic attack hit rolls `critChanceOf` (base `crit`, 0 for `HeroDef.noCrit`: Krillmaw; no roll at 0) and deals × `RULES.critDamage`; `Hit.crit` tells hooks, event `crit` follows the hit |
| `beforeAnyHit(world, carrier, hit)` | an item, a status, a passive | on every living unit after the source's and target's hooks (auras: Frozen Heart, Abyssal Mask) |
| `beforeStatusTaken(world, carrier, s)` | same | before a status lands on the carrier; `s.cancelled = true` refuses it (Quicksilver Sash) |
| `chooseDraw(world, side, choice)` (Action `{ type: "chooseDraw", choice }`) | the engine | the Draw Phase choice (owner, 2026-12-02, replacing "draw 1 per turn"): every turn except a side's first, the turn waits in `step` `"draw"` for `choice` = `{ kind: "skill", heroId }` (1 lasting skill card of that own living hero on the board, its slot rolled with `RULES.skillDrawOdds` Q 40% / E 40% / R 20% among its card slots (`cardSlots`: Aurelle's cardless R is never rolled), plus 1 lasting basic-attack card, both created) or `{ kind: "deck" }` (draw `RULES.deckDraw` 2 cards; an empty deck on the draw loses). Errors (RuleError): another side's turn or no Main/Draw turn: "Chưa tới lượt của bạn"; not in the Draw Phase: "Không phải Draw Phase của bạn"; an enemy hero: "Tướng này không phải của bạn"; a hero on no lane: "Tướng này không có trên sân"; a dead hero: "Tướng đang chờ hồi sinh"; another kind: "Chọn rút chiêu cho một tướng hoặc rút bài". Any Main move while it waits: "Không phải Main Phase của bạn". The bot takes `skill` for the own living hero with the fewest lasting skill cards when it holds fewer than 2 (or the deck is short), else `deck` |
| `GameState.pendingDiscard` + `discardCards(world, side, cardIds)` | the engine | the hand limit, Yu-Gi-Oh style (owner, 2026-11-30, `RULES.handLimit` 8, was 10 with burn-on-draw; owner, 2026-12-02: 6): drawing and receiving cards (draws, support cards, Clasp's steals, Foresight) never burn. At the end of the End Phase, a side holding more than 6 lasting cards (temporary cards never count; they vanish first as before) gets `pendingDiscard = { side, count }` (count = the excess) and its turn waits in `step` `"end"`. `discardCards` takes exactly `count` distinct lasting card ids from that side's hand (any kind), puts them in its graveyard (Mordrek's and Cinderclaw's graveyard rules see them), clears `pendingDiscard` and passes the turn. Errors (RuleError): `endTurn` or any Main move while pending: "Phải bỏ N lá trên tay xuống Mộ trước khi hết lượt (tối đa 6 lá)"; `discardCards` with nothing pending for that side: "Không có lá nào phải bỏ"; a repeated id: "Mỗi lá chỉ chọn một lần"; a wrong count: "Chọn đúng N lá để bỏ"; an id not in hand: "Không có lá này trên tay"; a temporary card: "Lá tạm không cần bỏ: nó tự biến mất" |
| event `turnEnd` | the engine | the side's End Phase (`step` `"end"`), emitted by `endTurn` before the side's statuses count down (Dragon's Claw) |
| `ItemDef.anyTarget` | an item | the wearer's basic attack picks targets like a marksman (Rapid Firecannon) |

| File | Owns |
|---|---|
| `engine/rules.ts` | every number of the rules (respawn 3 rounds, the Draw Phase choice, hand limit 6 checked in the End Phase, no attack limit, mana) |
| `engine/types.ts` | the serialisable `GameState` |
| `engine/host.ts` | `PluginHost`, the plugin and content types, `loadPlugin`, `loadPluginSource` |
| `engine/rng.ts` | the seeded random generator kept in the state, and `rollCount` for X,Y counts (whole part sure, fraction = chance of one more) |
| `engine/formula.ts` | scaling formulas and the borrow rules for AD and AP |
| `engine/combat.ts` | damage, heal, shield, status, stacks, death, and the hook dispatch |
| `engine/cast.ts` | target picking, building the `CastContext`, resolving a skill |
| `engine/game.ts` | game flow: create, hidden summon, draw, play, attack, chain, end turn, respawn, win |
| `content/base.ts` | the shared statuses (stun, silence, grievous, blind, shred), each labelled `harmful` |
| `content/balance.ts` | every number of every hero (`BALANCE[heroId]`: stats, `p1...` passive, `q0`/`e0`/`r0` mana, then `q1...` each number of the skill text); buff or nerf here only |
| `content/heroes/<id>.ts` | one hero: passive hooks, Q/E/R modules, its own statuses; reads its numbers from `BALANCE[id]` |

## A skill is a self-contained module

```ts
type SkillModule = {
  id: "mirri.q";            // globally unique
  slot: "Q" | "E" | "R";
  speed: "normal" | "quick";
  cost: number | ((world, caster, targets) => number | null); // from the side's shared mana pool; null = not playable now
  target: TargetSpec;       // opposite | oppositeAndAdjacent | oneEnemy | upTo(n) | allEnemies | oneAlly | allAllies | self
  resolve: (ctx: CastContext) => void;
};
```

A module never looks up "its hero". Everything it needs arrives in the `CastContext`:

| Field | Meaning |
|---|---|
| `caster` | the unit casting now (Mirri, when Mirri copies) |
| `origin` | `own`, `copied` (cast through another skill, Mirri R) or `stolen` (a card taken from a hand) |
| `nativeHeroId` | the hero the skill belongs to (for log text and art only) |
| `targets` | the units chosen when the card was played, re-checked at resolution |
| `power(formula)` | evaluates a formula against the caster, applying the borrow rules below |
| `deal / heal / shield / status / stack` | the combat primitives, already bound to the caster |
| `shield(target, amount, kind?)` | `kind` = `"all"` (default, plain Shield, white on the HP bar), `"physical"` (absorbs only physical damage, yellow) or `"magic"` (only magic, blue). A hit is absorbed first by the typed Shield of its damage type, then by the plain Shield; true damage only meets the plain Shield. Units carry `shield`, `shieldPhysical?`, `shieldMagic?`; `totalShield(unit)` sums them |

Because the module only talks to `ctx` (and content may call the engine's exported primitives from its hooks), the same code runs for its owner, for Mirri's Copycat and for any future thief, and no
exclusion list (the old `OWNER_BOUND`) is needed.

## Borrow rules (copied and stolen casts)

1. **Scaling, AD to AP.** A formula term reads a stat of the caster (`ad`, `ap`, `maxHp`, `targetMaxHp`, ...). For an own cast it
   reads it as written. For a borrowed cast every `ad` and `ap` term reads the caster's **adaptive power = max(AD, AP)**, so a mage
   copying a fighter's AD skill still scales on her own strength. Example: Valbrand Q `20 + 90% AD`, cast by Mirri (AD 62, AP 40 from
   items) = `20 + 0.9 × 62`.
2. **Damage type follows the caster.** Physical or magic damage of a borrowed skill becomes the caster's native type (Mirri is a mage:
   magic). True damage stays true.
3. **No skill tiers.** Skills do not level up; q0, q1... are parameters in `content/balance.ts`, not ranks (owner, 2026-11-29).
4. **Passives listen to their own hero.** A passive subscribes with `caster === me`. Lirien's Prism is not added when Mirri casts a stolen
   Shardfall; Mirri's Wishing Glass rolls only on her own Q and E, never on a copied cast.
5. **Stacks live on the target.** Marks such as Prism are stored on the unit that carries them, so any caster's Shardfall reads them.
6. **Cost.** Mana is one pool per side (owner, 2026-11-29). A copied cast is paid by its carrier: Copycat costs the copied R's cost
   + 20 and is always Quick; it cannot be played facing another Copycat (recursion block). From q1 it copies any chosen enemy's R and
   passes `amp` 1.2 to `castCopied`, which scales every amount the copy deals, heals or shields. A stolen card is paid from the thief's pool
   at its own cost.

## Turn flow (V3 + owner's changes, 2026-11-29; phases Yu-Gi-Oh style, 2026-11-30; the draw choice, 2026-12-02)

Round start: open the next lane, respawn units whose wait is over, both sides pick a hero and lane face down, reveal together
(`phase` `"summon"`, `step` null). The first side alternates (A on odd rounds, B on even). Then each side's turn runs four phases,
kept in `GameState.step` while `phase` is `"main"`, the same order the card text uses (`docs/CARD_TEXT.md`):

1. **Draw Phase** (`"draw"`): on a side's first turn it passes by itself (no draw). On every other turn it waits for the side's
   choice (owner, 2026-12-02, replacing "draw 1"; `chooseDraw`, `RULES.deckDraw`, `RULES.skillDrawOdds`): either **skill**: one of
   its own living heroes on the board receives 1 lasting skill card of that hero (Q 40% / E 40% / R 20%, among the slots that come
   as cards) plus 1 lasting basic-attack card, both created; or **deck**: draw 2 cards from the deck (running out of deck on a draw
   loses). Nothing else may be played while it waits. Then, as before: no reward cards (owner 2026-11-30: the free basic attack
   and the item or gold card are gone, and there is no gold card at all); the shared mana pool regenerates (200 max, 80 start, +5
   per turn, owner 2026-11-30), each living mage gets one temporary card (Q 60% / E 30% / R 10%; it never counts for the hand
   limit, is never discarded and vanishes at the end of the opponent's next turn; owner, 2026-12-02: it costs
   `RULES.mageTempCost` 0 mana and its amounts are scaled to `RULES.mageTempPower` 70%), each living marksman gives its side one
   temporary basic-attack card (owner, 2026-12-02), then the engine's `turnStart` bookkeeping.
2. **Standby Phase** (`"standby"`): the `standby` event; every "Trong Standby Phase của bạn" effect resolves, or, when it targets
   an enemy, goes on the chain (`activateTrigger`) and the opponent may answer it with Quick cards. The active side may also play
   Quick cards here. The Standby ends by itself as soon as nothing in it is pending; it waits while a chain is open, and while the
   side has a Standby choice left (a living hero free to act with a `step: "standby"` action: Pyrra's gun). Then the side calls
   `endStandby(world, side)`, or simply makes a Main-Phase move, which ends the Standby first (a refused move changes nothing).
3. **Main Phase** (`"main"`): normal-speed cards, spells, attacks, items (equip, combine) and Main hero actions, only here and only
   for the active side on an empty chain; Quick cards too, and Quick answers on any open chain, in any step and on either side's turn.
4. **End Phase** (`"end"`, by `endTurn` from the Main Phase or the Standby): the `turnEnd` event, that side's statuses tick, its
   token's `expiresTurns` ticks, temporary cards vanish; then, when the side holds more than `RULES.handLimit` (6; owner, 2026-12-02, was 8) lasting
   cards, the discard step (`pendingDiscard`, `discardCards`); then the next turn or round.

A support summoned for the first time brings 1 Q and 1 E card of its own into the hand, created (the deck holds no skill cards),
and with `RULES.supportRChance` (20%, owner 2026-12-02) also 1 R card;

**Roles (owner, 2026-12-02; mana unchanged):**

| Role | Rule | How |
|---|---|---|
| Mage | its temporary card is free and weaker | the card carries `fixedCost` (`RULES.mageTempCost` 0, paid instead of the skill's cost and spend; a cost function returning null still refuses it) and `power` (`RULES.mageTempPower` 0.7). `playSkill` puts `power` on the link as `ChainLink.amp`, and `resolveSkill` scales every `deal`, `heal`, `shield` and slot mark by it (the same `amp` a copy uses; a copy cast from it keeps it). Statuses are not scaled. Note: a heal computed from damage already dealt (Mirri's E, Valbrand's E) is scaled twice, as with every `amp` |
| Marksman | a temporary basic-attack card each turn | after the mage cards, each living marksman adds `RULES.marksmanTempAttack` (1) `{ kind: "attack", temp: true, tempUntil: opponent }` to its side's hand. Attack cards bind to no hero, so any hero of the side may play it. Like every temporary card (`isTempCard`) it never counts for the hand limit, cannot be discarded or stolen (a stolen one vanishes), vanishes after use (no graveyard) and at the end of the opponent's next turn |
| Tank | pulls a skill ("câu chiêu") once per turn | `playSkill` (`tankPuller`, `RULES.tankPull`): when an enemy plays a `oneEnemy` skill card on a hero standing in a lane next to a living tank of that hero's side whose `Unit.pullUsed` is unset, and the skill could pick the tank itself (not untargetable, no other taunting unit), the link's target becomes the tank, `pullUsed` is set and the log says "<tank> câu chiêu <skill> về mình". Checked when the card is played, after every other check (a refused play uses no pull), so the chain shows the real target and Quick answers see it. `pullUsed` is cleared at the start of the tank's own side's turn, like `cardlessUsed`. Not area skills, not spells, not basic attacks, not copied casts (they are not played) | a marksman facing a living, targetable tank
must basic-attack a tank (Taunt). **There is no limit of attacks per turn**: a basic attack makes one hit per full 100% attack speed
plus one more with the chance of the remainder. A dead unit stays grey in its lane, cannot be targeted, and respawns full HP in the
same lane **3 rounds** later. 7 lives each; running out of deck on a draw also loses.

Summon rounds (owner, 2026-11-30): only rounds 1, 5, 12, 21 and 30 summon (was 1, 3, 6, 10, 15) a new hero and open a new lane (`RULES.summonRounds`, lanes in `RULES.laneOrder`); every other round goes straight to the card play, and respawns still come back on their own.

## Chain

Playing a card opens a chain link, and so does a Standby trigger aimed at an enemy (a trigger link). Targets are chosen when the
card is played or the trigger triggers (the part before `;` in the card text) and re-checked when the link resolves (the part after
it). Priority passes to the other side, which may answer with a Quick card; answers stack. When both sides pass in a row, links
resolve last-in first-out; a chain opened in the Standby then lets the Standby end (see Turn flow). A link whose caster is dead or
stunned at resolution fizzles (a trigger link only when its carrier is gone); its targets are re-checked and dead or untargetable
ones are dropped. A link with `mod.excludeUids` (a partial dodge) resolves without those units.

## Spells (owner, 2026-11-30)

Spells are cards a side plays, not a hero: `Plugin.spells` holds `SpellDef { id, name, speed, cost, target, resolve }`
(`engine/spell.ts`); the 30 spells of `art/spells/BRIEF.md` live in `content/spells.ts`, every number in `SPELL_BALANCE`.

| Rule | How |
|---|---|
| Kinds | only `normal` (own turn, empty chain) and `quick` (also as an answer on an open chain) |
| Cost | mana from the side's shared pool; a function returns null when a Quick answer has nothing to answer (Stealth, Counterspell, Spike Trap, Net Trap) |
| Targets | `SpellTarget`: none, one or two allies, one or two enemies (stealthed excluded, a taunter forced), all allies, all enemies, a dead ally, a side's token; `spellCandidates` lists them, `SPELL_PICKS` says how many the player picks |
| Chain | `playSpell` pays, sends the card to the graveyard and pushes a link with `spell: true` (`skillId` = spell id, no caster); it resolves with `SpellContext` (deal / heal / shield / status with no source unit) and emits `spellResolved` |
| Statuses | a spell's status records the spell id, so the client shows the spell's art; "until the end of the target's next turn" is 1 turn when the target's side is not acting, 2 when it is |
| New status flags | `blocksAttacks` (root), `taunts` (enemies' single-target skills and basic attacks must pick the carrier), `cannotDie` (undying: HP floor 1), `blocksStatuses` (stone form: no harmful status lands) |

## Decks (owner, 2026-11-30)

A deck is 40 cards of spells and item components only (owner, 2026-12-02: no basic attacks, no skill cards; was at least 12
basic attacks plus the roster's skill cards `skillCopies`): `DeckCard` = `{ kind: "spell", spellId }` or `{ kind: "item", itemId }`
(components only; finished items are combined in play). Skill cards and basic attacks are created by the Draw Phase `skill`
choice (see Turn flow), the mage's temporary card and the support's summon cards. `createGame(host, { ..., deck: { A, B } })`
gives every deck card an id and shuffles it; a side without a deck gets `sharedAttacks` basic-attack cards (an engine-test
filler only).

| Rule | How |
|---|---|
| Size and copies | `RULES.deck`: exactly 40 cards, at most 3 copies of one spell or item, at least 12 basic attacks; `validateDeck(host, cards)` (`engine/deck.ts`) returns every broken rule in Vietnamese |
| Starter decks | `content/starter-decks.ts`: 10 decks (id, Vietnamese name and theme), each a different plan (attacks, Quick spells, item forge, sustain, burn, defence, stealth burst, lockdown, tricks, balanced); every player starts with them |
| Local play | the person picks one of the 10 before the draft (`screens/deck-pick.ts`), a bot takes a random one |
| Online play | the server keeps each guest's decks (memory, or Postgres `decks`), the client lists them with `GET /decks` and joins a match with one deck id; protocol in `packages/shared/src/online.ts` |
