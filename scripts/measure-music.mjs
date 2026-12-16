// Decode with the browser's native codecs; no playback or output device is used.
// 48 kHz K-weighting and integrated gating follow ITU-R BS.1770:
// https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I!!PDF-E.pdf
import fs from 'node:fs';
import {createGameServer} from './serve.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';
import '../game/music-catalog.js';

const server=createGameServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tab=await createBrowserHarness();
try {
  await tab.cdp('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
  for(let i=0;i<100&&!await tab.evaluate('Boolean(window.DuelMusic)');i++)await pause(50);
  const results=[];
  for(const track of MYSTERY_MUSIC_TRACKS){
    await tab.evaluate(`window.__measure=null;window.__measureError=null;
      (async()=>{
        const context=new OfflineAudioContext(2,1,48000);
        const response=await fetch(${JSON.stringify(track.src)});
        if(!response.ok)throw Error('Audio unavailable');
        const buffer=await context.decodeAudioData(await response.arrayBuffer());
        const step=4800,energy=new Float64Array(Math.floor(buffer.length/step));
        let peak=0;
        for(let channel=0;channel<buffer.numberOfChannels;channel++){
          const data=buffer.getChannelData(channel);
          let x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,z1=0,z2=0,sum=0;
          for(let i=0;i<data.length;i++){
            const x=data[i];peak=Math.max(peak,Math.abs(x));
            const y=1.53512485958697*x-2.69169618940638*x1+1.19839281085285*x2+1.69065929318241*y1-.73248077421585*y2;
            x2=x1;x1=x;y2=y1;y1=y;
            const z=y-2*u1+u2+1.99004745483398*z1-.99007225036621*z2;
            u2=u1;u1=y;z2=z1;z1=z;
            sum+=z*z;
            if((i+1)%step===0){energy[Math.floor(i/step)]+=sum/step;sum=0;}
          }
        }
        const loudness=e=>-.691+10*Math.log10(e),blocks=[];
        for(let i=3;i<energy.length;i++){
          const e=(energy[i]+energy[i-1]+energy[i-2]+energy[i-3])/4;
          if(loudness(e)>=-70)blocks.push(e);
        }
        const mean=values=>values.reduce((sum,e)=>sum+e,0)/values.length;
        const gate=loudness(mean(blocks))-10;
        const integrated=loudness(mean(blocks.filter(e=>loudness(e)>=gate)));
        window.__measure={integratedLUFS:integrated,samplePeakDb:20*Math.log10(peak),seconds:buffer.duration,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate};
      })().catch(e=>window.__measureError=String(e));void 0;`);
    let measured;
    for(let i=0;i<1200;i++){
      const state=await tab.evaluate('({result:window.__measure,error:window.__measureError})');
      if(state.error)throw Error(state.error);
      if(state.result){measured=state.result;break;}
      await pause(100);
    }
    if(!measured)throw Error('Measurement timed out: '+track.id);
    const result={id:track.id,file:track.file,...measured};results.push(result);
    console.log(JSON.stringify(result));
    await tab.cdp('HeapProfiler.collectGarbage');
  }
  const targetPlaybackLUFS=-28,masterVolume=.4;
  for(const track of results){
    track.gainDb=Number((targetPlaybackLUFS-track.integratedLUFS-20*Math.log10(masterVolume)).toFixed(2));
    track.playbackVolume=Number(Math.min(1,masterVolume*Math.pow(10,track.gainDb/20)).toFixed(6));
    track.playbackLUFS=Number((track.integratedLUFS+20*Math.log10(track.playbackVolume)).toFixed(3));
  }
  fs.writeFileSync('audio/music/loudness.json',JSON.stringify({method:'BS.1770 K-weighted integrated loudness; 400 ms blocks, 100 ms step; -70 LUFS absolute and -10 LU relative gate',targetPlaybackLUFS,masterVolume,tracks:results},null,2)+'\n');
} finally {
  await tab.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
