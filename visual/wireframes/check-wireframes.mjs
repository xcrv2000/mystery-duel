import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import vm from 'node:vm';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const source=fs.readFileSync(path.join(directory,'ia-wireframes-v01.html'),'utf8');
const code=source.slice(source.indexOf('<script>')+8,source.lastIndexOf('</script>'));
new vm.Script(code);console.log('JavaScript syntax passed.');
const temporaryRoot=path.resolve(os.tmpdir());
const profile=fs.mkdtempSync(path.join(temporaryRoot,'codex-wireframes-'));
const errors=[],checks=[];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const server=http.createServer((req,res)=>{if(req.url!=='/'&&req.url!=='/index.html'){res.writeHead(204);res.end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(directory,'index.html')));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const chrome=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--in-process-gpu','--no-sandbox','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
try{
 let debuggingPort;
 for(let i=0;i<100;i++){try{debuggingPort=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);break;}catch{await sleep(100);}}
 if(!debuggingPort)throw Error('Chrome debugging port did not start');
 const targets=await (await fetch(`http://127.0.0.1:${debuggingPort}/json`)).json();
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 let nextId=0;const pending=new Map();
 socket.addEventListener('error',event=>console.log('WebSocket error: '+event.message));
 socket.addEventListener('close',event=>console.log('WebSocket closed: '+event.code));
 socket.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id){const p=pending.get(data.id);if(p){pending.delete(data.id);data.error?p.reject(Error(JSON.stringify(data.error))):p.resolve(data.result);}}else if(data.method==='Runtime.exceptionThrown')errors.push(data.params.exceptionDetails.text+': '+(data.params.exceptionDetails.exception?.description||''));else if(data.method==='Log.entryAdded'&&data.params.entry.level==='error')errors.push(data.params.entry.text);});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;const deadline=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},10000);pending.set(id,{resolve:v=>{clearTimeout(deadline);resolve(v);},reject:e=>{clearTimeout(deadline);reject(e);}});socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const assert=(condition,name)=>{checks.push({name,passed:!!condition});if(!condition)throw Error('Failed: '+name);};
 const click=async selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing '+${JSON.stringify(selector)});if(el.disabled)throw Error('Disabled '+${JSON.stringify(selector)});el.click();return true;})()`);
 const navigate=async id=>evaluate(`(()=>{const select=document.querySelector('#wr-screen-picker');select.value=${JSON.stringify(id)};select.dispatchEvent(new Event('change',{bubbles:true}));return document.querySelector('#wr-screen-code').textContent;})()`);
 const input=async(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 console.log('Connected to browser: '+(await cdp('Browser.getVersion')).product);
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Log.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1024,height:1000,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`});
 for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector('#wr-phone h1'))`))break;await sleep(50);}
 const pages=await evaluate(`[...document.querySelectorAll('#wr-screen-picker option')].map(x=>x.value)`);
 assert(pages.length===34,'34 screens and states registered');
 for(const width of [320,390,1024]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  for(const id of pages){await navigate(id);const metrics=await evaluate(`(()=>{const phone=document.querySelector('#wr-phone'),footer=phone.querySelector('.wf-footer');return {screen:phone.innerText.length,outerOverflow:document.documentElement.scrollWidth>innerWidth+1,phoneOverflow:phone.scrollWidth>phone.clientWidth+1,footerVisible:!footer||footer.getBoundingClientRect().bottom<=phone.getBoundingClientRect().bottom+1};})()`);assert(metrics.screen>20&&!metrics.outerOverflow&&!metrics.phoneOverflow&&metrics.footerVisible,`${id} layout at ${width}px`);}
  console.log('All screen layouts passed at '+width+'px.');
 }
 await cdp('Emulation.setDeviceMetricsOverride',{width:1024,height:1000,deviceScaleFactor:1,mobile:false});
 await navigate('welcome');await click('[data-do="save-profile"]');assert((await evaluate(`document.querySelector('#wf-error').textContent`)).includes('笔名'),'empty nickname validation');
 await input('#wf-name','线框验收员');await click('[data-do="save-profile"]');assert((await evaluate(`document.querySelector('#wr-screen-code').textContent`)).includes('首页'),'identity to home');
 await click('[data-do="create-room"]');await click('[data-do="ready"]');await click('[data-do="start-game"]');await click('[data-do="finish-setup"]');await click('[data-do="demo-setup-done"]');assert((await evaluate(`document.querySelector('#wr-screen-code').textContent`)).includes('自由行动'),'room setup and battle path');
 await click('[data-do="demo-reset"]');await click('[data-do="hand-card"][data-index="0"]');assert((await evaluate(`document.querySelector('#wr-phone').innerText`)).includes('当前生效效果'),'hand opens rule-first detail');await click('[data-do="use-investigate"]');await click('[data-do="select-target"][data-index="0"]');await click('[data-do="opponent"][data-index="1"]');assert(await evaluate(`document.querySelector('[data-do="submit-target"]').disabled`),'switching opponent clears only target');await click('[data-do="opponent"][data-index="0"]');await click('[data-do="select-target"][data-index="0"]');await click('[data-do="submit-target"]');
 assert(!await evaluate(`Boolean(document.querySelector('[data-do="interrupt"]'))`),'no interruption before success window');await click('[data-do="next-phase"]');await click('[data-do="next-phase"]');await click('[data-do="next-phase"]');assert(await evaluate(`Boolean(document.querySelector('[data-do="interrupt"]'))`),'interruption only after resolving success');await click('[data-do="continue-investigation"]');
 assert(!await evaluate(`document.querySelector('#wr-phone').innerText.includes('伪造死亡时间')`),'investigation card excluded from support');await click('[data-do="minimize-investigation"]');assert(!await evaluate(`Boolean(document.querySelector('[data-do="end-turn"]'))`),'viewing table cannot end committed investigation');await click('[data-do="resume-investigation"]');assert((await evaluate(`document.querySelector('#wr-screen-code').textContent`)).includes('佐证'),'viewing table preserves current input');await click('[data-do="submit-support"]');assert((await evaluate(`document.querySelector('#wr-phone h1').textContent`)).includes('失败'),'zero support accepted and fails example');
 await click('[data-do="demo-reset"]');await navigate('support');await click('[data-support="1"]');await click('[data-support="2"]');await click('[data-do="submit-support"]');assert((await evaluate(`document.querySelector('#wr-phone h1').textContent`)).includes('完全侦破'),'multiple supports cover all requirements');await click('[data-do="finish-investigation"]');assert((await evaluate(`document.querySelector('#wr-phone').innerText`)).includes('叙述中的身份误认'),'blood support remains in hand');
 await click('[data-do="demo-disconnect"]');await click('[data-do="retry-connection"]');assert((await evaluate(`document.querySelector('#wr-screen-code').textContent`)).includes('自由行动'),'reconnect returns to original task');
 await navigate('editor');await click('[data-do="minus"][data-id="1"]');await click('[data-do="plus"][data-id="2"]');await click('[data-do="go"][data-id="copies"]');await click('[data-do="blood"][data-index="0"]');await click('[data-do="back"]');await click('[data-do="save-deck"]');assert((await evaluate(`document.querySelector('#wr-screen-code').textContent`)).includes('本地卡组'),'edit copies blood and save path');
 await navigate('import');await input('#wf-share','bad input');await click('[data-do="import-deck"]');assert((await evaluate(`document.querySelector('#wf-error').textContent`)).includes('格式'),'import validation error');
 await navigate('effectorder');const before=await evaluate(`document.querySelector('#wr-phone .wf-list-row strong').textContent`);await click('[data-do="order-down"][data-index="0"]');const after=await evaluate(`document.querySelector('#wr-phone .wf-list-row strong').textContent`);assert(before!==after,'ordering changes actual list');
 await navigate('menu');await click('[data-do="go"][data-id="surrender"]');await click('[data-do="confirm-surrender"]');assert((await evaluate(`document.querySelector('#wr-phone').innerText`)).includes('原对局仍在继续'),'surrender produces personal elimination');
 await navigate('home');await click('[data-review-action="map"]');assert(await evaluate(`document.querySelectorAll('.wr-map-node').length===34`),'clickable atlas contains every screen');await click('[data-review-page="home"]');
 await evaluate(`window.openai={setWidgetState:async value=>{window.__wireframeSnapshot=value;}}`);
 for(const id of pages){await navigate(id);await input('#wr-note','界面层级验收'.repeat(16).slice(0,100));}
 const snapshot=await evaluate(`({bytes:new TextEncoder().encode(JSON.stringify(window.__wireframeSnapshot)).length,notes:Object.keys(window.__wireframeSnapshot.modelContent.notes).length})`);
 assert(snapshot.bytes<16384&&snapshot.notes===34,'all review notes fit host state budget');
 await evaluate(`window.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{widgetState:window.__wireframeSnapshot}}}))`);
 assert((await evaluate(`document.querySelector('#wr-note').value`)).startsWith('界面层级验收'),'review notes restore from saved host state');
 await cdp('Page.reload');for(let i=0;i<100;i++){if(await evaluate(`Boolean(document.querySelector('#wr-phone h1'))`))break;await sleep(30);}
 fs.mkdirSync(path.join(directory,'checks'),{recursive:true});
 for(const id of ['home','battle','card','support']){await navigate(id);const screenshot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(directory,'checks',id+'.png'),Buffer.from(screenshot.data,'base64'));}
 assert(errors.length===0,'no browser runtime errors');
 const report={passed:checks.every(c=>c.passed),screens:pages.length,checks:checks.length,browserErrors:errors,details:checks};
 fs.writeFileSync(path.join(directory,'checks','report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({passed:report.passed,screens:report.screens,checks:report.checks,browserErrors:errors,screenshots:['home','battle','card','support']}));
}finally{
 if(socket)socket.close();chrome.kill();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await sleep(500);
 const resolvedProfile=path.resolve(profile);
 if(resolvedProfile.startsWith(temporaryRoot+path.sep)&&path.basename(resolvedProfile).startsWith('codex-wireframes-')){try{fs.rmSync(resolvedProfile,{recursive:true,force:true});}catch{}}
}
