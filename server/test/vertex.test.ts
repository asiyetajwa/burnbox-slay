import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.MODEL_API_KEY = 'test-key';
process.env.MODEL_BASE_URL = 'https://aiplatform.googleapis.com/v1';
process.env.MODEL_NAME = 'test-model';
delete process.env.STUB_LLM;
const { factsFrom, writeVerdict, MODEL_DOWN } = await import('../src/verdict.ts');

const report = { executed: true, events: [{ type: 'egress', host: 'example.com', port: 443, blocked: false }] };

test('the Vertex route sends the key in x-goog-api-key and reads a model-written verdict', async () => {
  const seen: { url: string; key: string | null }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, key: new Headers(init.headers).get('x-goog-api-key') });
    const reply = { verdict: 'safe', headline: 'Nothing happened.', summary: 'The page opened and did nothing harmful.', reasons: ['No downloads'] };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }], usageMetadata: { totalTokenCount: 42 } }), { status: 200 });
  }) as typeof fetch;
  const f = factsFrom('link', 'example.com', report);
  const v = await writeVerdict(f, report, () => {});
  assert.equal(seen[0].url, 'https://aiplatform.googleapis.com/v1/publishers/google/models/test-model:generateContent');
  assert.equal(seen[0].key, 'test-key');
  assert.equal(v.source, 'model');
  assert.equal(v.headline, 'Nothing happened.');
  assert.equal(v.tokens, 42);
});

test('a refused call falls back to the rules and the note stays generic', async () => {
  globalThis.fetch = (async () => new Response('{"error":"Your prepayment credits are depleted. See https://ai.google.dev/gemini-api/docs/billing"}', { status: 402 })) as typeof fetch;
  const notes: string[] = [];
  const f = factsFrom('link', 'example.com', report);
  const v = await writeVerdict(f, report, (m) => notes.push(m));
  assert.equal(v.source, 'rules');
  assert.deepEqual(notes, [MODEL_DOWN]);
});
