import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const exe='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const out=path.join(root,'visual/prototypes/screens-v01');fs.mkdirSync(out,{recursive:true});
const selected=process.argv[2];
const jobs=selected?[{key:selected,w:390,h:844}]:['battle','card','setup','investigation','support','home','room','deck','result'].map(key=>({key,w:390,h:844})).concat([{key:'battle',w:360,h:640},{key:'support',w:360,h:640},{key:'card',w:360,h:640},{key:'battle',w:430,h:932}]);
async function shot(job){
 const url=pathToFileURL(path.join(root,'visual/prototypes/手机竖屏UI-v01.html'));url.search='?shot=1&screen='+job.key+'&w='+job.w+'&h='+job.h;
 const output=path.join(out,`${job.key}-${job.w}x${job.h}.png`);
 const profile=path.join(root,'visual/render-work/ui-profile-'+process.pid+'-'+job.key+'-'+job.w);
 const child=spawn(exe,['--headless','--no-sandbox','--disable-gpu','--disable-crash-reporter','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--allow-file-access-from-files','--hide-scrollbars','--force-device-scale-factor=1','--run-all-compositor-stages-before-draw','--virtual-time-budget=1400',`--user-data-dir=${profile}`,`--window-size=${job.w},${job.h}`,`--screenshot=${output}`,url.href],{windowsHide:true,stdio:'ignore'});
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>{child.kill();reject(new Error('Screenshot timed out: '+job.key))},45000);child.once('error',reject);child.once('close',code=>{clearTimeout(t);code===0?resolve():reject(new Error('Browser exit '+code))});});
 if(!fs.existsSync(output))throw new Error('Missing '+output);console.log('Rendered '+path.basename(output));
}
let next=0;await Promise.all(Array.from({length:2},async()=>{while(next<jobs.length){const job=jobs[next++];await shot(job);}}));
