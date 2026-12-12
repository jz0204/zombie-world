export const jackets = [
  { name: '枫叶红', color: 0xcd401e },
  { name: '松针绿', color: 0x61784d },
  { name: '湖水蓝', color: 0x3d7391 },
  { name: '琥珀黄', color: 0xd88d25 },
  { name: '巡湖青', color: 0x187571 },
] as const
export const lakeJacket = jackets.length - 1
export const canWear = (id: number, earned: boolean) =>
  Number.isInteger(id) && !!jackets[id] && (id !== lakeJacket || earned)
