// One furnished apartment room, built from scanned furniture and a few procedural pieces. Local space: the window wall is z = 0 facing +z, the floor is y = 0.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { makePerson } from './avatar.js'
import { makeLaptop } from './laptop.js'
import { SW, SH, drawCode } from './screens.js'
import { drawDay, drawAssist, drawAssistant } from './roomscreens.js'

export const RW = 7.5, RD = 6, RH = 3.2, WIN = { w: 4.6, h: 1.7, y: 0.9 }
const NAMES = ['person', 'book_encyclopedia_set_01', 'standing_picture_frame_01', 'ceramic_vase_02', 'ceramic_vase_04', 'Television_01', 'boombox', 'classic_laptop', 'stationery_supplies', 'wooden_bookshelf_worn', 'ornate_mirror_01', 'wicker_basket_01', 'mid_century_lounge_chair', 'binder_notebook', 'chess_set', 'concrete_cat_statue', 'potted_plant_02', 'planter_box_01', 'brass_vase_01', 'office_notepads', 'standing_chalkboard_01', 'pachira_aquatica_01', 'calathea_orbifolia_01', 'drawer_cabinet', 'vintage_video_camera', 'fancy_picture_frame_01', 'jug_01', 'pot_enamel_01', 'metal_office_desk', 'modern_arm_chair_01', 'steel_frame_shelves_01', 'modern_wooden_cabinet', 'desk_lamp_arm_01', 'potted_plant_04', 'planter_box_02', 'Ukulele_01', 'rubber_duck_toy', 'throw_pillows_01', 'hanging_picture_frame_01', 'alarm_clock_01', 'sofa_03', 'gaming_console', 'side_table_01', 'wall_clock', 'modern_ceiling_lamp_01']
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
    const o = clone(src), bb = new THREE.Box3().setFromObject(o), s = bb.getSize(new THREE.Vector3())
    const k = L / (axis === 'y' ? s.y : Math.max(s.x, s.y, s.z)); o.scale.setScalar(k); bb.setFromObject(o)
    const c = bb.getCenter(new THREE.Vector3()), w = new THREE.Group(); o.position.set(-c.x, -bb.min.y, -c.z); w.add(o); w.position.set(x, y, z); w.rotation.y = ry; parent.add(w); return w
  }
  const tidy = kind === 'relaxed', mid = kind === 'busy'
  const wallC = { tired: 0x6c7392, busy: 0x9aa4c8, relaxed: 0xdfe5f8 }[kind]

  // ----- shell
  const wallBoost = { tired: 1, busy: 1.4, relaxed: 2.0 }[kind], wallMat = r => { const m = pbr('grey_plaster', r[0], r[1], wallC); if (!m.userData.b) { m.userData.b = 1; m.color.multiplyScalar(wallBoost) } return m }, floorMat = pbr('old_wood_floor', 3, 2.4, tidy ? 0x8f8478 : 0xa89a96)
  const plane = (w, h, mat, x, y, z, ry, rx = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; g.add(p); return p }
  plane(W, D, floorMat, 0, 0.01, -D / 2, 0, -Math.PI / 2)
  plane(W, D, M(0xe8ecf8, 0.95), 0, H - 0.01, -D / 2, 0, Math.PI / 2)
  plane(W, H, wallMat([W / 2.2, H / 2.2]), 0, H / 2, -D + 0.02, 0)
  plane(D, H, wallMat([D / 2.2, H / 2.2]), -W / 2 + 0.02, H / 2, -D / 2, Math.PI / 2)
  plane(D, H, wallMat([D / 2.2, H / 2.2]), W / 2 - 0.02, H / 2, -D / 2, -Math.PI / 2)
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
  const swivel = -Math.PI / 2 + { tired: 0, busy: 0.55, relaxed: 1.0 }[kind], px = -W / 2 + 1.3, person = makePerson(kind, models.person); person.root.position.set(px, 0, dz); person.root.rotation.y = swivel; g.add(person.root)
  const chair = new THREE.Group(); chair.position.set(px, 0, dz); chair.rotation.y = swivel; g.add(chair)
  const cm = M(0x1b2040, 0.7); box(0.5, 0.07, 0.5, cm, 0, 0.47, 0, chair); box(0.46, 0.55, 0.07, cm, 0, 0.78, -0.26, chair).rotation.x = kind === 'relaxed' ? -0.35 : -0.1
  cyl(0.03, 0.3, M(0x9aa3c6, 0.3, 0.8), 0, 0.28, 0, chair)
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, l = box(0.32, 0.03, 0.04, M(0x9aa3c6, 0.3, 0.8), Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16, chair); l.rotation.y = -a }

  // ----- dressing: what is in the room, and how looked-after it is
  const rr = (() => { let s = kind.length * 977; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  const BOOK = ['#2a3a8c', '#e8ecf8', '#12132b', '#3a5bff', '#8c98c8', '#5a6aa8', '#c9d1ea']
  const books = (x, y, z, n, ry = 0, h = 0.26, tilt = false) => {   // a run of books standing on a shelf
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp); let cx = 0
    for (let i = 0; i < n; i++) { const w = 0.03 + rr() * 0.03, hh = h * (0.75 + rr() * 0.3); const b = box(w, hh, 0.19, M(BOOK[Math.floor(rr() * BOOK.length)], 0.8), cx + w / 2, hh / 2, 0, grp); if (tilt && i === n - 1) { b.rotation.z = -0.25; b.position.x += 0.04 } cx += w + 0.002 }
    return grp
  }
  const art = seed => { const c = document.createElement('canvas'); c.width = 256; c.height = 340; const k = c.getContext('2d'), r = (() => { let s = seed * 7919; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
    k.fillStyle = ['#e9edf9', '#12132b', '#3a5bff', '#cfd7f2'][seed % 4]; k.fillRect(0, 0, 256, 340)
    for (let i = 0; i < 5; i++) { k.globalAlpha = 0.55; k.fillStyle = ['#3a5bff', '#12132b', '#ffffff', '#8aa0ff'][Math.floor(r() * 4)]; k.beginPath(); if (i % 2) k.arc(40 + r() * 180, 60 + r() * 220, 30 + r() * 70, 0, 7); else k.rect(20 + r() * 120, 30 + r() * 220, 40 + r() * 120, 30 + r() * 140); k.fill() }
    k.globalAlpha = 1; k.fillStyle = seed % 4 === 1 ? '#fff' : '#12132b'; k.fillRect(24, 296, 120, 6); k.fillRect(24, 308, 70, 4)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  const poster = (x, y, z, ry, w, seed) => {   // framed print, flat on a wall
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp)
    box(w + 0.05, w * 1.33 + 0.05, 0.025, M(tidy ? 0xf1f3fb : 0x1a1f3a, 0.5), 0, 0, 0, grp)
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.33), new THREE.MeshStandardMaterial({ map: art(seed), roughness: 0.6 })); p.position.z = 0.014; grp.add(p)
  }
  const curtains = col => { [-1, 1].forEach(s => { const geo = new THREE.PlaneGeometry(0.75, 2.9, 24, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.04)
    geo.computeVertexNormals(); const c = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 1, side: THREE.DoubleSide })); c.position.set(s * (WIN.w / 2 + 0.5), 1.6, -0.12); c.castShadow = true; g.add(c) })
    cyl(0.015, WIN.w + 1.9, M(0x9aa3c6, 0.4, 0.8), 0, 3.05, -0.1, g).rotation.z = Math.PI / 2 }
  const floorLamp = (x, z) => { cyl(0.012, 1.5, M(0x1a1f3a, 0.4, 0.7), x, 0.75, z, g); cyl(0.13, 0.02, M(0x1a1f3a, 0.4, 0.7), x, 0.01, z, g); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xf4efe6, emissive: 0xffe6bf, emissiveIntensity: 0.7, side: THREE.DoubleSide })); sh.position.set(x, 1.6, z); g.add(sh) }
  const stack = (x, z, n, ry = 0) => { for (let i = 0; i < n; i++) { const b = box(0.5 - i * 0.03, 0.28, 0.4, M(0xb79d78, 0.9), x, 0.14 + i * 0.28, z, g); b.rotation.y = ry + i * 0.2 } }
  const cloth = (x, z, c, ry) => { const b = box(0.5, 0.05, 0.35, M(c, 1), x, 0.03, z, g); b.rotation.y = ry; b.scale.y = 1 + rr() }
  const cables = (x, z) => { const pts = [new THREE.Vector3(x, 0.01, z), new THREE.Vector3(x + 0.4, 0.015, z + 0.3), new THREE.Vector3(x + 0.9, 0.01, z - 0.1), new THREE.Vector3(x + 1.4, 0.02, z + 0.4)]
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 6), M(0x0d1020, 0.6)); g.add(t) }
  curtains(tidy ? 0xc9d3f5 : mid ? 0x6a7ab8 : 0x2c3354)
  const rug = (r, c1, c2, x = -0.2, z = -2.6) => { const a = cyl(r, 0.015, M(c1, 1), x, 0.01, z, g, 48); a.scale.z = 0.7; const b = cyl(r * 0.65, 0.017, M(c2, 1), x, 0.012, z, g, 48); b.scale.z = 0.7 }
  const wallBack = -D + 0.03

  if (kind === 'tired') {
    // 2:47 a.m.: dim, cluttered, nothing put away
    rug(1.2, 0x2b3050, 0x3a4170, -0.2, -2.3)
    ;[[0.18, -3.9], [-0.25, -3.7], [0.4, -3.5], [0.55, -3.95]].forEach(([dx, z], i) => mug(-W / 2 + 0.8 + dx * 0.4, z + 0.45, i % 2 ? 0xcfd5ea : 0x8a93b8))
    for (let i = 0; i < 6; i++) cyl(0.03, 0.12, M(i % 2 ? 0x3a5bff : 0xdfe5f8, 0.3, 0.5), -W / 2 + 0.55 + i * 0.07, 0.82, dz - 0.85 + (i % 2) * 0.06, g)
    const pm = M(0xf1f3fb, 0.95); for (let i = 0; i < 26; i++) { const p = box(0.21, 0.004, 0.3, pm, -1.8 + ((i * 53) % 29) / 29 * 4.4, 0.01 + (i % 4) * 0.004, -0.8 - ((i * 37) % 31) / 31 * 4.4, g); p.rotation.y = i * 1.3 }
    use('stationery_supplies', 0.35, -W / 2 + 0.7, 0.76, dz + 0.55, 0.4); use('office_notepads', 0.22, -W / 2 + 0.75, 0.77, dz - 0.35, 0.3); use('binder_notebook', 0.3, -W / 2 + 0.95, 0.77, dz + 0.1, 1.2)
    use('classic_laptop', 0.34, -W / 2 + 1.0, 0.76, dz - 0.5, Math.PI / 2 - 0.4)
    use('alarm_clock_01', 0.16, -W / 2 + 0.6, 0.76, dz + 0.9, Math.PI / 2); use('wall_clock', 0.45, -W / 2 + 0.03, 2.3, -1.6, Math.PI / 2)
    // bed: unmade, heaped with clothes
    box(1.6, 0.3, 2.1, M(0x30375a, 0.6), 2.85, 0.15, -4.95, g); box(1.5, 0.18, 2.0, M(0xcdd3e8, 0.95), 2.85, 0.4, -4.95, g)
    box(1.55, 0.14, 1.3, M(0x4a5073, 0.95), 2.8, 0.54, -4.55, g).rotation.set(0.07, 0.12, 0.05); box(0.6, 0.14, 0.4, M(0xe9edf8, 0.95), 2.85, 0.58, -5.8, g); box(0.55, 0.2, 0.7, M(0x353c60, 0.95), 2.2, 0.6, -5.3, g).rotation.y = 0.5
    cloth(2.7, -4.4, 0x1f2542, 0.3); cloth(3.0, -4.9, 0x5a6aa8, -0.5); cloth(1.4, -3.6, 0x3a4170, 0.8); cloth(0.6, -1.5, 0x232a4a, 1.2); cloth(-0.8, -2.2, 0xcdd3e8, 0.1)
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('wooden_bookshelf_worn', 1.9, -2.55, 0, -D + 0.3, 0)
    books(-3.0, 1.18, wallBack - 0.05, 9, 0, 0.26, true); books(-2.9, 0.78, wallBack - 0.05, 7, 0); books(-2.95, 0.4, wallBack - 0.05, 8, 0, 0.24, true)
    use('boombox', 0.4, -2.3, 1.55, -D + 0.3, 0.2); use('rubber_duck_toy', 0.12, -1.9, 1.88, -D + 0.3, 0.5)
    use('Ukulele_01', 0.8, 3.1, 0, -3.1, 0.2); use('wicker_basket_01', 0.55, 1.4, 0, -1.2, 0.3); stack(1.6, -2.7, 3, 0.4); stack(-1.3, -5.5, 2, 1)
    use('hanging_picture_frame_01', 0.7, 1.9, 2.0, wallBack, 0); poster(3.7, 1.9, -2.2, -Math.PI / 2, 0.5, 1); poster(3.7, 1.8, -3.4, -Math.PI / 2, 0.4, 5)
    cables(-2.4, -1.5); cables(1.0, -5.1)
    for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.085), M(i % 3 ? 0xe6ecff : 0x8aa3ff, 0.9)); p.position.set(-W / 2 + 0.025, 1.15 + (i % 4) * 0.1, dz - 0.5 + (i % 7) * 0.12 - 0.15); p.rotation.set(0, Math.PI / 2, (i - 7) * 0.12); g.add(p) }   // sticky notes round the monitor
    box(0.7, 0.45, 0.5, M(0x2a3050, 0.9), 1.3, 0.22, -1.4, g).rotation.y = 0.4; cyl(0.2, 0.4, M(0x4a5073, 0.8), 3.2, 0.2, -0.5, g)   // laundry, bin
    floorLamp(1.9, -0.7)
  } else if (kind === 'busy') {
    // mid-afternoon: more gear, more order, still a lot going on
    rug(1.4, 0x39477f, 0x5568b8, -0.4, -2.4)
    mug(-W / 2 + 0.85, dz + 0.55); mug(-W / 2 + 0.55, dz - 0.7, 0xcfd5ea); use('stationery_supplies', 0.3, -W / 2 + 0.7, 0.76, dz + 0.9, 0.2); use('office_notepads', 0.2, -W / 2 + 0.8, 0.77, dz - 0.3, 0.3)
    use('rubber_duck_toy', 0.12, -W / 2 + 0.6, 0.76, dz + 0.55, 1.2); use('classic_laptop', 0.34, -W / 2 + 1.0, 0.76, dz - 0.95, Math.PI / 2 - 0.2)
    box(1.6, 0.3, 2.1, M(0x30375a, 0.6), 2.85, 0.15, -4.95, g); box(1.5, 0.18, 2.0, M(0xe3e8f7, 0.95), 2.85, 0.4, -4.95, g)
    box(1.5, 0.1, 1.15, M(0x586bbd, 0.95), 2.85, 0.53, -4.55, g); box(0.6, 0.14, 0.4, M(0xf1f3fb, 0.95), 2.85, 0.58, -5.8, g); box(0.5, 0.16, 0.5, M(0x8c98c8, 0.95), 2.2, 0.6, -5.5, g).rotation.y = 0.4
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('wooden_bookshelf_worn', 1.9, -2.55, 0, -D + 0.3, 0)
    books(-3.0, 1.18, wallBack - 0.05, 10, 0); books(-2.9, 0.78, wallBack - 0.05, 9, 0); books(-2.95, 0.4, wallBack - 0.05, 8, 0); use('book_encyclopedia_set_01', 0.5, -2.2, 1.6, -D + 0.3, 0); use('ceramic_vase_02', 0.3, -3.1, 1.6, -D + 0.3, 0)
    use('sofa_03', 1.9, W / 2 - 0.6, 0, -1.7, -Math.PI / 2); use('throw_pillows_01', 0.5, W / 2 - 0.6, 0.45, -1.9, 0.3); use('side_table_01', 0.5, W / 2 - 0.45, 0, -3.1, 0); use('jug_01', 0.2, W / 2 - 0.45, 0.5, -3.1, 0)
    use('Television_01', 0.7, 0.9, 0.62, -D + 0.4, 0); use('drawer_cabinet', 1.2, 1.1, 0, -D + 0.35, 0)
    use('potted_plant_02', 1.0, 3.0, 0, -0.5, 0); use('calathea_orbifolia_01', 0.9, -3.0, 0, -1.0, 0.4); use('potted_plant_04', 0.5, -W / 2 + 0.6, 0.76, dz - 1.1, 0)
    use('mid_century_lounge_chair', 0.9, 1.9, 0, -0.9, -2.3); use('Ukulele_01', 0.8, 3.1, 0, -3.1, 0.2)
    use('standing_chalkboard_01', 1.3, -1.2, 0, -0.8, 0.6); use('wall_clock', 0.45, -W / 2 + 0.03, 2.3, -1.6, Math.PI / 2)
    use('hanging_picture_frame_01', 0.7, 1.9, 2.0, wallBack, 0); poster(3.7, 1.9, -2.2, -Math.PI / 2, 0.5, 2); poster(3.7, 1.8, -3.4, -Math.PI / 2, 0.4, 6); poster(-1.5, 1.9, wallBack, 0, 0.45, 7)
    floorLamp(3.2, -0.6); cables(-2.0, -1.4); cyl(0.2, 0.4, M(0x4a5073, 0.8), 3.2, 0.2, -4.4, g); stack(-3.2, -5.4, 2)
  } else {
    // morning: everything has a place, there is warmth, plants and art, and the assistant is on
    rug(1.6, 0x9aa8d8, 0x5a6fd0, -0.5, -2.5)
    mug(-W / 2 + 0.9, dz + 0.55); use('rubber_duck_toy', 0.12, -W / 2 + 0.6, 0.76, dz + 0.55, 1.2); use('stationery_supplies', 0.25, -W / 2 + 0.7, 0.76, dz - 0.9, 0.2); use('potted_plant_04', 0.35, -W / 2 + 0.5, 0.76, dz - 1.1, 0)
    use('standing_picture_frame_01', 0.22, -W / 2 + 0.55, 0.76, dz + 0.95, 1.2)
    box(1.6, 0.3, 2.1, M(0xd5dbee, 0.6), 2.85, 0.15, -4.95, g); box(1.5, 0.18, 2.0, M(0xffffff, 0.95), 2.85, 0.4, -4.95, g)
    box(1.5, 0.1, 1.15, M(0x3a5bff, 0.95), 2.85, 0.53, -4.55, g); box(0.6, 0.14, 0.4, M(0xf7f9ff, 0.95), 2.85, 0.58, -5.8, g); box(0.5, 0.16, 0.5, M(0xc9d3f5, 0.95), 2.2, 0.6, -5.5, g).rotation.y = 0.4
    use('modern_wooden_cabinet', 1.9, 0.4, 0, -D + 0.45, 0); use('wooden_bookshelf_worn', 1.9, -2.55, 0, -D + 0.3, 0)
    books(-3.0, 1.18, wallBack - 0.05, 10, 0); books(-2.9, 0.78, wallBack - 0.05, 9, 0); books(-2.95, 0.4, wallBack - 0.05, 8, 0)
    use('ceramic_vase_04', 0.3, -2.0, 1.6, -D + 0.3, 0); use('ceramic_vase_02', 0.3, -3.1, 1.6, -D + 0.3, 0); use('concrete_cat_statue', 0.25, -2.5, 1.55, -D + 0.3, 0.3); use('vintage_video_camera', 0.25, -1.9, 1.2, -D + 0.3, 0.6)
    use('sofa_03', 1.9, W / 2 - 0.6, 0, -1.7, -Math.PI / 2); use('throw_pillows_01', 0.5, W / 2 - 0.6, 0.45, -1.9, 0.3); use('side_table_01', 0.5, W / 2 - 0.45, 0, -3.1, 0); use('chess_set', 0.35, W / 2 - 0.45, 0.5, -3.1, 0.3)
    use('Television_01', 0.8, 0.9, 0.62, -D + 0.4, 0); use('drawer_cabinet', 1.2, 1.1, 0, -D + 0.35, 0); use('gaming_console', 0.32, 0.5, 0.0, -D + 0.3, 0); use('boombox', 0.35, 1.8, 0.62, -D + 0.4, 0.1)
    use('pachira_aquatica_01', 1.7, 3.0, 0, -0.5, 0); use('calathea_orbifolia_01', 1.0, -3.0, 0, -1.0, 0.4); use('potted_plant_02', 0.8, 2.9, 0.5, -3.2, 0.1); use('planter_box_01', 0.7, -3.1, 0, -D + 0.5, 0.2)
    use('mid_century_lounge_chair', 0.9, 1.9, 0, -0.9, -2.3); use('wicker_basket_01', 0.5, 2.4, 0, -2.4, 0.4); use('Ukulele_01', 0.8, 3.1, 0, -3.1, 0.2)
    use('ornate_mirror_01', 1.1, -W / 2 + 0.03, 1.5, -1.0, Math.PI / 2); use('hanging_picture_frame_01', 0.7, 1.4, 2.0, wallBack, 0); use('fancy_picture_frame_01', 0.5, 2.3, 1.8, wallBack, 0); use('wall_clock', 0.45, -W / 2 + 0.03, 2.4, -2.1, Math.PI / 2)
    poster(3.7, 1.9, -2.2, -Math.PI / 2, 0.5, 3); poster(3.7, 1.8, -3.4, -Math.PI / 2, 0.4, 4); poster(-2.2, 2.2, wallBack, 0, 0.4, 8); poster(-1.6, 2.2, wallBack, 0, 0.4, 9)
    floorLamp(3.2, -0.6)
    const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c2').multiplyScalar(1.6), toneMapped: false })
    for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), bulb); s.position.set(-3.4 + i * 0.4, 2.95 - Math.abs(Math.sin(i * 1.2)) * 0.12, -D + 0.08); g.add(s) }
    // the brand: two glass circles floating over the desk, the assistant itself
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xcfdcff, roughness: 0.05, transparent: true, opacity: 0.4, side: THREE.DoubleSide, emissive: 0x3a5bff, emissiveIntensity: 0.15 })
    const orbs = new THREE.Group(); orbs.position.set(-W / 2 + 1.1, 1.8, dz); g.add(orbs)
    ;[-0.11, 0.11].forEach(o => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), gm); c.position.z = o; c.rotation.y = Math.PI / 2; orbs.add(c); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.004, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bcd0ff').multiplyScalar(1.6), toneMapped: false })); rim.rotation.y = Math.PI / 2; rim.position.z = o; orbs.add(rim) })
    live.push({ paint: t => { orbs.position.y = 1.8 + Math.sin(t * 1.3) * 0.05; orbs.rotation.x = Math.sin(t * 0.7) * 0.15 } })
  }

  const rot = new THREE.Vector3()
  return { group: g, person, update(time, active) { person.update(time); if (active) live.forEach(s => s.paint(time)) }, spot, glow, rot }
}
