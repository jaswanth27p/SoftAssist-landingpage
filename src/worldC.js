// World C, "The Blueprint": pale drafting paper, ink lines; the camera rides a pipeline while signals light up its nodes.
import * as THREE from 'three'
import { ss, lerp, clamp, rng, ray, v2, AMBER } from './util.js'

export function createWorldC() {
  const paper = new THREE.Color('#eef1f6'), ink = new THREE.Color('#1b2340'), blue = new THREE.Color('#3a5bff'), white = new THREE.Color('#ffffff')
  const scene = new THREE.Scene(); scene.background = paper; scene.fog = new THREE.Fog(paper, 14, 55)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
  const R = rng(23)
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => new THREE.Vector3(Math.sin(k*0.9)*6, Math.cos(k*1.3)*1.8, 4 - k*7)))
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.05, 6), new THREE.MeshBasicMaterial({ color: ink })))

  const inkLine = new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.9 })
  const shapes = [new THREE.BoxGeometry(1.7, 1, 1), new THREE.OctahedronGeometry(0.9), new THREE.CylinderGeometry(0.65, 0.65, 1, 20)]
  const K = 14
  const nodes = Array.from({ length: K }, (_, k) => {
    const u = (k + 0.5) / K, geo = shapes[k % 3], g = new THREE.Group()
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: white, polygonOffset: true, polygonOffsetFactor: 1 }))
    g.add(fill, new THREE.LineSegments(new THREE.EdgesGeometry(geo), inkLine))
    g.position.copy(curve.getPointAt(u)); g.rotation.y = R()*0.6; g.userData.s = 0.8; scene.add(g)
    // two satellite nodes hanging off each main node, joined by a thin line
    const sats = [0, 1].map(() => {
      const sg = new THREE.Group(), sgeo = shapes[Math.floor(R()*3)], off = new THREE.Vector3((R()-.5)*7, (R()-.3)*3.5, (R()-.5)*4)
      sg.add(new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ color: white, polygonOffset: true, polygonOffsetFactor: 1 })), new THREE.LineSegments(new THREE.EdgesGeometry(sgeo), inkLine))
      sg.position.copy(g.position).add(off); sg.userData.base = 0.45 + R()*0.35
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([g.position, sg.position]), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.35 }))
      scene.add(sg, ln); return { g: sg, fill: sg.children[0], parent: k }
    })
    return { g, fill, u, sats, hov: 0 }
  })
  // drafting grid
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI/2), new THREE.ShaderMaterial({
    transparent: true, uniforms: { uInk: { value: ink }, uFog: { value: paper } },
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: 'uniform vec3 uInk; varying vec3 vP; void main(){ vec2 a=abs(fract(vP.xz+.5)-.5), b=abs(fract(vP.xz/5.+.5)-.5)*5.; float l=1.-smoothstep(0.,.03,min(a.x,a.y)); float M=1.-smoothstep(0.,.05,min(b.x,b.y)); float d=length(vP-cameraPosition); gl_FragColor=vec4(uInk,(l*.1+M*.25)*(1.-smoothstep(10.,45.,d))); }' }))
  grid.position.y = -3.5; scene.add(grid)
  // signals
  const sigs = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: AMBER })); scene.add(m); return m })
  const pulses = [], pool = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: AMBER })); m.visible = false; scene.add(m); return m })
  // floating ink specks
  const dg = new THREE.BufferGeometry(), dp = new Float32Array(1800)
  for (let i = 0; i < 1800; i += 3) { dp[i] = (R()-.5)*30; dp[i+1] = (R()-.5)*12; dp[i+2] = 6 - R()*90 }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3))
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.06, color: ink, transparent: true, opacity: 0.5 })))

  const tmp = new THREE.Vector3(), la = new THREE.Vector3()
  return {
    scene, camera, bloom: 0.03, thresh: 0.9, theme: 'light', hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix() },
    update(T, time, vel, mouse) {
      const dt = mouse.dt
      // interaction: hover highlights a node, click fires a signal from it down the pipeline
      let over = null
      if (mouse.active) {
        ray.setFromCamera(v2.set(mouse.nx, mouse.ny), camera)
        const all = nodes.flatMap(n => [n.fill, ...n.sats.map(s => s.fill)]), h = ray.intersectObjects(all, false)[0]
        if (h) over = nodes.find(n => n.fill === h.object || n.sats.some(s => s.fill === h.object))
      }
      this.hot = !!over
      if (mouse.click && over && pulses.length < 6) pulses.push({ u: over.u, m: pool.find(p => !p.visible) })
      pulses.forEach(p => { p.u += dt*0.1; p.m.visible = p.u < 0.98; p.m.scale.setScalar(1 + 0.3*Math.sin(time*12)); if (p.m.visible) curve.getPointAt(p.u, p.m.position) })
      for (let i = pulses.length - 1; i >= 0; i--) if (!pulses[i].m.visible) pulses.splice(i, 1)
      const f = clamp((T - 9.8) / 3.1), u = 0.02 + 0.88*f
      curve.getPointAt(u, tmp); camera.position.copy(tmp).add(la.set(3.2 + Math.sin(time*0.3)*0.6 + mouse.x*1.2, 1.4 - mouse.y, 3.5))
      camera.lookAt(curve.getPointAt(Math.min(u + 0.04, 1)))
      camera.fov = 50 + vel*16; camera.updateProjectionMatrix()
      const su = sigs.map((s, i) => { const x = (time*0.06 + i/8) % 1; curve.getPointAt(x, s.position); return x })
      nodes.forEach(n => {
        const dc = n.g.position.distanceTo(camera.position), s = (1 - ss(16, 34, dc))*ss(3, 7, dc)     // nodes assemble as the camera nears
        n.hov += ((n === over ? 1 : 0) - n.hov)*Math.min(1, dt*10)
        n.g.scale.setScalar(Math.max(1e-4, s*0.8*(1 + 0.18*n.hov)))
        n.sats.forEach(x => { x.g.scale.setScalar(Math.max(1e-4, s*x.g.userData.base*(1 + 0.18*n.hov))); x.fill.material.color.lerp(n.hov > 0.5 ? blue : white, 0.2) })
        const act = su.some(x => Math.abs(x - n.u) < 0.018) || pulses.some(p => Math.abs(p.u - n.u) < 0.02) ? 1 : 0
        n.fill.material.color.lerp(act ? AMBER : n.hov > 0.5 ? blue : white, 0.18)
      })
    },
  }
}
