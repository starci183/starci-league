import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DRAFT_ORDER, createDraft, draftChoose, draftDone, draftOpen, draftStepHidden, draftTurn } from "./draft.ts";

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
  assert.equal(draftOpen(draft).length, 20 - 14 - 4);
  assert.throws(() => draftChoose(draft, "A", "h19"), /đã xong/);
});

test("draft: a banned hero cannot be picked", () => {
  const draft = createDraft(POOL);
  draftChoose(draft, "A", "h3");
  assert.throws(() => draftChoose(draft, "B", "h3"), /đã bị cấm/);
});

test("draft: each side's last pick is face down with the real hero and 2 decoys; all 3 candidates are taken", () => {
  const draft = createDraft(POOL);
  const hiddenSteps: string[] = [];
  while (!draftDone(draft)) {
    const turn = draftTurn(draft);
    assert.ok(turn);
    if (draftStepHidden(draft)) hiddenSteps.push(turn.side);
    const [first] = draftOpen(draft);
    assert.ok(first);
    draftChoose(draft, turn.side, first);
  }
  assert.deepEqual(hiddenSteps, ["A", "B"]);
  for (const side of ["A", "B"] as const) {
    const hidden = draft.hidden[side];
    assert.ok(hidden);
    assert.equal(hidden.heroId, draft.picks[side][4]);
    assert.equal(hidden.candidates.length, 3);
    assert.ok(hidden.candidates.includes(hidden.heroId));
  }
  // B's last pick is none of A's candidates.
  assert.ok(!draft.hidden.A?.candidates.includes(draft.picks.B[4] ?? ""));
});
