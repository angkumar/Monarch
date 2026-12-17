import React from 'react';
import {Composition} from 'remotion';
import './film/fonts';
import {Film} from './Film';
import {SocialFilm} from './social/SocialFilm';
import {Thumbnail} from './thumbnail/Thumbnail';
import {FPS, SOCIAL_FRAMES, TOTAL_FRAMES, VERTICAL, WIDE} from './film/theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MonarchFilm"
        component={Film}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={WIDE.width}
        height={WIDE.height}
      />
      <Composition
        id="MonarchSocial"
        component={SocialFilm}
        durationInFrames={SOCIAL_FRAMES}
        fps={FPS}
        width={VERTICAL.width}
        height={VERTICAL.height}
      />
      <Composition
        id="MonarchThumbnail"
        component={Thumbnail}
        durationInFrames={1}
        fps={FPS}
        width={WIDE.width}
        height={WIDE.height}
      />
    </>
  );
};
