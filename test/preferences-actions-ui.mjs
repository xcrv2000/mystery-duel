import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deal,setup,investigate} from './fixtures.mjs';
import {createProductionServer} from '../server/http-server.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const server=createProductionServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness(),{cdp,evaluate,click}=tab;
const base=`http://127.0.0.1:${server.address().port}/mystery-duel/`;
async function wait(selector){for(let i=0;i<160;i++){if(tab.errors.length)throw Error(tab.errors.join('\n'));if(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`))return;await pause(50);}throw Error('Missing '+selector);}
async function viewport(width,height){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await pause(100);}
async function restore(game){
  const seed=await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.deal.v1',${JSON.stringify(JSON.stringify(game.save()))})`});
  await cdp('Page.reload');await pause(150);await wait('[data-act=resume]');
  await cdp('Page.removeScriptToEvaluateOnNewDocument',seed);await click('[data-act=resume]');await wait('.vr-tabletop');
}
async function setSize(value){await click('[data-act=menu]');await click(`[data-act=set-font-size][data-value="${value}"]`);await click('[data-act=back]');await pause(100);}
const geometry=()=>evaluate(`(()=>{
  const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
  const hit=selector=>{const e=document.querySelector(selector),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
  return {phone:rect('#wr-phone'),seats:rect('.vr-tabletop-seats'),north:rect('.north'),south:rect('.south'),hand:rect('.vr-hand-dock'),turn:rect('.vr-turn-bar'),card:rect('.vr-hand-card .gx-card'),font:parseFloat(getComputedStyle(document.querySelector('.vr-turn-status strong')).fontSize),end:hit('[data-act=end-turn]'),log:hit('.vr-log-trigger'),pageScroll:scrollY};
})()`);
try{
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.player.v1',JSON.stringify({name:'设置测试',avatar:0,muted:true}));window.__csp=[];document.addEventListener('securitypolicyviolation',event=>__csp.push(event.violatedDirective));`});
  await viewport(390,844);await cdp('Page.navigate',{url:base});await wait('.gx-home-settings');
  for(const width of [320,390,480]){
    await viewport(width,844);
    assert.ok(await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),m=r('.gx-music-home'),a=r('.gx-music-toggle'),s=r('.gx-home-settings'),p=r('.gx-home-profile');return m.left>=0&&m.right<=a.left&&a.right<=s.left&&s.right<=p.left&&p.right<=innerWidth})()`),'音乐、静音、设置、头像按顺序完整显示');
  }
  await click('.gx-home-settings');
  for(const mode of ['forest','paper','classic']){
    await click(`[data-act=set-color-mode][data-value="${mode}"]`);
    assert.equal(await evaluate(`document.querySelector('#mystery-wireframe-review').dataset.colorMode`),mode);
  }
  await click('[data-act=set-color-mode][data-value=paper]');await click('[data-act=set-font-size][data-value=xlarge]');
  await cdp('Page.reload');await pause(150);await wait('.gx-home-settings');
  assert.deepEqual(await evaluate('DuelPreferences.value'),{fontSize:'xlarge',colorMode:'paper'});
  const game=setup(deal([2,7,12,1,16,9],[3,15,6,18]));await restore(game);
  for(const [width,height] of [[320,568],[320,640],[390,844],[480,960],[844,390]]){
    await viewport(width,height);await setSize('normal');const normal=await geometry();
    for(const size of ['large','xlarge']){
      await setSize(size);const g=await geometry();
      assert.ok(g.card.width>normal.card.width && g.font>normal.font,'文字和卡牌同时放大');
      const separate=width>=600&&height<=520
        ? g.north.right<=g.south.left+.5&&g.south.right<=g.hand.left+.5&&g.hand.bottom<=g.turn.top+.5
        : g.north.bottom<=g.south.top+.5&&g.south.bottom<=g.hand.top+.5&&g.hand.bottom<=g.turn.top+.5;
      assert.ok(g.seats.bottom<=g.north.top+.5&&separate,'牌区互不遮挡：'+JSON.stringify({width,height,size,g}));
      assert.ok(g.turn.bottom<=g.phone.bottom+.5&&g.end&&g.log,'底部操作保持可点击');
      assert.equal(g.pageScroll,0);
      assert.ok(await evaluate(`(()=>{return [...document.querySelectorAll('.vr-columns')].every(columns=>[...columns.querySelectorAll('.vr-column-label')].every(label=>{const c=columns.getBoundingClientRect(),r=label.getBoundingClientRect();columns.scrollLeft+=r.x+r.width/2-c.x-c.width/2;const p=label.getBoundingClientRect();return label.contains(document.elementFromPoint(p.x+p.width/2,p.y+p.height/2));}));})()`),'每个现场的选择入口都能滑动到且不被卡牌遮挡');
      await evaluate(`(()=>{const rail=document.querySelector('.vr-hand-scroll'),card=rail.firstElementChild;rail.replaceChildren(...Array.from({length:32},()=>card.cloneNode(true)));TableHandLayout.layout();rail.scrollLeft=rail.scrollWidth;})()`);
      assert.ok(await evaluate(`(()=>{const rail=document.querySelector('.vr-hand-scroll'),last=rail.lastElementChild,r=last.getBoundingClientRect(),p=rail.getBoundingClientRect();return r.right<=p.right+1&&last.contains(document.elementFromPoint(r.x+r.width/2,r.y+35))})()`),'放大后最后一张手牌仍能滑动到并点击');
      await click('[data-act=menu]');await click('[data-act=back]');
      await click('[data-act=hand-card]');await click('[data-act=use-place]');await pause(120);
      assert.ok(await evaluate(`(()=>{const p=document.querySelector('.ar-target-cue').getBoundingClientRect(),s=document.querySelector('.vr-tabletop-seats').getBoundingClientRect(),h=document.querySelector('.vr-hand-dock').getBoundingClientRect(),t=document.querySelector('.vr-turn-bar').getBoundingClientRect();return p.top>=s.bottom-1&&(h.top<s.bottom+5?p.right<h.left&&p.bottom<=t.top:p.bottom<=h.top+1)})()`),'放大后的目标提示不遮挡头像与手牌');
      await click('[data-act=cancel-target]');
    }
  }
  await viewport(390,844);
  await click('.vr-log-trigger');await wait('.gx-log-list');
  assert.match(await evaluate('document.querySelector(".gx-log-list").textContent'),/抽取|回合/);
  await click('[data-act=back]');
  await click('[data-act=hand-card]');await click('[data-act=use-investigate]');await click('.north .vr-column-label');await click('[data-act=submit-target]');await wait('.ar-support');await pause(100);
  assert.ok(await evaluate(`(()=>{const p=document.querySelector('.ar-support').getBoundingClientRect(),h=document.querySelector('.vr-hand-dock').getBoundingClientRect();return p.bottom<=h.top+1})()`),'佐证窗不遮挡放大的手牌');

  const rescue=investigate(setup(deal([1,8,9,-13,4],[3,6,12,25]),[[1,0,0]]));
  assert.equal(rescue.request.rescue.fatal,true);await restore(rescue);await wait('.gx-rescue-warning');
  assert.match(await evaluate('document.querySelector(".gx-rescue-warning").textContent'),/你的血染牌.*立即淘汰/);
  await click('[data-act=pick]');await click('[data-act=confirm-effect]');
  assert.equal(await evaluate('!!document.querySelector(".gx-rescue-warning")'),false);

  const multi=setup(deal([1,7,12,16],[3,6,12,18],[2,9,17,22],[4,8,10,25]));multi.submit([0]);
  await restore(multi);
  assert.ok(await evaluate(`!!document.querySelector('.vr-seat.acting[aria-pressed=true]')`),'轮到他人时自动高亮并切到该玩家');
  await evaluate(`window.dispatchEvent(new CustomEvent('duel:actions',{detail:{events:[{type:'place',actor:1,field:{seat:1,index:0},cards:[]}]}}))`);
  await wait('.vr-action-flight');assert.ok(await evaluate(`document.querySelector('.vr-action-flight').classList.contains('is-hidden') && !document.querySelector('.vr-action-flight img')`),'暗牌动画只显示牌背');
  await pause(750);
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate(`window.dispatchEvent(new CustomEvent('duel:actions',{detail:{events:[{type:'attack',actor:1,cards:[{id:1,blood:false}]}]}}))`);
  assert.equal(await evaluate('!!document.querySelector(".vr-action-flight")'),false);
  assert.deepEqual(await evaluate('__csp'),[]);assert.deepEqual(tab.errors,[]);
  if(process.env.DUEL_SCREENSHOTS){fs.mkdirSync('test/screens',{recursive:true});await tab.screenshot('test/screens/preferences-actions.png');}
  console.log('设置与行动反馈通过：主页顺序、三档文字和卡牌、三种配色与保存、32张手牌可达、目标/佐证不遮挡、日志、血染救回提醒、行动者视角、暗牌动画、减少动态效果及 CSP。');
}finally{await tab.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
