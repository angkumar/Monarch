import React from 'react';
import {Img, staticFile} from 'remotion';
import {COLORS, type Tone} from '../film/theme';
import {clamp} from '../film/anim';

export type Rect = {x: number; y: number; w: number; h: number};

/**
 * A genuine MONARCH screenshot, framed through a logical crop rectangle.
 * The crops are expressed in the application's own 1920 × 1080 coordinates,
 * so anything inside `children` (highlights, labels, cursor) aligns exactly
 * with the interface at any size. The capture is never retouched.
 */
export const UiCrop: React.FC<{
  src: string;
  crop: Rect;
  x: number;
  y: number;
  width: number;
  height?: number;
  radius?: number;
  tone?: Tone;
  opacity?: number;
  transform?: string;
  transformOrigin?: string;
  shadow?: boolean;
  children?: React.ReactNode;
}> = ({
  src,
  crop,
  x,
  y,
  width,
  height,
  radius = 8,
  tone = 'light',
  opacity = 1,
  transform,
  transformOrigin = '50% 50%',
  shadow = true,
  children,
}) => {
  const h = height ?? (width * crop.h) / crop.w;
  const scale = width / crop.w;
  const border = tone === 'dark' ? 'rgba(248,248,245,0.16)' : 'rgba(23,25,24,0.13)';
  const boxShadow = shadow
    ? tone === 'dark'
      ? '0 30px 70px rgba(0,0,0,0.42), 0 4px 12px rgba(0,0,0,0.26)'
      : '0 26px 60px rgba(23,25,24,0.13), 0 2px 8px rgba(23,25,24,0.07)'
    : undefined;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height: h,
        borderRadius: radius,
        overflow: 'hidden',
        background: COLORS.paper,
        boxShadow,
        opacity,
        transform,
        transformOrigin,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: '0 0',
          transform: `translate(${-crop.x * scale}px, ${-crop.y * scale}px) scale(${scale})`,
        }}
      >
        <Img
          src={staticFile(src)}
          style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, display: 'block', userSelect: 'none'}}
        />
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          border: `1px solid ${border}`,
          pointerEvents: 'none',
          boxSizing: 'border-box',
        }}
      />
    </div>
  );
};

/** Crisp annotation box in the application's logical coordinate space. */
export const HighlightBox: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  opacity?: number;
  color?: string;
  fill?: string;
  radius?: number;
  lineWidth?: number;
  inset?: number;
}> = ({x, y, w, h, opacity = 1, color = COLORS.forest, fill = 'rgba(35,107,80,0.07)', radius = 5, lineWidth = 3, inset = 0}) => {
  const o = clamp(opacity);
  if (o <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x + inset,
        top: y + inset,
        width: w - inset * 2,
        height: h - inset * 2,
        border: `${lineWidth}px solid ${color}`,
        background: fill,
        borderRadius: radius,
        boxSizing: 'border-box',
        opacity: o,
        pointerEvents: 'none',
      }}
    />
  );
};

/** Realistic pointer for interface interactions. Position is the pointer tip. */
export const Cursor: React.FC<{
  x: number;
  y: number;
  opacity?: number;
  scale?: number;
  click?: number;
}> = ({x, y, opacity = 1, scale = 1.65, click = 0}) => {
  const o = clamp(opacity);
  if (o <= 0) return null;
  const w = 24 * scale;
  const pressed = click > 0 && click < 1;
  return (
    <>
      {pressed ? (
        <div
          style={{
            position: 'absolute',
            left: x - 22,
            top: y - 22,
            width: 44,
            height: 44,
            borderRadius: 22,
            border: `2px solid ${COLORS.forest}`,
            opacity: 1 - click,
            transform: `scale(${0.35 + click * 0.78})`,
            pointerEvents: 'none',
            boxSizing: 'border-box',
          }}
        />
      ) : null}
      <svg
        width={w}
        height={w}
        viewBox="0 0 24 24"
        style={{
          position: 'absolute',
          left: x - 5 * scale,
          top: y - 3 * scale,
          opacity: o,
          pointerEvents: 'none',
          filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.24))',
          transform: `scale(${pressed ? 0.92 : 1})`,
          transformOrigin: `${5 * scale}px ${3 * scale}px`,
        }}
      >
        <path
          d="M4.6 2.4 19.4 11l-6.9 1.3L9.8 20 4.6 2.4Z"
          fill={COLORS.ink}
          stroke={COLORS.paper}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
};
