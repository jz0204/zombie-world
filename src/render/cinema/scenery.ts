import { ease } from '../motion'
import { Random, TAU } from '../../game/math'
import type { SetName } from '../../game/screenplay'

// Paint the distant landscape once per location or resize. The foreground
// is a separately lit depth-tested 3D set, never a transformed screenshot.
type Paint = CanvasRenderingContext2D
type XY = [number, number]
export function glow(c: Paint, x: number, y: number, r: number, ink: string) {
  const v = c.createRadialGradient(x, y, 0, x, y, r)
  v.addColorStop(0, ink)
  v.addColorStop(1, ink.slice(0, 7) + '00')
  c.fillStyle = v
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function landscape(c: Paint, w: number, scene: SetName, lamps: number) {
  const rng = new Random(3307)
  const range = (a: number, b: number) => rng.range(a, b)
  const rect = (x: number, y: number, a: number, b: number, col: string) => {
    c.fillStyle = col
    c.fillRect(x, y, a, b)
  }
  const poly = (points: XY[], col: string) => {
    c.beginPath()
    for (const v of points) c.lineTo(...v)
    c.closePath()
    c.fillStyle = col
    c.fill()
  }
  const line = (a: XY, b: XY, r: number, col: string) => {
    c.beginPath()
    c.moveTo(...a)
    c.lineTo(...b)
    c.strokeStyle = col
    c.lineWidth = r
    c.stroke()
  }
  const vertical = (y: number, height: number, ...colors: string[]) => {
    const grad = c.createLinearGradient(0, y, 0, y + height)
    for (let i = 0; i < colors.length; i++) grad.addColorStop(i / (colors.length - 1), colors[i])
    c.fillStyle = grad
    c.fillRect(0, y, w, height)
  }
  const sky = scene === 'ridge' || scene === 'lantern' || scene === 'dusk',
    blue = scene === 'clinic',
    dark = scene === 'signal'
  const cool = blue || dark
  const light = w * (sky ? 0.312 : 0.374),
    top = sky ? 263 : 220
  if (dark) vertical(0, 900, '#081122', '#1d4352', '#eb9767', '#182e35')
  else if (blue) vertical(0, 900, '#345267', '#c7dcd0', '#8faeae', '#1a3137')
  else if (sky) vertical(0, 900, '#1d3946', '#d07749', '#ffb255', '#e69545', '#714c48', '#0a2829')
  else vertical(0, 900, '#396774', '#ef9863', '#ffcc76', '#d68250', '#476268', '#202e2b')
  glow(c, light, top, 512, cool ? '#d2fffa65' : '#ffe589bd')
  // Dense banks of broken clouds, with an illuminated lower edge.
  for (let i = 0; i < 59; i++) {
    const x = range(-80, w + 80),
      y = range(-10, 281),
      a = range(28, 262)
    for (let j = 0; j < 23; j++) {
      const u = range(-1, 1),
        v = range(1, 1 + 0.27 * a) * Math.sqrt(1 - u * u)
      c.fillStyle = cool ? '#adc7dc0b' : j > 19 ? '#ffd57924' : '#542e3a0c'
      c.beginPath()
      c.ellipse(x + u * a, y - v * 0.35, range(11, 54), range(1, 13), -0.027, 0, TAU)
      c.fill()
    }
  }
  if (!cool) {
    glow(c, light, top, 218, '#ffcf74e9')
    glow(c, light, top, 94, '#fff4b6ff')
    c.fillStyle = '#ffffdc'
    c.beginPath()
    c.arc(light, top, sky ? 34 : 27, 0, TAU)
    c.fill()
  }
  if (dark) for (let i = 0; i < 376; i++) rect(range(0, w), range(0, 286), range(0.6, 2), 1.3, '#e3faff8c')
  function pine(x: number, y: number, h: number, col: string) {
    rect(x - h * 0.012, y - h, h * 0.026, h, col)
    const p: XY[] = [[x, y - h * 1.12]]
    for (let j = 0; j < 2; j++) {
      const s = j === 0 ? -1 : 1
      for (let k = 0; k < 12; k++) {
        const u = (j === 0 ? k : 11 - k) / 11,
          d = h * (0.021 + u * 0.144)
        const b = y - h * (1.021 - u * 0.81)
        p.push([x + s * d * 0.41, b], [x + s * range(0.72, 1.31) * d, b + d * (0.58 - j * 0.41)])
      }
      if (!j) p.push([x, y - 0.177 * h])
    }
    poly(p, col)
  }
  for (let k = 0; k < 4; k++) {
    const col = dark
      ? ['#24374a', '#182b3d', '#142a34', '#0a212b'][k]
      : blue
        ? ['#729292', '#4c7176', '#385664', '#213a44'][k]
        : ['#bc7655', '#945b41', '#63463c', '#293539'][k]
    let drift = 0
    const ridge: XY[] = []
    for (let x = -8; x <= w + 8; x += 3) {
      drift = 0.957 * drift + range(-3, 3)
      const u = x / w
      const y =
        304 +
        k * 65 -
        Math.abs(Math.sin((u - 0.35) * (2.7 + 0.46 * k))) * 157 +
        Math.sin(21 * u + 2 * k) * 24 +
        drift
      ridge.push([x, y])
      if (k > 0 && rng.chance(0.73)) pine(x, y + 14, range(9, 16 + k * 16), col)
    }
    ridge.push([w + 15, 1010], [-15, 1010])
    poly(ridge, col)
    glow(c, light, top + 46 * k, w * 0.335, cool ? '#b9d4d22a' : '#ffd47c52')
  }
  if (sky) {
    vertical(425, 475, '#f2ac61', '#54777a', '#152934')
    for (let j = 0; j < 3615; j++) {
      const y = range(426, 866),
        x = range(0, w)
      const shine = Math.abs(x - light) < range(18, 166)
      rect(
        x,
        y,
        range(6, 54),
        range(1, 4),
        shine ? '#ffe49a9f' : rng.choice(['#f1c08354', '#142b3739', '#bfd8bd25']),
      )
    }
    for (let i = 0; i < (scene === 'lantern' ? 0 : 3); i++) {
      const x = w * (0.206 + 0.124 * i),
        y = range(465, 532)
      poly(
        [
          [x - 19, y],
          [x + 20, y],
          [x + 14, y + 9],
          [x - 12, y + 9],
        ],
        '#283635',
      )
      rect(x - 8, y - 11, 19, 11, '#4a3830')
      line([x - 4, y - 11], [x - 4, y - 31], 2, '#3f3e36')
      glow(c, x, y - 8, 16, '#ff9e31a5')
      rect(x, y - 9, 4, 5, '#fff9d3')
    }
    for (let j = 0; j < 2; j++) {
      const dir = j === 0 ? -1 : 1
      const x = j === 0 ? 0.237 * w : 0.562 * w
      const bank: XY[] = [[x, 558]]
      for (let i = 0; i <= 112; i++) {
        const u = i / 112
        const y = 555 + range(-4, 4) - u * u * 116
        const p = x + dir * u * w * 0.51
        bank.push([p, y])
        pine(p, y, range(3, 39) + u * 93, '#1b3031')
      }
      bank.push([x + dir * w, 593], [x, 564])
      poly(bank, '#142527')
      if (j < lamps) {
        line([x, 554], [x, 497], 3, '#22262a')
        glow(c, x, 497, 37, '#ffa929e1')
        rect(x - 4, 493, 8, 13, '#fff4ab')
        for (let i = 0; i < 21; i++) rect(x + range(-8, 5), 567 + 4 * i, range(4, 15), 2, '#ffd888a0')
      }
    }
  } else {
    for (let j = 0; j < 29; j++) {
      const x = range(-20, w),
        y = range(443, 523),
        b = range(47, 151)
      rect(x, y, b, 166, rng.choice(['#896048', '#524137', '#724a32', '#393c33']))
      poly(
        [
          [x - 11, y],
          [x + b / 2, y - 42],
          [x + b + 12, y],
        ],
        '#392e2a',
      )
      for (let j = 0; j < 4; j++)
        rect(x + b * (0.085 + 0.23 * j), y + 24, b * 0.127, 27, rng.chance(0.7) ? '#2b3131' : '#edbb6b')
    }
    vertical(598, 302, '#826c50', '#6b5142', '#293236', '#202427')
    if (!cool) {
      for (const s of [-1, 1])
        poly(
          [
            [light, 598],
            [light + w * 0.207 * s, 900],
            [light + w * 0.18 * s, 900],
          ],
          '#eab05794',
        )
      for (let k = 0; k < 2803; k++)
        rect(
          range(0, w),
          range(599, 900),
          range(0.8, 13),
          range(1, 6),
          rng.choice(['#c678235b', '#ca4f146c', '#331e0e6f', '#f4a02c49']),
        )
    }
  }
  for (const side of [-1, 1]) {
    const dir = side === 1 ? 1 : 0
    for (let n = 0; n < 16; n++) {
      const x = w * dir - side * range(0, w * (sky ? (dir === 0 ? 0.161 : 0.309) : dir === 0 ? 0.251 : 0.41))
      pine(
        x,
        sky ? range(512, 548) : range(532, 647),
        range(265, 790) * (1 - Math.abs(x / w - dir)),
        dark ? '#081920' : '#192c2b',
      )
    }
    if (!cool && !sky) {
      for (let n = 0; n < 8; n++) {
        const x = w * dir - side * range(5, w * 0.296),
          y = range(153, 443),
          a = range(55, 143)
        line([x, y], [x, 632], 8, '#382920')
        for (let j = 0; j < 176; j++) {
          const u = range(-1, 1),
            v = range(-1, 1) * Math.sqrt(1 - u * u)
          const col = rng.choice(
            v > 0.366
              ? ['#542916', '#44271b', '#854320']
              : ['#ed9325', '#c55212', '#c04915', '#e96e17', '#ffb34b'],
          )
          c.beginPath()
          c.arc(x + u * a, y + v * a, range(4, 23), 0, TAU)
          c.fillStyle = col
          c.fill()
        }
      }
    }
  }
  if (!sky) {
    for (const x of [light - w * 0.102, light + w * 0.124]) {
      const y = range(202, 281)
      line([x, y], [x, 603], 9, '#31291e')
      rect(x - 39, y + 25, 78, 8, '#362620')
      for (let i = 0; i < 2; i++) {
        c.beginPath()
        c.moveTo(x - 24 + i * 42, y + 22)
        c.quadraticCurveTo(x + 228, y + 91 + i * 12, w + 40, 32 + i * 44)
        c.lineWidth = 2
        c.strokeStyle = '#352a26'
        c.stroke()
      }
    }
  }
  if (!cool && !sky) {
    for (let i = 0; i < 12000; i++) {
      const x = range(0, w),
        y = range(0, 544)
      if (x > light - w * 0.145 && x < light + w * 0.236) continue
      rect(x, y, range(0.4, 6), range(1, 7), rng.choice(['#3d170e38', '#ffbe5261', '#2c24153f', '#6d2c0c38']))
    }
  }
  glow(c, light, top, 368, cool ? '#95cbdb5e' : '#ffcc71ad')
  if (scene === 'receiver') {
    for (let i = -1; i < w / 108; i++) {
      const red = i % 2 === 0
      rect(i * 108, 0, 109, 81, red ? '#992f1b' : '#f7d899')
      c.fillStyle = red ? '#782c1d' : '#c19e79'
      c.beginPath()
      c.arc(i * 108 + 54, 81, 54, 0, Math.PI)
      c.fill()
    }
    rect(w * 0.81, 0, 0.19 * w, 900, '#342c23')
    for (let y = 0; y < 900; y += 36)
      for (let x = w * 0.81; x < w; x += 88) rect(x, y, 84, 32, rng.choice(['#72361e', '#964328', '#663428']))
    rect(w * 0.79, 0, 0.057 * w, 900, '#472f1e')
    rect(w * 0.79, 0, 7, 900, '#c67834')
  }

  if (scene === 'garage' || blue || dark) {
    const s = w * 0.126,
      end = w * 0.573
    rect(0, 0, w, 93, blue ? '#284444' : '#2b2722')
    rect(0, 0, s, 900, '#182627')
    rect(end, 0, w - end, 900, blue ? '#405f60' : dark ? '#222223' : '#463027')
    rect(s, 518, w, 382, blue ? '#184342' : '#1e1d19')
    for (let j = 0; j < 4; j++) {
      rect(s + ((end - s) * j) / 3 - 7, 0, 17, 555, blue ? '#294648' : '#302018')
    }
    for (const y of [78, 269, 517]) {
      rect(s - 20, y, end - s + 41, 18, blue ? '#2e4949' : '#2d241f')
      rect(s - 14, y, end - s + 36, 6, blue ? '#87a5a0' : '#af7349')
    }
    for (let j = 0; j < 264; j++) {
      const x = range(s, end),
        y = range(112, 519),
        l = range(3, 77)
      line([x, y], [x + l * 0.16, y - l], range(0.8, 2.6), '#cbdac933')
    }
    if (blue) {
      for (let i = 0; i < 8; i++) {
        rect(s - 3, 95 + 29 * i, end - s + 8, 19, '#58736de7')
        rect(s - 3, 95 + 29 * i, end - s + 8, 4, '#adc3b3')
      }
      for (let j = 0; j < 8; j++)
        for (let k = 0; k < 7; k++)
          rect(end + 31 + 84 * k, 12 + 84 * j, 82, 82, rng.choice(['#638482', '#557b7a', '#537274']))
      const p = w * 0.785
      rect(p - 115, 72, 230, 306, '#b1c3b5')
      rect(p - 96, 89, 192, 24, '#285456')
      rect(p - 20, 147, 40, 137, '#b7422f')
      rect(p - 68, 194, 136, 40, '#b7422f')
      for (let j = 0; j < 4; j++) rect(p - 69, 306 + j * 11, 139, 4, '#496866')
      rect(w * 0.158, 115, 9, 800, '#213333')
      rect(w * 0.158 - 65, 115, 132, 8, '#253736')
      rect(w * 0.158 + 33, 137, 66, 114, '#a9c5c0c1')
      rect(w * 0.158 + 33, 186, 66, 65, '#adcabb')
      line([w * 0.158 + 66, 241], [w * 0.182, 528], 3, '#8a9584')
      rect(0, 0, w, 900, '#11454b42')
    } else if (dark) {
      for (let x = end + 42; x < w; x += 267) {
        for (let j = 0; j < 6; j++) {
          const y = j * 127 + 12
          rect(x, y, 251, 111, '#4a4435')
          rect(x + 7, y + 10, 237, 92, '#232826')
          for (let k = 0; k < 10; k++) rect(x + 20, y + 22 + k * 7, 84, 4, '#554d3a')
          for (let k = 0; k < 5; k++) {
            const v = x + 132 + k * 22
            rect(v, y + 29, 9, 9, '#dd773a')
            if (rng.chance(0.37)) glow(c, v + 4, y + 33, 22, '#f97c2a95')
            rect(v, y + 61, 12, 20, '#968867')
          }
        }
      }
      for (let j = 0; j < 5; j++) {
        c.beginPath()
        c.moveTo(end - 89 + j * 52, -10)
        c.bezierCurveTo(end + 129, -10, end - 183, 510, end + 152, 153 + j * 58)
        c.strokeStyle = '#121518'
        c.lineWidth = range(3, 11)
        c.stroke()
      }
    } else {
      for (let y = 0; y < 900; y += 37)
        for (let x = end + 14; x < w; x += 113)
          rect(x, y, 108, 34, rng.choice(['#59311c', '#803820', '#612b1c', '#613b2c']))
      for (let i = 0; i < 2; i++) {
        const x = i === 0 ? w * 0.83 : w * 0.091
        rect(x - 135, 83, 282, 526, '#21251e')
        for (let j = 0; j < 4; j++) {
          rect(x - 135, 196 + j * 111, 296, 19, '#62422b')
          for (let k = 0; k < 6; k++) {
            const u = x - 123 + k * 48,
              y = 193 + j * 111,
              b = range(42, 88)
            rect(u, y - b, 39, b, rng.choice(['#996421', '#6a3e29', '#7d3322', '#4c453c']))
            rect(u + 3, y - b - 6, 21, 7, '#201e17')
            rect(u + 1, y - 39, 37, 21, '#c48e4a')
          }
        }
      }
      rect(0, 28, w, 36, '#211f19')
      for (let j = 0; j < 3; j++) {
        const x = w * (0.194 + j * 0.294)
        line([x, 3], [x, 135], 6, '#32261b')
        poly(
          [
            [x - 24, 121],
            [x + 24, 121],
            [x + 68, 181],
            [x - 68, 181],
          ],
          '#32271a',
        )
        rect(x - 63, 181, 126, 8, '#ffcc69')
        glow(c, x, 201, 144, '#ffa739ab')
      }
    }
  }
}
export function paintScenery(canvas: HTMLCanvasElement, w: number, h: number, scene: SetName, lamps: number) {
  const c = canvas.getContext('2d')!
  canvas.width = w
  canvas.height = h
  const page = document.createElement('canvas')
  const field = h * (1 - ease(1.28, 0.615, w / h) * 0.33)
  const layout = Math.max(1120, (900 * w) / field)
  page.width = Math.ceil(layout)
  page.height = 900
  landscape(page.getContext('2d')!, layout, scene, lamps)
  const size = Math.max(w / layout, field / 900)
  const x = (w - layout * size) * 0.449
  c.fillStyle = '#182426'
  c.fillRect(0, 0, w, h)
  c.drawImage(page, x, 0, layout * size, field)
  c.filter = `blur(${Math.max(0.9, h / 267)}px)`
  c.drawImage(page, x - 3, -3, layout * size + 6, field + 6)
  c.filter = 'none'
  if (field < h) {
    const floor = c.createLinearGradient(0, 0.77 * field, 0, field)
    floor.addColorStop(0, '#18242600')
    floor.addColorStop(1, '#182426')
    c.fillStyle = floor
    c.fillRect(0, 0.77 * field, w, h)
  }
  const edge = c.createRadialGradient(w * 0.48, h * 0.4, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.594)
  edge.addColorStop(0, '#10111a00')
  edge.addColorStop(1, scene === 'clinic' ? '#031917c9' : '#070f13c0')
  c.fillStyle = edge
  c.fillRect(0, 0, w, h)
}

// Draw the distant launch into the transparent gaps behind the two people.
// The bow produces the wake, while the lantern and its ripple share a phase.
export function returningBoat(c: Paint, w: number, h: number, t: number) {
  const portrait = ease(1.28, 0.615, w / h)
  const field = h * (1 - portrait * 0.33)
  const approach = ease(0.27, 8.91, t)
  const x = w * (0.207 + 0.319 * approach - 0.032 * portrait)
  const water = field * (0.508 + 0.036 * approach)
  const y = water + field * 0.0024 * Math.sin(t * 3.29)
  const size = Math.min(field * 0.0024, w * 0.0018) * (0.61 + 0.39 * approach)
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.rotate(0.025 * Math.sin(t * 2.62))
  const warm = 1 + 0.142 * Math.cos(t * 2.234)
  c.fillStyle = '#fffad2'
  c.fillRect(8, -23, 4.6, 5.3)
  c.fillStyle = '#ffca64'
  c.fillRect(6, -12, 6, 5.3)
  c.fillRect(-3, -12, 6, 5.3)
  c.fillStyle = '#482919'
  c.fillRect(-7, -15, 23, 10)
  c.fillRect(-10, -16, 27, 2)
  c.fillRect(-12, -13, 3, 10)
  c.fillRect(9, -24, 2, 15)
  c.fillStyle = '#193038'
  c.beginPath()
  c.moveTo(-25, -9)
  c.quadraticCurveTo(12, -2, 31, -10)
  c.lineTo(22, 0)
  c.lineTo(-18, 0)
  c.closePath()
  c.fill()
  c.fillStyle = '#fff6b277'
  for (let k = 0; k < 24; k++) {
    const age = (t * 0.913 + k * 0.147) % 1
    c.globalAlpha = 0.78 * (1 - age)
    c.fillRect(22 - age * 99, age * 9 + 2.1 * Math.sin(k + 3.9 * t), 3 + 12 * age, 0.812)
  }
  for (let j = 0; j < 24; j++) {
    c.globalAlpha = (1 - j / 24) * 0.839
    c.fillStyle = '#ffe47d'
    c.fillRect(
      4 + Math.sin(t * 5.25 + j * 2.301) * (1 + j * 0.293),
      j * 1.27,
      5 + 3.564 * Math.sin(j * 4 + t * 3),
      1.04,
    )
  }
  c.globalAlpha = 1
  glow(c, 10, -19, 23 * warm, '#ffbb34dd')
  glow(c, 11, -15, 42 * warm, '#ff98212c')
  c.restore()
}
