// World 2, "The Desk": a clay diorama. Windows drop onto a plinth, a cursor visits each and ticks it done. "It works the way you do."
import * as THREE from 'three'
import { ss, lerp, clamp, rng, ray, v2, AMBER } from './util.js'

function lightCard(kind, R) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 330; const g = c.getContext('2d')
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 330); g.fillStyle = '#eef1f8'; g.fillRect(0, 0, 512, 46)
  ;['#ff6b6b', '#ffd34d', '#5be584'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(26 + i*22, 23, 7, 0, 7); g.fill() })
  for (let r = 0; r < 6; r++) {
    const y = 76 + r*40
    if (kind % 3 === 0) { g.fillStyle = '#c5ccdf'; g.fillRect(28, y, 140 + R()*320, 12) }
    if (kind % 3 === 1) { g.fillStyle = '#3a5bff'; g.fillRect(28, y, 60 + R()*380, 22) }
    if (kind % 3 === 2) for (let k = 0; k < 5; k++) { g.fillStyle = R() > 0.55 ? '#3a5bff' : '#e3e8f4'; g.fillRect(28 + k*92, y, 80, 28) }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

export function createDesk() {
  const bg = new THREE.Color('#e4e8f1'), scene = new THREE.Scene(); scene.background = bg; scene.fog = new THREE.Fog(bg, 22, 60)
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100), R = rng(17)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa6c0, 1.0))
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(7, 11, 6); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 }); key.shadow.bias = -0.0004; key.shadow.radius = 5
  scene.add(key)
  const root = new THREE.Group(); scene.add(root)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI/2), new THREE.MeshStandardMaterial({ color: 0xd3d9e6, roughness: 1 })); floor.position.y = -0.5; floor.receiveShadow = true; scene.add(floor)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 9), new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.8 })); plinth.position.y = -0.25; plinth.receiveShadow = true; plinth.castShadow = true; root.add(plinth)

  const geo = new THREE.BoxGeometry(2.2, 1.45, 0.07), white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), blue = new THREE.MeshStandardMaterial({ color: 0x3a5bff, roughness: 0.5 })
  const tick = new THREE.MeshStandardMaterial({ color: AMBER, roughness: 0.4 })
  const cards = Array.from({ length: 9 }, (_, k) => {
    const m = new THREE.Mesh(geo, [white, white, white, white, new THREE.MeshStandardMaterial({ map: lightCard(k, R), roughness: 0.7 }), white]); m.castShadow = m.receiveShadow = true
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), tick); b.position.set(0.95, 0.55, 0.12); m.add(b); root.add(m)
    const row = Math.floor(k/3), col = k % 3
    return { m, b, target: new THREE.Vector3((col - 1)*2.6 + row*0.5, 0.8, -row*2.4 + 1.2), from: new THREE.Vector3((R()-.5)*12, 7 + R()*7, (R()-.5)*8),
      rot: new THREE.Vector3((R()-.5)*2, (R()-.5)*3, (R()-.5)*1.5), hov: 0, spin: 0, spinT: 0, tog: 1, togT: 1 }
  })
  const cursor = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 4), new THREE.MeshStandardMaterial({ color: 0x1b2340, roughness: 0.5 })); cursor.castShadow = true; root.add(cursor)

  return {
    scene, camera, bloom: 0, thresh: 1, theme: 'light', hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.aspect = aspect },
    update(T, time, vel, mouse) {
      const nr = this.aspect < 0.9, dt = mouse.dt
      // interaction: hover lifts and tilts a window, click flips it over and toggles its tick
      let over = -1
      if (mouse.active) { ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera); const h = ray.intersectObjects(cards.map(c => c.m), false)[0]; if (h) over = cards.findIndex(c => c.m === h.object) }
      this.hot = over >= 0
      if (mouse.click && over >= 0) { cards[over].spinT += Math.PI*2; cards[over].togT = 1 - cards[over].togT }
      root.position.x = nr ? 0 : 3.6
      cards.forEach((c, k) => {
        c.hov += ((k === over ? 1 : 0) - c.hov)*Math.min(1, dt*10); c.spin += (c.spinT - c.spin)*Math.min(1, dt*5); c.tog += (c.togT - c.tog)*Math.min(1, dt*8)
        const a = ss(2.9 + k*0.07, 3.7 + k*0.07, T)
        c.m.position.lerpVectors(c.from, c.target, a*a*(3 - 2*a)); c.m.position.y += Math.sin(a*Math.PI)*0.3 + c.hov*0.5
        c.m.rotation.set(c.rot.x*(1 - a) - 0.12*a - c.hov*0.18, c.rot.y*(1 - a) + c.spin, c.rot.z*(1 - a))
        c.m.scale.setScalar(Math.max(1e-3, ss(2.9 + k*0.07, 3.2 + k*0.07, T)))
        c.b.scale.setScalar(Math.max(1e-3, ss(3.45 + k*0.09, 3.6 + k*0.09, T)*c.tog))
      })
      // the cursor visits each card in turn
      const u = clamp((T - 3.3)/1.1)*8, i = Math.min(8, Math.floor(u)), j = Math.min(8, i + 1), e = ss(0, 1, u - i)
      cursor.position.lerpVectors(cards[i].target, cards[j].target, e).add(new THREE.Vector3(1.0, 0.9 + Math.sin(time*3)*0.05, 0.5))
      cursor.rotation.set(0.3, 0, 0.5); cursor.scale.setScalar(Math.max(1e-3, ss(3.2, 3.4, T)))
      const f = clamp((T - 2.9)/2.5), ang = lerp(-0.5, 0.45, f) + mouse.x*0.3, dist = nr ? 26 : lerp(17, 14, f)
      camera.fov = 30 + vel*6; camera.updateProjectionMatrix()
      camera.position.set(Math.sin(ang)*dist, lerp(6.5, 7.5, f) - mouse.y*1.5, Math.cos(ang)*dist); camera.lookAt(0, 1, -1.2)
    },
  }
}
