import './companion.css'
import { noseRange, scents, categories } from '../game/companion'
import { items } from '../game/items'
import { distance } from '../game/math'
import type { Game } from '../game/simulation'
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
  const detail = found ? modes[d.mode] + ' · 嗅探 ' + noseRange(d) + ' m' : '带一份罐头，到水井边的长椅找它'
  return `<button class="dog-card" data-action="dog"><i>${icon('paw', 19)}</i><span>
 <b>${found ? '同伴 · 麦穗' : '长椅旁的牧羊犬'}</b><small>${detail}</small></span>${icon('arrow', 16)}</button>`
}
export function dogPortrait(canvas: HTMLCanvasElement) {
  const { width: w, height: h } = canvas
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(w, h)
  const model = new Collie()
  model.pose({ x: 0, z: 0, yaw: 0.36, stride: 0, walk: 0, mode: 'stay', finds: 0 }, 0.81, 0, true)
  new Raster().portrait(model.root, layer(w, h, new Uint32Array(pixels.data.buffer)), h / 1.2, 0.926)
  ctx.putImageData(pixels, 0, 0)
  model.dispose()
}
function rescue(g: Game) {
  const near = g.interactables.includes(g.site('dog')!)
  if (!near)
    return `<p>便利店斜对面有口水井。一只系着蓝绿色项圈的牧羊犬，天天守在水井旁的长椅边。</p>
 <p>带一份罐头或炭烤鳟鱼靠近它，试着交个朋友。</p>
 <button class="action primary" data-action="track-dog">${icon('pin', 18)}标记长椅 · ${Math.round(distance(g.p, g.state.dog))} m</button>`
  const offers = (['can', 'roast'] as const).filter((id) => g.bag[id])
  return `<p>你蹲下来，轻轻翻过它的铜牌。正面刻着「麦穗」，背面还有一行小字。</p>
 <blockquote>「我认得回家的路。你要是迷路了，就跟着我走。」</blockquote>
 <small>给麦穗一份食物，它就会跟你走。</small>
 <div class="dog-offers">${offers.map((id) => `<button class="action primary" data-action="befriend:${id}">${sprite(items[id].icon)}给它${items[id].name} ×1</button>`).join('') || '<span class="lack">还需要一份罐头或炭烤鳟鱼</span>'}</div>`
}
function orders(g: Game) {
  const d = g.state.dog
  const sought = d.goal && g.site(d.goal.site)
  const info =
    sought && d.goal
      ? `${sought.label} · ${items[d.goal.item].name} · ${Math.round(distance(g.p, sought))} m`
      : d.mode === 'stay'
        ? '麦穗会留在原地，直到你叫它回来。'
        : g.nextToDog
          ? '让麦穗闻一闻，它会带你去附近的物资点。'
          : '麦穗正在赶来，靠近后可以让它嗅探。'
  const order = d.mode === 'follow' ? 'stay' : 'follow'
  const text = d.mode === 'seek' ? '结束寻物' : d.mode === 'stay' ? '召回随行' : '原地留守'
  return `<section class="dog-orders">
 <div class="dog-range"><b>嗅探范围　${noseRange(d)} m</b>
 <small>已找到 ${d.finds} 次</small></div>
 <div class="dog-trust">${[0, 1, 2, 3].map((i) => `<i class="${d.finds >= i ? 'lit' : ''}"></i>`).join('')}</div>
 <p>${info}</p>
 <div class="dog-choices">${categories
   .map(
     (key) => `<button class="action" data-action="sniff:${key}" ${g.nextToDog ? '' : 'disabled'}>
 ${sprite(items[scents[key].items[0]].icon)}${scents[key].name}</button>`,
   )
   .join('')}</div>
 <small>${!g.nextToDog ? '嗅探需要和麦穗相距 4 米以内，且中间没有墙或路障。' : d.finds < 3 ? '跟随绿色爪印，拿到目标物资后嗅探范围增加 8 米，最多 48 米。' : '嗅探范围已达到上限。每次找到目标物资，麦穗都会回到你身边。'}</small>
 </section><div class="line">
 <button class="action" data-action="order:${order}">${icon(order === 'stay' ? 'pause' : 'paw', 17)}${text}</button>
 <button class="action primary" data-action="close">继续探索</button></div>`
}
export function dogPanel(g: Game) {
  const d = g.state.dog
  const stray = d.mode === 'stray'
  const nearby = g.interactables.includes(g.site('dog')!)
  return `<div class="dog-intro"><div class="dog-face"><canvas width="330" height="330" aria-label="牧羊犬麦穗"></canvas></div>
 <div><small>${icon('paw', 16)}${stray ? '松溪镇 · 长椅旁' : '生存同伴 · 牧羊犬'}</small>
 <h2>${stray && !nearby ? '牧羊犬' : '麦穗'}</h2>
 <b>${stray ? '等待结伴' : modes[d.mode] + '　·　' + Math.round(distance(g.p, d)) + ' m'}</b></div></div>
 ${stray ? rescue(g) : orders(g)}`
}
