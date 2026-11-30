// The Burn Box film. Every app shot is the live site (scripts/record.mjs); every number is from
// results/20261130-measure.json (33 runs of the built-in case set on the live site, 2026-11-30).
// Narration: scripts/takes.mjs records several takes per line and keeps one whose words match exactly.
// Copy rules: the model is never named, no em dashes, told in our own voice.

import type { SceneSpec } from '../components/Film';

export type SceneId = 'hook' | 'scale' | 'title' | 'drop' | 'envelope' | 'split' | 'verdict' | 'link' | 'shortlink' | 'download' | 'clean' | 'numbers' | 'verify' | 'outro';

export const SCENES: SceneSpec<SceneId>[] = [
  { id: 'hook', voiceover: "Our work runs on files and links from people we've never met. A stranger's attachment. A shared drive. A file that lands in the middle of a hackathon. We open them on the same laptops that hold our accounts and our code, and we never had a safe way to ask what a file really does before we opened it.", minSeconds: 17 },
  { id: 'scale', voiceover: "Then we saw the same problem everywhere. Students get a message saying their bursary is approved, if they just sign in. Job seekers get an offer letter for an internship they never applied for. One wrong click can hand over an account, a wallet, or a laptop, and the tools that exist are built for security teams, not for them.", minSeconds: 17 },
  { id: 'title', voiceover: "So we built Burn Box. Before you open it, burn it.", minSeconds: 5.5 },
  { id: 'drop', voiceover: "Here is that bursary email. We don't open it. We drop it into Burn Box, and no account is needed.", minSeconds: 6.5 },
  { id: 'envelope', voiceover: "Even reading the email happens inside a sealed box, far from our computer. The sender fails every check, and replies would go to a lookalike address.", minSeconds: 8.5 },
  { id: 'split', voiceover: "Then the link and the attachment each get a fresh box of their own.", minSeconds: 5 },
  { id: 'verdict', voiceover: "Every box burns, and the model reads what actually happened, not how anything looked. Its answer is plain: Do Not Open. It can make a verdict stricter, but never softer, and every answer ends with a signed receipt.", minSeconds: 12 },
  { id: 'link', voiceover: "Up close, the link opens a page that promises the money. The box types in a login that doesn't exist, and watches the page send it to a different site.", minSeconds: 9 },
  { id: 'shortlink', voiceover: "Some traps hide behind a short link. This one hops through a tracker to a sign-in page on another site, and the box follows every hop.", minSeconds: 8.5 },
  { id: 'download', voiceover: "Others hand you a file. This offer letter is really a program wearing the name of a PDF, and the box stops the download before it can land.", minSeconds: 8.5 },
  { id: 'clean', voiceover: "And it's just as clear when something is fine. The fund's real page, even behind a short link, comes back Safe.", minSeconds: 7 },
  { id: 'numbers', voiceover: "We built eleven test cases into the app, six traps and five clean ones, and ran them three times on the live site. All eighteen traps were caught, and all fifteen clean runs passed, with no false alarms. We wrote those cases ourselves, so this is a best case, and anyone can run them again.", minSeconds: 16 },
  { id: 'verify', voiceover: "Anyone can check a receipt, too. The real one is valid. Change one word, and it isn't.", minSeconds: 8 },
  { id: 'outro', voiceover: "Burn Box. Before you open it, burn it.", minSeconds: 5.5, after: { file: 'sfx/stamp.mp3', gap: 0.15, seconds: 1.2, volume: 0.6 } },
];
