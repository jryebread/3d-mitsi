// The performance. pose(t) is a pure function of time in seconds, so any instant can be rendered in any order.
import * as THREE from 'three';
import { V, clamp, lerp, ss, rng, blob, ball } from './geo.js'; import { buildCharacter, pocketWatch, signal, M } from './character.js'; import { buildWorld, buildTrain, TZ, GY } from './world.js'; import { clay, TIME, GUST } from './mat.js';
export const FPS = 24, DUR = 15.0, T_TRAIN = 9.5, SPEED = 16.5, T_HAT = 12.62;
export const CUTS = [0, 3.1, 6.15, 8.3, 11.05, DUR];
const ez = { io: x => x * x * (3 - 2 * x), o: x => 1 - (1 - x) ** 3, i: x => x * x * x, lin: x => x, back: x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, hold: () => 0 };
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t);
const key = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], ez[k[i][2] || 'io']((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };
const spring = (t, t0, a, f = 3.2, d = 5) => t < t0 ? 0 : a * Math.exp(-(t - t0) * d) * Math.cos((t - t0) * f * 6.283);
const WALK0 = -.5, WALK1 = 2.62, STEP = 2.55; // steps per second
export function build(scene, portrait) {
  const world = buildWorld(); scene.add(world); const ch = buildCharacter(); scene.add(ch.root); const train = buildTrain(); scene.add(train); const watch = pocketWatch(); ch.B.add(watch); const sig = signal(); ch.R.hand.add(sig); sig.position.set(0, .10, .01); sig.rotation.x = Math.PI / 2;
  const chain = new THREE.InstancedMesh((() => { const g = new THREE.TorusGeometry(.0115, .004, 8, 14); g.scale(1.45, 1, 1); return g; })(), M.gold, 26); chain.castShadow = true; chain.frustumCulled = false; ch.B.add(chain);
  // steam: clay puffs that swell and shrink away
  const R = rng(5); const pg = blob([[0, 0, 0, .34], [.28, .08, .05, .24], [-.26, .05, .08, .25], [.05, .27, 0, .24], [-.05, -.1, .24, .24], [.1, .02, -.26, .25], [-.2, .2, -.12, .18], [.22, -.12, .16, .19]], { k: .07, res: 34 }); const pm = clay('#f4f1ea', { rough: .85, smudge: 0, tint: 0 }); pm.emissive = new THREE.Color('#aab4c4'); pm.emissiveIntensity = .12; const NP = 74, puffs = new THREE.InstancedMesh(pg, pm, NP); puffs.castShadow = puffs.receiveShadow = true; puffs.frustumCulled = false; scene.add(puffs);
  const PF = [...Array(NP).keys()].map(i => ({ t: 8.4 + i * .042, a: R() * 6, dx: R() - .5, dy: R(), dz: R() - .5, s: lerp(.65, 1.25, R()), low: i % 3 === 2 }));
  const lg = ball(1, 12, 8); lg.scale(.05, .008, .026); const lm = clay('#fff', { rough: .5, smudge: 0 }), NL = 130, leaves = new THREE.InstancedMesh(lg, lm, NL); leaves.castShadow = true; leaves.frustumCulled = false; scene.add(leaves); const col = new THREE.Color(); const LF = [...Array(NL).keys()].map(i => { leaves.setColorAt(i, col.set(['#6da02a', '#86b534', '#b7a23a', '#c9732c', '#527f22'][i % 5])); const x0 = lerp(-3.5, 4.5, R()); return { x0, t: T_TRAIN - x0 / SPEED + R() * 1.0, z0: lerp(-1.3, -.7, R()), vx: -lerp(2, 7, R()), vy: lerp(1.6, 4.4, R()), vz: lerp(.3, 2.6, R()), w: V(R() * 9, R() * 9, R() * 7), f: R() * 6, s: lerp(.8, 1.4, R()) }; });
  const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), eu = new THREE.Euler();
  const landedYaw = Math.PI * 2 * 6 + .10;
  function act(t) {
    const s = ch.state(); s.y = 0;
    // waddle in
    const wt = clamp(t, WALK0, WALK1), ph = (wt - WALK0) * STEP * Math.PI, on = 1 - ss(WALK1 - .12, WALK1 + .06, t); s.x = lerp(-3.05, 0, (wt - WALK0) / (WALK1 - WALK0)); s.z = .35;
    s.yaw = key(t, [[0, 1.12], [2.62, 1.12], [2.95, .22, 'back'], [5.62, .22], [5.88, 1.30, 'back'], [8.3, 1.30], [8.42, 1.12], [T_TRAIN, 1.12]]);
    s.lz = on * .125 * Math.sin(ph); s.lx = on * .06 + spring(t, WALK1, .10, 2.4, 6); s.y = on * .045 * Math.abs(Math.sin(ph)); s.yaw += on * .13 * Math.sin(ph + .4); s.sq = on * .03 * Math.cos(ph * 2) - (t > WALK1 ? spring(t, WALK1, .05, 3, 7) : 0);
    s.foot = [0, 1].map(i => { const p = ph + (i ? 0 : Math.PI), l = Math.max(0, Math.sin(p)); return [on * .10 * l, on * .13 * -Math.cos(p), on * -.25 * l]; });
    s.cap.rz = -.5 * s.lz + spring(t, WALK1, .05, 3, 5); s.cap.up = on * .010 * Math.abs(Math.sin(ph - .5));
    const br = Math.sin(t * 2.4) * .006; s.sq += br * (1 - on);
    const sw = on * .11 * Math.sin(ph);
    let L = { t: [-.69, .47, .10 + sw], e: [-.09, .07, -.03], roll: 0, up: [0, 0, 1] }, Rr = { t: [.70, .50, .16 - sw * .6], e: [.09, .06, -.04], roll: 0, up: [.1, 1, .35] };
    // watch business
    const lift = key(t, [[3.30, 0], [3.72, 1, 'back'], [5.18, 1], [5.55, 0], [13.45, 0], [13.85, 1, 'back'], [16, 1]]); L.t = mix(L.t, [-.20, .635, .635], lift); L.e = mix(L.e, [-.30, -.06, .08], clamp(lift)); L.up = mix(L.up, [.1, 1, .1], clamp(lift));
    s.lx += key(t, [[3.45, 0], [3.95, .17, 'back'], [5.0, .17], [5.3, -.07, 'back'], [5.6, 0], [13.6, 0], [14.0, .13, 'back'], [14.55, .13], [14.75, .02, 'back']]); s.cap.rx += key(t, [[3.5, 0], [4.05, .07], [5.05, .07], [5.3, -.06, 'back'], [5.8, 0]]);
    for (const q of [4.15, 4.55, 4.95]) { s.sq -= .012 * Math.exp(-(((t - q) / .05) ** 2)); s.lx += .012 * Math.exp(-(((t - q) / .06) ** 2)); }
    // whip-look anticipation and settle
    s.sq += key(t, [[5.5, 0], [5.64, -.05], [5.78, .05], [5.95, 0]]); s.lz += key(t, [[5.62, 0], [5.76, .10], [5.96, 0, 'back']]);
    // the ground starts to shake
    const rum = ss(6.9, 8.2, t) * (1 - ss(10.7, 11.2, t)); s.y += rum * .009 * Math.abs(Math.sin(t * 61)); s.lz += rum * .008 * Math.sin(t * 47); s.cap.up += rum * .013 * Math.abs(Math.sin(t * 53 + 1)); s.cap.rz += rum * .022 * Math.sin(t * 43); s.cap.rx += rum * .05;
    s.lx += key(t, [[6.4, 0], [7.4, .05], [8.3, .05], [8.45, 0]]);
    // STOP
    const stop = key(t, [[8.52, 0], [8.62, -.25], [8.80, 1, 'back'], [16, 1]]); Rr.t = mix(Rr.t, [.36, .90, .56], stop); Rr.e = mix(Rr.e, [.13, -.05, .02], clamp(stop)); Rr.up = mix(Rr.up, [0, 1, .15], clamp(stop, 0, 1)); s.lx += key(t, [[8.52, 0], [8.64, .08], [8.84, -.10, 'back'], [9.45, -.10]]); s.sq += key(t, [[8.52, 0], [8.64, -.06], [8.82, .05], [9.0, .015]]) * (t < T_TRAIN + .3 ? 1 : 0); Rr.t = [Rr.t[0], Rr.t[1] + spring(t, 8.84, .03, 5, 7), Rr.t[2]];
    if (t > T_TRAIN) { // spun like a top, slowing until he faces us
      const u = t - T_TRAIN, D = 2.55, k = clamp(u / D), sp = 1 - (1 - k) ** 2.6, vel = Math.pow(1 - k, 1.6); s.yaw = lerp(1.12, landedYaw, sp) + spring(t, T_TRAIN + D, .0); const fl = ss(0, .10, u) * Math.pow(1 - k, .55); L.t = mix(L.t, [-.84, .86, .02], fl); L.e = mix(L.e, [-.02, .05, 0], fl); L.up = mix(L.up, [0, 1, 0], fl); const lo = ss(0, .10, u);
      Rr.t = mix(Rr.t, [.84, .88, .02], fl); Rr.e = mix(Rr.e, [.02, .05, 0], fl); const dn = ss(1.7, 2.6, u) * (1 - 0); Rr.t = mix(Rr.t, [.66, .60, .34], dn); Rr.e = mix(Rr.e, [.13, .02, -.02], dn); Rr.up = mix(Rr.up, [0, 1, .25], dn);
      const wob = ss(.7, 1.6, u) * (1 - ss(2.2, 3.05, u)); s.lz = .16 * wob * Math.sin(u * 7.4); s.lx = .13 * wob * Math.cos(u * 7.4) - .05 * fl; s.x -= .10 * ss(0, .25, u) - .05 * ss(.3, 2, u); s.y += .16 * Math.sin(clamp(u / .34) * Math.PI) * (u < .34 ? 1 : 0); s.sq = .07 * fl + br - (t > T_TRAIN + .34 ? spring(t, T_TRAIN + .34, .06, 3, 6) : 0) * (1 - k); s.foot = [[0, 0, 0], [0, 0, 0]]; if (s.y > .01) s.foot = [[-.02, .02, .3], [-.02, -.02, .2]]; void lo; void vel;
      if (t >= T_HAT) { const w = t - T_HAT; s.sq += -.17 * Math.exp(-w * 7) * Math.cos(w * 21); s.cap = { rx: .035 + spring(t, T_HAT, .08, 3.2, 6), rz: .125 + spring(t, T_HAT, .07, 2.6, 5), ry: -.30, up: .034, free: 0 }; s.lx += key(t, [[13.6, 0], [14.0, .10, 'back'], [14.6, .10]]); s.lz += key(t, [[12.95, 0], [13.25, .05], [13.5, 0]]); }
      else { const h0 = cap0.p, e = u; let y, x = h0.x - .9 * e, z = h0.z + .5 * e; y = h0.y + 6.2 * e - 1.2 * e * e; let rx = -e * 9, ry = e * 13, rz = e * 3; if (t > 11.4) { const f = T_HAT - t; x = capL.x; z = capL.z; y = capL.y + f * 5.2 + f * f * 3; rx = -f * 5; ry = -.3 + f * 9; rz = .125 + f * 2.5; } s.cap = { free: 1, pos: [x, y, z], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')) }; }
    }
    s.L = L; s.R = Rr; s.lift = lift; s.stop = stop; return s;
  }
  let cap0 = { p: V() }, capL = V(); ch.apply(act(T_TRAIN)); ch.root.updateMatrixWorld(true); cap0 = { p: V().setFromMatrixPosition(ch.cap.matrixWorld) }; ch.apply(act(T_HAT + .001)); ch.root.updateMatrixWorld(true); capL = V().setFromMatrixPosition(ch.cap.matrixWorld);

  const cam = new THREE.PerspectiveCamera(30, 1, .05, 1200); const P = portrait;
  function camera(t) {
    const i = Math.max(0, CUTS.findIndex((c, k) => t >= c && t < (CUTS[k + 1] ?? 1e9))); const u = t - CUTS[i], L = (CUTS[i + 1] ?? DUR) - CUTS[i], k = clamp(u / L); let p, a, f, ap, fc, rad = 3.2, c = V(0, .7, 0);
    if (i === 0) { p = mix([1.7, .34, 8.0], [1.05, .42, 7.1], ez.io(k)); a = mix([-1.0, 1.40, 0], [-.35, 1.28, 0], ez.io(k)); f = P ? 44 : 34; ap = .055; if (P) { p = mix([.9, .62, 8.6], [.5, .70, 7.8], ez.io(k)); a = mix([-1.25, 1.62, 0], [-.35, 1.55, 0], ez.io(k)); } fc = V(lerp(-2.4, 0, k), .8, .6); rad = 7.5; c = V(-.8, .6, -.2); }
    if (i === 1) { p = mix([.28, 1.40, 4.6], [.22, 1.36, 4.2], k); a = mix([.08, 1.0, .35], [.06, .99, .35], k); f = P ? 39 : 25; ap = .05; fc = V(0, .85, .86); rad = 2.4; }
    if (i === 2) { p = mix([1.62, .40, 3.05], [1.28, .46, 2.5], ez.io(k)); a = [0.10, P ? 1.12 : lerp(1.20, 1.25, k), .35]; f = P ? 43 : 29; ap = .045; fc = V(.34, 1.15, .62); rad = 2.6; }
    if (i === 3) { p = mix([.65, .92, 5.6], [.50, .95, 5.35], k); a = [P ? .12 : .42, P ? 1.32 : 1.18, -.2]; f = P ? 42 : 32; ap = .042; fc = V(0, 1, .75); rad = 5.2; c = V(.2, .8, -.6); const sh = ss(9.1, 9.45, t) * (1 - ss(10.7, 11.1, t)) * .022; p = [p[0] + sh * Math.sin(t * 71), p[1] + sh * Math.sin(t * 83 + 1), p[2]]; a = [a[0] + sh * Math.sin(t * 77 + 2), a[1] + sh * 1.3 * Math.sin(t * 89), a[2]]; }
    if (i === 4) { p = mix([-.12, 1.02, 4.55], [-.05, 1.05, 3.95], ez.io(clamp(k * 1.15))); a = mix([-.02, 1.12, .35], [-.02, 1.07, .35], ez.io(k)); f = P ? 42 : 26; ap = .05; fc = V(-.05, 1.05, .78); rad = 2.8; const b = spring(t, T_HAT, .012, 5, 7); a = [a[0], a[1] + b, a[2]]; }
    cam.fov = f; cam.position.set(...p); cam.lookAt(...a); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const dir = cam.getWorldDirection(V()); return { cam, focus: fc.sub(cam.position).dot(dir), aperture: ap, center: c, radius: rad };
  }
  function pose(t, w, h) {
    cam.aspect = w / h; const s = act(t); ch.apply(s); TIME.value = t; const gust = ss(T_TRAIN - .15, T_TRAIN + .05, t) * (1 - ss(10.7, 11.7, t)); GUST.value = 1 + 3.2 * gust; world.tick(t);
    // watch follows the left hand, dial tipped up to his face
    const vis = s.lift > .02; watch.visible = chain.visible = vis; if (vis) { const h = ch.L.hand, tip = V(0, .16, .035).applyQuaternion(h.quaternion).add(h.position); watch.position.copy(tip).add(V(.115, .045, .035)); watch.rotation.set(-.62, .12, .18, 'YXZ'); watch.sec.rotation.z = -(Math.floor(t * 2.5) + ez.back(clamp((t * 2.5 % 1) * 5))) * Math.PI / 6;
      const a = V(.0, .18, 0).applyEuler(watch.rotation).add(watch.position), b = V(.27, .585, .505), sag = V().lerpVectors(a, b, .5); sag.y -= .13; sag.z += .10; const c = new THREE.QuadraticBezierCurve3(a, sag, b); for (let i = 0; i < 26; i++) { const p = c.getPoint(i / 25), T = c.getTangent(i / 25), N = i % 2 ? V(0, 0, 1) : V(0, 1, 0), Y = V().crossVectors(N, T).normalize(); mm.makeBasis(T, Y, V().crossVectors(T, Y)); mm.setPosition(p); chain.setMatrixAt(i, mm); } chain.instanceMatrix.needsUpdate = true; }
    // the signal takes a hit: the disc folds over and boings
    sig.rotation.set(Math.PI / 2, 0, 0); sig.rotateY((1 - clamp(s.stop)) * Math.PI / 2); world.near.visible = t < CUTS[1] || (P && t >= CUTS[3] && t < CUTS[4]); world.mid.castShadow = t < CUTS[1] || (t >= CUTS[3] && t < CUTS[4]); world.near.castShadow = true;
    const hit = ss(T_TRAIN, T_TRAIN + .06, t); sig.disc.rotation.z = hit * (-1.05 + spring(t, 11.9, .35, 3.4, 3)); sig.disc.rotation.x = hit * .35;
    const nose = -(t - T_TRAIN) * SPEED; train.visible = nose > -48 && nose < 60 && t > 6.2; train.position.set(nose, GY + .205 + .012 * Math.sin(t * 40), TZ); train.roll((t - T_TRAIN) * SPEED); world.semaphore.rotation.z = key(t, [[6.5, 0], [6.8, .8, 'back']]);
    PF.forEach((p, i) => { const e = t - p.t; let k = 0; if (e > 0) k = Math.min(1, e / .16) * (1 - ss(.9, 2.5, e)); const x0 = -(p.t - T_TRAIN) * SPEED; const g = 1 - Math.exp(-e * 2.4); if (p.low) mm.compose(V(x0 + 1.2 - 1.6 * g + p.dx, GY + .25 + .35 * g * p.dy, TZ + 1.1 * p.dz * (1 + g)), qq.setFromEuler(eu.set(p.a, p.a * 2 + e, 0)), V(1, 1, 1).multiplyScalar(Math.max(1e-4, k * p.s * .55 * (.5 + g)))); else mm.compose(V(x0 + .62 - 1.8 * g + p.dx * .3, 2.05 + 1.5 * g + p.dy * .5 * g, TZ + p.dz * .7 * g), qq.setFromEuler(eu.set(p.a + e, p.a * 2, e * .6)), V(1, 1, 1).multiplyScalar(Math.max(1e-4, k * p.s * (.55 + .9 * g)))); puffs.setMatrixAt(i, mm); }); puffs.instanceMatrix.needsUpdate = true; puffs.visible = t > 8.3;
    LF.forEach((l, i) => { const e = t - l.t; if (e < 0) { mm.makeScale(1e-5, 1e-5, 1e-5); } else { const d = (1 - Math.exp(-e * 1.5)) / 1.5; let y = -.1 + l.vy * d - .62 * e * e * .9; const fl = Math.sin(e * 5 + l.f) * .16; const x = l.x0 + l.vx * d + fl, z = l.z0 + l.vz * d + fl * .5; const fr = z < 1.55 ? .012 : GY + .15; const dn = y < fr; y = Math.max(fr, y); const te = dn ? 0 : 1; mm.compose(V(x, y, z), te ? qq.setFromEuler(eu.set(l.w.x * e, l.w.y * e, l.w.z * e)) : qq.setFromEuler(eu.set(0, l.f, 0)), V(l.s, l.s, l.s)); } leaves.setMatrixAt(i, mm); }); leaves.instanceMatrix.needsUpdate = true; leaves.visible = t > 9;
    return camera(t);
  }
  return { pose, world, ch };
}
