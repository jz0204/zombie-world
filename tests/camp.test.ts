import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/simulation'
import { distance } from '../src/game/math'
import {
  barrelWater,
  blockedByFarm,
  bottles,
  farmBounds,
  growingTime,
  growth,
  nextRain,
  raining,
  stage,
} from '../src/game/camp'
import { idle } from '../src/game/state'
import { route } from '../src/game/path'
import { decodeRun } from '../src/game/save'
import { World, collide, dryLand } from '../src/game/world'
import { farmKey, farmModels } from '../src/render/camp'
import { Geo } from '../src/render/geometry'
import { walk, Routes, survivor } from './walk'
const world = new World()
function camp() {
  const g = new Game(world)
  g.state.enemies = g.nearby = []
  Object.assign(g.bag, { fire: 1, metal: 2, wood: 2, cloth: 2, greens: 1 })
  assert(g.use('fire'))
  return { g, s: g.camps[0] }
}
test('Rainfall integrates partial showers and sleep on the existing weather clock', () => {
  for (const since of [980, 1062, 1100, 1147, 1767, 8221, 10070]) {
    const b = { x: 0, z: 0, since, stored: 0 }
    let wet = 0
    for (let i = since; i <= since + 985; i++) {
      assert.equal(barrelWater(b, i), Math.min(4, wet / 40))
      assert.equal(raining(i), (i + 306) % 456 < 85)
      assert(raining(nextRain(i)))
      assert(nextRain(i) >= i)
      if (raining(i)) wet++
    }
  }
})
test('Each upgrade costs materials once and refuses distant, unavailable and forged sites', () => {
  const { g, s } = camp()
  const old = g.state.training.xp
  assert(!g.tend({ ...s }, 'bed'))
  g.p.x += 6
  assert(!g.tend(s, 'barrel'))
  g.p.x -= 6
  assert(!g.tend(s, 'harvest'))
  assert(!g.tend(s, 'plant'))
  assert(!g.tend(s, 'bottle'))
  assert(g.tend(s, 'bed'))
  assert(!g.tend(s, 'bed'))
  assert.equal(g.bag.cloth, 1)
  assert(!g.bag.wood)
  g.bag.metal = 1
  assert(!g.tend(s, 'barrel'))
  assert.equal(g.bag.metal, 1)
  g.bag.metal = 2
  assert(g.tend(s, 'barrel'))
  assert(!g.tend(s, 'barrel'))
  assert(!g.bag.cloth && !g.bag.metal)
  assert.equal(g.state.training.xp, old + 12)
  assert(g.tend(s, 'plant'))
  assert(!g.tend(s, 'plant'))
  assert(!g.bag.greens)
  const d = g.state.farms[s.id].bed!
  assert.equal(stage(d, g.state.clock), 1)
  assert.equal(d.waterAt, nextRain(g.state.clock))
  assert(g.tend(s, 'water'))
  assert(!g.tend(s, 'water'))
  assert.equal(g.bag.water, 1)
  assert.equal(d.waterAt, g.state.clock)
  g.state.clock += growingTime - 0.1
  assert(!g.tend(s, 'harvest'))
  g.state.clock += 0.1
  assert.equal(growth(d, g.state.clock), 1)
  assert(g.tend(s, 'harvest'))
  assert(!g.tend(s, 'harvest'))
  assert.equal(g.state.training.xp, old + 15)
  assert.equal(stage(d, g.state.clock), 0)
  assert.equal(g.bag.greens, 3)
})

test('A roofless garden waits for rain, fills while asleep, and never discards output for lack of room', () => {
  const { g, s } = camp()
  assert(g.tend(s, 'barrel') && g.tend(s, 'bed'))
  assert(g.tend(s, 'plant'))
  assert(!g.rain && !g.restError)
  g.sleep()
  const { bed, barrel } = g.state.farms[s.id]
  assert.equal(bottles(barrel!, g.state.clock), 2)
  assert.equal(stage(bed!, g.state.clock), 5)
  assert.equal(g.bag.water, 2)
  g.bag.wood = 24
  assert.equal(g.weight, 15.8)
  assert(!g.tend(s, 'harvest') && !g.tend(s, 'bottle'))
  g.bag.wood = 23
  assert(g.tend(s, 'bottle'))
  assert.equal(g.bag.water, 3)
  assert.equal(bottles(barrel!, g.state.clock), 1)
  assert(!g.tend(s, 'harvest'))
  delete g.bag.wood
  assert(g.tend(s, 'harvest') && g.tend(s, 'bottle'))
  assert.equal(g.bag.greens, 3)
  assert.equal(g.bag.water, 4)
  assert.equal(barrelWater(barrel!, g.state.clock), 0.125)
  g.state.clock += 1440 * 50
  assert.equal(bottles(barrel!, g.state.clock), 4)
  assert(g.tend(s, 'bottle'))
  assert.equal(g.bag.water, 8)
  assert(!g.tend(s, 'bottle'))
})
test('Camp fixtures have real footprints, walkers can route around them and new runs clear them', () => {
  const { g, s } = camp()
  assert(g.tend(s, 'bed') && g.tend(s, 'barrel'))
  const bounds = farmBounds(g.state.farms)
  assert.equal(bounds.length, 2)
  for (const box of bounds) {
    assert(dryLand(box.x, box.z) && world.free(box, 0.8))
    const a = { x: box.x - 1.7, z: box.z },
      b = { x: box.x + 1.7, z: box.z }
    const blocked = (p: typeof a, q: typeof b) => blockedByFarm(bounds, p, q)
    assert(blocked(a, b))
    const steps = route(world, a, b, { blocked })
    let pos = a
    for (const step of steps) {
      assert(!blocked(pos, step))
      pos = step
    }
    assert(distance(pos, b) < 0.76)
  }
  const barrel = g.state.farms[s.id].barrel!
  const dx = barrel.x - g.p.x,
    dz = barrel.z - g.p.z
  g.tick(1.1, { ...idle, x: dx, z: dz })
  assert(distance(g.p, barrel) > 0.708)
  assert(!bounds.some((b) => collide(g.p, 0.359, b)))
  g.restart()
  assert.equal(g.camps.length, 0)
  assert.deepEqual(g.state.farms, {})
  g.state.enemies = []
  g.tick(distance(g.p, barrel) / 3.39, { ...idle, x: dx, z: dz })
  assert(distance(g.p, barrel) < 0.02)
})

test('Persisting a camp retains exact water and growth, rejects corrupt fixtures and accepts older saves', () => {
  const { g, s } = camp()
  assert(g.tend(s, 'barrel') && g.tend(s, 'bed') && g.tend(s, 'plant'))
  const encoded = JSON.stringify(g.state)
  const read = () => JSON.parse(encoded)
  assert.deepEqual(decodeRun(encoded, world)?.farms, g.state.farms)
  const old = read()
  delete old.farms
  assert.deepEqual(decodeRun(JSON.stringify(old), world)?.farms, {})
  for (const altered of [
    { barrel: { stored: -1 } },
    { barrel: { since: g.state.clock + 1 } },
    { bed: { waterAt: null } },
    { bed: { x: 0, z: 101 } },
  ]) {
    const run = read()
    const f = run.farms[s.id]
    for (const [key, patch] of Object.entries(altered)) Object.assign(f[key], patch)
    assert(!decodeRun(JSON.stringify(run), world))
  }
  const orphan = read()
  orphan.extra = []
  assert(!decodeRun(JSON.stringify(orphan), world))
  const f = g.state.farms[s.id]
  const identities = new Set<string>()
  for (const delta of [-1, 0, 120, 240, 360]) {
    const time = f.bed!.waterAt! + delta
    const geo = new Geo()
    farmModels(geo, s, f, time)
    identities.add(farmKey(f, time))
    const model = geo.geometry()
    assert(model.attributes.position.array.every(Number.isFinite))
    assert(model.attributes.position.count / 3 < 2600)
    model.dispose()
  }
  assert.equal(identities.size, 5)
})

test('Gather, befriend the dog and build both upgrades on foot, then cook the harvest after a rainy night', () => {
  const nav = new Routes(world),
    g = new Game(world)
  for (const id of ['intro', 'greens13', 'battery', 'dog', 's54']) {
    const site = g.site(id)!
    walk(g, nav, site)
    assert.equal(g.closest?.id, site.id)
    if (id === 'dog') assert(g.meetDog('can'))
    else if (id === 'greens13') g.interact()
    else g.take(site)
  }
  g.craft('fire')
  walk(g, nav, { ...g.site('dog')!, x: -12, z: 11, radius: 1.6 })
  for (let n = 0; n < 50; n++) survivor(g)
  assert(g.use('fire'))
  const site = g.camps[0]
  assert.equal(g.closest, site)
  assert(g.rain)
  assert(g.tend(site, 'barrel') && g.tend(site, 'bed') && g.tend(site, 'plant'))
  assert(!g.tend(site, 'water'))
  assert.equal(g.restError, '')
  g.sleep()
  const saved = decodeRun(JSON.stringify(g.state), world)!
  const restored = new Game(world, saved),
    camp = restored.camps[0]
  assert(restored.tend(camp, 'bottle') && restored.tend(camp, 'harvest'))
  assert.equal(restored.bag.water, 4)
  assert.equal(restored.bag.greens, 3)
  assert(restored.cook(camp, 'stew'))
  assert.equal(restored.bag.greens, 2)
  assert.equal(restored.bag.stew, 1)
})
