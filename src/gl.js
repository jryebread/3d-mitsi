// Accumulation renderer: every output frame is the average of N full renders. Each one uses a different
// lens point (depth of field), instant (motion blur), sun point (soft shadows) and sky direction
// (sky light with true occlusion). Nothing here is screen-space, so there are no halos or smears.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const C = THREE.ShaderChunk;
const RE = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{ // directional light 0 = sun, 1 = one sky direction (diffuse only; its shadow doubles as an occlusion sample)
  let s = C.lights_fragment_begin; const at = s.indexOf('DirectionalLight directionalLight;'); const i = s.indexOf(RE, at);
  if (at < 0 || i < 0) throw new Error('three lighting chunk changed');
  s = s.slice(0, i) + `
    #if UNROLLED_LOOP_INDEX == 1
      { vec3 keepSpec = reflectedLight.directSpecular;
        #ifdef USE_SHADOWMAP
        skyVis = receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
        #endif
        ${RE}
        reflectedLight.directSpecular = keepSpec; }
    #else
      ${RE}
    #endif` + s.slice(i + RE.length);
  C.lights_fragment_begin = 'float skyVis = 1.0;\n' + s;
  C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');
  C.lights_fragment_end = `
    #ifdef RE_IndirectSpecular
      radiance *= mix( 0.12, 1.0, skyVis );
    #endif
    #ifdef RE_IndirectDiffuse
      irradiance *= mix( 0.35, 1.0, skyVis );
    #endif
  ` + C.lights_fragment_end;
}

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffled = (n, seed) => { const r = rng(seed), a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const vdc = i => { let r = 0, f = .5; while (i) { r += f * (i & 1); i >>= 1; f /= 2; } return r; };
const disc = (i, n) => { const r = Math.sqrt((i + .5) / n), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; };

export function makeSamples(n) {
  const pl = shuffled(n, 11), ps = shuffled(n, 22), pk = shuffled(n, 33), pp = shuffled(n, 44); const S = [];
  for (let i = 0; i < n; i++) {
    const k = pk[i]; // uniform over the upper hemisphere
    const y = (k + .5) / n, a = vdc(k + 1) * Math.PI * 2, r = Math.sqrt(1 - y * y);
    S.push({ t: (i + .5) / n, lens: disc(pl[i], n), sun: disc(ps[i], n), sky: [r * Math.cos(a), y, r * Math.sin(a)], px: [(pp[i] + .5) / n - .5, vdc(pp[i] + 1) - .5] });
  }
  return S;
}

export class Accum {
  constructor(canvas, w, h) {
    this.w = w; this.h = h; this.lost = false; canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); // stays true even if the browser restores it
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    if (!r.getContext().getExtension('EXT_float_blend')) throw new Error('no float blend');
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.one = new THREE.WebGLRenderTarget(w, h, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.b = [2, 4, 8, 16, 32].map(d => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), { ...o, depthBuffer: false })));
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.add = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 u; void main(){ vec3 c=texture2D(a,u).rgb; c=min(max(c,0.),vec3(14.)); gl_FragColor=vec4(c*k,1.); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
    this.down = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D a; uniform vec2 d; uniform float cut; varying vec2 u;
      void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float g=exp(-float(i*i)/7.); c+=g*texture2D(a,u+d*float(i)).rgb; w+=g; } c/=w; if(cut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(cut,cut*2.2,l); } gl_FragColor=vec4(c,1.); }`, depthTest: false, depthWrite: false }));
    this.out = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { a: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, b4: { value: null }, exposure: { value: 1 }, bloom: { value: .1 }, vig: { value: .22 }, fade: { value: 1 }, res: { value: new THREE.Vector2(w, h) } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D a,b0,b1,b2,b3,b4; uniform float exposure,bloom,vig,fade; uniform vec2 res; varying vec2 u;
      vec3 neutral(vec3 c){ const float s=.76, d=.15; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float e=1.-s; float n=1.-e*e/(p+e-s); c*=n/p; float g=1.-1./(d*(p-n)+1.); return mix(c,vec3(n),g); }
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec3 c=texture2D(a,u).rgb; vec3 b=(texture2D(b0,u).rgb*.3+texture2D(b1,u).rgb*.25+texture2D(b2,u).rgb*.2+texture2D(b3,u).rgb*.15+texture2D(b4,u).rgb*.1); c+=b*bloom; c*=exposure;
        vec2 q=(u-.5)*vec2(min(res.x/res.y,1.6)/1.6,1.); c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.9);
        c=neutral(c); float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.08); c=mix(c,c*vec3(1.035,1.,.95),smoothstep(.2,.9,l)); c=mix(c*vec3(.99,1.,1.03),c,smoothstep(0.,.25,l)); c=max(c,0.);
        c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c=mix(c,c*c*(3.-2.*c),.22); c*=fade; c+=(hash(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(c,1.); }`
    }));
    this.sunRad = .02;
  }
  setup(scene, look) { // look: {sunDir, sunColor, sunI, skyFn(dir)->[r,g,b], bounce}
    this.scene = scene; this.look = look;
    const mk = size => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = 1; scene.add(l, l.target); return l; };
    this.sun = mk(4096); this.sky = mk(1536);
    this.hemi = new THREE.HemisphereLight(0x000000, 0xffffff, 1); scene.add(this.hemi); this.amb = new THREE.AmbientLight(0xffffff, .1); scene.add(this.amb);
  }
  fit(light, dir, c, rad, texel) { // box around the focus area, looking along dir
    light.position.copy(c).addScaledVector(dir, rad * 3); light.target.position.copy(c); light.target.updateMatrixWorld();
    const s = light.shadow, k = s.camera; if (k.right !== rad) { k.left = k.bottom = -rad; k.right = k.top = rad; k.near = .1; k.far = rad * 6; k.updateProjectionMatrix(); }
    s.normalBias = Math.max(.004, rad * 2 / texel * 1.6); s.bias = -.0004;
  }
  // pose(u) places the world at shutter position u in [0,1] and returns {cam, focus, aperture, center, radius}
  async render(samples, pose, grade = {}) { let done = 0; const px = new Uint8Array(4), gl = this.r.getContext();
    const { r, look } = this, n = samples.length, d = new THREE.Vector3(), t1 = new THREE.Vector3(1, 0, 0).cross(look.sunDir).normalize(), t2 = look.sunDir.clone().cross(t1), sun = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(), vx = new THREE.Vector3(), vy = new THREE.Vector3();
    r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear(); r.autoClear = false;
    for (const s of samples) {
      const p = pose(s.t); this.scene.updateMatrixWorld();
      sun.copy(look.sunDir).addScaledVector(t1, s.sun[0] * this.sunRad).addScaledVector(t2, s.sun[1] * this.sunRad).normalize();
      this.fit(this.sun, sun, p.center, p.radius, 4096); this.sun.color.copy(look.sunColor); this.sun.intensity = look.sunI;
      d.set(...s.sky); this.fit(this.sky, d, p.center, p.radius, 1536); const L = look.skyFn(d); this.sky.color.setRGB(L[0], L[1], L[2]); this.sky.intensity = Math.PI * 2;
      this.hemi.groundColor.copy(look.bounce); this.hemi.intensity = 1; this.amb.color.copy(look.ambient); this.amb.intensity = 1;
      p.cam.updateMatrixWorld(); cam.copy(p.cam); cam.matrixAutoUpdate = false; vx.setFromMatrixColumn(p.cam.matrixWorld, 0); vy.setFromMatrixColumn(p.cam.matrixWorld, 1);
      const ax = s.lens[0] * p.aperture, ay = s.lens[1] * p.aperture; cam.matrix.copy(p.cam.matrixWorld); cam.matrix.elements[12] += vx.x * ax + vy.x * ay; cam.matrix.elements[13] += vx.y * ax + vy.y * ay; cam.matrix.elements[14] += vx.z * ax + vy.z * ay; cam.updateMatrixWorld(true);
      const e = cam.projectionMatrix.elements; e[8] += -e[0] * ax / p.focus + s.px[0] * 2 / this.w; e[9] += -e[5] * ay / p.focus + s.px[1] * 2 / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      r.setRenderTarget(this.one); r.autoClear = true; r.render(this.scene, cam); r.autoClear = false;
      this.add.material.uniforms.a.value = this.one.texture; this.add.material.uniforms.k.value = 1 / n; r.setRenderTarget(this.sum); this.add.render(r);
      if (++done % 2 === 0) { // wait for the GPU: a long unbroken queue makes macOS drop the graphics context
        r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (this.lost || gl.isContextLost()) throw new Error('GPU context lost'); }
    }
    let src = this.sum.texture; const D = this.down.material.uniforms;
    this.b.forEach(([x, y], i) => { D.a.value = src; D.d.value.set(1 / x.width, 0); D.cut.value = i ? 0 : 1.1; r.setRenderTarget(x); this.down.render(r); D.a.value = x.texture; D.d.value.set(0, 1 / x.height); D.cut.value = 0; r.setRenderTarget(y); this.down.render(r); src = y.texture; });
    const U = this.out.material.uniforms; U.a.value = this.sum.texture; this.b.forEach((q, i) => U['b' + i].value = q[1].texture); for (const k in grade) U[k].value = grade[k];
    r.setRenderTarget(null); this.out.render(r); r.info.reset(); if (this.lost || gl.isContextLost()) throw new Error('GPU context lost');
  }
}
