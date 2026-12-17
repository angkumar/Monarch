import React from 'react';
import {clamp} from '../film/anim';

/** Masked line reveal: content rises inside a clipped line box. */
export const Rise: React.FC<{
  progress: number;
  travel?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  innerStyle?: React.CSSProperties;
}> = ({progress, travel = 76, children, style, innerStyle}) => {
  const p = clamp(progress);
  return (
    <span style={{display: 'block', overflow: 'hidden', paddingBottom: '0.1em', marginBottom: '-0.08em', ...style}}>
      <span
        style={{
          display: 'block',
          transform: `translateY(${(1 - p) * travel}px)`,
          opacity: p > 0.001 ? 1 : 0,
          ...innerStyle,
        }}
      >
        {children}
      </span>
    </span>
  );
};

/** Quiet block entrance: short distance, opacity and position together. */
export const FadeUp: React.FC<{
  progress: number;
  travel?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({progress, travel = 18, children, style}) => {
  const p = clamp(progress);
  return (
    <div style={{opacity: p, transform: `translateY(${(1 - p) * travel}px)`, ...style}}>{children}</div>
  );
};

/** Inline block used for hairline rules that draw from the left. */
export const DrawRule: React.FC<{
  progress: number;
  width: number;
  height?: number;
  color: string;
  style?: React.CSSProperties;
}> = ({progress, width, height = 2, color, style}) => {
  const p = clamp(progress);
  return (
    <div
      style={{
        width,
        height,
        background: color,
        transform: `scaleX(${p})`,
        transformOrigin: '0 50%',
        opacity: p > 0 ? 1 : 0,
        ...style,
      }}
    />
  );
};
