// What is on the screens in the three rooms: a cluttered day, an assistant you keep retrying, and SoftAssist doing the work.
import { clamp } from './util.js'
import { SW, SH, drawHero } from './screens.js'

const INK = '#12132b', BLUE = '#3a5bff', FONT = '-apple-system, "SF Pro Text", Inter, Helvetica, Arial, sans-serif'
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
const win = (g, x, y, w, h, title, bg = '#f7f8fc') => {
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = bg; rr(g, x, y, w, h, 8); g.fill(); g.restore()
  g.fillStyle = '#dfe4f1'; g.beginPath(); g.roundRect(x, y, w, 24, [8, 8, 0, 0]); g.fill()
  ;['#12132b', '#3a5bff', '#aab4d4'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 14 + i * 13, y + 12, 3.6, 0, 7); g.fill() })
  g.fillStyle = '#4a5378'; g.font = `600 11px ${FONT}`; g.textAlign = 'center'; g.fillText(title, x + w / 2, y + 16); g.textAlign = 'left'
}
const lines = (g, x, y, w, n, col = '#c2c9de', gap = 14, seed = 1) => { g.fillStyle = col; for (let i = 0; i < n; i++) { rr(g, x, y + i * gap, w * (0.45 + ((i * 37 + seed * 11) % 55) / 100), 6, 3); g.fill() } }
const badge = (g, x, y, n) => { g.fillStyle = BLUE; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.fillText(n, x, y + 4); g.textAlign = 'left' }

// room 1: everything by hand
export function drawDay(g, time) {
  g.fillStyle = '#1a2150'; g.fillRect(0, 0, SW, SH)
  win(g, 30, 40, 330, 250, 'Q4_report_FINAL_v7.xlsx')
  for (let r = 0; r < 9; r++) for (let c = 0; c < 5; c++) { g.fillStyle = (r + c) % 2 ? '#eef1f9' : '#fff'; g.fillRect(40 + c * 62, 74 + r * 22, 60, 20); g.fillStyle = '#9aa3c4'; g.fillRect(46 + c * 62, 82 + r * 22, 18 + ((r * 7 + c * 13) % 28), 4) }
  win(g, 300, 120, 420, 300, 'Inbox')
  const unread = 87 + Math.floor(time * 0.7) % 40
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 3 ? '#fff' : '#eaf0ff'; g.fillRect(308, 152 + i * 33, 404, 31); g.fillStyle = i % 3 ? '#a9b1cf' : BLUE; g.beginPath(); g.arc(324, 168 + i * 33, 5, 0, 7); g.fill(); lines(g, 340, 162 + i * 33, 230, 2, '#aeb6d1', 12, i + 2) }
  badge(g, 690, 128, unread)
  win(g, 450, 30, 290, 150, 'Calendar — today', '#fff')
  for (let i = 0; i < 5; i++) { g.fillStyle = i == 2 ? BLUE : '#dfe5f6'; rr(g, 462, 62 + i * 22, 120 + (i * 53 % 120), 16, 4); g.fill() }
  win(g, 60, 250, 280, 190, 'Downloads (2,314)', '#f1f3fa')
  for (let i = 0; i < 12; i++) { g.fillStyle = '#c5cce2'; rr(g, 72 + (i % 4) * 64, 284 + Math.floor(i / 4) * 52, 46, 36, 5); g.fill() }
  const cx = 380 + Math.sin(time * 0.7) * 200, cy = 270 + Math.cos(time * 0.9) * 120
  g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 22); g.lineTo(cx + 6, cy + 17); g.lineTo(cx + 10, cy + 26); g.lineTo(cx + 14, cy + 24); g.lineTo(cx + 10, cy + 15); g.lineTo(cx + 18, cy + 15); g.closePath(); g.fill(); g.stroke()
  g.fillStyle = 'rgba(8,10,40,.7)'; g.fillRect(0, 0, SW, 22); g.fillStyle = '#c9d0ee'; g.font = `600 12px ${FONT}`; g.fillText('02:47', SW - 52, 15)
}

// room 2: the assistant answers, but you ask again and again
const ASK = 'make the report summary shorter, friendlier, and use the numbers from the sheet'
export function drawAssist(g, time) {
  g.fillStyle = '#10152e'; g.fillRect(0, 0, SW, SH)
  g.fillStyle = '#171d3d'; g.fillRect(0, 0, 190, SH)
  g.fillStyle = '#7e89b8'; g.font = `600 12px ${FONT}`; g.fillText('Chats', 18, 34)
  ;['Report summary', 'Fix the formula', 'Rewrite email', 'Summary v2', 'Summary v3', 'Why did it fail'].forEach((t, i) => { g.fillStyle = i === 5 ? 'rgba(58,91,255,.35)' : 'rgba(255,255,255,.05)'; rr(g, 12, 48 + i * 40, 166, 32, 8); g.fill(); g.fillStyle = '#c9d0ee'; g.font = `500 12px ${FONT}`; g.fillText(t, 24, 68 + i * 40) })
  const cyc = time % 12, n = Math.floor(clamp(cyc * 14, 0, ASK.length))
  g.fillStyle = BLUE; rr(g, 230, 40, 500, 70, 14); g.fill(); g.fillStyle = '#fff'; g.font = `500 15px ${FONT}`
  g.fillText(ASK.slice(0, 54), 246, 70); g.fillText(ASK.slice(54, n) + (cyc < 4 && Math.sin(time * 7) > 0 ? '|' : ''), 246, 94)
  const stream = clamp((cyc - 4.4) / 4, 0, 1)
  g.fillStyle = '#1d2550'; rr(g, 200, 130, 530, 190, 14); g.fill()
  for (let i = 0; i < 6; i++) { g.fillStyle = i < stream * 6 ? '#aab4dc' : 'rgba(170,180,220,.12)'; rr(g, 222, 152 + i * 24, (300 + (i * 61) % 180) * (i < stream * 6 ? 1 : 0.5), 7, 3); g.fill() }
  if (stream < 1) { g.fillStyle = '#fff'; g.beginPath(); g.arc(222 + 10 + Math.sin(time * 8) * 6, 304, 4, 0, 7); g.fill() }
  g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, 222, 336, 120, 34, 17); g.fill(); g.fillStyle = '#c9d0ee'; g.font = `600 13px ${FONT}`; g.fillText('↻  Regenerate', 240, 358)
  g.fillStyle = cyc > 9 ? BLUE : 'rgba(255,255,255,.08)'; rr(g, 356, 336, 90, 34, 17); g.fill(); g.fillStyle = '#c9d0ee'; g.fillText('Copy', 386, 358)
  g.fillStyle = '#7e89b8'; g.font = `500 12px ${FONT}`; g.fillText(`attempt ${5 + Math.floor(time / 12) % 9}  ·  still not quite right`, 470, 358)
  g.fillStyle = 'rgba(255,255,255,.06)'; rr(g, 200, 400, 530, 46, 23); g.fill(); g.fillStyle = '#6c77a8'; g.fillText('Ask a follow-up…', 224, 428)
}

// room 3: SoftAssist runs the story on the screen
const UI = { x: -1, y: -1, ripples: [] }
export function drawAssistant(g, time) { drawHero(g, 3.6 + (time * 0.55) % 14.6, time, UI) }
