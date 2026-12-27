import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import * as esbuild from 'esbuild'; import puppeteer from 'puppeteer-core';
const D = path.dirname(new URL(import.meta.url).pathname);
export async function open(outDir, { w = 1920, h = 1080, entry = 'src/main.js', q = '' } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await esbuild.build({ entryPoints: [path.join(D, entry)], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'warning' }); const js = b.outputFiles[0].contents;
  const srv = http.createServer((q, s) => {
    if (q.method === 'POST') { const c = []; q.on('data', d => c.push(d)); q.on('end', () => { fs.writeFileSync(path.join(outDir, path.basename(q.url)), Buffer.concat(c)); s.end('ok'); }); return; }
    if (q.url === '/bundle.js') { s.setHeader('content-type', 'text/javascript'); return s.end(js); }
    s.setHeader('content-type', 'text/html'); s.end(fs.readFileSync(path.join(D, 'harness.html')));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const root = path.join(os.homedir(), '.cache/hyperframes/chrome/chrome-headless-shell'); const v = fs.readdirSync(root).filter(f => f.startsWith('mac_arm')).sort().pop();
  const br = await puppeteer.launch({ executablePath: path.join(root, v, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'), headless: 'shell', protocolTimeout: 1200000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const pg = await br.newPage(); await pg.setViewport({ width: 640, height: 360 });
  pg.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver Message/.test(t)) console.log('[page]', t.slice(0, 1500)); }); pg.on('pageerror', e => console.log('[error]', String(e.stack || e).slice(0, 1500)));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/?w=${w}&h=${h}${q}`); await pg.waitForFunction('window.ready===true||window.failed', { timeout: 300000 });
  return { pg, close: async () => { await br.close(); srv.close(); } };
}
