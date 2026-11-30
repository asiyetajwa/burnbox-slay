// Runs every built-in test case (samples/cases.json) against a live Burn Box and reports what came back.
//   node scripts/measure.mjs http://<host> [rounds=1] [out=results/measure.json]
// A "catch" case counts as caught when the verdict is Do Not Open; a "clean" control passes when it is Safe.
// Suspicious on either side is reported as it is: not a catch, and not a clean pass.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const base = (process.argv[2] ?? '').replace(/\/+$/, '');
const rounds = Number(process.argv[3] ?? 1);
const out = process.argv[4] ?? 'results/measure.json';
if (!/^https?:\/\//.test(base)) throw new Error('usage: node scripts/measure.mjs http://<host> [rounds] [out]');
const { cases } = JSON.parse(readFileSync(new URL('../samples/cases.json', import.meta.url), 'utf8'));
const WORD = { malicious: 'Do Not Open', suspicious: 'Suspicious', safe: 'Safe' };

async function api(path, init) {
  const r = await fetch(base + path, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${body.error ?? ''}`);
  return body;
}

const health = await api('/api/health');
console.log(`Burn Box at ${base}: inference ${health.inference}, boxes ${health.sandbox?.box && health.sandbox?.browser ? 'ready' : 'NOT READY'}`);

const rows = [];
for (let round = 1; round <= rounds; round++) {
  for (const c of cases) {
    const t0 = Date.now();
    let run = await api('/api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sample: c.id }) });
    while (run.status !== 'done' && run.status !== 'error' && Date.now() - t0 < 300_000) {
      await new Promise((r) => setTimeout(r, 2000));
      run = await api(`/api/runs/${run.id}`);
    }
    const level = run.verdict?.level ?? null;
    const ok = c.expect === 'catch' ? level === 'malicious' : level === 'safe';
    const row = {
      round, case: c.id, expect: c.expect, kind: c.kind, run: run.id, status: run.status, verdict: level ? WORD[level] : null,
      floor: run.verdict?.floor ? WORD[run.verdict.floor] : null, writtenBy: run.verdict?.source ?? null, ok, seconds: Math.round((Date.now() - t0) / 1000),
      error: run.error ?? undefined,
    };
    rows.push(row);
    console.log(`${ok ? 'OK  ' : 'MISS'} ${c.expect.padEnd(5)} ${c.id.padEnd(18)} ${String(row.verdict).padEnd(12)} (rules: ${row.floor}, written by ${row.writtenBy}) ${row.run} ${row.seconds}s`);
  }
}

const catches = rows.filter((r) => r.expect === 'catch');
const clean = rows.filter((r) => r.expect === 'clean');
const summary = {
  base, date: new Date().toISOString(), rounds, inference: health.inference,
  casesRun: rows.length,
  maliciousCaught: `${catches.filter((r) => r.ok).length} of ${catches.length}`,
  cleanPassedNoFalseAlarm: `${clean.filter((r) => r.ok).length} of ${clean.length}`,
  missed: catches.filter((r) => !r.ok).map((r) => `${r.case}: ${r.verdict ?? r.status}`),
  falseAlarms: clean.filter((r) => !r.ok).map((r) => `${r.case}: ${r.verdict ?? r.status}`),
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ summary, rows }, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
