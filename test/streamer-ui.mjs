import {createGameServer} from '../scripts/serve.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import {deal,setup} from './fixtures.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const statePath=path.resolve('test/.streamer-'+process.pid+'.json');
const server=createGameServer({reviewStatePath:statePath});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness(),{cdp,evaluate,click,input,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
const own='保留自己的名字',draft='自己的新笔名',privateNames=['玩家甲','玩家乙'];
const text=()=>evaluate('document.querySelector("#wr-phone").innerText+" "+[...document.querySelectorAll("#wr-phone [aria-label],#wr-phone [title]")].map(el=>el.getAttribute("aria-label")+" "+el.getAttribute("title")).join(" ")');
const stored=()=>evaluate('JSON.parse(localStorage.getItem("mystery.solo.review.player.v1"))');
const clean=async()=>assert.ok(privateNames.every(n=>!(awaitText.includes(n))));
let awaitText='';
async function hidden(){awaitText=await text();await clean();}
async function ready(){
  for(let i=0;i<100;i++){if(await evaluate('Boolean(document.querySelector("#we-tools"))'))return;await pause(50);}
  throw Error('No annotation tools');
}
async function shot(name){
  await pause(100);
  if(process.env.DUEL_SCREENSHOTS){fs.mkdirSync('test/screens',{recursive:true});await tab.screenshot('test/screens/streamer-'+name+'.png');}
}
async function profile(){
  await evaluate('(()=>{const b=document.createElement("button");b.dataset.act="go";b.dataset.page="profile";document.getElementById("wr-phone").append(b);b.click();b.remove();})()');
}
async function restore(g,ui){await evaluate('DuelReview.restoreGame('+JSON.stringify({match:g?.save(),tutorial:false,elapsed:0,ui})+')');}
function fixture(){
  const g=setup(deal([1,2,3,-35,12,26],[9,10,11,7],[14,15,16]),[[1,0,0]]);
  const save=structuredClone(g.save());
  save.config.players.forEach((p,i)=>{p.name=i?privateNames[i-1]:own;p.avatar=i;});
  return Duel.Match.restore(save);
}
try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'if(!localStorage.getItem("mystery.solo.review.player.v1"))localStorage.setItem("mystery.solo.review.player.v1",'+JSON.stringify(JSON.stringify({name:own,avatar:0}))+')'});
  await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/review.html'});
  await ready();
  await click('[data-page=updates]');
  assert.match(await text(),/v1.0/);
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".wf-release h3")].map(el=>el.textContent)'),['v1.0','v0.9','v0.8','v0.7','v0.6','v0.5','v0.4','v0.3','v0.2','v0.1']);
  await shot('updates');await act('back');
  const g=fixture();
  await restore(g,{page:'battle',history:[]});
  assert.match(await text(),/玩家甲/);
  await profile();await input('#wf-name',draft);
  const before=await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y');
  await act('toggle-streamer');
  assert.equal(await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y'),before);
  assert.equal(await evaluate('document.querySelector("#wf-name").value'),draft);
  assert.equal((await stored()).name,own);
  assert.equal((await stored()).streamerMode,true);
  await hidden();
  await click('[data-act=avatar][data-index="5"]');
  assert.equal(await evaluate('document.querySelector("#wf-name").value'),draft);
  await shot('profile-on');
  await act('back');
  await hidden();assert.match(await text(),/保留自己的名字/);
  const ui={page:'scene',history:['battle'],sceneSeat:1,sceneIndex:0};
  await restore(g,ui);await hidden();assert.match(await text(),/波西的现场/);
  await profile();await act('toggle-streamer');await act('back');
  await restore(g,ui);assert.match(await text(),/玩家甲的现场/);
  await profile();await act('toggle-streamer');await act('back');
  const winner=Duel.Match.restore(structuredClone(g.save()));
  winner.submit('surrender');
  while(winner.request)winner.submit(Duel.randomAnswer(winner.request));
  await restore(winner,{page:'result',history:[]});
  await hidden();
  assert.match(await text(),/波西|金袭/);
  await restore(g,{page:'battle',history:[]});
  await act('menu');await click('[data-page=surrender]');await act('confirm-surrender');await act('leave-match');
  const record=(await stored()).results[0];
  assert.equal(record.players.find(p=>p.id===1).name,'玩家甲');
  assert.equal(record.players.find(p=>p.id===1).avatar,1);
  await click('[data-page=messages]');await hidden();
  assert.match(await text(),/保留自己的名字/);
  await act('back');
  await restore(undefined,{page:'welcome',history:[]});
  await input('#wf-name',draft);
  for(const width of [320,390]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    const y=await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y');
    await act('toggle-streamer');await act('toggle-streamer');
    assert.equal(await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y'),y);
    assert.equal(await evaluate('document.querySelector("#wf-name").value'),draft);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
    await shot('welcome-'+width);
  }
  await act('save-profile');
  assert.equal((await stored()).name,draft);
  await profile();assert.equal(await evaluate('document.querySelector("#wf-streamer-hint").textContent'),'正以头像角色名显示其他玩家');
  await act('back');
  await evaluate('document.getElementById("we-tools").remove()');await cdp('Page.reload');await ready();
  await profile();assert.equal(await evaluate('document.querySelector("[data-act=toggle-streamer]").getAttribute("aria-pressed")'),'true');
  assert.equal(await evaluate('document.querySelector("#wf-name").value'),draft);
  for(const width of [320,390]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
    const y=await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y');
    await act('toggle-streamer');await act('toggle-streamer');
    assert.equal(await evaluate('document.querySelector(".wf-grid").getBoundingClientRect().y'),y);
    assert.equal(await evaluate('document.querySelector("#wf-name").value'),draft);
    assert.ok(await evaluate('document.querySelector(".wf-floating").getBoundingClientRect().height<=document.getElementById("wr-phone").clientHeight'));
    await shot('profile-'+width);
  }
  assert.deepEqual(errors,[]);
  console.log('主播模式通过 · 自己笔名与草稿、即时保存、对手名称、现场归属、赛果、刷新恢复、开关占位、小屏、版本记录');
}catch(error){console.error(await text(),errors);await shot('error');throw error;}
finally{await tab.close();await new Promise(resolve=>server.close(resolve));for(const f of [statePath,statePath+'.tmp'])fs.rmSync(f,{force:true});}
