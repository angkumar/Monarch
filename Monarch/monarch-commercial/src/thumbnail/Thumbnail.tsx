import React from 'react';
import {AbsoluteFill} from 'remotion';
import {COLORS, FONT, TONES} from '../film/theme';
import {WordmarkLockup} from '../components/Brand';
import {HighlightBox, UiCrop} from '../components/Ui';

/**
 * Thumbnail / key art · 1920 × 1080.
 * Editorial paper layout: strong type on the left, two genuine product
 * windows layered on the right, one real finding card in the foreground.
 */
export const Thumbnail: React.FC = () => {
  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden', fontFamily: FONT}}>
      {/* Restrained four-column grid */}
      {[96, 528, 960, 1392, 1824].map((x) => (
        <div key={x} style={{position: 'absolute', left: x, top: 0, bottom: 0, width: 1, background: 'rgba(23,25,24,0.05)'}} />
      ))}

      {/* Brand lock-up */}
      <div style={{position: 'absolute', left: 96, top: 72}}>
        <WordmarkLockup size={22} color={COLORS.ink} markColor={COLORS.forest} tracking={0.2} />
      </div>

      {/* Left: headline + brand line */}
      <div style={{position: 'absolute', left: 96, top: 232, width: 720}}>
        <div style={{fontSize: 86, fontWeight: 600, lineHeight: 1.045, letterSpacing: '-0.042em', color: COLORS.ink, whiteSpace: 'nowrap'}}>
          Every number,
          <br />
          in one place.
        </div>
        <div style={{marginTop: 34, width: 96, height: 3, background: COLORS.forest}} />
        <div style={{marginTop: 26, fontSize: 30, fontWeight: 500, lineHeight: 1.34, letterSpacing: '-0.02em', color: COLORS.ink, maxWidth: 620}}>
          Financial operations, intelligently connected.
        </div>
        <div style={{marginTop: 16, fontSize: 22, fontWeight: 500, lineHeight: 1.5, letterSpacing: '-0.008em', color: TONES.light.muted, maxWidth: 560}}>
          Invoices, reconciliation, expenses, revenue and inventory — one connected record.
        </div>
      </div>

      {/* Real finding card in the foreground */}
      <div
        style={{
          position: 'absolute',
          left: 96,
          top: 686,
          width: 470,
          height: 194,
          background: COLORS.ink,
          borderRadius: 8,
          padding: '24px 28px',
          boxSizing: 'border-box',
          boxShadow: '0 28px 58px rgba(23,25,24,0.24), 0 4px 12px rgba(23,25,24,0.14)',
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
          <span style={{fontSize: 16, fontWeight: 500, color: COLORS.onDarkMuted}}>Confirmed variance</span>
          <span style={{fontSize: 14.5, fontWeight: 500, color: COLORS.onDarkDim, letterSpacing: '0.04em'}}>AF-2204</span>
        </div>
        <div style={{marginTop: 10, fontSize: 21, fontWeight: 500, lineHeight: 1.3, letterSpacing: '-0.014em', color: '#E8EAE7'}}>
          Billed quantity is 7 above the approved amount
        </div>
        <div style={{marginTop: 14, fontSize: 46, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em', color: COLORS.rustLight, fontVariantNumeric: 'tabular-nums'}}>
          +$595.00
        </div>
      </div>

      {/* Right: genuine Overview window */}
      <UiCrop
        src="captures/overview-top.png"
        crop={{x: 392, y: 104, w: 1376, h: 776}}
        x={860}
        y={176}
        width={1000}
        radius={10}
      >
        <HighlightBox x={392} y={239} w={1376} h={223} color={COLORS.forest} fill="rgba(35,107,80,0.055)" lineWidth={3} radius={5} inset={1} />
      </UiCrop>

      {/* Foreground: genuine evidence drawer close-up */}
      <UiCrop
        src="captures/audit-finding-af2204.png"
        crop={{x: 1246, y: 24, w: 668, h: 563}}
        x={1352}
        y={492}
        width={452}
        radius={10}
        tone="dark"
      >
        <HighlightBox x={1688} y={163} w={207} h={101} color={COLORS.rust} fill="rgba(162,58,46,0.05)" lineWidth={3} radius={4} inset={1} />
      </UiCrop>

      {/* Quiet footer note */}
      <div style={{position: 'absolute', left: 96, right: 96, top: 986, display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 500, color: COLORS.slate}}>
        <span>Product film</span>
        <span>Northline Studio demo workspace</span>
      </div>
    </AbsoluteFill>
  );
};
