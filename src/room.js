// One furnished apartment room, built from scanned furniture and a few procedural pieces. Local space: the window wall is z = 0 facing +z, the floor is y = 0.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { makePerson } from './avatar.js'
import { makeLaptop } from './laptop.js'
import { SW, SH, drawCode } from './screens.js'
import { drawDay, drawAssist, drawAssistant } from './roomscreens.js'

export const RW = 7.5, RD = 6, RH = 3.2, WIN = { w: 4.6, h: 1.7, y: 0.9 }
const NAMES = ['metal_office_desk', 'modern_arm_chair_01', 'steel_frame_shelves_01', 'modern_wooden_cabinet', 'desk_lamp_arm_01', 'potted_plant_04', 'planter_box_02', 'Ukulele_01', 'rubber_duck_toy', 'throw_pillows_01', 'hanging_picture_frame_01', 'alarm_clock_01', 'sofa_03', 'gaming_console', 'side_table_01', 'wall_clock', 'modern_ceiling_lamp_01']
export function loadModels() {
  const l = new GLTFLoader(), out = {}
  return Promise.all(NAMES.map(n => new Promise(r => l.load(`/models/${n}.glb`, g => { g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.6 } }); out[n] = g.scene; r() }, undefined, () => r())))).then(() => out)
}

const tl = new THREE.TextureLoader(), cache = {}
export function pbr(name, rx, ry, color = 0xffffff, rough = 1) {
  const key = [name, rx, ry, color, rough].join()
  if (cache[key]) return cache[key]
  const t = s => { const x = tl.load(`/tex/${name}_${s}.jpg`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rx, ry); x.anisotropy = 8; return x }
  const d = t('d'); d.colorSpace = THREE.SRGBColorSpace
  return (cache[key] = new THREE.MeshStandardMaterial({ map: d, normalMap: t('n'), roughnessMap: t('r'), color, roughness: rough, envMapIntensity: 0.5 }))
}
const M = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
const box = (w, h, d, mat, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b }
const cyl = (r, h, mat, x, y, z, parent, seg = 20) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; parent.add(b); return b }

function screenMat(draw, w = SW, h = SH, every = 2) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const g = c.getContext('2d'); let n = 0
  return { mat: new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), paint(time) { if (n++ % every === 0) { draw(g, time); tex.needsUpdate = true } } }
}

export function buildRoom(kind, models) {
  const g = new THREE.Group(), live = [], W = RW, D = RD, H = RH
  const use = (name, L, x, y, z, ry = 0, parent = g, axis = 'max') => {
    const src = models[name]; if (!src) return null
    const o = src.clone(true), bb = new THREE.Box3().setFromObject(o), s = bb.getSize(new THREE.Vector3())
    const k = L / (axis === 'y' ? s.y : Math.max(s.x, s.y, s.z)); o.scale.setScalar(k); bb.setFromObject(o)
    const c = bb.getCenter(new THREE.Vector3()), w = new THREE.Group(); o.position.set(-c.x, -bb.min.y, -c.z); w.add(o); w.position.set(x, y, z); w.rotation.y = ry; parent.add(w); return w
  }
  const tidy = kind === 'relaxed', mid = kind === 'busy'
  const wallC = { tired: 0x6c7392, busy: 0x9aa4c8, relaxed: 0xdfe5f8 }[kind]

  // ----- shell
  const wallBoost = { tired: 1, busy: 1.4, relaxed: 2.0 }[kind], wallMat = r => { const m = pbr('grey_plaster', r[0], r[1], wallC); if (!m.userData.b) { m.userData.b = 1; m.color.multiplyScalar(wallBoost) } return m }, floorMat = pbr('old_wood_floor', 3, 2.4, tidy ? 0x8f8478 : 0xa89a96)
  const plane = (w, h, mat, x, y, z, ry, rx = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; g.add(p); return p }
  plane(W, D, floorMat, 0, 0, -D / 2, 0, -Math.PI / 2)
  plane(W, D, M(0xe8ecf8, 0.95), 0, H, -D / 2, 0, Math.PI / 2)
  plane(W, H, wallMat([W / 2.2, H / 2.2]), 0, H / 2, -D + 0.005, 0)
  plane(D, H, wallMat([D / 2.2, H / 2.2]), -W / 2 + 0.005, H / 2, -D / 2, Math.PI / 2)
  plane(D, H, wallMat([D / 2.2, H / 2.2]), W / 2 - 0.005, H / 2, -D / 2, -Math.PI / 2)
  const hole = () => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath()
    const p = new THREE.Path(); p.moveTo(-WIN.w / 2, WIN.y); p.lineTo(-WIN.w / 2, WIN.y + WIN.h); p.lineTo(WIN.w / 2, WIN.y + WIN.h); p.lineTo(WIN.w / 2, WIN.y); p.closePath(); s.holes.push(p); return new THREE.ShapeGeometry(s) }
  const inner = new THREE.Mesh(hole(), wallMat([1 / 2.2, 1 / 2.2])); inner.rotation.y = Math.PI; inner.position.z = -0.01; g.add(inner)
  const outer = new THREE.Mesh(hole(), pbr('concrete_floor_02', 1 / 3, 1 / 3, 0x5d6794)); outer.position.z = 0.01; g.add(outer)
  // window: slim frame, sill and a neon lintel so the way in reads from the street
  const frame = M(0xd9def0, 0.4, 0.5), fw = 0.07
  box(WIN.w + fw * 2, fw, 0.12, frame, 0, WIN.y + WIN.h + fw / 2, 0.04, g); box(WIN.w + fw * 2, fw, 0.2, frame, 0, WIN.y - fw / 2, 0.08, g)
  box(fw, WIN.h, 0.12, frame, -WIN.w / 2 - fw / 2, WIN.y + WIN.h / 2, 0.04, g); box(fw, WIN.h, 0.12, frame, WIN.w / 2 + fw / 2, WIN.y + WIN.h / 2, 0.04, g)
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5d7bff').multiplyScalar(2.2), toneMapped: false })
  box(WIN.w + 0.5, 0.05, 0.05, neon, 0, WIN.y + WIN.h + 0.28, 0.08, g)
  // trim
  const trim = M(tidy ? 0xc9cfe4 : 0x6b728f, 0.7)
  box(W, 0.12, 0.03, trim, 0, 0.06, -D + 0.02, g); box(0.03, 0.12, D, trim, -W / 2 + 0.02, 0.06, -D / 2, g); box(0.03, 0.12, D, trim, W / 2 - 0.02, 0.06, -D / 2, g)
  // door on the right wall
  const doorM = M(tidy ? 0xe9edf8 : 0x4a5073, 0.6)
  box(0.05, 2.1, 0.95, doorM, W / 2 - 0.03, 1.05, -1.0, g); box(0.07, 0.04, 0.16, M(0xc2c8dc, 0.3, 0.8), W / 2 - 0.08, 1.0, -1.35, g)

  // ----- lights
  const spot = new THREE.SpotLight({ tired: 0xffe2b8, busy: 0xdfe6ff, relaxed: 0xfff1de }[kind], { tired: 70, busy: 85, relaxed: 85 }[kind], 16, 1.5, 1, 1.5)
  spot.position.set(0.2, H - 0.12, -D / 2 + 0.2); spot.target.position.set(0, 0, -D / 2 - 0.2); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.radius = 4
  g.add(spot, spot.target)
  const fill = new THREE.PointLight({ tired: 0x8a98e0, busy: 0xb8c6ff, relaxed: 0xfff0e0 }[kind], { tired: 6, busy: 10, relaxed: 10 }[kind], 10, 2); fill.position.set(0.5, H - 0.6, -D / 2 + 0.3); g.add(fill)
  const glow = new THREE.PointLight(kind === 'relaxed' ? 0x8fb0ff : 0x5d7bff, { tired: 3, busy: 3, relaxed: 3 }[kind], 4, 2); glow.position.set(-3.1, 1.3, -3.3); g.add(glow)
  const lampShade = use('modern_ceiling_lamp_01', 0.7, 0.2, H - 0.7, -D / 2 + 0.2, 0, g, 'max'); if (lampShade) { lampShade.position.y = H - 0.45; lampShade.traverse(o => { if (o.isMesh && o.material.emissive) { o.material = o.material.clone(); o.material.emissiveIntensity = 0.3 } }) }

  // ----- desk setup
  const dz = -3.3, desk = use('metal_office_desk', 1.7, -W / 2 + 0.45, 0, dz, Math.PI / 2)
  const scr = kind === 'tired' ? screenMat(drawDay) : kind === 'busy' ? screenMat(drawAssist) : screenMat(drawAssistant.bind(null), SW, SH, 2)
  const ui = { x: -1, y: -1, ripples: [] }, paint = scr.paint; if (kind === 'relaxed') scr.paint = t => { const d = drawAssistant; return paint(t) }
  live.push(scr)
  const sw = kind === 'relaxed' ? 0.95 : 0.66, sh = sw / 1.6, sy = 0.76 + sh / 2 + 0.12
  const monitor = new THREE.Group(); monitor.position.set(-W / 2 + 0.34, 0, dz); monitor.rotation.y = Math.PI / 2; g.add(monitor)
  box(sw + 0.03, sh + 0.03, 0.03, M(0x0d1020, 0.4), 0, sy, 0, monitor); box(0.05, 0.2, 0.05, M(0x1a1f3a, 0.4, 0.6), 0, sy - sh / 2 - 0.1, -0.02, monitor); box(0.22, 0.015, 0.16, M(0x1a1f3a, 0.4, 0.6), 0, 0.76, -0.02, monitor)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), scr.mat); face.position.set(0, sy, 0.017); monitor.add(face)
  if (kind === 'busy') {   // a second monitor, angled, with a build log
    const s2 = screenMat((c, t) => drawCode(c, t, 3), 384, 240, 3); live.push(s2)
    const m2 = new THREE.Group(); m2.position.set(-W / 2 + 0.36, 0, dz + 0.72); m2.rotation.y = Math.PI / 2 - 0.35; g.add(m2)
    box(0.5, 0.3, 0.03, M(0x0d1020, 0.4), 0, sy - 0.02, 0, m2); box(0.05, 0.18, 0.05, M(0x1a1f3a, 0.4, 0.6), 0, 0.85, -0.02, m2)
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.27), s2.mat); f2.position.set(0, sy - 0.02, 0.017); m2.add(f2)
  }
  box(0.17, 0.02, 0.44, M(0x20264a, 0.6), -W / 2 + 0.95, 0.77, dz, g); box(0.07, 0.03, 0.11, M(0x20264a, 0.5), -W / 2 + 0.95, 0.775, dz + 0.45, g)   // keyboard, mouse
  const mug = (x, z, c = 0xe9edf8) => { const m = cyl(0.04, 0.09, M(c, 0.4), x, 0.815, z, g); const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), m.material); h.rotation.z = -Math.PI / 2; h.position.set(0.045, 0, 0); m.add(h) }
  const lamp = use('desk_lamp_arm_01', 0.55, -W / 2 + 0.3, 0.76, dz - 0.65, Math.PI / 2 + 0.3); lamp && lamp.traverse(o => { if (o.isMesh && o.material.emissive) { o.material = o.material.clone(); o.material.emissiveIntensity = 0.25 } })

  // ----- the person, in a real chair
  const swivel = -Math.PI / 2 + { tired: 0, busy: 0.55, relaxed: 1.0 }[kind], px = -W / 2 + 1.3, person = makePerson(kind); person.root.position.set(px, 0, dz); person.root.rotation.y = swivel; g.add(person.root)
  const chair = new THREE.Group(); chair.position.set(px, 0, dz); chair.rotation.y = swivel; g.add(chair)
  const cm = M(0x1b2040, 0.7); box(0.5, 0.07, 0.5, cm, 0, 0.47, 0, chair); box(0.46, 0.55, 0.07, cm, 0, 0.78, -0.26, chair).rotation.x = kind === 'relaxed' ? -0.35 : -0.1
  cyl(0.03, 0.3, M(0x9aa3c6, 0.3, 0.8), 0, 0.28, 0, chair)
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, l = box(0.32, 0.03, 0.04, M(0x9aa3c6, 0.3, 0.8), Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16, chair); l.rotation.y = -a }

  // ----- rooms differ in what is in them, and how looked-after it is
  if (kind === 'tired') {
    ;[[0.18, -3.9], [-0.25, -3.7], [0.4, -3.5]].forEach(([dx, z]) => mug(-W / 2 + 0.8 + dx * 0.4, z + 0.45, 0xcfd5ea))
    for (let i = 0; i < 4; i++) cyl(0.03, 0.12, M(i % 2 ? 0x3a5bff : 0xdfe5f8, 0.3, 0.5), -W / 2 + 0.55 + i * 0.07, 0.82, dz - 0.85 + (i % 2) * 0.06, g)
    const notes = M(0xe6ecff, 0.9); for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), i % 3 ? notes : M(0x8aa3ff, 0.9)); p.position.set(-W / 2 + 0.34 + 0.02, 1.2 + (i % 3) * 0.1, dz - 0.4 + Math.floor(i / 3) * 0.1 - 0.3 - i * 0.015); p.rotation.y = Math.PI / 2; p.rotation.z = (i - 3) * 0.1; g.add(p) }
    const pm = M(0xf1f3fb, 0.95); for (let i = 0; i < 16; i++) { const p = box(0.21, 0.004, 0.3, pm, -1.5 + ((i * 53) % 29) / 29 * 3.4, 0.01 + (i % 4) * 0.004, -1.2 - ((i * 37) % 31) / 31 * 3.6, g); p.rotation.y = i * 1.3 }
    box(0.42, 0.06, 0.42, M(0xdfe5f8, 0.9), -1.0, 0.03, -2.2, g); box(0.42, 0.04, 0.42, M(0x3a5bff, 0.9), -1.0, 0.08, -2.2, g)
    const mat = M(0x4a5073, 0.9); box(1.55, 0.28, 2.05, M(0x30375a, 0.6), 2.85, 0.24, -5.0, g); box(1.5, 0.16, 2.0, M(0xd5dbee, 0.95), 2.85, 0.46, -5.0, g)
    const blanket = box(1.5, 0.12, 1.2, mat, 2.85, 0.56, -4.6, g); blanket.rotation.set(0.06, 0.1, 0.05)
    box(0.55, 0.12, 0.35, M(0xf1f3fb, 0.95), 2.85, 0.6, -5.8, g); box(0.5, 0.2, 0.6, mat, 2.2, 0.62, -5.4, g).rotation.y = 0.5
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('steel_frame_shelves_01', 1.9, -2.7, 0, -D + 0.3, 0)
    use('alarm_clock_01', 0.16, -W / 2 + 0.6, 0.76, dz + 0.75, Math.PI / 2); use('wall_clock', 0.4, -W / 2 + 0.03, 2.2, -1.5, Math.PI / 2)
    use('Ukulele_01', 0.8, 3.0, 0, -3.1, 0.2); use('rubber_duck_toy', 0.12, -2.4, 1.4, -D + 0.3, 0.5)
    use('hanging_picture_frame_01', 0.7, 1.8, 1.9, -D + 0.03, 0)
    box(0.9, 0.3, 0.7, M(0x2a3050, 0.9), 1.3, 0.15, -1.4, g).rotation.y = 0.4   // laundry
  } else if (kind === 'busy') {
    mug(-W / 2 + 0.85, dz + 0.55); mug(-W / 2 + 0.55, dz - 0.7, 0xcfd5ea)
    box(1.55, 0.28, 2.05, M(0x30375a, 0.6), 2.85, 0.24, -5.0, g); box(1.5, 0.16, 2.0, M(0xe3e8f7, 0.95), 2.85, 0.46, -5.0, g)
    box(1.5, 0.08, 1.0, M(0x586bbd, 0.95), 2.85, 0.55, -4.6, g); box(0.55, 0.12, 0.35, M(0xf1f3fb, 0.95), 2.85, 0.6, -5.8, g)
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('steel_frame_shelves_01', 1.9, -2.7, 0, -D + 0.3, 0)
    use('sofa_03', 1.9, W / 2 - 0.6, 0, -1.9, -Math.PI / 2); use('side_table_01', 0.5, W / 2 - 0.45, 0, -3.2, 0)
    use('potted_plant_04', 0.8, 3.0, 0, -0.5, 0); use('potted_plant_04', 0.6, -3.0, 0, -1.0, 0.4)
    use('Ukulele_01', 0.8, 3.1, 0, -3.1, 0.2); use('rubber_duck_toy', 0.12, -W / 2 + 0.6, 0.76, dz + 0.55, 1.2)
    use('hanging_picture_frame_01', 0.7, 1.8, 1.9, -D + 0.03, 0); use('wall_clock', 0.4, -W / 2 + 0.03, 2.2, -1.5, Math.PI / 2)
    box(1.8, 0.01, 1.2, M(0x39477f, 1), -0.6, 0.01, -2.2, g)
  } else {
    // bright, tidy and lived-in: rug, plants, sofa, TV and console, string lights, art
    const rug = cyl(1.3, 0.015, M(0x9aa3c8, 1), -0.2, 0.01, -2.6, g, 48); rug.scale.z = 0.7
    cyl(0.85, 0.017, M(0x2a43c0, 1), -0.2, 0.012, -2.6, g, 48).scale.z = 0.7
    box(1.55, 0.28, 2.05, M(0xd5dbee, 0.6), 2.85, 0.24, -5.0, g); box(1.5, 0.16, 2.0, M(0xffffff, 0.95), 2.85, 0.46, -5.0, g)
    box(1.5, 0.08, 1.0, M(0x3a5bff, 0.95), 2.85, 0.55, -4.6, g); box(0.55, 0.12, 0.35, M(0xf7f9ff, 0.95), 2.85, 0.6, -5.8, g)
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('steel_frame_shelves_01', 1.9, -2.7, 0, -D + 0.3, 0)
    use('sofa_03', 1.9, W / 2 - 0.6, 0, -1.9, -Math.PI / 2); use('side_table_01', 0.5, W / 2 - 0.45, 0, -3.2, 0); use('throw_pillows_01', 0.5, W / 2 - 0.6, 0.45, -1.9, 0.3)
    use('potted_plant_04', 1.1, 3.0, 0, -0.5, 0); use('potted_plant_04', 0.8, -3.0, 0, -1.0, 0.4); use('planter_box_02', 0.8, -3.1, 0, -D + 0.5, 0.2); use('potted_plant_04', 0.55, 2.9, 0.5, -3.2, 0.1)
    use('Ukulele_01', 0.8, 3.1, 0, -3.1, 0.2); use('gaming_console', 0.32, 1.0, 0.0, -D + 0.3, 0)
    use('hanging_picture_frame_01', 0.7, 1.4, 1.9, -D + 0.03, 0); use('hanging_picture_frame_01', 0.5, 2.3, 1.7, -D + 0.03, 0); use('wall_clock', 0.4, -W / 2 + 0.03, 2.2, -1.5, Math.PI / 2)
    use('rubber_duck_toy', 0.12, -W / 2 + 0.6, 0.76, dz + 0.55, 1.2); mug(-W / 2 + 0.9, dz + 0.55)
    const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c2').multiplyScalar(2.2), toneMapped: false })
    for (let i = 0; i < 18; i++) { const x = -3.4 + i * 0.4, s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), bulb); s.position.set(x, 2.95 - Math.sin(i / 17 * Math.PI) * -0.0 - Math.abs(Math.sin(i * 1.2)) * 0.12, -D + 0.08); g.add(s) }
    // the brand: two glass circles floating over the desk, the assistant itself
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xcfdcff, transmission: 0.6, roughness: 0.05, thickness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: 0x3a5bff, emissiveIntensity: 0.15 })
    const orbs = new THREE.Group(); orbs.position.set(-W / 2 + 1.1, 1.75, dz); g.add(orbs)
    ;[-0.11, 0.11].forEach(o => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), gm); c.position.z = o; c.rotation.y = Math.PI / 2; orbs.add(c); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.004, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bcd0ff').multiplyScalar(2), toneMapped: false })); rim.rotation.y = Math.PI / 2; rim.position.z = o; orbs.add(rim) })
    live.push({ paint: t => { orbs.position.y = 1.75 + Math.sin(t * 1.3) * 0.05; orbs.rotation.x = Math.sin(t * 0.7) * 0.15 } })
  }

  const rot = new THREE.Vector3()
  return { group: g, person, update(time, active) { person.update(time); if (active) live.forEach(s => s.paint(time)) }, spot, glow, rot }
}
