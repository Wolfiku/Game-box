// ── Kesselwerk: Testumgebung ─────────────────────────────────────────────────
// Startet einen Dateiserver und das Rust-Backend mit einer Wegwerf-Datenbank.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const { chromium, devices } = createRequire(import.meta.url)('playwright');
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };

export async function starte({ backend = true } = {}) {
  const web = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('fehlt'); }
  });
  await new Promise(ok => web.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${web.address().port}/`;
  let server = null, dir = null, log = '';
  if (backend) {
    // Die Game-Box spricht auf localhost immer mit Port 8787
    dir = await mkdtemp(join(tmpdir(), 'kesselwerk-'));
    server = spawn(join(ROOT, 'server/target/release/gamebox-server'), [], { cwd: join(ROOT, 'server'), env: { ...process.env, GAMEBOX_DB: join(dir, 'test.db') } });
    server.stdout.on('data', d => { log += d; });
    server.stderr.on('data', d => { log += d; });
    for (let i = 0; ; i++) {
      if (server.exitCode !== null) throw new Error('Backend startet nicht: ' + log);
      if (await fetch('http://127.0.0.1:8787/api/health').then(r => r.ok).catch(() => false)) break;
      if (i > 60) throw new Error('Backend antwortet nicht: ' + log);
      await new Promise(ok => setTimeout(ok, 100));
    }
  }
  return {
    url, log: () => log,
    async ende() { web.close(); web.closeAllConnections?.(); if (server) { server.kill(); await rm(dir, { recursive: true, force: true }); } }
  };
}

export const browser = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
