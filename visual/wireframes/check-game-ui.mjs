import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createWireframeServer} from './serve-wireframes-v05.mjs';
import {createBrowserHarness,pause} from './browser-harness.mjs';

const dir=fileURLToPath(new URL('./checks/game/',import.meta.url));
fs.mkdirSync(dir,{recursive:true});
const statePath=dir+'review-'+Date.now()+'.json';
const server=createWireframeServer({statePath,styleStatePath:statePath+'.style'});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await createBrowserHarness();
const {evaluate,click,navigate,cdp,input}=browser;
const checks=[];
function check(ok,description){
 checks.push({ok:Boolean(ok),description});
 if(!ok)throw new Error(description);
}
const size=(width,height=1100)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
async function ready(){
 await evaluate(`Promise.all([...document.images].filter(n=>n.loading!=='lazy'||n.getBoundingClientRect().top<innerHeight).map(n=>n.decode()))`);
 await pause(165);
}
async function photograph(page){
 await ready();
 const clip=await evaluate(`(()=>{const {x,y,width,height}=document.querySelector('#wr-phone').getBoundingClientRect();return {x,y,width,height,scale:1}})()`);
 const screenshot=await cdp('Page.captureScreenshot',{format:'png',clip});
 fs.writeFileSync(dir+page+'.png',Buffer.from(screenshot.data,'base64'));
}
async function overview(pages){
 const cards=pages.map(page=>'<img src="data:image/png;base64,'+fs.readFileSync(dir+page+'.png').toString('base64')+'" width="301" height="549">');
 await size(1274,577);
 await cdp('Page.setDocumentContent',{
  frameId:(await cdp('Page.getFrameTree')).frameTree.frame.id,
  html:'<!doctype html><body style="background:#272629;margin:14px;display:flex;gap:14px">'+cards.join('')+'</body>'
 });
 await ready();
 await browser.screenshot(dir+'overview.png');
}
try{
 // Test multibyte characters spanning request chunks in the isolated review file.
 const example='牌背与成就'.repeat(12000);
 const seed={version:1,revision:5,updatedAt:1,text:{},layout:{},comments:[],sample:example};
 const uploaded=await fetch(url+'api/state',{method:'POST',body:JSON.stringify(seed)});
 check(uploaded.ok&&JSON.parse(fs.readFileSync(statePath,'utf8')).sample===example,'long Chinese notes survive streaming');
 fs.writeFileSync(statePath,JSON.stringify({...seed,sample:''}));
 await size(1080);
 await browser.load(url+'#home');
 await navigate('cardbacks');
 check(await evaluate(`document.querySelectorAll('.wf-owned-backs [data-unlocked="false"]').length===2`),'locked before the first achievement visit');
 await photograph('cardbacks-locked');
 await navigate('editor');await click('[data-act="toggle-back-picker"]');
 check(await evaluate(`document.querySelectorAll('.wf-back-options button:disabled').length===2`),'unearned patterns are unavailable');
 const pages=await evaluate(`[...document.querySelectorAll('#wr-screen-picker option')].map(el=>el.value)`);
 check(pages.length===39,'complete review picker');
 for(const page of pages){
  await navigate(page);
  await photograph(page);
  check(await evaluate(`(()=>{
    const p=document.querySelector('#wr-phone');
    return document.body.classList.contains('game-review')&&location.hash==='#'+p.dataset.active&&
      p.dataset.active===${JSON.stringify(page)}&&!p.querySelector('.back img,[src^="/card-art/"]')&&
      [...p.querySelectorAll('[data-we-media]')].filter(el=>!el.closest('[inert]')).every(el=>el.dataset.weKey);
  })()`),'A+ screen, card assets, hidden cards and anchors · '+page);
 }
 await navigate('updates');
 check(await evaluate(`[...document.querySelectorAll('.wf-release h3')].map(el=>el.innerText).join(',')==='v1.0,v0.9,v0.8,v0.7,v0.6,v0.5,v0.4,v0.3,v0.2,v0.1'`),'newest release first');
 await navigate('cardbacks');
 check(await evaluate(`document.querySelectorAll('.wf-owned-backs [data-unlocked=true]').length===5&&document.querySelector('[data-card-back=seal]').closest('article').dataset.unlocked==='false'`),'three new backs are available and only the visit reward unlocks');
 await navigate('editor');
 await evaluate("document.querySelector('.wf-content').scrollTop=2980");
 const top=()=>evaluate("document.querySelector('.wf-page .wf-content').scrollTop");
 const position=await top();
 await photograph('deckblood');
 const state35=()=>evaluate(`document.querySelector('[data-ui="card-row.35"]').dataset.inDeck`);
 check(position>1000&&await state35()==='blood','blood row at bottom of collection');
 for(const [action,state] of [['version','normal'],['minus','normal'],['minus','none'],['plus','normal'],['version','blood']]){
  await click(`[data-act="${action}"][data-id="35"]`);
  check(await top()===position&&await state35()===state,'retain scroll and update row · '+action+' to '+state);
 }
 await click('[data-act="library-card"][data-id="35"]');await click('.wf-floating [aria-label="关闭"]');
 check(await top()===position,'restore scroll after detail');
 await navigate('grave');
 const graveSource=await evaluate("document.querySelector('.wf-grave-art').src");
 await click('.wf-grave-art');
 check(await evaluate("document.querySelector('.wf-floating .wf-card-art').src")===graveSource,'grave image opens its own detail');
 await click('.wf-floating [aria-label="关闭"]');
 check(await evaluate("location.hash==='#grave'"),'detail returns to grave');
 await navigate('battle');await click('[data-act="demo-stacks"]');await photograph('stacks');
 const snapshot=()=>evaluate(`[...document.querySelectorAll('.south .vr-table-card,.vr-hand-card')].map(el=>el.dataset.key).join(',')`);
 const original=await snapshot();
 await click('[data-act="demo-eliminated"]');await click('[data-act="spectate"]');
 check(await snapshot()===original&&await evaluate("location.hash==='#spectator'&&!document.querySelector('.north .vr-table-card.face')"),'actual elimination preserves the original scene and hand instance keys');
 await click('[data-hand-key]');
 check(await evaluate(`!!document.querySelector('.card-detail')&&!document.querySelector('[data-act="use-place"],[data-act="use-investigate"]')`),'hand details are read-only after elimination');
 await click('.wf-floating [aria-label="关闭"]');await click('.south .vr-table-card');
 check(await evaluate(`document.querySelectorAll('.wf-scene-thumbnail img').length===7`),'own pile opens full scene in spectator view');
 await click('.wf-floating [aria-label="关闭"]');await click('[data-act="opponent"][data-index="1"]');
 check(await snapshot()===original,'spectating another opponent does not move the lower half of the table');
 for(const width of [320,360,390,1024]){
  await size(width);
  await navigate('battle');
  check(await evaluate(`(()=>{
    const hand=document.querySelector('.vr-hand-scroll');
    const stacks=[...document.querySelectorAll('.north .vr-stack-inner')];
    return getComputedStyle(hand).overflowX==='auto'&&hand.querySelectorAll('img.gx-card').length===5&&
      [...hand.querySelectorAll('.gx-hand-face img')].every(n=>n.getBoundingClientRect().width>=70&&n.getBoundingClientRect().height>=105)&&
      stacks.every(n=>n.lastElementChild.getBoundingClientRect().top<n.firstElementChild.getBoundingClientRect().bottom);
  })()`),'larger intact card faces and overlapping stacks · '+width);
  await click('.north .vr-table-card');
  check(await evaluate(`location.hash==='#scene'&&!document.querySelector('.wf-scene-thumbnail img')`),'direct hit on a hidden stack opens D02 · '+width);
  await click('.wf-floating [aria-label="关闭"]');
  await click('[data-act="demo-stacks"]');
  check(await evaluate(`['north','south'].every(side=>{
   const [long,,four]=document.querySelectorAll('.'+side+' .vr-column');
   const cards=[...four.querySelectorAll('.vr-table-card')].map(el=>el.getBoundingClientRect());
   const axis=side==='north'?'top':'left';
   return cards.length===5&&cards.every((rect,i)=>i===0||rect[axis]>cards[i-1][axis])&&
     !four.querySelector('.vr-fold')&&long.querySelector('.vr-fold').innerText.includes('5');
  })`),'four fully spread, six folded · '+width);
  await navigate('tricktarget');
  check(await evaluate(`document.querySelector('.ar-action-text').innerText.includes('收回手牌')&&document.querySelector('.ar-target-cue').getBoundingClientRect().bottom<document.querySelector('.south').getBoundingClientRect().top`),'trick cue leaves own table free · '+width);
  await navigate('battle');
  const first=await evaluate("document.querySelector('[data-hand-key]').dataset.handKey");
  await click('[data-hand-key]');
  const controls=`[...document.querySelectorAll('.wf-floating [data-act="detail-mode"],.wf-floating [data-act="use-investigate"]')].map(el=>[el.offsetTop,el.offsetHeight])`;
  const initial=await evaluate(controls);
  await click('[data-act="detail-mode"][data-blood="true"]');
  check(JSON.stringify(initial)===JSON.stringify(await evaluate(controls))&&await evaluate(`document.querySelectorAll('.wf-effect:not([hidden])').length===1&&document.querySelector('.wf-effect.active').dataset.ui==='card.blood'`),'fixed action positions and single effect · '+width);
  await click('[data-act="use-investigate"]');
  check(first===await evaluate("document.querySelector('.source-selected').dataset.handKey"),'preview leaves the card in play unchanged · '+width);
  const cue=await evaluate("document.querySelector('.ar-target-cue').getBoundingClientRect().height");
  await click('.north .vr-table-card');
  check(await evaluate(`document.querySelector('.ar-target-cue').getBoundingClientRect().height===${cue}&&document.querySelector('.ar-action-text').innerText.includes('识破')&&!document.querySelector('.ar-action-rule')`),'action instructions and stable confirmation · '+width);
  await navigate('scene');
  check(await evaluate(`!document.querySelector('.targetable,.ar-target-cue')`),'standalone scene has a fresh backdrop · '+width);
 }
 await navigate('editor');
 await input('#wf-search','身份替换');
 await click('[data-mode="comment"]');
 await click('#wf-card-list img.gx-card');
 check(await evaluate(`document.querySelector('#we-selected').textContent.includes('身份替换')`),'search result image can be annotated');
 await input('#we-comment-input','图像锚点检查');
 await click('[data-edit-action="comment"]');
 await pause(600);
 check(JSON.parse(fs.readFileSync(statePath,'utf8')).comments.some(c=>c.scope==='element'&&c.body==='图像锚点检查'),'media note persisted on its target');
 await click('[data-mode="browse"]');
 await navigate('battle');
 await click('#gx-switch');await pause(450);
 check(await evaluate(`location.hash==='#battle'&&!window.TableStyle&&!!document.querySelector('.vr-tabletop')`),'same page in wire view');
 await click('#gx-switch');await pause(450);
 check(await evaluate(`location.hash==='#battle'&&!!document.querySelector('.vr-hand-card img.gx-card')`),'return from wire to A+');
 await size(1080);
 await navigate('library');
 const cleanCard=()=>evaluate("document.querySelector('.wf-card-title img').src");
 const normalSource=await cleanCard();
 await click('[data-act="library-mode"][data-blood="true"]');
 check(await evaluate(`[...document.querySelectorAll('.wf-card-title img')].every(img=>img.dataset.blood==='true'&&img.src.endsWith('?blood=1'))`),'library previews every card in blood mode');
 const svgResponse=await fetch(await cleanCard()),svg=await svgResponse.text();
 check(svgResponse.headers.get('content-type').includes('image/svg+xml')&&svg.includes('id="blood-rail"')&&svg.includes('M16 16H208V1520H16Z" fill="url(#blood-rail)"'),'blood tint changes the original title edge');
 await click('[data-act="library-card"][data-id="34"]');await photograph('blood-detail');
 check(await evaluate(`document.querySelector('.wf-card-art').src.endsWith('?blood=1')&&!!document.querySelector('.wf-card-meta .blood')&&!document.querySelector('.wf-floating .wf-top').innerText.includes('血染')`),'blood preview has a red metadata badge and a clean title');
 await click('[data-act="detail-mode"][data-blood="false"]');
 check(await evaluate(`!document.querySelector('.wf-card-art').src.includes('?blood=1')&&!document.querySelector('.wf-card-meta .blood')`),'normal preview returns to the original face');
 await click('.wf-floating [aria-label="关闭"]');await photograph('blood-library');
 await click('[data-act="library-mode"][data-blood="false"]');
 check(await cleanCard()===normalSource,'library returns to the original card image');
 await navigate('editor');await click('[data-act="selected-only"]');
 await evaluate("document.querySelector('.wf-content').scrollTop=700");
 await photograph('blood-editor');
 check(await evaluate(`document.querySelector('[data-ui="card-row.35"] img').dataset.blood==='true'&&document.querySelector('[data-ui="card-row.1"] img').dataset.blood==='false'`),'deck builder distinguishes normal and blood faces');
 await navigate('battle');await photograph('blood-hand');
 check(await evaluate(`document.querySelectorAll('.vr-hand-card img[data-blood=true]').length===1&&[...document.querySelectorAll('.vr-hand-status')].every(el=>!el.textContent.includes('血染'))`),'hand uses the tint without a corner blood flag');
 await click('[data-hand-key][aria-label*="血染"]');await photograph('blood-hand-detail');
 await click('[data-act="detail-mode"][data-blood="false"]');
 check(await evaluate(`document.querySelector('.wf-card-art').dataset.blood==='true'&&!!document.querySelector('.wf-card-meta .blood')`),'comparing normal rules does not change the actual blood card');
 await click('[data-act="use-place"]');await click('.south .vr-column[data-field="0"] .vr-column-label');await click('[data-act="submit-target"]');
 check(await evaluate(`document.querySelectorAll('.south img[data-blood=true]').length===1&&!document.querySelector('.north img[data-blood=true]')`),'placed cards carry the blood tint without leaking hidden opponent cards');
 await click('.south .vr-column[data-field="0"] .vr-column-label');await photograph('blood-scene');
 check(await evaluate(`(()=>{
  const row=document.querySelector('.wf-chain-row[data-card-id="35"]');
  return row.querySelector('img').src.endsWith('?blood=1')&&row.querySelector('.wf-card-meta .blood')&&!row.querySelector('strong').textContent.includes('血染');
 })()`),'scene details put blood below qualities in the metadata row');
 await navigate('battle');await click('[data-hand-key][aria-label*="血染"]');
 await click('[data-act="use-investigate"]');await click('.north .vr-column[data-field="0"] .vr-column-label');await click('[data-act="submit-target"]');
 await click('[data-act="spectate"]');await click('[data-page="grave"]');await photograph('blood-grave');
 check(await evaluate(`document.querySelector('.wf-grave-art[data-blood=true]')&&document.querySelector('.wf-card-meta .blood')`),'the blood card keeps its tint and badge in the grave');
 await size(320);await photograph('blood-grave320');
 check(await evaluate(`(()=>{const p=document.querySelector('.wf-floating');return p.scrollWidth<=p.clientWidth&&p.getBoundingClientRect().height<=document.querySelector('#wr-phone').clientHeight})()`),'blood metadata fits the narrow dialog');
 await size(1080);
 await navigate('scene');
 check(await evaluate(`(()=>{
  const known=document.querySelector('.wf-chain-row[data-revealed=true]');
  return known&&known.querySelector('.wf-revealed').textContent==='曾被揭露'&&known.querySelector('img')&&
   known.querySelectorAll('.wf-quality svg').length===2&&!known.querySelector('.wf-button')&&
   [...document.querySelectorAll('.wf-chain-row:not([data-revealed=true])')].every(row=>!row.querySelector('img,.wf-qualities'));
 })()`),'known cards show their face and qualities while unrevealed cards stay hidden');
 await click('.wf-scene-face');
 check(await evaluate("location.hash==='#card'&&document.querySelector('.wf-floating .wf-top').textContent.includes('假密室')"),'known face opens its matching detailed card');
 await click('.wf-floating [aria-label="关闭"]');
 check(await evaluate("location.hash==='#scene'&&!!document.querySelector('.wf-revealed')"),'remembered scene survives return from detail');
 await navigate('battle');await click('.south .vr-table-card');
 check(await evaluate(`[...document.querySelectorAll('.wf-chain-row')].every(row=>row.querySelector('.wf-quality svg')&&row.querySelector('.wf-chain-info strong'))`),'all own scene cards include qualities below the name');
 await navigate('investigation');
 check(await evaluate(`[...document.querySelectorAll('.ar-investigation .ar-card-info')].every(info=>info.querySelector('strong')&&info.querySelectorAll('.wf-quality svg').length===2)`),'both investigation projections show their own qualities');
 await navigate('effectmove');
 check(await evaluate(`[...document.querySelectorAll('.vr-move-info')].every(info=>info.querySelector('strong')&&info.querySelector('.wf-quality svg'))`),'rearrangement card labels include quality icons');
 await navigate('battle');
 const ownStats=()=>evaluate(`[...document.querySelectorAll('.vr-seat:first-of-type .vr-seat-stat b')].map(el=>Number(el.textContent))`);
 check(JSON.stringify(await ownStats())==='[3,5,8]','opponent starts with three scene, hand and deck counters');
 await navigate('support');
 for(const id of [35,26])await click(`[data-hand-key][aria-label^="${id===35?'叙述中的身份误认':'借刀杀人'}"]`);
 await click('[data-act="submit-support"]');
 check(JSON.stringify(await ownStats())==='[2,5,5]','solving a scene updates both its remaining count and the stolen deck cards');
 await navigate('setup');await ready();
 check(await evaluate(`!document.querySelector('.vr-hand-card>strong')&&!document.querySelector('.gx-hand-name')&&document.querySelectorAll('.gx-hand-face img').length===3`),'setup shows original card faces without extra card-name text');
 await navigate('battle');await ready();
 check(await evaluate(`!document.querySelector('.vr-hand-card>strong')&&[...document.querySelectorAll('.vr-hand-status')].filter(el=>el.textContent.trim()).every(el=>getComputedStyle(el).zIndex==='2')`),'hand keeps ownership labels over the wider card');
 await navigate('home');await click('[data-act="create-room"]');await click('[data-act="room-mode"][data-mode="4"]');await click('[data-act="create-prepared-room"]');for(let i=0;i<3;i++)await click('[data-act="add-bot"]');
 await click('[data-act="start-game"]');
 for(const width of [320,390,1024]){
  await size(width);await ready();
  check(await evaluate(`(()=>{
   const seats=[...document.querySelectorAll('.vr-seat')],grave=document.querySelector('.vr-grave-button').getBoundingClientRect(),tools=document.querySelector('.vr-table-tools').getBoundingClientRect();
   return seats.length===3&&seats.every((seat,i)=>{
    const box=seat.getBoundingClientRect(),portrait=seat.querySelector('.vr-portrait').getBoundingClientRect(),labels=seat.querySelector('.vr-seat-stats').getBoundingClientRect(),name=seat.querySelector('.vr-seat-name').getBoundingClientRect();
    return seat.querySelectorAll('.vr-seat-stat').length===3&&box.left>=grave.right&&box.right<=tools.left&&labels.left>=portrait.right&&name.top>=labels.bottom-1&&(!i||box.left>=seats[i-1].getBoundingClientRect().right);
   });
  })()`),'three opponent counters fit without overlapping other controls · '+width);
 }
 await navigate('home');
 await navigate('decks');
 await click('[data-act="delete-deck"]');await photograph('delete');await click('[data-act="cancel-delete"]');
 check(await evaluate("document.querySelectorAll('.wf-deck-row').length===2"),'cancel is non-destructive');
 await click('[data-act="delete-deck"]');await click('[data-act="confirm-delete"]');
 check(await evaluate("document.querySelector('.wf-deck-info').innerText.includes('普通诡计')"),'only the requested deck is removed');
 await click('[data-act="delete-deck"]');await click('[data-act="confirm-delete"]');await pause(450);
 const saved=JSON.parse(fs.readFileSync(statePath,'utf8')).playerData;
 check(!saved.decks.length&&saved.achievements.includes('lattice')&&!saved.achievements.includes('seal'),'empty deck list and unlocked reward persisted');
 await cdp('Page.reload');await pause(500);
 check(await evaluate("!!document.querySelector('.wf-empty')&&!document.querySelector('.wf-deck-row')"),'no default decks resurrect on reload');
 await navigate('room');
 check(await evaluate(`document.querySelector('[data-act="start-game"]').disabled`),'no ready state without a deck');
 await click('[data-act="new-deck"]');await click('[data-act="toggle-back-picker"]');
 check(await evaluate(`!document.querySelector('[data-back="lattice"]').disabled&&document.querySelector('[data-back="seal"]').disabled`),'unlocks persist and empty collection has a way back');
 check(!browser.errors.length,'no browser errors');
 await overview(['home','editor','battle','investigation']);
 console.log(JSON.stringify({passed:true,screens:pages.length,checks:checks.length}));
}finally{
 fs.writeFileSync(dir+'report.json',JSON.stringify({checks,errors:browser.errors},null,2));
 await browser.close();
 server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
}
