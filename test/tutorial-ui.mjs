import { createBrowserHarness, pause } from '../visual/wireframes/browser-harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tab = await createBrowserHarness();
const {cdp, evaluate, click, errors} = tab;
const act = name => click('[data-act="'+name+'"]');
const field = (side,i) => click('.'+side+' .vr-column[data-field="'+i+'"] .vr-column-label');
const hand = i => click('.vr-hand-card:nth-child('+i+')');
const count = selector => evaluate('document.querySelectorAll('+JSON.stringify(selector)+').length');
const clickable = async selector => {
  const ok=await evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return x>=0 && x+width<=innerWidth && el.contains(document.elementFromPoint(x+width/2,y+height/2));
  })`);
  if(!ok.every(Boolean))console.error(await evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].map(el=>{const r=el.getBoundingClientRect();return {name:el.getAttribute('aria-label'),x:r.x,y:r.y,w:r.width,h:r.height,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,250)}})`));
  assert.ok(ok.length && ok.every(Boolean), '操作应可见且可点击 '+selector+' '+ok);
};
const body = () => evaluate('document.querySelector("main")?.innerText');
const storage = () => evaluate('JSON.stringify({...localStorage})');
const viewport = (width,height) => cdp('Emulation.setDeviceMetricsOverride',
  {width,height,deviceScaleFactor:1,mobile:true});
const snap = async name => {
  await pause(140);
  if(process.env.DUEL_SCREENSHOTS) {
    fs.mkdirSync('test/screens',{recursive:true});
    await tab.screenshot('test/screens/lesson-'+name+'.png');
  }
};
const startAttack = async i => {
  await hand(i);
  await act('use-investigate');
  await field('north',1);
  if(i===3) {
    assert.match(await body(),/观察、推理或科学/);
    assert.doesNotMatch(await body(),/观察或推理或科学/);
  }
  await act('submit-target');
};
try {
  await viewport(390,844);
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    for(const key of ['mystery.solo.player.v1','mystery.solo.review.player.v1'])
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({name:'界面校对',avatar:0,muted:true}));
  `});
  await cdp('Page.navigate',{url:process.env.DUEL_URL || new URL('../index.html',import.meta.url).href});
  for(let i=0;i<100&&!(await count('[data-act=create-room]'));i++)await pause(60);
  await snap('home');
  await act('create-room');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  await act('add-bot');
  await act('start-game');
  await act('menu');
  await act('pause');
  const saved = await storage();
  await act('create-room');
  await click('[data-act=room-mode][data-mode=tutorial]');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  assert.equal(await count('[data-screen=lessonletter]'),1);
  await act('lesson-next');
  await act('lesson-next');
  await act('lesson-next');
  await snap('open');
  assert.match(await body(),/04 \/ 06/);
  assert.ok(await evaluate('document.querySelector("[data-act=finish-setup]").disabled'));
  assert.equal(await count('.vr-hand-card'),4);
  assert.equal(await count('.north .vr-table-card.back'),7);
  await hand(1);
  await act('use-place');
  await field('south',1);
  await act('submit-target');
  await snap('placed');
  assert.match(await body(),/失去一个现场时，破解你的现场的玩家会从你的牌库顶抽三张牌/);
  await act('finish-setup');
  await snap('refill');
  assert.match(await body(),/05 \/ 06/);
  await clickable('.vr-hand-card, [data-act=to-final]');
  assert.equal(await count('.vr-hand-card'),5);
  assert.equal(await count('.new-draw'),2);
  await hand(1);
  assert.equal(await count('[data-act=use-place]'),0);
  await act('back');
  await act('to-final');
  await snap('final');
  assert.match(await body(),/06 \/ 06/);
  await clickable('.vr-hand-card, .lesson-guide button, .north .vr-column-label');
  assert.equal(await count('.north .vr-table-card.face'),7);
  assert.equal(await count('.north .vr-table-card.back'),0);
  assert.match(await body(),/牌库\s*0/);
  await field('north',1);
  await snap('scene');
  assert.match(await body(),/不可靠叙述者/);
  assert.equal(await count('.wf-chain-info .wf-badge.blood'),1);
  await act('back');
  await click('[data-page=hints]');
  assert.doesNotMatch(await body(),/连续两次选择/);
  await act('next-hint');await act('next-hint');await snap('hints');
  await act('back');
  await act('end-turn');
  await snap('lost');
  assert.match(await body(),/毕业/);
  await act('retry-final');
  await hand(3);
  await act('use-place');
  await field('south',2);
  await act('submit-target');
  assert.match(await body(),/关键牌已用作误导/);
  await act('retry-final');
  await startAttack(5);
  await snap('miss');
  assert.match(await body(),/没有共同素质/);
  await act('retry-final');
  await startAttack(3);
  await act('continue-investigation');
  await snap('hit');
  await act('continue-investigation');
  await snap('support');
  await act('submit-support');
  assert.match(await body(),/没有全部覆盖/);
  await act('retry-final');
  await viewport(320,640);
  await snap('small');
  await clickable('.vr-hand-card, .lesson-guide button, .north .vr-column-label');
  await startAttack(3);
  await snap('small-hit');
  await clickable('[data-act=continue-investigation]');
  await act('continue-investigation');
  await act('continue-investigation');
  await hand(2);await hand(3);
  await snap('covered');
  await clickable('.vr-hand-card, [data-act=submit-support]');
  assert.equal(await count('.ar-support-projection'),2);
  await act('submit-support');await snap('won');
  assert.match(await body(),/教程通关/);
  assert.match(await body(),/06 \/ 06 · 结束/);
  await act('practice');
  assert.equal(await evaluate('document.querySelector("[data-act=room-connection][data-mode=local]").getAttribute("aria-pressed")'),'true');
  await act('back');
  assert.equal(await storage(),saved);
  await act('resume');
  assert.equal(await count('[data-act=finish-setup]'),1);
  assert.equal(await count('.lesson-guide'),0);
  await act('menu');
  await act('pause');
  const direct = new URL('index.html#tutorial',process.env.DUEL_URL || new URL('../index.html',import.meta.url));
  await cdp('Page.navigate',{url:direct.href});
  for(let i=0;i<100&&!(await count('[data-screen=lessonletter]'));i++)await pause(60);
  assert.equal(await count('[data-screen=lessonletter]'),1);
  await act('lesson-next');
  await act('lesson-next');
  await act('lesson-next');
  await act('menu');
  await click('[data-page=home]');
  assert.equal(await evaluate('location.hash'),'');
  assert.equal(await count('[data-act=resume]'),1);
  assert.deepEqual(errors,[]);
  console.log('教程通过 · 出题、补牌、终局、提示、失败重试、佐证获胜、普通存档隔离');
} catch(e) {
  console.error(await body(),errors);
  throw e;
} finally {
  await tab.close();
}
