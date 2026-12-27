// Sculpting helpers: soft-edged pads that hug any surface, lathes, tubes, and clay blobs from metaballs.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const gauss = (x, s) => Math.exp(-x * x / (2 * s * s));
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Grid surface. P(u,v) -> Vector3 for u,v in [0,1]; outward normal is dP/du x dP/dv unless flip.
export function surf(P, nu, nv, { closeU = false, flip = false, uf = u => u, vf = v => v } = {}) {
  const pos = [], idx = []; const W = closeU ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < W; i++) { const p = P(uf(i / nu), vf(j / nv)); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = j * W + (i + 1) % W, c = a + W, d = b + W; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// More rows near the ends so a rounded rim gets real curvature.
const edgeSpace = t => { const s = .5 - .5 * Math.cos(Math.PI * t); return lerp(t, s, .85); };
// A soft pad: base(x,y,h) places local plane metres (x right, y up) at height h off some surface.
// half width may vary with v, half height with u, so pads can be pointed or tapered.
export function pad(base, { w, h, t = .02, r = null, bevel = null, sink = .012, nu = 28, nv = 28, shapeX, shapeY, bulge = 0, ripple }) {
  const hw = w / 2, hh = h / 2; r = r ?? Math.min(hw, hh) * .3; const b = bevel ?? Math.min(t * 1.3, Math.min(hw, hh));
  const P = (u, v) => {
    const a = u * 2 - 1, c = v * 2 - 1; let y = c * hh; let wx = hw; const ey = hh - Math.abs(y); if (ey < r) wx = hw - r + Math.sqrt(Math.max(0, r * r - (r - ey) * (r - ey)));
    let x = a * wx; const dx = wx * (1 - Math.abs(a)), dy = hh * (1 - Math.abs(c)); const d = Math.min(1, Math.min(dx, dy) / b); let k = Math.sqrt(Math.max(0, 1 - (1 - d) * (1 - d)));
    let H = -sink + (t + sink) * k + bulge * (1 - a * a) * (1 - c * c) + (ripple ? ripple(a, c) * k : 0);
    if (shapeX) x = shapeX(x, y, a, c); if (shapeY) y = shapeY(x, y, a, c); return base(x, y, H);
  };
  return surf(P, nu, nv, { uf: edgeSpace, vf: edgeSpace });
}
export function lathe(pts, seg = 64, sx = 1, sz = 1) { // pts [[r,y]...] bottom to top on the outside, smoothed by the caller
  return surf((u, v) => { const i = Math.min(pts.length - 1, Math.round(v * (pts.length - 1))); const a = u * Math.PI * 2; return V(Math.sin(a) * pts[i][0] * sx, pts[i][1], Math.cos(a) * pts[i][0] * sz); }, seg, pts.length - 1, { closeU: true });
}
export function smooth(ctrl, n = 60, closed = false) { const c = new THREE.CatmullRomCurve3(ctrl.map(p => V(p[0], p[1], p[2] || 0)), closed, 'centripetal'); return c.getSpacedPoints(n).map(p => [p.x, p.y, p.z]); }
export function tube(pts, r, { seg = 10, closed = false, n = null, cap = true } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); const g = new THREE.TubeGeometry(c, n || pts.length * 3, r, seg, closed); g.deleteAttribute('uv'); if (closed || !cap) return g;
  const L = [g]; for (const p of [pts[0], pts[pts.length - 1]]) { const s = new THREE.SphereGeometry(r, seg, 8); s.deleteAttribute('uv'); s.translate(p.x, p.y, p.z); L.push(s); } return mergeGeometries(L);
}
export const strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; };
export const rbox = (w, h, d, r = .03, s = 3) => strip(mergeVertices(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01))));
export const ball = (r, a = 32, b = 20) => strip(new THREE.SphereGeometry(r, a, b));
// Rounded disc / button along +Z
export function button(r, h, rim = .25, seg = 32) { const p = smooth([[r * .96, -h * .3], [r, h * .15], [r * .93, h * .48], [r * (1 - rim * .5), h * .55], [r * (1 - rim), h * .42], [r * .5, h * .78], [r * .2, h * .95], [0.0005, h]], 26); const g = lathe(p, seg); g.rotateX(Math.PI / 2); return g; }
export function cyl(r, h, bev = .02, seg = 40, r2 = r) { const q = []; const f = k => k * Math.PI / 8; for (let i = 0; i <= 4; i++) q.push([r - bev + bev * Math.sin(f(i)), bev - bev * Math.cos(f(i))]); for (let i = 0; i <= 4; i++) q.push([r2 - bev + bev * Math.cos(f(i)), h - bev + bev * Math.sin(f(i))]); return lathe([[.0005, 0], ...q, [.0005, h]], seg); }
export const place = (g, p, q, s) => { const m = new THREE.Matrix4().compose(p || V(), q || new THREE.Quaternion(), s || V(1, 1, 1)); g.applyMatrix4(m); return g; };
export const quatZ = n => new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize());
export const merge = a => mergeGeometries(a.map(g => { g = strip(g); return g.index ? g.toNonIndexed() : g; }));

// Clay blobs: smooth union of spheres/ellipsoids [x,y,z,r, sx,sy,sz], optional flat floor, meshed with surface nets.
export function blob(balls, { k = .12, res = 40, floor = null, noise = 0, pad: pd = .1 } = {}) {
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const b of balls) { const s = [b[4] || 1, b[5] || 1, b[6] || 1];['x', 'y', 'z'].forEach((q, i) => { lo[q] = Math.min(lo[q], b[i] - b[3] * s[i] - pd); hi[q] = Math.max(hi[q], b[i] + b[3] * s[i] + pd); }); } if (floor != null) lo.y = Math.min(floor - pd, lo.y);
  const size = hi.clone().sub(lo), st = Math.max(size.x, size.y, size.z) / res, nx = Math.ceil(size.x / st) + 1, ny = Math.ceil(size.y / st) + 1, nz = Math.ceil(size.z / st) + 1;
  const f = (x, y, z) => { let a = 0; for (const b of balls) { const sx = b[4] || 1, sy = b[5] || 1, sz = b[6] || 1; const X = (x - b[0]) / sx, Y = (y - b[1]) / sy, Z = (z - b[2]) / sz; const d = (Math.sqrt(X * X + Y * Y + Z * Z) - b[3]) * Math.min(sx, sy, sz); a += Math.exp(-d / k * 4); } let d = -Math.log(a + 1e-30) * k / 4; if (floor != null) { const g = floor - y; const h = clamp(.5 - .5 * (d - g) / (k * .6)); d = lerp(d, g, h) + k * .6 * h * (1 - h); } if (noise) d += noise * Math.sin(x * 9 + 1) * Math.sin(y * 9 + 2) * Math.sin(z * 9); return d; };
  const F = new Float32Array(nx * ny * nz), id = (i, j, l) => i + nx * (j + ny * l); for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, l)] = f(lo.x + i * st, lo.y + j * st, lo.z + l * st);
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = []; const e = st * .25;
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const g = (a, b, d) => F[id(i + a, j + b, l + d)];
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { let p = g(0, a, b), q = g(1, a, b); if (p * q < 0) { x += p / (p - q); y += a; z += b; c++; } p = g(a, 0, b); q = g(a, 1, b); if (p * q < 0) { x += a; y += p / (p - q); z += b; c++; } p = g(a, b, 0); q = g(a, b, 1); if (p * q < 0) { x += a; y += b; z += p / (p - q); c++; } }
    if (!c) continue; let X = lo.x + (i + x / c) * st, Y = lo.y + (j + y / c) * st, Z = lo.z + (l + z / c) * st; let n;
    for (let q = 0; q < 2; q++) { n = V(f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)); const gl = n.length() / (2 * e); const d = f(X, Y, Z); n.normalize(); const m = clamp(d / Math.max(gl, .3), -st, st); X -= n.x * m; Y -= n.y * m; Z -= n.z * m; }
    vi[id(i, j, l)] = pos.length / 3; pos.push(X, Y, Z); nor.push(n.x, n.y, n.z);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[id(i, j, l)]; let b = F[id(i + 1, j, l)]; if (a * b < 0) quad(vi[id(i, j - 1, l - 1)], vi[id(i, j, l - 1)], vi[id(i, j, l)], vi[id(i, j - 1, l)], a < 0); b = F[id(i, j + 1, l)]; if (a * b < 0) quad(vi[id(i - 1, j, l - 1)], vi[id(i - 1, j, l)], vi[id(i, j, l)], vi[id(i, j, l - 1)], a < 0); b = F[id(i, j, l + 1)]; if (a * b < 0) quad(vi[id(i - 1, j - 1, l)], vi[id(i, j - 1, l)], vi[id(i, j, l)], vi[id(i - 1, j, l)], a < 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
