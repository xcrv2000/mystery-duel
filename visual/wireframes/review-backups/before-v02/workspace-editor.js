(() => {
'use strict';
const root=document.getElementById('mystery-wireframe-review');
const phone=document.getElementById('wr-phone');
const picker=document.getElementById('wr-screen-picker');
const data=window.__wireframeWorkspace;
let mode='browse',selected=null,selectedBlock=null,saveTimer,saveChain=Promise.resolve();
const page=()=>picker.value;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash=text=>{let n=2166136261;for(const c of text){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return(n>>>0).toString(36);};
const byId=id=>document.getElementById(id);
const tools=document.createElement('div');tools.className='we-tools';tools.id='we-tools';
tools.innerHTML='<button type="button" class="wr-control" data-mode="browse" aria-pressed="true">操作预览</button><button type="button" class="wr-control" data-mode="comment" aria-pressed="false">点选批注</button><button type="button" class="wr-control" data-mode="edit" aria-pressed="false">直接修改</button><span class="we-save" id="we-save-status" role="status" aria-live="polite">已连接本地项目</span><div class="we-help" id="we-mode-help">操作界面按钮体验跳转。切换到批注或修改模式后，可直接点选手机中的元素。</div>';
root.querySelector('.wr-toolbar').after(tools);
const panel=document.createElement('section');panel.id='we-editor-panel';panel.setAttribute('aria-label','页面修改与批注');
panel.innerHTML='<strong class="we-panel-title">页面修改与批注</strong><div id="we-selected" class="we-selected-label">尚未选中元素</div><div class="we-actions"><button type="button" class="wr-control" data-edit-action="up">区块上移</button><button type="button" class="wr-control" data-edit-action="down">区块下移</button></div><label for="we-gap">内容间距 <span id="we-gap-value">默认</span><input type="range" id="we-gap" min="4" max="28" step="2" value="16"></label><label for="we-comment-input">给选中元素或当前页面写批注<textarea id="we-comment-input" rows="3" maxlength="1000" placeholder="例如：这里应突出当前合法目标"></textarea></label><div class="we-actions"><button type="button" class="wr-control" data-edit-action="comment">保存批注</button><button type="button" class="wr-control" data-edit-action="reset">恢复本页原稿</button></div><div id="we-comments"></div>';
root.querySelector('.wr-inspector > h3').after(panel);panel.hidden=true;
function setStatus(text){byId('we-save-status').textContent=text;}
function persist(){
  data.updatedAt=Date.now();try{localStorage.setItem('mystery-wireframe-workspace-v1',JSON.stringify(data));}catch{}
  setStatus('正在保存…');clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{const snapshot=JSON.stringify(data);saveChain=saveChain.catch(()=>{}).then(async()=>{const response=await fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:snapshot});if(!response.ok)throw Error(await response.text());setStatus('修改已保存到项目');}).catch(error=>setStatus('保存失败：'+error.message));},180);
}
function pathOf(node){const parts=[];for(let el=node;el&&el!==phone;el=el.parentElement){const siblings=[...el.parentElement.children];parts.push(el.dataset.weBlock||el.tagName.toLowerCase()+':'+siblings.indexOf(el));}return parts.reverse().join('/');}
function currentText(){return data.text[page()]||(data.text[page()]={});}
function currentLayout(){return data.layout[page()]||(data.layout[page()]={});}
function applyMode(){
  root.dataset.editorMode=mode;
  panel.hidden=mode==='browse';
  tools.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
  phone.querySelectorAll('.we-text').forEach(span=>{span.contentEditable=mode==='edit'?'plaintext-only':'false';span.spellcheck=false;});
  byId('we-mode-help').textContent=mode==='browse'?'操作界面按钮体验跳转。切换到批注或修改模式后，可直接点选手机中的元素。':mode==='comment'?'点击文字选定位置，在右侧写批注；切回操作预览可继续跳转。':'直接点击文字修改；选中内容区中的区块后，可上移／下移。修改自动保存。';
}
function renderComments(){
  const list=data.comments.filter(item=>item.page===page());
  byId('we-comments').innerHTML=list.length?list.map(item=>`<article class="we-comment"><small>${escape(item.anchorLabel||'整个页面')}</small><p>${escape(item.body)}</p><button type="button" class="wr-control" data-locate-comment="${escape(item.id)}">定位元素</button></article>`).join(''):'<span class="we-empty">本页还没有元素批注。</span>';
  const keys=new Set(list.map(item=>item.anchor));phone.querySelectorAll('.we-text').forEach(span=>span.classList.toggle('we-has-comment',keys.has(span.dataset.weKey)));
}
function decorate(){
  selected=null;selectedBlock=null;byId('we-selected').textContent='尚未选中元素';
  const content=phone.querySelector('.wf-content');
  if(content){[...content.children].forEach((block,index)=>{block.dataset.weBlock='block-'+index;});const order=currentLayout().order;if(order){const children=[...content.children];for(const id of order){const child=children.find(el=>el.dataset.weBlock===id);if(child)content.append(child);}}}
  const nodes=[];const walker=document.createTreeWalker(phone,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){const node=walker.currentNode;if(!node.textContent.trim()||node.parentElement.closest('.wf-mark,script,style,textarea,select,.we-text'))continue;nodes.push(node);}
  for(const node of nodes){const original=node.textContent;const span=document.createElement('span');span.className='we-text';span.dataset.weOriginal=original;span.dataset.weKey=pathOf(node.parentElement)+'/'+hash(original);span.textContent=currentText()[span.dataset.weKey]??original;node.replaceWith(span);}
  const gap=currentLayout().gap;if(content)content.style.gap=gap?gap+'px':'';
  byId('we-gap').value=gap||16;byId('we-gap-value').textContent=gap?gap+'px':'默认';
  applyMode();renderComments();
}
function select(span){
  phone.querySelectorAll('.we-anchor-selected,.we-block-selected').forEach(el=>el.classList.remove('we-anchor-selected','we-block-selected'));
  selected=span;selectedBlock=span.closest('[data-we-block]');span.classList.add('we-anchor-selected');selectedBlock?.classList.add('we-block-selected');
  byId('we-selected').textContent='已选：'+span.textContent.trim().slice(0,80);
}
root.addEventListener('click',event=>{
  if(mode==='browse'||!phone.contains(event.target))return;
  event.stopImmediatePropagation();
  const span=event.target.closest('.we-text');
  if(span){select(span);if(mode==='edit')span.focus();}
  if(mode==='comment')event.preventDefault();
},true);
phone.addEventListener('input',event=>{
  const span=event.target.closest('.we-text');if(!span||mode!=='edit')return;
  currentText()[span.dataset.weKey]=span.textContent;persist();
});
tools.addEventListener('click',event=>{const button=event.target.closest('[data-mode]');if(!button)return;mode=button.dataset.mode;applyMode();});
panel.addEventListener('click',event=>{
  const locate=event.target.closest('[data-locate-comment]');if(locate){const item=data.comments.find(item=>item.id===locate.dataset.locateComment);const span=[...phone.querySelectorAll('.we-text')].find(el=>el.dataset.weKey===item.anchor);if(span){select(span);const scroller=phone.querySelector('.wf-content');if(scroller)scroller.scrollTop+=span.getBoundingClientRect().top-scroller.getBoundingClientRect().top-30;}else byId('we-selected').textContent='批注属于本页；当前操作状态下该元素暂未显示。';return;}
  const action=event.target.closest('[data-edit-action]')?.dataset.editAction;
  if(action==='comment'){const body=byId('we-comment-input').value.trim();if(!body){byId('we-comment-input').focus();return;}data.comments.push({id:crypto.randomUUID(),page:page(),anchor:selected?.dataset.weKey||null,anchorLabel:selected?.textContent.trim().slice(0,120)||null,body,createdAt:new Date().toISOString()});byId('we-comment-input').value='';persist();renderComments();return;}
  if(action==='up'||action==='down'){
    if(!selectedBlock){byId('we-selected').textContent='先点击手机内容区中的一段文字，选中所在区块。';return;}
    const content=selectedBlock.parentElement,sibling=action==='up'?selectedBlock.previousElementSibling:selectedBlock.nextElementSibling;
    if(sibling){action==='up'?content.insertBefore(selectedBlock,sibling):content.insertBefore(sibling,selectedBlock);currentLayout().order=[...content.children].map(el=>el.dataset.weBlock);persist();}return;
  }
  if(action==='reset'){
    delete data.text[page()];delete data.layout[page()];phone.querySelectorAll('.we-text').forEach(span=>span.textContent=span.dataset.weOriginal);
    const content=phone.querySelector('.wf-content');if(content){[...content.children].sort((a,b)=>Number(a.dataset.weBlock.split('-')[1])-Number(b.dataset.weBlock.split('-')[1])).forEach(el=>content.append(el));content.style.gap='';}
    byId('we-gap').value=16;byId('we-gap-value').textContent='默认';persist();byId('we-selected').textContent='本页文字和布局已恢复；批注保留。';
  }
});
byId('we-gap').addEventListener('input',event=>{const value=Number(event.target.value);currentLayout().gap=value;const content=phone.querySelector('.wf-content');if(content)content.style.gap=value+'px';byId('we-gap-value').textContent=value+'px';persist();});
window.addEventListener('wireframe:review',event=>{data.widgetState=event.detail;persist();});
new MutationObserver(decorate).observe(phone,{childList:true});
const events=new EventSource('/api/events');events.addEventListener('source',()=>location.reload());
window.addEventListener('beforeunload',()=>{if(saveTimer)navigator.sendBeacon('/api/state',new Blob([JSON.stringify(data)],{type:'application/json'}));events.close();});
decorate();
})();
