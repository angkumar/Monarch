import React from 'react';
import {clamp} from '../../film/anim';
import {TONES, type Tone} from '../../film/theme';

/** Functional chapter label: a small forest square and the feature name. */
export const Eyebrow: React.FC<{tone: Tone; label: string; opacity?: number}> = ({tone, label, opacity = 1}) => {
  const t = TONES[tone];
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 11, opacity: clamp(opacity)}}>
      <span style={{width: 8, height: 8, background: t.accent, display: 'inline-block'}} />
      <span style={{fontSize: 20, fontWeight: 600, letterSpacing: '-0.005em', color: t.accent}}>{label}</span>
    </div>
  );
};
