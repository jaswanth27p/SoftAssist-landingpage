// A real rigged person (Ready Player Me sample from the three.js examples) posed at a desk. Bones are aimed in world space, so
// a pose is just "where does each limb point", and posture, expression and clothes change from one room to the next.
import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export const MOODS = {
  //         spine lean, neck, head tilt, smile, mouth, pale, hoodie,    arms,    speed
  tired:   { lean: 0.5,  neck: 0.55, tilt: 0.12, smile: 0,   open: 0.18, pale: 1,   top: '#3a3f58', arms: 'type',   speed: 0.5, gaze: -0.5 },
  busy:    { lean: 0.22, neck: 0.1,  tilt: 0.0,  smile: 0,   open: 0.0,  pale: 0.5, top: '#4a5fb8', arms: 'temple', speed: 1.4, gaze: -0.1 },
  relaxed: { lean: -0.2, neck: -0.05, tilt: 0.0, smile: 0.9, open: 0.1,  pale: 0,   top: '#3a5bff', arms: 'behind', speed: 0.3, gaze: 0.0 },
}
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize()

export function makePerson(kind, src) {
  const mood = MOODS[kind], root = new THREE.Group(), model = clone(src); root.add(model); model.scale.setScalar(0.93)
  const bone = {}; model.traverse(o => { if (o.isBone) bone[o.name] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false } })
  const morphs = []; model.traverse(o => { if (o.isMesh && o.morphTargetDictionary) morphs.push(o) })
  const tint = (name, col, mix = 1) => model.traverse(o => { if (o.isMesh && o.material && o.material.name === name) { o.material = o.material.clone(); o.material.color.set(col); o.material.roughness = Math.max(o.material.roughness, 0.8) } })
  tint('Wolf3D_Outfit_Top', mood.top); tint('Wolf3D_Outfit_Bottom', kind === 'relaxed' ? '#2a3050' : '#171b33'); tint('Wolf3D_Outfit_Footwear', kind === 'relaxed' ? '#e9ecf7' : '#20243d')
  model.traverse(o => { if (o.isMesh && o.material.name === 'Wolf3D_Headwear') o.visible = kind === 'busy' })
  model.traverse(o => { if (o.isMesh && (o.material.name === 'Wolf3D_Skin' || o.material.name === 'Wolf3D_Body')) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color('#9a9aa8'), mood.pale * 0.38); o.material.roughness = 0.65 } })

  const wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), rm = new THREE.Matrix4()
  // rotate `from` so the line from it to `to` points along `dir` (given in the person's own space)
  function aim(from, to, dir) {
    if (!from || !to) return
    from.updateWorldMatrix(true, false); to.updateWorldMatrix(true, false)
    from.getWorldPosition(a); to.getWorldPosition(b); b.sub(a).normalize()
    const dw = dir.clone().transformDirection(root.matrixWorld)
    q.setFromUnitVectors(b, dw)
    from.getWorldQuaternion(wq); from.parent.getWorldQuaternion(pq)
    from.quaternion.copy(pq.invert().multiply(q).multiply(wq))
    from.updateWorldMatrix(false, true)
  }
  const B = n => bone[n]
  function pose(t) {
    const m = mood, sp = m.speed, br = Math.sin(t * 1.5 * sp) * 0.02
    root.updateMatrixWorld(true)
    // legs: seated, thighs forward, shins down, feet flat
    ;[1, -1].forEach(s => {
      const L = s > 0 ? 'Left' : 'Right'
      aim(B(L + 'UpLeg'), B(L + 'Leg'), V(s * 0.1, 0.0, 1)); aim(B(L + 'Leg'), B(L + 'Foot'), V(0, -1, 0.12)); aim(B(L + 'Foot'), B(L + 'ToeBase'), V(0, -0.15, 1))
    })
    // spine curve: lean the whole chain, slumping more in the upper part
    const lean = m.lean + br + (kind === 'tired' ? Math.sin(t * 0.5) * 0.04 : 0)
    aim(B('Spine'), B('Spine1'), V(0, Math.cos(lean * 0.6), Math.sin(lean * 0.6)))
    aim(B('Spine1'), B('Spine2'), V(0, Math.cos(lean * 0.9), Math.sin(lean * 0.9)))
    aim(B('Spine2'), B('Neck'), V(0, Math.cos(lean), Math.sin(lean)))
    const neck = m.neck + (kind === 'tired' ? Math.sin(t * 0.5 + 1.2) * 0.07 : Math.sin(t * 0.8) * 0.02)
    aim(B('Neck'), B('Head'), V(0, Math.cos(lean * 0.5 + neck * 0.3), Math.sin(lean * 0.5 + neck * 0.3)))
    aim(B('Head'), B('HeadTop_End'), V(m.tilt * 1.2, Math.cos(neck * 0.7), Math.sin(neck * 0.7)))
    // arms
    ;[1, -1].forEach(s => {
      const L = s > 0 ? 'Left' : 'Right', k = Math.sin(t * 7 * sp + s) * 0.05
      let up, fo
      if (m.arms === 'type') { up = V(s * 0.22, -0.9, 0.3); fo = V(s * 0.0, -0.25 + k * 0.4, 1) }
      else if (m.arms === 'temple') {
        if (s > 0) { up = V(s * 0.9, -0.3, 0.25); fo = V(-s * 0.55, 0.85, 0.25) }   // elbow out, hand to the temple
        else { up = V(s * 0.2, -0.9, 0.3); fo = V(0, -0.25 + Math.sin(t * 9) * 0.1, 1) }   // other hand keeps typing
      } else { up = V(s * 0.85, 0.45, -0.1); fo = V(-s * 0.6, 0.3, -0.75) }   // hands behind the head
      aim(B(L + 'Arm'), B(L + 'ForeArm'), up); aim(B(L + 'ForeArm'), B(L + 'Hand'), fo)
    })
    // face: the sample rig has a smile and a jaw, nothing more
    const smile = m.smile + Math.sin(t * 0.6) * 0.03, open = m.open + (kind === 'tired' ? (Math.sin(t * 0.4) > 0.9 ? 0.5 : 0) : 0)
    morphs.forEach(o => { const d = o.morphTargetDictionary; if ('mouthSmile' in d) o.morphTargetInfluences[d.mouthSmile] = smile; if ('mouthOpen' in d) o.morphTargetInfluences[d.mouthOpen] = open })
  }
  // sit the hips on the seat: lower the model so the hips bone is 0.55 above the floor
  root.updateMatrixWorld(true); B('Hips').getWorldPosition(a); model.position.y -= a.y - 0.56; model.position.z -= 0.03
  pose(0)
  root.userData.pose = pose
  return { root, update: pose }
}
