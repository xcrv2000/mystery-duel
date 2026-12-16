(() => {
'use strict';
const root=document.getElementById('mystery-wireframe-review'),phone=document.getElementById('wr-phone');
const $=selector=>root.querySelector(selector),C=window.MYSTERY_CARDS,D=window.MysteryDeckCodec;
const skin=window.TableStyle;
const face=(id,place,lazy=false,blood=false)=>skin?.face(id,place,lazy,blood)||'';
const playerAvatar=seat=>skin?.avatar(seatAvatar(seat))||'';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=['开始','卡组与图鉴','房间','对局','信息与效果','结束与设置'];
const M={
 welcome:['A01','开始','登记笔名','页面','输入笔名','选择头像','本地备份提示','只保留首次需要填写的内容。',['home','profile']],
 home:['A02','开始','首页','页面','进入对局','卡组、图鉴、成就','笔名、版本与消息','开始游戏占主位；个人素材放在同一区域。',['join','room','decks','achievements','updates']],
 profile:['A03','开始','修改笔名','弹窗','修改笔名','选择头像','保存','移除重复标题和存储说明。',['home']],
 join:['A04','开始','加入房间','弹窗','输入房间码','错误反馈','取消','不预先解释进入房间后的操作。',['home','room']],
 updates:['A05','开始','更新信息','弹窗','版本变化','版本号','关闭','仅由首页版本号进入。',['home']],
 achievements:['A06','开始','成就','页面','已完成的成就','牌背奖励','未完成的成就','首次进入解锁交错纹，封缄纹保持锁定。',['cardbacks','home']],
 decks:['C01','卡组与图鉴','我的灵感','页面','选择卡组','新建、导入','导出与删除','点垃圾桶后确认要删除的卡组。',['editor','import','export','home']],
 editor:['C02','卡组与图鉴','卡组构筑','页面','完成20张并保存','数量与普通／血染开关','搜索与筛选','同名卡的版本直接在卡库行内切换，删除副本配置独立页。',['card','decks','export']],
 library:['C03','卡组与图鉴','图鉴','页面','查找卡牌','读取两套效果','诡计知识','普通、血染效果并列，同为主要信息。',['card','home']],
 import:['C05','卡组与图鉴','导入卡组','弹窗','粘贴卡组文本','导入失败原因','取消','只在出错时说明需要修复什么。',['editor','decks']],
 export:['C06','卡组与图鉴','导出卡组','弹窗','复制可读文本','卡名与数量','校验码','分享内容使用卡名列表与简短校验码。',['decks','editor']],
 room:['R01','房间','房间准备','页面','卡组与准备状态','席位与邀请','房主管理','移除人数规则、电脑权限和白板角色的解释。',['roomdeck','setup','home']],
 roomdeck:['R02','房间','选择卡组','弹窗','选择一套卡组','卡组摘要','编辑入口','选择完成即返回房间。',['room','editor']],
 setup:['R03','房间','出题','桌面状态','自己的现场与手牌','完成出题','计时与设置','不解释显而易见的布置操作；自己的牌不标“归属你”。',['card','target','setupwait']],
 setupwait:['R04','房间','等待出题','桌面状态','谁尚未完成','自己的现场','设置','只显示等待状态和能复查的现场。',['battle','scene']],
 battle:['B01','对局','自由行动','桌面状态','当前回合与手牌','现场与目标','墓地与设置','不重复讲解合法权限和点击顺序。',['card','target','scene','grave']],
 waiting:['B02','对局','等待行动','桌面状态','当前行动者','查看局面','墓地与设置','用状态与不可用按钮表达等待。',['battle','scene','grave']],
 target:['B03','对局','选择目标','桌面状态','目标与确认','所选牌及用途','必要风险提示','去掉取消说明和切换目标的实现细节。',['battle','investigation']],
 investigation:['B04','对局','调查','过程状态','当前误导与结果','共同素质','继续／中断','只显示这一步实际发生的事。',['support','resolution','battle']],
 support:['B05','对局','选择佐证','过程状态','需求与缺项','可选手牌','提交检验','按钮依据覆盖结果命名；不展示佐证内部实现说明。',['card','resolution']],
 resolution:['B06','对局','调查结算','短弹窗','调查结果','必要的数量变化','继续','合并为桌面上的简短结算提示。',['battle','grave']],
 card:['D01','信息与效果','卡牌详情','弹窗','普通与血染效果','素质与当前版本','诡计知识','普通与血染不再使用主效果／对照效果的层级。',['battle','library','editor']],
 scene:['D02','信息与效果','现场','弹窗','这列实际的牌','已知标记','中心与误导','保留桌面背景；曾公开信息从卡上的小标记打开同一详情弹窗。',['card','battle']],
 grave:['D04','信息与效果','墓地','弹窗','墓地中的牌','卡牌详情','外来归属','入口只放在桌面，不放进设置。',['card','battle']],
 effectpick:['D05','信息与效果','效果选牌','请求弹窗','需要选的牌','来源卡名与动作','确认','用“卡名＋要做的动作”表达当前请求。',['card','investigation']],
 effectorder:['D06','信息与效果','效果顺序','请求弹窗','实际结算顺序','调整顺序','确认','使用真实卡牌名称，不向玩家展示占位和设计说明。',['investigation']],
 effectmove:['D07','信息与效果','重新分配误导','过程状态','拖动误导到现场','栏内顺序','确认','三栏方框自由拖动，中心固定在各栏上方。',['investigation','scene']],
 menu:['S01','结束与设置','设置','弹窗','继续当前对局','规则','投降／离开观战','墓地回到桌面；不把设置写成玩法目录。',['rules','surrender']],
 rules:['S02','结束与设置','规则','弹窗','玩家主动查阅的规则','短段落','返回','规则说明集中在主动打开的帮助中。',['menu']],
 surrender:['S03','结束与设置','投降','弹窗','确认判负','取消','—','只保留问题、后果和两个选项。',['eliminated','menu']],
 reconnect:['S04','结束与设置','重新连接','弹窗','连接状态','等待中的房间与玩家','重试','显示房间，不解释计时器实现。',['battle','waiting']],
 eliminated:['S05','结束与设置','淘汰提示','短弹窗','自己的败因','继续观战','退出对局','淘汰提示覆盖当前桌面。',['spectator','home']],
 spectator:['S06','结束与设置','观战','桌面状态','自己的现场与手牌','当前行动者','退出观战','保留淘汰时的视角，可以查看已有信息，不能行动。',['scene','grave','result']],
 result:['S07','结束与设置','对局结果','页面','胜利与胜者','各玩家的败因','新建房间／首页','突出胜利；其余角色的失败原因逐人列出。',['room','home']],
 messages:['S08','结束与设置','赛果消息','弹窗','最终胜者','该局其他玩家笔名','关闭','使用参与者的笔名快照，不显示模板占位符。',['home']]
};
M.setup[1]='对局';M.setupwait[1]='对局';M.setupwait[7]='出题完成只改变头像状态，牌桌与手牌位置不变。';M.target[7]='在牌桌上画出选牌到现场的箭头，不跳页。';M.investigation[3]='桌面状态';M.support[3]='桌面状态';M.resolution[3]='气泡';M.effectmove[3]='桌面状态';M.battle[7]='对手头像、对手三列、中央辅助区、己方三列、手牌和回合控件。';M.support[7]='直接点选底部手牌；选中牌以投影汇入中央辅助窗。';M.resolution[7]='非阻塞气泡自动收起，不要求再次确认。';M.tricktarget=['B03b','对局','二级诡计选择','桌面状态','先选现场','再选其中的误导','确认或改选','以现场藏匿为例，先圈定自己的现场，再选择误导。',['target','scene','battle']];
M.effectmove[4]='悬浮窗内三现场';M.effectmove[5]='移动与重排误导';M.effectmove[6]='确认或取消';M.effectmove[7]='在悬浮窗中调整草稿，确认后才更新桌面；长列折叠。';
M.cardbacks=['C04','卡组与图鉴','牌背','页面','已解锁的牌背','解锁条件','成就入口','完成关联成就后即可在卡组构筑中使用对应牌背。',['achievements','decks','editor']];
M.home[5]='卡组、图鉴、牌背、成就';M.home[8].splice(3,0,'cardbacks');
M.card[4]='当前模式的效果';M.card[5]='卡图与素质';M.card[6]='另一模式与风味文字';M.card[7]='卡名、图与素质、分割线、当前效果、另一效果、附加文字。';
M.resolution[3]='短暂横幅';M.resolution[6]='三秒后自动收起';M.resolution[7]='从右侧进入中上方，三秒后滑出，不阻塞操作。';
M.prepare=['R00','房间','创建房间','页面','房间人数','单人教程','确认创建','先选择人数，再进入房间。',['room','home']];
M.join[3]='页面';
M.deckpreview=['R02B','房间','查看卡组','弹窗','卡牌列表','数量与版本','查看效果','预览不更换已选卡组。',['roomdeck','card']];
const TABLE_STATES=new Set(['setup','setupwait','battle','waiting','target','tricktarget','investigation','support','resolution','effectmove','spectator']);
const aliases={copies:'editor',known:'card'},ids=Object.keys(M),isModal=id=>['弹窗','短弹窗','请求弹窗'].includes(M[id]?.[3]);
const clone=value=>JSON.parse(JSON.stringify(value));
const seed=()=>[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:id===35},{id,blood:id===35}]);
const savedPlayer=window.__wireframeWorkspace?.playerData||{};
const CHARACTERS=['纯白聒噪','波西','金袭','米小洛','盖蕊','闻人行'];
const OPPONENTS=[{name:'波西',avatar:1},{name:'米小洛',avatar:3},{name:'金袭',avatar:2}];
const CARD_BACKS=window.MYSTERY_CARD_BACKS;
const achievements=new Set(savedPlayer.achievements||[]);
const unlocked=back=>!back.achievement||(back.id!=='seal'&&achievements.has(back.id));
const availableBack=id=>CARD_BACKS.find(back=>back.id===id&&unlocked(back))||CARD_BACKS[0];
const releases=window.MYSTERY_RELEASES;
const backDefinition=id=>CARD_BACKS.find(back=>back.id===id)||CARD_BACKS[0];
let nextKey=0;
const instance=(id,blood=false,owner=0)=>({id,blood,owner,key:'instance-'+(++nextKey)});
const S={page:'home',history:[],backdrop:'',scroll:{},backdropScroll:0,map:false,name:savedPlayer.name||'未署名',avatar:savedPlayer.avatar||0,decks:Array.isArray(savedPlayer.decks)?clone(savedPlayer.decks):[{name:'推理与重建',cards:seed()},{name:'普通诡计',cards:seed().map(c=>({...c,blood:false}))}],activeDeck:0,roomDeck:0,draft:seed(),deckName:'推理与重建',versions:{},search:'',quality:'',libraryBlood:false,onlySelected:false,editReturn:'decks',host:true,bots:2,ready:false,setup:false,waiting:false,opponent:0,target:null,action:'investigate',selected:null,hand:[],ownFields:[],fields:[],grave:[],inv:null,support:[],outcome:'success',spectating:false,defeatReason:'最后一处现场已失守。',winner:null,sceneSelf:false,sceneIndex:1,detail:{id:6,blood:false,owner:0,context:'hand'},choices:[],effectOrder:[0,1],moveFields:[[instance(14),instance(12)],[instance(7)],[]],moveOrder:[14,12,7],resume:'battle',reconnectReturn:'battle',error:'',reviews:{},notes:{}};
Object.assign(S,{setupComplete:false,readySeats:{0:false,1:true,2:false,3:false},targetReturn:'battle',arrowPointer:null,hoverField:null,pickerField:null,targetCardKey:null,arCollapsed:false,toast:null,regionHTML:{},suppressHandClickUntil:0,effectReturn:'waiting',deckBack:'classic',backPicker:false,muted:Boolean(savedPlayer.muted),streamerMode:Boolean(savedPlayer.streamerMode),nameDraft:null,turnSeat:1,responseRequest:null});
const music=DuelMusic.init({muted:S.muted,storageKey:'mystery.prototype.music.session.v1',onMute:muted=>{S.muted=muted;savePlayer();}});
Object.assign(S,{roomSize:4,roomMode:'4',roomConnection:'local',joinCode:'',botDecks:{},botAvatars:OPPONENTS.map(p=>p.avatar),previewDeck:0});
const c=id=>C.find(card=>card.id===Number(id))||C[0];
const seatAvatar=seat=>seat===0?S.avatar:S.botAvatars[seat-1]??1;
const playerRole=seat=>CHARACTERS[seatAvatar(seat)]||CHARACTERS[0];
const playerName=seat=>seat===0?S.name:S.streamerMode?playerRole(seat):OPPONENTS.find(p=>p.avatar===seatAvatar(seat))?.name||'波西';
const opponentName=()=>playerName(S.opponent+1);
const hasForeign=card=>typeof card.owner==='number'&&card.owner!==0;
function resetBattle(){S.hand=[instance(6),instance(1),instance(35,true),instance(26),instance(32,false,2)];S.ownFields=[{center:12,mis:[]},{center:26,mis:[instance(17)]},{center:10,mis:[]}];S.fields=Array.from({length:3},(_,seat)=>[{center:34,mis:[instance(7,false,seat+1)],known:[],public:false,solved:false},{center:32,mis:[instance(12,false,seat+1),instance(7,false,seat+1),instance(14,false,seat+1)],known:[12],public:false,solved:false},{center:16,mis:[instance(7,false,seat+1)],known:[],public:false,solved:false}]);S.grave=[instance(22,false,2),instance(23,false,1),instance(24,false,0)];S.inv=null;S.support=[];S.opponent=0;S.target=null;S.setup=false;S.waiting=false;S.spectating=false;S.selected=S.hand[0];S.winner=null;S.winnerSeat=0;S.setupComplete=false;S.readySeats={0:false,1:true,2:false,3:false};S.arrowPointer=null;S.hoverField=null;S.pickerField=null;S.targetCardKey=null;S.arCollapsed=false;S.toast=null;S.regionHTML={};S.handScroll=0;S.ownDeckCount=12;S.otherDeckCounts=[8,9,9];S.otherHandCounts=[5,5,5];S.lastReward=0;S.responseRequest=null;S.turnSeat=1;S.investigationUsed=false;}
resetBattle();
const restoreNamed=obj=>Object.fromEntries(Object.entries(obj||{}).map(([name,value])=>[ids.find(id=>M[id][2]===name),value]).filter(([id])=>id));
try{const state=window.openai?.widgetState;if(state){S.reviews=restoreNamed(state.modelContent?.reviews);S.notes=restoreNamed(state.modelContent?.notes);const id=aliases[state.privateContent?.screen]||state.privateContent?.screen;if(M[id])S.page=id;}}catch{}
const B=(label,act,cls='',attrs='')=>`<button type="button" class="wf-button ${cls}" data-act="${act}" ${attrs}>${label}</button>`;
const L=(id,label,cls='')=>B(esc(label||M[id]?.[2]||id),'go',cls,`data-page="${id}"`);
const badge=(text,cls='')=>`<span class="wf-badge ${cls}">${esc(text)}</span>`;
const mark=n=>`<span class="wf-mark">P${n}</span>`;
const qualities=id=>`<div class="wf-qualities">${c(id).q.map(value=>skin?skin.quality(value):`<span class="wf-quality">${esc(value)}</span>`).join('')}</div>`;
const foreign=card=>hasForeign(card)?`<small>${esc(playerName(card.owner))}</small>`:'';
const flag=card=>card.blood?badge('血染','blood'):'';
const cardMeta=(card,visibility='',showOwner=false)=>`<div class="wf-card-meta">${visibility?badge(visibility):''}${showOwner?badge(playerName(card.owner),'wf-owner-name'):''}${flag(card)}</div>`;
const faceSource=(id,blood=false)=>`/card-${skin?'face':'art'}/${String(id).padStart(2,'0')}.png${skin&&blood?'?blood=1':''}`;
const body=(html,compact=false)=>`<div class="wf-content ${compact?'compact':''}">${html}</div>`;
const footer=(html,context='')=>`<footer class="wf-footer">${context?`<div class="wf-context">${context}</div>`:''}${html}</footer>`;
const timer=()=>'<div class="wf-timer"><small>响应</small><strong>00:24</strong></div>';
function header(title,sub='',back=true,after=''){const close=isModal(S.page);return `<header class="wf-top">${back&&!close?B('←','back','quiet small','aria-label="返回"'):''}<div><strong data-ui="${S.page}.title">${esc(title)}</strong>${sub?`<small>${esc(sub)}</small>`:''}</div>${after}${close&&back?B('×','back','quiet small','aria-label="关闭"'):''}</header>`;}
const error=()=>`<p class="wf-error" id="wf-error" role="alert">${esc(S.error)}</p>`;
function notice(text){$('#wr-feedback').textContent=text;}
function saveReview(){try{window.openai?.setWidgetState({modelContent:{version:5,currentScreen:M[S.page][2],reviews:Object.fromEntries(Object.entries(S.reviews).filter(([,v])=>v!=='pending').map(([id,v])=>[M[id][2],v])),notes:Object.fromEntries(Object.entries(S.notes).filter(([,v])=>v.trim()).map(([id,v])=>[M[id][2],v]))},privateContent:{screen:S.page}})?.catch(()=>{});}catch{}}
function savePlayer(){window.dispatchEvent(new CustomEvent('wireframe:player-data',{detail:{...savedPlayer,name:S.name,avatar:S.avatar,decks:clone(S.decks),muted:S.muted,streamerMode:S.streamerMode,achievements:[...achievements]}}));}
function rememberNameDraft(){
 const input=$('#wf-name');
 if(input&&!input.readOnly)S.nameDraft=input.value;
}
function refreshIdentity(){
 const page=S.page,content=(phone.querySelector('.wf-floating')||phone).querySelector('.wf-content'),top=content?.scrollTop||0;
 if(isModal(page)){
  const base=[...S.history].reverse().find(id=>!isModal(id))||'home';
  S.page=base;
  try{S.backdrop=`<div class="wf-page" data-screen="${base}">${view(base)}</div>`;}finally{S.page=page;}
  phone.querySelector(':scope > .wf-page')?.remove();
 }
 render();
 const active=(phone.querySelector('.wf-floating')||phone).querySelector('.wf-content');
 if(active)active.scrollTop=top;
}
function identityView(id){
 const draft=S.nameDraft??(S.name==='未署名'?'':S.name);
 return header(id==='welcome'?'签到':'修改笔名','',id!=='welcome')+body(`
  ${id==='welcome'?'<h1>登记你的笔名</h1>':''}
  <div data-ui="profile.identity">
   <label class="wf-label" for="wf-name">笔名</label>
   <input id="wf-name" class="wf-field" maxlength="12" value="${esc(draft)}" placeholder="笔名">
   ${B('<span>假面模式</span><span class="wf-switch-track" aria-hidden="true"><span></span></span>','toggle-streamer','wf-streamer-control',`aria-pressed="${S.streamerMode}" aria-label="假面模式，以头像角色名显示其他玩家" aria-describedby="wf-streamer-hint"`)}
   <small id="wf-streamer-hint" class="wf-streamer-spacer">${S.streamerMode?'正以头像角色名显示其他玩家':''}</small>
  </div>${error()}
  <div><h3>头像</h3><div class="wf-grid" style="margin-top:10px">${CHARACTERS.map((name,index)=>B((skin?.avatar(index)||'')+esc(name),'avatar','small',`data-index="${index}" aria-pressed="${S.avatar===index}"`)).join('')}</div></div>
  ${id==='welcome'?'<small>笔名会保存在本地，请注意备份。</small>':''}
 `)+footer(B(id==='welcome'?'进入游戏':'保存','save-profile','main'));
}
function visitAchievements(){
 if(achievements.has('lattice'))return;
 achievements.add('lattice');
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',savePlayer,{once:true});
 else savePlayer();
}
function go(id,{remember=true}={}){id=aliases[id]||id;if(!M[id])return;const currentHand=phone.querySelector(':scope > .wf-page .vr-hand-scroll');if(currentHand)S.handScroll=currentHand.scrollLeft;const oldContent=(phone.querySelector('.wf-floating')||phone).querySelector('.wf-content');if(oldContent)S.scroll[S.page]=oldContent.scrollTop;if(isModal(id)&&!isModal(S.page)&&!S.backdrop){S.backdrop=phone.querySelector('.wf-page')?.outerHTML||'';S.backdropScroll=oldContent?.scrollTop||0;}if(remember&&id!==S.page)S.history.push(S.page);if(!isModal(id))S.backdrop='';if(['welcome','profile'].includes(id)&&!['welcome','profile'].includes(S.page))S.nameDraft=null;S.page=id;if(id==='achievements')visitAchievements();S.map=false;S.error='';S.copied=false;render();const active=(phone.querySelector('.wf-floating')||phone).querySelector('.wf-content');if(active)active.scrollTop=S.scroll[id]||0;const behind=phone.querySelector('.wf-backdrop .wf-content');if(behind)behind.scrollTop=S.backdropScroll;saveReview();}
function back(){if(S.page==='resolution'){S.history=S.history.filter(id=>!['target','investigation','support','resolution'].includes(id));go('battle',{remember:false});return;}const id=S.history.pop()||'home';go(id,{remember:false});}
function openCard(id,context='library',blood=false,owner=0){S.detail={id:Number(id),context,blood,owner};go('card');}
function loadDeck(index){const deck=S.decks[index];if(!deck){newDeckDraft();return;}S.scroll.editor=0;S.activeDeck=index;S.draft=clone(deck.cards);S.deckName=deck.name;S.deckBack=availableBack(deck.cardBack).id;S.backPicker=false;S.versions=Object.fromEntries(deck.cards.map(card=>[card.id,card.blood]));S.search='';S.quality='';S.onlySelected=false;}
function backThumb(id,extra=''){const back=backDefinition(id);return `<span class="wf-back-thumb ${extra}" data-card-back="${back.id}" role="img" aria-label="${esc(back.name)}"><span aria-hidden="true"></span></span>`;}
const uiSymbol=path=>`<svg class="wf-symbol" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const trashIcon=()=>uiSymbol('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7');
const lockIcon=()=>uiSymbol('M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3');
function newDeckDraft(){
 S.activeDeck=S.decks.length;S.draft=[];S.versions={};S.deckName='新卡组';
 S.deckBack='classic';S.backPicker=false;S.search='';S.quality='';S.onlySelected=false;S.scroll.editor=0;
}
function refreshCollection(){
 const current=phone.querySelector('.wf-page .wf-content');
 const top=current?.scrollTop||0;
 const focus=document.activeElement;
 const action=focus?.dataset.act;
 render();
 const content=phone.querySelector('.wf-page .wf-content');
 if(!content)return;
 content.scrollTop=top;
 if(action){
  const match=Array.from(content.querySelectorAll('[data-act]')).find(el=>el.dataset.act===action&&el.dataset.id===focus.dataset.id&&el.dataset.value===focus.dataset.value);
  match?.focus({preventScroll:true});
 }
}
function requestDeletion(index){
 const deck=S.decks[index];
 if(!deck||phone.querySelector('[data-delete-index]'))return;
 phone.querySelector('.wf-page').inert=true;
 phone.insertAdjacentHTML('afterbegin',`<section class="wf-floating short wf-delete" data-delete-index="${index}" role="alertdialog" aria-modal="true" aria-labelledby="delete-question">
   <header class="wf-top"><div><strong id="delete-question">删除卡组？</strong></div></header>
   ${body(`<p>「${esc(deck.name)}」删除后无法恢复。</p>`)}
   ${footer(B('取消','cancel-delete')+B('删除','confirm-delete','main'))}
  </section><div class="wf-scrim" data-act="cancel-delete"></div>`);
 phone.querySelector('[data-act="cancel-delete"]').focus({preventScroll:true});
}
function finishDeletion(confirm){
 const dialog=phone.querySelector('[data-delete-index]');
 if(!dialog)return;
 const index=Number(dialog.dataset.deleteIndex);
 dialog.remove();phone.querySelector('.wf-scrim')?.remove();
 phone.querySelector('.wf-page').inert=false;
 if(confirm&&S.decks[index]){
  S.decks.splice(index,1);
  const remaining=i=>i===index?0:i>index?i-1:i;
  S.activeDeck=remaining(S.activeDeck);S.roomDeck=remaining(S.roomDeck);S.ready=false;
  savePlayer();refreshCollection();
 }
 const next=phone.querySelector(`[data-act="delete-deck"][data-index="${Math.min(index,S.decks.length-1)}"]`)||phone.querySelector('[data-act="new-deck"]');
 next?.focus({preventScroll:true});
}
function deckBackPicker(){return `<div class="wf-back-selector"><button type="button" class="wf-back-trigger" data-act="toggle-back-picker" aria-expanded="${S.backPicker}" aria-controls="wf-back-options" aria-label="选择牌背，当前${esc(backDefinition(S.deckBack).name)}">${backThumb(S.deckBack)}<svg class="wf-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>${S.backPicker?`<div class="wf-back-options" id="wf-back-options" role="listbox" aria-label="选择牌背">${CARD_BACKS.map(back=>`<button type="button" data-act="select-back" data-back="${back.id}" role="option" ${unlocked(back)?'':`disabled aria-label="${esc(back.name)}，未解锁"`} aria-selected="${S.deckBack===back.id}">${backThumb(back.id)}<span>${esc(back.name)}</span>${!unlocked(back)?lockIcon():S.deckBack===back.id?'<b aria-hidden="true">✓</b>':''}</button>`).join('')}</div>`:''}</div>`;}
function valid(cards=S.draft){try{return D.validate(cards,C);}catch{return false;}}
const deckCount=id=>S.draft.filter(card=>card.id===id).length;
function cardList(){const list=C.filter(card=>(!S.search||card.name.includes(S.search))&&(!S.quality||card.q.includes(S.quality))&&(!S.onlySelected||deckCount(card.id)));return list.length?list.map(card=>`<article class="wf-card-row" data-in-deck="${!deckCount(card.id)?'none':S.versions[card.id]?'blood':'normal'}" data-ui="card-row.${card.id}"><button type="button" class="wf-card-title" data-act="library-card" data-id="${card.id}">${esc(card.name)}${qualities(card.id)}${face(card.id,'卡牌列表',true,S.page==='editor'?Boolean(S.versions[card.id]):S.libraryBlood)}</button>${S.page==='editor'?`<div class="wf-count">${B('−','minus','small',`data-id="${card.id}" aria-label="减少${card.name}" ${deckCount(card.id)?'':'disabled'}`)}<span>${deckCount(card.id)}</span>${B('＋','plus','small',`data-id="${card.id}" aria-label="加入${card.name}" ${deckCount(card.id)>=4||S.draft.length>=20?'disabled':''}`)}${B(S.versions[card.id]?'血染':'普通','version','wf-version small',`data-id="${card.id}" aria-pressed="${Boolean(S.versions[card.id])}"`)}</div>`:''}</article>`).join(''):'<p>没有符合条件的卡牌。</p>';}
function libraryView(){const edit=S.page==='editor';return header(edit?'卡组构筑':'图鉴','',true,edit?'':`<div class="wf-library-modes" role="group" aria-label="图鉴版本">${B('普通','library-mode','small',`data-blood="false" aria-pressed="${!S.libraryBlood}"`)}${B('血染','library-mode','small',`data-blood="true" aria-pressed="${S.libraryBlood}"`)}</div>`)+body(`${edit?`<div class="wf-deck-meta" data-ui="deck.meta">${deckBackPicker()}<input id="wf-deck-name" class="wf-field" aria-label="卡组名称" maxlength="20" value="${esc(S.deckName)}"><strong>${S.draft.length}/20</strong></div><hr class="wf-meta-divider">`:''}<input class="wf-field" id="wf-search" aria-label="搜索卡名" placeholder="搜索卡名" value="${esc(S.search)}"><div class="wf-filters">${['','观察','重建','推理','科学','心理','语用'].map(value=>B(value&&skin?skin.quality(value):value||'全部','filter','small',`data-value="${value}" aria-pressed="${S.quality===value}"`)).join('')}${edit?B('已选 '+S.draft.length,'selected-only','small',`aria-pressed="${S.onlySelected}"`):''}</div><div id="wf-card-list">${cardList()}</div>`)+footer(edit?B('保存卡组','save-deck','main',valid()?'':'disabled'):B('我的卡组','go','', 'data-page="decks"'));}
function detailView(){
 const d=S.detail,definition=c(d.id),canAct=d.context==='hand'&&!S.waiting&&!S.inv&&!S.spectating&&!(S.setup&&S.setupComplete);
 const mode=d.previewBlood??d.blood,shownBlood=d.context==='library'?mode:d.blood;
 const effects=[{blood:false,title:'普通',text:definition.normal},{blood:true,title:'血染',text:definition.blood}].sort((a,b)=>Number(b.blood===mode)-Number(a.blood===mode));
 return header(definition.name)+body(`<div class="wf-card-summary" data-ui="card.summary"><img class="wf-card-art" data-we-media="卡牌详情 · ${esc(definition.name)}" src="${faceSource(d.id,shownBlood)}" data-blood="${Boolean(shownBlood)}" alt="${esc(definition.name)}的卡图"><div class="wf-card-attributes">${qualities(d.id)}${cardMeta({...d,blood:shownBlood},d.context==='known'?'曾被揭露':d.context==='public'?'公开':'',hasForeign(d)||d.context==='grave')}${skin||d.context==='library'?`<div class="wf-card-modes" role="group" aria-label="效果预览">${B('普通','detail-mode','small',`data-blood="false" aria-pressed="${!mode}"`)}${B('血染','detail-mode','small',`data-blood="true" aria-pressed="${mode}"`)}</div>`:''}</div></div><hr class="wf-card-divider">${effects.map(effect=>`<section class="wf-effect ${effect.blood===mode?'active':'secondary'}" ${skin&&effect.blood!==mode?'hidden inert':''} data-ui="card.${effect.blood?'blood':'normal'}"><h3${skin?' hidden inert':''}>${effect.title}${effect.blood===mode?badge('当前'):''}</h3><p>${esc(effect.text).replace(/&lt;br\s*\/?&gt;/g,'<br>')}</p></section>`).join('')}<p class="wf-flavor" data-ui="card.flavor">${esc(definition.explain)}</p>`)+(canAct?footer(B('布置','use-place')+(S.setup?'':B(S.investigationUsed?'本回合已调查':'调查','use-investigate','main',S.investigationUsed?'disabled':''))):'');
}
function opponentTabs(){return `<div class="wf-filters">${[1,2,3].slice(0,Math.max(1,S.bots)).map((seat,index)=>B(esc(playerName(seat))+(seat===3?' · 尸体':''),'opponent','small',`data-index="${index}" aria-pressed="${S.opponent===index}"`)).join('')}</div>`;}
function fieldGrid(self=false,target=false,otherIndex=S.opponent){const fields=self?S.ownFields:S.fields[otherIndex];return `<div class="wf-grid">${fields.map((field,index)=>target?`<button type="button" class="wf-scene ${S.target===index?'selected':''}" data-act="target" data-index="${index}" ${field.solved?'disabled':''}><strong>现场${['Ⅰ','Ⅱ','Ⅲ'][index]}</strong><small>${field.solved?'已侦破':'误导 '+field.mis.length}</small>${S.target===index?'<small>✓</small>':''}</button>`:`<article class="wf-scene"><button type="button" class="wf-scene-title" data-act="scene" data-index="${index}" data-self="${self}" data-opponent="${otherIndex}" ${field.solved?'disabled':''}>现场${['Ⅰ','Ⅱ','Ⅲ'][index]}</button><small>${field.solved?'已侦破':'误导 '+field.mis.length}</small>${!self&&!field.solved&&field.known?.length?`<button type="button" class="wf-known-card" data-act="known-card" data-id="${field.known[0]}" data-owner="${otherIndex+1}" aria-label="查看曾公开的${c(field.known[0]).name}">已知</button>`:''}</article>`).join('')}</div>`;}
function handView(){return `<div class="wf-hand">${S.hand.map(card=>`<button type="button" class="wf-hand-card" data-act="hand-card" data-key="${card.key}"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}<div>${flag(card)}${foreign(card)}</div></button>`).join('')}</div>`;}
function sceneView(){
 const self=S.sceneSelf,field=self?S.ownFields[S.sceneIndex]:S.fields[S.opponent][S.sceneIndex],seat=self?0:S.opponent+1;
 const rows=[{id:field.center,blood:Boolean(field.centerBlood),owner:seat,role:'中心',public:field.public},...field.mis.map(card=>({...card,role:'误导',known:field.known?.includes(card.id),public:Boolean(card.public)}))];
 if(self)rows.reverse();
 return header(`${self?'我的':opponentName()+'的'}现场${['Ⅰ','Ⅱ','Ⅲ'][S.sceneIndex]}`)+body(rows.map(card=>{
  const visible=self||card.public||card.known,remembered=card.known&&!self&&!card.public;
  const attrs=`data-id="${card.id}" data-context="${self?'private':remembered?'known':'public'}" data-blood="${card.blood}" data-owner="${card.owner}"`;
  return `<div class="wf-chain-row" data-role="${card.role}" data-card-id="${card.id}" data-revealed="${Boolean(remembered)}">
   <figure class="wf-scene-thumbnail">${visible?`<button type="button" class="wf-scene-face" data-act="field-card" ${attrs} aria-label="查看${esc(c(card.id).name)}的效果"><img data-we-media="现场 · ${esc(c(card.id).name)}" src="${faceSource(card.id,card.blood)}" data-blood="${Boolean(card.blood)}" alt="${esc(c(card.id).name)}"></button>`:backThumb(seat===0?S.decks[S.roomDeck]?.cardBack:'classic','wf-chain-back')}<figcaption>${card.role}</figcaption>
   </figure>
   <div class="wf-chain-info">${visible?`<strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card,card.public?'公开':'',seat>0||hasForeign(card))}`:''}</div>
   ${remembered?'<span class="wf-revealed">曾被揭露</span>':visible?B('查看','field-card','small',attrs):''}
  </div>`;
 }).join(''));
}
function targeting(){return (S.page==='target'||S.page==='tricktarget')&&Boolean(S.selected);}
function choosingSupport(){return Boolean(S.inv?.stage==='support')&&!S.spectating;}
function tabletopPhase(id=S.page){if(id==='effectmove')return 'rearrange';if(targeting())return 'target';if(S.spectating)return 'spectator';if(choosingSupport())return 'support';if(S.inv)return 'investigation';if(S.setup)return S.setupComplete?'setup-wait':'setup';return S.waiting?'waiting':'free';}
function needsResponse(){return !S.spectating&&S.waiting&&Boolean(S.responseRequest||['effectpick','effectmove','effectorder'].includes(S.page));}
function portrait(seat){const phase=S.setup,ready=S.readySeats[seat],name=playerName(seat),acting=!phase&&(S.waiting||S.spectating)&&seat===S.turnSeat,request=seat===0&&needsResponse();return `<span class="vr-portrait ${request?'needs-response':''}" aria-hidden="true">${skin?playerAvatar(seat):esc(name.slice(0,1))}${phase?`<span class="vr-ready ${ready?'done':'pending'}">${ready?'✓':''}</span>`:acting?'<span class="vr-acting-spinner"></span>':request?'<span class="vr-response-mark">!</span>':''}</span><span class="vr-seat-name">${esc(name)}</span>`;}
function tableTools(){return `<div class="vr-table-tools">${music.button()}${B('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-.7 3-2 .9-2.7-.8L3 9l2.1 2v2L3 15l1.6 2.9 2.7-.8 2 .9.7 3h4l.7-3 2-.9 2.7.8L21 15l-2.1-2v-2L21 9l-1.6-2.9-2.7.8-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></svg>','menu','quiet small','aria-label="设置" title="设置"')}</div>`;}
function seatStats(seat){
 const stats=[['剩余现场',S.fields[seat-1].filter(field=>!field.solved).length],['手牌',S.otherHandCounts[seat-1]],['牌库',S.otherDeckCounts[seat-1]]];
 return `<span class="vr-seat-stats">${stats.map(([label,value])=>`<span class="vr-seat-stat" data-stat="${label}" aria-label="${label} ${value}" title="${label} ${value}"><b>${value}</b></span>`).join('')}</span>`;
}
function seatsHTML(){return `${B('<span class="vr-grave-face" aria-hidden="true">▤<small>'+S.grave.length+'</small></span><span>墓地</span>','go','vr-grave-button','data-page="grave" aria-label="墓地"')}${tableTools()}<div class="vr-seats" aria-label="对手">${Array.from({length:S.bots},(_,index)=>{const seat=index+1,acting=(S.waiting||S.spectating)&&seat===S.turnSeat;return `<button type="button" class="vr-seat ${S.opponent===index?'viewing':''} ${acting?'acting':''}" data-act="opponent" data-index="${index}" aria-label="${esc(playerName(seat))}${S.setup?(S.readySeats[seat]?'，已完成出题':'，出题中'):acting?'，等待行动':''}" aria-pressed="${S.opponent===index}">${portrait(seat)}${seatStats(seat)}</button>`;}).join('')}</div>`;}
function tableauCard(card,{seat,index,order,center=false,known=false,publicCard=false,rearrange=false}={}){
 const privateView=seat===0,face=privateView||publicCard,definition=c(card.id);
 const caption=face?definition.name:center?'中心':'误导';
 const selected=S.targetCardKey===card.key;
 return `<button type="button" class="vr-table-card ${face?'face':'back'} ${privateView&&!publicCard?'private-ar':''} ${known&&!face?'remembered':''} ${selected?'picked-card':''}" style="--order:${order};z-index:${order+1}" data-act="table-card" data-seat="${seat}" data-field="${index}" data-center="${center}" data-key="${card.key}" data-card-back="${availableBack(seat===0?S.decks[S.roomDeck]?.cardBack:undefined).id}" ${rearrange&&!center?`data-drag-key="${card.key}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"`:''} aria-label="${esc(playerName(seat))}，现场${index+1}，${center?'中心诡计':'误导'}，${face||known?esc(definition.name):'暗牌'}"><span class="vr-card-caption">${esc(caption)}${known&&!face?'<span class="vr-known">已知</span>':''}</span>${face?`<span class="vr-card-qualities">${definition.q.map(value=>`<span>${value}</span>`).join('')}</span>${hasForeign(card)?`<span class="vr-card-owner">${esc(playerName(card.owner))}</span>`:''}`:''}${center?'<span class="vr-center-mark">中心</span>':''}${face&&skin?skin.face(card.id,'现场'+(index+1),false,card.blood):''}</button>`;
}
function columnHTML(field,index,seat,zone){
 const mis=field.mis;
 const center={id:field.center,blood:Boolean(field.centerBlood),owner:seat,key:`center-${seat}-${index}`};
 const cards=[center,...mis],folded=mis.length>4,shown=folded?[center,mis.at(-1)]:cards;
 const validTarget=targeting()&&!field.solved&&(S.action==='investigate'?seat>0:seat===0)&&(S.action!=='trick'||mis.length>0);
 const chosen=targeting()&&S.target===index&&(S.action==='investigate'?seat===S.opponent+1:seat===0);
 return `<article class="vr-column ${validTarget?'targetable':''} ${chosen?'selected-field':''} ${field.solved?'solved':''}" data-act="board-field" data-seat="${seat}" data-field="${index}" data-targetable="${validTarget}" data-ui="table.${zone}.field.${index}"><button type="button" class="vr-column-label" data-act="board-field" data-seat="${seat}" data-field="${index}" ${field.solved?'disabled':''}>现场${['Ⅰ','Ⅱ','Ⅲ'][index]}<small>${field.solved?'已侦破':mis.length?' '+mis.length:''}</small></button><div class="vr-stack-scroller"><div class="vr-stack-inner" style="--card-count:${shown.length}">${field.solved?'':shown.map((card,order)=>(folded&&order===1?`<button type="button" class="vr-fold" data-act="fold-scene" data-seat="${seat}" data-field="${index}">剩余 ${mis.length-1} 张</button>`:'')+tableauCard(card,{seat,index,order,center:order===0,known:field.known?.includes(card.id),publicCard:order===0?Boolean(field.public):Boolean(card.public)})).join('')}</div></div></article>`;
}
function arenaHTML(zone){
 const north=zone==='north',seat=north?S.opponent+1:0;
 const fields=seat===0?S.ownFields:S.fields[seat-1];
 return `<div class="vr-zone-title">${seat===0?`<span class="vr-self">${portrait(0)}</span>`:`<strong>${esc(playerName(seat))}</strong>`}${north?`<small class="vr-opponent-counts">手牌 <b>${S.otherHandCounts[seat-1]}</b> · 牌库 <b>${S.otherDeckCounts[seat-1]}</b></small>`:`<small class="vr-deck-count">牌库 <b>${S.ownDeckCount??12}</b></small>`}</div><div class="vr-columns">${fields.map((field,index)=>columnHTML(field,index,seat,zone)).join('')}</div>`;
}
function handHTML(){const support=choosingSupport();return `<div class="vr-hand-heading"><strong>${S.spectating?'我的手牌 '+S.hand.length:support?'佐证 '+S.support.length:'手牌 '+S.hand.length}</strong><span class="vr-hand-scroll-tip">左右滑动或滚轮翻阅</span></div><div class="vr-hand-scroll" aria-label="你的手牌">${S.hand.map((card,index)=>`<button type="button" ${skin?`style="--fan:${Math.max(-4,Math.min(4,index*2-S.hand.length+1))}deg"`:''} class="vr-hand-card ${S.selected?.key===card.key&&targeting()?'source-selected':''} ${S.support.includes(card.key)?'support-selected':''}" data-act="hand-card" data-key="${card.key}" data-hand-key="${card.key}" aria-pressed="${support?S.support.includes(card.key):S.selected?.key===card.key&&targeting()}" aria-label="${esc(c(card.id).name)}${card.blood?'，血染':''}${support?'，选择佐证':''}" aria-keyshortcuts="Shift+Enter">${skin?'':`<strong>${esc(c(card.id).name)}</strong>`}<span class="vr-hand-qualities">${c(card.id).q.map(value=>`<span>${value}</span>`).join('')}</span><span class="vr-hand-status">${hasForeign(card)?esc(playerName(card.owner)):''}</span>${S.support.includes(card.key)?'<span class="vr-support-tick">✓</span>':''}${skin?skin.handFace(card.id,card.blood):''}</button>`).join('')}</div>`;}
function projection(card,extra=''){return `<span class="ar-mini-card ${extra}" data-project-key="${card.key||''}"><span class="ar-card-info"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>${face(card.id,'投影',false,card.blood)}</span>`;}
function projectionButton(card,label='',extra=''){return `<button type="button" class="ar-card-detail ${extra}" data-act="projection-detail" data-id="${card.id}" data-blood="${Boolean(card.blood)}" data-owner="${card.owner??0}" aria-label="查看${esc(c(card.id).name)}的效果">${label||card.blood?`<small class="ar-card-meta"><span>${esc(label)}</span>${flag(card)}</small>`:''}${projection(card)}</button>`;}
function aidPlacement(){if(targeting())return S.action==='investigate'?'lower':'upper';if(S.page==='effectmove'||needsResponse())return 'upper';if(S.inv?.stage==='support')return 'expanded';if(S.inv)return S.inv.field===2?'left':'right';return 'center';}
function rearrangeHTML(){
 const selected=S.moveFields.flat().find(card=>card.key===S.moveSelected);
 const moveCardHTML=card=>`<button type="button" class="vr-move-card ${S.moveSelected===card.key?'selected':''}" data-act="move-select" data-key="${card.key}" data-drag-key="${card.key}" aria-pressed="${S.moveSelected===card.key}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"><span class="vr-move-info"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>${face(card.id,'重排误导',false,card.blood)}</button>`;
 const drawer=S.moveListField==null?'':`<div class="ar-move-list" role="dialog" aria-label="现场中的全部误导"><div class="ar-heading"><strong>现场${['Ⅰ','Ⅱ','Ⅲ'][S.moveListField]} · 误导</strong>${B('×','close-move-list','quiet small','aria-label="关闭选牌"')}</div><div class="ar-move-list-content">${[...S.moveFields[S.moveListField]].reverse().map(card=>B(`<span><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>`,'move-select','small',`data-key="${card.key}"`)).join('')}</div></div>`;
 return `<section class="ar-panel ar-rearrange" aria-label="重新分配误导"><div class="ar-heading"><div><strong>重新分配误导</strong><small>伪造死亡时间</small></div></div><div class="vr-rearrange-grid">${S.moveFields.map((cards,index)=>{const shown=cards.length>4?[cards[0],cards.at(-1)]:cards;return `<section class="wf-drop-column" data-drop-field="${index}"><strong>现场${['Ⅰ','Ⅱ','Ⅲ'][index]}</strong><div class="vr-move-stack">${shown.map((card,i)=>(cards.length>4&&i===1?B('剩余 '+(cards.length-2)+' 张','move-list','vr-fold small',`data-field="${index}"`):'')+moveCardHTML(card)).join('')}<div class="vr-fixed-center"><small>中心</small><span>${esc(c(S.ownFields[index].center).name)}</span></div></div></section>`;}).join('')}</div><div class="vr-move-controls">${selected?`<strong>${esc(c(selected.id).name)}</strong><div><span>移至</span>${[0,1,2].map(index=>B('现场'+['Ⅰ','Ⅱ','Ⅲ'][index],'move-to','small',`data-field="${index}"`)).join('')}</div><div>${B('↑','move-up','small','aria-label="向最外侧移动"')}${B('↓','move-down','small','aria-label="向中心移动"')}</div>`:'<small>拖拽以重新分配误导</small>'}</div><div class="ar-buttons">${B('取消','cancel-rearrange')}${B('确认分配','confirm-effect','main')}</div>${drawer}</section>`;
}
function coverage(){const inv=S.inv,field=S.fields[inv?.opponent||0][inv?.field||0],needed=c(field.center).q,provided=[...c(S.selected?.id||6).q,...S.support.flatMap(key=>c(S.hand.find(card=>card.key===key)?.id).q)];return {field,needed,provided,missing:needed.filter(value=>!provided.includes(value))};}
function targetEffect(){
 const card=c(S.selected.id);
 if(S.action==='trick')return '选择自己的一个现场，再选 1 张误导收回手牌。';
 if(S.action==='place')return '';
 const q=card.q.length<2?card.q.join(''):card.q.slice(0,-1).join('、')+'或'+card.q.at(-1);
 return `误导含有${q}即可识破。`;
}
function targetCue(){
 const card=c(S.selected.id),blood=S.selected.blood;
 const kind=S.action==='place'?'布置':S.action==='trick'?'选择误导':'调查';
 const text=blood?card.blood:card.normal;
 const effect=text.replaceAll('<br>',' ');
 const defense=/^(未被识破时|被识破后)/.test(text);
 const showRule=S.action!=='trick'&&card.id!==4&&(S.action==='place')===defense;
 const description=targetEffect();
 return `<div class="ar-target-cue">
  <div class="ar-target-label">
   <strong>${kind}</strong><span>${esc(card.name)}</span>${blood?`<div class="ar-target-meta">${flag({blood})}</div>`:''}
   ${S.action==='trick'?`<span data-source-projection>${projection(S.selected)}</span>`:''}
   ${description?`<p class="ar-action-text" data-ui="target.${S.action}.${card.id}">${esc(description)}</p>`:''}
   ${showRule?`<small class="ar-action-rule">${esc(effect)}</small>`:''}
   ${S.action==='place'&&!defense?'<small class="ar-action-rule">该牌没有误导效果</small>':''}
   ${blood&&S.action==='investigate'?`<small class="ar-risk">若进入墓地，${esc(playerName(S.selected.owner))}将淘汰。</small>`:''}
  </div>
  ${S.target!==null?B('确认','submit-target','ar-confirm','aria-label="确认目标" title="确认目标"'):''}
 </div>`;
}
function cardPickerHTML(){const field=S.ownFields[S.pickerField];return `<section class="ar-panel ar-card-picker" data-source-projection aria-label="选择具体误导"><div class="ar-heading"><strong>现场${['Ⅰ','Ⅱ','Ⅲ'][S.pickerField]} · 选择误导</strong>${B('←','pick-another-field','quiet small','aria-label="改选现场"')}</div><p class="ar-action-text">${esc(c(S.selected.id).name)} · 将选中的误导收回手牌。</p><div class="ar-picker-cards">${[...field.mis].reverse().map(card=>`<button type="button" class="ar-pick-card ${S.targetCardKey===card.key?'selected':''}" data-act="pick-trick" data-key="${card.key}"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card,'',hasForeign(card))}${face(card.id,'选择误导',false,card.blood)}</button>`).join('')}</div><div class="ar-buttons">${B('确认','submit-target','main',S.targetCardKey?'':'disabled')}</div></section>`;}
function aidHTML(){
 const phase=tabletopPhase();
 if(S.page==='effectmove')return rearrangeHTML();
 if(targeting()){
  if(S.pickerField!==null)return cardPickerHTML();
  return targetCue();
 }
 if(S.inv){
  if(S.arCollapsed)return `<div class="ar-collapsed">${B(`<span class="ar-pending-dot" aria-hidden="true"></span><strong>${choosingSupport()?'佐证':'调查'}待完成</strong><span aria-hidden="true">›</span>`,'expand-ar','quiet small',`aria-label="展开未完成的${choosingSupport()?'佐证':'调查'}"`)}</div>`;
  if(phase==='support'){
   const {field,needed,provided,missing}=coverage();
   return `<section class="ar-panel ar-support" aria-label="佐证辅助窗"><div class="ar-heading"><strong>${esc(c(field.center).name)}</strong>${B('—','collapse-ar','quiet small','aria-label="收起辅助窗"')}</div><div class="ar-support-target">${projectionButton({id:field.center,blood:Boolean(field.centerBlood),owner:S.inv.opponent+1},'中心')}<div class="ar-coverage">${needed.map(value=>skin?skin.quality(value,provided.includes(value)?'covered':'missing'):`<span class="${provided.includes(value)?'covered':'missing'}">${provided.includes(value)?'✓':'缺'} ${value}</span>`).join('')}</div></div><div class="ar-projection-row" aria-label="已选佐证">${S.support.map(key=>{const card=S.hand.find(card=>card.key===key);return `<button type="button" class="ar-support-projection" data-act="support-toggle" data-key="${key}" aria-label="取消${c(card.id).name}的佐证">${projection(card)}</button>`;}).join('')||'<span class="ar-empty-slot">请从手牌中选择佐证</span>'}</div><div class="ar-buttons">${B(missing.length?'素质不足，确认检验':'提交检验','submit-support','main')}</div></section>`;
  }
  const current=S.inv.current||instance(7,false,S.inv.opponent+1),shared=c(current.id).q.filter(value=>c(S.selected.id).q.includes(value));
  return `<section class="ar-panel ar-investigation" aria-label="调查辅助窗"><div class="ar-heading"><strong>已识破${skin?'':shared.length?' · '+shared.join('、'):''}</strong>${B('—','collapse-ar','quiet small','aria-label="收起辅助窗"')}</div><div class="ar-paired-cards">${projectionButton(current,playerName(S.inv.opponent+1),'opponent-projection')}<span class="ar-link-mark" aria-label="共同素质">↑${skin?shared.map(v=>skin.quality(v)).join(''):''}</span><span data-source-projection>${projectionButton(S.selected,'你的调查牌','own-projection')}</span></div><div class="ar-buttons">${B('主动中断','interrupt')}${B('继续调查','continue-investigation','main')}</div></section>`;
 }
 if(needsResponse())return `<section class="ar-panel ar-response" role="alert"><strong>需要你行动</strong><span>尸体身份伪装</span>${B('选择1张牌','respond-now','main small')}</section>`;
 return '';
}
function turnHTML(){const phase=tabletopPhase(),request=needsResponse();let action='';if(targeting())action='<span class="vr-phase-state">'+(S.action==='trick'?(S.pickerField===null?'选择现场':'选择误导'):S.target===null?'选择现场':'确认目标')+'</span>';else if(S.page==='effectmove')action='<span class="vr-phase-state">重新分配误导</span>';else if(S.spectating)action=B('退出观战','exit-spectator','small');else if(S.setup)action=B(S.setupComplete?'等待出题':'完成出题','finish-setup','main small',S.setupComplete?'disabled':'');else if(S.inv)action='<span class="vr-phase-state">'+(choosingSupport()?'检验中心':'调查中')+'</span>';else action=request?B('立即响应','respond-now','main small'):S.waiting?'<span class="vr-phase-state">等待行动</span>':B('结束回合','end-turn','small');return `<div class="vr-turn-status ${request?'needs-response':''}"><strong>${request?'需要你行动':phase==='setup'||phase==='setup-wait'?'出题':S.waiting||S.spectating?playerName(S.turnSeat)+'的回合':'你的回合'}</strong><small>${request?playerName(S.turnSeat)+'的回合 · 响应 00:24':S.setup||S.inv?'响应 00:24':'00:24 · 长考05:00'}</small></div><div class="vr-turn-actions">${action}</div>`;}
function boardView(){return `<div class="vr-tabletop ${S.spectating?'is-spectating':''}" data-phase="${tabletopPhase()}" data-ui="table.root"><div class="vr-tabletop-seats" data-region="seats">${seatsHTML()}</div><section class="vr-arena north" data-region="north">${arenaHTML('north')}</section><div class="vr-aux-stage" data-region="aid" data-placement="${aidPlacement()}">${aidHTML()}</div><section class="vr-arena south" data-region="south">${arenaHTML('south')}</section><section class="vr-hand-dock ${choosingSupport()?'choosing-support':''}" data-region="hand">${handHTML()}</section><footer class="vr-turn-bar" data-region="turn">${turnHTML()}</footer><svg class="vr-target-arrow" aria-hidden="true"><defs><marker id="vr-arrow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="currentColor"></path></marker></defs><path class="vr-arrow-line" fill="none" marker-end="url(#vr-arrow-head)"></path></svg><div class="vr-toast-layer" data-region="toast">${S.toast?`<div class="vr-result-bubble ${S.toast.kind||''}" role="status" aria-live="polite"><strong>${esc(S.toast.title)}</strong>${S.toast.detail?`<span>${esc(S.toast.detail)}</span>`:''}</div>`:''}</div></div>`;}
function mountTabletop(html){
 for(const overlay of phone.querySelectorAll(':scope > .wf-floating,:scope > .wf-scrim,:scope > .wf-backdrop'))overlay.remove();
 const livePage=phone.querySelector(':scope > .wf-page');if(livePage){livePage.inert=false;livePage.removeAttribute('aria-hidden');livePage.classList.remove('wf-backdrop-live');}
 const temporary=document.createElement('div');temporary.innerHTML=html;const fresh=temporary.firstElementChild;
 let current=phone.querySelector(':scope > .wf-page > .vr-tabletop');
 if(!current){phone.innerHTML='<div class="wf-page"></div>';phone.firstElementChild.append(fresh);current=fresh;const freshHand=current.querySelector('.vr-hand-scroll');if(freshHand)freshHand.scrollLeft=S.handScroll||0;S.regionHTML={};for(const region of current.querySelectorAll('[data-region]'))S.regionHTML[region.dataset.region]=region.innerHTML;}
 else{current.className=fresh.className;current.dataset.phase=fresh.dataset.phase;for(const region of fresh.querySelectorAll('[data-region]')){const existing=current.querySelector(`[data-region="${region.dataset.region}"]`);if(S.regionHTML[region.dataset.region]!==region.innerHTML||existing.dataset.placement!==region.dataset.placement){const scroll=existing.querySelector('.vr-hand-scroll');const left=scroll?.scrollLeft||0;existing.className=region.className;for(const [key,value] of Object.entries(region.dataset))existing.dataset[key]=value;existing.innerHTML=region.innerHTML;if(existing.querySelector('.vr-hand-scroll'))existing.querySelector('.vr-hand-scroll').scrollLeft=left;S.regionHTML[region.dataset.region]=region.innerHTML;}}}
 if(!targeting())current.querySelector('.vr-target-arrow')?.classList.remove('visible');
 requestAnimationFrame(drawTargetArrow);window.dispatchEvent(new CustomEvent('wireframe:render',{detail:{screen:S.page}}));
}
function drawTargetArrow(){
 const table=phone.querySelector(':scope > .wf-page > .vr-tabletop');if(!table)return;const svg=table.querySelector('.vr-target-arrow'),path=svg.querySelector('.vr-arrow-line');
 if(!targeting()){svg.classList.remove('visible');return;}
 const source=table.querySelector(`[data-hand-key="${S.selected.key}"]`)||table.querySelector('[data-source-projection]')||table.querySelector('.vr-hand-dock');const bounds=table.getBoundingClientRect(),from=source.getBoundingClientRect();
 const seat=S.action==='investigate'?S.opponent+1:0;
 let destination=S.target!==null?table.querySelector(`.vr-column[data-seat="${seat}"][data-field="${S.target}"]`):null;
 if(S.targetCardKey)destination=table.querySelector(`.vr-table-card[data-key="${S.targetCardKey}"]`)||destination;
 const to=destination?.getBoundingClientRect();const x1=from.left+from.width/2-bounds.left,y1=(S.action==='trick'?from.bottom:from.top)-bounds.top;
 const fallback=table.querySelector(S.action==='investigate'?'.vr-arena.north':'.vr-arena.south').getBoundingClientRect();
 const x2=to?to.left+to.width/2-bounds.left:S.arrowPointer?.x??fallback.left+fallback.width/2-bounds.left;
 const y2=to?to.top+to.height/2-bounds.top:S.arrowPointer?.y??fallback.top+fallback.height/2-bounds.top;
 const curve=S.action==='trick'?-1:1;
 svg.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);path.setAttribute('d',`M ${x1} ${y1} C ${x1} ${y1-70*curve}, ${x2} ${y2+45*curve}, ${x2} ${y2}`);svg.classList.add('visible');
}
function pickBoardField(seat,index){if(!targeting())return false;const allowed=S.action==='investigate'?seat>0:seat===0;const field=seat===0?S.ownFields[index]:S.fields[seat-1][index];if(!allowed||field.solved||(S.action==='trick'&&!field.mis.length))return false;S.target=index;if(seat>0)S.opponent=seat-1;S.arrowPointer=null;if(S.action==='trick'){S.pickerField=index;S.targetCardKey=null;}render();return true;}
function beginTarget(action){S.action=action;S.target=null;S.pickerField=null;S.targetCardKey=null;S.arrowPointer=null;S.targetReturn=S.setup?'setup':S.inv?'investigation':'battle';S.arCollapsed=false;go(action==='trick'?'tricktarget':'target');}
function setBubble(title,detail='',kind=''){const token=Date.now()+Math.random();S.toast={id:token,title,detail,kind};setTimeout(()=>{if(S.toast?.id===token){S.toast=null;if(TABLE_STATES.has(S.page))render();}},3000);}
function showBubble(title,detail='',kind=''){setBubble(title,detail,kind);render();}
function cancelTarget(){S.target=null;S.pickerField=null;S.targetCardKey=null;S.arrowPointer=null;go(S.targetReturn||(S.setup?'setup':'battle'),{remember:false});}
function toggleSupport(key){if(!choosingSupport())return;const from=phone.querySelector(`[data-hand-key="${key}"]`)?.getBoundingClientRect(),adding=!S.support.includes(key);S.support=adding?[...S.support,key]:S.support.filter(value=>value!==key);S.arCollapsed=false;render();if(adding&&from&&!matchMedia('(prefers-reduced-motion: reduce)').matches){requestAnimationFrame(()=>{const target=phone.querySelector(`.ar-support-projection[data-key="${key}"]`),to=target?.getBoundingClientRect();if(!to)return;const ghost=document.createElement('div');ghost.className='ar-card-flight';ghost.textContent=c(S.hand.find(card=>card.key===key).id).name;Object.assign(ghost.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'});document.body.append(ghost);ghost.animate([{transform:'translate(0,0)',opacity:.8},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(.58)`,opacity:.1}],{duration:220,easing:'ease-out'}).onfinish=()=>ghost.remove();});}}
const sharedRoomViews=MysteryRoomViews({S,header,body,footer,B,L,backThumb,availableBack,face,c,esc,qualities,cardMeta,playerAvatar,playerName,error,joinAction:'join-room'});
function resultView(){
 const winnerSeat=S.winnerSeat??0;
 const roster=Array.from({length:S.bots+1},(_,seat)=>({seat,name:playerName(seat),reason:seat===winnerSeat?'胜利':seat===0?S.defeatReason:seat===1?'最后一处现场被侦破':'血染牌进入墓地'}));
 const winner=roster.find(item=>item.seat===winnerSeat);roster.sort((a,b)=>(b.seat===winnerSeat)-(a.seat===winnerSeat));
 return header('对局结果','',false)+body(`<div class="wf-hero">${playerAvatar(winnerSeat)}<h1>${esc(winnerSeat===0?'你赢了！':winner.name+' 获胜')}</h1></div><div><h3>本局玩家</h3>${roster.map(item=>`<div class="wf-list-row">${playerAvatar(item.seat)}<strong>${esc(item.name)}</strong><span>${esc(item.reason)}</span></div>`).join('')}</div>`)+footer(L('home','首页')+B('创建新房','create-room','main'));
}
function view(id){
 if(id==='welcome'||id==='profile')return identityView(id);
 if(id==='home')return header('推理小说家的对决','',false,`<div class="gx-home-tools">${music.display('home')}${music.button()}${B(playerAvatar(0)+`<span class="gx-home-player-name">${esc(playerName(0))}</span>`,'go','gx-home-profile quiet small',`data-page="profile" aria-label="玩家资料：${esc(playerName(0))}"`)}</div>`)+body(`<div class="wf-hero" data-ui="home.start">${skin?`<img class="gx-logo" src="/wordmark-v01.svg" alt="推理小说家的对决"><div class="gx-fan" aria-hidden="true">${face(22,'首页')}${face(1,'首页')}</div>`:''}<h1>${mark(1)}开始一场对决</h1></div><div class="wf-stack" data-ui="home.play">${B('创建房间','create-room','main wide')}${L('join','加入房间','wide')}</div><section class="wf-section" data-ui="home.material"><h3>我的素材</h3><div class="wf-stack" style="margin-top:12px">${L('decks','灵感构成','wide')}${L('library','图鉴','wide')}${L('cardbacks','牌背','wide')}${L('achievements','成就','wide')}</div></section><div class="wf-row" data-ui="home.footer">${L('updates',releases[0][0],'quiet small')}${L('messages','赛果消息','quiet small')}</div>`);
 if(id==='cardbacks')return header('牌背',CARD_BACKS.filter(unlocked).length+' / '+CARD_BACKS.length)+body(`<div class="wf-owned-backs">${CARD_BACKS.map(back=>`<article data-unlocked="${unlocked(back)}"><div class="wf-back-preview">${backThumb(back.id,'large')}${unlocked(back)?'':lockIcon()}</div><strong>${esc(back.name)}</strong>${unlocked(back)?'':`<small>${esc(back.achievement)}</small>`}</article>`).join('')}</div>`)+footer(L('achievements','查看成就'));
 if(id==='updates')return header('版本更新',releases[0][0])+body(releases.map(([version,items])=>`<section class="wf-release" data-ui="release.${version}"><h3>${version}</h3><ul>${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></section>`).join(''));
 if(id==='achievements'){
  const goals=CARD_BACKS.filter(back=>back.achievement);
  return header('成就',goals.filter(unlocked).length+' / '+goals.length)+body(goals.map(back=>`<article class="wf-achievement" data-ui="achievement.${back.id}" data-unlocked="${unlocked(back)}"><div><small>${unlocked(back)?(skin?.icon('achievements')||'')+'已完成':lockIcon()+'未完成'}</small><h3>${esc(back.achievement)}</h3><p>${unlocked(back)?'已获得':'奖励'} · ${esc(back.name)}牌背</p></div>${backThumb(back.id)}</article>`).join(''))+footer(L('cardbacks','查看牌背'));
 }
 if(id==='join')return sharedRoomViews.joinRoom();
 if(id==='decks')return header('我的灵感')+body(`${S.decks.map((deck,index)=>`<div class="wf-list-row wf-deck-row">${backThumb(availableBack(deck.cardBack).id)}<div class="wf-deck-info"><strong>${esc(deck.name)}</strong><small>${deck.cards.length}张</small></div>${B('编辑','edit-deck','small',`data-index="${index}"`)}${B('导出','export-deck','quiet small',`data-index="${index}"`)}${B(trashIcon(),'delete-deck','quiet small',`data-index="${index}" aria-label="删除卡组${esc(deck.name)}"`)}</div>`).join('')||'<p class="wf-empty">暂无卡组</p>'}`)+footer(`<div class="wf-stack wf-deck-tools">${B('新建卡组','new-deck','wide')}${L('import','导入卡组','wide')}</div>`);
 if(id==='editor'||id==='library')return libraryView();
 if(id==='card')return detailView();
 if(id==='import'||id==='export'){const exp=id==='export';if(exp&&!S.decks.length)return header('导出卡组')+body('<p>暂无可导出的卡组</p>')+footer(B('新建卡组','new-deck','main'));return header(exp?'导出卡组':'导入卡组')+body(`<textarea id="wf-share" class="wf-field" aria-label="卡组文本" ${exp?'readonly':''} placeholder="粘贴卡组文本">${exp?esc(D.encode({name:S.deckName,cards:S.draft},C)):''}</textarea>${error()}`)+footer(exp?B(S.copied?'已复制':'复制','copy-deck','main'):B('取消','back')+B('导入','import-deck','main'));}
 if(id==='room')return sharedRoomViews.room();
 if(id==='prepare')return sharedRoomViews.roomPreparation();
 if(id==='deckpreview')return sharedRoomViews.deckPreview();
 if(id==='roomdeck')return header('选择卡组')+body(`${S.decks.map((deck,index)=>`<div class="wf-list-row">${skin?backThumb(availableBack(deck.cardBack).id):''}<div><strong>${esc(deck.name)}</strong></div>${B('查看','preview-deck','small',`data-index="${index}"`)}${B(S.roomDeck===index?'已选':'选择','choose-deck','small',`data-index="${index}"`)}</div>`).join('')}${S.decks.length?B('编辑卡组','edit-from-room','wide'):B('新建卡组','new-deck','wide')}`);
 if(TABLE_STATES.has(id))return boardView(id);
 if(id==='scene')return sceneView();
 if(id==='grave')return header('墓地',S.grave.length+'张')+body(S.grave.length?S.grave.map(card=>`<div class="wf-list-row" data-owner="${card.owner}"><img class="wf-grave-art" data-act="grave-card" data-key="${card.key}" data-we-media="墓地 · ${esc(c(card.id).name)}" src="${faceSource(card.id,card.blood)}" data-blood="${Boolean(card.blood)}" alt="${esc(c(card.id).name)}"><div><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card,'',true)}</div>${B('查看','grave-card','small',`data-key="${card.key}"`)}</div>`).join(''):'<p>暂无卡牌</p>');
 if(id==='effectpick')return header('选择1张牌','',false,timer())+body(`${needsResponse()?'<p class="wf-response-alert" role="alert">需要你行动</p>':''}<div><h3>尸体身份伪装</h3><p style="margin-top:8px">从墓地选1张加入手牌。</p></div>${S.grave.map(card=>`<label class="wf-check"><input type="radio" name="effect-pick" data-choice="${card.key}" ${S.choices.includes(card.key)?'checked':''}>${face(card.id,'效果选牌',false,card.blood)}<div><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card,'',hasForeign(card))}</div></label>`).join('')}`)+footer(B('确认','confirm-pick','main',S.choices.length===1?'':'disabled'));
 if(id==='effectorder')return header('安排顺序','',false,timer())+body(`<small class="wf-order-hint">当前有多个事件同时发生，请决定它们的顺序</small>`+S.effectOrder.map((value,index)=>`<div class="wf-list-row"><div><small>${index+1}</small><strong>${['伪造案发时刻','足迹诡计'][value]}</strong>${qualities([7,15][value])}<p>${['调整剩余误导的调查顺序','改查另一处现场'][value]}</p></div><div class="wf-stack">${B('↑','order-up','small',`data-index="${index}" aria-label="上移" ${index===0?'disabled':''}`)}${B('↓','order-down','small',`data-index="${index}" aria-label="下移" ${index===S.effectOrder.length-1?'disabled':''}`)}</div></div>`).join(''))+footer(B('确认顺序','confirm-effect','main'));
 if(id==='menu')return header('设置',S.spectating?'':'…游戏仍在进行中…')+body(`<div class="wf-stack">${L('rules','规则','wide')}${S.spectating?B('退出观战','exit-spectator','wide'):L('surrender','投降','wide')}</div>${music.display('menu')}`);
 if(id==='rules')return header('规则')+body(MYSTERY_RULE_SECTIONS.map(([title,text])=>`<section><h3>${title}</h3><p style="margin-top:6px">${text}</p></section>`).join(''));
 if(id==='surrender')return header('确定投降？')+body('<p>你会输掉本场对决。</p>')+footer(B('取消','back')+B('投降','confirm-surrender','main'));
 if(id==='reconnect')return header('正在重新连接','',false)+body(`<h2>房间 K7M2</h2><div class="wf-list-row"><strong>${esc(playerName(0))}</strong><span>连接中</span></div>${Array.from({length:S.bots},(_,index)=>`<div class="wf-list-row"><strong>${esc(playerName(index+1))}</strong><span>等待中</span></div>`).join('')}<div class="wf-row"><span>剩余等待</span><strong>00:18</strong></div>`)+footer(B('重试','retry','main'));
 if(id==='eliminated')return header('你已淘汰','',false)+body(`<p>${esc(S.defeatReason)}</p>`)+footer(B('退出对局','leave-match')+B('继续观战','spectate','main'));
 if(id==='result')return resultView();
 if(id==='messages'){const names=Array.from({length:S.bots},(_,index)=>playerName(index+1));return header('赛果消息','也许……存在另一种结局？')+body(`<small>刚刚 · 与${esc(names.join('、'))}的对决</small><h2>${esc(names[0])} 获胜</h2><p>你离开后，对局继续进行。最终${esc(names[0])}成为唯一未淘汰的玩家。</p>`);}
 return '';
}
function renderMap(){return `<div class="wr-map-grid">${groups.map(group=>`<section class="wr-map-group"><h3>${group}</h3>${ids.filter(id=>M[id][1]===group).map(id=>`<button type="button" class="wr-map-node" data-review-page="${id}"><strong>${M[id][2]}</strong><small>${M[id][3]} · ${M[id][4]}</small></button>`).join('')}</section>`).join('')}</div>`;}
function demoButtons(){const list=[];const add=(label,act)=>list.push(B(label,act,'small'));if(S.page==='setupwait')add('模拟全员完成','demo-setup-done');if(TABLE_STATES.has(S.page)&&!S.spectating)add('二级诡计目标示例','demo-trick-target');if(S.page==='resolution')add('播放结算横幅','demo-bubble');if(['battle','effectmove'].includes(S.page))add('多张误导示例','demo-stacks');if(S.page==='room'&&!S.host)add('模拟房主开始','demo-start');if(['room','battle'].includes(S.page))add('模拟玩家笔名','demo-names');if(S.page==='waiting'){add('模拟轮到自己','demo-turn');add('模拟需要你响应','demo-response');}if(['battle','support','target','investigation','waiting','spectator'].includes(S.page))add('模拟断线','demo-disconnect');if(S.page==='battle'){add('模拟淘汰','demo-eliminated');add('模拟胜利','demo-result');}if(S.page==='spectator')add('模拟终局','demo-result');add('重置对局示例','demo-reset');return '<strong>验收演示</strong><div class="wr-related">'+list.join('')+'</div>';}
function render(){
 const meta=M[S.page];$('#wr-screen-picker').value=S.page;$('#wr-screen-code').textContent=meta[0]+' / '+meta[2];$('#wr-screen-type').textContent=meta[3];$('#wr-inspector-title').textContent=meta[2];
 $('#wr-priorities').innerHTML=[4,5,6].map((index,n)=>`<div class="wr-priority"><span>P${n+1}</span><div><strong>${esc(meta[index])}</strong></div></div>`).join('');$('#wr-rationale').textContent=meta[7];$('#wr-related').innerHTML=meta[8].map(id=>`<button type="button" class="wr-control" data-review-page="${id}">${M[id][2]}</button>`).join('');$('#wr-demo').innerHTML=demoButtons();$('#wr-verdict').value=S.reviews[S.page]||'pending';$('#wr-note').value=S.notes[S.page]||'';$('#wr-review-count').textContent='页面与同一牌桌上的交互状态';$('#wr-workbench').hidden=S.map;$('#wr-map').hidden=!S.map;if(S.map)$('#wr-map').innerHTML=renderMap();
 const html=view(S.page);
 if(TABLE_STATES.has(S.page)){mountTabletop(html);return;}
 if(isModal(S.page)){
  const backdrop=S.backdrop||`<div class="wf-page">${boardView()}</div>`,dialog=`<section class="wf-floating ${S.page==='card'?'card-detail':''} ${meta[3]==='短弹窗'?'short':''}" data-screen="${S.page}" role="dialog" aria-modal="true" aria-label="${esc(meta[2])}">${html}</section>`;
  const live=phone.querySelector(':scope > .wf-page');
  if(live?.querySelector('.vr-tabletop')&&backdrop.includes('vr-tabletop')){for(const el of phone.querySelectorAll(':scope > .wf-floating,:scope > .wf-scrim,:scope > .wf-backdrop'))el.remove();live.inert=true;live.setAttribute('aria-hidden','true');live.classList.add('wf-backdrop-live');phone.insertAdjacentHTML('afterbegin',dialog);phone.insertAdjacentHTML('beforeend','<div class="wf-scrim"></div>');}
  else phone.innerHTML=`${dialog}<div class="wf-scrim"></div><div class="wf-backdrop" inert aria-hidden="true">${backdrop}</div>`;
 }else phone.innerHTML=`<div class="wf-page" data-screen="${S.page}">${html}</div>`;
 window.dispatchEvent(new CustomEvent('wireframe:render',{detail:{screen:S.page}}));
}
function scenario(id){
 id=aliases[id]||id;if(!M[id])return;S.error='';S.history=[];S.toast=null;S.arCollapsed=false;S.regionHTML={};
 if(TABLE_STATES.has(id)||['card','scene','grave','menu','rules','surrender','reconnect','eliminated','effectpick','effectorder'].includes(id))resetBattle();
 if(id==='setup'||id==='setupwait'){S.setup=true;S.setupComplete=id==='setupwait';S.readySeats={0:S.setupComplete,1:true,2:false,3:false};S.hand=[instance(6),instance(35,true),instance(26)];S.ownDeckCount=17-S.hand.length;S.ownFields.forEach(field=>field.mis=[]);S.fields.forEach(fields=>fields.forEach(field=>{field.known=[];field.public=false;}));}
 if(id==='waiting')S.waiting=true;
 if(['investigation','support'].includes(id)){S.selected=S.hand.shift();const current=S.fields[0][0].mis.pop();S.grave.push(current);S.inv={phase:3,opponent:0,field:0,current,stage:id==='support'?'support':'mis'};if(id==='support')S.fields[0][0].public=true;}
 if(id==='target'){S.selected=S.hand[0];S.action='investigate';S.targetReturn='battle';S.target=null;}
 if(id==='tricktarget'){S.selected=instance(13);S.action='trick';S.targetReturn='investigation';S.inv={phase:3,opponent:0,field:0,current:instance(7,false,1),stage:'mis'};S.ownFields[0].mis=[instance(14),instance(17)];S.ownFields[1].mis=[instance(12)];S.target=null;S.pickerField=null;S.targetCardKey=null;}
 if(id==='resolution'){setBubble('完全侦破','+3张','success');S.fields[0][0].solved=true;}
 if(id==='effectmove'){S.moveFields=[[instance(14),instance(12)],[instance(7)],[]];S.moveBackup=clone(S.moveFields);S.moveSelected=null;S.moveListField=null;S.ownFields.forEach((field,index)=>field.mis=clone(S.moveFields[index]));S.waiting=true;S.effectReturn='waiting';}
 if(id==='spectator'){S.spectating=true;S.waiting=true;}
 if(id==='card')S.detail={id:6,blood:false,owner:0,context:'hand'};
 if(id==='scene'){S.sceneSelf=false;S.sceneIndex=1;}
 if(id==='editor'||id==='export'){S.editReturn='decks';loadDeck(S.activeDeck<S.decks.length?S.activeDeck:0);}
 if(id==='effectpick'){S.waiting=true;S.choices=[];S.effectReturn='waiting';}
 if(id==='effectorder'){S.selected=instance(7);S.hand.shift();S.inv={phase:3,opponent:0,field:0,current:instance(15,false,1),stage:'mis'};}
 if(id==='result')S.winnerSeat=0;
 if(isModal(id)){phone.querySelector(':scope > .wf-page')?.remove();const base=['profile','join','updates','messages'].includes(id)?'home':['import','export'].includes(id)?'decks':['roomdeck','deckpreview'].includes(id)?'room':'battle';S.history=[base];S.page=base;S.backdrop=`<div class="wf-page" data-screen="${base}">${view(base)}</div>`;}
 go(id,{remember:false});
}
$('#wr-screen-picker').innerHTML=groups.map(group=>`<optgroup label="${group}">${ids.filter(id=>M[id][1]===group).map(id=>`<option value="${id}">${M[id][0]} · ${M[id][2]}</option>`).join('')}</optgroup>`).join('');
root.addEventListener('change',event=>{if(event.target.matches('[data-bot]'))S.botDecks[event.target.dataset.bot]=Number(event.target.value);});
root.addEventListener('wheel',event=>{
 const rail=event.target.closest('.vr-hand-scroll');if(!rail||rail.scrollWidth<=rail.clientWidth)return;
 const before=rail.scrollLeft,delta=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY;
 rail.scrollLeft+=delta*(event.deltaMode===1?20:event.deltaMode===2?rail.clientWidth:1);
 if(before!==rail.scrollLeft){event.preventDefault();S.handScroll=rail.scrollLeft;}
},{passive:false});
function beginGame(){resetBattle();S.setup=true;S.setupComplete=false;S.readySeats={0:false,1:true,2:false,3:false};S.fields.forEach(fields=>fields.forEach(field=>{field.known=[];field.public=false;}));S.ownFields.forEach(field=>field.mis=[]);S.hand=[instance(6),instance(35,true),instance(26),instance(1)].slice(0,5-S.bots);S.ownDeckCount=17-S.hand.length;go('setup');}
function ensureInvestigation(){if(!S.inv){S.selected=instance(6);S.hand=S.hand.filter(card=>card.id!==6);S.inv={phase:3,stage:'mis',opponent:0,field:0,current:instance(7,false,1)};}}
function resolveMis(){const inv=S.inv,field=S.fields[inv.opponent][inv.field];inv.current=field.mis.at(-1);if(!inv.current){field.public=true;inv.stage='support';S.support=[];go('support');return;}const shared=c(inv.current.id).q.some(value=>c(S.selected.id).q.includes(value));if(!shared){inv.current.public=true;S.outcome='failure';finishInvestigation();return;}field.mis.pop();S.grave.push(inv.current);inv.phase=3;go('investigation');}
function finishInvestigation(){const inv=S.inv;if(S.outcome==='success'){const field=S.fields[inv.opponent][inv.field];field.solved=true;S.grave.push(instance(field.center,false,inv.opponent+1));S.lastReward=Math.min(3,S.otherDeckCounts[inv.opponent]);S.otherDeckCounts[inv.opponent]-=S.lastReward;S.hand.push(...[16,21,38].slice(0,S.lastReward).map(id=>instance(id,false,inv.opponent+1)));}S.grave.push(S.selected);S.inv=null;S.support=[];if(S.selected.blood&&S.selected.owner===0){S.defeatReason='血染牌进入墓地';eliminate();return;}go('battle',{remember:false});showBubble(S.outcome==='success'?'完全侦破':S.outcome==='interrupted'?'已中断':'未侦破',S.outcome==='success'?'+'+S.lastReward+'张':S.outcome==='failure'?'素质不足':'',S.outcome);}
function eliminate(){S.inv=null;S.setup=false;S.waiting=false;if(S.bots===1){S.winnerSeat=1;S.winner=playerName(1);go('result');}else go('eliminated');}
async function copyText(text){try{await navigator.clipboard.writeText(text);S.copied=true;render();notice('已复制。');}catch{const input=$('#wf-share');if(input){input.select();notice('文本已选中。');}else notice('房间码：K7M2');}}
root.addEventListener('click',async event=>{
 if(S.backPicker&&!event.target.closest('.wf-back-selector')){S.backPicker=false;phone.querySelector('.wf-back-options')?.remove();phone.querySelector('.wf-back-trigger')?.setAttribute('aria-expanded','false');}
 const reviewer=event.target.closest('[data-review]');if(reviewer){const action=reviewer.dataset.review;if(action==='map'){S.map=!S.map;render();return;}const i=ids.indexOf(S.page);scenario(ids[(i+(action==='next'?1:-1)+ids.length)%ids.length]);return;}
 const reviewPage=event.target.closest('[data-review-page]');if(reviewPage){scenario(reviewPage.dataset.reviewPage);return;}
 const button=event.target.closest('[data-act]');
 if(targeting()&&phone.contains(event.target)&&!event.target.closest('.ar-target-cue,.ar-card-picker,[inert]')&&(!button||!['board-field','table-card','hand-card','opponent','menu','toggle-mute'].includes(button.dataset.act))){cancelTarget();return;}
 if(!button||button.disabled||button.closest('[inert]'))return;
 const action=button.dataset.act;
 if(action==='demo-names'){OPPONENTS.forEach((player,index)=>player.name=['玩家甲','玩家乙','玩家丙'][index]);render();return;}
 if(action==='demo-stacks'){S.ownFields[0].mis=[1,2,3,4,5,6].map(id=>instance(id));S.fields[0][0].mis=[7,12,14,17,22,24].map(id=>instance(id,false,1));S.fields[0][2].mis=[6,14,19,20].map(id=>instance(id,false,1));if(S.page!=='effectmove')S.ownFields[2].mis=[1,6,12,17].map(id=>instance(id));if(S.page==='effectmove'){S.moveFields=S.ownFields.map(field=>clone(field.mis));S.moveBackup=clone(S.moveFields);S.moveSelected=null;S.moveListField=null;}render();return;}
 if(action==='move-select'){S.moveSelected=button.dataset.key;S.moveListField=null;render();return;}
 if(action==='move-list'){S.moveListField=Number(button.dataset.field);render();return;}
 if(action==='close-move-list'){S.moveListField=null;render();return;}
 if(action==='move-to'){if(S.moveSelected)moveCard(S.moveSelected,Number(button.dataset.field),S.moveFields[Number(button.dataset.field)].length);return;}
 if(action==='move-up'||action==='move-down'){const from=S.moveFields.findIndex(list=>list.some(card=>card.key===S.moveSelected));if(from>=0){const index=S.moveFields[from].findIndex(card=>card.key===S.moveSelected);moveCard(S.moveSelected,from,index+(action==='move-up'?2:-1));}return;}
 if(action==='toggle-back-picker'){S.backPicker=!S.backPicker;refreshCollection();return;}
 if(action==='select-back'){const back=backDefinition(button.dataset.back);if(!unlocked(back))return;S.deckBack=back.id;S.backPicker=false;refreshCollection();return;}
 if(action==='library-mode'){S.libraryBlood=button.dataset.blood==='true';refreshCollection();return;}
 if(action==='detail-mode'){S.detail.previewBlood=button.dataset.blood==='true';render();return;}
 if(action==='projection-detail'){openCard(button.dataset.id,'investigation',button.dataset.blood==='true',Number(button.dataset.owner));return;}
 if(action==='toggle-mute'){music.toggle();return;}
 if(action==='demo-response'){S.responseRequest={kind:'effectpick'};S.waiting=true;S.arCollapsed=false;render();return;}
 if(action==='respond-now'){S.effectReturn='waiting';S.choices=[];go(S.responseRequest?.kind||'effectpick');return;}
 if(action==='board-field'||action==='table-card'||action==='fold-scene'){if(S.page==='effectmove')return;if(Date.now()<(S.suppressTableClickUntil||0))return;
  const seat=Number(button.dataset.seat),index=Number(button.dataset.field);
  if(targeting()){
   if(S.action==='trick'&&S.pickerField===index&&seat===0&&button.dataset.center==='false'){S.targetCardKey=button.dataset.key;render();}
   else if(!pickBoardField(seat,index))cancelTarget();
   return;
  }
  const field=seat===0?S.ownFields[index]:S.fields[seat-1][index];
  if(!field||field.solved)return;
  S.sceneSelf=seat===0;S.sceneIndex=index;if(seat>0)S.opponent=seat-1;go('scene');return;
 }
 if(action==='support-toggle'){toggleSupport(button.dataset.key);return;}
 if(action==='pick-trick'){if(S.pickerField!==null&&S.ownFields[S.pickerField].mis.some(card=>card.key===button.dataset.key)){S.targetCardKey=button.dataset.key;render();}return;}
 if(action==='pick-another-field'){S.pickerField=null;S.target=null;S.targetCardKey=null;render();return;}
 if(action==='cancel-rearrange'){S.moveFields=clone(S.moveBackup||S.moveFields);go(S.effectReturn||'waiting');return;}
 if(action==='demo-trick-target'){scenario('tricktarget');return;}
 if(action==='demo-bubble'){showBubble('完全侦破','+3张','success');return;}
 if(action==='go'){go(button.dataset.page);return;}if(action==='back'){back();return;}if(action==='noop')return;
 if(action==='toggle-streamer'){rememberNameDraft();S.streamerMode=!S.streamerMode;savePlayer();refreshIdentity();phone.querySelector('[data-act="toggle-streamer"]')?.focus({preventScroll:true});return;}
 if(action==='avatar'){rememberNameDraft();S.avatar=Number(button.dataset.index);refreshIdentity();return;}
 if(action==='save-profile'){
  const name=$('#wf-name').value.trim();
  if(!name){$('#wf-error').textContent='请输入笔名。';return;}
  S.name=name||'未署名';S.nameDraft=null;savePlayer();
  if(S.page==='welcome')go('home',{remember:false});else back();return;
 }
 if(action==='create-room'){S.host=true;S.roomMode=String(S.roomSize);S.ready=false;S.spectating=false;go('prepare');return;}
 if(action==='room-mode'){S.roomMode=button.dataset.mode;render();return;}
 if(action==='room-connection'){S.roomConnection=button.dataset.mode;render();return;}
 if(action==='create-prepared-room'){if(S.roomMode==='tutorial'){location.href='/play/review.html#tutorial';return;}S.roomSize=Number(S.roomMode);S.bots=0;go('room');return;}
 if(action==='preview-deck'){S.previewDeck=Number(button.dataset.index);go('deckpreview');return;}
 if(action==='preview-card'){openCard(button.dataset.id,'library',button.dataset.blood==='true');return;}
 if(action==='join-room'){S.joinCode=$('#wf-room-code').value.trim();S.error=S.joinCode?'联机服务尚未接入，暂时无法加入房间。':'请输入房间号。';$('#wf-error').textContent=S.error;return;}
 if(action==='delete-deck'){requestDeletion(Number(button.dataset.index));return;}
 if(action==='cancel-delete'||action==='confirm-delete'){finishDeletion(action==='confirm-delete');return;}
 if(action==='new-deck'){newDeckDraft();S.editReturn=['room','roomdeck'].includes(S.page)?'room':'decks';go('editor');return;}
 if(action==='edit-deck'||action==='export-deck'){loadDeck(Number(button.dataset.index));S.editReturn='decks';go(action==='edit-deck'?'editor':'export');return;}
 if(action==='plus'||action==='minus'){const id=Number(button.dataset.id);if(action==='plus'&&S.draft.length<20&&deckCount(id)<4)S.draft.push({id,blood:Boolean(S.versions[id])});else if(action==='minus'){const i=S.draft.findLastIndex(card=>card.id===id);if(i>=0)S.draft.splice(i,1);}refreshCollection();return;}
 if(action==='version'){const id=Number(button.dataset.id),blood=!S.versions[id];S.versions[id]=blood;S.draft.forEach(card=>{if(card.id===id)card.blood=blood;});refreshCollection();return;}
 if(action==='filter'){S.quality=button.dataset.value;refreshCollection();return;}
 if(action==='selected-only'){S.onlySelected=!S.onlySelected;refreshCollection();return;}
 if(action==='library-card'){openCard(button.dataset.id,'library',S.page==='editor'?Boolean(S.versions[button.dataset.id]):S.libraryBlood);return;}
 if(action==='save-deck'){if(!valid())return;S.decks[S.activeDeck]={name:S.deckName.trim()||'未命名卡组',cards:clone(S.draft),cardBack:S.deckBack};S.ready=false;savePlayer();go(S.editReturn,{remember:false});return;}
 if(action==='import-deck'){try{const deck=D.decode($('#wf-share').value,C);S.scroll.editor=0;S.activeDeck=S.decks.length;S.draft=deck.cards;S.deckName=deck.name;S.deckBack='classic';S.backPicker=false;S.versions=Object.fromEntries(deck.cards.map(card=>[card.id,card.blood]));S.editReturn='decks';go('editor');}catch(error){$('#wf-error').textContent=error.message;}return;}
 if(action==='copy-deck'){await copyText($('#wf-share').value);return;}if(action==='copy-room'){await copyText('K7M2');return;}
 if(action==='add-bot'){S.bots=Math.min(S.roomSize-1,S.bots+1);render();return;}if(action==='remove-bot'){S.botAvatars.push(...S.botAvatars.splice(Number(button.dataset.index),1));S.bots=Math.max(0,S.bots-1);render();return;}
 if(action==='ready'){if(!S.decks.length)return;S.ready=!S.ready;render();return;}if(action==='start-game'){beginGame();return;}
 if(action==='choose-deck'){S.roomDeck=Number(button.dataset.index);S.ready=false;go('room',{remember:false});return;}
 if(action==='edit-from-room'){loadDeck(S.roomDeck);S.editReturn='room';go('editor');return;}
 if(action==='finish-setup'){S.setupComplete=true;S.readySeats[0]=true;go('setupwait');return;}
 if(action==='hand-card'){if(Date.now()<S.suppressHandClickUntil)return;const card=S.hand.find(card=>card.key===button.dataset.key);if(!card)return;if(targeting()){if(card.key===S.selected.key||S.action==='trick'){cancelTarget();return;}S.selected=card;S.target=null;S.pickerField=null;S.targetCardKey=null;render();return;}if(choosingSupport()){toggleSupport(card.key);return;}openCard(card.id,'hand',card.blood,card.owner);return;}
 if(action==='use-place'||action==='use-investigate'){if(action==='use-investigate'&&S.investigationUsed){notice('本回合已调查');return;}const d=S.detail;S.selected=S.hand.find(card=>card.id===d.id&&card.blood===d.blood&&card.owner===d.owner)||instance(d.id,d.blood,d.owner);beginTarget(action==='use-place'?'place':'investigate');return;}
 if(action==='opponent'){S.opponent=Number(button.dataset.index);S.target=null;S.pickerField=null;S.targetCardKey=null;render();return;}
 if(action==='target'){S.target=Number(button.dataset.index);render();return;}
 if(action==='cancel-target'){cancelTarget();return;}
 if(action==='submit-target'){if(S.action==='investigate')S.investigationUsed=true;if(S.target===null)return;if(S.action==='trick'){const field=S.ownFields[S.target],index=field.mis.findIndex(card=>card.key===S.targetCardKey);if(index<0)return;const card=field.mis.splice(index,1)[0];S.hand.push(card);S.pickerField=null;S.targetCardKey=null;S.arrowPointer=null;go(S.targetReturn||'investigation',{remember:false});showBubble('已收回手牌');return;}S.hand=S.hand.filter(card=>card.key!==S.selected.key);if(S.action==='place'){S.ownFields[S.target].mis.push(S.selected);go(S.setup?'setup':'battle',{remember:false});}else{S.inv={phase:0,stage:'mis',opponent:S.opponent,field:S.target,current:null};resolveMis();}return;}
 if(action==='continue-investigation'){const inv=S.inv,field=S.fields[inv.opponent][inv.field];if(field.mis.length)resolveMis();else{field.public=true;inv.stage='support';S.support=[];go('support');}return;}
 if(action==='interrupt'){S.outcome='interrupted';finishInvestigation();return;}
 if(action==='next-phase'){ensureInvestigation();resolveMis();return;}
 if(action==='minimize-investigation'||action==='collapse-ar'){S.arCollapsed=true;render();return;}if(action==='expand-ar'){S.arCollapsed=false;render();return;}
 if(action==='resume-investigation'){if(S.inv){S.arCollapsed=false;go(S.inv.stage==='support'?'support':'investigation');}return;}
 if(action==='submit-support'){const provided=[...c(S.selected.id).q,...S.support.flatMap(key=>c(S.hand.find(card=>card.key===key).id).q)],field=S.fields[S.inv.opponent][S.inv.field];S.outcome=c(field.center).q.every(value=>provided.includes(value))?'success':'failure';finishInvestigation();return;}
 if(action==='finish-investigation'){go('battle',{remember:false});return;}
 if(action==='end-turn'){if(S.inv)return;S.waiting=true;go('waiting');return;}
 if(action==='scene'){S.sceneSelf=button.dataset.self==='true';S.sceneIndex=Number(button.dataset.index);if(button.dataset.opponent!==undefined)S.opponent=Number(button.dataset.opponent);go('scene');return;}
 if(action==='known-card'){openCard(button.dataset.id,'known',false,Number(button.dataset.owner));return;}
 if(action==='field-card'){openCard(button.dataset.id,button.dataset.context,button.dataset.blood==='true',Number(button.dataset.owner));return;}
 if(action==='grave-card'){const card=S.grave.find(card=>card.key===button.dataset.key);if(card)openCard(card.id,'grave',card.blood,card.owner);return;}
 if(action==='confirm-pick'){const index=S.grave.findIndex(card=>card.key===S.choices[0]);if(index>=0)S.hand.push(S.grave.splice(index,1)[0]);S.choices=[];S.responseRequest=null;go(S.effectReturn||'waiting');showBubble('加入手牌','+1张');return;}
 if(action==='order-up'||action==='order-down'){const i=Number(button.dataset.index),j=i+(action==='order-up'?-1:1);if(j>=0&&j<S.effectOrder.length)[S.effectOrder[i],S.effectOrder[j]]=[S.effectOrder[j],S.effectOrder[i]];render();return;}
 if(action==='confirm-effect'){if(S.page==='effectmove'){S.ownFields.forEach((field,index)=>field.mis=[...S.moveFields[index]]);S.waiting=true;go(S.effectReturn||'waiting');showBubble('现场已调整');}else{ensureInvestigation();go('investigation');}return;}
 if(action==='menu'){if(targeting())cancelTarget();S.resume=S.page;go('menu');return;}
 if(action==='confirm-surrender'){S.defeatReason='主动投降';eliminate();return;}
 if(action==='spectate'){S.spectating=true;S.waiting=true;S.responseRequest=null;go('spectator',{remember:false});return;}
 if(action==='leave-match'||action==='exit-spectator'){S.spectating=false;go('home',{remember:false});return;}
 if(action==='retry'){go(S.reconnectReturn,{remember:false});return;}
 if(action==='demo-reset'){OPPONENTS.forEach(player=>player.name=CHARACTERS[player.avatar]);resetBattle();go('battle');return;}
 if(action==='demo-setup-done'){while(S.hand.length<5&&S.ownDeckCount>0){S.hand.push(instance([1,32,16,21,38][S.hand.length]||16));S.ownDeckCount--;}S.waiting=false;S.setup=false;S.setupComplete=false;S.readySeats={0:true,1:true,2:true,3:true};go('battle');return;}
 if(action==='demo-turn'){S.investigationUsed=false;S.waiting=false;S.responseRequest=null;go('battle');return;}
 if(action==='demo-start'){beginGame();return;}
 if(action==='demo-disconnect'){S.reconnectReturn=S.page;go('reconnect');return;}
 if(action==='demo-eliminated'){S.defeatReason='最后一处现场已失守。';eliminate();return;}
 if(action==='demo-result'){S.winnerSeat=S.spectating?1:0;S.winner=S.spectating?playerName(1):playerName(0);go('result');return;}
});
root.addEventListener('input',event=>{if(event.target.id==='wf-name')S.nameDraft=event.target.value;if(event.target.id==='wf-search'){S.search=event.target.value;$('#wf-card-list').innerHTML=cardList();window.dispatchEvent(new CustomEvent('wireframe:render',{detail:{screen:S.page}}));}if(event.target.id==='wf-deck-name')S.deckName=event.target.value;if(event.target.id==='wr-note'){S.notes[S.page]=event.target.value;saveReview();}});
root.addEventListener('change',event=>{if(event.target.id==='wr-screen-picker')scenario(event.target.value);if(event.target.id==='wr-hierarchy')root.classList.toggle('hide-priority',!event.target.checked);if(event.target.id==='wr-verdict'){S.reviews[S.page]=event.target.value;saveReview();}if(event.target.matches('[data-support]')){const key=event.target.dataset.support;S.support=event.target.checked?[...new Set([...S.support,key])]:S.support.filter(value=>value!==key);render();}if(event.target.matches('[data-choice]')){S.choices=[event.target.dataset.choice];render();}});
root.addEventListener('keydown',event=>{if(root.dataset.editorMode&&root.dataset.editorMode!=='browse')return;if(event.key==='Escape'){if(phone.querySelector('[data-delete-index]')){event.preventDefault();finishDeletion(false);return;}if(S.backPicker){event.preventDefault();S.backPicker=false;refreshCollection();phone.querySelector('.wf-back-trigger')?.focus({preventScroll:true});return;}if(targeting()){event.preventDefault();cancelTarget();return;}if(isModal(S.page)&&M[S.page][3]!=='请求弹窗'&&S.page!=='reconnect'&&S.page!=='eliminated'){event.preventDefault();back();}}});
let drag=null;
function moveCard(key,target,index){const from=S.moveFields.findIndex(list=>list.some(card=>card.key===key));if(from<0||target<0||target>2)return;const oldIndex=S.moveFields[from].findIndex(card=>card.key===key),card=S.moveFields[from].splice(oldIndex,1)[0];if(from===target&&index>oldIndex)index--;S.moveFields[target].splice(Math.max(0,Math.min(index,S.moveFields[target].length)),0,card);render();}
function finishDrag(commit){if(!drag)return;drag.ghost?.remove();phone.querySelectorAll('.wf-drop-column.over').forEach(column=>column.classList.remove('over'));const saved=drag;drag=null;if(saved.moving)S.suppressTableClickUntil=Date.now()+350;if(commit&&saved.moving&&saved.target!==null)moveCard(saved.key,saved.target,saved.index);}
root.addEventListener('pointerdown',event=>{if(S.page!=='effectmove'||(root.dataset.editorMode&&root.dataset.editorMode!=='browse'))return;const el=event.target.closest('[data-drag-key]');if(!el||event.button>0)return;drag={key:el.dataset.dragKey,x:event.clientX,y:event.clientY,moving:false,target:null,index:0,element:el};el.setPointerCapture(event.pointerId);});
root.addEventListener('pointermove',event=>{if(!drag)return;if(!drag.moving&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;event.preventDefault();if(!drag.moving){drag.moving=true;drag.ghost=document.createElement('div');drag.ghost.className='wf-drag-ghost';drag.ghost.textContent=drag.element.textContent;drag.ghost.style.width=drag.element.getBoundingClientRect().width+'px';document.body.append(drag.ghost);}drag.ghost.style.left=event.clientX+12+'px';drag.ghost.style.top=event.clientY+12+'px';const element=document.elementFromPoint(event.clientX,event.clientY),column=element?.closest('[data-drop-field]');phone.querySelectorAll('.wf-drop-column.over').forEach(col=>col.classList.remove('over'));if(column){column.classList.add('over');drag.target=Number(column.dataset.dropField);const cards=[...column.querySelectorAll('[data-drag-key]')];drag.index=cards.findIndex(card=>event.clientY>card.getBoundingClientRect().top+card.getBoundingClientRect().height/2);if(drag.index<0)drag.index=cards.length;}else drag.target=null;});
root.addEventListener('pointerup',()=>finishDrag(true));root.addEventListener('pointercancel',()=>finishDrag(false));
let handGesture=null,handPressTimer=null;
function clearHandPress(){clearTimeout(handPressTimer);handPressTimer=null;}
root.addEventListener('pointerdown',event=>{
 if(S.spectating||root.dataset.editorMode&&root.dataset.editorMode!=='browse')return;const el=event.target.closest('[data-hand-key]');if(!el||event.button>0)return;
 const card=S.hand.find(card=>card.key===el.dataset.handKey);if(!card)return;
 handGesture={key:card.key,x:event.clientX,y:event.clientY,id:event.pointerId,moving:false,origin:S.setup?'setup':'battle'};
 if(choosingSupport())handPressTimer=setTimeout(()=>{S.suppressHandClickUntil=Date.now()+650;handGesture=null;openCard(card.id,'hand',card.blood,card.owner);},450);
});
root.addEventListener('pointermove',event=>{
 if(root.dataset.editorMode&&root.dataset.editorMode!=='browse')return;
 if(handGesture){
  const dx=event.clientX-handGesture.x,dy=event.clientY-handGesture.y;
  if(Math.abs(dx)>7||Math.abs(dy)>7)clearHandPress();
  if(!handGesture.moving){if(Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)){handGesture=null;return;}if(Math.abs(dy)<10||Math.abs(dy)<Math.abs(dx)*1.2)return;if(S.inv||S.waiting||S.spectating||(S.setup&&S.setupComplete)){handGesture=null;return;}handGesture.moving=true;root.setPointerCapture(event.pointerId);S.selected=S.hand.find(card=>card.key===handGesture.key);S.action=S.setup||S.investigationUsed?'place':'investigate';S.targetReturn=handGesture.origin;S.target=null;S.pickerField=null;go('target');}
  event.preventDefault();const hit=document.elementFromPoint(event.clientX,event.clientY)?.closest('.vr-column'),seat=hit?Number(hit.dataset.seat):null;
  if(hit&&(!S.setup||seat===0)){const action=seat===0?'place':'investigate';if(S.action!==action){S.action=action;render();}S.hoverField={seat,index:Number(hit.dataset.field)};}else S.hoverField=null;
  phone.querySelectorAll('.vr-column.pointer-hover').forEach(column=>column.classList.remove('pointer-hover'));if(S.hoverField)phone.querySelector(`.vr-column[data-seat="${S.hoverField.seat}"][data-field="${S.hoverField.index}"]`)?.classList.add('pointer-hover');
 }
 if(targeting()&&S.target===null){const table=phone.querySelector(':scope > .wf-page > .vr-tabletop');if(!table)return;const rect=table.getBoundingClientRect();S.arrowPointer={x:Math.max(4,Math.min(rect.width-4,event.clientX-rect.left)),y:Math.max(4,Math.min(rect.height-4,event.clientY-rect.top))};drawTargetArrow();}
});
function finishHandGesture(commit){clearHandPress();if(!handGesture)return;const gesture=handGesture;handGesture=null;if(gesture.moving){S.suppressHandClickUntil=Date.now()+350;try{root.releasePointerCapture(gesture.id);}catch{}if(commit&&S.hoverField&&pickBoardField(S.hoverField.seat,S.hoverField.index))return;S.target=null;S.pickerField=null;S.arrowPointer=null;go(gesture.origin,{remember:false});}}
root.addEventListener('pointerup',()=>finishHandGesture(true));root.addEventListener('pointercancel',()=>finishHandGesture(false));
root.addEventListener('contextmenu',event=>{if(root.dataset.editorMode&&root.dataset.editorMode!=='browse')return;const el=event.target.closest('[data-hand-key]');if(el&&choosingSupport()){event.preventDefault();const card=S.hand.find(card=>card.key===el.dataset.handKey);if(card)openCard(card.id,'hand',card.blood,card.owner);}});
root.addEventListener('keydown',event=>{if(root.dataset.editorMode&&root.dataset.editorMode!=='browse')return;const el=event.target.closest('[data-hand-key]');if(el&&event.shiftKey&&event.key==='Enter'){event.preventDefault();const card=S.hand.find(card=>card.key===el.dataset.handKey);if(card)openCard(card.id,'hand',card.blood,card.owner);}});
root.addEventListener('scroll',event=>{if(event.target.classList?.contains('vr-hand-scroll'))S.handScroll=event.target.scrollLeft;},true);
new ResizeObserver(()=>requestAnimationFrame(drawTargetArrow)).observe(phone);
root.addEventListener('keydown',event=>{const el=event.target.closest('[data-drag-key]');if(!el||(root.dataset.editorMode&&root.dataset.editorMode!=='browse')||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();const from=S.moveFields.findIndex(list=>list.some(card=>card.key===el.dataset.dragKey)),index=S.moveFields[from].findIndex(card=>card.key===el.dataset.dragKey);if(event.key==='ArrowLeft'||event.key==='ArrowRight'){const to=from+(event.key==='ArrowLeft'?-1:1);if(to>=0&&to<3)moveCard(el.dataset.dragKey,to,S.moveFields[to].length);}else moveCard(el.dataset.dragKey,from,index+(event.key==='ArrowUp'?2:-1));phone.querySelector(`[data-drag-key="${el.dataset.dragKey}"]`)?.focus({preventScroll:true});});
const requested=()=>location.hash.slice(1);
window.addEventListener('hashchange',()=>{if(M[requested()]&&requested()!==S.page)scenario(requested());});
scenario(M[requested()]?requested():S.page);
})();
