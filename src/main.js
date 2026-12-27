import * as THREE from 'three'; import { Accum, makeSamples } from './gl.js'; import { LOOK, envMap } from './look.js'; import { build, FPS, CUTS, DUR } from './film.js';
const Q = new URLSearchParams(location.search), W = +Q.get('w'), H = +Q.get('h');
try {
  const A = new Accum(document.getElementById('c'), W, H), scene = new THREE.Scene(); scene.environment = envMap(A.r); A.setup(scene, LOOK); const film = build(scene, H > W); let cache = {};
  window.frame = async (f, spp, name, shutter = .5) => { const S = cache[spp] ||= makeSamples(spp), t0 = f / FPS; const end = CUTS.find(c => c > t0 + 1e-6) - 1e-4; // never smear across a cut
    await A.render(S, u => film.pose(Math.min(end, t0 + u * shutter / FPS), W, H), { exposure: 1, bloom: .10, vig: .20, fade: 1 }); await new Promise(r => setTimeout(r, 0)); if (A.lost) throw new Error('GPU context lost'); const b = await new Promise(r => A.r.domElement.toBlob(r, 'image/png')); await fetch('/' + name, { method: 'POST', body: b }); };
  window.ready = true;
} catch (e) { console.log(e.stack); window.failed = true; }
