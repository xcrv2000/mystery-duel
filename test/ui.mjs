import {deal,setup,investigate,nextOwnTurn} from './fixtures.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const tab = await createBrowserHarness();
const {cdp,evaluate,click,errors}=tab;
const act = name => click('[data-act="'+name+'"]');
const page = name => click('[data-page="'+name+'"]');
const body = ()=>evaluate('document.querySelector("main")?.innerText');
const snap = async name => {
  await pause(250);
  if (process.env.DUEL_SCREENSHOTS) {
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/'+name+'.png');
  }
};
async function viewport(width,height) {
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
}
async function wait(selector) {
  for(let i=0;i<150;i++){
    if(errors.length)throw Error(errors.join('\n'));
    if(await evaluate('!!document.querySelector('+JSON.stringify(selector)+')'))return;
    await pause(100);
  }
  throw Error('Missing '+selector);
}
try {
  await viewport(390,844);
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['mystery.solo.player.v1','mystery.solo.review.player.v1'])
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'界面校对',avatar:0,muted:true}));
  `});
  await cdp('Page.navigate',{url:process.env.DUEL_URL || new URL('../index.html',import.meta.url).href});
  await wait('[data-act=create-room]');
  await snap('home');
  await page('library');
  await act('library-card');
  await snap('card');
  await act('back');await act('back');
  await act('create-room');
  await click('[data-act=room-mode][data-mode="4"]');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  await act('add-bot');
  await evaluate(`(() => {
    const select=document.querySelector('[data-bot]');
    select.value="2";
    select.dispatchEvent(new Event("change",{bubbles:true}));
  })()`);
  await act('add-bot');await act('add-bot');await snap('room');
  await act('remove-bot');await act('remove-bot');
  await act('add-bot');await act('add-bot');
  await act('start-game');
  await wait('[data-act=finish-setup]');
  await snap('setup');
  await act('hand-card');await act('use-place');
  await click('.south .vr-column-label');await snap('place');
  await act('submit-target');
  const hand = ()=>evaluate('document.querySelectorAll(".vr-hand-card").length');
  const count = await hand();
  await act('menu');await act('pause');
  await act('resume');
  assert.equal(await hand(), count);
  await act('finish-setup');

  async function restore(g) {
    const json = JSON.stringify(g.save());
    const script=await cdp('Page.addScriptToEvaluateOnNewDocument',{
      source:`localStorage.setItem('mystery.solo.deal.v1',${JSON.stringify(json)})`
    });
    await cdp('Page.reload',{});
    await pause(200);
    await wait('[data-act=resume]');
    await cdp('Page.removeScriptToEvaluateOnNewDocument',script);
    await act('resume');
  }
  const duel = (p,d) => setup(deal([2,7,12,...p],[3,15,6,...d]),d.length?[[1,0,0]]:[]);
  await restore(duel([1,16,9],[]));
  const center = selector=>evaluate(`(()=>{
    const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return {x:b.left+b.width/2,y:b.top+b.height/2};
  })()`);
  const [origin,dest]=await Promise.all([center('.vr-hand-card'),center('.south .vr-column')]);
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...origin});
  for (let i=1;i<=6;i++)await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',buttons:1,
    x:origin.x+(dest.x-origin.x)*i/6,y:origin.y+(dest.y-origin.y)*i/6});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...dest});
  await snap('drag');
  assert.ok(await evaluate('!!document.querySelector("[data-act=submit-target]")'),'拖动后保留预选目标');
  await act('cancel-target');
  await pause(400);
  assert.equal(await hand(),5);
  await act('hand-card');await act('use-investigate');
  await click('.north .vr-column-label');await snap('target');
  await act('submit-target');await snap('support');
  await act('hand-card');await act('collapse-ar');await act('expand-ar');
  await act('submit-support');
  assert.equal(await hand(),7);
  await act('hand-card');
  assert.ok(await evaluate('document.querySelector("[data-act=use-investigate]").disabled'));
  assert.match(await body(),/本回合已调查/);
  await act('back');
  assert.ok(await evaluate('(()=>{const r=document.querySelector(".vr-hand-scroll");return r.scrollWidth<=r.clientWidth+1;})()'),'七张手牌紧密排布在一屏内');
  // Exercise the same rail in a constrained viewport, where readable
  // title strips require overflow, without changing the real match.
  await evaluate('document.querySelector(".vr-hand-scroll").style.maxWidth="180px";TableHandLayout.layout()');
  const railPosition = () => evaluate('document.querySelector(".vr-hand-scroll").scrollLeft');
  const railCenter = await center('.vr-hand-scroll');
  await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',...railCenter,deltaX:0,deltaY:190});
  await pause(100);
  assert.ok(await railPosition()>0,'电脑滚轮横向翻阅多张手牌');
  await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',...railCenter,deltaX:0,deltaY:300});
  await pause(100);
  assert.ok(await evaluate('(()=>{const r=document.querySelector(".vr-hand-scroll");return r.scrollLeft>=r.scrollWidth-r.clientWidth-1;})()'),'滚轮可以翻到最后一张');
  await evaluate('document.querySelector(".vr-hand-scroll").scrollLeft=0');
  const dragStart={x:railCenter.x+65,y:railCenter.y-12};
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...dragStart,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=5;i++)await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:dragStart.x-i*30,y:dragStart.y,buttons:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:dragStart.x-150,y:dragStart.y,button:'left',clickCount:1});
  assert.ok(await railPosition()>0,'鼠标水平拖动也可翻阅手牌');
  assert.equal(await evaluate('Boolean(document.querySelector(".wf-floating"))'),false);
  await evaluate('document.querySelector(".vr-hand-scroll").scrollLeft=0');
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:railCenter.x+65,y:railCenter.y}]});
  for(let i=1;i<=8;i++){
    await cdp('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:railCenter.x+65-i*28,y:railCenter.y}]});
    await pause(20);
  }
  await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await pause(150);
  assert.ok(await railPosition()>0,'手机左右滑动可翻阅全部手牌');
  assert.ok(await evaluate('(()=>{const r=document.querySelector(".vr-hand-scroll");return r.scrollLeft>=r.scrollWidth-r.clientWidth-1;})()'),'手机滑动可以翻到最后一张');
  assert.equal(await hand(),7);
  assert.equal(await evaluate('Boolean(document.querySelector(".wf-floating"))'),false);
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:false});
  await evaluate('document.querySelector(".vr-hand-scroll").style.removeProperty("max-width");TableHandLayout.layout()');
  await act('end-turn');
  await wait('[data-act=end-turn],.wf-floating[data-screen=response],.wf-page[data-screen=result]');
  await viewport(320,640);
  await restore(duel([7],[18]));
  await act('hand-card');await act('use-investigate');
  await click('.north .vr-column-label');await act('submit-target');
  await snap('order');
  await act('default-order');
  await act('menu');await page('surrender');await act('confirm-surrender');
  await snap('result');
  await wait('[data-screen=result]');
  await viewport(360,760);
  await restore(investigate(duel([3],[1])));
  await snap('continue');
  await act('continue-investigation');await act('submit-support');
  await snap('investigate');
  const victory=setup(deal([7,8,9,3,3,-1],[1,1,1]));
  for(let i=0;i<2;i++){
    investigate(victory,0,1,i);victory.submit([]);
    nextOwnTurn(victory);
  }
  await restore(victory);
  await act('hand-card');await act('use-investigate');
  await click('.north .vr-column[data-field="2"] .vr-column-label');
  await act('submit-target');await act('submit-support');
  await wait('[data-screen=result]');
  assert.match(await body(),/你赢了/);
  await snap('victory');
  // Resume at an actual response in the computer's turn.
  const defense=setup(deal([1,7,8,-6,5],[3,7,8,25]),[[0,0,0],[0,1,0]]);
  defense.submit([0]);
  investigate(defense,0,0);
  assert.equal(defense.request.kind,'move');
  await restore(defense);
  await snap('rearrange');
  await act('move-select');await act('move-to');await act('confirm-effect');
  await restore(setup(deal([1],[1],[1],[1])));
  await act('menu');await page('surrender');await act('confirm-surrender');
  await act('spectate');await snap('watch');
  await act('exit-spectator');await page('messages');
  await snap('messages');
  await act('back');await page('decks');await act('edit-deck');await act('version');
  await act('save-deck');await act('back');
  await snap('final');
  console.log('通过 · 单人入口、出题、存档、调查、佐证、排序、回合外重排、投降、结算、观战、卡组');
  assert.deepEqual(errors,[]);
} catch(error){
  console.error(await body(),errors);
  throw error;
} finally {
  await tab.close();
}
