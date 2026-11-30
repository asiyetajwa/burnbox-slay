import React from 'react';
import { Composition } from 'remotion';
import { FPS } from './components/Film';
import { slayFilm } from './slay/SlayFilm';

export const Root: React.FC = () => (
  <Composition
    id="BurnBox"
    component={slayFilm.Component}
    durationInFrames={slayFilm.durationInFrames}
    fps={FPS}
    width={1920}
    height={1080}
    defaultProps={slayFilm.defaultProps}
    calculateMetadata={slayFilm.calculateMetadata}
  />
);
