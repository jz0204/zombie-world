import type { Run } from './state'
import type { Chapter, Reply } from './story'

export type SetName =
  'arrival' | 'receiver' | 'garage' | 'clinic' | 'barley' | 'signal' | 'ridge' | 'lantern' | 'letter' | 'dusk'
export type Shot = SetName | 'valley' | 'radio' | 'home' | 'market' | 'key' | 'reply'
export type Scene = {
  image: Shot
  place: string
  lines: readonly [string, string]
  seconds: number
  beat: number
}

export const chapters = {
  prologue: [
    {
      image: 'valley',
      place: '松溪镇',
      lines: ['松溪镇失联的第三十天，我回到了镇口。', '沉默了一路的收音机，忽然响了。'],
      seconds: 0,
      beat: 0,
    },
    {
      image: 'radio',
      place: '车载电台　·　88.6 MHz',
      lines: ['两短，一长。', '隔了几秒，又是两短一长。'],
      seconds: 5.8,
      beat: 2.95,
    },
    {
      image: 'home',
      place: '二十年前　·　家门口',
      lines: ['小时候，我放学回来总这样敲门。', '妹妹小满非得在门里也敲一遍，才肯放我进去。'],
      seconds: 7.1,
      beat: 2.45,
    },
    {
      image: 'market',
      place: '小满　·　循环广播',
      lines: ['“哥，我在咱家便利店门口给你留了部对讲机。', '还是那个绿箱子。你要是回来了，叫我一声。”'],
      seconds: 7.8,
      beat: 3.55,
    },
    {
      image: 'arrival',
      place: '松溪镇　·　旧街',
      lines: ['离家那天，我跟小满吵了一架，摔门就走了。', '走到车站才摸到，她把家门钥匙塞进了我兜里。'],
      seconds: 8.3,
      beat: 3.72,
    },
  ],
  receiver: [
    {
      image: 'receiver',
      place: '便利店　·　绿箱子',
      lines: ['“小满，听得见吗？我回来了。那天……”', '只剩沙沙声。那句对不起，我还是没说完。'],
      seconds: 8.2,
      beat: 4.72,
    },
  ],
  garage: [
    {
      image: 'garage',
      place: '汽修厂　·　周叔的工单',
      lines: ['电池旁边摆着三只碗。第三只缺了个口，是我的。', '工单背面有一行小字。“周叔，他会回来吃饭的。”'],
      seconds: 9,
      beat: 4.12,
    },
  ],
  clinic: [
    {
      image: 'clinic',
      place: '西区诊所　·　末班船',
      lines: [
        '撤离名单快翻完了，我才看见那两个点，一条长线。',
        '“随船照护，小满。” 我用手指把她的名字描了一遍。',
      ],
      seconds: 9.1,
      beat: 4.05,
    },
  ],
  barley: [
    {
      image: 'barley',
      place: '街心长椅　·　麦穗',
      lines: ['它吃完也没走，只拿鼻尖顶了顶我的手。', '“行。咱俩一起回家。”'],
      seconds: 6.9,
      beat: 3.57,
    },
  ],
  lantern: [
    {
      image: 'lantern',
      place: '明镜湖　·　归航',
      lines: ['林岚把外套递给我。“穿上，湖面上风大。”', '一声船笛。她笑了。“瞧，又有一条船认得路了。”'],
      seconds: 9.3,
      beat: 4.44,
    },
  ],
  letter: [
    {
      image: 'letter',
      place: '空投补给　·　第一封信',
      lines: [
        '箱底压着一封信。封口贴了两小截胶带，一长截。',
        '“哥，你敲第三下的时候，整个值班室的人都听见我喊了。”',
      ],
      seconds: 8.8,
      beat: 3.62,
    },
  ],
  signal: [
    {
      image: 'signal',
      place: '北岭广播站　·　通电',
      lines: ['指针动了。山下的嘶吼声也近了。', '再守一分钟。小满，别换台。'],
      seconds: 6.7,
      beat: 3.08,
    },
  ],
  ending: [
    {
      image: 'key',
      place: '北岭广播站　·　信道接通',
      lines: ['电台那头只有风声。', '我把手放上电键。该敲门了。'],
      seconds: 0,
      beat: 0,
    },
    {
      image: 'reply',
      place: '小满　·　海峡对岸',
      lines: ['听筒里也响起两短一长。然后，她笑了。', '“哥，你怎么又忘带钥匙了？”'],
      seconds: 0,
      beat: 1.6,
    },
    {
      image: 'ridge',
      place: '北岭　·　家门钥匙',
      lines: ['“没忘。我在等你给我开门。”', '“那你得再敲一遍。刚才那三下，算我先敲的。”'],
      seconds: 8.4,
      beat: 3.7,
    },
  ],
} as const satisfies Record<Chapter, readonly Scene[]>

export const replyChoices: Record<Reply, string> = {
  door: '等你开门',
  sorry: '说声对不起',
}

export function dialogue(scene: Scene, reply?: Reply): Scene['lines'] {
  if (scene.image === 'ridge' && reply === 'sorry')
    return ['“小满，那天是我不对。我一直想跟你说，对不起。”', '“哥，我听见了。下次别摔门，门轴都松了。”']
  if (scene.image === 'letter') {
    if (reply === 'door') return [scene.lines[0], '“不许用钥匙。等我回来，再给你开一次门。”']
    if (reply === 'sorry') return [scene.lines[0], '“哥，那天我也摔了门。等我回来，一起修门轴吧。”']
  }
  return scene.lines
}

// The last frame belongs to the results screen, not the archive. The
// player's most distant milestone is still available to revisit from there.
export function lastWords(run: Run) {
  if (run.won) return '最后听见的，是小满在电台那头的笑声。'
  if (run.active) return '信号还差一点。小满，别换台。'
  if (run.keeper.returned) return '天黑了。明镜湖的灯，今晚还会亮。'
  if (run.dog.mode !== 'stray') return '麦穗的鼻尖还是凉的，像我们遇见的那天。'
  if (run.player.bag.fuse) return '我记得那张名单上的最后一行。小满上了船。'
  if (run.player.bag.battery) return '下次吃饭，别再等我了。'
  if (run.player.bag.radio) return '原来那句对不起，隔着电台也这么难说。'
  return '我握紧那把钥匙，想起放学回家的路。'
}

export function isSet(image: Shot): image is SetName {
  return (
    image === 'arrival' ||
    image === 'ridge' ||
    image === 'receiver' ||
    image === 'garage' ||
    image === 'clinic' ||
    image === 'signal' ||
    image === 'barley' ||
    image === 'lantern' ||
    image === 'letter' ||
    image === 'dusk'
  )
}
