// node snap.mjs <spp> <scale> <t,t,t...> [portrait]  quick stills by time in seconds -> out/dev/s_*.png
import { open } from './lib.mjs'; const [, , spp, sc, ts, p] = process.argv; const w = Math.round(1920 * sc), h = Math.round(1080 * sc); const o = await open('out/dev', p ? { w: h, h: w } : { w, h }); 
for (const t of ts.split(',')) { const a = Date.now(); await o.pg.evaluate((f, s, n) => window.frame(f, s, n), +t * 24, +spp, `s_${t}.png`); console.log(t, Date.now() - a + 'ms'); } await o.close();
