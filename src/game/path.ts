import type { World } from './world'
import { distance, type Point } from './math'

type Cell = Point & { cost: number; estimate: number; parent?: Cell }
// Short-range A* is only needed after sight or noise attracts an infected and
// straight-line pursuit is blocked. Return a smoothed, collision-checked route.
export function route(world: World, from: Point, to: Point): Point[] {
  const first = { x: from.x, z: from.z, cost: 0, estimate: distance(from, to) }
  const open: Cell[] = [first]
  const best = new Map<number, number>()
  let nearest: Cell = first,
    remaining = first.estimate
  for (let k = 0; k < 320 && open.length; k++) {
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
    if (dist < 0.75) break
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        if (!u && !v) continue
        const x = c.x + u * 0.74,
          z = c.z + v * 0.74
        const key = Math.round((x - from.x) / 0.74) * 200 + Math.round((z - from.z) / 0.74)
        const cost = c.cost + Math.hypot(u, v) * 0.74
        if (cost >= (best.get(key) ?? Infinity)) continue
        if (!world.free({ x, z }, 0.34) || !world.free({ x: (x + c.x) / 2, z: (z + c.z) / 2 }, 0.34)) continue
        best.set(key, cost)
        open.push({ x, z, cost, estimate: cost + 1.08 * Math.hypot(x - to.x, z - to.z), parent: c })
      }
  }
  const points: Point[] = []
  for (let c: Cell | undefined = nearest; c?.parent; c = c.parent) points.push({ x: c.x, z: c.z })
  const path: Point[] = []
  let p = from
  while (points.length) {
    const i = points.findIndex((step) => world.pathClear(p, step, 0.34))
    p = points[Math.max(i, 0)]
    path.push(p)
    points.splice(Math.max(i, 0))
  }
  return path
}
