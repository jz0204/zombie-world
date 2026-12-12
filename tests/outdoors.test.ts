import test from 'node:test'
import assert from 'node:assert/strict'
import { World, dryLand, type Site } from '../src/game/world'
import { Game } from '../src/game/simulation'
import { Cast, fishRenewal, greensRenewal, initialOutdoors, dishes, meals } from '../src/game/outdoors'
import { offset, distance } from '../src/game/math'
import { idle, makeEnemy } from '../src/game/state'
import { decodeRun } from '../src/game/save'
import { walk, Routes } from './walk'
const world = new World()
const pier = world.sites.get('eastPier')!
function at(site: Site) {
  const g = new Game(world)
  g.nearby = g.state.enemies = []
  Object.assign(g.p, { x: site.x, z: site.z })
  return g
}
function land(g: Game, s: Site) {
  const c = g.beginFishing(s, false)
  assert(c, 'should be able to cast: ' + g.fishingError(s))
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 180 && Math.abs(c.cursor - c.target) > 0.007; j++) c.update(1 / 60)
    assert(g.reel(s, c))
  }
  assert(c.landed)
  assert(c.length >= 57 && c.length <= 60)
  return c
}
test('All four decks extend over water, allow walking along the edges and stop at deep water', () => {
  assert.equal(world.piers.length, 4)
  for (const p of world.piers) {
    const s = p.site!,
      player = { x: p.x, z: p.z }
    assert(dryLand(p.x, p.z))
    assert(!dryLand(s.x, s.z))
    assert(world.free(s))
    const walk = (a: number) => world.move(player, 0.08 * Math.sin(a), 0.08 * Math.cos(a))
    for (let i = 0; i < 100; i++) walk(p.yaw + 0.3)
    assert(world.walkable(player))
    assert(distance(s, player) < s.radius)
    assert(!world.walkable(offset(p, p.yaw, 6.4)))
    assert(!world.walkable(offset(s, p.yaw + Math.PI / 2, 1.7)))
    for (let i = 0; i < 87; i++) walk(p.yaw + Math.PI)
    assert(dryLand(player.x, player.z))
  }
})
test('Cast, strike, land and miss work at different frame rates with both types of tackle', () => {
  for (const own of [false, true])
    for (const slow of [false, true])
      for (const dt of [0.016, 0.05, 0.12]) {
        const c = new Cast(own, slow, 159)
        const caught = () => {
          for (let i = 0; i < 500 && !c.inZone; i++) c.update(dt)
          assert(c.inZone)
          assert(c.reel())
        }
        assert(!c.reel())
        caught()
        caught()
        assert(c.landed)
        assert.equal(c.misses, 1)
        assert(!c.reel())
        assert(c.width >= (own ? 0.43 : 0.29))
        assert(c.target >= c.width / 2 && c.target + c.width / 2 <= 1)
      }
})
test('Time, safety, location and actual inventory capacity are checked before fishing', () => {
  const g = at(pier)
  assert(!g.beginFishing(world.sites.get('westPier')!, false))
  const e = makeEnemy({ x: g.p.x + 0.3, z: g.p.z, id: 7, skin: 1 })
  g.nearby.push(e)
  assert(!g.beginFishing(pier, false))
  e.hp = 0
  g.p.bleed = 7
  assert(!g.beginFishing(pier, false))
  g.p.bleed = 0
  g.state.active = true
  assert(!g.beginFishing(pier, false))
  g.state.active = false
  g.bag.wood = 24
  assert(!g.beginFishing(pier, false))
  g.bag.wood = 1
  g.bag.cloth = g.bag.metal = 1
  g.craft('rod')
  assert.equal(g.bag.rod, 1)
  assert(g.craftError('rod'))
  const cast = g.beginFishing(pier, true)!
  assert(cast.ownRod)
  assert(!g.reel(pier, cast))
  assert(!g.reel(pier, cast))
  assert(cast.over && !cast.landed)
  assert(!g.bag.fish)
  assert.equal(g.renewIn(pier), 0)
  const landed = land(g, pier)
  assert.equal(g.bag.fish, 1)
  assert.equal(g.state.outdoors.fish, 1)
  assert.equal(g.state.outdoors.longest, landed.length)
  assert(!g.reel(pier, landed))
  assert(!g.beginFishing(pier, false))
  const restored = new Game(world, decodeRun(JSON.stringify(g.state), world))
  assert.equal(restored.renewIn(pier), fishRenewal)
  restored.state.clock += fishRenewal
  assert(!restored.reel(pier, landed))
  land(restored, pier)
  assert.equal(restored.bag.fish, 2)
})
test('Forage renews on the world clock and never awards items if full or out of range', () => {
  const patch = world.patches[0]
  const g = at(patch)
  g.bag.wood = 24
  g.bag.cloth = 2
  assert.equal(g.weight, g.limit)
  g.interact(patch)
  assert(!g.bag.greens)
  delete g.bag.cloth
  g.interact(patch)
  assert.equal(g.weight, g.limit)
  delete g.bag.wood
  g.interact(patch)
  g.interact(world.patches.at(-1)!)
  assert.equal(g.bag.greens, 1)
  assert.equal(g.state.outdoors.greens, 1)
  assert.equal(g.state.training.xp, 2)
  g.state.clock += greensRenewal - 0.1
  assert.equal(g.renewIn(patch), 1)
  g.state.clock += 0.1
  g.interact(patch)
  assert.equal(g.bag.greens, 2)
})
test('Fresh food must be cooked at camp and portable meals apply their own stats without stacking durations', () => {
  const g = at(world.patches[0])
  Object.assign(g.p, { x: 0, z: 0 })
  g.bag.fire = 1
  g.use('fire')
  const camp = g.camps[0]
  assert(!g.cook(camp, 'soup'))
  Object.assign(g.bag, { greens: 2, fish: 2 })
  assert(!g.use('fish'))
  assert(!g.cook(pier, 'roast'))
  for (const id of dishes) {
    assert(g.cook(camp, id))
    assert.equal(g.bag[id], 1)
  }
  assert.equal(g.bag.water, 1)
  assert(!g.bag.fish && !g.bag.greens)
  assert.equal(g.state.outdoors.cooked, 3)
  for (const id of [...dishes].reverse()) {
    Object.assign(g.p, { hp: 20, food: 10, water: 13 })
    assert(g.use(id))
    assert.equal(g.p.food, 10 + meals[id].food)
    assert.equal(g.p.water, 13 + meals[id].water)
    assert.equal(g.p.hp, 20 + meals[id].hp)
    assert.equal(g.fedMinutes, 240)
    assert(!g.bag[id])
  }
  const restored = new Game(world, decodeRun(JSON.stringify(g.state), world))
  restored.state.started = true
  restored.p.food = 90
  restored.p.water = 95
  restored.tick(0.2, idle)
  const after = restored.p.food
  restored.state.clock += 240
  restored.tick(0.2, idle)
  assert(Math.abs((90 - after) * 2 - (after - restored.p.food)) < 1e-6)
  assert.equal(restored.fedMinutes, 0)
  restored.restart()
  assert.deepEqual(restored.state.outdoors, initialOutdoors())
})
test('Saving before the field update preserves all old data and ignores malformed timers', () => {
  const g = new Game(world)
  const raw = (outdoors: unknown) => JSON.stringify({ ...g.state, outdoors })
  assert.deepEqual(decodeRun(raw(undefined), world), JSON.parse(raw(initialOutdoors())))
  for (const invalid of [
    { ready: { intro: 333 } },
    { ready: { eastPier: -1 } },
    { greens: -2 },
    { longest: '4' },
    { fedUntil: null },
  ]) {
    assert(!decodeRun(raw({ ...g.state.outdoors, ...invalid }), world))
  }
})
test('Survival route from the market to the lake, including a real catch and a cooked dinner', () => {
  const nav = new Routes(world),
    g = new Game(world)
  walk(g, nav, g.site('intro')!)
  g.take(g.closest)
  g.craft('fire')
  walk(g, nav, world.patches[0])
  g.interact()
  assert.equal(g.bag.greens, 1)
  walk(g, nav, pier)
  assert.equal(g.closest?.id, pier.id)
  land(g, pier)
  const p = world.piers[0]
  const exit = { ...pier, x: p.x, z: p.z, radius: 1.7 }
  walk(g, nav, exit)
  assert(g.use('fire'))
  const camp = g.camps[0]
  assert(g.cook(camp, 'soup'))
  assert(g.use('soup'))
  assert.equal(g.fedMinutes, 240)
  assert(!g.dead)
})
