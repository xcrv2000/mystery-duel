/* The annotation entry runs the same game, with its own saved progress. */
(async () => {
  'use strict';
  const labels = {
    home:'首页',prepare:'房间准备',room:'对战房间',joinroom:'加入房间',roomdeck:'选择卡组',deckpreview:'查看卡组',setup:'出题',battle:'牌桌',target:'选择目标',
    effectmove:'重排误导',card:'卡牌详情',scene:'现场详情',grave:'墓地',
    profile:'玩家资料',welcome:'登记笔名',updates:'版本更新',decks:'卡组',editor:'编辑卡组',library:'图鉴',
    cardbacks:'牌背',achievements:'成就',messages:'赛果消息',rules:'游戏规则',
    menu:'设置',result:'结算',hints:'破局提示',response:'效果响应',
    lessonletter:'背景故事',lessontour:'界面说明',lessonflow:'对局流程',
  };
  const kinds = {setup:'出题',refill:'补牌完成',continue:'识破误导',support:'佐证中心',play:'自由行动',pick:'选择效果',order:'效果排序',confirm:'确认效果',move:'重排误导'};
  const empty = () => ({version:1,revision:5,updatedAt:0,text:{},layout:{},comments:[],widgetState:null});
  const storageKey = 'mystery.solo.review.notes.v1';
  const previewKey = 'mystery.solo.review.preview.v1';
  let preview;
  try {preview=JSON.parse(sessionStorage.getItem(previewKey));}catch{}
  let state = empty();
  let connected = false;
  try {
    const response = await fetch('api/review-state');
    if (!response.ok) throw Error('无法连接批注服务');
    state = {...state, ...await response.json()};
    connected = true;
  } catch {
    document.querySelector('.review-intro').textContent = '批注暂存于浏览器，可用「导出批注」保存。运行项目的本机服务后，即可自动保存到项目。';
  }
  try {
    const local = JSON.parse(localStorage.getItem(storageKey));
    if (local?.revision === 5 && local.updatedAt > state.updatedAt) state = local;
  } catch {}
  const live = window.DuelReview = {
    offline: !connected,
    storagePrefix:'mystery.solo.review',
    page() {
      const c = live.context || {screen:'home'};
      return [c.tutorial?'tutorial':'solo',c.screen,c.kind||'',c.action||''].filter(Boolean).join('/');
    },
    pageLabel:() => document.getElementById('review-current').textContent,
    capture:() => live.captureGame?.(),
    restore:snapshot => live.restoreGame?.(snapshot),
    reset:() => live.renderGame?.(),
  };
  window.__wireframeLiveGame = live;
  window.__wireframeWorkspace = state;
  window.__wireframeApi = 'api/review-state';
  window.__wireframeStorageKey = storageKey;
  window.__wireframeBrowseHint = '当前为可操作的游戏。切换批注或修改模式会暂停计时和电脑行动。';
  window.addEventListener('duel:render', () => {
    const c = live.context;
    if (!c) return;
    const name = [c.tutorial?'单人教程':'单人版',labels[c.screen]||c.screen,kinds[c.kind]].filter(Boolean).join(' · ');
    document.getElementById('review-title').textContent = name;
    document.getElementById('review-current').textContent = name;
    if(live.captureGame)try{sessionStorage.setItem(previewKey,JSON.stringify(live.captureGame()));}catch{}
  });
  document.getElementById('review-width').addEventListener('change', event => {
    document.getElementById('wr-phone').style.setProperty('--review-width',event.target.value+'px');
  });
  document.getElementById('review-export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'game-review.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  document.getElementById('review-reload').addEventListener('click', () => location.reload());
  function script(src) {
    return new Promise((resolve,reject) => {
      const node = document.createElement('script');
      node.src = src;
      node.onload = resolve;
      node.onerror = () => reject(Error('无法加载 '+src));
      document.body.append(node);
    });
  }
  await script('game/app.js');
  if(preview && (location.hash!=='#tutorial' || preview.tutorial)) {
    try {live.restoreGame(preview);}catch {sessionStorage.removeItem(previewKey);}
  }
  await script('visual/wireframes/workspace-editor-v05.js');
})();
