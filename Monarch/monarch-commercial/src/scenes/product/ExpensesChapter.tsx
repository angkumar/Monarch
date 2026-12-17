import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeOutCubic, easeOutQuint, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const BARS = [
  {label: 'Office', value: 2720, pct: '24%'},
  {label: 'Meals', value: 2485, pct: '22%'},
  {label: 'Equipment', value: 2400, pct: '22%'},
  {label: 'Contractors', value: 2000, pct: '18%'},
  {label: 'Marketing', value: 900, pct: '8%'},
  {label: 'Utilities', value: 380, pct: '3%'},
  {label: 'Software', value: 249, pct: '2%'},
];
const MAX = 2720;

const FACTS = [
  {value: '5', label: 'Recurring patterns'},
  {value: '4', label: 'Unusual charges above 2.5× median'},
  {value: '10', label: 'Records in the ledger'},
];

/** 04.5 · Expense tracking. Real category figures as editorial bars beside the actual panel. */
export const ExpensesChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  const out = ramp(frame, 166, 14, easeInCubic);
  const winIn = ramp(frame, 26, 28, easeOutQuint);
  const factsIn = ramp(frame, 86, 30, easeOutCubic);

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="light" folio="04 / 06" footerLeft="Expenses" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 8}px)`}}>
        {/* Left: headline, support, genuine category panel */}
        <div style={{position: 'absolute', left: 96, top: 158, width: 540}}>
          <Eyebrow tone="light" label="Expenses" opacity={ramp(frame, 4, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 16,
              fontSize: 58,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: '-0.036em',
              color: COLORS.ink,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 8, 36, easeOutQuint)} travel={68}>
              Know where
            </Rise>
            <Rise progress={ramp(frame, 22, 36, easeOutQuint)} travel={68}>
              the money goes.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 38, 30, easeOutCubic)} travel={14} style={{marginTop: 20}}>
            <div
              style={{
                fontSize: 21,
                fontWeight: 500,
                lineHeight: 1.5,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 490,
              }}
            >
              Every cost classified, with recurring charges and unusual amounts surfaced from the ledger.
            </div>
          </FadeUp>
        </div>

        <UiCrop
          src="captures/expenses-top.png"
          crop={{x: 1236, y: 407, w: 532, h: 493}}
          x={96}
          y={486}
          width={400}
          opacity={clamp(winIn * 1.3)}
          transform={`translateY(${(1 - winIn) * 22}px)`}
          radius={8}
        />

        {/* Right: editorial bar chart from the real "Where the money went" data */}
        <div style={{position: 'absolute', left: 644, top: 174, width: 1108}}>
          <FadeUp progress={ramp(frame, 10, 26, easeOutCubic)} travel={12}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                paddingBottom: 15,
                borderBottom: `1px solid ${COLORS.line}`,
              }}
            >
              <span style={{fontSize: 22, fontWeight: 600, letterSpacing: '-0.015em', color: COLORS.ink}}>
                Where the money went
              </span>
              <span style={{fontSize: 17, fontWeight: 500, color: t.muted}}>
                Classified spend{' '}
                <span style={{fontWeight: 600, color: COLORS.forest, fontVariantNumeric: 'tabular-nums'}}>$11,134</span>
              </span>
            </div>
          </FadeUp>

          <div style={{marginTop: 10}}>
            {BARS.map((bar, i) => {
              const rowIn = ramp(frame, 24 + i * 7, 24, easeOutCubic);
              const barP = ramp(frame, 28 + i * 7, 34, easeOutCubic);
              const fill = i < 4 ? COLORS.forest : '#9BA39E';
              return (
                <FadeUp key={bar.label} progress={rowIn} travel={8}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '176px 640px 148px 72px',
                      columnGap: 24,
                      alignItems: 'center',
                      height: 60,
                      borderBottom: i < BARS.length - 1 ? `1px solid ${COLORS.lineSoft}` : 'none',
                    }}
                  >
                    <span style={{fontSize: 22, fontWeight: 500, letterSpacing: '-0.012em', color: COLORS.ink}}>
                      {bar.label}
                    </span>
                    <div style={{height: 18, background: COLORS.lineSoft, borderRadius: 2, overflow: 'hidden'}}>
                      <div
                        style={{
                          height: 18,
                          width: `${(bar.value / MAX) * 100}%`,
                          background: fill,
                          borderRadius: 2,
                          transform: `scaleX(${barP})`,
                          transformOrigin: '0 50%',
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontSize: 23,
                        fontWeight: 600,
                        letterSpacing: '-0.018em',
                        textAlign: 'right',
                        color: COLORS.ink,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      ${bar.value.toLocaleString('en-US')}
                    </span>
                    <span
                      style={{
                        fontSize: 17,
                        fontWeight: 500,
                        textAlign: 'right',
                        color: t.muted,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {bar.pct}
                    </span>
                  </div>
                </FadeUp>
              );
            })}
          </div>

          <FadeUp
            progress={factsIn}
            travel={12}
            style={{
              display: 'flex',
              gap: 64,
              marginTop: 26,
              paddingTop: 22,
              borderTop: `1px solid ${COLORS.line}`,
            }}
          >
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 600,
                    letterSpacing: '-0.024em',
                    lineHeight: 1,
                    color: COLORS.ink,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {fact.value}
                </div>
                <div style={{marginTop: 8, fontSize: 16, fontWeight: 500, color: t.muted, letterSpacing: '-0.004em'}}>
                  {fact.label}
                </div>
              </div>
            ))}
          </FadeUp>
        </div>
      </div>
    </AbsoluteFill>
  );
};
