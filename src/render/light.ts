import type { Bounds, World } from '../game/world'
import type { Point } from '../game/math'

// Intersect the light's footprint with the same oriented rectangles as
// the town. Only walls, tall vehicles and closed entrances stop the beam.
export function blockers(world: World, p: Point, doors: Point[]) {
  const list = [...new Set(world.solids.nearby(p, 13))].filter((b) => b.wall)
  for (const door of doors) list.push({ ...door, hw: 1.12, hd: 0.158, cos: 1, sin: 0, wall: true })
  return list
}
export function litDistance(p: Point, dx: number, dz: number, max: number, objects: Bounds[]) {
  let end = max
  for (const b of objects) {
    const x = p.x - b.x,
      z = p.z - b.z
    const ox = x * b.cos - z * b.sin,
      oz = x * b.sin + z * b.cos
    const ux = dx * b.cos - dz * b.sin,
      uz = dx * b.sin + dz * b.cos
    let near = 0,
      far = end
    if (Math.abs(ux) < 1e-8) {
      if (Math.abs(ox) > b.hw) continue
    } else {
      const a = (-b.hw - ox) / ux,
        c = (b.hw - ox) / ux
      near = Math.max(near, Math.min(a, c))
      far = Math.min(far, Math.max(a, c))
    }
    if (Math.abs(uz) < 1e-8) {
      if (Math.abs(oz) > b.hd) continue
    } else {
      const a = (-b.hd - oz) / uz,
        c = (b.hd - oz) / uz
      near = Math.max(near, Math.min(a, c))
      far = Math.min(far, Math.max(a, c))
    }
    if (near <= far) end = near
  }
  return end
}
