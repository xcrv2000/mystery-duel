import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../game/music.js';
import '../game/music-catalog.js';

const {MusicBox,chooseNext}=DuelMusic;
const tracks=MYSTERY_MUSIC_TRACKS.map(track=>({...track,src:track.id+'.mp3'}));
class AudioStub extends EventTarget{
  constructor(){super();this.paused=true;this.currentTime=0;this.duration=180;this.loads=0;this.plays=0;}
  set src(value){this._src=value;this.loads++;this.currentTime=0;}
  get src(){return this._src;}
  async play(){this.plays++;if(this.blocked){const e=Error('gesture');e.name='NotAllowedError';throw e;}this.paused=false;this.dispatchEvent(new Event('playing'));}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('随机播放实际 7 首，跨连续换曲不重复，单个剩余曲目不自动自循环',()=>{
  assert.equal(tracks.length,7);
  let last=null;
  for(let i=0;i<3000;i++){const next=chooseNext(tracks,last);assert.ok(next);assert.notEqual(next.id,last);last=next.id;}
  assert.equal(chooseNext([tracks[0]],tracks[0].id),null);
  assert.equal(chooseNext([],null),null);
});
test('静音保留当前进度，不重新加载或重启音频；自然结束才切换',async()=>{
  const audio=new AudioStub(),changes=[];
  const box=new MusicBox({tracks,audio,onMute:value=>changes.push(value),random:()=>0});
  await box.start();audio.currentTime=53;
  const current=box.current.id;
  box.toggle();assert.equal(audio.muted,true);assert.equal(audio.currentTime,53);assert.equal(audio.loads,1);assert.equal(audio.plays,1);
  box.toggle();assert.equal(audio.muted,false);assert.equal(audio.currentTime,53);assert.deepEqual(changes,[true,false]);
  audio.dispatchEvent(new Event('ended'));await flush();assert.notEqual(box.current.id,current);assert.equal(audio.loads,2);
});
test('自动播放被阻止时等待手势，同一首从保存进度恢复',async()=>{
  const data=new Map([['saved',JSON.stringify({id:tracks[3].id,time:61})]]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const audio=new AudioStub();audio.blocked=true;
  const box=new MusicBox({tracks,audio,storage,storageKey:'saved'});
  await box.start();assert.equal(box.status,'blocked');assert.equal(box.current.id,tracks[3].id);
  assert.equal(JSON.parse(data.get('saved')).time,61);
  audio.dispatchEvent(new Event('loadedmetadata'));assert.equal(audio.currentTime,61);
  audio.blocked=false;await box.toggle();await flush();assert.equal(box.status,'playing');assert.equal(audio.loads,1);
});
test('失效音源每首只尝试一次，全部不可用时停止重试',async()=>{
  const audio=new AudioStub();const box=new MusicBox({tracks,audio,random:()=>0});
  for(let i=0;i<tracks.length;i++){audio.dispatchEvent(new Event('error'));await flush();}
  assert.equal(box.status,'error');assert.equal(box.failed.size,tracks.length);assert.equal(audio.loads,tracks.length);
  audio.dispatchEvent(new Event('error'));assert.equal(audio.loads,tracks.length);
});

test('七首实测曲目按增益达到相同播放响度，切曲和静音保留增益',async()=>{
  const {readFileSync}=await import('node:fs');
  const report=JSON.parse(readFileSync(new URL('../audio/music/loudness.json',import.meta.url),'utf8'));
  assert.equal(report.tracks.length,tracks.length);
  const audio=new AudioStub(),box=new MusicBox({tracks,audio,random:()=>0});
  for(const measurement of report.tracks){
    const track=tracks.find(t=>t.id===measurement.id);
    assert.ok(track);
    box.select(track);
    const expected=.4*Math.pow(10,track.gainDb/20);
    assert.ok(Math.abs(audio.volume-expected)<1e-9);
    assert.ok(audio.volume>0 && audio.volume<=1);
    const output=measurement.integratedLUFS+20*Math.log10(audio.volume);
    assert.ok(Math.abs(output-report.targetPlaybackLUFS)<.01);
    assert.ok(measurement.samplePeakDb+20*Math.log10(audio.volume)<-1);
    const before=audio.volume;box.toggle();box.toggle();assert.equal(audio.volume,before);
  }
});
