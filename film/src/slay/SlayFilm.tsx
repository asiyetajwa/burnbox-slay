import { createFilm } from '../components/Film';
import { SCENES } from './script';
import { CleanScene, DownloadScene, DropScene, EnvelopeScene, HookScene, LinkScene, NumbersScene, OutroScene, ScaleScene, ShortlinkScene, SplitScene, TitleScene, VerdictScene, VerifyScene } from './scenes';

export const slayFilm = createFilm('slay', SCENES, {
  hook: HookScene,
  scale: ScaleScene,
  title: TitleScene,
  drop: DropScene,
  envelope: EnvelopeScene,
  split: SplitScene,
  verdict: VerdictScene,
  link: LinkScene,
  shortlink: ShortlinkScene,
  download: DownloadScene,
  clean: CleanScene,
  numbers: NumbersScene,
  verify: VerifyScene,
  outro: OutroScene,
});
