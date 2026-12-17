import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createProductionServer} from '../server/http-server.mjs';
import {createGameServer} from '../scripts/serve.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const production=createProductionServer({basePath:'/mystery-duel'});
const reviewFile=path.join(os.tmpdir(),'duel-review-audit-'+Date.now()+'.json');
const review=createGameServer({reviewStatePath:reviewFile});
for(const s of [production,review])await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${production.address().port}/mystery-duel`;
const tabs=[];
async function browser(){const t=await createBrowserHarness();tabs.push(t);await t.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});return t;}
async function wait(t,expression){for(let i=0;i<140;i++){if(t.errors.length)throw Error(t.errors.join('\n'));if(await t.evaluate(expression))return;await pause(50);}throw Error('Timed out: '+expression+'\n'+await t.evaluate('document.body.innerText'));}
async function act(t,name){await wait(t,`(()=>{const el=document.querySelector('[data-act="${name}"]');return el && !el.disabled})()`);await t.click(`[data-act="${name}"]`);}
const screen=(t,name)=>wait(t,`Boolean(document.querySelector('.wf-page[data-screen="${name}"]'))`);
async function sign(t,name){await screen(t,'welcome');await t.input('#wf-name',name);await act(t,'save-profile');}
async function checkSignupLayout(t){
  await screen(t,'welcome');
  // Include the short Edge window from the report at normal desktop zoom.
  for(const [width,height] of [[627,244],[570,222],[844,390],[1024,600],[1280,720],[1920,1080],[320,568],[390,844]]){
    await t.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await t.evaluate(`document.querySelector('.wf-content').scrollTop=0`);
    await pause(60);
    const layout=await t.evaluate(`(()=>{
      const content=document.querySelector('.wf-content'),name=document.querySelector('#wf-name'),button=document.querySelector('[data-act=save-profile]');
      const c=content.getBoundingClientRect(),n=name.getBoundingClientRect(),b=button.getBoundingClientRect();
      const hit=el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
      return {nameVisible:n.top>=c.top&&n.bottom<=c.bottom,editable:hit(name),submitVisible:b.top>=0&&b.bottom<=innerHeight&&hit(button),footerTop:b.top,contentX:c.x+c.width/2,contentY:c.y+c.height/2,overflow:content.scrollHeight>content.clientHeight};
    })()`);
    assert.ok(layout.nameVisible&&layout.editable&&layout.submitVisible,'笔名和进入游戏按钮完整可操作：'+width+'×'+height);
    await t.cdp('Input.dispatchMouseEvent',{type:'mouseWheel',x:layout.contentX,y:layout.contentY,deltaX:0,deltaY:1000});
    await pause(80);
    const after=await t.evaluate(`(()=>{
      const content=document.querySelector('.wf-content'),button=document.querySelector('[data-act=save-profile]');
      return {top:content.scrollTop,footerTop:button.getBoundingClientRect().top,pageTop:scrollY};
    })()`);
    assert.equal(after.footerTop,layout.footerTop,'滚动表单不移动进入游戏按钮');
    assert.equal(after.pageTop,0,'游戏外层保持固定');
    if(layout.overflow)assert.ok(after.top>0,'矮窗口可用滚轮翻阅表单');
    assert.ok(await t.evaluate(`(()=>{
      const content=document.querySelector('.wf-content');
      return [...document.querySelectorAll('[data-act=avatar]')].every(button=>{
        const c=content.getBoundingClientRect(),r=button.getBoundingClientRect();
        content.scrollTop+=r.y+r.height/2-c.y-c.height/2;
        const visible=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(visible.x+visible.width/2,visible.y+visible.height/2));
      });
    })()`),'所有头像均可在表单内滚动到并点击');
  }
  await t.cdp('Emulation.setDeviceMetricsOverride',{width:627,height:244,deviceScaleFactor:1,mobile:false});
  await t.evaluate(`document.querySelector('.wf-content').scrollTop=0`);
  const point=await t.evaluate(`(()=>{const r=document.querySelector('#wf-name').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await t.cdp('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...point});
  await t.cdp('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
  await t.cdp('Input.insertText',{text:'Edge校验'});
  assert.equal(await t.evaluate(`document.querySelector('#wf-name').value`),'Edge校验','矮窗口中可直接点击并输入笔名');
  if(process.env.DUEL_SCREENSHOTS){fs.mkdirSync('test/screens',{recursive:true});await t.screenshot('test/screens/edge-welcome-short.png');}
}
try{
  const a=await browser();
  await a.cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective));if(!localStorage.getItem('mystery.solo.player.v1'))localStorage.setItem('mystery.solo.player.v1',JSON.stringify({name:'  ',muted:true}));`});
  await a.cdp('Page.navigate',{url:base+'/'});
  await checkSignupLayout(a);
  await sign(a,'房主');await screen(a,'home');
  await a.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await a.evaluate(`document.querySelectorAll('[data-act=local-room]').length`),0);
  await a.evaluate(`window.__audio=DuelMusic.current.audio;window.__track=DuelMusic.current.current.id;window.__pageMarker='same-document'`);
  await act(a,'create-room');await screen(a,'prepare');
  await a.click('[data-act=room-connection][data-mode=local]');
  await act(a,'create-prepared-room');await screen(a,'room');
  await act(a,'add-bot');assert.equal(await a.evaluate('document.querySelectorAll("[data-bot]").length'),1);
  await act(a,'back');await screen(a,'prepare');
  await a.click('[data-act=room-connection][data-mode=online]');
  await act(a,'create-prepared-room');await screen(a,'room');
  await wait(a,'Boolean(new URLSearchParams(location.search).get("room"))');
  const code=await a.evaluate('new URLSearchParams(location.search).get("room")');
  assert.equal(await a.evaluate('document.querySelector(".room-code strong").textContent'),code);
  assert.ok(await a.evaluate(`(()=>{const block=document.querySelector('.room-code'),label=block.querySelector('small').getBoundingClientRect(),code=block.querySelector('strong').getBoundingClientRect(),phone=document.querySelector('#wr-phone').getBoundingClientRect();return label.bottom<=code.top+1 && code.right<=phone.right && block.getBoundingClientRect().left>phone.left+phone.width/2 && parseFloat(getComputedStyle(block.querySelector('strong')).fontSize)>=22})()`));
  await act(a,'add-bot');await wait(a,'Boolean(document.querySelector("[data-online-bot]"))');
  await a.evaluate(`(()=>{const s=document.querySelector('[data-online-bot]');s.value='2';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await wait(a,`document.querySelector('[data-online-bot]')?.value==='2'`);
  await act(a,'remove-online-bot');await wait(a,'!document.querySelector("[data-online-bot]")');
  await act(a,'online-ready');await wait(a,'document.querySelector("[data-act=online-ready]")?.textContent.includes("取消")');
  await a.click('[data-page=roomdeck]');await a.click('[data-act=choose-deck][data-index="1"]');
  await wait(a,'document.querySelector("[data-act=online-ready]")?.textContent==="准备"');
  assert.ok(await a.evaluate(`window.__audio===DuelMusic.current.audio && window.__track===DuelMusic.current.current.id && __pageMarker==='same-document'`));
  const b=await browser();
  await b.cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.player.v1',JSON.stringify({muted:true}));`});
  await b.cdp('Page.navigate',{url:base+'/index.html?room='+code});
  await sign(b,'来客');await screen(b,'room');
  await wait(a,`document.querySelector('main').innerText.includes('来客')`);
  for(const t of [a,b])await act(t,'online-ready');
  await wait(a,'document.querySelector("[data-act=start-game]")?.disabled===false');
  await act(a,'start-game');
  for(const t of [a,b])await wait(t,'Boolean(document.querySelector(".vr-tabletop"))');
  for(const t of [a,b]){
    const owners=await t.evaluate(`(async()=>{const s=await DuelOnline.api.get('${code}');return s.view.players[0].hand.map(c=>c.owner)})()`);
    assert.ok(owners.every(owner=>owner===0));
  }
  // While the host is offline, the second seat completes setup. SSE must
  // reconnect with the new host request rather than retaining the stale view.
  await a.click('.vr-log-trigger');await wait(a,'Boolean(document.querySelector(".wf-floating[data-screen=actionlog]"))');
  assert.match(await a.evaluate('document.querySelector(".gx-log-list").textContent'),/抽取/);
  await a.cdp('Network.enable');
  await a.cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await act(b,'finish-setup');await pause(300);
  await a.cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await wait(a,'Boolean(document.querySelector(".vr-seat .vr-ready.done"))');
  assert.ok(await a.evaluate('Boolean(document.querySelector(".wf-floating[data-screen=actionlog]"))'),'联机更新不会关闭正在阅读的日志');
  await a.click('.wf-floating[data-screen=actionlog] [data-act=back]');
  await act(a,'finish-setup');
  const saved=await a.evaluate(`(async()=>{await DuelOnline.api.surrender('${code}');return true})()`);
  assert.equal(saved,true);
  for(const t of [a,b])await screen(t,'result');
  const count=await a.evaluate(`JSON.parse(localStorage.getItem('mystery.solo.player.v1')).results.length`);
  assert.equal(count,1);
  await a.cdp('Page.reload');await screen(a,'result');
  assert.equal(await a.evaluate(`JSON.parse(localStorage.getItem('mystery.solo.player.v1')).results.length`),1);
  await a.click('[data-page=home]');await a.click('[data-page=messages]');
  assert.match(await a.evaluate('document.querySelector("main").innerText'),/来客/);
  assert.deepEqual(await a.evaluate('__csp'),[]);
  // The old URL is a compatibility entry into the same room preparation UI.
  await a.cdp('Page.navigate',{url:base+'/online.html'});await screen(a,'prepare');
  // Fresh annotation entry can annotate the shared lobby and capture it safely.
  await a.cdp('Page.navigate',{url:`http://127.0.0.1:${review.address().port}/review.html`});
  await wait(a,'Boolean(window.DuelReview?.captureGame)');
  await sign(a,'批注者');await act(a,'create-room');await act(a,'create-prepared-room');await screen(a,'room');
  await wait(a,'Boolean(DuelReview.captureGame().onlineCode)');
  await a.evaluate('DuelReview.renderGame()');await screen(a,'room');
  for(const width of [320,390]){
    await a.cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    assert.ok(await a.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  }
  for(const t of tabs)assert.deepEqual(t.errors,[]);
  fs.mkdirSync('test/screens',{recursive:true});
  if(process.env.DUEL_SCREENSHOTS)await a.screenshot('test/screens/online-shared-room.png');
  console.log('联机共享界面通过：签到、房间/单人入口、机器人卡组、双人邀请/准备/出题、音乐实例连续、CSP、赛果去重、批注、小屏。');
}finally{
  for(const t of tabs)await t.close();
  for(const s of [production,review]){s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
  if(fs.existsSync(reviewFile))fs.unlinkSync(reviewFile);
}
