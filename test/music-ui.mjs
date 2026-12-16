import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

// A silent, generated fixture verifies real media loading and seeking without
// sending audio to the user's speakers or relying on any song files.
const dir=path.resolve('test/.music-'+process.pid);fs.mkdirSync(dir);
const samples=8000*180,wav=Buffer.alloc(44+samples,128);
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);
wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write('data',36);wav.writeUInt32LE(samples,40);
fs.writeFileSync(path.join(dir,'test-tone.wav'),wav);
const state=path.join(dir,'review.json');
fs.writeFileSync(state,JSON.stringify({version:1,revision:5,updatedAt:0,text:{},layout:{},comments:[],playerData:{name:'音乐校对',avatar:0,muted:true}}));
const game=createGameServer({reviewStatePath:state,musicDirectory:dir});
const prototype=createWireframeServer({statePath:state,musicDirectory:dir});
for(const server of [game,prototype])await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+game.address().port, demo='http://127.0.0.1:'+prototype.address().port;
const tab=await createBrowserHarness(),{cdp,evaluate,click,errors}=tab;
const act=name=>click('[data-act="'+name+'"]');
async function waitFor(expression){for(let i=0;i<100;i++){if(await evaluate(expression))return;await pause(50);}throw Error('Timed out: '+expression);}
async function shot(name){if(process.env.DUEL_SCREENSHOTS)await tab.screenshot('test/screens/music-'+name+'.png');}
const audioState=()=>evaluate('({id:DuelMusic.current.current.id,src:DuelMusic.current.audio.src,time:DuelMusic.current.audio.currentTime,muted:DuelMusic.current.muted,status:DuelMusic.current.status})');
let phase='media setup';
try{
  const ranged=await fetch(base+'/audio/music/test-tone.wav',{headers:{Range:'bytes=40-70'}});
  assert.equal(ranged.status,206);assert.deepEqual(Buffer.from(await ranged.arrayBuffer()),wav.subarray(40,71));
  assert.equal((await fetch(base+'/audio/music/test-tone.wav',{headers:{Range:'bytes=999999999-'}})).status,416);
  const head=await fetch(base+'/audio/music/test-tone.wav',{method:'HEAD'});assert.equal(head.headers.get('content-length'),String(wav.length));
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('mystery.solo.player.v1',JSON.stringify({name:'音乐校对',avatar:0,muted:true}));
    localStorage.setItem('mystery.solo.review.player.v1',JSON.stringify({name:'音乐校对',avatar:0,muted:true}));
    Object.defineProperty(window,'MYSTERY_MUSIC_TRACKS',{configurable:true,get(){return this.__musicFixtures},set(list){list.forEach(t=>t.src='audio/music/test-tone.wav?track='+t.id);this.__musicFixtures=list}});
  `});
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await cdp('Page.navigate',{url:base+'/review.html'});
  await waitFor('Boolean(window.DuelMusic?.current?.current&&document.querySelector("#we-tools"))');
  await waitFor('DuelMusic.current.audio.readyState>=1');
  const playPoint=await evaluate('(()=>{const r=document.querySelector(".gx-home-tools .gx-music-toggle").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...playPoint,button:'left',buttons:1,clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...playPoint,button:'left',clickCount:1});
  await waitFor('DuelMusic.current.status==="playing"');
  await evaluate('DuelMusic.current.setMuted(true);DuelMusic.current.audio.currentTime=43;window.__musicAudio=DuelMusic.current.audio');
  for(const width of [320,390,480]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await pause(80);
    assert.ok(await evaluate(`(()=>{const d=document.querySelector('.gx-music-home').getBoundingClientRect(),b=document.querySelector('.gx-home-tools .gx-music-toggle').getBoundingClientRect(),a=document.querySelector('.gx-home-profile').getBoundingClientRect(),p=document.querySelector('#wr-phone').getBoundingClientRect();return d.width>80&&d.height>20&&d.right<=b.left&&b.right<=a.left&&d.left>=p.left&&a.right<=p.right})()`),'歌名窗、音量、头像从左到右排列且完整可见');
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
    await shot('home-'+width);
  }
  const first=await audioState();
  phase='mute controls';
  await act('toggle-mute');assert.equal((await audioState()).muted,false);
  await act('toggle-mute');assert.equal((await audioState()).muted,true);
  assert.equal((await audioState()).src,first.src);
  phase='tutorial navigation';
  await act('create-room');await click('[data-mode=tutorial]');if(await evaluate(`Boolean(document.querySelector('[data-act=room-connection][data-mode=local]'))`))await click('[data-act=room-connection][data-mode=local]');await act('create-prepared-room');
  await act('lesson-next');await act('lesson-next');await act('lesson-next');
  assert.ok(await evaluate('window.__musicAudio===document.querySelector("#duel-music-audio")'));
  let during=await audioState();assert.equal(during.src,first.src);assert.ok(during.time>=first.time&&during.time<first.time+8,'界面跳转继续播放');
  phase='settings';
  await act('menu');
  assert.equal(await evaluate('document.querySelectorAll(".wf-floating .gx-music-menu").length'),1);
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".gx-music-menu")).fontSize'),'11px');
  await shot('menu');await act('back');
  phase='track transitions';
  let previous=(await audioState()).id;
  for(let i=0;i<12;i++){
    await evaluate('DuelMusic.current.audio.dispatchEvent(new Event("ended"))');
    await waitFor('DuelMusic.current.audio.readyState>=1');
    const next=await audioState();assert.notEqual(next.id,previous);previous=next.id;
  }
  phase='return home';
  await evaluate('DuelMusic.current.audio.currentTime=61;window.__homeLoads=0;DuelMusic.current.audio.addEventListener("loadstart",()=>__homeLoads++)');
  await act('menu');await pause(300);
  await waitFor('document.querySelector("[data-music-title]").getAnimations().length>0');
  const beforeHome=await audioState();
  const scrollBefore=await evaluate('document.querySelector("[data-music-title]").getAnimations()[0].currentTime');
  await click('[data-page=home]');
  assert.ok(await evaluate('document.querySelector(".gx-music-home").getAttribute("aria-label").includes(DuelMusic.current.current.title)'));
  assert.ok(await evaluate('window.__musicAudio===document.querySelector("#duel-music-audio")'));
  const afterHome=await audioState();
  assert.equal(afterHome.id,beforeHome.id);assert.equal(afterHome.src,beforeHome.src);
  assert.ok(afterHome.time>=61 && afterHome.time<65,'回到首页继续播放，不从头开始');
  assert.equal(await evaluate('__homeLoads'),0,'回到首页不重新加载音源');
  assert.ok(await evaluate('document.querySelector("[data-music-title]").getAnimations()[0].currentTime')>=scrollBefore,'歌名滚动也保持进度');
  const rememberedId=afterHome.id;
  const previousDocument=await evaluate('performance.timeOrigin');
  await cdp('Page.reload');await waitFor(`performance.timeOrigin!==${previousDocument} && Boolean(window.DuelMusic?.current?.audio.readyState>=1 && document.querySelector(".gx-music-home"))`);
  assert.equal((await audioState()).id,rememberedId);assert.ok((await audioState()).time>=61,'整页刷新恢复原曲和进度');
  // Both UI versions use the same music controller and display placement.
  phase='prototype';
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:demo+'/'});await waitFor('Boolean(window.DuelMusic?.current&&document.querySelector("#we-tools"))');
  await tab.navigate('home');assert.equal(await evaluate('document.querySelectorAll(".gx-music-home").length'),1);
  await tab.navigate('battle');await act('menu');assert.equal(await evaluate('document.querySelectorAll(".gx-music-menu").length'),1);
  assert.deepEqual(errors,[]);
  console.log('音乐盒通过 · 音频范围请求、7首随机不连播、跨页面连续播放、共用静音、MP3窗、设置歌名、小屏与原型同步');
}catch(error){console.error(phase,error,errors);throw error;}
finally{
  await tab.close();for(const server of [game,prototype]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  // This directory is a unique fixture created by this test under test/.
  if(path.dirname(dir)===path.resolve('test')&&path.basename(dir).startsWith('.music-'))fs.rmSync(dir,{recursive:true,force:true});
}
