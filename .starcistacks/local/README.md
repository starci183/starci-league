# local

The one environment: a developer machine.

- **Up.** `npm install`, then `npm run dev:server` (Colyseus on ws://localhost:2667, port 2667 so it does not collide with
  starci-league-2). Open `cocos/` in Cocos Creator 3.8 and run its preview for the client.
- **Check.** `npm run typecheck` and `npm test`. The Cocos client is type-checked once the editor has generated
  `cocos/temp/tsconfig.cocos.json`.
- **Data.** None kept: without `DATABASE_URL` and `REDIS_URL` the server keeps its stores in memory, and a match ends
  with it. Set `DATABASE_URL` (PostgreSQL; the server migrates it at boot) and `REDIS_URL` (Colyseus presence and driver)
  to run against real stores; `GET http://localhost:2667/health` says which are in use.
