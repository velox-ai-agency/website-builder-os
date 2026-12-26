import crypto from 'crypto';

const CF_API = 'https://api.cloudflare.com/client/v4';

export interface CfFile {
  name: string; // relative path like "index.html" or "hero.png"
  data: Buffer;
}

function mimeForFile(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.md')) return 'text/markdown; charset=utf-8';
  return 'application/octet-stream';
}

export function slugifyCfProject(raw: string): string {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || 'wb-os-site';
}

export async function verifyCloudflareToken(accountId: string, token: string): Promise<void> {
  const acct = encodeURIComponent(accountId.trim());
  const r = await fetch(`${CF_API}/accounts/${acct}/pages/projects`, {
    headers: { Authorization: `Bearer ${token.trim()}` },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) {
    throw new Error(`Cloudflare rejected credentials (HTTP ${r.status}). Verify Account ID and Pages:Edit token permission.`);
  }
  const json = (await r.json()) as { success?: boolean; errors?: { message?: string }[] };
  if (!json.success) {
    throw new Error(json.errors?.[0]?.message || 'Cloudflare rejected credentials.');
  }
}

async function ensurePagesProject(accountId: string, token: string, projectName: string): Promise<void> {
  const acct = encodeURIComponent(accountId.trim());
  const proj = encodeURIComponent(projectName);
  const check = await fetch(`${CF_API}/accounts/${acct}/pages/projects/${proj}`, {
    headers: { Authorization: `Bearer ${token.trim()}` },
    signal: AbortSignal.timeout(12000),
  });
  if (check.ok) return;

  const create = await fetch(`${CF_API}/accounts/${acct}/pages/projects`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: projectName,
      production_branch: 'main',
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!create.ok) {
    const body = (await create.json().catch(() => ({}))) as { errors?: { message?: string }[] };
    throw new Error(body.errors?.[0]?.message || `Could not create Cloudflare Pages project (HTTP ${create.status}).`);
  }
}

export async function deployToCloudflarePages(opts: {
  accountId: string;
  token: string;
  projectName: string;
  files: CfFile[];
}): Promise<{ url: string; projectName: string; deploymentId?: string }> {
  const accountId = opts.accountId.trim();
  const token = opts.token.trim();
  const projectName = slugifyCfProject(opts.projectName);
  const acct = encodeURIComponent(accountId);
  const proj = encodeURIComponent(projectName);

  await ensurePagesProject(accountId, token, projectName);

  // 1. Build asset manifest with 32-char lowercase hex hashes
  const manifest: Record<string, string> = {};
  const assets: { key: string; value: string; metadata: { contentType: string }; base64: true }[] = [];
  const hashes: string[] = [];

  for (const f of opts.files) {
    const routePath = `/${f.name.replace(/^\/+/, '')}`;
    const hash = crypto.createHash('md5').update(f.data).digest('hex');
    manifest[routePath] = hash;
    hashes.push(hash);
    assets.push({
      key: hash,
      value: f.data.toString('base64'),
      metadata: { contentType: mimeForFile(f.name) },
      base64: true,
    });
  }

  // 2. Fetch short-lived upload JWT
  const tokRes = await fetch(`${CF_API}/accounts/${acct}/pages/projects/${proj}/upload-token`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(12000),
  });
  if (!tokRes.ok) {
    throw new Error(`Could not obtain Cloudflare upload token (HTTP ${tokRes.status}).`);
  }
  const tokJson = (await tokRes.json()) as { result?: { jwt?: string }; success?: boolean };
  const jwt = tokJson.result?.jwt;
  if (!jwt) throw new Error('Cloudflare returned an empty upload JWT.');

  // 3. Upload assets using short-lived JWT
  const upRes = await fetch(`${CF_API}/pages/assets/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(assets),
    signal: AbortSignal.timeout(45000),
  });
  if (!upRes.ok) {
    throw new Error(`Cloudflare asset upload failed (HTTP ${upRes.status}).`);
  }

  // 4. Upsert hashes
  const hashRes = await fetch(`${CF_API}/pages/assets/upsert-hashes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ hashes }),
    signal: AbortSignal.timeout(15000),
  });
  if (!hashRes.ok) {
    throw new Error(`Cloudflare hash upsert failed (HTTP ${hashRes.status}).`);
  }

  // 5. Finalize deployment (manifest MUST be a plain text field, not a file blob)
  const form = new FormData();
  form.append('manifest', JSON.stringify(manifest));
  form.append('branch', 'main');
  const depRes = await fetch(`${CF_API}/accounts/${acct}/pages/projects/${proj}/deployments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!depRes.ok) {
    const errBody = (await depRes.json().catch(() => ({}))) as { errors?: { message?: string }[] };
    throw new Error(errBody.errors?.[0]?.message || `Cloudflare deployment failed (HTTP ${depRes.status}).`);
  }
  const depJson = (await depRes.json()) as {
    result?: { id?: string; url?: string; aliases?: string[] };
  };
  const liveUrl = depJson.result?.aliases?.[0] || `https://${projectName}.pages.dev`;
  return {
    url: liveUrl,
    projectName,
    deploymentId: depJson.result?.id,
  };
}

export function normalizeCustomDomain(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
  if (!cleaned) {
    throw new Error('Enter a domain name (for example: client.com or www.client.com).');
  }
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(cleaned)) {
    throw new Error('Enter a valid domain name without paths or spaces.');
  }
  return cleaned;
}

export async function addCloudflareCustomDomain(opts: {
  accountId: string;
  token: string;
  projectName: string;
  domain: string;
}): Promise<{ domain: string; status: string; cnameTarget: string }> {
  const acct = encodeURIComponent(opts.accountId.trim());
  const projectName = slugifyCfProject(opts.projectName);
  const proj = encodeURIComponent(projectName);
  const domain = normalizeCustomDomain(opts.domain);
  const cnameTarget = `${projectName}.pages.dev`;

  const r = await fetch(`${CF_API}/accounts/${acct}/pages/projects/${proj}/domains`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.token.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: domain }),
    signal: AbortSignal.timeout(15000),
  });
  const json = (await r.json().catch(() => ({}))) as {
    success?: boolean;
    result?: { name?: string; status?: string };
    errors?: { code?: number; message?: string }[];
  };
  if (!r.ok || !json.success) {
    const msg = json.errors?.[0]?.message || `Could not attach custom domain (HTTP ${r.status}).`;
    // If domain is already added to this project, surface it gracefully
    if (/already|exists/i.test(msg)) {
      return { domain, status: 'pending', cnameTarget };
    }
    throw new Error(msg);
  }
  return {
    domain: json.result?.name || domain,
    status: json.result?.status || 'pending',
    cnameTarget,
  };
}
