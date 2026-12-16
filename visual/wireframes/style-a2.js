(()=>{
'use strict';
const el=id=>document.getElementById(id);
const host=el('mystery-wireframe-review'), canvas=el('wr-phone');
const deck=new Map(window.MYSTERY_CARDS.map(def=>[def.id,def]));
const meta={
 code:'A+',name:'黑红切面',colours:['#0B0B10','#CD1230','#FFF8EF','#49E6FF'],
 direction:'黑红色块分出现场和手牌。卡面保留切角、竖排牌名和素质书签。',
 assessment:'投影沿用卡面的六种素质图标与配色。切换普通或血染时，正文原位替换。'
};
let update;
const defaults=()=>({round:0,reading:1,fromHand:true,blood:false,minimized:false,chosen:[],outcome:'',banner:false});
let state=defaults(),timer;
const faceUrl=id=>`/card-face/${String(id).padStart(2,'0')}.png`;
const face=(id,area)=>`<img data-we-media="${area} · ${deck.get(id).name}" draggable="false" src="${faceUrl(id)}" alt="${deck.get(id).name}">`;
let nextArt;
const action=(label,act,cls='',attrs='')=>`<button type="button" data-study="${act}" class="${cls}" ${attrs}>${label}</button>`;
const icons={
  check:'<path d="m4 12 5 5L20 6"/>',
  aim:'<circle cx="12" cy="12" r="7"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.5"/>',
  minus:'<path d="M4 12h16"/>', arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>', up:'<path d="M12 21V3m-7 7 7-7 7 7"/>',
  reset:'<path d="M3 5v6h6M4 10a8 8 0 1 1 1 7"/>'
};
const icon=name=>`<svg class="ap-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

const back=()=>`<div class="ap-back" aria-hidden="true"></div>`;
// Existing six quality emblems and badge markup from prototypes/ui-v01.js.
const qp={
'观察':{color:'#FFD43B',shape:'<path d="M-44 0Q0-44 44 0Q0 44-44 0Z" fill="none" stroke="currentColor" stroke-width="8"/><circle r="13" fill="currentColor"/>'},
'重建':{color:'#25DCE3',shape:'<path d="M-33 27V-23H25V19H-8" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="-33" cy="27" r="9" fill="currentColor"/><circle cx="25" cy="-23" r="9" fill="currentColor"/><path d="M-16 10L-2 19-16 29Z" fill="currentColor"/>'},
'推理':{color:'#467DFF',shape:'<path d="M0-29L-33 27H33Z" fill="none" stroke="currentColor" stroke-width="8"/><g fill="currentColor"><circle cy="-29" r="12"/><circle cx="-33" cy="27" r="12"/><circle cx="33" cy="27" r="12"/></g>'},
'科学':{color:'#64EE61',shape:'<path d="M-18-34H18M-11-34V-7L-35 30Q-39 37-29 37H29Q39 37 35 30L11-7V-34" fill="none" stroke="currentColor" stroke-width="8"/><path d="M-20 16H20L31 33H-31Z" fill="currentColor"/>'},
'心理':{color:'#B06AFF',shape:'<path d="M-22 36V17L-35 10-22-9-22-20-7-35H17L30-21 25 3 11 19V36Z" fill="currentColor"/><circle cx="5" cy="-10" r="9" fill="var(--q)"/>'},
'语用':{color:'#FF983D',shape:'<path d="M-39-23H-8V6H-25Q-26 21-39 30V14Q-31 7-31 0H-39ZM9-23H40V6H23Q22 21 9 30V14Q17 7 17 0H9Z" fill="currentColor"/>'}
};
const qicon=n=>`<svg class="icon" viewBox="-50 -50 100 100" aria-hidden="true">${qp[n].shape}</svg>`;
const quality=(n,cls='')=>`<span class="quality ${cls}" style="--q:${qp[n].color}">${qicon(n)}${n}</span>`;
function physicalCard(id,position,held=false){
 const choosing=held&&state.round===2&&!state.outcome;
 const name=deck.get(id).name,selected=held&&state.chosen.includes(id),reading=!choosing&&state.fromHand===held&&state.reading===id;
 const label=`${face(id,held?'手牌':'现场')}${selected?`<span class="ap-selection">${icon('check')}</span>`:''}`;
 return action(label,held?'hand':'read',`ap-paper ap-${position} ${selected?'ap-selected':''} ${reading?'ap-viewed':''}`,`data-id="${id}" data-ui="a2.${position}.${id}" aria-label="${choosing?'选择佐证':'查看'}${name}" aria-pressed="${choosing?selected:reading}"`);
}
function holoCard(id,role){
 const card=deck.get(id);
 return action(`${face(id,role)}<span class="ap-rowcopy"><small>${role}</small><strong>${card.name}</strong></span>`,'read','ap-proj-row',`data-id="${id}" data-ui="a2.compare.${id}" aria-label="查看${card.name}"`);
}
function minimize(){return action(icon('minus'),'min','ap-iconbutton','aria-label="收起调查窗"')}
function comparison(){
 const {round,chosen,minimized,outcome}=state;
 if(minimized)return action(`${icon('aim')}<span>${outcome?'调查结果':round===2?'佐证待完成':'调查待完成'}</span>`,'expand','ap-glass ap-dock','aria-label="展开调查窗"');
 const current=[22,24,32][round],shared=deck.get(current).q.filter(q=>deck.get(1).q.includes(q));
 const required=deck.get(32).q,supplied=new Set([1,...chosen].flatMap(id=>deck.get(id).q));
 const missing=required.filter(q=>!supplied.has(q));
 let content,buttons;
 if(outcome){
  content=`<div class="ap-verdict">${icon('aim')}<strong>${outcome}</strong><span>波西 · 现场 Ⅱ</span></div>`;
  buttons=action(icon('reset')+'重新演示','new','ap-primary');
 }else if(round===2){
  content=`${holoCard(32,'中心诡计')}<div class="ap-coverage" aria-label="${missing.length?'缺少'+missing.join('、'):'素质齐全'}">${required.map(q=>quality(q,missing.includes(q)?'small missing ap-missing':'small')).join('')}</div><div class="ap-support">${chosen.length?chosen.map(id=>action(face(id,'佐证'),'hand','ap-chip',`data-ui="a2.support.${id}" data-id="${id}" aria-label="取消${deck.get(id).name}的佐证"`)).join(''):'从手牌选择佐证'}</div>`;
  buttons=action(missing.length?'素质不足，仍检验':'提交检验','submit','ap-primary');
 }else{
  content=`${holoCard(current,'波西的误导')}<div class="ap-vs">${icon('up')}<span>共同素质</span>${shared.map(q=>quality(q,'small')).join('')}</div>${holoCard(1,'你的调查牌')}`;
  buttons=action('中断','interrupt','ap-secondary')+action('继续调查'+icon('arrow'),'advance','ap-primary');
 }
 return `<section class="ap-glass ap-comparison" data-ui="a2.investigation" aria-label="调查辅助窗"><header><span>${icon('aim')}${outcome?'调查结果':round===2?'选择佐证':'已识破'}</span>${minimize()}</header><div class="ap-match" aria-live="polite">${content}</div><footer>${buttons}</footer></section>`;
}
function details(){
 const card=deck.get(state.reading);
 const type=state.blood?'blood':'normal';
 return `<article class="ap-glass ap-reading" data-ui="a2.read.${state.reading}" aria-label="卡牌阅读"><header><h2>${card.name}</h2>${action(icon('up')+'牌桌','return','ap-return')}</header>
 <div class="ap-spec">${face(card.id,'卡牌详情')}<div><div class="ap-spec-q">${card.q.map(q=>quality(q)).join('')}</div></div></div>
 <div class="ap-modes" role="tablist" aria-label="卡牌效果">${['normal','blood'].map(mode=>action(mode==='blood'?'血染':'普通',mode,'',`role="tab" id="ap-mode-${mode}" aria-selected="${mode===type}" aria-controls="ap-effect" tabindex="${mode===type?0:-1}"`)).join('')}</div>
 <div class="ap-copy"><section id="ap-effect" class="ap-effect" data-ui="a2.effect.${state.reading}.${type}" role="tabpanel" aria-labelledby="ap-mode-${type}" tabindex="0"><p>${card[type].replace(/<br\s*\/?>/g,'<br>')}</p></section>
 <p class="ap-caption">${card.explain}</p></div></article>`;
}

function table(){
 const current=[22,24,32][state.round];
 return `<div class="wf-page"><div class="ap-world">
  <div class="ap-table">
   <section class="ap-scene" aria-label="波西的现场" data-ui="a2.scene">
    <div class="ap-slip"><span>波西</span><strong>现场 Ⅱ</strong></div>
    <div class="ap-stack">${back()}${physicalCard(current,'revealed')}</div>
   </section>
   <div class="ap-compare-place">${comparison()}</div>
   <section class="ap-hand" aria-label="手牌" data-ui="a2.hand">
    <div class="ap-fan">${[24,1,26,6].map(id=>physicalCard(id,'held',true)).join('')}</div>
   </section>
   <div class="ap-read-place">
    ${details()}
   </div>
  </div>
  ${state.banner?`<div class="ap-glass ap-result" role="status">${state.outcome}</div>`:''}
 </div></div>`;
}
function verdict(value){
 state.outcome=value;
 state.banner=true;
 clearTimeout(timer);
 timer=setTimeout(()=>{
  state.banner=false;
  canvas.querySelector('.ap-result')?.remove();
 },3000);
}
function reset(){clearTimeout(timer);state=defaults()}
function showInViewport(target){
 const bounds=target.getBoundingClientRect();
 if(bounds.top>=0&&bounds.bottom<=innerHeight)return;
 const top=scrollY+bounds.top-Math.max(12,(innerHeight-bounds.height)/2);
 const motion=el('sl-motion').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 window.scrollTo({top,behavior:motion?'smooth':'instant'});
}
function draw(render){
 update=render;
 // The last reveal is the only illustration absent from the initial hand and scene.
 if(!nextArt){nextArt=new Image();nextArt.src=faceUrl(32)}
 canvas.classList.toggle('ap-unlit',el('ap-plain').checked);
 canvas.classList.toggle('ap-still',!el('sl-motion').checked);
 canvas.innerHTML=table();
 window.dispatchEvent(new CustomEvent('wireframe:render',{detail:{screen:'style-a2'}}));
}
host.addEventListener('keydown',event=>{
 if(!event.target.closest('.ap-modes [role="tab"]')||host.dataset.editorMode!=='browse')return;
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();
 const blood=event.key==='Home'?false:event.key==='End'?true:!state.blood;
 el(blood?'ap-mode-blood':'ap-mode-normal').click();
});
host.addEventListener('click',event=>{
 const button=event.target.closest('[data-study]');
 if(!button||!canvas.contains(button)||host.dataset.editorMode!=='browse')return;
 const id=Number(button.dataset.id),act=button.dataset.study;
 const choosing=act==='hand'&&state.round===2&&!state.outcome;
 if(act==='return'){showInViewport(canvas.querySelector('.ap-compare-place'));return}
 if(choosing){
  state.chosen=state.chosen.includes(id)?state.chosen.filter(v=>v!==id):[...state.chosen,id];
  state.minimized=false;
  el('ap-plain').checked=false;
 }else if(act==='hand'||act==='read'){
  state.reading=id;state.blood=false;
  state.fromHand=act==='hand'||id===1;
  if(el('ap-plain').checked)el('ap-plain').checked=false;
 }else if(act==='normal'||act==='blood')state.blood=act==='blood';
 else if(act==='min'||act==='expand')state.minimized=act==='min';
 else if(act==='advance'&&state.round<2)state.round++;
 else if(act==='interrupt')verdict('已中断');
 else if(act==='new')reset();
 else if(act==='submit'){
  const supplied=[1,...state.chosen].flatMap(k=>deck.get(k).q);
  verdict(deck.get(32).q.every(q=>supplied.includes(q))?'完全侦破':'未侦破');
 }
 const wasKey=event.detail===0;
 const focusOrigin=button.classList.contains('ap-proj-row')?'.ap-proj-row':button.classList.contains('ap-revealed')?'.ap-revealed':'';
 update();
 if(!choosing&&(act==='read'||act==='hand')&&canvas.querySelector('.ap-return').offsetWidth){
  requestAnimationFrame(()=>{const pane=canvas.querySelector('.ap-reading');if(pane)showInViewport(pane)});
 }
 if(wasKey){
  const sel=act==='interrupt'||act==='submit'?'new':act==='new'?'advance':act==='min'?'expand':act==='expand'?'min':act==='advance'&&state.round===2?'submit':act;
  canvas.querySelector(`${focusOrigin}[data-study="${sel}"]${id?`[data-id="${id}"]`:''}`)?.focus({preventScroll:true});
 }
});
el('ap-plain').addEventListener('change',()=>{if(update)update()});
window.APlus={meta,draw,reset};
})();
