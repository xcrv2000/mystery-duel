import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const stateDirectory=fs.mkdtempSync(path.join(os.tmpdir(),'duel-deck-scroll-'));
const servers=[createGameServer(),createWireframeServer({statePath:path.join(stateDirectory,'prototype.json')})];
for(const s of servers)await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness(),{cdp,evaluate,click}=tab;
const player={name:'卡组滚动校验',avatar:0,muted:true,decks:Array.from({length:20},(_,i)=>({name:'灵感 '+(i+1),cards:[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:false},{id,blood:false}])}))};
async function wait(selector){for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`))return;await pause(50);}throw Error('Missing '+selector);}
const footer=()=>evaluate(`(()=>{const r=document.querySelector('.wf-page>.wf-footer').getBoundingClientRect();return {top:r.top,bottom:r.bottom}})()`);
try{
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.player.v1',${JSON.stringify(JSON.stringify(player))})`});
  for(const [i,server] of servers.entries()){
    await cdp('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/${i?'#home':''}`});
    await wait('[data-act=create-room]');
    if(i)await evaluate(`(()=>{const input=document.querySelector('#wr-screen-picker');input.value='decks';input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    else await click('[data-page=decks]');
    await wait('.wf-deck-tools');
    if(i)await evaluate(`(()=>{const list=document.querySelector('.wf-page>.wf-content');for(let n=0;n<18;n++)list.append(list.querySelector('.wf-deck-row').cloneNode(true));})()`);
    for(const width of [320,390,480]){
      await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await pause(80);
      await evaluate('document.querySelector(".wf-page>.wf-content").scrollTop=0');
      const before=await footer();
      assert.ok(await evaluate(`(()=>{const c=document.querySelector('.wf-page>.wf-content');return c.scrollHeight>c.clientHeight})()`));
      await evaluate('document.querySelector(".wf-page>.wf-content").scrollTop=99999');
      assert.deepEqual(await footer(),before,'只滚动卡组列表，底部操作不移动');
      assert.ok(await evaluate(`(()=>{const phone=document.querySelector('#wr-phone').getBoundingClientRect();return [...document.querySelectorAll('.wf-deck-tools .wf-button')].every(b=>{const r=b.getBoundingClientRect();return r.top>=phone.top && r.bottom<=phone.bottom && r.height>=32})})()`));
      if(process.env.DUEL_SCREENSHOTS){fs.mkdirSync('test/screens',{recursive:true});await tab.screenshot(`test/screens/decks-fixed-${i}-${width}.png`);}
    }
    await click('.wf-deck-tools [data-page=import]');await wait('#wf-share');
    await click('[data-act=back]');
    await click('.wf-deck-tools [data-act=new-deck]');await wait('#wf-deck-name');
  }
  assert.deepEqual(tab.errors,[]);
  console.log('卡组滚动通过：可玩版与原型在 320/390/480 宽度固定新建、导入按钮，滚动仅影响卡组列表。');
}finally{
  await tab.close();for(const s of servers){s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
  if(path.resolve(stateDirectory).startsWith(path.resolve(os.tmpdir())+path.sep) && path.basename(stateDirectory).startsWith('duel-deck-scroll-'))fs.rmSync(stateDirectory,{recursive:true,force:true});
}
