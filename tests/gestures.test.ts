import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Vector3 } from 'three'
import { Game } from '../src/game/simulation'
import { World, type Bounds } from '../src/game/world'
import { Actor, rigFor } from '../src/render/actor'
import { handheld, intensity } from '../src/render/gestures'
import { blockers, litDistance } from '../src/render/light'

const world = new World()
const pose = { x: 0, z: 0, yaw: 0, time: 0, down: 0, walk: 0, stride: 0, hurt: 0, swing: 0 }

test('The hand pose only starts on a successful use and does not duplicate consumption', () => {
  const g = new Game(world)
  assert(!g.use('bandage'))
  assert(!g.events.some((e) => e.type === 'consume'))
  g.p.hp = 49
  g.p.bleed = 6
  assert(g.use('bandage'))
  assert(g.use('can'))
  assert(g.use('water'))
  assert.deepEqual(
    g.events.filter((e) => e.type === 'consume').map((e) => e.name),
    ['bandage', 'eat', 'drink'],
  )
  assert(!g.use('water'))
  assert.equal(g.p.bleed, 0)
  assert.equal(g.bag.water, 1)
  assert.equal(g.bag.bandage, 1)
  assert.equal(g.bag.can, 1)
})

test('The lamp and held items track the actor while bending or turning, with no shared pose state', () => {
  const actor = new Actor(rigFor(-1), true)
  const other = new Actor(rigFor(-1), true)
  other.pose(pose)
  const equipped = (person: Actor, part: ReturnType<typeof handheld>) => {
    let match: Mesh | undefined
    person.root.traverseVisible((o) => {
      if (o instanceof Mesh && o.geometry === part) match = o
    })
    return match
  }
  assert.equal(intensity(0), 0)
  assert.equal(intensity(1), 0)
  assert.equal(intensity(0.5), 1)
  for (const name of ['eat', 'drink', 'bandage'] as const) {
    for (let i = 1; i < 20; i++) {
      actor.pose({
        ...pose,
        x: 7,
        z: 4,
        yaw: i * 0.4,
        stride: i * 0.56,
        crouch: i < 10,
        light: true,
        walk: 1,
        action: { name, phase: i / 20 },
        time: i * 0.12,
      })
      const source = actor.lampPosition()!
      assert(source.y > 0.94 && source.y < 1.9)
      const prop = equipped(actor, handheld(name))!
      const center = prop.getWorldPosition(new Vector3())
      assert(center.distanceTo(source) < 1.32 && center.y > 0.27)
      assert(!equipped(other, prop.geometry))
      assert(equipped(actor, handheld('lamp')))
      assert(!equipped(other, handheld('lamp')))
    }
  }
  actor.pose({ ...pose, down: 1, light: true, action: { name: 'drink', phase: 0.3 } })
  assert(!equipped(actor, handheld('drink')))
  assert(!equipped(actor, handheld('lamp')))
  actor.dispose()
  other.dispose()
})
test('A beam stops at the storefront and at a barricade, but travels through open entrances', () => {
  const street = { x: -5, z: -1.8 },
    porch = { x: -21, z: 7 }
  const shop = blockers(world, street, [])
  assert(Math.abs(litDistance(street, 0, -1, 11.8, shop) - 4.66) < 1e-6)
  assert.equal(litDistance({ ...street, x: -3 }, 0, -1, 11.8, shop), 11.8)
  assert.equal(litDistance(porch, 0, 1, 11.8, blockers(world, porch, [])), 11.8)
  const gated = blockers(world, porch, [world.sites.get('door4')!])
  assert(Math.abs(litDistance(porch, 0, 1, 11.8, gated) - 3.842) < 1e-6)
})

test('Angled light blockers handle grazing rays, parallel edges and light sources inside the bounds', () => {
  const diag = Math.SQRT1_2
  const car: Bounds = { x: 0, z: 4, hw: 2, hd: 0.5, cos: diag, sin: diag, wall: true }
  const at = { x: 0, z: 0 }
  assert(Math.abs(litDistance(at, 0, 1, 9, [car]) - (4 - diag)) < 1e-6)
  assert.equal(litDistance(at, 0, -1, 9, [car]), 9)
  assert.equal(litDistance(at, diag, -diag, 9, [car]), 9)
  assert.equal(litDistance(car, diag, diag, 9, [car]), 0)
  assert.equal(litDistance({ x: 4, z: 0 }, 0, 1, 9, [car]), 9)
})
