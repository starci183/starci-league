# Thinking: from an idea to a hero kit

> How to invent a hero (or rework one) that is fun, unique and fits the game. Read `pillars.md` first and
> `.claude/refs/external.md` (section Design) for the outside references this method is built on.

1. **Fantasy in one line**: who is it and what does it feel like to play? ("a bar maiden who makes enemies betray each
   other"). Check it against the roster (`docs/heroes/`): no overlap with an existing USP.
2. **Role** from `pillars.md`; write the role rule it must obey (fighter = opposite only, assassin = jump...).
3. **USP -> passive**: turn the fantasy into one passive that works with no cast. Ask: what does the board look like
   after 3 turns of this hero doing nothing but existing?
4. **Q/E/R from the passive**: each skill feeds, spends or amplifies the passive. Q and E equal in power, one of them
   usually Quick (answers on the chain). R is the passive's peak moment.
5. **Card game fit**: how it plays on the chain (Quick answers, stun cancels, copies by Mirri, steals by Clasp), with
   5 lanes and the summon slot. Write "Khi bị copy hoặc bị cướp".
6. **Weakness and counterplay**: who beats it and how (`Điểm yếu và cách khắc chế`). A hero with no counter is not done.
7. **Numbers**: first pass inside the bands of `.claude/concepts/balance/rules.md`, counts in X,Y starting at 1.
8. **Art hook**: each skill as one literal picture (`.claude/concepts/art/thinking.md`); the card shows the USP.
9. **Owner review**: present fantasy, USP, passive, Q/E/R, weakness, with the "why" in Vietnamese; wait for approval
   before code. Iterate: most kits go through several versions (refs: Riot prototypes).
