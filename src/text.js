// Kinetic type. Each beat plays its reveal on a timer once its scroll window opens, and plays out when it closes,
// so a headline is never left half-drawn when scrolling stops mid-way.
import { clamp } from './util.js'

function split(el) {
  const out = []
  el.childNodes.forEach(n => {
    if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(w => {
      if (!w.trim()) { out.push(document.createTextNode(' ')); return }
      const word = document.createElement('span'); word.className = 'w'
      ;[...w].forEach(ch => { const c = document.createElement('span'); c.className = 'c'; c.textContent = ch; word.append(c) })
      out.push(word)
    })
    else out.push(n.cloneNode(true))
  })
  el.setAttribute('aria-label', el.textContent); el.replaceChildren(...out)
}

export function initBeats() {
  const beats = [...document.querySelectorAll('.beat')].map(el => {
    el.querySelectorAll('.split').forEach(split)
    return { el, a: +el.dataset.a, b: +el.dataset.b, keep: 'keep' in el.dataset, intro: 'intro' in el.dataset, v: 0, leaving: false,
      chars: [...el.querySelectorAll('.c')], rest: [...el.querySelectorAll('.fade, .btn')] }
  })
  return (T, intro, dt) => beats.forEach(bt => {
    const p = (T - bt.a) / (bt.b - bt.a)
    const want = (bt.intro ? intro > 0.02 : p > 0.02) && (bt.keep || p < 0.8)
    bt.leaving = want ? false : bt.leaving || bt.v > 0
    bt.v = clamp(bt.v + (want ? 1 : -1) * dt * 1.6)
    bt.el.style.visibility = bt.v > 0 ? 'visible' : 'hidden'
    if (bt.v <= 0) { bt.leaving = false; return }
    // enter: letters rise out of a mask, staggered. exit: the whole block just fades, so no letter is ever cut in half
    bt.el.style.opacity = bt.leaving ? bt.v : 1
    bt.chars.forEach((c, i) => {
      const a = bt.leaving ? 1 : clamp(bt.v * 1.7 - (i / bt.chars.length) * 0.7, 0, 1)
      c.style.transform = `translateY(${(1 - a) * 108}%)`
    })
    bt.rest.forEach((r, i) => { const a = bt.leaving ? 1 : clamp(bt.v * 1.4 - 0.25 - i * 0.1, 0, 1); r.style.opacity = a; r.style.transform = `translateY(${(1 - a) * 24}px)` })
  })
}
