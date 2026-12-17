import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, MONO, TONES} from '../../film/theme';
import {clamp, easeInCubic, easeOutCubic, easeOutQuint, ramp} from '../../film/anim';
import {PageChrome} from '../../components/Chrome';
import {FadeUp, Rise} from '../../components/Type';
import {UiCrop} from '../../components/Ui';
import {Eyebrow} from './parts';

const FINDINGS = [
  {id: 'MP-4482', title: 'Duplicate invoice', amount: '$1,240.00'},
  {id: 'AF-2204', title: 'Billed quantity 7 above the approved amount', amount: '$595.00'},
  {id: 'FF-88', title: 'Invoice totals do not reconcile', amount: '$100.00'},
  {id: 'BH-1026', title: 'Unit price $150.00 above the agreed rate', amount: '$150.00'},
];

const KPI_CROP = {x: 392, y: 239, w: 1376, h: 201};

/**
 * 04.4 · Discrepancy detection on near-black. Four real confirmed variances
 * from the audit queue, each tied to its source record; they sum exactly to
 * the $2,085 value under review in the genuine KPI strip above.
 */
export const FindingsChapter: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.dark;

  const out = ramp(frame, 166, 14, easeInCubic);
  const kpiIn = ramp(frame, 4, 24, easeOutQuint);
  const totalIn = ramp(frame, 116, 26, easeOutQuint);
  const countP = ramp(frame, 54, 44, easeOutCubic);
  const countValue = Math.round(2085 * countP);

  return (
    <AbsoluteFill style={{background: COLORS.ink, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome tone="dark" folio="04 / 06" footerLeft="Discrepancy detection" footerRight="Northline Studio demo workspace" />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-out * 8}px)`}}>
        {/* Left: headline, support, value under review */}
        <div style={{position: 'absolute', left: 96, top: 166, width: 760}}>
          <Eyebrow tone="dark" label="Discrepancy detection" opacity={ramp(frame, 4, 20, easeOutCubic)} />
          <div
            style={{
              marginTop: 16,
              fontSize: 64,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: '-0.036em',
              color: COLORS.onDark,
              whiteSpace: 'nowrap',
            }}
          >
            <Rise progress={ramp(frame, 8, 36, easeOutQuint)} travel={72}>
              Find the
            </Rise>
            <Rise progress={ramp(frame, 20, 36, easeOutQuint)} travel={72}>
              discrepancies.
            </Rise>
          </div>
          <FadeUp progress={ramp(frame, 38, 30, easeOutCubic)} travel={14} style={{marginTop: 22}}>
            <div
              style={{
                fontSize: 21.5,
                fontWeight: 500,
                lineHeight: 1.5,
                letterSpacing: '-0.008em',
                color: t.muted,
                maxWidth: 520,
              }}
            >
              Eight open findings, each tied to the records behind it.
            </div>
          </FadeUp>

          <FadeUp progress={ramp(frame, 48, 30, easeOutCubic)} travel={14} style={{marginTop: 50}}>
            <div style={{fontSize: 17, fontWeight: 500, color: t.muted, letterSpacing: '-0.004em'}}>
              Value under review
            </div>
            <div
              style={{
                marginTop: 10,
                fontSize: 84,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: '-0.038em',
                color: COLORS.onDark,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ${countValue.toLocaleString('en-US')}
            </div>
            <div style={{marginTop: 16, fontSize: 18, fontWeight: 500, color: t.muted}}>
              8 open findings · 3 high severity
            </div>
          </FadeUp>
        </div>

        {/* Right: genuine KPI strip crop */}
        <UiCrop
          src="captures/audit-top.png"
          crop={KPI_CROP}
          x={976}
          y={172}
          width={800}
          tone="dark"
          opacity={clamp(kpiIn * 1.3)}
          transform={`translateY(${(1 - kpiIn) * 20}px)`}
          radius={8}
        />

        {/* Right: editorial ledger of real confirmed variances */}
        <div style={{position: 'absolute', left: 976, top: 348, width: 800}}>
          {FINDINGS.map((item, i) => {
            const p = ramp(frame, 30 + i * 16, 28, easeOutCubic);
            return (
              <FadeUp key={item.id} progress={p} travel={14}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '112px 1fr auto',
                    alignItems: 'baseline',
                    columnGap: 16,
                    borderTop: `1px solid ${COLORS.lineDark}`,
                    padding: '19px 0 20px',
                  }}
                >
                  <span style={{fontFamily: MONO, fontSize: 14.5, fontWeight: 500, color: t.dim}}>{item.id}</span>
                  <span style={{fontSize: 21, fontWeight: 500, lineHeight: 1.3, letterSpacing: '-0.012em', color: '#E8EAE7'}}>
                    {item.title}
                  </span>
                  <span
                    style={{
                      fontSize: 24,
                      fontWeight: 600,
                      letterSpacing: '-0.02em',
                      fontVariantNumeric: 'tabular-nums',
                      color: COLORS.rustLight,
                    }}
                  >
                    {item.amount}
                  </span>
                </div>
              </FadeUp>
            );
          })}

          <FadeUp
            progress={totalIn}
            travel={12}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              borderTop: `1px solid ${t.lineStrong}`,
              paddingTop: 18,
              marginTop: 2,
            }}
          >
            <span style={{display: 'flex', alignItems: 'center', gap: 11}}>
              <span style={{width: 8, height: 8, background: COLORS.mint, display: 'inline-block'}} />
              <span style={{fontSize: 18, fontWeight: 500, color: t.muted}}>Total confirmed variances</span>
            </span>
            <span
              style={{
                fontSize: 30,
                fontWeight: 600,
                letterSpacing: '-0.024em',
                fontVariantNumeric: 'tabular-nums',
                color: COLORS.onDark,
              }}
            >
              $2,085.00
            </span>
          </FadeUp>
        </div>
      </div>
    </AbsoluteFill>
  );
};
