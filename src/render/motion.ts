import * as T from 'three'
import { clamp } from '../game/math'
import type { Footstep } from './gait'
import type { V } from './geometry'
import { reach } from './gestures'

export const ease = (from: number, to: number, t: number) => {
  const f = clamp((t - from) / (to - from))
  return f * f * (3 - 2 * f)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const blend = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const envelope = (t: number, a: number, b: number, c: number, d: number) => ease(a, b, t) * ease(d, c, t)

type Contact = {
  at: V
  weight?: number
  // A chest-relative target follows the torso. A fixed target stays on the
  // prop or scenery even when the spine turns, inclines or inhales.
  chest?: boolean
}
export type Motion = {
  kneel?: number
  bend?: number
  twist?: number
  lean?: number
  look?: number
  pitch?: number
  tilt?: number
  gaze?: number
  blink?: number
  speak?: number
  right?: Contact
  left?: Contact
}

// Lower the rear knee, roll its boot onto the toe and plant the opposite
// heel in front. Only the hip changes height, bone lengths stay constant.
export function kneelingFoot(step: Footstep, side: number, t: number) {
  const back = side < 0
  step.z = mix(step.z, back ? -0.467 : 0.446, t)
  step.lift = mix(step.lift, back ? 0.116 : 0, t)
  step.pitch = mix(step.pitch, back ? 1.04 : 0, t)
  step.x = mix(step.x, side * 0.093, t)
}

const goal = new T.Vector3()
const inverse = new T.Quaternion()
export function placeHands(m: Motion, body: T.Mesh, arms: T.Mesh[], forearms: T.Mesh[]) {
  inverse.copy(body.quaternion).invert()
  for (let i = 0; i < 2; i++) {
    const contact = i ? m.left : m.right
    if (!contact || contact.weight === 0) continue
    goal.set(...contact.at)
    if (!contact.chest) goal.sub(body.position).applyQuaternion(inverse)
    reach(arms[i], forearms[i], goal, contact.weight ?? 1)
  }
}

// A glance leads the shoulders and gaze returns before the weight shifts
// back. Rain replaces the occasional pack adjustment with a brim wipe.
export function idleMotion(time: number, weight: number, rain: boolean, pack: boolean): Motion {
  const t = time % 17.8
  const scan = (envelope(t, 2, 2.72, 3.9, 4.84) * 0.71 - envelope(t, 5.3, 5.77, 6.4, 7.05) * 0.48) * weight
  const eyes = (envelope(t, 1.87, 2.16, 2.56, 3.1) - envelope(t, 5.15, 5.38, 5.63, 5.86)) * weight
  const raise = envelope(t, 10.6, 11.49, 12.68, 13.51) * weight
  const slide = ease(11.41, 12.61, t)
  const hand: V = rain
    ? [0.137 - 0.218 * slide, 0.921 + 0.021 * Math.sin(slide * Math.PI), 0.31]
    : pack
      ? [0.225, 0.576 - 0.129 * slide + 0.024 * Math.sin(slide * 9.6), 0.181]
      : [0.198 - 0.016 * slide, 0.26 + 0.197 * slide, 0.229]
  return {
    look: scan - 0.16 * raise,
    gaze: eyes,
    twist: scan * 0.28,
    lean: raise * 0.059,
    pitch: raise * (rain ? 0.083 : 0.234) + 0.041 * scan,
    tilt: 0.093 * raise,
    blink: rain ? raise * 0.41 : 0,
    left: { at: hand, weight: raise, chest: true },
  }
}
