import fs from 'node:fs';
import {createWireframeServer} from './serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from './browser-harness.mjs';

const dir='checks/streamer/';
fs.mkdirSync(dir,{recursive:true});
const statePath=dir+'review-'+Date.now()+'.json';
const server=createWireframeServer({statePath,styleStatePath:statePath+'.style'});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await createBrowserHarness();
const {cdp,evaluate,input,click,navigate}=browser,checks=[];
function check(ok,name){checks.push({ok:Boolean(ok),name});if(!ok)throw Error(name);}
const size=width=>cdp('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
const self='保留自己的笔名';
const draft='保留自己的新笔名';
const exposed=async()=>evaluate(`(()=>{
 const phone=document.querySelector('#wr-phone');
 return phone.innerText+' '+[...phone.querySelectorAll('[aria-label],[title]')].map(el=>el.getAttribute('aria-label')+' '+el.getAttribute('title')).join(' ');
})()`);
const sampleNames=['玩家甲','玩家乙','玩家丙'];
const cleanOthers=async()=>{const text=await exposed();return sampleNames.every(name=>!text.includes(name));};
async function saveShot(name){
 const clip=await evaluate(`(()=>{const {x,y,width,height}=document.querySelector('#wr-phone').getBoundingClientRect();return {x,y,width,height,scale:1}})()`);
 const result=await cdp('Page.captureScreenshot',{format:'png',clip});
 fs.writeFileSync(dir+name+'.png',Buffer.from(result.data,'base64'));
}
async function openProfile(){
 await evaluate(`(()=>{
  const button=document.createElement('button');
  button.dataset.act='go';button.dataset.page='profile';
  document.querySelector('#wr-phone').append(button);button.click();
 })()`);
}
try{
 await size(1080);await browser.load(url+'#welcome');
 check(await evaluate(`document.querySelector('[data-act="toggle-streamer"]').getAttribute('aria-pressed')==='false'`),'mode is off initially');
 await input('#wf-name',self);await click('[data-act="save-profile"]');
 await navigate('room');await click('[data-act="demo-names"]');
 check((await exposed()).includes('玩家甲')&&(await exposed()).includes(self),'normal room shows player nicknames');
 await openProfile();await input('#wf-name',draft);
 await click('[data-act="toggle-streamer"]');await pause(600);
 check(await cleanOthers(),'toggle also redraws the room behind the profile dialog');
 check(await evaluate(`document.querySelector('#wf-name').value===${JSON.stringify(draft)}&&!document.querySelector('#wf-name').readOnly`),'own nickname stays editable and its draft survives toggle');
 let saved=JSON.parse(fs.readFileSync(statePath,'utf8')).playerData;
 check(saved.streamerMode===true&&saved.name===self,'mode saves immediately without committing an unfinished nickname');
 await click('[data-act="avatar"][data-index="5"]');
 check(await evaluate(`document.querySelector('#wf-name').value===${JSON.stringify(draft)}`),'changing own avatar leaves own nickname intact');
 await click('[data-act="save-profile"]');
 check((await exposed()).includes(draft)&&await cleanOthers(),'saving retains own nickname and masks opponents');
 const pages=await evaluate("[...document.querySelectorAll('#wr-screen-picker option')].map(el=>el.value)");
 for(const page of pages){
  await navigate(page);
  check(await cleanOthers(),'all player labels use role names · '+page);
 }
 for(const width of [320,390,1024]){
  await size(width);
  for(const page of ['welcome','profile']){
   await navigate(page);
   check(await evaluate(`(()=>{
    const input=document.querySelector('#wf-name'),button=document.querySelector('[data-act="toggle-streamer"]');
    const dialog=document.querySelector('.wf-floating'),phone=document.querySelector('#wr-phone');
    return button.getAttribute('aria-pressed')==='true'&&input.value===${JSON.stringify(draft)}&&!input.readOnly&&
      button.getBoundingClientRect().top>=input.getBoundingClientRect().bottom&&phone.scrollWidth<=phone.clientWidth+1&&
      (!dialog||dialog.getBoundingClientRect().height<=phone.clientHeight);
   })()`),'switch below editable name field fits · '+page+' at '+width);
   if(width===390)await saveShot(page+'-on');
  }
 }
 await size(1080);await navigate('room');await click('[data-act="demo-names"]');
 check(await evaluate(`[...document.querySelectorAll('.wf-list-row:has([data-bot]) strong')].map(el=>el.textContent).join(',')==='波西,米小洛'`),'opponents display names matching their avatar characters');
 await saveShot('room-on');await openProfile();await click('[data-act="toggle-streamer"]');
 await click('.wf-floating [aria-label="关闭"]');
 check((await exposed()).includes('玩家甲')&&(await exposed()).includes(draft),'turning mode off restores opponent nicknames and preserves self');
 await openProfile();await click('[data-act="toggle-streamer"]');await pause(600);
 await cdp('Page.reload');await pause(500);
 check(await evaluate(`document.querySelector('[data-act="toggle-streamer"]').getAttribute('aria-pressed')==='true'&&document.querySelector('#wf-name').value===${JSON.stringify(draft)}`),'setting and own nickname persist after reload');
 await navigate('room');await click('[data-act="demo-names"]');
 check(await cleanOthers()&&(await exposed()).includes(draft),'reloaded mode still hides opponent nicknames only');
 saved=JSON.parse(fs.readFileSync(statePath,'utf8')).playerData;
 check(saved.name===draft&&saved.streamerMode===true&&saved.avatar===5,'raw self nickname and avatar are stored without replacement');
 await navigate('home');await click('#gx-switch');await pause(450);
 check(await evaluate(`!window.TableStyle&&document.querySelector('.wf-top').textContent.includes(${JSON.stringify(draft)})`),'wire view keeps the same own nickname');
 await navigate('room');await click('[data-act="demo-names"]');
 check(await cleanOthers(),'wire view uses the same opponent name setting');
 check(!browser.errors.length,'no browser errors');
 console.log(JSON.stringify({passed:true,checks:checks.length,pages:pages.length}));
}catch(error){
 await browser.screenshot(dir+'failure.png');
 throw error;
}finally{
 fs.writeFileSync(dir+'report.json',JSON.stringify({checks,errors:browser.errors},null,2));
 await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
