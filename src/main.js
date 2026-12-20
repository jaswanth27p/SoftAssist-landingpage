import * as THREE from 'three'
import Lenis from 'lenis'
import { ss, clamp, lerp } from './util.js'
import { createWorld } from './world.js'
import { createPipeline } from './pipeline.js'
import { initBeats } from './text.js'

const T_MAX = 28
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const weak = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
const lenis = new Lenis({ lerp: reduce ? 1 : 0.075 })

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance' })
const dpr = Math.min(devicePixelRatio, weak ? 1 : 1.25)
renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2
const world = createWorld(renderer)
let ready = false, shown = 0
lenis.stop()   // no scrolling until everything is loaded and warmed up
world.ready.then(async () => {
  for (let i = 0; i < world.views; i++) {
    world.view(i); world.update(0, 0, 0, { x: 0, y: 0, dt: 0.016 })
    for (let k = 0; k < 3; k++) { pipe.render(world, null, 0, 0, 0, 0); await new Promise(requestAnimationFrame) }
    world.progress = 0.78 + 0.22 * (i + 1) / world.views
  }
  world.view(-1); ready = true; lenis.start()
})
const pipe = createPipeline(renderer)
const beats = initBeats()
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false); pipe.resize(w, h, dpr)
  world.resize(w / h)
}
addEventListener('resize', resize); resize()

// pointer: drives parallax, particle push, custom cursor
const mouse = { x: 0, y: 0, tx: 0, ty: 0, nx: 9, ny: 9, click: false, active: false, dt: 0.016 }, cur = document.querySelector('.cursor')
addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; mouse.nx = e.clientX / innerWidth * 2 - 1; mouse.ny = -(e.clientY / innerHeight * 2 - 1); cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)` })
addEventListener('pointerdown', e => { if (!e.target.closest('.btn, nav')) mouse.click = true })
document.querySelectorAll('.btn').forEach(b => {
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.25}px ${(e.clientY - r.top - r.height / 2) * 0.25}px` })
  b.addEventListener('pointerleave', () => { b.style.translate = '' })
})

const bar = document.getElementById('bar'), loader = document.querySelector('.loader'), count = loader.querySelector('b')
let sp = 0, prevT = 0, velS = 0, started = null, intro = 0
const clock = new THREE.Clock()
function frame(ms) {
  lenis.raf(ms)
  const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime
  sp += ((lenis.limit ? lenis.scroll / lenis.limit : 0) - sp) * (1 - Math.exp(-dt * 6))
  const T = sp * T_MAX
  velS += (Math.abs(T - prevT) / Math.max(dt, 1e-3) / 3.5 - velS) * 0.1; prevT = T
  const vel = reduce ? 0 : clamp(velS, 0, 1)
  mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06

  // the loader shows real progress (models, rooms, shader warm-up); the hero condenses once everything is ready
  shown += (world.progress - shown) * Math.min(1, dt * 4); count.textContent = Math.round(shown * 100); loader.style.setProperty('--p', shown)
  if (ready && shown > 0.985) { if (started === null) started = time; loader.classList.add('done'); intro = clamp((time - started) / 2.2) }
  world.intro = ss(0, 1, intro)
  mouse.dt = dt; mouse.active = intro > 0.02
  try { world.update(T, time, vel, mouse) } catch (e) { if (!frame.err) console.error(e); frame.err = true }   // one bad frame must not stop the page
  pipe.render(world, null, 0, 0, time, vel)
  beats(T, world.intro, dt)
  mouse.click = false; cur.classList.toggle('hot', world.hot)
  bar.style.transform = `scaleY(${sp})`
  document.body.dataset.theme = world.theme
  document.body.classList.toggle('scrolled', T > 0.3)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
