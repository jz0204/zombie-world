import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, Vector3 } from 'three'
import { initialDog, categories, noseRange } from '../src/game/companion'
import { TAU, distance } from '../src/game/math'
import { World } from '../src/game/world'
import { idle } from '../src/game/state'
import { Game } from '../src/game/simulation'
import { decodeRun } from '../src/game/save'
import { Collie, pawStep } from '../src/render/collie'
import { Routes, survivor, walk } from './walk'

const world = new World()
const bench = world.sites.get('dog')!
function join() {
  const g = new Game(world)
  Object.assign(g.p, { x: -9, z: 8.49 })
  assert.equal(g.closest, bench)
  assert(g.meetDog('can'))
  return g
}
function reload(g: Game) {
  const data = decodeRun(JSON.stringify(g.state), world)
  assert(data)
  return new Game(world, data)
}

test('Befriending the dog takes one offered meal, never charges from far away or twice, and persists', () => {
  const g = new Game(world)
  assert(!g.meetDog('can'))
  assert(!g.dogOrder('stay'))
  assert(!g.dogSearch('aid'))
  Object.assign(g.p, { x: -9, z: 8.49 })
  g.interact()
  assert.equal(g.events.pop()?.type, 'dog')
  assert(!g.meetDog('roast'))
  g.bag.roast = 1
  assert(g.meetDog('roast'))
  assert(!g.bag.roast)
  assert(!g.meetDog('can'))
  assert.equal(g.bag.can, 2)
  assert.equal(g.state.training.xp, 8)
  assert(!g.interactables.includes(bench))
  const saved = reload(g)
  assert.equal(saved.state.dog.mode, 'follow')
  assert(saved.dogOrder('stay'))
  const parked = reload(saved)
  parked.tick(0.8, { ...idle, x: 1 })
  assert.equal(distance(bench, parked.state.dog), 0)
  parked.restart()
  assert.deepEqual(parked.state.dog, initialDog(world))
})

test('Older saves place a stray by the bench and corrupt orders cannot hijack a search', () => {
  const g = join(),
    s = g.state
  const old = decodeRun(JSON.stringify({ ...s, dog: undefined }), world)
  assert.deepEqual(old?.dog, initialDog(world))
  assert.deepEqual(old?.player, g.p)
  const d = s.dog
  for (const invalid of [
    { mode: 'hidden' },
    { x: 500 },
    { z: null },
    { finds: -1 },
    { walk: -1 },
    { mode: 'seek' },
    { mode: 'seek', goal: { site: 'intro', item: 'battery' } },
    { mode: 'seek', goal: { site: 'intro', item: 'radio' } },
    { mode: 'stay', goal: { site: 'intro', item: 'wood' } },
  ]) {
    assert.equal(decodeRun(JSON.stringify({ ...s, dog: { ...d, ...invalid } }), world), undefined)
  }
})
test('Sniffing an actual provision leaves manual markers, other items and overloaded inventory alone', () => {
  let g = join()
  g.state.mark = { x: 37, z: 26 }
  assert(g.dogSearch('food'))
  g = reload(g)
  const target = g.state.dog.goal!
  const crate = world.sites.get(target.site)!
  assert.equal(target.item, 'can')
  assert(crate.stock.cloth)
  Object.assign(g.p, { x: -3, z: 6.5 })
  assert.equal(g.closest, crate)
  g.take(crate, 'cloth')
  assert.equal(g.state.dog.finds, 0)
  assert(g.state.dog.goal)
  g.bag.wood = 34
  g.take(crate)
  assert.equal(g.state.dog.finds, 0)
  assert(g.loot(crate).can)
  delete g.bag.wood
  g.take(crate)
  assert.deepEqual(g.state.mark, { x: 37, z: 26 })
  assert.equal(g.state.dog.mode, 'follow')
  assert(!g.state.dog.goal)
  assert.equal(noseRange(g.state.dog), 32)
  assert.equal(reload(g).state.dog.finds, 1)
})

test('A closed shelter prevents a lead. A reopened door lets the dog walk inside to the right shelf', () => {
  const g = join(),
    d = g.state.dog
  g.state.enemies = []
  for (const s of world.sites.values()) if (s.kind === 'loot' && s.id !== 's53') g.state.stocks[s.id] = {}
  Object.assign(g.p, { x: -21, z: 9.21 })
  Object.assign(d, { x: -20.25, z: 9.1 })
  g.state.walls.door4 = 100
  assert(!g.dogSearch('aid'))
  assert.equal(d.mode, 'follow')
  delete g.state.walls.door4
  assert(g.dogSearch('aid'))
  assert.equal(d.goal?.site, 's53')
  const site = world.sites.get('s53')!
  for (let i = 0; i < 96; i++) {
    g.tick(1 / 20, idle)
    assert(world.free(d, 0.277))
  }
  assert.equal(world.room(d)?.id, site.room)
  assert(distance(d, site) < site.radius)
  assert(g.dogOrder('follow'))
  for (let i = 0; i < 96; i++) g.tick(1 / 20, idle)
  assert(distance(d, g.p) < 1.75)
})

test('Rescue and three searches on foot with live threats, followed by a long cross-island journey', () => {
  const g = new Game(world),
    nav = new Routes(world)
  walk(g, nav, bench)
  assert(g.meetDog('can'))
  for (const key of categories) {
    assert(g.dogSearch(key))
    const container = g.site(g.state.dog.goal!.site)!
    walk(g, nav, container)
    for (let i = 0; i < 70; i++) survivor(g)
    assert(distance(g.state.dog, container) < container.radius)
    assert(g.interactables.includes(container))
    g.take(container)
    for (let i = 0; i < 40; i++) survivor(g)
    assert.equal(g.state.dog.mode, 'follow')
  }
  assert.equal(noseRange(g.state.dog), 48)
  for (const id of ['intro', 'fuse', 'battery', 'eastPier', 'keeper']) {
    walk(g, nav, g.site(id)!)
    for (let i = 0; i < 90; i++) survivor(g)
    assert(distance(g.p, g.state.dog) < 1.86)
    assert(world.free(g.state.dog, 0.26))
  }
  assert(!g.dead)
  assert.equal(reload(g).state.dog.finds, 3)
})
test('Paws plant on the ground and the model keeps its joints above ground throughout a trot', () => {
  const pet = new Collie()
  const dog = initialDog(world)
  let vertices = 0
  pet.root.traverse((o) => {
    if (o instanceof Mesh) vertices += o.geometry.attributes.position.count
  })
  assert(vertices > 5000 && vertices < 30000)
  for (const mode of ['stay', 'follow', 'seek'] as const) {
    for (let i = 0; i < 24; i++) {
      const walk = mode === 'stay' ? 0 : 1
      const phase = (TAU * i) / 24
      pet.pose({ ...dog, mode, walk, stride: phase }, phase, 0.25, true)
      const bounds = new Box3().setFromObject(pet.root, true)
      const shape = bounds.getSize(new Vector3())
      assert(bounds.min.y >= -0.036 && bounds.min.y < 0.22, String(bounds.min.y))
      assert(shape.y < 1.66 && shape.y > 0.95)
      for (const fore of [true, false]) {
        for (const side of [-1, 1]) {
          const step = pawStep(fore, side, phase, walk, +!walk, 0.68)
          assert(Object.values(step).every(Number.isFinite))
          const scale = fore ? 0.855 : 1
          const knee = step.upper + step.lower
          const sole =
            step.anchor -
            scale *
              (Math.cos(step.upper) * 0.302 + Math.cos(knee) * 0.293 + Math.cos(knee + step.joint) * 0.184)
          assert(sole > 0.0719 && sole < 0.245, String(sole))
        }
      }
    }
  }
  pet.dispose()
})
