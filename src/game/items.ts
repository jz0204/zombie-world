export const items = {
  axe: { icon: 1, name: '消防斧', weight: 1.5, desc: '近战装备。耐久耗尽后改为徒手攻击，可在制作栏修理。' },
  bandage: { icon: 2, name: '绷带', weight: 0.1, desc: '止血，恢复 28 点生命。' },
  water: { icon: 3, name: '饮用水', weight: 0.5, desc: '恢复 45 点水分。在水井旁可以补充。' },
  can: { icon: 4, name: '食物罐头', weight: 0.4, desc: '恢复 40 点饱食度与 5 点生命。' },
  light: { icon: 5, name: '手电筒', weight: 0.3, desc: '开关手电筒，照亮前路。灯光也会引起感染者的注意。' },
  wood: { icon: 6, name: '木材', weight: 0.5, desc: '可从木料堆获得。用于搭建营火。' },
  cloth: { icon: 7, name: '碎布', weight: 0.1, desc: '用来制作绷带、生火或扩充背包。' },
  metal: { icon: 8, name: '零件', weight: 0.25, desc: '废车里常有零件，用于维护装备或扩充背包。' },
  kit: { icon: 9, name: '急救包', weight: 0.6, desc: '处理重伤，止血并恢复 75 点生命。' },
  fire: { icon: 10, name: '营火套件', weight: 1.2, desc: '在脚边的室外空地搭建永久营地。可以在这里休息。' },
  pack: { icon: 11, name: '旅行背包', weight: 0, desc: '更宽敞的背包，负重上限永久提升至 30 kg。' },
  battery: { icon: 12, name: '蓄电池', weight: 0, desc: '广播站备用电源。任务物品，不占负重。' },
  fuse: { icon: 13, name: '保险丝', weight: 0, desc: '广播站电路组件。任务物品，不占负重。' },
  radio: { icon: 14, name: '对讲机', weight: 0, desc: '还能听见一些杂音。任务物品，不占负重。' },
  repair: { icon: 15, name: '修理消防斧', weight: 0, desc: '恢复消防斧的全部耐久。' },
} as const
export type Item = keyof typeof items
export type Bag = Partial<Record<Item, number>>
export const slots: Item[] = ['axe', 'bandage', 'water', 'can', 'light']
export const recipes: { item: Item; cost: Bag }[] = [
  { item: 'fire', cost: { wood: 3, cloth: 1 } },
  { item: 'bandage', cost: { cloth: 2 } },
  { item: 'repair', cost: { metal: 2, wood: 1 } },
  { item: 'kit', cost: { bandage: 2, cloth: 1 } },
  { item: 'pack', cost: { cloth: 6, metal: 3 } },
]
export const canDrop = (id: Item) => items[id].weight > 0 && id !== 'axe' && id !== 'light'
export const count = (bag: Bag, id: Item) => bag[id] || 0
export const allItems = Object.keys(items) as Item[]
export const contents = (bag: Bag) => allItems.filter((id) => count(bag, id) > 0)
export const kg = (bag: Bag) => contents(bag).reduce((w, id) => w + items[id].weight * count(bag, id), 0)
export function change(bag: Bag, id: Item, value: number) {
  const v = count(bag, id) + value
  if (v > 0) bag[id] = v
  else delete bag[id]
}
