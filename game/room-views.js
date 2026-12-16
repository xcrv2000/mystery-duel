// Both the playable game and the interface prototype use these room screens.
(() => {
  'use strict';
  window.MysteryRoomViews = function({S,header,body,footer,B,L,backThumb,availableBack,face,c,esc,qualities,cardMeta,playerAvatar,playerName,error,joinAction='submit-join'}) {
  function joinRoom() {
    return header('加入房间') +
      body(`<label class="wf-label" for="wf-room-code">房间号</label><input id="wf-room-code" class="wf-field" maxlength="6" value="${esc(S.joinCode)}" autocomplete="off" placeholder="输入房主提供的房间号">${error()}`) +
      footer(B('加入房间',joinAction,'main'));
  }
  function roomPreparation() {
    return header('创建房间') +
      body(`<section class="wf-section"><h3>房间人数</h3>
        <div class="room-size-options" role="group" aria-label="房间人数">${[2,3,4].map(n=>B(
          '<strong>'+n+' 人</strong>','room-mode','',
          `data-mode="${n}" aria-pressed="${S.roomMode===String(n)}"`)).join('')}</div>
        </section>${S.roomConnection !== undefined ? `<section class="wf-section"><h3>对战方式</h3><div class="room-size-options room-connection-options" role="group" aria-label="对战方式">${B('联机对战','room-connection','',`data-mode="online" aria-pressed="${S.roomConnection==='online'}"`)}${B('单人练习','room-connection','',`data-mode="local" aria-pressed="${S.roomConnection==='local'}"`)}</div></section>` : ''}
        <section class="wf-section"><h3>第一次游玩</h3>${B('<strong>单人教程</strong>',
          'room-mode','room-tutorial wide',`data-mode="tutorial" aria-pressed="${S.roomMode==='tutorial'}"`)}</section>`) +
      footer(B(S.roomMode==='tutorial'?'开始教程':'进入 '+S.roomMode+' 人对战','create-prepared-room','main'));
  }
  function deckPreview() {
    const deck = S.decks[S.previewDeck];
    if (!deck) return header('查看卡组') + body('<p>该卡组已不存在。</p>');
    const groups = new Map();
    for (const card of deck.cards) {
      const key = card.id + '/' + Boolean(card.blood);
      if (!groups.has(key)) groups.set(key,{...card,count:0});
      groups.get(key).count++;
    }
    return header(deck.name, deck.cards.length+' 张 · 血染 '+deck.cards.filter(c=>c.blood).length+' 张') +
      body(`<div class="deck-preview-list">${[...groups.values()].map(card=>B(
        face(card.id,'卡组预览',false,card.blood) + `<div><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card)}</div><b>×${card.count}</b>`,
        'preview-card','deck-preview-card wide',`data-id="${card.id}" data-blood="${Boolean(card.blood)}" aria-label="查看${card.blood?'血染·':''}${esc(c(card.id).name)}，${card.count}张"`
      )).join('')}</div>`);
  }
  function room() {
    if (S.online?.lobby) return onlineRoom(S.online.lobby);
    const deck = S.decks[S.roomDeck];
    return (
      header('对战房间') +
      body(`
  <section class="wf-section emphasis">
   ${deck ? backThumb(availableBack(deck.cardBack).id) : ''}
   <div class="wf-row"><div><strong>${esc(deck?.name || '选择卡组')}</strong></div>
   ${deck ? L('roomdeck', '更换', 'small') : B('新建卡组', 'new-deck', 'small')}</div>
  </section>
  <div><h3>席位 ${S.bots + 1}/${S.roomSize}</h3>
   <div class="wf-list-row">${playerAvatar(0)}<div><strong>${esc(S.name)}</strong><small>你 · 房主</small></div></div>
   ${Array.from(
     { length: S.bots },
     (_, i) => `<div class="wf-list-row">${playerAvatar(i + 1)}
     <div><strong>${esc(playerName(i + 1))}</strong><small>机器人</small></div>
     <select data-bot="${S.botAvatars[i]}" aria-label="${esc(playerName(i+1))}的卡组">
       <option value="-1">随机普通卡组</option>
       ${S.decks.map((d,j)=>`<option value="${j}" ${S.botDecks[S.botAvatars[i]]===j?'selected':''}>${esc(d.name)}</option>`).join('')}
     </select>
     ${B('−', 'remove-bot', 'quiet small', `data-index="${i}" aria-label="移除${esc(playerName(i + 1))}"`)}</div>`,
   ).join('')}
   ${Array.from({length:Math.max(0,S.roomSize-S.bots-1)},(_,i)=>`<div class="wf-list-row room-open-slot"><div><strong>空席位 ${S.bots+i+2}</strong><small>等待玩家</small></div>${B('添加机器人','add-bot','small')}</div>`).join('')}
  </div>`) +
      footer(L('rules', '规则') + B('开始对决', 'start-game', 'main', deck && S.bots===S.roomSize-1 ? '' : 'disabled'))
    );
  }
  function onlineRoom(state) {
    const deck = S.decks[S.roomDeck];
    const host = state.selfId === state.hostId;
    const self = state.members.find(member=>member.id===state.selfId);
    const memberName = member => S.streamerMode && member.id!==state.selfId ? MYSTERY_PEOPLE[member.avatar].name : member.name;
    return header('对战房间','',true,`<div class="room-code" data-ui="room.code"><small>房间号</small><strong>${esc(state.code)}</strong></div>`) + body(`
      <section class="wf-section emphasis">
        ${deck ? backThumb(availableBack(deck.cardBack).id) : ''}
        <div class="wf-row"><div><strong>${esc(deck?.name || '选择卡组')}</strong></div>${L('roomdeck','更换','small')}</div>
      </section>
      <div class="wf-row">${B('复制邀请','copy-room','small')}${B('离开房间','leave-room','quiet small')}</div>
      <div><h3>席位 ${state.members.length}/${state.capacity}</h3>
      ${state.members.map(member=>`<div class="wf-list-row">${window.TableStyle?.avatar(member.avatar) || ''}<div><strong>${esc(memberName(member))}</strong><small>${[member.id===state.selfId?'你':'',member.host?'房主':'',member.bot?'机器人':member.ready?'已准备':'未准备'].filter(Boolean).join(' · ')}</small></div>${member.bot && host ? `<select data-online-bot="${esc(member.id)}" aria-label="${esc(memberName(member))}的卡组"><option value="-1" ${member.deckIndex==null?'selected':''}>随机普通卡组</option>${S.decks.map((d,j)=>`<option value="${j}" ${member.deckIndex===j?'selected':''}>${esc(d.name)}</option>`).join('')}</select>${B('−','remove-online-bot','quiet small',`data-id="${esc(member.id)}" aria-label="移除${esc(memberName(member))}"`)}` : ''}</div>`).join('')}
      ${Array.from({length:Math.max(0,state.capacity-state.members.length)},(_,i)=>`<div class="wf-list-row room-open-slot"><div><strong>空席位 ${state.members.length+i+1}</strong><small>等待玩家</small></div>${host?B('添加机器人','add-bot','small'):''}</div>`).join('')}</div>${error()}`) +
      footer(L('rules','规则') + B(self?.ready?'取消准备':'准备','online-ready','',S.online.busy?'disabled':'') + (host?B('开始对决','start-game','main',state.canStart && !S.online.busy?'':'disabled'):''));
  }
    return {roomPreparation,deckPreview,room,joinRoom};
  };
})();

