import React from 'react';
import { AbsoluteFill, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS } from '../components/Film';
import { BlurText, Camera, clamp, easeOut, popAt, type CamKey } from '../components/motion';
import { theme } from '../theme';
import marks from '../../public/clips/marks.json';

type Clip = 'email' | 'link' | 'shortlink' | 'download' | 'clean' | 'cases' | 'verify';
const MARKS = marks as Partial<Record<Clip, Record<string, number>>>;
/** Seconds into a clip when a recorded moment happened. */
const mk = (clip: Clip, key: string): number => MARKS[clip]?.[key] ?? 0;
type Key = { f: number; px: number; py: number; z: number };

// ------------------------------------------------------------------ shared pieces

export const Center: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: theme.font, color: theme.fg, ...style }}>{children}</AbsoluteFill>
);

/** Darkens the footage edges so the caption always reads. */
const Vignette: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)', pointerEvents: 'none' }} />
);

/** The step label in the lower left: a raised pill with a glowing amber dot, then the line. */
const Caption: React.FC<{ step: string; text: string; at?: number }> = ({ step, text, at = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, at, 18);
  return (
    <div style={{ position: 'absolute', left: 70, bottom: 64, display: 'flex', alignItems: 'center', gap: 18, opacity: p, transform: `translateY(${String((1 - p) * 24)}px)`, fontFamily: theme.font }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 22px 14px 16px', borderRadius: 999, background: `linear-gradient(180deg, ${theme.shellA}, ${theme.shellB})`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.08), 0 18px 40px -10px rgba(0,0,0,.85)', color: theme.fg, fontSize: 30, fontWeight: 500, letterSpacing: -0.5 }}>
        <span style={{ width: 14, height: 14, borderRadius: '50%', background: theme.amberB, boxShadow: `0 0 16px ${theme.amberB}` }} />
        <span style={{ fontFamily: theme.mono, fontSize: 22, color: theme.amberA }}>{step}</span>
        {text}
      </div>
    </div>
  );
};

/** The Burn Box dial, as in the app: a knurled ring that turns, outer ticks that light, a core that glows. */
const Dial: React.FC<{ size: number; lit: number; turn: number; glow?: number }> = ({ size, lit, turn, glow = 0 }) => {
  const TICKS = 72;
  return (
    <svg width={size} height={size} viewBox="-160 -160 320 320" style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="db" cx="50%" cy="38%" r="65%"><stop offset="0" stopColor="#2e2e31" /><stop offset=".7" stopColor="#1b1b1d" /><stop offset="1" stopColor="#141415" /></radialGradient>
        <radialGradient id="dc" cx="40%" cy="32%" r="65%"><stop offset="0" stopColor="#6a6a6e" /><stop offset=".45" stopColor="#2e2e31" /><stop offset="1" stopColor="#121213" /></radialGradient>
        <radialGradient id="dh" cx="50%" cy="38%" r="65%"><stop offset="0" stopColor={theme.amberA} /><stop offset="1" stopColor={theme.amberB} /></radialGradient>
        <filter id="dg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <circle cy={14} r={128} fill="#000" opacity={0.7} style={{ filter: 'blur(14px)' }} />
      {Array.from({ length: TICKS }, (_, i) => {
        const a = -Math.PI / 2 + (i / TICKS) * Math.PI * 2;
        const on = i < Math.round(lit * TICKS);
        return <line key={i} x1={Math.cos(a) * 134} y1={Math.sin(a) * 134} x2={Math.cos(a) * 144} y2={Math.sin(a) * 144} stroke={on ? (i < TICKS / 2 ? theme.amberA : theme.amberB) : '#2a2a2c'} strokeWidth={3} strokeLinecap="round" filter={on ? 'url(#dg)' : undefined} />;
      })}
      <g transform={`rotate(${String(turn)})`}>
        <circle r={122} fill="url(#db)" stroke="rgba(255,255,255,.07)" strokeWidth={1.2} />
        {Array.from({ length: 110 }, (_, i) => {
          const a = (i / 110) * Math.PI * 2;
          return <line key={i} x1={Math.cos(a) * 106} y1={Math.sin(a) * 106} x2={Math.cos(a) * 121} y2={Math.sin(a) * 121} stroke={i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.65)'} strokeWidth={2} />;
        })}
      </g>
      <circle r={102} fill="#1f1f21" stroke="rgba(255,255,255,.06)" strokeWidth={1.2} />
      <circle r={58} fill="#0e0e0f" stroke="rgba(0,0,0,.9)" strokeWidth={3} />
      <circle r={34} fill="url(#dc)" filter={glow > 0 ? 'url(#dg)' : undefined} />
      {glow > 0 ? <circle r={34} fill="url(#dh)" opacity={glow} filter="url(#dg)" /> : null}
    </svg>
  );
};

/** Live-site footage, full frame, from `from` seconds, with camera keys in frame pixels. Holds the last frame, or the
 *  frame at `until` seconds into the clip when given, so a shot can hold one moment before the next cut. */
const Footage: React.FC<{ clip: Clip; from: number; keys: Key[]; until?: number }> = ({ clip, from, keys, until }) => {
  const frame = useCurrentFrame();
  const m = MARKS[clip];
  if (!m) return <Center><div style={{ fontFamily: theme.mono, fontSize: 30, color: theme.fg3 }}>[ {clip} · not recorded yet ]</div></Center>;
  const left = Math.round((Math.min(m.seconds ?? 0, until ?? Infinity) - from) * FPS) - 2;
  const cam: CamKey[] = keys.map((k) => ({ f: k.f, x: k.px - 960, y: k.py - 540, z: k.z }));
  return (
    <Camera keys={cam}>
      <div style={{ position: 'absolute', left: -960, top: -540, width: 1920, height: 1080, overflow: 'hidden', borderRadius: 4 }}>
        <Freeze frame={Math.max(0, left)} active={frame >= left}>
          <OffthreadVideo src={staticFile(`clips/${clip}.mp4`)} startFrom={Math.round(from * FPS)} muted style={{ width: 1920, height: 1080, display: 'block' }} />
        </Freeze>
      </div>
    </Camera>
  );
};

const shot = (clip: Clip, from: () => number, keys: (d: number) => Key[], step: string, text: string): React.FC<{ duration: number }> =>
  ({ duration }) => (
    <AbsoluteFill>
      <Footage clip={clip} from={Math.max(0, from())} keys={keys(duration)} />
      <Vignette />
      <Caption step={step} text={text} />
    </AbsoluteFill>
  );

/**
 * One test case through its box: the page the box sees, then the verdict. The wait for the box is cut out: the
 * shot starts a little before the page screenshot lands and jumps to the verdict half way through the line.
 */
const caseShot = (clip: Clip, step: string, text: string): React.FC<{ duration: number }> =>
  ({ duration }) => {
    const first = Math.round(duration * 0.45);
    return (
      <AbsoluteFill>
        <Sequence durationInFrames={first}>
          <Footage clip={clip} from={Math.max(0, mk(clip, 'page') - 1.2)} keys={[{ f: 0, px: 760, py: 560, z: 1.15 }, { f: first, px: 620, py: 600, z: 1.35 }]} />
        </Sequence>
        <Sequence from={first}>
          <Footage clip={clip} from={Math.max(0, mk(clip, 'verdict') - 0.2)} keys={[{ f: 0, px: 700, py: 520, z: 1.25 }, { f: Math.max(30, duration - first - 10), px: 640, py: 470, z: 1.4 }]} />
        </Sequence>
        <Vignette />
        <Caption step={step} text={text} />
      </AbsoluteFill>
    );
  };

// ------------------------------------------------------------------ 1. our own problem

type Card = { icon: string; from: string; what: string; at: number };
const MessageCard: React.FC<{ c: Card; width?: number }> = ({ c, width = 980 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, c.at, 18);
  return (
    <div style={{ width, display: 'flex', alignItems: 'center', gap: 22, padding: '24px 30px', borderRadius: 28, background: `linear-gradient(180deg, ${theme.shellA}, ${theme.shellB})`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07), 0 30px 70px -20px rgba(0,0,0,.9)', opacity: p, transform: `translateY(${String((1 - p) * 40)}px)` }}>
      <div style={{ width: 70, height: 70, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center', fontFamily: theme.mono, fontSize: 18, color: theme.fg2, background: 'radial-gradient(circle at 50% 35%, #2c2c2e, #151516)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.08), 0 4px 10px rgba(0,0,0,.6)' }}>{c.icon}</div>
      <div>
        <div style={{ fontSize: 24, color: theme.fg3 }}>{c.from}</div>
        <div style={{ fontFamily: theme.mono, fontSize: 30, color: theme.fg, marginTop: 4 }}>{c.what}</div>
      </div>
    </div>
  );
};

export const HookScene: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const t = (s: number) => Math.round(s * FPS);
  const cards: Card[] = [
    { icon: 'ZIP', from: 'From someone we have never met', what: 'partner_brief_FINAL.zip', at: t(2.2) },
    { icon: 'DRV', from: 'A shared drive', what: 'Q4 files (shared with you)', at: t(4.2) },
    { icon: '.PY', from: 'Posted in a hackathon chat at 2 a.m.', what: 'dataset_loader.py', at: t(6.0) },
  ];
  const same = interpolate(frame, [t(8.2), t(9.2)], [0, 1], { ...clamp, easing: easeOut });
  const ask = interpolate(frame, [t(12.4), t(13.4)], [0, 1], { ...clamp, easing: easeOut });
  return (
    <Center>
      <div style={{ display: 'grid', gap: 20 }}>{cards.map((c) => <MessageCard key={c.what} c={c} />)}</div>
      <div style={{ marginTop: 50, fontSize: 40, fontWeight: 300, color: theme.fg2, opacity: same, letterSpacing: -0.6 }}>Opened on the laptops that hold <span style={{ color: theme.fg }}>our accounts and our code</span>.</div>
      <div style={{ marginTop: 18, fontSize: 40, fontWeight: 500, color: theme.amberA, opacity: ask * interpolate(frame, [0, duration], [1, 1]), letterSpacing: -0.6 }}>What does it really do?</div>
    </Center>
  );
};

// ------------------------------------------------------------------ 2. the same problem, at scale

const Bubble: React.FC<{ who: string; text: string; link?: string; at: number; hot?: boolean }> = ({ who, text, link, at, hot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, at, 16);
  return (
    <div style={{ borderRadius: 26, padding: '18px 22px', background: '#1e1e20', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.06)', opacity: p, transform: `translateY(${String((1 - p) * 30)}px) scale(${String(0.96 + p * 0.04)})` }}>
      <div style={{ fontSize: 20, color: theme.fg3, fontWeight: 500 }}>{who}</div>
      <div style={{ fontSize: 25, color: theme.fg, marginTop: 6, lineHeight: 1.35 }}>{text}</div>
      {link ? <div style={{ fontFamily: theme.mono, fontSize: 20, color: hot ? theme.hot : theme.amberA, marginTop: 8 }}>{link}</div> : null}
    </div>
  );
};

export const ScaleScene: React.FC<{ duration: number }> = () => {
  const frame = useCurrentFrame();
  const t = (s: number) => Math.round(s * FPS);
  const phone = popAt(frame, FPS, 4, 20);
  const right = interpolate(frame, [t(10.5), t(11.5)], [0, 1], { ...clamp, easing: easeOut });
  const right2 = interpolate(frame, [t(13.5), t(14.5)], [0, 1], { ...clamp, easing: easeOut });
  return (
    <Center style={{ flexDirection: 'row', gap: 90 }}>
      <div style={{ width: 560, height: 900, borderRadius: 64, padding: '70px 26px 30px', background: 'linear-gradient(180deg, #19191b, #111112)', boxShadow: 'inset 0 0 0 10px #262628, 0 50px 100px -20px rgba(0,0,0,.95)', display: 'grid', alignContent: 'start', gap: 18, opacity: phone, transform: `translateY(${String((1 - phone) * 60)}px)` }}>
        <Bubble who="Bright Futures Bursary Fund" text="Your 2027 bursary of R 45,000 is approved. Sign in within 24 hours to confirm it." link="brightfutures-bursary.lab.test/confirm" at={t(2.2)} hot />
        <Bubble who="Careers Hub" text="Congratulations! Your internship offer letter is ready to download." link="careers-hub.lab.test/offer" at={t(5.6)} hot />
        <Bubble who="Class group chat" text="anyone else get this? looks legit" link="go.lab.test/intern-offer" at={t(8.2)} hot />
      </div>
      <div style={{ width: 640 }}>
        <div style={{ fontSize: 64, fontWeight: 600, letterSpacing: -2.4, lineHeight: 1.05, opacity: right }}>One wrong click.</div>
        <div style={{ fontSize: 36, fontWeight: 300, color: theme.fg2, marginTop: 22, lineHeight: 1.3, opacity: right }}>An account, a wallet, a laptop.</div>
        <div style={{ fontSize: 32, fontWeight: 400, color: theme.fg3, marginTop: 40, lineHeight: 1.35, opacity: right2 }}>And the tools that exist are built for security teams, not for them.</div>
      </div>
    </Center>
  );
};

// ------------------------------------------------------------------ 3. Burn Box

export const TitleScene: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, 0, 20);
  const lit = interpolate(frame, [6, duration - 20], [0, 1], { ...clamp, easing: easeOut });
  return (
    <Center>
      <div style={{ transform: `scale(${String(0.85 + p * 0.15)})`, opacity: p }}><Dial size={400} lit={lit} turn={frame * 0.6} glow={interpolate(frame, [30, 60], [0, 0.9], clamp)} /></div>
      <div style={{ marginTop: 30, fontSize: 120, fontWeight: 600, letterSpacing: -5 }}><BlurText text="Burn Box" at={10} /></div>
      <div style={{ marginTop: 8, fontSize: 44, fontWeight: 400, color: theme.amberA, textShadow: '0 0 24px rgba(245,154,58,.35)' }}><BlurText text="Before you open it, burn it." at={40} /></div>
    </Center>
  );
};

// ------------------------------------------------------------------ 4. the email, live

export const DropScene = shot('email', () => 0.2, (d) => [
  { f: 0, px: 960, py: 540, z: 1 },
  { f: Math.max(40, d - 10), px: 700, py: 560, z: 1.18 },
], '01', 'Dropped in unopened. No account.');

export const EnvelopeScene = shot('email', () => mk('email', 'open') + 0.4, (d) => [
  { f: 0, px: 900, py: 540, z: 1.05 },
  { f: 40, px: 560, py: 640, z: 1.42 },
  { f: Math.max(60, d - 20), px: 560, py: 760, z: 1.5 },
], '02', 'Even the email is read in a sealed box');

export const SplitScene = shot('email', () => mk('email', 'split') - 0.5, (d) => [
  { f: 0, px: 1300, py: 430, z: 1.55 },
  { f: Math.max(30, d - 10), px: 1300, py: 470, z: 1.65 },
], '03', 'One fresh box for each part');

// Holds on the verdict word and the plain-English summary, moves to the receipt, then shows what each box found.
export const VerdictScene: React.FC<{ duration: number }> = ({ duration }) => {
  const first = Math.round(duration * 0.68);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={first}>
        <Footage clip="email" from={Math.max(0, mk('email', 'verdict') - 0.3)} until={mk('email', 'scroll') - 0.1} keys={[
          { f: 0, px: 960, py: 540, z: 1 },
          { f: 40, px: 700, py: 420, z: 1.32 },
          { f: Math.round(first * 0.6), px: 700, py: 440, z: 1.32 },
          { f: Math.max(50, first - 6), px: 1420, py: 470, z: 1.32 },
        ]} />
      </Sequence>
      <Sequence from={first}>
        <Footage clip="email" from={mk('email', 'scroll') + 0.2} keys={[{ f: 0, px: 720, py: 560, z: 1.2 }, { f: Math.max(30, duration - first - 8), px: 720, py: 600, z: 1.26 }]} />
      </Sequence>
      <Vignette />
      <Caption step="04" text="The verdict, and a signed receipt" />
    </AbsoluteFill>
  );
};

export const LinkScene = caseShot('link', '05', 'A fake login, traced to another site');
export const ShortlinkScene = caseShot('shortlink', '06', 'A short link, every hop followed');
export const DownloadScene = caseShot('download', '07', 'A program dressed as a PDF');

// The clean control in the quick check; the ten-second wait is cut out.
export const CleanScene: React.FC<{ duration: number }> = ({ duration }) => {
  const go = Math.max(0, mk('clean', 'go') - 1.6);
  const cut = Math.round(1.9 * FPS);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={cut}>
        <Footage clip="clean" from={go} keys={[{ f: 0, px: 760, py: 380, z: 1.3 }, { f: cut, px: 760, py: 400, z: 1.3 }]} />
      </Sequence>
      <Sequence from={cut}>
        <Footage clip="clean" from={Math.max(0, mk('clean', 'answer') + 0.6)} keys={[{ f: 0, px: 760, py: 520, z: 1.25 }, { f: Math.max(30, duration - cut - 10), px: 740, py: 520, z: 1.32 }]} />
      </Sequence>
      <Vignette />
      <Caption step="08" text="A clean page comes back Safe" />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ 5. the numbers

const Stat: React.FC<{ big: string; label: string; at: number; color: string }> = ({ big, label, at, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, at, 18);
  return (
    <div style={{ width: 470, padding: '34px 36px', borderRadius: 32, background: `linear-gradient(180deg, ${theme.shellA}, ${theme.shellB})`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07), 0 30px 70px -20px rgba(0,0,0,.9)', opacity: p, transform: `translateY(${String((1 - p) * 40)}px)` }}>
      <div style={{ fontSize: 96, fontWeight: 600, letterSpacing: -4, color, lineHeight: 1 }}>{big}</div>
      <div style={{ fontSize: 28, color: theme.fg2, marginTop: 16, lineHeight: 1.3 }}>{label}</div>
    </div>
  );
};

export const NumbersScene: React.FC<{ duration: number }> = () => {
  const frame = useCurrentFrame();
  const t = (s: number) => Math.round(s * FPS);
  const note = interpolate(frame, [t(11), t(12)], [0, 1], clamp);
  return (
    <Center>
      <div style={{ fontFamily: theme.mono, fontSize: 24, color: theme.fg3, letterSpacing: 2, marginBottom: 40, opacity: popAt(frame, FPS, 4, 16) }}>11 BUILT-IN TEST CASES · 6 TRAPS · 5 CLEAN · RUN 3 TIMES ON THE LIVE SITE</div>
      <div style={{ display: 'flex', gap: 30 }}>
        <Stat big="33" label="runs" at={t(3.5)} color={theme.fg} />
        <Stat big="18 / 18" label="traps caught: Do Not Open" at={t(5.6)} color={theme.hot} />
        <Stat big="15 / 15" label="clean runs passed: Safe, no false alarms" at={t(7.8)} color={theme.safe} />
      </div>
      <div style={{ marginTop: 44, fontSize: 30, fontWeight: 300, color: theme.fg2, opacity: note, maxWidth: 1300, textAlign: 'center', lineHeight: 1.4 }}>We wrote these cases ourselves, so this is a best case. They are built into the app: anyone can run them again.</div>
    </Center>
  );
};

// The real receipt checks out; then the same receipt, its verdict changed to Safe, does not. The typing is cut out.
export const VerifyScene: React.FC<{ duration: number }> = ({ duration }) => {
  const first = Math.round(duration * 0.48);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={first}>
        <Footage clip="verify" from={Math.max(0, mk('verify', 'real') - 1.4)} until={mk('verify', 'forged-in') - 1.2} keys={[{ f: 0, px: 700, py: 480, z: 1.3 }, { f: first, px: 680, py: 520, z: 1.38 }]} />
      </Sequence>
      <Sequence from={first}>
        <Footage clip="verify" from={Math.max(0, mk('verify', 'forged') - 0.5)} keys={[{ f: 0, px: 680, py: 500, z: 1.3 }, { f: Math.max(30, duration - first - 8), px: 660, py: 560, z: 1.38 }]} />
      </Sequence>
      <Vignette />
      <Caption step="09" text="Anyone can check a receipt" />
    </AbsoluteFill>
  );
};

export const OutroScene: React.FC<{ duration: number }> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = popAt(frame, fps, 0, 20);
  return (
    <Center>
      <div style={{ opacity: p, transform: `scale(${String(0.9 + p * 0.1)})` }}><Dial size={300} lit={1} turn={frame * 0.4} glow={0.9} /></div>
      <div style={{ marginTop: 26, fontSize: 104, fontWeight: 600, letterSpacing: -4.5 }}><BlurText text="Burn Box" at={8} /></div>
      <div style={{ marginTop: 6, fontSize: 46, fontWeight: 400, letterSpacing: -1, color: theme.amberA, textShadow: '0 0 24px rgba(245,154,58,.35)' }}><BlurText text="Before you open it, burn it." at={30} /></div>
      <div style={{ marginTop: 40, fontFamily: theme.mono, fontSize: 24, color: theme.fg3, opacity: interpolate(frame, [60, 80], [0, 1], clamp) }}>github.com/asiyetajwa/burnbox-slay</div>
    </Center>
  );
};
