(() => {
  'use strict';
  const $=id=>document.getElementById(id), clone=structuredClone, factor=1024/250;
  const cards=MYSTERY_CARDS, canvas=$('mask-canvas'), fields=['x','y','w','h','angle'];
  const draftKey='mystery.face-mask-editor.draft.v1';
  let faces=clone(MYSTERY_FACE_MARK_POSITIONS), saved=clone(faces), updatedAt=0;
  let cardId=1, selected=0, zoom=1, busy=false, drag=null;
  const undo=[],redo=[];
  const esc=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const current=()=>faces[cardId];
  const bounds=()=>current()[selected];
  const dirtyCards=()=>cards.filter(c=>JSON.stringify(faces[c.id])!==JSON.stringify(saved[c.id]));
  const state=()=>({faces:clone(faces),cardId,selected});
  function stash(){
    try{if(dirtyCards().length)localStorage.setItem(draftKey,JSON.stringify({updatedAt,faces,cardId,selected}));else localStorage.removeItem(draftKey);}catch{}
  }
  function history(){undo.push(state());if(undo.length>100)undo.shift();redo.length=0;}
  function status(message,error=false){
    const dirty=dirtyCards().length;
    $('save-status').textContent=message||(dirty?'未保存 · '+dirty+' 张卡已调整':'全部坐标已保存');
    $('save-status').classList.toggle('error',error);
    $('save-all').disabled=busy||!dirty;
    $('undo').disabled=!undo.length;
    $('redo').disabled=!redo.length;
  }
  function renderCards(){
    const term=$('card-search').value.trim().toLowerCase(),dirty=new Set(dirtyCards().map(c=>c.id));
    $('card-list').innerHTML=cards.filter(c=>!term||c.name.includes(term)||String(c.id).padStart(2,'0').includes(term)).map(c=>
      `<button type="button" data-card="${c.id}" class="${c.id===cardId?'current':''} ${dirty.has(c.id)?'dirty':''}" aria-pressed="${c.id===cardId}"><span>${String(c.id).padStart(2,'0')}</span>${esc(c.name)}</button>`).join('');
    $('card-title').textContent=String(cardId).padStart(2,'0')+' / '+cards.find(c=>c.id===cardId).name;
    $('previous').disabled=cardId===1;$('next').disabled=cardId===38;
  }
  function controls(){
    const b=bounds();
    $('face-count').textContent=current().length+' 层';
    $('selected-title').textContent=b?'涂抹层 '+(selected+1):'没有涂抹层';
    fields.forEach((name,i)=>{
      const el=$('bound-'+name);el.disabled=!b;
      el.value=b?Math.round((i===4?(b[i]||0):b[i]*factor)*10)/10:'';
    });
    $('duplicate-face').disabled=$('delete-face').disabled=!b;
    $('add-face').disabled=current().length>=40;
  }
  function renderFaces(){
    $('face-list').innerHTML=current().map((_,i)=>`<button type="button" data-face-select="${i}" class="${i===selected?'current':''}" aria-pressed="${i===selected}">${i+1}</button>`).join('');
    controls();
  }
  function paint(){
    globalThis.MYSTERY_FACE_MARK_POSITIONS=faces;
    const art=cards.find(c=>c.id===cardId),show=$('show-masks').checked,boxes=$('show-boxes').checked,solo=$('solo-mask').checked;
    const layer=MYSTERY_FACE_MARKS.svg(cardId);
    const handles=[[-1,-1],[1,-1],[1,1],[-1,1]];
    canvas.innerHTML=`<defs><clipPath id="tool-marker-art"><path d="M208 16H968L1008 56V1480L968 1520H208Z"/></clipPath></defs><image href="${art.face}" width="1024" height="1536"/>${show?'<g clip-path="url(#tool-marker-art)">'+layer+'</g>':''}<g id="face-controls">${show&&boxes?current().map((b,i)=>({b,i})).sort((a,b)=>(a.i===selected)-(b.i===selected)).map(({b:[x,y,w,h,a=0],i})=>{
      if(solo&&i!==selected)return '';
      return `<g transform="translate(${x*factor} ${y*factor}) rotate(${a-4})" data-face-hit="${i}"><rect class="face-hit ${i===selected?'selected':''}" x="${-w*factor/2}" y="${-h*factor/2}" width="${w*factor}" height="${h*factor}"/>${i===selected?handles.map(([sx,sy])=>`<rect class="face-handle" data-handle="${sx},${sy}" x="${sx*w*factor/2-10}" y="${sy*h*factor/2-10}" width="20" height="20"/>`).join('')+`<path class="face-rotation-stem" d="M0 ${-h*factor/2} V${-h*factor/2-52}"/><g class="face-rotation-handle" data-rotate="true" role="img" aria-label="拖动旋转涂抹层" transform="translate(0 ${-h*factor/2-65})"><circle class="face-rotation-hit" r="28"/><circle class="face-rotation-knob" r="16"/><path d="M-8 2A8 8 0 1 1 6 6M-8-5V3H0"/></g>`:''}</g>`;
    }).join(''):''}</g>`;
    if(solo)canvas.querySelectorAll('.gx-face-marks [data-face]').forEach(el=>{if(Number(el.dataset.face)!==selected)el.style.display='none';});
    controls();
  }
  function fit(){
    const stage=$('canvas-scroll');
    const base=Math.max(100,Math.min(stage.clientWidth-44,(stage.clientHeight-44)/1.5));
    canvas.style.setProperty('--canvas-width',Math.round(base*zoom)+'px');
  }
  function render(){renderCards();renderFaces();paint();status();stash();fit();}
  function changeCard(id){
    cardId=Math.max(1,Math.min(38,Number(id)));selected=current().length?0:-1;zoom=1;
    render();
  }
  function applySnapshot(snapshot){faces=clone(snapshot.faces);cardId=snapshot.cardId;selected=snapshot.selected;render();}
  $('card-search').addEventListener('input',renderCards);
  $('card-list').addEventListener('click',e=>{const b=e.target.closest('[data-card]');if(b)changeCard(b.dataset.card);});
  $('previous').onclick=()=>changeCard(cardId-1);$('next').onclick=()=>changeCard(cardId+1);
  $('face-list').addEventListener('click',e=>{const b=e.target.closest('[data-face-select]');if(b){selected=Number(b.dataset.faceSelect);renderFaces();paint();stash();}});
  $('add-face').onclick=()=>{history();current().push([125,180,40,44,0]);selected=current().length-1;render();};
  $('duplicate-face').onclick=()=>{if(!bounds())return;history();const b=clone(bounds());b[0]+=6;b[1]+=6;current().push(b);selected=current().length-1;render();};
  $('delete-face').onclick=()=>{if(!bounds())return;history();current().splice(selected,1);selected=Math.min(selected,current().length-1);render();};
  $('restore-card').onclick=()=>{history();faces[cardId]=clone(saved[cardId]);selected=current().length?0:-1;render();};
  $('undo').onclick=()=>{if(undo.length){redo.push(state());applySnapshot(undo.pop());}};
  $('redo').onclick=()=>{if(redo.length){undo.push(state());applySnapshot(redo.pop());}};
  fields.forEach((name,i)=>$('bound-'+name).addEventListener('change',()=>{
    const b=bounds(),el=$('bound-'+name),value=Number(el.value)/(i===4?1:factor);
    if(!b||!Number.isFinite(value)){controls();return;}
    history();
    const next=i===2||i===3?Math.max(.5,Math.min(500,value)):i===4?Math.max(-360,Math.min(360,value)):Math.max(-200,Math.min(700,value));
    if($('lock-ratio').checked&&(i===2||i===3))b[i===2?3:2]*=next/b[i];
    b[i]=next;render();
  }));
  ['show-masks','show-boxes','solo-mask'].forEach(id=>$(id).onchange=paint);
  $('fit').onclick=()=>{zoom=1;fit();};
  $('zoom-in').onclick=()=>{zoom=Math.min(4,zoom*1.25);fit();};
  $('zoom-out').onclick=()=>{zoom=Math.max(.5,zoom/1.25);fit();};
  new ResizeObserver(fit).observe($('canvas-scroll'));
  const point=event=>{
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(canvas.getScreenCTM().inverse());
    return {x:p.x/factor,y:p.y/factor};
  };
  const rotate=(x,y,angle)=>{const a=angle*Math.PI/180;return {x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a)};};
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const hit=event.target.closest('[data-face-hit]');if(!hit)return;
    event.preventDefault();selected=Number(hit.dataset.faceHit);
    const b=clone(bounds()),handle=event.target.dataset.handle?.split(',').map(Number),p=point(event);
    const rotating=Boolean(event.target.closest('[data-rotate]'));
    drag={pointerId:event.pointerId,start:p,bounds:b,handle,rotating,started:false};
    if(rotating)drag.startAngle=Math.atan2(p.y-b[1],p.x-b[0]);
    if(handle){const opposite=rotate(-handle[0]*b[2]/2,-handle[1]*b[3]/2,(b[4]||0)-4);drag.opposite={x:b[0]+opposite.x,y:b[1]+opposite.y};}
    canvas.setPointerCapture(event.pointerId);renderFaces();paint();
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||drag.pointerId!==event.pointerId)return;
    const p=point(event),b=drag.bounds,dx=p.x-drag.start.x,dy=p.y-drag.start.y;
    if(!drag.started&&Math.abs(dx)+Math.abs(dy)<.2)return;
    if(!drag.started){history();drag.started=true;}
    if(drag.rotating){
      let delta=Math.atan2(p.y-b[1],p.x-b[0])-drag.startAngle;
      delta=Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;
      let angle=(b[4]||0)+delta;
      if(event.shiftKey)angle=Math.round(angle/15)*15;
      current()[selected]=[b[0],b[1],b[2],b[3],((angle+540)%360)-180];
    }
    else if(!drag.handle){current()[selected]=[b[0]+dx,b[1]+dy,b[2],b[3],b[4]||0];}
    else{
      const [sx,sy]=drag.handle,angle=(b[4]||0)-4;
      const local=rotate(p.x-drag.opposite.x,p.y-drag.opposite.y,-angle);
      let w=Math.max(.5,Math.min(500,sx*local.x)),h=Math.max(.5,Math.min(500,sy*local.y));
      if(event.shiftKey||$('lock-ratio').checked){const scale=Math.max(w/b[2],h/b[3]);w=b[2]*scale;h=b[3]*scale;}
      const center=rotate(sx*w/2,sy*h/2,angle);
      current()[selected]=[drag.opposite.x+center.x,drag.opposite.y+center.y,w,h,b[4]||0];
    }
    paint();status();
  });
  const finish=event=>{if(!drag||drag.pointerId!==event.pointerId)return;drag=null;if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);renderCards();status();stash();};
  canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
  window.addEventListener('keydown',event=>{
    if(event.target.closest('input,textarea,select'))return;
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();$(event.shiftKey?'redo':'undo').click();return;}
    if(!bounds()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();history();const b=bounds(),step=(event.shiftKey?10:1)/factor;
    if(event.key==='ArrowLeft')b[0]-=step;if(event.key==='ArrowRight')b[0]+=step;
    if(event.key==='ArrowUp')b[1]-=step;if(event.key==='ArrowDown')b[1]+=step;
    paint();status();renderCards();stash();
  });
  $('save-all').onclick=async()=>{
    if(busy)return;busy=true;status('正在保存…');
    try{
      const response=await fetch('api/face-marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,updatedAt,faces})});
      const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');
      faces=clone(result.faces);saved=clone(faces);updatedAt=result.updatedAt;busy=false;
      render();status('已保存到项目 · 刷新游戏即可看到调整');
    }catch(error){busy=false;status(error.message,true);stash();}
  };
  function download(data,name){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('export').onclick=()=>download({version:1,faces},'blood-face-positions.json');
  $('import').onchange=async event=>{
    const file=event.target.files[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text()),next=data.faces;
      if(data.version!==1||!next||Object.keys(next).length!==38)throw Error('请选择由本工具导出的坐标文件。');
      for(let id=1;id<=38;id++)if(!Array.isArray(next[id])||next[id].length>40||next[id].some(b=>!Array.isArray(b)||![4,5].includes(b.length)||b.some(n=>typeof n!=='number'||!Number.isFinite(n))||b[2]<=0||b[3]<=0))throw Error('坐标文件格式不正确。');
      history();faces=clone(next);selected=current().length?0:-1;render();
    }catch(error){status(error.message,true);}event.target.value='';
  };
  (async()=>{
    try{
      const response=await fetch('api/face-marks');if(!response.ok)throw Error('无法读取项目坐标，请通过本机服务打开此工具。');
      const data=await response.json();faces=clone(data.faces);saved=clone(faces);updatedAt=data.updatedAt;
      let draft;try{draft=JSON.parse(localStorage.getItem(draftKey));}catch{}
      if(draft?.updatedAt===updatedAt){faces=clone(draft.faces);cardId=draft.cardId||1;selected=draft.selected??0;}
      render();
      if(draft?.updatedAt===updatedAt&&dirtyCards().length)status('已恢复未保存草稿 · '+dirtyCards().length+' 张卡已调整');
    }catch(error){render();status(error.message,true);$('save-all').disabled=true;}
  })();
})();
