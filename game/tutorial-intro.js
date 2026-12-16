// Tutorial copy is separate from layout. Every passage also has a stable
// data-ui anchor in the review entry, so it can be edited on the page.
globalThis.MYSTERY_TUTORIAL_INTRO = {
  letter: {
    title:'202X年，12月',
    greeting:'',
    paragraphs:[
      '一位远方的推理小说家对你发起了决斗。赌上你们二人的职业生涯，互相给对方设下谜题，决出谁才是这个时代最强的推理小说家。',
      '他的文字精巧、详实，如同他亲自出现在笔下的现场，指挥着角色们犯下一件件耸人听闻，又或是莫名其妙的案子。如果没有写小说，他或许是本时代最强的犯罪师。',
      '',
      '好巧，你也是。',
    ],
    signature:'',
  },
  // All labels share one tour page. Markers and small windows are absolute
  // overlays, so editing copy cannot change the table's layout.
  points:[
    {id:'players',selector:'.vr-tabletop-seats',title:'对手',text:'现场、手牌、牌库'},
    {id:'opponent',selector:'.vr-arena.north .vr-columns',title:'对手现场',text:'对手为你准备的迷题'},
    {id:'own',selector:'.vr-arena.south .vr-columns',title:'你的现场',text:'你为对手准备的迷题'},
    {id:'deck',selector:'.vr-arena.south .vr-zone-title > small',title:'牌库',text:'你剩余的全部创作灵感'},
    {id:'hand',selector:'.vr-hand-scroll',title:'手牌',text:'点击或拖拽以行动'},
    {id:'grave',selector:'.vr-grave-face',title:'墓地',text:'查看已弃置的牌'},
    {id:'turn',selector:'.vr-turn-status',title:'回合信息',text:'当前阶段与计时'},
  ],
};
