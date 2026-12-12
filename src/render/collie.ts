import * as T from 'three'
import { dogCadence, type Dog } from '../game/companion'
import { clamp, TAU, sq } from '../game/math'
import { Form } from './sculpt'

const sable = 0xb45e28,
  gold = 0xd2853e,
  cream = 0xffe2af,
  white = 0xfff2d7
const fur = 0x312820,
  saddle = 0x473022,
  charcoal = 0x201d1b,
  nose = 0x19171a

function coat() {
  const g = new Form(12)
  g.at(
    0,
    0,
    0,
    0,
    () =>
      g.loft(sable, [
        [-0.568, 0.036, 0.048],
        [-0.516, 0.136, 0.166, 0.008],
        [-0.399, 0.185, 0.222, 0.008],
        [-0.23, 0.168, 0.193],
        [-0.054, 0.159, 0.188, 0.035],
        [0.125, 0.193, 0.235, 0.071],
        [0.313, 0.209, 0.271, 0.067],
        [0.427, 0.175, 0.224, 0.042],
        [0.525, 0.091, 0.131, -0.016],
        [0.565, 0.024, 0.076, -0.031],
      ]),
    Math.PI * 0.5,
  )
  g.at(
    0,
    0.104,
    0,
    0,
    () =>
      g.loft(saddle, [
        [-0.533, 0.044, 0.065, 0.014],
        [-0.427, 0.16, 0.144, 0.017],
        [-0.239, 0.169, 0.146, 0.031],
        [-0.012, 0.155, 0.149, 0.03],
        [0.194, 0.186, 0.171, 0.057],
        [0.349, 0.143, 0.132, 0.01],
        [0.394, 0.073, 0.082],
      ]),
    Math.PI * 0.5,
  )
  // Cream ruff tapers into individual locks down the chest.
  g.loft(cream, [
    [-0.23, 0.047, 0.052, 0.419],
    [-0.1, 0.152, 0.111, 0.451],
    [0.06, 0.206, 0.145, 0.452],
    [0.177, 0.207, 0.18, 0.447],
    [0.317, 0.148, 0.116, 0.514],
  ])
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.05,
      y = Math.abs(j) * 0.027
    g.tube([x * 0.93, 0.095, 0.562 - y], [x * 1.23, -0.188 + y, 0.567 - y], 0.071, 0, j % 2 ? cream : white, 5)
  }
  for (const s of [-1, 1]) {
    g.ellipsoid(s * 0.15, 0.056, 0.354, 0.076, 0.201, 0.134, gold)
    for (let i = 0; i < 3; i++)
      g.tube(
        [s * 0.152, 0.186, 0.461 - i * 0.056],
        [s * 0.234, -0.016 + i * 0.024, 0.399 - i * 0.064],
        0.076,
        0,
        i === 1 ? cream : white,
        6,
      )
  }
  // Teal scarf, brass collar and a stamped tag.
  g.at(
    0,
    0.185,
    0.466,
    0,
    () => {
      g.loft(0x137478, [
        [-0.028, 0.202, 0.19],
        [0.035, 0.204, 0.178],
        [0.082, 0.186, 0.159],
      ])
      g.loft(0x2bada4, [
        [0.034, 0.205, 0.181],
        [0.053, 0.199, 0.175],
      ])
      g.tube([0, 0, 0.182], [0, -0.076, 0.234], 0.014, 0.014, 0xffc465, 6)
      g.tube([0, -0.083, 0.218], [0, -0.083, 0.242], 0.05, 0.049, 0xe39d30, 11)
      g.tube([0, -0.083, 0.242], [0, -0.083, 0.25], 0.031, 0.03, 0xffdf8c, 10)
    },
    0.51,
  )
  return g.geometry()
}
function face() {
  const g = new Form(12)
  // Slightly wedge-shaped skull, almond eye masks and a long double muzzle.
  g.loft(sable, [
    [-0.183, 0.11, 0.103, -0.032],
    [-0.102, 0.19, 0.169, -0.011],
    [-0.01, 0.208, 0.189],
    [0.103, 0.192, 0.155, -0.019],
    [0.179, 0.13, 0.131, -0.038],
    [0.21, 0.047, 0.062, -0.047],
  ])
  g.loft(fur, [
    [0.062, 0.199, 0.162, -0.018],
    [0.117, 0.192, 0.158, -0.022],
    [0.18, 0.133, 0.133, -0.038],
    [0.211, 0.048, 0.064, -0.047],
  ])
  for (const s of [-1, 1]) {
    g.at(
      0.118 * s,
      0.031,
      0.088,
      0.42 * s,
      () => {
        g.ellipsoid(0, 0.016, 0, 0.094, 0.095, 0.077, fur)
        g.ellipsoid(-0.014 * s, 0.011, 0.067, 0.052, 0.038, 0.021, nose)
        g.ellipsoid(-0.021 * s, 0.009, 0.082, 0.036, 0.029, 0.014, 0x9d551d)
        g.ellipsoid(-0.022 * s, 0.01, 0.091, 0.024, 0.024, 0.011, 0x120f0c)
        g.ellipsoid(-0.029 * s, 0.024, 0.101, 0.009, 0.009, 0.006, white, 6)
        g.ellipsoid(-0.002 * s, 0.071, 0.052, 0.053, 0.021, 0.025, 0xf4a556)
      },
      0.04,
      -s * 0.11,
    )
    g.ellipsoid(0.14 * s, -0.071, 0.063, 0.073, 0.068, 0.099, gold)
    g.tube([s * 0.133, -0.1, 0.042], [s * 0.223, -0.173, 0.028], 0.07, 0.003, cream, 6)
  }
  // An uneven pale blaze, visible from above.
  g.loft(
    white,
    [
      [-0.019, 0.069, 0.06, 0.159],
      [0.072, 0.041, 0.04, 0.138],
      [0.144, 0.026, 0.048, 0.097, 1, 0.006],
      [0.192, 0.018, 0.036, 0.042],
      [0.218, 0.007, 0.048, -0.027],
    ],
    7,
  )
  g.at(
    0,
    -0.067,
    0.15,
    0,
    () => {
      g.loft(
        cream,
        [
          [-0.003, 0.121, 0.091],
          [0.109, 0.096, 0.077],
          [0.194, 0.081, 0.052],
          [0.205, 0.042, 0.031],
        ],
        10,
      )
    },
    1.74,
  )
  g.ellipsoid(0, -0.15, 0.232, 0.096, 0.04, 0.134, charcoal, 10)
  g.ellipsoid(0, -0.178, 0.216, 0.087, 0.036, 0.113, cream, 10)
  g.at(0, -0.185, 0.329, 0, () => g.ellipsoid(0, 0, 0, 0.048, 0.021, 0.069, 0xd86958), 0.48)
  g.loft(
    nose,
    [
      [-0.129, 0.039, 0.036, 0.341],
      [-0.091, 0.079, 0.061, 0.352],
      [-0.052, 0.072, 0.046, 0.349],
      [-0.043, 0.049, 0.037, 0.349],
    ],
    11,
  )
  g.ellipsoid(-0.019, -0.055, 0.383, 0.03, 0.007, 0.013, 0x625653, 7)
  return g.geometry()
}

function ear(side: number) {
  const g = new Form(7)
  g.loft(fur, [
    [-0.045, 0.091, 0.055],
    [0.043, 0.096, 0.057, -0.021],
    [0.142, 0.063, 0.031, -0.025, 1, side * 0.031],
    [0.251, 0.012, 0.009, -0.012, 1, side * 0.069],
  ])
  g.tri([-0.065, 0.018, 0.06], [0.066, 0.018, 0.059], [0.059 * side, 0.207, 0.015], 0xcb7956)
  g.tri([-0.048, 0.01, 0.065], [0.04, 0.017, 0.066], [0.044 * side, 0.137, 0.04], 0x7d4231)
  return g.geometry()
}
const thigh = 0.302,
  calf = 0.293,
  hock = 0.184
const frontScale = 0.855
function legs(front: boolean) {
  const top = new Form(8),
    lower = new Form(7),
    ankle = new Form(7),
    paw = new Form(7)
  top.loft(front ? gold : sable, [
    [-thigh - 0.036, 0.046, 0.045],
    [-thigh + 0.023, 0.059, 0.069],
    [-0.175, front ? 0.078 : 0.096, front ? 0.096 : 0.14, 0.018],
    [-0.065, 0.104, 0.145, 0.018],
    [0.064, 0.089, 0.119],
    [0.133, 0.045, 0.059],
  ])
  lower.loft(front ? gold : sable, [
    [-calf - 0.022, 0.035, 0.034],
    [-calf + 0.022, 0.04, 0.044],
    [-0.163, 0.048, 0.063, -0.008],
    [-0.063, 0.062, 0.079],
    [0.032, 0.047, 0.046],
  ])
  ankle.loft(cream, [
    [-hock - 0.014, 0.038, 0.032],
    [-hock + 0.027, 0.039, 0.046],
    [-0.045, 0.028, 0.036],
    [0.026, 0.037, 0.034],
  ])
  ankle.loft(gold, [
    [-0.066, 0.033, 0.039],
    [0.017, 0.041, 0.044],
  ])
  paw.ellipsoid(0, -0.024, 0.022, 0.062, 0.046, 0.083, white)
  for (let j = -1; j <= 1; j++)
    paw.ellipsoid(0.035 * j, -0.043, j === 0 ? 0.083 : 0.071, 0.028, 0.029, 0.042, cream, 6)
  return { upper: top.geometry(), lower: lower.geometry(), ankle: ankle.geometry(), paw: paw.geometry() }
}
function tail() {
  const root = new Form(8),
    end = new Form(8)
  root.loft(saddle, [
    [-0.361, 0.073, 0.066],
    [-0.209, 0.093, 0.097],
    [-0.054, 0.075, 0.087],
    [0.04, 0.048, 0.052],
  ])
  end.loft(sable, [
    [-0.259, 0.071, 0.063],
    [-0.118, 0.103, 0.097],
    [0.016, 0.079, 0.072],
  ])
  end.loft(white, [
    [-0.409, 0.012, 0.013, 0.038],
    [-0.361, 0.042, 0.041, 0.036],
    [-0.24, 0.082, 0.074],
    [-0.204, 0.083, 0.085],
  ])
  return [root.geometry(), end.geometry()]
}
function sculpt() {
  return {
    body: coat(),
    head: face(),
    ears: [ear(-1), ear(1)],
    tail: tail(),
    front: legs(true),
    back: legs(false),
  }
}
let model: ReturnType<typeof sculpt> | undefined

// Opposite diagonal pairs trot together. Each leg has a shoulder or hip,
// elbow or stifle, hock and paw. Calculate the paw path first, then fold
// the two long bones towards the correct side of the body.
export function pawStep(front: boolean, side: number, phase: number, walk: number, sit: number, base: number) {
  const t = (phase / TAU + (side > 0 ? 0.5 : 0) + (front ? 0 : 0.49) + 1) % 1
  const stance = 0.61 - 0.213 * walk
  const swing = clamp((t - stance) / (1 - stance))
  const lift = walk * Math.sin(swing * Math.PI)
  const stride = TAU / dogCadence(walk)
  const reach = stance * stride * (t < stance ? 0.5 - t / stance : -0.5 * Math.cos(swing * Math.PI))
  const z = (front ? 0.056 : -0.127) * (1 - walk) + walk * reach + (front ? 0.08 : 0.23) * sit
  const y = 0.072 + 0.172 * lift
  const footAngle = front ? -0.219 + 0.45 * lift : -0.436 - 0.64 * sit + 0.22 * lift
  const scale = front ? frontScale : 1
  const a = thigh * scale,
    b = calf * scale,
    c = hock * scale
  // The shoulder blade glides as the front paw reaches forward. Lower
  // the joint just enough to keep a planted paw touching the ground.
  const glide = reach * walk * (front ? 0.39 : 0.19)
  const offsetZ = z + Math.sin(footAngle) * c - glide
  const sole = y + Math.cos(footAngle) * c
  const anchor = Math.min(base, sole + Math.sqrt(Math.max(0, sq(a + b - 0.002) - sq(offsetZ))))
  const offsetY = anchor - sole
  const length = Math.hypot(offsetZ, offsetY)
  const sideSign = front ? 1 : -1
  const angle = (c: number) => Math.acos(clamp(c, -1, 1))
  const upper =
    -Math.atan2(offsetZ, offsetY) + sideSign * angle((sq(a) + sq(length) - sq(b)) / (2 * length * a))
  const lower = -sideSign * (Math.PI - angle((sq(a) + sq(b) - sq(length)) / (2 * a * b)))
  const joint = footAngle - upper - lower
  return { upper, lower, joint, paw: -footAngle + lift * 0.43, anchor, glide }
}

type Leg = { front: boolean; side: number; upper: T.Mesh; lower: T.Mesh; joint: T.Mesh; paw: T.Mesh }
export class Collie {
  readonly root = new T.Group()
  private body: T.Mesh
  private head: T.Mesh
  private ears: T.Mesh[] = []
  private tail: T.Mesh
  private tip: T.Mesh
  private limbs: Leg[] = []
  private mat = new T.MeshLambertMaterial({ vertexColors: true })
  private sit: number | undefined
  constructor() {
    const shapes = (model ??= sculpt())
    const join = (parent: T.Object3D, shape: T.BufferGeometry, x = 0, y = 0, z = 0) => {
      const part = new T.Mesh(shape, this.mat)
      part.castShadow = part.receiveShadow = true
      part.userData.dynamic = true
      parent.add(part)
      part.position.set(x, y, z)
      return part
    }
    this.body = join(this.root, shapes.body)
    this.head = join(this.root, shapes.head)
    this.tail = join(this.root, shapes.tail[0])
    this.tip = join(this.tail, shapes.tail[1], 0, -0.344, 0)
    for (const [i, side] of [-1, 1].entries()) {
      this.ears.push(join(this.head, shapes.ears[i], side * 0.122, 0.135, -0.038))
      for (const front of [true, false]) {
        const limb = front ? shapes.front : shapes.back
        const upper = join(this.root, limb.upper)
        const lower = join(upper, limb.lower, 0, -thigh)
        const joint = join(lower, limb.ankle, 0, -calf)
        const paw = join(joint, limb.paw, 0, -hock)
        if (front) {
          upper.scale.setScalar(frontScale)
          paw.scale.setScalar(1 / frontScale)
        }
        this.limbs.push({ front, side, upper, lower, joint, paw })
      }
    }
  }
  dispose() {
    this.mat.dispose()
  }
  pose(d: Dog, time: number, dt: number, still = false, affection = 0) {
    const { walk, stride } = d
    const waiting = d.mode === 'stay' || d.mode === 'stray'
    const want = waiting ? 1 : 0
    if (this.sit === undefined || still) this.sit = want
    const sit = (this.sit += (want - this.sit) * Math.min(1, dt * 6.1))
    const breath = Math.sin(time * 2.93)
    const bob = 0.027 * walk * Math.cos(stride * 2 - 0.2) + breath * 0.004
    const high = 0.705 + bob,
      low = 0.674 + bob - 0.343 * sit
    this.root.position.set(d.x, 0.026, d.z)
    this.root.rotation.y = d.yaw
    this.body.position.y = (high + low) * 0.5
    this.body.rotation.x = -0.044 - 0.423 * sit - 0.025 * walk * Math.sin(stride * 2)
    this.body.scale.x = 1 + 0.019 * breath
    const sniff = d.mode === 'seek' ? 0.8 + 0.093 * Math.sin(time * 10) : 0
    this.head.position.set(
      0,
      high + 0.296 - 0.118 * sniff + 0.006 * breath + 0.056 * sit,
      0.586 + 0.097 * sniff - 0.13 * sit,
    )
    this.head.rotation.set(
      sniff + 0.031 * breath - 0.069 * sit - affection * (0.187 + 0.08 * Math.sin(time * 8.74)),
      0.127 * Math.sin(time * 1.96) + 0.075 * walk * Math.sin(stride),
      -0.068 * breath - 0.103 * sit + 0.313 * affection,
    )
    this.ears[0].rotation.x = 0.14 + 0.063 * Math.sin(time * 4) - affection * 0.54
    this.ears[1].rotation.x = -0.11 + 0.42 * Math.max(0, Math.cos(time * 2.71)) ** 16
    const wag = Math.sin(time * (d.mode === 'stray' ? 4.9 : 8.42))
    this.tail.position.set(0, low + 0.066, -0.464)
    this.tail.rotation.set(
      1.04 + 0.31 * walk - 0.115 * sit,
      0.29 + (0.353 + 0.336 * affection) * wag + 0.38 * sit,
      0.14,
      'YXZ',
    )
    this.tip.rotation.x = 0.45 + 0.17 * Math.cos(time * 4.21) + sit * 0.39
    this.tip.rotation.y = wag * 0.39 + 0.21 * sit
    for (const l of this.limbs) {
      const y = l.front ? high : low
      const a = pawStep(l.front, l.side, stride, walk, sit, y)
      l.upper.position.set(l.side * 0.135, a.anchor, (l.front ? 0.317 : -0.366) + a.glide)
      l.upper.rotation.x = a.upper
      l.lower.rotation.x = a.lower
      l.joint.rotation.x = a.joint
      l.paw.rotation.x = a.paw
    }
  }
}
