import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../film/theme';
import {clamp, easeInCubic, easeInOutSine, easeOutCubic, easeOutQuint, ramp} from '../film/anim';
import {PageChrome} from '../components/Chrome';
import {CrownMark} from '../components/Brand';
import {FadeUp, Rise} from '../components/Type';
import {HighlightBox, UiCrop} from '../components/Ui';

const PROOF = [
  'Every figure is computed from a record.',
  'Evidence sits beside every finding.',
  'Answers cite the sources behind them.',
];
const PROOF_STARTS = [186, 200, 214];

/**
 * Introducing MONARCH on light paper: a quiet brand line, then the real
 * Overview screen framed as a floating application window inside a larger
 * editorial composition, with computed proof points and one value card.
 */
export const RevealScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  // Part A — "Meet MONARCH."
  const meetLine = ramp(frame, 14, 46, easeOutQuint);
  const meetWord2 = ramp(frame, 30, 46, easeOutQuint);
  const asideIn = ramp(frame, 48, 36, easeOutCubic);
  const crownDraw = ramp(frame, 4, 44, easeOutCubic);
  const partAOut = ramp(frame, 108, 24, easeInCubic);

  // Part B — platform + genuine Overview screen
  const uiIn = ramp(frame, 122, 46, easeOutQuint);
  const push = ramp(frame, 160, 230, easeInOutSine);
  const stageScale = 0.975 + 0.025 * uiIn + 0.012 * push;
  const highlight = ramp(frame, 190, 24, easeOutCubic) * (1 - ramp(frame, 368, 20, easeInCubic));
  const cardIn = ramp(frame, 214, 36, easeOutCubic);
  const sceneOut = ramp(frame, 372, 18, easeInCubic);

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome
        tone="light"
        folio="03 / 06"
        footerLeft={frame < 120 ? 'Meet MONARCH' : 'One operating picture'}
        footerRight={frame < 120 ? 'Financial operations' : 'Northline Studio demo workspace'}
        grid
      />

      {/* ---- Part A ---- */}
      {partAOut < 1 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 1 - partAOut,
            transform: `translateY(${-partAOut * 22}px)`,
          }}
        >
          <div style={{position: 'absolute', left: 96, top: 300}}>
            <CrownMark size={56} color={COLORS.forest} draw={crownDraw} />
          </div>
          <div
            style={{
              position: 'absolute',
              left: 96,
              top: 388,
              display: 'flex',
              alignItems: 'baseline',
              fontFamily: FONT,
              fontWeight: 600,
              fontSize: 128,
              lineHeight: 1,
              letterSpacing: '-0.042em',
              color: COLORS.ink,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{display: 'inline-block', overflow: 'hidden', paddingBottom: '0.1em', marginBottom: '-0.08em'}}>
              <span style={{display: 'inline-block', transform: `translateY(${(1 - meetLine) * 138}px)`}}>Meet</span>
            </span>
            <span style={{display: 'inline-block', width: '0.24em'}} />
            <span style={{display: 'inline-block', overflow: 'hidden', paddingBottom: '0.1em', marginBottom: '-0.08em'}}>
              <span style={{display: 'inline-block', transform: `translateY(${(1 - meetWord2) * 138}px)`}}>MONARCH.</span>
            </span>
          </div>
          <div
            style={{
              position: 'absolute',
              left: 1380,
              top: 396,
              width: 420,
              opacity: clamp(asideIn),
              transform: `translateY(${(1 - asideIn) * 16}px)`,
            }}
          >
            <div style={{width: 56, height: 2, background: COLORS.forest, marginBottom: 22}} />
            <div style={{fontSize: 32, fontWeight: 500, lineHeight: 1.34, letterSpacing: '-0.018em', color: t.body}}>
              One operating picture for the whole business.
            </div>
          </div>
        </div>
      ) : null}

      {/* ---- Part B ---- */}
      {frame >= 122 ? (
        <div style={{position: 'absolute', inset: 0, opacity: 1 - sceneOut, transform: `translateY(${-sceneOut * 12}px)`}}>
          {/* Left column */}
          <div style={{position: 'absolute', left: 96, top: 170, width: 540}}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 11,
                opacity: ramp(frame, 124, 20, easeOutCubic),
              }}
            >
              <span style={{width: 8, height: 8, background: COLORS.forest, display: 'inline-block'}} />
              <span style={{fontSize: 20, fontWeight: 600, color: COLORS.forest, letterSpacing: '-0.005em'}}>
                The platform
              </span>
            </div>
            <div
              style={{
                marginTop: 20,
                fontSize: 68,
                fontWeight: 600,
                lineHeight: 1.05,
                letterSpacing: '-0.038em',
                color: COLORS.ink,
                whiteSpace: 'nowrap',
              }}
            >
              <Rise progress={ramp(frame, 126, 42, easeOutQuint)} travel={76}>
                Every number,
              </Rise>
              <Rise progress={ramp(frame, 140, 42, easeOutQuint)} travel={76}>
                in one place.
              </Rise>
            </div>
            <FadeUp progress={ramp(frame, 162, 34, easeOutCubic)} travel={14} style={{marginTop: 28}}>
              <div style={{fontSize: 23, fontWeight: 500, lineHeight: 1.5, letterSpacing: '-0.008em', color: t.muted, maxWidth: 500}}>
                Invoices, expenses, revenue, inventory and approved work share one record.
              </div>
            </FadeUp>

            <div style={{marginTop: 40}}>
              {PROOF.map((line, i) => {
                const p = ramp(frame, PROOF_STARTS[i], 30, easeOutCubic);
                return (
                  <FadeUp key={line} progress={p} travel={12}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 14,
                        borderTop: `1px solid ${COLORS.line}`,
                        padding: '17px 0',
                      }}
                    >
                      <span style={{width: 7, height: 7, background: COLORS.forest, flexShrink: 0, transform: 'translateY(-1px)'}} />
                      <span style={{fontSize: 20, fontWeight: 500, lineHeight: 1.35, letterSpacing: '-0.01em', color: t.body}}>
                        {line}
                      </span>
                    </div>
                  </FadeUp>
                );
              })}
            </div>
          </div>

          {/* Genuine Overview screen in a floating window */}
          <UiCrop
            src="captures/overview-top.png"
            crop={{x: 392, y: 104, w: 1376, h: 776}}
            x={680}
            y={238}
            width={1104}
            opacity={clamp(uiIn * 1.3)}
            transform={`translateY(${(1 - uiIn) * 34}px) scale(${stageScale})`}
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

          {/* Floating computed value card, layered in the foreground */}
          <FadeUp
            progress={cardIn}
            travel={22}
            style={{
              position: 'absolute',
              left: 636,
              top: 752,
              width: 336,
              height: 156,
              background: COLORS.ink,
              borderRadius: 8,
              padding: '22px 26px',
              boxSizing: 'border-box',
              boxShadow: '0 26px 54px rgba(23,25,24,0.24), 0 3px 10px rgba(23,25,24,0.14)',
            }}
          >
            <div style={{fontSize: 16, fontWeight: 500, color: COLORS.onDarkMuted, letterSpacing: '-0.005em'}}>
              Net cash movement
            </div>
            <div
              style={{
                marginTop: 8,
                fontSize: 46,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: '-0.03em',
                color: COLORS.onDark,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              $866
            </div>
            <div style={{marginTop: 12, fontSize: 15, fontWeight: 500, color: COLORS.onDarkDim}}>
              This month · collected less spent
            </div>
          </FadeUp>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
