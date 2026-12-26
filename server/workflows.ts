import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  SITES_DIR,
  getRun,
  saveRun,
  getBuild,
  saveBuild,
  listRuns,
  listBuilds,
  listClients,
  saveClients,
  getMission,
  saveMission,
  getKeys,
  getSettings,
  getChatMessages,
  saveChatMessages,
  safeId,
  resolveSafe,
  UPLOADS_DIR,
  readSerpCache,
  writeSerpCache,
} from './store.ts';
import { askJson, askText, hasGeminiKey, sanitizeError, stripHtmlFence } from './ai.ts';
import { saveSpecimenSvg, generateSpecimenSvg } from './svgCards.ts';
import { buildGflowCommand, runGflowImage } from './gflow.ts';
import { generateWithStitch } from './stitch.ts';
import { buildSeoPromptClause, generateSeoFiles } from './seo.ts';
import type {
  Run,
  Find,
  Scout,
  DesignQuestion,
  WebsiteBuild,
  CopyCheckResult,
  DesignSuggestion,
  ClientRecord,
  VenariMessage,
  WebsiteKind,
  SourceKey,
  BuildStyle,
  PhotoMode,
} from '../src/types.ts';

const SITE_GENERATION_TIMEOUT_MS = 480_000;
const activeControllers = new Map<string, { stopped: boolean }>();

function newController(key: string) {
  const ctrl = { stopped: false };
  activeControllers.set(key, ctrl);
  return ctrl;
}

export function stopTask(key: string): void {
  const ctrl = activeControllers.get(key);
  if (ctrl) ctrl.stopped = true;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

export function checkHtmlCopy(html: string): CopyCheckResult {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const emDashes = (text.match(/—/g) || []).length;
  const stockList = [
    'delve',
    'tapestry',
    'elevate your',
    'unleash',
    'unlock your',
    'game-changer',
    'revolutionize',
    'seamless experience',
    'cutting-edge',
    'empowering',
    'holistic',
    'synergy',
  ];
  const lower = text.toLowerCase();
  const stockWords = stockList.filter((w) => lower.includes(w));
  const wordCount = text ? text.split(/\s+/).length : 0;
  const notes: string[] = [];
  if (emDashes === 0) notes.push('Clean punctuation with no em-dashes.');
  else notes.push(`Found ${emDashes} em-dash${emDashes === 1 ? '' : 'es'} in visible copy.`);
  if (stockWords.length === 0) notes.push('No cliché stock phrases detected.');
  else notes.push(`Consider tightening: ${stockWords.join(', ')}.`);
  return {
    passed: emDashes === 0 && stockWords.length === 0,
    emDashes,
    stockWords,
    wordCount,
    notes,
  };
}

function ensureSiteDir(lead: string, ver: number): string {
  const dir = path.join(SITES_DIR, safeId(lead), `v${ver}`);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function startSearchRun(runId: string, opts?: { more?: boolean; extraNote?: string }): void {
  const run = getRun(runId);
  if (!run) return;
  const ctrl = newController(`run:${runId}`);

  const sources: SourceKey[] = run.sources.length ? run.sources : ['pinterest', 'research'];
  const isMore = Boolean(opts?.more);

  run.status = 'searching';
  run.error = undefined;
  if (!isMore) {
    run.stage = 2;
    run.scouts = [
      { id: 'sc-1', source: sources[0], label: 'Hero & Layout', angle: 'Strong opening composition and rhythm', query: '', status: 'waiting', found: 0, picks: 0 },
      { id: 'sc-2', source: sources[sources.length > 1 ? 1 : 0], label: 'Editorial Type', angle: 'Distinctive serif and sans pairings', query: '', status: 'waiting', found: 0, picks: 0 },
      { id: 'sc-3', source: sources[0], label: 'Proof & Trust', angle: 'Credibility sections and real voices', query: '', status: 'waiting', found: 0, picks: 0 },
      { id: 'sc-4', source: sources[sources.length > 1 ? 1 : 0], label: 'Offer & Action', angle: 'Clear calls to action and structure', query: '', status: 'waiting', found: 0, picks: 0 },
      { id: 'sc-5', source: sources[sources.length > 2 ? 2 : 0], label: 'Colour & Craft', angle: 'Restrained palettes and spacing', query: '', status: 'waiting', found: 0, picks: 0 },
      { id: 'sc-6', source: sources[sources.length > 1 ? 1 : 0], label: 'Atmosphere', angle: 'Overall brand mood and polish', query: '', status: 'waiting', found: 0, picks: 0 },
    ];
  }
  saveRun(run);

  (async () => {
    try {
      const serpKey = getKeys().serpapi?.trim();
      if (serpKey) {
        const STOP_WORDS = new Set([
          'a', 'an', 'the', 'for', 'in', 'of', 'to', 'on', 'at', 'by', 'with', 'from', 'as', 'is', 'are',
          'and', 'or', 'that', 'this', 'which', 'who', 'be', 'it', 'its', 'my', 'our', 'your', 'new',
          'website', 'site', 'web', 'page', 'pages', 'homepage', 'landing', 'app', 'platform', 'company',
          'business', 'online', 'feels', 'feel', 'looks', 'look', 'make', 'build', 'create', 'want', 'need',
          'design', 'designs', 'modern', 'nice', 'good', 'great', 'best', 'clean', 'clear', 'simple',
          'egypt', 'usa', 'uk', 'london', 'dubai', 'cairo', 'paris', 'berlin', 'tokyo', 'india', 'europe',
        ]);
        const extractTerms = (raw: string, max = 5): string[] => {
          const seen = new Set<string>();
          const out: string[] = [];
          const tokens = raw
            .toLowerCase()
            .replace(/[^\w\s\-]/g, ' ')
            .split(/\s+/)
            .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
          for (const w of tokens) {
            const stem = w.replace(/(ers|er|ing|es|s)$/, '');
            if (seen.has(w) || (stem.length >= 4 && seen.has(stem))) continue;
            seen.add(w);
            if (stem.length >= 4) seen.add(stem);
            out.push(w);
            if (out.length >= max) break;
          }
          return out;
        };

        const cleanBrief = (run.brief || run.type).replace(/[^\w\s\-&']/g, ' ').replace(/\s+/g, ' ').trim();
        const typeLabel = run.type.replace(/-/g, ' ');
        const extraNote = (opts?.extraNote || '').trim();
        const wordsHint = (run.words || '').trim();

        const coreTerms = extractTerms(`${cleanBrief} ${extraNote}`, 4);
        const styleTerms = extractTerms(wordsHint, 3).filter((t) => !coreTerms.includes(t));
        const topicStr = coreTerms.join(' ') || typeLabel;
        const styleStr = styleTerms.join(' ');
        const pageIdx = isMore ? Math.max(1, Math.floor((run.finds?.length || 12) / 12)) : 0;

        const onlyPinterest = sources.length === 1 && sources[0] === 'pinterest';
        const onlyMobbin = sources.length === 1 && sources[0] === 'mobbin';

        const queries: { q: string; src: SourceKey }[] = [
          {
            q: onlyPinterest
              ? `${topicStr} ${styleStr} website design site:pinterest.com`.replace(/\s+/g, ' ').trim()
              : `${topicStr} ${styleStr} website design UI mockup`.replace(/\s+/g, ' ').trim(),
            src: sources[0],
          },
          {
            q: onlyMobbin
              ? `${topicStr} landing page design site:mobbin.com`
              : `${topicStr} landing page design dribbble behance figma`.replace(/\s+/g, ' ').trim(),
            src: sources[sources.length > 1 ? 1 : 0],
          },
        ];

        const liveStart = getRun(runId);
        if (liveStart) {
          liveStart.scouts = liveStart.scouts.map((s, i) => ({
            ...s,
            status: i < 2 ? 'running' : 'waiting',
            query: queries[i % queries.length].q,
          }));
          saveRun(liveStart);
        }

        interface SerpImgResult {
          title?: string;
          link?: string;
          source?: string;
          thumbnail?: string;
          original?: string;
        }

        const fetched = await Promise.allSettled(
          queries.map(async (item) => {
            const cacheKey = `serp_img|v1|${item.q.toLowerCase().trim()}|${pageIdx}`;
            const cached = readSerpCache<SerpImgResult[]>(cacheKey);
            if (cached && cached.length > 0) {
              return { src: item.src, query: item.q, items: cached };
            }
            const url = new URL('https://serpapi.com/search.json');
            url.searchParams.set('engine', 'google_images');
            url.searchParams.set('q', item.q);
            url.searchParams.set('ijn', String(pageIdx));
            url.searchParams.set('safe', 'active');
            url.searchParams.set('api_key', serpKey);
            const r = await fetch(url.toString(), { signal: AbortSignal.timeout(35000) });
            if (!r.ok) {
              const txt = await r.text().catch(() => '');
              throw new Error(`SerpAPI HTTP ${r.status}${txt ? `: ${txt.slice(0, 120)}` : ''}`);
            }
            const data = (await r.json()) as { images_results?: SerpImgResult[]; error?: string };
            if (data.error) throw new Error(data.error);
            const items = data.images_results || [];
            if (items.length > 0) writeSerpCache(cacheKey, items);
            return { src: item.src, query: item.q, items };
          })
        );

        if (ctrl.stopped) return;

        const cur = getRun(runId);
        if (!cur) return;

        const BLOCK_NOISE = /\b(real estate|news|times\.com|wikipedia|reddit|quora|facebook|instagram|linkedin|tiktok|youtube|season 20\d\d|guide:|top \d+ .* exporters|browse thousands)\b/i;
        const DESIGN_HOSTS = /(figma|dribbble|behance|awwwards|pinterest|webflow|framer|mobbin|godly|siteinspire|lapa\.ninja|land-book|nicepage|themeforest|ui8|muz\.li)/i;
        const DESIGN_WORDS = /\b(ui|ux|web|website|landing|template|mockup|kit|layout|homepage|hero|design|theme|figma|framer|webflow|wordpress)\b/i;

        const scoreItem = (it: SerpImgResult): number => {
          const hay = `${it.title || ''} ${it.source || ''} ${it.link || ''}`.toLowerCase();
          if (BLOCK_NOISE.test(hay)) return -100;
          let score = 0;
          let topicHits = 0;
          for (const term of coreTerms) {
            const stem = term.length >= 4 ? term.slice(0, 4) : term;
            if (hay.includes(term) || hay.includes(stem)) {
              score += 18;
              topicHits++;
            }
          }
          if (DESIGN_HOSTS.test(it.link || '') || DESIGN_HOSTS.test(it.source || '')) score += 22;
          if (DESIGN_WORDS.test(it.title || '')) score += 14;
          for (const st of styleTerms) {
            if (hay.includes(st)) score += 6;
          }
          // Penalize results that match zero topic keywords
          if (coreTerms.length > 0 && topicHits === 0) score -= 25;
          // Prefer specific project pages over generic category tags
          if (/\/tags\/|\/search\//.test(it.link || '')) score -= 12;
          return score;
        };

        const seenUrls = new Set(cur.finds.map((f) => f.url));
        const buckets: { item: SerpImgResult; src: SourceKey; query: string; score: number; host: string }[][] = [];
        let lastSerpErr = '';

        for (const res of fetched) {
          if (res.status === 'rejected') {
            lastSerpErr = sanitizeError(res.reason);
            continue;
          }
          const bucket: { item: SerpImgResult; src: SourceKey; query: string; score: number; host: string }[] = [];
          for (const it of res.value.items) {
            const link = (it.link || '').trim();
            const thumb = (it.thumbnail || it.original || '').trim();
            if (!link || !/^https?:\/\//i.test(link)) continue;
            if (!thumb || !/^https?:\/\//i.test(thumb)) continue;
            if (seenUrls.has(link)) continue;
            const sc = scoreItem(it);
            if (sc < 0) continue;
            seenUrls.add(link);
            let host = 'reference.design';
            try {
              host = new URL(link).hostname.replace(/^www\./, '');
            } catch {
              host = it.source || 'reference.design';
            }
            bucket.push({ item: it, src: res.value.src, query: res.value.query, score: sc, host });
          }
          bucket.sort((a, b) => b.score - a.score);
          buckets.push(bucket);
        }

        // Round-robin interleave ranked buckets with domain diversity cap (max 3 per host)
        const pool: { item: SerpImgResult; src: SourceKey; query: string; score: number }[] = [];
        const hostCount = new Map<string, number>();
        const maxLen = Math.max(0, ...buckets.map((b) => b.length));
        for (let r = 0; r < maxLen && pool.length < 16; r++) {
          for (const b of buckets) {
            const cand = b[r];
            if (!cand) continue;
            const hc = hostCount.get(cand.host) || 0;
            if (hc >= 3) continue;
            hostCount.set(cand.host, hc + 1);
            pool.push(cand);
          }
        }
        // If domain cap left fewer than 12, fill with remaining best-scored items
        if (pool.length < 12) {
          const pickedSet = new Set(pool.map((p) => p.item.link));
          const rest = buckets.flat().filter((c) => !pickedSet.has(c.item.link)).sort((a, b) => b.score - a.score);
          for (const c of rest) {
            if (pool.length >= 12) break;
            pool.push(c);
          }
        }

        if (pool.length === 0 && lastSerpErr) {
          throw new Error(`SerpAPI search failed: ${lastSerpErr}`);
        }

        if (pool.length > 0) {
          if (!isMore && (!cur.name || cur.name === 'New search')) {
            const derived = coreTerms.slice(0, 4).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            cur.name = derived || `${typeLabel} Design`;
          }

          const sections = ['hero', 'feel', 'proof', 'offer', 'action', 'pricing'];
          const addedFinds: Find[] = [];
          const pickedPool = pool.slice(0, 12);

          for (let i = 0; i < 6; i++) {
            if (ctrl.stopped) return;
            const scout = cur.scouts[i];
            if (!scout) continue;
            const slice = pickedPool.slice(i * 2, i * 2 + 2);
            const thumbs: string[] = [];

            for (let j = 0; j < slice.length; j++) {
              const { item, src } = slice[j];
              const fid = uid('find');
              const rawLink = (item.link || '').trim();
              let domain = 'reference.design';
              try {
                domain = new URL(rawLink).hostname.replace(/^www\./, '');
              } catch {
                domain = item.source || 'reference.design';
              }
              const imgUrl = (item.thumbnail || item.original || '').trim();
              const title = (item.title || domain).replace(/\s+/g, ' ').trim().slice(0, 72);
              const section = sections[(i + j) % sections.length];
              thumbs.push(imgUrl);

              addedFinds.push({
                id: fid,
                title,
                domain,
                url: rawLink,
                img: imgUrl,
                thumb: imgUrl,
                source: src,
                scout: scout.label,
                section,
                take: `${scout.label} reference sourced from ${domain} via SerpAPI.`,
                special: item.source ? `Real design result from ${item.source}` : `Found on ${domain}`,
                palette: ['#141518', '#F4F1EA', '#FF4F2E'],
                score: Math.max(76, 97 - addedFinds.length),
              });
            }

            scout.query = slice[0]?.query || queries[i % queries.length].q;
            scout.found = (isMore ? scout.found : 0) + slice.length;
            scout.thumbs = thumbs;
            scout.status = 'done';
            cur.scouts[i] = scout;
            saveRun(cur);
          }

          const fin = getRun(runId);
          if (!fin || ctrl.stopped) return;
          fin.finds = [...addedFinds, ...fin.finds];
          if (!isMore || fin.judgePicks.length < 5) {
            const topIds = addedFinds.slice(0, 5).map((f) => f.id);
            addedFinds.slice(0, 5).forEach((f) => { f.match = true; });
            fin.judgePicks = isMore ? Array.from(new Set([...fin.judgePicks, ...topIds])).slice(0, 8) : topIds;
            fin.scouts = fin.scouts.map((s) => ({
              ...s,
              picks: fin.finds.filter((f) => f.scout === s.label && fin.judgePicks.includes(f.id)).length,
            }));
          }
          fin.status = 'ready';
          fin.stage = 3;
          fin.finishedAt = new Date().toISOString();
          saveRun(fin);
          return;
        }
      }

      const model = getSettings().model || 'gemini-helium';
      const prompt = `You are Website Builder OS's design research director. Plan a 6-scout visual research search and curate real, tasteful web design references for this website project:

Project brief: "${run.brief}"
Website type: ${run.type}
Keywords/hints: "${run.words || 'none'}"
Sources selected: ${sources.join(', ')}
${opts?.extraNote ? `Additional focus requested: "${opts.extraNote}"` : ''}

Return JSON with:
- "runName": short memorable 2-4 word project title
- "scouts": array of exactly 6 objects, each with:
  - "label": short scout role (2-3 words)
  - "angle": one short sentence about what visual quality this scout seeks
  - "query": exact search query string
  - "candidates": array of 2 distinct design reference inspirations matching this angle, each with:
    - "title": crisp brand or design concept name (2-5 words, authentic, varied)
    - "domain": plausible website domain (e.g. "linear.app", "aesop.com", "studioform.co")
    - "url": full https:// URL for that site or design category
    - "section": one of "hero" | "action" | "proof" | "offer" | "feel" | "pricing" | "gallery"
    - "take": concrete 1-sentence layout or interaction detail worth borrowing
    - "special": short phrase on why this stands out
    - "palette": array of exactly 3 hex colors [backgroundHex, secondaryHex, accentHex] fitting the mood
- "topPicks": array of 5 strings naming which candidate titles best cover Hero, Main Action, Proof, Offer, and Feel together.`;

      const schema = {
        type: 'object',
        properties: {
          runName: { type: 'string' },
          scouts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                angle: { type: 'string' },
                query: { type: 'string' },
                candidates: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      domain: { type: 'string' },
                      url: { type: 'string' },
                      section: { type: 'string' },
                      take: { type: 'string' },
                      special: { type: 'string' },
                      palette: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['title', 'domain', 'url', 'section', 'take', 'special', 'palette'],
                  },
                },
              },
              required: ['label', 'angle', 'query', 'candidates'],
            },
          },
          topPicks: { type: 'array', items: { type: 'string' } },
        },
        required: ['runName', 'scouts', 'topPicks'],
      };

      // Mark scouts running gradually for live feel while Gemini responds
      const liveRun = getRun(runId);
      if (liveRun) {
        liveRun.scouts = liveRun.scouts.map((s, i) => ({ ...s, status: i < 2 ? 'running' : 'waiting' }));
        saveRun(liveRun);
      }

      const plan = await askJson<{
        runName: string;
        scouts: {
          label: string;
          angle: string;
          query: string;
          candidates: {
            title: string;
            domain: string;
            url: string;
            section: string;
            take: string;
            special: string;
            palette: string[];
          }[];
        }[];
        topPicks: string[];
      }>(prompt, schema, {
        model,
        systemInstruction:
          'You are an experienced art director curating high-craft website references. Return valid JSON only. Never invent fake error messages or placeholder lorem ipsum.',
      });

      if (ctrl.stopped) return;

      const cur = getRun(runId);
      if (!cur) return;
      if (!isMore && (!cur.name || cur.name === 'New search')) {
        cur.name = plan.runName || cur.brief.slice(0, 36);
      }

      const addedFinds: Find[] = [];
      let variantIdx = cur.finds.length;

      for (let i = 0; i < Math.min(plan.scouts.length, 6); i++) {
        if (ctrl.stopped) return;
        const ps = plan.scouts[i];
        const scoutId = `sc-${i + 1}`;
        const existingScout: Scout = cur.scouts[i] || {
          id: scoutId,
          source: sources[i % sources.length],
          label: ps.label,
          angle: ps.angle,
          query: ps.query,
          status: 'running',
          found: 0,
          picks: 0,
        };
        existingScout.label = ps.label || existingScout.label;
        existingScout.angle = ps.angle || existingScout.angle;
        existingScout.query = ps.query || cur.brief;
        existingScout.status = 'running';
        cur.scouts[i] = existingScout;
        saveRun(cur);

        const thumbs: string[] = [];
        for (const cand of ps.candidates || []) {
          const fid = uid('find');
          const imgPath = saveSpecimenSvg({
            id: fid,
            title: cand.title,
            domain: cand.domain,
            section: cand.section,
            kind: cur.type,
            palette: cand.palette,
            variant: variantIdx++,
          });
          thumbs.push(imgPath);
          const find: Find = {
            id: fid,
            title: cand.title,
            domain: cand.domain,
            url: cand.url.startsWith('http') ? cand.url : `https://${cand.domain}`,
            img: imgPath,
            thumb: imgPath,
            source: existingScout.source,
            scout: existingScout.label,
            section: cand.section,
            take: cand.take,
            special: cand.special,
            why: cand.special,
            palette: cand.palette,
            score: 85 + ((variantIdx * 3) % 14),
          };
          addedFinds.push(find);
        }
        existingScout.found = (isMore ? existingScout.found : 0) + (ps.candidates?.length || 0);
        existingScout.thumbs = thumbs;
        existingScout.status = 'done';
        cur.scouts[i] = existingScout;
        saveRun(cur);
      }

      const fin = getRun(runId);
      if (!fin || ctrl.stopped) return;
      fin.finds = [...addedFinds, ...fin.finds];

      // Pick the best 5 diverse references via topPicks match
      if (!isMore || fin.judgePicks.length < 5) {
        const wanted = (plan.topPicks || []).map((t) => t.toLowerCase());
        const pickedIds: string[] = [];
        for (const f of addedFinds) {
          if (pickedIds.length >= 5) break;
          if (wanted.some((w) => f.title.toLowerCase().includes(w) || w.includes(f.title.toLowerCase()))) {
            f.match = true;
            pickedIds.push(f.id);
          }
        }
        for (const f of addedFinds) {
          if (pickedIds.length >= 5) break;
          if (!pickedIds.includes(f.id)) {
            pickedIds.push(f.id);
          }
        }
        fin.judgePicks = isMore ? Array.from(new Set([...fin.judgePicks, ...pickedIds])).slice(0, 8) : pickedIds;
        // Mark scout picks counts
        fin.scouts = fin.scouts.map((s) => ({
          ...s,
          picks: fin.finds.filter((f) => f.scout === s.label && fin.judgePicks.includes(f.id)).length,
        }));
      }

      fin.status = 'ready';
      fin.stage = 3;
      fin.finishedAt = new Date().toISOString();
      saveRun(fin);
    } catch (err) {
      const cur = getRun(runId);
      if (!cur) return;
      cur.status = ctrl.stopped ? 'stopped' : 'error';
      cur.error = sanitizeError(err);
      cur.scouts = cur.scouts.map((s) => (s.status === 'running' || s.status === 'waiting' ? { ...s, status: cur.status === 'stopped' ? 'stopped' : 'failed' } : s));
      saveRun(cur);
    } finally {
      activeControllers.delete(`run:${runId}`);
    }
  })();
}

export function startQuestionsRun(runId: string, round = 1): void {
  const run = getRun(runId);
  if (!run) return;
  const ctrl = newController(`qa:${runId}`);
  run.questionStatus = 'thinking';
  run.questionError = undefined;
  run.questionRound = round;
  run.stage = 4;
  saveRun(run);

  (async () => {
    try {
      const loved = run.finds.filter((f) => run.loved.includes(f.id));
      const refsText = loved.length
        ? loved.map((f, i) => `${i + 1}. "${f.title}" (${f.section || 'layout'}) — ${f.take || f.special || ''}`).join('\n')
        : 'User selected no specific references yet.';
      const priorText = run.answers.length
        ? `Previous answers:\n${run.answers.map((a) => `- ${a.question}: ${[...a.selected, a.other].filter(Boolean).join(', ')}`).join('\n')}`
        : '';

      const prompt = `Write ${round > 1 ? '4 follow-up' : '5 focused'} design discovery questions for a client building a "${run.type}" website:
Project: "${run.brief}"
Loved references:
${refsText}
${priorText}

IMPORTANT RULES:
- Never ask about colours, palettes, or fonts.
- Ask about content priority, visitor action, proof/credibility, tone of voice, page structure, or reference details.
- Each question should have 3 to 4 crisp, plain-English option labels.
- Reference one of the loved designs by exact title when helpful ("refTitle").

Return JSON: { "questions": [{ "id", "text", "hint", "multi", "refTitle", "options": ["..."] }] }`;

      const schema = {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                text: { type: 'string' },
                hint: { type: 'string' },
                multi: { type: 'boolean' },
                refTitle: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
              },
              required: ['id', 'text', 'options'],
            },
          },
        },
        required: ['questions'],
      };

      const res = await askJson<{ questions: DesignQuestion[] }>(prompt, schema, {
        model: getSettings().model,
        systemInstruction: 'Return clear, human design questions as strict JSON. No jargon.',
      });
      if (ctrl.stopped) return;
      const cur = getRun(runId);
      if (!cur) return;

      const mapped = (res.questions || []).slice(0, 6).map((q, idx) => {
        const ref = loved.find((f) => q.refTitle && f.title.toLowerCase().includes(q.refTitle.toLowerCase())) || loved[idx % Math.max(loved.length, 1)];
        return {
          ...q,
          id: q.id || `q-${round}-${idx + 1}`,
          refId: ref?.id,
          refImg: ref?.img,
          refTitle: ref?.title,
        };
      });
      cur.questions = mapped;
      cur.questionStatus = 'ready';
      saveRun(cur);
    } catch (err) {
      const cur = getRun(runId);
      if (!cur) return;
      cur.questionStatus = ctrl.stopped ? 'stopped' : 'failed';
      cur.questionError = sanitizeError(err);
      saveRun(cur);
    } finally {
      activeControllers.delete(`qa:${runId}`);
    }
  })();
}

export function startBriefRun(runId: string): void {
  const run = getRun(runId);
  if (!run) return;
  const ctrl = newController(`brief:${runId}`);
  run.briefStatus = 'writing';
  run.briefError = undefined;
  run.briefStale = false;
  run.stage = 5;
  saveRun(run);

  (async () => {
    try {
      const loved = run.loved.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean) as Find[];
      const refsText = loved.length
        ? loved
            .map(
              (f, idx) =>
                `${idx + 1}. **${f.title}** (${idx === 0 ? 'PRIMARY LEAD for hero, mood & palette' : `supporting reference #${idx + 1}`}, ${f.section || 'layout'}): ${f.take || f.special || ''}`
            )
            .join('\n')
        : 'No reference cards pinned — rely on clean editorial direction.';
      const answersText = run.answers.length
        ? run.answers.map((a) => `- ${a.question}: ${[...a.selected, a.other].filter(Boolean).join(', ')}`).join('\n')
        : 'No questions answered (direct build mode).';

      const prompt = `Write a sharp, actionable creative brief in clean Markdown for this website project:
Project name: ${run.name}
Website kind: ${run.type}
Idea: "${run.brief}"
${run.clientName ? `Client business: ${run.clientName}` : ''}

Picked references:
${refsText}

User answers:
${answersText}

Use these EXACT markdown headings:
# ${run.name || 'Creative Brief'}
## The project
## The feel
## The page, section by section
## What to take from each reference
## Rules

Keep sentences crisp, grounded, and practical. Do NOT mention AI or use em-dashes.`;

      const md = await askText(prompt, {
        model: getSettings().model,
        systemInstruction: 'You are a senior creative director writing clear website briefs in Markdown.',
      });
      if (ctrl.stopped) return;
      const cur = getRun(runId);
      if (!cur) return;
      cur.briefText = md;
      cur.briefStatus = 'ready';
      cur.briefBasePicks = [...cur.loved];
      saveRun(cur);
    } catch (err) {
      const cur = getRun(runId);
      if (!cur) return;
      cur.briefStatus = ctrl.stopped ? 'stopped' : 'failed';
      cur.briefError = sanitizeError(err);
      saveRun(cur);
    } finally {
      activeControllers.delete(`brief:${runId}`);
    }
  })();
}

export interface BuildOptions {
  style?: BuildStyle;
  photos?: PhotoMode;
  video?: { count: number; duration: number; resolution: string };
  c21?: boolean;
  lang?: string;
  extraLangs?: string[];
  notes?: string;
  ownUrls?: string[];
  ownShots?: string[];
  ownPhotos?: string[];
  parentBuildId?: string;
  revisionReason?: string;
  mode?: 'build' | 'changes' | 'motion' | 'c21' | 'own-photos' | 'ai-photos' | 'repurpose';
  clientName?: string;
  clientCity?: string;
  clientId?: string;
  source?: 'picks' | 'research';
  useStitch?: boolean;
  seoEnabled?: boolean;
  seoKeyword?: string;
  seoLocation?: string;
}

export function startBuildRun(runId: string, opts: BuildOptions = {}): WebsiteBuild | null {
  const run = getRun(runId);
  if (!run) return null;

  const existingBuilds = listBuilds();
  const lead = safeId(opts.clientName || run.clientName || run.name || run.brief.slice(0, 24) || run.id).slice(0, 32);
  const sameLead = existingBuilds.filter((b) => b.lead === lead);
  const ver = sameLead.reduce((m, b) => Math.max(m, b.ver || 0), 0) + 1;

  const parent = opts.parentBuildId ? getBuild(opts.parentBuildId) : undefined;
  const revisionOf = parent ? (parent.revisionOf || parent.id) : undefined;
  const revisionNum = parent ? existingBuilds.filter((b) => b.revisionOf === revisionOf || b.id === revisionOf).length : 0;

  const label = parent
    ? `Revision ${revisionNum}`
    : sameLead.length > 0
      ? `Version ${ver}`
      : 'Original';

  const buildId = uid('build');
  const picks = run.loved.map((id) => run.finds.find((f) => f.id === id)).filter(Boolean) as Find[];
  const settings = getSettings();

  const build: WebsiteBuild = {
    id: buildId,
    runId: run.id,
    lead,
    ver,
    label,
    name: opts.clientName || run.name || run.brief.slice(0, 40) || 'Untitled Website',
    status: 'building',
    startedAt: new Date().toISOString(),
    step: 'Writing art direction',
    activity: [
      { time: nowTime(), text: parent ? `Starting ${label} from ${parent.label}` : 'Starting fresh website build', kind: 'step' },
    ],
    style: opts.style || run.buildDefaults?.style || 'match',
    photos: opts.photos || run.buildDefaults?.photos || 'none',
    video: opts.video,
    c21: Boolean(opts.c21 || opts.mode === 'c21'),
    lang: opts.lang || run.buildDefaults?.lang || 'English',
    extraLangs: opts.extraLangs || run.buildDefaults?.extraLangs || [],
    notes: opts.notes || run.buildDefaults?.notes || '',
    ownUrls: opts.ownUrls || run.ownUrls || [],
    ownShots: opts.ownShots || run.ownShots || [],
    ownPhotos: opts.ownPhotos || [],
    picks: picks.length ? picks : run.finds.slice(0, 3),
    previewUrl: `/concepts/${lead}/v${ver}/`,
    coverUrl: `/cover/${lead}/v${ver}.svg`,
    clientId: opts.clientId || run.clientId,
    clientName: opts.clientName || run.clientName,
    parentId: parent?.id,
    revisionOf,
    revisionNum: parent ? revisionNum : 0,
    revisionReason: opts.revisionReason,
    model: settings.model || 'gemini-helium',
    provider: settings.provider || 'Gemini',
    kind: run.type,
    sources: run.sources,
    seoEnabled: opts.seoEnabled !== false,
    seoKeyword: opts.seoKeyword?.trim() || run.buildDefaults?.seoKeyword || undefined,
    seoLocation: opts.seoLocation?.trim() || opts.clientCity || run.buildDefaults?.seoLocation || undefined,
  };

  saveBuild(build);
  run.builds = Array.from(new Set([buildId, ...(run.builds || [])]));
  run.stage = 7;
  saveRun(run);

  runBuildPipeline(buildId, opts);
  return build;
}

export function resumeBuildRun(buildId: string): WebsiteBuild | null {
  const build = getBuild(buildId);
  if (!build) return null;
  if (build.status === 'building') return build;
  const run = getRun(build.runId);
  if (!run) return null;

  build.status = 'building';
  delete build.error;
  delete build.finishedAt;
  build.step = 'Resuming build';
  build.activity = [
    ...(build.activity || []),
    { time: nowTime(), text: 'Resuming build from last saved step', kind: 'step' },
  ];
  saveBuild(build);

  runBuildPipeline(build.id, {
    mode: build.revisionReason === 'changes' ? 'changes' : 'build',
    notes: build.notes,
    parentBuildId: build.parentId,
    clientName: build.clientName,
    clientId: build.clientId,
  });
  return build;
}

export function recoverInterruptedBuilds(restartedBuildIds: string[]): void {
  if (!restartedBuildIds.length) return;
  const candidates = restartedBuildIds
    .map((id) => getBuild(id))
    .filter((b): b is WebsiteBuild => Boolean(b && b.status === 'stopped'))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  let autoResumed = false;
  for (const b of candidates) {
    const htmlPath = path.join(SITES_DIR, safeId(b.lead), `v${b.ver}`, 'index.html');
    if (fs.existsSync(htmlPath)) {
      // HTML was already saved before restart — finalize immediately without regenerating
      resumeBuildRun(b.id);
    } else if (!autoResumed) {
      // Auto-resume only the most recent interrupted build so we don't overload AI quotas
      autoResumed = true;
      resumeBuildRun(b.id);
    }
  }
}

function runBuildPipeline(buildId: string, opts: BuildOptions = {}): void {
  const initialBuild = getBuild(buildId);
  if (!initialBuild) return;
  const run = getRun(initialBuild.runId);
  if (!run) return;

  const { lead, ver } = initialBuild;
  const parent = opts.parentBuildId ? getBuild(opts.parentBuildId) : initialBuild.parentId ? getBuild(initialBuild.parentId) : undefined;
  const settings = getSettings();
  const ctrl = newController(`build:${buildId}`);

  (async () => {
    const pushAct = (text: string, kind: 'info' | 'step' | 'done' | 'warn' = 'info') => {
      const b = getBuild(buildId);
      if (!b) return;
      b.activity = [...b.activity, { time: nowTime(), text, kind }];
      b.step = text;
      saveBuild(b);
    };

    try {
      const siteDir = ensureSiteDir(lead, ver);
      const directionPath = path.join(siteDir, 'DIRECTION.md');
      const htmlPath = path.join(siteDir, 'index.html');
      const coverPath = path.join(siteDir, 'cover.svg');
      const current = getBuild(buildId);
      if (!current) return;

      let existingHtml = '';
      if (parent) {
        const parentHtmlPath = path.join(SITES_DIR, safeId(parent.lead), `v${parent.ver}`, 'index.html');
        if (fs.existsSync(parentHtmlPath)) {
          existingHtml = fs.readFileSync(parentHtmlPath, 'utf8').slice(0, 28000);
        }
      }

      // Step 1: Art Direction (reuse checkpoint if already written)
      let direction = '';
      if (fs.existsSync(directionPath)) {
        direction = fs.readFileSync(directionPath, 'utf8').trim();
        if (direction) {
          pushAct('Reusing saved DIRECTION.md checkpoint', 'info');
        }
      }
      if (!direction) {
        pushAct('Art director writing DIRECTION.md', 'step');
        const isArabicPrimary = /^arabic$/i.test(current.lang);
        const includesArabic = isArabicPrimary || current.extraLangs.some((l) => /^arabic$/i.test(l));
        const dirPrompt = `You are a senior art director. Write a concise DIRECTION.md (max 220 words) defining:
- Visual palette (exact hex codes for background, surface, text, muted, accent)
- Typography pairing (Google Fonts names — avoid Inter/Roboto defaults${includesArabic ? '; include an authentic Arabic Google Font such as IBM Plex Sans Arabic, Cairo, Tajawal, or Noto Kufi Arabic' : ''})
- Layout rhythm and section flow${isArabicPrimary ? ' (designed natively right-to-left / RTL)' : ''}
- Motion tone (${opts.mode === 'motion' ? 'tactile, refined scroll reveals and smooth hover choreography' : 'subtle, purposeful transitions respecting prefers-reduced-motion'})

Project: "${current.name}" (${run.type})
Brief: "${run.briefText || run.brief}"
Language: ${current.lang}${current.extraLangs.length ? ` (plus ${current.extraLangs.join(', ')})` : ''}
Style choice: ${current.style === 'free' ? 'Fresh creative direction' : 'Inspired closely by the ranked references (#1 leads hero, palette & mood)'}
Ranked references: ${current.picks.map((p, idx) => `#${idx + 1}${idx === 0 ? ' LEAD' : ''} ${p.title} (${p.palette?.join(', ') || ''})`).join('; ')}
${opts.notes ? `Extra notes: ${opts.notes}` : ''}
${opts.mode === 'repurpose' && opts.clientName ? `Repurposing design for client: ${opts.clientName} in ${opts.clientCity || ''}` : ''}`;

        direction = await askText(dirPrompt, {
          model: settings.model,
          systemInstruction: 'Return crisp, specific design direction in markdown. No fluff.',
        });
        if (ctrl.stopped) return;
        fs.writeFileSync(directionPath, direction, 'utf8');
      }
      const b1 = getBuild(buildId);
      if (b1) {
        b1.direction = direction;
        saveBuild(b1);
      }

      // Step 2: Check if HTML already finished before restart; otherwise generate visuals & HTML
      let html = '';
      let sitePrompt = current.promptUsed || '';
      if (fs.existsSync(htmlPath)) {
        html = fs.readFileSync(htmlPath, 'utf8');
        if (html.toLowerCase().includes('<html') || html.toLowerCase().includes('<body')) {
          pushAct('Found saved index.html — finalizing build', 'info');
        } else {
          html = '';
        }
      }

      if (!html) {
        const photoList = (current.ownPhotos || []).filter(Boolean);
        const generatedUrls: string[] = [...(current.generatedImages || [])];
        const keys = getKeys();
        const useGflow =
          current.photos === 'ai' &&
          !photoList.length &&
          !generatedUrls.length &&
          keys.googleFlowConnected !== false &&
          (keys.defaultImageProvider || 'google-flow') === 'google-flow';

        if (current.photos === 'ai' && !photoList.length && !generatedUrls.length) {
          const paletteHint = current.picks[0]?.palette?.length ? ` Palette: ${current.picks[0].palette.join(', ')}.` : '';
          const leadHint = current.picks[0]?.title ? ` Visual tone inspired by "${current.picks[0].title}".` : '';
          const jobs: { slot: string; file: string; ratio: '16:9' | '4:3' | '1:1'; prompt: string }[] = [
            {
              slot: 'Hero banner',
              file: 'hero.png',
              ratio: '16:9',
              prompt: `Editorial wide-angle hero photograph for "${current.name}" (${run.type} website). ${run.brief.slice(0, 180)}.${paletteHint}${leadHint} Natural architectural lighting, clean negative space on the left for headline overlay, magazine quality, zero text, zero logos, zero watermarks.`,
            },
            {
              slot: 'Feature showcase',
              file: 'section.png',
              ratio: '4:3',
              prompt: `Tactile lifestyle and craft photograph for the feature section of "${current.name}" (${run.type}).${paletteHint} Cohesive warm daylight, shallow depth of field, authentic materials, editorial framing, zero text, zero logos.`,
            },
            {
              slot: 'Brand detail',
              file: 'detail.png',
              ratio: '1:1',
              prompt: `Minimalist square detail shot complementing "${current.name}" (${run.type}).${paletteHint} Studio soft lighting, crisp texture, calm balanced composition for cards or about section, zero text.`,
            },
          ];

          const flowPrompts = jobs.map((j) => ({
            slot: j.slot,
            ratio: j.ratio,
            prompt: j.prompt,
            cliCommand: buildGflowCommand(j.prompt, j.ratio, j.file),
          }));
          fs.writeFileSync(path.join(siteDir, 'FLOW_PROMPTS.json'), JSON.stringify(flowPrompts, null, 2), 'utf8');

          if (useGflow) {
            pushAct('Generating visuals via gflow-cli (Google Flow)', 'step');
            for (const job of jobs.slice(0, 2)) {
              if (ctrl.stopped) return;
              const outPath = path.join(siteDir, job.file);
              const result = await runGflowImage({
                prompt: job.prompt,
                aspectRatio: job.ratio,
                outPath,
                customBin: keys.gflowBin,
              });
              if (result.ok) {
                generatedUrls.push(`/concepts/${lead}/v${ver}/${job.file}`);
              } else {
                pushAct(
                  result.notInstalled
                    ? 'gflow-cli not installed here — saved runnable CLI commands in How it was made'
                    : `gflow-cli skipped (${result.error})`,
                  'warn'
                );
                break;
              }
            }
            if (generatedUrls.length > 0) {
              const bi = getBuild(buildId);
              if (bi) {
                bi.generatedImages = generatedUrls;
                saveBuild(bi);
              }
              pushAct(`Embedded ${generatedUrls.length} Google Flow image(s) via gflow-cli`, 'done');
            }
          } else {
            pushAct('Saved 3 gflow-cli visual prompts (see How it was made)', 'info');
          }
        }

        const photoClause = photoList.length
          ? `Embed these uploaded local image paths cleanly in hero/gallery/about sections: ${photoList.join(', ')}.`
          : generatedUrls.length > 0
            ? `IMPORTANT: Embed these real Google Flow images generated via gflow-cli using <img> tags with object-fit: cover: Hero = "${generatedUrls[0]}"${generatedUrls[1] ? `, Feature = "${generatedUrls[1]}"` : ''}. Do NOT invent external image URLs.`
            : current.photos === 'ai'
              ? 'Use rich bespoke inline SVG art, architectural gradients, and styled visual frames for hero and feature imagery. Do NOT invent external image URLs.'
              : 'Use crisp typography, spacious grid layouts, tasteful geometric accents, and clean inline SVG emblems (no external stock URLs that break).';

        const isArabicPrimary = /^arabic$/i.test(current.lang);
        const includesArabic = isArabicPrimary || current.extraLangs.some((l) => /^arabic$/i.test(l));
        const arabicNote = includesArabic
          ? ' Load a refined Arabic Google Font (e.g., IBM Plex Sans Arabic, Cairo, or Tajawal) and use CSS logical properties (text-align: start, margin-inline, padding-inline) so Arabic renders natively right-to-left (RTL).'
          : '';
        const langClause =
          current.extraLangs.length > 0
            ? `Default visible language: ${current.lang}${isArabicPrimary ? ' (set <html lang="ar" dir="rtl">)' : ''}. Include a working language switcher button group in the header for: ${[current.lang, ...current.extraLangs].join(', ')} that switches key headings/body copy cleanly via JS${includesArabic ? ' and dynamically sets document.documentElement.dir = (selected === "Arabic" ? "rtl" : "ltr") and document.documentElement.lang appropriately' : ''}.${arabicNote}`
            : isArabicPrimary
              ? `Write all visible copy in natural, modern, human Arabic. Set <html lang="ar" dir="rtl"> on the root element.${arabicNote}`
              : `Write all visible copy in natural, human ${current.lang}.`;
        const seoClause = buildSeoPromptClause({
          enabled: current.seoEnabled !== false,
          brandName: current.name,
          kind: run.type,
          lang: current.lang,
          keyword: current.seoKeyword,
          location: current.seoLocation,
        });

        const modeClause =
          opts.mode === 'motion'
            ? 'Upgrade the site with refined CSS/JS scroll reveal choreography (IntersectionObserver), subtle parallax accent motion, tactile hover lifts, and prefers-reduced-motion support.'
            : opts.mode === 'changes' && opts.notes
              ? `Apply these specific changes to the website carefully while keeping everything else cohesive:\n${opts.notes}`
              : opts.mode === 'c21'
                ? 'Use elevated interactive component patterns (segmented tabs, animated cards, interactive FAQ accordion, crisp pricing or booking drawer).'
                : opts.mode === 'repurpose' && opts.clientName
                  ? `Adapt the entire site copy, brand name, contact details, and local identity for "${opts.clientName}"${opts.clientCity ? ` in ${opts.clientCity}` : ''}.`
                  : '';

        const stitchKeys = getKeys();
        const shouldUseStitch =
          Boolean(stitchKeys.stitchApiKey) &&
          !existingHtml &&
          (opts.useStitch === true || (opts.useStitch !== false && Boolean(stitchKeys.useStitchByDefault)));

        let stitchHtml = '';
        if (shouldUseStitch && stitchKeys.stitchApiKey) {
          pushAct('Designing layout with Google Stitch', 'step');
          try {
            const stitchPrompt = `Design a modern, responsive, production-ready website screen for "${current.name}" (${run.type}).

Project brief:
${(run.briefText || run.brief).slice(0, 1400)}

Visual direction (follow strictly):
${direction.slice(0, 1200)}

Language: ${current.lang}${isArabicPrimary ? ' (Right-to-left RTL layout, Arabic typography such as IBM Plex Sans Arabic or Cairo)' : ''}
${opts.notes ? `Additional requests: ${opts.notes}` : ''}
Include a sticky header, hero section, value/features section, social proof/testimonials, interactive contact or booking section, and crisp footer. Avoid generic AI clichés.`;

            const stitchResult = await generateWithStitch({
              apiKey: stitchKeys.stitchApiKey,
              projectId: stitchKeys.stitchProjectId,
              title: current.name,
              prompt: stitchPrompt,
              deviceType: 'DESKTOP',
              modelId: stitchKeys.stitchModelId,
            });
            if (ctrl.stopped) return;

            stitchHtml = stitchResult.html;
            fs.writeFileSync(path.join(siteDir, 'stitch-raw.html'), stitchHtml, 'utf8');

            const bi = getBuild(buildId);
            if (bi) {
              bi.usedStitch = true;
              bi.stitchProjectId = stitchResult.projectId;
              bi.stitchScreenId = stitchResult.screenId;
              if (stitchResult.screenshotBuffer) {
                const ext = (stitchResult.screenshotMime || '').includes('jpeg') ? 'jpg' : 'png';
                const shotFile = `stitch-screen.${ext}`;
                fs.writeFileSync(path.join(siteDir, shotFile), stitchResult.screenshotBuffer);
                bi.stitchScreenshotUrl = `/concepts/${lead}/v${ver}/${shotFile}`;
              }
              saveBuild(bi);
            }
            pushAct(`Google Stitch screen created (project ${stitchResult.projectId})`, 'done');
          } catch (stitchErr) {
            pushAct(`Google Stitch skipped (${sanitizeError(stitchErr)}) — continuing with active AI engine`, 'warn');
          }
        }

        if (stitchHtml) {
          pushAct('Polishing Google Stitch HTML for live interactions & copy', 'step');
          sitePrompt = `Take this Google Stitch generated HTML design and polish it into a complete, self-contained, production-ready single HTML document.

Keep the visual design, layout, colors, and typography faithful to Stitch, while ensuring:
- Working sticky header and mobile menu toggle
- Interactive contact/booking/action form with clean inline confirmation state (NO alert())
- ${photoClause}
- ${langClause}
- No em-dashes (—) or cliché AI filler words
${seoClause ? `\n${seoClause}\n` : ''}- Return ONLY raw HTML starting with <!doctype html> and ending with </html>.

Google Stitch HTML:
${stitchHtml.slice(0, 26000)}`;
          try {
            const polished = await askText(sitePrompt, {
              model: settings.model,
              timeoutMs: SITE_GENERATION_TIMEOUT_MS,
              systemInstruction:
                'Polish the provided Google Stitch HTML cleanly without losing its visual design. Output strictly raw HTML starting with <!doctype html>. No markdown fences.',
            });
            if (ctrl.stopped) return;
            const candidate = stripHtmlFence(polished);
            html = candidate.toLowerCase().includes('<html') || candidate.toLowerCase().includes('<body') ? candidate : stitchHtml;
          } catch (polishErr) {
            pushAct(`Using raw Google Stitch HTML directly (${sanitizeError(polishErr)})`, 'warn');
            html = stitchHtml;
          }
          fs.writeFileSync(htmlPath, html, 'utf8');
        } else {
          pushAct('Building complete responsive HTML, CSS & JS website', 'step');
          sitePrompt = `Build a complete, stunning, self-contained, production-grade responsive website as a SINGLE HTML document (with embedded <style> and <script>).

Project: ${current.name} (${run.type})
Brief:
${run.briefText || run.brief}

Art Direction (DIRECTION.md):
${direction}

Requirements:
- Return ONLY the raw HTML starting with <!doctype html> and ending with </html>.
- Load the chosen Google Fonts via <link> in <head>.
- Responsive desktop + tablet + mobile layout with a clean sticky header, mobile menu toggle, hero section, value/features/offer section, proof/testimonials section, clear interactive action/booking/contact form section (with working inline confirmation state — NO alert()), and crisp footer.
- Keep visible copy natural, confident, and human. Avoid AI clichés ("delve", "elevate your", "unleash", "seamless experience", "cutting-edge", "tapestry") and avoid em-dashes (—).
- ${photoClause}
- ${langClause}
- ${modeClause}
${seoClause ? `\n${seoClause}` : ''}
${opts.notes && opts.mode !== 'changes' ? `Additional requests: ${opts.notes}` : ''}
${existingHtml ? `\nBase HTML to revise:\n${existingHtml}` : ''}`;

          const rawHtml = await askText(sitePrompt, {
            model: settings.model,
            timeoutMs: SITE_GENERATION_TIMEOUT_MS,
            systemInstruction:
              'You are an award-winning web designer and front-end engineer. Output strictly a single complete HTML document starting with <!doctype html> with exquisite typography, spacing, responsiveness, and subtle interactions. No markdown fences or commentary.',
          });
          if (ctrl.stopped) return;

          html = stripHtmlFence(rawHtml);
          if (!html.toLowerCase().includes('<html') && !html.toLowerCase().includes('<body')) {
            throw new Error('Generated output did not contain a valid HTML document.');
          }
          fs.writeFileSync(htmlPath, html, 'utf8');
        }
      }

      if (!fs.existsSync(coverPath)) {
        const coverSvg = generateSpecimenSvg({
          id: `cover-${lead}-v${ver}`,
          title: current.name,
          domain: `${lead}.local`,
          section: run.type,
          kind: run.type,
          palette: current.picks[0]?.palette || ['#111317', '#F4F1EA', '#FF4F2E'],
          variant: ver % 4,
        });
        fs.writeFileSync(coverPath, coverSvg, 'utf8');
      }

      if (current.seoEnabled !== false) {
        try {
          generateSeoFiles({
            siteDir,
            build: current,
            brief: run.briefText || run.brief,
          });
          pushAct('Generated SEO/AEO files (robots.txt, sitemap.xml, llms.txt)', 'done');
        } catch (seoErr) {
          pushAct(`SEO files skipped (${sanitizeError(seoErr)})`, 'warn');
        }
      }

      // Step 3: Copy check & design suggestions
      pushAct('Running copy check & design director review', 'step');
      const checks = checkHtmlCopy(html);
      let suggestions: DesignSuggestion[] = [];
      try {
        const rev = await askJson<{ suggestions: { from: string; text: string }[] }>(
          `Review this website build briefly for "${current.name}" (${run.type}). Suggest 3 sharp, concrete improvements a designer could apply next. Return JSON: { "suggestions": [{ "from": "Design director"|"Typography"|"Conversion", "text": "..." }] }.`,
          {
            type: 'object',
            properties: {
              suggestions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { from: { type: 'string' }, text: { type: 'string' } },
                  required: ['from', 'text'],
                },
              },
            },
            required: ['suggestions'],
          },
          { model: settings.model }
        );
        suggestions = (rev.suggestions || []).slice(0, 4).map((s, i) => ({
          id: `sug-${i + 1}`,
          from: s.from || 'Design director',
          text: s.text,
        }));
      } catch {
        suggestions = [];
      }

      const finalBuild = getBuild(buildId);
      if (!finalBuild || ctrl.stopped) return;
      finalBuild.status = 'ready';
      delete finalBuild.error;
      finalBuild.finishedAt = new Date().toISOString();
      finalBuild.step = 'Ready';
      if (sitePrompt) finalBuild.promptUsed = sitePrompt.slice(0, 2400);
      finalBuild.checks = checks;
      finalBuild.suggestions = suggestions;
      finalBuild.activity = [
        ...finalBuild.activity,
        { time: nowTime(), text: checks.passed ? 'Copy check passed cleanly' : `Copy check noted ${checks.emDashes} em-dash(es), ${checks.stockWords.length} stock word(s)`, kind: checks.passed ? 'done' : 'warn' },
        { time: nowTime(), text: 'Website ready to preview', kind: 'done' },
      ];
      saveBuild(finalBuild);
    } catch (err) {
      const b = getBuild(buildId);
      if (!b) return;
      b.status = ctrl.stopped ? 'stopped' : 'failed';
      b.error = sanitizeError(err);
      b.finishedAt = new Date().toISOString();
      b.activity = [...b.activity, { time: nowTime(), text: `Build ${b.status}: ${b.error}`, kind: 'warn' }];
      saveBuild(b);
    } finally {
      activeControllers.delete(`build:${buildId}`);
    }
  })();
}

export async function runReviewForBuild(buildId: string): Promise<DesignSuggestion[]> {
  const build = getBuild(buildId);
  if (!build) throw new Error('Build not found');
  const htmlPath = path.join(SITES_DIR, safeId(build.lead), `v${build.ver}`, 'index.html');
  const htmlSnippet = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8').slice(0, 12000) : '';
  const rev = await askJson<{ suggestions: { from: string; text: string }[] }>(
    `As a demanding design director, give 4 specific, actionable visual or UX refinements for "${build.name}" (${build.kind || 'business'} website).\n\nHTML excerpt:\n${htmlSnippet}`,
    {
      type: 'object',
      properties: {
        suggestions: {
          type: 'array',
          items: {
            type: 'object',
            properties: { from: { type: 'string' }, text: { type: 'string' } },
            required: ['from', 'text'],
          },
        },
      },
      required: ['suggestions'],
    },
    { model: getSettings().model }
  );
  const suggestions: DesignSuggestion[] = (rev.suggestions || []).slice(0, 5).map((s, i) => ({
    id: `sug-${Date.now().toString(36)}-${i}`,
    from: s.from || 'Design director',
    text: s.text,
  }));
  build.suggestions = suggestions;
  saveBuild(build);
  return suggestions;
}

export async function writeOutreachEmail(
  buildId: string,
  opts: { recipientName?: string; price?: string; currency?: string; cadence?: string; note?: string; link?: string; saveToClientId?: string }
): Promise<{ subject: string; body: string; savedClient?: ClientRecord }> {
  const build = getBuild(buildId);
  if (!build) throw new Error('Build not found');
  const preview = opts.link || build.netlifyUrl || build.previewUrl;
  const priceLine = opts.price ? `Optional price to mention naturally: ${opts.currency || '$'}${opts.price}${opts.cadence ? ` (${opts.cadence})` : ''}.` : 'Do not quote a price.';
  const res = await askJson<{ subject: string; body: string }>(
    `Write a short, warm, human outreach email showing a finished website preview to a business owner.
Business/project: "${build.clientName || build.name}"
Recipient name: "${opts.recipientName || 'there'}"
Preview link: ${preview}
${priceLine}
${opts.note ? `Extra note: ${opts.note}` : ''}
Rules: Plain friendly voice, under 120 words, no buzzwords, no em-dashes, no pressure.`,
    {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['subject', 'body'],
    },
    { model: getSettings().model }
  );

  let savedClient: ClientRecord | undefined;
  const targetClientId = opts.saveToClientId || build.clientId;
  if (targetClientId) {
    const clients = listClients();
    const c = clients.find((item) => item.id === targetClientId);
    if (c) {
      c.savedEmails = [
        {
          id: uid('email'),
          subject: res.subject,
          body: res.body,
          buildId: build.id,
          createdAt: new Date().toISOString(),
        },
        ...(c.savedEmails || []),
      ].slice(0, 12);
      c.emailStatus = 'drafted';
      saveClients(clients);
      savedClient = c;
    }
  }
  return { ...res, savedClient };
}

export function startClientMission(opts: { businessType: string; country: string; city: string; pages: number }): void {
  const keys = getKeys();
  const mission = getMission();
  mission.businessType = opts.businessType.trim();
  mission.country = opts.country.trim();
  mission.city = opts.city.trim();
  mission.pages = Math.min(Math.max(Number(opts.pages) || 1, 1), 3);
  mission.startedAt = new Date().toISOString();
  mission.finishedAt = undefined;
  mission.error = undefined;

  if (!keys.serpapi) {
    mission.status = 'needs_key';
    mission.error = 'Connect SerpAPI in Connections to search Google Maps for real local businesses.';
    mission.agents = [
      { id: 'scout', name: 'Scout', status: 'error', note: 'Needs SerpAPI key in Connections' },
      { id: 'analyst', name: 'Analyst', status: 'waiting', note: 'Waiting for results' },
      { id: 'ranker', name: 'Ranker', status: 'waiting', note: 'Waiting for analysis' },
      { id: 'messenger', name: 'Messenger', status: 'waiting', note: 'Waiting for rankings' },
    ];
    saveMission(mission);
    return;
  }

  mission.status = 'running';
  mission.agents = [
    { id: 'scout', name: 'Scout', status: 'working', note: `Searching ${opts.businessType} in ${opts.city}` },
    { id: 'analyst', name: 'Analyst', status: 'waiting', note: 'Queued' },
    { id: 'ranker', name: 'Ranker', status: 'waiting', note: 'Queued' },
    { id: 'messenger', name: 'Messenger', status: 'waiting', note: 'Queued' },
  ];
  saveMission(mission);

  (async () => {
    try {
      const allPlaces: Record<string, unknown>[] = [];
      for (let p = 0; p < mission.pages; p++) {
        const queryText = `${mission.businessType} in ${mission.city}, ${mission.country}`;
        const cacheKey = `serp_maps|v1|${queryText.toLowerCase().trim()}|${p}`;
        const cached = readSerpCache<Record<string, unknown>[]>(cacheKey);
        if (cached && cached.length > 0) {
          allPlaces.push(...cached);
          continue;
        }
        const q = encodeURIComponent(queryText);
        const url = `https://serpapi.com/search.json?engine=google_maps&type=search&q=${q}&start=${p * 20}&api_key=${encodeURIComponent(keys.serpapi || '')}`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!resp.ok) throw new Error(`SerpAPI returned HTTP ${resp.status}`);
        const json = (await resp.json()) as { local_results?: Record<string, unknown>[]; error?: string };
        if (json.error) throw new Error(json.error);
        const results = json.local_results || [];
        if (results.length > 0) writeSerpCache(cacheKey, results);
        allPlaces.push(...results);
      }

      const m1 = getMission();
      m1.agents[0] = { id: 'scout', name: 'Scout', status: 'done', note: `Found ${allPlaces.length} local businesses` };
      m1.agents[1] = { id: 'analyst', name: 'Analyst', status: 'working', note: 'Reviewing websites & ratings' };
      saveMission(m1);

      const newClients: ClientRecord[] = allPlaces.slice(0, 60).map((r) => {
        const website = typeof r.website === 'string' ? r.website : '';
        const rating = typeof r.rating === 'number' ? r.rating : undefined;
        const reviews = typeof r.reviews === 'number' ? r.reviews : undefined;
        let opp = 55;
        let reason = 'Existing website could be sharpened for mobile conversion.';
        if (!website) {
          opp = 94;
          reason = 'No website listed on Google Maps — strong first-site opportunity.';
        } else if (website.includes('facebook.com') || website.includes('instagram.com') || website.includes('linktr.ee')) {
          opp = 88;
          reason = 'Relies on a social profile instead of an owned website.';
        } else if (rating && rating >= 4.4 && (reviews || 0) >= 20) {
          opp = 76;
          reason = 'Well-reviewed business ready for a higher-converting web presence.';
        }
        return {
          id: uid('client'),
          name: String(r.title || 'Local business'),
          businessType: mission.businessType,
          city: mission.city,
          country: mission.country,
          address: typeof r.address === 'string' ? r.address : '',
          phone: typeof r.phone === 'string' ? r.phone : '',
          website,
          rating,
          reviews,
          firstLook: website ? 'Has website' : 'No website',
          opportunity: opp,
          opportunityReason: reason,
          emailStatus: 'none',
          createdAt: new Date().toISOString(),
        };
      });

      const m2 = getMission();
      m2.agents[1] = { id: 'analyst', name: 'Analyst', status: 'done', note: `Checked ${newClients.length} listings` };
      m2.agents[2] = { id: 'ranker', name: 'Ranker', status: 'done', note: 'Sorted by redesign opportunity' };
      m2.agents[3] = { id: 'messenger', name: 'Messenger', status: 'done', note: 'Ready to draft outreach' };
      m2.status = 'done';
      m2.foundCount = newClients.length;
      m2.finishedAt = new Date().toISOString();
      saveMission(m2);

      const existing = listClients();
      const merged = [...newClients, ...existing.filter((e) => !newClients.some((n) => n.name === e.name && n.city === e.city))];
      merged.sort((a, b) => b.opportunity - a.opportunity);
      saveClients(merged);
    } catch (err) {
      const m = getMission();
      m.status = 'error';
      m.error = sanitizeError(err);
      m.agents = m.agents.map((a) => (a.status === 'working' ? { ...a, status: 'error', note: m.error || 'Failed' } : a));
      saveMission(m);
    }
  })();
}

export async function sendVenariMessage(text: string, ctx?: { runId?: string; tab?: string }): Promise<VenariMessage[]> {
  const history = getChatMessages();
  const userMsg: VenariMessage = {
    id: uid('msg'),
    role: 'user',
    text: text.trim(),
    time: new Date().toISOString(),
  };
  history.push(userMsg);
  saveChatMessages(history);

  try {
    const runs = listRuns().slice(0, 8);
    const builds = listBuilds().slice(0, 8);
    const clients = listClients().length;
    const keys = getKeys();
    const activeRun = ctx?.runId ? getRun(ctx.runId) : undefined;

    const studioSummary = `Current studio state:
- Active tab: ${ctx?.tab || 'design'}
- Open run: ${activeRun ? `"${activeRun.name}" (stage ${activeRun.stage}/7, status: ${activeRun.status}, ${activeRun.loved.length} loved picks, ${activeRun.builds.length} builds)` : 'none'}
- Total searches: ${runs.length} (${runs.map((r) => `${r.name}:${r.status}`).join(', ') || 'none'})
- Total websites built: ${builds.length} (${builds.map((b) => `${b.name} ${b.label}:${b.status}`).join(', ') || 'none'})
- Saved clients: ${clients}
- SerpAPI connected: ${keys.serpapi ? 'yes' : 'no'}
- Netlify connected: ${keys.netlify ? 'yes' : 'no'}
- Gemini server ready: ${hasGeminiKey() ? 'yes' : 'no'}`;

    const reply = await askText(
      `User question: "${text.trim()}"\n\n${studioSummary}\n\nRecent conversation:\n${history.slice(-6).map((m) => `${m.role}: ${m.text}`).join('\n')}`,
      {
        model: getSettings().model,
        systemInstruction:
          'You are the calm, concise studio assistant built into Website Builder OS. Help the user understand their searches, picks, briefs, built websites, or next steps in 2-4 crisp plain-English sentences. Never reveal secrets, API keys, or internal file paths.',
      }
    );

    const botMsg: VenariMessage = {
      id: uid('msg'),
      role: 'assistant',
      text: reply,
      time: new Date().toISOString(),
    };
    const next = [...getChatMessages(), botMsg];
    saveChatMessages(next);
    return next;
  } catch (err) {
    const botMsg: VenariMessage = {
      id: uid('msg'),
      role: 'assistant',
      text: `I couldn't answer right now (${sanitizeError(err)}).`,
      time: new Date().toISOString(),
    };
    const next = [...getChatMessages(), botMsg];
    saveChatMessages(next);
    return next;
  }
}

export function saveUploadedFile(dataUrl: string, originalName = 'upload.png'): string {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!m) throw new Error('Invalid image upload format');
  const mime = m[1];
  const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : mime.includes('gif') ? 'gif' : 'png';
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) throw new Error('Image exceeds 8MB limit');
  const base = safeId(path.basename(originalName, path.extname(originalName))).slice(0, 32);
  const file = `${base}-${Date.now().toString(36)}.${ext}`;
  const out = resolveSafe(UPLOADS_DIR, file);
  if (!out) throw new Error('Invalid file path');
  fs.writeFileSync(out, buf);
  return `/uploads/${file}`;
}
