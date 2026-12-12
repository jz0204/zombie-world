import assert from 'node:assert/strict'
import test from 'node:test'
import { distance } from '../src/game/math'
import { World, lake, SHORE } from '../src/game/world'
import { Geo } from '../src/render/geometry'
import { propGeometry } from '../src/render/props'
import { Weather } from '../src/render/weather'

const world = new World()
test('Scenery is repeatable and every leaf cutout stays within the unused atlas strip', () => {
  for (const type of ['tree', 'pine', 'bush']) {
    const sample = world.props.find((p) => p.type === type && !p.site)!
    const make = () => {
      const g = new Geo()
      propGeometry(g, sample)
      return g.geometry()
    }
    const { position, uv, normal } = make().attributes
    assert.deepEqual(position.array, make().attributes.position.array)
    assert(position.count === uv.count && position.count === normal.count)
    assert(position.array.every(Number.isFinite))
    let textured = 0
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) > 0.99) continue
      assert(uv.getX(i) > 0 && uv.getX(i) < 0.5)
      assert(uv.getY(i) > 0 && uv.getY(i) < 1 / 16)
      assert(normal.getY(i) > 0.12)
      textured++
    }
    assert(textured >= 6 * 16)
  }
})
test('Reflections stay on the water, rain uses the same buffers and reduced motion hides the batch', () => {
  const w = new Weather()
  const m = w.mesh
  const g = m.geometry
  const pos = g.attributes.position
  const cut = world.props.filter((p) => p.type === 'tree').map((p) => p.id)
  const site = world.sites.get('westPier')!
  const update = (t: number, rain: boolean, still = false) => {
    w.update(world, site, t, 24, rain, cut, still)
    assert.equal(g.attributes.position, pos)
    assert(g.drawRange.count <= g.index!.count)
    for (let i = 0; i < (g.drawRange.count * 2) / 3; i++) {
      const point = { x: pos.getX(i), z: pos.getZ(i) }
      assert(distance(point, lake) < 26 || Math.hypot(point.x, point.z) > SHORE)
      assert(pos.getY(i) > 0 && pos.getY(i) < 0.05)
    }
    return g.drawRange.count
  }
  const dry = update(2.1, false)
  assert(dry > 0 && m.visible)
  const frame = pos.array.slice(0, dry * 2)
  assert(update(2.1, true) > dry)
  assert.equal(update(2.1, false), dry)
  assert.deepEqual(positionSlice(), frame)
  function positionSlice() {
    return pos.array.slice(0, dry * 2)
  }
  update(2.7, false)
  assert.notDeepEqual(positionSlice(), frame)
  assert.equal(update(2.7, true, true), 0)
  assert(!m.visible)
})
test('Only nearby visible deciduous trees shed leaves, including after a room cutaway', () => {
  const w = new Weather()
  const here = { x: 0, z: 0 }
  const hidden = world.props.filter((p) => p.type === 'tree').map((p) => p.id)
  w.update(world, here, 1.934, 16, false, [], false)
  assert(w.mesh.visible)
  w.update(world, here, 1.934, 16, false, hidden, false)
  assert(!w.mesh.visible)
  w.update(world, here, 2.67, 16, true, [], false)
  assert(w.mesh.visible)
})
