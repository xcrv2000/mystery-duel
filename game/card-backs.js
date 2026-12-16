// Shared by the playable game, UI study and online room validation.
globalThis.MYSTERY_CARD_BACKS = Object.freeze([
  {id: 'classic', name: '经典牌背'},
  {id: 'lattice', name: '交错纹', achievement: '打开成就页'},
  {id: 'seal', name: '封缄纹', achievement: '永远无法完成的成就'},
  {id: 'manuscript', name: '绯红手稿', image: 'visual/assets/ui/card-backs/manuscript-v01.png'},
  {id: 'watcher', name: '窥见之眼', image: 'visual/assets/ui/card-backs/watcher-v01.png'},
  {id: 'labyrinth', name: '回环迷宫', image: 'visual/assets/ui/card-backs/labyrinth-v01.png'},
].map(back => Object.freeze(back)));
