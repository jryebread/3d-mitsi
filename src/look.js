import * as THREE from 'three';
import { V, clamp, lerp, ss } from './geo.js';
const sunDir = V(-.62, .72, .52).normalize();
const zen = [.115, .27, .62], hor = [.50, .66, .86];
export const LOOK = { sunDir, sunColor: new THREE.Color(1, .86, .66), sunI: 4.3, bounce: new THREE.Color(.36, .42, .20), ambient: new THREE.Color(.10, .11, .14),
  skyFn: d => { const t = Math.pow(clamp(d.y), .6), k = .62; const w = .35 * Math.pow(clamp(d.dot(sunDir)), 6); return [0, 1, 2].map(i => (lerp(hor[i], zen[i], t) + w * [1, .85, .6][i]) * k); } };
export function skyDome() { return new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; void main(){ float t=pow(clamp(d.y*1.25,0.,1.),.62); vec3 c=mix(vec3(.60,.78,.95),vec3(.16,.37,.80),t); gl_FragColor=vec4(c,1.); }` })); }
export function envMap(renderer) { // what shiny things see: soft sky, green ground, a broad warm sun
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { S: { value: sunDir } }, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 S; varying vec3 d; void main(){ vec3 n=normalize(d); vec3 sky=mix(vec3(.72,.82,.95),vec3(.16,.34,.72),pow(clamp(n.y,0.,1.),.6)); float c=smoothstep(.35,.7,sin(n.x*7.+1.)*sin(n.z*6.)+n.y*.3)*smoothstep(.12,.3,n.y); sky=mix(sky,vec3(1.05),c*.6); vec3 g=mix(vec3(.16,.22,.07),vec3(.30,.36,.16),smoothstep(-.6,0.,n.y)); vec3 k=mix(g,sky,smoothstep(-.03,.05,n.y)); k+=vec3(1.,.85,.62)*5.*smoothstep(.93,.985,dot(n,S)); gl_FragColor=vec4(k,1.); }` })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01, .1, 100).texture; p.dispose(); return t;
}
