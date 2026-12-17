import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, MONO, TONES} from '../film/theme';
import {
  clamp,
  easeInCubic,
  easeInOutCubic,
  easeInOutQuint,
  easeOutCubic,
  easeOutQuint,
  lerp,
  ramp,
} from '../film/anim';
import {PageChrome} from '../components/Chrome';
import {FadeUp, Rise} from '../components/Type';

const CARD_W = 316;
const CARD_H = 180;

type CardDef = {
  kind: string;
  refCode: string;
  title: string;
  value: string;
  sub: string;
};

const CARDS: CardDef[] = [
  {kind: 'Invoice', refCode: 'AF-2204', title: 'Atlas Freight', value: '$1,870.00', sub: '22 hours billed'},
  {kind: 'Spreadsheet', refCode: 'v7 FINAL(2)', title: 'Q4 payables', value: '$1,870.00', sub: 'Marked "check?" by hand'},
  {kind: 'Receipt', refCode: 'Fig & Frame', title: 'Production lens', value: '$2,400.00', sub: 'Paid · Dec 9'},
  {kind: 'Purchase order', refCode: 'PO-ATL-115', title: 'Atlas Freight', value: '$1,275.00', sub: '15 hours approved'},
  {kind: 'Work record', refCode: 'WR-338', title: 'Courier services', value: '15 h', sub: 'Approved · Nov 18'},
  {kind: 'Card activity', refCode: 'Dec 2026', title: 'Solace Coffee', value: '+$5,200.00', sub: 'Not reconciled'},
];

// Two staggered columns: separate systems that never quite line up.
const POSITIONS = [
  {x: 952, y: 178},
  {x: 1396, y: 250},
  {x: 952, y: 402},
  {x: 1396, y: 474},
  {x: 952, y: 626},
  {x: 1396, y: 698},
];

// Dashed connector stubs that stop short of each other.
const STUBS: Array<[number, number, number, number]> = [
  [1276, 268, 1322, 268],
  [1396, 340, 1352, 340],
  [1276, 492, 1316, 492],
  [1396, 564, 1354, 564],
  [1276, 716, 1320, 716],
  [1396, 788, 1356, 788],
];

const ROWS = [
  {label: 'Disconnected records', title: 'Invoices, bills and receipts live in separate tools.'},
  {label: 'Manual work', title: 'Approvals sit in email. Matching happens by hand.'},
  {label: 'No single view', title: 'The real position waits in a spreadsheet.'},
];
const ROW_STARTS = [84, 176, 268];

const FragmentCard: React.FC<{card: CardDef}> = ({card}) => (
  <div
    style={{
      width: CARD_W,
      height: CARD_H,
      background: COLORS.charcoal,
      border: '1px solid rgba(248,248,245,0.15)',
      borderRadius: 6,
      padding: '20px 24px',
      boxSizing: 'border-box',
      position: 'relative',
      overflow: 'hidden',
    }}
  >
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
      <span style={{fontSize: 13, fontWeight: 600, letterSpacing: '0.05em', color: 'rgba(248,248,245,0.56)'}}>
        {card.kind}
      </span>
      <span style={{fontFamily: MONO, fontSize: 12.5, fontWeight: 500, color: 'rgba(248,248,245,0.42)'}}>
        {card.refCode}
      </span>
    </div>
    <div
      style={{
        marginTop: 20,
        fontSize: 33,
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: '-0.022em',
        color: COLORS.onDark,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {card.value}
    </div>
    <div style={{marginTop: 12, fontSize: 17, fontWeight: 500, lineHeight: 1.25, color: '#C6CCC8'}}>
      {card.title}
    </div>
    <div style={{marginTop: 4, fontSize: 14, fontWeight: 500, lineHeight: 1.3, color: 'rgba(248,248,245,0.5)'}}>
      {card.sub}
    </div>
  </div>
);

/**
 * Charcoal contrast chapter. Six real record fragments sit apart on an
 * uneven grid. Copy names the problem; at the end the headline turns to
 * "Your data shouldn't be." and the fragments gather into one green rule —
 * the hand-off into MONARCH.
 */
export const ProblemScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t = TONES.dark;

  const gather = ramp(frame, 446, 82, easeInOutQuint);
  const stubsIn = ramp(frame, 26, 30, easeOutCubic);
  const stubsOut = 1 - clamp(gather * 1.6);
  const ruleP = ramp(frame, 492, 44, easeOutCubic);
  const wipe = ramp(frame, 546, 24, easeInOutCubic);

  const headAOut = ramp(frame, 424, 24, easeInCubic);
  const rowsOut = ramp(frame, 420, 24, easeInCubic);
  const headBIn1 = ramp(frame, 456, 40, easeOutQuint);
  const headBIn2 = ramp(frame, 478, 40, easeOutQuint);
  const ruleB = ramp(frame, 488, 30, easeOutCubic);
  const supportB = ramp(frame, 500, 34, easeOutCubic);

  return (
    <AbsoluteFill style={{background: COLORS.ink, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome
        tone="dark"
        folio="02 / 06"
        footerLeft={frame < 440 ? 'The problem' : 'The shift'}
        footerRight={frame < 440 ? 'Six sources. No shared view.' : 'One connected record.'}
        opacity={ramp(frame, 0, 18, easeOutCubic)}
      />

      {/* Left column: headline + three symptoms */}
      <div style={{position: 'absolute', left: 96, top: 196, width: 780}}>
        {headAOut < 1 ? (
          <div style={{opacity: 1 - headAOut, transform: `translateY(${-headAOut * 24}px)`}}>
            <div
              style={{
                fontSize: 84,
                fontWeight: 600,
                lineHeight: 1.045,
                letterSpacing: '-0.038em',
                color: t.text,
                whiteSpace: 'nowrap',
              }}
            >
              <Rise progress={ramp(frame, 18, 42, easeOutQuint)} travel={82}>
                Your finances
              </Rise>
              <Rise progress={ramp(frame, 40, 42, easeOutQuint)} travel={82}>
                are fragmented.
              </Rise>
            </div>
          </div>
        ) : null}

        {frame < 446 ? (
          <div style={{position: 'absolute', left: 0, top: 266, width: 720, opacity: 1 - rowsOut}}>
            {ROWS.map((row, i) => {
              const p = ramp(frame, ROW_STARTS[i], 32, easeOutCubic);
              return (
                <FadeUp
                  key={row.label}
                  progress={p}
                  travel={14}
                  style={{
                    borderTop: `1px solid ${COLORS.lineDark}`,
                    padding: '19px 0 21px',
                  }}
                >
                  <div style={{fontSize: 16, fontWeight: 500, letterSpacing: '-0.005em', color: t.dim}}>
                    {row.label}
                  </div>
                  <div
                    style={{
                      marginTop: 7,
                      fontSize: 27,
                      fontWeight: 500,
                      lineHeight: 1.28,
                      letterSpacing: '-0.015em',
                      color: '#E8EAE7',
                      maxWidth: 640,
                    }}
                  >
                    {row.title}
                  </div>
                </FadeUp>
              );
            })}
          </div>
        ) : null}

        {frame >= 448 ? (
          <div style={{position: 'absolute', left: 0, top: 0}}>
            <div
              style={{
                fontSize: 84,
                fontWeight: 600,
                lineHeight: 1.045,
                letterSpacing: '-0.038em',
                color: t.text,
                whiteSpace: 'nowrap',
              }}
            >
              <Rise progress={headBIn1} travel={82}>
                Your data
              </Rise>
              <Rise progress={headBIn2} travel={82}>
                shouldn&rsquo;t be.
              </Rise>
            </div>
            <div style={{marginTop: 34, transform: `scaleX(${ruleB})`, transformOrigin: '0 50%', width: 84, height: 3, background: COLORS.mint}} />
            <div style={{marginTop: 24, opacity: clamp(supportB), transform: `translateY(${(1 - supportB) * 14}px)`}}>
              <div style={{fontSize: 26, fontWeight: 500, lineHeight: 1.4, letterSpacing: '-0.012em', color: t.muted, maxWidth: 560}}>
                One connected record of what happened.
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Right: broken connector stubs */}
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, opacity: stubsIn * stubsOut, pointerEvents: 'none'}}>
        {STUBS.map(([x1, y1, x2, y2], i) => (
          <g key={i}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="rgba(248,248,245,0.24)"
              strokeWidth={1.5}
              strokeDasharray="2 6"
              strokeLinecap="round"
            />
            <rect x={x2 - 2} y={y2 - 2} width={4} height={4} fill="rgba(248,248,245,0.36)" />
          </g>
        ))}
      </svg>

      {/* Single unified rule that the fragments resolve into */}
      {ruleP > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 1030,
            top: 520,
            width: 604,
            height: 2,
            background: COLORS.mint,
            transform: `scaleX(${ruleP})`,
            transformOrigin: '50% 50%',
            opacity: 0.95,
          }}
        />
      ) : null}

      {/* Record fragments */}
      {CARDS.map((card, i) => {
        const pos = POSITIONS[i];
        const enter = ramp(frame, 10 + i * 9, 34, easeOutCubic);
        if (enter <= 0) return null;
        const dx = Math.sin((frame + i * 31) * 0.014) * 3;
        const dy = Math.cos((frame + i * 19) * 0.011) * 2.5;
        const targetX = 1332 - (pos.x + CARD_W / 2);
        const targetY = 520 - (pos.y + CARD_H / 2);
        const tx = lerp(dx, dx + targetX, gather);
        const ty = lerp(dy, dy + targetY, gather);
        const scale = lerp(1, 0.58, gather);
        const opacity = clamp(enter * 1.4) * (1 - clamp((gather - 0.5) / 0.5));
        return (
          <div
            key={card.kind}
            style={{
              position: 'absolute',
              left: pos.x,
              top: pos.y,
              width: CARD_W,
              height: CARD_H,
              transformOrigin: '50% 50%',
              transform: `translate(${(1 - enter) * 10 + tx}px, ${(1 - enter) * 22 + ty}px) scale(${scale})`,
              opacity,
              zIndex: 5 + i,
            }}
          >
            <FragmentCard card={card} />
          </div>
        );
      })}

      {/* Clean paper sheet wiping up into the next scene */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: (1 - wipe) * 1080,
          width: 1920,
          height: 1080,
          background: COLORS.paper,
          zIndex: 30,
        }}
      >
        <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 3, background: COLORS.forest}} />
      </div>
    </AbsoluteFill>
  );
};
