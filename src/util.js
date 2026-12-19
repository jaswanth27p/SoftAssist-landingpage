export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x) }
export const lerp = (a, b, t) => a + (b - a) * t
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647 // seeded: identical layout every load
import * as THREE from 'three'
export const ray = new THREE.Raycaster(), v2 = new THREE.Vector2()
export const AMBER = new THREE.Color('#ff8a1f')   // theme: ink + paper + brand blue, with amber reserved for the visitor's actions
