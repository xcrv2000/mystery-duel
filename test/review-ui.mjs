import {createGameServer} from '../scripts/serve.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import {deal,setup} from './fixtures.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const statePath=path.resolve('test/.review-'+process.pid+'.json');
const server=createGameServer({reviewStatePath:statePath});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const tab=await createBrowserHarness();
const {cdp,evaluate,click,input,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const mode=name=>click('[data-mode="'+name+'"]');
const count=selector=>evaluate('document.querySelectorAll('+JSON.stringify(selector)+').length');
const capture=()=>evaluate('DuelReview.captureGame()');
const comments=()=>JSON.parse(fs.readFileSync(statePath,'utf8')).comments;
const save=async text=>{
  await input('#we-comment-input',text);
  await click('[data-edit-action=comment]');
  await pause(450);
  assert.match(await evaluate('document.getElementById("we-save-status").textContent'),/已保存到项目/);
};
const snap=async name=>{
  if(process.env.DUEL_SCREENSHOTS){
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/review-'+name+'.png');
  }
};
async function wait(selector){
  for(let i=0;i<100;i++){
    if(errors.length)throw Error(errors.join('\n'));
    if(await count(selector))return;
    await pause(50);
  }
  throw Error('Missing '+selector);
}
async function restore(snapshot){
  await evaluate('DuelReview.restoreGame('+JSON.stringify(snapshot)+')');
}
async function reload(){
  await evaluate('document.getElementById("we-tools").remove()');
  await cdp('Page.reload');
  await wait('#we-tools');
}
try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['mystery.solo.player.v1','mystery.solo.review.player.v1'])
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'界面校对',avatar:0,muted:true}));
  `});
  await cdp('Page.navigate',{url:base+'/review.html'});
  await wait('#we-tools');
  assert.equal(await evaluate('document.getElementById("we-editor-panel").hidden'),true);
  await mode('comment');
  await click('[data-act=create-room] .we-text');
  assert.equal((await capture()).ui.page,'home');
  await save('教程入口再突出一点');
  const homeComment=comments()[0];
  assert.equal(homeComment.page,'solo/home');
  assert.ok(homeComment.anchor && homeComment.snapshot.ui.page==='home');
  await snap('desktop');
  await click('[data-comment-action=edit]');
  await input('#we-comment-input','教程入口与单人对战区分层级');
  await click('[data-edit-action=comment]');
  await pause(450);
  assert.equal(comments()[0].body,'教程入口与单人对战区分层级');
  await click('[data-comment-action=delete]');
  await click('[data-edit-action=undo-delete]');
  await pause(450);
  assert.equal(comments().length,1);

  await mode('edit');
  await evaluate(`(()=>{
    const span=document.querySelector('[data-act=create-room] .we-text');
    span.textContent='教程入口';
    span.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await pause(450);
  await reload();
  assert.match(await evaluate('document.querySelector("[data-act=create-room]").textContent'),/教程入口/);
  await mode('edit');
  await click('[data-edit-action=reset]');
  assert.match(await evaluate('document.querySelector("[data-act=create-room]").textContent'),/创建房间/);
  await mode('browse');
  await act('create-room');
  await click('[data-act=room-mode][data-mode=tutorial]');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  await act('lesson-next');
  await act('lesson-next');
  await act('lesson-next');
  await act('hand-card');await act('use-place');
  await click('.south .vr-column-label');await act('submit-target');
  await act('finish-setup');
  await act('to-final');
  await mode('comment');
  const before=await capture();
  await click('.vr-hand-card [data-we-media]');
  assert.equal((await capture()).ui.page,before.ui.page);
  assert.deepEqual((await capture()).match.history,before.match.history);
  await save('终局手牌增加对比');
  const battleComment=comments()[1];
  assert.match(battleComment.page,/tutorial\/battle\/play/);
  assert.ok(battleComment.anchor.endsWith('/image'));
  await click('[data-comment-action=reanchor][data-id="'+battleComment.id+'"]');
  await click('[data-act=menu]');
  await pause(450);
  assert.equal(comments()[1].anchorLabel,'设置');
  await snap('tutorial');
  await mode('browse');
  await act('hand-card');await act('use-investigate');
  await click('.north .vr-column-label');
  await mode('comment');
  await click('[data-act=submit-target]');
  await save('确认调查前说明一次调查的限制');
  const targetComment=comments()[2];
  await reload();
  assert.equal((await capture()).ui.page,'target');
  assert.equal((await capture()).selectedKey,targetComment.snapshot.selectedKey);

  await mode('comment');
  await click('#we-show-all');
  await click('[data-comment-action=locate][data-id="'+homeComment.id+'"]');
  assert.equal((await capture()).ui.page,'home');
  assert.equal(await count('.we-anchor-selected'),1);
  await click('[data-comment-action=locate][data-id="'+battleComment.id+'"]');
  assert.equal((await capture()).ui.page,'battle');
  assert.equal(await evaluate('document.querySelector(".we-anchor-selected")?.getAttribute("aria-label")'),'设置');
  await snap('restored');
  await mode('browse');
  await click('.vr-hand-card:nth-child(3)');
  await act('use-investigate');
  await click('.north .vr-column[data-field="1"] .vr-column-label');
  await act('submit-target');
  await act('continue-investigation');await act('continue-investigation');
  await mode('comment');
  await click('.ar-support .ar-coverage .we-text');
  await save('检验中心时突出缺少的素质');
  const supportComment=comments()[3];
  assert.match(supportComment.page,/tutorial\/battle\/support/);
  await snap('support');
  await mode('browse');
  await click('.vr-hand-card:nth-child(2)');
  await click('.vr-hand-card:nth-child(3)');
  await act('submit-support');
  assert.equal((await capture()).ui.page,'result');
  await mode('comment');
  await click('[data-comment-action=locate][data-id="'+supportComment.id+'"]');
  assert.equal((await capture()).match.history.length,supportComment.snapshot.match.history.length);
  assert.equal(await count('.ar-support'),1);

  const ordinary=setup(deal([1,2,3,4],[5,6,7,8]));
  await restore({match:ordinary.save(),tutorial:false,elapsed:700,ui:{page:'battle',history:[]}});
  const frozen=(await capture()).elapsed;
  await pause(500);
  assert.equal((await capture()).elapsed,frozen);
  await mode('browse');
  await pause(450);
  assert.ok((await capture()).elapsed>=frozen+300);
  ordinary.submit([0]);
  await restore({match:ordinary.save(),tutorial:false,elapsed:0,ui:{page:'battle',history:[]}});
  await mode('comment');
  const botHistory=(await capture()).match.history.length;
  await pause(1400);
  assert.equal((await capture()).match.history.length,botHistory);

  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await pause(150);await snap('mobile');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  assert.equal(await evaluate('localStorage.getItem("mystery.solo.deal.v1")'),null);
  const denied=await fetch(base+'/api/review-state',{method:'POST',headers:{Origin:'http://example.com'},body:'{}'});
  assert.equal(denied.status,403);
  assert.equal((await fetch(base+'/game/review-notes.json')).status,404);
  await cdp('Page.navigate',{url:base+'/'});
  await wait('[data-act=create-room]');
  assert.equal(await count('#we-tools'),0);
  assert.deepEqual(errors,[]);
  console.log('批注通过 · 实际游戏、元素与卡面、预览修改、项目保存、删除撤销、跨页定位、刷新恢复、暂停计时与电脑、独立存档、小屏');
} catch(error) {
  console.error(await evaluate('({text:document.querySelector("main")?.innerText,context:window.DuelReview?.context,ui:window.DuelReview?.captureGame?.().ui,mode:document.getElementById("mystery-wireframe-review")?.dataset.editorMode})'),errors);
  await snap('error');
  throw error;
} finally {
  await tab.close();
  await new Promise(resolve=>server.close(resolve));
  for(const file of [statePath,statePath+'.tmp'])fs.rmSync(file,{force:true});
}
