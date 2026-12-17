import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeInOutSine, easeOutCubic, easeOutQuint, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {HighlightBox, UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const LEDGER = [
  {label: 'Net cash movement', value: '$866', bad: false},
  {label: 'Collected', value: '$12,000', bad: false},
  {label: 'Spent', value: '$11,134', bad: false},
  {label: 'Outstanding', value: '$24,700', bad: false},
  {label: 'Overdue', value: '$12,700', bad: true},
];

/** 04.1 · Financial visibility. Genuine Overview window + computed ledger strip. */
export const OverviewChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  const out = ramp(frame, 224, 14, easeInCubic);
  const winIn = ramp(frame, 2, 30, easeOutQuint);
  const push = ramp(frame, 40, 180, easeInOutSine);
  const highlight = ramp(frame, 70, 24, easeOutCubic) * (1 - ramp(frame, 208, 14, easeInCubic));

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="light" folio="04 / 06" footerLeft="Overview" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 10}px)`}}>
        {/* Left: editorial headline, support, computed ledger strip */}
        <div style={{position: 'absolute', left: 96, top: 166, width: 600}}>
          <Eyebrow tone="light" label="Overview" opacity={ramp(frame, 6, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 18,
              fontSize: 62,
              fontWeight: 600,
              lineHeight: 1.07,
              letterSpacing: '-0.036em',
              color: COLORS.ink,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 10, 38, easeOutQuint)} travel={70}>
              The whole position,
            </Rise>
            <Rise progress={ramp(frame, 24, 38, easeOutQuint)} travel={70}>
              in one view.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 42, 32, easeOutCubic)} travel={14} style={{marginTop: 22}}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 500,
                lineHeight: 1.48,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 516,
              }}
            >
              Collected, spent, outstanding and overdue — computed from recorded transactions.
            </div>
          </FadeUp>

          <div style={{marginTop: 30, width: 540}}>
            {LEDGER.map((row, i) => {
              const p = ramp(frame, 54 + i * 9, 28, easeOutCubic);
              return (
                <FadeUp key={row.label} progress={p} travel={12}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      borderTop: `1px solid ${COLORS.line}`,
                      padding: '11px 0 12px',
                    }}
                  >
                    <span style={{fontSize: 17, fontWeight: 500, color: t.muted, letterSpacing: '-0.006em'}}>
                      {row.label}
                    </span>
                    <span
                      style={{
                        fontSize: 25,
                        fontWeight: 600,
                        letterSpacing: '-0.02em',
                        fontVariantNumeric: 'tabular-nums',
                        color: row.bad ? COLORS.rust : COLORS.ink,
                      }}
                    >
                      {row.value}
                    </span>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        </div>

        {/* Right: genuine Overview screen framed in a 1064 × 600 floating window */}
        <UiCrop
          src="captures/overview-top.png"
          crop={{x: 392, y: 104, w: 1376, h: 776}}
          x={736}
          y={248}
          width={1064}
          opacity={clamp(winIn * 1.3)}
          transform={`translateY(${(1 - winIn) * 26}px) scale(${0.98 + 0.02 * winIn + 0.01 * push})`}
          radius={9}
        >
          <HighlightBox
            x={392}
            y={239}
            w={1376}
            h={223}
            opacity={highlight}
            color={COLORS.forest}
            fill="rgba(35,107,80,0.055)"
            lineWidth={3}
            radius={5}
            inset={1}
          />
        </UiCrop>
      </div>
    </AbsoluteFill>
  );
};
