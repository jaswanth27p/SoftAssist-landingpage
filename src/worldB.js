// World B, "The Foundry": dark metal towers assemble in front of the camera as it crane-flies over them.
import * as THREE from 'three'
import { ss, lerp, clamp, rng, ray, v2 } from './util.js'

const TOWER_V = /* glsl */ `
attribute float aH, aPh, aHot; uniform float uBuild;
varying vec3 vN; varying vec2 vUv; varying float vWy, vH, vB, vDist, vHot;
void main() {
  float b = smoothstep(aPh, aPh + .4, uBuild);
  vec3 p = position; p.y *= aH * max(b, 1e-3) * (1. + aHot * .3); vHot = aHot;
  mat4 M = modelMatrix * instanceMatrix; vec4 wp = M * vec4(p, 1.);
  vWy = wp.y; vH = aH * b * (1. + aHot * .3); vB = b; vUv = uv; vN = normalize(mat3(M) * normal);
  vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv;
}`
const TOWER_F = /* glsl */ `
uniform vec3 uFog;
varying vec3 vN; varying vec2 vUv; varying float vWy, vH, vB, vDist, vHot;
float h1(float x) { return fract(sin(x*91.3)*43758.5); }
void main() {
  vec3 accent = vec3(.227, .357, 1.);   // brand blue
  float side = 1. - step(.9, abs(vN.y));
  float ex = min(vUv.x, 1.-vUv.x);
  float edge = (1. - smoothstep(0., .09, ex)) * side;
  float top = smoothstep(.9, 1., vN.y);
  float topEdge = side * (1. - smoothstep(0., .1, vH - vWy));
  float band = step(.82, fract(vWy*2.5)) * side;
  float lit = step(.55, h1(floor(vWy*2.5) + floor(vUv.x*3.)*7. + vH*13.));
  vec3 col = vec3(.02, .024, .065) + vec3(.012, .015, .035) * vN.x + vec3(.02, .03, .075) * top;   // ink-blue towers, clearly lighter than the ground
  col += accent * ((edge*.85 + topEdge*1.1 + band*lit*.35) * (1. + vHot*1.5) + top*.04 + vHot*.12);
  col += accent * exp(-vWy*.9) * .18 * (1. - top);                      // molten base
  col *= vB;
  col = mix(col, uFog, smoothstep(16., 55., vDist));
  gl_FragColor = vec4(col, 1.);
}`
const GROUND_F = /* glsl */ `
uniform vec3 uFog; varying vec3 vP;
void main() {
  vec2 g = abs(fract(vP.xz/1.5 + .5) - .5);
  float l = 1. - smoothstep(0., .02, min(g.x, g.y));
  vec3 col = vec3(.015, .02, .06) + vec3(.227, .357, 1.) * l * .35;
  gl_FragColor = vec4(mix(col, uFog, smoothstep(14., 60., length(vP - cameraPosition))), 1.);
}`

export function createWorldB() {
  const bg = new THREE.Color('#05061a')
  const scene = new THREE.Scene(); scene.background = bg
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 140)
  const R = rng(5), COLS = 17, SP = 1.5, n = COLS*COLS
  const aH = new Float32Array(n), aPh = new Float32Array(n), hot = new Float32Array(n), tp = []
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const mat = new THREE.ShaderMaterial({ uniforms: { uBuild: { value: 0 }, uFog: { value: bg } }, vertexShader: TOWER_V, fragmentShader: TOWER_F })
  const towers = new THREE.InstancedMesh(geo, mat, n), d = new THREE.Object3D()
  for (let i = 0; i < n; i++) {
    const gx = (i % COLS) - 8, gz = Math.floor(i / COLS) - 8, dd = Math.hypot(gx, gz)
    aH[i] = 1 + R()*2.5 + Math.max(0, 1 - dd/10)*5*R()
    aPh[i] = clamp((12 - gz*SP)/24, 0, 1)*0.6 + R()*0.1                // nearest towers rise first
    d.position.set(gx*SP, 0, gz*SP); d.updateMatrix(); towers.setMatrixAt(i, d.matrix); tp.push(new THREE.Vector3(gx*SP, 0, gz*SP))
  }
  const hotAttr = new THREE.InstancedBufferAttribute(hot, 1); hotAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aHot', hotAttr); geo.setAttribute('aH', new THREE.InstancedBufferAttribute(aH, 1)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1))
  towers.frustumCulled = false; scene.add(towers)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI/2), new THREE.ShaderMaterial({
    uniforms: { uFog: { value: bg } }, vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: GROUND_F }))
  scene.add(ground)
  // rising sparks
  const sg = new THREE.BufferGeometry(); const seed = new Float32Array(3600); for (let i = 0; i < 3600; i++) seed[i] = R()
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3600), 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
  const sparkU = { uTime: { value: 0 } }
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: sparkU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aSeed; uniform float uTime; void main(){ vec3 p=vec3((aSeed.x-.5)*34., mod(aSeed.y*16.+uTime*(.5+aSeed.z*1.5),16.), (aSeed.z-.5)*34.); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=60.*(.3+aSeed.x)/-mv.z; }',
    fragmentShader: 'void main(){ float a=smoothstep(.5,0.,length(gl_PointCoord-.5)); gl_FragColor=vec4(vec3(.6,.7,1.)*a,1.); }' }))
  sparks.frustumCulled = false; scene.add(sparks)
  // the five role agents circling above the city
  const top = new THREE.Vector3(), waves = []
  const roles = ['#ffffff', '#3a5bff', '#ffffff', '#3a5bff', '#ffffff'].map(c => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: c })); scene.add(m); return m })

  return {
    scene, camera, bloom: 0.1, thresh: 0.85, theme: 'dark', hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix() },
    update(T, time, vel, mouse) {
      const dt = mouse.dt
      // interaction: towers under the cursor rise and light up; click sends a wave of lifted towers outward
      const k = Math.exp(-dt*2.2); let best = -1, bd = 0.13
      if (mouse.active) for (let i = 0; i < n; i++) {
        top.set(tp[i].x, aH[i]*0.7, tp[i].z).project(camera)
        if (top.z > 1) continue
        const dd = Math.hypot(top.x - mouse.nx, (top.y - mouse.ny)*0.8); if (dd < bd) { bd = dd; best = i }
      }
      this.hot = best >= 0
      if (mouse.click && best >= 0) waves.push({ x: tp[best].x, z: tp[best].z, t: 0 })
      for (const w of waves) w.t += dt*7
      while (waves.length && waves[0].t > 14) waves.shift()
      for (let i = 0; i < n; i++) {
        let tgt = 0
        if (best >= 0) tgt = Math.max(0, 1 - Math.hypot(tp[i].x - tp[best].x, tp[i].z - tp[best].z)/2.0)*0.55
        for (const w of waves) { const e = Math.abs(Math.hypot(tp[i].x - w.x, tp[i].z - w.z) - w.t); if (e < 1.6) tgt = Math.max(tgt, (1 - e/1.6)*(1 - w.t/14)*0.45) }
        hot[i] += (tgt - hot[i])*Math.min(1, dt*5)                 // eased both ways, so towers glide up and settle back
      }
      hotAttr.needsUpdate = true
      const f = clamp((T - 7.4) / 3.0)
      mat.uniforms.uBuild.value = ss(7.4, 9.2, T) * 1.4; sparkU.uTime.value = time
      const z = lerp(24, -10, f)
      camera.position.set(Math.sin(f*2.2)*2.5 + mouse.x*0.8, lerp(4, 13, ss(0, 1, f)) - mouse.y*0.5, z)
      camera.lookAt(mouse.x*1.5, lerp(1.5, 0, f), z - 10)
      camera.fov = 50 + vel*16; camera.updateProjectionMatrix()
      roles.forEach((r, i) => { const t = time*(0.4 + i*0.1) + i*1.26; r.position.set(Math.cos(t)*7, 9 + Math.sin(t*0.7 + i)*1.2, z - 6 + Math.sin(t)*7); r.scale.setScalar(ss(7.7, 8.8, T)) })
    },
  }
}
