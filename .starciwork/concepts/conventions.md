# conventions

How this repository names things, where the game's rules live and how a change is proven.

## Terms

- **hero**: a playable character with its own skills. *Not to confuse with* a card, which a player plays from the hand.
- **skill**: an action a hero performs (passive, Q, W, E, R).
- **lane**: one of the five columns of the board, indexed 0 to 4.

## Naming

- Code, identifiers and comments are English; player-facing text is Vietnamese.
- Files are kebab-case (`match-room.ts`); exported values are `export const` arrows.
- A hero's id is its kebab-case name (`ice-archer`).

## Rules

1. Every game rule lives in `packages/shared`: the server and the client import the same code, so they never disagree.
2. The server decides; the client only renders the state and sends intents. Why: hidden cards and fair play.
3. A change is proven by `npm run typecheck` and `npm test`, both run by the pre-commit hook.

## Don't / Instead

- Don't write a rule inside the client or the server room. Instead put it in `packages/shared` and call it.

## Where

- `packages/shared/`, `packages/server/`, `cocos/`
