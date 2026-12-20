// One night city and one camera. It falls from the sky onto a busy street, then goes through three windows: three rooms, three versions of the same person's day.
import * as THREE from 'three'
import { ss, lerp } from './util.js'
import { buildCity, bldgMat, P, FACADE } from './city.js'
import { buildRoom, loadModels, RW, RD, RH } from './room.js'

// rooms: [side (-1 left of the road, +1 right), z along the road, mood]
const ROOMS = [[-1, 0, 'tired'], [1, -64, 'busy'], [-1, -128, 'relaxed']], FLOOR = 5, TOP = 64

export function createWorld(renderer) {
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.3, 4500)
  const fog = new THREE.FogExp2(0x0b1236, 0.004); scene.fog = fog; scene.background = new THREE.Color(0x0b1236)
  const city = buildCity(ROOMS.map(([s, z]) => [s * P / 2, z]))
  scene.add(city.group)
  const moon = new THREE.DirectionalLight(0x9db4ff, 0.5); moon.position.set(-60, 120, 80)
  scene.add(new THREE.HemisphereLight(0x6f86e8, 0x151a3c, 0.55), moon)
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(city.group.children[0].clone()); scene.environment = pm.fromScene(envScene).texture; scene.environmentIntensity = 0.55

  // one set of room lights, handed from room to room (three lights in total instead of nine, so every shader in the scene stays cheap)
  const spot = new THREE.SpotLight(0xffffff, 0, 16, 1.5, 1, 1.5), fill = new THREE.PointLight(0xffffff, 0, 10, 2), glow = new THREE.PointLight(0xffffff, 0, 4, 2)
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.radius = 4; scene.add(spot, spot.target, fill, glow)
  let lit = -1, litK = 0, shadowWarm = 0
  function lightRoom(i, k) {   // i = room index (or -1), k = 0..1 strength
    const r = rooms[i]; if (i !== lit && r && r.room) { lit = i; const L = r.room.lights, g = r.room.group, v = a => g.localToWorld(new THREE.Vector3(...a))
      spot.position.copy(v(L.spotPos)); spot.target.position.copy(v(L.spotTarget)); fill.position.copy(v(L.fillPos)); glow.position.copy(v(L.glowPos)); spot.color.set(L.spotCol); fill.color.set(L.fillCol); glow.color.set(L.glowCol); spot.userData.base = [L.spotI, L.fillI, L.glowI] }
    const b = spot.userData.base || [0, 0, 0]; spot.intensity = b[0] * k; fill.intensity = b[1] * k; glow.intensity = b[2] * k; litK = k
  }
  // each hero building: solid mass around the room band, the room itself on the street side
  const bm = bldgMat('#1a2147'), rooms = []
  ROOMS.forEach(([side, cz, mood]) => {
    const g = new THREE.Group(), fx = side * FACADE, far = side * (FACADE + 34), x0 = Math.min(fx, far), w = 34, top = FLOOR + RH
    const blk = (x, y, z, sx, sy, sz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), bm); b.position.set(x, y + sy / 2, z); g.add(b) }
    const e = 0.08   // the blocks stop short of the room so no two faces share a plane
    blk(x0 + w / 2, 0, cz, w, FLOOR - e, 36); blk(x0 + w / 2, top + e, cz, w, TOP - top - e, 36)
    const hz = RW / 2, side2 = 18 - hz
    blk(x0 + w / 2, FLOOR - e, cz + hz + e + side2 / 2, w, RH + 2 * e, side2 - e); blk(x0 + w / 2, FLOOR - e, cz - hz - e - side2 / 2, w, RH + 2 * e, side2 - e)
    blk(fx + side * (RD + e + (w - RD - e) / 2), FLOOR - e, cz, w - RD - e, RH + 2 * e, RW + 2 * e)
    const store = new THREE.Mesh(new THREE.PlaneGeometry(34, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.3, 0.9), toneMapped: false })); store.position.set(fx + side * 0.05, 2.2, cz); store.rotation.y = side * Math.PI / 2; g.add(store)
    scene.add(g); rooms.push({ side, cz, mood, origin: new THREE.Vector3(fx, FLOOR, cz), ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, room: null })
  })
  const W = (r, lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), r.ry).add(r.origin)

  // ---- camera path: [T, position, look-at]
  const [A, B, C] = rooms, K = []
  const key = (T, p, l) => K.push([T, p, l])
  const inRoom = (r, T, p, l) => key(T, W(r, ...p), W(r, ...l))
  key(0, new THREE.Vector3(330, 250, 330), new THREE.Vector3(-60, 0, -260))
  key(2.8, new THREE.Vector3(90, 140, 220), new THREE.Vector3(0, 10, -40))
  key(4.2, new THREE.Vector3(0, 40, 105), new THREE.Vector3(-4, 8, 20))
  key(5.4, new THREE.Vector3(1, 8, 62), new THREE.Vector3(-10, 7, 8))
  key(6.4, new THREE.Vector3(-2, 7.4, 18), new THREE.Vector3(-14, 6.8, 2))
  ;[[A, 6.9], [B, 13.2], [C, 19.0]].forEach(([r, t0]) => {
    inRoom(r, t0, [0.4, 1.7, 3.2], [-1.2, 1.4, -1.5])
    inRoom(r, t0 + 0.8, [-1.0, 1.5, -0.7], [-2.6, 1.2, -3.3])
    inRoom(r, t0 + 1.8, [0.6, 1.55, -1.7], [-3.0, 1.15, -3.3])
    inRoom(r, t0 + 2.8, [0.8, 1.75, -2.0], [2.3, 0.7, -5.0])
    inRoom(r, t0 + 3.5, [0.2, 1.7, 0.9], [0.5, 1.5, -3.0])
    inRoom(r, t0 + 4.0, [0.2, 1.75, 3.6], [0, 1.4, 0])
    if (r === A) { key(11.5, new THREE.Vector3(-6, 8, -14), new THREE.Vector3(8, 7, -54)); key(12.3, new THREE.Vector3(2, 7.5, -48), new THREE.Vector3(14, 6.8, -64)) }
    if (r === B) { key(17.8, new THREE.Vector3(6, 8, -90), new THREE.Vector3(-14, 6.8, -128)); key(18.4, new THREE.Vector3(-1, 7.5, -108), new THREE.Vector3(-14, 6.8, -126)) }
  })
  key(23.6, new THREE.Vector3(10, 22, -142), new THREE.Vector3(0, 12, -190))
  key(25.2, new THREE.Vector3(0, 120, -110), new THREE.Vector3(0, 0, -150))
  key(26.8, new THREE.Vector3(0, 230, -40), new THREE.Vector3(0, 0, -120))
  key(28, new THREE.Vector3(0, 26, 40), new THREE.Vector3(0, 18, -200))
  K.sort((a, b) => a[0] - b[0])
  const cP = new THREE.CatmullRomCurve3(K.map(k => k[1]), false, 'centripetal'), cL = new THREE.CatmullRomCurve3(K.map(k => k[2]), false, 'centripetal')
  const dbg = new URLSearchParams(location.search).has('c') ? new URLSearchParams(location.search) : null   // ?room=0&c=x,y,z&l=x,y,z places the camera for checking a view
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3()
  const at = T => { let i = 0; while (i < K.length - 2 && T > K[i + 1][0]) i++; const t = Math.min(1, Math.max(0, (T - K[i][0]) / (K[i + 1][0] - K[i][0]))); return (i + t) / (K.length - 1) }

  const world = {
    scene, camera, bloom: 0.3, thresh: 1.25, theme: 'dark', hot: false, intro: 0,
    resize(a) { camera.aspect = a; camera.fov = a < 1 ? 70 : 52; camera.updateProjectionMatrix() },
    update(T, time, vel, mouse) {
      const u = at(Math.min(T, 28)); cP.getPoint(u, pos); cL.getPoint(u, look)
      if (world.forced >= 0) { const r = rooms[world.forced - 1]; if (!r) { pos.set(330, 250, 330); look.set(-60, 0, -260) } else { pos.copy(W(r, 0.4, 1.7, 2.4)); look.copy(W(r, -1.5, 1.2, -3.3)) } }
      if (dbg) { const n = dbg.get('room'), p = dbg.get('c').split(',').map(Number), l = dbg.get('l').split(',').map(Number); if (n !== null) { pos.copy(W(rooms[+n], ...p)); look.copy(W(rooms[+n], ...l)) } else { pos.set(...p); look.set(...l) } }
      pos.x += mouse.x * 0.35; pos.y -= mouse.y * 0.25
      camera.position.copy(pos); camera.lookAt(look)
      fog.density = lerp(0.0045, 0.00085, ss(20, 220, pos.y))
      city.update(time, mouse.dt, ss(24, 27, T) * 0.9 + ss(0, 2, T) * 0.1, camera.position)
      let best = -1, bd = 26
      rooms.forEach((r, i) => { const d = pos.distanceTo(r.origin); if (d < bd) { bd = d; best = i } })
      rooms.forEach((r, i) => r.room && r.room.update(time, i === best))
      lightRoom(best, best < 0 ? 0 : 1 - ss(14, 26, bd))
      renderer.shadowMap.needsUpdate = best >= 0 || shadowWarm++ < 6   // shadows re-render only in a room; the first frames always draw one so the map exists before anything samples it
    },
  }
  world.progress = 0
  world.ready = loadModels(p => (world.progress = p * 0.7)).then(models => {
    rooms.forEach(r => { r.room = buildRoom(r.mood, models); r.room.group.position.copy(r.origin); r.room.group.rotation.y = r.ry; r.room.group.updateMatrixWorld(true); scene.add(r.room.group) })
    world.progress = 0.78
  })
  // warm-up views: main renders each once behind the loader, so every shader and texture is on the GPU before the visitor scrolls
  world.views = 1 + rooms.length; world.forced = -1
  world.view = i => { world.forced = i }
  return world
}
