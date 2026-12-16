import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createWireframeServer} from './serve-wireframes.mjs';
const directory=path.dirname(fileURLToPath(import.meta.url));
const temporaryRoot=path.resolve(os.tmpdir()),profile=fs.mkdtempSync(path.join(temporaryRoot,'codex-wireframe-editor-'));
const statePath=path.join(directory,'checks','editor-test-'+Date.now()+'.json');
const server=createWireframeServer({statePath});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`;
const browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--in-process-gpu','--no-sandbox','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const checks=[],errors=[];let socket;
try{
 let port;for(let i=0;i<100;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);break;}catch{await pause(100);}}
 if(!port)throw Error('Browser did not start');
 const targets=await(await fetch(`http://127.0.0.1:${port}/json`)).json();socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 let sequence=0;const waiting=new Map();socket.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id&&waiting.has(msg.id)){const p=waiting.get(msg.id);waiting.delete(msg.id);msg.error?p.reject(Error(JSON.stringify(msg.error))):p.resolve(msg.result);}else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{waiting.delete(id);reject(Error('Timeout: '+method));},10000);waiting.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const result=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
 const assert=(ok,name)=>{checks.push({passed:!!ok,name});if(!ok)throw Error(name);};
 const click=selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing '+${JSON.stringify(selector)});el.click();})()`);
 const navigate=async id=>{await evaluate(`(()=>{const el=document.querySelector('#wr-screen-picker');el.value=${JSON.stringify(id)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);await pause(10);};
 const input=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Emulation.setDeviceMetricsOverride',{width:1024,height:1200,deviceScaleFactor:1,mobile:false});await cdp('Page.navigate',{url});
 for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector('#we-tools'))`))break;await pause(30);}
 assert(await evaluate(`document.querySelectorAll('#we-tools [data-mode]').length===3`),'browse, comment and edit controls available');
 await click('[data-mode="edit"]');
 await evaluate(`(()=>{const el=[...document.querySelectorAll('#wr-phone .we-text')].find(el=>el.textContent==='开始一场对决');el.click();el.textContent='开始推理对决';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 assert(await evaluate(`document.querySelector('#wr-phone h1').textContent.includes('开始推理对决')`),'direct text editing changes the actual wireframe');
 await click('[data-edit-action="down"]');
 assert(await evaluate(`document.querySelector('#wr-phone .wf-content').firstElementChild.dataset.weBlock!=='block-0'`),'selected content block changes order');
 await input('#we-gap','22');
 await click('[data-mode="comment"]');
 await input('#we-comment-input','把这个入口放在第一优先级。');await click('[data-edit-action="comment"]');
 await input('#wr-note','页面意见可持久保存');
 await pause(700);
 const persisted=JSON.parse(fs.readFileSync(statePath,'utf8'));
 assert(Object.values(persisted.text.home).includes('开始推理对决'),'text edits saved to workspace JSON');
 assert(persisted.layout.home.gap===22&&persisted.layout.home.order[0]!=='block-0','spacing and block order saved to workspace JSON');
 assert(persisted.comments.length===1&&persisted.comments[0].anchor,'element annotation saved with an anchor');
 assert(persisted.widgetState.modelContent.notes['首页']==='页面意见可持久保存','original page review notes saved to workspace JSON');
 await cdp('Page.reload');for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector('#we-tools'))`))break;await pause(30);}
 assert(await evaluate(`document.querySelector('#wr-phone h1').textContent.includes('开始推理对决')`),'direct text edits restored after reload');
 assert(await evaluate(`document.querySelector('#we-comments').textContent.includes('把这个入口')&&document.querySelector('#wr-phone .we-has-comment')!==null`),'anchored annotation restored after reload');
 assert(await evaluate(`document.querySelector('#wr-phone .wf-content').style.gap==='22px'&&document.querySelector('#wr-phone .wf-content').firstElementChild.dataset.weBlock!=='block-0'`),'layout restored after reload');
 await click('[data-edit-action="reset"]');await pause(300);assert(await evaluate(`document.querySelector('#wr-phone h1').textContent.includes('开始一场对决')`),'restore original leaves review comments available');
 await click('[data-mode="browse"]');await click('[data-do="create-room"]');await pause(20);assert(await evaluate(`document.querySelector('#wr-screen-code').textContent.includes('房间准备')`),'original clickable flow works with editor wrappers');
 const pages=await evaluate(`[...document.querySelectorAll('#wr-screen-picker option')].map(el=>el.value)`);
 for(const width of [320,390,1024]){await cdp('Emulation.setDeviceMetricsOverride',{width,height:1200,deviceScaleFactor:1,mobile:false});for(const id of pages){await navigate(id);assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('#wr-phone').scrollWidth<=document.querySelector('#wr-phone').clientWidth+1`),`${id} editor layout at ${width}px`);}}
 await cdp('Emulation.setDeviceMetricsOverride',{width:1024,height:1200,deviceScaleFactor:1,mobile:false});await navigate('home');await click('[data-mode="edit"]');
 const screenshot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(directory,'checks','editable-preview.png'),Buffer.from(screenshot.data,'base64'));
 assert(errors.length===0,'no browser runtime errors');
 const report={passed:true,checks:checks.length,errors,details:checks};fs.writeFileSync(path.join(directory,'checks','editor-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,checks:checks.length,errors}));
}finally{
 if(socket)socket.close();browser.kill();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await pause(400);
 const resolved=path.resolve(profile);if(resolved.startsWith(temporaryRoot+path.sep)&&path.basename(resolved).startsWith('codex-wireframe-editor-'))try{fs.rmSync(resolved,{recursive:true,force:true});}catch{}
 for(const file of [statePath,statePath+'.tmp'])if(path.dirname(path.resolve(file))===path.join(directory,'checks'))try{fs.unlinkSync(file);}catch{}
}
