import type { World } from './world'
import { distance, type Point } from './math'

type Cell = Point & { cost: number; estimate: number; parent?: Cell }
type Guide = {
  arrived?: (p: Point) => boolean
  blocked: (a: Point, b: Point) => boolean
}
// The ordinary chase only needs a short path. A dog can lead to a point
// beside a solid container and must also respect player-built barricades.
export function route(world: World, from: Point, to: Point, guide?: Guide): Point[] {
  const first = { x: from.x, z: from.z, cost: 0, estimate: distance(from, to) }
  const open: Cell[] = [first]
  const best = new Map<number, number>()
  let nearest: Cell = first,
    remaining = first.estimate
  const budget = guide?.arrived ? 1850 : 320
  for (let k = 0; k < budget && open.length; k++) {
    let i = 0
    for (let j = 1; j < open.length; j++) if (open[j].estimate < open[i].estimate) i = j
    const c = open[i]
    open[i] = open[open.length - 1]
    open.pop()
    const dist = distance(c, to)
    if (dist < remaining) {
      remaining = dist
      nearest = c
    }
    if (guide?.arrived ? guide.arrived(c) : dist < 0.75) {
      nearest = c
      break
    }
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        if (!u && !v) continue
        const x = c.x + u * 0.74,
          z = c.z + v * 0.74
        const key = Math.round((x - from.x) / 0.74) * 200 + Math.round((z - from.z) / 0.74)
        const cost = c.cost + Math.hypot(u, v) * 0.74
        if (cost >= (best.get(key) ?? Infinity)) continue
        if (!world.free({ x, z }, 0.34) || !world.free({ x: (x + c.x) / 2, z: (z + c.z) / 2 }, 0.34)) continue
        if (guide?.blocked(c, { x, z })) continue
        best.set(key, cost)
        open.push({ x, z, cost, estimate: cost + 1.08 * Math.hypot(x - to.x, z - to.z), parent: c })
      }
  }
  const points: Point[] = []
  for (let c: Cell | undefined = nearest; c?.parent; c = c.parent) points.push({ x: c.x, z: c.z })
  const path: Point[] = []
  let p = from
  while (points.length) {
    const i = points.findIndex((step) => !guide?.blocked(p, step) && world.pathClear(p, step, 0.34))
    p = points[Math.max(i, 0)]
    path.push(p)
    points.splice(Math.max(i, 0))
  }
  return path
}
