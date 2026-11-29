import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DRAFT_ORDER, createDraft, draftChoose, draftDone, draftOpen, draftTurn } from "./draft.ts";

const POOL = Array.from({ length: 20 }, (_, i) => `h${i}`);

test("draft: 4 alternating bans then a 10-step snake ending on B", () => {
  assert.deepEqual(
    DRAFT_ORDER.map((s) => `${s.action[0]}${s.side}`).join(" "),
    "bA bB bA bB pA pB pB pA pA pB pB pA pA pB",
  );
});

test("draft: a full draft gives each side 5 distinct picks and refuses taken heroes and wrong turns", () => {
  const draft = createDraft(POOL);
  assert.throws(() => draftChoose(draft, "B", "h0"), /Chưa tới lượt/);
  while (!draftDone(draft)) {
    const turn = draftTurn(draft);
    assert.ok(turn);
    const [first] = draftOpen(draft);
    assert.ok(first);
    draftChoose(draft, turn.side, first);
  }
  assert.equal(draft.picks.A.length, 5);
  assert.equal(draft.picks.B.length, 5);
  assert.equal(new Set([...draft.picks.A, ...draft.picks.B, ...draft.bans.A, ...draft.bans.B]).size, 14);
  assert.throws(() => draftChoose(draft, "A", "h19"), /đã xong/);
});

test("draft: a banned hero cannot be picked", () => {
  const draft = createDraft(POOL);
  draftChoose(draft, "A", "h3");
  assert.throws(() => draftChoose(draft, "B", "h3"), /đã bị cấm/);
});
