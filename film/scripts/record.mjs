// Records the Burn Box film's app shots against the live site: real runs, real boxes, no mock data. Each shot is
// Chrome's screencast, encoded to public/clips/<shot>.mp4 at 60 fps, with the moments worth cutting to in
// public/clips/marks.json (merged, so shots can be re-recorded one at a time).
//
//   node scripts/record.mjs                       (all shots)
//   ONLY=email,verify node scripts/record.mjs     (some)
//   APP_URL=http://<host>/ node scripts/record.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL ?? 'http://34.182.98.222/';
const ONLY = new Set((process.env.ONLY ?? 'email,link,shortlink,download,clean,cases,verify').split(','));
const OUT = 'public/clips';
const W = 1440, H = 810, SCALE = 4 / 3; // frames come out at 1920 by 1080
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
// A visible pointer that follows the mouse, with a ripple on each click, so the viewer can follow the hand.
await ctx.addInitScript(() => {
  const css = 'position:fixed;left:0;top:0;width:26px;height:30px;pointer-events:none;z-index:2147483647;transition:none';
  const make = () => {
    const c = document.createElement('div');
    c.id = '__cur';
    c.style.cssText = css;
    c.innerHTML = '<svg width="26" height="30" viewBox="0 0 23 25"><path d="M3 2 L20 11.2 L12.4 13.2 L9 20.6 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    return c;
  };
  addEventListener('mousemove', (e) => { const c = document.getElementById('__cur') ?? make(); c.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 3}px)`; }, true);
  addEventListener('mousedown', (e) => {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;background:rgba(245,154,58,.25);border:2px solid rgba(245,154,58,.8);pointer-events:none;z-index:2147483646;transition:transform .45s ease-out,opacity .45s ease-out`;
    document.documentElement.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'scale(1.7)'; d.style.opacity = '0'; });
    setTimeout(() => d.remove(), 500);
  }, true);
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const cdp = await ctx.newCDPSession(page);
let frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  frames.push({ data, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
});
const wait = (ms) => page.waitForTimeout(ms);
const allMarks = existsSync(`${OUT}/marks.json`) ? JSON.parse(readFileSync(`${OUT}/marks.json`, 'utf8')) : {};
let mouse = { x: W / 2, y: H / 2 };
async function moveTo(x, y, ms = 700) {
  const steps = Math.max(8, Math.round(ms / 16));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    await page.mouse.move(mouse.x + (x - mouse.x) * e, mouse.y + (y - mouse.y) * e);
    await wait(ms / steps);
  }
  mouse = { x, y };
}
async function clickOn(selector, opts = {}) {
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  if (!box) throw new Error(`Nothing to click: ${selector}`);
  await moveTo(box.x + box.width * (opts.fx ?? 0.5), box.y + box.height * (opts.fy ?? 0.5), opts.ms ?? 700);
  await wait(120);
  await page.mouse.down();
  await wait(90);
  await page.mouse.up();
}

async function scene(name, run) {
  frames = [];
  const marks = {};
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 });
  await wait(250);
  const startWall = Date.now() / 1000;
  const mark = (label) => { marks[label] = Date.now() / 1000 - startWall; };
  await run(mark);
  await wait(400);
  await cdp.send('Page.stopScreencast');
  await wait(150);
  if (!frames.length) throw new Error(`No frames for ${name}`);
  const dir = `${OUT}/${name}-frames`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const lines = [];
  frames.forEach((f, i) => {
    const file = `${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(`${dir}/${file}`, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1]?.t ?? f.t + 0.4;
    lines.push(`file '${file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${String(frames.length - 1).padStart(5, '0')}.jpg'`);
  writeFileSync(`${dir}/list.txt`, `${lines.join('\n')}\n`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=60,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '14', `${OUT}/${name}.mp4`]);
  rmSync(dir, { recursive: true, force: true });
  const offset = startWall - frames[0].t;
  allMarks[name] = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, Math.max(0, +(v + offset).toFixed(2))]));
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${OUT}/${name}.mp4`]).toString().trim());
  allMarks[name].seconds = +seconds.toFixed(2);
  console.log(`${name}: ${seconds.toFixed(1)}s, ${String(frames.length)} frames`, JSON.stringify(allMarks[name]));
  writeFileSync(`${OUT}/marks.json`, JSON.stringify(allMarks, null, 2));
}

const home = async () => { await page.goto(APP); await page.waitForSelector('#samples .sample'); mouse = { x: W / 2, y: H / 2 }; await wait(1500); await page.mouse.move(mouse.x, mouse.y); };
const until = (selector) => page.waitForSelector(selector, { timeout: 180000 });
const out = () => page.mouse.move(W - 60, H - 40);

// The bursary email, dropped in unopened: the envelope, one box per part, the verdict and its receipt.
if (ONLY.has('email')) {
  await home();
  await scene('email', async (mark) => {
    await clickOn('#m-email');
    await wait(900);
    await page.setInputFiles('#eml-in', '../samples/bursary_award.eml');
    mark('dropped');
    await wait(1200);
    await clickOn('#detonate');
    mark('open');
    await until('#v-email:not([hidden])');
    await out();
    await until('#flags li');
    mark('flags');
    await until('#kids .kid:nth-child(2)');
    mark('split');
    await until('#v-verdict:not([hidden])');
    mark('verdict');
    await wait(3500);
    await page.evaluate(() => window.scrollTo({ top: 520, behavior: 'smooth' }));
    mark('scroll');
    await wait(3500);
  });
}

// One test case through its own box, from the click to the verdict.
async function caseRun(name, id) {
  await home();
  await scene(name, async (mark) => {
    await clickOn(`[data-sample="${id}"]`);
    await wait(600);
    await clickOn('#detonate');
    mark('detonate');
    await until('#v-run:not([hidden])');
    await out();
    await until('#shot img');
    mark('page');
    await until('#stamp.on');
    mark('burned');
    await until('#v-verdict:not([hidden])');
    mark('verdict');
    await wait(4000);
  });
}
if (ONLY.has('link')) await caseRun('link', 'bursary-phish');
if (ONLY.has('shortlink')) await caseRun('shortlink', 'intern-shortlink');
if (ONLY.has('download')) await caseRun('download', 'offer-download');

// A clean control in the quick check: the fund's real page, behind an honest short link.
if (ONLY.has('clean')) {
  await page.goto(`${APP}#quick`);
  await page.reload();
  mouse = { x: W / 2, y: H / 2 };
  await wait(1500);
  await scene('clean', async (mark) => {
    await page.mouse.move(mouse.x, mouse.y);
    await clickOn('#q-link');
    await page.keyboard.type('http://go.lab.test/bursary-2027', { delay: 45 });
    await wait(400);
    await clickOn('#q-go');
    mark('go');
    await until('#q-card:not([hidden])');
    mark('answer');
    await page.evaluate(() => document.querySelector('#q-card').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await wait(4500);
  });
}

// The built-in test cases on the home page, for the numbers.
if (ONLY.has('cases')) {
  await home();
  await scene('cases', async (mark) => {
    await moveTo(1000, 260, 900);
    mark('list');
    await wait(900);
    await page.evaluate(() => document.querySelector('#samples').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    await wait(2200);
    await page.evaluate(() => window.scrollBy({ top: 420, behavior: 'smooth' }));
    mark('more');
    await wait(3000);
  });
}

// Receipt check: a real receipt is valid, and the same receipt with one word changed is not.
if (ONLY.has('verify')) {
  const runs = await (await fetch(`${APP}api/runs`)).json();
  const target = runs.find((x) => x.kind === 'email' && x.verdict === 'malicious');
  if (!target) throw new Error('No Do Not Open email run to take a receipt from');
  const receipt = await (await fetch(`${APP}api/runs/${target.id}/receipt`)).text();
  // Change the receipt's own verdict word (the boxes inside it carry verdicts too), keeping its layout.
  const parsed = JSON.parse(receipt);
  if (parsed.body?.verdict !== 'malicious') throw new Error('Expected a Do Not Open receipt');
  parsed.body.verdict = 'safe';
  const forged = JSON.stringify(parsed, null, 2);
  await page.goto(`${APP}#verify`);
  await page.reload();
  mouse = { x: W / 2, y: H / 2 };
  await wait(1500);
  await scene('verify', async (mark) => {
    await page.mouse.move(mouse.x, mouse.y);
    const top = () => page.evaluate(() => { document.querySelector('#vf-text').scrollTop = 0; });
    await clickOn('#vf-text');
    await page.fill('#vf-text', receipt);
    await top();
    await wait(700);
    await clickOn('#vf-go');
    await until('#vf-card:not([hidden])');
    const toCard = () => page.evaluate(() => document.querySelector('#vf-card').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await toCard();
    mark('real');
    await wait(3600);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await wait(700);
    await clickOn('#vf-text');
    await page.fill('#vf-text', forged);
    await top();
    mark('forged-in');
    await wait(900);
    await clickOn('#vf-go');
    await wait(1200);
    await toCard();
    mark('forged');
    await wait(3600);
  });
  console.log('verified the receipt of', target.id);
}

if (errors.length) console.log('page errors:', errors);
await browser.close();
