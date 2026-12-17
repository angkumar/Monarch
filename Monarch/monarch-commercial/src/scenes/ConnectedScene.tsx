import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {COLORS, FONT, TONES} from '../film/theme';
import {
  clamp,
  easeInCubic,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  easeOutQuint,
  envelope,
  ramp,
} from '../film/anim';
import {PageChrome} from '../components/Chrome';
import {CrownMark, Wordmark} from '../components/Brand';
import {FadeUp} from '../components/Type';
import {Eyebrow} from './product/parts';

const BLOCKS = [
  {
    l1: 'Less manual',
    l2: 'work.',
    support: 'Every vendor bill is compared with the purchase order, contract and approved work behind it.',
    start: 18,
    out: 148,
  },
  {
    l1: 'More financial',
    l2: 'clarity.',
    support: 'Invoices, expenses, revenue and inventory share one operating view.',
    start: 162,
    out: 292,
  },
  {
    l1: 'Better business',
    l2: 'decisions.',
    support: 'The difference, the evidence and the source behind every number.',
    start: 306,
    out: 428,
  },
];

const TILES = [
  {title: 'Invoices', metric: '36 on record', side: 'left', row: 0},
  {title: 'Reconciliation', metric: '8 open findings', side: 'left', row: 1},
  {title: 'Expenses', metric: '$44,499 recorded', side: 'left', row: 2},
  {title: 'Revenue', metric: '$101,800 collected', side: 'right', row: 0},
  {title: 'Finance assistant', metric: 'Answers with sources', side: 'right', row: 1},
  {title: 'Inventory', metric: '5 active items', side: 'right', row: 2},
] as const;

const TILE_W = 244;
const TILE_H = 112;
const LEFT_X = 792;
const RIGHT_X = 1500;
const YS = [186, 386, 586];
const HUB = {x: 1128, y: 446, w: 296, h: 152, cx: 1276, cy: 522};

const tilePos = (side: 'left' | 'right', row: number) => ({
  x: side === 'left' ? LEFT_X : RIGHT_X,
  y: YS[row],
});

const connectorPath = (side: 'left' | 'right', row: number) => {
  const cy = YS[row] + TILE_H / 2;
  if (side === 'left') {
    const edge = LEFT_X + TILE_W;
    return `M ${edge} ${cy} H 1082 V ${HUB.cy} H ${HUB.x}`;
  }
  const edge = RIGHT_X;
  return `M ${edge} ${cy} H 1462 V ${HUB.cy} H ${HUB.x + HUB.w}`;
};

const Statement: React.FC<{frame: number; block: (typeof BLOCKS)[number]}> = ({frame, block}) => {
  if (frame < block.start || frame > block.out + 26) return null;
  const l1 = ramp(frame, block.start, 38, easeOutQuint);
  const l2 = ramp(frame, block.start + 8, 38, easeOutQuint);
  const sup = ramp(frame, block.start + 22, 32, easeOutCubic);
  const out = ramp(frame, block.out, 24, easeInCubic);
  return (
    <div style={{position: 'absolute', opacity: 1 - out, transform: `translateY(${-out * 22}px)`}}>
      <div
        style={{
          fontSize: 64,
          fontWeight: 600,
          lineHeight: 1.06,
          letterSpacing: '-0.036em',
          color: COLORS.ink,
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{display: 'block', overflow: 'hidden', paddingBottom: '0.1em', marginBottom: '-0.08em'}}>
          <span style={{display: 'block', transform: `translateY(${(1 - l1) * 72}px)`}}>{block.l1}</span>
        </span>
        <span style={{display: 'block', overflow: 'hidden', paddingBottom: '0.1em', marginBottom: '-0.08em'}}>
          <span style={{display: 'block', transform: `translateY(${(1 - l2) * 72}px)`}}>{block.l2}</span>
        </span>
      </div>
      <div
        style={{
          marginTop: 26,
          maxWidth: 540,
          fontSize: 23,
          fontWeight: 500,
          lineHeight: 1.5,
          letterSpacing: '-0.01em',
          color: TONES.light.muted,
          opacity: clamp(sup),
          transform: `translateY(${(1 - sup) * 14}px)`,
        }}
      >
        {block.support}
      </div>
    </div>
  );
};

/**
 * Act 5 · The connected operating picture. Three short editorial statements
 * drive an orthogonal ledger schematic built from real workspace figures.
 * No circles, no glow: just a clean bus of records into the MONARCH hub.
 */
export const ConnectedScene: React.FC = () => {
  const frame = useCurrentFrame();

  const vizIn = ramp(frame, 4, 26, easeOutCubic);
  const w1 = envelope(frame, 22, 22, 148, 18, easeOutCubic, easeInCubic);
  const w2 = envelope(frame, 166, 22, 292, 18, easeOutCubic, easeInCubic);
  const w3 = envelope(frame, 310, 22, 428, 18, easeOutCubic, easeInCubic);

  const weightFor = (i: number) =>
    Math.max(i === 1 ? w1 : 0, [0, 2, 3, 5].includes(i) ? w2 : 0, w3);

  const hubIn = ramp(frame, 32, 26, easeOutQuint);
  const hubCrown = ramp(frame, 40, 40, easeOutCubic);
  const wipe = ramp(frame, 424, 26, easeInOutCubic);

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      <PageChrome
        tone="light"
        folio="05 / 06"
        footerLeft="The connected operating picture"
        footerRight="Figures from the Northline Studio demo workspace · Dec 16, 2026"
        grid
      />

      <div style={{position: 'absolute', inset: 0, opacity: 1 - ramp(frame, 420, 18, easeInCubic)}}>
        {/* Left: chapter eyebrow + three statements */}
        <div style={{position: 'absolute', left: 96, top: 168, width: 660}}>
          <Eyebrow tone="light" label="The connected operating picture" opacity={ramp(frame, 6, 20, easeOutCubic)} />
        </div>
        <div style={{position: 'absolute', left: 96, top: 238, width: 660, height: 480}}>
          {BLOCKS.map((block) => (
            <Statement key={block.l1} frame={frame} block={block} />
          ))}
        </div>

        {/* Section progress ticks */}
        <div style={{position: 'absolute', left: 96, top: 884, display: 'flex', gap: 10, alignItems: 'center', opacity: vizIn}}>
          {BLOCKS.map((block, i) => {
            const active = Math.max(i === 0 ? w1 : 0, i === 1 ? w2 : 0, i === 2 ? w3 : 0);
            return (
              <div
                key={block.l1}
                style={{
                  width: 46,
                  height: 3,
                  background: COLORS.forest,
                  opacity: 0.18 + active * 0.82,
                  transform: `scaleX(${0.72 + active * 0.28})`,
                  transformOrigin: '0 50%',
                }}
              />
            );
          })}
          <span style={{marginLeft: 12, fontSize: 17, fontWeight: 500, color: TONES.light.muted}}>
            One connected record
          </span>
        </div>

        {/* Right: ledger schematic */}
        <div style={{position: 'absolute', inset: 0, opacity: vizIn}}>
          <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
            {TILES.map((tile, i) => {
              const d = connectorPath(tile.side, tile.row);
              const draw = ramp(frame, 20 + i * 7, 54, easeInOutCubic);
              const weight = weightFor(i);
              return (
                <g key={tile.title}>
                  <path
                    d={d}
                    fill="none"
                    stroke={COLORS.stone}
                    strokeOpacity={0.55}
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray={1}
                    strokeDashoffset={1 - draw}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={COLORS.forest}
                    strokeWidth={2.4}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray={1}
                    strokeDashoffset={1 - draw}
                    opacity={weight * 0.95}
                  />
                </g>
              );
            })}
          </svg>

          {/* Source tiles */}
          {TILES.map((tile, i) => {
            const pos = tilePos(tile.side, tile.row);
            const enter = ramp(frame, 8 + i * 6, 30, easeOutQuint);
            const weight = weightFor(i);
            return (
              <div
                key={tile.title}
                style={{
                  position: 'absolute',
                  left: pos.x,
                  top: pos.y,
                  width: TILE_W,
                  height: TILE_H,
                  background: COLORS.surface,
                  border: `1px solid ${COLORS.line}`,
                  borderRadius: 6,
                  padding: '20px 20px',
                  boxSizing: 'border-box',
                  opacity: clamp(enter * 1.25),
                  transform: `translateY(${(1 - enter) * 16}px)`,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span style={{fontSize: 19, fontWeight: 600, letterSpacing: '-0.014em', color: COLORS.ink}}>
                    {tile.title}
                  </span>
                  <span style={{width: 8, height: 8, background: COLORS.forest, display: 'inline-block', opacity: weight}} />
                </div>
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 18,
                    fontWeight: 500,
                    letterSpacing: '-0.008em',
                    color: weight > 0.5 ? COLORS.ink : TONES.light.muted,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {tile.metric}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 6,
                    border: `1.5px solid ${COLORS.forest}`,
                    opacity: weight,
                    pointerEvents: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            );
          })}

          {/* Central hub */}
          <div
            style={{
              position: 'absolute',
              left: HUB.x,
              top: HUB.y,
              width: HUB.w,
              height: HUB.h,
              background: COLORS.ink,
              borderRadius: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: clamp(hubIn * 1.3),
              transform: `scale(${0.965 + 0.035 * hubIn})`,
              boxShadow: '0 18px 40px rgba(23,25,24,0.18)',
            }}
          >
            <CrownMark size={34} color={COLORS.mint} draw={hubCrown} />
            <div style={{marginTop: 10}}>
              <Wordmark size={17} color={COLORS.onDark} tracking={0.18} />
            </div>
            <div style={{marginTop: 9, fontSize: 14.5, fontWeight: 500, color: COLORS.onDarkMuted, letterSpacing: '-0.004em'}}>
              One operating picture
            </div>
          </div>
        </div>
      </div>

      {/* Clean dark sheet wiping up into the final brand reveal */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: (1 - wipe) * 1080,
          width: 1920,
          height: 1080,
          background: COLORS.ink,
          zIndex: 50,
        }}
      >
        <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 3, background: COLORS.forest}} />
      </div>
    </AbsoluteFill>
  );
};
