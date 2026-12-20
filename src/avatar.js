// A seated person built from joints, so the same body can slump, fidget, lean back and smile. The story is told with posture and face.
import * as THREE from 'three'

const M = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 })
const cap = (r, l, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), mat); m.castShadow = true; return m }
const ball = (r, mat, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat); m.scale.set(sx, sy, sz); m.castShadow = true; return m }

export const MOODS = {
  tired:   { lean: 0.5,  neck: 0.55, eyes: 0.28, brow: 0.5,  smile: -1,   bags: 1,   pale: 1, arms: 'type', speed: 0.5, hoodie: '#2b3150' },
  busy:    { lean: 0.2,  neck: 0.1,  eyes: 0.95, brow: -0.5, smile: -0.1, bags: 0.5, pale: 0.5, arms: 'temple', speed: 1.5, hoodie: '#3b4b94' },
  relaxed: { lean: -0.22, neck: -0.08, eyes: 0.8, brow: 0.2, smile: 1,    bags: 0,   pale: 0, arms: 'behind', speed: 0.3, hoodie: '#3a5bff' },
}

export function makePerson(kind) {
  const mood = MOODS[kind], skinC = new THREE.Color('#d9a27c').lerp(new THREE.Color('#a99aa6'), mood.pale * 0.55)
  const skin = M(skinC, 0.55), hoodie = M(mood.hoodie, 0.9), pants = M('#161a2e', 0.85), shoe = M('#e9ecf7', 0.6), hair = M('#14111c', 0.5)
  const root = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.5; root.add(hips)
  const pelvis = ball(0.17, pants, 1.2, 0.8, 1); hips.add(pelvis)

  const spine = new THREE.Group(); hips.add(spine)
  const torso = cap(0.17, 0.3, hoodie); torso.scale.set(1.15, 1, 0.82); torso.position.y = 0.3; spine.add(torso)
  const neckP = new THREE.Group(); neckP.position.y = 0.62; spine.add(neckP)
  const neck = cap(0.045, 0.06, skin); neck.position.y = 0.03; neckP.add(neck)
  const head = new THREE.Group(); head.position.y = 0.09; neckP.add(head)
  const skull = ball(0.112, skin, 0.95, 1.12, 1.02); skull.position.y = 0.1; head.add(skull)
  const cut = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16, 0, Math.PI * 2, 0, 1.75), hair); cut.scale.set(0.98, 1.14, 1.06); cut.position.set(0, 0.105, -0.012); cut.rotation.x = -0.28; head.add(cut)
  const ear = s => { const e = ball(0.022, skin, 0.5, 1, 1); e.position.set(s * 0.108, 0.095, 0); head.add(e) }; ear(1); ear(-1)

  // face: eyelids close the eyes, brows tilt with worry, the mouth curls, bags show under the eyes
  const eyeW = M('#f4f6ff', 0.3), pupil = M('#0b0c18', 0.3), bagM = new THREE.MeshStandardMaterial({ color: '#4b3d63', roughness: 1, transparent: true, opacity: mood.bags * 0.7 })
  const lids = [], brows = []
  ;[-1, 1].forEach(s => {
    const eye = ball(0.02, eyeW, 1.25, 1, 0.6); eye.position.set(s * 0.045, 0.115, 0.098); head.add(eye)
    const p = ball(0.011, pupil, 1, 1, 0.6); p.position.set(s * 0.045, 0.115, 0.108); head.add(p)
    const lid = ball(0.024, skin, 1.3, 1, 0.75); lid.position.set(s * 0.045, 0.115, 0.1); head.add(lid); lids.push(lid)
    const bag = ball(0.022, bagM, 1.4, 0.5, 0.4); bag.position.set(s * 0.045, 0.09, 0.1); head.add(bag)
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.01), hair); br.position.set(s * 0.047, 0.148, 0.103); br.userData.s = s; head.add(br); brows.push(br)
  })
  const nose = ball(0.014, skin, 1, 1.1, 1.2); nose.position.set(0, 0.09, 0.112); head.add(nose)
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0035, 6, 20, Math.PI), M('#5b2a38', 0.6)); mouth.position.set(0, 0.052, 0.104); head.add(mouth)

  // arms: shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.2, 0.52, 0); spine.add(sh)
    const up = cap(0.05, 0.22, hoodie); up.position.y = -0.17; sh.add(up)
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el)
    const fo = cap(0.042, 0.2, hoodie); fo.position.y = -0.15; el.add(fo)
    const hand = ball(0.047, skin, 1, 1.15, 0.8); hand.position.y = -0.31; el.add(hand)
    return { sh, el, hand, s }
  })
  const legs = [-1, 1].map(s => {
    const th = new THREE.Group(); th.position.set(s * 0.1, 0, 0.02); th.rotation.x = -Math.PI / 2 + 0.05; hips.add(th)
    const t = cap(0.075, 0.28, pants); t.position.y = -0.2; th.add(t)
    const kn = new THREE.Group(); kn.position.y = -0.4; kn.rotation.x = Math.PI / 2 - 0.05; th.add(kn)
    const sn = cap(0.062, 0.3, pants); sn.position.y = -0.22; kn.add(sn)
    const ft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), shoe); ft.position.set(0, -0.44, 0.06); ft.castShadow = true; kn.add(ft)
    return { th, kn }
  })

  // everything the mood sets is a target; update() eases toward it and adds idle life
  const st = { lean: 0, neck: 0, eyes: 1, brow: 0, smile: 0, ax: 0, ay: 0 }
  function pose(t) {
    const m = mood, sp = m.speed, breathe = Math.sin(t * 1.6 * sp + 1) * 0.012
    spine.rotation.x = m.lean + breathe + (kind === 'tired' ? Math.sin(t * 0.5) * 0.05 : 0)
    neckP.rotation.x = m.neck - m.lean * 0.5 + (kind === 'tired' ? Math.sin(t * 0.5 + 1.2) * 0.08 : Math.sin(t * 0.9) * 0.02)
    neckP.rotation.z = kind === 'tired' ? 0.1 : kind === 'busy' ? Math.sin(t * 0.6) * 0.06 : 0
    // blinks; tired eyes barely open, relaxed ones squint into a smile
    const blink = (Math.sin(t * 0.9 * sp + 2) > 0.985 ? 0.15 : 1)
    const open = m.eyes * blink
    lids.forEach(l => { l.scale.y = THREE.MathUtils.lerp(1.15, 0.25, open); l.position.y = 0.115 + (1 - open) * -0.004 + (1 - open) * 0.0; l.scale.z = 0.75 })
    lids.forEach(l => { l.position.y = 0.1285 - open * 0.026 })
    brows.forEach(b => { b.rotation.z = -b.userData.s * m.brow * 0.45; b.position.y = 0.148 + (m.brow < 0 ? -0.004 : 0) })
    mouth.rotation.z = m.smile >= 0 ? Math.PI : 0; mouth.position.y = 0.054 + (m.smile >= 0 ? 0.012 : -0.004)
    mouth.scale.set(1 + Math.abs(m.smile) * 0.2, Math.max(0.15, Math.abs(m.smile) * 0.9 + 0.1), 1)
    arms.forEach(a => {
      const s = a.s
      if (m.arms === 'type') {   // slow, heavy typing
        const k = Math.sin(t * 4 * sp + s * 1.7) * 0.05
        a.sh.rotation.set(-0.95 + k, 0, s * 0.12); a.el.rotation.set(-1.15 + k * 2, 0, 0)
      } else if (m.arms === 'temple') {   // one hand types fast, the other rubs the temple
        if (s > 0) { a.sh.rotation.set(-0.5, 0.3, -0.55); a.el.rotation.set(-2.15 + Math.sin(t * 1.2) * 0.1, 0, 0) }
        else { const k = Math.sin(t * 9) * 0.05; a.sh.rotation.set(-0.95 + k, 0, -0.12); a.el.rotation.set(-1.15 - k * 2, 0, 0) }
      } else {   // hands behind the head, leaning back
        a.sh.rotation.set(0.35, 0, s * 1.9); a.el.rotation.set(0, 0, s * 1.9)
      }
    })
  }
  pose(0)
  return { root, update: pose, head, hips }
}
