import test from 'node:test'
import assert from 'node:assert/strict'
import { World, dryLand } from '../src/game/world'
import { Game, SIGNAL_TIME } from '../src/game/simulation'
import { idle, makeEnemy, MAX_AXE } from '../src/game/state'
import { distance, turn } from '../src/game/math'
import { route } from '../src/game/path'
import { decodeRun } from '../src/game/save'
import { Routes, survivor, walk } from './walk'
const world = new World()
const nav = new Routes(world)
const origin = { x: 0, z: 0 }

function solo() {
  const g = new Game(world)
  g.state.enemies = []
  g.nearby = []
  g.state.started = true
  return g
}
function step(g: Game, duration: number, input = idle) {
  for (let t = 0; t < duration - 0.0001; t += 0.05) g.tick(Math.min(duration - t, 0.05), input)
}

test('The opening is safe until the first action', () => {
  const g = new Game(world),
    initial = JSON.stringify(g.state)
  assert(world.free(g.p))
  step(g, 20)
  assert.equal(JSON.stringify(g.state), initial)
  assert.equal(g.objective.target?.id, 'intro')
  step(g, 0.25, { ...idle, x: 1 })
  assert(g.p.x > 0.81)
  assert(g.state.elapsed > 0.2)
})
test('Opening is per run and migrates v1 saves without resetting a survivor', () => {
  const g = new Game(world)
  const legacy = () => JSON.stringify({ ...g.state, prologueSeen: undefined })
  assert.equal(decodeRun(legacy(), world)?.prologueSeen, false)
  g.state.prologueSeen = true
  assert.equal(decodeRun(JSON.stringify(g.state), world)?.prologueSeen, true)
  step(g, 1, { ...idle, x: 1 })
  g.take(g.site('intro')!)
  const restored = decodeRun(legacy(), world)!
  assert.deepEqual(restored, JSON.parse(JSON.stringify(g.state)))
  g.restart()
  assert.equal(g.state.prologueSeen, false)
})
test('Map generation is stable for existing saves', () => {
  const second = new World()
  assert.deepEqual(world.sites, second.sites)
  assert.deepEqual(world.spawns, second.spawns)
  assert(world.buildings.length >= 40)
  for (const e of world.spawns) assert(world.free(e, 0.34))
})
test('All building entrances and searchable locations can be reached on foot', () => {
  nav.flood(origin)
  for (const b of world.buildings) {
    const door = { x: b.x + b.door * b.dir, z: b.z + b.d * b.dir * 0.5 }
    assert(world.free(door), 'door ' + b.id)
    assert(nav.reached(door.x, door.z), 'room ' + b.id)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) assert(dryLand(b.x + (s * b.w) / 2, b.z + (t * b.d) / 2), 'dry ' + b.id)
    for (const a of world.buildings)
      if (a !== b) assert(Math.abs(a.x - b.x) > (a.w + b.w) / 2 || Math.abs(a.z - b.z) > (a.d + b.d) / 2)
  }
  for (const site of world.sites.values()) assert(nav.approach(site), 'site ' + site.id)
})
test('Walking diagonally is normalized and sprinting uses stamina', () => {
  const g = solo()
  g.tick(0.25, { ...idle, x: 1, z: 1, sprint: true })
  assert(Math.abs(distance(g.p, origin) - 5.72 * 0.25) < 0.01)
  assert(g.p.energy < 99)
  step(g, 1)
  assert.equal(g.p.energy, 100)
  g.toggleCrouch()
  const p = { ...g.p }
  g.tick(0.15, { ...idle, x: 1 })
  assert(distance(p, g.p) < 0.28)
})
test('Walls stop sprinting and local navigation finds an open entrance', () => {
  const g = solo(),
    goal = { x: -8, z: -9.1 }
  Object.assign(g.p, { x: -7, z: -4 })
  step(g, 0.97, { ...idle, z: -1, sprint: true })
  assert(!g.indoors)
  assert(!world.pathClear(g.p, goal))
  const path = route(world, { x: -4.25, z: -3.65 }, goal)
  assert(path.length > 1)
  assert(distance(path.at(-1)!, goal) < 1)
})
test('Loot, dropped items, crafted camp and searched containers survive reload', () => {
  const g = solo(),
    s = g.site('intro')!
  step(g, 1.74, { ...idle, ...turn(-1, 0, -0.57) })
  assert.equal(g.closest?.id, s.id)
  g.interact()
  assert(g.take(s))
  g.take(s)
  assert.equal(g.bag.radio, 1)
  assert.equal(g.state.looted, 1)
  assert.equal(g.objective.target?.id, 'battery')
  g.craft('fire')
  assert.equal(g.bag.wood, undefined)
  assert.equal(g.bag.fire, 1)
  assert(g.use('fire'))
  assert.equal(g.camps.length, 1)
  assert(distance(g.camps[0], g.p) > 1)
  g.drop('can')
  g.drop('radio')
  const restored = new Game(world, JSON.parse(JSON.stringify(g.state)))
  assert(restored.empty(s))
  assert.equal(restored.camps.length, 1)
  assert.equal(restored.bag.radio, 1)
  assert.equal(restored.bag.can, 2)
  const pile = restored.state.extra.find((o) => o.id.startsWith('bag'))!
  restored.take(pile)
  assert.equal(restored.bag.can, 3)
  assert.equal(s.stock.radio, 1)
})
test('Overweight loot stays available and never duplicates mission items', () => {
  const g = solo(),
    s = g.site('intro')!
  g.bag.wood = 24
  assert.equal(g.weight, 15.8)
  assert(!g.take(s))
  assert.equal(g.bag.radio, 1)
  assert(g.weight <= g.limit)
  assert.equal(g.loot(s).wood, 3)
  assert.equal(g.loot(s).radio, undefined)
  g.take(s)
  assert.equal(g.bag.radio, 1)
  g.bag.wood = 10
  assert(g.take(s))
  assert.equal(g.bag.wood, 13)
})
test('Rest advances the day, healing consumes stock, thirst and injury have consequences', () => {
  const g = solo()
  assert(!g.use('bandage'))
  g.p.hp = 40
  g.p.bleed = 25
  assert(g.restError)
  assert(g.use('bandage'))
  assert.equal(g.p.hp, 68)
  assert.equal(g.p.bleed, 0)
  assert.equal(g.bag.bandage, 1)
  g.sleep()
  assert.equal(g.day, 2)
  assert.equal(g.p.hp, 100)
  g.p.water = 0
  step(g, 4)
  assert(g.p.hp < 98)
  assert(g.use('water'))
  g.interact(Array.from(world.sites.values()).find((s) => s.kind === 'well')!)
  assert.equal(g.p.water, 100)
  assert.equal(g.bag.water, 4)
  g.p.water = 0
  g.p.hp = 0.1
  step(g, 1)
  assert(g.dead)
  assert.equal(g.state.cause, '脱水')
})
test('Hostiles can chase, hurt and kill an idle player', () => {
  const g = solo()
  const e = makeEnemy({ id: 1, skin: 1, x: 1.9, z: 1.9 })
  g.state.enemies = [e]
  step(g, 0.6)
  assert(e.chase > 0)
  step(g, 3)
  assert(g.p.hp < 100)
  step(g, 35)
  assert.equal(g.p.hp, 0)
  assert.equal(g.events.filter((e) => e.type === 'dead').length, 1)
})
test('Stealth, directional attacks, auto-aim and durability affect encounters', () => {
  const g = solo()
  const e = makeEnemy({ id: 1, x: 4, z: 0, skin: 0 })
  g.state.enemies = [e]
  g.toggleCrouch()
  step(g, 0.75)
  assert.equal(e.chase, 0)
  g.toggleCrouch()
  step(g, 0.71)
  assert(e.chase > 0)
  Object.assign(e, { x: 1.3, z: 0 })
  g.tick(0.05, { ...idle, aim: -Math.PI / 2, swing: true })
  assert.equal(e.hp, 80)
  step(g, 1.5, { ...idle, auto: true })
  assert.equal(e.hp, 0)
  assert.equal(g.state.kills, 1)
  assert.equal(g.p.durability, MAX_AXE - 2)
  g.bag.wood = 1
  g.bag.metal = 2
  g.craft('repair')
  assert.equal(g.p.durability, MAX_AXE)
})
test('Signal pauses outside the tower radius and cannot be started without parts', () => {
  const g = solo()
  g.beginSignal()
  assert(!g.state.active)
  Object.assign(g.bag, { radio: 1, battery: 1, fuse: 1 })
  g.beginSignal()
  step(g, 1.2)
  assert.equal(g.state.signal, 0)
  assert(!g.state.won)
})
test('Continuous survival playthrough: supply run, repair, defence, airdrop and free play', () => {
  const g = new Game(world)
  for (const id of ['intro', 'battery', 'fuse', 'tower']) {
    const site = g.site(id)!
    assert.equal(g.objective.target?.id, id)
    walk(g, nav, site)
    assert.equal(g.closest.id, site.id)
    g.interact()
    if (id === 'tower') g.beginSignal()
    else assert(g.take(site))
  }
  assert(g.state.active)
  const encountered = g.state.enemies.length
  for (let i = 0; i < 1240 && !g.dead && !g.state.won; i++) survivor(g)
  assert(!g.dead)
  assert(g.state.won)
  assert(g.state.enemies.length > encountered)
  assert.equal(g.state.signal, SIGNAL_TIME)
  assert(g.night)
  assert(g.state.kills > 10)
  assert(g.state.airdrop)
  const last = g.state.elapsed
  step(g, 0.45)
  assert(g.state.elapsed > last)
})

test('Barricades persist, block movement, can be taken down and eventually break under pressure', () => {
  const g = solo(),
    gate = world.sites.get('door4')!
  assert.equal(gate.kind, 'gate')
  Object.assign(g.p, { x: gate.x, z: gate.z + 1.2 })
  assert.equal(g.closest?.id, gate.id)
  assert(!g.reinforce(gate))
  Object.assign(g.bag, { wood: 4, metal: 2 })
  assert(g.reinforce(gate))
  assert.equal(g.doors.length, 1)
  const restored = new Game(world, JSON.parse(JSON.stringify(g.state)))
  step(restored, 1, { ...idle, z: -1 })
  assert(restored.p.z > gate.z + 0.5)
  assert(restored.reinforce(gate))
  assert.equal(restored.bag.wood, 3)
  step(restored, 0.52, { ...idle, z: -1 })
  assert(restored.p.z < gate.z - 0.6)
  assert(restored.reinforce(gate))
  const e = makeEnemy({ id: 1, x: gate.x, z: gate.z + 1.11, skin: 0 })
  restored.state.enemies = [e]
  step(restored, 4)
  assert(e.z > gate.z + 0.48)
  assert.equal(restored.p.hp, 100)
  assert(restored.state.walls[gate.id] < 100)
  step(restored, 18)
  assert.equal(restored.doors.length, 0)
  assert(restored.p.hp < 100)
})

test('Restart clears death, gear, interactions and enemies without replacing the map', () => {
  const g = solo()
  g.take(g.site('intro')!)
  g.craft('fire')
  g.use('fire')
  g.state.walls.door4 = 38
  g.state.mark = { x: 4, z: 14 }
  g.p.hp = 0
  g.restart()
  const fresh = new Game(world)
  assert.deepEqual(g.state, fresh.state)
  assert.deepEqual(g.nearby, fresh.nearby)
  assert.deepEqual(g.events, [])
  step(g, 2)
  assert.deepEqual(g.state, fresh.state)
})

test('Every location can be selected even when several nearby targets overlap', () => {
  const g = solo()
  nav.flood(origin)
  for (const site of world.sites.values()) {
    let found = false
    for (let r = 0.1; r < site.radius && !found; r += 0.17) {
      for (let j = 0; j < 40; j++) {
        g.p.x = site.x + r * Math.cos((j * Math.PI) / 20)
        g.p.z = site.z + r * Math.sin((j * Math.PI) / 20)
        if (world.free(g.p, 0.385) && nav.reached(g.p.x, g.p.z) && g.closest?.id === site.id) {
          found = true
          break
        }
      }
    }
    assert(found, site.id + ' must have a reachable interaction point')
  }
})
test('Storage validates inventory, enemy records and interactive objects before loading', () => {
  const g = new Game(world)
  g.take(g.site('intro')!)
  g.craft('fire')
  g.use('fire')
  g.drop('cloth')
  g.state.walls.door4 = 57
  const raw = JSON.stringify(g.state)
  assert.deepEqual(decodeRun(raw, world), JSON.parse(raw))
  assert(!decodeRun(raw.slice(0, 41), world))
  assert(!decodeRun('null', world))
  for (const change of [
    { version: 0 },
    { player: { bag: {} } },
    { walls: { expired: 34 } },
    { enemies: [{}] },
    { stocks: { s3: { water: -1 } } },
    { extra: [{}] },
    { history: [null] },
  ])
    assert(!decodeRun(JSON.stringify({ ...g.state, ...change }), world))
})
test('A new morning brings supplies once and previous drops stay searchable', () => {
  const g = solo()
  g.state.won = true
  g.state.clock = 1440 + 7 * 60 + 59
  step(g, 0.2)
  assert(!g.state.airdrop)
  step(g, 3)
  const first = g.site(g.state.airdrop!)!
  assert(first && world.free(first) && !world.room(first))
  assert.equal(g.state.extra.length, 1)
  assert.equal(g.objective.target?.id, first.id)
  assert(g.take(first))
  assert(!g.objective.target)
  step(g, 1)
  assert.equal(g.state.extra.length, 1)
  g.state.clock = 2 * 1440 + 4 * 60
  g.sleep()
  assert.equal(g.state.extra.length, 2)
  assert.notEqual(g.state.airdrop, first.id)
  assert(g.empty(first))
})
