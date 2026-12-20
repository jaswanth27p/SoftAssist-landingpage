// The night city: a gridded downtown that frays into radial suburbs, a river, parks, forest and mountains. The ground is painted
// from a map (roads, lamp light, parks, water), towers are placed by rule, and the whole thing runs out into hills and fog.
import * as THREE from 'three'
import { rng } from './util.js'
import { pbr } from './room.js'

export const P = 64, RWID = 20, FACADE = 14   // downtown block pitch, avenue width, distance from the avenue axis to the hero facades
export const ZMIN = -330, ZMAX = 110
const CZ = -100, MAP = 1800, RES = 2048   // the painted map covers MAP metres around (0, CZ)
const NEON = new THREE.Color('#5d7bff'), WHITE = new THREE.Color('#dfe8ff')

// ---- terrain
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  return (hash(ix, iy) * (1 - ux) + hash(ix + 1, iy) * ux) * (1 - uy) + (hash(ix, iy + 1) * (1 - ux) + hash(ix + 1, iy + 1) * ux) * uy }
const fbm = (x, y) => { let a = 0.5, s = 0; for (let i = 0; i < 5; i++) { s += a * vnoise(x, y); x = x * 2.03 + 11.1; y = y * 2.03 + 7.7; a *= 0.5 } return s }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const terrainH = (x, z) => {
  const d = Math.hypot(x, z - CZ), m = sstep(760, 1500, d), n = fbm(x * 0.0017, z * 0.0017), r = 1 - Math.abs(2 * fbm(x * 0.0035 + 5, z * 0.0035) - 1)
  return m * (40 + 380 * n * n + 160 * r * r * m) + sstep(520, 780, d) * 14 * fbm(x * 0.006, z * 0.006)
}

// ---- layout of everything that is not downtown
const SPOKES = 18, ARCS = [330, 420], RING = 520
const AVENUES = [0.6, 2.2, 3.5, 5.3]    // radians, wide roads from the edge of downtown outward
const RIVER = [[-560, -900], [-480, -560], [-380, -330], [-350, -100], [-430, 130], [-560, 330], [-620, 600]], RIVER_W = 56
const PARKS = [[250, 5.0, 80], [380, 1.2, 90], [460, 3.1, 110], [310, 2.6, 70]]   // r, theta, radius
const polar = (x, z) => [Math.hypot(x, z - CZ), Math.atan2(x, -(z - CZ))]
const pol2 = (r, th) => [r * Math.sin(th), CZ - r * Math.cos(th)]
const segDist = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz) }
const riverDist = (x, z) => { let d = 1e9; for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, segDist(x, z, RIVER[i], RIVER[i + 1])); return d }
const inDowntown = (x, z, m = 0) => Math.abs(x) < 232 + m && z < 130 + m && z > -362 - m
const angDist = (a, b) => { const d = Math.abs(((a - b) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)); return d > Math.PI ? Math.PI * 2 - d : d }
function blocked(x, z, margin) {   // true if a building at (x,z) would sit on a road, the river or a park
  if (inDowntown(x, z, margin)) return true
  if (riverDist(x, z) < RIVER_W / 2 + 12 + margin) return true
  const [r, th] = polar(x, z)
  if (r < 250) return true
  for (const a of ARCS) if (Math.abs(r - a) < 14 + margin) return true
  if (Math.abs(r - RING) < 17 + margin) return true
  for (let i = 0; i < SPOKES; i++) { if (angDist(th, i / SPOKES * Math.PI * 2) * r < 14 + margin) return true }
  for (const a of AVENUES) if (angDist(th, a) * r < 19 + margin) return true
  for (const [pr, pt, rad] of PARKS) { const [px, pz] = pol2(pr, pt); if (Math.hypot(x - px, z - pz) < rad + margin) return true }
  return false
}

// Lambert + window shader: every vertical face gets a grid of windows, a share of them lit; roofs get a little plant on top
export function bldgMat(color = '#161c3c') {
  const m = new THREE.MeshLambertMaterial({ color })
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp4 = vec4(transformed, 1.); vec3 wn0 = normal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp4).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 n = normalize(vWN); float side = step(abs(n.y), .5);
          vec3 t = normalize(vec3(-n.z, 0., n.x)); vec2 q = vec2(dot(vWP, t), vWP.y);
          vec2 cell = q / vec2(3.4, 3.8), id = floor(cell), f = fract(cell), w = fwidth(cell) * 1.4;
          float tile = h21(floor(vWP.xz / 17.) + n.xz * 3.1), hh = h21(id + tile * 91.);
          float m = smoothstep(.16 - w.x, .16 + w.x, f.x) * smoothstep(.84 + w.x, .84 - w.x, f.x) * smoothstep(.22 - w.y, .22 + w.y, f.y) * smoothstep(.78 + w.y, .78 - w.y, f.y) * side;
          m *= 1. - .65 * smoothstep(.3, .8, max(w.x, w.y));      // far away the grid melts into an even glow instead of shimmering
          float lit = step(.68 + tile * .16, hh);
          vec3 c = mix(vec3(.2, .35, 1.), vec3(.55, .7, 1.), h21(id * 1.7 + tile));
          totalEmissiveRadiance += c * m * lit * (.6 + hh) * .75;
          diffuseColor.rgb *= 1. - m * (1. - lit) * .55;
          totalEmissiveRadiance += vec3(.05, .09, .25) * side * smoothstep(.4, .9, max(w.x, w.y)) * .6;
          float roof = step(.5, n.y); vec2 rc = floor(vWP.xz / 4.); float rb = step(.93, h21(rc + tile));
          diffuseColor.rgb += roof * (vec3(.03, .04, .09) * h21(rc * 3.) + vec3(.2, .3, .8) * rb * .15); }`)
  }
  return m
}

export const dome = () => {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {}, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(v); float y = clamp(d.y, -.2, 1.);
        vec3 col = mix(vec3(.2, .27, .7), vec3(.015, .03, .12), pow(clamp(y * 1.5, 0., 1.), .5));
        col += vec3(.2, .26, .62) * exp(-abs(y) * 14.) * .55;
        vec2 sp = floor(d.xz / (abs(d.y) + .25) * 140.); float st = step(.9975, h(sp)) * smoothstep(.12, .45, y);
        col += st * .7; gl_FragColor = vec4(col, 1.); }` })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), m); mesh.renderOrder = -1; mesh.frustumCulled = false; return mesh
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
function signTex(words, w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')
  g.fillStyle = '#070a24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6f8bff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16)
  g.shadowColor = '#5d7bff'; g.shadowBlur = 18; g.fillStyle = '#eaf0ff'; g.font = '700 72px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(words, w / 2, h / 2 + 26)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

// ---- the painted ground map: roads, sidewalks, lamp light, parks, river, all in one texture
function paintMap(R) {
  const c = document.createElement('canvas'); c.width = c.height = RES; const g = c.getContext('2d'), k = RES / MAP
  const X = x => (x + MAP / 2) * k, Z = z => (z - CZ + MAP / 2) * k
  g.fillStyle = '#1b2140'; g.fillRect(0, 0, RES, RES)
  const road = (pts, w, col = '#2c3354', side = '#454f80') => {   // polyline with a pale kerb either side and a dashed centre line
    const path = () => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))) }
    g.lineCap = 'butt'; g.lineJoin = 'round'
    path(); g.strokeStyle = side; g.lineWidth = (w + 7) * k; g.stroke(); path(); g.strokeStyle = col; g.lineWidth = w * k; g.stroke()
    path(); g.strokeStyle = '#8fa4ff'; g.lineWidth = Math.max(1.2, 0.5 * k); g.setLineDash([4 * k, 9 * k]); g.stroke(); g.setLineDash([])
  }
  const glow = (x, z, rad, a) => { const r = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad * k); r.addColorStop(0, `rgba(150,175,255,${a})`); r.addColorStop(1, 'rgba(150,175,255,0)'); g.fillStyle = r; g.fillRect(X(x) - rad * k, Z(z) - rad * k, rad * 2 * k, rad * 2 * k) }
  const arcPts = (r, n = 160) => Array.from({ length: n + 1 }, (_, i) => pol2(r, Math.PI * 2 * i / n))
  PARKS.forEach(([pr, pt, rad]) => { const [x, z] = pol2(pr, pt), gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad * k); gr.addColorStop(0, '#173a46'); gr.addColorStop(0.85, '#163545'); gr.addColorStop(1, 'rgba(22,53,69,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), rad * k, 0, 7); g.fill() })
  g.lineCap = 'round'; g.lineJoin = 'round'
  const rp = () => { g.beginPath(); RIVER.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))) }
  rp(); g.strokeStyle = '#2c3a70'; g.lineWidth = (RIVER_W + 10) * k; g.stroke(); rp(); g.strokeStyle = '#0b1d55'; g.lineWidth = RIVER_W * k; g.stroke(); rp(); g.strokeStyle = 'rgba(110,140,255,.25)'; g.lineWidth = 8 * k; g.stroke()
  for (let i = 0; i < SPOKES; i++) { const t = i / SPOKES * Math.PI * 2; road([pol2(250, t), pol2(380, t + 0.03), pol2(520, t), pol2(700, t + 0.05), pol2(880, t)], 12) }
  ARCS.forEach(a => road(arcPts(a), 12)); road(arcPts(RING), 18, '#323a63')
  AVENUES.forEach(t => road([pol2(240, t), pol2(500, t), pol2(900, t)], 22, '#323a63'))
  const gx = [], gz = []; for (let i = -3; i <= 3; i++) gx.push(i * P); for (let j = -1; j <= 5; j++) gz.push(32 - j * P)
  gx.forEach(x => road([[x, 130], [x, -362]], x === 0 ? 24 : RWID, x === 0 ? '#323a63' : '#2c3354')); gz.forEach(z => road([[-232, z], [232, z]], RWID))
  gx.forEach(x => gz.forEach(z => { g.fillStyle = 'rgba(190,205,255,.55)'; for (let s = -1; s <= 1; s += 2) for (let n = -4; n <= 4; n++) { g.fillRect(X(x + n * 2.1) - 0.5 * k, Z(z + s * (RWID / 2 + 1.5)) - 1.2 * k, 1.1 * k, 2.4 * k); g.fillRect(X(x + s * (RWID / 2 + 1.5)) - 1.2 * k, Z(z + n * 2.1) - 0.5 * k, 2.4 * k, 1.1 * k) } }))
  g.globalCompositeOperation = 'lighter'
  for (let z = -350; z < 120; z += 18) gx.forEach(x => { glow(x - 12, z, 16, 0.22); glow(x + 12, z, 16, 0.22) })
  gz.forEach(z => { for (let x = -230; x < 230; x += 22) { glow(x, z - 12, 14, 0.16); glow(x, z + 12, 14, 0.16) } })
  for (let i = 0; i < SPOKES; i++) { const t = i / SPOKES * Math.PI * 2; for (let r = 260; r < 880; r += 26) { const [x, z] = pol2(r, t + (r > 400 ? 0.03 : 0)); glow(x, z, 14, 0.12) } }
  ;[...ARCS, RING].forEach(a => { for (let t = 0; t < Math.PI * 2; t += 24 / a) { const [x, z] = pol2(a, t); glow(x, z, 15, 0.14) } })
  AVENUES.forEach(t => { for (let r = 250; r < 900; r += 24) { const [x, z] = pol2(r, t); glow(x, z, 18, 0.18) } })
  g.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 9000; i++) { const x = (R() - 0.5) * MAP, z = CZ + (R() - 0.5) * MAP; if (blocked(x, z, 0)) continue; g.fillStyle = `rgba(110,140,255,${0.05 + R() * 0.08})`; g.fillRect(X(x), Z(z), (2 + R() * 4) * k, (2 + R() * 4) * k) }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; return t
}

export function buildCity(skip) {
  const g = new THREE.Group(), R = rng(7), bm = bldgMat(), m4 = new THREE.Matrix4(), o = new THREE.Object3D()
  const sky = dome(); g.add(sky)

  // ground: displaced into hills and mountains, painted from the map
  const SEG = 220, SIZE = 4200, gg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2).translate(0, 0, CZ), pa = gg.attributes.position
  for (let i = 0; i < pa.count; i++) pa.setY(i, terrainH(pa.getX(i), pa.getZ(i)))
  gg.computeVertexNormals()
  const map = paintMap(R), a0 = pbr('asphalt_04', 1, 1, 0xffffff, 0.6)
  const rep = t => { const c = t.clone(); c.repeat.set(1400, 1400); c.needsUpdate = true; return c }
  const gm = new THREE.MeshStandardMaterial({ map: rep(a0.map), normalMap: rep(a0.normalMap), roughnessMap: rep(a0.roughnessMap), roughness: 0.7, metalness: 0.1, envMapIntensity: 0.4 })
  gm.onBeforeCompile = sh => {
    sh.uniforms.uMap = { value: map }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGP; uniform sampler2D uMap; float vGlow;`).replace('#include <map_fragment>', `#include <map_fragment>
        vec2 muv = vec2(vGP.x, vGP.z - ${CZ.toFixed(1)}) / ${MAP.toFixed(1)} + .5;
        float inMap = step(0., muv.x) * step(muv.x, 1.) * step(0., muv.y) * step(muv.y, 1.);
        vec3 ov = texture2D(uMap, muv).rgb;
        float gl = dot(diffuseColor.rgb, vec3(.333));
        float hgt = smoothstep(30., 320., vGP.y), snow = smoothstep(190., 330., vGP.y);
        vec3 wild = mix(vec3(.05, .09, .17), vec3(.09, .12, .27), hgt) + vec3(.35, .42, .6) * snow * .5;
        vec3 land = mix(wild, ov, inMap * (1. - smoothstep(740., 820., length(vGP.xz - vec2(0., ${CZ.toFixed(1)})))));
        diffuseColor.rgb = land * (.6 + gl * .8) * 1.6;
        vGlow = dot(land, vec3(.333));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += land * (1.1 + smoothstep(.18, .5, vGlow) * 1.8);`)
  }
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; g.add(ground)

  // ---- downtown towers (grid) and sidewalk slabs
  const cells = []; for (let i = -3; i <= 2; i++) for (let k = -1; k <= 4; k++) cells.push([i * P + P / 2, -k * P])
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(P - RWID, 0.3, P - RWID), new THREE.MeshLambertMaterial({ color: '#2a3158' }), cells.length)
  cells.forEach(([x, z], i) => { m4.setPosition(x, 0.15, z); slabs.setMatrixAt(i, m4) }); g.add(slabs)
  const items = []   // [x, z, w, d, h, ry, roofH]
  cells.forEach(([cx, cz]) => {
    if (skip.some(([sx, sz]) => sx === cx && sz === cz)) return
    const dist = Math.hypot(cx, cz + 60), core = Math.max(0, 1 - dist / 380)
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const w = 14 + R() * 6, d = 14 + R() * 6, hgt = 28 + R() * 46 + core * R() * 120 + (R() > 0.88 ? 80 : 0)
      items.push([cx + (a - 0.5) * 21 + (R() - 0.5) * 2, cz + (b - 0.5) * 21 + (R() - 0.5) * 2, w, d, hgt, 0, R() > 0.4 ? 6 + R() * 12 : 0])
    }
  })
  // ---- everything else: placed by rule, thinning and dropping with distance
  for (let n = 0; n < 5200; n++) {
    const r = 255 + Math.pow(R(), 0.8) * 640, th = R() * Math.PI * 2, [x, z] = pol2(r, th)
    if (blocked(x, z, 0)) continue
    const near = 1 - Math.min(1, (r - 250) / 640), w = 12 + R() * 14, d = 12 + R() * 14
    if (R() > 0.25 + near * 0.7) continue
    const hgt = r < 420 ? 20 + R() * 55 * (0.4 + near) + (R() > 0.93 ? 70 : 0) : 7 + R() * 16 * (0.3 + near)
    items.push([x, z, w, d, hgt, th, r < 420 && R() > 0.5 ? 4 + R() * 8 : 0])
  }
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), body = new THREE.InstancedMesh(bGeo, bm, items.length), roofs = items.filter(i => i[6] > 0), roof = new THREE.InstancedMesh(bGeo, bm, roofs.length)
  const eul = new THREE.Euler(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3()
  items.forEach(([x, z, w, d, h, ry], i) => { qq.setFromEuler(eul.set(0, ry, 0)); m4.compose(pp.set(x, terrainH(x, z) + 0.3, z), qq, sc.set(w, h, d)); body.setMatrixAt(i, m4) })
  roofs.forEach(([x, z, w, d, h, ry, rh], i) => { qq.setFromEuler(eul.set(0, ry, 0)); m4.compose(pp.set(x, terrainH(x, z) + h + 0.3, z), qq, sc.set(w * 0.6, rh, d * 0.6)); roof.setMatrixAt(i, m4) })
  g.add(body, roof)
  const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 6, 6), new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(3), toneMapped: false }), roofs.length)
  roofs.forEach(([x, z, , , h, , rh], i) => { m4.makeTranslation(x, terrainH(x, z) + h + rh + 1.4, z); beacons.setMatrixAt(i, m4) }); g.add(beacons)

  // ---- trees: parks, riverbanks, and the forest that takes over past the last suburb
  const trees = []
  PARKS.forEach(([pr, pt, rad]) => { const [px, pz] = pol2(pr, pt); for (let i = 0; i < 90; i++) { const a = R() * 7, d = Math.sqrt(R()) * rad * 0.92; trees.push([px + Math.cos(a) * d, pz + Math.sin(a) * d, 5 + R() * 5]) } })
  for (let i = 0; i < 4200; i++) { const r = 640 + R() * 760, th = R() * 7, [x, z] = pol2(r, th); if (riverDist(x, z) < RIVER_W / 2 + 6 || (r < 780 && blocked(x, z, 4))) continue; trees.push([x, z, 6 + R() * 9]) }
  for (let i = 0; i < 1200; i++) { const r = 262 + R() * 520, th = R() * 7, [x, z] = pol2(r, th); if (blocked(x, z, 2) || R() > 0.45 - (r - 260) / 1400) continue; if (riverDist(x, z) < RIVER_W / 2 + 70 || R() > 0.6) trees.push([x, z, 4 + R() * 4]) }
  const tm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#12304a' }), trees.length)
  trees.forEach(([x, z, h], i) => { m4.compose(pp.set(x, terrainH(x, z), z), qq.identity(), sc.set(h * 0.55, h, h * 0.55)); tm.setMatrixAt(i, m4) }); g.add(tm)

  // ---- the avenue the story runs along: lit edges, centre dashes, lamps with light pools, neon signs
  const lineM = new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(1.6), toneMapped: false }), dashM = new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(1.3), toneMapped: false })
  const edges = [], dashes = [], L = ZMAX - ZMIN, zc = (ZMAX + ZMIN) / 2
  for (let i = -3; i <= 3; i++) { const x = i * P, hw = (i === 0 ? 24 : RWID) / 2; edges.push([x - hw + 0.4, zc, 0.3, L], [x + hw - 0.4, zc, 0.3, L]); if (i === 0) for (let z = ZMIN; z < ZMAX; z += 7) dashes.push([x, z, 0.25, 3.2]) }
  for (let k = -1; k <= 5; k++) { const z = 32 - k * P; edges.push([0, z - RWID / 2 + 0.4, 464, 0.3], [0, z + RWID / 2 - 0.4, 464, 0.3]) }
  const eg = new THREE.BoxGeometry(1, 0.05, 1), em = new THREE.InstancedMesh(eg, lineM, edges.length)
  edges.forEach(([x, z, w, d], i) => { m4.makeScale(w, 1, d).setPosition(x, 0.06, z); em.setMatrixAt(i, m4) }); g.add(em)
  const dm = new THREE.InstancedMesh(eg, dashM, dashes.length); dashes.forEach(([x, z, w, d], i) => { m4.makeScale(w, 1, d).setPosition(x, 0.06, z); dm.setMatrixAt(i, m4) }); g.add(dm)

  const gt = glowTex(), poolM = new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color('#7f9bff'), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  const lamps = []; for (let z = ZMAX - 10; z > ZMIN; z -= 22) lamps.push([-RWID / 2 - 3, z], [RWID / 2 + 3, z])
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 8).translate(0, 4.5, 0), new THREE.MeshLambertMaterial({ color: '#232a52' }), lamps.length)
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.16, 0.5).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(2.5), toneMapped: false }), lamps.length)
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), poolM, lamps.length)
  lamps.forEach(([x, z], i) => { m4.setPosition(x, 0, z); pole.setMatrixAt(i, m4); head.setMatrixAt(i, m4); m4.setPosition(x * 0.5, 0.09, z); pool.setMatrixAt(i, m4) }); g.add(pole, head, pool)
  ;['NEURAL', 'SYNC', 'FLOW', 'AGENT', 'BUILD', 'LOOP', 'SHIP', 'CLOUD'].forEach((w, i) => {
    const side = i % 2 ? 1 : -1, z = 56 - i * 38 - (i % 3) * 5
    if ([0, -64, -128].some(rz => Math.abs(z - rz) < 14)) return
    const s = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.35), new THREE.MeshBasicMaterial({ map: signTex(w), toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.8) }))
    s.position.set(side * (FACADE - 0.1), 11 + (i % 3) * 3, z); s.rotation.y = -side * Math.PI / 2; g.add(s)
  })

  // ---- traffic on the avenue and the cross streets
  const lanes = []
  for (let n = 0; n < 62; n++) lanes.push({ axis: 'z', x: [-9, -3.4, 3.4, 9][n % 4], dir: n % 4 < 2 ? 1 : -1, z: ZMIN + R() * L, v: 9 + R() * 9 })
  for (let n = 0; n < 40; n++) lanes.push({ axis: 'x', x: [-3, 3][n % 2], dir: n % 2 ? 1 : -1, z: 32 - (Math.floor(R() * 7) - 1) * P, p: (R() - 0.5) * 460, v: 8 + R() * 9 })
  const car = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.15, 4.3).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color: '#2b3465', metalness: 0.6, roughness: 0.3 }), lanes.length)
  const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.6, 2.2).translate(0, 1.7, -0.2), new THREE.MeshStandardMaterial({ color: '#10142f', metalness: 0.8, roughness: 0.15 }), lanes.length)
  const hl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.18, 0.1).translate(0, 0.85, 2.18), new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(3), toneMapped: false }), lanes.length)
  const tl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.16, 0.1).translate(0, 0.9, -2.18), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7d6bff').multiplyScalar(3), toneMapped: false }), lanes.length)
  const cars = [car, cab, hl, tl]; cars.forEach(c => { c.frustumCulled = false; g.add(c) })
  lanes.forEach((l, i) => car.setColorAt(i, new THREE.Color().setHSL(0.62 + R() * 0.06, 0.4, 0.1 + R() * 0.18)))

  // data pulses along the avenues (the finale: your workflow running through the city)
  const pulses = []; for (let i = -3; i <= 3; i++) for (let n = 0; n < 6; n++) pulses.push({ x: i * P + (n % 2 ? 8.5 : -8.5), z: ZMIN + R() * L, v: 26 + R() * 14 })
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.4, 7), new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(3.5), toneMapped: false }), pulses.length); pm.frustumCulled = false; g.add(pm)

  return {
    group: g, sky,
    update(time, dt, flow, cam) {
      sky.position.copy(cam)
      lanes.forEach((l, i) => {
        if (l.axis === 'z') { l.z += l.dir * l.v * dt; if (l.z > ZMAX) l.z = ZMIN; if (l.z < ZMIN) l.z = ZMAX; o.position.set(l.x, 0.05, l.z); o.rotation.y = l.dir > 0 ? 0 : Math.PI }
        else { l.p += l.dir * l.v * dt; if (l.p > 230) l.p = -230; if (l.p < -230) l.p = 230; o.position.set(l.p, 0.05, l.z + l.x); o.rotation.y = l.dir > 0 ? Math.PI / 2 : -Math.PI / 2 }
        o.scale.setScalar(1); o.updateMatrix(); cars.forEach(c => c.setMatrixAt(i, o.matrix))
      })
      cars.forEach(c => (c.instanceMatrix.needsUpdate = true))
      pulses.forEach((p, i) => { p.z -= p.v * dt; if (p.z < ZMIN) p.z = ZMAX; o.position.set(p.x, 0.5, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(flow); o.updateMatrix(); pm.setMatrixAt(i, o.matrix) })
      pm.instanceMatrix.needsUpdate = true
    },
  }
}
