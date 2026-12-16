import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
export const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function createBrowserHarness({profileDirectory}={}){
 const root=path.resolve(os.tmpdir()),profile=profileDirectory || fs.mkdtempSync(path.join(root,'codex-wireframe-v02-'));
 if(profileDirectory)fs.rmSync(path.join(profile,'DevToolsActivePort'),{force:true});
 const child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--in-process-gpu','--no-sandbox','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<100;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);break;}catch{await pause(100);}}
 if(!port){child.kill();throw Error('Browser did not start');}
 const targets=await(await fetch(`http://127.0.0.1:${port}/json`)).json(),socket=new WebSocket(targets.find(target=>target.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 const waiting=new Map(),errors=[];let seq=0;
 socket.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.id&&waiting.has(message.id)){const item=waiting.get(message.id);waiting.delete(message.id);message.error?item.reject(Error(JSON.stringify(message.error))):item.resolve(message.result);}else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{waiting.delete(id);reject(Error('CDP timeout: '+method));},10000);waiting.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
 const click=selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing '+${JSON.stringify(selector)});if(el.disabled)throw Error('Disabled '+${JSON.stringify(selector)});el.click();})()`);
 const input=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing input '+${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 const navigate=async id=>{await evaluate(`(()=>{const el=document.querySelector('#wr-screen-picker');el.value=${JSON.stringify(id)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);await pause(10);};
 async function load(url){await cdp('Page.navigate',{url});for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector('#we-tools'))`))return;await pause(30);}throw Error('Page did not initialize');}
 async function screenshot(file){const result=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(file,Buffer.from(result.data,'base64'));}
async function close({force=false}={}){if(!force)try{await cdp('Browser.close');}catch{}socket.close();child.kill();await pause(400);const absolute=path.resolve(profile);if(!profileDirectory&&absolute.startsWith(root+path.sep)&&path.basename(absolute).startsWith('codex-wireframe-v02-'))try{fs.rmSync(absolute,{recursive:true,force:true});}catch{}}
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Emulation.setDeviceMetricsOverride',{width:1024,height:1200,deviceScaleFactor:1,mobile:false});return {cdp,evaluate,click,input,navigate,load,screenshot,close,errors};
}
