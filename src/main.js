import * as THREE from 'three'
import Lenis from 'lenis'
import { ss, clamp, lerp } from './util.js'
import { createFlip } from './worldFlip.js'
import { createDesk } from './worldDesk.js'
import { createEcho } from './worldEcho.js'
import { createEnd } from './worldEnd.js'
import { createWorldB } from './worldB.js'
import { createWorldC } from './worldC.js'
import { createPipeline } from './pipeline.js'
import { initBeats } from './text.js'

const T_MAX = 13.6
// hold zones: the scene time slows down here, so the desk and the echo (2nd and 3rd chapters) stay on screen longer while scrolling
const HOLD = [[3.4, 4.5], [5.8, 6.9]], K = 1 / 0.55
const TS_MAX = T_MAX + HOLD.reduce((s, [a, b]) => s + (b - a) * (K - 1), 0)
function toT(ts) {
  let shift = 0
  for (const [a, b] of HOLD) {
    const sa = a + shift, sb = sa + (b - a) * K
    if (ts < sa) break
    if (ts < sb) return a + (ts - sa) / K
    shift += (b - a) * (K - 1)
  }
  return ts - shift
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const weak = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
const lenis = new Lenis({ lerp: reduce ? 1 : 0.075 })

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance' })
const dpr = Math.min(devicePixelRatio, weak ? 1 : 1.5)
renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
const W1 = createFlip(), W2 = createDesk(), W3 = createEcho(), B = createWorldB(), C = createWorldC(), W6 = createEnd()
const WORLDS = [W1, W2, W3, B, C, W6]
const pipe = createPipeline(renderer)
const beats = initBeats()
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false); pipe.resize(w, h, dpr)
  ;WORLDS.forEach(x => x.resize(w / h, dpr))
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

// which worlds are drawn, and how they blend, as a function of scroll
function plan(T) {
  if (T < 2.0) return [W1, null, 0, 0]
  if (T < 2.9) return [W1, W2, 4, (T - 2.0) / 0.9]     // tile flip
  if (T < 4.6) return [W2, null, 0, 0]
  if (T < 5.4) return [W2, W3, 5, (T - 4.6) / 0.8]     // blinds
  if (T < 7.0) return [W3, null, 0, 0]
  if (T < 8.0) return [W3, B, 1, T - 7.0]              // shatter
  if (T < 9.6) return [B, null, 0, 0]
  if (T < 10.5) return [B, C, 2, (T - 9.6) / 0.9]      // gentle push-through
  if (T < 12.0) return [C, null, 0, 0]
  if (T < 12.9) return [C, W6, 3, (T - 12.0) / 0.9]    // shockwave iris
  return [W6, null, 0, 0]
}

const bar = document.getElementById('bar'), loader = document.querySelector('.loader'), count = loader.querySelector('b')
let sp = 0, prevT = 0, velS = 0, started = null, intro = 0
const clock = new THREE.Clock()
function frame(ms) {
  lenis.raf(ms)
  const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime
  sp += ((lenis.limit ? lenis.scroll / lenis.limit : 0) - sp) * (1 - Math.exp(-dt * 6))
  const T = toT(sp * TS_MAX)
  velS += (Math.abs(T - prevT) / Math.max(dt, 1e-3) / 3.5 - velS) * 0.1; prevT = T
  const vel = reduce ? 0 : clamp(velS, 0, 1)
  mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06

  // loader counts up, then the hero condenses by itself
  if (started === null && time > 0.4) started = time
  if (started !== null) {
    const l = clamp((time - started) / 1.2); count.textContent = Math.round(l * 100); loader.style.setProperty('--p', l)
    if (l >= 1) { loader.classList.add('done'); intro = clamp((time - started - 1.2) / 2.2) }
  }
  W1.intro = ss(0, 1, intro)

  const [from, to, type, p] = plan(T)
  mouse.dt = dt; mouse.active = !to && (intro > 0.02 || T > 0.2)
  from.update(T, time, vel, mouse); if (to) to.update(T, time, vel, mouse)
  pipe.render(from, to, type, p, time, vel)
  beats(T, W1.intro, dt)
  mouse.click = false; cur.classList.toggle('hot', !!from.hot && !to)
  bar.style.transform = `scaleY(${sp})`
  document.body.dataset.theme = (p < 0.5 || !to ? from : to).theme
  document.body.classList.toggle('scrolled', T > 0.3)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
