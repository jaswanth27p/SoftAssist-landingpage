// One continuous world: a vast valley at the edge of a still lake. A glass SoftAssist mark stands in the water, a day passes as you scroll,
// and the work shows up in the landscape: windows on the dunes, rings on the lake, a city that builds itself, its blueprint at night, and dawn again.
import * as THREE from 'three'
import { ss, clamp, lerp, rng, ray, v2 } from './util.js'
import { H, CITY } from './terrain.js'

const C = h => new THREE.Color(h)
const WATER = 0

// ---- camera path [T, position, look-at]; Catmull-Rom through them, so it flies and never cuts
const KEYS = [
  [0.0, [-20, 9, 70], [4, 10, 0]],
  [1.8, [-16, 8.5, 66], [5, 9.5, 2]],
  [2.8, [-4, 10, 68], [26, 6, 32]],
  [4.7, [4, 10, 64], [30, 5, 30]],
  [5.9, [-6, 14, 46], [12, 6, 4]],
  [7.8, [-2, 12, 38], [14, 7, 0]],
  [8.8, [60, 12, -8], [100, 14, -26]],
  [9.9, [100, 15, -25], [135, 18, -40]],
  [10.9, [112, 70, 10], [125, 0, -30]],
  [11.9, [118, 150, -5], [110, 0, -32]],
  [13.0, [40, 40, 85], [0, 14, 0]],
  [14.0, [34, 26, 78], [0, 13, 0]],
]
const camP = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[1])), false, 'centripetal')
const camL = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[2])), false, 'centripetal')
function along(T) { let i = 0; while (i < KEYS.length - 2 && T > KEYS[i + 1][0]) i++; return clamp((i + clamp((T - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]))) / (KEYS.length - 1)) }
const track = (pts, T) => { let i = 0; while (i < pts.length - 2 && T > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return lerp(a[1], b[1], ss(a[0], b[0], T)) }
const SUN_EL = [[0, 12], [2, 20], [4, 38], [6, 42], [7.6, 26], [8.6, 8], [9.4, -2], [10.4, -22], [12.0, -20], [12.8, -8], [13.4, 0], [14, 9]]
const SUN_AZ = [[0, 10], [2.5, 100], [5, 110], [7, 140], [9, 200], [12, 200], [13, 10], [14, 10]]

// time-of-day palette from sun elevation: night -> dusk -> day, all in the brand's ink / blue / paper
const P = {
  night: { z: C('#03051a'), h: C('#0b1240'), sun: C('#8ea3ff'), fog: C('#0a1238') },
  dusk: { z: C('#101a56'), h: C('#8c9ad6'), sun: C('#e9e4ff'), fog: C('#6f7fbf') },
  day: { z: C('#3a63e6'), h: C('#e8edf8'), sun: C('#fff6ec'), fog: C('#cfd8ee') },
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
  vec3 c = mix(uH, uZ, pow(y, .5));
  float sd = max(dot(d, uSunDir), 0.);
  c += uSunCol * (pow(sd, 8.) * .18 + pow(sd, 90.) * .35 + smoothstep(.9994, .9998, sd) * 1.2) * uSunI;
  vec2 cp = d.xz / (d.y + .22) * 1.1 + vec2(uTime * .006, 0.);
  float cl = smoothstep(.48, .86, fbm(cp * 1.4)) * smoothstep(.02, .3, d.y);
  vec3 cc = mix(uH * 1.02, vec3(1.), .55 * uSunI) * (.55 + .45 * (1. - uNight));
  c = mix(c, cc, cl * .62 * (1. - uNight * .6));
  float st = step(.9987, hash(floor(d.xz / (d.y + .35) * 220.))) * uNight * smoothstep(.08, .5, d.y);
  c += vec3(.8, .88, 1.) * st * .9;
  c = mix(c, uH, smoothstep(.02, -.1, d.y));
  gl_FragColor = vec4(c, 1.);
}`
const WATER_F = /* glsl */`
uniform vec3 uZ, uH, uDeep, uFog, uSunDir, uSunCol; uniform float uTime, uRipT, uRipA, uClickT, uFogD, uSunI; uniform vec2 uClickO;
varying vec3 vWP;
void main(){
  vec2 p = vWP.xz; vec3 V = normalize(cameraPosition - vWP);
  vec2 g = vec2(0.);                                   // surface slope from a few slow waves
  g += vec2(.35, .1) * .028 * cos(p.x * .35 + uTime * .6) * cos(p.y * .28 - uTime * .5) + vec2(.0, .08) * .018 * cos(dot(p, vec2(.8, .6)) * .9 + uTime * .9);
  g += vec2(.5, -.3) * .012 * cos(dot(p, vec2(-.7, .7)) * 1.7 - uTime * 1.3);
  vec2 q = p - vec2(0., 3.); float r = length(q); vec2 dir = q / max(r, .001);           // rings spreading from the mark
  g += dir * uRipA * exp(-r * .018) * (.5 * cos(r * .5 - uRipT * 3.) - .02 * sin(r * .5 - uRipT * 3.)) * .35;
  vec2 cq = p - uClickO; float cr = length(cq); g += cq / max(cr, .001) * smoothstep(5., 0., abs(cr - uClickT * 22.)) * max(0., 1. - uClickT / 2.5) * .22 * cos((cr - uClickT * 22.) * 1.4);
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  float f = pow(1. - max(dot(n, V), 0.), 4.) * .92 + .03;
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uH, uZ, pow(max(R.y, 0.), .5));
  vec3 col = mix(uDeep, sky, f);
  col += uSunCol * pow(max(dot(R, uSunDir), 0.), 220.) * .5 * uSunI;
  float dist = length(cameraPosition - vWP);
  col = mix(col, uFog, 1. - exp(-pow(uFogD * dist, 2.)));
  gl_FragColor = vec4(col, .94);
}`

function panelTex(kind, R) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 420; const g = c.getContext('2d')
  g.fillStyle = '#f6f8fc'; g.fillRect(0, 0, 640, 420); g.fillStyle = '#e4e9f4'; g.fillRect(0, 0, 640, 56)
  ;['#12132b', '#3a5bff', '#c3cbe0'].forEach((cl, i) => { g.fillStyle = cl; g.beginPath(); g.arc(32 + i * 26, 28, 8, 0, 7); g.fill() })
  for (let r = 0; r < 6; r++) {
    const y = 96 + r * 52
    if (kind % 3 === 0) { g.fillStyle = '#c5ccdf'; g.fillRect(36, y, 180 + R() * 380, 14) }
    if (kind % 3 === 1) { g.fillStyle = '#3a5bff'; g.fillRect(36, y, 80 + R() * 460, 28) }
    if (kind % 3 === 2) for (let k = 0; k < 5; k++) { g.fillStyle = R() > .55 ? '#3a5bff' : '#e1e6f3'; g.fillRect(36 + k * 114, y, 100, 36) }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
function checkTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')
  g.fillStyle = '#3a5bff'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill()
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(38, 66); g.lineTo(57, 85); g.lineTo(92, 44); g.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) { const v = 90 + Math.random() * 120; im.data.set([v, v, v, 255], i * 4) }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(220, 220); return t
}

export function createWorld() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.5, 2500), R = rng(23)
  scene.fog = new THREE.FogExp2(P.day.fog, 0.0012); scene.background = new THREE.Color(P.day.h)
  const U = { uBP: { value: 0 }, uNight: { value: 0 } }

  // ---- sky
  const skyU = { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSunI: { value: 1 }, uNight: { value: 0 }, uTime: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, fog: false }))
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky)

  // ---- light
  const hemi = new THREE.HemisphereLight(0xffffff, 0xaab4d0, 0.8); scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 500 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6
  scene.add(sun, sun.target)
  const moon = new THREE.DirectionalLight(0x8ea3ff, 0); moon.position.set(-60, 90, 70); scene.add(moon)

  // ---- terrain
  const SZ = 760, SEG = 300, geo = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG).rotateX(-Math.PI / 2).translate(20, 0, -60)
  const pos = geo.attributes.position, colA = new Float32Array(pos.count * 3), sand = C('#e6e8f0'), wet = C('#8f98b8'), rock = C('#34406f'), snow = C('#f2f4fa'), bed = C('#161d4c'), tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = H(x, z); pos.setY(i, y)
    const sl = Math.hypot(H(x + 3, z) - y, H(x, z + 3) - y) / 3
    tmp.copy(sand).lerp(wet, ss(2.2, 0.2, y)).lerp(bed, ss(-0.5, -6, y)).lerp(rock, Math.max(ss(0.45, 1.1, sl), ss(40, 90, y) * 0.7)).lerp(snow, ss(95, 130, y) * (1 - ss(0.7, 1.4, sl)))
    colA.set([tmp.r, tmp.g, tmp.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.computeVertexNormals()
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, bumpMap: grain(), bumpScale: 1.2 })
  terrMat.onBeforeCompile = sh => {
    sh.uniforms.uBP = U.uBP
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uBP;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float cw = fwidth(vWP.y / 5.) * 1.4; float cont = 1. - smoothstep(0., cw, abs(fract(vWP.y / 5. - .5) - .5));
      vec2 gq = vWP.xz / 25.; vec2 gw = fwidth(gq) * 1.4; vec2 gl = 1. - smoothstep(vec2(0.), gw, abs(fract(gq - .5) - .5)); float grid = max(gl.x, gl.y);
      totalEmissiveRadiance += vec3(.23, .36, 1.) * (cont * .7 + grid * .45) * uBP * 1.2;`)
  }
  const land = new THREE.Mesh(geo, terrMat); land.receiveShadow = true; scene.add(land)

  // ---- lake (rings spread across it in the voice chapter)
  const WU = { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uDeep: { value: C('#0b1230') }, uFog: { value: new THREE.Color() }, uSunDir: skyU.uSunDir, uSunCol: skyU.uSunCol, uSunI: skyU.uSunI,
    uTime: { value: 0 }, uRipT: { value: 0 }, uRipA: { value: 0 }, uClickT: { value: 99 }, uClickO: { value: new THREE.Vector2() }, uFogD: { value: 0.0016 } }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: WU, vertexShader: 'varying vec3 vWP; void main(){ vWP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWP,1.); }', fragmentShader: WATER_F, transparent: true }))
  water.position.set(0, WATER, -200); scene.add(water)

  // ---- the monument: the SoftAssist mark as two huge panes of glass standing in the lake
  const mon = new THREE.Group(), mirror = new THREE.Group(), RAD = 11
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xf2f6ff, transparent: true, opacity: 0.4, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1, depthWrite: false, emissive: 0xdbe6ff, emissiveIntensity: 0.3 })
  const discGeo = new THREE.CylinderGeometry(RAD, RAD, 1.4, 128).rotateX(Math.PI / 2)
  ;[-5.8, 5.8].forEach((x, i) => { const d = new THREE.Mesh(discGeo, glass); d.position.set(x, 0, i ? -0.5 : 0.5); d.castShadow = true; d.renderOrder = 2; mon.add(d); const m = new THREE.Mesh(discGeo, glass); m.position.copy(d.position); mirror.add(m) })
  const rimGeo = new THREE.TorusGeometry(RAD, 0.14, 12, 160), rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
  ;[-5.8, 5.8].forEach((x, i) => { const r = new THREE.Mesh(rimGeo, rimMat); r.position.set(x, 0, (i ? -0.5 : 0.5) + 0.72); r.renderOrder = 3; mon.add(r) })
  mirror.scale.y = -1; mon.position.set(0, 10.5, 0); scene.add(mon, mirror)

  // ---- environment reflections (day sky, baked once)
  const pm = new THREE.PMREMGenerator(new THREE.WebGLRenderer({ antialias: false }))
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...skyU, uZ: { value: P.day.z }, uH: { value: P.day.h }, uSunDir: { value: new THREE.Vector3(.2, .5, -.8).normalize() }, uSunCol: { value: P.day.sun }, uSunI: { value: 1 }, uNight: { value: 0 }, uTime: { value: 0 } }, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide })))
  scene.environment = pm.fromScene(envScene).texture; pm.dispose()

  // ---- windows (computer use): tall panels standing on the dunes, a cursor visits each and ticks it
  const winPos = [[22, 40], [34, 33], [46, 42], [18, 24], [31, 20], [44, 27]], panelGeo = new THREE.BoxGeometry(8.5, 5.6, 0.3), wins = [], ct = checkTex()
  const tickMat = new THREE.MeshBasicMaterial({ map: ct, transparent: true })
  winPos.forEach(([x, z], k) => {
    const mats = [0, 1, 2, 3, 4, 5].map(f => f === 4 ? new THREE.MeshStandardMaterial({ map: panelTex(k, R), emissiveMap: null, roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0.28 }) : new THREE.MeshStandardMaterial({ color: 0xf3f5fa, roughness: 0.8 }))
    const m = new THREE.Mesh(panelGeo, mats); m.castShadow = m.receiveShadow = true
    const tick = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), tickMat); tick.position.set(3.4, 1.9, 0.2); m.add(tick)
    m.userData = { x, z, g: H(x, z), tick, k, hov: 0, user: false, ts: 0, spinT: 99, s: 0 }; m.visible = false; scene.add(m); wins.push(m)
  })
  const cursor = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 4).translate(0, -1.2, 0), new THREE.MeshStandardMaterial({ color: 0x12132b, roughness: 0.5 })); cursor.castShadow = true; scene.add(cursor)

  // ---- the city: it grows out of the plateau
  const towers = [], corridor = (x, z) => { const ax = 55, az = -6, bx = CITY.x, bz = CITY.z, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - (ax + t * (bx - ax)), z - (az + t * (bz - az))) }
  for (let guard = 0; towers.length < 1100 && guard < 20000; guard++) {
    const a = R() * 6.283, rr = Math.sqrt(R()) * 66, x = CITY.x + Math.cos(a) * rr, z = CITY.z + Math.sin(a) * rr * 0.85
    if (corridor(x, z) < 9 || towers.some(t => Math.abs(t.x - x) < (t.w + 4) && Math.abs(t.z - z) < (t.d + 4) && R() > 0.0)) continue
    const w = 3 + R() * 5, d = 3 + R() * 5, core = Math.exp(-Math.pow(rr / 40, 2))
    towers.push({ x, z, w, d, h: 8 + Math.pow(R(), 1.8) * 70 * (0.25 + core), r: rr, rnd: R() })
  }
  const tMat = new THREE.MeshStandardMaterial({ color: 0xdfe5f3, roughness: 0.8, metalness: 0.05 })
  tMat.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uBP = U.uBP
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vLN; varying vec3 vLP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4;\n#endif\nvWP = (modelMatrix * wp4).xyz; vLN = normal; vLP = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vLN; varying vec3 vLP; uniform float uNight, uBP;\nfloat hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sideM = 1. - step(.5, abs(vLN.y));
      vec2 fw = abs(vLN.x) > .5 ? vWP.zy : vWP.xy;
      vec2 cell = floor(vec2(fw.x / 2.2, fw.y / 3.));
      vec2 cf = fract(vec2(fw.x / 2.2, fw.y / 3.));
      float winM = step(.18, cf.x) * step(cf.x, .82) * step(.2, cf.y) * step(cf.y, .78) * sideM * step(2., vWP.y);
      float lit = step(.58, hh(cell + floor(vWP.x * .1 + vWP.z * .1)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .1, .22), winM * .8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(.72, .83, 1.) * winM * lit * uNight * .55;
      float eg = min(.5 - abs(vLP.x), .5 - abs(vLP.z)); totalEmissiveRadiance += vec3(.3, .45, 1.) * (1. - smoothstep(0., .03, eg)) * uBP * 1.6;`)
  }
  const cityMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tMat, towers.length); cityMesh.castShadow = cityMesh.receiveShadow = true; cityMesh.frustumCulled = false; scene.add(cityMesh)
  const dummy = new THREE.Object3D(); let lastBuild = -1
  const placeTowers = b => {
    towers.forEach((t, i) => {
      const g = ss(0, 1, b * 2.4 - t.r / 55 - t.rnd * 0.35); dummy.position.set(t.x, CITY.y - 1, t.z); dummy.scale.set(t.w, Math.max(0.01, t.h * g), t.d); dummy.updateMatrix(); cityMesh.setMatrixAt(i, dummy.matrix)
    }); cityMesh.instanceMatrix.needsUpdate = true
  }
  placeTowers(0)

  // ---- workflow: lines of light run from the city's towers and out across the land to the monument; signals travel along them
  const pipes = [], pipeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), sigMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), pulse = []
  const tall = towers.filter(t => t.h > 35)
  const addPipe = pts => {
    const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 120, 0.28, 5, false)
    const mesh = new THREE.Mesh(tube, pipeMat), sig = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), sigMat); mesh.frustumCulled = false; scene.add(mesh, sig)
    pipes.push({ curve, mesh, sig, count: tube.index.count, off: R(), mid: curve.getPoint(0.5) })
  }
  for (let k = 0; k < 9; k++) {   // long runs from tall towers to the monument's shore
    const t = tall[(R() * tall.length) | 0], pts = [new THREE.Vector3(t.x, CITY.y + t.h, t.z)]
    for (let s = 1; s <= 8; s++) { const u = s / 8, x = lerp(t.x, 8 + (k - 4) * 3, u), z = lerp(t.z, 8, u) + Math.sin(u * 3 + k) * 6; pts.push(new THREE.Vector3(x, Math.max(H(x, z) + 1.2, WATER + 1.2) + (u < 0.3 ? (1 - u / 0.3) * t.h * 0.4 : 0), z)) }
    addPipe(pts)
  }
  for (let k = 0, g = 0; k < 10 && g < 300; g++) {   // short arcs between neighbouring towers
    const a = tall[(R() * tall.length) | 0], b = tall[(R() * tall.length) | 0], d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 12 || d > 30) continue
    const A = new THREE.Vector3(a.x, CITY.y + a.h, a.z), B = new THREE.Vector3(b.x, CITY.y + b.h, b.z), M = A.clone().add(B).multiplyScalar(0.5); M.y += 8 + d * 0.3; addPipe([A, M, B]); k++
  }

  const world = { scene, camera, bloom: 0.3, thresh: 0.95, theme: 'light', hot: false, intro: 0, zoom: 1, resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.zoom = clamp(1.78 / aspect, 1, 2.1) } }
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER), hit = new THREE.Vector3(), pl = new THREE.Vector3(), ll = new THREE.Vector3(), tmpc = new THREE.Color(), sd = new THREE.Vector3()
  const envMats = [glass, tMat, terrMat]; let clickT = 99, introFired = false

  world.update = (T, time, vel, mouse) => {
    const dt = mouse.dt
    // ---- camera, kept above the ground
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
    sun.color.copy(skyU.uSunCol.value); sun.intensity = 3.2 * ss(-3, 12, el); sun.position.copy(ll).addScaledVector(sd, 220); sun.target.position.copy(ll)
    moon.intensity = 0.3 * night; hemi.intensity = lerp(0.16, 1.35, b) + 0.1; hemi.color.copy(skyU.uZ.value).lerp(P.day.h, 0.6); hemi.groundColor.set(0xc2cae0).multiplyScalar(lerp(0.2, 1, b))
    envMats.forEach(m => { m.envMapIntensity = lerp(0.12, 0.8, b) })
    U.uNight.value = night; U.uBP.value = ss(10.3, 11.6, T) * (1 - ss(12.2, 12.9, T))
    WU.uZ.value.copy(skyU.uZ.value); WU.uH.value.copy(skyU.uH.value); WU.uFog.value.copy(scene.fog.color); WU.uFogD.value = scene.fog.density; WU.uTime.value = time
    WU.uDeep.value.set('#0b1230').lerp(C('#2a3f86'), b * 0.8)
    glass.emissiveIntensity = lerp(0.32, 0.5, night)
    world.theme = T < 8.4 || T > 12.7 ? 'light' : 'dark'

    // ---- chapters
    WU.uRipA.value = ss(5.4, 6.4, T) * (1 - ss(8.2, 9.0, T)); WU.uRipT.value = time
    const lift = ss(0, 1, world.intro); mon.position.y = lerp(-14, 10.5, lift) + Math.sin(time * 0.5) * 0.15; mirror.position.y = -mon.position.y + 2 * WATER
    mon.rotation.y = mirror.rotation.y = (1 - lift) * 0.4 + mouse.x * 0.08
    const build = ss(7.9, 10.2, T); if (Math.abs(build - lastBuild) > 0.0005) { placeTowers(build); lastBuild = build }

    // ---- touch: hover windows, click the lake or a line of light
    let hot = false, hoverK = -1
    ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera)
    const live = mouse.active && Math.abs(mouse.nx) <= 1 && Math.abs(mouse.ny) <= 1
    wins.forEach((m, k) => { const d = m.userData; d.s = ss(1.8 + k * 0.12, 3.1 + k * 0.12, T) * (1 - ss(4.9 + k * 0.05, 5.8 + k * 0.05, T)); m.visible = d.s > 0.01 })
    if (live && T > 1.8 && T < 5.8) { const h = ray.intersectObjects(wins.filter(m => m.userData.s > 0.9), false)[0]; if (h) { hoverK = h.object.userData.k; hot = true } }
    const onWater = live && ray.ray.intersectPlane(plane, hit)
    if (!introFired && world.intro > 0.3) { introFired = true; WU.uClickO.value.set(0, 3); clickT = 0 }
    if (mouse.click && onWater && hoverK < 0 && T < 9) { WU.uClickO.value.set(hit.x, hit.z); clickT = 0 }
    clickT = Math.min(clickT + dt, 99); WU.uClickT.value = clickT

    const seq = ss(3.0, 4.7, T) * 6, visit = Math.min(5, Math.floor(seq)), fr = seq - visit
    wins.forEach((m, k) => {
      const d = m.userData; if (!m.visible) return
      d.hov += ((k === hoverK ? 1 : 0) - d.hov) * (1 - Math.exp(-dt * 10))
      if (mouse.click && k === hoverK) { d.user = !d.user; d.spinT = 0 }
      d.spinT = Math.min(d.spinT + dt, 99)
      const sched = k < visit || (k === visit && fr > 0.55 && T > 3.0), want = sched ? (d.user ? 0 : 1) : (d.user ? 1 : 0)
      d.ts += (want - d.ts) * (1 - Math.exp(-dt * 12)); d.tick.scale.setScalar(Math.max(1e-3, d.ts))
      m.position.set(d.x, d.g + 3.8 + lerp(-8, 0, d.s) + d.hov * 0.9, d.z)
      m.rotation.set(0, -0.45 + (k % 3) * 0.1 + (1 - d.s) * 0.6 + (d.spinT < 1 ? ss(0, 1, d.spinT) * Math.PI * 2 : 0), 0)
    })
    const wp = k => { const p = winPos[k], g = H(p[0], p[1]); return [p[0] + 4, g + 8, p[1] + 1] }
    const A = wp(visit), B = wp(Math.min(5, visit + 1)), ee = ss(0.05, 0.6, fr)
    cursor.position.set(lerp(A[0], B[0], ee), lerp(A[1], B[1], ee) + Math.sin(ee * Math.PI) * 2.5, lerp(A[2], B[2], ee))
    cursor.rotation.set(0.5, 0, 0.35); cursor.scale.setScalar(Math.max(1e-3, ss(2.9, 3.2, T) * (1 - ss(4.8, 5.3, T)))); cursor.visible = cursor.scale.x > 2e-3

    const op = ss(10.5, 11.0, T) * (1 - ss(12.2, 12.8, T)); pipeMat.opacity = op * 0.95
    pipes.forEach((p, k) => {
      const pr = ss(10.6 + k * 0.05, 11.7 + k * 0.05, T) * (op > 0.01 ? 1 : 0)
      p.mesh.visible = op > 0.01; p.mesh.geometry.setDrawRange(0, Math.floor(p.count * pr / 6) * 6)
      p.sig.visible = pr > 0.99 && op > 0.01; if (p.sig.visible) p.sig.position.copy(p.curve.getPoint((time * 0.05 + p.off) % 1))
    })
    if (mouse.click && live && T > 10.8 && T < 12.3 && pipes.length) {
      const ndc = new THREE.Vector3(); let best = null, bd = 1e9
      pipes.forEach(p => { ndc.copy(p.mid).project(camera); const d = Math.hypot(ndc.x - mouse.nx, ndc.y - mouse.ny); if (d < bd) { bd = d; best = p } })
      if (best && bd < 0.5) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), sigMat); scene.add(m); pulse.push({ p: best, t: 0, m }); hot = true }
    }
    for (let i = pulse.length - 1; i >= 0; i--) { const q = pulse[i]; q.t += dt * 0.35; q.m.position.copy(q.p.curve.getPoint(Math.min(q.t, 1))); if (q.t > 1) { scene.remove(q.m); pulse.splice(i, 1) } }
    world.hot = hot
  }
  return world
}
