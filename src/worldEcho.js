// World 3, "The Echo": a poster of concentric rings in the brand palette that pulse outward like a voice. Hover raises rings, click sends a ripple.
import * as THREE from 'three'
import { ss, lerp, clamp, ray, v2, AMBER } from './util.js'
import { makeMark } from './mark.js'

export function createEcho() {
  const bg = new THREE.Color('#3a5bff'), scene = new THREE.Scene(); scene.background = bg; scene.fog = new THREE.Fog(bg, 18, 50)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x12132b, 1.0))
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(5, 12, 4); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); key.shadow.bias = -0.0005; key.shadow.radius = 4
  scene.add(key)
  const root = new THREE.Group(); scene.add(root)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI/2), new THREE.MeshStandardMaterial({ color: bg, roughness: 1 })); floor.receiveShadow = true; scene.add(floor)
  const N = 12, INK = new THREE.Color('#12132b'), PAPER = new THREE.Color('#f4f6fb'), tmpc = new THREE.Color()   // rings are strictly black and white; hover turns one blue, a click ripple turns them orange
  const rings = Array.from({ length: N }, (_, i) => {
    const outer = 1.3 + i*0.5, inner = outer - 0.4, sh = new THREE.Shape(); sh.absarc(0, 0, outer, 0, Math.PI*2, false)
    const hole = new THREE.Path(); hole.absarc(0, 0, inner, 0, Math.PI*2, true); sh.holes.push(hole)
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 72 }).rotateX(-Math.PI/2), new THREE.MeshStandardMaterial({ color: i % 2 ? PAPER : INK, roughness: 0.55 }))
    m.castShadow = m.receiveShadow = true; root.add(m); return m
  })
  const hov = new Float32Array(N), pulse = new Float32Array(N); let ripple = -1e9
  const mic = makeMark({ color: 0xffffff, opacity: 0.6, radius: 0.95, d: 0.55 }); mic.rotation.x = -1.0; root.add(mic)

  return {
    scene, camera, bloom: 0, thresh: 1, theme: 'blue', hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.aspect = aspect },
    update(T, time, vel, mouse) {
      const nr = this.aspect < 0.9, amp = ss(5.2, 6.3, T), dt = mouse.dt
      root.position.x = nr ? 0 : -6.4
      let over = -1
      if (mouse.active) { ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera); const h = ray.intersectObjects(rings, false)[0]; if (h) over = rings.indexOf(h.object) }
      this.hot = over >= 0
      if (mouse.click && over >= 0) ripple = time
      rings.forEach((m, i) => {
        hov[i] += ((over < 0 ? 0 : Math.max(0, 1 - Math.abs(i - over)*0.5)) - hov[i])*Math.min(1, dt*10)   // hovered ring and its neighbours rise
        pulse[i] = Math.max(0, 1 - Math.abs(i - (time - ripple)*9)*0.45)*Math.max(0, 1 - (time - ripple)/1.6)  // click: a ripple runs outward
        const g = ss(5.0 + i*0.04, 5.7 + i*0.04, T), wave = 0.5 + 0.5*Math.sin(i*0.7 - time*2.2)
        m.material.color.copy(i % 2 ? PAPER : INK).lerp(AMBER, ss(0.35, 0.5, Math.max(hov[i], pulse[i])))   // hover and click ripple = orange (the one accent)   // cyan = voice wave, amber = your action
        m.scale.y = Math.max(1e-3, g*(0.15 + amp*wave*0.8 + hov[i]*0.5 + pulse[i]*0.9))
      })
      mic.position.y = 1.6 + amp*(0.5 + 0.35*Math.sin(time*3.2)); mic.rotation.z = time*0.6
      const f = clamp((T - 5.2)/2.2)
      camera.fov = 32 + vel*6; camera.updateProjectionMatrix()
      camera.position.set(lerp(-1, 4, f) + mouse.x*2, lerp(13, 7.5, f) - mouse.y, lerp(5, 13, f)*(nr ? 1.5 : 1)); camera.lookAt(0, 0.5, 0)
    },
  }
}
