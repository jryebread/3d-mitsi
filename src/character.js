// The Stationmaster. One pear-shaped mass, blank face, nose + clay moustache, and a costume that does the talking.
// Everything on the coat is sculpted onto the body surface through body(theta, y, height).
import * as THREE from 'three';
import { V, clamp, lerp, ss, gauss, surf, pad, lathe, smooth, tube, rbox, ball, button, cyl, place, quatZ, merge, blob, strip } from './geo.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clay } from './mat.js';
const TAU = Math.PI * 2, SZ = .89;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export const M = {
  skin: clay('#f3c9b4', { rough: .5, smudge: .07, tint: .025, skin: 1, scale: 4 }),
  nose: clay('#f0b8a2', { rough: .42, smudge: .05, tint: .02, skin: 1.1 }),
  coat: clay('#23365a', { rough: .43, smudge: .13, tint: .10, scale: 7, bump: .035, bumpScale: 11 }),
  coatDark: clay('#18233c', { rough: .5, smudge: .15 }),
  red: clay('#b3261f', { rough: .42, smudge: .13, tint: .08, scale: 6, bump: .02, bumpScale: 10 }),
  redTrim: clay('#bd2b22', { rough: .38 }),
  gold: clay('#e9a935', { rough: .27, metal: .92, smudge: .14, scale: 14, env: 1.25 }),
  silver: clay('#c9ccd2', { rough: .3, metal: .9, smudge: .15, scale: 14, env: 1.2 }),
  leather: clay('#5e2f1c', { rough: .44, smudge: .12, tint: .16, scale: 9, bump: .06, bumpScale: 40 }),
  black: clay('#101114', { rough: .2, smudge: .14, scale: 7, env: 1.2 }),
  boot: clay('#141417', { rough: .3, smudge: .2, scale: 9 }),
  ginger: clay('#b85a1c', { rough: .55, smudge: .1, tint: .16, scale: 16 }),
  white: clay('#f2ede2', { rough: .42 }),
  wood: clay('#d8c39c', { rough: .5, tint: .12, scale: 12 }),
};

// ---- body surface -------------------------------------------------------------------------------------------
const PROF = [[.06, .45], [.10, .50], [.15, .536], [.22, .556], [.31, .562], [.40, .545], [.47, .528], [.54, .533], [.62, .525], [.70, .50], [.78, .463], [.85, .42], [.90, .375], [.95, .31]];
function prof(y) { // Catmull-Rom through the table
  let i = 0; while (i < PROF.length - 2 && y > PROF[i + 1][0]) i++; const p1 = PROF[i], p2 = PROF[i + 1], p0 = PROF[Math.max(0, i - 1)], p3 = PROF[Math.min(PROF.length - 1, i + 2)];
  const h = p2[0] - p1[0], t = clamp((y - p1[0]) / h, -.5, 1.5), m1 = (p2[1] - p0[1]) / Math.max(1e-6, p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / Math.max(1e-6, p3[0] - p1[0]) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
const LAP = .30; // where the coat overlaps, right of centre
function relief(a, y) {
  a = wrapA(a); const r = prof(y); let d = 0;
  d -= .020 * gauss(y - .47, .035);                                       // belt cinch
  d += (.0085 * Math.sin(a * 9 + 1.3) + .006 * Math.sin(a * 15 + y * 9)) * gauss(y - .555, .035);   // gathers above the belt
  d += (.010 * Math.sin(a * 8 + .4) + .006 * Math.sin(a * 13.5 - y * 7)) * gauss(y - .385, .042);   // and below it
  d += .006 * Math.sin(a * 5 + y * 26) * gauss(Math.abs(a) - 1.35, .35) * gauss(y - .66, .1);         // creases under the arms
  const lap = (a - LAP) * r; d += .014 * (1 - ss(-.004, .006, lap)) * ss(-1.1, -.55, a - LAP) * 1;     // front overlap edge
  for (const s of [1.72, -1.72, Math.PI]) d -= .009 * gauss(wrapA(a - s) * r, .007);                  // side and back seams
  d -= .006 * gauss(y - .145, .006) * ss(.02, .1, Math.abs(a));                                          // hem stitch
  return d;
}
export function body(a, y, h = 0) {
  const e = .004, r = prof(y) + relief(a, y), dr = (prof(y + e) - prof(y - e)) / (2 * e); const c = Math.cos(a), s = Math.sin(a);
  const n = V(s, -dr, c / SZ).normalize(); const belly = .035 * gauss(y - .42, .2) * Math.max(0, c);
  return V(s * r, y, c * r * SZ + belly).addScaledVector(n, h);
}
const onBody = (a0, y0) => { const r = prof(y0); return (x, y, h) => body(a0 + x / r, y0 + y, h); };
const bodyN = (a, y) => body(a, y, .02).sub(body(a, y, 0)).normalize();

function coatShell() {
  const hem = a => { a = wrapA(a); return .075 + .085 * gauss(a, .17) + .06 * gauss(wrapA(a - Math.PI), .12); };
  return surf((u, v) => {
    const a = u * TAU; const y0 = hem(a);
    if (v < .1) { const k = v / .1, q = k * Math.PI * .5; const p = body(a, y0 + .03); const In = lerp(.72, 1, Math.sin(q)); return V(p.x * In, y0 + .03 - .03 * Math.sin(Math.min(1, k * 1.3) * Math.PI * .5) * (k < .77 ? 1 : 1) + (k > .77 ? (k - .77) / .23 * .012 : 0) + (1 - k) * .05, p.z * In); }
    return body(a, lerp(y0 + .012, .95, (v - .1) / .9));
  }, 560, 250, { closeU: true });
}
function belt() {
  const sec = []; const H = .047; for (let i = 0; i <= 44; i++) { const t = i / 44, y = lerp(-H, H, t); const edge = Math.min(1, Math.min(t, 1 - t) / .1); const k = Math.sqrt(1 - (1 - edge) ** 2); sec.push([y, -.02 + .044 * k + .006 * Math.abs(Math.sin(t * Math.PI * 3)) * k]); }
  return surf((u, v) => { const s = sec[Math.round(v * 44)]; const a = u * TAU; const w = .003 * Math.sin(a * 5) + .002 * Math.sin(a * 11 + 1); return body(a, .47 + s[0] + w, s[1] + .02); }, 260, 44, { closeU: true });
}

// ---- head ---------------------------------------------------------------------------------------------------
const HC = V(0, 1.135, .005), HR = V(.43, .335, .40), HU = .06;
export function head(a, y, h = 0) { const ny = clamp((y - HC.y) / HR.y, -1, 1), r = Math.sqrt(1 - ny * ny) * (1 - .05 * ny); const n = V(Math.sin(a) * r / HR.x, ny / HR.y, Math.cos(a) * r / HR.z).normalize(); return V(Math.sin(a) * r * HR.x, y, HC.z + Math.cos(a) * r * HR.z).addScaledVector(n, h); }
function headMesh() { const g = mergeVertices(strip(new THREE.SphereGeometry(1, 96, 64)).deleteAttribute('normal'), 1e-5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - .05 * y; p.setXYZ(i, p.getX(i) * HR.x * k, HC.y + y * HR.y, HC.z + p.getZ(i) * HR.z * k); } g.computeVertexNormals(); return strip(g); }
function moustache() {
  const parts = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const b = [], n = 13, f = i / 5; const a0 = .035 + f * .02, a1 = lerp(.62, .18, f), y0 = lerp(1.012, .995, f) + HU, y1 = lerp(.985, .905, Math.pow(f, .8)) + HU;
    for (let j = 0; j <= n; j++) { const t = j / n; const a = lerp(a0, a1, t), sag = -.035 * Math.sin(t * Math.PI) * (1 - f) + (1 - f) * .03 * t * t * t; const y = lerp(y0, y1, Math.pow(t, 1.25)) + sag * -.2 + .012 * Math.sin(t * 3) * (1 - f); const r = lerp(.026, .034, Math.sin(Math.min(1, t * 1.25) * Math.PI)) * (1 - .55 * ss(.7, 1, t)); const p = head(s * a, y, .012 + .02 * Math.sin(t * Math.PI) + .012 * (1 - Math.abs(f - .4))); b.push([p.x, p.y, p.z, r]); }
    parts.push(blob(b, { k: .016, res: 46, pad: .02 }));
  }
  return merge(parts);
}

// ---- cap (own group, origin at the band's bottom centre) --------------------------------------------------------
const BX = .412, BZ = .392, BH = .105;
const rim = f => { const c = Math.cos(f), s = Math.sin(f); const z = c > 0 ? c * .475 : c * .60, x = s * .55; const t = clamp((z + .60) / 1.075); return V(x, .135 + .285 * Math.pow(t, 1.7) - .035 * s * s, z); };
function crown(f, v) { // v 0..1 side wall, 1..2 top
  const c = Math.cos(f), s = Math.sin(f), R = rim(f);
  if (v <= 1) { const A = V(BX * s, BH - .01, BZ * c), Q = V(R.x * 1.03, lerp(BH, R.y, .38), R.z * 1.035); const p = A.multiplyScalar((1 - v) ** 2).addScaledVector(Q, 2 * v * (1 - v)).addScaledVector(R, v * v); const w = .007 * Math.sin(f * 7 + 1) * Math.sin(v * Math.PI) * (c < .2 ? 1 : .15); p.x += s * w; p.z += c * w; return p; }
  const q = 2 - v; const x = R.x * q, z = R.z * q; const t = clamp((z + .60) / 1.075); const edge = Math.sqrt(Math.max(0, 1 - q * q)); return V(x, .135 + .285 * Math.pow(t, 1.7) - .035 * s * s * q * q + .038 * edge - .03 * gauss(q, .35) + .006 * Math.sin(x * 14) * Math.sin(z * 9 + 1) * edge, z);
}
const crownN = (f, v) => { const e = .01, p = crown(f, v), a = crown(f + e, v).sub(p), b = crown(f, v + e).sub(p); return a.cross(b).normalize(); };
export function wheelEmblem(R) { const g = []; const t = new THREE.TorusGeometry(R, R * .2, 14, 40); g.push(t); for (let i = 0; i < 6; i++) { const c = cyl(R * .1, R, R * .03, 10); c.rotateZ(i * TAU / 6); g.push(c); } g.push(button(R * .32, R * .36, .3, 20)); for (let i = 0; i < 12; i++) { const b = ball(R * .085, 10, 8); const a = i * TAU / 12; b.translate(Math.cos(a) * R, Math.sin(a) * R, R * .2); g.push(b); } return merge(g); }
function buildCap() {
  const G = new THREE.Group(); const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  add(surf((u, v) => crown(u * TAU, v * 2), 200, 110, { closeU: true }), M.red);
  add(tube([...Array(90).keys()].map(i => rim(i / 90 * TAU)), .0115, { closed: true, n: 360, seg: 10 }), M.gold);
  add(tube([...Array(90).keys()].map(i => crown(i / 90 * TAU, .05).multiply(V(1.012, 1, 1.012))), .0085, { closed: true, n: 300, seg: 8 }), M.gold);
  { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26, e = Math.min(1, Math.min(t, 1 - t) / .1); p.push([lerp(-.012, .010, Math.sqrt(1 - (1 - e) ** 2)), lerp(-.012, BH, t)]); } add(surf((u, v) => { const s = p[Math.round(v * 26)], a = u * TAU; return V(Math.sin(a) * (BX + s[0]), s[1], Math.cos(a) * (BZ + s[0])); }, 160, 26, { closeU: true }), M.coat); }
  // underside, so a flying cap is not hollow
  add(surf((u, v) => { const a = u * TAU, r = lerp(.985, 0, v); return V(Math.sin(a) * BX * r, lerp(-.008, .10, Math.sqrt(Math.min(1, v * 3))), Math.cos(a) * BZ * r); }, 80, 20, { closeU: true, flip: false }), M.coatDark).geometry.scale(1, 1, 1);
  // brim
  const brim = (x, y, h) => { const a = x / .4; const s = (y + .11) / .22; const L = .205 * Math.pow(Math.max(0, Math.cos(a * .98)), .62); const d = s * L; const n = V(Math.sin(a) * .55, .83, Math.cos(a) * .55).normalize(); return V(Math.sin(a) * (BX - .012 + d), .028 - d * .42 - d * d * 1.25 - .012 * a * a, Math.cos(a) * (BZ - .012 + d)).addScaledVector(n, h); };
  const bw = 1.18; const top = pad(brim, { w: bw, h: .22, t: .012, sink: .012, r: .01, bevel: .02, nu: 90, nv: 34 }); const m = add(top, M.black);
  const under = pad((x, y, h) => brim(x, y, -h * .8), { w: bw, h: .22, t: .012, sink: 0, r: .01, bevel: .02, nu: 90, nv: 24 }); const ix = under.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } under.computeVertexNormals(); add(under, M.black);
  add(tube([...Array(50).keys()].map(i => brim(lerp(-bw / 2 * .985, bw / 2 * .985, i / 49), .11, 0)), .0105, { n: 180 }), M.black);
  // twisted cord with sliders and end buttons
  const cord = f => V(Math.sin(f) * (BX + .024), .030 + .010 * Math.cos(f * 1.6), Math.cos(f) * (BZ + .024)); const L = [], N = 62;
  for (let i = 0; i <= N; i++) { const f = lerp(-1.42, 1.42, i / N), p = cord(f); const b = ball(1, 12, 8); b.scale(.0085, .0205, .017); b.rotateZ(-.62); b.rotateY(f); b.translate(p.x, p.y, p.z); L.push(b); }
  for (const s of [-1, 1]) { const p = cord(s * 1.47), n = V(Math.sin(s * 1.47), 0, Math.cos(s * 1.47)); L.push(place(button(.027, .026), p.clone().addScaledVector(n, .0), quatZ(n))); for (const q of [1.0, 1.1]) { const f = s * q, c = cord(f), m = V(Math.sin(f), 0, Math.cos(f)); const t = new THREE.TorusGeometry(.021, .0085, 10, 24); t.scale(.8, 1.25, 1); L.push(place(strip(t), c.addScaledVector(m, .012), quatZ(m))); } }
  add(merge(L), M.gold);
  // front badge: enamel disc with a brass engine wheel, on a sunburst of clay petals
  const bp = crown(0, .56), bn = crownN(0, .56), q = quatZ(bn); add(place(button(.082, .022, .12, 40), bp, q), M.gold); add(place(button(.069, .028, .06, 40), bp, q), M.coat); add(place(wheelEmblem(.045), bp.clone().addScaledVector(bn, .027), q), M.gold);
  const pet = []; for (let i = 0; i < 16; i++) { const a = i * TAU / 16; const b = ball(1, 12, 8); b.scale(.014, .024, .011); b.translate(0, .086, .004); b.rotateZ(a); pet.push(b); } add(place(merge(pet), bp, q), M.gold);
  return G;
}

// ---- arm: a tapered sleeve bent along a curve toward a hand target -------------------------------------------------
class Arm {
  constructor(side, parent) {
    this.s = side; this.NU = 40; this.NV = 44; this.S = V(side * .40, .735, .015); const n = (this.NU) * (this.NV + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const ix = []; for (let j = 0; j < this.NV; j++) for (let i = 0; i < this.NU; i++) { const a = j * this.NU + i, b = j * this.NU + (i + 1) % this.NU, c = a + this.NU, d = b + this.NU; ix.push(a, b, c, b, d, c); } g.setIndex(ix);
    this.g = g; this.mesh = new THREE.Mesh(g, M.coat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
    const h = this.hand = new THREE.Group(); parent.add(h); const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; h.add(o); return o; }; // hand points along +Y, palm faces +Z
    const cuff = smooth([[.10, -.02], [.128, -.012], [.142, .012], [.144, .045], [.137, .066], [.118, .068], [.105, .05], [.09, .02]], 40); add(lathe(cuff, 48), M.coat);
    add(lathe(smooth([[.140, .010], [.150, .013], [.152, .022], [.150, .031], [.140, .034]], 14), 48), M.gold); const pip = new THREE.TorusGeometry(.129, .0085, 10, 48); pip.rotateX(Math.PI / 2); pip.translate(0, .066, 0); add(strip(pip), M.redTrim);
    add(blob([[0, .03, 0, .092, 1, 1, .84], [0, .095, .004, .094, 1.06, 1, .74], [0, .135, .01, .078, 1.12, 1, .70]], { k: .05, res: 40 }), M.skin); this.up = V(0, 0, 1);
  }
  set(T, elbow, roll) { // T wrist, elbow = how far the middle bows out (vector)
    const { S, NU, NV } = this, p = this.g.attributes.position.array, nn = this.g.attributes.normal.array; const C = S.clone().add(T).multiplyScalar(.5).add(elbow); const t0 = C.clone().sub(S).normalize();
    let u = Math.abs(t0.y) > .9 ? V(0, 0, 1) : V(0, 1, 0); u.cross(t0).normalize(); let tp = t0.clone(); const q = new THREE.Quaternion(), P = V(), D = V(), w = V(), bend = C.clone().sub(S.clone().add(T).multiplyScalar(.5)); const amt = clamp(bend.length() / .16); if (amt > 0) bend.normalize();
    for (let j = 0; j <= NV; j++) {
      const t = j / NV, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; P.set(S.x * a + C.x * b + T.x * c, S.y * a + C.y * b + T.y * c, S.z * a + C.z * b + T.z * c); D.copy(C).sub(S).multiplyScalar(1 - t).addScaledVector(V().subVectors(T, C), t).normalize(); q.setFromUnitVectors(tp, D); u.applyQuaternion(q); tp.copy(D); w.crossVectors(D, u);
      const r = lerp(.150, .116, Math.pow(t, .8)) + .012 * Math.sin(t * Math.PI), fold = amt * gauss(t - .5, .16) * .011;
      for (let i = 0; i < NU; i++) { const f = i / NU * TAU, cf = Math.cos(f), sf = Math.sin(f); const nx = u.x * cf + w.x * sf, ny = u.y * cf + w.y * sf, nz = u.z * cf + w.z * sf; const inner = clamp(-(nx * bend.x + ny * bend.y + nz * bend.z) * 1.2); const ph = t * 44 + Math.sin(f * 2) * .8, k = r + fold * inner * Math.sin(ph) + .0035 * Math.sin(t * 17 + f * 3); const dk = fold * inner * Math.cos(ph) * 44 / .42; const o = (j * NU + i) * 3; p[o] = P.x + nx * k; p[o + 1] = P.y + ny * k; p[o + 2] = P.z + nz * k; const L = 1 / Math.hypot(1, dk); nn[o] = (nx - D.x * dk) * L; nn[o + 1] = (ny - D.y * dk) * L; nn[o + 2] = (nz - D.z * dk) * L; }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
    const X = D.clone().cross(this.up); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); const Z = V().crossVectors(X, D).normalize(); X.crossVectors(D, Z); this.hand.matrixAutoUpdate = true; this.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, D, Z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll)); this.hand.position.copy(T);
  }
}

export function pocketWatch() {
  const G = new THREE.Group(); const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; G.add(o); return o; }; const R = .125;
  add(place(lathe(smooth([[.0005, -.03], [R * .6, -.027], [R * .95, -.012], [R * 1.04, .004], [R * 1.0, .02], [R * .9, .024], [R * .86, .014]], 40), 64), V(), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)), M.gold);
  const f = new THREE.CircleGeometry(R * .9, 64); f.translate(0, 0, .013); add(strip(f), M.white);
  const tick = []; for (let i = 0; i < 12; i++) { const b = rbox(i % 3 ? .007 : .012, i % 3 ? .016 : .024, .006, .002); b.translate(0, R * .72, .015); b.rotateZ(i * TAU / 12); tick.push(b); } add(merge(tick), M.black);
  const h1 = rbox(.012, .062, .006, .003); h1.translate(0, .026, .020); const h2 = rbox(.009, .088, .006, .003); h2.translate(0, .038, .024); const A = add(h1, M.black), B = add(h2, M.black); A.rotation.z = -1.0; B.rotation.z = .35; const s = rbox(.004, .1, .004, .0015); s.translate(0, .034, .029); G.sec = add(s, M.redTrim); add(place(button(.012, .012), V(0, 0, .026)), M.gold);
  const c = cyl(.02, .035, .005, 20); c.translate(0, R + .004, 0); add(c, M.gold); const t = new THREE.TorusGeometry(.03, .0075, 10, 28); t.translate(0, R + .062, 0); add(strip(t), M.gold); return G;
}
export function signal() { // the stationmaster's disc on a stick; origin where the hand grips it
  const G = new THREE.Group(), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  const h = cyl(.021, .34, .01, 20); h.translate(0, -.09, 0); add(h, M.wood); const gr = cyl(.027, .12, .01, 20); gr.translate(0, -.1, 0); add(gr, M.leather);
  const D = G.disc = new THREE.Group(); D.position.y = .24; G.add(D); const dd = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; g.translate(0, .15, 0); D.add(o); };
  const w = cyl(.175, .034, .014, 64); w.rotateX(Math.PI / 2); w.translate(0, 0, -.017); dd(w, M.white); const r = cyl(.138, .046, .008, 64); r.rotateX(Math.PI / 2); r.translate(0, 0, -.023); dd(r, M.redTrim); const b = merge([rbox(.19, .046, .058, .012)]); dd(b, M.white); return G;
}

export function buildCharacter() {
  const root = new THREE.Group(), rock = new THREE.Group(), B = new THREE.Group(); root.add(rock); rock.add(B); const add = (g, m, p = B) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  add(coatShell(), M.coat); add(headMesh(), M.skin); { const n = ball(1, 40, 28); n.scale(.077, .072, .088); n.translate(0, 1.075 + HU, .43); add(n, M.nose); } add(moustache(), M.ginger);
  add(belt(), M.leather);
  // collar
  const cs = smooth([[.472, .822], [.478, .855], [.466, .905], [.440, .938], [.408, .93], [.392, .89]], 60); const col = (x, y, h) => { const a = Math.PI + x / .46; const t = clamp((y + .10) / .20) * 60, i = Math.min(59, t | 0), k = t - i, p0 = cs[i], p1 = cs[i + 1]; const r = lerp(p0[0], p1[0], k), Y = lerp(p0[1], p1[1], k); const tx = p1[0] - p0[0], ty = p1[1] - p0[1], l = Math.hypot(tx, ty) || 1; const fr = Math.PI - Math.abs(a - Math.PI), tip = gauss(fr - .1, .22) * (1 - t / 60); const nr = ty / l, ny = -tx / l; return V(Math.sin(a) * (r + nr * h + tip * .015), Y + ny * h - tip * .055, Math.cos(a) * (r + nr * h + tip * .02) * .945 + .012); };
  const CW = .46 * (TAU - .30); add(pad(col, { w: CW, h: .2, t: .020, sink: .014, r: .012, bevel: .02, nu: 260, nv: 44 }), M.coat);
  { const e = []; const y0 = -.092; for (let i = 0; i <= 120; i++) e.push(col(lerp(-CW / 2 * .985, CW / 2 * .985, i / 120), y0, .012)); add(tube(e, .0075, { n: 420, seg: 8 }), M.redTrim); }
  for (const s of [-1, 1]) { const cx = -s * (CW / 2 - .115); const f = (x, y, h) => col(cx + x, -.045 + y, h + .017); add(pad(f, { w: .155, h: .072, t: .013, r: .015 }), M.redTrim); const L = []; for (let i = 0; i < 3; i++) { const b = ball(1, 14, 10); b.scale(.017, .021, .010); const p = f(-.045 + i * .045, 0, .014); b.translate(p.x, p.y, p.z); L.push(b); } add(merge(L), M.gold); }
  // front edge piping, buttons
  add(tube([...Array(40).keys()].map(i => body(LAP + .012, lerp(.09, .85, i / 39), .004)), .0085, { n: 160, seg: 8 }), M.redTrim);
  const gold = [], bt = (a, y, r, h = .024) => { const n = bodyN(a, y); gold.push(place(button(r, h), body(a, y, .002), quatZ(n))); }; for (const s of [-1, 1]) for (const y of [.765, .625, .345, .235]) bt(s * .195 * (.52 / prof(y)), y, .037, .03); bt(Math.PI - .2, .56, .03); bt(Math.PI + .2, .56, .03);
  // pockets
  const pocket = (a, y, w, h, t) => { const f = onBody(a, y); add(pad(f, { w, h, t, r: .03, bulge: .012, ripple: (p, q) => .003 * Math.sin(p * 6 + q * 3) }), M.coat); add(pad(f, { w: w * .16, h: h * .84, t: t + .016, r: .01, bevel: .012 }), M.coat); const fy = h * .36; add(pad((x, Y, k) => f(x, Y + fy, k + t * .75), { w: w * 1.1, h: h * .5, t: .017, r: .018, bevel: .014, shapeY: (x, Y, p, q) => Y - .022 * (1 - Math.abs(p)) * (1 - q) * .5 }), M.coat); const p = f(0, fy - h * .17, t + .024), n = bodyN(a, y + fy - h * .17); gold.push(place(button(.0185, .016), p, quatZ(n))); };
  for (const s of [-1, 1]) { pocket(s * .74, .66, .205, .165, .020); pocket(s * .80, .265, .23, .17, .020); }
  // buckle
  { const f = (x, y, h) => body(x / .528, .47 + y, h + .034); add(pad(f, { w: .185, h: .15, t: .026, r: .028, bevel: .018 }), M.gold); add(pad((x, y, h) => f(x, y, h + .018), { w: .13, h: .097, t: .014, r: .016, bevel: .01 }), M.silver); add(place(wheelEmblem(.028), body(0, .47, .071), quatZ(bodyN(0, .47))), M.gold); add(pad((x, y, h) => body(.36 + x / .528, .47 + y, h + .030), { w: .036, h: .118, t: .016, r: .01 }), M.leather); }
  // ticket pouch
  { const f = (x, y, h) => body(-1.12 + x / .55, .40 + y, h); add(pad(f, { w: .19, h: .19, t: .085, r: .035, bevel: .04, bulge: .01 }), M.leather); add(pad((x, y, h) => f(x, y + .048, h + .078), { w: .20, h: .115, t: .018, r: .03, bevel: .016 }), M.leather); gold.push(place(button(.019, .018), f(0, .008, .094), quatZ(bodyN(-1.12, .40)))); }
  // watch chain, pin and ribbon
  { const L = [], P = [], a0 = .195, a1 = .74; for (let i = 0; i <= 40; i++) { const t = i / 40; P.push(body(lerp(a0, a1, t), lerp(.617, .605, t) - .075 * Math.sin(t * Math.PI), .034)); } const c = new THREE.CatmullRomCurve3(P), N = 19; for (let i = 0; i <= N; i++) { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N); const g = new THREE.TorusGeometry(.0115, .004, 8, 16); g.scale(1.45, 1, 1); const X = t, n = bodyN(lerp(a0, a1, i / N), .56), Z = i % 2 ? n : V().crossVectors(t, n).normalize(); const Y = V().crossVectors(Z, X).normalize(); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y))); g.translate(p.x, p.y, p.z); L.push(strip(g)); } add(merge(L), M.gold); }
  { const a = -.74, y = .772; ['#d6452b', '#efe6d0', '#2f7fb5'].forEach((c, i) => add(pad((x, Y, h) => body(a + (x + (i - 1) * .043) / .47, y + Y, h), { w: .042, h: .032, t: .013, r: .005, bevel: .008, nu: 12, nv: 12 }), clay(c, { rough: .45 }))); }
  add(merge(gold), M.gold);
  // feet: boots plus a stub of trouser
  const feet = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .185, 0, .03); rock.add(g); add(blob([[0, .075, .16, .135, 1.1, .82, 1.2], [0, .10, -.02, .12, 1.05, 1.1, 1.1]], { k: .08, res: 48, floor: .02 }), M.boot, g); { const so = lathe(smooth([[.0005, 0], [.135, 0], [.150, .012], [.150, .026], [.14, .034], [.0005, .034]], 40), 48, 1, 1.38); so.translate(0, 0, .085); add(so, M.black, g); } const c = cyl(.125, .20, .02, 32); c.translate(0, .08, -.03); add(c, M.coatDark, g); return g; });
  const cap = new THREE.Group(); root.add(cap); cap.add(buildCap()); const CAP = V(0, 1.262, -.015);
  const L = new Arm(-1, B), R = new Arm(1, B); // L is on the viewer's left when he faces us
  const st = () => ({ x: 0, y: 0, z: 0, yaw: 0, lx: 0, lz: 0, sq: 0, foot: [[0, 0, 0], [0, 0, 0]], cap: { rx: -.05, rz: 0, ry: 0, up: 0, free: 0, pos: [0, 0, 0], q: null }, L: { t: [-.70, .50, .16], e: [-.07, .05, -.02], roll: 0, up: [0, 0, 1] }, R: { t: [.70, .50, .16], e: [.07, .05, -.02], roll: 0, up: [0, 0, 1] } });
  const m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion();
  function apply(s) {
    root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.yaw, 0); rock.rotation.set(s.lx, 0, s.lz, 'ZXY'); const k = 1 + s.sq, w = 1 / Math.sqrt(k); B.scale.set(w, k, w); B.position.y = .055;
    feet.forEach((f, i) => { const o = s.foot[i]; f.position.set((i ? 1 : -1) * .185, o[0], .03 + o[1]); f.rotation.x = o[2]; });
    for (const [A, a] of [[L, s.L], [R, s.R]]) { A.up.set(...a.up); A.set(V(...a.t), V(...a.e), a.roll); }
    const c = s.cap; if (c.free) { root.updateMatrixWorld(true); m1.copy(root.matrixWorld).invert(); cap.matrixAutoUpdate = false; cap.matrix.compose(V(...c.pos), c.q, V(1, 1, 1)).premultiply(m1); }
    else { cap.matrixAutoUpdate = false; rock.updateMatrix(); B.updateMatrix(); B.updateMatrix(); cap.matrix.compose(V(CAP.x, CAP.y + c.up, CAP.z), q1.setFromEuler(new THREE.Euler(c.rx, c.ry, c.rz, 'YXZ')), V(1, 1, 1)).premultiply(B.matrix).premultiply(rock.matrix); } cap.matrixWorldNeedsUpdate = true;
  }
  return { root, rock, B, cap, L, R, feet, state: st, apply, CAP };
}
