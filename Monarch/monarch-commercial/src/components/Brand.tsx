import React from 'react';
import {COLORS, FONT} from '../film/theme';
import {clamp} from '../film/anim';

/**
 * The exact crown mark from MONARCH's product UI (src/components/ui.tsx),
 * redrawn flat at film scale. No glow, no shadows: the mark is a brand
 * signature, not an effect.
 */
export const CrownMark: React.FC<{
  size?: number;
  color?: string;
  draw?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({size = 24, color = COLORS.forest, draw = 1, strokeWidth = 1.45, style}) => {
  const d = clamp(draw);
  const dash = {strokeDasharray: 1, strokeDashoffset: 1 - d} as React.CSSProperties;
  const dots = clamp((d - 0.55) / 0.45);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={{overflow: 'visible', display: 'block', ...style}}
    >
      <path
        d="M3.5 8.5 7.4 13l4.6-7 4.6 7 3.9-4.5-1.5 10.5H5L3.5 8.5Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        pathLength={1}
        style={dash}
      />
      <path
        d="M6.5 21h11"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        pathLength={1}
        style={{strokeDasharray: 1, strokeDashoffset: 1 - clamp((d - 0.25) / 0.75)}}
      />
      <g opacity={dots} fill={color}>
        <circle cx="3.5" cy="7.7" r="1.05" />
        <circle cx="20.5" cy="7.7" r="1.05" />
        <circle cx="12" cy="5" r="1.05" />
      </g>
    </svg>
  );
};

/** Static MONARCH wordmark. */
export const Wordmark: React.FC<{
  size?: number;
  color?: string;
  tracking?: number;
  weight?: number;
  style?: React.CSSProperties;
}> = ({size = 20, color = COLORS.ink, tracking = 0.18, weight = 700, style}) => (
  <span
    style={{
      fontFamily: FONT,
      fontSize: size,
      fontWeight: weight,
      letterSpacing: `${tracking}em`,
      paddingLeft: `${tracking}em`,
      lineHeight: 1,
      color,
      whiteSpace: 'nowrap',
      display: 'inline-block',
      ...style,
    }}
  >
    MONARCH
  </span>
);

/** Crown + wordmark lock-up, as used in the product header. */
export const WordmarkLockup: React.FC<{
  size?: number;
  color?: string;
  markColor?: string;
  tracking?: number;
  weight?: number;
  draw?: number;
  style?: React.CSSProperties;
}> = ({size = 20, color = COLORS.ink, markColor = COLORS.forest, tracking = 0.18, weight = 700, draw = 1, style}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: size * 0.5, ...style}}>
    <CrownMark size={size * 1.12} color={markColor} draw={draw} />
    <Wordmark size={size} color={color} tracking={tracking} weight={weight} />
  </div>
);

/** Letter-by-letter masked wordmark reveal for the closing brand moment. */
export const AnimatedWordmark: React.FC<{
  frame: number;
  start: number;
  stagger?: number;
  duration?: number;
  size: number;
  tracking: number;
  color?: string;
  weight?: number;
}> = ({frame, start, stagger = 5, duration = 36, size, tracking, color = COLORS.onDark, weight = 600}) => {
  const letters = 'MONARCH'.split('');
  const gap = tracking * size;
  return (
    <div style={{display: 'flex', alignItems: 'baseline', fontFamily: FONT, whiteSpace: 'nowrap'}}>
      {letters.map((letter, i) => {
        const p = clamp((frame - (start + i * stagger)) / duration);
        const e = 1 - Math.pow(1 - p, 5);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              paddingBottom: '0.08em',
              marginBottom: '-0.08em',
              marginRight: i === letters.length - 1 ? 0 : gap,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                fontSize: size,
                lineHeight: 1,
                fontWeight: weight,
                color,
                letterSpacing: 0,
                transform: `translateY(${(1 - e) * 108}%)`,
              }}
            >
              {letter}
            </span>
          </span>
        );
      })}
    </div>
  );
};
