# local

The one environment: a developer machine.

- **Up.** `npm install`, then `npm run dev:server` (Colyseus on ws://localhost:2667, port 2667 so it does not collide with
  starci-league-2). Open `cocos/` in Cocos Creator 3.8 and run its preview for the client.
- **Check.** `npm run typecheck` and `npm test`. The Cocos client is type-checked once the editor has generated
  `cocos/temp/tsconfig.cocos.json`.
- **Data.** None kept: a match lives in the server's memory and ends with it.
