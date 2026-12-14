import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { LocalDriver, LocalPresence, matchMaker, Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Client, type Room } from 'colyseus.js';
import { STARTER_DECKS } from '@starci-league/shared/src/content/starter-decks.ts';
import { draftTurn, HIDDEN_HERO } from '@starci-league/shared/src/draft.ts';
import type { Side } from '@starci-league/shared/src/engine/index.ts';
import type { ChangeMessage, DecksResponse, DraftMessage, SeatMessage, StartMessage } from '@starci-league/shared/src/online.ts';
import { apiHandler } from './api.ts';
import { createMatchFlow, type Outgoing } from './match-flow.ts';
import { MatchRoom } from './match-room.ts';
import { memoryStore } from './store.ts';

/** A seeded random (LCG), so a flow test plays the same match every run. */
const seeded = (seed: number): (() => number) => {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
};

type Sent = { side: Side; type: keyof Outgoing; payload: unknown };

/** A flow whose messages land in a list and whose timers run when the test drains them. */
const harness = (bot: 'easy' | null) => {
  const sent: Sent[] = [];
  const timers: (() => void)[] = [];
  const flow = createMatchFlow({ bot, random: seeded(11), schedule: (fn) => void timers.push(fn), send: (side, type, payload) => void sent.push({ side, type, payload }) });
  const drain = (limit = 100000): void => {
    for (let i = 0; i < limit && timers.length; i++) timers.shift()?.();
  };
  const last = <K extends keyof Outgoing>(side: Side, type: K): Outgoing[K] | undefined =>
    sent.filter((m) => m.side === side && m.type === type).at(-1)?.payload as Outgoing[K] | undefined;
  return { flow, sent, drain, last };
};

const deck = (i: number) => {
  const d = STARTER_DECKS[i]!;
  return { id: d.id, name: d.name, theme: d.theme, cards: d.cards };
};

test('flow: two players draft (the foe face-down pick veiled), then play with their decks; refused moves change nothing', () => {
  const { flow, sent, last } = harness(null);
  flow.seat('A', 'Khách A', deck(0));
  assert.equal(flow.phase(), 'waiting');
  flow.seat('B', 'Khách B', deck(2));
  assert.equal(flow.phase(), 'draft');
  assert.deepEqual(last('A', 'seat'), { side: 'A', names: { A: 'Khách A', B: 'Khách B' }, cardBacks: { A: 'c', B: 'c' }, vsBot: null });
  // Out of turn: refused.
  flow.pick('B', 'mirri');
  assert.equal(last('B', 'error')?.message, 'Chưa tới lượt của bạn');
  // Draft by the order, each side the first free hero.
  while (flow.phase() === 'draft') {
    const draft = flow.draft()!;
    const turn = draftTurn(draft)!;
    const view = (last(turn.side, 'draft') as DraftMessage).draft;
    const free = view.pool.find((id) => ![...view.bans.A, ...view.bans.B, ...view.picks.A, ...view.picks.B, ...(view.hidden.A?.candidates ?? []), ...(view.hidden.B?.candidates ?? [])].includes(id));
    flow.pick(turn.side, free);
  }
  assert.equal(flow.phase(), 'game');
  const real = flow.draft()!.hidden.B!.heroId;
  const finalA = (last('A', 'draft') as DraftMessage).draft;
  assert.equal(finalA.hidden.B?.heroId, HIDDEN_HERO);
  assert.ok(!finalA.picks.B.includes(real));
  const startA = last('A', 'start') as StartMessage;
  const startB = last('B', 'start') as StartMessage;
  assert.equal(startA.hidden.B?.heroId, HIDDEN_HERO);
  assert.equal(startB.hidden.B?.heroId, real);
  assert.equal(typeof startA.view.players.B.hand, 'number');
  // The deck is the 40 cards alone, its basic attacks included (owner, 2026-12-09); no skill cards (the Draw Phase makes them).
  assert.equal(startA.view.players.A.deck + 5, 40);
  const world = flow.world()!;
  assert.equal([...world.state.players.A.deck, ...world.state.players.A.hand].filter((c) => c.kind === 'skill').length, 0);
  // The hidden summon: both legal lists hold summons; A summons, B sees a veiled action.
  const summonA = startA.legal.find((a) => a.type === 'summon')!;
  assert.ok(summonA);
  flow.act('A', summonA);
  const seenByB = last('B', 'change') as ChangeMessage;
  assert.deepEqual(seenByB.action, { type: 'summon', heroId: HIDDEN_HERO, lane: 0 });
  assert.equal(seenByB.view.players.A.pendingSummon, 'hidden');
  // A refused move: an error, the state unchanged.
  const count = sent.length;
  flow.act('A', { type: 'endTurn' });
  assert.equal(last('A', 'error')?.message, 'Chưa tới lượt của bạn');
  flow.act('B', { type: 'attack', attackerUid: 'nope', targetUid: 'nope', cardId: null });
  assert.equal(sent.length, count + 2);
  const summonB = startB.legal.find((a) => a.type === 'summon')!;
  flow.act('B', summonB);
  const change = last('A', 'change') as ChangeMessage;
  assert.equal(change.view.phase, 'main');
  assert.ok(change.legal.length > 0 || (last('B', 'change') as ChangeMessage).legal.length > 0);
  // A Main-Phase move of the side to act, with its events.
  const mover: Side = world.state.turn;
  let legal = (last(mover, 'change') as ChangeMessage).legal;
  if (world.state.step === 'standby') {
    flow.act(mover, { type: 'endStandby' });
    legal = (last(mover, 'change') as ChangeMessage).legal;
  }
  flow.act(mover, legal.find((a) => a.type === 'endTurn')!);
  assert.equal(world.state.turn, mover === 'A' ? 'B' : 'A');
  // Leaving forfeits.
  flow.leave('A');
  assert.equal(flow.phase(), 'over');
  assert.equal(world.state.winner, 'B');
});

test('flow: against the bot, the bot drafts, takes a starter deck and plays a whole game', () => {
  const { flow, drain, last } = harness('easy');
  flow.seat('A', 'Khách A', deck(9));
  assert.equal(flow.phase(), 'draft');
  assert.equal(last('A', 'seat')?.names.B, 'Bot');
  // The person drafts on its steps, the bot on its own when the timers run.
  for (let guard = 0; flow.phase() === 'draft' && guard < 100; guard++) {
    const draft = flow.draft()!;
    const turn = draftTurn(draft)!;
    if (turn.side === 'B') drain(1);
    else {
      const view = (last('A', 'draft') as DraftMessage).draft;
      flow.pick('A', view.pool.find((id) => ![...view.bans.A, ...view.bans.B, ...view.picks.A, ...view.picks.B, ...(view.hidden.A?.candidates ?? []), ...(view.hidden.B?.candidates ?? [])].includes(id)));
    }
  }
  assert.equal(flow.phase(), 'game');
  // The person plays the cheapest plan: summon, then always end the turn (or pass, or discard; the Draw Phase is automatic); the bot
  // plays for real.
  for (let guard = 0; flow.phase() === 'game' && guard < 4000; guard++) {
    const legal = (last('A', 'change') ?? last('A', 'start'))!.legal;
    const move = legal.find((a) => a.type === 'summon') ?? legal.find((a) => a.type === 'pass') ?? legal.find((a) => a.type === 'discard') ?? legal.find((a) => a.type === 'endTurn');
    if (move && flow.world()!.state.winner === null && legal.length > 0) flow.act('A', move);
    drain(1);
  }
  assert.equal(flow.phase(), 'over');
  assert.equal(flow.world()!.state.winner, 'B');
});

// ---------------------------------------------------------------- the real server

let http: HttpServer;
let server: Server;
let endpoint = '';

before(async () => {
  MatchRoom.store = memoryStore();
  http = createServer(apiHandler([], ['database'], MatchRoom.store));
  server = new Server({ transport: new WebSocketTransport({ server: http }), presence: new LocalPresence(), driver: new LocalDriver(), greet: false });
  server.define('match', MatchRoom);
  await server.listen(0);
  endpoint = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

after(async () => {
  await matchMaker.disconnectAll?.();
  await server.gracefullyShutdown(false);
});

/** Waits for the next message of a type on a room. */
const next = <T>(room: Room, type: string): Promise<T> => new Promise((resolve) => room.onMessage(type, (m: T) => resolve(m)));

/** Collects every message of a type on a room. */
const collect = <T>(room: Room, type: string): T[] => {
  const list: T[] = [];
  room.onMessage(type, (m: T) => list.push(m));
  return list;
};

const until = async (check: () => boolean, ms = 5000): Promise<void> => {
  const t0 = Date.now();
  while (!check()) {
    if (Date.now() - t0 > ms) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 10));
  }
};

test('server: GET /decks seeds the 10 starter decks for a new token, refuses a missing token', async () => {
  const token = 'test-token-aaaaaaaaaaaa';
  const res = await fetch(`${endpoint}/decks`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body = (await res.json()) as DecksResponse;
  assert.equal(body.decks.length, 10);
  assert.match(body.name, /^Khách [0-9A-F]{4}$/);
  assert.equal((await fetch(`${endpoint}/decks`)).status, 401);
  assert.equal((await fetch(`${endpoint}/health`)).status, 200);
});

test('server: five avatars, safe image conversion, isolated guest and card back', async () => {
  const route = endpoint + '/profile/avatar';
  const headers = { authorization: 'Bearer guest-avatar-00000001', 'content-type': 'image/jpeg' };
  const read = async () => (await fetch(route, { headers })).json();
  const put = (suffix: string, body?: Uint8Array<ArrayBuffer>) => fetch(route + suffix, { method: 'PUT', headers, body });
  assert.equal((await fetch(route + '?id=orrund', { method: 'PUT' })).status, 401);
  await fetch(endpoint + '/decks/back?id=g', { method: 'PUT', headers });
  for (const id of ['sangrath', 'pyrra', 'sylvaren', 'orrund', 'lirien']) {
    assert.deepEqual(await (await put('?id=' + id)).json(), { avatar: id });
  }
  for (const bad of ['constructor', 'pyrra&id=orrund', 'unknown']) assert.equal((await put('?id=' + bad)).status, 400);
  const jpeg = async (size: number) => new Uint8Array(await sharp({ create: { width: size, height: size, channels: 3, background: 'purple' } }).withMetadata().jpeg().toBuffer());
  for (const bad of [new Uint8Array(131073), new Uint8Array([255,216,255,2]), await jpeg(512)]) assert.equal((await put('', bad)).status, 400);
  assert.deepEqual(await read(), { avatar: 'lirien' });
  const saved = await (await put('', await jpeg(256))).json() as { avatar: string };
  assert.match(saved.avatar, /^data:image\/jpeg;base64,/);
  const meta = await sharp(Buffer.from(saved.avatar.slice(23), 'base64')).metadata();
  assert.equal(meta.width, 256);
  assert.equal(meta.exif, undefined);
  assert.deepEqual(await read(), saved);
  assert.deepEqual(await (await fetch(route, { headers: { authorization: 'Bearer guest-avatar-00000002' } })).json(), { avatar: 'sangrath' });
  assert.deepEqual(await (await fetch(endpoint + '/decks/back', { headers })).json(), { cardBack: 'g' });
  await put('?id=orrund');
  assert.deepEqual(await read(), { avatar: 'orrund' });
});

test('server: ten free backs, one selection per guest, rejects invalid and anonymous writes', async () => {
  const route = endpoint + '/decks/back';
  const headers = { authorization: 'Bearer test-card-backs-00001' };
  assert.equal((await fetch(route + '?id=b', { method: 'PUT' })).status, 401);
  for (const id of 'abcdefghij') {
    const res = await fetch(route + '?id=' + id, { headers, method: 'PUT' });
    assert.deepEqual(await res.json(), { cardBack: id });
  }
  for (const id of ['k', 'old', 'constructor', 'a&id=b']) {
    assert.equal((await fetch(route + '?id=' + id, { headers, method: 'PUT' })).status, 400);
  }
  assert.deepEqual(await (await fetch(route, { headers })).json(), { cardBack: 'j' });
  assert.deepEqual(await (await fetch(route, { headers: { authorization: 'Bearer test-card-backs-00002' } })).json(), { cardBack: 'c' });
  const info = (await (await fetch(endpoint + '/decks', { headers })).json()) as DecksResponse;
  assert.equal(info.cardBack, 'j');
  assert.equal(info.decks.length, 10);
});

test('server: two clients join by matchmaking, draft, start with their decks, and an action reaches both', async () => {
  await fetch(endpoint + '/decks/back?id=f', { method: 'PUT', headers: { authorization: 'Bearer player-b-token-0002' } });
  const a = new Client(endpoint.replace('http', 'ws'));
  const b = new Client(endpoint.replace('http', 'ws'));
  const ra = await a.joinOrCreate('match', { token: 'player-a-token-0001', deckId: 'lo-ren' });
  const seatA = next<SeatMessage>(ra, 'seat');
  const draftsA = collect<DraftMessage>(ra, 'draft');
  const startA = next<StartMessage>(ra, 'start');
  const changesA = collect<ChangeMessage>(ra, 'change');
  const rb = await b.joinOrCreate('match', { token: 'player-b-token-0002', deckId: 'phep-nhanh' });
  assert.equal(rb.roomId, ra.roomId);
  const draftsB = collect<DraftMessage>(rb, 'draft');
  const startB = next<StartMessage>(rb, 'start');
  const changesB = collect<ChangeMessage>(rb, 'change');
  assert.equal((await seatA).side, 'A');
  assert.deepEqual((await seatA).cardBacks, { A: 'c', B: 'f' });
  const rooms: Record<Side, Room> = { A: ra, B: rb };
  const drafts: Record<Side, DraftMessage[]> = { A: draftsA, B: draftsB };
  await until(() => draftsA.length > 0 && draftsB.length > 0);
  for (let step = 0; step < 14; step++) {
    await until(() => drafts.A.length > step && drafts.B.length > step);
    const view = drafts.A[step]!.draft;
    const turn = draftTurn(view)!;
    const mine = drafts[turn.side][step]!.draft;
    const taken = [...mine.bans.A, ...mine.bans.B, ...mine.picks.A, ...mine.picks.B, ...(mine.hidden.A?.candidates ?? []), ...(mine.hidden.B?.candidates ?? [])];
    rooms[turn.side].send('pick', { heroId: mine.pool.find((id) => !taken.includes(id)) });
  }
  const [sa, sb] = await Promise.all([startA, startB]);
  // A's deck is the item forge (24 components), B's the quick spells: each side's own hand shows its cards only.
  assert.ok(Array.isArray(sa.view.players.A.hand));
  assert.equal(typeof sa.view.players.B.hand, 'number');
  assert.equal(sa.hidden.B?.heroId, HIDDEN_HERO);
  ra.send('action', sa.legal.find((x) => x.type === 'summon'));
  rb.send('action', sb.legal.find((x) => x.type === 'summon'));
  await until(() => changesA.length >= 2 && changesB.length >= 2);
  const reveal = changesA[1]!;
  assert.equal(reveal.view.phase, 'main');
  assert.equal(reveal.view.units.length, 2);
  // The side to act gets its legal actions, the other none.
  const turn = reveal.view.turn;
  const legalOf = (side: Side): number => (side === 'A' ? changesA : changesB).at(-1)!.legal.length;
  assert.ok(legalOf(turn) > 0);
  assert.equal(legalOf(turn === 'A' ? 'B' : 'A'), 0);
  // One action of the side to act reaches both clients.
  const before = { A: changesA.length, B: changesB.length };
  const mover = (turn === 'A' ? changesA : changesB).at(-1)!.legal.find((x) => x.type === 'endTurn' || x.type === 'endStandby')!;
  rooms[turn].send('action', mover);
  await until(() => changesA.length > before.A && changesB.length > before.B);
  assert.deepEqual(changesA.at(-1)!.action, mover);
  await ra.leave();
  await rb.leave();
});

test('server: a vsBot room seats one player and the bot drafts', async () => {
  const c = new Client(endpoint.replace('http', 'ws'));
  const room = await c.create('match', { token: 'player-c-token-0003', vsBot: 'easy' });
  const seat = await next<SeatMessage>(room, 'seat');
  assert.deepEqual(seat.names.B, 'Bot');
  assert.equal(seat.vsBot, 'easy');
  await room.leave();
});

test('server: a join without a guest token is refused', async () => {
  const c = new Client(endpoint.replace('http', 'ws'));
  await assert.rejects(c.joinOrCreate('match', { token: 'x' }));
});
