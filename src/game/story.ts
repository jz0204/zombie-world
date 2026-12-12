import type { Bag } from './items'
import type { Run } from './state'

// The three clues travel with their undroppable quest items. The inventory
// is the single source of truth, including saves from before the story update.
export const clues = [
  {
    site: 'intro',
    item: 'radio',
    place: '便利店',
    title: '对讲机背面的胶布',
    text: '哥，手台传不到海峡对岸，得借北岭的塔。去汽修厂找周叔，他有备用电池。——小满',
  },
  {
    site: 'battery',
    item: 'battery',
    place: '汽修厂',
    title: '沾着机油的工单',
    text: '北岭的电池充好了。小满去西区诊所找保险丝，说回来就一起上山。等她吃晚饭。——老周',
  },
  {
    site: 'fuse',
    item: 'fuse',
    place: '西区诊所',
    title: '末班船的撤离名单',
    text: '保险丝压在一张名单上。最后一行写着「随船照护，小满」。名字旁边画了两个点，一条长线。',
  },
] as const

export type Reply = 'door' | 'sorry'
export const isReply = (value: unknown): value is Reply => value === 'door' || value === 'sorry'
export const clueFilms = { radio: 'receiver', battery: 'garage', fuse: 'clinic' } as const
export type Interlude = (typeof clueFilms)[keyof typeof clueFilms] | 'signal' | 'barley' | 'lantern' | 'letter'
export type Chapter = 'prologue' | Interlude | 'ending'

// Derive the archive directly from durable achievements. This also gives
// earlier saves their missing scenes without interrupting a resumed game.
export function unlocked(run: Run): Chapter[] {
  const films: Chapter[] = ['prologue']
  for (const { item } of foundClues(run.player.bag)) films.push(clueFilms[item])
  if (run.dog.mode !== 'stray') films.push('barley')
  if (run.keeper.returned) films.push('lantern')
  if (run.active || run.won) films.push('signal')
  if (run.won) films.push('ending')
  if (deliveries(run)[0]?.collected) films.push('letter')
  return films
}

export const foundClues = (bag: Bag) => clues.filter(({ item }) => bag[item])
export const summary = ({ won, active, player: { bag } }: Run) => {
  if (won) return '海峡那头传来了熟悉的暗号。小满和诊所的人都到了对岸，救援队每天早上八点会送来补给。'
  if (active) return '电台亮了。再撑一会儿，等信号稳定下来，就能让海峡对岸听见我了。'
  if (!bag.radio) return '妹妹小满在广播里说，她把一部对讲机放在了便利店门口。那是我们家以前开的店。'
  if (!bag.battery) return '我喊了半天，只有沙沙声。要把信号送到对岸，我得去汽修厂找一块能用的蓄电池。'
  if (!bag.fuse) return '周叔把电池留在了工具箱里。还差一根保险丝，工单上提到了西区诊所。'
  return '小满的名字在末班船的名单上。北岭的塔还立着，我要让她听见我们小时候的敲门声。'
}

const letters = [
  '哥，你敲第三下的时候，整个值班室的人都听见我喊了。——小满',
  '周叔也坐上了那班船。他说那天炖的汤还在炉子上，怪可惜的。——小满',
  '今天修好一盏小台灯。晚上朝镇子那边闪了三下，你猜是哪三下？——小满',
  '把药放在最上面了。别像小时候那样，受了伤就把袖子往下拽。——小满',
  '这边的孩子也学会咱家的暗号了。现在谁来敲门，我都分不清。——小满',
  '等店再开起来，我想把门铃拆了。听你敲门就好。——小满',
]

const answers: Record<Reply, string> = {
  door: '哥，等我回来，你可得站在门外等着。不许用钥匙，我想再给你开一次门。——小满',
  sorry: '哥，那天我也摔了门。咱俩扯平了。等我回来，陪我把门轴修好吧。——小满',
}

export const mailCount = letters.length

// Drops are never removed or reordered. Tie each letter to its original
// crate, so even an older unopened delivery keeps the same message.
export function deliveries(run: Run) {
  if (!run.won) return []
  return run.extra
    .filter((s) => s.id.startsWith('supply'))
    .slice(0, letters.length)
    .map(({ id }, i) => ({
      site: id,
      number: i + 1,
      title: '随箱来信 · 第 ' + (i + 1) + ' 封',
      text: i === 0 && run.reply ? answers[run.reply] : letters[i],
      collected: Object.hasOwn(run.stocks, id),
    }))
}

export const knock = ['short', 'short', 'long'] as const
export type Pulse = (typeof knock)[number]
export function sendPulse(count: number, pulse: Pulse) {
  if (count === knock.length) return count
  return knock[count] === pulse ? count + 1 : 0
}
