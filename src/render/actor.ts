import * as T from 'three'
import { Geo, tint, type V } from './geometry'

const black = 0x231f1c,
  strap = 0x553622,
  red = 0xd83b14,
  denim = 0x364047,
  skin = 0xd59764
const shirts = [0x6c827d, 0x914730, 0x625d4e, 0x752e25, 0xb6aba0, 0x3b5566]
const trousers = [0x312c2b, 0x314453, 0x3a3831, 0x514534, 0x2d3735, 0x423b32]
const flesh = [0x9faa79, 0xaea787, 0x9d9e79, 0x80946b, 0xa9a283, 0x9e9774]
const blood = 0x681c12
const sides = [-1, 1]
export type Pose = {
  yaw: number
  x: number
  z: number
  stride: number
  walk: number
  swing: number
  hurt: number
  down: number
  crouch?: boolean
  armed?: boolean
  running?: boolean
  time: number
}

type Rig = {
  torso: T.BufferGeometry
  head: T.BufferGeometry
  arms: T.BufferGeometry[]
  legs: T.BufferGeometry[]
  calves: T.BufferGeometry[]
  forearms: T.BufferGeometry[]
  tool: T.BufferGeometry
}
export function makeRig(skinId: number): Rig {
  const hero = skinId < 0,
    shirt = hero ? red : shirts[skinId],
    pants = hero ? denim : trousers[skinId],
    face = hero ? skin : flesh[skinId]
  const body = new Geo(),
    head = new Geo(),
    tool = new Geo()
  const arms: T.BufferGeometry[] = [],
    legs: T.BufferGeometry[] = [],
    calves: T.BufferGeometry[] = [],
    forearms: T.BufferGeometry[] = []
  body.block(0, 0.037, 0, 0.539, 0.252, 0.399, pants, 0.37)
  body.block(0, 0.401, 0, 0.604, 0.681, 0.428, shirt, 0.44, 0.086, 1.14)
  body.block(0, 0.161, 0, 0.61, 0.118, 0.45, hero ? strap : tint(shirt, 0.67), 0.38)
  body.block(0, 0.721, 0.031, 0.258, 0.221, 0.26, tint(face, 0.74))
  if (hero) {
    body.box(0, 0.138, 0.227, 0.133, 0.092, 0.028, 0xe2b571)
    body.box(0, 0.44, 0.231, 0.029, 0.453, 0.016, 0x57342c)
    body.block(0, 0.712, -0.042, 0.718, 0.233, 0.603, 0x9b2713, 0.6)
    body.block(0, 0.755, -0.059, 0.713, 0.212, 0.618, 0xfb501d, 0.42, 0.086)
    // Leather harness and a canvas pack with rolled blanket.
    body.block(0, 0.441, -0.382, 0.604, 0.668, 0.381, 0x706532, 0.396, 0.119, 0.961)
    body.block(0, 0.383, -0.561, 0.484, 0.352, 0.156, 0x908049, 0.26)
    body.block(0, 0.592, -0.545, 0.541, 0.143, 0.135, 0x514528, 0.26)
    body.tube([-0.39, 0.794, -0.399], [0.39, 0.794, -0.399], 0.152, 0.152, 0x858054, 10)
    body.tube([-0.404, 0.794, -0.399], [0.409, 0.794, -0.399], 0.092, 0.091, 0x585335, 9)
    for (const s of sides) {
      body.tube([0.186 * s, 0.794, -0.399], [0.259 * s, 0.794, -0.399], 0.16, 0.16, 0x44311c, 9)
      body.box(0.157 * s, 0.416, -0.639, 0.059, 0.336, 0.036, strap)
      body.box(0.157 * s, 0.467, -0.658, 0.068, 0.061, 0.027, 0xceaa6a)
      body.block(0.256 * s, 0.608, 0.042, 0.093, 0.398, 0.465, 0x46371d, 0.38)
      body.box(0.256 * s, 0.562, 0.282, 0.111, 0.083, 0.023, 0xa49861)
      body.block(0.337 * s, 0.196, -0.086, 0.14, 0.219, 0.215, 0x624628)
    }
  } else {
    body.block(0.082, 0.512, 0.218, 0.266, 0.311, 0.04, blood, 0.46)
    body.box(-0.136, 0.37, 0.221, 0.068, 0.25, 0.027, 0x53302a)
    body.box(0.182, 0.287, 0.231, 0.051, 0.16, 0.022, blood)
    body.block(0.186, 0.537, -0.212, 0.182, 0.19, 0.086, blood, 0.23)
    body.box(0.069, 0.414, -0.235, 0.128, 0.139, 0.052, 0x42231f)
    body.block(0, 0.682, 0.017, 0.52, 0.118, 0.415, tint(shirt, 0.54))
  }
  head.block(0, 0.242, 0, 0.501, 0.521, 0.489, face, 0.42, 0.121, 1.06)
  const hair = hero ? 0x422718 : [0x484337, 0x443a2b, 0x37281b, 0x635339, 0x60584c, 0x3b342b][skinId]
  if (hero || (skinId !== 0 && skinId !== 4)) {
    head.block(0, 0.402, -0.039, 0.552, 0.241, 0.514, hair, 0.48)
    head.block(0, 0.254, -0.162, 0.509, 0.334, 0.215, hair, 0.39)
    for (let i = 0; i < 5; i++)
      head.block((i - 2) * 0.101, 0.533, -0.032 + i * 0.022, 0.126, 0.095 + (i % 3) * 0.039, 0.307, hair, 0.44)
  }
  for (const s of sides) {
    head.block(0.245 * s, 0.229, 0.019, 0.086, 0.144, 0.122, tint(face, 0.89))
    head.box(0.115 * s, 0.225, 0.247, 0.103, 0.071, 0.024, hero ? black : 0x393126)
    if (!hero) head.box(0.107 * s, 0.216, 0.263, 0.058, 0.04, 0.013, 0xffc459)
    head.box(0.11 * s, 0.28, 0.263, 0.156, 0.035, 0.041, hair)
  }
  head.block(0, 0.162, 0.267, 0.114, 0.091, 0.099, tint(face, 0.88))
  if (hero) {
    head.block(0, 0.061, 0.08, 0.507, 0.216, 0.44, 0x3b2319, 0.51, 0.147)
    head.box(0, 0.081, 0.308, 0.137, 0.029, 0.023, 0x895037)
    head.block(0, 0.485, 0, 0.611, 0.291, 0.581, 0xc92a10, 0.422, 0.175, 0.884)
    head.block(0, 0.39, 0.299, 0.552, 0.069, 0.353, 0xee3f17, 0.41)
    head.box(0, 0.476, 0.288, 0.22, 0.131, 0.026, 0xe9cb8c)
    head.box(0, 0.624, 0, 0.077, 0.049, 0.077, 0x812414)
    head.box(0, 0.428, -0.293, 0.242, 0.073, 0.021, 0x612819)
  } else {
    head.box(0, 0.062, 0.241, 0.184, 0.09, 0.03, blood)
    head.block(0.145, 0.093, 0.204, 0.109, 0.144, 0.09, 0x581e15)
    head.block(-0.214, 0.406, 0.033, 0.097, 0.158, 0.246, blood)
    if (skinId === 5) {
      head.block(0, 0.495, 0, 0.61, 0.268, 0.601, 0xd78817, 0.53, 0.136, 0.885)
      head.block(0, 0.418, 0.069, 0.679, 0.075, 0.705, 0xf9b623, 0.55)
      head.box(0, 0.633, 0, 0.068, 0.084, 0.445, 0xe79513)
      body.block(0, 0.268, 0, 0.649, 0.111, 0.477, 0xce9723, 0.374)
      for (const s of sides) body.box(0.182 * s, 0.476, -0.234, 0.088, 0.542, 0.027, 0xdab244)
    }
    if (skinId === 3) {
      head.tube([0, 0.491, -0.142], [0, 0.331, -0.474], 0.13, 0.081, hair, 7)
      body.block(0, 0.34, 0, 0.593, 0.144, 0.46, 0x452c25, 0.37)
    }
    if (skinId === 4) head.block(0, 0.46, 0, 0.557, 0.153, 0.425, 0xb2ab8d, 0.4)
    if (skinId === 0) head.block(0, 0.456, -0.05, 0.43, 0.134, 0.364, 0x686451, 0.62)
  }
  for (const s of sides) {
    const arm = new Geo(),
      leg = new Geo(),
      calf = new Geo(),
      fore = new Geo()
    leg.block(0, -0.187, 0, 0.25, 0.459, 0.318, pants, 0.36, 0.105, 0.947)
    leg.block(0, -0.333, 0.067, 0.239, 0.198, 0.272, tint(pants, 1.11))
    if (hero) leg.block(0.127 * s, -0.18, 0, 0.076, 0.193, 0.22, 0x4c503e)
    calf.block(0, -0.169, -0.014, 0.215, 0.396, 0.26, pants, 0.468, 0.087, 1.087)
    calf.block(0, -0.324, 0.01, 0.232, 0.249, 0.29, hero ? 0x442f20 : 0x332d26, 0.32)
    calf.block(0, -0.414, 0.07, 0.254, 0.202, 0.425, 0x34291f, 0.32)
    calf.block(0, -0.487, 0.069, 0.264, 0.071, 0.435, 0x211e1b, 0.3)
    if (!hero && s > 0) calf.block(0, -0.18, 0.083, 0.176, 0.156, 0.131, blood)
    arm.block(0, -0.115, 0, 0.251, 0.397, 0.29, shirt, 0.38, 0.141, 0.938)
    if (hero) {
      arm.block(0, -0.216, 0, 0.259, 0.067, 0.287, 0xee631d, 0.34)
      fore.block(0, -0.134, 0, 0.217, 0.317, 0.228, shirt, 0.35, 0.064, 0.986)
      fore.block(0, -0.26, 0, 0.207, 0.102, 0.229, 0x593925, 0.379)
    } else {
      arm.block(0, -0.275, 0.014, 0.214, 0.123, 0.244, tint(shirt, 0.64))
      fore.block(0, -0.146, 0, 0.176, 0.369, 0.192, face, 0.36, 0.084, 0.937)
      fore.block(0.007, -0.196, 0.06, 0.16, 0.151, 0.104, blood)
    }
    fore.block(0, -0.351, 0.017, 0.175, 0.201, 0.195, hero ? 0x3e3022 : face, 0.462)
    if (!hero) fore.box(0, -0.45, 0.043, 0.155, 0.099, 0.101, tint(face, 0.74))
    arms.push(arm.geometry())
    legs.push(leg.geometry())
    calves.push(calf.geometry())
    forearms.push(fore.geometry())
  }
  if (hero) {
    tool.tube([0, -0.04, -0.277], [0, -0.04, 0.872], 0.045, 0.046, 0xad713b, 7)
    tool.tube([0, -0.04, -0.28], [0, -0.04, 0.13], 0.053, 0.054, 0x573423, 7)
    tool.block(0, 0.025, 0.804, 0.139, 0.29, 0.201, 0xb83118, 0.072)
    tool.block(0, -0.17, 0.815, 0.122, 0.181, 0.277, 0xdf411d, 0.11, 0.053, 0.71)
    tool.block(0, -0.28, 0.827, 0.075, 0.093, 0.348, 0xe5dfca, 0.08, 0.058, 0.7)
  }
  return { torso: body.geometry(), head: head.geometry(), arms, legs, calves, forearms, tool: tool.geometry() }
}
export class Actor {
  root = new T.Group()
  private body: T.Mesh
  private head: T.Mesh
  private legs: T.Mesh[] = []
  private arms: T.Mesh[] = []
  private forearms: T.Mesh[] = []
  private calves: T.Mesh[] = []
  private tool?: T.Mesh
  private mat: T.MeshLambertMaterial
  constructor(
    rig: Rig,
    private hero: boolean,
  ) {
    const mat = (this.mat = new T.MeshLambertMaterial({ vertexColors: true }))
    const join = (parent: T.Object3D, geo: T.BufferGeometry, ...v: V) => {
      const part = new T.Mesh(geo, mat)
      part.userData.survivor = hero
      part.castShadow = part.receiveShadow = true
      parent.add(part)
      part.position.set(...v)
      return part
    }
    this.body = join(this.root, rig.torso, 0, 0.914, 0)
    this.head = join(this.body, rig.head, 0, 0.794, 0.043)
    for (let i = 0; i < 2; i++) {
      const sign = i * 2 - 1
      const leg = join(this.root, rig.legs[i], sign * 0.155, 0.907, 0)
      const arm = join(this.body, rig.arms[i], sign * 0.394, 0.638, 0)
      this.legs.push(leg)
      this.arms.push(arm)
      this.calves.push(join(leg, rig.calves[i], 0, -0.387, 0))
      this.forearms.push(join(arm, rig.forearms[i], 0, -0.293, 0))
    }
    if (hero) this.tool = join(this.forearms[0], rig.tool, 0, -0.344, 0.018)
  }
  dispose() {
    // Geometry is shared by all characters of the same skin.
    this.mat.dispose()
  }
  pose(p: Pose) {
    const { hero, root, body, head } = this
    const wave = Math.sin(p.stride) * p.walk,
      breathe = Math.sin(p.time * (hero ? 2.5 : 3.2) + p.stride)
    const hit = Math.sin(Math.PI * p.swing),
      lean = hero ? (p.crouch ? 0.59 : 0.061) + p.walk * 0.135 : 0.32 + 0.083 * breathe
    const drop = p.crouch ? 0.24 : 0
    root.position.set(p.x, p.down * 0.35, p.z)
    root.rotation.set(-p.down * 1.59 - p.hurt * 0.23, p.yaw, 0, 'YXZ')
    body.position.y = 0.914 + Math.abs(wave) * 0.073 + breathe * 0.013 - drop
    body.rotation.set(lean + hit * 0.239, wave * 0.136 + (hero ? 0.51 : 0) * hit, 0.03 * wave)
    head.rotation.set(-lean * 0.76 + 0.039, -body.rotation.y, hero ? 0 : 0.119 + 0.056 * breathe)
    this.mat.emissive.setRGB(p.hurt * 0.93, p.hurt * 0.29, p.hurt * 0.19)
    for (let i = 0; i < 2; i++) {
      const sign = i * 2 - 1,
        step = wave * sign
      this.legs[i].position.y = body.position.y - 0.008
      this.legs[i].rotation.set(
        -0.155 - step * (p.running ? 0.88 : 0.584) - drop * 2.45,
        0,
        sign * (0.095 + drop),
      )
      this.calves[i].rotation.x = 0.29 + Math.max(0, Math.cos(p.stride) * sign) * 0.58 * p.walk + drop * 4.27
      if (hero) {
        const ready = i === 0 && p.armed
        this.arms[i].rotation.set(
          ready ? -0.25 + step * 0.324 + hit * 0.42 : 0.046 + step * 0.62 - hit * 0.67,
          ready ? hit * 1.55 : 0,
          sign * (0.159 + hit * 0.34),
        )
        this.forearms[i].rotation.x = ready ? -0.72 - hit * 0.36 : -0.38 - 0.42 * p.walk - hit * 0.24
      } else {
        this.arms[i].rotation.set(
          -1.184 + step * 0.272 - 0.261 * sign + 0.143 * breathe - hit * 0.76,
          0,
          sign * (0.233 + 0.068 * breathe),
        )
        this.forearms[i].rotation.x = -0.437 - 0.126 * sign - hit * 0.29
      }
    }
    if (this.tool) {
      this.tool.visible = !!p.armed
      this.tool.rotation.set(0.35 + hit * 0.49, -0.71 + hit * 0.86, -0.54)
    }
    root.visible = true
  }
}
