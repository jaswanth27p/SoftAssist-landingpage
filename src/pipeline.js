// Renders up to two worlds into targets, blends them with one of three transition shaders, then bloom + lens finish.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

const MIX = /* glsl */ `
uniform sampler2D tFrom, tTo; uniform float uType, uP, uTime, uAspect;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }
vec3 vor(vec2 x) {                                      // F1, border distance, cell id
  vec2 n = floor(x), f = fract(x); float d1 = 8., d2 = 8.; vec2 id = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)); vec2 r = g + hash2(n + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), hash(id));
}
vec3 shatter(vec2 uv) {                                  // glass breaks, cracks widen onto the next world
  vec3 v = vor((uv - .5) * vec2(uAspect, 1.) * 7.);
  float q = clamp((uP * 1.5 - v.z * .5), 0., 1.); q = q * q * (3. - 2. * q);
  vec2 dir = normalize(uv - .5 + (v.z - .5) * .3);
  vec2 uvA = (uv - dir * q * .12 * (.5 + v.z) - .5) / (1. + q * .35 * (.5 + v.z)) + .5;
  float gap = q * .22, inside = smoothstep(gap, gap + .03, v.y);
  vec3 A = texture2D(tFrom, uvA).rgb, B = texture2D(tTo, (uv - .5) / (1.35 - .35 * uP) + .5).rgb;
  vec3 glow = vec3(.23, .36, 1.) * (1. - smoothstep(0., .06, abs(v.y - gap))) * q * (1. - q) * .5;
  return mix(B, A, inside * (1. - smoothstep(.55, 1., q))) + glow;
}
vec3 warp(vec2 uv) {                                     // gentle push-through: a soft zoom blur into the next world
  float k = sin(uP * 3.14159); vec3 col = vec3(0.); float second = smoothstep(.4, .6, uP);
  for (int i = 0; i < 12; i++) {
    vec2 suv = .5 + (uv - .5) * (1. - k * .14 * float(i) / 11.);
    col += mix(texture2D(tFrom, suv).rgb, texture2D(tTo, suv).rgb, second);
  }
  return col / 12.;
}
vec3 collapse(vec2 uv) {                                 // iris with a shockwave: the old world is pushed out, the new one opens from the centre
  vec2 c = uv - .5; c.x *= uAspect; float r = length(c), rad = uP * 1.5, d = r - rad;
  vec2 dir = normalize(c + 1e-4); vec2 duv = dir * exp(-d * d * 60.) * .09 * sin(uP * 3.14159); duv.x /= uAspect;
  vec3 F = texture2D(tFrom, .5 + (uv - .5) * (1. - uP * .12) + duv).rgb;
  vec3 T = texture2D(tTo, .5 + (uv - .5) * (1.15 - .15 * uP) + duv).rgb;
  float m = 1. - smoothstep(-.02, .02, d);
  vec3 col = mix(F, T, m);
  col.r = mix(col.r, mix(texture2D(tFrom, .5 + (uv - .5) * (1. - uP * .12) + duv * 1.6).r, texture2D(tTo, .5 + (uv - .5) * (1.15 - .15 * uP) + duv * 1.6).r, m), exp(-d * d * 300.));
  return col;
}
vec3 flip(vec2 uv) {                                     // the screen is a wall of tiles that flip over, from the centre outwards
  vec2 cs = vec2(1. / 24., uAspect / 24.), id = floor(uv / cs), cc = (id + .5) * cs;
  float delay = length((cc - .5) * vec2(uAspect, 1.)) * .6 + hash(id) * .25;
  float q = clamp((uP * 1.7 - delay) / .6, 0., 1.), sx = cos(q * 3.14159), dx = uv.x - cc.x;
  vec3 col = vec3(.03, .035, .09);
  if (abs(dx) < .5 * cs.x * abs(sx)) {
    vec2 suv = vec2(cc.x + dx / max(abs(sx), .02), uv.y);
    suv = .5 + (suv - .5) * mix(1., .94, sin(q * 3.14159));
    col = (q < .5 ? texture2D(tFrom, suv).rgb : texture2D(tTo, suv).rgb) * (.55 + .45 * abs(sx));
  }
  return col;
}
vec3 slats(vec2 uv) {                                    // blinds: alternate columns slide away and the next world follows in
  float ci = floor(uv.x * 12.), dir = mod(ci, 2.) * 2. - 1.;
  float e = smoothstep(0., 1., clamp((uP * 1.6 - ci / 12. * .6) / .6, 0., 1.));
  float y = uv.y + dir * e, x = (uv.x - .5) * (1. - .04 * sin(e * 3.14159)) + .5;
  vec3 col = y > 1. ? texture2D(tTo, vec2(x, y - 1.)).rgb : y < 0. ? texture2D(tTo, vec2(x, y + 1.)).rgb : texture2D(tFrom, vec2(x, y)).rgb;
  float gap = smoothstep(0., .004, abs(fract(uv.x * 12.) - .5) * 2. - .985 + .015) ; // thin dark seam between slats
  return col * (1. - .55 * (1. - smoothstep(.0, .012, .5 - abs(fract(uv.x * 12.) - .5))) * sin(e * 3.14159));
}
void main() {
  vec3 col = uType < .5 ? texture2D(tFrom, vUv).rgb : uType < 1.5 ? shatter(vUv) : uType < 2.5 ? warp(vUv) : uType < 3.5 ? collapse(vUv) : uType < 4.5 ? flip(vUv) : slats(vUv);
  gl_FragColor = vec4(col, 1.);
}`
const FX = {
  uniforms: { tDiffuse: { value: null }, uVel: { value: 0 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `
  uniform sampler2D tDiffuse; uniform float uVel, uTime; varying vec2 vUv;
  void main() {
    vec2 d = (vUv - .5) * uVel * .012;                                // scroll speed splits the colour channels
    vec3 col = vec3(texture2D(tDiffuse, vUv + d).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d).b);
    col *= 1. - .35 * smoothstep(.4, 1., length(vUv - .5) * 1.3);       // vignette
    col += (fract(sin(dot(vUv * 800. + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016; // grain
    gl_FragColor = vec4(col, 1.);
  }`,
}

export function createPipeline(renderer) {
  const opts = { type: THREE.HalfFloatType, samples: 4 }
  const rtFrom = new THREE.WebGLRenderTarget(4, 4, opts), rtTo = new THREE.WebGLRenderTarget(4, 4, opts)
  const mixMat = new THREE.ShaderMaterial({ uniforms: { tFrom: { value: rtFrom.texture }, tTo: { value: rtTo.texture }, uType: { value: 0 }, uP: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: MIX, depthTest: false })
  const quad = new THREE.Scene(); quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mixMat))
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(quad, new THREE.Camera()))
  const bloom = new UnrealBloomPass(new THREE.Vector2(), 0.8, 0.6, 0.2); composer.addPass(bloom)
  const fx = new ShaderPass(FX); composer.addPass(fx); composer.addPass(new OutputPass())
  return {
    resize(w, h, dpr) { rtFrom.setSize(w*dpr, h*dpr); rtTo.setSize(w*dpr, h*dpr); composer.setPixelRatio(dpr); composer.setSize(w, h); mixMat.uniforms.uAspect.value = w / h },
    render(from, to, type, p, time, vel) {
      renderer.setRenderTarget(rtFrom); renderer.render(from.scene, from.camera)
      if (to) { renderer.setRenderTarget(rtTo); renderer.render(to.scene, to.camera) }
      renderer.setRenderTarget(null)
      mixMat.uniforms.uType.value = type; mixMat.uniforms.uP.value = p; mixMat.uniforms.uTime.value = time
      bloom.threshold = to ? from.thresh + (to.thresh - from.thresh) * p : from.thresh
      bloom.strength = to ? from.bloom + (to.bloom - from.bloom) * p : from.bloom
      fx.uniforms.uVel.value = vel; fx.uniforms.uTime.value = time % 10
      composer.render()
    },
  }
}
