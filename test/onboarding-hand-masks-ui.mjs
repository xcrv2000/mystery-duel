import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const statePath=path.resolve('test/.intro-'+process.pid+'.json');
const game=createGameServer({reviewStatePath:statePath});
const prototype=createWireframeServer({statePath:statePath+'.prototype'});
for(const server of [game,prototype]) await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+game.address().port;
const demo='http://127.0.0.1:'+prototype.address().port;
const tab=await createBrowserHarness(),{cdp,evaluate,click,input,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const viewport=async(width,height=844)=>{
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await pause(80);
};
async function wait(selector){
  for(let i=0;i<100;i++){
    if(await evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))'))return;
    await pause(40);
  }
  throw Error('Missing '+selector);
}
async function shot(name){
  if(process.env.DUEL_SCREENSHOTS){
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/new-'+name+'.png');
  }
}
const geometry=()=>evaluate(`['.vr-tabletop-seats','.vr-arena.north','.vr-arena.south','.vr-hand-dock','.vr-turn-bar'].map(s=>{const e=document.querySelector('.lesson-tour-board '+s),r=e.getBoundingClientRect(),p=document.querySelector('.lesson-tour-stage').getBoundingClientRect();return [r.x-p.x,r.y-p.y,r.width,r.height]})`);
async function checkHand(count){
  await evaluate(`(()=>{
    const rail=document.querySelector('.vr-hand-scroll'),card=rail.querySelector('.vr-hand-card').cloneNode(true);
    rail.replaceChildren(...Array.from({length:${count}},(_,i)=>{const e=card.cloneNode(true);e.dataset.handKey='sample-'+i;return e}));
    TableHandLayout.layout();
    window.scrollTo(0,window.scrollY+document.getElementById('wr-phone').getBoundingClientRect().top);
  })()`);
  await pause(70);
  const result=await evaluate(`(()=>{
    const rail=document.querySelector('.vr-hand-scroll'),cards=[...rail.children],css=getComputedStyle(rail);
    const available=rail.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
    const width=cards[0].offsetWidth,minimum=Math.ceil(width*.203)+4;
    return {available,width,minimum,step:parseFloat(css.getPropertyValue('--hand-step')),
      scrolling:rail.scrollWidth>rail.clientWidth+1,
      expectedScroll:width+minimum*(cards.length-1)>available+1,
      readable:cards.slice(0,-1).every((e,i)=>cards[i+1].getBoundingClientRect().x-e.getBoundingClientRect().x>=minimum-.1),
      laterOnTop:cards.every((e,i)=>i===0||Number(getComputedStyle(e).zIndex)>Number(getComputedStyle(cards[i-1]).zIndex)),
      hit:cards.filter(e=>{const r=e.getBoundingClientRect(),s=rail.getBoundingClientRect();return r.x>=s.x&&r.x+12<s.right}).every(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+10,r.y+35))}),
      tip:getComputedStyle(document.querySelector('.vr-hand-scroll-tip')).display!=='none'};
  })()`);
  assert.equal(result.scrolling,result.expectedScroll,'先保留卡名，再滚动 '+JSON.stringify({count,...result}));
  assert.ok(result.readable&&result.laterOnTop&&result.hit,'右牌叠在左牌上，卡名可点击 '+JSON.stringify({count,...result}));
  assert.equal(result.tip,result.scrolling);
  return result;
}
try{
  await viewport(390);
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.review.player.v1',JSON.stringify({name:'教程界面校验',avatar:0,muted:true}))`});
  await cdp('Page.navigate',{url:base+'/review.html#tutorial'});
  await wait('#we-tools');
  await wait('[data-screen=lessonletter]');
  assert.match(await evaluate('document.querySelector(".lesson-letter").innerText'),/202X年，12月/);
  assert.match(await evaluate('document.querySelector(".lesson-letter").innerText'),/好巧，你也是。/);
  assert.equal(await evaluate('document.querySelectorAll(".lesson-salutation,.lesson-signature").length'),0);
  const history=await evaluate('DuelReview.captureGame().match.history');
  await shot('letter-390');
  assert.match(await evaluate('document.querySelector(".wf-top").textContent'),/01 \/ 06/);
  await act('lesson-next');await wait('[data-screen=lessonflow]');
  assert.match(await evaluate('document.querySelector(".wf-top").textContent'),/02 \/ 06/);
  assert.match(await evaluate('document.querySelector(".lesson-win").innerText'),/所有中心诡计都被侦破/);
  assert.equal(await evaluate('document.querySelectorAll("[data-page=home]").length'),0,'流程说明没有退出');
  await shot('flow-390');
  await act('lesson-next');await wait('[data-screen=lessontour]');await pause(100);
  let board=await geometry();
  assert.deepEqual(await evaluate('DuelReview.captureGame().match.history'),history,'介绍不消耗操作');
  assert.equal(await evaluate('document.querySelectorAll(".lesson-callout").length'),7,'同时显示七个简短标注');
  assert.match(await evaluate(`document.querySelector('[data-point="deck"]').textContent`),/牌库.*你剩余的全部创作灵感/);
  assert.equal(await evaluate('document.querySelectorAll("[data-page=home]").length'),0,'界面说明没有退出');
  assert.match(await evaluate('document.querySelector(".lesson-tour-turn").textContent'),/03 \/ 06/);
  for(const width of [390,320]){
    await viewport(width,width===320?640:844);
    assert.ok(await evaluate(`[...document.querySelectorAll('.lesson-callout')].every(e=>{const r=e.getBoundingClientRect(),p=document.querySelector('.lesson-tour-stage').getBoundingClientRect();return r.width<150&&r.height<=49&&r.left>=p.left&&r.right<=p.right&&r.top>=p.top&&r.bottom<=p.bottom})`),'小标注窗完整显示');
    assert.equal(await evaluate('document.querySelectorAll(".lesson-tour-marker").length'),7);
    assert.ok(await evaluate(`(()=>{const boxes=[...document.querySelectorAll('.lesson-callout')].map(e=>e.getBoundingClientRect());return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))})()`),'标注窗互不重叠');
    assert.ok(await evaluate(`(()=>{const path=document.querySelector('[data-point-line="deck"]');return path.getTotalLength()>10})()`),'牌库标注有可见连线');
    assert.ok(await evaluate(`[...document.querySelectorAll('.lesson-tour-lines path')].every(p=>p.getAttribute('d')?.startsWith('M'))`));
    assert.ok(await evaluate(`(()=>{const r=document.querySelector('.lesson-tour-turn [data-act=lesson-next]').getBoundingClientRect(),t=document.querySelector('.lesson-tour-board .vr-turn-bar').getBoundingClientRect();return r.y>=t.y&&r.bottom<=t.bottom+1&&r.right>=t.right-20})()`),'下一步位于回合结束位置');
    await shot('tour-'+width);
  }
  await viewport(390);board=await geometry();
  const boxesBefore=await evaluate('[...document.querySelectorAll(".lesson-callout")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])');
  await click('[data-mode=edit]');
  const custom='手牌说明可以在这里直接改动。'.repeat(60);
  await evaluate(`(()=>{const e=document.querySelector('[data-ui="lesson.tour.hand.text"] .we-text');e.textContent=${JSON.stringify(custom)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await pause(450);
  assert.deepEqual(await geometry(),board,'长说明不挤压牌桌');
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".lesson-callout")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])'),boxesBefore,'长说明保留小窗尺寸');
  assert.ok(await evaluate(`(()=>{const e=document.querySelector('[data-point="hand"] .lesson-callout-copy');return e.scrollHeight>e.clientHeight})()`));
  await shot('tour-edited-390');
  await click('[data-mode=browse]');
  await cdp('Page.reload');await wait('#we-tools');await wait('[data-point=hand]');
  assert.equal(await evaluate(`document.querySelector('[data-ui="lesson.tour.hand.text"]').textContent`),custom,'批注入口保存文字');
  await click('[data-mode=edit]');await click('[data-edit-action=reset]');await click('[data-mode=browse]');
  await act('lesson-next');await wait('[data-act=finish-setup]');
  assert.match(await evaluate('document.querySelector(".lesson-guide").textContent'),/04 \/ 06/);
  for(const width of [320,390,480]){
    await viewport(width,width===320?640:844);
    for(const n of [1,4,5,8,12,16,32,60]) await checkHand(n);
    await checkHand(12);await shot('hand-12-'+width);
    await checkHand(32);await shot('hand-scroll-'+width);
    // The final card stays reachable at the far end of an overflowing hand.
    assert.ok(await evaluate('(()=>{const rail=document.querySelector(".vr-hand-scroll");rail.scrollLeft=rail.scrollWidth;const e=rail.lastElementChild,r=e.getBoundingClientRect();return r.right<=rail.getBoundingClientRect().right+1&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+35))})()'));
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  }
  await viewport(390);
  const maskCheck=await evaluate(`MYSTERY_CARDS.map(c=>({id:c.id,
    normal:TableStyle.face(c.id,'test',false,false).includes('gx-face-marks'),
    blood:TableStyle.face(c.id,'test',false,true).includes('gx-face-marks'),
    source:TableStyle.face(c.id,'test',false,true).includes('href="'+(c.preview||c.face)+'"'),
    faces:MYSTERY_FACE_MARKS.faces[c.id].length}))`);
  assert.equal(maskCheck.length,38);
  assert.ok(maskCheck.every(c=>!c.normal&&c.blood&&c.source&&Number.isInteger(c.faces)&&c.faces>=0));
  const served=await Promise.all(Array.from({length:38},async(_,i)=>{
    const r=await fetch(demo+'/card-face/'+String(i+1).padStart(2,'0')+'.png?blood=1');
    const text=await r.text();return r.ok&&text.includes(MYSTERY_FACE_MARKS.svg(i+1));
  }));
  assert.ok(served.every(Boolean),'两版使用同一份人脸涂抹层');
  // Check the shared hand behavior on the prototype too.
  await cdp('Page.navigate',{url:demo+'/#battle'});await wait('#we-tools');
  await tab.navigate('battle');await wait('.vr-hand-card');
  await checkHand(12);await checkHand(32);
  assert.deepEqual(errors,[]);
  console.log('通过 · 教程三页与七个可编辑浮窗、牌库标注、长文保存、手牌 1～60 张与三种宽度、38 张双版本涂脸层');
}catch(error){
  console.error(error,errors);
  throw error;
}finally{
  await tab.close();
  for(const server of [game,prototype]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  for(const suffix of ['','.tmp','.prototype','.prototype.tmp'])fs.rmSync(statePath+suffix,{force:true});
}
