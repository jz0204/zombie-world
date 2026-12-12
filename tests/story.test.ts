import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/game/world'
import { Game, SIGNAL_TIME } from '../src/game/simulation'
import { idle } from '../src/game/state'
import { decodeRun } from '../src/game/save'
import { clues, deliveries, foundClues, mailCount, sendPulse, summary } from '../src/game/story'

const world = new World()

test('Clues follow individual quest items, even when collected out of order', () => {
  const g = new Game(world)
  g.take(g.site('intro')!, 'wood')
  assert.deepEqual(foundClues(g.bag), [])
  assert.match(summary(g.state), /便利店/)
  g.take(g.site('fuse')!, 'fuse')
  g.take(g.site('fuse')!, 'fuse')
  assert.deepEqual(foundClues(g.bag), [clues[2]])
  g.take(g.site('intro')!, 'radio')
  assert.match(summary(g.state), /汽修厂/)
  g.take(g.site('battery')!, 'battery')
  assert.match(summary(g.state), /北岭/)
  const legacy = JSON.stringify({ ...g.state, prologueSeen: undefined })
  const restored = decodeRun(legacy, world)!
  assert.equal(restored.prologueSeen, true)
  assert.deepEqual(foundClues(restored.player.bag), clues)
  g.restart()
  assert.deepEqual(foundClues(g.bag), [])
})

test('The family signal resets on a mistake and accepts two short pulses and a long one', () => {
  assert.equal(sendPulse(0, 'long'), 0)
  assert.equal(sendPulse(1, 'long'), 0)
  assert.equal(sendPulse(2, 'short'), 0)
  const first = sendPulse(0, 'short')
  const second = sendPulse(first, 'short')
  const last = sendPulse(second, 'long')
  assert.deepEqual([first, second, last], [1, 2, 3])
  assert.equal(sendPulse(last, 'short'), 3)
})

test('Victory is saved exactly once at 60 seconds before the ending can be interrupted', () => {
  const g = new Game(world)
  const tower = g.site('tower')!
  Object.assign(g.p, { x: tower.x + 2, z: tower.z, hp: 0.001, water: 0 })
  Object.assign(g.bag, { radio: 1, battery: 1, fuse: 1 })
  Object.assign(g.state, { signal: SIGNAL_TIME - 0.01, active: true, started: true })
  g.tick(0.12, idle)
  assert(g.state.won && !g.dead && !g.state.active)
  assert.equal(g.events.filter((e) => e.type === 'success').length, 1)
  assert(g.events.find((e) => e.type === 'save'))
  const loaded = new Game(world, decodeRun(JSON.stringify(g.state), world))
  assert(loaded.state.won)
  loaded.p.hp = 95
  loaded.tick(0.12, idle)
  assert(!loaded.events.find((e) => e.type === 'success'))
  assert.match(summary(loaded.state), /对岸/)
})

test('Six letters stay with the original crates through partial loot, late pickup, reload and restart', () => {
  const g = new Game(world)
  g.state.started = true
  g.state.won = true
  g.state.enemies = []
  g.drop('can')
  assert.deepEqual(deliveries(g.state), [])
  for (let i = 1; i <= mailCount + 1; i++) {
    g.state.clock = 1440 * i + 8 * 60 - 0.05
    g.tick(0.1, idle)
  }
  const all = deliveries(g.state)
  assert.equal(all.length, 6)
  assert.equal(new Set(all.map((l) => l.text)).size, 6)
  assert(all.every((l) => !l.collected))
  const last = g.site(all[5].site)!
  assert(!g.take(last, 'can'))
  assert(deliveries(g.state)[5].collected)
  assert(!deliveries(g.state)[0].collected)
  g.take(g.site(all[0].site)!)
  const restored = decodeRun(JSON.stringify(g.state), world)!
  assert.deepEqual(
    deliveries(restored)
      .filter((l) => l.collected)
      .map((l) => l.number),
    [1, 6],
  )
  assert.equal(deliveries(restored)[0].text, all[0].text)
  g.restart()
  assert.deepEqual(deliveries(g.state), [])
})
