import * as T from 'three'
import type { Gesture } from '../game/state'
import { clamp } from '../game/math'
import { Form } from './sculpt'

export type Activity = { name: Gesture; phase: number }
export const duration = { drink: 1.64, eat: 1.36, bandage: 1.93 }
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export function intensity(phase: number) {
  return smooth(phase / 0.37) * smooth((1 - phase) / 0.31)
}
function bottle() {
  const g = new Form(11)
  g.loft(0x427e91, [
    [-0.14, 0.054, 0.054],
    [-0.123, 0.067, 0.067],
    [-0.089, 0.069, 0.069],
    [-0.07, 0.064, 0.064],
    [0.049, 0.064, 0.064],
    [0.066, 0.069, 0.069],
    [0.096, 0.066, 0.066],
    [0.136, 0.033, 0.033],
    [0.173, 0.028, 0.028],
  ])
  g.tube([0, 0.165, 0], [0, 0.186, 0], 0.033, 0.033, 0x8bd4db, 10)
  g.tube([0, 0.186, 0], [0, 0.188, 0], 0.021, 0.021, 0x173a45, 10)
  g.tube([0, -0.069, 0], [0, 0.049, 0], 0.065, 0.065, 0xc3e6df, 11, false)
  g.tube([0, -0.048, 0], [0, 0.008, 0], 0.066, 0.066, 0x296689, 11, false)
  g.tube([0, -0.132, 0], [0, -0.106, 0], 0.067, 0.07, 0x295262, 11)
  g.ellipsoid(-0.023, 0.082, 0.059, 0.01, 0.028, 0.006, 0xa9e1e4)
  return g.geometry()
}
function cup() {
  const g = new Form()
  g.tube([0, -0.088, 0], [0, 0.08, 0], 0.074, 0.082, 0xad3d1e, 14)
  g.tube([0, -0.091, 0], [0, -0.074, 0], 0.074, 0.077, 0xccc1a4, 14)
  g.tube([0, -0.031, 0], [0, 0.013, 0], 0.081, 0.084, 0xf1c877, 14)
  g.tube([0, 0.071, 0], [0, 0.092, 0], 0.085, 0.087, 0xd9d8c8, 14)
  g.tube([0, 0.092, 0], [0, 0.093, 0], 0.073, 0.073, 0x56321d, 14)
  for (let i = 0; i < 6; i++)
    g.orb(
      Math.cos(i * 2.4) * 0.044,
      0.094,
      Math.sin(i * 2.4) * 0.044,
      0.022,
      0.011,
      0.017,
      i % 2 ? 0xc47523 : 0xadab5f,
      1,
    )
  return g.geometry()
}
function gauze() {
  const g = new Form(12)
  g.tube([-0.068, 0, 0], [0.068, 0, 0], 0.081, 0.081, 0xf4e3bd, 12)
  for (const s of [-1, 1]) {
    g.tube([s * 0.068, 0, 0], [s * 0.07, 0, 0], 0.046, 0.046, 0xc1ae8c, 10)
    g.tube([s * 0.07, 0, 0], [s * 0.072, 0, 0], 0.026, 0.026, 0x715843, 9)
  }
  g.box(0, -0.098, -0.059, 0.123, 0.213, 0.016, 0xe5d9bd)
  g.box(0, -0.132, -0.048, 0.072, 0.024, 0.008, 0xa44532)
  g.box(0, -0.132, -0.048, 0.022, 0.072, 0.008, 0xa44532)
  return g.geometry()
}
function lamp() {
  const g = new Form()
  g.block(0, -0.015, -0.133, 0.106, 0.131, 0.074, 0x382e23, 0.17, 0.11)
  g.tube([0, 0, -0.18], [0, 0, -0.068], 0.048, 0.045, 0x353835, 10)
  g.tube([0, 0, -0.077], [0, 0, -0.024], 0.053, 0.075, 0x303433, 12)
  g.tube([0, 0, -0.035], [0, 0, -0.015], 0.073, 0.073, 0xe49d3d, 12)
  g.tube([0, 0, -0.016], [0, 0, -0.004], 0.073, 0.073, 0x26282b, 12)
  g.tube([0, 0, -0.004], [0, 0, 0], 0.061, 0.06, 0xffefbc, 12)
  g.tube([0, 0, 0.001], [0, 0, 0.005], 0.034, 0.035, 0xffffee, 10)
  return g.geometry()
}

const models = { drink: bottle, eat: cup, bandage: gauze, lamp }
type Part = keyof typeof models
const parts: Partial<Record<Part, T.BufferGeometry>> = {}
export function handheld(key: Part) {
  return (parts[key] ??= models[key]())
}

const down = new T.Vector3(0, -1, 0)
const v = new T.Vector3(),
  pole = new T.Vector3(),
  bend = new T.Vector3()
const a = new T.Quaternion(),
  b = new T.Quaternion()

// Reach in the torso's coordinates so the elbow can fold away from the
// jacket and the grip stays aligned when the spine leans or rotates.
export function reach(upper: T.Mesh, fore: T.Mesh, hand: T.Vector3, amount: number) {
  const axis = v.subVectors(hand, upper.position)
  const shoulder = 0.374,
    wrist = 0.421
  const distance = clamp(axis.length(), 0.09, shoulder + wrist - 0.002)
  axis.normalize()
  // Mirror the elbow guide about the sternum for two-handed actions.
  pole.set(Math.sign(upper.position.x), -0.92, -0.34)
  pole.addScaledVector(axis, -axis.dot(pole)).normalize()
  const along = (distance * distance + shoulder * shoulder - wrist * wrist) / (2 * distance)
  bend
    .copy(axis)
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, shoulder * shoulder - along * along)))
  a.setFromUnitVectors(down, pole.copy(bend).normalize())
  b.setFromUnitVectors(down, axis.multiplyScalar(distance).sub(bend).normalize())
  upper.quaternion.slerp(a, amount)
  fore.quaternion.slerp(b.premultiply(a.invert()), amount)
}

const grip = new T.Vector3(),
  tilt = new T.Vector3(),
  offset = new T.Vector3()
export function gripPosition(out: T.Vector3, upper: T.Mesh, fore: T.Mesh) {
  return out
    .set(0, -0.421, 0)
    .applyQuaternion(fore.quaternion)
    .add(fore.position)
    .applyQuaternion(upper.quaternion)
    .add(upper.position)
}
export function animateHand(
  upper: T.Mesh,
  fore: T.Mesh,
  head: T.Mesh,
  prop: T.Mesh,
  action: Activity | undefined,
  ache: number,
) {
  prop.visible = !!action
  if (!action) {
    if (ache > 0.001) reach(upper, fore, grip.set(-0.012, 0.257, 0.261), ache)
    return
  }
  const { name, phase } = action,
    lift = intensity(phase)
  prop.geometry = handheld(name)
  if (name === 'bandage') {
    const wrap = phase * Math.PI * 5
    prop.rotation.set(0.22 * Math.cos(wrap), -0.25, 0.42 * Math.sin(wrap))
    offset.set(-0.063, 0.035, -0.052)
    grip.set(-0.08 + 0.078 * Math.cos(wrap), 0.363 + 0.114 * Math.sin(wrap), 0.337)
  } else {
    const drink = name === 'drink'
    const nod = lift * (0.12 + 0.077 * Math.cos(phase * 18))
    head.rotation.x -= nod
    head.rotation.y += lift * 0.053
    const height = drink ? 0.19 : 0.101
    prop.rotation.set(-0.12 - lift * (0.813 + nod + (drink ? 0.346 : 0)), 0, 0.38 * lift)
    tilt.set(0, height, 0).applyQuaternion(prop.quaternion)
    offset.set(-0.062, 0.009, 0.009)
    grip
      .set(0.011, 0.066, drink ? 0.178 : 0.212)
      .applyQuaternion(head.quaternion)
      .add(head.position)
      .sub(tilt)
  }
  grip.sub(offset)
  reach(upper, fore, grip, lift)
  gripPosition(prop.position, upper, fore).add(offset)
  prop.scale.setScalar(smooth(phase / 0.12) * smooth((1 - phase) / 0.11))
}
