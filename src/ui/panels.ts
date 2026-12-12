import { format, tr, message, languageButton } from './language'
import { canDrop, contents, count, items, recipes, type Item } from '../game/items'
import { dogCard, dogPanel, DogPortrait } from './companion'
import { isChore } from '../game/camp'
import { farmList, paintFarm } from './camp'
import { distance } from '../game/math'
import { isScent } from '../game/companion'
import { isTrade } from '../game/keeper'
import { keeperPanel, KeeperPortrait, lakeEntry } from './keeper'
import { dishes, isDish } from '../game/outdoors'
import { Fishing, fieldGuide, kitchen, trackResource } from './outdoors'
import { filmLayers } from './story'
import { castOf, Film } from '../render/cinema/film'
import { chapters, lastWords } from '../game/screenplay'
import { clues, deliveries, foundClues, mailCount, summary, unlocked } from '../game/story'
import { START, MAX_AXE, timeText } from '../game/state'
import { type Game } from '../game/simulation'
import { district, type Site } from '../game/world'
import { $, Hud, keycap, tabs } from './hud'
import { Character } from './character'
import { icon, sprite, type Icon } from './icons'

export type Page =
  | 'character'
  | 'bag'
  | 'craft'
  | 'journal'
  | 'map'
  | 'loot'
  | 'pause'
  | 'sleep'
  | 'fish'
  | 'keeper'
  | 'dog'
  | 'gate'
  | 'radio'
  | 'help'
  | 'dead'
  | 'success'
  | 'restart'
const usable: Item[] = ['axe', 'light', 'water', 'bandage', 'can', 'kit', 'fire', ...dishes]
const navs: Page[] = ['bag', 'craft', 'journal', 'map', 'character']
const action = (key: string, name: string, symbol?: Icon, extra = '') =>
  `<button data-action="${key}" class="action ${extra}">${symbol ? icon(symbol, 18) : ''}${name}</button>`
const close = () =>
  `<button class="close" data-action="close" aria-label="${tr('关闭')}">${icon('close', 21)}</button>`
const header = (sym: Icon, title: string) => `<h2>${icon(sym, 24)}${title}</h2>`
const goals = [
  ['radio', '在便利店前的补给箱寻找对讲机'],
  ['battery', '在汽修厂内的工具箱寻找蓄电池'],
  ['fuse', '在西区诊所内寻找备用保险丝'],
  ['active', '前往北岭广播站，启动控制台'],
  ['won', '守住广播站，完成 60 秒信号传输'],
] as const
const help = [
  ['W A S D', '移动', '手机上拖动左侧摇杆移动'],
  ['Shift', '奔跑', '消耗体力，动静会引来感染者'],
  ['C', '潜行', '切换蹲行，缩短感染者的感知距离'],
  ['鼠标左键', '定向攻击', '朝指针方向挥击，可按住连击'],
  ['Space', '自动瞄准', '攻击范围内最近的感染者'],
  ['E', '互动 / 全部拿取', '靠近物资、床铺、营火或水井使用'],
  ['E / 空格', '垂钓', '在栈桥尽头互动，游标进入绿色区域时提竿和收线'],
  ['F', '手电筒', '墙面和车辆会挡住灯光，敞开的门可以透光'],
  ['1 – 5', '快捷栏', '收放消防斧、包扎、喝水、进食、照明'],
  ['B / Tab', '背包', '使用、丢下物品或查看状态'],
  ['K', '制作', '制作绷带、修理装备、搭建营地'],
  ['M', '区域地图', '拖动浏览，点击设置或移除标记'],
  ['J', '生存日志', '查阅线索、随箱来信，重温剧情'],
  ['G', '生存同伴', '与牧羊犬结伴，请它嗅探物资或留守'],
  ['V', '人物', '点击头像也可以换装、分配生存专长点'],
  ['滚轮', '调整视角', '拉近或拉远镜头，手机可双指缩放场景'],
  ['H', '查看操作', '手机可点击右上角的暂停键查看指南'],
  ['Esc', '暂停 / 返回', '在暂停菜单中手动存档或重新开始'],
]
export class Panels {
  page?: Page
  site?: Site
  private character = new Character()
  private keeper = new KeeperPortrait()
  private dog = new DogPortrait()
  private fishing = new Fishing()
  private lastFrame?: Film
  private farewellTime = 6.8
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Keep all result controls live during the short, cosmetic closing shot.
  // Restoring a dead save shows the last frame rather than replaying a death.
  farewell() {
    this.farewellTime = this.reduced.matches ? 6.8 : 0
    this.show('dead')
  }
  private building = false
  private selected: Item = 'axe'
  private recipe: Item = 'fire'
  private overlay: HTMLElement
  private previous?: Page
  muted = false
  constructor(
    private g: Game,
    private hud: Hud,
  ) {
    this.overlay = $('#overlay')
  }
  show(page: Page, site?: Site) {
    if (this.g.dead && page !== 'dead' && page !== 'restart') return
    if (page === 'help' || page === 'restart') this.previous = this.page
    if (this.page !== page) $('#notices').replaceChildren()
    if (page === 'fish') this.fishing.reset()
    if (page === 'sleep') this.building = site?.kind === 'camp' && distance(site, this.g.p) > site.radius
    this.page = page
    if (site) this.site = site
    this.render()
  }
  reset() {
    this.selected = 'axe'
    this.recipe = 'fire'
    this.previous = this.page = undefined
    $('#notices').replaceChildren()
    this.hide()
  }
  hide() {
    if (this.page === 'dead') return
    if (this.page === 'restart' || (this.page === 'help' && this.previous === 'pause')) {
      this.show(this.g.dead ? 'dead' : 'pause')
      return
    }
    this.page = undefined
    this.site = undefined
    this.lastFrame?.dispose()
    this.lastFrame = undefined
    this.fishing.detach()
    this.dog.detach()
    this.keeper.detach()
    this.character.detach()
    this.overlay.hidden = true
    this.overlay.replaceChildren()
    this.hud.update(0.2)
  }
  switch(page: Page) {
    if (this.page === page) this.hide()
    else this.show(page)
  }
  private stats() {
    const s = this.g.state
    return `<div class="stats">
      <span>${tr('生存时长')}<b>${message(timeText(s.clock - START))}</b></span>
      <span>${tr('击倒感染者')}<b>${s.kills}</b></span>
      <span>${tr('搜寻地点')}<b>${s.looted}</b></span>
    </div>`
  }
  private burden() {
    const g = this.g
    return `<div class="load"><span>${tr('负重')} &nbsp; <strong>${g.weight.toFixed(1)}</strong> / ${g.limit} kg</span><i><b style="width:${(100 * g.weight) / g.limit}%"></b></i></div>`
  }
  private itemDesc(id: Item) {
    if (id === 'bandage') return format('止血，恢复 {0} 点生命。', 28 + this.g.bonus('medicine'))
    if (id === 'pack') return format('更宽敞的背包，负重上限永久提升至 {0} kg。', 30 + this.g.bonus('packing'))
    return tr(items[id].desc)
  }
  private bag() {
    const g = this.g
    if (!g.bag[this.selected]) this.selected = contents(g.bag)[0]
    const selected = this.selected,
      it = items[selected]
    const boxes = contents(g.bag).map((id) => {
      const info = items[id]
      return `<button class="supply ${selected === id ? 'chosen' : ''}" data-action="select:${id}">
       ${sprite(info.icon)}<small>${tr(info.name)}</small>${count(g.bag, id) > 1 ? '<b>×' + count(g.bag, id) + '</b>' : ''}
      </button>`
    })
    while (boxes.length < 12) boxes.push('<div class="supply blank"></div>')
    const equipped = (selected === 'axe' && g.p.armed) || (selected === 'light' && g.p.light)
    const useName =
      selected === 'axe'
        ? equipped
          ? tr('收起')
          : tr('装备')
        : selected === 'light'
          ? equipped
            ? tr('关灯')
            : tr('开灯')
          : selected === 'fire'
            ? tr('搭建营地')
            : tr('使用')
    return `<div class="split bagBody">
      <section><div class="line">${header('bag', tr('随身物品'))}${this.burden()}</div>
      <div class="supplies">${boxes.join('')}</div></section>
      <aside class="details">${sprite(it.icon)}
      <h3>${tr(it.name)}</h3>
      <small>${it.weight > 0 ? it.weight + ` ${tr('kg / 件')}` : selected === 'pack' ? tr('已装备') : tr('任务物品')}${selected === 'axe' ? `　${tr('耐久')} ` + g.p.durability + ' / ' + MAX_AXE : ''}</small>
      <p>${this.itemDesc(selected)}</p>
      <div class="line">${usable.includes(selected) ? action('use:' + selected, useName, 'check', 'primary') : ''}
        ${canDrop(selected) ? action('drop:' + selected, g.indoors ? tr('存放') : tr('丢下')) : ''}</div>
      </aside></div>
      <div class="conditionLine">${[
        ['heart', tr('生命'), g.p.hp],
        ['energy', tr('体力'), g.p.energy],
        ['food', tr('饱食度'), g.p.food],
        ['water', tr('水分'), g.p.water],
      ]
        .map(
          ([sym, label, value]) => `<span>${icon(sym as Icon, 17)}${label} <b>${Math.ceil(+value)}</b></span>`,
        )
        .join('')}</div>`
  }
  private craft() {
    const g = this.g
    const list = recipes
      .map(({ item }) => {
        const it = items[item],
          error = g.craftError(item)
        return `<button class="row ${this.recipe === item ? 'chosen' : ''}" data-action="recipe:${item}">${sprite(it.icon)}<span>${tr(it.name)}</span>
      <small class="${error ? '' : 'ok'}">${error ? tr(error) : tr('可制作')}</small></button>`
      })
      .join('')
    const id = this.recipe,
      it = items[id],
      cost = recipes.find((r) => r.item === id)!.cost,
      error = g.craftError(id)
    return `<div class="split craftBody"><section>${header('craft', tr('野外制作'))}<div class="rows">${list}</div></section>
      <aside class="details">${sprite(it.icon)}<h3>${tr(it.name)}</h3><p>${this.itemDesc(id)}</p>
        <div class="cost">${contents(cost)
          .map(
            (k) =>
              `<span>${sprite(items[k].icon)}${tr(items[k].name)} <b class="${count(g.bag, k) >= count(cost, k) ? 'ok' : 'lack'}">${count(g.bag, k)} / ${cost[k]}</b></span>`,
          )
          .join('')}</div>
        <div class="line">${error ? `<button disabled class="action">${tr(error)}</button>` : action('make:' + id, id === 'repair' ? tr('修理') : tr('制作'), 'craft', 'primary')}</div>
      </aside></div>`
  }
  private loot() {
    const site = this.site!,
      stock = this.g.loot(site)
    const goal = this.g.state.dog.goal
    const scent = goal?.site === site.id ? goal.item : undefined
    const note =
      clues.find((c) => c.site === site.id) ||
      (site.id.startsWith('supply') ? deliveries(this.g.state).find((c) => c.site === site.id) : undefined)
    const collected = note && ('item' in note ? this.g.bag[note.item] : note.collected)
    const paper = note
      ? `<div class="field-note">
      <b>${message(note.title)}</b>
      <p>${tr(note.text)}</p>
      <small>${icon(collected ? 'check' : 'journal', 14)}${collected ? tr('已收入生存日志') : 'item' in note ? format('拿取{0}后收入日志', tr(items[note.item].name)) : tr('领取物资后收入日志')}</small>
    </div>`
      : ''
    return `${header('pack', tr(site.label))}${this.burden()}${paper}
      <div class="rows">${contents(stock)
        .map(
          (id) => `
        <button class="row" data-action="take:${id}">${sprite(items[id].icon)}<span>${tr(items[id].name)} × ${stock[id]}</span><small>${id === scent ? `<i class="sniff-item">${icon('paw', 15)}${tr('麦穗')}</i>` : tr('拿取')}</small>${icon('arrow', 16)}</button>`,
        )
        .join('')}</div>
      <div class="line">${action('close', tr('离开'))}${action('take', keycap('E') + tr('全部拿取'), undefined, 'primary')}</div>`
  }
  private journal() {
    const { state, bag } = this.g
    const found = foundClues(bag)
    const mail = deliveries(state).filter((letter) => letter.collected)
    const clips = unlocked(state).filter((name) => name !== 'prologue' && name !== 'ending')
    const movies = clips.length
      ? `<h3>${tr('沿途回忆')}</h3>
      <div class="memories">${clips.map((name) => `<button data-action="memory:${name}">${icon('film', 17)}${tr(chapters[name][0].place)}${icon('play', 14)}</button>`).join('')}</div>`
      : ''
    const cards = clues
      .map(({ item, place, title, text }) =>
        bag[item]
          ? `<details name="archive"><summary>${sprite(items[item].icon)}${tr(title)}${icon('hide', 16)}</summary><p>${tr(text)}</p></details>`
          : `<div>${icon('pin', 16)}${tr(place)} ${tr('· 待搜寻')}</div>`,
      )
      .join('')
    const pages = mail
      .map(
        ({ number, title, text }, i) =>
          `<input type="radio" name="mail" id="letter-${number}" ${i === mail.length - 1 ? 'checked' : ''}>
        <label for="letter-${number}" title="${message(title)}" aria-label="${message(title)}">${number}</label>
        <div class="field-note"><b>${message(title)}</b><p>${tr(text)}</p></div>`,
      )
      .join('')
    const mailbox = state.won
      ? `<div class="mailbox">
      <h3>${icon('letter', 19)}${tr('小满的来信')}<small>${mail.length} / ${mailCount}</small></h3>
      ${pages || `<p>${tr('看看救援队送来的空投，箱子里也许夹着信。')}</p>`}
    </div>`
      : ''
    return `<div class="split"><section>${header('tower', state.won ? tr('海峡那头的回音') : tr('最后的信号'))}
      <p>${tr(summary(state))}</p>
      <div class="task-list">${goals
        .map(([key, title]) => {
          const done = key === 'won' || key === 'active' ? state[key] || state.won : bag[key]
          return `<div class="${done ? 'done' : ''}">${icon(done ? 'check' : 'task', 18)}${tr(title)}</div>`
        })
        .join(
          '',
        )}</div><div class="line journal-links">${action('prologue', tr('重温序章'), 'film')}${state.won ? action('ending', tr('重温终章'), 'film') : ''}${action('map', tr('查看地图'), 'map', 'primary')}</div>${fieldGuide(this.g)}${farmList(this.g)}${mailbox}</section>
      <aside>
      ${dogCard(this.g)}${lakeEntry(this.g)}<h3>${tr('沿途线索')}<small>${found.length} / ${clues.length}</small></h3>
      <div class="archive">${cards}</div>${movies}
      <h3>${tr('生存记录')}</h3><div class="log">${state.history.map((i) => '<p>' + message(i) + '</p>').join('') || `<p>${tr('第 1 天  16:20   抵达松溪镇')}</p>`}</div>
      <details class="survival-tips"><summary>${tr('生存贴士')}${icon('hide', 16)}</summary><p>${tr('木料堆和碎布可用来制作营火。在室外放置后，可以烹饪或休息 8 小时。')}</p><p>${tr('在住宅门口互动，可用木材和零件加固入口。在背包中存放的物品会留在原地。')}</p><p>${tr('放大地图寻找水井，可以打水。')}</p></details></aside></div>${this.stats()}`
  }
  private mapPanel() {
    return `<div class="map-paper"><canvas id="bigmap"></canvas>
        <div class="map-btns">${action('zoom-in', '＋')}${action('zoom-out', '－')}${action('center', '', 'aim')}</div>
      </div>
      <div class="legend">
       <span>${icon('task', 15)} ${tr('目标')}</span><span>${icon('pin', 15)} ${tr('标记')}</span>
       <span>${icon('fish', 16)} ${tr('钓点')}</span><span class="forage-symbol">${icon('leaf', 16)} ${tr('野菜')}</span>
       <small>${tr('拖动浏览 · 点击标记地点')}</small>
       ${action('unmark', tr('清除标记'))}
      </div>`
  }
  private pause() {
    return `<div class="eyebrow">${icon('pin', 15)} ${tr(district(this.g.p))} · ${format('第 {0} 天', this.g.day)}</div><h1>${tr('游戏暂停')}</h1>
      <div class="menu">
       ${action('close', tr('继续生存'), 'play', 'primary')}
       ${action('save', tr('保存进度'), 'save')}
       ${action('help', tr('操作指南'), 'help')}
       ${action('prologue', tr('重温序章'), 'film')}
       ${action('sound', this.muted ? tr('打开声音') : tr('关闭声音'), this.muted ? 'mute' : 'sound')}
       ${action('language', languageButton())}
       ${action('restart', tr('重新开始'), 'reset')}
      </div>
      <small>${tr('游戏会自动保存在当前浏览器中')}</small>`
  }
  private content(page: Page): string {
    const g = this.g
    switch (page) {
      case 'character':
        return this.character.html(g)
      case 'bag':
        return this.bag()
      case 'craft':
        return this.craft()
      case 'map':
        return this.mapPanel()
      case 'loot':
        return this.loot()
      case 'pause':
        return this.pause()
      case 'journal':
        return this.journal()
      case 'help':
        return `${header('help', tr('操作指南'))}<div class="help-list">${help.map(([k, name, desc]) => `<div>${keycap(tr(k))}<b>${tr(name)}</b><span>${tr(desc)}</span></div>`).join('')}</div>`
      case 'gate': {
        const gate = this.site!,
          hp = g.state.walls[gate.id],
          error = g.gateError(gate)
        return `${header('home', hp ? tr('庇护所') : tr('加固入口'))}<p>${hp ? `${tr('路障耐久')} ` + hp + ` ${tr('/ 100。拆除后可以进出，背包有空间时可回收一份木材。')}` : tr('用 2 份木材和 1 份零件加固入口，可以暂时挡住感染者。休息前先清理屋内，离开前记得拆除路障。')}</p>
        ${error ? '<p class="lack">' + tr(error) + '</p>' : ''}
        <div class="line">${action('close', tr('返回'))}${error ? '' : action('wall', hp ? tr('拆除路障') : tr('加固入口'), 'craft', 'primary')}</div>`
      }
      case 'dog':
        return dogPanel(g)
      case 'keeper':
        return keeperPanel(g)
      case 'fish':
        return this.fishing.html(g, this.site!)
      case 'sleep':
        if (this.site?.kind === 'camp') return kitchen(g, this.site, this.building)
        return `${header('moon', tr('休息 8 小时'))}<p>${format('在{0}旁休息可以恢复 46 点生命和全部体力，将消耗 18 点饱食度和 23 点水分。', tr(this.site!.label))}</p>${g.restError ? '<p class="lack">' + tr(g.restError) + '</p>' : ''}<div class="line">${action('close', tr('返回'))}${g.restError ? '' : action('rest', tr('开始休息'), 'moon', 'primary')}</div>`
      case 'radio': {
        const can = g.bag.radio && g.bag.fuse && g.bag.battery && !g.state.won && !g.state.active
        return `${header('tower', tr('北岭广播站'))}<p>${g.state.won ? tr('频道里有人在报平安。小满和救援队每天早上八点会送来补给。') : g.state.active ? tr('信号传输中，保持在广播站周围 16 米内。') : can ? tr('我把对讲机接上控制台。等电台稳定了，就能给小满发信号。启动广播会引来感染者，留在控制台周围 16 米内坚守 60 秒，越界会暂停传输。') : tr('需要对讲机、蓄电池与保险丝。查看生存日志寻找线索。')}</p>
        <div class="line">${action('close', tr('返回'))}${can ? action('signal', tr('启动广播'), 'tower', 'primary') : action('journal', tr('生存日志'), 'journal')}</div>`
      }
      case 'dead': {
        const chapter = unlocked(g.state).at(-1)!
        const memory =
          chapter === 'prologue'
            ? tr('重温序章')
            : chapter === 'ending'
              ? tr('重温终章')
              : tr(chapters[chapter][0].place)
        return `<div class="eyebrow">${icon('skull', 20)} ${format('第 {0} 天', g.day)} · ${tr(g.state.cause)}</div>
          <h1>${tr('你未能幸存')}</h1><p>${tr(lastWords(g.state))}</p>
          ${this.stats()}
          <div class="last-actions">${action('restart', tr('重新开始'), 'reset', 'primary')}
          ${action('memory:' + chapter, memory, 'film')}
          ${action('language', languageButton())}</div>`
      }
      case 'success':
        return `<div class="eyebrow">${icon('tower', 20)} ${tr('北岭广播站')}</div><h1>${tr('海峡那头的回音')}</h1><p>${tr('小满和诊所的人在对岸安顿下来了。救援队每天早上八点会往松溪镇空投补给。开箱时，记得看看她夹在里面的信。')}</p>${this.stats()}<div class="line">${action('close', tr('继续生存'), 'play', 'primary')}</div>`
      case 'restart':
        return `${header('reset', tr('重新开始生存？'))}<p>${tr('当前存档会被替换，本次生存进度将无法恢复。')}</p><div class="line">${action('close', tr('取消'))}${action('confirm', tr('确认重新开始'), 'reset', 'danger')}</div>`
    }
  }
  update(dt: number) {
    if (this.lastFrame) {
      this.farewellTime = this.reduced.matches ? 6.8 : Math.min(6.8, this.farewellTime + dt)
      this.lastFrame.draw(this.farewellTime, this.reduced.matches)
    }
    if (this.page === 'dog') this.dog.update(dt)
    if (this.page === 'keeper') this.keeper.update(dt)
    if (this.page === 'character') this.character.update(dt)
    if (this.page === 'fish') this.fishing.update(dt, this.overlay)
  }
  render() {
    const page = this.page
    if (!page) return
    const nav = navs.includes(page)
    const top = nav
      ? `<nav>${tabs
          .map(
            ([id, label, key]) =>
              `<button data-action="${id}" class="${id === page ? 'current' : ''}">${icon(id)}${tr(label)}${keycap(key)}</button>`,
          )
          .join('')}</nav>`
      : ''
    const scroll = this.overlay.querySelector('.panel-' + page)?.scrollTop ?? 0
    this.lastFrame?.dispose()
    this.lastFrame = undefined
    this.fishing.detach()
    this.dog.detach()
    this.keeper.detach()
    this.character.detach()
    this.overlay.hidden = false
    this.overlay.innerHTML = `${page === 'dead' ? filmLayers : ''}<div class="panel ${nav ? 'wide' : ''} panel-${page}" role="dialog" aria-modal="true">${top}${page !== 'dead' ? close() : ''}<div class="panel-body">${this.content(page)}</div></div>`
    if (scroll) this.overlay.querySelector('.panel')!.scrollTop = scroll
    if (page === 'sleep' && this.building && this.site) paintFarm(this.overlay, this.g, this.site)
    if (page === 'fish') this.fishing.attach(this.overlay.querySelector('canvas')!, this.g)
    if (page === 'dog') this.dog.attach(this.overlay.querySelector('canvas')!)
    if (page === 'dead') {
      this.lastFrame = new Film('dusk', this.overlay, castOf(this.g.state))
      this.lastFrame.draw(this.farewellTime, this.reduced.matches)
    }
    if (page === 'keeper') this.keeper.attach(this.overlay.querySelector('canvas')!)
    if (page === 'character') this.character.attach(this.g, this.overlay)
    if (page === 'map') this.hud.map.attach($('#bigmap'))
  }
  do(actionName: string, value?: string): boolean {
    const g = this.g
    const arg = value as Item
    if (
      ['select', 'recipe', 'make', 'drop', 'use', 'cook', 'taste'].includes(actionName) &&
      !Object.hasOwn(items, arg)
    )
      return false
    switch (actionName) {
      case 'befriend':
        if (this.page === 'dog' && (value === 'can' || value === 'roast')) g.meetDog(value)
        break
      case 'order':
        if (this.page === 'dog' && (value === 'follow' || value === 'stay') && g.dogOrder(value)) {
          g.note(value === 'follow' ? tr('麦穗正在跟上你') : tr('麦穗会在原地等你'))
          this.hide()
        }
        break
      case 'sniff':
        if (this.page === 'dog' && value && isScent(value) && g.dogSearch(value)) this.hide()
        break
      case 'track-dog':
      case 'track-lake': {
        const target = actionName === 'track-dog' ? g.site('dog')! : g.lakeTask.target
        g.state.mark = { x: target.x, z: target.z }
        g.save()
        g.note('已标记' + target.label + '  ·  跟随蓝色路标')
        this.hide()
        break
      }
      case 'light-lamp':
        if (this.page === 'fish' && this.site) g.lightLamp(this.site)
        break
      case 'accept':
        if (this.page === 'keeper') g.acceptErrand()
        break
      case 'deliver':
        if (this.page === 'keeper' && isDish(arg)) g.deliverMeal(arg)
        break
      case 'collect-jacket':
        if (this.page === 'keeper') g.collectJacket()
        break
      case 'barter':
        if (this.page === 'keeper' && value && isTrade(value)) g.barter(value)
        break
      case 'track':
        if (value && trackResource(g, value)) this.hide()
        break
      case 'fire-recipe':
        this.recipe = 'fire'
        this.show('craft')
        return true
      case 'slow':
        if (this.page === 'fish') this.fishing.toggleSpeed()
        break
      case 'reel':
        if (this.page === 'fish' && this.site) this.fishing.input(g, this.site)
        break
      case 'camp-tab':
        if (this.page === 'sleep' && this.site?.kind === 'camp') {
          this.building = value === 'build'
          this.overlay.querySelector('.panel')!.scrollTop = 0
        }
        break
      case 'tend':
        if (this.page === 'sleep' && this.building && this.site && value && isChore(value))
          g.tend(this.site, value)
        break
      case 'mark-home': {
        const home = g.camps.find((c) => c.id === value)
        if (home) {
          g.state.mark = { x: home.x, z: home.z }
          g.save()
          g.note('已标记营地 · 跟随蓝色路标')
          this.hide()
        }
        break
      }
      case 'cook':
        if (this.page === 'sleep' && this.site && isDish(arg)) g.cook(this.site, arg)
        break
      case 'taste':
        if (this.page === 'sleep' && isDish(arg)) g.use(arg)
        break
      case 'train':
        if (this.page === 'character' && value) g.train(value)
        break
      case 'jacket':
        if (this.page === 'character') g.setJacket(Number(arg))
        break
      case 'select':
        this.selected = arg
        break
      case 'recipe':
        this.recipe = arg
        break
      case 'make':
        g.craft(arg)
        break
      case 'drop':
        g.drop(arg)
        break
      case 'use':
        if (g.use(arg) && arg === 'fire') this.hide()
        break
      case 'take':
        if (this.page === 'loot' && this.site && g.take(this.site, arg)) this.hide()
        break
      case 'wall':
        g.reinforce(this.site!)
        this.hide()
        break
      case 'rest':
        g.sleep()
        this.hide()
        break
      case 'signal':
        g.beginSignal()
        this.hide()
        break
      case 'unmark':
        delete g.state.mark
        g.save()
        this.hud.map.draw()
        return true
      case 'zoom-in':
        this.hud.map.adjust(0.5)
        return true
      case 'zoom-out':
        this.hud.map.adjust(-0.5)
        return true
      case 'center':
        this.hud.map.adjust(0)
        return true
      default:
        return false
    }
    this.render()
    this.hud.update(0.1)
    return true
  }
}
