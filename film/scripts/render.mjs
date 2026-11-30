// Renders the Burn Box film to out/BurnBox.mp4, loudness-normalised. Usage: npm run render
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync } from 'node:fs';

const id = process.argv[2] ?? 'BurnBox';
// Remotion downloads its own headless shell when this is unset; cloud sessions ship one with Playwright.
const browser = process.env.REMOTION_BROWSER_EXECUTABLE ?? [
  '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell',
  '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell',
].find((p) => existsSync(p));
mkdirSync('out', { recursive: true });
const args = ['remotion', 'render', 'src/index.ts', id, `out/${id}.mp4`];
if (browser) args.push(`--browser-executable=${browser}`);
execFileSync('npx', args, { stdio: 'inherit' });
// Platforms play back around -14 LUFS; normalise the mix and copy the video stream untouched.
const tmp = `out/${id}.loud.mp4`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `out/${id}.mp4`, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', tmp], { stdio: 'inherit' });
renameSync(tmp, `out/${id}.mp4`);
