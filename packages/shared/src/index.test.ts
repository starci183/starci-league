import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLane } from './index.ts';

test('isLane accepts the five lane indexes only', () => {
  assert.deepEqual([-1, 0, 4, 5, 1.5].map(isLane), [false, true, true, false, false]);
});
