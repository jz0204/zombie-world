import { format, tr } from './language'
import './camp.css'
import { Group, MeshLambertMaterial } from 'three'
import {
  barrelWater,
  bottles,
  capacity,
  costs,
  growingTime,
  growth,
  hasHarvest,
  nextRain,
  rate,
  stage,
  structures,
  yieldSize,
  type Chore,
  type Farm,
  type Structure,
} from '../game/camp'
import { items, count, contents, type Bag } from '../game/items'
import { distance } from '../game/math'
import type { Game } from '../game/simulation'
import { clockText } from '../game/state'
import { district, type Site } from '../game/world'
import { rainBarrel, vegetableBed } from '../render/camp'
import { Geo } from '../render/geometry'
import { layer, Raster } from '../render/raster'
import { icon } from './icons'

const hours = (mins: number) => {
  const n = Math.ceil(mins),
    h = Math.floor(n / 60),
    m = n % 60
  return (h ? h + ` ${tr('小时')} ` : '') + (m ? m + ` ${tr('分钟')}` : '')
}
function cropText(f: Farm, clock: number) {
  const t = f.bed?.waterAt
  if (t === undefined) return tr('待播种')
  if (t > clock) return tr('等待浇灌')
  if (hasHarvest(f, clock)) return tr('可以收获')
  return hours(t + growingTime - clock) + tr('后成熟')
}
function summary(f: Farm, clock: number) {
  return [
    f.barrel ? `${tr('存水')} ` + bottles(f.barrel, clock) + ` ${tr('瓶')}` : '',
    f.bed ? cropText(f, clock) : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function farmList(g: Game) {
  const { clock, farms } = g.state
  return g.camps
    .map((c, i) => {
      const f = farms[c.id]
      if (!f) return ''
      return `<button class="camp-record" data-action="mark-home:${c.id}">
    ${icon('home', 20)}<span><b>${tr(district(c))} ${tr('· 营地')} ${i + 1}</b>
    <small class="${hasHarvest(f, clock) ? 'ok' : ''}">${summary(f, clock)}</small></span>
    <span>${icon('pin', 14)} ${Math.round(distance(g.p, c))} m</span></button>`
    })
    .join('')
}
export function campTabs(g: Game, site: Site, build: boolean) {
  const f = g.state.farms[site.id],
    clock = g.state.clock
  const ready = f && ((f.barrel && bottles(f.barrel, clock)) || hasHarvest(f, clock))
  return `<div class="fire-tabs">
    <button data-action="camp-tab:cook" aria-pressed="${!build}">${icon('pot', 20)}${tr('营火烹饪')}</button>
    <button data-action="camp-tab:build" aria-pressed="${build}">${icon('home', 20)}${tr('营地建设')}${ready ? `<i aria-label="${tr('可领取')}"></i>` : ''}</button></div>`
}

function requirements(g: Game, cost: Bag) {
  return `<div class="camp-cost">${contents(cost)
    .map(
      (item) =>
        `<small class="${count(g.bag, item) >= cost[item]! ? 'ok' : 'lack'}">${tr(items[item].name)} ${count(g.bag, item)}/${cost[item]}</small>`,
    )
    .join('')}</div>`
}
const titles = { barrel: '集雨桶', bed: '菜圃' }
export function farmPanel(g: Game, site: Site) {
  const { clock, farms } = g.state
  const farm = farms[site.id] ?? {}
  const { barrel, bed } = farm
  function controls(task: Chore, title: string) {
    const error = g.workError(site, task)
    return `<button class="action ${error ? '' : 'primary'}" data-action="tend:${task}" ${error ? 'disabled' : ''}>${error ? tr(error) : title}</button>`
  }
  function card(key: Structure) {
    const exists = farm[key]
    const isWater = key === 'barrel'
    let verb = isWater
      ? format('每下 {0} 分钟雨可收 1 瓶，最多存 {1} 瓶。', rate, capacity)
      : format('种下 1 份野菜，浇灌后 6 小时可收 {0} 份。', yieldSize)
    let caption = '',
      detail = '',
      action = ''
    if (!exists) {
      detail = requirements(g, costs[key])
      action = controls(key, tr('建造'))
    } else if (isWater && barrel) {
      const n = bottles(barrel, clock)
      caption = `${n} / ${capacity} ${tr('瓶')}`
      const level = barrelWater(barrel, clock)
      detail = `<div class="barrel-level">${Array.from({ length: capacity }, (_, k) => `<i><em style="width:${Math.max(0, Math.min(1, level - k)) * 100}%"></em></i>`).join('')}</div>`
      verb =
        n === capacity
          ? tr('水桶已满，取水后可继续收集。')
          : format('再积 {0} 分钟雨水可装满下一瓶。', Math.ceil((n + 1 - level) * rate))
      action = controls('bottle', tr('取水'))
    } else if (bed) {
      caption = cropText(farm, clock)
      if (bed.waterAt === undefined) {
        action = controls('plant', tr('播种'))
        detail = requirements(g, { greens: 1 })
      } else if (bed.waterAt > clock) {
        action = controls('water', tr('浇水'))
        verb = tr('等待下一场雨，或用 1 瓶饮用水立即浇灌。')
        detail = requirements(g, { water: 1 })
      } else {
        const mature = hasHarvest(farm, clock)
        verb = mature
          ? tr('野菜 ×') + yieldSize + ` ${tr('已成熟，采收后可以再次播种。')}`
          : tr('浇灌完成，探索或休息时也会继续生长。')
        detail = `<div class="crop-level"><i><em style="width:${growth(bed, clock) * 100}%"></em></i></div>`
        if (mature) action = controls('harvest', tr('收获'))
      }
    }
    return `<section class="fixture">
    <canvas data-item="${key}" width="210" height="210" aria-label="${tr(titles[key])}${tr('模型')}"></canvas>
    <div><h3>${tr(titles[key])}<small>${caption}</small></h3>
      <p>${verb}</p><div class="fixture-bottom">${detail}${action}</div></div></section>`
  }
  return `<div class="farm">
   <div class="camp-weather">${icon(g.rain ? 'rain' : 'sun', 18)}${g.rain ? tr('正在下雨 · 菜圃会自动得到浇灌') : format('预计 {0} 开始下雨', clockText(nextRain(clock)))}<small>${tr('负重')} ${g.weight} / ${g.limit} kg</small></div>
   ${structures.map(card).join('')}
   <small>${tr('打开生存日志，可查看各处营地的水量和菜圃进度，点选营地标记回程。')}</small></div>`
}

// Reuse the installed models for the construction catalog and growth preview.
export function paintFarm(root: HTMLElement, g: Game, site: Site) {
  const { clock, farms } = g.state
  const f = farms[site.id] ?? {}
  const raster = new Raster(),
    mat = new MeshLambertMaterial({ vertexColors: true })
  for (const el of root.querySelectorAll<HTMLCanvasElement>('.fixture canvas')) {
    const ctx = el.getContext('2d')!,
      h = el.height,
      w = el.width
    const image = ctx.createImageData(w, h)
    const geo = new Geo(),
      group = new Group(),
      isWater = el.dataset.item === 'barrel'
    if (isWater) rainBarrel(geo, f.barrel ? bottles(f.barrel, clock) : capacity)
    else vegetableBed(geo, f.bed ? stage(f.bed, clock) : 5)
    const mesh = geo.mesh(mat)
    group.add(mesh)
    group.rotation.set(isWater ? 0.238 : 0.38, isWater ? 0.2 : -0.48, 0)
    raster.portrait(group, layer(w, h, new Uint32Array(image.data.buffer)), h / 1.69, isWater ? 0.746 : 0.368)
    ctx.putImageData(image, 0, 0)
    mesh.geometry.dispose()
  }
  mat.dispose()
}
