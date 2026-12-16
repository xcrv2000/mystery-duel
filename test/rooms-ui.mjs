import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tab=await createBrowserHarness();
const {cdp,evaluate,click,input,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const count=selector=>evaluate('document.querySelectorAll('+JSON.stringify(selector)+').length');
const text=()=>evaluate('document.querySelector("main").innerText');
async function snap(name) {
  await pause(100);
  if(process.env.DUEL_SCREENSHOTS){
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/rooms-'+name+'.png');
  }
}
try {
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['mystery.solo.player.v1','mystery.solo.review.player.v1'])
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'界面校对',avatar:0,muted:true}));
  `});
  await cdp('Page.navigate',{url:process.env.DUEL_URL||new URL('../index.html',import.meta.url).href});
  for(let i=0;i<100&&!(await count('[data-act=create-room]'));i++)await pause(50);
  assert.match(await text(),/创建房间/);
  assert.match(await text(),/加入房间/);
  assert.equal(await count('[data-act=tutorial]'),0);
  await snap('home');
  await act('create-room');await snap('prepare');
  for (const size of [2,3,4]) {
    await click('[data-act=room-mode][data-mode="'+size+'"]');
    if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
    assert.equal(await count('.room-open-slot'),size-1);
    assert.ok(await evaluate('document.querySelector("[data-act=start-game]").disabled'));
    await act('add-bot');
    assert.equal(await count('[data-bot]'),1);
    await act('remove-bot');
    assert.equal(await count('[data-bot]'),0);
    for(let n=0;n<size-1;n++)await act('add-bot');
    assert.equal(await count('[data-bot]'),size-1);
    assert.equal(await count('.room-open-slot'),0);
    assert.ok(!(await evaluate('document.querySelector("[data-act=start-game]").disabled')));
    if(size===2){
      await click('[data-page=roomdeck]');await snap('decks');
      await click('[data-act=preview-deck][data-index="2"]');await snap('preview');
      const deck=await text();
      assert.match(deck,/血染/);
      assert.equal(await count('.deck-preview-card'),10);
      assert.equal(await evaluate('[...document.querySelectorAll(".deck-preview-card>b")].reduce((n,el)=>n+Number(el.textContent.slice(1)),0)'),20);
      await click('[data-act=preview-card][data-blood=true]');
      assert.equal(await count('[data-act=use-place],[data-act=use-investigate]'),0);
      assert.equal(await count('.wf-card-attributes .wf-badge.blood'),1);
      await act('back');await act('back');
      assert.equal(await evaluate('document.querySelectorAll("[data-act=choose-deck]")[0].textContent'),'已选');
      await act('back');
    }
    if(size===4)await snap('four');
    await act('back');
  }
  await act('back');await act('join-room');await act('submit-join');
  assert.match(await text(),/请输入房间号/);
  await input('#wf-room-code','ABCD');
  await act('submit-join');
  await pause(300);
  assert.match(await text(),/联机服务尚未接入|房间不存在或已结束/);
  assert.equal(await evaluate('document.getElementById("wf-room-code").value'),'ABCD');
  await snap('join');
  await act('back');
  await click('[data-page=decks]');await act('edit-deck');
  assert.ok(await evaluate('document.querySelector(".wf-back-chevron").getBoundingClientRect().width>=24'));
  await act('toggle-back-picker');await snap('arrow');
  assert.equal(await evaluate('document.querySelector(".wf-back-trigger").getAttribute("aria-expanded")'),'true');
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
  await snap('arrow-small');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  assert.deepEqual(errors,[]);
  console.log('房间通过 · 2至4人准备、机器人席位、卡组只读预览与详情、加入入口、放大牌背箭头、小屏');
} catch(error) {
  console.error(await text(),errors);
  throw error;
} finally {await tab.close();}
