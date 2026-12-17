import React from 'react';
import {AbsoluteFill} from 'remotion';
import {COLORS, FONT, MONO, SAFE, TONES, type Tone} from '../film/theme';
import {clamp} from '../film/anim';
import {CrownMark, Wordmark} from './Brand';

/**
 * Consistent editorial page furniture for every scene: running brand header,
 * folio, top/bottom hairlines, optional footer notes and a restrained
 * four-column grid. Keeping this identical across scenes makes cuts feel
 * like pages of one document.
 */
export const PageChrome: React.FC<{
  tone: Tone;
  folio?: string;
  footerLeft?: string;
  footerRight?: string;
  grid?: boolean;
  opacity?: number;
}> = ({tone, folio, footerLeft, footerRight, grid = false, opacity = 1}) => {
  const t = TONES[tone];
  const o = clamp(opacity);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      {grid ? (
        <>
          {[96, 528, 960, 1392, 1824].map((x) => (
            <div
              key={x}
              style={{
                position: 'absolute',
                left: x,
                top: 0,
                bottom: 0,
                width: 1,
                background: tone === 'dark' ? 'rgba(248,248,245,0.055)' : 'rgba(23,25,24,0.05)',
              }}
            />
          ))}
        </>
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          right: SAFE.right,
          top: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <CrownMark size={22} color={tone === 'dark' ? COLORS.mint : COLORS.forest} />
          <Wordmark size={18} color={t.text} tracking={0.2} />
        </div>
        {folio ? (
          <span style={{fontFamily: MONO, fontWeight: 500, fontSize: 14, letterSpacing: '0.1em', color: t.dim}}>
            {folio}
          </span>
        ) : null}
      </div>

      <div style={{position: 'absolute', left: SAFE.left, right: SAFE.right, top: 104, height: 1, background: t.line}} />
      <div style={{position: 'absolute', left: SAFE.left, right: SAFE.right, top: 980, height: 1, background: t.line}} />

      {footerLeft || footerRight ? (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            right: SAFE.right,
            top: 996,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT,
            fontSize: 15,
            fontWeight: 500,
            letterSpacing: '-0.005em',
            color: t.dim,
          }}
        >
          <span>{footerLeft}</span>
          <span>{footerRight}</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
