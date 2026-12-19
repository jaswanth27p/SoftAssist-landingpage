// World 1, "The Flip Wall": a wall of tiles; one wave flips them all to reveal the brand mark. Hover paints amber flips, click sends a shockwave.
import * as THREE from 'three'
import { ss, lerp, rng, ray, v2, AMBER } from './util.js'

export function createFlip() {
  const bg = new THREE.Color('#0c0d24'), scene = new THREE.Scene(); scene.background = bg
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100), R = rng(3)
  scene.add(new THREE.HemisphereLight(0x8fa0ff, 0x0c0d24, 0.55))
  const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(-6, 7, 9); scene.add(key)
  const rim = new THREE.DirectionalLight(0x3a5bff, 1.6); rim.position.set(8, -3, 5); scene.add(rim)

  const COLS = 60, ROWS = 34, P = 0.5, n = COLS*ROWS
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.46, 0.08), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 }), n)
  inst.frustumCulled = false; scene.add(inst)
  const BL = new THREE.Color('#3a5bff'), WH = new THREE.Color('#ffffff'), DK = new THREE.Color('#0d0e2a')
  const front = [], back = [], tx = new Float32Array(n), ty = new Float32Array(n), jit = [], heat = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i % COLS) - COLS/2, y = Math.floor(i / COLS) - ROWS/2
    const inA = Math.hypot(x - 10, y) < 8.5, inB = Math.hypot(x - 18, y) < 8.5   // two overlapping circles = the logo
    back.push(inA && inB ? WH : inA || inB ? BL : DK)
    front.push(new THREE.Color('#252b5c').offsetHSL(0, 0, (R() - 0.5)*0.04)); tx[i] = x; ty[i] = y; jit.push(R() - 0.5)
  }
  const d = new THREE.Object3D(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), waves = []
  return {
    scene, camera, bloom: 0, thresh: 1, theme: 'dark', intro: 0, hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.aspect = aspect },
    update(T, time, vel, mouse) {
      const dt = mouse.dt, k = Math.exp(-dt*3)
      let px = 1e9, py = 1e9
      if (mouse.active) { ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera); if (ray.ray.intersectPlane(plane, hit)) { px = hit.x/P; py = hit.y/P } }
      this.hot = px < 1e8
      if (mouse.click && this.hot) waves.push({ x: px, y: py, t: 0 })
      for (const w of waves) w.t += dt*9
      while (waves.length && waves[0].t > 9) waves.shift()
      const wave = Math.max(this.intro, ss(0, 1.7, T))*1.3
      for (let i = 0; i < n; i++) {
        let h = heat[i]*k
        const dd = Math.hypot(tx[i] - px, ty[i] - py)
        if (dd < 1.3) h = Math.max(h, 1 - dd/1.3)                                   // hover: tiles near the cursor flip to amber and flip back
        for (const w of waves) { const e = Math.abs(dd0(tx[i] - w.x, ty[i] - w.y) - w.t); if (e < 0.9) h = Math.max(h, (1 - e/0.9)*(1 - w.t/9)) }
        heat[i] = h
        const u = (i % COLS)/COLS + jit[i]*0.1, fp = ss(u*0.9, u*0.9 + 0.22, wave)
        d.position.set(tx[i]*P, ty[i]*P, 0); d.rotation.set(fp*Math.PI + h*Math.PI, 0, 0); d.updateMatrix(); inst.setMatrixAt(i, d.matrix)
        inst.setColorAt(i, h > 0.5 ? AMBER : fp > 0.5 ? back[i] : front[i])
      }
      inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true
      const f = ss(0, 2.0, T), nr = this.aspect < 0.9
      camera.fov = 35 + vel*8; camera.updateProjectionMatrix()
      camera.position.set(lerp(-1, 3, f) + mouse.x*2.5, 0.6 - mouse.y*1.5, lerp(nr ? 26 : 17, nr ? 20 : 11, f)); camera.lookAt(lerp(1, 4.5, f), 0, 0)
    },
  }
}
const dd0 = (a, b) => Math.hypot(a, b)
