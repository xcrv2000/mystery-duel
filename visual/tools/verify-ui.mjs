import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const file=path.join(root,'visual/prototypes/ui-qa-temp.html');
const html=fs.readFileSync(path.join(root,'visual/prototypes/手机竖屏UI-v01.html'),'utf8');
const script=String.raw`<script>
(async()=>{
 document.body.dataset.reduceMotion='true';
 const results=[],G=window.GameUI,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],state=()=>G.getState();
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),assert=(v,m)=>{if(!v)throw new Error(m)};
 const click=s=>{const el=$(s);assert(el,'Missing '+s);assert(!el.disabled,'Disabled '+s);el.click()};
 const test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:e.message})}};
 await wait(150);
 await test('三种尺寸主要画面无外溢，固定操作区可见',async()=>{
  for(const key of ['battle','card','setup','support','home','room','deck','result']){
   G.loadScenario(key);await wait(20);const phone=$('#device').getBoundingClientRect(),app=$('#app');
   assert(app.scrollWidth<=app.clientWidth+2,key+' horizontal overflow');assert(app.scrollHeight<=app.clientHeight+2,key+' vertical overflow');
   const footer=$('.sheet-footer')||$('.battle-footer')||$('#app .bottom-bar')||$('.home-quote')||$('.result-copy');
   assert(!footer||footer.getBoundingClientRect().bottom<=phone.bottom+2,key+' footer outside');
   if(key==='card')assert(Math.abs(footer.getBoundingClientRect().bottom-phone.bottom)<=2,'Detail actions are not fixed to phone bottom');
  }
 });
 await test('10字卡名与素质书签不重叠',()=>{
  G.loadScenario('battle');const card=all('.hand-track .mini-card').find(c=>c.textContent.includes('他杀伪装成自杀或意外'));assert(card,'Long card absent');
  const name=card.querySelector('.mini-name').getBoundingClientRect(),flags=card.querySelector('.mini-flags').getBoundingClientRect();assert(name.bottom<=flags.top+2,'Long name overlaps flags');
  const cards=all('.hand-track .mini-card');for(let i=0;i<cards.length-1;i++)assert(cards[i].querySelector('.mini-name').getBoundingClientRect().right<=cards[i+1].getBoundingClientRect().left+1,'Title obscured by next card');
 });
 await test('8张手牌仍保留完整标题，可横向浏览',()=>{
  const check=$('#more-cards');check.checked=true;check.dispatchEvent(new Event('change'));assert(state().hand.length===8,'Eight-card state');assert(all('.hand-track .mini-card').length===8,'Eight cards rendered');assert($('.hand-track').scrollWidth>$('.hand-track').clientWidth,'Hand should scroll');check.checked=false;check.dispatchEvent(new Event('change'));
 });
 await test('详情使用实际效果，阅读不重置计时',()=>{
  G.loadScenario('battle');G.setTimer('long');click('.hand-track .mini-card');assert($('.effect-text').textContent.includes('重新排列此现场的所有误导'),'Wrong current effect');assert(state().timer==='long','Timer reset by detail');assert($('.effect-compare'),'Missing comparison');click('[data-action="close"]');assert(state().timer==='long','Timer reset by close');
 });
 await test('选择用途后切换对手保留手牌并重选目标',()=>{
  G.loadScenario('battle');click('.hand-track .mini-card');click('[data-action="use-investigate"]');const key=state().selected;click('[data-action="scene"][data-self="false"][data-index="0"]');click('[data-action="opponent"][data-index="1"]');assert(state().selected===key,'Selected card lost');assert(state().target===null,'Target not invalidated');assert($('[data-action="confirm-action"]').disabled,'Unselected target accepted');click('[data-action="cancel-action"]');assert(state().hand.length===5,'Cancel consumed card');
 });
 await test('布置追加到自己现场最外侧且不公开',()=>{
  G.loadScenario('setup');const before=state();click('.hand-track .mini-card');assert(!$('[data-action="use-investigate"]'),'Setup exposes investigate');click('[data-action="use-place"]');click('[data-action="scene"][data-self="true"][data-index="0"]');click('[data-action="confirm-action"]');const after=state();assert(after.own[0].mis.length===before.own[0].mis.length+1,'Not appended');assert(after.hand.length===before.hand.length-1,'Hand count');assert(!after.own[0].publicCenter,'Placement revealed center');click('[data-action="finish-setup"]');assert(state().hand.length===5&&!state().setup,'Setup refill');
 });
 await test('未知牌、已知记录与私下查看区分',()=>{
  G.loadScenario('battle');click('[data-action="scene"][data-self="false"][data-index="1"]');const known=all('.chain-row').find(r=>r.textContent.includes('曾公开'));assert(known,'Missing known record');assert(known.querySelector('img').src.includes('card-back'),'Known record shown as current face');known.click();assert($('#sheet-title').textContent==='诡计一览','Record detail absent');assert($('.detail-status').textContent.includes('当前背面'),'Known status absent');assert(!state().players[0].fields[1].publicCenter,'Record revealed current card');click('[data-action="close"]');click('[data-action="scene"][data-self="true"][data-index="0"]');click('.chain-row');assert($('.detail-status').textContent.includes('仅自己可查看'),'Private status absent');click('[data-action="close"]');
 });
 await test('识破后才开放中断，调查牌不再可用',()=>{
  G.loadScenario('battle');click('.hand-track .mini-card');assert(!$('[data-action="interrupt"]'),'Early interrupt');click('[data-action="use-investigate"]');click('[data-action="scene"][data-self="false"][data-index="0"]');click('[data-action="confirm-action"]');assert(state().hand.length===4,'Investigator still in hand');assert(state().investigation.stage==='window','No legal window');assert($('[data-action="interrupt"]'),'No legal interrupt');click('[data-action="minimize-investigation"]');assert($('[data-action="resume-investigation"]'),'Cannot resume');assert(!$('[data-action="end-turn"]'),'Can end turn mid investigation');click('[data-action="resume-investigation"]');
 });
 await test('一次多选佐证、恢复手牌并保留贡献',async()=>{
  G.loadScenario('support');assert(state().hand.every(c=>c.id!=='06'),'Investigator available as evidence');const before=state(),keys=before.hand.filter(c=>['35','26'].includes(c.id)).map(c=>c.key);for(const key of keys)click('[data-action="support-toggle"][data-key="'+key+'"]');assert($('.coverage-result').textContent.includes('完整覆盖'),'Missing union coverage');click('[data-action="support-submit"]');await wait(800);const after=state();assert(after.investigation.outcome==='success','Investigation failed');assert(after.contribution.length===2,'Contribution missing');assert(keys.every(key=>after.hand.some(c=>c.key===key)),'Evidence consumed');assert(after.supportEvents===1,'Evidence split into multiple events');assert(after.players[0].deck===5&&after.hand.length===7,'Reward counts incorrect');assert(!after.grave.some(c=>keys.includes(c.key)),'Blood evidence entered grave');
 });
 await test('0张佐证可提交，不产生佐证事件',()=>{
  G.loadScenario('support');assert(!$('[data-action="support-submit"]').disabled,'Zero evidence blocked');click('[data-action="support-submit"]');assert(state().investigation.outcome==='failed','Missing qualities should fail');assert(state().supportEvents===0,'Zero evidence created event');assert(state().players[0].fields[0].publicCenter,'Failed center flipped back');assert(!$('[data-action="interrupt"]'),'Interrupt after failure');
 });
 await test('主动中断不展示尚未揭示的中心',()=>{
  G.loadScenario('investigation');click('[data-action="interrupt"]');assert(!state().investigation.centerId,'Hidden center leaked in outcome');assert($('.solved-art').src.includes('07-'),'Wrong outcome illustration');assert(state().investigation.outcome==='interrupted','Not interrupted');
 });
 await test('构筑筛选、20张限制、同名4张与逐副本血染',()=>{
  G.loadScenario('deck');assert(state().deck.length===20,'Initial deck count');click('[data-action="deck-minus"][data-id="01"]');assert(state().deck.length===19,'Remove failed');click('[data-action="deck-plus"][data-id="01"]');assert(state().deck.length===20,'Add failed');click('[data-action="filter"][data-quality="科学"]');assert(all('.library-item').length===10,'Science filter');click('[data-action="filter"][data-quality=""]');click('[data-action="deck-list"]');const c=state().deck[0];click('[data-action="toggle-blood"][data-key="'+c.key+'"]');assert(state().deck.find(x=>x.key===c.key).blood!==c.blood,'Copy blood toggle');click('[data-action="close"]');click('[data-action="deck-menu"]');click('[data-action="new-deck"]');assert(state().deck.length===0,'New deck not empty');for(let i=0;i<4;i++)click('[data-action="deck-plus"][data-id="01"]');assert($('[data-action="deck-plus"][data-id="01"]').disabled,'Fifth copy enabled');assert($('[data-action="save-deck"]').disabled,'Incomplete save enabled');
 });
 await test('卡组文本导入校验与本地保存',()=>{
  click('[data-action="deck-menu"]');click('[data-action="import"]');$('#share-text').value='{bad';click('[data-action="confirm-import"]');assert($('#form-error').textContent.length>0,'Invalid import accepted');const cards=['01','06','07','12','17','26','32','34','35','38'].flatMap(id=>[{id,blood:false},{id,blood:id==='35'}]);$('#share-text').value=JSON.stringify({format:'mystery-deck-ui',version:1,name:'验收卡组',cards});click('[data-action="confirm-import"]');assert(state().deck.length===20&&state().deckName==='验收卡组','Valid import rejected');click('[data-action="save-deck"]');assert(JSON.parse(localStorage.getItem('mystery.ui.v01.decks')).some(d=>d.name==='验收卡组'),'Local save failed');
 });
 await test('房间准备、电脑席位与开局校验',()=>{
  G.loadScenario('room');assert($('[data-action="start-room"]').disabled,'Start before ready');while(state().roomBots.length<3)click('[data-action="add-bot"]');assert(state().roomBots.length===3,'Max room capacity');click('[data-action="room-ready"]');click('[data-action="start-room"]');assert(state().setup&&state().hand.length===2,'Four-player setup hand');
 });
 await test('主要触控区至少44px',()=>{
  for(const key of ['battle','support','deck','room']){G.loadScenario(key);for(const el of all('#app button').filter(el=>el.getClientRects().length)){const r=el.getBoundingClientRect();if(r.right<0||r.left>$('#device').getBoundingClientRect().right||r.bottom<0)continue;assert(r.width>=43.5&&r.height>=43.5,key+' small target '+el.dataset.action+' '+r.width+'x'+r.height);}}
 });
 assert(!window.uiErrors.length,'Runtime errors: '+window.uiErrors.join('; '));
 const r={pass:results.every(t=>t.pass),width:$('#device').clientWidth,height:$('#device').clientHeight,runtimeErrors:window.uiErrors,tests:results};const pre=document.createElement('pre');pre.id='ui-check-results';pre.textContent=JSON.stringify(r);document.body.append(pre);
})().catch(e=>{const pre=document.createElement('pre');pre.id='ui-check-results';pre.textContent=JSON.stringify({pass:false,fatal:e.message,runtimeErrors:window.uiErrors});document.body.append(pre)});
</script>`;
fs.writeFileSync(file,html.replace('</body>',script+'</body>'),'utf8');
const results=[];
for(const [width,height] of [[390,844],[360,640],[430,932]]){
 const url=pathToFileURL(file);url.search=`?shot=1&w=${width}&h=${height}`;
 const child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--no-sandbox','--disable-gpu','--disable-crash-reporter','--no-first-run','--no-default-browser-check','--disable-background-networking','--allow-file-access-from-files','--hide-scrollbars','--virtual-time-budget=6500',`--window-size=${width},${height}`,`--user-data-dir=${path.join(root,'visual/render-work/ui-qa-'+process.pid+'-'+width)}`,'--dump-dom',url.href],{windowsHide:true,stdio:['ignore','pipe','ignore']});
 const chunks=[];child.stdout.on('data',b=>chunks.push(b));await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(new Error('UI check timeout'))},45000);child.once('error',reject);child.once('close',()=>{clearTimeout(timer);resolve()})});
 const dom=Buffer.concat(chunks).toString('utf8'),raw=dom.match(/<pre id="ui-check-results">([^<]+)<\/pre>/)?.[1];
 if(!raw)throw new Error('No check result at '+width);const r=JSON.parse(raw.replace(/&quot;/g,'"').replace(/&amp;/g,'&'));results.push(r);console.log(JSON.stringify(r));
}
const data=JSON.parse(fs.readFileSync(path.join(root,'visual/prototypes/ui-data-v01.js'),'utf8').replace(/^window.UI_DATA=/,'').replace(/;\s*$/,''));
const report={pass:results.every(r=>r.pass),source_manifest:'visual/cards-v'+String(data.source_version).padStart(2,'0')+'.json',date:'2026-12-13',viewports:results};
fs.writeFileSync(path.join(root,'visual/ui-v01-check.json'),JSON.stringify(report,null,2),'utf8');fs.unlinkSync(file);if(!report.pass)process.exitCode=1;
