import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deal,setup,investigate} from './fixtures.mjs';
import {createProductionServer} from '../server/http-server.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import '../game/rule-hints.js';

const server=createProductionServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness(),{cdp,evaluate,click}=tab;
const base=`http://127.0.0.1:${server.address().port}/mystery-duel/`;
async function wait(selector){for(let i=0;i<160;i++){if(tab.errors.length)throw Error(tab.errors.join('\n'));if(await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`))return;await pause(50);}throw Error('Missing '+selector+'\n'+await evaluate('document.querySelector("main").innerText'));}
async function restore(game){
  const script=await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.deal.v1',${JSON.stringify(JSON.stringify(game.save()))})`});
  await cdp('Page.reload');await pause(150);await wait('[data-act=resume]');
  await cdp('Page.removeScriptToEvaluateOnNewDocument',script);await click('[data-act=resume]');await wait('.vr-tabletop');
}
const attack=(g,id,seat)=>investigate(g,g.players[g.request.seat].hand.findIndex(card=>card.id===id),seat,0);
function blockedCenter(){
  const g=deal([1,8,9,12,16,25],[3,6,9,12,16,1,5],[3,6,9,12,16,1,5]);
  const defender=g.order[1].id;
  setup(g,[[defender,0,0]]);g.submit([0]);g.submit([0]);
  attack(g,16,defender);g.submit([0]);attack(g,12,defender);g.submit([0]);
  assert.equal(g.request.kind,'support');assert.equal(g.request.supportBlocked,true);
  return g;
}
const redeploy=()=>{
  const g=setup(deal([1,7,8,-6,5],[3,7,8,25]),[[0,0,0],[0,1,0]]);
  g.submit([0]);investigate(g,0,0);return g;
};
try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.player.v1',JSON.stringify({name:'规则修订校验',avatar:0,muted:true}));window.__csp=[];document.addEventListener('securitypolicyviolation',event=>__csp.push(event.violatedDirective));`});
  await cdp('Page.navigate',{url:base});await wait('.gx-home-settings');await click('.gx-home-settings');
  const tip=()=>evaluate(`({id:Number(document.querySelector('[data-rule-tip-id]').dataset.ruleTipId),text:document.querySelector('[data-rule-tip-id]').textContent})`);
  const first=await tip();assert.ok(DuelRuleHints.tips.some(item=>item.text===first.text));
  assert.ok(!await evaluate(`document.querySelector('.gx-settings-preview').textContent.includes('设置会保存在本机')`));
  assert.equal(await evaluate(`!!document.querySelector('.gx-settings-preview button')`),false,'字号预览不提供换一条按钮');
  await click('[data-act=set-font-size][data-value=large]');await click('[data-act=set-color-mode][data-value=paper]');
  assert.deepEqual(await tip(),first,'调整显示设置时不跳走正在阅读的规则提示');
  await click('[data-act=set-font-size][data-value=xlarge]');
  for(const [width,height] of [[320,568],[390,844],[480,960],[844,390],[1366,768]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});await pause(100);
    const measured=await evaluate(`(()=>{
      const p=document.querySelector('[data-rule-tip-id]'),original=p.textContent;
      const result=DuelRuleHints.tips.map(tip=>{
        p.textContent=tip.text;
        const range=document.createRange();range.selectNodeContents(p);
        const lines=new Set([...range.getClientRects()].map(rect=>Math.round(rect.top*10))).size;
        return {id:tip.id,lines,width:p.clientWidth,overflow:p.scrollWidth>p.clientWidth+1,font:getComputedStyle(p).fontSize};
      });
      p.textContent=original;return result;
    })()`);
    for(const tip of measured)assert.ok(tip.lines>0&&tip.lines<=2&&!tip.overflow,'特大字号完整显示两行以内：'+JSON.stringify({width,height,...tip}));
    if(process.env.DUEL_SCREENSHOTS&&width===320){fs.mkdirSync('test/screens',{recursive:true});await tab.screenshot('test/screens/settings-short-tips.png');}
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await click('[data-act=set-font-size][data-value=large]');
  assert.deepEqual(await tip(),first,'调整字号和窗口尺寸时保持同一句预览');
  const previous=await tip();await click('[data-act=back]');await click('.gx-home-settings');assert.notEqual((await tip()).id,previous.id);
  await click('[data-act=back]');

  await restore(redeploy());await wait('[data-act=finish-redeploy]');
  assert.ok(await evaluate(`!!document.querySelector('.ar-redeploy-notice')`));
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-act=continue-investigation]'))`),false);
  await click('[data-act=hand-card]');assert.ok(await evaluate(`!!document.querySelector('[data-act=use-place]') && !document.querySelector('[data-act=use-investigate]')`));
  await click('[data-act=use-place]');await click('.south [data-field="2"] .vr-column-label');await click('[data-act=submit-target]');
  await wait('[data-act=finish-redeploy]');await click('[data-act=finish-redeploy]');
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-act=finish-redeploy]'))`),false);
  assert.ok(await evaluate(`!!document.querySelector('.vr-seat.acting[aria-pressed=true]')`));
  await restore(redeploy());await click('[data-act=finish-redeploy]');
  assert.equal(await evaluate(`document.querySelectorAll('.south .vr-table-card').length`),3,'零张布置只保留三个中心');

  await restore(blockedCenter());await wait('.ar-support');await wait('.gx-support-lock');
  assert.equal(await evaluate(`document.querySelectorAll('.ar-coverage .wf-quality').length`),MYSTERY_CARDS[2].q.length,'中心和全部需求素质照常显示');
  assert.equal(await evaluate(`document.querySelector('.ar-projection-row').getAttribute('aria-disabled')`),'true');
  assert.equal(await evaluate(`document.querySelector('.ar-projection-row').dataset.supportLocked`),'true');
  for(const [width,height] of [[320,568],[390,844],[844,390],[1366,768]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
    for(const size of ['normal','large','xlarge']){
      await evaluate(`DuelPreferences.set('fontSize',${JSON.stringify(size)})`);await pause(100);
      assert.ok(await evaluate(`(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect(),p=rect('.ar-support'),s=rect('.vr-tabletop-seats'),h=rect('.vr-hand-dock'),t=rect('.vr-turn-bar'),b=rect('#wr-phone');
        return p.left>=b.left&&p.right<=b.right&&p.top>=s.bottom-1&&(h.top<s.bottom+5?p.right<h.left&&p.bottom<=t.top:p.bottom<=h.top+1);
      })()`),'封锁佐证窗不遮挡头像和手牌：'+[width,height,size].join('/'));
      await evaluate(`document.querySelector('[data-act=submit-support]').scrollIntoView({block:'nearest'})`);
      assert.ok(await evaluate(`(()=>{const b=document.querySelector('[data-act=submit-support]'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&scrollY===0})()`),'检验按钮可达且整体页面不滚动');
    }
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(100);
  if(process.env.DUEL_SCREENSHOTS){fs.mkdirSync('test/screens',{recursive:true});await tab.screenshot('test/screens/locked-support.png');}
  const count=await evaluate('document.querySelectorAll(".vr-hand-card").length');
  await click('.vr-hand-card');assert.equal(await evaluate('document.querySelectorAll(".ar-support-projection").length'),0,'锁定区域不能加入佐证');
  assert.equal(await evaluate('document.querySelector("[data-act=submit-support]").disabled'),false);
  assert.match(await evaluate('document.querySelector("[data-act=submit-support]").textContent'),/仅以调查牌检验/);
  await click('[data-act=submit-support]');
  assert.equal(await evaluate('document.querySelectorAll(".vr-hand-card").length'),count);
  assert.equal(await evaluate('Boolean(document.querySelector(".ar-support"))'),false);
  assert.deepEqual(await evaluate('__csp'),[]);assert.deepEqual(tab.errors,[]);
  console.log('规则修订界面通过：14条简短预览无刷新按钮、5种窗口下特大字号均不超过两行、调整字号保留原句、独立重新布置与零张结束、完整佐证界面和锁定区域、仅以调查牌检验、严格 CSP。');
}finally{await tab.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
