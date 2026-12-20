// The shape of the land. One pure function, so the mesh, the camera and every object placed on it agree about where the ground is.
import { ss, lerp } from './util.js'
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vn(x * f, y * f); f *= 2.03; a *= 0.5 } return s }
const ridge = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vn(x * f, y * f) * 2 - 1)); f *= 2.1; a *= 0.5 } return s }

export const CITY = { x: 125, z: -35, r: 70, y: 6 }
export const PADS = [[12, 30, 13], [40, 44, 7], [48, 30, 7.5], [44, 14, 7], [30, 6, 6.5], [62, 22, 7]]   // flat spots where the laptops sit
const padH = PADS.map(([x, z]) => null)
export function H(x, z) {
  let h = H0(x, z)
  PADS.forEach(([px, pz, r], i) => { const d = Math.hypot(x - px, z - pz); if (d < r + 9) { padH[i] ??= H0(px, pz); h = lerp(h, padH[i], ss(r + 9, r, d)) } })
  return h
}
function H0(x, z) {
  const dunes = fbm(x * 0.008 + 3, z * 0.008 + 7) * 13 + (0.5 + 0.5 * Math.cos((x * 0.5 + z * 0.25 + fbm(x * 0.02, z * 0.02) * 8) * 0.08)) * 1.6
  const wob = (fbm(x * 0.01, 4) - 0.5) * 30
  const shore = ss(-16, 8, z + wob), lakeEnd = ss(70, 40, x)
  const land = 0.7 + dunes * ss(-6, 48, z) * 0.9
  let h = lerp(land, -9 - fbm(x * 0.02, z * 0.02) * 3, (1 - shore) * lakeEnd)
  h = lerp(h, CITY.y + (fbm(x * 0.05, z * 0.05) - 0.5) * 0.6, ss(CITY.r + 30, CITY.r - 15, Math.hypot(x - CITY.x, z - CITY.z)))
  const md = Math.hypot((x - 20) * 0.8, z + 60)
  h += ss(170, 330, md) * (38 + ridge(x * 0.0055, z * 0.0055) * 150)
  return h
}
