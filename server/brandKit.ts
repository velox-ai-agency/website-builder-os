import type { BrandKit } from '../src/types.ts';

function normalizeHex(raw: string): string | null {
  const h = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(h)) return h;
  if (/^#[0-9A-F]{3}$/.test(h)) {
    return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  }
  return null;
}

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  return (0.299 * r + 0.587 * g + 0.114) / 255;
}

function saturation(hex: string): number {
  const r = (parseInt(hex.slice(1, 3), 16) || 0) / 255;
  const g = (parseInt(hex.slice(3, 5), 16) || 0) / 255;
  const b = (parseInt(hex.slice(5, 7), 16) || 0) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

export function extractBrandKit(html: string, direction = ''): BrandKit {
  const combined = `${html}\n${direction}`;
  const rawMatches = combined.match(/#[0-9a-fA-F]{3,6}\b/g) || [];
  const freq = new Map<string, number>();
  for (const m of rawMatches) {
    const norm = normalizeHex(m);
    if (!norm) continue;
    freq.set(norm, (freq.get(norm) || 0) + 1);
  }

  // Deduplicate keeping most frequent colors
  const sorted = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);

  const pickHex = (predicate: (h: string) => boolean, used: Set<string>, fallback?: string): string | undefined => {
    const found = sorted.find((h) => !used.has(h) && predicate(h));
    if (found) {
      used.add(found);
      return found;
    }
    if (fallback && !used.has(fallback)) {
      used.add(fallback);
      return fallback;
    }
    return undefined;
  };

  const used = new Set<string>();
  const accent = pickHex((h) => saturation(h) > 0.35 && luminance(h) > 0.15 && luminance(h) < 0.85, used, '#FF4F2E');
  const darkInk = pickHex((h) => luminance(h) < 0.25, used, '#111214');
  const lightCanvas = pickHex((h) => luminance(h) > 0.82, used, '#F4F3EE');
  const surface = pickHex((h) => luminance(h) > 0.12 && luminance(h) < 0.94, used);
  const muted = pickHex((h) => saturation(h) < 0.22 && luminance(h) >= 0.28 && luminance(h) <= 0.72, used);
  const extra = pickHex(() => true, used);

  const colors: { role: string; hex: string }[] = [];
  if (lightCanvas) colors.push({ role: 'Canvas', hex: lightCanvas });
  if (darkInk) colors.push({ role: 'Ink / Base', hex: darkInk });
  if (accent) colors.push({ role: 'Accent', hex: accent });
  if (surface) colors.push({ role: 'Surface', hex: surface });
  if (muted) colors.push({ role: 'Muted', hex: muted });
  if (extra && colors.length < 6) colors.push({ role: 'Highlight', hex: extra });

  // Extract Google Font families from <link href="...fonts.googleapis.com/css2?family=...">
  const fontSet = new Set<string>();
  const gfRegex = /fonts\.googleapis\.com\/css2?\?[^"'>\s]+/gi;
  let match: RegExpExecArray | null;
  while ((match = gfRegex.exec(html))) {
    const famMatches = match[0].match(/family=([^&:]+)/gi) || [];
    for (const fm of famMatches) {
      const cleaned = decodeURIComponent(fm.replace(/^family=/i, '')).replace(/\+/g, ' ').trim();
      if (cleaned) fontSet.add(cleaned);
    }
  }
  const fontList = Array.from(fontSet).slice(0, 3);
  const fonts: { role: string; family: string }[] = [];
  if (fontList[0]) fonts.push({ role: 'Display / Primary', family: fontList[0] });
  if (fontList[1]) fonts.push({ role: 'Body / Pairing', family: fontList[1] });
  if (fontList[2]) fonts.push({ role: 'Mono / Accent', family: fontList[2] });
  if (fonts.length === 0) {
    fonts.push({ role: 'Display / Primary', family: 'System Sans' });
  }

  // Detect dominant border-radius token
  const radMatch = html.match(/border-radius\s*:\s*([0-9]+px)/i);
  const radius = radMatch ? radMatch[1] : '12px';

  const cssVariables = [
    ':root {',
    ...colors.map((c) => `  --brand-${c.role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}: ${c.hex};`),
    ...fonts.map((f) => `  --font-${f.role.toLowerCase().split(' ')[0]}: "${f.family}", sans-serif;`),
    `  --radius-base: ${radius};`,
    '}',
  ].join('\n');

  return { colors, fonts, radius, cssVariables };
}
