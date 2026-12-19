// World 6, "The Horizon": the brand mark as large glass circles on a deep brand-blue gradient. "Meet your assist."
import * as THREE from 'three'
import { ss } from './util.js'
import { makeMark } from './mark.js'

export function createEnd() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, '#12132b'); grad.addColorStop(1, '#3a5bff'); g.fillStyle = grad; g.fillRect(0, 0, 8, 256)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene(); scene.background = tex
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
  const mark = makeMark({ color: 0xeaf4ff, radius: 1.45, opacity: 0.62, d: 0.85 }); scene.add(mark)
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.99, 1, 160), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.position.z = -1; scene.add(m); return m })
  return {
    scene, camera, bloom: 0, thresh: 1, theme: 'blue', hot: false,
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); this.aspect = aspect },
    update(T, time, vel, mouse) {
      const rise = ss(12.1, 13.2, T), s = (this.aspect < 0.9 ? 0.75 : 1)*(0.4 + 0.6*rise)
      mark.position.y = 2.3 + Math.sin(time*0.8)*0.06; mark.scale.setScalar(s)
      mark.rotation.set(-mouse.y*0.5 + Math.sin(time*0.5)*0.12, mouse.x*0.7 + Math.sin(time*0.35)*0.35, 0)
      rings.forEach((r, i) => { const x = (time*0.18 + i/3) % 1; r.position.y = 2.3; r.scale.setScalar(2.2 + x*9); r.material.opacity = (1 - x)*0.22*rise })
      camera.position.set(0, 1.4, 11); camera.lookAt(0, 1.4, 0)
    },
  }
}
