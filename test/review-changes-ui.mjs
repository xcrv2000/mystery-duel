import {createGameServer} from '../scripts/serve.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import {deal,setup,investigate} from './fixtures.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const statePath=path.resolve('test/.review-changes-'+process.pid+'.json');
const server=createGameServer({reviewStatePath:statePath});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness();
const {cdp,evaluate,click,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const count=selector=>evaluate('document.querySelectorAll('+JSON.stringify(selector)+').length');
const text=()=>evaluate('(document.querySelector(".wf-floating")||document.querySelector(".wf-page")).innerText');
async function shot(name){
  await pause(150);
  if(process.env.DUEL_SCREENSHOTS){
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/changes-'+name+'.png');
  }
}
async function restore(g,ui={page:'battle',history:[]}){
  await evaluate('DuelReview.restoreGame('+JSON.stringify({match:g?.save(),tutorial:false,elapsed:0,ui})+')');
}
const image=()=>evaluate('document.querySelector(".wf-card-art")?.dataset.blood');
try {
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['mystery.solo.player.v1','mystery.solo.review.player.v1'])
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'界面校对',avatar:0,muted:true}));
  `});
  await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/review.html'});
  for(let i=0;i<100&&!(await count('#we-tools'));i++)await pause(50);
  await act('create-room');
  assert.doesNotMatch(await text(),/选择包含|你和|进入房间后|房间准备|体验出题/);
  await click('[data-mode=comment]');await shot('prepare');
  await click('[data-mode=browse]');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  assert.doesNotMatch(await text(),/你是房主|血染 0|座次随机|补齐机器人/);
  await click('[data-page=roomdeck]');
  assert.doesNotMatch(await text(),/20张/);
  await act('back');await act('back');await act('back');
  await click('[data-page=library]');
  assert.doesNotMatch(await text(),/共38种/);
  await click('[data-act=library-mode][data-blood=true]');
  assert.equal(await count('.wf-card-row .gx-card[data-blood=true]'),38);
  await shot('library-blood');
  await act('library-card');
  assert.equal(await image(),'true');
  assert.equal(await count('.wf-card-attributes .wf-card-meta .blood'),1);
  await click('[data-act=detail-mode][data-blood=false]');
  assert.equal(await image(),'false');
  await act('back');await act('back');
  await click('[data-page=decks]');await act('edit-deck');
  await click('[data-act=version][data-id="12"]');
  assert.equal(await count('[data-ui="card-row.12"][data-in-deck=blood] .gx-card[data-blood=true]'),1);
  await click('[data-act=library-card][data-id="12"]');
  assert.equal(await image(),'true');
  await act('back');await shot('editor-blood');
  await click('[data-mode=comment]');
  await evaluate('(()=>{const r=document.querySelector("[data-ui=\\"card-row.12\\"]"),p=r.closest(".wf-content");p.scrollTop+=r.getBoundingClientRect().y-p.getBoundingClientRect().y-100})()');
  const art=await evaluate('(()=>{const r=document.querySelector("[data-ui=\\"card-row.12\\"] .gx-card").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...art});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...art});
  assert.match(await evaluate('document.getElementById("we-selected").textContent'),/卡牌列表.*假密室/);
  assert.equal(await count('.gx-card .we-text'),0);
  await click('[data-mode=browse]');

  const hand=setup(deal([1,2,3,-35,12,26],[9,10,11,7]),[[1,0,0]]);
  await restore(hand);
  assert.equal(await count('.vr-hand-card .vr-hand-status:not(:empty)'),0);
  assert.equal(await count('.vr-hand-card .gx-card[data-blood=true]'),1);
  await click('.vr-hand-card');
  assert.equal(await image(),'true');
  await click('[data-act=detail-mode][data-blood=false]');
  assert.equal(await image(),'true','对局中预览普通效果不改变血染卡面');
  await act('use-place');
  assert.match(await text(),/该牌没有误导效果/);
  assert.doesNotMatch(await text(),/选择自己的一个现场/);
  await click('.south .vr-column-label');
  await act('submit-target');
  assert.equal(await count('.south .vr-table-card .gx-card[data-blood=true]'),1);
  await click('.vr-hand-card');
  await act('use-place');
  assert.match(await text(),/未被识破时/);
  assert.doesNotMatch(await text(),/该牌没有误导效果|选择自己的一个现场/);
  await act('cancel-target');
  await click('.vr-hand-card');
  await act('use-investigate');
  assert.doesNotMatch(await text(),/调查对手的一处现场|调查.*的现场/);
  await shot('target');

  const blood=setup(deal([1,2,3,3,12,26],[9,10,11,-35],[14,15,16]),[[1,0,0]]);
  investigate(blood,0,1,0);
  assert.equal(blood.request.kind,'continue');
  await restore(blood);
  assert.equal(await count('.ar-card-meta .blood'),1);
  assert.equal(await count('.ar-investigation .gx-card[data-blood=true]'),1);
  assert.equal(await count('.vr-seat-stats'),2);
  assert.equal(await count('.vr-seat-stat'),6);
  await shot('investigation');
  await click('[data-page=grave]');
  assert.equal(await count('.wf-grave-art[data-blood=true]'),1);
  assert.equal(await count('[data-screen=grave] .wf-card-meta .blood'),1);
  await act('grave-card');
  assert.equal(await image(),'true');
  assert.doesNotMatch(await text(),/血染·/);
  await shot('grave-detail');

  const known=setup(deal([1,2,3,19],[9,10,11,7]),[[1,0,0]]);
  investigate(known,0,1,0);
  known.submit([0]);known.submit([0]);
  assert.ok(known.players[1].fields[0].mis[0].known);
  assert.equal(known.players[1].fields[0].mis[0].up,false);
  await restore(known);
  await click('.north .vr-column-label');
  assert.equal(await count('.wf-revealed'),1);
  assert.equal(await count('.wf-scene-face .gx-card'),1);
  assert.equal(await count('.wf-chain-info .wf-quality'),2);
  assert.doesNotMatch(await text(),/已知/);
  await shot('known-scene');
  await act('field-card');
  assert.match(await text(),/曾被揭露/);
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await shot('mobile-detail');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  assert.deepEqual(errors,[]);
  console.log('本轮通过 · 精简文案、布置效果、血染卡面与真实版本、图鉴切换、构筑、现场、调查、墓地、已知牌与席位数字');
} catch(error) {
  console.error(await text(),errors);
  await shot('error');
  throw error;
} finally {
  await tab.close();
  await new Promise(resolve=>server.close(resolve));
  for(const file of [statePath,statePath+'.tmp'])fs.rmSync(file,{force:true});
}
