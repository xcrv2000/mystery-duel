import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const file=path.resolve('test/.baseline-'+process.pid+'.json');
const player={name:'对齐自己',avatar:0,streamerMode:false,decks:[{name:'对齐卡组',cards:[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:id===35},{id,blood:id===35}])}]};
fs.writeFileSync(file,JSON.stringify({version:1,revision:5,updatedAt:0,text:{},layout:{},comments:[],playerData:player}));
const game=createGameServer({reviewStatePath:file+'.game'});
const prototype=createWireframeServer({statePath:file,styleStatePath:file+'.style'});
await new Promise(resolve=>game.listen(0,'127.0.0.1',resolve));
await new Promise(resolve=>prototype.listen(0,'127.0.0.1',resolve));
const live='http://127.0.0.1:'+game.address().port;
const demo='http://127.0.0.1:'+prototype.address().port;
const tab=await createBrowserHarness(),{cdp,evaluate,click,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const normalized=selector=>evaluate(`(()=>{const clone=document.querySelector(${JSON.stringify(selector)}).cloneNode(true);clone.querySelectorAll('.gx-card,.gx-icon,.wf-mark').forEach(el=>el.remove());return clone.textContent.replace(/\\s+/g,' ').trim()})()`);
async function wait(selector){for(let i=0;i<100;i++){if(await evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))'))return;await pause(50);}throw Error('Missing '+selector);}
const screens=[];
try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'for(const key of ["mystery.solo.player.v1","mystery.solo.review.player.v1"])localStorage.setItem(key,'+JSON.stringify(JSON.stringify(player))+')'});
  for(const base of [live,demo]){
    await cdp('Page.navigate',{url:base+'/'});
    await wait('[data-act=create-room]');
    await act('create-room');await click('[data-act=room-mode][data-mode="2"]');
    const result={prepare:await normalized('.wf-page')};
    if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');await act('add-bot');
    result.room=await normalized('.wf-page');
    await click('[data-page=roomdeck]');
    result.deckChoice=await normalized('.wf-floating');
    await act('preview-deck');
    result.preview=await normalized('.wf-floating');
    await act('back');await act('back');
    await click('[data-page=rules]');result.rules=await normalized('.wf-floating');await act('back');
    await act('back');await act('back');
    await click('[data-page=updates]');result.updates=await normalized('.wf-floating');await act('back');
    if(base===live)await act('join-room');else await click('[data-page=join]');
    result.joinRoom=await normalized('.wf-page');
    await act(base===live?'submit-join':'join-room');
    result.joinError=await normalized('.wf-page');
    await act('back');
    await click('[data-page=profile]');await act('toggle-streamer');
    result.profile=await normalized('.wf-floating');
    screens.push(Object.fromEntries(Object.entries(result).map(([key,value])=>[key,value.replace(/\s/g,'')])));
  }
  assert.deepEqual(screens[1],screens[0],'两版的共用界面与文案一致');
  await act('back');await act('create-room');
  await click('[data-act=room-mode][data-mode=tutorial]');
  if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  await wait('[data-screen=lessonletter]');
  assert.ok(await evaluate('location.pathname.startsWith("/play/")'));
  await act('lesson-next');
  await act('lesson-next');
  await act('lesson-next');
  assert.match(await normalized('.lesson-guide'),/出题阶段/);
  assert.deepEqual(errors,[]);
  console.log('基线对齐通过 · 房间准备、席位、卡组选择与查看、规则、版本记录、主播模式、原型直达真实教程');
}finally{
  await tab.close();
  for(const server of [game,prototype]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  for(const f of [file,file+'.tmp',file+'.game',file+'.style'])fs.rmSync(f,{force:true});
}
