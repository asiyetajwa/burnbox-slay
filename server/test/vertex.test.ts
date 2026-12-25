import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.INFERENCE_ROUTE = 'vertex';
process.env.VERTEX_PROJECT = 'proj';
process.env.VERTEX_LOCATION = 'global';
process.env.VERTEX_MODELS = 'cheap-model,better-model';
process.env.METADATA_TOKEN_URL = 'http://metadata.test/token';
delete process.env.STUB_LLM;
delete process.env.MODEL_API_KEY;
const verdict = await import('../src/verdict.ts');
const { factsFrom, writeVerdict, MODEL_DOWN } = verdict;

const report = { executed: true, events: [{ type: 'egress', host: 'example.com', port: 443, blocked: false }] };
const reply = { verdict: 'safe', headline: 'Nothing happened.', summary: 'The page opened and did nothing harmful.', reasons: ['No downloads'] };
const ok = (): Response => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }], usageMetadata: { totalTokenCount: 42 } }), { status: 200 });

test('the host token comes from metadata, the first model not served falls through to the next, and the model writes the verdict', async () => {
  const calls: { url: string; auth: string | null; flavor: string | null }[] = [];
  let tokenCalls = 0;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const h = new Headers(init.headers);
    calls.push({ url, auth: h.get('authorization'), flavor: h.get('metadata-flavor') });
    if (url === 'http://metadata.test/token') { tokenCalls += 1; return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3599 }), { status: 200 }); }
    if (url.includes('cheap-model')) return new Response('{"error":{"code":404}}', { status: 404 });
    return ok();
  }) as typeof fetch;
  const f = factsFrom('link', 'example.com', report);
  const v = await writeVerdict(f, report, () => {});
  assert.equal(calls[0].flavor, 'Google');
  assert.equal(calls[1].url, 'https://aiplatform.googleapis.com/v1/projects/proj/locations/global/publishers/google/models/cheap-model:generateContent');
  assert.equal(calls[2].url, 'https://aiplatform.googleapis.com/v1/projects/proj/locations/global/publishers/google/models/better-model:generateContent');
  assert.equal(calls[2].auth, 'Bearer tok');
  assert.equal(v.source, 'model');
  assert.equal(v.headline, 'Nothing happened.');
  assert.equal(verdict.modelStatus, 'ok');
  await writeVerdict(f, report, () => {});
  assert.equal(tokenCalls, 1, 'the token is reused until it nears expiry');
  assert.ok(calls.slice(3).every((c) => !c.url.includes('cheap-model')), 'the model that answered is remembered');
});

test('a refused call falls back to the rules, the note stays generic and health says only "billing"', async () => {
  globalThis.fetch = (async (url: string) => (url.includes('metadata')
    ? new Response(JSON.stringify({ access_token: 'tok', expires_in: 3599 }), { status: 200 })
    : new Response('{"error":"Your prepayment credits are depleted. See https://ai.google.dev/gemini-api/docs/billing"}', { status: 402 }))) as typeof fetch;
  const notes: string[] = [];
  const f = factsFrom('link', 'example.com', report);
  const v = await writeVerdict(f, report, (m) => notes.push(m));
  assert.equal(v.source, 'rules');
  assert.deepEqual(notes, [MODEL_DOWN]);
  assert.equal(verdict.modelStatus, 'billing');
});
