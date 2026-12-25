import React from 'react';
import type { WebsiteKind } from '../types';

export const BrandMark: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="15" fill="#14161A" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
    <circle cx="16" cy="16" r="11.5" stroke="#F1F1EE" strokeOpacity="0.22" strokeWidth="1" />
    <line x1="16" y1="3.4" x2="16" y2="5.8" stroke="#F1F1EE" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="16" y1="26.2" x2="16" y2="28.6" stroke="#F1F1EE" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="3.4" y1="16" x2="5.8" y2="16" stroke="#F1F1EE" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="26.2" y1="16" x2="28.6" y2="16" stroke="#F1F1EE" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
    <g transform="rotate(36 16 16)">
      <polygon points="16,5.8 19.2,16 16,17.2 12.8,16" fill="#FF4F2E" />
      <polygon points="16,26.2 19.2,16 16,17.2 12.8,16" fill="#F1F1EE" fillOpacity="0.88" />
    </g>
    <circle cx="16" cy="16" r="2.2" fill="#14161A" stroke="#F1F1EE" strokeWidth="1.1" />
  </svg>
);

export const KindSketch: React.FC<{ kind: WebsiteKind }> = ({ kind }) => {
  switch (kind) {
    case 'business':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="14" y="14" width="38" height="5" rx="2.5" fill="currentColor" opacity="0.6" />
          <rect x="14" y="23" width="52" height="3.5" rx="1.75" fill="currentColor" opacity="0.28" />
          <rect x="14" y="31" width="24" height="8" rx="4" fill="#FF4F2E" opacity="0.85" />
          <rect x="74" y="14" width="32" height="25" rx="5" fill="currentColor" opacity="0.14" />
          <rect x="14" y="47" width="28" height="10" rx="3" fill="currentColor" opacity="0.12" />
          <rect x="46" y="47" width="28" height="10" rx="3" fill="currentColor" opacity="0.12" />
          <rect x="78" y="47" width="28" height="10" rx="3" fill="currentColor" opacity="0.12" />
        </svg>
      );
    case 'shop':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="14" y="13" width="30" height="4" rx="2" fill="currentColor" opacity="0.55" />
          <circle cx="101" cy="15" r="4" fill="#FF4F2E" opacity="0.85" />
          <rect x="14" y="23" width="28" height="28" rx="4" fill="currentColor" opacity="0.16" />
          <rect x="46" y="23" width="28" height="28" rx="4" fill="currentColor" opacity="0.12" />
          <rect x="78" y="23" width="28" height="28" rx="4" fill="currentColor" opacity="0.16" />
          <rect x="14" y="54" width="18" height="3" rx="1.5" fill="currentColor" opacity="0.4" />
          <rect x="46" y="54" width="18" height="3" rx="1.5" fill="currentColor" opacity="0.4" />
          <rect x="78" y="54" width="18" height="3" rx="1.5" fill="currentColor" opacity="0.4" />
        </svg>
      );
    case 'app':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="4" y="4" width="24" height="60" rx="8" fill="currentColor" opacity="0.08" />
          <rect x="10" y="14" width="12" height="4" rx="2" fill="#FF4F2E" opacity="0.85" />
          <rect x="10" y="23" width="12" height="3" rx="1.5" fill="currentColor" opacity="0.3" />
          <rect x="10" y="30" width="10" height="3" rx="1.5" fill="currentColor" opacity="0.25" />
          <rect x="35" y="13" width="22" height="16" rx="4" fill="currentColor" opacity="0.12" />
          <rect x="61" y="13" width="22" height="16" rx="4" fill="currentColor" opacity="0.12" />
          <rect x="87" y="13" width="21" height="16" rx="4" fill="currentColor" opacity="0.12" />
          <path d="M36 52 L50 42 L66 46 L82 36 L106 39" stroke="#FF4F2E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'landing':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="34" y="16" width="52" height="6" rx="3" fill="currentColor" opacity="0.65" />
          <rect x="42" y="26" width="36" height="3.5" rx="1.75" fill="currentColor" opacity="0.28" />
          <rect x="46" y="34" width="28" height="8" rx="4" fill="#FF4F2E" opacity="0.9" />
          <rect x="20" y="47" width="80" height="13" rx="4" fill="currentColor" opacity="0.13" />
        </svg>
      );
    case 'portfolio':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="14" y="14" width="44" height="24" rx="4" fill="currentColor" opacity="0.18" />
          <rect x="62" y="14" width="44" height="14" rx="4" fill="#FF4F2E" opacity="0.28" />
          <rect x="62" y="32" width="44" height="24" rx="4" fill="currentColor" opacity="0.12" />
          <rect x="14" y="42" width="44" height="14" rx="4" fill="currentColor" opacity="0.14" />
        </svg>
      );
    case 'booking':
      return (
        <svg viewBox="0 0 120 68" fill="none" className="w-full h-auto" aria-hidden="true">
          <rect x="4" y="4" width="112" height="60" rx="8" fill="currentColor" opacity="0.06" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="14" y="14" width="44" height="5" rx="2.5" fill="currentColor" opacity="0.6" />
          <rect x="14" y="24" width="42" height="3.5" rx="1.75" fill="currentColor" opacity="0.25" />
          <rect x="14" y="33" width="28" height="8" rx="4" fill="#FF4F2E" opacity="0.88" />
          <rect x="66" y="13" width="40" height="42" rx="6" fill="currentColor" opacity="0.1" stroke="currentColor" strokeOpacity="0.15" />
          <rect x="72" y="22" width="12" height="8" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="88" y="22" width="12" height="8" rx="2" fill="#FF4F2E" opacity="0.7" />
          <rect x="72" y="34" width="12" height="8" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="88" y="34" width="12" height="8" rx="2" fill="currentColor" opacity="0.18" />
        </svg>
      );
  }
};
