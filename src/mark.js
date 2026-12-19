// The brand mark as two flat translucent glass circles; where they overlap the glass stacks and reads brighter, like the logo.
import * as THREE from 'three'

export function makeMark({ color = 0xffffff, opacity = 0.55, radius = 1.1, d = 0.65 } = {}) {
  const g = new THREE.Group(), geo = new THREE.CircleGeometry(radius, 128)
  const mat = () => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, o: { value: opacity } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float o; varying vec2 vUv; void main(){ float r = length(vUv-.5)*2.; float a = o*(.82 + .18*(1.-r)) + smoothstep(.93,1.,r)*.3; gl_FragColor = vec4(c, clamp(a,0.,1.)); }',
  })
  const a = new THREE.Mesh(geo, mat()), b = new THREE.Mesh(geo, mat())
  a.position.set(-d*radius/1.1, 0, 0.01); b.position.set(d*radius/1.1, 0, -0.01)
  g.add(a, b); return g
}
