// What is on the laptop screens. One animated canvas for the hero machine (its story follows the scroll), small looping ones for the rest.
import { ss, clamp } from './util.js'

const INK = '#12132b', BLUE = '#3a5bff', FONT = '-apple-system, "SF Pro Text", Inter, Helvetica, Arial, sans-serif'
export const SW = 768, SH = 480
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
const mark = (g, cx, cy, s, a = 1) => {   // the brand mark: two glass circles
  g.save(); g.globalAlpha *= a; g.fillStyle = 'rgba(255,255,255,.55)'
  ;[-0.26, 0.26].forEach(o => { g.beginPath(); g.arc(cx + o * s, cy, s * 0.225, 0, 7); g.fill() })
  g.restore()
}
const arrow = (g, x, y, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(6, 17); g.lineTo(10, 27); g.lineTo(14, 25); g.lineTo(10, 16); g.lineTo(18, 16); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.fill(); g.stroke(); g.restore() }
const bar = (g, x, y, w, h, p, col = BLUE) => { g.fillStyle = 'rgba(255,255,255,.16)'; rr(g, x, y, w, h, h / 2); g.fill(); g.fillStyle = col; rr(g, x, y, Math.max(h, w * p), h, h / 2); g.fill() }
const win = (g, x, y, w, h, title) => {
  g.save(); g.shadowColor = 'rgba(5,8,40,.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10; g.fillStyle = '#f6f8fd'; rr(g, x, y, w, h, 12); g.fill(); g.restore()
  g.fillStyle = '#e4e9f5'; g.beginPath(); g.roundRect(x, y, w, 30, [12, 12, 0, 0]); g.fill()
  ;['#12132b', BLUE, '#c3cbe0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 17 + i * 16, y + 15, 4.5, 0, 7); g.fill() })
  g.fillStyle = '#5b6488'; g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.fillText(title, x + w / 2, y + 19); g.textAlign = 'left'
}
const PROMPT = 'Clean up Downloads and open the Q4 report', SAID = 'Open the Q4 report and email it to the team'
const ROLES = ['CEO', 'Architect', 'Designer', 'Developer', 'Reviewer'], STAT = ['Scoping', 'Planning', 'Designing', 'Building', 'Reviewing']

export function drawHero(g, T, time, ui) {
  const wA = 1 - ss(2.6, 3.4, T), wB = ss(2.6, 3.4, T) * (1 - ss(7.2, 8, T)), wC = ss(7.2, 8, T) * (1 - ss(10.8, 11.6, T)), wD = ss(10.8, 11.6, T) * (1 - ss(15.6, 16.4, T)), wE = ss(15.6, 16.4, T) * (1 - ss(18.6, 19.4, T)), wF = ss(18.6, 19.4, T)
  const bg = g.createLinearGradient(0, 0, SW, SH); bg.addColorStop(0, '#2a4fe0'); bg.addColorStop(1, '#0d1860'); g.fillStyle = bg; g.fillRect(0, 0, SW, SH)
  g.save(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; g.beginPath(); g.arc(560, 380, 150, 0, 7); g.arc(680, 380, 150, 0, 7); g.fill(); g.restore()
  g.fillStyle = 'rgba(8,12,50,.55)'; g.fillRect(0, 0, SW, 24); g.fillStyle = '#fff'; g.font = `600 12px ${FONT}`; g.fillText('SoftAssist', 40, 16); g.textAlign = 'right'; g.fillText('9:41', SW - 16, 16); g.textAlign = 'left'
  mark(g, 20, 12, 22)

  if (wA > 0.01) {   // say it
    g.save(); g.globalAlpha = wA
    g.shadowColor = 'rgba(5,8,40,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = 'rgba(248,250,255,.96)'; rr(g, 134, 196, 500, 62, 31); g.fill(); g.shadowColor = 'transparent'
    const n = Math.floor(clamp((T - 0.5) * 15, 0, PROMPT.length)), caret = Math.sin(time * 6) > 0
    g.fillStyle = INK; g.font = `500 21px ${FONT}`; g.fillText(PROMPT.slice(0, n) + (caret && n < PROMPT.length ? '|' : ''), 166, 234)
    g.fillStyle = BLUE; g.beginPath(); g.arc(604, 227, 17 + Math.sin(time * 5) * 1.5, 0, 7); g.fill(); g.fillStyle = '#fff'; rr(g, 599, 217, 10, 17, 5); g.fill()
    g.restore()
  }
  if (wB > 0.01) {   // it works the way you do
    g.save(); g.globalAlpha = wB
    const prog = clamp((T - 3.6) / 2.2), prog2 = clamp((T - 5.2) / 1.6)
    win(g, 36, 56, 300, 250, 'Downloads')
    for (let i = 0; i < 7; i++) {
      const gone = clamp(prog * 7 - i), x = 52 + gone * 340, y = 98 + i * 27
      g.globalAlpha = wB * (1 - gone); g.fillStyle = '#c9d0e6'; rr(g, x, y, 24, 18, 4); g.fill(); g.fillStyle = '#7a85a8'; g.fillRect(x + 34, y + 5, 70 + (i * 37 % 90), 8)
    }
    g.globalAlpha = wB; win(g, 300, 110, 420, 290, 'Q4 report')
    ;[.45, .7, .55, .9, .75, .6, .95].forEach((v, i) => { const h = 190 * v * ss(0, 1, prog2 * 1.4 - i * 0.12); g.fillStyle = i % 3 === 1 ? INK : BLUE; rr(g, 330 + i * 52, 370 - h, 34, h, 5); g.fill() })
    ;['Clean up Downloads', 'Open the Q4 report', 'Archive screenshots'].forEach((s, i) => {
      const done = i === 0 ? prog > 0.98 : i === 1 ? prog2 > 0.95 : T > 6.6
      g.fillStyle = 'rgba(255,255,255,.92)'; rr(g, 36, 332 + i * 38, 232, 30, 15); g.fill(); g.fillStyle = done ? BLUE : '#c3cbe0'; g.beginPath(); g.arc(54, 347 + i * 38, 9, 0, 7); g.fill()
      if (done) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(49, 347 + i * 38); g.lineTo(53, 351 + i * 38); g.lineTo(60, 343 + i * 38); g.stroke() }
      g.fillStyle = INK; g.font = `500 13px ${FONT}`; g.fillText(s, 72, 352 + i * 38)
    })
    const pts = [[120, 140], [150, 200], [480, 300], [640, 230], [100, 345]], tt = clamp((T - 3.2) / 3.6) * 4, k = Math.min(3, Math.floor(tt)), e = ss(0, 1, tt - k)
    arrow(g, pts[k][0] + (pts[k + 1][0] - pts[k][0]) * e, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * e); g.restore()
  }
  if (wC > 0.01) {   // talk
    g.save(); g.globalAlpha = wC
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 300, 76, 168, 34, 17); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.arc(322, 93, 5 + Math.sin(time * 6), 0, 7); g.fill(); g.fillStyle = INK; g.font = `600 14px ${FONT}`; g.fillText('Listening', 338, 98)
    for (let i = 0; i < 46; i++) { const a = Math.abs(Math.sin(time * 3.2 + i * 0.42)) * Math.abs(Math.sin(time * 1.3 + i * 0.17)), h = 10 + a * 120 * (0.45 + 0.55 * Math.sin(i / 45 * Math.PI)); g.fillStyle = i % 7 === 0 ? '#fff' : 'rgba(255,255,255,.88)'; rr(g, 98 + i * 12, 240 - h / 2, 7, h, 3.5); g.fill() }
    g.fillStyle = '#fff'; g.font = `500 22px ${FONT}`; g.textAlign = 'center'; g.fillText('“' + SAID.slice(0, Math.floor(clamp((T - 7.6) * 14, 0, SAID.length))) + '”', SW / 2, 380); g.textAlign = 'left'; g.restore()
  }
  if (wD > 0.01) {   // a whole team
    g.save(); g.globalAlpha = wD; g.fillStyle = '#fff'; g.font = `700 26px ${FONT}`; g.fillText('One request', 56, 84); g.font = `500 14px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('5 agents working in parallel', 58, 106)
    ROLES.forEach((r, i) => {
      const p = clamp((T - 11.4) * 0.16 - i * 0.04), y = 134 + i * 58
      g.fillStyle = 'rgba(255,255,255,.1)'; rr(g, 56, y, 656, 46, 12); g.fill(); g.fillStyle = '#fff'; g.font = `600 16px ${FONT}`; g.fillText(r, 78, y + 28)
      g.fillStyle = 'rgba(255,255,255,.62)'; g.font = `500 13px ${FONT}`; g.fillText(p >= 1 ? 'Done' : STAT[i], 190, y + 28); bar(g, 310, y + 18, 370, 10, p, p >= 1 ? '#fff' : '#6f8bff')
    }); g.restore()
  }
  if (wE > 0.01) {   // workflows
    g.save(); g.globalAlpha = wE; g.fillStyle = '#fff'; g.font = `700 26px ${FONT}`; g.fillText('Workflow', 56, 84)
    const N = [[110, 240], [260, 160], [260, 330], [440, 240], [600, 160], [600, 330]], E = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]]
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; E.forEach(([a, b]) => { g.beginPath(); g.moveTo(N[a][0], N[a][1]); g.lineTo(N[b][0], N[b][1]); g.stroke() })
    E.forEach(([a, b], i) => { const t = (time * 0.5 + i * 0.23) % 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(N[a][0] + (N[b][0] - N[a][0]) * t, N[a][1] + (N[b][1] - N[a][1]) * t, 5, 0, 7); g.fill() })
    N.forEach(([x, y], i) => { g.fillStyle = i === 0 ? BLUE : 'rgba(255,255,255,.95)'; rr(g, x - 38, y - 22, 76, 44, 12); g.fill(); g.fillStyle = i === 0 ? '#fff' : INK; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.fillText(['Trigger', 'Open', 'Read', 'Review', 'Send', 'Log'][i], x, y + 5); g.textAlign = 'left' })
    g.restore()
  }
  if (wF > 0.01) {   // ready
    g.save(); g.globalAlpha = wF; g.fillStyle = BLUE; rr(g, 304, 120, 160, 160, 38); g.fill(); mark(g, 384, 200, 160, 1)
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `300 40px ${FONT}`; g.fillText('Soft', 340, 340); g.font = `700 40px ${FONT}`; g.fillText('Assist', 440, 340); g.font = `500 16px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Ready when you are.', 384, 376); g.textAlign = 'left'; g.restore()
  }
  if (ui.x >= 0) {   // the visitor's own cursor and clicks, drawn into the machine
    ui.ripples.forEach(r => { r.t += 0.02; g.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - r.t)})`; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, 8 + r.t * 70, 0, 7); g.stroke() }); ui.ripples = ui.ripples.filter(r => r.t < 1)
    arrow(g, ui.x, ui.y, 1.1)
  }
}
export function drawCode(g, time, seed) {   // satellite laptops: a quiet build log scrolling by
  const w = 384, h = 240, bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#12206e'); bg.addColorStop(1, '#070c33'); g.fillStyle = bg; g.fillRect(0, 0, w, h)
  const cols = ['#6f8bff', '#e6ecff', '#3a5bff', '#9aa8d8']
  for (let i = 0; i < 16; i++) { const y = ((i * 15 - time * 14) % 240 + 240) % 240, n = (i * 7 + seed * 5) % 5, x = 20 + ((i * 3 + seed) % 3) * 16; g.fillStyle = cols[(i + seed) % 4]; g.globalAlpha = 0.85; g.fillRect(x, y, 50 + ((i * 53 + seed * 29) % 190), 6); g.globalAlpha = 0.35; g.fillRect(x + 60 + n * 20, y, 30 + (i * 17) % 60, 6) }
  g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.9)'; rr(g, 20, 204, 344, 14, 7); g.fill(); g.fillStyle = BLUE; rr(g, 20, 204, 40 + ((time * 22 + seed * 70) % 300), 14, 7); g.fill()
}
