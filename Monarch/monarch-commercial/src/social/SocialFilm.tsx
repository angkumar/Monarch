import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {COLORS, FONT, MONO, TONES, type Tone} from '../film/theme';
import {
  clamp,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  ramp,
} from '../film/anim';
import {AnimatedWordmark, CrownMark, WordmarkLockup} from '../components/Brand';
import {FadeUp, Rise} from '../components/Type';
import {HighlightBox, UiCrop} from '../components/Ui';
import {Eyebrow} from '../scenes/product/parts';

/**
 * MONARCH — 15-second vertical cut (1080 × 1920, 60 fps).
 * Same editorial system as the main film: warm paper, near-black contrast,
 * forest green for real states, genuine product captures, typographic beats.
 * Beats: 0.0 / 1.6 / 3.0 / 4.0 / 7.2 / 10.4 / 12.8 s.
 */

const W = 1080;

const SocialHeader: React.FC<{tone: Tone}> = ({tone}) => {
  const t = TONES[tone];
  return (
    <div style={{position: 'absolute', left: 64, top: 68, display: 'flex', alignItems: 'center', gap: 14}}>
      <WordmarkLockup size={17} color={t.text} markColor={t.accent} tracking={0.2} />
      <span style={{width: 1, height: 18, background: t.line, display: 'inline-block', marginLeft: 6}} />
      <span style={{fontFamily: MONO, fontSize: 13.5, fontWeight: 500, letterSpacing: '0.1em', color: t.dim}}>PRODUCT FILM</span>
    </div>
  );
};

/* ------------------------------------------------------------ 0.0 – 1.6 s */
const HookOne: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 82, 12, easeInCubic);
  const lines = ['Business finances', 'are still more', 'fragmented', 'than they should be.'];
  const starts = [2, 7, 12, 17];
  const rule = ramp(f, 38, 28, easeOutCubic);
  return (
    <AbsoluteFill style={{background: COLORS.paper, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="light" />
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 318,
          fontSize: 70,
          fontWeight: 600,
          lineHeight: 1.085,
          letterSpacing: '-0.04em',
          color: COLORS.ink,
          whiteSpace: 'nowrap',
        }}
      >
        {lines.map((line, i) => (
          <Rise key={line} progress={ramp(f, starts[i], 26, easeOutQuint)} travel={76}>
            {line}
          </Rise>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 694,
          width: 104,
          height: 3,
          background: COLORS.forest,
          transform: `scaleX(${rule})`,
          transformOrigin: '0 50%',
        }}
      />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 1.6 – 3.0 s */
const SOURCES = ['Invoices', 'Spreadsheets', 'Receipts', 'Payments'];

const HookTwo: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 68, 14, easeInCubic);
  const l1 = ramp(f, 2, 26, easeOutQuint);
  const l2 = ramp(f, 10, 26, easeOutQuint);
  const cap = ramp(f, 40, 20, easeOutCubic);
  return (
    <AbsoluteFill style={{background: COLORS.ink, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="dark" />
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 360,
          fontSize: 78,
          fontWeight: 600,
          lineHeight: 1.08,
          letterSpacing: '-0.038em',
          color: COLORS.onDark,
          whiteSpace: 'nowrap',
        }}
      >
        <Rise progress={l1} travel={82}>
          Your finances
        </Rise>
        <Rise progress={l2} travel={82}>
          are fragmented.
        </Rise>
      </div>

      <div style={{position: 'absolute', left: 64, top: 700, width: 952, display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 40, rowGap: 26}}>
        {SOURCES.map((name, i) => {
          const p = ramp(f, 20 + i * 6, 24, easeOutCubic);
          return (
            <FadeUp key={name} progress={p} travel={12}>
              <div
                style={{
                  height: 78,
                  border: `1px solid ${COLORS.lineDark}`,
                  background: COLORS.charcoal,
                  borderRadius: 5,
                  padding: '0 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{fontSize: 25, fontWeight: 500, color: COLORS.onDarkBody, letterSpacing: '-0.012em'}}>{name}</span>
                <span style={{width: 30, borderTop: '1.5px dashed rgba(248,248,245,0.32)'}} />
              </div>
            </FadeUp>
          );
        })}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 972,
          fontSize: 26,
          fontWeight: 500,
          color: COLORS.onDarkMuted,
          letterSpacing: '-0.01em',
          opacity: clamp(cap),
          transform: `translateY(${(1 - cap) * 12}px)`,
        }}
      >
        Four sources. No shared view.
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 3.0 – 4.0 s */
const MeetBeat: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 48, 12, easeInCubic);
  const crown = ramp(f, 0, 22, easeOutCubic);
  const l1 = ramp(f, 6, 24, easeOutQuint);
  const l2 = ramp(f, 13, 24, easeOutQuint);
  const tag = ramp(f, 28, 20, easeOutCubic);
  return (
    <AbsoluteFill style={{background: COLORS.paper, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="light" />
      <div style={{position: 'absolute', left: 64, top: 474}}>
        <CrownMark size={52} color={COLORS.forest} draw={crown} />
        <div
          style={{
            marginTop: 30,
            fontSize: 106,
            fontWeight: 600,
            lineHeight: 1.03,
            letterSpacing: '-0.042em',
            color: COLORS.ink,
            whiteSpace: 'nowrap',
          }}
        >
          <Rise progress={l1} travel={110}>
            Meet
          </Rise>
          <Rise progress={l2} travel={110}>
            MONARCH.
          </Rise>
        </div>
        <FadeUp progress={tag} travel={14} style={{marginTop: 26}}>
          <div style={{fontSize: 28, fontWeight: 500, lineHeight: 1.4, color: TONES.light.muted, maxWidth: 760}}>
            One operating picture for the whole business.
          </div>
        </FadeUp>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 4.0 – 7.2 s */
const OverviewBeat: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 182, 10, easeInCubic);
  const winIn = ramp(f, 4, 22, easeOutQuint);
  const highlight = ramp(f, 26, 20, easeOutCubic) * (1 - ramp(f, 172, 12, easeInCubic));
  const stats = [
    {value: '36', label: 'invoices on record', accent: false},
    {value: '$101,800', label: 'collected, year to date', accent: true},
    {value: '8', label: 'open findings', accent: false},
  ];
  return (
    <AbsoluteFill style={{background: COLORS.paper, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="light" />
      <div style={{position: 'absolute', left: 64, top: 172}}>
        <Eyebrow tone="light" label="Overview" opacity={1} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 208,
          fontSize: 64,
          fontWeight: 600,
          lineHeight: 1.06,
          letterSpacing: '-0.036em',
          color: COLORS.ink,
          whiteSpace: 'nowrap',
        }}
      >
        <Rise progress={ramp(f, 2, 28, easeOutQuint)} travel={72}>
          The whole position,
        </Rise>
        <Rise progress={ramp(f, 10, 28, easeOutQuint)} travel={72}>
          in one view.
        </Rise>
      </div>
      <FadeUp progress={ramp(f, 18, 24, easeOutCubic)} travel={12} style={{position: 'absolute', left: 64, top: 362, width: 900}}>
        <div style={{fontSize: 24, fontWeight: 500, lineHeight: 1.48, letterSpacing: '-0.008em', color: TONES.light.muted}}>
          Collected, spent, outstanding and overdue — computed from recorded transactions.
        </div>
      </FadeUp>

      <UiCrop
        src="captures/overview-top.png"
        crop={{x: 392, y: 104, w: 1376, h: 740}}
        x={64}
        y={504}
        width={952}
        opacity={clamp(winIn * 1.3)}
        transform={`translateY(${(1 - winIn) * 22}px)`}
        radius={10}
      >
        <HighlightBox x={392} y={239} w={1376} h={223} opacity={highlight} color={COLORS.forest} fill="rgba(35,107,80,0.055)" lineWidth={3} radius={5} inset={1} />
      </UiCrop>

      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 1090,
          width: 952,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
        }}
      >
        {stats.map((stat, i) => {
          const p = ramp(f, 56 + i * 10, 26, easeOutCubic);
          return (
            <FadeUp key={stat.label} progress={p} travel={14}>
              <div style={{paddingLeft: i === 0 ? 0 : 26, paddingRight: i === 2 ? 0 : 20, borderLeft: i === 0 ? 'none' : `1px solid ${COLORS.line}`}}>
                <div
                  style={{
                    fontSize: 50,
                    fontWeight: 600,
                    letterSpacing: '-0.03em',
                    lineHeight: 1.05,
                    color: stat.accent ? COLORS.forest : COLORS.ink,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {stat.value}
                </div>
                <div style={{marginTop: 10, fontSize: 21, fontWeight: 500, lineHeight: 1.35, color: TONES.light.muted, letterSpacing: '-0.006em'}}>
                  {stat.label}
                </div>
              </div>
            </FadeUp>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 7.2 – 10.4 s */
const COMPARE = [
  {label: 'Approved', detail: '15 hours × $85.00', value: '$1,275.00', bad: false},
  {label: 'Billed', detail: '22 hours × $85.00', value: '$1,870.00', bad: false},
  {label: 'Variance', detail: '7 hours above approved work', value: '+$595.00', bad: true},
];

const ReconBeat: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 182, 10, easeInCubic);
  const winIn = ramp(f, 70, 24, easeOutQuint);
  const drawerHighlight = ramp(f, 96, 22, easeOutCubic) * (1 - ramp(f, 178, 10, easeInCubic));
  return (
    <AbsoluteFill style={{background: COLORS.paper, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="light" />
      <div style={{position: 'absolute', left: 64, top: 172}}>
        <Eyebrow tone="light" label="Reconciliation" opacity={1} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 208,
          fontSize: 56,
          fontWeight: 600,
          lineHeight: 1.06,
          letterSpacing: '-0.036em',
          color: COLORS.ink,
          whiteSpace: 'nowrap',
        }}
      >
        <Rise progress={ramp(f, 2, 26, easeOutQuint)} travel={64}>
          Every bill, checked
        </Rise>
        <Rise progress={ramp(f, 9, 26, easeOutQuint)} travel={64}>
          against the work
        </Rise>
        <Rise progress={ramp(f, 16, 26, easeOutQuint)} travel={64}>
          behind it.
        </Rise>
      </div>
      <FadeUp progress={ramp(f, 24, 24, easeOutCubic)} travel={12} style={{position: 'absolute', left: 64, top: 398, width: 880}}>
        <div style={{fontSize: 22, fontWeight: 500, lineHeight: 1.48, letterSpacing: '-0.008em', color: TONES.light.muted}}>
          Purchase orders, contracts and approved work — compared line by line.
        </div>
      </FadeUp>

      <div style={{position: 'absolute', left: 64, top: 486, width: 952}}>
        {COMPARE.map((row, i) => {
          const p = ramp(f, 28 + i * 8, 24, easeOutCubic);
          return (
            <FadeUp key={row.label} progress={p} travel={12}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: `1px solid ${COLORS.line}`,
                  padding: '11px 0',
                }}
              >
                <div style={{display: 'flex', alignItems: 'baseline', gap: 16}}>
                  <span style={{fontSize: 22, fontWeight: 600, color: COLORS.ink, letterSpacing: '-0.014em'}}>{row.label}</span>
                  <span style={{fontSize: 16, fontWeight: 500, color: TONES.light.muted}}>{row.detail}</span>
                </div>
                <span
                  style={{
                    fontSize: row.bad ? 28 : 25,
                    fontWeight: 600,
                    letterSpacing: '-0.022em',
                    color: row.bad ? COLORS.rust : COLORS.ink,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {row.value}
                </span>
              </div>
            </FadeUp>
          );
        })}
      </div>

      <UiCrop
        src="captures/audit-finding-af2204.png"
        crop={{x: 1246, y: 24, w: 668, h: 563}}
        x={160}
        y={712}
        width={760}
        opacity={clamp(winIn * 1.25)}
        transform={`translateY(${(1 - winIn) * 24}px)`}
        radius={10}
      >
        <HighlightBox x={1688} y={163} w={207} h={101} opacity={drawerHighlight} color={COLORS.rust} fill="rgba(162,58,46,0.05)" lineWidth={3} radius={4} inset={1} />
      </UiCrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 10.4 – 12.8 s */
const PROMISES = ['Less manual work.', 'More financial clarity.', 'Better business decisions.'];

const PromiseBeat: React.FC<{f: number}> = ({f}) => {
  const out = ramp(f, 134, 10, easeInCubic);
  const crown = ramp(f, 60, 26, easeOutCubic);
  const cap = ramp(f, 70, 22, easeOutCubic);
  const sub = ramp(f, 80, 22, easeOutCubic);
  return (
    <AbsoluteFill style={{background: COLORS.ink, opacity: 1 - out, overflow: 'hidden', fontFamily: FONT}}>
      <SocialHeader tone="dark" />
      <div style={{position: 'absolute', left: 64, top: 184}}>
        <Eyebrow tone="dark" label="The connected operating picture" opacity={1} />
      </div>
      <div style={{position: 'absolute', left: 64, top: 250, width: 952}}>
        {PROMISES.map((line, i) => {
          const p = ramp(f, 6 + i * 16, 28, easeOutQuint);
          return (
            <Rise key={line} progress={p} travel={68} style={{borderTop: `1px solid ${COLORS.lineDark}`, padding: '30px 0 20px'}}>
              <span style={{fontSize: 63, fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.034em', color: COLORS.onDark, whiteSpace: 'nowrap'}}>
                {line}
              </span>
            </Rise>
          );
        })}
      </div>

      <div style={{position: 'absolute', left: 64, right: 64, top: 842, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <CrownMark size={50} color={COLORS.mint} draw={crown} />
        <div
          style={{
            marginTop: 24,
            fontSize: 36,
            fontWeight: 500,
            letterSpacing: '-0.02em',
            color: COLORS.onDarkBody,
            opacity: clamp(cap),
            transform: `translateY(${(1 - cap) * 14}px)`,
          }}
        >
          One operating picture.
        </div>
        <div
          style={{
            marginTop: 14,
            fontSize: 22,
            fontWeight: 500,
            lineHeight: 1.45,
            textAlign: 'center',
            color: COLORS.onDarkMuted,
            maxWidth: 820,
            opacity: clamp(sub),
            transform: `translateY(${(1 - sub) * 12}px)`,
          }}
        >
          Invoices, reconciliation, expenses, revenue and inventory — one connected record.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 12.8 – 15.0 s */
const FinaleBeat: React.FC<{f: number}> = ({f}) => {
  const crown = ramp(f, 2, 26, easeOutCubic);
  const rule = ramp(f, 42, 22, easeOutCubic);
  const t1 = ramp(f, 54, 24, easeOutQuint);
  const t2 = ramp(f, 63, 24, easeOutQuint);
  const out = ramp(f, 108, 22, easeInCubic);
  return (
    <AbsoluteFill style={{background: COLORS.ink, overflow: 'hidden', fontFamily: FONT}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 140,
          opacity: 1 - out,
          transform: `scale(${1 + ramp(f, 0, 132, easeOutCubic) * 0.012})`,
        }}
      >
        <CrownMark size={66} color={COLORS.mint} draw={crown} strokeWidth={1.35} />
        <div style={{marginTop: 32}}>
          <AnimatedWordmark frame={f} start={8} stagger={4} duration={24} size={102} tracking={0.15} weight={600} color={COLORS.onDark} />
        </div>
        <div style={{marginTop: 28, width: 112, height: 2, background: COLORS.mint, transform: `scaleX(${rule})`, transformOrigin: '50% 50%', opacity: rule > 0 ? 0.9 : 0}} />
        <div style={{marginTop: 32, textAlign: 'center', fontSize: 36, fontWeight: 500, lineHeight: 1.32, letterSpacing: '-0.022em', color: '#D6DAD6'}}>
          <FadeUp progress={t1} travel={16}>
            Financial operations,
          </FadeUp>
          <FadeUp progress={t2} travel={16}>
            intelligently connected<span style={{color: COLORS.mint}}>.</span>
          </FadeUp>
        </div>
      </div>
      <AbsoluteFill style={{background: '#000000', opacity: out}} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ Root */
export const SocialFilm: React.FC = () => {
  const frame = useCurrentFrame();
  let beat: React.ReactNode;
  if (frame < 96) beat = <HookOne f={frame} />;
  else if (frame < 180) beat = <HookTwo f={frame - 96} />;
  else if (frame < 240) beat = <MeetBeat f={frame - 180} />;
  else if (frame < 432) beat = <OverviewBeat f={frame - 240} />;
  else if (frame < 624) beat = <ReconBeat f={frame - 432} />;
  else if (frame < 768) beat = <PromiseBeat f={frame - 624} />;
  else beat = <FinaleBeat f={frame - 768} />;

  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      {beat}
      <Audio src={staticFile('audio/monarch-social-score.wav')} volume={1} name="Social cut score" />
      <div style={{display: 'none'}}>{W}</div>
    </AbsoluteFill>
  );
};
