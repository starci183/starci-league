import { Room } from '@colyseus/core';
import { Schema, type } from '@colyseus/schema';

/** The public state of one match, synced to both players. */
export class MatchState extends Schema {
  @type('number') turn = 0;
}

/** One 1v1 match. The server decides every rule; clients only send intents. */
export class MatchRoom extends Room<MatchState> {
  maxClients = 2;

  onCreate = (): void => {
    this.setState(new MatchState());
  };
}
