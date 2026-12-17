import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT} from '../film/theme';
import {easeInOutCubic, easeInOutSine, easeOutCubic, easeOutQuint, ramp} from '../film/anim';
import {AnimatedWordmark, CrownMark} from '../components/Brand';
import {FadeUp} from '../components/Type';

/**
 * Act 6 · Closing brand reveal on near-black. Flat mark, confident wordmark,
 * one green rule and the single brand line. No glow, no particles, no sheen.
 */
export const FinaleScene: React.FC = () => {
  const frame = useCurrentFrame();

  const crownDraw = ramp(frame, 14, 46, easeOutCubic);
  const rule = ramp(frame, 112, 36, easeOutCubic);
  const line1 = ramp(frame, 132, 34, easeOutQuint);
  const line2 = ramp(frame, 148, 34, easeOutQuint);
  const push = ramp(frame, 0, 440, easeInOutSine);
  const fadeOut = ramp(frame, 414, 34, easeInOutCubic);

  return (
    <AbsoluteFill style={{background: COLORS.ink, overflow: 'hidden', fontFamily: FONT}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `scale(${1 + push * 0.012})`,
          transformOrigin: '50% 50%',
          opacity: 1 - fadeOut,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingBottom: 24,
          }}
        >
          <CrownMark size={72} color={COLORS.mint} draw={crownDraw} strokeWidth={1.35} />

          <div style={{marginTop: 34}}>
            <AnimatedWordmark frame={frame} start={32} stagger={6} duration={34} size={146} tracking={0.155} weight={600} color={COLORS.onDark} />
          </div>

          <div
            style={{
              marginTop: 30,
              width: 132,
              height: 2,
              background: COLORS.mint,
              transform: `scaleX(${rule})`,
              transformOrigin: '50% 50%',
              opacity: rule > 0 ? 0.9 : 0,
            }}
          />

          <div
            style={{
              marginTop: 34,
              textAlign: 'center',
              fontSize: 46,
              fontWeight: 500,
              lineHeight: 1.3,
              letterSpacing: '-0.022em',
              color: '#D6DAD6',
            }}
          >
            <FadeUp progress={line1} travel={18}>
              Financial operations,
            </FadeUp>
            <FadeUp progress={line2} travel={18}>
              intelligently connected<span style={{color: COLORS.mint}}>.</span>
            </FadeUp>
          </div>
        </div>
      </div>

      {/* Deliberate fade to black */}
      <AbsoluteFill style={{background: '#000000', opacity: fadeOut}} />
    </AbsoluteFill>
  );
};
