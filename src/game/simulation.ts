import { clueFilms, deliveries } from './story'
import { angleDelta, angleTo, clamp, distance, dist2, offset, Random, TAU, type Point } from './math'
import { canDrop, change, contents, count, items, kg, recipes, type Item } from './items'
import {
  newRun,
  makeEnemy,
  MAX_AXE,
  MINUTES_PER_SECOND,
  infectedTypes,
  clockText,
  type Run,
  type Objective,
  type Controls,
  type Event,
  type Sound,
  type Enemy,
  type FieldAction,
} from './state'
import { collide, dryLand, type World, type Site } from './world'
import { type Chore, farmBounds, blockedByFarm, plan, raining, structures } from './camp'
import { Cast, meals, fishRenewal, greensRenewal, type Dish } from './outdoors'
import { abilities, canTrain, points, rank, xpAwards, type Ability } from './skills'
import { canWear } from './appearance'
import { trades, tradeError, type Trade, hasLamp, lampsNeeded, lakeTask } from './keeper'
import { route } from './path'
import { DogGuide, noseRange, type Scent } from './companion'

export const SIGNAL_TIME = 60
export const SIGNAL_RADIUS = 16
const decimals = (n: number) => Math.round(n * 10) / 10
const where = ({ x, z }: Point) => ({ x, z })
export class Game {
  events: Event[] = []
  state: Run
  nearby: Enemy[] = []
  private fixtures: ReturnType<typeof farmBounds>
  private paths = new Map<number, Point[]>()
  private rng: Random
  private fishing?: { site: Site; cast: Cast }
  private guide = new DogGuide()
  private noise = 0
  private autoSave = 0
  private exhausted = false
  private coastalWarning = 0
  constructor(
    readonly world: World,
    save?: Run,
  ) {
    this.state = save || newRun(world)
    this.state.walls ??= {}
    this.fixtures = farmBounds(this.state.farms)
    this.rng = new Random(42 + Math.floor(this.state.elapsed))
    this.updateNearby()
  }
  restart() {
    this.state = newRun(this.world)
    this.events.length = 0
    this.paths.clear()
    this.fixtures = []
    this.guide.reset()
    this.fishing = undefined
    this.rng = new Random(42)
    this.noise = this.autoSave = this.coastalWarning = 0
    this.exhausted = false
    this.updateNearby()
  }
  get p() {
    return this.state.player
  }
  get bag() {
    return this.p.bag
  }
  get day() {
    return Math.floor(this.state.clock / 1440) + 1
  }
  get hour() {
    return (this.state.clock % 1440) / 60
  }
  get night() {
    return this.hour >= 19.5 || this.hour < 6
  }
  get rain() {
    return raining(this.state.clock)
  }
  get weight() {
    return decimals(kg(this.bag))
  }
  get limit() {
    return (this.bag.pack ? 30 : 16) + this.bonus('packing')
  }
  bonus(id: Ability) {
    return this.state.training.levels[id] * abilities[id].step
  }
  private gainExperience(amount: number) {
    if (!amount) return
    const t = this.state.training
    const before = rank(t)
    t.xp += amount
    if (rank(t) > before) {
      this.note('生存等级 ' + rank(t) + '  ·  点击头像分配专长点')
      this.sound('good')
      this.log('生存等级提升至 ' + rank(t) + ' 级')
    }
  }
  get availablePoints() {
    return points(this.state.training)
  }
  train(id: string) {
    const t = this.state.training
    if (this.dead || !canTrain(t, id)) return false
    t.levels[id]++
    this.log(abilities[id].name + '提升至 ' + t.levels[id] + ' 级')
    this.sound('good')
    this.save()
    return true
  }
  setJacket(id: number) {
    if (this.dead || !canWear(id, this.state.keeper.returned) || this.p.jacket === id) return
    this.p.jacket = id
    this.sound('switch')
    this.save()
  }
  get dead() {
    return this.p.hp <= 0
  }
  get indoors() {
    return this.world.room(this.p)
  }
  get danger() {
    return this.nearby.some((e) => e.hp > 0 && e.chase > 0 && distance(e, this.p) < 9)
  }
  get camps() {
    return this.state.extra.filter((s) => s.kind === 'camp')
  }
  get doors() {
    return Object.keys(this.state.walls).map((id) => this.site(id)!)
  }
  get sites() {
    return [...this.world.sites.values(), ...this.state.extra]
  }
  private get threshold() {
    return this.p.crouch ? 2.54 * (1 + this.bonus('stealth') / 100) : this.p.running ? 10.5 : 4.68
  }
  private updateNearby() {
    this.nearby = this.state.enemies.filter((e) => (e.hp > 0 || e.fading > 0) && dist2(e, this.p) < 30 * 30)
  }
  site(id: string) {
    return this.world.sites.get(id) || this.state.extra.find((s) => s.id === id)
  }
  loot(s: Site) {
    return this.state.stocks[s.id] ?? s.stock
  }
  empty(s: Site) {
    if (s.kind === 'dog') return this.state.dog.mode !== 'stray'
    return s.kind === 'loot' && !contents(this.loot(s)).length
  }
  get objective(): Objective {
    const { state: run, bag } = this
    const at = (title: string, desc: string, id: string): Objective => {
      const s = this.site(id)!
      return { title, desc, where: s, target: s }
    }
    if (run.won) {
      if (run.airdrop && this.site(run.airdrop) && !this.empty(this.site(run.airdrop)!))
        return at('幸存者空投', '前往信标处领取空投补给', run.airdrop)
      return { title: '守望松溪镇', desc: '继续生存，明早 08:00 接收补给' }
    }
    if (run.active)
      return at(
        '坚守广播站',
        !this.inRange
          ? '返回广播站，恢复信号传输'
          : '守住控制台  ·  ' + Math.ceil(SIGNAL_TIME - run.signal) + ' 秒',
        'tower',
      )
    if (!bag.radio) return at('初入松溪镇', '搜寻便利店门口的补给箱', 'intro')
    if (!bag.battery) return at('恢复通信', '在东边汽修厂寻找蓄电池', 'battery')
    if (!bag.fuse) return at('恢复通信', '在西区诊所寻找保险丝', 'fuse')
    return at('最后的信号', '前往北岭广播站修复控制台', 'tower')
  }
  get inRange() {
    return distance(this.site('tower')!, this.p) <= SIGNAL_RADIUS
  }
  nearbySites(radius: number) {
    return [...this.world.interact.nearby(this.p, radius), ...this.state.extra].filter(
      (s) => dist2(s, this.p) <= radius * radius,
    )
  }
  get interactables() {
    const p = this.p,
      room = this.indoors?.id
    return this.nearbySites(4)
      .filter(
        (s) =>
          !this.empty(s) &&
          (dist2(s, p) <= s.radius * s.radius ||
            (s.kind === 'camp' &&
              structures.some((type) => {
                const station = this.state.farms[s.id]?.[type]
                return station && dist2(station, p) < 1.57 ** 2
              }))) &&
          (!s.room || s.room === room || s.kind === 'gate') &&
          (s.room === room || this.world.pathClear(s, p, 0.04, true)),
      )
      .sort((a, b) => distance(a, p) / a.radius - distance(b, p) / b.radius)
  }
  get closest() {
    return this.interactables[0]
  }
  note(text: string, negative = false, icon?: number) {
    this.events.push({ type: 'notice', text, negative, icon })
  }
  sound(name: Sound, pan = 0) {
    this.events.push({ type: 'sound', name, pan })
  }
  // Visual feedback is emitted only after a successful transaction. No
  // animation clock, pending reward or interaction lock belongs in a save.
  private perform(name: FieldAction, target?: Point) {
    this.events.push({ type: 'perform', name, target: target && where(target) })
  }
  private log(text: string) {
    this.state.history.unshift('第 ' + this.day + ' 天  ' + clockText(this.state.clock) + '   ' + text)
    this.state.history.length = Math.min(24, this.state.history.length)
  }
  save() {
    this.events.push({ type: 'save' })
  }
  toggleCrouch() {
    this.p.crouch = !this.p.crouch
    this.p.running = false
    this.sound('switch')
  }
  interact(site = this.closest) {
    if (!site) {
      this.note('靠近物品或设施后再互动')
      return
    }
    this.state.started = true
    switch (site.kind) {
      case 'well': {
        const amount = Math.min(
          Math.max(0, 4 - count(this.bag, 'water')),
          Math.floor((this.limit - this.weight) / 0.5),
        )
        change(this.bag, 'water', amount)
        this.p.water = 100
        this.events.push({ type: 'consume', name: 'drink' })
        this.note('补足水分' + (amount ? '  ·  饮用水 +' + amount : ''), false, 3)
        this.save()
        break
      }
      case 'dog':
        this.events.push({ type: 'dog', site })
        break
      case 'keeper':
        this.events.push({ type: 'keeper', site })
        break
      case 'fish':
        this.events.push({ type: 'fish', site })
        break
      case 'gather':
        this.gather(site)
        break
      case 'camp':
      case 'bed':
        this.events.push({ type: 'sleep', site })
        break
      case 'gate':
        this.events.push({ type: 'gate', site })
        break
      case 'tower':
        this.events.push({ type: 'radio', site })
        break
      case 'loot':
        this.sound('loot')
        this.events.push({ type: 'loot', site })
    }
  }
  take(s: Site, only?: Item) {
    const stock = { ...this.loot(s) }
    const picked: string[] = []
    let icon: number | undefined
    let xp = 0
    let discovery = false
    for (const id of contents(stock)) {
      if (only && only !== id) continue
      const w = items[id].weight
      const n = Math.min(
        count(stock, id),
        w === 0 ? Infinity : Math.floor((this.limit - this.weight + 0.001) / w),
      )
      if (n > 0) {
        if (!this.bag[id] && (id === 'radio' || id === 'fuse' || id === 'battery')) {
          xp += xpAwards.clue
          discovery = true
          this.events.push({ type: 'scene', chapter: clueFilms[id] })
        }
        change(this.bag, id, n)
        change(stock, id, -n)
        picked.push(items[id].name + ' +' + n)
        if (!w || !icon) icon = items[id].icon
        if (!w) this.log('找到了' + items[id].name)
      }
    }
    if (picked.length) {
      this.note(picked.join('　'), false, icon)
      if (!this.state.stocks[s.id]) {
        if (s.id.startsWith('supply') && deliveries(this.state)[0]?.site === s.id) {
          discovery = true
          this.events.push({ type: 'scene', chapter: 'letter' })
        }
        this.state.looted++
        if (this.world.sites.get(s.id)?.kind === 'loot') xp += xpAwards.search
      }
      const dog = this.state.dog
      if (dog.goal?.site === s.id && count(stock, dog.goal.item) < count(this.loot(s), dog.goal.item)) {
        const before = noseRange(dog)
        dog.finds++
        this.setDogMode('follow')
        const report =
          '麦穗找到了' +
          (before < noseRange(dog) ? '！嗅探范围提升至 ' + noseRange(dog) + ' m' : '！已回到随行模式')
        this.note(report)
        this.log(report)
      }
      this.gainExperience(xp)
      this.state.stocks[s.id] = stock
      if (!discovery) this.perform('search', s)
      this.sound('bag')
      this.noise = 3.6
      this.save()
    }
    if (!this.empty(s) && (!only || count(stock, only) > 0)) this.note('负重已满，在背包里使用或丢下物品', true)
    return this.empty(s)
  }
  drop(id: Item) {
    if (!canDrop(id) || !this.bag[id]) return
    const here = this.state.extra.find(
      (s) => s.id.startsWith('bag') && distance(s, this.p) < 1.6 && s.room === this.indoors?.id,
    )
    if (here) {
      const stock = { ...this.loot(here) }
      change(stock, id, 1)
      this.state.stocks[here.id] = stock
    } else
      this.state.extra.push({
        id: 'bag' + this.state.next++,
        label: this.indoors ? '屋内储物' : '遗落的背包',
        kind: 'loot',
        stock: { [id]: 1 },
        ...where(this.p),
        radius: 1.94,
        room: this.indoors?.id,
      })
    change(this.bag, id, -1)
    this.perform('drop', here)
    this.note('已放下 ' + items[id].name, false, items[id].icon)
    this.save()
  }
  craftError(id: Item) {
    const recipe = recipes.find((r) => r.item === id)!
    if (!recipe) return '无法制作'
    if (id === 'rod' && this.bag.rod) return '已携带'
    if (id === 'pack' && this.bag.pack) return '已扩容'
    if (id === 'repair' && this.p.durability === MAX_AXE) return '耐久已满'
    if (contents(recipe.cost).some((item) => count(this.bag, item) < count(recipe.cost, item)))
      return '材料不足'
    if (kg(this.bag) - kg(recipe.cost) + items[id].weight > this.limit + 0.001) return '负重不足'
    return ''
  }
  craft(id: Item) {
    const error = this.craftError(id)
    if (error) {
      this.note(error, true)
      return
    }
    const cost = recipes.find((r) => r.item === id)!.cost
    for (const item of contents(cost)) change(this.bag, item, -count(cost, item))
    if (id === 'repair') {
      this.p.durability = MAX_AXE
      this.p.armed = true
    } else change(this.bag, id, 1)
    this.perform('make')
    this.sound('craft')
    this.note(
      id === 'fire'
        ? '打开背包，使用营火套件搭建营地'
        : id === 'repair'
          ? '消防斧已修好'
          : '已制作 ' + items[id].name,
      false,
      items[id].icon,
    )
    this.save()
  }
  use(id: Item) {
    const p = this.p
    if (!this.bag[id]) {
      this.note(items[id].name + '已用完', true)
      return false
    }
    switch (id) {
      case 'axe':
        if (p.durability === 0) {
          this.note('消防斧已损坏，可以在制作栏修理', true)
          return false
        }
        p.armed = !p.armed
        this.sound('switch')
        this.note(p.armed ? '已装备消防斧' : '已收起消防斧', false, 1)
        this.save()
        return true
      case 'light':
        p.light = !p.light
        this.sound('switch')
        this.note('手电筒已' + (p.light ? '打开' : '关闭'), false, 5)
        this.save()
        return true
      case 'bandage':
      case 'kit': {
        if (p.hp >= 100 && p.bleed <= 0) {
          this.note('生命值已满')
          return false
        }
        const bonus = Math.min(100 - p.hp, id === 'kit' ? 75 : 28 + this.bonus('medicine'))
        p.hp += bonus
        p.bleed = 0
        this.note('生命 +' + Math.ceil(bonus), false, items[id].icon)
        this.events.push({ type: 'consume', name: 'bandage' })
        break
      }
      case 'roast':
      case 'stew':
      case 'soup': {
        const meal = meals[id],
          outdoors = this.state.outdoors
        const until = this.state.clock + meal.hours * 60
        if (
          p.food >= 99 &&
          (!meal.water || p.water >= 99) &&
          p.hp >= 100 &&
          outdoors.fedUntil >= until - 0.01
        ) {
          this.note('已经吃饱，保留这份食物吧')
          return false
        }
        p.food = Math.min(100, p.food + meal.food)
        p.water = Math.min(100, p.water + meal.water)
        p.hp = Math.min(100, p.hp + meal.hp)
        outdoors.fedUntil = Math.max(outdoors.fedUntil, until)
        this.events.push({ type: 'consume', name: 'eat' })
        this.note(items[id].name + '  ·  饱腹至 ' + clockText(outdoors.fedUntil), false, items[id].icon)
        break
      }
      case 'can':
        if (p.food >= 99) {
          this.note('饱食度已满')
          return false
        }
        this.note('饱食度 +' + Math.ceil(Math.min(100 - p.food, 40)), false, 4)
        p.food = Math.min(100, p.food + 40)
        p.hp = Math.min(100, p.hp + 5)
        this.events.push({ type: 'consume', name: 'eat' })
        break
      case 'water':
        if (p.water >= 99) {
          this.note('水分已满')
          return false
        }
        this.note('水分 +' + Math.ceil(Math.min(100 - p.water, 45)), false, 3)
        p.water = Math.min(100, p.water + 45)
        this.events.push({ type: 'consume', name: 'drink' })
        break
      case 'fire': {
        const pos = [0, 1, -1, 2, -2, Math.PI]
          .map((t) => offset(p, p.yaw + t, 1.35))
          .find(
            (point) =>
              !this.world.room(point, 1.1) &&
              this.world.free(point, 0.94) &&
              dryLand(point.x, point.z) &&
              this.world.piers.every((pier) => distance(pier, point) > 1.6) &&
              this.world.pathClear(p, point, 0.56) &&
              this.camps.every((c) => distance(point, c) > 4) &&
              this.fixtures.every((o) => distance(o, point) > 1.9),
          )
        if (this.indoors || !pos) {
          this.note('请到室外空旷处搭建营地', true)
          return false
        }
        this.state.extra.push({
          ...pos,
          id: 'camp' + this.state.next++,
          kind: 'camp',
          radius: 2.26,
          label: '营火',
          stock: {},
        })
        this.note('营地建成 · 靠近营火可烹饪、建设或休息', false, 10)
        this.sound('good')
        this.perform('build', pos)
        this.log('建立了营地')
        if (this.camps.length === 1) this.gainExperience(xpAwards.camp)
        break
      }
      default:
        return false
    }
    change(this.bag, id, -1)
    this.save()
    return true
  }
  private farmBlocked = (a: Point, b: Point) => blockedByFarm(this.fixtures, a, b)
  private dogBlocked = (a: Point, b: Point) =>
    !!this.gateBetween(a, b) || blockedByFarm(this.fixtures, a, b, 0.277)
  private moveDog = (dx: number, dz: number) => this.move(this.state.dog, dx, dz, 0.28)
  meetDog(item: 'can' | 'roast') {
    const d = this.state.dog
    if (this.dead || d.mode !== 'stray' || !this.interactables.includes(this.site('dog')!) || !this.bag[item])
      return false
    this.state.started = true
    change(this.bag, item, -1)
    d.mode = 'follow'
    this.events.push({ type: 'scene', chapter: 'barley' })
    this.log('长椅旁的牧羊犬麦穗加入了队伍')
    this.note('麦穗开始跟随你  ·  点击爪印或按 G')
    this.gainExperience(8)
    this.sound('good')
    this.save()
    return true
  }
  private setDogMode(mode: 'stay' | 'follow') {
    const d = this.state.dog
    delete d.goal
    d.mode = mode
    this.state.started = true
    this.guide.reset()
  }
  dogOrder(mode: 'stay' | 'follow') {
    const d = this.state.dog
    if (this.dead || d.mode === 'stray' || d.mode === mode) return false
    this.setDogMode(mode)
    this.perform('call', d)
    this.save()
    return true
  }
  get nextToDog() {
    const d = this.state.dog
    return (
      distance(this.p, d) <= 4 && this.world.pathClear(this.p, d, 0.06, true) && !this.dogBlocked(this.p, d)
    )
  }
  dogSearch(category: Scent) {
    const d = this.state.dog
    if (this.dead || d.mode === 'stray' || !this.nextToDog) return false
    const found = this.guide.search(this.world, d, this.p, this.state.stocks, this.dogBlocked, category)
    if (!found) {
      this.note('麦穗没有闻到气味，换个街区再试', true)
      return false
    }
    this.state.started = true
    this.perform('call', d)
    this.note('跟上麦穗，搜寻' + found.label)
    this.sound('good')
    this.save()
    return true
  }
  get lakeTask() {
    return lakeTask(this.world, this.state.keeper, this.p)
  }
  private get withKeeper() {
    return !this.dead && this.interactables.includes(this.site('keeper')!)
  }
  private lakeProgress(message: string, xp: number) {
    this.log(message)
    this.gainExperience(xp)
    this.sound('good')
    this.save()
  }
  acceptErrand() {
    const k = this.state.keeper
    if (!this.withKeeper || k.accepted) return false
    k.accepted = true
    this.lakeProgress('答应林岚，带一份热饭回湖边小屋', 0)
    return true
  }
  deliverMeal(id: Dish) {
    const k = this.state.keeper
    if (!this.withKeeper || !k.accepted || k.gift || !Object.hasOwn(meals, id) || !this.bag[id]) return false
    change(this.bag, id, -1)
    k.gift = id
    this.perform('hand', this.world.lookout)
    this.lakeProgress('把' + items[id].name + '交给林岚，解锁物资交换', 12)
    return true
  }
  lightLamp(site: Site) {
    const k = this.state.keeper
    if (this.dead || !k.gift || !hasLamp(site) || k.lit.includes(site.id) || !this.interactables.includes(site))
      return false
    k.lit.push(site.id)
    this.perform('lamp', site)
    this.note(site.label + '的引路灯亮了')
    this.lakeProgress('点亮' + site.label + '的引路灯', 6)
    return true
  }
  collectJacket() {
    const k = this.state.keeper
    if (!this.withKeeper || k.returned || k.lit.length < lampsNeeded) return false
    k.returned = true
    this.events.push({ type: 'scene', chapter: 'lantern' })
    this.lakeProgress('湖畔留灯完成，收到了林岚的巡湖外套', 16)
    this.note('解锁巡湖青外套  ·  在人物页换装')
    return true
  }
  tradeIssue(id: Trade) {
    return tradeError(this.state.keeper, this.bag, this.limit, this.day, id)
  }
  barter(id: Trade) {
    if (!this.withKeeper || this.tradeIssue(id)) return false
    const { cost, receive } = trades[id]
    for (const item of contents(cost)) change(this.bag, item, -count(cost, item))
    for (const item of contents(receive)) {
      change(this.bag, item, count(receive, item))
      this.note(items[item].name + ' +' + count(receive, item), false, items[item].icon)
    }
    this.perform('hand', this.world.lookout)
    this.state.keeper.lastTrade[id] = this.day
    this.sound('bag')
    this.save()
    return true
  }
  get fedMinutes() {
    return Math.max(0, Math.ceil(this.state.outdoors.fedUntil - this.state.clock))
  }
  renewIn(site: Site) {
    return Math.max(0, Math.ceil((this.state.outdoors.ready[site.id] ?? 0) - this.state.clock))
  }
  private harvest(site: Site, id: 'fish' | 'greens', minutes: number) {
    change(this.bag, id, 1)
    this.state.outdoors.ready[site.id] = this.state.clock + minutes
    this.note(items[id].name + ' +1', false, items[id].icon)
    this.gainExperience(id === 'fish' ? 6 : 2)
    this.save()
  }
  private gather(site: Site) {
    if (this.dead || site.kind !== 'gather' || !this.interactables.includes(site)) return
    const wait = this.renewIn(site)
    if (wait) {
      this.note('野菜还在生长，' + clockText(this.state.outdoors.ready[site.id]) + ' 后可采集')
      return
    }
    if (this.weight + items.greens.weight > this.limit + 0.001) {
      this.note('负重已满，需要腾出 0.2 kg', true)
      return
    }
    this.perform('gather', site)
    this.state.outdoors.greens++
    this.harvest(site, 'greens', greensRenewal)
    this.sound('bag')
  }
  fishingError(site: Site) {
    if (this.dead || site.kind !== 'fish' || !this.interactables.includes(site)) return '请走到栈桥尽头'
    if (this.state.active) return '信号传输期间无法垂钓'
    if (this.danger || this.threatNearby) return '附近有感染者，先脱离危险'
    if (this.p.bleed > 0) return '还在流血，先包扎伤口'
    if (this.renewIn(site)) return '鱼群已经散开，' + clockText(this.state.outdoors.ready[site.id]) + ' 后再来'
    if (this.weight + items.fish.weight > this.limit + 0.001) return '负重已满，需要腾出 0.6 kg'
    return ''
  }
  beginFishing(site: Site, slow: boolean) {
    const reason = this.fishingError(site)
    if (reason) {
      this.note(reason, true)
      return
    }
    const cast = new Cast(!!this.bag.rod, slow, this.state.clock + site.x + site.z + this.state.outdoors.fish)
    this.fishing = { site, cast }
    this.sound('splash')
    return cast
  }
  reel(site: Site, cast: Cast) {
    if (this.fishing?.site !== site || this.fishing.cast !== cast || cast.over || this.fishingError(site))
      return false
    const success = cast.reel()
    this.sound(success ? 'splash' : 'switch')
    if (cast.over) this.fishing = undefined
    if (cast.landed) {
      const s = this.state.outdoors
      s.fish++
      s.longest = Math.max(s.longest, cast.length)
      this.log('在' + site.label + '钓到一条 ' + cast.length + ' 厘米的鳟鱼')
      this.harvest(site, 'fish', fishRenewal)
    }
    return success
  }
  cookError(site: Site, id: Dish) {
    if (this.dead || site.kind !== 'camp' || !this.interactables.includes(site)) return '靠近营火'
    const cost = meals[id].cost
    if (contents(cost).some((item) => count(this.bag, item) < count(cost, item))) return '缺食材'
    if (kg(this.bag) - kg(cost) + items[id].weight > this.limit + 0.001) return '负重不足'
    return ''
  }
  cook(site: Site, id: Dish) {
    const error = this.cookError(site, id)
    if (error) {
      this.note(error, true)
      return false
    }
    const cost = meals[id].cost
    for (const item of contents(cost)) change(this.bag, item, -count(cost, item))
    change(this.bag, id, 1)
    this.state.outdoors.cooked++
    this.perform('cook', site)
    this.sound('cook')
    this.log('在营火旁做了' + items[id].name)
    this.note(items[id].name + ' +1  ·  已放入背包', false, items[id].icon)
    this.gainExperience(3)
    this.save()
    return true
  }
  private campPlan(site: Site, task: Chore) {
    if (this.dead || site.kind !== 'camp' || !this.interactables.includes(site)) return { error: '靠近营火' }
    return plan(this.state, this.world, site, task, this.limit)
  }
  workError(site: Site, task: Chore) {
    return this.campPlan(site, task).error
  }
  tend(site: Site, task: Chore) {
    const work = this.campPlan(site, task)
    if (!work.commit) {
      this.note(work.error, true)
      return false
    }
    work.commit()
    if (task === 'barrel' || task === 'bed') {
      this.fixtures = farmBounds(this.state.farms)
      this.paths.clear()
    }
    this.state.started = true
    const farm = this.state.farms[site.id]
    const action = {
      barrel: 'build',
      bed: 'build',
      plant: 'build',
      water: 'pour',
      bottle: 'search',
      harvest: 'gather',
    } as const
    this.perform(action[task], task === 'bottle' || task === 'barrel' ? farm.barrel : farm.bed)
    this.sound(task === 'bottle' || task === 'water' ? 'splash' : task === 'harvest' ? 'loot' : 'craft')
    this.note(work.notice)
    if (work.xp) {
      this.gainExperience(work.xp)
      this.log(work.notice)
    }
    this.save()
    return true
  }
  gateError(site: Site) {
    if (site.kind !== 'gate' || distance(this.p, site) > site.radius) return '请靠近入口'
    if (this.state.walls[site.id]) return ''
    if (count(this.bag, 'wood') < 2 || !this.bag.metal) return '需要木材 × 2 和零件 × 1'
    if (Math.abs(site.z - this.p.z) < 0.67) return '请离门槛稍远一些再加固'
    if (this.nearby.some((e) => e.hp > 0 && Math.abs(e.z - site.z) < 0.59 && Math.abs(e.x - site.x) < 1.41))
      return '门口有感染者'
    return ''
  }
  reinforce(site: Site) {
    const error = this.gateError(site)
    if (error) {
      this.note(error, true)
      return false
    }
    if (this.state.walls[site.id]) {
      delete this.state.walls[site.id]
      if (this.weight + 0.5 <= this.limit) {
        change(this.bag, 'wood', 1)
        this.note('已拆除路障，回收木材 × 1', false, 6)
      } else this.note('已拆除路障，负重已满')
    } else {
      change(this.bag, 'wood', -2)
      change(this.bag, 'metal', -1)
      this.state.walls[site.id] = 100
      this.note('入口已加固，地图上已标出庇护所')
      this.log('加固了一处庇护所')
    }
    this.perform('build', site)
    this.noise = 7.2
    this.sound('craft')
    this.save()
    return true
  }
  private gateBetween(a: Point, b: Point) {
    for (const door of this.doors) {
      if ((a.z - door.z) * (b.z - door.z) >= 0) continue
      const x = a.x + ((b.x - a.x) * (door.z - a.z)) / (b.z - a.z)
      if (Math.abs(x - door.x) < 1.17) return door
    }
  }
  private move(p: Point, x: number, z: number, r = 0.36) {
    const fromX = p.x,
      fromZ = p.z
    this.world.move(p, x, z, r)
    for (const box of this.fixtures) {
      if (!collide(p, r, box, true)) continue
      // A fixture near a shore or fence must not push a walker off the walkable surface.
      if (!this.world.free(p, r) || this.fixtures.some((o) => o !== box && collide(p, r, o))) {
        p.x = fromX
        p.z = fromZ
        return
      }
    }
    for (const door of this.doors)
      if (Math.abs(door.x - p.x) < 1.65 && Math.abs(door.z - p.z) < 0.7)
        collide(p, r, { ...door, hw: 1.12, hd: 0.158, cos: 1, sin: 0, wall: true }, true)
  }
  private get threatNearby() {
    return this.nearby.some(
      (e) =>
        e.hp > 0 &&
        distance(e, this.p) < 6.2 &&
        !this.gateBetween(e, this.p) &&
        this.world.pathClear(e, this.p, 0.1, true),
    )
  }
  get restError() {
    if (this.state.active) return '信号传输期间不能休息'
    if (this.p.bleed > 0) return '受伤流血，先用绷带止血'
    if (this.threatNearby) return '附近有感染者，无法休息'
    if (this.p.food <= 18 || this.p.water <= 23) return '休息前需要补充食物和水分'
    return ''
  }
  sleep() {
    if (this.restError) {
      this.note(this.restError, true)
      return
    }
    this.state.clock += 480
    this.p.energy = 100
    this.p.hp = Math.min(100, this.p.hp + 46)
    this.p.food -= 18
    this.p.water -= 23
    for (const e of this.nearby) {
      e.chase = 0
      e.windup = 0
    }
    this.note('休息了 8 小时  ·  ' + clockText(this.state.clock))
    this.perform('wake')
    this.log('休整了 8 小时')
    this.sound('good')
    this.daily()
    this.save()
  }
  beginSignal() {
    if (this.state.won || this.state.active || !this.bag.fuse || !this.bag.battery || !this.bag.radio) return
    this.state.active = true
    this.events.push({ type: 'scene', chapter: 'signal' })
    this.sound('alarm')
    this.note('信号发送中，留在广播站 16 米以内')
    this.log('启动广播站')
    this.wave(4)
    this.save()
  }
  private wave(n: number) {
    const { state: s, rng } = this,
      target = this.site('tower')!
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 32; j++) {
        const point = offset(target, rng.next() * TAU, rng.range(11.5, 15.5))
        if (!this.world.free(point, 0.45) || distance(this.p, point) < 7) continue
        const enemy = makeEnemy({ ...point, id: s.next++, skin: rng.choice([0, 1, 3, 4, 5]) })
        enemy.chase = 18
        enemy.target = where(this.p)
        s.enemies.push(enemy)
        this.nearby.push(enemy)
        break
      }
  }
  private daily() {
    const s = this.state
    if (!s.won || this.day <= s.lastDrop || this.hour < 8) return
    let p = where(this.p)
    for (let tries = 0; tries < 64; tries++) {
      const q = offset(this.p, this.rng.next() * TAU, this.rng.range(10, 34))
      if (this.world.free(q, 0.97) && !this.world.room(q)) {
        p = q
        break
      }
    }
    const id = 'supply' + s.next++
    s.extra.push({
      ...p,
      id,
      label: '空投补给箱',
      stock: { can: 3, water: 3, kit: 1, metal: 3, wood: 2 },
      radius: 2.24,
      kind: 'loot',
    })
    s.lastDrop = this.day
    s.airdrop = id
    this.note('发现空投补给，已在地图上标记')
    this.log('收到幸存者空投')
  }
  private tickWorld(dt: number) {
    const { state: s, p } = this
    const wasNight = this.night,
      wasRain = this.rain
    s.clock += MINUTES_PER_SECOND * dt
    s.elapsed += dt
    if (this.night !== wasNight) this.note(this.night ? '夜幕降临，感染者更加活跃' : '天亮了')
    if (this.rain !== wasRain) this.note(this.rain ? '开始下雨，雨声会掩盖脚步' : '雨停了')
    if (s.active && this.inRange) {
      const before = s.signal
      s.signal += dt
      if (Math.floor(s.signal / 15) > Math.floor(before / 15) && s.signal < SIGNAL_TIME)
        this.wave(5 + Math.floor(s.signal / 40))
      if (s.signal >= SIGNAL_TIME) {
        s.signal = SIGNAL_TIME
        s.active = false
        s.won = true
        this.gainExperience(xpAwards.signal)
        this.log('接通海峡对岸的电台')
        this.daily()
        this.events.push({ type: 'success' })
        this.save()
        return true
      }
    }
    this.daily()
    if (s.mark && distance(s.mark, p) < 2) {
      this.note('已到达标记地点')
      delete s.mark
    }
    const f = p.running ? 1.52 : p.walk > 0.4 ? 1.13 : 1
    const food = p.food,
      water = p.water
    p.food = Math.max(0, p.food - dt * MINUTES_PER_SECOND * 0.122 * f * (this.fedMinutes ? 0.5 : 1))
    p.water = Math.max(0, p.water - dt * MINUTES_PER_SECOND * 0.158 * f)
    if (food >= 20 && p.food < 20) this.note('感到饥饿，吃点东西', true, 4)
    if (water >= 20 && p.water < 20) this.note('感到口渴，需要喝水', true, 3)
    if (!p.water || !p.food) this.hurtPlayer(dt * 0.65, !p.water ? '脱水' : '饥饿')
    if (p.bleed > 0) {
      p.bleed = Math.max(0, p.bleed - dt)
      this.hurtPlayer(dt * 0.67, '失血')
    } else if (p.hp < 100 && p.water > 68 && p.food > 68 && !this.danger) p.hp = Math.min(100, p.hp + dt * 0.11)
    this.noise = Math.max(0, this.noise - dt * 10)
    if ((this.autoSave += dt) >= 12) {
      this.save()
      this.autoSave = 0
    }
  }
  private hurtPlayer(value: number, cause: string) {
    if (this.dead) return
    this.p.hp = Math.max(0, this.p.hp - value)
    if (this.dead) {
      this.state.cause = cause
      this.sound('die')
      this.events.push({ type: 'dead' })
      this.save()
    }
  }
  private strike(auto: boolean) {
    const { p, state: s } = this
    if (p.cooldown > 0 || p.hurt > 0.7 || this.exhausted) return
    if (p.energy < 7) {
      this.exhausted = true
      return
    }
    const heavy = p.armed && p.durability > 0
    p.swing = 1
    p.cooldown = heavy ? 0.57 : 0.46
    p.energy = Math.max(0, p.energy - (heavy ? 9 : 6))
    p.crouch = false
    this.noise = 6.12
    const candidates = this.nearby
      .filter(
        (e) =>
          e.hp > 0 &&
          distance(e, p) < (heavy ? 2.43 : 1.73) &&
          !this.gateBetween(p, e) &&
          this.world.pathClear(p, e, 0.067),
      )
      .sort((a, b) => distance(a, p) - distance(b, p))
    if (auto && candidates.length) p.yaw = angleTo(p, candidates[0])
    const targets = candidates
      .filter((e) => Math.abs(angleDelta(angleTo(p, e) - p.yaw)) < 1.27)
      .slice(0, heavy ? 2 : 1)
    this.sound(targets.length ? 'hit' : 'swing')
    for (const e of targets) {
      const dmg = heavy ? (targets[0] === e ? 45 : 34) : 17
      e.hp = Math.max(0, e.hp - dmg)
      e.hurt = 1
      e.windup = 0
      e.chase = 6
      e.cooldown = e.skin === 5 ? 0.35 : 0.68
      e.target = where(p)
      const dir = angleTo(p, e)
      this.move(e, Math.sin(dir) * 0.28, Math.cos(dir) * 0.28)
      this.events.push({ type: 'damage', point: where(e), value: dmg, hero: false })
      if (!e.hp) {
        e.fading = 21
        e.walk = 0
        e.chase = 0
        s.kills++
        if (this.rng.chance(0.6)) {
          const id = 'fallen' + e.id
          const item = this.rng.choice(['cloth', 'metal', 'cloth', 'bandage', 'water'] as const)
          s.extra.push({
            ...where(e),
            id,
            label: '感染者遗物',
            stock: { [item]: 1 },
            radius: 1.79,
            kind: 'loot',
            room: this.world.room(e)?.id,
          })
        }
      }
    }
    if (heavy && targets.length) {
      p.durability--
      if (p.durability === 0) {
        p.armed = false
        this.note('消防斧已损坏，暂时改为徒手', true)
      }
    }
  }
  private moveHero(dt: number, input: Controls) {
    const { p } = this
    p.swing = Math.max(0, p.swing - dt * 2.96)
    p.hurt = Math.max(0, p.hurt - dt * 3.3)
    p.cooldown = Math.max(0, p.cooldown - dt)
    const len = Math.hypot(input.x, input.z)
    if (p.energy < 1) this.exhausted = true
    if (p.energy > 22) this.exhausted = false
    p.running = len > 0.04 && input.sprint && !this.exhausted && !p.swing && p.energy > 0
    if (p.running) {
      p.crouch = false
      p.energy = Math.max(0, p.energy - dt * 11.5 * (1 + this.bonus('endurance') / 100))
    } else if (p.cooldown < 0.13) p.energy = Math.min(100, p.energy + (len > 0.05 ? 13 : 20) * dt)
    const speed = (p.crouch ? 1.72 : p.running ? 5.72 : 3.39) * (p.swing > 0.2 ? 0.63 : 1)
    let strideWeight = 0
    const amount = (speed * dt) / Math.max(1, len)
    if (len > 0.04) {
      const before = where(p)
      this.move(p, input.x * amount, input.z * amount)
      const moved = distance(before, p)
      const lastContact = Math.floor(p.stride / Math.PI)
      p.stride += moved * (p.running ? 2.82 : 3.57)
      strideWeight = clamp(moved / (dt * speed * 0.64))
      if (moved < 0.005 && Math.hypot(p.x, p.z) > 170 && this.coastalWarning < this.state.elapsed) {
        this.note('前方是深水区')
        this.coastalWarning = this.state.elapsed + 6
      }
      if (!p.crouch && Math.floor(p.stride / Math.PI) !== lastContact)
        this.sound('step', lastContact % 2 === 0 ? 0.105 : -0.105)
    }
    p.walk += (strideWeight - p.walk) * Math.min(1, dt * 14)
    const face = input.aim ?? (len > 0.04 ? Math.atan2(input.x, input.z) : p.yaw)
    if (p.swing < 0.38) p.yaw += angleDelta(face - p.yaw) * Math.min(1, dt * 23)
    if (input.swing || input.auto) {
      if (input.aim !== undefined && !p.swing && !input.auto) p.yaw = input.aim
      this.strike(input.auto)
    }
  }
  private think(e: Enemy, d: number) {
    const { p, world } = this
    const sight = (this.threshold + (p.light ? 3 : 0) + (this.night ? 1.8 : 0)) * (this.rain ? 0.82 : 1)
    const alert = d < this.noise || (d < sight && world.pathClear(e, p, 0.076, true))
    if (alert) {
      if (!e.chase && this.rng.chance(0.6)) this.sound('howl', clamp((e.x - p.x) * 0.13, -0.85, 0.85))
      e.chase = Math.max(5, e.chase)
      e.target = where(p)
    }
    if (!e.chase && e.wander <= 0) {
      const t = offset(e, this.rng.next() * TAU, this.rng.range(1, 3.2))
      if (world.free(t) && world.pathClear(e, t)) e.target = t
      e.wander = this.rng.range(4, 13)
    }
    e.think = this.rng.range(0.23, 0.45)
    if (!e.chase || (world.pathClear(e, e.target, 0.345) && !this.farmBlocked(e, e.target)))
      this.paths.delete(e.id)
    else if (!this.paths.get(e.id)?.length || this.rng.chance(0.28))
      this.paths.set(
        e.id,
        route(world, e, e.target, this.fixtures.length ? { blocked: this.farmBlocked } : undefined),
      )
  }
  private enemy(e: Enemy, dt: number) {
    const { p } = this,
      d = distance(e, p)
    if (!e.hp) {
      e.fading = Math.max(0, e.fading - dt)
      e.hurt = Math.max(0, e.hurt - 4 * dt)
      return
    }
    e.hurt = Math.max(0, e.hurt - 3.5 * dt)
    e.swing = Math.max(0, e.swing - dt * 2.85)
    e.cooldown = Math.max(0, e.cooldown - dt)
    e.chase = Math.max(0, e.chase - dt)
    e.think -= dt
    e.wander -= dt
    if (e.think <= 0) this.think(e, d)
    const gate = e.chase ? this.gateBetween(e, p) : undefined
    if (gate && Math.abs(gate.x - e.x) < 1.21 && Math.abs(gate.z - e.z) < 0.89) {
      e.windup = 0
      e.walk = 0
      e.yaw = angleTo(e, gate)
      if (!e.cooldown && e.hurt < 0.01) {
        e.swing = 1
        e.cooldown = 1.87
        const hp = this.state.walls[gate.id] - infectedTypes[e.skin].damage
        this.sound('hit')
        if (hp > 0) this.state.walls[gate.id] = hp
        else {
          delete this.state.walls[gate.id]
          this.note('庇护所入口被突破！', true)
          this.save()
        }
      }
      return
    }
    if (e.windup > 0) {
      e.windup = Math.max(0, e.windup - dt)
      if (!e.windup) {
        e.swing = 1
        e.cooldown = 1.34
        if (d < 1.56 && !gate && p.hurt <= 0.25 && this.world.pathClear(e, p, 0.06)) {
          const dmg = infectedTypes[e.skin].damage + this.rng.choice([-1, 0, 1, 2])
          p.hurt = 1
          this.events.push({ type: 'damage', point: where(p), value: dmg, hero: true })
          this.sound('hurt')
          this.hurtPlayer(dmg, '感染者袭击')
          if (this.rng.chance(0.25) && !p.bleed) {
            p.bleed = 29
            this.note('正在流血！用绷带止血', true, 2)
          }
        }
      }
      return
    }
    if (e.hurt > 0.21) return
    let goal = e.target
    const path = this.paths.get(e.id)
    if (path?.length) {
      if (distance(path[0], e) < 0.4) path.shift()
      if (path.length) goal = path[0]
    }
    const attack = !gate && d < 1.18 && e.chase > 0 && this.world.pathClear(p, e, 0.04)
    const walk = !attack && distance(goal, e) > 0.23 && e.swing < 0.31
    e.walk += ((walk ? 1 : 0) - e.walk) * Math.min(1, dt * 9)
    if (walk || attack) e.yaw += angleDelta(angleTo(e, attack ? p : goal) - e.yaw) * Math.min(1, dt * 9)
    if (attack && !e.cooldown) {
      e.windup = infectedTypes[e.skin].delay
      return
    }
    if (walk) {
      const speed = e.chase
        ? infectedTypes[e.skin].speed * (this.night ? 1.27 : 1) + Math.min(0.47, 0.058 * (this.day - 1))
        : 0.48
      const x = e.x,
        z = e.z
      this.move(e, Math.sin(e.yaw) * dt * speed, Math.cos(e.yaw) * dt * speed, 0.344)
      e.stride += Math.hypot(e.x - x, e.z - z) * 4.26
    }
    for (const other of [...this.nearby, p]) {
      if (other === e || !other.hp || dist2(e, other) > 0.54) continue
      const diff = distance(e, other),
        push = (0.731 - diff) * Math.min(1, dt * 15)
      if (diff < 0.001) this.move(e, 0.16, 0.02)
      else this.move(e, ((e.x - other.x) / diff) * push, ((e.z - other.z) / diff) * push, 0.344)
    }
  }
  tick(dt: number, input: Controls) {
    if (this.dead || dt <= 0) return
    if (input.x || input.z || input.swing || input.auto) this.state.started = true
    if (!this.state.started) return
    this.updateNearby()
    // Bounded substeps stop fast movement tunnelling through thin fences.
    const steps = Math.ceil(dt * 40)
    for (let i = 0; i < steps && !this.dead; i++) {
      const step = dt / steps
      this.moveHero(step, input)
      this.guide.update(this.state.dog, step, this.p, this.world, this.dogBlocked, this.moveDog)
      // End the frame at the winning instant. A later substep must not
      // kill the player before the saved ending can be shown.
      if (this.tickWorld(step)) return
      for (const e of this.nearby) this.enemy(e, step)
    }
  }
}
