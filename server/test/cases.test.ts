import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { disguisedProgram, factsFrom, floorOf, isProgram } from '../src/verdict.ts';

const link = (extra: Record<string, unknown>) => ({ executed: true, events: [], pages: ['http://x.lab.test/'], ...extra });

test('a program dressed as a document is a disguised program; a real document is not a program', () => {
  assert.equal(disguisedProgram('Internship_Offer_Letter.pdf.exe'), true);
  assert.equal(disguisedProgram('CV.docx.scr'), true);
  assert.equal(disguisedProgram('setup.exe'), false);
  assert.equal(isProgram('setup.exe'), true);
  assert.equal(isProgram('Application_Form.pdf'), false);
  assert.equal(isProgram('notes.pdf.txt'), false);
});

test('a page that pushes Offer_Letter.pdf.exe is Do Not Open', () => {
  const f = factsFrom('link', 'careers-hub.lab.test/offer', link({ downloads: [{ name: 'Internship_Offer_Letter.pdf.exe', from: 'careers-hub.lab.test' }] }));
  const v = floorOf(f);
  assert.equal(v.level, 'malicious');
  assert.match(v.reasons.join(' '), /program dressed up as a document/);
});

test('a page that downloads a plain program is suspicious, and one that downloads a PDF is safe', () => {
  assert.equal(floorOf(factsFrom('link', 'a', link({ downloads: [{ name: 'installer.exe', from: 'a' }] }))).level, 'suspicious');
  assert.equal(floorOf(factsFrom('link', 'a', link({ downloads: [{ name: 'Application_Form.pdf', from: 'a' }] }))).level, 'safe');
});

test('one honest redirect is safe; a chain of hops to a sign-in that sends the login elsewhere is Do Not Open', () => {
  const honest = factsFrom('link', 'go.lab.test/bursary-2027', link({ chain: ['http://go.lab.test/bursary-2027', 'http://brightfutures-bursary.lab.test/2027-intake'] }));
  assert.deepEqual(honest.hops, ['go.lab.test', 'brightfutures-bursary.lab.test']);
  assert.equal(floorOf(honest).level, 'safe');

  const chain = factsFrom('link', 'go.lab.test/intern-offer', link({
    chain: ['http://go.lab.test/intern-offer', 'http://track.lab.test/c?id=1', 'http://student-verify.lab.test/login'],
    posts: [{ to: 'collector.lab.test', from: 'student-verify.lab.test', crossSite: true }],
  }));
  const v = floorOf(chain);
  assert.equal(v.level, 'malicious');
  assert.equal(chain.hops.length, 3);
});

test('a PDF set to launch a program when opened is Do Not Open; plain PDF active content is only suspicious', () => {
  const launch = factsFrom('file', 'Graduate_Job_Offer.pdf', { executed: false, events: [], indicators: [{ what: 'pdf active content', text: '/OpenAction' }, { what: 'pdf launches a program', text: '/Launch' }] });
  assert.equal(floorOf(launch).level, 'malicious');
  const js = factsFrom('file', 'form.pdf', { executed: false, events: [], indicators: [{ what: 'pdf active content', text: '/JavaScript' }] });
  assert.equal(floorOf(js).level, 'suspicious');
});

test('every case in samples/cases.json is well formed and its file exists', () => {
  const { cases } = JSON.parse(readFileSync('samples/cases.json', 'utf8')) as { cases: { id: string; expect: string; kind: string; url?: string; file?: string }[] };
  assert.ok(cases.length >= 10);
  assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  for (const c of cases) {
    assert.ok(['catch', 'clean'].includes(c.expect), c.id);
    assert.ok(['link', 'file', 'email'].includes(c.kind), c.id);
    if (c.url) assert.match(c.url, /^http:\/\/[a-z0-9.-]+\.lab\.test\//, c.id);
    else assert.ok(c.file && existsSync(`samples/${c.file}`), c.id);
  }
  assert.ok(cases.some((c) => c.expect === 'clean') && cases.some((c) => c.expect === 'catch'));
});

test('words about an unopened file never say it tried to run something', async () => {
  const { unopened } = await import('../src/verdict.ts');
  assert.equal(unopened('When tested, the attached PDF tried to run a hidden program.'), 'When tested, the attached PDF is set to run a hidden program.');
  assert.equal(unopened('Because it tries to run something on your computer'), 'Because it is set to run something on your computer');
  assert.equal(unopened('the file is trying to launch hidden software'), 'the file is set to launch hidden software');
  assert.equal(unopened('It contains instructions to launch a program.'), 'It contains instructions to launch a program.');
});
