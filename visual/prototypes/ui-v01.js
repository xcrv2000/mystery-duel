(() => {
'use strict';
const D=window.UI_DATA,C=Object.fromEntries(D.cards.map(c=>[c.id,c])),CAST=Object.fromEntries(D.cast.map(c=>[c.id,c]));
const $=s=>document.querySelector(s),h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={arrow:'M4 12H20M13 5L20 12 13 19',back:'M20 12H4M11 5L4 12 11 19',close:'M5 5L19 19M19 5L5 19',menu:'M4 6H20M4 12H16M4 18H20',check:'M4 12L9 17 20 6',plus:'M12 4V20M4 12H20',minus:'M4 12H20',down:'M5 8L12 15 19 8',book:'M3 5L12 8 21 5V19L12 22 3 19ZM12 8V22',cards:'M7 3H20V20H7ZM3 7V23H16',copy:'M8 3H21V17H8ZM3 8V22H16',clock:'M12 3A9 9 0 1 1 11.99 3M12 7V12L16 14',lock:'M6 10H18V21H6ZM8 10V6A4 4 0 0 1 16 6V10M12 14V17',grave:'M6 21V9A6 6 0 0 1 18 9V21M3 21H21M12 8V15M9 11H15',users:'M9 3A3 3 0 1 1 8.99 3M3 21V16A6 6 0 0 1 15 16V21M17 4A3 3 0 0 1 17 10M19 14A4 4 0 0 1 22 18V21',eye:'M2 12Q12 0 22 12Q12 24 2 12ZM12 8A4 4 0 1 1 11.99 8',quill:'M4 21L18 3 22 2 20 8 7 19ZM8 16L15 16M13 10L13 15',search:'M10 3A7 7 0 1 1 9.99 3M15 15L22 22',home:'M3 11L12 3 21 11V22H15V15H9V22H3Z',swap:'M3 7H20L16 3M21 17H4L8 21'};
const qp={
'观察':{color:'#FFD43B',shape:'<path d="M-44 0Q0-44 44 0Q0 44-44 0Z" fill="none" stroke="currentColor" stroke-width="8"/><circle r="13" fill="currentColor"/>'},
'重建':{color:'#25DCE3',shape:'<path d="M-33 27V-23H25V19H-8" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="-33" cy="27" r="9" fill="currentColor"/><circle cx="25" cy="-23" r="9" fill="currentColor"/><path d="M-16 10L-2 19-16 29Z" fill="currentColor"/>'},
'推理':{color:'#467DFF',shape:'<path d="M0-29L-33 27H33Z" fill="none" stroke="currentColor" stroke-width="8"/><g fill="currentColor"><circle cy="-29" r="12"/><circle cx="-33" cy="27" r="12"/><circle cx="33" cy="27" r="12"/></g>'},
'科学':{color:'#64EE61',shape:'<path d="M-18-34H18M-11-34V-7L-35 30Q-39 37-29 37H29Q39 37 35 30L11-7V-34" fill="none" stroke="currentColor" stroke-width="8"/><path d="M-20 16H20L31 33H-31Z" fill="currentColor"/>'},
'心理':{color:'#B06AFF',shape:'<path d="M-22 36V17L-35 10-22-9-22-20-7-35H17L30-21 25 3 11 19V36Z" fill="currentColor"/><circle cx="5" cy="-10" r="9" fill="var(--q)"/>'},
'语用':{color:'#FF983D',shape:'<path d="M-39-23H-8V6H-25Q-26 21-39 30V14Q-31 7-31 0H-39ZM9-23H40V6H23Q22 21 9 30V14Q17 7 17 0H9Z" fill="currentColor"/>'}
};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.cards}"/></svg>`;
const qicon=n=>`<svg class="icon" viewBox="-50 -50 100 100" aria-hidden="true">${qp[n].shape}</svg>`;
const quality=(n,cls='')=>`<span class="quality ${cls}" style="--q:${qp[n].color}">${qicon(n)}${n}</span>`;
const qlist=(arr,cls='')=>`<div class="quality-list">${Object.keys(qp).filter(n=>arr.includes(n)).map(n=>quality(n,cls)).join('')}</div>`;
const avatar=(id,cls='')=>`<span class="avatar ${cls}"><img src="${h(CAST[id].image)}" alt=""></span>`;
const owner=(i=0)=>`<span class="owner-mark" data-seat="${i+1}" aria-label="入局归属，席位${i+1}">${['I','II','III','IV'][i]||'I'}</span>`;
const btn=(text,action,cls='',extra='')=>`<button class="button ${cls}" data-action="${action}" ${extra}>${text}</button>`;
const ib=(name,action,label,cls='')=>`<button class="icon-button ${cls}" data-action="${action}" aria-label="${h(label)}">${icon(name)}</button>`;
const effect=t=>h(t).replace(/&lt;br\s*\/?&gt;/gi,'<br>');
let uid=0,toastTimer,focusBeforeSheet;
const instance=(id,blood=false,seat=0)=>({id,key:'card-'+(++uid),blood,owner:seat});
const makeSeed=()=>['01','06','07','12','17','26','32','34','35','38'].flatMap(id=>[instance(id,id==='35'),instance(id)]);
const validateDeck=cards=>Array.isArray(cards)&&cards.length===20&&cards.every(c=>C[c.id]&&typeof c.blood==='boolean')&&Object.values(cards.reduce((a,c)=>(a[c.id]=(a[c.id]||0)+1,a),{})).every(n=>n<=4);
const readLocal=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
let saved=readLocal('mystery.ui.v01.decks',null);if(!Array.isArray(saved)||!saved.length||saved.some(d=>!validateDeck(d.cards)))saved=[{name:'未定稿 · 示例',cards:makeSeed()}];
const profile=readLocal('mystery.ui.v01.profile',{name:'纯白聒噪',character:'c01'});if(!CAST[profile.character])profile.character='c01';
const S={screen:'battle',review:'battle',profile,savedDecks:saved,activeDeck:0,deck:saved[0].cards.map(c=>instance(c.id,c.blood)),deckName:saved[0].name,search:'',filter:'',libraryOnly:false,overlay:null,variant:'standard',moreCards:false,roomBots:['c02','c04'],roomReady:false,host:true,timer:'response',grave:[],support:new Set(),hand:[],own:[],players:[],opponent:0,action:null,target:null,selected:null,investigation:null,waiting:false,setup:false};
const screens=[['battle','对战桌面','上下场区与三处现场稳定排列；常态只看一位对手，手牌纵排卡名始终露出。','点第一张「伪造死亡时间」→ 调查 → 波西现场Ⅰ → 确认。'],['card','诡计详情','让插画负责表现，规则负责阅读。当前效果、对照效果、血染与原持有者各自清楚。','展开对照效果，再选择布置或调查。'],['setup','出题阶段','同时布置自己的误导。牌背追加至最外侧，完成出题固定在拇指操作区。','点手牌布置到自己的现场，再完成出题。'],['investigation','调查进行','揭示与检验结果分开表达。仅在误导成功结算后开放继续调查与主动中断。','点继续调查，进入中心诡计的佐证选择。'],['support','选择佐证','中心需要、调查牌提供、佐证提供分别列出。可一次多选，也允许0张提交。','选「叙述中的身份误认」与「借刀杀人」，补齐推理、心理与语用。'],['home','游戏首页','用已有角色插画、倾斜字标和红黑块面建立第一眼识别；主入口直接进入对局准备。','创建房间，或从我的卡组进入构筑。'],['room','房间准备','2—4席、电脑管理、卡组选择与准备状态并列。房主准备后开始对决。','添加或移除电脑，准备后开始出题。'],['deck','卡组构筑','完整38张卡库；20张与同名4张上限清晰。逐个副本设置血染，保存到本地。','先减去一张，再加入新牌；点「已选卡组」调整每个副本。'],['result','对局结果','突出胜者与败因摘要，原房间结束关闭。下一步返回首页或创建新房。','创建新房，开始下一场对决。']];
function player(id,i,dead=false){return {id,name:CAST[id].name,seat:i,dead,deck:i===1?8:9,hand:5,fields:[{center:'34',mis:['07'],known:[],publicCenter:false,publicMis:[]},{center:'32',mis:['12','07'],known:[0],publicCenter:false,publicMis:[]},{center:'16',mis:['07'],known:[],publicCenter:false,publicMis:[]}]};}
function resetBattle(setup=false,ids=['c02','c04','c03']){
 S.moreCards=false;$('#more-cards').checked=false;S.setup=setup;S.waiting=false;S.hand=['06','01','35','26','32'].map(id=>instance(id,id==='35'));S.players=ids.map((id,i)=>player(id,i+1,!setup&&id==='c03'));S.opponent=0;
 S.own=[{center:'12',mis:setup?[]:['09']},{center:'26',mis:setup?[]:['17','11']},{center:'10',mis:[]}];
 if(setup)S.hand=S.hand.slice(0,5-(ids.length+1)+1);
 S.deckCount=20-3-S.own.reduce((n,f)=>n+f.mis.length,0)-S.hand.length;
 S.grave=['16','23','22','29'].map(id=>instance(id,false,3));S.action=null;S.target=null;S.selected=null;S.investigation=null;S.support=new Set();S.contribution=[];S.supportEvents=0;S.overlay=null;S.timer='response';
}
function mini(inst,opts={}){
 const c=C[inst.id],tag=opts.static?'div':'button',attrs=opts.static?'':`data-action="card" data-key="${inst.key}" aria-label="${h(c.name)}，${c.qualities.join('、')}${inst.blood?'，血染':''}"`;
 return `<${tag} class="mini-card ${c.name.length>=9?'long-name':''}" ${attrs}><img class="mini-art" loading="lazy" src="${h(c.art)}" alt=""><span class="mini-spine"></span><span class="mini-name">${c.name}</span><span class="mini-flags">${Object.keys(qp).filter(n=>c.qualities.includes(n)).map(n=>`<span class="mini-flag" style="--q:${qp[n].color}" title="${n}">${qicon(n)}</span>`).join('')}</span>${inst.blood?'<span class="blood-stamp">血染</span>':''}${owner(inst.owner)}</${tag}>`;
}
function topbar(title,sub='',back='home',right=''){return `<header class="topbar">${ib('back',back,'返回')}<div class="top-copy"><h2>${title}</h2>${sub?`<small>${sub}</small>`:''}</div>${right}</header>`;}
function clock(){const modes={response:['响应','00:27','clock'],long:['长考','04:38','clock'],reconnect:['重连','00:18','clock']};const m=modes[S.timer];return `<div class="response-clock">${icon(m[2])}<div><small>${m[0]} <span class="sr-only">倒计时</span></small>${m[1]}</div></div>`;}
function fieldView(field,index,self=false){
 if(field.solved)return `<div class="scene cleared"><span class="cleared-mark">${icon('check')}</span><span class="scene-label">现场${['Ⅰ','Ⅱ','Ⅲ'][index]} · 已侦破</span></div>`;
 const selectable=S.action&&(S.action==='place'?self:!self),chosen=S.target?.index===index&&S.target.self===self;
 const pub=self||field.publicCenter,known=!self&&field.known?.length>0;
 const count=field.mis.length,layers=Math.min(count,3),center=field.center;
 return `<button class="scene ${selectable?'targetable':''} ${chosen?'chosen':''} ${field.solved?'removed':''}" data-action="scene" data-index="${index}" data-self="${self}" aria-label="${self?'自己':S.players[S.opponent].name}的现场${index+1}，${count}张误导${known?'，含曾公开记录':''}"><span class="scene-stack"><span class="center-card ${pub?'':'back'}">${pub?`<img src="${C[center].face}" alt="${self?C[center].name:'已公开的'+C[center].name}">`:''}</span>${Array.from({length:layers},(_,i)=>`<span class="mislead ${i===1?'layer-two':i===2?'layer-three':''}"><img src="../assets/ui/card-back-v01.svg" alt=""></span>`).reverse().join('')}${owner(self?0:S.players[S.opponent].seat)}${known?'<span class="tag known">曾公开 1</span>':field.publicCenter&&!self?'<span class="tag public">公开中</span>':''}</span><span class="scene-label"><span>现场${['Ⅰ','Ⅱ','Ⅲ'][index]}</span><small>${field.solved?'已侦破':'误导 '+count}</small></span></button>`;
}
function renderBattle(){
 const p=S.players[S.opponent],selecting=!!S.action,sel=S.hand.find(c=>c.key===S.selected),hand=S.hand;
 const process=S.investigation?['调查仍在进行','返回调查面板继续处理']:S.setup?['出题进行中','为自己的现场布置误导']:S.waiting?['等待波西行动','你可以查看已知信息与自己的牌']:S.action==='place'?['选择自己的现场','这张牌将背面追加至最外侧']:S.action==='investigate'?['选择调查现场','可切换对手；确认前仍能取消']:['轮到你执笔','点手牌，选择布置或调查'];
 return `<section class="screen battle"><header class="match-bar">${ib('menu','game-menu','对局菜单')}<div class="turn-copy">${S.setup?'开局 · 同时出题':'第03回合'}<b>${S.setup?'请写下你的诡计':S.waiting?'波西的回合':'你的回合'}</b></div>${clock()}</header><div class="opponents" aria-label="切换当前查看的对手">${S.players.map((v,i)=>`<button class="opponent ${i===S.opponent?'active':''} ${v.dead?'dead':''}" data-action="opponent" data-index="${i}" aria-pressed="${i===S.opponent}">${avatar(v.id,v.dead?'dead':'')}<span><strong>${v.name}</strong><small>${v.dead?'尸体 · 可调查':i===S.opponent?'当前查看':'存活'}</small></span></button>`).join('')}</div><section class="field field-top"><div class="field-heading"><b>${p.name}的现场</b><span class="field-counts">手牌 ${p.hand} · 牌库 ${p.deck}</span></div><div class="field-scenes">${p.fields.map((f,i)=>fieldView(f,i)).join('')}</div></section><div class="process-strip ${selecting?'selecting':''}">${icon(S.action==='investigate'?'eye':'quill')}<div><b>${process[0]}</b><small>${process[1]}</small></div><span class="step">${S.setup?'出题':selecting?'选目标':'自由行动'}</span></div><section class="field field-bottom"><div class="field-heading"><b>我的现场</b><span class="my-label label">${icon('lock')}仅自己可查看</span></div><div class="field-scenes">${S.own.map((f,i)=>fieldView(f,i,true)).join('')}</div></section><section class="hand-region"><div class="hand-header"><b>你的手牌 <span class="cyan">${hand.length}</span><small>${S.moreCards?'超过5张也无需弃牌':'左右滑动浏览'}</small></b><div class="hand-tools"><button class="pile-button" data-action="draw-pile" aria-label="查看牌库张数">${icon('cards')}${S.deckCount}</button><button class="pile-button" data-action="grave" aria-label="查看公共墓地">${icon('grave')}${S.grave.length}</button></div></div><div class="hand-track">${hand.map(c=>mini(c)).join('')}</div></section><footer class="battle-footer">${S.investigation?`<div class="action-summary"><b>调查尚未结束</b><small>查看桌面不会中断调查</small></div>${btn('继续处理','resume-investigation','cyan-bg')}`:selecting?`${btn('取消','cancel-action','cancel')}<div class="action-summary"><b>${sel?C[sel.id].name:''}</b><small>${S.target?`${S.action==='place'?'自己':p.name} · 现场${['Ⅰ','Ⅱ','Ⅲ'][S.target.index]}`:'尚未选择现场'}</small>${sel?.blood?`<small class="risk-inline">若入墓，${sel.owner===0?'你':S.players.find(v=>v.seat===sel.owner)?.name||'原持有者'}败北</small>`:''}</div>${btn('确认'+(S.action==='place'?'布置':'调查'),'confirm-action','cyan-bg',S.target?'':'disabled')}`:S.setup?`<div class="action-summary"><b class="setup-ribbon">准备完成 ${S.players.length}/${S.players.length+1}</b><small>你可以保留手牌</small></div>${btn('完成出题','finish-setup','primary')}`:S.waiting?`<div class="action-summary"><b>等待对手</b><small>长考池 05:00 · 查看详情不消耗新响应</small></div>${btn('对手行动中','resume-turn','paper small','disabled')}`:`<div class="action-summary">你有 ${S.own.filter(f=>!f.solved).length} 处现场<small style="display:block">长考池 05:00</small></div>${btn('结束回合','end-turn','paper')}`}</footer></section>`;
}
function renderHome(){return `<section class="screen home"><header class="home-top"><div>未定稿公馆<br>UNFINISHED MANUSCRIPT</div><button class="profile-button" data-action="profile">${avatar(S.profile.character)}<span>${h(S.profile.name)}</span>${icon('down')}</button></header><div class="home-hero"><img class="hero-character" src="${C['34'].art}" alt="纯白聒噪手持全息羽毛笔"><span class="hero-edition">一场尚未写完的犯罪喜剧</span><img class="home-wordmark" src="../assets/ui/wordmark-v01.svg" alt="推理小说家的对决"></div><div class="home-actions">${btn('<span>创建房间<small style="display:block">邀请朋友，或与电脑对决</small></span>'+icon('arrow'),'create-room','primary cut')}${btn('<span>加入房间</span>'+icon('arrow'),'join-room','paper cut')}<div class="home-secondary"><button data-action="deck"><span>我的卡组</span>${icon('cards')}</button><button data-action="library"><span>诡计图鉴</span>${icon('book')}</button></div></div><footer class="home-quote"><span>「事实留给侦探，结尾归我。」</span><span>纯白聒噪</span></footer></section>`;}
function renderRoom(){
 return `<section class="screen">${topbar('开场之前','房主安排座位，所有人准备后开始','home')}<div class="room-banner"><p>房间码 · ${S.roomBots.length+1}/4位作家</p><div class="room-code">V7K2<button data-action="copy-room" aria-label="复制房间码">${icon('copy')}</button></div><p>2—4人，各自为战。</p></div><div class="page-scroll"><div class="room-roster"><div class="seat-row">${avatar(S.profile.character)}<div><h3>${h(S.profile.name)} <span class="tag">你${S.host?' · 房主':''}</span></h3><small>卡组：${h(S.deckName)}</small></div><span class="seat-status">${S.roomReady?'已准备':'未准备'}</span></div>${S.roomBots.map((id,i)=>`<div class="seat-row">${avatar(id)}<div><h3>${CAST[id].name}</h3><small>电脑 · 基础难度</small></div><span class="seat-status">已准备</span>${S.host?`<button class="remove-bot" data-action="remove-bot" data-index="${i}" aria-label="移除${CAST[id].name}">−</button>`:''}</div>`).join('')}${S.roomBots.length<3?`<div class="empty-seat"><span class="label">空席 · 等待入座</span>${S.host?btn('＋ 添加电脑','add-bot','small'):''}</div>`:''}</div><div class="room-deck"><button data-action="choose-deck">${icon('cards')}<div><b>${h(S.deckName)}</b><small>20张 · 血染${S.deck.filter(c=>c.blood).length}张 · 选择卡组</small></div>${icon('arrow')}</button></div><p class="room-note">当前使用本地卡组。创作力为3，开局将有三处现场。</p></div><footer class="bottom-bar">${btn(S.roomReady?'取消准备':'准备','room-ready',S.roomReady?'':'paper')}${btn(S.host?'开始对决':'等待房主','start-room','primary',S.host&&S.roomReady&&S.roomBots.length>=1&&validateDeck(S.deck)?'':'disabled')}</footer></section>`;
}
function libraryGrid(){
 const cards=D.cards.filter(c=>(!S.search||c.name.includes(S.search))&&(!S.filter||c.qualities.includes(S.filter)));
 return cards.length?cards.map(c=>{const count=S.deck.filter(d=>d.id===c.id).length;return `<article class="library-item">${mini({id:c.id,key:'library-'+c.id,blood:false,owner:0})}${S.libraryOnly?'':`<div class="quantity"><button data-action="deck-minus" data-id="${c.id}" aria-label="减少${c.name}" ${count?'':'disabled'}>−</button><span>${count}</span><button data-action="deck-plus" data-id="${c.id}" aria-label="加入${c.name}" ${count>=4||S.deck.length>=20?'disabled':''}>＋</button></div>`}</article>`;}).join(''):'<div class="empty-state">没有符合条件的诡计。<br>换一种素质或卡名试试。</div>';
}
function renderDeck(){return `<section class="screen deck-screen">${topbar(S.libraryOnly?'诡计图鉴':'创作素材库',S.libraryOnly?'完整38张诡计 · 全卡池开放':'同名至多4张，普通与血染合计','home',ib('menu','deck-menu','本地卡组与导入导出'))}<div class="deck-head"><div><h3>${S.libraryOnly?'所有诡计，尽在笔下':h(S.deckName)}</h3><small>${S.libraryOnly?'点击卡牌阅读完整效果':'每个副本可分别设置血染'}</small></div><div class="deck-total ${S.deck.length!==20?'invalid':''}">${S.libraryOnly?'38':S.deck.length}<span>${S.libraryOnly?'':' /20'}</span></div></div><div class="deck-filters"><div class="search-line">${icon('search')}<input id="card-search" aria-label="搜索诡计卡名" placeholder="搜索卡名" value="${h(S.search)}">${S.search?ib('close','clear-search','清空搜索'):''}</div><div class="filter-qualities"><button data-action="filter" data-quality="" class="${S.filter?'':'active'}">${icon('book')}全部</button>${Object.keys(qp).map(n=>`<button data-action="filter" data-quality="${n}" style="--q:${qp[n].color}" class="${S.filter===n?'active':''}" aria-pressed="${S.filter===n}">${qicon(n)}${n}</button>`).join('')}</div></div><div class="page-scroll"><div class="deck-grid">${libraryGrid()}</div></div>${S.libraryOnly?`<footer class="bottom-bar"><div class="deck-bottom-copy">卡面只显示卡名与素质<br><b>点击后查看效果</b></div>${btn('编辑卡组','edit-library-deck','paper')}</footer>`:`<footer class="bottom-bar"><button class="pile-button" data-action="deck-list" style="color:var(--paper);min-height:44px;background:none;border:0;text-align:left"><span class="deck-bottom-copy"><b>已选卡组 ${S.deck.length}张 ${icon('arrow')}</b><br>血染 ${S.deck.filter(c=>c.blood).length}张 · 逐副本设置</span></button>${btn('保存卡组','save-deck','primary',validateDeck(S.deck)?'':'disabled')}</footer>`}</section>`;}
function renderInvestigation(){
 const inv=S.investigation,attack=C[inv.card.id],target=C[inv.lastId],ok=inv.stage==='window';
 return `<section class="screen resolution">${topbar('调查进行中',`${S.players[inv.player].name} · 现场${['Ⅰ','Ⅱ','Ⅲ'][inv.field]}`,'minimize-investigation')}<div class="investigation-title ${ok?'success':''}"><span class="eyebrow">最外层误导 / 已揭示</span><h2>${ok?'这处误导，识破。':'线索在这里断了。'}</h2><p>${ok?'共同素质成立，相关结算已完成。':'素质未能匹配，调查失败。'}</p></div><div class="phase-steps"><span>${icon('check')}揭示</span>→<span>${icon('check')}适用效果</span>→<span>${icon('check')}素质检验</span></div><div class="investigation-body"><div class="match-cards"><div class="evidence-card"><span>你的调查牌</span><img src="${attack.face}" alt="${attack.name}"><h3>${attack.name}</h3>${qlist(attack.qualities,'small')}</div><div class="match-connector">${ok?'＝':'≠'}</div><div class="evidence-card"><span>对方的误导</span><img src="${target.face}" alt="${target.name}"><h3>${target.name}</h3>${qlist(target.qualities,'small')}</div></div><div class="match-summary"><span class="big-check">${ok?'✓':'×'}</span><h3>${ok?'共同素质：'+inv.shared.join('、'):'没有共同素质'}</h3><p>${ok?'该误导已进入公共墓地。你现在可以继续调查，或主动中断。':'该误导保持正面，直到其所在场区玩家的回合开始时翻回。'}</p></div>${ok?'<p class="legal-window">下一目标尚未开始处理 · 现在可以主动中断</p>':''}</div><footer class="bottom-bar">${ok?btn('主动中断','interrupt','')+btn('继续调查 '+icon('arrow'),'continue-investigation','cyan-bg'):btn('完成收尾，返回行动','failed-return','paper')}</footer></section>`;
}
function coverage(){const inv=S.investigation,base=C[inv.card.id].qualities,selected=S.hand.filter(c=>S.support.has(c.key)),extra=[...new Set(selected.flatMap(c=>C[c.id].qualities))],required=C[S.players[inv.player].fields[inv.field].center].qualities,provided=new Set([...base,...extra]);return {base,selected,extra,required,missing:required.filter(n=>!provided.has(n))};}
function renderSupport(){const inv=S.investigation,field=S.players[inv.player].fields[inv.field],c=C[field.center],cov=coverage();return `<section class="screen resolution">${topbar('检验中心诡计',`${S.players[inv.player].name} · 现场${['Ⅰ','Ⅱ','Ⅲ'][inv.field]}`,'minimize-investigation')}<div class="investigation-title"><span class="eyebrow">调查深入 / 中心已揭示</span><h2>拿出你的佐证。</h2><p>一次选定，同时展示。也可以选择0张。</p></div><div class="support-target"><img src="${c.face}" alt="${c.name}"><div><small>中心诡计 · 公开中</small><h3>${c.name}</h3>${qlist(c.qualities)}</div></div><div class="coverage"><div class="coverage-row"><span>调查牌提供</span>${qlist(cov.base,'small')}</div><div class="coverage-row"><span>佐证提供</span>${cov.extra.length?qlist(cov.extra,'small'):'<span class="label" style="padding-top:5px;color:#71685a">尚未选择</span>'}</div><div class="coverage-result ${cov.missing.length?'':'good'}">${S.showingSupport?'正在同时展示佐证…':cov.missing.length?'还缺：'+cov.missing.join('、'):'已完整覆盖中心要求'}</div></div><div class="support-hand"><div class="support-label"><span>选择佐证 · 已选${cov.selected.length}张</span><small>调查牌不在此列</small></div><div class="support-cards">${S.hand.map(c=>`<button class="support-option ${S.support.has(c.key)?'selected':''}" data-action="support-toggle" data-key="${c.key}" aria-label="${C[c.id].name}${c.blood?'，血染':''}" aria-pressed="${S.support.has(c.key)}" ${S.showingSupport?'disabled':''}><img src="${C[c.id].face}" alt=""><span class="support-copy"><b>${C[c.id].name}</b>${qlist(C[c.id].qualities,'small')}</span><span class="select-indicator">${S.support.has(c.key)?'✓':''}</span>${c.blood?'<span class="tag blood" style="position:absolute;left:2px;bottom:3px;font-size:8px">血染</span>':''}</button>`).join('')}</div><p class="support-note">佐证展示后立即恢复非公开，留在手中；本次贡献保留。血染牌仅用于佐证不会因本次展示触发败北。</p></div><footer class="bottom-bar"><div class="support-submit-info">${cov.selected.length?'一次同时展示 '+cov.selected.length+' 张':'不展示手牌，直接检验'}<br>即使素质不足也可提交</div>${btn(cov.selected.length?'展示佐证并检验':'0张佐证，继续检验','support-submit','primary',S.showingSupport?'disabled':'')}</footer></section>`;}
function renderOutcome(){const inv=S.investigation,success=inv.outcome==='success',interrupted=inv.outcome==='interrupted',c=C[inv.centerId||inv.lastId];return `<section class="screen resolution">${topbar('本次调查结束','结算摘要','finish-investigation')}<div class="investigation-title ${success?'success':''}"><span class="eyebrow">${success?'中心要求已完整覆盖':interrupted?'在合法窗口主动中断':inv.failureAt==='center'?'中心要求未完整覆盖':'误导检验未通过'}</span><h2>${success?'完全侦破。':interrupted?'留下一点悬念。':'这次，未能侦破。'}</h2><p>${success?'你写出了这个现场的真相。':interrupted?'已识破的误导不会恢复。':inv.failureAt==='center'?'已揭示的中心诡计保持正面。':'未被识破的误导保持正面。'}</p></div><div class="investigation-body"><img class="solved-art" src="${c.face}" alt="${c.name}"><div class="match-summary"><h3>${success?'取得'+inv.reward+'张创作素材':interrupted?'调查已中断':'调查失败'}</h3><p>${success?`从${S.players[inv.player].name}牌库顶强制取得${inv.reward}张牌。中心诡计与调查牌已进入墓地。`:interrupted?'调查牌按本次实际去向进入墓地；未开始处理下一目标。':'调查牌已进入墓地，未完全侦破该现场。'}</p>${S.contribution?.length?`<p style="margin-top:10px">佐证已收回，${S.contribution.length}张牌仍在手中。</p>`:''}</div></div><footer class="bottom-bar">${btn('返回自由行动 '+icon('arrow'),'finish-investigation','paper')}</footer></section>`;}
function renderResult(){return `<section class="screen result"><header class="home-top"><div>未定稿公馆<br>本场对决已落幕</div>${owner(0)}</header><div class="result-art"><img src="${C['34'].art}" alt="胜者纯白聒噪"><div class="result-heading"><small>最后一位未被淘汰的作家</small><h2>结尾，归你。</h2></div></div><div class="result-copy"><h3>${h(S.profile.name)} 获胜</h3><p>在与波西的最终对决中，波西的最后一处现场被完全侦破。</p><div class="result-facts"><div>胜者<b>${h(S.profile.name)}</b></div><div>结束原因<b>最后一处现场失守</b></div></div>${btn('创建新房 '+icon('arrow'),'create-room','primary cut')}${btn('返回首页','home','paper')}<p class="room-closed">本场房间已关闭。再次对决请创建或加入新房间。</p></div></section>`;}
function renderEliminated(){return `<section class="screen result"><header class="home-top"><div>未定稿公馆<br>你已成为尸体</div>${owner(0)}</header><div class="result-art"><img src="${C['34'].art}" alt="纯白聒噪"><div class="result-heading"><small>本次败因 · ${S.defeatReason||'主动投降'}</small><h2>这次，先搁笔。</h2></div></div><div class="result-copy"><h3>你的对决结束了</h3><p>你的牌保留在当前区域，其他作家的故事仍在继续。原对局结束后，你会收到胜者消息。</p><div class="result-facts"><div>状态<b>已淘汰</b></div><div>场区<b>保留，可被调查</b></div></div>${btn('创建新房 '+icon('arrow'),'create-room','primary cut')}${btn('返回首页','home','paper')}<p class="room-closed">离开后不再接收原对局实时画面。</p></div></section>`;}
function detailSheet(o){
 const inst=o.instance,c=C[inst.id],canAct=o.context==='hand'&&!S.waiting&&!S.investigation;
 const status=o.context==='public-field'?'场上牌 · 正面公开':o.context==='known'?'曾公开记录 · 当前背面':o.context==='field'?'仅自己可查看':o.context==='grave'?'公共墓地 · 正面公开':o.context==='library'?'卡牌图鉴':'你的手牌';
 const main=c[inst.blood?'blood':'normal'],other=c[inst.blood?'normal':'blood'];
 return {title:'诡计一览',sub:status,full:true,body:`<div class="detail-status"><span class="tag ${o.context==='known'?'known':(o.context==='grave'||o.context==='public-field')?'public':'private'}" style="color:var(--ink)">${status}</span><span class="tag ${inst.blood?'blood':''}">${inst.blood?'血染':'普通'}</span></div><div class="detail-hero"><img src="${c.face}" alt="${c.name}"><div class="detail-meta"><small class="eyebrow">${c.event}</small><h3>${c.name}</h3>${qlist(c.qualities)}<div class="owner-line">${owner(inst.owner)}携带入局者<br>${inst.owner===0?h(S.profile.name):S.players.find(p=>p.seat===inst.owner)?.name||'席位'+(inst.owner+1)}</div></div></div><div class="effect-heading"><span>当前效果 · ${inst.blood?'血染':'普通'}</span><span>诡计牌</span></div><p class="effect-text">${effect(main)}</p><details class="effect-compare"><summary>对照效果 · ${inst.blood?'普通':'血染'} ${icon('down')}</summary><p>${effect(other)}</p></details><p class="knowledge">${h(c.explanation)}</p>${inst.blood?`<div class="risk-note">若此牌实际进入墓地，携带它入局的${inst.owner===0?'你':S.players.find(p=>p.seat===inst.owner)?.name||'原持有者'}败北。替代去向与立即终局会影响后续处理。</div>`:''}`,footer:canAct?`${btn('布置为误导','use-place','paper')}${S.setup?'':btn('用于调查 '+icon('arrow'),'use-investigate','primary')}`:o.context==='library'&&!S.libraryOnly?btn('加入卡组','detail-add','primary',S.deck.length>=20||S.deck.filter(d=>d.id===c.id).length>=4?'disabled':''):btn('收起详情','close','paper')};
}
function chainSheet(o){
 const f=o.self?S.own[o.index]:S.players[S.opponent].fields[o.index],who=o.self?'自己':S.players[S.opponent].name;
 const rows=f.mis.map((id,i)=>({id,index:i,type:'mis'})).reverse().concat([{id:f.center,index:-1,type:'center'}]);
 return {title:who+' · 现场'+['Ⅰ','Ⅱ','Ⅲ'][o.index],sub:o.self?'私下查看 · 仅自己可见':'外层 → 内层 → 中心',full:true,body:`<p class="muted-copy" style="margin-bottom:15px">误导按后放先处理。${o.self?'此处的私下查看不会向其他人揭示。':'未知牌仅显示牌背；曾公开记录与当前位置公开状态分开。'}</p><div class="field-chain">${rows.map((r,i)=>{const known=!o.self&&r.type==='mis'&&f.known?.includes(r.index),pub=o.self||(r.type==='center'?f.publicCenter:f.publicMis?.includes(r.index));return `<button class="chain-row" data-action="field-card" data-index="${r.index}" data-self="${o.self}" data-field="${o.index}" ${pub||known?'':'aria-disabled="true"'}><img class="${pub?'':'back-image'}" src="${pub?C[r.id].face:'../assets/ui/card-back-v01.svg'}" alt="${pub?C[r.id].name:'未知牌背'}"><div><span class="chain-step">${r.type==='center'?'中心诡计':i===0?'最外侧误导':'内层误导'}</span><b>${pub?C[r.id].name:known?'曾公开 · 查看记录':'牌面尚未公开'}</b><small>${o.self?'仅自己可查看':pub?'当前正面公开':known?'当前背面，保留已知记录':'当前背面'}</small></div>${owner(o.self?0:S.players[S.opponent].seat)}${pub||known?icon('arrow'):icon('lock')}</button>`;}).join('')}</div>`,footer:btn('返回桌面','close','paper')};
}
function getSheet(){
 const o=S.overlay;if(!o)return null;
 if(o.kind==='detail')return detailSheet(o);
 if(o.kind==='chain')return chainSheet(o);
 if(o.kind==='grave')return {title:'公共墓地',sub:S.grave.length+'张 · 正面公开',full:true,body:`<div class="plain-list">${S.grave.map(c=>`<button class="chain-row" data-action="grave-card" data-key="${c.key}" style="margin-bottom:9px"><img src="${C[c.id].face}" alt="${C[c.id].name}"><div><b>${C[c.id].name}</b><small>${C[c.id].qualities.join(' · ')}</small></div>${owner(c.owner)}${icon('arrow')}</button>`).join('')}</div>`,footer:btn('返回桌面','close','paper')};
 if(o.kind==='game-menu')return {title:'暂歇一笔',sub:'对局仍在进行',body:`<div class="plain-list">${btn('规则速览 '+icon('book'),'rules','paper wide')}${btn('公共墓地 '+icon('grave'),'grave','paper wide', 'style="margin-top:10px"')}${S.investigation?btn('继续本次调查','resume-investigation','cyan-bg wide','style="margin-top:10px"'):''}${btn('投降','surrender','wide','style="margin-top:24px;border-color:var(--red);color:var(--red)"')}</div>`,footer:btn('继续对局','close','paper')};
 if(o.kind==='rules')return {title:'规则速览',sub:'对决桌上的基本约定',body:`<div class="effect-text"><p>布置：手牌背面追加到自己的现场最外侧。</p><p style="margin-top:12px">调查：从最外侧误导向中心推进；误导只需一种共同素质，中心需要完整覆盖。</p><p style="margin-top:12px">佐证：一次选定，同时展示，之后立即恢复非公开并留在手中。</p><p style="margin-top:12px">血染牌实际进入墓地时，携带该牌入局的人败北。</p><p style="margin-top:12px">自己的回合结束时牌库为空，且尚未胜利，则毕业败北。</p></div>`,footer:btn('知道了','close','paper')};
 if(o.kind==='surrender')return {title:'现在搁笔？',sub:'投降后立即淘汰',body:'<p class="effect-text">你的卡牌留在当前区域，其他人仍可调查你的现场。你将离开实时对局，最终胜者消息会在对局结束后送达。</p>',footer:btn('继续写下去','close','paper')+btn('确认投降','confirm-surrender','primary')};
 if(o.kind==='profile')return {title:'你的署名',sub:'昵称与身份保存在当前浏览器',body:`<label class="form-label" for="nickname">笔名</label><input class="text-input" id="nickname" maxlength="12" value="${h(S.profile.name)}" autocomplete="off"><label class="form-label">选择头像</label><div class="profile-grid">${D.cast.map(c=>`<button class="profile-choice ${S.profile.character===c.id?'active':''}" data-action="pick-avatar" data-id="${c.id}">${avatar(c.id)}${c.name}</button>`).join('')}</div><p class="form-error" id="form-error"></p>`,footer:btn('保存署名','save-profile','primary')};
 if(o.kind==='join')return {title:'凭邀请入席',sub:'输入朋友的房间码',body:`<label class="form-label" for="room-code-input">房间码</label><input class="text-input" id="room-code-input" inputmode="text" autocomplete="off" maxlength="6" placeholder="例如 V7K2"><p class="form-error" id="form-error"></p>`,footer:btn('取消','close','paper')+btn('加入房间','confirm-join','primary')};
 if(o.kind==='deck-list')return {title:'已选卡组 · '+S.deck.length+'张',sub:'点每个副本，单独切换普通／血染',full:true,body:`<label class="form-label" for="deck-name">卡组名称</label><input class="text-input" id="deck-name" value="${h(S.deckName)}" maxlength="20"><div class="plain-list">${[...new Set(S.deck.map(c=>c.id))].map(id=>`<div class="plain-row"><div><b>${C[id].name}</b><div class="copy-settings">${S.deck.filter(c=>c.id===id).map((c,i)=>`<button class="copy-token ${c.blood?'blood':''}" data-action="toggle-blood" data-key="${c.key}" aria-pressed="${c.blood}">副本${i+1} · ${c.blood?'血染':'普通'}</button>`).join('')}</div></div></div>`).join('')}</div>`,footer:btn('完成设置','close','paper')};
 if(o.kind==='deck-menu')return {title:'本地卡组',sub:'在这个浏览器保存与分享',body:`<div class="plain-list">${S.savedDecks.map((d,i)=>`<div class="plain-row"><div><b>${h(d.name)}</b><small>20张 · 血染${d.cards.filter(c=>c.blood).length}张</small></div>${btn('使用','load-deck','small',`data-index="${i}"`)}</div>`).join('')}</div>${btn('新建空白卡组','new-deck','paper wide','style="margin-top:18px"')}<div style="display:flex;gap:8px;margin-top:10px">${btn('导入文本','import','paper','style="flex:1"')}${btn('导出文本','export','paper','style="flex:1"')}</div>`,footer:btn('收起','close','paper')};
 if(o.kind==='choose-deck')return {title:'选择本地卡组',sub:'入局前需要20张有效卡组',body:`<div class="plain-list">${S.savedDecks.map((d,i)=>`<div class="plain-row"><div><b>${h(d.name)}</b><small>20张 · 血染${d.cards.filter(c=>c.blood).length}张</small></div>${btn('选择','room-deck','small',`data-index="${i}"`)}</div>`).join('')}</div>`,footer:btn('取消','close','paper')};
 if(o.kind==='share')return {title:o.mode==='import'?'导入卡组':'导出卡组',sub:'卡名、数量与逐副本血染一起保存',body:`<label class="form-label" for="share-text">卡组文本</label><textarea class="share-text" id="share-text" ${o.mode==='export'?'readonly':''}>${o.mode==='export'?h(JSON.stringify({format:'mystery-deck-ui',version:1,name:S.deckName,cards:S.deck.map(({id,blood})=>({id,blood}))},null,2)):''}</textarea><p class="form-error" id="form-error"></p>`,footer:btn('取消','close','paper')+btn(o.mode==='import'?'校验并导入':'复制文本',o.mode==='import'?'confirm-import':'copy-export','primary')};
 return null;
}
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2400);}
function openSheet(value){focusBeforeSheet=document.activeElement;S.overlay=value;renderOverlay();}
function closeSheet(){S.overlay=null;renderOverlay();if(focusBeforeSheet?.isConnected)focusBeforeSheet.focus({preventScroll:true});}
function renderOverlay(){
 const root=$('#overlay-root'),sheet=getSheet();$('#app').inert=!!sheet;
 if(!sheet){root.innerHTML='';$('#app').removeAttribute('aria-hidden');return;}
 $('#app').setAttribute('aria-hidden','true');root.innerHTML=`<div class="shade"><section class="sheet ${sheet.full?'full':''}" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><header class="sheet-head"><div>${sheet.sub?`<small>${sheet.sub}</small>`:''}<h2 id="sheet-title">${sheet.title}</h2></div>${ib('close','close','关闭面板')}</header><div class="sheet-body">${sheet.body}</div>${sheet.footer?`<footer class="sheet-footer">${sheet.footer}</footer>`:''}</section></div>`;
 requestAnimationFrame(()=>{const el=root.querySelector('input:not([type=checkbox]),textarea')||root.querySelector('button');el?.focus({preventScroll:true});});
}
function updateReview(){
 const entry=screens.find(e=>e[0]===S.review)||screens[0];$('#review-title').textContent=entry[1];$('#review-description').textContent=entry[2];$('#review-hint').textContent=entry[3];
 $('#review-nav').innerHTML=screens.map((e,i)=>`<button class="${S.review===e[0]?'active':''}" data-review="${e[0]}" ${S.review===e[0]?'aria-current="page"':''}><span>${String(i+1).padStart(2,'0')}</span>${e[1]}</button>`).join('');
 $('#device').dataset.variant=S.variant;
}
function render(){
 const views={battle:renderBattle,home:renderHome,room:renderRoom,deck:renderDeck,investigation:renderInvestigation,support:renderSupport,outcome:renderOutcome,result:renderResult,eliminated:renderEliminated};
 $('#app').innerHTML=(views[S.screen]||renderBattle)();renderOverlay();updateReview();
}
function toScreen(screen,review=screen){S.overlay=null;S.screen=screen;S.review=review;render();}
function openCard(key){
 if(key.startsWith('library-'))return openSheet({kind:'detail',instance:instance(key.slice(8)),context:'library'});
 const inst=S.hand.find(c=>c.key===key)||(key.startsWith('extra-')?{id:['08','18','38'][Number(key.slice(6))],key,blood:false,owner:0}:null);
 if(inst)openSheet({kind:'detail',instance:inst,context:'hand'});
}
function chooseUse(action){const inst=S.overlay?.instance;if(!inst||S.waiting||S.investigation)return;S.selected=inst.key;S.action=action;S.target=null;S.overlay=null;S.screen='battle';S.review='battle';render();toast(action==='place'?'选择自己的现场，背面追加到最外侧。':'选择一位对手的现场。');}
function resolveOuter(){
 const inv=S.investigation,p=S.players[inv.player],f=p.fields[inv.field],id=f.mis.at(-1);inv.lastId=id;inv.shared=C[inv.card.id].qualities.filter(n=>C[id].qualities.includes(n));
 if(inv.shared.length){f.mis.pop();S.grave.push(instance(id,false,p.seat));inv.stage='window';}else{f.publicMis=[...new Set([...(f.publicMis||[]),f.mis.length-1])];inv.stage='failed';}
 S.screen='investigation';S.review='investigation';
}
function startInvestigation(){const c=S.hand.find(c=>c.key===S.selected);if(!c||!S.target||S.target.self)return;S.hand=S.hand.filter(x=>x.key!==c.key);S.investigation={card:c,player:S.opponent,field:S.target.index,stage:'start',reward:0};S.selected=null;S.action=null;S.target=null;S.overlay=null;const f=S.players[S.opponent].fields[S.investigation.field];if(f.mis.length)resolveOuter();else{f.publicCenter=true;S.investigation.stage='support';S.screen='support';S.review='support';}render();}
function continueInvestigation(){const inv=S.investigation;if(!inv||inv.stage!=='window')return;const f=S.players[inv.player].fields[inv.field];if(f.mis.length)resolveOuter();else{f.publicCenter=true;inv.stage='support';S.support=new Set();S.screen='support';S.review='support';}render();}
function discardInvestigator(){if(S.investigation&&!S.investigation.discarded){S.grave.push(S.investigation.card);S.investigation.discarded=true;}}
function finishOutcome(outcome){
 const inv=S.investigation,p=S.players[inv.player],f=p.fields[inv.field];if(inv.stage==='support'||outcome==='success')inv.centerId=f.center;inv.failureAt=inv.centerId?'center':'misdirection';inv.outcome=outcome;inv.stage='outcome';
 if(outcome==='success'){f.solved=true;S.grave.push(instance(f.center,false,p.seat));inv.reward=Math.min(3,p.deck);p.deck-=inv.reward;S.hand.push(...['03','09','21'].slice(0,inv.reward).map(id=>instance(id,false,p.seat)));}
 discardInvestigator();S.showingSupport=false;S.support=new Set();S.screen='outcome';render();
}
function submitSupport(){
 if(S.showingSupport)return;const inv=S.investigation,cov=coverage();S.contribution=cov.selected.map(c=>c.key);S.contributedQualities=[...new Set([...cov.base,...cov.extra])];
 const finish=()=>{if(S.investigation!==inv)return;finishOutcome(cov.missing.length?'failed':'success');};
 if(cov.selected.length){S.supportEvents++;S.showingSupport=true;render();setTimeout(finish,650);}else finish();
}
function adjustDeck(id,delta){const count=S.deck.filter(c=>c.id===id).length;if(delta>0){if(count>=4)return toast('同名牌普通与血染合计最多4张。');if(S.deck.length>=20)return toast('卡组已满20张，请先移除一张。');S.deck.push(instance(id));}else{const index=S.deck.findLastIndex(c=>c.id===id);if(index>=0)S.deck.splice(index,1);}render();}
function persistDeck(){if(!validateDeck(S.deck))return toast('卡组需要20张，同名最多4张。');S.savedDecks[S.activeDeck]={name:S.deckName.trim()||'未命名卡组',cards:S.deck.map(({id,blood})=>({id,blood}))};try{localStorage.setItem('mystery.ui.v01.decks',JSON.stringify(S.savedDecks));toast('卡组已保存在当前浏览器。');}catch{toast('浏览器未允许保存，请先导出卡组文本。');}render();}
function loadDeck(index){const d=S.savedDecks[index];if(!d)return;S.activeDeck=index;S.deck=d.cards.map(c=>instance(c.id,c.blood));S.deckName=d.name;S.roomReady=false;}
async function copyText(text,success){try{await navigator.clipboard.writeText(text);toast(success);}catch{const area=$('#share-text');if(area){area.focus();area.select();toast('文本已选中，可使用系统复制。');}else toast('房间码为 V7K2，可手动复制。');}}
function loadScenario(key){
 S.overlay=null;S.resultMode='winner';S.showingSupport=false;
 if(['battle','card','setup','investigation','support'].includes(key)){
   resetBattle(key==='setup');S.screen='battle';
   if(key==='investigation'||key==='support'){S.selected=S.hand[0].key;S.target={self:false,index:0};S.action='investigate';startInvestigation();if(key==='support')continueInvestigation();}
   if(key==='card')S.overlay={kind:'detail',instance:S.hand[0],context:'hand'};
 }else if(key==='deck'){S.screen='deck';S.libraryOnly=false;S.search='';S.filter='';}
 else if(key==='room'){S.screen='room';S.host=true;S.roomReady=false;}
 else S.screen=key;
 S.review=key;render();
}
$('#device').addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const a=b.dataset.action;
 if(a==='close')return closeSheet();
 if(a==='home')return toScreen('home');
 if(a==='create-room'){S.host=true;S.roomReady=false;S.roomBots=['c02','c04'];return toScreen('room');}
 if(a==='join-room')return openSheet({kind:'join'});
 if(a==='confirm-join'){const code=$('#room-code-input').value.trim().toUpperCase();if(!/^[A-Z0-9]{4,6}$/.test(code)){$('#form-error').textContent='请输入4—6位字母或数字房间码。';return;}S.host=false;S.roomReady=false;return toScreen('room');}
 if(a==='profile')return openSheet({kind:'profile'});
 if(a==='pick-avatar'){S.profile.name=$('#nickname').value;S.profile.character=b.dataset.id;return renderOverlay();}
 if(a==='save-profile'){const name=$('#nickname').value.trim();if(!name){$('#form-error').textContent='请写下你的笔名。';return;}S.profile.name=name;try{localStorage.setItem('mystery.ui.v01.profile',JSON.stringify(S.profile));}catch{}S.overlay=null;return render();}
 if(a==='deck'||a==='library'){S.libraryOnly=a==='library';S.search='';S.filter='';return toScreen('deck');}
 if(a==='edit-library-deck'){S.libraryOnly=false;return render();}
 if(a==='opponent'){S.opponent=Number(b.dataset.index);S.target=null;return render();}
 if(a==='scene'){
   const index=Number(b.dataset.index),self=b.dataset.self==='true';
   if(S.action){if((S.action==='place')!==self)return toast(S.action==='place'?'请选择自己的现场。':'请选择对手的现场。');S.target={index,self};return render();}
   return openSheet({kind:'chain',index,self});
 }
 if(a==='field-card'){
   const self=b.dataset.self==='true',index=Number(b.dataset.index),fieldIndex=Number(b.dataset.field),f=self?S.own[fieldIndex]:S.players[S.opponent].fields[fieldIndex];
   const pub=self||(index===-1?f.publicCenter:f.publicMis?.includes(index)),known=!self&&index!==-1&&f.known?.includes(index);if(!pub&&!known)return toast('这张牌的牌面尚未公开。');
   return openSheet({kind:'detail',instance:instance(index===-1?f.center:f.mis[index],false,self?0:S.players[S.opponent].seat),context:self?'field':pub?'public-field':'known'});
 }
 if(a==='card')return openCard(b.dataset.key);
 if(a==='use-place')return chooseUse('place');
 if(a==='use-investigate')return chooseUse('investigate');
 if(a==='cancel-action'){S.action=null;S.selected=null;S.target=null;return render();}
 if(a==='confirm-action'){
   if(!S.target)return;
   if(S.action==='place'){const c=S.hand.find(c=>c.key===S.selected);if(!c)return;S.own[S.target.index].mis.push(c.id);S.hand=S.hand.filter(x=>x.key!==c.key);S.action=null;S.selected=null;S.target=null;render();return toast('误导已背面布置在最外侧，未公开牌面。');}
   return startInvestigation();
 }
 if(a==='finish-setup'){S.setup=false;const ids=['06','01','35','26','32'];while(S.hand.length<5&&S.deckCount>0){S.hand.push(instance(ids[S.hand.length],ids[S.hand.length]==='35'));S.deckCount--;}render();return toast('所有人完成出题，手牌补满至5张。');}
 if(a==='end-turn'){if(S.investigation)return toast('请先完成当前调查。');if(S.deckCount===0){S.defeatReason='回合结束时牌库为空';return toScreen('eliminated','result');}S.waiting=true;return render();}
 if(a==='resume-turn'){S.waiting=false;return render();}
 if(a==='draw-pile')return toast('牌库剩余'+S.deckCount+'张，不能随意查看牌面与顺序。');
 if(a==='grave')return openSheet({kind:'grave'});
 if(a==='grave-card'){const c=S.grave.find(c=>c.key===b.dataset.key);return openSheet({kind:'detail',instance:c,context:'grave'});}
 if(a==='game-menu')return openSheet({kind:'game-menu'});
 if(a==='rules')return openSheet({kind:'rules'});
 if(a==='surrender')return openSheet({kind:'surrender'});
 if(a==='confirm-surrender'){S.defeatReason='主动投降';return toScreen('eliminated','result');}
 if(a==='continue-investigation')return continueInvestigation();
 if(a==='interrupt'){if(S.investigation?.stage==='window')finishOutcome('interrupted');return;}
 if(a==='failed-return'){finishOutcome('failed');return;}
 if(a==='minimize-investigation'){S.screen='battle';return render();}
 if(a==='resume-investigation'){S.overlay=null;S.screen=S.investigation.stage==='support'?'support':S.investigation.stage==='outcome'?'outcome':'investigation';return render();}
 if(a==='support-toggle'){if(S.showingSupport)return;const key=b.dataset.key;S.support.has(key)?S.support.delete(key):S.support.add(key);return render();}
 if(a==='support-submit')return submitSupport();
 if(a==='finish-investigation'){S.investigation=null;S.action=null;S.selected=null;S.target=null;return toScreen('battle');}
 if(a==='copy-room')return copyText('V7K2','房间码已复制。');
 if(a==='room-ready'){S.roomReady=!S.roomReady;return render();}
 if(a==='add-bot'){if(S.roomBots.length>=3)return;S.roomBots.push(['c02','c04','c03','c05','c06'].find(id=>!S.roomBots.includes(id)));S.roomReady=false;return render();}
 if(a==='remove-bot'){S.roomBots.splice(Number(b.dataset.index),1);S.roomReady=false;return render();}
 if(a==='start-room'){if(!S.host||!S.roomReady||S.roomBots.length<1||!validateDeck(S.deck))return;resetBattle(true,[...S.roomBots]);return toScreen('battle','setup');}
 if(a==='choose-deck')return openSheet({kind:'choose-deck'});
 if(a==='room-deck'){loadDeck(Number(b.dataset.index));S.overlay=null;return render();}
 if(a==='deck-plus'||a==='deck-minus')return adjustDeck(b.dataset.id,a==='deck-plus'?1:-1);
 if(a==='detail-add'){const id=S.overlay.instance.id;S.overlay=null;return adjustDeck(id,1);}
 if(a==='filter'){S.filter=b.dataset.quality;render();return;}
 if(a==='clear-search'){S.search='';return render();}
 if(a==='deck-list')return openSheet({kind:'deck-list'});
 if(a==='toggle-blood'){S.deckName=$('#deck-name').value;const c=S.deck.find(c=>c.key===b.dataset.key);if(c)c.blood=!c.blood;return renderOverlay();}
 if(a==='save-deck')return persistDeck();
 if(a==='deck-menu')return openSheet({kind:'deck-menu'});
 if(a==='load-deck'){loadDeck(Number(b.dataset.index));S.overlay=null;return render();}
 if(a==='new-deck'){S.activeDeck=S.savedDecks.length;S.deck=[];S.deckName='新的手稿';S.libraryOnly=false;S.overlay=null;return toScreen('deck');}
 if(a==='import'||a==='export')return openSheet({kind:'share',mode:a});
 if(a==='copy-export')return copyText($('#share-text').value,'卡组文本已复制。');
 if(a==='confirm-import'){
   let d;try{d=JSON.parse($('#share-text').value);}catch{$('#form-error').textContent='文本不是有效的卡组数据，请检查后重试。';return;}
   if(d.format!=='mystery-deck-ui'||d.version!==1||!validateDeck(d.cards)){$('#form-error').textContent='需要20张已知卡牌，同名最多4张，并保留逐副本血染设置。';return;}
   S.activeDeck=S.savedDecks.length;S.deck=d.cards.map(c=>instance(c.id,c.blood));S.deckName=String(d.name||'导入的手稿').slice(0,20);S.overlay=null;S.libraryOnly=false;toScreen('deck');return toast('卡组已导入。点击保存以留在当前浏览器。');
 }
});
$('#device').addEventListener('input',e=>{if(e.target.id==='card-search'){S.search=e.target.value;$('.deck-grid').innerHTML=libraryGrid();}if(e.target.id==='deck-name')S.deckName=e.target.value;});
$('#overlay-root').addEventListener('click',e=>{if(e.target.classList.contains('shade'))closeSheet();});
document.addEventListener('keydown',e=>{
 if(!S.overlay)return;if(e.key==='Escape'){e.preventDefault();closeSheet();return;}
 if(e.key==='Tab'){const all=[...$('#overlay-root').querySelectorAll('button:not(:disabled),input,textarea,summary')].filter(el=>el.getClientRects().length);if(!all.length)return;const first=all[0],last=all.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
});
$('#review-nav').addEventListener('click',e=>{const b=e.target.closest('[data-review]');if(!b)return;loadScenario(b.dataset.review);try{const url=new URL(location);url.searchParams.set('screen',b.dataset.review);history.replaceState({},'',url);}catch{}});
$('#variant').addEventListener('change',e=>{S.variant=e.target.value;$('#device').dataset.variant=S.variant;});
$('#timer-mode').addEventListener('change',e=>{S.timer=e.target.value;if(S.screen==='battle')render();});
$('#viewport').addEventListener('change',e=>{const [w,hei]=e.target.value.split(',');document.documentElement.style.setProperty('--device-w',w+'px');document.documentElement.style.setProperty('--device-h',hei+'px');$('#device-label').textContent=w+' × '+hei;});
$('#more-cards').addEventListener('change',e=>{S.moreCards=e.target.checked;if(S.moreCards&&!S.hand.some(c=>c.stress)){S.hand.push(...['08','18','38'].map(id=>({...instance(id),stress:true})));S.deckCount=Math.max(0,S.deckCount-3);}else if(!S.moreCards){S.deckCount+=S.hand.filter(c=>c.stress).length;S.hand=S.hand.filter(c=>!c.stress);}if(S.screen==='battle')render();});
$('#large-type').addEventListener('change',e=>$('#device').dataset.largeType=String(e.target.checked));
$('#reduce-motion').addEventListener('change',e=>$('#device').dataset.reduceMotion=String(e.target.checked));
$('#review-qualities').innerHTML=Object.keys(qp).map(n=>quality(n,'small')).join('');
let touchX;$('.phone').addEventListener('touchstart',e=>{if(e.target.closest('.opponents'))touchX=e.touches[0].clientX;else touchX=null;},{passive:true});$('.phone').addEventListener('touchend',e=>{if(touchX===null||touchX===undefined)return;const delta=e.changedTouches[0].clientX-touchX;if(Math.abs(delta)>40){S.opponent=(S.opponent+(delta<0?1:S.players.length-1))%S.players.length;S.target=null;render();}touchX=null;},{passive:true});
const params=new URLSearchParams(location.search);if(params.get('shot')==='1'){document.body.dataset.shot='true';document.documentElement.style.setProperty('--device-w',(Number(params.get('w'))||390)+'px');document.documentElement.style.setProperty('--device-h',(Number(params.get('h'))||844)+'px');}
resetBattle();loadScenario(screens.some(e=>e[0]===params.get('screen'))?params.get('screen'):'battle');
window.GameUI={loadScenario,render,setTimer(mode){if(['response','long','reconnect'].includes(mode)){S.timer=mode;render();}},getState:()=>JSON.parse(JSON.stringify(S,(_,v)=>v instanceof Set?[...v]:v)),validateDeck,getCards:()=>D.cards};
})();
