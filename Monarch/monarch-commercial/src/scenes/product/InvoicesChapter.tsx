import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeInOutCubic, easeInOutSine, easeOutCubic, easeOutQuint, lerp, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {Cursor, HighlightBox, UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const STATS = [
  {label: 'Customer invoices', value: '$126,500'},
  {label: 'Vendor bills', value: '$13,497'},
  {label: 'Outstanding', value: '$36,699'},
  {label: 'Records in view', value: '36'},
];

const WIN = {x: 96, y: 288, w: 1000, crop: {x: 392, y: 470, w: 1376, h: 560}};

/** 04.2 · Invoice management on deep charcoal. Window left, editorial copy right. */
export const InvoicesChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.dark;

  const out = ramp(frame, 196, 14, easeInCubic);
  const winIn = ramp(frame, 0, 28, easeOutQuint);
  const push = ramp(frame, 36, 160, easeInOutSine);
  const scale = WIN.w / WIN.crop.w;

  const highlight = ramp(frame, 66, 22, easeOutCubic) * (1 - ramp(frame, 184, 12, easeInCubic));
  const cursorT = ramp(frame, 70, 44, easeInOutCubic);
  const curX = lerp(1112, WIN.x + (1378 - WIN.crop.x) * scale, cursorT);
  const curY = lerp(788, WIN.y + (839 - WIN.crop.y) * scale, cursorT);
  const click = frame >= 114 && frame <= 134 ? (frame - 114) / 20 : 0;
  const cursorOp = ramp(frame, 64, 10, easeOutCubic) * (1 - ramp(frame, 186, 12, easeInCubic));

  return (
    <AbsoluteFill style={{background: COLORS.charcoal, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="dark" folio="04 / 06" footerLeft="Invoices" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 10}px)`}}>
        {/* Left: genuine invoice table crop */}
        <UiCrop
          src="captures/invoices-top.png"
          crop={WIN.crop}
          x={WIN.x}
          y={WIN.y}
          width={WIN.w}
          tone="dark"
          opacity={clamp(winIn * 1.3)}
          transform={`translateY(${(1 - winIn) * 24}px) scale(${0.985 + 0.015 * winIn + 0.008 * push})`}
          radius={9}
        >
          <HighlightBox
            x={397}
            y={809}
            w={1366}
            h={63}
            opacity={highlight}
            color={COLORS.forest}
            fill="rgba(35,107,80,0.09)"
            lineWidth={3}
            radius={4}
            inset={2}
          />
        </UiCrop>

        <Cursor x={curX} y={curY} opacity={cursorOp} click={click} />

        {/* Right: editorial copy + real KPI figures */}
        <div style={{position: 'absolute', left: 1168, top: 166, width: 656}}>
          <Eyebrow tone="dark" label="Invoices" opacity={ramp(frame, 6, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 18,
              fontSize: 64,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: '-0.036em',
              color: COLORS.onDark,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 10, 38, easeOutQuint)} travel={72}>
              Every invoice.
            </Rise>
            <Rise progress={ramp(frame, 24, 38, easeOutQuint)} travel={72}>
              Every balance.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 42, 32, easeOutCubic)} travel={14} style={{marginTop: 24}}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 500,
                lineHeight: 1.48,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 590,
              }}
            >
              Customer invoices and vendor bills, with payments, due dates and open findings attached.
            </div>
          </FadeUp>

          <div style={{marginTop: 40, width: 600}}>
            {STATS.map((stat, i) => {
              const p = ramp(frame, 56 + i * 9, 28, easeOutCubic);
              return (
                <FadeUp key={stat.label} progress={p} travel={12}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      borderTop: `1px solid ${COLORS.lineDark}`,
                      padding: '14px 0 15px',
                    }}
                  >
                    <span style={{fontSize: 18, fontWeight: 500, color: t.muted, letterSpacing: '-0.006em'}}>
                      {stat.label}
                    </span>
                    <span
                      style={{
                        fontSize: 28,
                        fontWeight: 600,
                        letterSpacing: '-0.022em',
                        fontVariantNumeric: 'tabular-nums',
                        color: COLORS.onDark,
                      }}
                    >
                      {stat.value}
                    </span>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
