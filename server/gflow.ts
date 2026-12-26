import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const ALLOWED_ASPECTS = new Set(['16:9', '4:3', '1:1', '3:4', '9:16']);

export interface GflowStatus {
  installed: boolean;
  authenticated: boolean;
  bin: string;
  detail: string;
  checkedAt: string;
}

export function validateGflowBin(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return 'gflow';
  if (!/^[a-zA-Z0-9._\-\/]+$/.test(clean) || clean.includes('..')) {
    throw new Error('Invalid gflow binary path. Use "gflow" or an absolute executable path.');
  }
  return clean;
}

export function buildGflowCommand(prompt: string, aspectRatio: string, outFile: string): string {
  const safePrompt = prompt.replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
  const safeRatio = ALLOWED_ASPECTS.has(aspectRatio) ? aspectRatio : '16:9';
  const safeOut = path.basename(outFile);
  return `gflow image t2i "${safePrompt}" --aspect ${safeRatio} --out-file ${safeOut}`;
}

export async function detectGflow(customBin?: string): Promise<GflowStatus> {
  let bin = 'gflow';
  const checkedAt = new Date().toISOString();
  try {
    bin = validateGflowBin(customBin);
  } catch (err) {
    return {
      installed: false,
      authenticated: false,
      bin: customBin || 'gflow',
      detail: err instanceof Error ? err.message : 'Invalid gflow binary path.',
      checkedAt,
    };
  }

  try {
    const { stdout, stderr } = await execFileAsync(bin, ['auth', 'status'], {
      timeout: 8000,
      windowsHide: true,
    });
    const info = (stdout || stderr || '').trim().slice(0, 200);
    return {
      installed: true,
      authenticated: true,
      bin,
      detail: info || 'Authenticated via gflow-cli.',
      checkedAt,
    };
  } catch (err: unknown) {
    const e = err as { code?: string | number; stdout?: string; stderr?: string; message?: string };
    if (e.code === 'ENOENT') {
      return {
        installed: false,
        authenticated: false,
        bin,
        detail: 'Install with: uv tool install gflow-cli && gflow auth login --browser chrome',
        checkedAt,
      };
    }
    const msg = (e.stderr || e.stdout || e.message || '').trim().slice(0, 200);
    return {
      installed: true,
      authenticated: false,
      bin,
      detail: msg || 'Installed, but not logged in. Run: gflow auth login --browser chrome',
      checkedAt,
    };
  }
}

export async function runGflowImage(opts: {
  prompt: string;
  aspectRatio: '16:9' | '4:3' | '1:1' | '3:4' | '9:16';
  outPath: string;
  customBin?: string;
}): Promise<{ ok: true; filePath: string } | { ok: false; error: string; notInstalled?: boolean }> {
  let bin = 'gflow';
  try {
    bin = validateGflowBin(opts.customBin);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid gflow binary path.' };
  }

  const ratio = ALLOWED_ASPECTS.has(opts.aspectRatio) ? opts.aspectRatio : '16:9';
  const dir = path.dirname(opts.outPath);
  const ext = path.extname(opts.outPath) || '.png';
  const base = path.basename(opts.outPath, ext);
  fs.mkdirSync(dir, { recursive: true });

  try {
    await execFileAsync(
      bin,
      ['image', 't2i', opts.prompt, '--aspect', ratio, '--out-file', opts.outPath],
      { timeout: 120000, windowsHide: true }
    );

    if (fs.existsSync(opts.outPath) && fs.statSync(opts.outPath).size > 0) {
      return { ok: true, filePath: opts.outPath };
    }
    // gflow-cli may append _1 suffix for multi-image output templates
    const alt = path.join(dir, `${base}_1${ext}`);
    if (fs.existsSync(alt) && fs.statSync(alt).size > 0) {
      fs.renameSync(alt, opts.outPath);
      return { ok: true, filePath: opts.outPath };
    }
    return { ok: false, error: 'gflow finished without writing an image file.' };
  } catch (err: unknown) {
    const e = err as { code?: string | number; stderr?: string; stdout?: string; message?: string };
    if (e.code === 'ENOENT') {
      return { ok: false, notInstalled: true, error: 'gflow-cli is not installed on this server.' };
    }
    const detail = (e.stderr || e.stdout || e.message || 'gflow generation failed').trim().slice(0, 220);
    return { ok: false, error: detail };
  }
}
