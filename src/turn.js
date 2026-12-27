// Character sheet: node sheet.mjs
import * as THREE from 'three'; import { Accum, makeSamples } from './gl.js'; import { buildCharacter } from './character.js'; import { LOOK, envMap } from './look.js'; import { clay } from './mat.js'; import { V, surf } from './geo.js';
const Q = new URLSearchParams(location.search), W = +Q.get('w'), H = +Q.get('h');
try {
  const A = new Accum(document.getElementById('c'), W, H), scene = new THREE.Scene(); scene.environment = envMap(A.r); A.setup(scene, LOOK);
  const bg = clay('#b9c4b4', { rough: .8, smudge: 0, tint: 0 }); const cove = new THREE.Mesh(surf((u, v) => { const z = 4 - v * 10; const y = z > -2.2 ? 0 : (z < -4 ? 1.8 + (-4 - z) * 3 : (1.8 - Math.sqrt(Math.max(0, 3.24 - (-2.2 - z) ** 2)))); return V((u - .5) * 24, y, z); }, 4, 90), bg); cove.receiveShadow = true; scene.add(cove);
  const ch = buildCharacter(); scene.add(ch.root); window.ch = ch;
  window.shot = async (o, spp, name) => { const s = ch.state(); Object.assign(s, o.s || {}); ch.apply(s); const cam = new THREE.PerspectiveCamera(o.fov || 24, W / H, .05, 900); cam.position.set(...o.cam); cam.lookAt(...o.at); cam.updateMatrixWorld(); const f = o.focus || cam.position.distanceTo(V(...o.at)) - .4;
    await A.render(makeSamples(spp), () => ({ cam, focus: f, aperture: o.ap ?? .03, center: V(0, .8, 0), radius: 1.7 }), { exposure: 1 }); const b = await new Promise(r => A.r.domElement.toBlob(r, 'image/png')); await fetch('/' + name, { method: 'POST', body: b }); };
  window.ready = true;
} catch (e) { console.log(e.stack); window.failed = true; }
