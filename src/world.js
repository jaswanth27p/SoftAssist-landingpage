// One continuous world, all about computers. A laptop waits on a dune at the edge of a lake at dawn. Its screen is the story: you say it, it works the
// way you do, it listens, it calls a whole field of machines awake at dusk, it draws their blueprint at night, and the sun comes up on the first laptop again.
import * as THREE from 'three'
import { ss, clamp, lerp, rng, ray, v2 } from './util.js'
import { H, CITY, PADS } from './terrain.js'
import { makeLaptop, ALU } from './laptop.js'
import { drawHero, drawCode, SW, SH } from './screens.js'

const C = h => new THREE.Color(h)
const WATER = 0

// camera path [T, position, look-at] (Catmull-Rom: it flies, it never cuts)
const KEYS = [
  [0.0, [-44, 16, 86], [-16, 8, 22]],
  [2.6, [-14, 10, 58], [4, 7, 28]],
  [4.2, [4, 9, 46], [12, 6.5, 30]],
  [5.6, [22, 10, 48], [12, 6.5, 30]],
  [7.0, [34, 13, 38], [8, 6, 24]],
  [8.6, [24, 9, 10], [2, 7, 0]],
  [9.8, [-30, 10, 42], [16, 9, 0]],
  [11.3, [26, 15, 18], [64, 12, -10]],
  [12.8, [72, 14, 4], [112, 8, -26]],
  [14.2, [104, 17, -6], [128, 6, -36]],
  [15.6, [124, 18, -14], [126, 5, -52]],
  [16.7, [118, 44, -18], [125, 0, -38]],
  [17.9, [124, 120, -30], [125, 0, -38]],
  [19.3, [66, 70, 62], [14, 8, 28]],
  [20.3, [14, 15, 66], [12, 8, 30]],
  [21.0, [8, 11.5, 56], [12, 8, 30]],
]
const camP = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[1])), false, 'centripetal')
const camL = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[2])), false, 'centripetal')
function along(T) { let i = 0; while (i < KEYS.length - 2 && T > KEYS[i + 1][0]) i++; return clamp((i + clamp((T - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]))) / (KEYS.length - 1)) }
const track = (pts, T) => { let i = 0; while (i < pts.length - 2 && T > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return lerp(a[1], b[1], ss(a[0], b[0], T)) }
const SUN_EL = [[0, 12], [3, 22], [6, 38], [9, 42], [11.3, 28], [12.6, 9], [13.6, -4], [14.6, -22], [18.4, -20], [19.2, -8], [20, 2], [21, 10]]
const SUN_AZ = [[0, 10], [3, 80], [7, 115], [11, 150], [14, 200], [18.4, 200], [19.2, 20], [21, 10]]

// time-of-day palette from the sun's height: night -> dusk -> day, in the brand's ink and blue
const P = {
  night: { z: C('#02041a'), h: C('#0a1650'), sun: C('#8ea3ff'), fog: C('#0a1544') },
  dusk: { z: C('#14236e'), h: C('#6f86d6'), sun: C('#e8e4ff'), fog: C('#5c73c4') },
  day: { z: C('#1f45cf'), h: C('#8fb0f0'), sun: C('#fff3e6'), fog: C('#9fb8ee') },
}

const SKY_V = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
const SKY_F = /* glsl */`
uniform vec3 uZ, uH, uSunDir, uSunCol; uniform float uSunI, uNight, uTime;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*vn(p); p *= 2.03; a *= .5; } return s; }
void main(){
  vec3 d = normalize(vDir); float y = max(d.y, 0.);
  vec3 c = mix(uH, uZ, pow(y, .45));
  float sd = max(dot(d, uSunDir), 0.);
  c += uSunCol * (pow(sd, 8.) * .16 + pow(sd, 90.) * .3 + smoothstep(.9994, .9998, sd) * 1.1) * uSunI;
  vec2 cp = d.xz / (d.y + .25) * 1.1 + vec2(uTime * .005, 0.);
  float cl = smoothstep(.5, .9, fbm(cp * 1.3)) * smoothstep(.03, .3, d.y);
  vec3 cc = mix(uH * 1.05, vec3(1.), .5 * uSunI) * (.5 + .5 * (1. - uNight));
  c = mix(c, cc, cl * .5 * (1. - uNight * .7));
  float st = step(.9987, hash(floor(d.xz / (d.y + .35) * 220.))) * uNight * smoothstep(.08, .5, d.y);
  c += vec3(.8, .88, 1.) * st * .9;
  c = mix(c, uH, smoothstep(.02, -.1, d.y));
  gl_FragColor = vec4(c, 1.);
}`
const WATER_F = /* glsl */`
uniform vec3 uZ, uH, uDeep, uShallow, uFog, uSunDir, uSunCol; uniform float uTime, uRipT, uRipA, uClickT, uFogD, uSunI; uniform vec2 uClickO;
uniform sampler2D uHM; uniform vec3 uHMi;
varying vec3 vWP;
void main(){
  vec2 p = vWP.xz; float dist = length(cameraPosition - vWP); vec3 V = (cameraPosition - vWP) / dist;
  float ground = texture2D(uHM, (p - uHMi.xy) / uHMi.z).r, depth = ${WATER}. - ground;
  float calm = 1. - smoothstep(50., 260., dist);                         // far water is a smooth mirror; only the near water moves
  vec2 g = (vec2(.3, .12) * cos(p.x * .2 + uTime * .5) * cos(p.y * .17 - uTime * .4) + vec2(-.1, .25) * cos(dot(p, vec2(.6, .8)) * .3 + uTime * .7)) * .035 * calm;
  vec2 q = p - vec2(0., 2.); float r = length(q); vec2 dir = q / max(r, .001);
  float rw = r * .32 - uRipT * 2.2;
  g += dir * uRipA * smoothstep(0., 14., r) * exp(-r * .016) * cos(rw) * .22;     // slow wide rings out from the monument
  vec2 cq = p - uClickO; float cr = length(cq), cf = cr - uClickT * 18.;
  g += cq / max(cr, .001) * exp(-cf * cf * .05) * max(0., 1. - uClickT / 2.4) * .3 * cos(cf * .9);
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  float f = pow(1. - max(dot(n, V), 0.), 3.) * .6 + .02;
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uH, uZ, pow(max(R.y, 0.), .45));
  vec3 body = mix(uShallow, uDeep, smoothstep(0., 14., depth));
  vec3 col = mix(body, sky, f);
  col += uSunCol * pow(max(dot(R, uSunDir), 0.), 160.) * .35 * uSunI;
  float foam = (1. - smoothstep(.0, .9, depth)) * (.5 + .5 * sin(depth * 6. - uTime * 1.5 + p.x * .3)) * .5;
  col = mix(col, vec3(.92, .95, 1.), foam * smoothstep(-.2, .1, depth));
  col = mix(col, uFog, 1. - exp(-pow(uFogD * dist, 2.)));
  gl_FragColor = vec4(col, smoothstep(-.1, .55, depth) * .96);
}`
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) { const v = 100 + Math.random() * 110; im.data.set([v, v, v, 255], i * 4) }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(200, 200); return t
}
const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t } }

export function createWorld() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.5, 2500), R = rng(23)
  scene.fog = new THREE.FogExp2(P.day.fog, 0.0012); scene.background = new THREE.Color(P.day.h)
  const U = { uBP: { value: 0 }, uNight: { value: 0 } }

  // ---- sky and light
  const skyU = { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSunI: { value: 1 }, uNight: { value: 0 }, uTime: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, fog: false }))
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a96c8, 0.8); scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 500 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.35
  scene.add(sun, sun.target)
  const moon = new THREE.DirectionalLight(0x8ea3ff, 0); moon.position.set(-60, 90, 70); scene.add(moon)

  // ---- land: the mesh and a height texture for the water's shoreline
  const SZ = 760, SEG = 380, geo = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG).rotateX(-Math.PI / 2).translate(20, 0, -60)
  const pos = geo.attributes.position, colA = new Float32Array(pos.count * 3), sand = C('#aab3d6'), wet = C('#5f6da6'), rock = C('#1f2b66'), snow = C('#cfd9f2'), bed = C('#0e1752'), tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = H(x, z); pos.setY(i, y)
    const sl = Math.hypot(H(x + 3, z) - y, H(x, z + 3) - y) / 3
    tmp.copy(sand).lerp(wet, ss(2.4, 0.2, y)).lerp(bed, ss(-0.5, -6, y)).lerp(rock, Math.max(ss(0.5, 1.2, sl), ss(40, 95, y) * 0.75)).lerp(snow, ss(100, 135, y) * (1 - ss(0.7, 1.5, sl)))
    colA.set([tmp.r, tmp.g, tmp.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.computeVertexNormals()
  const HN = 256, hm = new Uint16Array(HN * HN)
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hm[j * HN + i] = THREE.DataUtils.toHalfFloat(H(-360 + (i + 0.5) / HN * SZ, -440 + (j + 0.5) / HN * SZ))
  const hmTex = new THREE.DataTexture(hm, HN, HN, THREE.RedFormat, THREE.HalfFloatType); hmTex.minFilter = hmTex.magFilter = THREE.LinearFilter; hmTex.needsUpdate = true
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, bumpMap: grain(), bumpScale: 0.9 })
  terrMat.onBeforeCompile = sh => {
    sh.uniforms.uBP = U.uBP
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uBP;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float cw = max(fwidth(vWP.y / 5.) * 1.4, .02); float cont = 1. - smoothstep(0., cw, abs(fract(vWP.y / 5. - .5) - .5));
      vec2 gq = vWP.xz / 25.; vec2 gw = fwidth(gq) * 1.4; vec2 gl = 1. - smoothstep(vec2(0.), gw, abs(fract(gq - .5) - .5)); float grid = max(gl.x, gl.y);
      totalEmissiveRadiance += vec3(.23, .36, 1.) * (cont * .6 + grid * .4) * uBP;`)
  }
  const land = new THREE.Mesh(geo, terrMat); land.receiveShadow = true; scene.add(land)

  const WU = { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uDeep: { value: C('#0a1a5e') }, uShallow: { value: C('#4f86e8') }, uFog: { value: new THREE.Color() }, uSunDir: skyU.uSunDir, uSunCol: skyU.uSunCol, uSunI: skyU.uSunI,
    uTime: { value: 0 }, uRipT: { value: 0 }, uRipA: { value: 0 }, uClickT: { value: 99 }, uClickO: { value: new THREE.Vector2() }, uFogD: { value: 0.0012 }, uHM: { value: hmTex }, uHMi: { value: new THREE.Vector3(-360, -440, SZ) } }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: WU, vertexShader: 'varying vec3 vWP; void main(){ vWP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWP,1.); }', fragmentShader: WATER_F, transparent: true }))
  water.position.set(0, WATER, -200); scene.add(water)

  // ---- the monument: the SoftAssist mark as two panes of glass standing in the lake
  const mon = new THREE.Group(), mirror = new THREE.Group(), RAD = 11
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false, emissive: 0x4f74ff, emissiveIntensity: 0.3 })
  const discGeo = new THREE.CylinderGeometry(RAD, RAD, 1.2, 128).rotateX(Math.PI / 2), rimGeo = new THREE.TorusGeometry(RAD, 0.12, 12, 160), rimMat = new THREE.MeshBasicMaterial({ color: 0xdbe6ff, transparent: true, opacity: 0.8 })
  ;[-5.8, 5.8].forEach((x, i) => {
    const z = i ? -0.5 : 0.5, d = new THREE.Mesh(discGeo, glass); d.position.set(x, 0, z); d.castShadow = true; d.renderOrder = 2; mon.add(d)
    const r = new THREE.Mesh(rimGeo, rimMat); r.position.set(x, 0, z + 0.62); r.renderOrder = 3; mon.add(r); mirror.add(d.clone(), r.clone())
  })
  mirror.scale.y = -1; mon.position.set(0, 10.5, 0); scene.add(mon, mirror)

  // ---- reflections baked once from a day sky
  const pm = new THREE.PMREMGenerator(new THREE.WebGLRenderer({ antialias: false }))
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...skyU, uZ: { value: P.day.z }, uH: { value: P.day.h }, uSunDir: { value: new THREE.Vector3(0.2, 0.5, -0.8).normalize() }, uSunCol: { value: P.day.sun }, uSunI: { value: 1 }, uNight: { value: 0 }, uTime: { value: 0 } }, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide })))
  scene.environment = pm.fromScene(envScene).texture; pm.dispose()

  // ---- the machines: one hero laptop whose screen tells the story, five more working beside it
  const heroScr = canvasTex(SW, SH), codeA = canvasTex(384, 240), codeB = canvasTex(384, 240), ui = { x: -1, y: -1, ripples: [] }
  const rigs = PADS.map(([x, z, r], i) => {
    const lap = makeLaptop(i === 0 ? heroScr.t : i % 2 ? codeA.t : codeB.t), s = i === 0 ? 1 : 0.55 + (i % 3) * 0.08
    lap.scale.setScalar(s); lap.position.set(x, H(x, z) + 0.05, z); lap.rotation.y = i === 0 ? -0.5 : [0, 0.55, -0.9, -1.2, 0.3, -0.5][i]; scene.add(lap); return lap
  })
  const hero = rigs[0], heroScreen = hero.userData.screen

  // ---- the factory: a field of laptops that open, one wave after another, as the machines wake
  const COLS = 16, ROWS = 12, NF = COLS * ROWS, fx = [], baseGeo = new THREE.BoxGeometry(6, 0.3, 4.2).translate(0, 0.15, 0), lidGeo = new THREE.BoxGeometry(6, 0.16, 4).translate(0, 0.08, 2.0), scrGeo = new THREE.PlaneGeometry(5.5, 3.6).rotateX(Math.PI / 2).translate(0, -0.01, 2.0)
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const x = CITY.x + (c - (COLS - 1) / 2) * 7.4 + (R() - 0.5) * 1.2, z = CITY.z + (r - (ROWS - 1) / 2) * 6.6 + (R() - 0.5) * 1.2; fx.push({ x, z, y: H(x, z) + 0.05, a: -0.35 + (R() - 0.5) * 0.3, u: (c + R() * 0.6) / COLS, k: R() }) }
  const fBase = new THREE.InstancedMesh(baseGeo, ALU, NF), fLid = new THREE.InstancedMesh(lidGeo, ALU, NF), fScr = new THREE.InstancedMesh(scrGeo, new THREE.MeshBasicMaterial({ map: codeA.t, color: 0xffffff, toneMapped: false }), NF)
  ;[fBase, fLid].forEach(m => { m.castShadow = true; m.receiveShadow = true }); [fBase, fLid, fScr].forEach(m => { m.frustumCulled = false; scene.add(m) })
  const par = new THREE.Object3D(), piv = new THREE.Object3D(), kid = new THREE.Object3D(); par.add(piv); piv.add(kid); piv.position.set(0, 0.3, -2.05); const cc = new THREE.Color()
  let lastOpen = -1
  const layField = (open, time) => {
    fx.forEach((f, i) => {
      const o = ss(0, 1, open * 1.9 - f.u * 0.95 - f.k * 0.12) * 1.84
      par.position.set(f.x, f.y, f.z); par.rotation.y = f.a; piv.rotation.x = -o; par.updateMatrixWorld(true)
      par.matrixWorld.decompose(kid.position, kid.quaternion, kid.scale); fBase.setMatrixAt(i, par.matrixWorld)
      piv.updateMatrixWorld(true); fLid.setMatrixAt(i, piv.matrixWorld); fScr.setMatrixAt(i, piv.matrixWorld)
      const on = ss(0.55, 1, o / 1.84), flick = 0.65 + 0.35 * Math.sin(time * 1.6 + i * 1.7)
      fScr.setColorAt(i, cc.setScalar((0.55 + 0.45 * flick) * on))
    })
    ;[fBase, fLid, fScr].forEach(m => { m.instanceMatrix.needsUpdate = true }); fScr.instanceColor.needsUpdate = true
  }
  layField(0, 0)

  // ---- workflow: lines of light run from the field across the land to the first laptop; signals travel along them
  const pipes = [], pipeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), sigMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), pulse = []
  const addPipe = pts => {
    const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 140, 0.26, 5, false)
    const mesh = new THREE.Mesh(tube, pipeMat), sig = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), sigMat); mesh.frustumCulled = false; scene.add(mesh, sig)
    pipes.push({ curve, mesh, sig, count: tube.index.count, off: R(), mid: curve.getPoint(0.5) })
  }
  for (let k = 0; k < 8; k++) {
    const f = fx[(R() * fx.length) | 0], pts = [new THREE.Vector3(f.x, f.y + 3, f.z)]
    for (let s = 1; s <= 9; s++) { const u = s / 9, x = lerp(f.x, 12 + (k - 4) * 1.5, u), z = lerp(f.z, 30, u) + Math.sin(u * 3 + k) * 6; pts.push(new THREE.Vector3(x, Math.max(H(x, z), WATER) + 1.1 + (u < 0.25 ? (1 - u / 0.25) * 6 : 0), z)) }
    addPipe(pts)
  }
  for (let k = 0, g = 0; k < 10 && g < 300; g++) {
    const a = fx[(R() * fx.length) | 0], b = fx[(R() * fx.length) | 0], d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 12 || d > 34) continue
    const A = new THREE.Vector3(a.x, a.y + 3, a.z), B = new THREE.Vector3(b.x, b.y + 3, b.z), M = A.clone().add(B).multiplyScalar(0.5); M.y += 9 + d * 0.25; addPipe([A, M, B]); k++
  }

  const world = { scene, camera, bloom: 0.25, thresh: 1.0, theme: 'dark', hot: false, intro: 0, zoom: 1, resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.zoom = clamp(1.78 / aspect, 1, 2.1) } }
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER), hit = new THREE.Vector3(), pl = new THREE.Vector3(), ll = new THREE.Vector3(), tmpc = new THREE.Color(), sd = new THREE.Vector3()
  const envMats = [glass, terrMat, ALU]; let clickT = 99, introFired = false, frame = 0

  world.update = (T, time, vel, mouse) => {
    const dt = mouse.dt; frame++
    // ---- camera
    const u = along(T); camP.getPoint(u, pl); camL.getPoint(u, ll)
    camera.position.copy(ll).addScaledVector(pl.sub(ll), world.zoom)
    camera.position.y = Math.max(camera.position.y, H(camera.position.x, camera.position.z) + 4, 4)
    camera.lookAt(ll); camera.fov = 36 + vel * 4; camera.updateProjectionMatrix()

    // ---- time of day
    const el = track(SUN_EL, T), az = track(SUN_AZ, T) * Math.PI / 180, e = el * Math.PI / 180
    sd.set(Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e)).normalize()
    const a = ss(-18, -5, el), b = ss(-3, 22, el), night = 1 - ss(-20, -4, el)
    const mix3 = k => { tmpc.copy(P.night[k]).lerp(P.dusk[k], a).lerp(P.day[k], b); return tmpc }
    skyU.uZ.value.copy(mix3('z')); skyU.uH.value.copy(mix3('h')); skyU.uSunCol.value.copy(mix3('sun')); skyU.uSunDir.value.copy(sd)
    skyU.uSunI.value = ss(-6, 6, el); skyU.uNight.value = night; skyU.uTime.value = time
    scene.fog.color.copy(mix3('fog')); scene.background.copy(scene.fog.color); scene.fog.density = lerp(0.002, 0.0011, b)
    sky.position.copy(camera.position)
    sun.color.copy(skyU.uSunCol.value); sun.intensity = 3 * ss(-3, 12, el); sun.position.copy(ll).addScaledVector(sd, 220); sun.target.position.copy(ll)
    moon.intensity = 0.3 * night; hemi.intensity = lerp(0.18, 1.1, b) + 0.1; hemi.color.copy(skyU.uZ.value).lerp(P.day.h, 0.5); hemi.groundColor.set(0x8a96c8).multiplyScalar(lerp(0.25, 1, b))
    envMats.forEach(m => { m.envMapIntensity = lerp(0.15, 1, b) })
    U.uNight.value = night; U.uBP.value = ss(16.4, 17.4, T) * (1 - ss(18.6, 19.3, T))
    WU.uZ.value.copy(skyU.uZ.value); WU.uH.value.copy(skyU.uH.value); WU.uFog.value.copy(scene.fog.color); WU.uFogD.value = scene.fog.density; WU.uTime.value = time
    WU.uDeep.value.set('#050c30').lerp(C('#173a9c'), b); WU.uShallow.value.set('#14286e').lerp(C('#5b92f0'), b)
    glass.emissiveIntensity = lerp(0.3, 0.55, night)
    world.theme = 'dark'

    // ---- chapters
    WU.uRipA.value = ss(7.6, 8.8, T) * (1 - ss(10.8, 11.8, T)); WU.uRipT.value = time
    const lift = ss(0, 1, world.intro); mon.position.y = lerp(-14, 10.5, lift) + Math.sin(time * 0.5) * 0.15; mirror.position.y = -mon.position.y + 2 * WATER
    mon.rotation.y = mirror.rotation.y = (1 - lift) * 0.4 + mouse.x * 0.06
    const open = ss(12.9, 16.0, T); if (Math.abs(open - lastOpen) > 0.0005 || (open > 0 && frame % 5 === 0)) { layField(open, time); lastOpen = open }
    hero.userData.pivot.rotation.x = -(0.2 + 1.64 * ss(0, 1.4, world.intro) + ss(0, 1, 0) * 0)   // the lid opens as the page loads

    // ---- screens
    drawHero(heroScr.g, T, time, ui); heroScr.t.needsUpdate = true
    if (frame % 2 === 0) { drawCode(codeA.g, time, 1); drawCode(codeB.g, time * 0.8, 3); codeA.t.needsUpdate = codeB.t.needsUpdate = true }

    // ---- touch: your cursor appears on the hero screen; click the screen, the lake or a line of light
    let hot = false
    ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera)
    const live = mouse.active && Math.abs(mouse.nx) <= 1 && Math.abs(mouse.ny) <= 1
    ui.x = -1
    const sh = live ? ray.intersectObject(heroScreen, false)[0] : null
    if (sh) { ui.x = sh.uv.x * SW; ui.y = (1 - sh.uv.y) * SH; hot = true; if (mouse.click) ui.ripples.push({ x: ui.x, y: ui.y, t: 0 }) }
    const onWater = live && !sh && ray.ray.intersectPlane(plane, hit)
    if (!introFired && world.intro > 0.3) { introFired = true; WU.uClickO.value.set(0, 3); clickT = 0 }
    if (mouse.click && onWater && T < 12) { WU.uClickO.value.set(hit.x, hit.z); clickT = 0 }
    clickT = Math.min(clickT + dt, 99); WU.uClickT.value = clickT

    const op = ss(16.6, 17.1, T) * (1 - ss(18.6, 19.2, T)); pipeMat.opacity = op * 0.95
    pipes.forEach((p, k) => {
      const pr = ss(16.7 + k * 0.05, 17.9 + k * 0.05, T) * (op > 0.01 ? 1 : 0)
      p.mesh.visible = op > 0.01; p.mesh.geometry.setDrawRange(0, Math.floor(p.count * pr / 6) * 6)
      p.sig.visible = pr > 0.99 && op > 0.01; if (p.sig.visible) p.sig.position.copy(p.curve.getPoint((time * 0.05 + p.off) % 1))
    })
    if (mouse.click && live && T > 17 && T < 18.6 && pipes.length) {
      const ndc = new THREE.Vector3(); let best = null, bd = 1e9
      pipes.forEach(p => { ndc.copy(p.mid).project(camera); const d = Math.hypot(ndc.x - mouse.nx, ndc.y - mouse.ny); if (d < bd) { bd = d; best = p } })
      if (best && bd < 0.5) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), sigMat); scene.add(m); pulse.push({ p: best, t: 0, m }); hot = true }
    }
    for (let i = pulse.length - 1; i >= 0; i--) { const q = pulse[i]; q.t += dt * 0.35; q.m.position.copy(q.p.curve.getPoint(Math.min(q.t, 1))); if (q.t > 1) { scene.remove(q.m); pulse.splice(i, 1) } }
    world.hot = hot
  }
  return world
}
