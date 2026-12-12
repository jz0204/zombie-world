import { tr } from './language'
import { clamp, offset, Random, TAU, type Point } from '../game/math'
import { blockers, litDistance } from '../render/light'
import { VIEW_ANGLE } from '../game/world'
import { hasLamp, illuminated } from '../game/keeper'
import { infectedTypes } from '../game/state'
import type { Game } from '../game/simulation'
import type { View } from '../render/view'
import { $ } from './hud'

export class Effects {
  private canvas = $<HTMLCanvasElement>('#effects')
  private c = this.canvas.getContext('2d')!
  private footprints: { at: Point; born: number; wet: boolean }[] = []
  private lastFoot = -1
  private hits: { point: Point; value: number; hero: boolean; born: number }[] = []
  private layer = $<HTMLCanvasElement>('#light')
  private shade = this.layer.getContext('2d')!
  private time = 0
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  constructor(
    private game: Game,
    private view: View,
  ) {
    this.resize()
  }
  reset() {
    this.footprints.length = 0
    this.lastFoot = -1
    this.hits.length = 0
    this.time = 0
  }
  resize() {
    const dpr = Math.min(1.4, devicePixelRatio)
    this.canvas.width = innerWidth * dpr
    this.canvas.height = innerHeight * dpr
    this.canvas.style.width = innerWidth + 'px'
    this.canvas.style.height = innerHeight + 'px'
    this.c.scale(dpr, dpr)
    this.layer.width = innerWidth * 0.5
    this.layer.height = innerHeight * 0.5
    this.layer.style.width = innerWidth + 'px'
    this.layer.style.height = innerHeight + 'px'
    this.shade.scale(0.5, 0.5)
  }
  hit(point: Point, value: number, hero: boolean) {
    this.hits.push({ point, value, hero, born: this.time })
  }
  private supplies() {
    const { game: g, c, time: t } = this
    if (g.state.elapsed === 0 || g.dead) return
    const room = g.indoors?.id,
      target = g.objective.target,
      closest = g.closest
    for (const site of g.nearbySites(5.6)) {
      if (site.kind !== 'loot' && site.kind !== 'gather' && site.kind !== 'fish') continue
      if (site.room !== room || g.empty(site) || g.renewIn(site)) continue
      const selected = site.id === closest?.id
      if (!selected && site.id === target?.id) continue
      const a = this.view.screen(site, site.height ?? (site.id.startsWith('supply') ? 1.18 : 0.69))
      if (Math.hypot(a.x - innerWidth / 2, a.y - innerHeight / 2) < 26) continue
      const flash = 0.5 + 0.5 * Math.sin(t * 3.2 + site.x + site.z)
      const r = selected ? 7 + flash * 2 : 3 + flash * 2
      c.save()
      c.translate(a.x, a.y)
      c.globalAlpha = selected ? 1 : 0.4 + flash * 0.47
      c.fillStyle =
        site.kind === 'gather' ? '#c4f75a' : site.kind === 'fish' ? '#90edf4' : selected ? '#ffd269' : '#fff4c9'
      c.strokeStyle = '#271c0cbd'
      c.lineWidth = 1.8
      c.beginPath()
      for (let i = 0; i < 8; i++) {
        const yaw = (i * TAU) / 8,
          length = i % 2 ? r * 0.36 : r
        c.lineTo(Math.cos(yaw) * length, Math.sin(yaw) * length)
      }
      c.closePath()
      c.stroke()
      c.fill()
      c.restore()
    }
  }
  private glow(x: number, y: number, r: number, rgb: string, power: number) {
    const { c } = this,
      g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(' + rgb + ',' + power + ')')
    g.addColorStop(1, 'rgba(' + rgb + ',0)')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  private pool(x: number, y: number, r: number, power: number) {
    const c = this.shade
    c.save()
    c.translate(x, y)
    c.scale(1, 0.76)
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, r)
    pool.addColorStop(0, 'rgba(255,222,166,' + power + ')')
    pool.addColorStop(0.56, 'rgba(255,205,116,' + power * 0.55 + ')')
    pool.addColorStop(1, '#ef933400')
    c.fillStyle = pool
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
  }
  private torch(scale: number) {
    const { view, shade, game: g } = this,
      p = g.p
    const mount = view.lampPosition()!
    const objects = blockers(g.world, p, g.doors)
    const x = mount.x - p.x,
      z = mount.z - p.z,
      reach = Math.max(0.001, Math.hypot(x, z))
    const free = litDistance(p, x / reach, z / reach, reach + 0.035, objects)
    const held = clamp((free - 0.035) / reach)
    const at = { x: p.x + x * held, z: p.z + z * held }
    const origin = view.screen(at, mount.y)
    const far = 11.8,
      n = 22
    const edge = []
    for (let j = -n; j <= n; j++) {
      const angle = p.yaw + (j * 0.435) / n
      const dx = Math.sin(angle),
        dz = Math.cos(angle)
      const length = litDistance(at, dx, dz, far, objects)
      edge.push(
        view.screen({ x: at.x + dx * length, z: at.z + dz * length }, mount.y * (1 - length / far) + 0.03),
      )
    }
    shade.save()
    const r = scale * 13.9
    const cone = shade.createRadialGradient(origin.x, origin.y, scale * 0.32, origin.x, origin.y, r)
    cone.addColorStop(0, '#fff4d97a')
    cone.addColorStop(0.48, '#fff1ca47')
    cone.addColorStop(0.79, '#ffedbe13')
    cone.addColorStop(1, '#ffebba00')
    shade.fillStyle = cone
    for (let k = 0; k <= 12; k += 2) {
      shade.beginPath()
      shade.moveTo(origin.x, origin.y)
      for (let j = k; j < edge.length - k; j++) shade.lineTo(edge[j].x, edge[j].y)
      shade.closePath()
      shade.fill()
    }
    shade.restore()
    const front = clamp(Math.cos(p.yaw - VIEW_ANGLE) * 1.4 + 0.1)
    if (front > 0) {
      this.glow(origin.x, origin.y, scale * 0.812, '255,210,99', 0.41 * front)
      this.glow(origin.x, origin.y, scale * 0.208, '255,254,208', front)
    }
  }
  private campfire(a: { x: number; y: number }, scale: number) {
    const c = this.c,
      still = this.reduced.matches,
      t = still ? 0 : this.time
    const wind = 0.106 * Math.sin(t * 2.73) + 0.044 * Math.cos(t * 5.47)
    this.glow(a.x, a.y, scale * (2.6 + 0.12 * Math.sin(11 * t)), '249,134,35', 0.31)
    this.glow(a.x, a.y + 0.29 * scale, scale * 0.96, '255,100,10', 0.54)
    c.save()
    c.translate(a.x, a.y)
    c.scale(scale, scale)
    if (!still) {
      for (let j = 0; j < 7; j++) {
        const k = (t * 0.41 + j / 7) % 1
        const x = 0.12 * Math.sin(6 * k + j * 4) + 0.34 * k + 0.7 * wind * k
        const y = -0.56 - k * 1.67,
          r = 0.16 + k * 0.34
        const smoke = c.createRadialGradient(x, y, 0, x, y, r)
        smoke.addColorStop(0, `rgba(236,230,218,${0.15 * (1 - k)})`)
        smoke.addColorStop(1, '#ccc6ae00')
        c.fillStyle = smoke
        c.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
    }
    // Each tongue narrows into a tip, with the curl carried upward by the heat.
    const warm = c.createLinearGradient(0, 0.47, 0, -0.38)
    warm.addColorStop(0, '#e83809')
    warm.addColorStop(0.28, '#ff8420f5')
    warm.addColorStop(0.62, '#ffab23cf')
    warm.addColorStop(1, '#ff812200')
    for (let j = 0; j < 10; j++) {
      const layer = j < 6 ? 0 : 1
      const wave = t * (7 + j * 0.42) + j * 4.52
      const x = (j < 6 ? j - 2.5 : j - 7.5) * 0.144
      const y = 0.38 + layer * 0.08 + 0.042 * Math.sin(wave)
      const h = (0.673 + 0.151 * Math.cos(wave) - 0.72 * Math.abs(x)) * (layer ? 0.66 : 1)
      const tip = x + wind + 0.104 * Math.sin(wave * 0.8)
      const w = 0.14 + 0.023 * Math.cos(1.23 * wave)
      c.beginPath()
      c.moveTo(x - w, y)
      c.bezierCurveTo(x - w * 1.2, y - 0.38 * h, tip + 0.09, y - 0.57 * h, tip, y - h)
      c.bezierCurveTo(tip + 0.032, y - 0.74 * h, x + 1.25 * w, y - 0.46 * h, x + w, y)
      c.quadraticCurveTo(x, y + 0.1, x - w, y)
      c.fillStyle = layer ? '#ffe559d7' : warm
      c.fill()
    }
    if (!still)
      for (let j = 0; j < 13; j++) {
        const k = (t * (0.56 + 0.033 * j) + j * 0.43) % 1
        const x = 0.3 * Math.cos(7.1 * j) + 0.14 * Math.sin(k * 7 + j) + 0.32 * k + wind * k
        const y = 0.21 - k * (0.84 + (j % 5) * 0.27)
        c.fillStyle = `rgba(255,${j % 3 ? 178 : 221},73,${1 - k})`
        c.fillRect(x, y, 0.021, 0.035 + 0.032 * (1 - k))
      }
    c.restore()
  }
  // Project from the posed meshes. Both renderers use the same boot,
  // spout and spoon, even when the player is turning on uneven strides.
  private activity(scale: number) {
    if (this.reduced.matches) return
    const { view, game, c, time } = this
    const step = Math.floor(game.p.stride / Math.PI)
    if (this.lastFoot !== step) {
      this.lastFoot = step
      if (!game.indoors && game.p.walk > 0.36 && (game.rain || game.p.running))
        this.footprints.push({ at: view.foot(step % 2), born: time, wet: game.rain })
    }
    while (this.footprints.length && time - this.footprints[0].born > 0.547) this.footprints.shift()
    for (const { at, born, wet } of this.footprints) {
      const u = (time - born) / 0.55
      const p = view.screen(at, 0.041)
      c.save()
      c.globalAlpha = (1 - u) ** 2
      if (wet) {
        c.strokeStyle = '#b3e9e4a6'
        c.lineWidth = 1.32
        c.beginPath()
        c.ellipse(p.x, p.y, (0.167 + 0.423 * u) * scale, (0.086 + 0.271 * u) * scale, 0, 0, TAU)
        c.stroke()
      }
      for (let k = 0; k < 5; k++) {
        const a = offset(at, k * 2.39 + born, (0.117 + 0.297 * u) * (1 + (k % 2) * 0.36))
        const b = view.screen(a, 0.046 + (0.145 + 0.038 * k) * 4 * u * (1 - u))
        c.fillStyle = wet ? '#ccf0f2bf' : k % 2 ? '#c07132cf' : '#d6b269b9'
        c.fillRect(b.x, b.y, wet ? 1.8 : 2.85, wet ? 3 : 1.84)
      }
      c.restore()
    }
    const emitter = view.emitter
    if (!emitter) return
    const { name, position, phase, yaw } = emitter
    const a = view.screen(position, position.y)
    if (name === 'lamp') {
      this.glow(a.x, a.y, scale * 1.05, '255,169,51', 0.59)
      return
    }
    c.save()
    if (name === 'pour') {
      for (let j = 0; j < 31; j++) {
        const u = (time * 2.14 + j * 0.437) % 1
        if (phase - 0.219 * u < 0.318 || phase - 0.219 * u > 0.663) continue
        const b = offset(position, yaw + 0.193 * Math.sin(j * 12), u * 0.327)
        const at = view.screen(b, Math.max(0.14, position.y - 0.29 * u - 0.988 * u * u))
        c.fillStyle = j % 2 ? '#8ed5ecb5' : '#c4f8ffbf'
        c.fillRect(at.x, at.y, Math.max(1.29, scale * 0.039), scale * 0.105)
      }
    } else if (name === 'cook') {
      for (let j = 0; j < 8; j++) {
        const u = (phase * 2.18 + j * 0.356) % 1
        const x = a.x + (0.163 * Math.sin(j * 2.53 + u) + 0.273 * u) * scale
        this.glow(x, a.y - u * 0.857 * scale, scale * (0.139 + 0.214 * u), '246,240,211', 0.14 * (1 - u))
      }
    } else if (name === 'gather') {
      for (let j = 0; j < 11; j++) {
        const u = clamp((phase - 0.388 - j * 0.008) * 2.362)
        const x = a.x + scale * Math.sin(j * 2.431) * 0.49 * u
        const y = a.y + scale * (u * (0.06 * j - 0.77) + 0.77 * u * u)
        c.fillStyle = j % 2 ? '#f2d558' : '#b7d86a'
        c.globalAlpha = 4 * u * (1 - u)
        c.fillRect(x, y, 2.9, 1.61)
      }
    }
    c.restore()
  }
  draw(dt: number) {
    const g = this.game,
      c = this.c,
      p = g.p,
      view = this.view
    this.time += dt
    const t = this.time,
      w = innerWidth,
      h = innerHeight
    c.clearRect(0, 0, w, h)
    const screen = view.screen(p, 0)
    const scale = screen.y - view.screen(p, 1).y
    const night = clamp(Math.max((g.hour - 17.66) / 2.5, (7.45 - g.hour) / 2.2))
    const rain = g.rain
    const darkness = clamp(night * 0.93 + (rain ? 0.21 : 0))
    const shade = this.shade
    if (darkness || p.light) {
      this.layer.hidden = false
      shade.clearRect(0, 0, w, h)
      const tint = shade.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, scale * 10)
      tint.addColorStop(0, 'rgba(145,176,208,' + darkness + ')')
      tint.addColorStop(0.57, 'rgba(94,124,162,' + darkness + ')')
      tint.addColorStop(1, 'rgba(52,77,122,' + darkness + ')')
      shade.fillStyle = tint
      shade.fillRect(0, 0, w, h)
      // Light is applied to the ground and meshes before the HUD is composited.
      if (night > 0 || rain) {
        c.fillStyle = 'rgba(52,74,124,' + darkness * 0.147 + ')'
        c.fillRect(0, 0, w, h)
      }
      if (p.light && !g.dead) this.torch(scale)
      if (night > 0) {
        for (const l of g.world.features.nearby(p, 23)) {
          if (l.type !== 'lamp' || (l.id > 50 && l.id % 4 === 0)) continue
          const pt = { x: l.x + Math.sin(l.yaw) * 1.68, z: l.z + Math.cos(l.yaw) * 1.68 }
          const a = view.screen(pt, 5.04),
            base = view.screen(pt)
          if (a.x < -180 || a.x > w + 180 || a.y > h + 90 || base.y < -190) continue
          const k = night * (0.945 + 0.055 * Math.sin(t * 9))
          this.pool(base.x, base.y, scale * 4.39, k)
          this.glow(a.x, a.y, scale * 1.53, '255,202,110', k * 0.51)
          this.glow(a.x, a.y, scale * 0.79, '255,243,187', k * 0.95)
          this.glow(base.x, base.y, scale * 4.07, '255,173,70', k * 0.157)
          c.save()
          const shaft = c.createLinearGradient(a.x, a.y, base.x, base.y)
          shaft.addColorStop(0, 'rgba(255,213,131,' + k * 0.249 + ')')
          shaft.addColorStop(1, '#fbc45700')
          c.fillStyle = shaft
          c.beginPath()
          c.moveTo(a.x - 0.44 * scale, a.y)
          c.lineTo(a.x + 0.44 * scale, a.y)
          c.lineTo(base.x + scale * 3.47, base.y)
          c.lineTo(base.x - scale * 3.47, base.y)
          c.fill()
          c.restore()
        }
      }
      const tower = view.screen({ x: 30, z: -119 }, 13)
      const power = 0.5 + 0.5 * Math.sin(3.41 * t)
      if (g.state.active || g.state.won) this.glow(tower.x, tower.y, scale * 0.98, '255,62,32', power)
      if (g.state.active) {
        const beacon = view.screen(g.site('tower')!, 1.71)
        this.pool(beacon.x, beacon.y, scale * 3.6, 0.65 + power * 0.21)
        this.glow(beacon.x, beacon.y, scale * 1.01, '255,191,67', 0.35 + power * 0.53)
      }
    } else this.layer.hidden = true
    const lantern = (base: Point, height: number, lit: boolean) => {
      const a = view.screen(base, height)
      if (a.x < -80 || a.x > w + 80 || a.y < -80 || a.y > h + 80) return
      if (lit) {
        const pulse = 0.93 + Math.sin(13 * t) * 0.044 + Math.cos(7 * t) * 0.032
        const floor = view.screen(base)
        if (night) this.pool(floor.x, floor.y, 5.6 * scale, night * pulse)
        this.glow(a.x, a.y, scale * 2.23, '255,155,28', 0.34 * pulse)
        this.glow(a.x, a.y, scale * 0.68, '255,181,39', 0.82 * pulse)
        this.glow(a.x, a.y, scale * 0.241, '255,245,176', 1)
        c.fillStyle = '#ffed9f'
        c.beginPath()
        c.ellipse(a.x, a.y, 0.062 * scale, 0.112 * scale, 0, 0, TAU)
        c.fill()
      }
    }
    const keeper = g.world.lookout
    const stand = offset(offset(keeper, keeper.yaw, 1.02), keeper.yaw - Math.PI * 0.5, 0.795)
    lantern(stand, 1.124, true)
    const point = view.screen(keeper, 2.61)
    if (point.x > 0 && point.x < w && point.y > 0 && point.y < h) {
      c.save()
      c.translate(point.x, point.y)
      c.fillStyle = '#14251fd9'
      c.strokeStyle = '#dfc4889e'
      c.beginPath()
      c.roundRect(-43, -14, 86, 26, 4)
      c.fill()
      c.stroke()
      c.fillStyle = '#ffe1a1'
      c.font = 'bold 12px "Noto Sans CJK SC",sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(tr('守湖人 · 林岚'), 0, -2)
      c.restore()
    }
    for (const pier of g.world.piers) {
      const site = pier.site!
      if (hasLamp(site))
        lantern(
          offset(offset(pier, pier.yaw, 5.78), pier.yaw + Math.PI * 0.5, 1.264),
          1.54,
          illuminated(g.state.keeper, site),
        )
      const { x, y } = view.screen(offset(offset(pier, pier.yaw, 7.49), pier.yaw - Math.PI / 2, 0.78))
      if (x < -100 || x > w + 100 || y < -100 || y > h + 100) continue
      const alive = !g.renewIn(pier.site!)
      for (let j = 0; j < 3; j++) {
        const phase = (t * (alive ? 0.53 : 0.21) + j / 3) % 1,
          radius = (0.17 + 0.82 * phase) * scale
        c.beginPath()
        c.ellipse(x, y, radius, radius * 0.63, 0, 0, TAU)
        c.strokeStyle = 'rgba(201,243,232,' + (1 - phase) * (alive ? 0.78 : 0.31) + ')'
        c.lineWidth = Math.max(1, scale * 0.018)
        c.stroke()
      }
    }
    for (const camp of g.camps) {
      const a = view.screen(camp, 0.6)
      if (a.x < 0 || a.y < 0 || a.x > w || a.y > h) continue
      if (night) this.pool(a.x, a.y, scale * 6, night)
      this.campfire(a, scale)
    }
    this.activity(scale)
    this.supplies()
    if (p.swing > 0.15) {
      const phase = 1 - p.swing
      c.save()
      c.lineCap = 'round'
      for (let j = 1; j <= 12; j++) {
        const yaw = p.yaw + (phase - 0.5) * 3.66 + j * 0.077
        const a = view.screen(offset(p, yaw - 0.08, p.armed ? 1.93 : 1.38), 0.923)
        const b = view.screen(offset(p, yaw, p.armed ? 1.93 : 1.38), 0.923)
        c.strokeStyle = `rgba(255,236,192,${0.8 * (1 - j / 13) * Math.sin(phase * Math.PI)})`
        c.lineWidth = (1 - j / 14) * 4
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.stroke()
      }
      c.restore()
    }
    for (const e of g.nearby) {
      if (!e.hp || !e.chase) continue
      const pos = view.screen(e, 2.361)
      if (pos.x < 0 || pos.x > w || pos.y < 0 || pos.y > h || !g.world.pathClear(e, p, 0.05, true)) continue
      const size = clamp(scale * 1.13, 32, 61)
      const max = infectedTypes[e.skin].health
      if (e.windup > 0 || e.hp === max) {
        c.textAlign = 'center'
        c.lineWidth = 3
        c.font = '800 21px "Barlow Condensed",sans-serif'
        c.fillStyle = e.windup ? '#ff4933' : '#ffb94c'
        c.strokeStyle = '#231710'
        c.strokeText('!', pos.x, pos.y - 7)
        c.fillText('!', pos.x, pos.y - 7)
      }
      if (e.hp < max || e.windup > 0) {
        c.fillStyle = '#1e1612d1'
        c.fillRect(pos.x - size / 2 - 2, pos.y - 3, size + 4, 7)
        c.fillStyle = e.windup ? '#ffae40' : '#dd4433'
        c.fillRect(pos.x - size / 2, pos.y - 1, (size * e.hp) / max, 3)
      }
    }
    this.hits = this.hits.filter((hit) => t - hit.born < 0.72)
    for (const hit of this.hits) {
      const phase = (t - hit.born) / 0.72
      const a = view.screen(hit.point, 1.79)
      c.save()
      c.globalAlpha = clamp((1 - phase) * 3.1)
      c.textAlign = 'center'
      c.font = '800 22px "Barlow Condensed",sans-serif'
      c.lineWidth = 3
      c.fillStyle = hit.hero ? '#ff634b' : '#ffe5af'
      c.strokeStyle = '#1c1713de'
      c.strokeText('−' + hit.value, a.x + 20, a.y - phase * 55)
      c.fillText('−' + hit.value, a.x + 20, a.y - phase * 55)
      if (phase < 0.6) {
        c.fillStyle = '#8c2014'
        for (let j = 0; j < 12; j++) {
          const x = a.x + Math.sin(j * 17) * phase * 89,
            y = a.y + scale * 0.7 + phase * 59 * Math.cos(j * 14)
          c.fillRect(x, y, 4 * (1 - phase), 4 * (1 - phase))
        }
      }
      c.restore()
    }
    if (g.indoors || this.reduced.matches) return
    if (rain) {
      // Stable positions across frames, with three depths moving at
      // different speeds and occasional gusts pushing across the street.
      const rng = new Random(81066)
      const wind = 0.22 + 0.05 * Math.sin(t * 0.88)
      for (let layer = 0; layer < 3; layer++) {
        c.strokeStyle = ['#bdd7f02d', '#c3e5ff45', '#c7e7ff60'][layer]
        c.lineWidth = 0.73 + 0.24 * layer
        c.beginPath()
        for (let i = 0; i < (w * h) / (9100 + layer * 6400); i++) {
          const fall = (760 + 203 * layer) * rng.range(0.82, 1.28)
          const y = ((rng.next() * h + t * fall) % (h + 39)) - 39
          const x = ((rng.next() * w + fall * (0.22 * t - 0.057 * Math.cos(0.88 * t))) % (w + 48)) - 24
          const height = fall * 0.021
          c.moveTo(x, y)
          c.lineTo(x + wind * height, y + height)
        }
        c.stroke()
      }
    } else {
      for (let i = 0; i < 38; i++) {
        const f = (i * 47.12 + t * 0.15) % 1
        const x = (i * 65.42 + t * 14.32 + Math.sin(t * 0.93 + i) * 21) % w,
          y = f * h
        c.fillStyle = 'rgba(255,224,159,' + Math.sin(f * Math.PI) * 0.55 + ')'
        c.fillRect(x, y, (i % 3) + 0.83, 1.58)
      }
    }
  }
}
