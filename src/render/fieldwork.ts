import type { BufferGeometry, Mesh } from 'three'
import type { FieldAction } from '../game/state'
import type { V } from './geometry'
import { Form } from './sculpt'
import { blend, ease, envelope, type Motion } from './motion'
import { gripPosition } from './gestures'

export const actionTime: Record<FieldAction, number> = {
  search: 1.17,
  drop: 1.08,
  gather: 1.69,
  pour: 1.93,
  cook: 2.06,
  build: 1.79,
  make: 1.57,
  hand: 1.37,
  lamp: 1.62,
  call: 1.29,
  wake: 2.09,
}
function greens(g: Form) {
  for (let i = 0; i < 8; i++) {
    g.at(
      0,
      0,
      0,
      i * 2.41,
      () => {
        const end = 0.166 + 0.06 * (i % 3)
        g.tube([0, -0.119, 0], [0, end, 0.083], 0.009, 0.005, 0x7c9233, 5)
        g.ellipsoid(0, end * 0.71, 0.077, 0.028, 0.067, 0.022, i % 2 ? 0x97bd46 : 0x668632, 6)
        if (i % 2) g.orb(0, end, 0.083, 0.036, 0.026, 0.042, 0xffc442, 1)
      },
      (i % 3) * 0.239,
    )
  }
}
function tin(g: Form) {
  g.tube([0, -0.178, 0], [0, 0.044, 0], 0.106, 0.118, 0x56878e, 11)
  g.tube([0, 0.028, 0], [0, 0.052, 0], 0.123, 0.122, 0xc3d6c8, 11)
  g.tube([0, 0.054, 0], [0, 0.057, 0], 0.101, 0.101, 0x1f4459, 11)
  g.tube([0, -0.116, 0.088], [0, 0.063, 0.326], 0.039, 0.021, 0x4b7f84, 9)
  g.tube([0, 0.053, 0.316], [0, 0.099, 0.363], 0.026, 0.052, 0xccb770, 9)
  g.tube([0, 0.02, -0.085], [0, -0.04, -0.201], 0.019, 0.017, 0x38514f, 7)
  g.tube([0, -0.04, -0.201], [0, -0.126, -0.098], 0.018, 0.021, 0x38514f, 7)
}
function lantern(g: Form) {
  g.tube([0, -0.301, 0], [0, -0.269, 0], 0.101, 0.097, 0x393226, 10)
  g.tube([0, -0.271, 0], [0, -0.127, 0], 0.072, 0.064, 0xffcf52, 9)
  g.tube([0, -0.127, 0], [0, -0.089, 0], 0.113, 0.058, 0x413420, 10)
  for (const s of [-1, 1]) {
    g.tube([s * 0.081, -0.292, 0], [s * 0.081, -0.1, 0], 0.009, 0.009, 0x503523, 5)
    g.tube([s * 0.069, -0.11, 0], [s * 0.044, 0, 0], 0.011, 0.011, 0x443322, 5)
  }
  g.tube([-0.055, 0, 0], [0.055, 0, 0], 0.017, 0.017, 0xae7947, 6)
}
function spoon(g: Form) {
  g.tube([0, -0.332, 0.017], [0, 0.121, 0], 0.015, 0.022, 0x875631, 7)
  g.ellipsoid(0, -0.329, 0.018, 0.049, 0.073, 0.013, 0xc28545)
}
function parcel(g: Form) {
  g.block(0, 0, 0, 0.291, 0.221, 0.183, 0xb08a52, 0.144)
  for (const s of [-1, 1]) g.box(0.086 * s, 0, 0, 0.027, 0.223, 0.189, 0x624426)
  g.box(0, 0.011, 0, 0.299, 0.022, 0.187, 0x47321c)
  g.box(0.021, 0.059, 0.096, 0.077, 0.036, 0.007, 0xeed897)
}
const plans = { greens, tin, lantern, spoon, parcel }
type Part = keyof typeof plans
const models: Partial<Record<Part, BufferGeometry>> = {}
export type Carry = { item: Part; offset: V; tilt: V; scale: number }
export function attach(part: Carry, prop: Mesh, upper: Mesh, fore: Mesh) {
  if (!models[part.item]) {
    const g = new Form()
    plans[part.item](g)
    models[part.item] = g.geometry()
  }
  prop.geometry = models[part.item]!
  prop.visible = part.scale > 0.02
  prop.rotation.set(...part.tilt)
  prop.scale.setScalar(part.scale)
  gripPosition(prop.position, upper, fore)
  prop.position.x += part.offset[0]
  prop.position.y += part.offset[1]
  prop.position.z += part.offset[2]
}

export type FieldPose = Motion & { carry?: Carry }
export function fieldPose(name: FieldAction, t: number): FieldPose {
  const hold = (a: number, b: number, c: number, d: number) => envelope(t, a, b, c, d)
  const active = hold(0, 0.247, 0.769, 1)
  const crouch = hold(0.02, 0.32, 0.624, 0.963)
  const lift = ease(0.426, 0.807, t)
  const stroke = Math.cos(17.71 * t)
  const roll = Math.sin(17.71 * t)
  const brace: Motion['right'] = { at: [-0.291, 0.699, 0.38], weight: crouch }
  const parcel = (scale: number): Carry => ({
    item: 'parcel',
    offset: [-0.116, 0.021, 0.015],
    tilt: [-0.12, 0, 0.075],
    scale,
  })
  switch (name) {
    case 'search':
    case 'drop': {
      const up = name === 'drop' ? 1 - lift : lift
      const grip = blend([0.151, 0.568, 0.694], [0.153, 1.377, 0.338], up)
      return {
        kneel: crouch * 0.73,
        bend: crouch * 0.474,
        pitch: 0.175 * active,
        look: 0.13 * crouch,
        left: { at: grip, weight: active },
        right: { at: [grip[0] - 0.272, grip[1], grip[2]], weight: active },
        carry: parcel(name === 'drop' ? hold(0.13, 0.232, 0.437, 0.557) : hold(0.366, 0.453, 0.808, 0.957)),
      }
    }
    case 'gather': {
      const pluck = hold(0.143, 0.345, 0.663, 0.917)
      return {
        kneel: crouch,
        bend: 0.746 * crouch - 0.117 * lift * active,
        pitch: 0.146 * active,
        twist: 0.135 * pluck,
        lean: -0.145 * pluck,
        left: { at: blend([0.342, 0.324, 0.74], [0.293, 1.32, 0.504], lift), weight: active },
        right: brace,
        carry: {
          item: 'greens',
          offset: [-0.023, 0, 0.034],
          tilt: [0.261 - 0.49 * crouch, 0.325 * stroke, roll * 0.165],
          scale: hold(0.37, 0.471, 0.817, 0.937),
        },
      }
    }
    case 'build': {
      const press = hold(0.21, 0.312, 0.661, 0.793) * (0.5 + 0.5 * stroke)
      return {
        kneel: crouch,
        bend: 0.496 * crouch + 0.179 * press,
        twist: 0.151 * press,
        look: 0.13 * press,
        pitch: 0.155 * crouch,
        left: { at: [0.24, 0.628 - 0.22 * press, 0.757], weight: active },
        right: { at: [-0.156, 0.548, 0.795], weight: active },
      }
    }
    case 'cook': {
      const turn = 22.7 * t
      return {
        kneel: 0.902 * crouch,
        bend: crouch * 0.311,
        pitch: 0.216 * crouch,
        tilt: 0.07 * stroke * active,
        left: {
          at: [0.14 + 0.112 * Math.cos(turn), 1.02 + 0.032 * roll, 0.721 + 0.096 * Math.sin(turn)],
          weight: active,
        },
        right: brace,
        carry: {
          item: 'spoon',
          offset: [-0.048, 0.011, 0.026],
          tilt: [-0.71 - 0.123 * stroke, 0, 0.175 * roll],
          scale: active,
        },
      }
    }
    case 'pour': {
      const pour = hold(0.181, 0.422, 0.611, 0.867)
      return {
        bend: 0.285 * active,
        pitch: 0.243 * active,
        twist: -0.153 * pour,
        left: { at: [0.138, 1.313 + 0.123 * pour, 0.542], weight: active },
        right: { at: [-0.062, 1.171 - 0.063 * pour, 0.722], weight: active },
        carry: {
          item: 'tin',
          offset: [-0.091, -0.073, 0.101],
          tilt: [0.947 * pour - 0.23, 0.09, 0],
          scale: active,
        },
      }
    }
    case 'hand':
    case 'make': {
      const work = name === 'make'
      const extend = work ? 0.067 * stroke : 0.299 * crouch
      return {
        bend: 0.104 * active,
        pitch: (work ? 0.358 : 0.101) * active,
        tilt: 0.097 * active,
        twist: 0.07 * roll * active,
        left: { at: [0.153, 1.411, 0.459 + extend], weight: active },
        right: { at: [-0.124, 1.416 + (work ? 0.088 * roll : 0), 0.44 + extend], weight: active },
        carry: parcel(work ? active : hold(0.138, 0.247, 0.454, 0.622)),
      }
    }
    case 'call':
    case 'lamp': {
      const raise = name === 'lamp'
      const above = hold(0.091, 0.301, 0.617, 0.887)
      return {
        look: 0.241 * active,
        pitch: (raise ? -0.123 : 0.153) * active,
        twist: -0.21 * active,
        lean: 0.105 * active,
        left: {
          at: raise ? [0.407, 2.061, 0.539] : [0.49, 1.953 + 0.217 * stroke, 0.539 + 0.064 * roll],
          weight: active,
        },
        carry: raise
          ? {
              item: 'lantern',
              offset: [-0.013, 0, 0.071],
              tilt: [0.072 * roll, -0.124, 0.083 * stroke],
              scale: above,
            }
          : undefined,
      }
    }
    case 'wake':
      return {
        bend: -0.191 * active,
        twist: 0.096 * active,
        look: -0.17 * active,
        blink: 0.734 * active,
        pitch: -0.139 * active,
        left: { at: [0.418, 2.369, 0.24], weight: active },
        right: { at: [-0.452, 2.334, 0.275], weight: active },
      }
  }
}
