# VFX code tools

| Where | What |
|---|---|
| `cocos/assets/scripts/vfx/kit.ts` | palette tools: `softBeam`, `orb`, `impact`, `charge`, `bolt`, `groundWave`, `aura`, `shards`, `dust`, `canvas`, `seeded` |
| `cocos/assets/scripts/vfx/helpers.ts` | particles (`emit`, `burst`, `stream`), board geometry (`mainOf`, `targetsOf`, `aim`), paths (`straight`, `bent`, `lob`, `fly`), shapes (`flash`, `star`, `motes`, `drops`, `smoke`, `flames`, `slashArc`...), melee (`meleeSlash`, `meleeStab`, `meleeSmash`) |
| `cocos/assets/scripts/vfx/fx/` | shaders: `dissolver` (break/vanish), `gradientMap` + `ramps.ts` (tint greyscale pieces), `flowPath` (vines, roots, trails, water strips); to add: water flow map, smoke scroll, wind warp, Bloom (`.claude/concepts/vfx/split.md` toolbox) |
| Blender Mantaflow | flipbook sheets for fire, smoke, splashes -> ParticleSystem Texture Animation |
| `cocos/assets/scripts/vfx/fx/hsl.ts` | `hslAdjust(sprite, {hue, sat, light, toward?, pull?})`: HSL recolour for reflected/copied skills (effect `cocos/assets/effects/vfx-hsl.effect`, material `resources/vfx/fx/vfx-hsl.mtl`, normal + add); Graphics-drawn or custom-material sprites can't be recoloured |
| `cocos/assets/scripts/vfx/swap.ts` | card lift-and-fly / slide moves |
| `cocos/assets/scripts/vfx/reactions.ts`, `cc-looks.ts` | reactions after a link; shared crowd-control looks |
| `cocos/assets/scripts/screens/match-fx.ts` | shield-break hook (`findShieldBreaks`): a hit that EMPTIES a unit's Shield plays the giver's `<giverHeroId>_shield_break` once on that unit, after the link; register that key to get it (a dent plays `<giverHeroId>_shield_absorb` if registered). A copied or stolen shield breaks with the original hero's key, recoloured by the copier's `COPY_HUE`. A Shield given right after a break by someone other than the hitter (Zephyra P) hops from the emptied unit (`originUid`); a casterless group of one hero's Shields plays its registered `<hero>_p` as a reaction, never its basic |
| `cocos/assets/scripts/screens/match-fx.ts` | shield-absorb hook (same `findShieldBreaks` walk): a hit whose `shieldAbsorbed` > 0 leaves the Shield above 0 and costs no HP plays the giver's `<giverHeroId>_shield_absorb` once on that unit, after the link (same timing and `COPY_HUE` recolour as a break); register that key to get it |
| `cocos/assets/scripts/vfx/registry.ts` + `screens/match-fx.ts` | dodge hook (`setDodgeHook(hero, (layer, attacker, target) => Promise)`): a hero in `OWN_DODGE` whose link aimed at it resolves dodged/negated gets its own hook awaited in match-fx right after its Quick answer plays (a negated link emits no event; the negated link is found in `chainResolved` by `mod.negate` + target) and in the OWN_DODGE no-hit branch (attacker = the negated link's caster slot, target = the hero's slot now) instead of the shared grey negate ring; no hook = nothing shows. Example: `ravessa-vc.ts` shadowDodge. The same `chainResolved` lookup fills `meta.negated` on a Quick answer (non-reaction): the VFX key of the link it negated (`"mirri_q"`); `clasp-vc.ts` E draws that card's real face |
| `screens/match-fx.ts` | hand-gain hook (the `<hero>_wish` loop): when a card id enters a side's hand in a change where a hero of that side cast, `<heroId>_wish` plays once on that hero with `anchors.handAlly` = her own hand (Mirri's Wishing Glass; Noctua `noctua_wish` = glint where the temporary Q / E cards land; the match screen already flies the real cards in, so draw none) |
| `cocos/assets/scripts/vfx/variants/<id>-vN/` | variants (shared helpers e.g. `malus-common.ts`, `lit-common.ts`) |
| `cocos/assets/scripts/vfx/scenarios.ts` | preview scenarios on the real match screen (`?vfx&hero=&variant=&scenario=`) |
| `scripts/art/record_vfx.mjs` | record clips: `node scripts/art/record_vfx.mjs <hero> <variant> <dir> 0.6 scenario:<name>:<sec>` |
| `scripts/build-cocos.mjs`, `scripts/sync-cocos.mjs` | build and sync the Cocos project |
| `scripts/art/guides/*_cut.py` | cut painted sprites (black -> alpha, luminance kept) |

Contract and budgets: `docs/VFX.md` §3 (timing), §4 (layers, sizes), §5 (engine events), §11 (shaders), §12 (reactions,
status, preview). Sonnet workers write the VFX code, the Opus thinker reviews (owner, `.claude/README.md` Models); Codex paints the sprites.


## Shared build lock (owner 2026-12-04, after lock clashes with 10 leads)
- Every Cocos build, sync, snapshot and record runs as `bash tmp/with-lock.sh <hero> <script>` (atomic mkdir of
  `tmp/cocos-build.lock`, unique token, released only by its owner; a heartbeat touches the lock every 30 s while the command runs, and only a
  lock with no heartbeat for 3 min is stale: v2 after builds > 20 min let two holders build at once). Never mkdir, write or remove the
  lock by hand, and never run `build-cocos`/`sync-cocos` outside it.
- Inside the lock: build + sync, then copy the build to `art/<hero>/vfx/_work/site-<pid>` and release; record from that
  copy on your own port, so another lead's rebuild can't break your clip (Brannoch's 404 corner clip).
- `npm run typecheck` green before every record; `npm test` green when kit code changed.
\n
- with-lock v3 (2026-12-05): FIFO ticket queue in tmp/lock-queue/, oldest live ticket takes the lock; tickets unrefreshed for 90 s are dropped. Edit the script only by writing a copy and mv-ing it over.
- Lock scope (2026-12-05): with-lock covers ONLY build + sync + copying the build to art/<hero>/vfx/_work/site-<pid>. Recording from that private copy on your own port runs outside the lock; record-only jobs from an existing copy take no lock.

## Draw order = creation order (found 2026-12-05, Brannoch Q)
Cocos draws sprites in the order they are CREATED, not the order the code updates them each frame. A piece that must
sit over another (a burst over the axe head, a star over a blade) is created after it. If raising a piece's strength
"does nothing", check creation order first.

## Stills scripts fail silently (found 2026-12-05, Brannoch v6.24)
A stills script kept leaving `*-hit.jpg` from an older build while reporting success. Before you call a still remade, check
its timestamp against the clip's and open it. A still that shows the wrong moment, for example a swing under the banner
instead of the hit, counts as missing.

## Sprite fill reveals leave a straight edge (2026-12-05)
A fill or mask reveal always has a straight leading edge, so it breaks the whole-VFX rule. Reveal strokes with alpha and
scale, or with painted frames, and never with fill.

## Kill stale servers before recording (found 2026-12-05, Brannoch v6.6–v6.8)
Leftover local web servers on a recording port (7531/7532/7533) keep serving an OLD site, so five rounds of code
changes never reached the clips. Before every record: kill whatever listens on the port, start the server from the
fresh build folder, and confirm the served bundle contains the new code (grep a changed string) before trusting a clip.
