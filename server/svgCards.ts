import fs from 'fs';
import path from 'path';
import { IMG_DIR, safeId } from './store.ts';
import type { WebsiteKind } from '../src/types.ts';

function esc(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLightHex(hex: string): boolean {
  const h = (hex || '#111214').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 > 155;
}

export interface CardSpec {
  id: string;
  title: string;
  domain: string;
  section?: string;
  kind?: WebsiteKind;
  palette?: string[];
  variant?: number;
}

function normalizeHex(raw: string | undefined, fallback: string): string {
  const s = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s) || /^[0-9a-fA-F]{6}$/.test(s) || /^[0-9a-fA-F]{8}$/.test(s)) {
    return `#${s}`;
  }
  return fallback;
}

export function generateSpecimenSvg(spec: CardSpec): string {
  const p = spec.palette && spec.palette.length >= 3 ? spec.palette : ['#111317', '#F4F1EA', '#FF4F2E'];
  const bg = normalizeHex(p[0], '#111317');
  const fg = isLightHex(bg) ? '#141518' : '#F4F3EE';
  const muted = isLightHex(bg) ? 'rgba(20,21,24,0.52)' : 'rgba(244,243,238,0.56)';
  const surface = isLightHex(bg) ? 'rgba(20,21,24,0.055)' : 'rgba(255,255,255,0.065)';
  const line = isLightHex(bg) ? 'rgba(20,21,24,0.12)' : 'rgba(255,255,255,0.12)';
  const accent = normalizeHex(p[2], '#FF4F2E');
  const soft = normalizeHex(p[1], accent);
  const variant = Math.abs(spec.variant ?? 0) % 4;
  const title = esc(spec.title.slice(0, 28));
  const domain = esc((spec.domain || 'reference.design').replace(/^https?:\/\//, '').slice(0, 26));
  const tag = esc((spec.section || spec.kind || 'editorial').toUpperCase().slice(0, 14));

  const commonHeader = `
    <rect x="0" y="0" width="800" height="44" fill="${surface}"/>
    <line x1="0" y1="44" x2="800" y2="44" stroke="${line}" stroke-width="1"/>
    <circle cx="24" cy="22" r="5" fill="${muted}" opacity="0.5"/>
    <circle cx="40" cy="22" r="5" fill="${muted}" opacity="0.35"/>
    <circle cx="56" cy="22" r="5" fill="${muted}" opacity="0.2"/>
    <rect x="260" y="11" width="280" height="22" rx="11" fill="${bg}" stroke="${line}"/>
    <text x="400" y="26" text-anchor="middle" fill="${muted}" font-family="ui-monospace,monospace" font-size="11">${domain}</text>
    <rect x="708" y="12" width="70" height="20" rx="10" fill="${accent}" opacity="0.18"/>
    <text x="743" y="25" text-anchor="middle" fill="${accent}" font-family="system-ui,sans-serif" font-weight="600" font-size="9" letter-spacing="0.08em">${tag}</text>
  `;

  let body = '';
  if (variant === 0) {
    // Editorial split hero
    body = `
      <text x="52" y="110" fill="${fg}" font-family="Georgia,serif" font-size="44" letter-spacing="-0.02em">${title}</text>
      <rect x="52" y="132" width="270" height="8" rx="4" fill="${muted}" opacity="0.45"/>
      <rect x="52" y="150" width="215" height="8" rx="4" fill="${muted}" opacity="0.3"/>
      <rect x="52" y="182" width="134" height="36" rx="18" fill="${accent}"/>
      <text x="119" y="205" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-weight="600" font-size="12">Explore now</text>
      <rect x="200" y="182" width="108" height="36" rx="18" fill="none" stroke="${line}" stroke-width="1.5"/>
      <rect x="440" y="80" width="308" height="304" rx="16" fill="${soft}" opacity="0.22"/>
      <rect x="462" y="102" width="264" height="196" rx="10" fill="${accent}" opacity="0.28"/>
      <circle cx="645" cy="182" r="56" fill="${accent}" opacity="0.55"/>
      <path d="M462 298 L545 210 L620 265 L685 190 L726 298 Z" fill="${fg}" opacity="0.16"/>
      <rect x="462" y="316" width="140" height="10" rx="5" fill="${fg}" opacity="0.65"/>
      <rect x="462" y="336" width="210" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
      <line x1="52" y1="422" x2="748" y2="422" stroke="${line}"/>
      <rect x="52" y="446" width="208" height="106" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="296" y="446" width="208" height="106" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="540" y="446" width="208" height="106" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="74" y="472" width="46" height="8" rx="4" fill="${accent}"/>
      <rect x="74" y="492" width="142" height="10" rx="5" fill="${fg}" opacity="0.65"/>
      <rect x="74" y="514" width="110" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
      <rect x="318" y="472" width="46" height="8" rx="4" fill="${accent}"/>
      <rect x="318" y="492" width="150" height="10" rx="5" fill="${fg}" opacity="0.65"/>
      <rect x="318" y="514" width="98" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
      <rect x="562" y="472" width="46" height="8" rx="4" fill="${accent}"/>
      <rect x="562" y="492" width="132" height="10" rx="5" fill="${fg}" opacity="0.65"/>
      <rect x="562" y="514" width="120" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
    `;
  } else if (variant === 1) {
    // Bold centered showcase
    body = `
      <rect x="328" y="76" width="144" height="24" rx="12" fill="${surface}" stroke="${line}"/>
      <text x="400" y="92" text-anchor="middle" fill="${accent}" font-family="ui-monospace,monospace" font-size="10">${tag}</text>
      <text x="400" y="154" text-anchor="middle" fill="${fg}" font-family="system-ui,sans-serif" font-weight="600" font-size="46" letter-spacing="-0.03em">${title}</text>
      <rect x="230" y="176" width="340" height="9" rx="4.5" fill="${muted}" opacity="0.42"/>
      <rect x="326" y="206" width="148" height="38" rx="19" fill="${accent}"/>
      <rect x="76" y="274" width="648" height="278" rx="18" fill="${surface}" stroke="${line}"/>
      <rect x="98" y="296" width="388" height="234" rx="12" fill="${accent}" opacity="0.16"/>
      <circle cx="290" cy="402" r="78" fill="${accent}" opacity="0.34"/>
      <rect x="506" y="296" width="196" height="110" rx="12" fill="${soft}" opacity="0.24"/>
      <rect x="506" y="420" width="196" height="110" rx="12" fill="${bg}" stroke="${line}"/>
      <rect x="526" y="446" width="84" height="9" rx="4.5" fill="${fg}" opacity="0.72"/>
      <rect x="526" y="468" width="136" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
      <rect x="526" y="488" width="112" height="7" rx="3.5" fill="${muted}" opacity="0.3"/>
    `;
  } else if (variant === 2) {
    // Dashboard / product interface
    body = `
      <rect x="0" y="44" width="176" height="556" fill="${surface}"/>
      <line x1="176" y1="44" x2="176" y2="600" stroke="${line}"/>
      <rect x="24" y="74" width="112" height="12" rx="6" fill="${fg}" opacity="0.78"/>
      <rect x="24" y="114" width="128" height="30" rx="8" fill="${accent}" opacity="0.18"/>
      <rect x="36" y="125" width="76" height="8" rx="4" fill="${accent}"/>
      <rect x="36" y="166" width="90" height="8" rx="4" fill="${muted}" opacity="0.45"/>
      <rect x="36" y="202" width="104" height="8" rx="4" fill="${muted}" opacity="0.35"/>
      <rect x="36" y="238" width="82" height="8" rx="4" fill="${muted}" opacity="0.35"/>
      <rect x="36" y="274" width="96" height="8" rx="4" fill="${muted}" opacity="0.35"/>
      <text x="212" y="96" fill="${fg}" font-family="system-ui,sans-serif" font-weight="600" font-size="26" letter-spacing="-0.02em">${title}</text>
      <rect x="212" y="122" width="172" height="92" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="400" y="122" width="172" height="92" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="588" y="122" width="172" height="92" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="232" y="146" width="60" height="8" rx="4" fill="${muted}" opacity="0.5"/>
      <rect x="232" y="168" width="94" height="22" rx="6" fill="${fg}" opacity="0.82"/>
      <rect x="420" y="146" width="72" height="8" rx="4" fill="${muted}" opacity="0.5"/>
      <rect x="420" y="168" width="84" height="22" rx="6" fill="${accent}"/>
      <rect x="608" y="146" width="68" height="8" rx="4" fill="${muted}" opacity="0.5"/>
      <rect x="608" y="168" width="100" height="22" rx="6" fill="${fg}" opacity="0.72"/>
      <rect x="212" y="236" width="548" height="228" rx="14" fill="${surface}" stroke="${line}"/>
      <path d="M242 420 L312 372 L386 388 L466 312 L548 340 L632 276 L728 302" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M242 420 L312 372 L386 388 L466 312 L548 340 L632 276 L728 302 L728 438 L242 438 Z" fill="${accent}" opacity="0.12"/>
      <rect x="212" y="484" width="548" height="84" rx="12" fill="${surface}" stroke="${line}"/>
      <rect x="236" y="510" width="150" height="9" rx="4.5" fill="${fg}" opacity="0.65"/>
      <rect x="236" y="534" width="260" height="7" rx="3.5" fill="${muted}" opacity="0.4"/>
      <rect x="652" y="508" width="82" height="32" rx="16" fill="${accent}" opacity="0.22"/>
    `;
  } else {
    // Editorial grid gallery
    body = `
      <text x="52" y="102" fill="${fg}" font-family="Georgia,serif" font-size="38" letter-spacing="-0.02em">${title}</text>
      <rect x="600" y="76" width="148" height="36" rx="18" fill="${fg}"/>
      <rect x="52" y="140" width="336" height="260" rx="16" fill="${accent}" opacity="0.24"/>
      <circle cx="176" cy="240" r="64" fill="${accent}" opacity="0.52"/>
      <rect x="76" y="346" width="156" height="12" rx="6" fill="${fg}" opacity="0.78"/>
      <rect x="76" y="368" width="212" height="8" rx="4" fill="${muted}" opacity="0.45"/>
      <rect x="412" y="140" width="160" height="120" rx="14" fill="${soft}" opacity="0.3"/>
      <rect x="588" y="140" width="160" height="120" rx="14" fill="${surface}" stroke="${line}"/>
      <rect x="412" y="280" width="336" height="120" rx="14" fill="${surface}" stroke="${line}"/>
      <rect x="436" y="308" width="120" height="10" rx="5" fill="${accent}"/>
      <rect x="436" y="332" width="248" height="9" rx="4.5" fill="${fg}" opacity="0.72"/>
      <rect x="436" y="354" width="194" height="7" rx="3.5" fill="${muted}" opacity="0.42"/>
      <rect x="52" y="424" width="216" height="132" rx="14" fill="${surface}" stroke="${line}"/>
      <rect x="292" y="424" width="216" height="132" rx="14" fill="${surface}" stroke="${line}"/>
      <rect x="532" y="424" width="216" height="132" rx="14" fill="${surface}" stroke="${line}"/>
      <rect x="76" y="448" width="168" height="62" rx="8" fill="${soft}" opacity="0.2"/>
      <rect x="316" y="448" width="168" height="62" rx="8" fill="${accent}" opacity="0.2"/>
      <rect x="556" y="448" width="168" height="62" rx="8" fill="${muted}" opacity="0.18"/>
      <rect x="76" y="524" width="112" height="8" rx="4" fill="${fg}" opacity="0.65"/>
      <rect x="316" y="524" width="128" height="8" rx="4" fill="${fg}" opacity="0.65"/>
      <rect x="556" y="524" width="96" height="8" rx="4" fill="${fg}" opacity="0.65"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="bg_${safeId(spec.id)}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="${isLightHex(bg) ? '#EBE8DF' : '#0B0C0E'}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg_${safeId(spec.id)})"/>
  ${commonHeader}
  ${body}
</svg>`;
}

export function saveSpecimenSvg(spec: CardSpec): string {
  if (!fs.existsSync(IMG_DIR)) fs.mkdirSync(IMG_DIR, { recursive: true });
  const file = `${safeId(spec.id)}.svg`;
  const svg = generateSpecimenSvg(spec);
  fs.writeFileSync(path.join(IMG_DIR, file), svg, 'utf8');
  return `/img/${file}`;
}
