import type { SetName } from '../../game/screenplay'
import type { V } from '../geometry'
import { ease, envelope, blend, mix, type Motion } from '../motion'

export type Lens = {
  // Camera anchor in screen fractions, field height in metres.
  x: number
  height: number
  field: number
  yaw: number
  tilt: number
}
type Item = { at: V; rotation: V; visible?: boolean }
export type Take = {
  lens: Lens
  motion: Motion
  prop?: Item
  hinge?: number
  light?: number
  travel?: number
  walk?: number
  touch?: number
}
const plus = (v: V, a: number, b: number, c: number): V => [v[0] + a, v[1] + b, v[2] + c]
const talking = (t: number) => 0.55 + 0.24 * Math.cos(t * 29) + 0.19 * Math.sin(t * 15.7)
const wave = (t: number, delay: number) => Math.sin(t * 2.35 + delay)

// All curves run on the story clock. Rewinding a scene needs no physics
// warm-up or intermediate frames, even for the wave of a dangling key.
export function blocking(name: SetName, t: number, companion = false): Take {
  const easeAt = (start: number, end: number) => ease(start, end, t)
  const hold = (a: number, b: number, c: number, d: number) => envelope(t, a, b, c, d)
  const breath = wave(t, 0)
  switch (name) {
    case 'arrival':
    case 'ridge': {
      const home = name === 'ridge'
      const step = home ? 0 : 1 - easeAt(1.74, 2.63)
      // Integral of the cubic stop, so the sign passes at the pace of the boots.
      const u = Math.max(0, Math.min(1, (t - 1.74) / 0.89))
      const distance = home ? 0 : 1.29 * (Math.min(t, 1.74) + 0.89 * (u - u ** 3 + 0.5 * u ** 4))
      const reach = home ? 0 : hold(1.18, 1.91, 2.38, 2.99)
      const time = home ? t + 2.897 : t
      const up = ease(3.66, 5.24, time)
      const down = ease(6.68, 7.86, time)
      const lift = up * (1 - down)
      const draw = ease(3.14, 3.75, time)
      const clutch = draw * ease(8.35, 7.83, time)
      const pocket: V = [0.197, 1.129, 0.205]
      const top: V = [0.239 + 0.013 * breath, 1.72 + 0.011 * wave(t, -0.5), 0.56]
      const key: V = plus(
        blend(pocket, top, lift),
        0.102 * Math.sin(lift * Math.PI),
        0,
        0.19 * Math.sin(lift * Math.PI),
      )
      const brim: V = [0.129, 0.97, 0.28]
      const fingers = plus(key, 0.017, 0.096, 0)
      const spin = Math.sin((time - 4.3) * 8.45) * Math.exp(-Math.abs(time - 4.7) * 1.72)
      const attention = hold(home ? 0.47 : 3.06, home ? 1.95 : 4.31, home ? 3.46 : 6.14, home ? 4.61 : 7.34)
      const towards = home ? easeAt(3.93, 7.76) : easeAt(2.12, 5.5)
      const approach = home ? 1 - towards : easeAt(1.41, 5.8)
      return {
        lens: {
          x: home && companion ? mix(0.545, 0.69, approach) : 0.691,
          height: mix(home ? 1.208 : 1.298, 1.748, approach),
          field: mix(home ? 2.608 : 2.589, 1.312, approach),
          yaw: home ? 1.109 + towards * 1.295 : 0.665 + 0.416 * towards,
          tilt: mix(0.057, 0.137, approach),
        },
        motion: {
          look: 0.342 * attention - 0.32 * reach - 0.49 * easeAt(home ? 3.81 : 6.13, home ? 5.61 : 7.54),
          pitch: 0.382 * attention - 0.104 * reach - 0.066 * easeAt(home ? 3.6 : 6.21, home ? 5 : 7.3),
          blink: hold(1.84, 1.96, 2.07, 2.39) * 0.48,
          twist: 0.093 * attention,
          tilt: 0.097 * attention,
          gaze: attention * 0.75,
          left: { at: reach > 0 ? brim : fingers, weight: reach + clutch, chest: reach > 0 },
          speak: home ? talking(t) * hold(0.37, 0.64, 2.71, 2.96) : 0,
        },
        prop: {
          at: key,
          rotation: [0.34 * spin, 0.84 + 0.26 * wave(t, 0.51), -0.42 * spin + 0.071 * wave(t, 0.46)],
          visible: time > 3.62 && time < 7.84,
        },
        walk: step,
        travel: distance,
      }
    }
    case 'receiver': {
      const knee = easeAt(0.16, 1.34)
      const swing = easeAt(1.13, 2.08)
      const take = easeAt(1.94, 2.47)
      const raised = easeAt(2.39, 3.61)
      const listen = easeAt(4.59, 5.48)
      const lower = easeAt(6.58, 7.86)
      const closer = easeAt(1.9, 4.79)
      const from: V = [0.135, 0.449, 0.737],
        to: V = [0.113, 1.254, 0.508]
      const call = blend(to, [0.216, 1.429, 0.112], listen)
      const up = blend(from, call, raised)
      const at = plus(
        blend(up, [0.32, 0.963, 0.592], lower),
        0.073 * Math.sin(raised * Math.PI),
        0.01 * breath * raised,
        0.058 * Math.sin(raised * Math.PI),
      )
      const hand = plus(at, 0.067, -0.035, 0)
      const pointing = hold(0.61, 1.12, 1.77, 2.44)
      const lid: V = [-0.178, 0.59 + 0.547 * Math.sin(1.15 * swing), 1.187 - 0.574 * Math.cos(1.15 * swing)]
      return {
        lens: {
          x: 0.719,
          height: 1.31 - 0.251 * knee + 0.172 * raised,
          field: 2.54 - 0.536 * knee - 0.62 * closer,
          yaw: 1.183 - 0.422 * closer,
          tilt: 0.257 - 0.184 * closer,
        },
        motion: {
          kneel: knee,
          bend: 0.403 * hold(0.08, 1.3, 2.5, 3.74) + 0.036 * listen,
          pitch: 0.185 * knee - 0.216 * raised + 0.17 * lower,
          look: 0.23 * take - 0.51 * listen + 0.285 * lower,
          right: { at: blend([-0.205, 0.878, 0.419], lid, pointing), weight: knee },
          left: { at: blend([0.256, 0.704, 0.48], hand, take), weight: easeAt(1.13, 2.08) },
          blink: hold(5.82, 6.11, 6.37, 6.79) * 0.96,
          tilt: 0.209 * listen - 0.15 * lower,
          gaze: -0.62 * listen,
          speak: talking(t) * (hold(3.18, 3.38, 3.93, 4.12) + hold(4.22, 4.31, 4.65, 4.82)),
        },
        prop: {
          at,
          rotation: [
            1.472 * (1 - raised) - 0.215 * raised - 0.43 * lower,
            0.395 + listen * 1.014,
            -0.116 + 0.116 * listen,
          ],
        },
        hinge: 1.84 * swing,
      }
    }
    case 'garage':
    case 'clinic': {
      const clinic = name === 'clinic'
      const lift = easeAt(clinic ? 1.11 : 2.68, clinic ? 2.51 : 4.12)
      const setDown = easeAt(7.51, 8.91)
      const paper = lift * (1 - setDown)
      const bend = hold(0.15, 0.96, clinic ? 1.29 : 2.64, clinic ? 2.67 : 4.26)
      const trace = hold(3.86, 4.71, 6.23, 7.43)
      const slide = easeAt(4.76, 6.23)
      const rest: V = clinic ? [0.124, 1.038, 0.742] : [0.491, 1.024, 0.808]
      const at = blend(rest, [0.089 + 0.011 * breath, 1.597 + 0.009 * breath, 0.604], paper)
      const tilt = 1.565 - 1.126 * paper
      const hand = plus(at, clinic ? 0.185 : 0.141, -0.055 * paper, -0.093 + 0.097 * paper)
      const lookUp = easeAt(6.96, 8.31)
      const touch = hold(0.449, 1.34, 2.11, 3.48)
      const chip: V = [0.124, 1.156, 0.546]
      // Cut behind the reader as their finger follows the last line.
      const insert = clinic && t >= 3.33 && t < 6.82
      const face = clinic ? 1.002 : 0.875
      return {
        lens: insert
          ? { x: 0.948, height: 1.773, field: 0.938, yaw: 2.488 + 0.124 * slide, tilt: 0.455 }
          : {
              x: 0.69,
              height: 1.49 + 0.197 * paper,
              field: 1.97 - 0.535 * easeAt(0.73, 6.12) + 0.31 * setDown,
              yaw: face + 0.305 * easeAt(0, 7),
              tilt: 0.374 - 0.22 * lift,
            },
        motion: {
          bend: 0.244 * bend + 0.191 * setDown,
          twist: -0.078 * bend,
          pitch: 0.461 - 0.164 * bend - 0.16 * paper - 0.455 * lookUp,
          look: (clinic ? 0.072 : 0.231) + 0.066 * Math.sin(t * 3.14) - 0.496 * lookUp,
          gaze: 0.59 * Math.sin(t * 3.14),
          blink: 0.76 * hold(6.4, 6.63, 6.72, 6.96),
          tilt: -0.128 * trace,
          left: { at: hand, weight: hold(clinic ? 0.07 : 1.58, clinic ? 1.05 : 2.53, 8.55, 9.24) },
          right: clinic
            ? {
                at: blend(
                  plus(at, -0.171, -0.053, -0.037),
                  plus(at, -0.108 + 0.242 * slide, -0.087, -0.114),
                  trace,
                ),
                weight: hold(0.09, 1.15, 8.36, 9.1),
              }
            : {
                at: blend(chip, plus(at, -0.148, -0.078, -0.046), lift),
                weight: Math.max(touch, hold(2.51, 3.91, 7.22, 8.29)),
              },
        },
        prop: { at, rotation: [tilt, 0.034 - 0.093 * paper, -0.06 + 0.042 * breath * paper] },
      }
    }
    case 'barley': {
      const knee = easeAt(0.14, 1.26)
      const reach = hold(0.81, 1.83, 5.87, 6.68)
      const pat = easeAt(2.4, 3.02)
      const scratch = Math.sin(t * 8.74) * hold(2.89, 3.46, 5.52, 6)
      const at = blend([0.195, 0.974, 0.713], [0.252, 1.261 + 0.02 * scratch, 0.911 + 0.068 * scratch], pat)
      return {
        lens: {
          x: 0.747,
          height: 1.334 - 0.371 * knee,
          field: 2.504 - 0.633 * easeAt(0.5, 3.59),
          yaw: 1.146 + 0.304 * easeAt(0.5, 5.8),
          tilt: 0.142 - 0.071 * knee,
        },
        motion: {
          kneel: knee,
          bend: 0.267 * knee - 0.12 * pat,
          pitch: 0.316 - 0.239 * knee,
          look: 0.221 * knee,
          tilt: -0.127 * pat,
          speak: talking(t) * hold(3.63, 3.8, 4.83, 5.1),
          right: { at: [-0.184, 0.811, 0.347], weight: knee },
          left: { at, weight: reach },
        },
        touch: reach * pat,
      }
    }
    case 'signal': {
      const press = hold(0.328, 1.593, 2.181, 3.035)
      const push = hold(1.53, 1.75, 1.986, 2.31)
      const listen = easeAt(2.73, 3.47)
      const light = easeAt(1.69, 2.09) * (1 - 0.81 * hold(2.13, 2.206, 2.295, 2.396))
      return {
        lens: {
          x: 0.742,
          height: 1.479 + listen * 0.201,
          field: 1.958 - 0.45 * easeAt(1.28, 6.51),
          yaw: 1.65 - 0.544 * easeAt(1.41, 5.96),
          tilt: 0.239 - 0.137 * listen,
        },
        motion: {
          bend: 0.268 * press,
          twist: -0.24 * listen,
          pitch: 0.313 - 0.227 * press - 0.435 * listen,
          look: -0.317 * light + 0.94 * listen,
          gaze: hold(2.61, 2.8, 4.43, 5.66),
          blink: hold(2.16, 2.3, 2.4, 2.57),
          left: { at: [0.197, 1.238 - 0.079 * push, 0.687], weight: press },
          right: { at: [-0.363, 1.061, 0.552], weight: hold(0, 0.817, 2.186, 3.67) },
        },
        light,
      }
    }
  }
}
