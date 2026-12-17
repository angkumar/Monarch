import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeInOutSine, easeOutCubic, easeOutQuint, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {HighlightBox, UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

/** 04.6 · Revenue tracking. Collected cash, overdue exposure and collection health. */
export const RevenueChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  const out = ramp(frame, 136, 14, easeInCubic);
  const winIn = ramp(frame, 2, 28, easeOutQuint);
  const push = ramp(frame, 30, 120, easeInOutSine);
  const highlight = ramp(frame, 54, 20, easeOutCubic) * (1 - ramp(frame, 126, 10, easeInCubic));
  const barP = ramp(frame, 60, 42, easeOutCubic);
  const bigIn = ramp(frame, 46, 34, easeOutQuint);

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="light" folio="04 / 06" footerLeft="Revenue" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 8}px)`}}>
        {/* Left column */}
        <div style={{position: 'absolute', left: 96, top: 160, width: 620}}>
          <Eyebrow tone="light" label="Revenue" opacity={ramp(frame, 4, 20, easeOutCubic)} />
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
              Cash collected,
            </Rise>
            <Rise progress={ramp(frame, 20, 36, easeOutQuint)} travel={68}>
              clearly in view.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 36, 30, easeOutCubic)} travel={14} style={{marginTop: 18}}>
            <div
              style={{
                fontSize: 21,
                fontWeight: 500,
                lineHeight: 1.5,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 520,
              }}
            >
              Collected against billed, with overdue accounts and next follow-ups in one view.
            </div>
          </FadeUp>

          <div style={{marginTop: 30, opacity: clamp(bigIn * 1.2), transform: `translateY(${(1 - bigIn) * 16}px)`}}>
            <div style={{fontSize: 17, fontWeight: 500, color: t.muted}}>Collected, year to date</div>
            <div
              style={{
                marginTop: 6,
                fontSize: 76,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: '-0.038em',
                color: COLORS.ink,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              $101,800
            </div>
          </div>

          <FadeUp progress={ramp(frame, 60, 28, easeOutCubic)} travel={12} style={{display: 'flex', marginTop: 18}}>
            <div style={{paddingRight: 32, marginRight: 32, borderRight: `1px solid ${COLORS.line}`}}>
              <div style={{fontSize: 15, fontWeight: 500, color: t.muted}}>Outstanding</div>
              <div style={{marginTop: 5, fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', color: COLORS.ink, fontVariantNumeric: 'tabular-nums'}}>
                $24,700
              </div>
            </div>
            <div>
              <div style={{fontSize: 15, fontWeight: 500, color: t.muted}}>Overdue</div>
              <div style={{marginTop: 5, fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', color: COLORS.rust, fontVariantNumeric: 'tabular-nums'}}>
                $12,700
              </div>
            </div>
          </FadeUp>

          <FadeUp progress={ramp(frame, 78, 28, easeOutCubic)} travel={12} style={{marginTop: 32, width: 480}}>
            <div style={{fontSize: 18, fontWeight: 500, color: COLORS.ink, letterSpacing: '-0.008em'}}>
              <span style={{fontWeight: 600}}>51%</span> of outstanding money is late
            </div>
            <div style={{marginTop: 11, width: 480, height: 6, background: COLORS.lineSoft, borderRadius: 1, overflow: 'hidden'}}>
              <div
                style={{
                  width: '51%',
                  height: 6,
                  background: COLORS.rust,
                  transform: `scaleX(${barP})`,
                  transformOrigin: '0 50%',
                }}
              />
            </div>
            <div style={{marginTop: 10, fontSize: 15, fontWeight: 500, color: t.muted}}>
              $12,700 past due · 6 open invoices
            </div>
          </FadeUp>
        </div>

        {/* Right: genuine Revenue screen crop */}
        <UiCrop
          src="captures/revenue-top.png"
          crop={{x: 392, y: 104, w: 1376, h: 700}}
          x={760}
          y={300}
          width={1020}
          opacity={clamp(winIn * 1.3)}
          transform={`translateY(${(1 - winIn) * 24}px) scale(${0.985 + 0.015 * winIn + 0.008 * push})`}
          radius={9}
        >
          <HighlightBox
            x={392}
            y={239}
            w={1376}
            h={144}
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
