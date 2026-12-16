import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import '../game/music-catalog.js';
import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const tracks=MYSTERY_MUSIC_TRACKS;
assert.equal(tracks.length,7);
const files=fs.readdirSync('audio/music').filter(file=>/\.(mp3|m4a)$/i.test(file));
assert.deepEqual(files.sort(),tracks.map(t=>t.file).sort(),'歌单仅包含用户提供的七首音频');
const game=createGameServer(),prototype=createWireframeServer();
for(const server of [game,prototype])await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+game.address().port,demo='http://127.0.0.1:'+prototype.address().port;
const tab=await createBrowserHarness(),{cdp,evaluate,click,errors}=tab;
async function wait(expression){for(let i=0;i<100;i++){if(await evaluate(expression))return;await pause(50);}throw Error('Timed out: '+expression);}
try{
  for(const track of tracks){
    const original=fs.readFileSync(path.join('audio/music',track.file));
    for(const host of [base,demo]){
      const response=await fetch(host+'/'+track.src,{headers:{Range:'bytes=0-63'}});
      assert.equal(response.status,206,track.title+' 通过两版音频路由');
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),original.subarray(0,64));
      assert.equal(response.headers.get('content-type'),track.file.endsWith('.mp3')?'audio/mpeg':'audio/mp4');
    }
  }
  assert.equal((await fetch(base+'/audio/music/C%3Aoutside.mp3')).status,404);
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('mystery.solo.player.v1',JSON.stringify({name:'音频校验',avatar:0,muted:true}));`});
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Page.navigate',{url:base+'/index.html'});
  await wait('Boolean(window.DuelMusic?.current?.current&&document.querySelector("[data-music-display]"))');
  const p=await evaluate('(()=>{const r=document.querySelector("[data-music-display]").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1});
  await wait('DuelMusic.current.status==="playing"');
  const durations=[];
  for(const track of tracks){
    const duration=await evaluate(`(async()=>{
      const audio=new Audio();audio.muted=true;audio.volume=0;audio.preload='auto';
      try{
        await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('metadata timeout')),7000);audio.onloadedmetadata=()=>{clearTimeout(timeout);resolve()};audio.onerror=()=>{clearTimeout(timeout);reject(Error('decode error '+audio.error?.code))};audio.src=${JSON.stringify(track.src)}});
        const duration=audio.duration;audio.currentTime=Math.min(16,duration/3);
        await audio.play();if(audio.paused)throw Error('not playing');
        return duration;
      }finally{audio.pause();audio.removeAttribute('src');audio.load();}
    })()`);
    assert.ok(Number.isFinite(duration)&&duration>60,track.title+' 完整音频可解码播放');
    durations.push({title:track.title,seconds:Math.round(duration)});
  }
  await evaluate('window.__liveMusic=DuelMusic.current.audio;DuelMusic.current.audio.currentTime=30');
  const initial=await evaluate('({src:DuelMusic.current.audio.src,id:DuelMusic.current.current.id})');
  await click('[data-act=create-room]');await click('[data-act=back]');
  await click('[data-page=library]');await click('[data-act=back]');
  assert.ok(await evaluate('window.__liveMusic===document.querySelector("#duel-music-audio")'));
  const after=await evaluate('({src:DuelMusic.current.audio.src,id:DuelMusic.current.current.id,time:DuelMusic.current.audio.currentTime,failed:[...DuelMusic.current.failed]})');
  assert.equal(after.src,initial.src);assert.equal(after.id,initial.id);assert.ok(after.time>=30);assert.deepEqual(after.failed,[]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,tracks:durations,continuousPlayback:true}));
}catch(error){console.error(error,errors);throw error;}
finally{
  await tab.close();
  for(const server of [game,prototype]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
