import { tr } from './language'
import './keeper.css'
import { contents, items, type Bag } from '../game/items'
import { hasLamp, illuminated, lampsNeeded, tradeIds, trades } from '../game/keeper'
import { distance } from '../game/math'
import { dishes } from '../game/outdoors'
import type { Game } from '../game/simulation'
import type { Site } from '../game/world'
import { Actor, rigFor } from '../render/actor'
import { envelope } from '../render/motion'
import { KEEPER } from '../render/keeper'
import { Raster, layer } from '../render/raster'
import { icon, sprite, type Icon } from './icons'

const button = (action: string, title: string, symbol: Icon = 'arrow') =>
  `<button class="action primary" data-action="${action}">${icon(symbol, 17)}${title}</button>`
const lights = (g: Game) => Math.min(g.state.keeper.lit.length, lampsNeeded) + ' / ' + lampsNeeded
function tracking(g: Game) {
  const { target } = g.lakeTask
  const text = target.kind === 'keeper' ? tr('标记小屋') : tr('标记栈桥')
  return `<button class="track-lake" data-action="track-lake">${icon('pin', 16)}${text} · ${Math.round(distance(g.p, target))} m</button>`
}
export function lakeEntry(g: Game) {
  const k = g.state.keeper
  return `<div class="lake-task"><div><h3>${icon(k.returned ? 'check' : 'lantern', 18)}${tr('湖畔留灯')}</h3>
    <small>${k.returned ? tr('已完成') : k.gift ? `${tr('引路灯')} ` + lights(g) : tr('支线')}</small></div>
    <p>${tr(g.lakeTask.desc)}</p>${tracking(g)}</div>`
}
export function lampPrompt(g: Game, site: Site) {
  const k = g.state.keeper
  if (!k.gift || !hasLamp(site)) return ''
  const lit = illuminated(k, site)
  return `<div class="lamp-prompt"><span>${icon('lantern', 17)}${lit ? tr('灯已点亮') : tr('湖畔留灯')}　${k.returned ? '' : lights(g)}</span>
    ${lit ? (k.returned ? '' : tracking(g)) : button('light-lamp', tr('点亮引路灯'), 'lantern')}</div>`
}

function stock(b: Bag) {
  return contents(b)
    .map(
      (id) =>
        `<span title="${tr(items[id].name)}">${sprite(items[id].icon)}${tr(items[id].name)} ×${b[id]}</span>`,
    )
    .join('')
}
function tradeList(g: Game) {
  return `<section class="barter"><h3>${tr('物资交换')}<small>${tr('每天每种限换一次')}</small></h3>
    ${tradeIds
      .map((id) => {
        const { cost, receive } = trades[id]
        const error = g.tradeIssue(id)
        return `<div>${stock(cost)}${icon('arrow', 17)}${stock(receive)}<button class="action" data-action="barter:${id}" ${error ? 'disabled' : ''}>${error ? tr(error) : tr('交换')}</button></div>`
      })
      .join('')}</section>`
}
function story(g: Game) {
  const k = g.state.keeper
  if (!k.accepted)
    return `<p>${tr('昨晚风大，三座栈桥的灯全灭了。摸黑划船的人找不到岸，我就在这儿举了一夜灯。')}</p>
    <p>${tr('你要是生了火，能给我捎份热饭吗？')}</p><div>${button('accept', tr('我来想办法'), 'pot')}</div>`
  if (!k.gift) {
    const meals = dishes
      .filter((id) => g.bag[id])
      .map(
        (id) =>
          `<button class="action serve" data-action="deliver:${id}">${sprite(items[id].icon)}${tr('送出')}${tr(items[id].name)}</button>`,
      )
      .join('')
    return `<p>${tr('栈桥上有钓竿，岸边开黄花的野菜也长起来了。我不挑食，有口热的就好。')}</p>
      <small>${tr('送出任意一份熟食，解锁物资交换。')}</small>
      <div>${meals || (g.camps.length ? button('track:camp', tr('标记最近营火'), 'pin') : button('fire-recipe', tr('制作营火套件'), 'flame'))}</div>`
  }
  if (k.lit.length < lampsNeeded)
    return `<p>${tr(items[k.gift].name)}${tr('真香。再搭把手吧！每座栈桥的灯座下都有备用灯芯。点亮两盏灯，夜里就能靠它们找准方向了。')}</p>
    <small>${tr('在明镜湖的栈桥互动 · 引路灯')} ${lights(g)}</small><div>${tracking(g)}</div>`
  if (!k.returned)
    return `<p>${tr('你点的灯把一条小船引回了岸。船上那人问我，谁还在给湖面留灯？我说，是便利店那家的哥哥。')}</p>
    <p>${tr('这件巡湖外套给你。下回隔着水，我也好一眼认出你来。')}</p><div>${button('collect-jacket', tr('收下巡湖外套'), 'character')}</div>`
  return `<p>${tr('看见水面上的灯了吗？只要灯亮着，就知道岸边还有人等。今天过来，缺点什么？')}</p><div>${button('character', tr('查看巡湖外套'), 'character')}</div>`
}
export function keeperPanel(g: Game) {
  const k = g.state.keeper
  const question = g.state.won ? tr('对岸来消息了吗？') : tr('你见过小满吗？')
  const answer = g.state.won
    ? tr('今早对岸来过电话。小满让我看住你，别又拿罐头当一天三顿。')
    : tr(
        '她借走了我的雨衣，说船上风大，得留给一个抱孩子的妈妈。临走还在门上敲了三下，前两下快，最后一下拖得长。',
      )
  return `<section class="conversation">
    <div class="lake-portrait"><canvas width="360" height="420" aria-label="${tr('守湖人林岚')}"></canvas></div>
    <div class="speech"><small>${tr('明镜湖 · 守湖人')}</small>
      <h2>${tr('林岚')}</h2>${story(g)}</div>
    </section><details class="ask"><summary>${question}${icon('hide', 16)}</summary><p>${answer}</p></details>
    ${k.gift ? tradeList(g) : ''}
    <div class="line"><small>${tr('负重')} ${g.weight.toFixed(1)} / ${g.limit} kg</small><button class="action" data-action="close">${tr('离开')}</button></div>`
}
export class KeeperPortrait {
  private actor?: Actor
  private paint?: (time: number, nod: number) => void
  private elapsed = 0
  private response = 0
  private lineTime = 0
  private gap = 0

  attach(canvas: HTMLCanvasElement) {
    const actor = (this.actor = new Actor(rigFor(KEEPER), true))
    const { width: w, height: h } = canvas,
      ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(w, h),
      raster = new Raster()
    const pixels = layer(w, h, new Uint32Array(image.data.buffer))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = (time: number, nod: number) => {
      const u = this.lineTime
      const phrase = still ? 0 : envelope(u, 0.14, 0.34, 1.27, 1.41) + envelope(u, 1.65, 1.9, 3.39, 3.62)
      const emphasis = still ? 0 : envelope(u, 0.39, 0.944, 1.822, 2.734)
      const speaks = phrase * (0.463 + 0.26 * Math.cos(23 * u) + 0.18 * Math.cos(13 * u))
      actor.pose({
        x: 0,
        z: 0,
        yaw: 0.445 + 0.019 * Math.sin(0.65 * time),
        walk: 0,
        stride: 0,
        down: 0,
        swing: 0,
        hurt: 0,
        time,
        nod,
        motion: {
          speak: speaks,
          twist: -0.11 * emphasis,
          look: -0.151 - 0.107 * emphasis,
          tilt: -0.059 * phrase,
          pitch: 0.036 * phrase * Math.cos(6.916 * u),
          right: {
            at: [-0.164 + 0.078 * emphasis, 0.424 + 0.034 * Math.cos(5.492 * u), 0.285],
            weight: emphasis,
            chest: true,
          },
        },
      })
      raster.portrait(actor.root, pixels, h / 1.12, 1.686)
      ctx.putImageData(image, 0, 0)
    }
    this.lineTime = this.response = 0
    draw(still ? 0 : this.elapsed, 0)
    if (!still) {
      this.paint = draw
      const ask = canvas.closest('.panel')?.querySelector('details')
      if (ask)
        ask.ontoggle = () => {
          if (ask.open) {
            this.response = 0.68
            this.lineTime = 0
          }
        }
    }
  }
  update(dt: number) {
    if (!this.paint) return
    this.lineTime += dt
    this.elapsed += dt
    this.gap += dt
    this.response = Math.max(0, this.response - dt)
    if (this.gap >= 0.05) {
      this.gap %= 0.05
      this.paint(this.elapsed, Math.sin((Math.PI * this.response) / 0.68) ** 2)
    }
  }
  detach() {
    this.actor?.dispose()
    this.actor = undefined
    this.paint = undefined
  }
}
