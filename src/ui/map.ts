import { tr } from './language'
import { clamp, distance, Random, TAU, turn, type Point } from '../game/math'
import { VIEW_ANGLE, lake, roads, SHORE, type World } from '../game/world'
import { hasLamp, illuminated } from '../game/keeper'
import { type Game, SIGNAL_RADIUS } from '../game/simulation'
import { board, type Canvas } from '../render/atlas'

const SIZE = 384
function disc(c: Canvas, x: number, z: number, r: number, col: string, border?: string, width = 1) {
  c.beginPath()
  c.arc(x, z, r, 0, TAU)
  c.fillStyle = col
  c.fill()
  if (border) {
    c.strokeStyle = border
    c.lineWidth = width
    c.stroke()
  }
}
function paw(c: Canvas, p: Point, r: number) {
  disc(c, p.x, p.z, r, '#1a332bdd', '#afe891', 1)
  disc(c, p.x, p.z + r * 0.26, r * 0.32, '#bdeda5')
  for (const s of [-1, 1]) {
    disc(c, p.x + r * 0.235 * s, p.z - r * 0.39, r * 0.155, '#bdeda5')
    disc(c, p.x + r * 0.529 * s, p.z - r * 0.102, r * 0.134, '#bdeda5')
  }
}
function text(c: Canvas, label: string, x: number, z: number, color: string, sz: number) {
  c.save()
  c.fillStyle = color
  c.strokeStyle = '#171912df'
  c.lineWidth = 3.5
  c.lineJoin = 'round'
  c.font = 'bold ' + sz + 'px "Microsoft Yahei", "Noto Sans CJK SC", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  label = tr(label)
  c.strokeText(label, x, z)
  c.fillText(label, x, z)
  c.restore()
}
function terrain(world: World) {
  const c = board(SIZE * 5)
  const rng = new Random(713)
  c.scale(5, 5)
  c.translate(SIZE / 2, SIZE / 2)
  c.fillStyle = '#334b51'
  c.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE)
  disc(c, 0, 0, SHORE, '#6b714e', '#b0a376', 2)
  disc(c, lake.x, lake.z, 26, '#425e5e', '#b0a376', 2)
  for (const b of world.buildings) {
    c.fillStyle = '#8d8465'
    c.fillRect(b.x - b.w / 2 - 2, b.z - b.d / 2 - 2, b.w + 4, b.d + 4)
  }
  for (const curb of [true, false])
    for (const road of roads) {
      c.save()
      if (!road.horizontal) c.transform(0, 1, 1, 0, 0, 0)
      const w = road.width + (curb ? 2.83 : 0)
      c.fillStyle = curb ? '#aa9b78' : '#57584e'
      c.fillRect(road.from, road.center - w / 2, road.to - road.from, w)
      if (!curb) {
        c.fillStyle = '#d3be8d6e'
        for (let x = road.from; x < road.to; x += 4) c.fillRect(x, road.center - 0.12, 2, 0.28)
      }
      c.restore()
    }
  for (const b of world.buildings) {
    const x = b.x - b.w / 2,
      z = b.z - b.d / 2
    c.fillStyle = '#383b2f'
    c.fillRect(x - 0.3, z - 0.3, b.w + 0.7, b.d + 1.1)
    c.fillStyle = b.type === 'house' ? '#9e7656' : '#c7ad81'
    c.fillRect(x, z, b.w, b.d)
    c.fillStyle = '#5e4c3e65'
    c.fillRect(x, b.z, b.w, b.d / 2)
  }
  for (const p of world.props) {
    if (p.type === 'tree' || p.type === 'pine' || p.type === 'bush') {
      const rad = p.size * (p.type === 'bush' ? 1.13 : 2.16)
      disc(c, p.x, p.z + 0.46, rad, '#27322592')
      disc(c, p.x, p.z, rad, rng.choice(['#414f34', '#576139', '#58663e', '#787434', '#465c3d']))
    } else if (p.type === 'car' || p.type === 'van' || p.type === 'truck') {
      c.save()
      c.translate(p.x, p.z)
      c.rotate(-p.yaw)
      c.fillStyle = '#31352eb0'
      c.fillRect(-2, -0.9, 4, 1.8)
      c.restore()
    }
  }
  for (const pier of world.piers) {
    c.save()
    c.translate(pier.x, pier.z)
    c.rotate(-pier.yaw)
    c.fillStyle = '#b98658'
    c.fillRect(-1.32, -0.3, 2.64, 6.4)
    c.restore()
  }
  for (let i = 0; i < 95000; i++) {
    c.fillStyle = rng.chance(0.5) ? '#e1c79218' : '#161d1427'
    c.fillRect(rng.range(-192, 192), rng.range(-192, 192), rng.range(0.06, 0.57), rng.range(0.09, 0.58))
  }
  return c.canvas
}
function diamond(c: Canvas, p: Point, r: number, color: string) {
  c.save()
  c.translate(p.x, p.z)
  c.rotate(Math.PI / 4)
  c.lineWidth = 3
  c.strokeStyle = '#171916'
  c.strokeRect(-r, -r, 2 * r, 2 * r)
  c.fillStyle = color
  c.fillRect(-r, -r, 2 * r, 2 * r)
  c.fillStyle = '#39301e'
  c.fillRect(-r * 0.46, -r * 0.46, r * 0.92, r * 0.92)
  c.restore()
}
function fishingMarker(c: Canvas, p: Point, r: number, ready: boolean) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(r / 10, r / 10)
  disc(c, 0, 0, 10, ready ? '#2b666b' : '#424e48', '#192620', 1.8)
  c.strokeStyle = ready ? '#b9faff' : '#928e7d'
  c.lineWidth = 1.35
  c.beginPath()
  c.moveTo(-7, 0)
  c.bezierCurveTo(-3, -5.5, 2, -4.8, 7, 3)
  c.lineTo(7, -3)
  c.bezierCurveTo(2, 4.8, -3, 5.5, -7, 0)
  c.stroke()
  disc(c, -3.3, -0.35, 0.87, c.strokeStyle)
  c.restore()
}
function arrow(c: Canvas, p: Point, yaw: number, s: number) {
  c.save()
  c.translate(p.x, p.z)
  c.rotate(Math.PI - yaw)
  c.scale(s, s)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 47)
  g.addColorStop(0, '#fff6bf80')
  g.addColorStop(1, '#ffefab00')
  c.beginPath()
  c.moveTo(0, 0)
  c.arc(0, 0, 47, -2.13, -1.01)
  c.fillStyle = g
  c.fill()
  c.beginPath()
  c.moveTo(0, -10)
  c.lineTo(7.2, 7)
  c.lineTo(0, 3.8)
  c.lineTo(-7.2, 7)
  c.closePath()
  c.strokeStyle = '#26241a'
  c.lineWidth = 3.4
  c.stroke()
  c.fillStyle = '#fff8d6'
  c.fill()
  c.restore()
}
export class GameMap {
  readonly image: HTMLCanvasElement
  private scale = 1
  private center: Point = { x: 0, z: 0 }
  private zoom = 1
  canvas?: HTMLCanvasElement
  constructor(
    private game: Game,
    private mini: HTMLCanvasElement,
  ) {
    this.image = terrain(this.game.world)
  }
  private plot(c: Canvas, o: Point, w: number, h: number, k: number, yaw = 0) {
    c.fillStyle = '#334b51'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.rotate(yaw)
    c.scale(k, k)
    c.translate(-o.x, -o.z)
    c.drawImage(this.image, -SIZE / 2, -SIZE / 2, SIZE, SIZE)
    c.restore()
    return (p: Point) => {
      const pos = turn(p.x - o.x, p.z - o.z, -yaw)
      return { x: w / 2 + pos.x * k, z: h / 2 + pos.z * k }
    }
  }
  private signalZone(c: Canvas, map: (point: Point) => Point, k: number) {
    if (!this.game.state.active) return
    const { x, z } = map(this.game.site('tower')!)
    const color = this.game.inRange ? '#ffcf60' : '#ff7161'
    c.save()
    c.setLineDash([5, 3])
    disc(c, x, z, SIGNAL_RADIUS * k, color + '17', color, 1.72)
    c.restore()
  }
  radar() {
    const { game: g, mini } = this
    const c = mini.getContext('2d')!
    c.setTransform(2, 0, 0, 2, 0, 0)
    const map = this.plot(c, g.p, 180, 180, 3.62, VIEW_ANGLE)
    this.signalZone(c, map, 3.62)
    const vignette = c.createRadialGradient(90, 90, 24, 90, 90, 89)
    vignette.addColorStop(0, '#16190b15')
    vignette.addColorStop(1, '#101911ae')
    c.fillStyle = vignette
    c.fillRect(0, 0, 180, 180)
    const dog = g.state.dog
    if (distance(dog, g.p) > 2.4) paw(c, map(dog), 6.32)
    if (dog.goal) paw(c, map(g.site(dog.goal.site)!), 7.3)
    const k = map(g.site('keeper')!)
    disc(c, k.x, k.z, 4.42, '#f0cd75', '#22322a', 1.35)
    for (const pier of g.world.piers) fishingMarker(c, map(pier.site!), 7, !g.renewIn(pier.site!))
    for (const plant of g.world.interact.nearby(g.p, 24)) {
      if (plant.kind !== 'gather' || g.renewIn(plant)) continue
      const p = map(plant)
      disc(c, p.x, p.z, 2.43, '#c7ec77', '#2e3d1a', 1)
    }
    for (const camp of [...g.camps, ...g.doors]) {
      const p = map(camp)
      disc(c, p.x, p.z, 3, '#9de8ae', '#272922')
    }
    for (const mob of g.nearby)
      if (mob.hp > 0) {
        const p = map(mob)
        disc(c, p.x, p.z, mob.chase > 0 ? 3.55 : 2.78, '#f0543e', '#4e2016', 1.11)
      }
    const target = g.objective.where
    if (target) diamond(c, map(target), 4.51, '#ffc648')
    if (g.state.mark) diamond(c, map(g.state.mark), 4, '#6ed9df')
    arrow(c, { x: 90, z: 90 }, g.p.yaw - VIEW_ANGLE, 1.07)
    c.lineWidth = 1.12
    for (let i = 0; i < 72; i++) {
      const a = (i * TAU) / 72 + VIEW_ANGLE,
        l = i % 9 === 0 ? 8 : i % 3 === 0 ? 4 : 2.2
      c.beginPath()
      c.moveTo(90 + Math.sin(a) * 90, 90 - Math.cos(a) * 90)
      c.lineTo(90 + Math.sin(a) * (90 - l), 90 - Math.cos(a) * (90 - l))
      c.strokeStyle = i % 9 ? '#e7dcb693' : '#f7efd8'
      c.stroke()
    }
  }
  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.center = { x: 0, z: 0 }
    this.zoom = 1
    let dragging = false,
      pan = false,
      lastX = 0,
      lastY = 0
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      dragging = true
      pan = false
      lastX = e.clientX
      lastY = e.clientY
    }
    canvas.onpointermove = (e) => {
      if (!dragging) return
      if (!pan && Math.hypot(lastX - e.clientX, lastY - e.clientY) < 4) return
      const ax = (lastX - e.clientX) / this.scale,
        az = (lastY - e.clientY) / this.scale
      this.center = { x: clamp(this.center.x + ax, -171, 171), z: clamp(this.center.z + az, -171, 171) }
      lastX = e.clientX
      lastY = e.clientY
      pan = true
      this.draw()
    }
    canvas.onpointerup = (e) => {
      if (!dragging) return
      dragging = false
      if (pan) return
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left - rect.width / 2) / this.scale + this.center.x,
        z = (e.clientY - rect.top - rect.height / 2) / this.scale + this.center.z
      const m = this.game.state.mark
      if (m && Math.hypot(m.x - x, m.z - z) < 15 / this.scale) this.game.state.mark = undefined
      else {
        const w = this.game.world
        const nearby = [...w.piers.map((p) => p.site!), ...(this.zoom > 1.72 ? w.patches : [])]
          .filter((site) => distance({ x, z }, site) * this.scale < (site.kind === 'fish' ? 12 : 6))
          .sort((a, b) => distance(a, { x, z }) - distance(b, { x, z }))[0]
        if (nearby) this.game.state.mark = { x: nearby.x, z: nearby.z }
        else if (w.walkable({ x, z })) this.game.state.mark = { x, z }
      }
      this.game.save()
      this.draw()
    }
    canvas.onpointercancel = () => (dragging = false)
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.adjust(e.deltaY > 0 ? -0.25 : 0.25)
    }
    this.draw()
  }
  adjust(d: number) {
    if (!d) {
      this.center = { x: this.game.p.x, z: this.game.p.z }
      this.zoom = 2.5
    } else this.zoom = clamp(this.zoom + d, 0.8, 5)
    this.draw()
  }
  draw() {
    if (!this.canvas) return
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    this.canvas.width = w * 2
    this.canvas.height = h * 2
    const c = this.canvas.getContext('2d')!,
      g = this.game
    c.scale(2, 2)
    this.scale = ((Math.min(w, h) - 24) / 352) * this.zoom
    const map = this.plot(c, this.center, w, h, this.scale)
    c.fillStyle = '#17191537'
    c.fillRect(0, 0, w, h)
    for (let i = -10; i <= 10; i++) {
      const p = map({ x: i * 32, z: i * 32 })
      c.fillStyle = '#f3d9af27'
      c.fillRect(p.x, 0, 1, h)
      c.fillRect(0, p.z, w, 1)
    }
    this.signalZone(c, map, this.scale)
    const goal = g.objective.where
    const name = (o: Point, label: string, clr: string, r: number) => {
      const p = map(o)
      disc(c, p.x, p.z, r, clr, '#21231d', 1.7)
      text(c, label, p.x, p.z + 16, clr, 12)
    }
    for (const l of g.world.landmarks) {
      if (this.scale < 1.1 && (l.name === '加油站' || l.name === '林间小屋')) continue
      if (l.icon === 'water' && this.zoom < 1.24) continue
      if (goal && Math.hypot(goal.x - l.x, goal.z - l.z) < 10) continue
      name(l, l.name, l.icon === 'water' ? '#ade4ee' : '#f1e7c9', 3.67)
    }
    const keeper = g.world.lookout.site!
    name(keeper, keeper.label, '#f4ce86', 4.52)
    const lakeCenter = map(lake)
    if (this.scale > 1.32) text(c, '明镜湖', lakeCenter.x, lakeCenter.z, '#b5e7ea', 12)
    for (const pier of g.world.piers) {
      const s = pier.site!,
        p = map(s)
      fishingMarker(c, p, w > 520 ? 10 : 8, !g.renewIn(s))
      if (hasLamp(s) && g.state.keeper.gift)
        disc(c, p.x + 8, p.z - 7, 3.38, illuminated(g.state.keeper, s) ? '#ffca49' : '#3f463c', '#f5dd9c', 1.23)
      if (this.scale > 2.18) text(c, s.label, p.x, p.z - 19, '#a1e6ea', 12)
    }
    if (this.zoom > 1.72)
      for (const plant of g.world.patches) {
        const p = map(plant)
        disc(c, p.x, p.z, 3.52, g.renewIn(plant) ? '#717564' : '#c3e378', '#29371e', 1.4)
      }
    for (const door of g.doors) name(door, '庇护所', '#bfe886', 4.6)
    for (const camp of g.camps) name(camp, '营地', '#c1efac', 4.6)
    if (this.zoom > 1.72)
      for (const e of g.nearby)
        if (e.hp > 0) {
          const p = map(e)
          disc(c, p.x, p.z, 2.66, '#f67359', '#541d1a')
        }
    if (goal) {
      const p = map(goal)
      diamond(c, p, 6, '#ffcb4d')
      text(c, g.objective.target!.label, p.x, p.z - 19, '#ffdb7e', 13)
    }
    const d = g.state.dog
    if (d.mode === 'stray' || d.mode === 'stay' || distance(d, g.p) * this.scale > 14) {
      const point = map(d)
      paw(c, point, 8.4)
      if (this.scale > 2.07)
        text(c, d.mode === 'stray' ? '牧羊犬' : '麦穗', point.x, point.z + 21, '#c5efad', 12)
    }
    if (d.goal) {
      const s = g.site(d.goal.site)!,
        point = map(s)
      paw(c, point, 9)
      if (this.scale > 1.87) text(c, s.label, point.x, point.z + 21, '#c5efad', 12)
    }
    if (g.state.mark) diamond(c, map(g.state.mark), 5.2, '#77e2ee')
    arrow(c, map(g.p), g.p.yaw, 1.17)
    text(c, 'N', w - 28, 21, '#eee1be', 14)
    c.fillStyle = '#eee1be'
    c.beginPath()
    c.moveTo(w - 28, 32)
    c.lineTo(w - 21, 51)
    c.lineTo(w - 28, 47)
    c.lineTo(w - 35, 51)
    c.fill()
  }
}
