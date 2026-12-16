import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createWireframeServer} from './serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from './browser-harness.mjs';
const directory=path.dirname(fileURLToPath(import.meta.url)),output=path.join(directory,'checks','styles-v05');fs.mkdirSync(output,{recursive:true});
const statePath=path.join(output,'logic-test.json'),styleStatePath=path.join(output,'style-test.json');for(const file of [statePath,styleStatePath])if(fs.existsSync(file))fs.unlinkSync(file);
const server=createWireframeServer({statePath,styleStatePath});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url=`http://127.0.0.1:${server.address().port}/styles/`,browser=await createBrowserHarness(),{evaluate,click,input,cdp}=browser,checks=[];
const assert=(passed,name)=>{checks.push({passed:!!passed,name});if(!passed)throw Error(name);};
try{
 await browser.load(url);assert(await evaluate(`window.__wireframeApi==='/api/style-state'&&window.__wireframeWorkspace.revision===5`),'style review uses independent state');
 for(const width of [1440,1024,390]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:1250,deviceScaleFactor:1,mobile:false});
  for(const variant of ['style-a','style-b','style-c']){
   await click(`[data-style="${variant}"]`);await pause(220);await evaluate(`Promise.all([...document.querySelectorAll('#wr-phone img')].map(img=>img.decode()))`);
   const geometry=await evaluate(`(()=>{const sheet=document.querySelector('.sl-sheet'),ar=document.querySelector('.sl-ar-window'),hand=document.querySelector('.sl-hand-cards');return {overflow:document.documentElement.scrollWidth>innerWidth+1||sheet.scrollWidth>sheet.clientWidth+1,art:[...sheet.querySelectorAll('img')].every(img=>img.naturalWidth>0),blue:getComputedStyle(ar).borderColor,physical:getComputedStyle(sheet).getPropertyValue('--red').trim(),handFit:hand.scrollWidth<=hand.clientWidth+1};})()`);
   assert(!geometry.overflow&&geometry.handFit,`${variant} fits ${width}px`);assert(geometry.art,`${variant} renders actual card illustrations at ${width}px`);assert(geometry.blue!==geometry.physical,`${variant} separates red physical layer from blue AR`);
   await browser.screenshot(path.join(output,`${variant}-${width}.png`));
  }
 }
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1250,deviceScaleFactor:1,mobile:false});await click('[data-style="style-a"]');
 await click('[data-lab="select-card"][data-id="24"]');assert(await evaluate(`document.querySelectorAll('.sl-hand-card.selected').length===2&&document.querySelector('.sl-selected-count').textContent.includes('2')`),'hand selection updates style feedback');
 await click('[data-lab="blood"]');assert(await evaluate(`document.querySelector('.sl-effect').dataset.mode==='blood'`),'effect modes reorder readable content');
 await click('[data-lab="collapse"]');assert(await evaluate(`!document.querySelector('.sl-ar-window')&&document.querySelector('.sl-pending').textContent.includes('待完成')`),'AR window minimizes to pending edge dock');await click('[data-lab="expand"]');assert(await evaluate(`Boolean(document.querySelector('.sl-ar-window'))`),'AR restores from edge dock');
 await click('.sl-target-cue [data-lab="confirm"]');assert(await evaluate(`Boolean(document.querySelector('.sl-result-banner'))`),'confirmation plays result banner');await pause(3150);assert(await evaluate(`!document.querySelector('.sl-result-banner')`),'banner automatically leaves after three seconds');
 await click('#sl-texture');assert(await evaluate(`document.querySelector('.sl-sheet').classList.contains('no-texture')`),'texture can be disabled for reading comparison');await click('#sl-motion');assert(await evaluate(`document.querySelector('.sl-sheet').classList.contains('no-motion')`),'motion can be disabled');
 await click('[data-mode="comment"]');await evaluate(`[...document.querySelectorAll('.sl-target-cue .we-text')].find(el=>el.textContent==='身份替换').click()`);await input('#we-comment-input','测试荧蓝信息层');await click('[data-edit-action="comment"]');await pause(350);const review=JSON.parse(fs.readFileSync(styleStatePath,'utf8'));assert(review.comments.some(c=>c.body==='测试荧蓝信息层'&&c.page==='style-a'),'comments are saved per style variant');assert(!fs.existsSync(statePath),'style comments leave logic review untouched');
 await click('[data-comment-action="delete"]');await click('[data-edit-action="undo-delete"]');await pause(300);assert(await evaluate(`document.querySelectorAll('.we-comment').length===1`),'style comments support delete and undo');
 await click('[data-mode="edit"]');await evaluate(`(()=>{const el=[...document.querySelectorAll('.sl-target-cue .we-text')].find(el=>el.textContent==='身份替换');el.textContent='测试文案';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);await pause(350);assert(Object.values(JSON.parse(fs.readFileSync(styleStatePath,'utf8')).text['style-a']).includes('测试文案'),'style text can be directly edited');
 assert(browser.errors.length===0,'no browser runtime errors');fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({passed:true,checks:checks.length,variants:3,errors:browser.errors,details:checks},null,2));console.log(JSON.stringify({passed:true,checks:checks.length,variants:3,errors:browser.errors}));
}catch(error){await browser.screenshot(path.join(output,'failure.png'));console.log(JSON.stringify({lastCheck:checks.at(-1),errors:browser.errors}));throw error;}
finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));for(const file of [statePath,styleStatePath])if(fs.existsSync(file))fs.unlinkSync(file);}
