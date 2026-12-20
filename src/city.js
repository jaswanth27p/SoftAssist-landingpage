// The night city: sky, wet asphalt, a grid of towers with lit windows, neon signs, street lamps and traffic.
import * as THREE from 'three'
import { rng, ss } from './util.js'
import { pbr } from './room.js'

export const P = 64, RWID = 20, FACADE = 14   // block pitch, road width, distance from the street axis to the hero facades
export const ZMIN = -300, ZMAX = 110
const NEON = new THREE.Color('#5d7bff'), WHITE = new THREE.Color('#dfe8ff')

// Lambert + window shader: every vertical face gets a grid of windows, a share of them lit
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
          vec2 q = abs(n.x) > .5 ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y);
          vec2 cell = q / vec2(3.4, 3.8), id = floor(cell), f = fract(cell);
          float tile = h21(floor(vWP.xz / 17.) + n.xz * 3.1), hh = h21(id + tile * 91.);
          float m = step(.16, f.x) * step(f.x, .84) * step(.22, f.y) * step(f.y, .78) * side;
          float lit = step(.68 + tile * .16, hh);
          vec3 c = mix(vec3(.2, .35, 1.), vec3(.55, .7, 1.), h21(id * 1.7 + tile));
          totalEmissiveRadiance += c * m * lit * (.6 + hh) * .75;
          diffuseColor.rgb *= 1. - m * (1. - lit) * .55;
          // a faint blue floor-line every so often so the towers read as stacked storeys
          diffuseColor.rgb += vec3(.02, .035, .09) * side * smoothstep(.92, 1., f.y) * .6; }`)
  }
  return m
}

const dome = () => {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {}, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(v); float y = clamp(d.y, -.2, 1.);
        vec3 col = mix(vec3(.17, .24, .66), vec3(.02, .035, .13), pow(clamp(y * 1.4, 0., 1.), .55));
        col += vec3(.16, .22, .6) * exp(-abs(y) * 10.) * .5;
        vec2 sp = floor(d.xz / (abs(d.y) + .25) * 90.); float st = step(.9965, h(sp)) * smoothstep(.15, .5, y);
        col += st * .8; gl_FragColor = vec4(col, 1.); }` })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); mesh.renderOrder = -1; return mesh
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); return t
}

function signTex(words, w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')
  g.fillStyle = '#070a24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6f8bff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16)
  g.shadowColor = '#5d7bff'; g.shadowBlur = 18; g.fillStyle = '#eaf0ff'; g.font = '700 72px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(words, w / 2, h / 2 + 26)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

export function buildCity(skip) {
  const g = new THREE.Group(), R = rng(7), bm = bldgMat()
  g.add(dome())

  // ground: wet asphalt, sidewalk slabs per block
  const asph = pbr('asphalt_04', 150, 150, 0x7f89b4, 0.55); asph.metalness = 0.15
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), asph); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -100); ground.receiveShadow = true; g.add(ground)
  const cells = []
  for (let i = -6; i <= 5; i++) for (let k = -1; k <= 4; k++) cells.push([i * P + P / 2, -k * P])   // block centres
  const slabGeo = new THREE.BoxGeometry(P - RWID, 0.3, P - RWID), slabs = new THREE.InstancedMesh(slabGeo, new THREE.MeshLambertMaterial({ color: '#2a3158' }), cells.length), m4 = new THREE.Matrix4()
  cells.forEach(([x, z], i) => { m4.setPosition(x, 0.15, z); slabs.setMatrixAt(i, m4) }); g.add(slabs)

  // towers
  const bodies = [], roofs = []
  cells.forEach(([cx, cz]) => {
    if (skip.some(([sx, sz]) => sx === cx && sz === cz)) return
    const dist = Math.hypot(cx, cz + 60), core = Math.max(0, 1 - dist / 420)
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const w = 14 + R() * 6, d = 14 + R() * 6, hgt = 24 + R() * 40 + core * R() * 150 + (R() > 0.85 ? 70 : 0)
      const x = cx + (a - 0.5) * 21 + (R() - 0.5) * 2, z = cz + (b - 0.5) * 21 + (R() - 0.5) * 2
      bodies.push([x, z, w, d, hgt]); if (R() > 0.45) roofs.push([x, z, w * 0.6, d * 0.6, hgt, 6 + R() * 12])
    }
  })
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), body = new THREE.InstancedMesh(bGeo, bm, bodies.length), roof = new THREE.InstancedMesh(bGeo, bm, roofs.length)
  bodies.forEach(([x, z, w, d, h], i) => { m4.makeScale(w, h, d).setPosition(x, 0.3, z); body.setMatrixAt(i, m4) })
  roofs.forEach(([x, z, w, d, h, rh], i) => { m4.makeScale(w, rh, d).setPosition(x, h + 0.3, z); roof.setMatrixAt(i, m4) })
  g.add(body, roof)
  // red-less beacons on the tallest roofs
  const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 6, 6), new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(3), toneMapped: false }), roofs.length)
  roofs.forEach(([x, z, , , h, rh], i) => { m4.makeTranslation(x, h + rh + 1.2, z); beacons.setMatrixAt(i, m4) }); g.add(beacons)

  // road light: edge lines, centre dashes, lamp poles and glow pools
  const lineM = new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(1.6), toneMapped: false }), dashM = new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(1.3), toneMapped: false })
  const edges = [], dashes = [], L = ZMAX - ZMIN, zc = (ZMAX + ZMIN) / 2
  for (let i = -6; i <= 6; i++) { const x = i * P; edges.push([x - RWID / 2 + 0.4, zc, 0.35, L], [x + RWID / 2 - 0.4, zc, 0.35, L]); for (let z = ZMIN; z < ZMAX; z += 7) dashes.push([x, z, 0.25, 3.2]) }
  for (let k = -1; k <= 5; k++) { const z = 32 - k * P; if (z > ZMAX || z < ZMIN) continue; edges.push([0, z - RWID / 2 + 0.4, 800, 0.35], [0, z + RWID / 2 - 0.4, 800, 0.35]) }
  const eg = new THREE.BoxGeometry(1, 0.05, 1), em = new THREE.InstancedMesh(eg, lineM, edges.length)
  edges.forEach(([x, z, w, d], i) => { m4.makeScale(w, 1, d).setPosition(x, 0.04, z); em.setMatrixAt(i, m4) })
  g.add(em)
  const dm = new THREE.InstancedMesh(eg, dashM, dashes.length); dashes.forEach(([x, z, w, d], i) => { m4.makeScale(w, 1, d).setPosition(x, 0.04, z); dm.setMatrixAt(i, m4) }); g.add(dm)

  const gt = glowTex(), poolM = new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color('#7f9bff'), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  const lamps = []; for (let z = ZMAX - 10; z > ZMIN; z -= 22) { lamps.push([-RWID / 2 - 1, z], [RWID / 2 + 1, z]) }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 8).translate(0, 4.5, 0), new THREE.MeshLambertMaterial({ color: '#232a52' }), lamps.length)
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.16, 0.5).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(2.5), toneMapped: false }), lamps.length)
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), poolM, lamps.length)
  lamps.forEach(([x, z], i) => { m4.setPosition(x, 0, z); pole.setMatrixAt(i, m4); head.setMatrixAt(i, m4); m4.setPosition(x * 0.4, 0.07, z); pool.setMatrixAt(i, m4) }); g.add(pole, head, pool)

  // neon signs on the street frontage
  const words = ['NEURAL', 'SYNC', 'FLOW', 'AGENT', 'BUILD', 'LOOP', 'SHIP', 'CLOUD']
  words.forEach((w, i) => {
    const side = i % 2 ? 1 : -1, z = 56 - i * 38 - (i % 3) * 5
    if ([0, -64, -128].some(rz => Math.abs(z - rz) < 14)) return
    const s = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.35), new THREE.MeshBasicMaterial({ map: signTex(w), toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.8) }))
    s.position.set(side * (FACADE - 0.1), 11 + (i % 3) * 3, z); s.rotation.y = -side * Math.PI / 2; g.add(s)
  })

  // traffic
  const lanes = []; for (let n = 0; n < 62; n++) lanes.push({ x: [-7, -3.4, 3.4, 7][n % 4], dir: n % 4 < 2 ? 1 : -1, z: ZMIN + R() * (ZMAX - ZMIN), v: 9 + R() * 9, c: n })
  const car = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.15, 4.3).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color: '#2b3465', metalness: 0.6, roughness: 0.3 }), lanes.length)
  const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.6, 2.2).translate(0, 1.7, -0.2), new THREE.MeshStandardMaterial({ color: '#10142f', metalness: 0.8, roughness: 0.15 }), lanes.length)
  const hl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.18, 0.1).translate(0, 0.85, 2.18), new THREE.MeshBasicMaterial({ color: WHITE.clone().multiplyScalar(3), toneMapped: false }), lanes.length)
  const tl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.16, 0.1).translate(0, 0.9, -2.18), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7d6bff').multiplyScalar(3), toneMapped: false }), lanes.length)
  const cars = [car, cab, hl, tl]; cars.forEach(c => { c.frustumCulled = false; g.add(c) })
  lanes.forEach((l, i) => car.setColorAt(i, new THREE.Color().setHSL(0.62 + R() * 0.06, 0.4, 0.1 + R() * 0.18)))

  // data pulses along every road (the finale: your workflow running through the city)
  const pulses = []; for (let i = -6; i <= 6; i++) for (let n = 0; n < 5; n++) pulses.push({ x: i * P + (n % 2 ? 8.5 : -8.5), z: ZMIN + R() * (ZMAX - ZMIN), v: 26 + R() * 14 })
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.4, 7), new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(3.5), toneMapped: false }), pulses.length); pm.frustumCulled = false; g.add(pm)

  const o = new THREE.Object3D()
  return {
    group: g,
    update(time, dt, flow) {
      lanes.forEach((l, i) => {
        l.z += l.dir * l.v * dt; if (l.z > ZMAX) l.z = ZMIN; if (l.z < ZMIN) l.z = ZMAX
        o.position.set(l.x, 0.05, l.z); o.rotation.y = l.dir > 0 ? 0 : Math.PI; o.scale.setScalar(1); o.updateMatrix(); cars.forEach(c => c.setMatrixAt(i, o.matrix))
      })
      cars.forEach(c => (c.instanceMatrix.needsUpdate = true))
      pulses.forEach((p, i) => { p.z -= p.v * dt; if (p.z < ZMIN) p.z = ZMAX; o.position.set(p.x, 0.5, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(flow); o.updateMatrix(); pm.setMatrixAt(i, o.matrix) })
      pm.instanceMatrix.needsUpdate = true
    },
  }
}
