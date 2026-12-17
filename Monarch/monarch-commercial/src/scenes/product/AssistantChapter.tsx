import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, MONO, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeInOutSine, easeOutCubic, easeOutQuint, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {HighlightBox, UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const QUESTION = 'Which customer invoices are overdue?';
const ANSWER = '4 customer invoices are overdue, with $12,700.00 still unpaid.';

/**
 * 04.7 · AI-powered financial workflows on near-black. A typed question and
 * the genuine cited answer beside the real assistant capture.
 */
export const AssistantChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.dark;

  const out = ramp(frame, 166, 14, easeInCubic);
  const winIn = ramp(frame, 6, 28, easeOutQuint);
  const push = ramp(frame, 34, 120, easeInOutSine);
  const highlight = ramp(frame, 74, 22, easeOutCubic) * (1 - ramp(frame, 160, 12, easeInCubic));

  const typedCount = Math.floor(clamp((frame - 56) / 34) * QUESTION.length);
  const typed = QUESTION.slice(0, typedCount);
  const typing = frame >= 54 && frame < 94;

  return (
    <AbsoluteFill style={{background: COLORS.ink, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="dark" folio="04 / 06" footerLeft="Finance assistant" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 8}px)`}}>
        {/* Left: editorial setup */}
        <div style={{position: 'absolute', left: 96, top: 164, width: 740}}>
          <Eyebrow tone="dark" label="Finance assistant" opacity={ramp(frame, 4, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 16,
              fontSize: 62,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: '-0.036em',
              color: COLORS.onDark,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 8, 36, easeOutQuint)} travel={72}>
              Ask your own numbers.
            </Rise>
            <Rise progress={ramp(frame, 22, 36, easeOutQuint)} travel={72}>
              Get cited answers.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 38, 30, easeOutCubic)} travel={14} style={{marginTop: 22}}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 500,
                lineHeight: 1.48,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 560,
              }}
            >
              Answers computed from your records, with the source behind every amount.
            </div>
          </FadeUp>

          {/* Asked question — typed in plain editorial type, not a fake UI */}
          <div style={{marginTop: 38, width: 680}}>
            <div style={{opacity: ramp(frame, 46, 16, easeOutCubic), fontSize: 15, fontWeight: 500, color: t.dim, letterSpacing: '-0.004em'}}>
              Asked
            </div>
            <div
              style={{
                marginTop: 10,
                minHeight: 42,
                fontSize: 30,
                fontWeight: 500,
                lineHeight: 1.35,
                letterSpacing: '-0.018em',
                color: COLORS.onDark,
                whiteSpace: 'nowrap',
              }}
            >
              {frame >= 52 ? (
                <>
                  <span style={{color: t.muted}}>&ldquo;</span>
                  {typed}
                  {typedCount === QUESTION.length ? (
                    <span style={{color: t.muted}}>&rdquo;</span>
                  ) : (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 2.5,
                        height: 28,
                        background: COLORS.mint,
                        marginLeft: 3,
                        transform: 'translateY(4px)',
                        opacity: typing ? 1 : 0,
                      }}
                    />
                  )}
                </>
              ) : null}
            </div>
          </div>

          {/* Computed answer */}
          {frame >= 106 ? (
            <div style={{marginTop: 26, width: 680}}>
              <div style={{opacity: ramp(frame, 106, 18, easeOutCubic), fontSize: 15, fontWeight: 500, color: t.dim}}>
                Computed answer
              </div>
              <div
                style={{
                  marginTop: 12,
                  fontSize: 31,
                  fontWeight: 500,
                  lineHeight: 1.34,
                  letterSpacing: '-0.022em',
                  color: COLORS.onDark,
                }}
              >
                <Rise progress={ramp(frame, 110, 32, easeOutQuint)} travel={54}>
                  {ANSWER.slice(0, 30)}
                </Rise>
                <Rise progress={ramp(frame, 120, 32, easeOutQuint)} travel={54}>
                  {ANSWER.slice(30)}
                </Rise>
              </div>
              <FadeUp progress={ramp(frame, 138, 28, easeOutCubic)} travel={10} style={{marginTop: 18}}>
                <div style={{fontSize: 17, fontWeight: 500, color: t.muted, letterSpacing: '-0.005em'}}>
                  Deterministic answers from your records. No figure is generated.
                </div>
              </FadeUp>
            </div>
          ) : null}
        </div>

        {/* Right: genuine assistant capture with cited answer boxed */}
        <UiCrop
          src="captures/assistant-answer.png"
          crop={{x: 680, y: 180, w: 1080, h: 800}}
          x={920}
          y={206}
          width={840}
          tone="dark"
          opacity={clamp(winIn * 1.3)}
          transform={`translateY(${(1 - winIn) * 24}px) scale(${0.985 + 0.015 * winIn + 0.006 * push})`}
          radius={9}
        >
          <HighlightBox
            x={724}
            y={428}
            w={620}
            h={42}
            opacity={highlight}
            color={COLORS.forest}
            fill="rgba(35,107,80,0.055)"
            lineWidth={3}
            radius={4}
            inset={1}
          />
        </UiCrop>
      </div>
    </AbsoluteFill>
  );
};
