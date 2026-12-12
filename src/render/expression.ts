import type { BufferGeometry } from 'three'
import { clamp } from '../game/math'
import { Form } from './sculpt'
import type { V } from './geometry'

// A quick downstroke, a short hold and a slower opening. The keeper
// and survivor have different rhythms, including an occasional double blink.
const beats = [2.65, 6.91, 7.26, 11.57]
export function expression(time: number, keeper: boolean, wince = 0) {
  const t = (time + (keeper ? 1.14 : 0)) % 14.78
  let amount = clamp(wince)
  for (const beat of beats) {
    const d = t - beat
    const k = clamp(1.15 - (d < 0 ? -d / 0.091 : d / 0.149))
    amount = Math.max(amount, k * k * (3 - 2 * k))
  }
  // Small fixations precede a turn of the head.
  const drift = Math.tanh(3.5 * Math.sin(t * 0.85 + 0.07) + 1.15 * Math.sin(t * 2.55)) * 0.56
  const gaze = drift + 0.3 * Math.sin(t * 1.701)
  return { closed: Math.round(amount * 8), gaze }
}

// A separate lip aperture sits between the sculpted moustache and beard.
// Scaling its height gives a continuous jaw beat without deforming the eyes.
let lip: BufferGeometry | undefined
export function lipShape() {
  if (!lip) {
    const g = new Form()
    g.ellipsoid(0, 0, 0, 0.029, 0.0105, 0.004, 0x321918, 12)
    g.ellipsoid(0, 0.004, 0.001, 0.021, 0.0024, 0.003, 0xd8b796, 10)
    g.ellipsoid(0, -0.009, 0.0005, 0.024, 0.0026, 0.003, 0x9d5943, 10)
    lip = g.geometry()
  }
  return lip
}

const pupils = new Map<boolean, BufferGeometry>()
export function irises(keeper: boolean) {
  let mesh = pupils.get(keeper)
  if (!mesh) {
    const g = new Form()
    for (const s of [-1, 1])
      g.at(s * (keeper ? 0.05 : 0.052), 0.146, keeper ? 0.124 : 0.127, s * (keeper ? 0.37 : 0.36), () => {
        const x = -0.0018 * s,
          z = keeper ? 0.0215 : 0.0201
        g.ellipsoid(x, -0.001, z, 0.011, 0.0117, 0.0045, 0x241a16, 9)
        g.ellipsoid(x, -0.001, z + 0.002, 0.0091, 0.0101, 0.004, keeper ? 0x614124 : 0x62432a, 9)
        g.ellipsoid(x, -0.001, z + 0.004, 0.00585, 0.0075, 0.003, 0x1a1715)
        g.box(x - 0.0036, 0.0025, z + 0.0072, 0.0032, 0.0035, 0.001, 0xfff3db)
      })
    mesh = g.geometry()
    pupils.set(keeper, mesh)
  }
  return mesh
}

// The lids are short curved strips in front of the cornea. They close
// over an intact eye, with the upper lid travelling farther than the lower.
const stages = new Map<number, BufferGeometry>()
export function eyelids(keeper: boolean, closed: number) {
  const key = (keeper ? 9 : 0) + closed
  let mesh = stages.get(key)
  if (!mesh) {
    const g = new Form()
    const f = closed / 8,
      skin = keeper ? 0xc48a63 : 0xc18257
    for (const s of [-1, 1])
      g.at(s * (keeper ? 0.05 : 0.052), 0.146, keeper ? 0.124 : 0.127, s * (keeper ? 0.37 : 0.36), () => {
        function strip(t: number) {
          const curve = 1 - t * t,
            x = 0.036 * t
          const mid = 0.002 * s * t - 0.001,
            z = (keeper ? 0.0325 : 0.0318) - 0.018 * t * t
          const open = curve * (keeper ? 0.012 : 0.0104) * (1 - f)
          const seam = mid - 0.0042 * f * curve
          const top = seam + open,
            bottom = seam - 0.79 * open
          return [
            [x, mid - 0.019 * curve, 0.006],
            [x, mid - 0.012 * curve, z - 0.005],
            [x, bottom, z - 0.001],
            [x, top - 0.001, z + 0.0004],
            [x, top + 0.0015, z + 0.0003],
            [x, mid + 0.007 * curve + open * 0.6, z - 0.0016],
            [x, mid + 0.014 * curve, z - 0.0052],
            [x, mid + 0.0205 * curve, 0.008],
          ] as V[]
        }
        for (let i = 0; i < 10; i++) {
          const a = strip(i * 0.2 - 1),
            b = strip((i + 1) * 0.2 - 1)
          g.quad(a[0], b[0], b[1], a[1], skin, 0.62, 0.91)
          g.quad(a[1], b[1], b[2], a[2], skin, 0.87, 1.03)
          g.quad(a[3], b[3], b[4], a[4], 0x35221b)
          g.quad(a[4], b[4], b[5], a[5], skin, 0.92, 1.07)
          g.quad(a[5], b[5], b[6], a[6], skin, 1.07, 0.86)
          g.quad(a[6], b[6], b[7], a[7], skin, 0.73, 0.6)
        }
      })
    mesh = g.geometry()
    stages.set(key, mesh)
  }
  return mesh
}
