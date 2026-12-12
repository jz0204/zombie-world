import { format, tr } from './language'
import './companion.css'
import { noseRange, scents, categories } from '../game/companion'
import { items } from '../game/items'
import { distance } from '../game/math'
import type { Game } from '../game/simulation'
import { envelope } from '../render/motion'
import { Collie } from '../render/collie'
import { Raster, layer } from '../render/raster'
import { icon, sprite } from './icons'

const modes = {
  stray: '等待结伴',
  stay: '原地留守',
  follow: '随行中',
  seek: '寻物中',
}
export function dogCard(g: Game) {
  const d = g.state.dog,
    found = d.mode !== 'stray'
  const detail = found
    ? tr(modes[d.mode]) + ` ${tr('· 嗅探')} ` + noseRange(d) + ' m'
    : tr('带一份罐头，到水井边的长椅找它')
  return `<button class="dog-card" data-action="dog"><i>${icon('paw', 19)}</i><span>
 <b>${found ? tr('同伴 · 麦穗') : tr('长椅旁的牧羊犬')}</b><small>${detail}</small></span>${icon('arrow', 16)}</button>`
}
export class DogPortrait {
  private elapsed = 0
  private gap = 0
  private pat = 2
  private dog?: Collie
  private draw?: () => void
  attach(canvas: HTMLCanvasElement) {
    const { width: w, height: h } = canvas
    const ctx = canvas.getContext('2d')!
    const pixels = ctx.createImageData(w, h)
    const frame = layer(w, h, new Uint32Array(pixels.data.buffer))
    const raster = new Raster()
    const model = (this.dog = new Collie())
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.pat = 2
    const paint = () => {
      const t = still ? 0.81 : this.elapsed
      const enjoy = envelope(this.pat, 0, 0.29, 0.95, 1.487)
      model.pose(
        {
          x: 0,
          z: 0,
          yaw: 0.32 + 0.134 * Math.cos(t * 1.64) - enjoy * 0.27,
          stride: 0,
          walk: 0,
          mode: 'stay',
          finds: 0,
        },
        t,
        0,
        true,
        enjoy,
      )
      raster.portrait(model.root, frame, h / 1.227, 0.953)
      ctx.putImageData(pixels, 0, 0)
    }
    paint()
    const pet = canvas.closest('button')
    if (pet)
      pet.onclick = () => {
        this.pat = still ? 0.51 : 0
        paint()
      }
    if (!still) this.draw = paint
  }
  update(dt: number) {
    this.pat += dt
    this.elapsed += dt
    this.gap += dt
    if (this.gap > 0.05) {
      this.gap %= 0.05
      this.draw?.()
    }
  }
  detach() {
    this.dog?.dispose()
    this.dog = undefined
    this.draw = undefined
  }
}
function rescue(g: Game) {
  const near = g.interactables.includes(g.site('dog')!)
  if (!near)
    return `<p>${tr('便利店斜对面有口水井。一只系着蓝绿色项圈的牧羊犬，天天守在水井旁的长椅边。')}</p>
 <p>${tr('带一份罐头或炭烤鳟鱼靠近它，试着交个朋友。')}</p>
 <button class="action primary" data-action="track-dog">${icon('pin', 18)}${tr('标记长椅 ·')} ${Math.round(distance(g.p, g.state.dog))} m</button>`
  const offers = (['can', 'roast'] as const).filter((id) => g.bag[id])
  return `<p>${tr('你蹲下来，轻轻翻过它的铜牌。正面刻着「麦穗」，背面还有一行小字。')}</p>
 <blockquote>${tr('「我认得回家的路。你要是迷路了，就跟着我走。」')}</blockquote>
 <small>${tr('给麦穗一份食物，它就会跟你走。')}</small>
 <div class="dog-offers">${offers.map((id) => `<button class="action primary" data-action="befriend:${id}">${sprite(items[id].icon)}${tr('给它')}${tr(items[id].name)} ×1</button>`).join('') || `<span class="lack">${tr('还需要一份罐头或炭烤鳟鱼')}</span>`}</div>`
}
function orders(g: Game) {
  const d = g.state.dog
  const sought = d.goal && g.site(d.goal.site)
  const info =
    sought && d.goal
      ? `${tr(sought.label)} · ${tr(items[d.goal.item].name)} · ${Math.round(distance(g.p, sought))} m`
      : d.mode === 'stay'
        ? tr('麦穗会留在原地，直到你叫它回来。')
        : g.nextToDog
          ? tr('让麦穗闻一闻，它会带你去附近的物资点。')
          : tr('麦穗正在赶来，靠近后可以让它嗅探。')
  const order = d.mode === 'follow' ? 'stay' : 'follow'
  const text = d.mode === 'seek' ? tr('结束寻物') : d.mode === 'stay' ? tr('召回随行') : tr('原地留守')
  return `<section class="dog-orders">
 <div class="dog-range"><b>${tr('嗅探范围')}　${noseRange(d)} m</b>
 <small>${format('已找到 {0} 次', d.finds)}</small></div>
 <div class="dog-trust">${[0, 1, 2, 3].map((i) => `<i class="${d.finds >= i ? 'lit' : ''}"></i>`).join('')}</div>
 <p>${info}</p>
 <div class="dog-choices">${categories
   .map(
     (key) => `<button class="action" data-action="sniff:${key}" ${g.nextToDog ? '' : 'disabled'}>
 ${sprite(items[scents[key].items[0]].icon)}${tr(scents[key].name)}</button>`,
   )
   .join('')}</div>
 <small>${!g.nextToDog ? tr('嗅探需要和麦穗相距 4 米以内，且中间没有墙或路障。') : d.finds < 3 ? tr('跟随绿色爪印，拿到目标物资后嗅探范围增加 8 米，最多 48 米。') : tr('嗅探范围已达到上限。每次找到目标物资，麦穗都会回到你身边。')}</small>
 </section><div class="line">
 <button class="action" data-action="order:${order}">${icon(order === 'stay' ? 'pause' : 'paw', 17)}${text}</button>
 <button class="action primary" data-action="close">${tr('继续探索')}</button></div>`
}
export function dogPanel(g: Game) {
  const d = g.state.dog
  const stray = d.mode === 'stray'
  const nearby = g.interactables.includes(g.site('dog')!)
  const pet = !stray && g.nextToDog
  const tag = pet ? 'button' : 'div'
  return `<div class="dog-intro"><${tag} class="dog-face" ${pet ? `aria-label="${tr('摸摸麦穗')}" title="${tr('摸摸麦穗')}"` : ''}><canvas width="330" height="330" aria-label="${tr('牧羊犬麦穗')}"></canvas>${pet ? icon('heart', 15) : ''}</${tag}>
 <div><small>${icon('paw', 16)}${stray ? tr('松溪镇 · 长椅旁') : tr('生存同伴 · 牧羊犬')}</small>
 <h2>${stray && !nearby ? tr('牧羊犬') : tr('麦穗')}</h2>
 <b>${stray ? tr('等待结伴') : tr(modes[d.mode]) + '　·　' + Math.round(distance(g.p, d)) + ' m'}</b></div></div>
 ${stray ? rescue(g) : orders(g)}`
}
