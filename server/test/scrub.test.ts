import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODEL_DOWN, scrubNote } from '../src/verdict.ts';

test('a provider error in a note becomes the generic line', () => {
  const leaked = "Inference failed, using the rules verdict: Inference returned 402: {\"error\":\"Your prepayment credits are depleted. Please go to AI Studio at https://ai.google.dev/gemini-api/docs/billing\"}";
  assert.equal(scrubNote(leaked), MODEL_DOWN);
  assert.equal(scrubNote('Inference failed, using the rules verdict: Inference /models returned 401'), MODEL_DOWN);
  assert.equal(scrubNote('Inference failed, using the rules verdict: No inference key'), MODEL_DOWN);
});

test('ordinary notes and the generic line pass through unchanged', () => {
  assert.equal(scrubNote(MODEL_DOWN), MODEL_DOWN);
  assert.equal(scrubNote('The box stopped the download.'), 'The box stopped the download.');
  assert.equal(scrubNote(undefined), undefined);
});
