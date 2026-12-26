import fs from 'fs';
import path from 'path';
import type { SeoAuditReport, SeoCheckItem, WebsiteBuild, WebsiteKind } from '../src/types.ts';

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function schemaTypeForKind(kind?: WebsiteKind): string {
  switch (kind) {
    case 'shop':
      return 'Store';
    case 'app':
      return 'SoftwareApplication';
    case 'portfolio':
      return 'Person';
    case 'landing':
      return 'WebSite';
    case 'booking':
    case 'business':
    default:
      return 'LocalBusiness';
  }
}

export function buildSeoPromptClause(opts: {
  enabled: boolean;
  brandName: string;
  kind?: WebsiteKind;
  lang: string;
  keyword?: string;
  location?: string;
}): string {
  if (!opts.enabled) return '';
  const schemaType = schemaTypeForKind(opts.kind);
  const isArabic = /^arabic$/i.test(opts.lang);
  const focus = [opts.keyword?.trim(), opts.location?.trim()].filter(Boolean).join(' in ');

  return `SEO & AEO (Answer Engine Optimization) — REQUIRED:
- Craft a compelling, branded <title> between 30 and 60 characters${focus ? ` incorporating "${focus}"` : ''}.
- Add <meta name="description" content="..."> between 120 and 160 characters summarizing the value proposition with a clear call to action.
- Add <link rel="canonical" href="https://example.com/"> (automatically replaced with the live URL on publish), plus complete OpenGraph (og:type, og:title, og:description, og:site_name) and Twitter Card tags (twitter:card="summary_large_image", twitter:title, twitter:description).
- Use semantic HTML5 landmarks (<header>, <main>, <section>, <article>, <footer>), strictly ONE <h1> on the page, logical <h2>/<h3> hierarchy, and descriptive alt text on every <img>.
- AEO Quick Answer: Right under the hero (or woven naturally into the opening section), include a concise 40–60 word direct summary answering what "${opts.brandName}" does, who it serves, and why to choose it.
- AEO FAQ Section: Include a visible FAQ section with 4–5 real, question-style headings (ending with "?" or "؟" in Arabic) and crisp, factual 35–60 word answers written for humans and AI answer engines.
- Structured Data (JSON-LD): Include valid <script type="application/ld+json"> inside <head> containing both:
  1. A "${schemaType}" entity for "${opts.brandName}" (name, description${opts.location ? `, areaServed/address for "${opts.location}"` : ''}).
  2. A "FAQPage" schema whose mainEntity questions & acceptedAnswer text mirror the visible FAQ section.
- Keep all SEO/AEO meta tags, FAQ content, and JSON-LD in natural ${isArabic ? 'Arabic (matching dir="rtl")' : opts.lang}.`;
}

export function resolveBaseUrl(build: WebsiteBuild, fallbackOrigin = ''): string {
  if (build.cloudflareDomain) {
    return `https://${build.cloudflareDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  }
  if (build.cloudflareUrl) {
    return build.cloudflareUrl.replace(/\/+$/, '');
  }
  if (build.netlifyUrl) {
    return build.netlifyUrl.replace(/\/+$/, '');
  }
  if (fallbackOrigin) {
    return `${fallbackOrigin.replace(/\/+$/, '')}${build.previewUrl.replace(/\/+$/, '')}`;
  }
  return `https://${build.lead}.pages.dev`;
}

export function refreshCanonicalInHtml(htmlPath: string, canonicalUrl: string): boolean {
  try {
    if (!fs.existsSync(htmlPath)) return false;
    let html = fs.readFileSync(htmlPath, 'utf8');
    const url = canonicalUrl.endsWith('/') ? canonicalUrl : `${canonicalUrl}/`;
    const safeUrl = url.replace(/"/g, '&quot;');

    if (/<link[^>]+rel=["']canonical["'][^>]*>/i.test(html)) {
      html = html.replace(
        /<link[^>]+rel=["']canonical["'][^>]*>/i,
        `<link rel="canonical" href="${safeUrl}" />`
      );
    } else if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${safeUrl}" />\n</head>`);
    }

    if (/<meta[^>]+property=["']og:url["'][^>]*>/i.test(html)) {
      html = html.replace(
        /<meta[^>]+property=["']og:url["'][^>]*>/i,
        `<meta property="og:url" content="${safeUrl}" />`
      );
    } else if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `  <meta property="og:url" content="${safeUrl}" />\n</head>`);
    }

    fs.writeFileSync(htmlPath, html, 'utf8');
    return true;
  } catch {
    return false;
  }
}

function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? stripTags(m[1]) : '';
}

function extractMeta(html: string, attr: 'name' | 'property', key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const r1 = new RegExp(`<meta[^>]+${attr}=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`, 'i');
  const r2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+${attr}=["']${escaped}["'][^>]*>`, 'i');
  const m = html.match(r1) || html.match(r2);
  return m ? m[1].trim() : '';
}

function extractJsonLd(html: string): { blocks: unknown[]; invalidCount: number; types: string[]; faqs: { q: string; a: string }[] } {
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const blocks: unknown[] = [];
  const types = new Set<string>();
  const faqs: { q: string; a: string }[] = [];
  let invalidCount = 0;

  const inspectNode = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(inspectNode);
      return;
    }
    const rec = node as Record<string, unknown>;
    if (typeof rec['@type'] === 'string') types.add(rec['@type']);
    else if (Array.isArray(rec['@type'])) rec['@type'].forEach((t) => typeof t === 'string' && types.add(t));
    if (Array.isArray(rec['@graph'])) rec['@graph'].forEach(inspectNode);
    if (Array.isArray(rec['mainEntity'])) {
      for (const item of rec['mainEntity']) {
        if (item && typeof item === 'object') {
          const qa = item as Record<string, unknown>;
          const q = typeof qa.name === 'string' ? qa.name.trim() : '';
          const ansObj = qa.acceptedAnswer as Record<string, unknown> | undefined;
          const a = typeof ansObj?.text === 'string' ? ansObj.text.trim() : '';
          if (q && a) faqs.push({ q, a });
        }
      }
    }
  };

  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      blocks.push(parsed);
      inspectNode(parsed);
    } catch {
      invalidCount++;
    }
  }

  return { blocks, invalidCount, types: Array.from(types), faqs };
}

function extractHeadings(html: string, tag: 'h1' | 'h2' | 'h3'): string[] {
  const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = r.exec(html)) !== null) {
    const text = stripTags(m[1]);
    if (text) out.push(text);
  }
  return out;
}

export function generateSeoFiles(opts: {
  siteDir: string;
  build: WebsiteBuild;
  brief?: string;
  baseUrl?: string;
}): { robotsTxt: string; sitemapXml: string; llmsTxt: string } {
  fs.mkdirSync(opts.siteDir, { recursive: true });
  const baseUrl = (opts.baseUrl || resolveBaseUrl(opts.build)).replace(/\/+$/, '');
  const htmlPath = path.join(opts.siteDir, 'index.html');
  const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';

  const pageTitle = extractTitle(html) || opts.build.name;
  const pageDesc =
    extractMeta(html, 'name', 'description') ||
    (opts.brief || opts.build.notes || `Official website for ${opts.build.name}.`).replace(/\s+/g, ' ').trim().slice(0, 160);
  const h2s = extractHeadings(html, 'h2').slice(0, 10);
  const { faqs } = extractJsonLd(html);

  // 1. robots.txt — welcomes search & AI answer engines
  const robotsTxt = [
    'User-agent: *',
    'Allow: /',
    '',
    '# AI Answer & Search Engines',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');

  // 2. sitemap.xml
  const lastmod = new Date().toISOString().slice(0, 10);
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${escapeXml(`${baseUrl}/`)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');

  // 3. llms.txt — clean Markdown summary for AI answer engines
  const lines: string[] = [
    `# ${opts.build.name}`,
    '',
    `> ${pageDesc}`,
    '',
    `- **Website:** ${baseUrl}/`,
    `- **Language:** ${opts.build.lang || 'English'}`,
  ];
  if (opts.build.seoKeyword) lines.push(`- **Primary Focus:** ${opts.build.seoKeyword}`);
  if (opts.build.seoLocation) lines.push(`- **Location / Area Served:** ${opts.build.seoLocation}`);
  if (opts.build.kind) lines.push(`- **Category:** ${opts.build.kind}`);
  lines.push(`- **Title:** ${pageTitle}`);

  if (h2s.length > 0) {
    lines.push('', '## Key Sections');
    for (const h of h2s) lines.push(`- ${h}`);
  }

  if (faqs.length > 0) {
    lines.push('', '## Frequently Asked Questions');
    for (const f of faqs.slice(0, 8)) {
      lines.push('', `### ${f.q}`, f.a);
    }
  } else if (opts.brief) {
    lines.push('', '## Overview', opts.brief.replace(/\s+/g, ' ').trim().slice(0, 600));
  }

  const llmsTxt = `${lines.join('\n')}\n`;

  fs.writeFileSync(path.join(opts.siteDir, 'robots.txt'), robotsTxt, 'utf8');
  fs.writeFileSync(path.join(opts.siteDir, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(opts.siteDir, 'llms.txt'), llmsTxt, 'utf8');

  return { robotsTxt, sitemapXml, llmsTxt };
}

export function auditSiteSeo(siteDir: string, build: WebsiteBuild): SeoAuditReport {
  const htmlPath = path.join(siteDir, 'index.html');
  const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';
  const title = extractTitle(html);
  const description = extractMeta(html, 'name', 'description');
  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["'][^>]*>/i);
  const canonical = canonicalMatch ? canonicalMatch[1].trim() : '';
  const ogTitle = extractMeta(html, 'property', 'og:title');
  const ogDesc = extractMeta(html, 'property', 'og:description');
  const twitterCard = extractMeta(html, 'name', 'twitter:card');

  const h1s = extractHeadings(html, 'h1');
  const h2s = extractHeadings(html, 'h2');
  const h3s = extractHeadings(html, 'h3');
  const faqHeadingCount = [...h2s, ...h3s].filter((h) => /[?؟]$|\bfaq\b|frequently asked|الأسئلة الشائعة/i.test(h)).length;

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const imgsWithAlt = imgTags.filter((tag) => /\balt=["'][^"']+["']/i.test(tag)).length;

  const jsonLd = extractJsonLd(html);
  const hasRobots = fs.existsSync(path.join(siteDir, 'robots.txt'));
  const hasSitemap = fs.existsSync(path.join(siteDir, 'sitemap.xml'));
  const hasLlms = fs.existsSync(path.join(siteDir, 'llms.txt'));

  const readFileOrUndef = (name: string) => {
    const p = path.join(siteDir, name);
    try {
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : undefined;
    } catch {
      return undefined;
    }
  };

  const checks: SeoCheckItem[] = [
    {
      id: 'title',
      label: 'Page title',
      category: 'seo',
      status: title.length >= 25 && title.length <= 65 ? 'pass' : title.length > 0 ? 'warn' : 'fail',
      detail: title ? `${title.length} chars — "${title.slice(0, 60)}"` : 'Missing <title> tag.',
    },
    {
      id: 'description',
      label: 'Meta description',
      category: 'seo',
      status: description.length >= 100 && description.length <= 165 ? 'pass' : description.length > 0 ? 'warn' : 'fail',
      detail: description ? `${description.length} chars (ideal: 120–160).` : 'Missing meta description.',
    },
    {
      id: 'canonical',
      label: 'Canonical URL',
      category: 'seo',
      status: canonical ? 'pass' : 'warn',
      detail: canonical ? canonical : 'Add a canonical link (auto-filled on publish).',
    },
    {
      id: 'social',
      label: 'OpenGraph & Twitter cards',
      category: 'seo',
      status: ogTitle && ogDesc && twitterCard ? 'pass' : ogTitle || ogDesc || twitterCard ? 'warn' : 'fail',
      detail: ogTitle && ogDesc && twitterCard ? 'og:title, og:description, and twitter:card present.' : 'Incomplete social preview meta tags.',
    },
    {
      id: 'h1',
      label: 'Single H1 heading',
      category: 'seo',
      status: h1s.length === 1 ? 'pass' : h1s.length > 1 ? 'warn' : 'fail',
      detail: h1s.length === 1 ? `1 H1: "${h1s[0].slice(0, 50)}"` : `Found ${h1s.length} H1 tags (recommended: 1).`,
    },
    {
      id: 'alt',
      label: 'Image alt text',
      category: 'seo',
      status: imgTags.length === 0 || imgsWithAlt === imgTags.length ? 'pass' : imgsWithAlt > 0 ? 'warn' : 'fail',
      detail: imgTags.length === 0 ? 'No <img> tags (SVG/CSS visuals only).' : `${imgsWithAlt}/${imgTags.length} images have descriptive alt text.`,
    },
    {
      id: 'jsonld',
      label: 'Schema.org JSON-LD',
      category: 'aeo',
      status: jsonLd.invalidCount > 0 ? 'fail' : jsonLd.types.length > 0 ? 'pass' : 'fail',
      detail:
        jsonLd.invalidCount > 0
          ? `${jsonLd.invalidCount} invalid JSON-LD block(s) found.`
          : jsonLd.types.length > 0
            ? `Valid schemas: ${jsonLd.types.join(', ')}`
            : 'No JSON-LD structured data found.',
    },
    {
      id: 'faq',
      label: 'FAQ & answer-ready copy',
      category: 'aeo',
      status: jsonLd.faqs.length >= 3 || faqHeadingCount >= 3 ? 'pass' : jsonLd.faqs.length > 0 || faqHeadingCount > 0 ? 'warn' : 'fail',
      detail:
        jsonLd.faqs.length > 0
          ? `${jsonLd.faqs.length} FAQ schema Q&A pairs ready for AI Overviews.`
          : faqHeadingCount > 0
            ? `${faqHeadingCount} question/FAQ headings detected.`
            : 'Add a question-based FAQ section + FAQPage schema.',
    },
    {
      id: 'robots',
      label: 'robots.txt (AI bots allowed)',
      category: 'files',
      status: hasRobots ? 'pass' : 'fail',
      detail: hasRobots ? 'Allows search & AI answer crawlers.' : 'Not generated yet.',
    },
    {
      id: 'sitemap',
      label: 'sitemap.xml',
      category: 'files',
      status: hasSitemap ? 'pass' : 'fail',
      detail: hasSitemap ? `Ready for ${resolveBaseUrl(build)}/sitemap.xml` : 'Not generated yet.',
    },
    {
      id: 'llms',
      label: 'llms.txt (AI summary)',
      category: 'files',
      status: hasLlms ? 'pass' : 'fail',
      detail: hasLlms ? 'Clean Markdown entity summary for answer engines.' : 'Not generated yet.',
    },
  ];

  const weights: Record<SeoCheckItem['status'], number> = { pass: 1, warn: 0.55, fail: 0 };
  const score = Math.round((checks.reduce((acc, c) => acc + weights[c.status], 0) / checks.length) * 100);

  return {
    score,
    title,
    description,
    canonical,
    schemaTypes: jsonLd.types,
    faqCount: Math.max(jsonLd.faqs.length, faqHeadingCount),
    checks,
    files: {
      robots: hasRobots,
      sitemap: hasSitemap,
      llms: hasLlms,
    },
    robotsContent: readFileOrUndef('robots.txt'),
    sitemapContent: readFileOrUndef('sitemap.xml'),
    llmsContent: readFileOrUndef('llms.txt'),
    robotsUrl: hasRobots ? `${build.previewUrl.replace(/\/+$/, '')}/robots.txt` : undefined,
    sitemapUrl: hasSitemap ? `${build.previewUrl.replace(/\/+$/, '')}/sitemap.xml` : undefined,
    llmsUrl: hasLlms ? `${build.previewUrl.replace(/\/+$/, '')}/llms.txt` : undefined,
  };
}
