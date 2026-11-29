import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { MatchRoom } from './match-room.ts';

const port = Number(process.env.PORT ?? 2667);
const server = new Server({ transport: new WebSocketTransport() });
server.define('match', MatchRoom);
await server.listen(port);
console.log(`starci-league server on ws://localhost:${port}`);
