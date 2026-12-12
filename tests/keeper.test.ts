import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { World, type Site } from '../src/game/world'
import { Game } from '../src/game/simulation'
import { decodeRun } from '../src/game/save'
import { distance } from '../src/game/math'
import { unlocked } from '../src/game/story'
import { initialKeeper } from '../src/game/keeper'
import { lakeJacket } from '../src/game/appearance'
import { KEEPER } from '../src/render/keeper'
import { Actor, rigFor } from '../src/render/actor'
import { Routes, walk } from './walk'

const world = new World()
const nav = new Routes(world)
nav.flood({ x: 0, z: 0 })
const keeper = world.sites.get('keeper')!
function approach(game: Game, site: Site) {
  const point = nav.approach(site)!
  Object.assign(game.p, point)
  assert(game.interactables.includes(site))
}
function meet() {
  const g = new Game(world)
  approach(g, keeper)
  assert(g.acceptErrand())
  return g
}
function resume(g: Game) {
  const state = decodeRun(JSON.stringify(g.state), world)
  assert(state)
  return new Game(world, state)
}

test('Lin Lan is a separate articulated human mesh from the survivor in every jacket', () => {
  const rig = rigFor(KEEPER)
  for (let i = 0; i <= lakeJacket; i++) assert.notEqual(rig, rigFor(-1, i))
  const npc = new Actor(rig, true)
  npc.pose({ x: 0, z: 0, yaw: 0, time: 0.5, down: 0, swing: 0, hurt: 0, walk: 0, stride: 0 })
  const size = new Box3().setFromObject(npc.root, true).getSize(new Vector3())
  assert(size.y > 2 && size.y < 2.3 && size.x < 1.3)
  npc.dispose()
})

test('Choice of meal unlocks barter, daily stock and the two-light quest without consuming extra meals', () => {
  for (const dish of ['roast', 'soup', 'stew'] as const) {
    let g = meet()
    g.bag[dish] = 2
    assert(!g.barter('parts'))
    assert(g.deliverMeal(dish))
    assert(!g.deliverMeal(dish))
    assert.equal(g.bag[dish], 1)
    assert.equal(g.state.keeper.gift, dish)
    assert(!g.collectJacket())
    g.setJacket(lakeJacket)
    assert.equal(g.p.jacket, 0)
    g.bag.fish = 2
    assert(g.barter('parts'))
    assert.equal(g.bag.metal, 2)
    g = resume(g)
    assert(!g.barter('parts'))
    assert.equal(g.bag.fish, 1)
    g.state.clock += 1440
    assert(g.barter('parts'))
    assert.equal(g.bag.metal, 4)
    assert(!g.bag.fish)
    g.bag.greens = 2
    assert(g.barter('cloth'))
    assert(!g.bag.greens)
    assert.equal(g.bag.cloth, 3)
    assert.equal(g.objective.target?.id, 'intro')
  }
})
test('Trading a cooked meal respects capacity before spending it and refuses remote interactions', () => {
  const g = meet()
  g.bag.roast = 2
  assert(g.deliverMeal('roast'))
  g.bag.wood = 23
  g.bag.cloth = 2
  assert.equal(g.weight, 15.9)
  assert.equal(g.tradeIssue('aid'), '负重不足')
  assert(!g.barter('aid'))
  assert.equal(g.bag.roast, 1)
  assert.equal(g.state.keeper.lastTrade.aid, 0)
  delete g.bag.cloth
  approach(g, g.site('intro')!)
  assert(!g.barter('aid'))
  approach(g, keeper)
  assert(g.barter('aid'))
  assert.equal(g.bag.kit, 1)
  assert(!g.bag.roast)
})
test('Only distinct lake lamps count, progress resumes in either order, the reward unlocks once', () => {
  let g = meet()
  g.bag.soup = 1
  assert(g.deliverMeal('soup'))
  const east = g.site('eastPier')!
  assert(!g.lightLamp(east))
  const bay = g.site('bayPier')!
  approach(g, bay)
  assert(!g.lightLamp(bay))
  for (const id of ['westPier', 'eastPier']) {
    const s = g.site(id)!
    approach(g, s)
    assert(g.lightLamp(s))
    g = resume(g)
    assert(!g.lightLamp(s))
    assert.notEqual(g.lakeTask.target.id, s.id)
  }
  assert.equal(g.lakeTask.target.id, keeper.id)
  assert(!g.collectJacket())
  approach(g, keeper)
  assert(!unlocked(g.state).includes('lantern'))
  assert(g.collectJacket())
  const xp = g.state.training.xp
  assert(!g.collectJacket())
  assert.equal(g.state.training.xp, xp)
  assert.deepEqual(
    g.events.filter((e) => e.type === 'scene'),
    [{ type: 'scene', chapter: 'lantern' }],
  )
  g.setJacket(lakeJacket)
  g = resume(g)
  assert(unlocked(g.state).includes('lantern'))
  assert(!g.events.some((e) => e.type === 'scene'))
  assert.equal(g.p.jacket, lakeJacket)
  g.restart()
  assert.equal(g.p.jacket, 0)
  assert.deepEqual(g.state.keeper, initialKeeper())
})
test('Pre-keeper saves still load and corrupted lamp progress cannot unlock rewards', () => {
  const g = new Game(world)
  const withProgress = (changes: unknown) => decodeRun(JSON.stringify({ ...g.state, keeper: changes }), world)
  assert.deepEqual(withProgress(undefined)?.keeper, initialKeeper())
  const k = initialKeeper()
  for (const mod of [
    { gift: 'fish' },
    { lit: ['intro'] },
    { returned: true },
    { lastTrade: {} },
    { accepted: true, gift: 'stew', lit: ['eastPier', 'eastPier'] },
    { accepted: true, gift: 'stew', lit: ['bayPier'] },
  ])
    assert(!withProgress({ ...k, ...mod }))
})
test('A shallow approach to the east pier slides along the shore instead of sticking at its entrance', () => {
  const p = { x: -68.56260756021948, z: 70.55134942614814 }
  const target = { x: -71.5, z: 71.5 }
  for (let i = 0; i < 80 && distance(p, target) > 0.09; i++) {
    const n = distance(p, target)
    world.move(p, ((target.x - p.x) * 0.08) / n, ((target.z - p.z) * 0.08) / n)
    assert(world.walkable(p))
  }
  assert(distance(p, target) < 0.09)
})
test('Full lake errand on foot with live infected, two lamps, barter and the radio quest still in progress', () => {
  const g = new Game(world)
  const go = (site: Site) => walk(g, nav, site)
  go(g.site('intro')!)
  g.take(g.closest)
  g.craft('fire')
  go(world.patches[0])
  g.interact()
  go(g.site('eastPier')!)
  const cast = g.beginFishing(g.closest, false)!
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 240 && !cast.inZone; j++) cast.update(0.016)
    assert(g.reel(g.closest, cast))
  }
  const pier = world.piers[0]
  go({ ...g.closest, x: pier.x, z: pier.z, radius: 1.7 })
  assert(g.use('fire'))
  assert(g.cook(g.camps[0], 'stew'))
  go(keeper)
  assert(g.acceptErrand() && g.deliverMeal('stew'))
  for (let i = 0; i < 2; i++) {
    const next = g.lakeTask.target
    go(next)
    assert(g.lightLamp(next))
  }
  go(keeper)
  assert(g.collectJacket())
  assert(g.barter('parts'))
  assert.equal(g.objective.target?.id, 'battery')
  assert(g.bag.radio && !g.dead)
})
