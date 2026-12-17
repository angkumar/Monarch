import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../film/theme';
import {clamp, easeInCubic, easeInOutCubic, easeOutCubic, easeOutQuint, ramp} from '../film/anim';
import {PageChrome} from '../components/Chrome';
import {DrawRule, Rise} from '../components/Type';

const LINES = ['Business finances', 'are still more fragmented', 'than they should be.'];
const STARTS = [26, 50, 74];

/**
 * Opening editorial statement on warm off-white paper. Stillness, a four
 * column grid and one confident sentence. The dark sheet at the end is the
 * clean wipe into the problem scene.
 */
export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  const kicker = ramp(frame, 8, 30, easeOutCubic);
  const lineRule = ramp(frame, 182, 46, easeOutCubic);
  const exit = ramp(frame, 388, 26, easeInCubic);
  const wipe = ramp(frame, 396, 24, easeInOutCubic);

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="light" folio="01 / 06" grid />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 1 - exit,
          transform: `translateY(${-exit * 16}px)`,
        }}
      >
        {/* Kicker */}
        <div
          style={{
            position: 'absolute',
            left: 96,
            top: 236,
            display: 'flex',
            alignItems: 'center',
            gap: 13,
            opacity: clamp(kicker),
            transform: `translateY(${(1 - kicker) * 12}px)`,
          }}
        >
          <span style={{width: 9, height: 9, background: COLORS.forest, display: 'inline-block'}} />
          <span style={{fontSize: 22, fontWeight: 500, letterSpacing: '-0.01em', color: t.muted}}>
            Financial operations for small business
          </span>
        </div>

        {/* Statement */}
        <div
          style={{
            position: 'absolute',
            left: 96,
            top: 322,
            fontSize: 108,
            fontWeight: 600,
            lineHeight: 1.045,
            letterSpacing: '-0.042em',
            color: COLORS.ink,
            whiteSpace: 'nowrap',
          }}
        >
          {LINES.map((line, i) => (
            <Rise key={line} progress={ramp(frame, STARTS[i], 44, easeOutQuint)} travel={96}>
              {line}
            </Rise>
          ))}
        </div>

        {/* One restrained green rule anchors the statement */}
        <div style={{position: 'absolute', left: 96, top: 706}}>
          <DrawRule progress={lineRule} width={112} height={3} color={COLORS.forest} />
        </div>
      </div>

      {/* Clean dark sheet wiping up into the problem scene */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: (1 - wipe) * 1080,
          width: 1920,
          height: 1080,
          background: COLORS.ink,
        }}
      >
        <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 3, background: COLORS.forest}} />
      </div>
    </AbsoluteFill>
  );
};
