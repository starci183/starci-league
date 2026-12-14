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

Velvette's betrayal uses generic engine support: `UnitHooks.retargetLink(world, carrier, link)` runs on the caster once at
resolution of a basic attack or single-target hero skill, after action-blocking checks and before target dodges. A returned
unit fixes the new target. `ctx.answer({ damageScale: 1, reflect: 0, redirectToOwnAlly: true })` instead chooses a random own
ally when the answered link resolves, taking precedence over that passive roll. `engine/retarget.ts` excludes self, dead
heroes, tokens and untargetable heroes, then respects Taunt and marksman tank priority within the new pool; no candidate
preserves the original link target. `forceAttackOwnAlly(world, attacker)` uses the same pool and calls `strike`, bypassing
voluntary action checks without spending cards, mana or a cardless allowance. The actual attacker keeps its side, stats,
attack speed, crits, hooks and event attribution; explicit enemy-only hooks retain their side conditions. It returns false
when the attacker is dead, a token, the game is over or no recipient exists. `StatusDef.permanent` skips turn-end expiry
but still allows cleanse/death removal; `applyStatus` returns whether the entry survived application and its events, so
blocked or immediately cleansed applications cannot add Say counters. See [Velvette](heroes/velvette.md) for kit policy.

| Hook | Where it is declared | Called |
|---|---|---|
| `onEvent(world, carrier, event)` | a hero's `passive`, a status, an item | for every event while the carrier is alive (`skillResolved`, `damageDealt`, `basicAttack`, `unitDied`, `turnStart`, `standby`, `turnEnd`, `summoned` (a hero's first placement from the roster, not a respawn), `unitMoved`, `manaSpent`, `healed`, `shielded`, `spellResolved`, `tokenGone`, `crit`, `itemEquipped`, `statusApplied`, `chainResolved`) |
| event `standby` | the engine | a side's **Standby Phase** starts (`{ side }`, filter on it yourself). Every effect whose text says "Trong Standby Phase của bạn" (or "đầu lượt của bạn") listens here, not on `turnStart`: Malus's Apples, Krillmaw's Hunger, Kaszhra's Isolated Prey, Liandry's Ashes, Áo Choàng Lửa, Lời Thề Hiệp Sĩ, Warmog, Bùa Xanh, the Ignite burn and Sanctuary spells. An effect that chooses no target resolves in the hook; one aimed at an enemy goes on the chain (`activateTrigger`) |
| event `turnStart` | the engine | engine bookkeeping at the end of the side's Draw Phase, before `standby`: statuses that last "until the start of the next turn" leave here (`endsThisTurn`, `endsAtOwnTurnStart` in `content/spells.ts`), Gargoyle and Redemption reset their per-turn counters. No card-text effect listens to it |
| `activateTrigger(world, carrier, triggerId, targets)` + `Plugin.triggers: TriggerDef[]` | content (`game.ts` exports it) | a triggered effect as a chain link (`ChainLink.trigger: true`, `skillId` = the `TriggerDef` id, `casterUid` = the unit whose effect it is, `targetUids` chosen now; no link without a target). The carrier's opponent gets priority and may answer with a Quick card; `targetedNow` / `aimedAtSide` / `topLinkIsSingleTarget` see its fixed targets (Lirien's Crystal Ward, Stealth and Clasp's Overload Clamp answer skill cards only). At resolution it fizzles when the carrier is gone (a stun does not stop it), its targets are re-checked, a negate / redirect / partial dodge / `damageScale` / reflect applies as on any link, then `TriggerDef.resolve({ world, carrier, targets, link, deal, status, log })` runs (`deal` and `status` are tagged `TriggerDef.skillId`). Kaszhra's Isolated Prey (the roll happens at resolution), Áo Choàng Lửa's Hỏa Quyển |
| `pushForcedAttack(world, attacker, target)` + `ChainLink.window` | content (`game.ts` exports it) | a compelled basic attack as a real chain link (owner, 2026-12-02, Noctua's Moonlit Ball): spends nothing (the caller burned the card), the link is flagged `window`, goes through `pushLink` (so `chainLinkAdded` fires, Owl Eyes rolls on it and both sides get priority), and fizzles like any attack link (attacker stunned/Rooted, target gone). `pass` resolves links last to first as before, but when a link's resolution left a `window` link on top it stops and waits for that link's own two passes (the rest of the chain stays under it; `chainResolved` fires only when the whole chain is done). Content pushes the next forced attack from the `basicAttack` event of the previous one. Returns false when nobody can attack or be attacked. `strike` stays for attacks with no window |
| `dodgeLink(world, carrier, link, caster)` | a status, a passive, an item | at resolution of an enemy **skill or basic-attack link** (not spells, not trigger links, not a link that already fizzled for a dead, stunned or silenced caster), once for each unit the link lands on now (its spec re-read, after redirects and partial dodges): `true` takes the carrier out of the link, and the hook consumes its own reason. A link that loses every target this way does nothing ("Mắt xích bị né trọn"); an area link only loses the dodgers. Ravessa's Shadow (`ravessa.shadow`) |
| event `chainResolved` | the engine | `{ links }`, after both sides passed in a row and every link of the chain resolved (not when the game ended on it): the chain as it stood, index 0 = link 1. Ravessa's Fallen Blades reads which links were hers |
| event `chainLinkAdded` | the engine | `{ link, length }`, immediately after any skill, attack, spell or trigger link is added and priority updated. Ravessa grants Jade Edge at exactly link 3, once per chain |
| events `linkResolving` / `linkFizzled` | the engine | `linkResolving { link, n }` right before link `n` (1 = bottom link) resolves, so a client can cut a chain's events per link. `linkFizzled { link, n, cause, statusId?, byLink?, reason }` when it did nothing: `cause` = `negated` (an answer cancelled it), `dodged` (every target dodged), `dead` (caster gone), `noTarget` (an attack's target gone), `status` (`statusId` = the caster's first status with the blocking flag: stun, silence, root...; `byLink` = the chain link that put it on, when in this chain). `reason` is also the log line "Mắt N bị hụt: ...". The client's chain stage (match UX lock 4.5) reads both |
| `withDamageAction(world, run)` | the engine | scopes one cast, basic attack, reflected shard volley or delayed wave. `damageDealt` includes `actionId` and `hitIndex`: per-source numbering of enemy-hero hits that actually cost HP, zero for other hits. Reactions share the action; nested casts/attacks get their own and restore the caller's scope in `finally`. Solenne rolls on indexes 1–3 only. The scope is synchronous runtime state, not serialized match state |
| `StatusDef.blocksMovement` | a status | `swapLanes` and `pullToLane` refuse movement of a carrier, including moving it as the partner of a swap. Brannoch's one-turn `brannoch.pinned` is harmful crowd control, separate from Root; recycled casts omit it |
| `grantSkillCard(world, side, heroId)` | content (`game.ts` exports it) | gives the side 1 new lasting skill card of that hero, slot rolled with `RULES.skillDrawOdds` among its card slots (the Draw Phase skill-pile roll, without `drawPick`). Ravessa's Fallen Blades |
| `beforeHitDealt(world, carrier, hit)` | same | before a hit the carrier deals lands; may change or cancel it |
| `beforeHitTaken(world, carrier, hit)` | same | before a hit lands on the carrier; Crystal Ward instead modifies the answered link |
| `onDeath(world, carrier)` | same | once when the carrier dies (`onEvent` no longer reaches a dead unit) |
| `beforeHeal(world, carrier, h)` / `beforeShield(world, carrier, s)` | same | on **every living unit** before any heal / Shield lands (`h`/`s` = `{ source, target, amount }`, change `amount`; filter on the target yourself). Then the target's `healingTaken` multiplier, then the event `healed` / `shielded` `{ source, target, amount }` with what really landed. `healUnit(world, source, target, amount)` / `shieldUnit(...)` take the source and refuse an ally's help to an Isolated unit (`blocksAllyHelp`). Seluna has no Moon pool or healing multiplier: each own Standby heals the lowest-current-HP eligible ally for a flat amount; Q/E/R use fixed base healing plus missing HP. Her E forecasts the pending chain on a disposable state, leaving live state and RNG unchanged. Zephyra has no Wind pool or accumulating power: her content hooks track only each current Shield layer's actual granted size through partial hits, clear it on break, and pass 25% to an adjacent ally (100% during her two-turn R). Her own Standby grants a flat Shield to the lowest-HP eligible ally |
| `attackSpeedBonus(world, carrier, attacker)` | same | on every living unit when a basic attack resolves; the sum is added to `attacker.base.attackSpeed` (`attackSpeedOf`) before the hit count is rolled. `base.attackSpeed` stays the hero's base. Pyrra's Rattler (self: `attacker === carrier`), Zephyra's Tailwind (flat +8% for shielded allies, no accumulation) |
| `StatusDef.onRemove(world, carrier, status)` | a status | whenever an entry leaves its carrier: expiry at the end of its side's turn, death (statuses leave before `onDeath`), or `removeStatus(world, unit, id, sourceUid?)` / `removeStatusWhere`, which every removal in engine and content goes through (Zephyra's two-turn Bao Loc status uses ordinary expiry; it no longer grants AD/AP) |
| `StatusDef.harmful` | a status | the debuff label (every content status says `true` or `false`): cleanses (the Cleanse spell) and Kaszhra's passive read it; Malus's Apple eats a harmful status that is crowd control (`isCrowdControl` in `content/heroes/malus.ts`) |
| `StatusDef.perSource` | a status | `applyStatus` keeps one entry per `(id, sourceUid)` instead of refreshing the one entry of that id (Rinka's Charm, Noctua's Lit). Hooks still run once per carrier: `hooksOf` lists each status definition once |
| `ctx.answer({ damageScale, reflect })` | a Quick skill module | marks the link it answers (`ChainLink.answers`, the top of the chain when it was played): that link deals `damageScale` of its damage, then the answering unit deals back `reflect` of what it would have dealt. The legacy single-hit calculation remains `round(HP lost / damageScale * reflect)` |
| `ctx.answer({ damageScale, reflect: 0, reflectShards })` | a Quick skill module | Crystal Ward opts into returning the blocked amount as separate skill hits. Content rolls the X,Y shard count; `resolveSkill` reports the raw enemy damage removed by `damageScale`, before mitigation, Shield or HP limits, including nested copies and placed slot marks. After the skill resolves, `reflectBack` splits that budget equally, using the answer's caster, damage type and skill id; each hit independently triggers damage hooks and Prism. The target is the original enemy caster by UID, even after movement; shards stop when either caster dies. No damage budget means no shards. Ward retains 67% damage and returns 3 shards. Its temporary card scales the blocked fraction once by `amp` (33% × 70% = 23.1% blocked), so the returned budget is also 70%; count and flat Prism bonuses remain unchanged. Other reflect/redirect modifiers keep their existing behavior |
| `ctx.answer({ ..., exclude: [uid] })` | a Quick skill module | a partial dodge (`LinkMod.excludeUids`): at resolution the answered link's targets are resolved from its target spec (auto specs like `allEnemies` too), the excluded units are taken out, and the rest is passed as fixed targets; a basic attack on an excluded unit hits nothing (Kaszhra R, Ravessa E answering an area link aimed at her) |
| `ctx.answer({ ..., redirect: true, redirectTo: uid })` | a Quick skill module | a redirect onto another unit (`LinkMod.redirectUid`): the answered link's targets become that unit instead of the answering one (Borvik's Bulwark omits it and takes the hit himself); a fallen redirect target leaves the link's own targets. Sylvaren's Leafstep first swaps lanes with his chosen ally through `swapLanes`; the ally in his old lane receives the hit at `damageScale`, and the attacker's slot gets one passive-source arrow. A failed swap does neither |
| `ctx.markSlot(lane, amount, type, source?)` + `placeSlotMark(..., skillId, source?)` / `detonateSlotMarks` | a skill module, a hook | **slot marks** (`GameState.slotMarks: SlotMark[]`, public): delayed damage on an enemy SLOT. `ctx.markSlot` applies the cast's `amp`, `damageScale` and borrowed damage type; the amount is fixed when placed. Optional `SlotMark.source` is `"passive"`, `"Q"` or `"R"`. At the start of the owner's side's next Standby, before `standby` and off the chain, marks with the same lane, owner, skill, damage type and source sum into one wave. Sylvaren has up to three source stacks per slot, resolving **passive → Q → R**, each through its own `dealDamage` call (mitigation, remaining Shield, hit hooks and damage reactions run separately). Each wave looks up the slot's occupant again: every lane has a unit; a downed occupant makes that wave fizzle, including one killed by an earlier wave. Marks survive their owner's death. Borrowed casts retain their own caster and damage type. Untagged callers keep individual hits, in insertion order after tagged waves. Pending marks are removed before resolving, so reaction-created marks wait for the next Standby |
| event `slotMarkDetonated` | the engine | One event after each non-empty stack resolves, including a shielded/cancelled hit or fizzle: `{ type: "slotMarkDetonated", source: Unit \| null, markSource: "passive" \| "Q" \| "R" \| null, side, lane, target: Unit \| null, amount, damageType, skillId, damageDealt }`. `source` is the owning unit (possibly dead, null if absent); `side` owns the marks, the slot is on the other side; `amount` is the raw stack sum and `damageDealt` is HP lost. A fizzle has null `target` and zero damage; untagged marks have null `markSource`. This gives the client one arrows-falling effect per wave, distinct from the ordinary `damageDealt` reaction event |
| source-cancelled hits | the engine (`dealDamage`) | a hit cancelled by its source's `beforeHitDealt` (Blind, Sylvaren's Seedling Arrows) stops there: the target's `beforeHitTaken` and `beforeAnyHit` never see it |
| `ChainLink.cardCid` | the engine | the card `playSkill` played for the link (absent for an attack); Clasp's Overload Clamp takes exactly that card from the graveyard |
| `summonToken(world, owner, { kind, maxHp, armor?, mr?, expiresTurns? })` | content | the side's summon slot (law: "Ô triệu hồi phụ"): one token per side (`token: true`, `lane: TOKEN_LANE` = -1, no passive, never acts), a new one replaces the old. Every role except fighters may attack it (fighters only hit opposite), `oneEnemy` / `upToEnemies` may not unless the skill sets `targetsTokens`, `allEnemies` hits it, `allAllies` / `oneAlly` / `opposite` never see it, `aliveOf` lists heroes only (`tokenOf` finds the token). It never counts for lives: killed, expired (`expiresTurns` of its side's turn ends) or replaced, it leaves the board (`removeToken`, event `tokenGone`, no `unitDied`). Malus's Orchard Guardian tree. Owner rule (2026-12-02): the summon slot has no "opposite" at all. A token never acts by default; a token whose kit lets it attack (e.g. an automatic hit in its side's Standby Phase) must say so in its text and hits a RANDOM enemy hero ("đánh ngẫu nhiên"), never "the opposite" |
| role rules in `game.ts` | the engine | Taunt: while the enemy has a living, targetable tank, a marksman's basic attack must hit a tank (`attackTargets`). A support's first summon (not a respawn) brings 1 Q and 1 E card of its own into the hand, taken from the deck if there, else created (a full hand still takes them: the End Phase discards) |
| `HeroDef.actions` + `heroAction(world, side, unitUid, actionId, args)` | a hero | a hero action besides cards, on the side's own turn with no open chain. `HeroAction.step` = `"main"` (default: "Một lần mỗi lượt, trong Main Phase của bạn": Aurelle's Sunbeam button; taken from the Standby it ends the Standby, a refused one changes nothing; Cinderclaw's old `pickShell` is gone, owner 2026-12-05: his Shell is now his Draw Phase choice, see `HeroDef.drawPick`) or `"standby"` (only while `GameState.step` is `"standby"`: Pyrra's `chooseGun`) |
| `HeroAction.options(world, unit)` | a hero action | every argument list `run` accepts now (Pyrra `[["rattler"],["cannon"]]`); empty = no valid use; read by the bot and the client pickers |
| `StatusDef.crowdControl` | a status | a `recycled` cast (a Shell card, `origin: "recycled"`, cost − the card's `discount`) does not apply it |
| `HeroDef.drawPick = { options(world, unit), take(world, unit, pick) }` | a hero | replaces the hero's skill card from the Draw Phase skill pile while `options` lists anything (owner, 2026-12-05, Cinderclaw's Scrap Shell): `drawHeroSkill(world, side, unit)` calls `take` with the FIRST option in place of rolling a new skill card; an empty list falls back to the normal roll. The Draw Phase has no choice since 2026-12-10, so neither has the pick: `options` are ids (Cinderclaw: graveyard card ids of Q/E skill cards, one per skill, never R) listed best first (Cinderclaw: the most expensive), the one the bot always took |
| `fillGrave(world, side, count)` (`content/heroes/cinderclaw.ts`) | content | creates `count` new skill cards straight in a side's graveyard (owner, 2026-12-05: decks hold no skill cards since 2026-12-02, so "vứt chiêu xuống mộ" makes the cards; Cinderclaw's Q `q5`, E `e5`, R `r1`, X,Y). Each card is a `cardSlots` slot of one of the side's own heroes on the board, alive or dead (tokens left out); a hero+slot pair not yet in the graveyard is preferred (random among those, re-read per card), else any pair at random. The deck is never touched. The caster's side is used, so a copy (Mirri) fills the copier's graveyard with its own team's skills |
| `HeroDef.recycledPower(world, caster)` | a hero | multiplies the `amp` of every `recycled` cast (a Shell) by this hero when it resolves, so every `deal`, `heal`, `shield` and slot mark is scaled. Cinderclaw: 1 + p2 × Scrap (Scrap = skill cards in the caster side's graveyard at resolution; owner, 2026-12-05). Absent = 1 |
| `GameState.step` + `endStandby(world, side)` | the engine | the turn step: `"draw"`, `"standby"`, `"main"`, `"end"` (null during the hidden summon); the Draw Phase never waits (owner, 2026-12-10; `"draw"` stays only when its deck draw lost the game), a turn rests in `"standby"` or `"main"` (see Turn flow). `Player.actsThisTurn` is now only a counter of the side's plays this turn |
| `SkillModule.spend` + `playSkill(..., spend)` | a skill | a chosen mana cost (Aurelle's Sunbeam); the module reads `ctx.spent`; a copy spends the minimum |
| event `manaSpent` | the engine | emitted whenever a side pays mana from its pool (Aurelle learns AP from it) |
| `Player.manaSpentThisTurn` | the engine | mana the side has paid from its pool (skills, spells, Quick answers, hero actions) since its current turn started; reset in `startTurn`, payments in the opponent's turn not counted (owner, 2026-12-02: Aurelle's Lucent Orb reads it as M) |
| `content/targeting.ts` | content helpers | `targetedNow` ("Quick khi bị nhắm") and `otherEnemies` (random splash targets) |
| status flags `blocksActions`, `blocksSkills`, `healingTaken`, `untargetable`, `blocksAllyHelp` | a status | read by the engine when checking an action, a target or a heal |
| `combineItems(world, side, cardA, cardB)` / `equipItem(world, side, card, unitUid)` | the engine (`game.ts`) | law V2 items: 2 component cards in hand (no gold, owner 2026-11-30) → the finished item card of `ItemDef.recipe`; equipping is a play on an own living hero with a free slot (`RULES.itemSlots` 3), stats go into `base` (HP × `RULES.itemScale`), `Unit.items` keeps them through death, event `itemEquipped`. A worn item's hooks join `hooksOf` (each id once). Content: `content/items.ts`, numbers `ITEM_BALANCE`, text `docs/ITEMS.md` |
| crit | the engine | a basic attack hit rolls `critChanceOf` (base `crit`, 0 for `HeroDef.noCrit`: Krillmaw; no roll at 0) and deals × `RULES.critDamage`; `Hit.crit` tells hooks, event `crit` follows the hit |
| `beforeAnyHit(world, carrier, hit)` | an item, a status, a passive | on every living unit after the source's and target's hooks (auras: Frozen Heart, Abyssal Mask) |
| `beforeStatusTaken(world, carrier, s)` | same | before a status lands on the carrier; `s.cancelled = true` refuses it (Quicksilver Sash) |
| event `statusApplied` | the engine | `{ target, id, turns, sourceUid?, skillId? }`, emitted at the end of `applyStatus` once the status landed (new or refreshed; `turns` is the entry's duration now), after every `beforeStatusTaken` let it through. A listener may remove it at once: Malus's Harvest eats the first crowd control an ally receives each turn if the round's Apple remains (one fresh Apple at own Standby, unused expires at round end; E spends the same Apple), marks its source with Phấn Hoa and, with the Guardian tree up, applies it back on the source with `skillId` `malus.r` (such a bounce never bounces again) |
| `drawSkillPile(world, side)`, `drawHeroSkill(world, side, unit)` | the engine (`game.ts` exports them) | the automatic Draw Phase (owner, 2026-12-10, replacing the 2026-12-02 `chooseDraw` choice and its `"draw"` waiting step; there is no draw Action any more): every turn except a side's first, `RULES.deckDraw` (1) card from the deck (an empty deck on the draw loses), then `drawSkillPile`: with `RULES.skillPileSkillChance` (50%) 1 lasting skill card of one own living hero on the board with a card slot (picked uniformly at random; `drawHeroSkill`: slot rolled with `RULES.skillDrawOdds` Q 40% / E 40% / R 20% among its card slots, `cardSlots`: Aurelle's cardless R is never rolled; a hero with `HeroDef.drawPick` options takes its first option instead: Cinderclaw's Shell), else 1 lasting basic-attack card, both created; no living hero with a card slot = the basic attack. `drawSkillPile` returns the hero id of the skill card, or null for the attack |
| `GameState.pendingDiscard` + `discardCards(world, side, cardIds)` | the engine | the hand limit, Yu-Gi-Oh style (owner, 2026-11-30, `RULES.handLimit` 8, was 10 with burn-on-draw; owner, 2026-12-02: 6): drawing and receiving cards (draws, support cards, Clasp's steals, Foresight) never burn. At the end of the End Phase, a side holding more than 6 lasting cards (temporary cards never count; they vanish first as before) gets `pendingDiscard = { side, count }` (count = the excess) and its turn waits in `step` `"end"`. `discardCards` takes exactly `count` distinct lasting card ids from that side's hand (any kind), puts them in its graveyard (Mordrek's and Cinderclaw's graveyard rules see them), clears `pendingDiscard` and passes the turn. Errors (RuleError): `endTurn` or any Main move while pending: "Phải bỏ N lá trên tay xuống Mộ trước khi hết lượt (tối đa 6 lá)"; `discardCards` with nothing pending for that side: "Không có lá nào phải bỏ"; a repeated id: "Mỗi lá chỉ chọn một lần"; a wrong count: "Chọn đúng N lá để bỏ"; an id not in hand: "Không có lá này trên tay"; a temporary card: "Lá tạm không cần bỏ: nó tự biến mất" |
| event `turnEnd` | the engine | the side's End Phase (`step` `"end"`), emitted by `endTurn` before the side's statuses count down (Dragon's Claw) |
| `ItemDef.anyTarget` | an item | a non-fighter wearer's basic attack picks targets like a marksman (Rapid Firecannon); fighters remain opposite-only |

| File | Owns |
|---|---|
| `engine/rules.ts` | every number of the rules (respawn 3 rounds, the Draw Phase: `deckDraw` 1, `skillPileSkillChance` 0.5, `skillDrawOdds`, hand limit 6 checked in the End Phase, no attack limit, mana) |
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
| `targets` | the units chosen when the card was played, re-checked at resolution (unit kinds stay locked on those units, area kinds are re-read: see Chain, "Khoá theo tướng") |
| `front` / `inFront(target)` | the enemy hero that stood opposite the caster when the link was put on the chain (alive, wherever it stands now; for a copied cast, the one opposite now), and whether `target` is that hero or the one opposite now. Fighters' "only the hero in front" checks use `inFront` (hooks: `inFront(world, unit, target)` from `engine/cast.ts`, which reads `world.resolving.frontUid`) |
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
   + 20 and is always Quick; it cannot be played facing another Copycat (recursion block) or a downed opposite. Mirri copies only the
   opposite enemy's R, at `amp` 1; her player chooses its targets by the original R's target type. A stolen card is paid from the thief's pool
   at its own cost.

## Turn flow (V3 + owner's changes, 2026-11-29; phases Yu-Gi-Oh style, 2026-11-30; the automatic draw, 2026-12-10)

Round start: open the next lane, respawn units whose wait is over, both sides pick a hero and lane face down, reveal together
(`phase` `"summon"`, `step` null). The first side alternates (A on odd rounds, B on even). Then each side's turn runs four phases,
kept in `GameState.step` while `phase` is `"main"`, the same order the card text uses (`docs/CARD_TEXT.md`):

1. **Draw Phase** (`"draw"`): on a side's first turn it passes by itself (no draw). On every other turn it is automatic, with
   no choice (owner, 2026-12-10, replacing the 2026-12-02 choice "skill card plus attack, or 2 deck cards"; `RULES.deckDraw`,
   `RULES.skillPileSkillChance`, `RULES.skillDrawOdds`): the side draws **1 card from its deck** (running out of deck on this
   draw loses) **and 1 card of the skill pile**: 50% one lasting skill card of one of its own living heroes on the board (the
   hero picked uniformly at random among those with a card slot; Q 40% / E 40% / R 20%, among the slots that come as cards;
   Cinderclaw, owner 2026-12-05: instead of a new card of his own he takes the best Q or E skill card of his side's graveyard as
   a Shell, no Q/E there = the normal roll), 50% one lasting basic-attack card, both created; no living hero with a card slot =
   the basic attack. The turn never waits here. Then, as before: no reward cards (owner 2026-11-30: the free basic attack
   and the item or gold card are gone, and there is no gold card at all); the shared mana pool regenerates (200 max, 80 start, +5
   per turn, owner 2026-11-30), each living mage gets one temporary Q/E card (owner 2026-12-02: no R, preserving Q:E weighting 2:1; it never counts for the hand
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
| Mage | its temporary card is free and weaker | the card carries `fixedCost` (`RULES.mageTempCost` 0, paid instead of the skill's cost and spend; a cost function returning null still refuses it) and `power` (`RULES.mageTempPower` 0.7). `playSkill` puts `power` on the link as `ChainLink.amp`, and `resolveSkill` scales every `deal`, `heal`, `shield` and slot mark by it (the same `amp` a copy uses; a copy cast from it keeps it). Statuses are not scaled. Note: a heal computed from damage already dealt (Valbrand's E) is scaled twice through `ctx.heal`; Mirri's E uses the actual damage lost and heals its share without applying `amp` again |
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
resolve last-in first-out, then the `chainResolved` event carries the whole chain; a chain opened in the Standby then lets the Standby end (see Turn flow). A link whose caster is dead or
stunned at resolution fizzles (a trigger link only when its carrier is gone), a skill link whose caster is Silenced fizzles, and **a basic-attack link whose attacker is Rooted (Xích Chân, `blocksAttacks`) fizzles** (owner, 2026-12-02, with Aurelle's Light Bind: a Quick Root on an attacker makes its pending attack miss); its targets are re-checked and dead or untargetable
ones are dropped. A link with `mod.excludeUids` (a partial dodge) resolves without those units.

**Khoá theo tướng: a skill keeps the unit it aimed at** (owner, 2026-12-05: "chiêu target A mà A đổi chỗ thì skill chain dưới thì
vẫn giữ target ... kể cả target tướng trước mặt"). When a link goes on the chain it stores the units it aims at in `targetUids`, and
the enemy hero standing opposite its caster in `frontUid`. If that unit later moves (a swap, a pull, a dodge step), the link still
hits it, in its new lane. A unit that died or turned untargetable (Stealth) before resolution is dropped, as before; nobody is
hit in its place. Per target kind:

| Kind | At resolution |
|---|---|
| `self`, `oneEnemy`, `upToEnemies`, `oneAlly` | locked: the chosen units (this was already so) |
| `opposite` (the hero in front) | **locked**: the hero opposite the caster when the card was played (`playSkill` stores it); it is no longer re-read from the lane |
| basic attack | locked: its declared target (already so); a fighter's "only the hero in front" rule accepts the hero locked in `frontUid` |
| `oppositeAndAdjacent`, `allEnemies`, `allAllies` | **re-read**: they name a place or a whole side, not a unit, so whoever stands there now is hit (an area round the caster's lane follows the caster's current lane) |

Copied casts (Mirri's Copycat, `castCopied`) have no link of their own and read the board when they run. Readers of a pending
link (`targetedNow`, `aimedAtSide`, Lirien's Crystal Ward, Ravessa's Shadow Step) read the same locked units
(`pickTargets(..., locked = true)`). Only an explicit effect moves a hit: a redirect answer (`redirect` / `redirectTo`: Borvik's
Bulwark, Sylvaren's Leafstep), a hostile retarget (`redirectToOwnAlly`, `retargetLink`, Velvette), the tank pull at cast
(`tankPuller`), a negate or a partial dodge. A swap alone never moves a hit any more.

**A side may chain onto its own links** (owner, 2026-12-02: "tướng mình cũng tự mở chuỗi, tự lồng chain nhau"), Yu-Gi-Oh style:
after a side adds a link, priority goes to the opponent (`pushLink`); if the opponent passes (`passes` 1), priority comes back to
the side that added the top link, which may add another Quick link of its own (any of its heroes, `passes` back to 0) or pass, and
then the chain resolves. A side never adds two links in a row without the opponent getting the chance to answer in between. So
Ravessa's side can open with her Q in its own turn (link 1), add an E or another hero's Quick card (link 2) after the opponent
passes, then her R (link 3) after another pass, with no enemy card in between (test in `content/heroes/ravessa.test.ts`).

## Spells (owner, 2026-11-30)

Spells are cards a side plays, not a hero: `Plugin.spells` holds `SpellDef { id, name, speed, cost, target, resolve }`
(`engine/spell.ts`); the 30 spells of `art/spells/BRIEF.md` live in `content/spells.ts`, every number in `SPELL_BALANCE`.

| Rule | How |
|---|---|
| Kinds | only `normal` (own turn, empty chain) and `quick` (also as an answer on an open chain) |
| Cost | none: spells cost no mana (owner, 2026-12-09: "bài phép đâu tốn mana"; was 0 to 40 from the shared pool). `usable` returns false when a Quick answer has nothing to answer (Stealth, Counterspell, Spike Trap, Net Trap); `spellUsable` checks it |
| Targets | `SpellTarget`: none, one or two allies, one or two enemies (stealthed excluded, a taunter forced), all allies, all enemies, a dead ally, a side's token; `spellCandidates` lists them, `SPELL_PICKS` says how many the player picks |
| Chain | `playSpell` checks `spellUsable`, sends the card to the graveyard and pushes a link with `spell: true` (`skillId` = spell id, no caster); it resolves with `SpellContext` (deal / heal / shield / status with no source unit) and emits `spellResolved` |
| Statuses | a spell's status records the spell id, so the client shows the spell's art; "until the end of the target's next turn" is 1 turn when the target's side is not acting, 2 when it is |
| New status flags | `blocksAttacks` (root), `taunts` (enemies' single-target skills and basic attacks must pick the carrier), `cannotDie` (undying: HP floor 1), `blocksStatuses` (stone form: no harmful status lands) |

## Decks (owner, 2026-11-30)

A deck is 40 cards of spells and item components only (owner, 2026-12-02: no basic attacks, no skill cards; owner,
2026-12-10: still no basic attacks, the short 2026-12-09 "attacks in the deck" change is reverted): `DeckCard` =
`{ kind: "spell", spellId }` or `{ kind: "item", itemId }` (components only; finished items are combined in play). Skill
cards and basic attacks are never deck cards: the Draw Phase skill pile (see Turn flow), the mage's temporary card, the
marksman's temporary attack and the support's
summon cards create them. `createGame(host, { ..., deck: { A, B } })`
gives every deck card an id and shuffles it; a side without a deck gets `sharedAttacks` basic-attack cards (an engine-test
filler only).

| Rule | How |
|---|---|
| Size and copies | `RULES.deck`: exactly 40 cards of spells and item components, at most 3 copies of one spell or item, a basic attack refused; `validateDeck(host, cards)` (`engine/deck.ts`) returns every broken rule in Vietnamese |
| Starter decks | `content/starter-decks.ts`: 10 decks (id, Vietnamese name and theme), each a different plan with no basic attacks (attacks, Quick spells, item forge, sustain, burn, defence, stealth burst, lockdown, tricks, balanced); every player starts with them |
| Local play | the person picks one of the 10 before the draft (`screens/deck-pick.ts`), a bot takes a random one |
| Online play | the server keeps each guest's decks (memory, or Postgres `decks`), the client lists them with `GET /decks` and joins a match with one deck id; protocol in `packages/shared/src/online.ts` |
