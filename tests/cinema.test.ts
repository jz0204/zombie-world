import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { World } from '../src/game/world'
import { Game } from '../src/game/simulation'
import { decodeRun } from '../src/game/save'
import { chapters, dialogue, isSet, lastWords, replyChoices } from '../src/game/screenplay'
import { deliveries, unlocked } from '../src/game/story'
import { english } from '../src/ui/english'
import { blocking } from '../src/render/cinema/blocking'
import { projection } from '../src/render/cinema/sequence'
import { Actor, rigFor } from '../src/render/actor'
import { footstep, solveLeg, shinLength, thighLength, footHeight } from '../src/render/gait'
import { kneelingFoot } from '../src/render/motion'
import { layer, Raster } from '../src/render/raster'

const world = new World()

test('Each discovery produces one film, including partial and out-of-order loot', () => {
  const game = new Game(world)
  const events = () =>
    game.events
      .splice(0)
      .filter((e) => e.type === 'scene')
      .map((e) => e.chapter)
  assert.deepEqual(unlocked(game.state), ['prologue'])
  game.take(game.site('intro')!, 'wood')
  assert.deepEqual(events(), [])
  game.take(game.site('fuse')!, 'fuse')
  game.take(game.site('fuse')!, 'fuse')
  assert.deepEqual(events(), ['clinic'])
  game.beginSignal()
  assert.deepEqual(events(), [])
  game.take(game.site('intro')!, 'radio')
  game.take(game.site('battery')!)
  assert.deepEqual(events(), ['receiver', 'garage'])
  game.beginSignal()
  game.beginSignal()
  assert.deepEqual(events(), ['signal'])
  const prior = decodeRun(JSON.stringify(game.state), world)!
  assert.deepEqual(unlocked(prior), ['prologue', 'receiver', 'garage', 'clinic', 'signal'])
  const restored = new Game(world, prior)
  assert(!restored.events.some((e) => e.type === 'scene'))
  restored.state.won = true
  assert.equal(unlocked(restored.state).at(-1), 'ending')
  restored.restart()
  assert.deepEqual(unlocked(restored.state), ['prologue'])
})

test('Meeting Barley adds his scene once, a missing meal adds nothing', () => {
  const g = new Game(world)
  assert(!g.meetDog('can'))
  const site = g.site('dog')!
  Object.assign(g.p, { x: site.x, z: site.z })
  assert(!g.meetDog('roast'))
  assert(g.meetDog('can'))
  assert(!g.meetDog('can'))
  assert.deepEqual(
    g.events.filter((e) => e.type === 'scene'),
    [{ type: 'scene', chapter: 'barley' }],
  )
  assert(unlocked(g.state).includes('barley'))
})

test('A reply personalizes the first envelope only. Old or unknown choices safely fall back', () => {
  const g = new Game(world)
  const data = g.state
  data.won = true
  data.extra.push(...[0, 1].map((i) => ({ ...g.site('intro')!, id: 'supply' + i })))
  const base = deliveries(data)
  const options = new Set([base[0].text])
  for (const reply of ['door', 'sorry'] as const) {
    const copy = decodeRun(JSON.stringify({ ...data, reply }), world)!
    assert.equal(copy.reply, reply)
    const mail = deliveries(copy)
    assert.deepEqual(mail[1], base[1])
    assert(english[mail[0].text])
    options.add(mail[0].text)
  }
  assert.equal(options.size, 3)
  for (const reply of [null, [], {}, 'alien', '__proto__']) {
    const copy = decodeRun(JSON.stringify({ ...data, reply }), world)!
    assert.deepEqual(deliveries(copy), base)
  }
  assert.equal(decodeRun(JSON.stringify({ ...data, won: false, reply: 'sorry' }), world)!.reply, undefined)
})

test('Only looting the first actual envelope starts the coda and its replay follows the saved reply', () => {
  const g = new Game(world)
  g.state.won = true
  const [first, second] = [1003, 1010].map((n) => ({
    ...g.site('intro')!,
    id: 'supply' + n,
    stock: { can: 1, water: 1 },
  }))
  g.state.extra.push(first, second)
  g.take(second)
  g.take(first, 'wood')
  assert(!unlocked(g.state).includes('letter'))
  g.take(first, 'water')
  assert(unlocked(g.state).includes('letter'))
  g.take(first, 'can')
  assert.deepEqual(
    g.events.filter((e) => e.type === 'scene'),
    [{ type: 'scene', chapter: 'letter' }],
  )
  const script = new Set()
  for (const reply of ['door', 'sorry', undefined] as const) {
    const restored = decodeRun(JSON.stringify({ ...g.state, reply }), world)!
    assert(unlocked(restored).includes('letter'))
    script.add(dialogue(chapters.letter[0], restored.reply)[1])
    assert(!new Game(world, restored).events.some((e) => e.type === 'scene'))
  }
  assert.equal(script.size, 3)
})
test('The coat is held through the exchange and the letter opens and folds back on its hinge', () => {
  const folded = blocking('letter', 1)
  const read = blocking('letter', 4.72)
  assert.equal(read.hinge! < -3, true)
  assert.equal(folded.hinge, blocking('letter', 8.4).hinge)
  for (let i = 0; i <= 93; i++) {
    const { motion, keeper, prop } = blocking('lantern', i / 10)
    assert(keeper && prop)
    assert(Math.max(keeper.left!.weight!, motion.left!.weight!) > 0.94)
    for (const arm of ['left', 'right'] as const) {
      assert(keeper[arm]!.at.every(Number.isFinite))
      assert(motion[arm]!.at.every(Number.isFinite))
    }
  }
})
test('All story beats, including alternate responses, have English copy and reading time', () => {
  for (const choice of Object.values(replyChoices)) assert(english[choice], choice)
  for (const scene of Object.values(chapters).flat()) {
    for (const reply of ['door', 'sorry'] as const) {
      for (const text of [scene.place, ...dialogue(scene, reply)]) assert(english[text], text)
    }
    if (scene.seconds) assert(scene.seconds - scene.beat >= 2.7)
  }
  const last = chapters.ending[2]
  assert.notDeepEqual(dialogue(last, 'door'), dialogue(last, 'sorry'))
})

test('The rear knee can settle without stretching either bone or sliding through the ground', () => {
  for (const side of [-1, 1])
    for (let n = 0; n <= 20; n++) {
      const t = n / 20
      const step = footstep(0, 0, 0, 0, false, side)
      kneelingFoot(step, side, t)
      const hip = 1.14 + (0.627 - 1.14) * t
      const leg = solveLeg(hip, step)
      const d = thighLength * Math.cos(leg.upper) + shinLength * Math.cos(leg.upper + leg.knee)
      const target = hip - d * Math.cos(leg.roll)
      assert(Math.abs(target - footHeight - step.lift) < 0.00001)
      assert(Math.abs(leg.ankle + leg.knee + leg.upper - step.pitch) < 0.00001)
      assert(hip - thighLength * Math.cos(leg.upper) > 0.09)
    }
})

test('All acted scenes have finite, reproducible poses and keep their hero props in frame', () => {
  const actor = new Actor(rigFor(-1, 2), true)
  let count = 0
  for (const { image, seconds } of Object.values(chapters).flat()) {
    if (!isSet(image)) continue
    count++
    for (let i = 0; i <= 24; i++) {
      const t = (seconds * i) / 24
      const { lens, motion, prop } = blocking(image, t, true)
      actor.pose({ x: 0, z: 0, yaw: 0, walk: 0, hurt: 0, down: 0, swing: 0, time: t, stride: 0, motion })
      actor.root.updateMatrixWorld()
      actor.root.traverseVisible((m) => assert(m.matrixWorld.elements.every(Number.isFinite), image))
      if (prop && prop.visible !== false) {
        const v = new Vector3(...prop.at)
        v.y += 0.024
        v.applyAxisAngle(new Vector3(0, 1, 0), -lens.yaw)
        for (const [width, height] of [
          [390, 844],
          [1280, 720],
          [640, 360],
        ]) {
          const point = v.clone().applyMatrix4(projection(lens, width, height, image))
          assert(
            point.x > 0 && point.x < width && point.y > 0 && point.y < height,
            image + ' ' + t + ' ' + width,
          )
        }
      }
    }
    assert.deepEqual(blocking(image, 4), blocking(image, 4))
  }
  assert.equal(count, 9)
  actor.dispose()
})

test('Independent film lights leave the portrait path unchanged', () => {
  const actor = new Actor(rigFor(-1), true)
  const dest = layer(200, 146)
  const raster = new Raster()
  const { motion, lens } = blocking('receiver', 5)
  actor.pose({ x: 0, z: 0, yaw: 0, walk: 0, hurt: 0, down: 0, swing: 0, time: 5, stride: 0, motion })
  raster.portrait(actor.root, dest, 70, 1)
  const original = dest.col.slice()
  raster.film(actor.root, dest, projection(lens, 200, 146, 'receiver'), lens.height, 0.9)
  assert(dest.col.filter((v) => v).length > 1200)
  assert.notDeepEqual(original, dest.col)
  raster.portrait(actor.root, dest, 70, 1)
  assert.deepEqual(dest.col, original)
  actor.dispose()
})

test('The farewell follows each milestone, prioritizes contact and never writes a new outcome', () => {
  const g = new Game(world)
  const lines = new Set<string>()
  const check = () => {
    const before = JSON.stringify(g.state)
    const text = lastWords(g.state)
    assert(english[text])
    lines.add(text)
    assert.equal(JSON.stringify(g.state), before)
  }
  check()
  for (const id of ['radio', 'battery', 'fuse'] as const) {
    g.bag[id] = 1
    check()
  }
  g.state.dog.mode = 'follow'
  check()
  g.state.keeper.returned = true
  check()
  g.state.active = true
  check()
  g.state.active = false
  g.state.won = true
  check()
  assert.equal(lines.size, 8)
  for (const companion of [true, false]) {
    const start = blocking('dusk', 0, companion)
    const end = blocking('dusk', 6.8, companion)
    assert.equal(start.motion.kneel, 0)
    assert.equal(end.motion.kneel, 1)
    assert.equal(end.motion.blink, 1)
    assert.equal(start.prop?.visible, false)
    assert(end.prop?.visible)
  }
})
