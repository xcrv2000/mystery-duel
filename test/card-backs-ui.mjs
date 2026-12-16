import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProductionServer} from '../server/http-server.mjs';
import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const server = createProductionServer({basePath: '/mystery-duel'});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/mystery-duel/`;
const backs = globalThis.MYSTERY_CARD_BACKS.filter(back => back.image);
const cards = [1,6,7,12,17,26,32,34,35,38].flatMap(id => [{id,blood:false},{id,blood:false}]);
const player = {name:'牌背校对',avatar:0,muted:true,decks:backs.map(back => ({name:back.name,cards,cardBack:back.id}))};
const browser = await createBrowserHarness();
const {cdp,evaluate,click,errors} = browser;
const act = name => click(`[data-act="${name}"]`);
async function wait(selector) {
  for (let i = 0; i < 120; i++) {
    if (errors.length) throw Error(errors.join('\n'));
    if (await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return;
    await pause(50);
  }
  throw Error('Missing ' + selector);
}
const additional = [];
try {
  // Both development servers must serve the shared catalog and actual image bytes.
  for (const create of [createGameServer,createWireframeServer]) {
    const dev = create(); additional.push(dev);
    await new Promise(resolve => dev.listen(0,'127.0.0.1',resolve));
    for (const file of ['game/card-backs.js',...backs.map(back => back.image)]) {
      const response = await fetch(`http://127.0.0.1:${dev.address().port}/${file}`);
      assert.equal(response.status,200,file);
      await response.arrayBuffer();
    }
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective));if(!localStorage.getItem('mystery.solo.player.v1'))localStorage.setItem('mystery.solo.player.v1',${JSON.stringify(JSON.stringify(player))});`});
  await cdp('Page.navigate',{url:base}); await wait('[data-page=cardbacks]');
  await click('[data-page=cardbacks]');
  assert.equal(await evaluate(`document.querySelectorAll('.wf-owned-backs article').length`),6);
  assert.equal(await evaluate(`document.querySelectorAll('.wf-owned-backs [data-unlocked=true]').length`),4);
  for (const back of backs) {
    const selector = `.wf-owned-backs [data-card-back="${back.id}"]`;
    assert.ok((await evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).backgroundImage`)).includes(back.image));
    assert.equal(await evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify(back.image)};await image.decode();return image.naturalWidth/image.naturalHeight})()`),2/3);
  }
  for (const width of [320,390]) {
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
    if (process.env.DUEL_SCREENSHOTS) {
      fs.mkdirSync('test/screens',{recursive:true});
      await browser.screenshot(`test/screens/card-backs-${width}.png`);
    }
  }
  await act('back'); await click('[data-page=decks]');
  for (const back of backs) {
    await click('[data-act=edit-deck][data-index="0"]'); await act('toggle-back-picker');
    assert.equal(await evaluate(`document.querySelectorAll('.wf-back-options button').length`),6);
    assert.ok(await evaluate(`(()=>{const box=document.querySelector('.wf-back-options').getBoundingClientRect();return box.left>=0&&box.right<=innerWidth})()`));
    assert.equal(await evaluate(`document.querySelector('[data-back="${back.id}"]').disabled`),false);
    await click(`[data-act=select-back][data-back="${back.id}"]`); await act('save-deck');
    await cdp('Page.reload'); await wait('[data-page=decks]'); await click('[data-page=decks]');
    assert.equal(await evaluate(`document.querySelector('.wf-deck-row [data-card-back]').dataset.cardBack`),back.id);
  }
  await act('back'); await act('create-room');
  await click('[data-act=room-connection][data-mode=local]'); await act('create-prepared-room');
  await act('add-bot');
  await evaluate(`(()=>{const select=document.querySelector('[data-bot]');select.value='1';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await act('start-game'); await wait('.vr-table-card.back');
  const tabletop = await evaluate(`Array.from(document.querySelectorAll('.north .vr-table-card.back'),el=>({back:el.dataset.cardBack,image:getComputedStyle(el).backgroundImage}))`);
  assert.ok(tabletop.length>0 && tabletop.every(card=>card.back==='watcher'&&card.image.includes('watcher-v01.png')));
  assert.deepEqual(await evaluate('__csp'),[]);
  assert.deepEqual(errors,[]);
  console.log('牌背界面通过：六款收藏、三款新素材、320/390布局、两行选择、卡组保存刷新、单人牌桌、生产CSP及两种预览资源路由。');
} finally {
  await browser.close();
  for (const instance of [server,...additional]) {
    instance.closeAllConnections();
    await new Promise(resolve => instance.close(resolve));
  }
}
