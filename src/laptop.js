// A laptop built from real parts: a milled aluminium body, keys, trackpad, hinge, a lid with the mark on the back and a screen you can animate.
import * as THREE from 'three'

const slab = (w, d, t, r, bev) => {
  const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r
  s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, d / 2, x, d / 2)
  s.lineTo(-x, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -d / 2, -x, -d / 2)
  return new THREE.ExtrudeGeometry(s, { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, bev).rotateX(-Math.PI / 2)
}
export const ALU = new THREE.MeshStandardMaterial({ color: 0xd3d9ec, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 })
const DARK = new THREE.MeshStandardMaterial({ color: 0x0c1024, roughness: 0.55, metalness: 0.2 }), KEY = new THREE.MeshStandardMaterial({ color: 0x161b38, roughness: 0.5, metalness: 0.1 })
const PAD = new THREE.MeshStandardMaterial({ color: 0x9aa5c8, metalness: 0.9, roughness: 0.22 })
const BASE = slab(14, 9.6, 0.55, 0.7, 0.07), LID = slab(14, 9.4, 0.34, 0.7, 0.05)
const keyGeo = new THREE.BoxGeometry(0.76, 0.18, 0.72)

export function makeLaptop(screenTex, open = 1.84) {
  const g = new THREE.Group(), parts = []
  const add = (m, parent = g) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); parts.push(m); return m }
  add(new THREE.Mesh(BASE, ALU))
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(11.9, 5.0).rotateX(-Math.PI / 2), DARK); deck.position.set(0, 0.56, -1.7); g.add(deck)
  const keys = [], rows = [-3.7, -2.78, -1.86, -0.94, -0.02]
  rows.forEach((z, r) => { for (let c = 0; c < 13; c++) { if (r === 4 && c > 3 && c < 9) continue; keys.push([-5.16 + c * 0.86, z]) } })
  keys.push([0, -0.02, 1])
  const im = new THREE.InstancedMesh(keyGeo, KEY, keys.length), m4 = new THREE.Matrix4()
  keys.forEach((k, i) => { m4.makeScale(k[2] ? 5.2 : 1, 1, 1).setPosition(k[0], 0.62, k[1]); im.setMatrixAt(i, m4) }); im.castShadow = true; g.add(im)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.9).rotateX(-Math.PI / 2), PAD); pad.position.set(0, 0.565, 2.9); g.add(pad)
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 11, 24).rotateZ(Math.PI / 2), DARK); hinge.position.set(0, 0.5, -4.85); g.add(hinge)

  const pivot = new THREE.Group(); pivot.position.set(0, 0.5, -4.85); pivot.rotation.x = -open; g.add(pivot)
  const lid = add(new THREE.Mesh(LID, ALU), pivot); lid.position.z = 4.95
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 8.9).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060f })); bezel.position.set(0, -0.004, 4.95); pivot.add(bezel)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); screen.position.set(0, -0.009, 5.0); pivot.add(screen)
  const notch = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060f })); notch.position.set(0, -0.012, 9.18); pivot.add(notch)
  const logo = new THREE.Group(); logo.position.set(0, 0.345, 4.95)
  ;[-0.9, 0.9].forEach(x => { const c = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false })); c.position.x = x; logo.add(c) }); pivot.add(logo)
  g.userData = { pivot, screen, parts }
  return g
}
