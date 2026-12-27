// node render.mjs <outDir> <from> <to> <spp> [scale] [portrait]   frames already on disk are skipped
import { open } from './lib.mjs'; import fs from 'node:fs'; const [, , dir, a, b, spp, sc = 1, p] = process.argv; const w = Math.round(1920 * sc / 2) * 2, h = Math.round(1080 * sc / 2) * 2;
const start = () => open(dir, p ? { w: h, h: w } : { w, h }); let o = await start(), tries = 0; const t0 = Date.now(); let n = 0;
for (let f = +a; f <= +b; f++) {
  const nm = `f${String(f).padStart(4, '0')}.png`; if (fs.existsSync(`${dir}/${nm}`)) continue; const t = f / 24, fast = t > 9.2 && t < 11.7 ? 1.6 : 1;
  try { await o.pg.evaluate((f, s, n) => window.frame(f, s, n), f, Math.round(+spp * fast), nm); if (fs.statSync(`${dir}/${nm}`).size < 4e5 * sc * sc) throw new Error('blank frame, context lost'); tries = 0; if (++n % 24 === 0) console.log(f, ((Date.now() - t0) / n | 0) + 'ms/frame'); }
  catch (e) { if (!/context lost/i.test(String(e)) || ++tries > 3) throw e; console.log('GPU context lost at', f, '- fresh browser, same frame'); fs.rmSync(`${dir}/${nm}`, { force: true }); await o.close(); o = await start(); f--; }
}
console.log('done', n, ((Date.now() - t0) / 1000 | 0) + 's'); await o.close();
