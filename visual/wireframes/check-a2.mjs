import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createBrowserHarness,pause} from './browser-harness.mjs';
import {createWireframeServer} from './serve-wireframes-v05.mjs';

const out=path.join(path.dirname(fileURLToPath(import.meta.url)),'checks','a2');
fs.mkdirSync(out,{recursive:true});
const styleStatePath=path.join(out,'style-test-'+process.pid+'.json');
const statePath=path.join(out,'game-test-'+process.pid+'.json');
const server=createWireframeServer({styleStatePath,statePath});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await createBrowserHarness(),{cdp,evaluate,click,input}=browser;
const expect=(yes,label)=>{if(!yes)throw Error(label);checks.push(label)};
const checks=[];
const resize=(width,height=1250)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile:false,deviceScaleFactor:1});
const styleState=()=>JSON.parse(fs.readFileSync(styleStatePath,'utf8'));
const decode=()=>evaluate("Promise.all([...document.querySelectorAll('.ap-world img')].map(e=>e.decode()))");
async function boardShot(file){
 await decode();await pause(300);
 const clip=await evaluate("(()=>{const {x,y,width,height}=document.querySelector('.ap-world').getBoundingClientRect();return {x:x+scrollX,y:y+scrollY,width,height,scale:1}})()");
 const raw=await cdp('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:false});
 fs.writeFileSync(path.join(out,file+'.png'),Buffer.from(raw.data,'base64'));
}

// Executed inside the page. Use document coordinates so intentional phone navigation does not count as layout movement.
async function verifyPositions(){
 const root=document.getElementById('wr-phone');
 const q=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
 function positions(selector){
  return all(selector).map(el=>{
   const b=el.getBoundingClientRect();
   return [b.x+scrollX,b.y+scrollY,b.width,b.height].map(v=>v.toFixed(2)).join(',');
  }).join('|');
 }
 const fixed='.ap-world,.ap-compare-place,.ap-reading,.ap-modes,.ap-held,.ap-stack,.ap-return,.ap-spec,.ap-copy';
 const geometry=positions(fixed),base=positions('.ap-comparison footer');
 const issues=new Set();
 const hand=id=>'.ap-held[data-id="'+id+'"]';
 const steps=['.ap-revealed',hand(24),'[data-study=blood]',hand(26),hand(6),
  '[data-study=advance]','[data-study=min]','[data-study=expand]','[data-study=advance]',
  '.ap-revealed',hand(6),hand(26),hand(24),hand(1),'[data-study=submit]','[data-study=new]',
  '[data-study=interrupt]','[data-study=new]'];
 for(const step of ['initial',...steps]){
  if(step!=='initial'){ q(step).click();await Promise.resolve(); }
  if(geometry!==positions(fixed))issues.add('moved at '+step);
  if(q('.ap-comparison')&&positions('.ap-comparison footer')!==base)issues.add('footer moved at '+step);
  for(const el of all('.ap-glass button,.ap-modes,.ap-comparison,.ap-match,.ap-spec,.ap-reading,.ap-reading header,.ap-copy,.ap-coverage,.ap-support,.ap-spec-q,.ap-vs')){
   if(el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1)issues.add('overflow '+el.className+' at '+step);
  }
  for(const el of all('.ap-glass footer .we-text')){
   if(el.getBoundingClientRect().height>25)issues.add('wrapped label '+el.textContent);
  }
 }
 return [...issues];
}

try{
 await browser.load('http://127.0.0.1:'+server.address().port+'/styles/');
 expect(await evaluate("document.querySelector('#wr-screen-picker').value==='style-a2'&&window.__wireframeApi==='/api/style-state'"),'A+ opens with its own review store');
 for(const width of [320,360,390,415,490,525,620,715,724,900,965,970,1000,1040,1120,1240,1320,1440]){
  await resize(width,1650);
  await decode();
  const g=await evaluate(`(()=>{
    const rect=el=>el.getBoundingClientRect(),q=s=>[...document.querySelectorAll(s)];
    const world=rect(q('.ap-world')[0]),glass=q('.ap-reading,.ap-comparison');
    return {
     planar:glass.every(el=>getComputedStyle(el).transform==='none'&&getComputedStyle(el).borderRadius==='0px'),
     art:q('.ap-world img').length===8&&q('.ap-world img').every(el=>el.naturalWidth>0),
     fits:document.documentElement.scrollWidth<=innerWidth+1&&glass.every(el=>el.scrollWidth<=el.clientWidth+1),
     reachable:q('.ap-world button').filter(el=>el.offsetWidth).every(el=>{
      const b=rect(el),x=b.left+b.width/2,y=b.top+b.height/2;
      return x>=world.left&&x<=world.right&&y>=world.top&&y<=world.bottom&&(y>=innerHeight||el.contains(document.elementFromPoint(x,y)))
     })
    }
  })()`);
  for(const [key,pass] of Object.entries(g))expect(pass,key+' at '+width);
  const stable=await evaluate('('+verifyPositions.toString()+')()');
  expect(!stable.length,'stable controls at '+width+'px '+stable.join(', '));
 }
 await resize(1360,1700);await boardShot('black-red');
 expect(await evaluate("Array.from(document.querySelectorAll('.ap-world img')).every(e=>new URL(e.src).pathname.startsWith('/card-face/')&&e.naturalWidth===1024&&e.naturalHeight===1536)"),'full framed artwork in every slot');
 expect(await evaluate("Array.from(document.querySelectorAll('.ap-spec-q .quality')).map(el=>el.style.getPropertyValue('--q')).join() === '#FFD43B,#467DFF'&&document.querySelectorAll('.ap-spec-q .quality svg').length===2"),'original observation and deduction badges');
 expect(await evaluate("document.querySelectorAll('.ap-effect').length===1&&document.querySelector('.ap-effect').textContent===MYSTERY_CARDS.find(c=>c.id===1).normal"),'only normal effect by default');
 expect(await evaluate("[...document.querySelectorAll('.ap-glass')].every(el=>parseFloat(getComputedStyle(el).borderTopWidth)===3&&getComputedStyle(el).backgroundColor.startsWith('rgba('))"),'three pixel translucent projections');
 await click('#ap-plain');
 expect(await evaluate("getComputedStyle(document.querySelector('.ap-reading')).visibility==='hidden'&&getComputedStyle(document.querySelector('.ap-paper')).visibility==='visible'"),'hide projections only');
 await boardShot('black-red-table');
 await click('#ap-plain');
 await click('[data-study=blood]');
 expect(await evaluate("document.querySelectorAll('.ap-effect').length===1&&document.querySelector('.ap-effect').textContent===MYSTERY_CARDS.find(c=>c.id===1).blood&&document.querySelector('.ap-modes [aria-selected=true]').textContent==='血染'"),'only the active blood effect is shown');
 await evaluate("document.getElementById('ap-mode-blood').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");
 expect(await evaluate("document.querySelector('.ap-effect').textContent===MYSTERY_CARDS.find(c=>c.id===1).normal&&document.activeElement.id==='ap-mode-normal'"),'switch effects with the keyboard');
 await click('.ap-proj-row[data-id="22"]');
 expect(await evaluate("document.querySelector('.ap-reading h2').textContent==='伪造证据'"),'read an opponent card');
 await click('[data-study=min]');
 expect(await evaluate("!!document.querySelector('.ap-dock')&&!document.querySelector('.ap-comparison')"),'minimize');
 await click('[data-study=expand]');
 await click('[data-study=advance]');await click('[data-study=advance]');
 await click('.ap-held[data-id="6"]');await click('.ap-held[data-id="26"]');
 expect(await evaluate("document.querySelectorAll('.ap-selected').length===2&&!document.querySelector('.ap-held.ap-viewed')&&!document.querySelector('.ap-missing')"),'selected cards and sufficient support');
 await boardShot('black-red-support');
 await click('[data-study=submit]');
 expect(await evaluate("document.querySelector('.ap-result').textContent==='完全侦破'"),'success');
 await pause(3150);
 expect(await evaluate("!document.querySelector('.ap-result')"),'three second notice');
 await click('[data-study=new]');
 await click('[data-lab=reset]');
 await click('#sl-motion');
 await resize(390,844);
 await click('.ap-held[data-id="6"]');await pause(100);
 expect(await evaluate("document.querySelector('.ap-reading h2').textContent==='伪造死亡时间'&&document.querySelector('.ap-reading').getBoundingClientRect().bottom<=innerHeight"),'phone jumps to card details');
 await click('.ap-return');await pause(100);
 expect(await evaluate("document.querySelector('.ap-comparison').getBoundingClientRect().top>=0"),'phone returns to comparison');

 await resize(1360);await click('[data-lab=reset]');
 await click('[data-mode=comment]');await click('.ap-reading h2 .we-text');
 await input('#we-comment-input','测试投影');await click('[data-edit-action=comment]');await pause(400);
 expect(styleState().comments.some(c=>c.page==='style-a2'&&c.anchor&&c.body==='测试投影'),'anchored comment on A+');
 await click('.ap-held[data-id="1"] img');
 await input('#we-comment-input','测试成品卡面');await click('[data-edit-action=comment]');await pause(400);
 const imageNote=styleState().comments.find(c=>c.body==='测试成品卡面');
 expect(imageNote?.scope==='element'&&imageNote.anchor.includes('@a2.held.1')&&imageNote.anchorLabel==='手牌 · 身份替换','image comments bind to the chosen card');
 await click('[data-comment-action="locate"][data-id="'+imageNote.id+'"]');
 expect(await evaluate("document.querySelector('.ap-held img.we-anchor-selected')?.alt==='身份替换'"),'image comment locates the same card');
 await click('[data-mode=edit]');
 await evaluate("(()=>{const el=document.querySelector('.ap-reading h2 .we-text');el.textContent='测试卡名';el.dispatchEvent(new Event('input',{bubbles:true}))})()");
 await pause(400);
 expect(Object.values(styleState().text['style-a2']).includes('测试卡名'),'edit saved');
 await click('[data-mode=browse]');await click('[data-style=style-a]');
 expect(await evaluate("!document.querySelector('#wr-phone').textContent.includes('测试卡名')"),'A is unchanged');
 await click('[data-style=style-a2]');
 expect(await evaluate("document.querySelector('.ap-reading h2').textContent==='测试卡名'"),'edits survive switching tabs');
 expect(!fs.existsSync(statePath),'no game review written');
 expect(browser.errors.length===0,'no page errors');
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({passed:true,checks},null,2));
 console.log({passed:true,checks:checks.length});
}catch(error){
 await browser.screenshot(path.join(out,'failure.png'));console.error(browser.errors);throw error;
}finally{
 await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 for(const file of [styleStatePath,statePath])if(fs.existsSync(file))fs.unlinkSync(file);
}
