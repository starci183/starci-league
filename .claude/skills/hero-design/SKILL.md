---
name: hero-design
description: Invent a new hero or rework a hero's kit (USP, passive, Q/E/R, weakness) for starci-league. Use when asked to design a hero, a kit, a USP or a skill ("thiết kế tướng", "tướng mới", "chốt usp", "làm lại bộ chiêu", "hero-design <name>").
---

# hero-design: a new hero or a kit rework

Map: `.claude/README.md`. Read first, in order:
1. `.claude/concepts/design/pillars.md`: the owner's locked rules (passive-first, role rules, Q = E, no caps, X,Y).
2. `.claude/concepts/design/thinking.md`: the method, idea -> kit.
3. `.claude/refs/external.md` section **Design** (MUST: read the references that fit; if the hero is modelled on a LoL
   champion, read that champion's wiki page and say what we keep and what we change).
4. The roster: `docs/heroes/*.md` (no USP overlap), `docs/ENGINE.md` (chain, roles, tokens), `docs/heroes/AUDIT.md`.

## Flow
1. **Pitch** (Vietnamese, to the owner): fantasy line, role, USP, passive, Q/E/R one line each, weakness, the outside
   reference used and why. WAIT for approval; iterate (expect several versions).
2. **Doc**: `docs/heroes/<id>.md` with the usual sections (Lối chơi, kit table with {params}, Tham số, Ví dụ, Chain/Quick,
   Khi bị copy hoặc bị cướp, Vì sao chọn, Điểm yếu và cách khắc chế, Code, Art).
3. **Numbers**: first pass by the `balance` skill (bands, X,Y starting at 1).
4. **Code**: `packages/shared/src/content/heroes/<id>.ts` + tests; engine hooks only if the kit needs a new one
   (`engine/host.ts`); `npm test` green.
5. **Art**: card by `card-gen`, icons by `skill-gen` (each skill one literal moment, `.claude/concepts/art/thinking.md`).
