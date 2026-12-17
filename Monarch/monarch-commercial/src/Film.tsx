import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, Marker} from 'remotion';
import {COLORS, FONT, SCENES, TOTAL_FRAMES} from './film/theme';
import {IntroScene} from './scenes/IntroScene';
import {ProblemScene} from './scenes/ProblemScene';
import {RevealScene} from './scenes/RevealScene';
import {ProductScene} from './scenes/ProductScene';
import {ConnectedScene} from './scenes/ConnectedScene';
import {FinaleScene} from './scenes/FinaleScene';

/**
 * MONARCH — Product Film (62.0 s, 1920 × 1080, 60 fps).
 * Six acts on one editorial system: off-white paper, near-black contrast,
 * forest green reserved for real states, and genuine product captures.
 */
export const Film: React.FC = () => {
  return (
    <>
      <AbsoluteFill style={{background: COLORS.paper, fontFamily: FONT}}>
        <Sequence from={SCENES.intro.from} durationInFrames={SCENES.intro.duration} premountFor={30} name="01 · Opening statement">
          <IntroScene />
        </Sequence>
        <Sequence from={SCENES.problem.from} durationInFrames={SCENES.problem.duration} premountFor={30} name="02 · The problem">
          <ProblemScene />
        </Sequence>
        <Sequence from={SCENES.reveal.from} durationInFrames={SCENES.reveal.duration} premountFor={30} name="03 · Meet MONARCH">
          <RevealScene />
        </Sequence>
        <Sequence from={SCENES.product.from} durationInFrames={SCENES.product.duration} premountFor={30} name="04 · Product">
          <ProductScene />
        </Sequence>
        <Sequence from={SCENES.connected.from} durationInFrames={SCENES.connected.duration} premountFor={30} name="05 · Connected operating picture">
          <ConnectedScene />
        </Sequence>
        <Sequence from={SCENES.finale.from} durationInFrames={SCENES.finale.duration} premountFor={30} name="06 · Final brand reveal">
          <FinaleScene />
        </Sequence>
        <Audio src={staticFile('audio/monarch-score.wav')} volume={1} name="Original score & sound design" />
        <div style={{display: 'none'}}>{TOTAL_FRAMES}</div>
      </AbsoluteFill>
      <Marker from={0} />
    </>
  );
};
