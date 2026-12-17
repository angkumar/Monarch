import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, MONO, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeInOutCubic, easeInOutSine, easeOutCubic, easeOutQuint, lerp, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {Cursor, HighlightBox, UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const LIST_WIN = {x: 660, y: 300, w: 1100, crop: {x: 392, y: 535, w: 1376, h: 470}};
const DRAWER_WIN = {x: 950, y: 232, w: 760, crop: {x: 1246, y: 24, w: 668, h: 563}};

const COMPARE = [
  {label: 'Approved', detail: '15 hours × $85.00', value: '$1,275.00', bad: false},
  {label: 'Billed', detail: '22 hours × $85.00', value: '$1,870.00', bad: false},
  {label: 'Variance', detail: '7 hours above approved work', value: '+$595.00', bad: true},
];

/**
 * 04.3 · Invoice-to-work reconciliation — the hero product chapter.
 * Phase A: the real findings queue and a realistic cursor opening AF-2204,
 * paired with an editorial comparison of approved vs billed.
 * Phase B: the genuine evidence drawer close-up with the +$595 variance boxed.
 */
export const ReconciliationChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.light;

  const out = ramp(frame, 288, 12, easeInCubic);

  // Phase A
  const winIn = ramp(frame, 0, 26, easeOutQuint);
  const push = ramp(frame, 30, 120, easeInOutSine);
  const scaleA = LIST_WIN.w / LIST_WIN.crop.w;
  const outA = ramp(frame, 118, 14, easeInCubic);
  const cursorT = ramp(frame, 70, 42, easeInOutCubic);
  const curX = lerp(1488, LIST_WIN.x + (1728 - LIST_WIN.crop.x) * scaleA, cursorT);
  const curY = lerp(800, LIST_WIN.y + (798 - LIST_WIN.crop.y) * scaleA, cursorT);
  const click = frame >= 112 && frame <= 132 ? (frame - 112) / 20 : 0;
  const cursorOp = ramp(frame, 64, 10, easeOutCubic) * (1 - ramp(frame, 114, 8, easeInCubic));
  const listHighlight = ramp(frame, 62, 20, easeOutCubic) * (1 - outA);

  // Phase B
  const inB = ramp(frame, 126, 28, easeOutQuint);
  const drawerHighlight = ramp(frame, 164, 22, easeOutCubic) * (1 - ramp(frame, 282, 12, easeInCubic));

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="light" folio="04 / 06" footerLeft="Reconciliation" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 8}px)`}}>
        {/* Persistent left headline and support */}
        <div style={{position: 'absolute', left: 96, top: 160, width: 600}}>
          <Eyebrow tone="light" label="Reconciliation" opacity={ramp(frame, 4, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 16,
              fontSize: 60,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: '-0.036em',
              color: COLORS.ink,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 8, 36, easeOutQuint)} travel={70}>
              Every bill, checked
            </Rise>
            <Rise progress={ramp(frame, 20, 36, easeOutQuint)} travel={70}>
              against the work
            </Rise>
            <Rise progress={ramp(frame, 32, 36, easeOutQuint)} travel={70}>
              behind it.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 46, 30, easeOutCubic)} travel={14} style={{marginTop: 18}}>
            <div
              style={{
                fontSize: 21.5,
                fontWeight: 500,
                lineHeight: 1.5,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 500,
              }}
            >
              Purchase orders, contracts and approved work records, compared line by line.
            </div>
          </FadeUp>
        </div>

        {/* Phase A: approved vs billed ledger rows */}
        {outA < 1 ? (
          <div
            style={{
              position: 'absolute',
              left: 96,
              top: 516,
              width: 540,
              opacity: 1 - outA,
              transform: `translateY(${-outA * 10}px)`,
            }}
          >
            {COMPARE.map((row, i) => {
              const p = ramp(frame, i === 2 ? 86 : 52 + i * 10, 30, easeOutCubic);
              return (
                <FadeUp key={row.label} progress={p} travel={12}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: `1px solid ${COLORS.line}`,
                      padding: '12px 0',
                    }}
                  >
                    <div>
                      <div style={{fontSize: 19, fontWeight: 600, letterSpacing: '-0.012em', color: COLORS.ink}}>
                        {row.label}
                      </div>
                      <div style={{marginTop: 3, fontSize: 14.5, fontWeight: 500, color: t.muted}}>
                        {row.detail}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: row.bad ? 28 : 25,
                        fontWeight: 600,
                        letterSpacing: '-0.022em',
                        fontVariantNumeric: 'tabular-nums',
                        color: row.bad ? COLORS.rust : COLORS.ink,
                      }}
                    >
                      {row.value}
                    </div>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        ) : null}

        {/* Phase B: finding summary in editorial type */}
        {frame >= 124 ? (
          <div
            style={{
              position: 'absolute',
              left: 96,
              top: 512,
              width: 560,
              opacity: clamp(inB * 1.15),
              transform: `translateY(${(1 - inB) * 16}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontSize: 15, fontWeight: 600, color: COLORS.rust, letterSpacing: '-0.004em'}}>
                Confirmed variance
              </span>
              <span style={{fontFamily: MONO, fontSize: 13.5, fontWeight: 500, color: t.dim}}>
                AF-2204 · Atlas Freight
              </span>
            </div>
            <div
              style={{
                marginTop: 12,
                fontSize: 26,
                fontWeight: 600,
                lineHeight: 1.28,
                letterSpacing: '-0.02em',
                color: COLORS.ink,
                maxWidth: 520,
              }}
            >
              Billed quantity is 7 above the approved amount
            </div>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 16}}>
              <span
                style={{
                  fontSize: 68,
                  fontWeight: 600,
                  lineHeight: 1,
                  letterSpacing: '-0.032em',
                  color: COLORS.rust,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                +$595.00
              </span>
              <span style={{fontSize: 18, fontWeight: 500, color: t.muted}}>variance</span>
            </div>
            <div style={{marginTop: 14, fontSize: 17, fontWeight: 500, color: t.muted, letterSpacing: '-0.005em'}}>
              Expected $1,275.00 · Billed $1,870.00 · Compared with PO-ATL-115
            </div>
          </div>
        ) : null}

        {/* Phase A window: findings queue */}
        {outA < 1 ? (
          <div style={{position: 'absolute', inset: 0, opacity: 1 - outA, transform: `translateX(${-outA * 16}px)`}}>
            <UiCrop
              src="captures/audit-top.png"
              crop={LIST_WIN.crop}
              x={LIST_WIN.x}
              y={LIST_WIN.y}
              width={LIST_WIN.w}
              opacity={clamp(winIn * 1.3)}
              transform={`translateY(${(1 - winIn) * 22}px) scale(${0.984 + 0.016 * winIn + 0.008 * push})`}
              radius={9}
            >
              <HighlightBox
                x={398}
                y={772}
                w={1364}
                h={100}
                opacity={listHighlight}
                color={COLORS.forest}
                fill="rgba(35,107,80,0.07)"
                lineWidth={3}
                radius={4}
                inset={2}
              />
            </UiCrop>
            <Cursor x={curX} y={curY} opacity={cursorOp} click={click} />
          </div>
        ) : null}

        {/* Phase B window: genuine evidence drawer close-up */}
        {frame >= 126 ? (
          <UiCrop
            src="captures/audit-finding-af2204.png"
            crop={DRAWER_WIN.crop}
            x={DRAWER_WIN.x}
            y={DRAWER_WIN.y}
            width={DRAWER_WIN.w}
            opacity={clamp(inB * 1.25)}
            transform={`translateX(${(1 - inB) * 48}px)`}
            radius={9}
          >
            <HighlightBox
              x={1688}
              y={163}
              w={207}
              h={101}
              opacity={drawerHighlight}
              color={COLORS.rust}
              fill="rgba(162,58,46,0.05)"
              lineWidth={3}
              radius={4}
              inset={1}
            />
          </UiCrop>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
