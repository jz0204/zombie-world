import './outdoors.css'
import { campTabs, farmPanel } from './camp'
import { contents, count, items } from '../game/items'
import { type Cast, dishes, meals } from '../game/outdoors'
import { distance } from '../game/math'
import type { Game } from '../game/simulation'
import type { Site } from '../game/world'
import { icon, sprite, type Icon } from './icons'
import { lampPrompt } from './keeper'
import { keycap } from './hud'

const places = {
  fish: ['钓点', 'fish'],
  gather: ['野菜', 'leaf'],
  well: ['水井', 'water'],
  camp: ['营火', 'flame'],
} as const
type Place = keyof typeof places
function nearest(g: Game, kind: Place) {
  const sites =
    kind === 'fish'
      ? g.world.piers.map((p) => p.site!)
      : kind === 'camp'
        ? g.camps
        : kind === 'gather'
          ? g.world.patches
          : [...g.world.sites.values()].filter((s) => s.kind === kind)
  return sites.filter((s) => !g.renewIn(s)).sort((a, b) => distance(a, g.p) - distance(b, g.p))[0]
}
export function trackResource(g: Game, key: string) {
  if (!Object.hasOwn(places, key)) return false
  const site = nearest(g, key as Place)
  if (!site) return false
  g.state.mark = { x: site.x, z: site.z }
  g.save()
  g.note('已标记' + site.label + '  ·  跟随蓝色路标')
  return true
}
export function directions(g: Game, kinds: Place[] = ['fish', 'gather', 'well', 'camp']) {
  return `<div class="directions">${kinds
    .map((key) => {
      const [name, symbol] = places[key],
        site = nearest(g, key)
      return `<button data-action="track:${key}" ${site ? '' : 'disabled'} aria-label="标记最近的${name}">
      ${icon(symbol, 17)}${name} <span>${site ? Math.round(distance(g.p, site)) + ' m' : key === 'camp' ? '未建' : '待恢复'}</span></button>`
    })
    .join('')}</div>`
}
export function fieldGuide(g: Game) {
  const s = g.state.outdoors
  return `<div class="field-guide"><h3>${icon('pin', 17)}野外生存<small>点击标记最近地点</small></h3>
    ${directions(g)}
    <p>走到栈桥尽头，借用旧渔具垂钓。采集开黄花的野菜，在营火旁烹饪、建集雨桶和菜圃。</p>
    <small>钓获 ${s.fish} 条${s.longest ? ' · 最长 ' + s.longest + ' cm' : ''}　采集 ${s.greens} 次　烹饪 ${s.cooked} 次</small>
    </div>`
}
function benefit(symbol: Icon, n: number) {
  return n ? `<span>${icon(symbol, 14)}+${n}</span>` : ''
}
export function kitchen(g: Game, site: Site, build: boolean) {
  return `<section class="kitchen">${campTabs(g, site, build)}${
    build
      ? farmPanel(g, site)
      : `
    <p>熟食可以随身携带。吃饱后，饱食度消耗减半。${g.fedMinutes ? '还剩 ' + g.fedMinutes + ' 分钟。' : ''}</p>
    <div class="dishes">${dishes
      .map((id) => {
        const { cost, food, hp, water, hours } = meals[id]
        const error = g.cookError(site, id)
        return `<div class="meal">
        ${sprite(items[id].icon)}
        <div><b>${items[id].name}</b><div class="nutrition">${benefit('food', food)}${benefit('water', water)}${benefit('heart', hp)}<span>饱腹 ${hours}h</span></div>
        <small>${contents(cost)
          .map(
            (key) =>
              `<span class="${count(g.bag, key) >= cost[key]! ? 'ok' : 'lack'}">${items[key].name} ${count(g.bag, key)}/${cost[key]}</span>`,
          )
          .join('')}</small></div>
        <div class="meal-actions"><button data-action="cook:${id}" class="action ${error ? '' : 'primary'}" ${error ? 'disabled' : ''}>${error || '烹饪'}</button>
        ${g.bag[id] ? `<button data-action="taste:${id}" class="action">吃一份 · ${g.bag[id]}</button>` : ''}</div></div>`
      })
      .join('')}</div>
    <div class="camp-tracks"><small>标记食材</small>${directions(g, ['fish', 'gather', 'well'])}</div>`
  }
    <div class="camp-sleep"><span>${icon('moon', 20)}<small>${g.restError || '恢复 46 点生命和全部体力，消耗 18 点饱食度与 23 点水分。'}</small></span>
    <button class="action" data-action="rest" ${g.restError ? 'disabled' : ''}>休息 8 小时</button></div>
  </section>`
}

export class Fishing {
  private cast?: Cast
  private slow = matchMedia('(prefers-reduced-motion: reduce)').matches
  private missed = false
  reset() {
    this.cast = undefined
    this.missed = false
  }
  toggleSpeed() {
    if (!this.cast || this.cast.over) this.slow = !this.slow
  }
  input(g: Game, s: Site) {
    if (this.cast?.landed) return
    if (this.cast && !this.cast.over) this.missed = !g.reel(s, this.cast)
    else {
      this.missed = false
      this.cast = g.beginFishing(s, this.slow)
    }
  }
  update(dt: number, root: HTMLElement) {
    if (!this.cast || this.cast.over) return
    this.cast.update(dt)
    const meter = root.querySelector<HTMLElement>('.strike')
    if (!meter) return
    meter.style.setProperty('--cursor', 100 * this.cast.cursor + '%')
    meter.classList.toggle('strike-now', this.cast.inZone)
    root.querySelector('.lake-view')!.classList.toggle('bite', this.cast.inZone)
  }
  html(g: Game, s: Site) {
    const c = this.cast
    const reason = g.fishingError(s)
    const landed = c?.landed,
      active = c && !c.over,
      failed = c?.over && !landed
    const own = g.bag.rod
    const info = landed
      ? `<div class="fish-result">${sprite(items.fish.icon)}<div>
      <h3>鲜鳟鱼 +1　${c.length} cm</h3><p>已收入背包 · 获得 6 点经验</p></div></div>
      <p>用营火烤鱼，或加上野菜和水做成鲜鱼汤。这片鱼群会在两小时后回来。</p>`
      : reason
        ? `<p class="lack">${reason}</p>`
        : active
          ? `<div class="line"><b>${c.hits ? '②　收线' : '①　提竿'}</b><small class="${this.missed ? 'lack' : ''}">${this.missed ? '错过了 · 还能再试一次' : '游标进入绿色区域时按下'}</small></div>
       <div class="strike" style="--start:${(c.target - c.width / 2) * 100}%;--wide:${c.width * 100}%;--cursor:${100 * c.cursor}%"><i></i><b></b></div>`
          : `<div class="line"><h3>${icon('fish', 19)}${failed ? '鱼跑了，再试试' : '栈桥垂钓'}</h3>
       <button data-action="slow" aria-pressed="${this.slow}" class="slow">慢速模式<i></i></button></div>
       <p>抛竿后，等游标进入绿色区域，按 ${keycap('E')} 或点击按钮。先提竿，再收线。失误两次后可以重新抛竿。</p>`
    const button = landed
      ? ''
      : reason
        ? ''
        : `<button data-action="reel" class="action primary">${keycap('E')}${active ? (c.hits ? '收线' : '提竿') : failed ? '再抛一次' : '抛竿'}</button>`
    return `<div class="lake-view ${active ? 'casting' : ''}">
      <h2>${icon('fish', 22)}${s.label}</h2>
      ${active ? '<span class="float"><i></i></span>' : ''}
      <div><span>${own ? '自带野钓竿 · 范围加宽' : '借用旧渔具'}</span><span>最长纪录　${g.state.outdoors.longest ? g.state.outdoors.longest + ' cm' : '—'}</span></div></div>
      <div class="fishing-controls">${active ? '' : lampPrompt(g, s)}<div class="cast-info" aria-live="polite">${info}</div>
      <div class="line"><button class="action" data-action="close">${active ? '放弃' : '离开'}</button>
      ${landed ? (g.camps.length ? directions(g, ['camp']) : '<button class="action primary" data-action="fire-recipe">制作营火</button>') : reason ? (g.renewIn(s) ? directions(g, ['fish']) : '<button class="action" data-action="bag">打开背包</button>') : button}</div></div>`
  }
}
