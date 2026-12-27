// Vinyl/clay materials. A little 3D noise breaks up the sheen (handled-toy smudges); skin gets a warm terminator.
import * as THREE from 'three';
const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17; }`;
export function clay(color, { rough = .42, metal = 0, smudge = .12, scale = 5, tint = .05, bump = 0, bumpScale = 30, skin = 0, vc = false, side, env = 1, coat = 0, wind = null, leaf = 0, space = 'local', mottle = null, mottleScale = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, vertexColors: vc, envMapIntensity: env }); if (side) m.side = side; m.shadowSide = THREE.DoubleSide; /* cast from both faces: back faces alone leak light where parts intersect */ if (coat) { m.clearcoat = coat; m.clearcoatRoughness = .12; }
  m.onBeforeCompile = s => {
    s.uniforms.uTime = TIME; s.uniforms.uGust = GUST; s.uniforms.uMot = { value: new THREE.Color(mottle || 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; uniform float uTime; uniform float uGust;${NOISE}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP=position; ${space === 'world' ? `{ vec4 q=vec4(position,1.); \n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n vOP=(modelMatrix*q).xyz; }` : `\n#ifdef USE_INSTANCING\n vOP+=instanceMatrix[3].xyz;\n#endif`}
      ${wind ? WIND() : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; uniform vec3 uMot;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz=fbm(vOP*${scale.toFixed(3)}); diffuseColor.rgb*=1.+(nz-.5)*${(tint * 2).toFixed(3)};
        ${mottle ? `diffuseColor.rgb=mix(diffuseColor.rgb,uMot,smoothstep(.42,.66,fbm(vOP*${mottleScale.toFixed(3)}+11.)));` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(nz-.5)*${(smudge * 2).toFixed(3)},.06,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${bump ? `{ float e=.004; vec3 q=vOP*${bumpScale.toFixed(2)}; float a=fbm(q); vec3 g=vec3(fbm(q+vec3(.15,0,0))-a,fbm(q+vec3(0,.15,0))-a,fbm(q+vec3(0,0,.15))-a)/.15; vec3 gv=normalize((viewMatrix*vec4(g+1e-5,0.)).xyz)*length(g); normal=normalize(normal-${bump.toFixed(3)}*(gv-dot(gv,normal)*normal)); }` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        ${skin ? `{ // light bleeding through: a wrapped, red-shifted fill that lives where the sun grazes
          vec3 Ls=directionalLights[0].direction; float w=dot(normal,Ls); vec3 wrap=pow(clamp((w+vec3(.5,.28,.2))/(1.+vec3(.5,.28,.2)),0.,1.),vec3(1.6)); float hard=clamp(w,0.,1.);
          reflectedLight.directDiffuse+=${skin.toFixed(2)}*max(wrap-hard,0.)*directionalLights[0].color*diffuseColor.rgb*vec3(1.,.5,.4)*.3183*mix(.25,1.,skyVis);
          reflectedLight.indirectDiffuse+=${skin.toFixed(2)}*diffuseColor.rgb*vec3(.075,.03,.022); }` : ''}
        ${leaf ? `{ vec3 Ls=directionalLights[0].direction; float w=max(0.,-dot(normal,Ls))*.6+.12; reflectedLight.directDiffuse+=${leaf.toFixed(2)}*w*directionalLights[0].color*diffuseColor.rgb*vec3(.9,1.15,.35)*.3183*mix(.1,1.,skyVis); }` : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([smudge, scale, tint, bump, bumpScale, skin, wind, leaf, space, !!mottle, mottleScale]);
  return m;
}
export const TIME = { value: 0 }, GUST = { value: 1 };
const WIND = () => `\n#ifdef USE_INSTANCING\n { vec3 b=instanceMatrix[3].xyz; float a=.55+.45*sin(uTime*2.1+b.x*1.1+b.z*.7)+.3*sin(uTime*5.3+b.x*3.1-b.z*2.3)+.35*uGust*sin(uTime*23.+b.x*4.+b.z*7.)*step(1.5,uGust); vec3 wv=vec3(-1.,-.15*uGust,.15)*a*uGust*.028*position.y*position.y; transformed+=(wv*mat3(instanceMatrix))/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz); }\n#endif`;
