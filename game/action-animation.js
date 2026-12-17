(() => {
  'use strict';
  const phone=document.getElementById('wr-phone');
  const captions={place:'布置误导',attack:'发起调查',grave:'进入墓地',show:'展示卡牌',draw:'抽牌',reveal:'翻开卡牌',recall:'收回误导'};
  let generation=0;
  function center(element,base,fallback){
    if(!element)return fallback;
    const r=element.getBoundingClientRect();
    return {x:r.x+r.width/2-base.x,y:r.y+r.height/2-base.y};
  }
  window.addEventListener('duel:actions',event=>{
    const token=++generation;
    phone.querySelectorAll('.vr-action-flight').forEach(node=>node.remove());
    if(matchMedia('(prefers-reduced-motion: reduce)').matches || phone.querySelector(':scope > .wf-floating'))return;
    const table=phone.querySelector('.vr-tabletop');
    if(!table)return;
    const events=(event.detail.events || []).filter(item=>captions[item.type]).slice(-3);
    events.forEach((item,index)=>setTimeout(()=>{
      if(token!==generation || !table.isConnected)return;
      const base=phone.getBoundingClientRect();
      const actor=item.actor;
      const origin=actor===0 ? phone.querySelector('.vr-hand-dock') : phone.querySelector(`[data-act=opponent][data-index="${actor-1}"]`);
      const field=item.field?phone.querySelector(`.vr-column[data-seat="${item.field.seat}"][data-field="${item.field.index}"]`):null;
      const start=center(item.type==='grave'?field:origin,base,{x:base.width/2,y:45});
      const destination=item.type==='grave'?phone.querySelector('.vr-grave-button'):item.type==='draw'?origin:field;
      const end=center(destination,base,{x:base.width/2,y:base.height*.38});
      const card=item.cards?.[0];
      const ghost=document.createElement('div');
      ghost.className='vr-action-flight'+(!card?' is-hidden':'');
      ghost.dataset.actionKind=item.type;ghost.dataset.actorSeat=actor;
      ghost.setAttribute('aria-hidden','true');
      if(card?.id)ghost.innerHTML=TableStyle.face(card.id,'行动展示',false,card.blood);
      const caption=document.createElement('span');caption.className='vr-action-caption';
      caption.textContent=captions[item.type]+(item.count?' ×'+item.count:'');ghost.append(caption);
      ghost.style.left='0';ghost.style.top='0';phone.append(ghost);
      ghost.animate([
        {transform:`translate(${start.x-38}px,${start.y-57}px) scale(.35)`,opacity:0},
        {transform:`translate(${(start.x+end.x)/2-38}px,${(start.y+end.y)/2-57}px) scale(.8)`,opacity:.95,offset:.5},
        {transform:`translate(${end.x-38}px,${end.y-57}px) scale(.45)`,opacity:0},
      ],{duration:620,easing:'ease-in-out'}).onfinish=()=>ghost.remove();
    },index*110));
  });
})();
