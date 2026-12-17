// Adapted from the A+ components in visual/wireframes/wireframe-v05.js.
// S stores only view state. All mutations of the deal go through Match.submit.
'use strict';
Duel.views = function (S, { render, savePlayer, isModal, legal, needsResponse, choosingSupport, targeting, identity }) {
  const root = document.getElementById('mystery-wireframe-review'),
    phone = document.getElementById('wr-phone');
  const $ = (selector) => root.querySelector(selector),
    C = window.MYSTERY_CARDS,
    D = window.MysteryDeckCodec;
  const skin = window.TableStyle;
  const music = window.DuelMusic.current;
  const face = (id, place, lazy = false, blood = false, cls = 'gx-card', attrs = '') =>
    skin?.face(id, place, lazy, blood, cls, attrs) || '';
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const clone = (value) => JSON.parse(JSON.stringify(value));

  const { achievements } = S;
  const playerAvatar = (seat) =>
    skin.avatar(S.match?.players[seat]?.avatar ?? (seat === 0 ? S.avatar : S.botAvatars[seat - 1]));
  const {playerName,text:gameText} = identity;
  const CARD_BACKS = window.MYSTERY_CARD_BACKS;

  const unlocked = (back) => !back.achievement || (back.id !== 'seal' && achievements.has(back.id));
  const availableBack = (id) => CARD_BACKS.find((back) => back.id === id && unlocked(back)) || CARD_BACKS[0];
  const backDefinition = (id) => CARD_BACKS.find((back) => back.id === id) || CARD_BACKS[0];
  const c = (id) => C.find((card) => card.id === Number(id)) || C[0];
  const opponentName = () => playerName(S.opponent + 1);
  const hasForeign = (card) => typeof card.owner === 'number' && card.owner !== 0;
  const B = (label, act, cls = '', attrs = '') =>
    `<button type="button" class="wf-button ${cls}" data-act="${act}" ${attrs}>${label}</button>`;
  const L = (id, label, cls = '') => B(esc(label || id), 'go', cls, `data-page="${id}"`);
  const settingsIcon = () => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-.7 3-2 .9-2.7-.8L3 9l2.1 2v2L3 15l1.6 2.9 2.7-.8 2 .9.7 3h4l.7-3 2-.9 2.7.8L21 15l-2.1-2v-2L21 9l-1.6-2.9-2.7.8-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></svg>';
  const badge = (text, cls = '') => `<span class="wf-badge ${cls}">${esc(text)}</span>`;
  const qualities = (id) =>
    `<div class="wf-qualities">${c(id)
      .q.map((value) => (skin ? skin.quality(value) : `<span class="wf-quality">${esc(value)}</span>`))
      .join('')}</div>`;
  const foreign = (card) => (hasForeign(card) ? `<small>${esc(playerName(card.owner))}</small>` : '');
  const flag = (card) => (card.blood ? badge('血染','blood') : '');
  const cardMeta = (card, visibility = '', owner = false) =>
    `<div class="wf-card-meta">${visibility ? badge(visibility) : ''}${owner ? badge(playerName(card.owner),'wf-owner-name') : ''}${flag(card)}</div>`;
  const body = (html, compact = false) => `<div class="wf-content ${compact ? 'compact' : ''}">${html}</div>`;
  const footer = (html, context = '') =>
    `<footer class="wf-footer">${context ? `<div class="wf-context">${context}</div>` : ''}${html}</footer>`;
  function header(title, sub = '', back = true, after = '') {
    const close = isModal(S.page);
    return `<header class="wf-top">${back && !close ? B('←', 'back', 'quiet small', 'aria-label="返回"') : ''}<div><strong data-ui="${S.page}.title">${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${after}${close && back ? B('×', 'back', 'quiet small', 'aria-label="关闭"') : ''}</header>`;
  }
  const error = () => `<p class="wf-error" id="wf-error" role="alert">${esc(S.error)}</p>`;
  const alternatives = values => values.length < 2 ? values.join('') : values.slice(0,-1).join('、') + '或' + values.at(-1);
  function loadDeck(index) {
    const deck = S.decks[index];
    if (!deck) {
      newDeckDraft();
      return;
    }
    S.scroll.editor = 0;
    S.activeDeck = index;
    S.draft = clone(deck.cards);
    S.deckName = deck.name;
    S.deckBack = availableBack(deck.cardBack).id;
    S.backPicker = false;
    S.versions = Object.fromEntries(deck.cards.map((card) => [card.id, card.blood]));
    S.search = '';
    S.quality = '';
    S.onlySelected = false;
  }
  function backThumb(id, extra = '') {
    const back = backDefinition(id);
    return `<span class="wf-back-thumb ${extra}" data-card-back="${back.id}" role="img" aria-label="${esc(back.name)}"><span aria-hidden="true"></span></span>`;
  }
  const uiSymbol = (path) =>
    `<svg class="wf-symbol" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const trashIcon = () => uiSymbol('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7');
  const lockIcon = () => uiSymbol('M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3');
  function newDeckDraft() {
    S.activeDeck = S.decks.length;
    S.draft = [];
    S.versions = {};
    S.deckName = '新卡组';
    S.deckBack = 'classic';
    S.backPicker = false;
    S.search = '';
    S.quality = '';
    S.onlySelected = false;
    S.scroll.editor = 0;
  }
  function refreshCollection() {
    const current = phone.querySelector('.wf-page .wf-content');
    const top = current?.scrollTop || 0;
    const focus = document.activeElement;
    const action = focus?.dataset.act;
    render();
    const content = phone.querySelector('.wf-page .wf-content');
    if (!content) return;
    content.scrollTop = top;
    if (action) {
      const match = Array.from(content.querySelectorAll('[data-act]')).find(
        (el) =>
          el.dataset.act === action &&
          el.dataset.id === focus.dataset.id &&
          el.dataset.value === focus.dataset.value,
      );
      match?.focus({ preventScroll: true });
    }
  }
  function requestDeletion(index) {
    const deck = S.decks[index];
    if (!deck || phone.querySelector('[data-delete-index]')) return;
    phone.querySelector('.wf-page').inert = true;
    phone.insertAdjacentHTML(
      'afterbegin',
      `<section class="wf-floating short wf-delete" data-delete-index="${index}" role="alertdialog" aria-modal="true" aria-labelledby="delete-question">
   <header class="wf-top"><div><strong id="delete-question">删除卡组？</strong></div></header>
   ${body(`<p>「${esc(deck.name)}」删除后无法恢复。</p>`)}
   ${footer(B('取消', 'cancel-delete') + B('删除', 'confirm-delete', 'main'))}
  </section><div class="wf-scrim" data-act="cancel-delete"></div>`,
    );
    phone.querySelector('[data-act="cancel-delete"]').focus({ preventScroll: true });
  }
  function finishDeletion(confirm) {
    const dialog = phone.querySelector('[data-delete-index]');
    if (!dialog) return;
    const index = Number(dialog.dataset.deleteIndex);
    dialog.remove();
    phone.querySelector('.wf-scrim')?.remove();
    phone.querySelector('.wf-page').inert = false;
    if (confirm && S.decks[index]) {
      S.decks.splice(index, 1);
      const remaining = (i) => (i === index ? 0 : i > index ? i - 1 : i);
      S.activeDeck = remaining(S.activeDeck);
      S.roomDeck = remaining(S.roomDeck);
      S.ready = false;
      savePlayer();
      refreshCollection();
    }
    const next =
      phone.querySelector(`[data-act="delete-deck"][data-index="${Math.min(index, S.decks.length - 1)}"]`) ||
      phone.querySelector('[data-act="new-deck"]');
    next?.focus({ preventScroll: true });
  }
  function deckBackPicker() {
    return `<div class="wf-back-selector"><button type="button" class="wf-back-trigger" data-act="toggle-back-picker" aria-expanded="${S.backPicker}" aria-controls="wf-back-options" aria-label="选择牌背，当前${esc(backDefinition(S.deckBack).name)}">${backThumb(S.deckBack)}<svg class="wf-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>${S.backPicker ? `<div class="wf-back-options" id="wf-back-options" role="listbox" aria-label="选择牌背">${CARD_BACKS.map((back) => `<button type="button" data-act="select-back" data-back="${back.id}" role="option" ${unlocked(back) ? '' : `disabled aria-label="${esc(back.name)}，未解锁"`} aria-selected="${S.deckBack === back.id}">${backThumb(back.id)}<span>${esc(back.name)}</span>${!unlocked(back) ? lockIcon() : S.deckBack === back.id ? '<b aria-hidden="true">✓</b>' : ''}</button>`).join('')}</div>` : ''}</div>`;
  }
  function valid(cards = S.draft) {
    try {
      return D.validate(cards, C);
    } catch {
      return false;
    }
  }
  const deckCount = (id) => S.draft.filter((card) => card.id === id).length;
  function cardList() {
    const list = C.filter(
      (card) =>
        (!S.search || card.name.includes(S.search)) &&
        (!S.quality || card.q.includes(S.quality)) &&
        (!S.onlySelected || deckCount(card.id)),
    );
    return list.length
      ? list
          .map(
            (card) =>
              `<article class="wf-card-row" data-in-deck="${!deckCount(card.id) ? 'none' : S.versions[card.id] ? 'blood' : 'normal'}" data-ui="card-row.${card.id}"><button type="button" class="wf-card-title" data-act="library-card" data-id="${card.id}">${esc(card.name)}${qualities(card.id)}${face(card.id, '卡牌列表', true, S.page === 'editor' ? Boolean(S.versions[card.id]) : S.libraryBlood)}</button>${S.page === 'editor' ? `<div class="wf-count">${B('−', 'minus', 'small', `data-id="${card.id}" aria-label="减少${card.name}" ${deckCount(card.id) ? '' : 'disabled'}`)}<span>${deckCount(card.id)}</span>${B('＋', 'plus', 'small', `data-id="${card.id}" aria-label="加入${card.name}" ${deckCount(card.id) >= 4 || S.draft.length >= 20 ? 'disabled' : ''}`)}${B(S.versions[card.id] ? '血染' : '普通', 'version', 'wf-version small', `data-id="${card.id}" aria-pressed="${Boolean(S.versions[card.id])}"`)}</div>` : ''}</article>`,
          )
          .join('')
      : '<p>没有符合条件的卡牌。</p>';
  }
  function libraryView() {
    const edit = S.page === 'editor';
    return (
      header(edit ? '卡组构筑' : '图鉴', '', true, edit ? '' :
        `<div class="wf-library-modes" role="group" aria-label="图鉴版本">${B('普通','library-mode','small',`data-blood="false" aria-pressed="${!S.libraryBlood}"`)}${B('血染','library-mode','small',`data-blood="true" aria-pressed="${S.libraryBlood}"`)}</div>`) +
      body(
        `${edit ? `<div class="wf-deck-meta" data-ui="deck.meta">${deckBackPicker()}<input id="wf-deck-name" class="wf-field" aria-label="卡组名称" maxlength="20" value="${esc(S.deckName)}"><strong>${S.draft.length}/20</strong></div><hr class="wf-meta-divider">` : ''}<input class="wf-field" id="wf-search" aria-label="搜索卡名" placeholder="搜索卡名" value="${esc(S.search)}"><div class="wf-filters">${['', '观察', '重建', '推理', '科学', '心理', '语用'].map((value) => B(value && skin ? skin.quality(value) : value || '全部', 'filter', 'small', `data-value="${value}" aria-pressed="${S.quality === value}"`)).join('')}${edit ? B('已选 ' + S.draft.length, 'selected-only', 'small', `aria-pressed="${S.onlySelected}"`) : ''}</div><div id="wf-card-list">${cardList()}</div>`,
      ) +
      footer(
        edit
          ? B('保存卡组', 'save-deck', 'main', valid() ? '' : 'disabled')
          : B('我的卡组', 'go', '', 'data-page="decks"'),
      )
    );
  }
  function detailView() {
    const d = S.detail,
      definition = c(d.id),
      canAct = d.context === 'hand' && !S.waiting && !S.spectating &&
        ['setup', 'play', 'redeploy'].includes(S.match.request.kind);
    const mode = d.previewBlood ?? d.blood;
    const shownBlood = d.context === 'library' ? mode : d.blood;
    const effects = [
      { blood: false, title: '普通', text: definition.normal },
      { blood: true, title: '血染', text: definition.blood },
    ].sort((a, b) => Number(b.blood === mode) - Number(a.blood === mode));
    return (
      header(definition.name) +
      body(
        `<div class="wf-card-summary" data-ui="card.summary">${face(d.id, '卡牌详情', false, shownBlood, 'wf-card-art gx-card')}<div class="wf-card-attributes">${qualities(d.id)}${cardMeta({...d,blood:shownBlood}, d.context === 'known' ? '曾被揭露' : d.context === 'public' ? '公开' : '', hasForeign(d) || d.context === 'grave')}${skin || d.context === 'library' ? `<div class="wf-card-modes" role="group" aria-label="效果预览">${B('普通', 'detail-mode', 'small', `data-blood="false" aria-pressed="${!mode}"`)}${B('血染', 'detail-mode', 'small', `data-blood="true" aria-pressed="${mode}"`)}</div>` : ''}</div></div><hr class="wf-card-divider">${effects.map((effect) => `<section class="wf-effect ${effect.blood === mode ? 'active' : 'secondary'}" ${skin && effect.blood !== mode ? 'hidden inert' : ''} data-ui="card.${effect.blood ? 'blood' : 'normal'}"><h3${skin ? ' hidden inert' : ''}>${effect.title}${effect.blood === mode ? badge('当前') : ''}</h3><p>${esc(effect.text).replace(/&lt;br\s*\/?&gt;/g, '<br>')}</p></section>`).join('')}<p class="wf-flavor" data-ui="card.flavor">${esc(definition.explain)}</p>`,
      ) +
      (canAct
        ? footer(
            B('布置', 'use-place') +
              (S.setup || S.match.request.kind==='redeploy'
                ? ''
                : B(
                    S.match.investigationUsed ? '本回合已调查' : '调查',
                    'use-investigate',
                    'main',
                    S.match.request.options.some((o) => o.action === 'investigate' && o.key === d.key)
                      ? ''
                      : 'disabled',
                  )),
          )
        : '')
    );
  }

  function sceneView() {
    const p = S.match.players[S.sceneSeat],
      f = p.fields[S.sceneIndex],
      own = p.id === 0;
    const rows = [f.center, ...f.mis];
    if (own) rows.reverse();
    const guide = S.tutorial && !own && !S.setup && !S.match.investigationUsed
      ? '<p class="lesson-note">从下往上调查。每层误导只需匹配一种素质，中心必须全部匹配。看好目标后，回到牌桌点手牌，选「调查」。</p>'
      : '';
    return (
      header((own ? '我的' : playerName(p.id) + '的') + '现场' + 'ⅠⅡⅢ'[f.index]) +
      body(
        guide + rows
          .map((card) => {
            const show = own || card.up || card.known,
              role = f.center === card ? '中心' : '误导';
            return `<div class="wf-chain-row" data-role="${role}">
     <figure class="wf-scene-thumbnail">${show ? `<button type="button" class="wf-scene-face" data-act="field-card" data-key="${card.key}" aria-label="查看${esc(c(card.id).name)}的效果">${face(card.id, '现场', false, card.blood)}</button>` : backThumb(S.match.players[card.owner].back, 'wf-chain-back')}
       <figcaption>${role}</figcaption></figure>
     <div class="wf-chain-info"><strong>${show ? esc(c(card.id).name) : '暗牌'}</strong>
     ${show ? qualities(card.id) + cardMeta(card, card.up ? '公开' : '', card.owner !== 0) : ''}</div>
     ${!own && !card.up && card.known ? '<span class="wf-revealed">曾被揭露</span>' : show ? B('查看', 'field-card', 'small', `data-key="${card.key}"`) : ''}</div>`;
          })
          .join(''),
      )
    );
  }
  function tabletopPhase() {
    if (targeting()) return 'target';
    if (S.spectating) return 'spectator';
    if (choosingSupport()) return 'support';
    if (S.page === 'effectmove') return 'rearrange';
    if (S.setup) return 'setup';
    if (S.inv) return 'investigation';
    return S.waiting ? 'waiting' : 'free';
  }
  function portrait(seat) {
    const phase = S.setup,
      ready = S.readySeats[seat],
      name = playerName(seat),
      acting = !phase && seat === S.turnSeat,
      request = seat === 0 && needsResponse();
    return `<span class="vr-portrait ${request ? 'needs-response' : ''}" aria-hidden="true">${skin ? playerAvatar(seat) : esc(name.slice(0, 1))}${phase ? `<span class="vr-ready ${ready ? 'done' : 'pending'}">${ready ? '✓' : ''}</span>` : acting ? '<span class="vr-acting-spinner"></span>' : request ? '<span class="vr-response-mark">!</span>' : ''}</span><span class="vr-seat-name">${esc(name)}${S.match.players[seat].dead ? ' · 淘汰' : ''}</span>`;
  }
  function tableTools() {
    return `<div class="vr-table-tools">${music.button()}${B('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-.7 3-2 .9-2.7-.8L3 9l2.1 2v2L3 15l1.6 2.9 2.7-.8 2 .9.7 3h4l.7-3 2-.9 2.7.8L21 15l-2.1-2v-2L21 9l-1.6-2.9-2.7.8-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></svg>', 'menu', 'quiet small', 'aria-label="设置" title="设置"')}</div>`;
  }
  function seatsHTML() {
    return `${B('<span class="vr-grave-face" aria-hidden="true">▤<small>' + S.grave.length + '</small></span><span>墓地</span>', 'go', 'vr-grave-button', 'data-page="grave" aria-label="墓地"')}${tableTools()}<div class="vr-seats" aria-label="对手">${Array.from(
      { length: S.match.players.length - 1 },
      (_, index) => {
        const seat = index + 1,
          acting = seat === S.turnSeat;
        return `<button type="button" class="vr-seat ${S.opponent === index ? 'viewing' : ''} ${acting ? 'acting' : ''}" data-act="opponent" data-index="${index}" aria-label="${esc(playerName(seat))}${S.setup ? (S.readySeats[seat] ? '，已完成出题' : '，出题中') : acting ? '，等待行动' : ''}" aria-pressed="${S.opponent === index}">${portrait(seat)}${seatStats(seat)}</button>`;
      },
    ).join('')}</div>`;
  }
  function seatStats(seat) {
    const p = S.match.players[seat];
    return `<span class="vr-seat-stats">${[
      ['剩余现场',p.fields.filter(f=>f.center).length],['手牌',p.hand.length],['牌库',p.deck.length]
    ].map(([name,n])=>`<span class="vr-seat-stat" data-stat="${name}" aria-label="${name} ${n}" title="${name} ${n}"><b>${n}</b></span>`).join('')}</span>`;
  }

  function tableauCard(
    card,
    { seat, index, order, center = false, known = false, publicCard = false, rearrange = false } = {},
  ) {
    const privateView = seat === 0,
      face = privateView || publicCard,
      definition = face || known ? c(card.id) : null;
    const caption = face ? definition.name : center ? '中心' : '误导';
    const selected = S.targetCardKey === card.key;
    return `<button type="button" class="vr-table-card ${face ? 'face' : 'back'} ${privateView && !publicCard ? 'private-ar' : ''} ${known && !face ? 'remembered' : ''} ${selected ? 'picked-card' : ''}" data-order="${order}" data-act="table-card" data-seat="${seat}" data-field="${index}" data-center="${center}" data-key="${face || known ? card.key : ''}" data-card-back="${S.match.players[card.owner].back || 'classic'}" ${rearrange && !center ? `data-drag-key="${card.key}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"` : ''} aria-label="${esc(playerName(seat))}，现场${index + 1}，${center ? '中心诡计' : '误导'}，${face || known ? esc(definition.name) : '暗牌'}"><span class="vr-card-caption">${esc(caption)}${known && !face ? '<span class="vr-known">已知</span>' : ''}</span>${face ? `<span class="vr-card-qualities">${definition.q.map((value) => `<span>${value}</span>`).join('')}</span>${hasForeign(card) ? `<span class="vr-card-owner">${esc(playerName(card.owner))}</span>` : ''}` : ''}${center ? '<span class="vr-center-mark">中心</span>' : ''}${face && skin ? skin.face(card.id, '现场' + (index + 1), false, card.blood) : ''}</button>`;
  }
  function columnHTML(field, index, seat, zone) {
    const mis = field.mis;
    const center = field.center;
    const cards = [center, ...mis],
      folded = mis.length > 4,
      shown = folded ? [center, mis.at(-1)] : cards;
    const validTarget = targeting() && legal(seat, index) >= 0;
    const chosen =
      targeting() &&
      S.target === index &&
      (S.action === 'investigate' ? seat === S.opponent + 1 : seat === 0);
    return `<article class="vr-column ${validTarget ? 'targetable' : ''} ${chosen ? 'selected-field' : ''} ${!field.center ? 'solved' : ''}" data-act="board-field" data-seat="${seat}" data-field="${index}" data-targetable="${validTarget}" data-ui="table.${zone}.field.${index}"><button type="button" class="vr-column-label" data-act="board-field" data-seat="${seat}" data-field="${index}" ${!field.center ? 'disabled' : ''}>现场${['Ⅰ', 'Ⅱ', 'Ⅲ'][index]}<small>${!field.center ? field.withdrawn ? '已撤回' : '已侦破' : mis.length ? ' ' + mis.length : ''}</small></button><div class="vr-stack-scroller"><div class="vr-stack-inner" data-card-count="${shown.length}">${!field.center ? '' : shown.map((card, order) => (folded && order === 1 ? `<button type="button" class="vr-fold" data-act="fold-scene" data-seat="${seat}" data-field="${index}">剩余 ${mis.length - 1} 张</button>` : '') + tableauCard(card, { seat, index, order, center: order === 0, known: card.known, publicCard: card.up })).join('')}</div></div></article>`;
  }
  function arenaHTML(zone) {
    const north = zone === 'north',
      seat = north ? S.opponent + 1 : 0;
    const fields = S.match.players[seat].fields;
    return `<div class="vr-zone-title">${seat === 0 ? `<span class="vr-self ${S.turnSeat===0&&!S.setup?'is-acting':''}">${portrait(0)}</span>` : `<strong>${esc(playerName(seat))}</strong>`}${S.tutorial && north && !S.setup ? '<b class="open-field">全部公开</b>' : ''}${north ? `<small>第${S.match.players[seat].position}席 · 手${S.match.players[seat].hand.length} · 库${S.match.players[seat].deck.length}</small>` : seat === 0 ? `<small>第${S.match.players[0].position}席 · 牌库 ${S.match.players[0].deck.length}</small>` : ''}<span class="vr-field-scroll-tip">滑动现场</span></div><div class="vr-columns">${fields.map((field, index) => columnHTML(field, index, seat, zone)).join('')}</div>`;
  }

  function handHTML() {
    const support = choosingSupport();
    return `<div class="vr-hand-heading"><strong>${S.spectating ? '我的手牌 ' + S.hand.length : support ? '佐证 ' + S.support.length : '手牌 ' + S.hand.length}</strong><span class="vr-hand-scroll-tip">左右滑动或滚轮翻阅</span></div><div class="vr-hand-scroll" aria-label="你的手牌">${S.hand
      .map(
        (card, index) =>
          `<button type="button" ${skin ? `data-fan="${Math.max(-4, Math.min(4, index * 2 - S.hand.length + 1))}"` : ''} class="vr-hand-card ${S.match.request.kind === 'refill' && index >= 5 - S.match.refillCount ? 'new-draw' : ''} ${S.selected?.key === card.key && targeting() ? 'source-selected' : ''} ${S.support.includes(card.key) ? 'support-selected' : ''}" data-act="hand-card" data-key="${card.key}" data-hand-key="${card.key}" aria-pressed="${support ? S.support.includes(card.key) : S.selected?.key === card.key && targeting()}" aria-label="${esc(c(card.id).name)}${card.blood ? '，血染' : ''}${support ? '，选择佐证' : ''}" aria-keyshortcuts="Shift+Enter"><strong>${esc(c(card.id).name)}</strong><span class="vr-hand-qualities">${c(
            card.id,
          )
            .q.map((value) => `<span>${value}</span>`)
            .join(
              '',
            )}</span><span class="vr-hand-status">${hasForeign(card) ? esc(playerName(card.owner)) : ''}</span>${S.support.includes(card.key) ? '<span class="vr-support-tick">✓</span>' : ''}${face(card.id, '手牌', false, card.blood)}</button>`,
      )
      .join('')}</div>`;
  }
  function projection(card, extra = '') {
    return `<span class="ar-mini-card ${extra}" data-project-key="${card.key || ''}"><span class="ar-card-info"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>${face(card.id, '投影', false, card.blood)}</span>`;
  }
  function projectionButton(card, label = '', extra = '') {
    return `<button type="button" class="ar-card-detail ${extra}" data-act="projection-detail" data-id="${card.id}" data-blood="${Boolean(card.blood)}" data-owner="${card.owner ?? 0}" aria-label="查看${esc(c(card.id).name)}的效果">${label || card.blood ? `<small class="ar-card-meta"><span>${esc(label)}</span>${flag(card)}</small>` : ''}${projection(card)}</button>`;
  }
  function aidPlacement() {
    if (targeting()) return S.action === 'investigate' ? 'lower' : 'upper';
    if (S.page === 'effectmove' || needsResponse()) return 'upper';
    if (choosingSupport()) return 'expanded';
    if (S.inv) return S.inv.field.index === 2 ? 'left' : 'right';
    return 'center';
  }

  function rearrangeHTML() {
    const selected = S.moveFields.flat().find((card) => card.key === S.moveSelected);
    const moveCardHTML = (card) =>
      `<button type="button" class="vr-move-card ${S.moveSelected === card.key ? 'selected' : ''}" data-act="move-select" data-key="${card.key}" data-drag-key="${card.key}" aria-pressed="${S.moveSelected === card.key}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"><span class="vr-move-info"><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>${face(card.id, '重排误导', false, card.blood)}</button>`;
    const drawer =
      S.moveListField == null
        ? ''
        : `<div class="ar-move-list" role="dialog" aria-label="现场中的全部误导"><div class="ar-heading"><strong>现场${'ⅠⅡⅢ'[S.match.request.groups[S.moveListField].index]} · 误导</strong>${B('×', 'close-move-list', 'quiet small', 'aria-label="关闭选牌"')}</div><div class="ar-move-list-content">${[
            ...S.moveFields[S.moveListField],
          ]
            .reverse()
            .map((card) => B(`<span><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}</span>`, 'move-select', 'small', `data-key="${card.key}"`))
            .join('')}</div></div>`;
    return `<section class="ar-panel ar-rearrange" aria-label="重新分配误导"><div class="ar-heading"><div><strong>重新分配误导</strong><small>${esc(gameText(S.match.request.text).split(' · ')[0])}</small></div></div><div class="vr-rearrange-grid">${S.moveFields
      .map((cards, index) => {
        const shown = cards.length > 4 ? [cards[0], cards.at(-1)] : cards;
        return `<section class="wf-drop-column" data-drop-field="${index}"><strong>现场${'ⅠⅡⅢ'[S.match.request.groups[index].index]}</strong><div class="vr-move-stack">${shown.map((card, i) => (cards.length > 4 && i === 1 ? B('剩余 ' + (cards.length - 2) + ' 张', 'move-list', 'vr-fold small', `data-field="${index}"`) : '') + moveCardHTML(card)).join('')}<div class="vr-fixed-center"><small>中心</small><span>${esc(c(S.match.request.groups[index].center.id).name)}</span></div></div></section>`;
      })
      .join(
        '',
      )}</div><div class="vr-move-controls">${selected ? `<strong>${esc(c(selected.id).name)}</strong><div><span>移至</span>${S.moveFields.map((_, index) => B('现场' + 'ⅠⅡⅢ'[S.match.request.groups[index].index], 'move-to', 'small', `data-field="${index}"`)).join('')}</div><div>${B('↑', 'move-up', 'small', 'aria-label="向最外侧移动"')}${B('↓', 'move-down', 'small', 'aria-label="向中心移动"')}</div>` : '<small>拖拽以重新分配误导</small>'}</div><div class="ar-buttons">${B('重置', 'cancel-rearrange')}${B('确认分配', 'confirm-effect', 'main')}</div>${drawer}</section>`;
  }

  function targetEffect() {
    const card = c(S.selected.id);

    if (S.action === 'place') return '';
    if (S.match.investigationUsed) return '本回合已发起过调查，可以布置或结束回合。';
    if (
      !S.match.request.options.some(
        (o) => o.action === 'investigate' && o.key === S.selected.key && o.seat === S.opponent + 1,
      )
    )
      return '暂无合法目标，请切换对手或取消。';
    return `误导含有${alternatives(card.q)}即可识破。`;
  }
  function targetCue() {
    const card = c(S.selected.id),
      blood = S.selected.blood;
    const kind = S.action === 'place' ? '布置' : '调查';
    const text = blood ? card.blood : card.normal;
    const defense = /^(未被识破时|被识破后)/.test(text);
    const effect = text.replaceAll('<br>', ' ');
    const showRule = card.id !== 4 && (S.action === 'place') === defense;
    const description = targetEffect();
    return `<div class="ar-target-cue">
  <div class="ar-target-label">
   <strong>${kind}</strong><span>${esc(card.name)}</span>${cardMeta(S.selected,'',hasForeign(S.selected))}
   ${description ? `<p class="ar-action-text" data-ui="target.${S.action}.${card.id}">${esc(description)}</p>` : ''}
   ${showRule ? `<small class="ar-action-rule">${esc(effect)}</small>` : ''}
   ${S.action === 'place' && !defense ? '<small class="ar-action-rule">该牌没有误导效果</small>' : ''}
   ${blood && S.action === 'investigate' ? `<small class="ar-risk">若进入墓地，${esc(playerName(S.selected.owner))}将淘汰。</small>` : ''}
  </div>
  ${S.target !== null ? B('确认', 'submit-target', 'ar-confirm', 'aria-label="确认目标" title="确认目标"') : ''}
 </div>`;
  }

  function lessonIntro(id) {
    const {letter,points} = MYSTERY_TUTORIAL_INTRO;
    const step=Duel.Tutorial.stage(S.match,id);
    const introHeader = () => header('单人教程',String(step.number).padStart(2,'0')+' / 06 · '+step.label,false,
      id==='lessonletter' ? L('home','退出教程','quiet small') : '');
    if (id === 'lessonletter') return introHeader() +
      body(`<article class="lesson-letter" aria-label="桌上的笔记">
        <div class="lesson-letter-head"><span>推理小说家的对决</span><b aria-hidden="true">亲启</b></div>
        <h1 data-ui="lesson.letter.title">${esc(letter.title)}</h1>
        ${letter.greeting ? `<p class="lesson-salutation" data-ui="lesson.letter.greeting">${esc(letter.greeting)}</p>` : ''}
        ${letter.paragraphs.map((text,i)=>text ? `<p data-ui="lesson.letter.paragraph.${i}">${esc(text)}</p>` : '').join('')}
        ${letter.signature ? `<p class="lesson-signature" data-ui="lesson.letter.signature">${esc(letter.signature)}</p>` : ''}
      </article>`) + footer(B('我不好奇 →','lesson-next','main'));
    if (id === 'lessontour') {
      return `<section class="lesson-tour-stage" aria-label="界面说明">
        <div class="lesson-tour-board" inert aria-hidden="true">${boardView()}</div>
        <div class="lesson-tour-shade" aria-hidden="true"></div>
        <svg class="lesson-tour-lines" aria-hidden="true">${points.map(p=>`<path data-point-line="${p.id}"/>`).join('')}</svg>
        ${points.map(point=>`<span class="lesson-tour-marker" data-point-marker="${point.id}" aria-hidden="true"></span><section class="lesson-callout" aria-label="${esc(point.title)}说明" data-point="${point.id}"><h2 data-ui="lesson.tour.${point.id}.title">${esc(point.title)}</h2><div class="lesson-callout-copy"><p data-ui="lesson.tour.${point.id}.text">${esc(point.text)}</p></div></section>`).join('')}
        <footer class="lesson-tour-turn"><div class="vr-turn-status"><strong>单人教程</strong><small>03 / 06 · 界面说明</small></div><div class="vr-turn-actions">${B('下一步 →','lesson-next','main small')}</div></footer>
      </section>`;
    }
    return introHeader() + body(`<div class="lesson-flow" aria-label="对局流程图">
      <ol class="lesson-flow-path">
        <li><b>01</b><div><h3 data-ui="lesson.flow.deal.title">开局</h3><p data-ui="lesson.flow.deal.text">从牌堆顶随机放置 3 张中心诡计，并抽取初始手牌。</p></div></li>
        <li><b>02</b><div><h3 data-ui="lesson.flow.setup.title">出题</h3><p data-ui="lesson.flow.setup.text">为自己的中心布置误导，然后补充至5张。</p></div></li>
        <li class="lesson-turn-cycle"><b>03</b><div><h3 data-ui="lesson.flow.turn.title">轮流行动</h3>
          <ol class="lesson-turn-path"><li data-ui="lesson.flow.draw">回合开始时，将手牌补至 5 张</li><li data-ui="lesson.flow.actions">为自己的现场布置任意的误导，进行最多 1 次调查</li><li data-ui="lesson.flow.end">回合结束。如果牌库为空，你会毕业。</li></ol>
          <p class="lesson-cycle-note" data-ui="lesson.flow.cycle">↳ 下一位玩家开始回合，循环至只剩一人。</p></div></li>
      </ol>
      <section class="lesson-win"><h3 data-ui="lesson.flow.win.title">最后一位存活玩家获胜</h3><p data-ui="lesson.flow.win.text">以下任一情况都会淘汰：</p><ul><li data-ui="lesson.flow.loss.fields">玩家的所有中心诡计都被侦破</li><li data-ui="lesson.flow.loss.blood">玩家携带入局的血染牌进入墓地</li><li data-ui="lesson.flow.loss.deck">玩家的回合结束时，牌库为空</li></ul></section>
      </div>`) + footer(B('← 桌上的笔记','intro-page','','data-page="lessonletter"') + B('下一步 →','lesson-next','main'));
  }
  function positionLessonTour() {
    const stage = phone.querySelector('.lesson-tour-stage');
    if (!stage) return;
    const a = stage.getBoundingClientRect();
    const scale = stage.clientWidth / a.width;
    const rect = selector => {
      const r=stage.querySelector('.lesson-tour-board '+selector).getBoundingClientRect();
      return {x:(r.left-a.left)*scale,y:(r.top-a.top)*scale,w:r.width*scale,h:r.height*scale};
    };
    const north=rect('.vr-arena.north'),south=rect('.vr-arena.south'),hand=rect('.vr-hand-dock'),turn=rect('.vr-turn-bar');
    const positions={players:{right:true,y:8},grave:{y:76},opponent:{right:true,y:north.y+north.h*.4},deck:{right:true,y:south.y-65},own:{y:south.y-24},hand:{right:true,y:hand.y-26},turn:{y:turn.y-62}};
    for (const point of MYSTERY_TUTORIAL_INTRO.points) {
      const target=rect(point.selector),box=stage.querySelector(`[data-point="${point.id}"]`),placement=positions[point.id];
      const x=placement.right ? stage.clientWidth-box.offsetWidth-12 : 12;
      const y=Math.max(6,Math.min(turn.y-box.offsetHeight-6,placement.y));
      Object.assign(box.style,{left:x+'px',top:y+'px'});
      const marker=stage.querySelector(`[data-point-marker="${point.id}"]`);
      const sx=target.x+target.w*(point.id==='players' ? .48 : point.id==='turn' ? .3 : .5),sy=target.y+target.h*.5;
      Object.assign(marker.style,{left:sx+'px',top:sy+'px'});
      const ex=Math.max(x,Math.min(x+box.offsetWidth,sx));
      const ey=sy<y ? y : sy>y+box.offsetHeight ? y+box.offsetHeight : y+box.offsetHeight/2;
      stage.querySelector(`[data-point-line="${point.id}"]`).setAttribute('d',`M${sx} ${sy} L${sx} ${(sy+ey)/2} L${ex} ${(sy+ey)/2} L${ex} ${ey}`);
    }
  }
  window.addEventListener('duel:render',()=>requestAnimationFrame(positionLessonTour));
  new ResizeObserver(()=>requestAnimationFrame(positionLessonTour)).observe(phone);
  phone.addEventListener('input',event=>{
    if (event.target.closest('.lesson-callout')) requestAnimationFrame(positionLessonTour);
  });

  function lessonGuide() {
    const g = S.match;
    let label, text, action = '';
    if (g.request.kind === 'setup') {
      label = g.placed ? '守住你的中心' : '开局与出题';
      text = g.placed
        ? '后放的误导会先被对手调查。失去一个现场时，破解你的现场的玩家会从你的牌库顶抽三张牌。失去全部现场时，你就会出局。' +
          (S.hand.length ? '你可以继续布置，或点「完成出题」保留手牌。' : '手牌已用完，点「完成出题」补牌。')
        : '游戏开始时你需要设计你的现场。下方三处现场各有一张随机的中心诡计。点一张手牌，选「布置」，为中心加一层误导。也可以把手牌拖上去。出题结束后，你会补到五张牌。';
    } else if (g.request.kind === 'refill') {
      label = '补牌完成';
      text = `你保留了 ${5 - g.refillCount} 张，补了 ${g.refillCount} 张。接下来玩家会轮流行动。每回合开始时补至 5 张。你可以多次布置现场，且最多进行一次调查。`;
    } else if (g.investigationUsed) {
      label = '调查次数已用完';
      text = g.feedback();
      action = B('重试', 'retry-final', 'small');
    } else if (g.missingKeyCard) {
      label = '关键牌已用作误导';
      text = '布置过的牌不能再用来调查或佐证。重试这一回合，先观察对方的现场，再决定怎么用手牌。';
      action = B('重试', 'retry-final', 'small');
    } else {
      label = '最后一回合';
      text = '你的回合结束时，如果你的牌库中没有牌，你会输掉比赛。这代表你的灵感耗竭了。现场被全部破解，或携带的血染牌进入墓地也会导致淘汰。尝试在本回合获胜。';
      action = L('hints', '提示', 'small');
    }
    const step = Duel.Tutorial.stage(g,S.page);
    return `<section class="lesson-guide" aria-live="polite">
      <div><h3><span>${String(step.number).padStart(2,'0')} / 06</span>${step.label}${step.id==='finish' ? ' · '+label : ''}</h3><p>${esc(text)}</p></div>${action}</section>`;
  }
  function lessonHints() {
    const clues = [
      ['先选现场', '让对手失去全部现场，或让对手携带入局的血染牌进入墓地，都能让对手出局。你只有一次调查机会。'],
      ['再选调查牌', '现场Ⅱ的两层误导要从外向内处理。调查牌需要和每层误导至少有一种共同素质。'],
      ['最后选择佐证', '用「尸体身份伪装」调查现场Ⅱ，连续两次选择「继续调查」。中心还缺心理和语用，用「假密室」和「虚构或隐去人物」佐证。血染牌用来佐证也很安全。'],
    ];
    return header('破局提示', `${S.hintLevel + 1} / 3`) +
      body(clues.slice(0, S.hintLevel + 1).map(([heading, text]) =>
        `<section><h3>${heading}</h3><p>${text}</p></section>`).join('')) +
      footer(B('回到牌桌', 'back', 'main') +
        (S.hintLevel < 2 ? B(S.hintLevel === 0 ? '下一条提示' : '查看解法', 'next-hint') : ''));
  }
  function lessonResult() {
    const g = S.match, won = g.winner.id === 0;
    const reason = won ? '对手的血染中心进入墓地' : g.players[0].dead;
    return header('单人教程', '06 / 06 · 结束', false) +
      body(`<div class="wf-hero">${playerAvatar(g.winner.id)}<h1>${won ? '教程通关！' : '挑战失败'}</h1></div>
        <section class="lesson-recap"><h3>${esc(reason)}</h3>
        <p>${esc(g.feedback())}</p>
        <p>失去全部中心、自己带来的血染牌进入墓地，或自己的回合结束时牌库为空，都会出局。最后一人立即获胜。</p></section>`) +
      footer(L('home', '首页') + B('重试最后一回合', 'retry-final', won ? '' : 'main') +
        (won ? B('开始单人对战', 'practice', 'main') : ''));
  }

  function aidHTML() {
    if (S.page === 'effectmove') return rearrangeHTML();
    if (targeting()) return targetCue();
    if(S.match.request.kind==='redeploy')return S.waiting?'':`<section class="ar-panel ar-redeploy-notice" role="status"><strong>重新布置误导</strong><p>可使用原手牌和刚收回的误导，任意布置到自己的现场；也可以零张结束。完成后，继续原玩家的回合。</p></section>`;
    if (!S.inv) return S.tutorial ? lessonGuide() : '';
    if (needsResponse())
      return `<section class="ar-panel ar-response" role="alert"><strong>需要你行动</strong>${B('选择效果', 'respond-now', 'main small')}</section>`;
    if (S.waiting) return '';
    if (S.arCollapsed)
      return `<div class="ar-collapsed">${B(`<span class="ar-pending-dot" aria-hidden="true"></span><strong>${choosingSupport() ? '佐证' : '调查'}待完成</strong><span aria-hidden="true">›</span>`, 'expand-ar', 'quiet small', `aria-label="展开未完成的${choosingSupport() ? '佐证' : '调查'}"`)}</div>`;

    if (choosingSupport()) {
      const field = S.inv.field,
        needed = c(field.center.id).q;
      const provided = [
        ...S.inv.q,
        ...S.hand.filter((card) => S.support.includes(card.key)).flatMap((card) => c(card.id).q),
      ];
      const missing = needed.filter((q) => !provided.includes(q));
      return `<section class="ar-panel ar-support" aria-label="佐证辅助窗"><div class="ar-heading"><strong>${esc(c(field.center.id).name)}</strong>${B('—', 'collapse-ar', 'quiet small', 'aria-label="收起辅助窗"')}</div>${S.match.request.supportBlocked ? '<p class="gx-support-block" role="status">受「假密室」限制，本次不能使用佐证，只检验调查牌本身的素质。</p>' : ''}${S.tutorial ? '<p class="lesson-note">破解中心诡计需要你展示全部需求的素质。点击手牌向对手进行展示，以证明你拥有破解中心诡计的全部素质。</p>' : ''}<div class="ar-support-target">${projectionButton(field.center, '中心')}<div class="ar-coverage">${needed.map((value) => (skin ? skin.quality(value, provided.includes(value) ? 'covered' : 'missing') : `<span class="${provided.includes(value) ? 'covered' : 'missing'}">${provided.includes(value) ? '✓' : '缺'} ${value}</span>`)).join('')}</div></div><div class="ar-projection-row" aria-label="已选佐证" role="group" data-support-locked="${Boolean(S.match.request.supportBlocked)}" aria-disabled="${Boolean(S.match.request.supportBlocked)}">${
        S.support
          .map((key) => {
            const card = S.hand.find((card) => card.key === key);
            return `<button type="button" class="ar-support-projection" data-act="support-toggle" data-key="${key}" aria-label="取消${c(card.id).name}的佐证">${projection(card)}</button>`;
          })
          .join('') || (S.match.request.supportBlocked ? '<span class="ar-empty-slot gx-support-lock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3"/></svg><strong>佐证区域已封锁</strong><small>不能加入佐证，仍可检验调查牌</small></span>' : '<span class="ar-empty-slot">请从手牌中选择佐证</span>')
      }</div><div class="ar-buttons">${B(S.match.request.supportBlocked ? '仅以调查牌检验' : missing.length ? '素质不足，确认检验' : '提交检验', 'submit-support', 'main')}</div></section>`;
    }

    const current = S.inv.target,
      shared = S.inv.shared || [];
    return `<section class="ar-panel ar-investigation" aria-label="调查辅助窗"><div class="ar-heading"><strong>已识破${skin ? '' : shared.length ? ' · ' + shared.join('、') : ''}</strong>${B('—', 'collapse-ar', 'quiet small', 'aria-label="收起辅助窗"')}</div>${S.tutorial ? '<p class="lesson-note">' + (S.inv.field.mis.length ? '有一种共同素质就能识破误导。继续用这张调查牌检查下一层。' : '误导已清除。') + '</p>' : ''}<div class="ar-paired-cards">${projectionButton(current, playerName(current.owner), 'opponent-projection')}<span class="ar-link-mark" aria-label="共同素质">↑${skin ? shared.map((v) => skin.quality(v)).join('') : ''}</span><span data-source-projection>${projectionButton(S.inv.attack, '你的调查牌', 'own-projection')}</span></div><div class="ar-buttons">${B('主动中断', 'interrupt')}${B('继续调查', 'continue-investigation', 'main')}</div></section>`;

    return '';
  }
  function turnHTML() {
    const g = S.match,
      req = g.request,
      respond = needsResponse();
    const label = S.spectating
      ? '观战中'
      : respond
        ? '需要你行动'
        : req.kind==='redeploy'
          ? S.waiting ? playerName(req.seat)+'重新布置' : '重新布置误导'
        : S.setup
          ? req.kind === 'refill' ? '补牌完成' : '出题'
          : S.waiting
            ? g.turn.id===0 ? '你的回合' : playerName(g.turn.id) + '的回合'
            : '你的回合';
    let action = '';
    if (S.spectating) action = B('退出观战', 'exit-spectator', 'small');
    else if (targeting()) action = B('取消选择', 'cancel-target', 'small');
    else if (respond) action = B('立即响应', 'respond-now', 'main small');
    else if (req.kind === 'refill') action = B('跳到最后一回合', 'to-final', 'main small');
    else if (req.kind === 'redeploy' && !S.waiting) action = B('完成重新布置', 'finish-redeploy', 'main small');
    else if (S.setup) action = B('完成出题', 'finish-setup', 'main small', S.tutorial && !g.placed ? 'disabled' : '');
    else if (req.kind === 'play' && !S.waiting) action = B('结束回合', 'end-turn', 'small');
    else
      action =
        '<span class="vr-phase-state">' +
        (S.waiting ? '等待行动' : choosingSupport() ? '检验中心' : '调查中') +
        '</span>';
    return `<div class="vr-turn-status ${respond ? 'needs-response' : ''}"><strong>${esc(label)}</strong>
 <small id="clock"></small></div><div class="vr-turn-actions">${B('日志','go','quiet small vr-log-trigger','data-page="actionlog" aria-label="行动日志"')}${action}</div>`;
  }
  function boardView() {
    return `<div class="vr-tabletop ${S.tutorial ? 'is-tutorial' : ''} ${S.spectating ? 'is-spectating' : ''}" data-phase="${tabletopPhase()}" data-ui="table.root"><div class="vr-tabletop-seats" data-region="seats">${seatsHTML()}</div><section class="vr-arena north" data-region="north">${arenaHTML('north')}</section><div class="vr-aux-stage" data-region="aid" data-placement="${aidPlacement()}">${aidHTML()}</div><section class="vr-arena south" data-region="south">${arenaHTML('south')}</section><section class="vr-hand-dock ${choosingSupport() ? 'choosing-support' : ''}" data-region="hand">${handHTML()}</section><footer class="vr-turn-bar" data-region="turn">${turnHTML()}</footer><svg class="vr-target-arrow" aria-hidden="true"><defs><marker id="vr-arrow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="currentColor"></path></marker></defs><path class="vr-arrow-line" fill="none" marker-end="url(#vr-arrow-head)"></path></svg><div class="vr-toast-layer" data-region="toast">${S.toast ? `<div class="vr-result-bubble ${S.toast.kind || ''}" role="status" aria-live="polite"><strong>${esc(S.toast.title)}</strong>${S.toast.detail ? `<span>${esc(gameText(S.toast.detail))}</span>` : ''}</div>` : ''}</div></div>`;
  }
  function mountTabletop(html) {
    for (const overlay of phone.querySelectorAll(
      ':scope > .wf-floating,:scope > .wf-scrim,:scope > .wf-backdrop',
    ))
      overlay.remove();
    const livePage = phone.querySelector(':scope > .wf-page');
    if (livePage) {
      livePage.inert = false;
      livePage.removeAttribute('aria-hidden');
      livePage.classList.remove('wf-backdrop-live');
    }
    const temporary = document.createElement('div');
    temporary.innerHTML = html;
    const fresh = temporary.firstElementChild;
    let current = phone.querySelector(':scope > .wf-page > .vr-tabletop');
    if (!current) {
      phone.innerHTML = '<div class="wf-page"></div>';
      phone.firstElementChild.append(fresh);
      current = fresh;
      const freshHand = current.querySelector('.vr-hand-scroll');
      if (freshHand) freshHand.scrollLeft = S.handScroll || 0;
      S.regionHTML = {};
      for (const region of current.querySelectorAll('[data-region]'))
        S.regionHTML[region.dataset.region] = region.innerHTML;
    } else {
      current.className = fresh.className;
      current.dataset.phase = fresh.dataset.phase;
      for (const region of fresh.querySelectorAll('[data-region]')) {
        const existing = current.querySelector(`[data-region="${region.dataset.region}"]`);
        if (
          S.regionHTML[region.dataset.region] !== region.innerHTML ||
          existing.dataset.placement !== region.dataset.placement
        ) {
          const scroll = existing.querySelector('.vr-hand-scroll');
          const left = scroll?.scrollLeft || 0;
          existing.className = region.className;
          for (const [key, value] of Object.entries(region.dataset)) existing.dataset[key] = value;
          existing.innerHTML = region.innerHTML;
          if (existing.querySelector('.vr-hand-scroll'))
            existing.querySelector('.vr-hand-scroll').scrollLeft = left;
          S.regionHTML[region.dataset.region] = region.innerHTML;
        }
      }
    }
    if (!targeting()) current.querySelector('.vr-target-arrow')?.classList.remove('visible');
    requestAnimationFrame(drawTargetArrow);
    window.dispatchEvent(new CustomEvent('duel:render', { detail: { screen: S.page } }));
  }
  function drawTargetArrow() {
    const table = phone.querySelector(':scope > .wf-page > .vr-tabletop');
    if (!table) return;
    const svg = table.querySelector('.vr-target-arrow'),
      path = svg.querySelector('.vr-arrow-line');
    if (!targeting()) {
      svg.classList.remove('visible');
      return;
    }
    const source =
      table.querySelector(`[data-hand-key="${S.selected?.key}"]`) ||
      table.querySelector('[data-source-projection]') ||
      table.querySelector('.vr-hand-dock');
    const bounds = table.getBoundingClientRect(),
      from = source.getBoundingClientRect();
    const seat = S.action === 'investigate' ? S.opponent + 1 : 0;
    let destination =
      S.target !== null
        ? table.querySelector(`.vr-column[data-seat="${seat}"][data-field="${S.target}"]`)
        : null;
    if (S.targetCardKey)
      destination = table.querySelector(`.vr-table-card[data-key="${S.targetCardKey}"]`) || destination;
    const to = destination?.getBoundingClientRect();
    const x1 = from.left + from.width / 2 - bounds.left,
      y1 = (S.action === 'trick' ? from.bottom : from.top) - bounds.top;
    const fallback = table
      .querySelector(S.action === 'investigate' ? '.vr-arena.north' : '.vr-arena.south')
      .getBoundingClientRect();
    const x2 = to
      ? to.left + to.width / 2 - bounds.left
      : (S.arrowPointer?.x ?? fallback.left + fallback.width / 2 - bounds.left);
    const y2 = to
      ? to.top + to.height / 2 - bounds.top
      : (S.arrowPointer?.y ?? fallback.top + fallback.height / 2 - bounds.top);
    const curve = S.action === 'trick' ? -1 : 1;
    svg.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    path.setAttribute('d', `M ${x1} ${y1} C ${x1} ${y1 - 70 * curve}, ${x2} ${y2 + 45 * curve}, ${x2} ${y2}`);
    svg.classList.add('visible');
  }

  function responseView() {
    const req = S.match.request,
      selected = S.choices,
      order = req.kind === 'order';
    const info = S.inv ? [S.inv.attack, S.inv.target].filter(Boolean) : [];
    const choices = req.options
      .map((o, i) => {
        const n = selected.indexOf(i);
        return `<div class="wf-row choice">
     ${o.card ? B(face(o.card.id, '效果选牌', false, o.card.blood), 'choice-card', 'quiet small', `data-index="${i}" aria-label="查看${esc(o.label)}"`) : ''}
     ${B(
       `<b>${n < 0 ? '' : n + 1}</b><span>${esc(gameText(o.card ? o.label.replaceAll('血染·','') : o.label))}${o.card ? qualities(o.card.id) + cardMeta(o.card,'',hasForeign(o.card)) : ''}</span>`,
       'pick',
       'pick-option',
       `data-index="${i}" aria-pressed="${n >= 0}"`,
     )}
   </div>`;
      })
      .join('');
    const count = req.min === req.max ? '选' + req.max + '项' : '可选 ' + req.min + '～' + req.max + ' 项';
    return (
      header(order ? '效果顺序' : '需要你行动', req.kind === 'confirm' ? '' : count, true) +
      body(
        (req.rescue?.fatal ? `<aside class="gx-rescue-warning" role="alert"><strong>你的血染牌即将进入墓地！</strong><p>${req.rescue.target ? '「'+esc(c(req.rescue.target.id).name)+'」是你携带入局的血染牌。' : '这张血染牌属于你。'}若未救回，你将立即淘汰。选择「假死与假活」并确认，才能尝试救回；直接跳过不会发动效果。</p></aside>` : '') + '<div class="response-info">' +
          info.map((card) => projectionButton(card)).join('') +
          '<strong>' +
          esc(gameText(req.text)) +
          '</strong></div>' +
          (req.kind === 'confirm' ? '' : choices),
      ) +
      footer(
        req.kind === 'confirm'
          ? B('跳过', 'skip') + B('发动', 'accept', 'main')
          : (order ? B('默认顺序', 'default-order') : '') +
              B(
                !selected.length && !req.min ? '跳过' : order ? '确认顺序' : '确认选择',
                'confirm-effect',
                'main',
                selected.length < req.min || selected.length > req.max ? 'disabled' : '',
              ),
      )
    );
  }
  const {roomPreparation,deckPreview,room,joinRoom} = MysteryRoomViews({S,header,body,footer,B,L,backThumb,availableBack,face,c,esc,qualities,cardMeta,playerAvatar,playerName,error});
  function result() {
    const g = S.match,
      winner = g.winner;
    return (
      header('对局结果', g.round ? '第' + g.round + '轮' : '出题阶段', false) +
      body(
        `<div class="wf-hero">${playerAvatar(winner.id)}<h1>${winner.id === 0 ? '你赢了！' : esc(playerName(winner.id)) + ' 获胜'}</h1></div>
   <div><h3>本局玩家</h3>${[winner, ...g.order.filter((p) => p.dead)]
     .map(
       (p) =>
         `<div class="wf-list-row">${playerAvatar(p.id)}<strong>${esc(playerName(p.id))}</strong><span>${esc(identity.lossText(p.dead || '胜利'))}</span></div>`,
     )
     .join('')}</div>`,
      ) +
      footer(L('home', '首页') + L('actionlog','行动日志') + B('再来一局', 'again', 'main'))
    );
  }
  function settingsView() {
    const prefs = DuelPreferences.value;
    S.ruleTip ||= DuelRuleHints.next();
    return `<section class="gx-settings-section"><h3>字体与卡牌大小</h3><div class="gx-settings-options" role="group" aria-label="字体与卡牌大小">${Object.entries(DuelPreferences.sizes).map(([value,size])=>B(size.label,'set-font-size','small',`data-value="${value}" aria-pressed="${prefs.fontSize===value}"`)).join('')}</div><small>文字和卡牌一起放大，空间不足时在手牌、现场区域内滑动。</small></section><section class="gx-settings-section"><h3>配色模式</h3><div class="gx-settings-options" role="group" aria-label="配色模式">${Object.entries(DuelPreferences.colors).map(([value,label])=>B(label,'set-color-mode','small',`data-value="${value}" aria-pressed="${prefs.colorMode===value}"`)).join('')}</div></section><div class="gx-settings-preview">${face(1,'设置预览')}<div><strong>阅读与卡牌预览</strong><p data-rule-tip-id="${S.ruleTip.id}" aria-live="polite">${esc(S.ruleTip.text)}</p></div></div>`;
  }
  function view(id) {
    if (['lessonletter','lessontour','lessonflow'].includes(id)) return lessonIntro(id);
    if (id === 'welcome' || id === 'profile')
      return (
        header(id === 'welcome' ? '签到' : '修改笔名', '', id !== 'welcome') +
        body(
          `${id === 'welcome' ? '<h1>登记你的笔名</h1>' : ''}<div><label class="wf-label" for="wf-name">笔名</label><input id="wf-name" class="wf-field" maxlength="12" value="${S.profileName != null ? esc(S.profileName) : S.name === '未署名' ? '' : esc(S.name)}" placeholder="笔名">${B('<span>假面模式</span><span class="wf-switch-track" aria-hidden="true"><span></span></span>','toggle-streamer','wf-streamer-control',`aria-pressed="${S.streamerMode}" aria-label="假面模式，以头像角色名显示其他玩家" aria-describedby="wf-streamer-hint"`)}<small id="wf-streamer-hint" class="wf-streamer-spacer">${S.streamerMode ? '正以头像角色名显示其他玩家' : ''}</small></div>${error()}<div><h3>头像</h3><div class="wf-grid wf-grid-spaced">${['纯白聒噪', '波西', '金袭', '米小洛', '盖蕊', '闻人行'].map((name, index) => B((skin?.avatar(index) || '') + esc(name), 'avatar', 'small', `data-index="${index}" aria-pressed="${S.avatar === index}"`)).join('')}</div></div>${id === 'welcome' ? '<small>笔名会保存在本地，请注意备份。</small>' : ''}`,
        ) +
        footer(B(id === 'welcome' ? '进入游戏' : '保存', 'save-profile', 'main'))
      );
    if (id === 'home')
      return (
        header(
          '推理小说家的对决',
          '',
          false,
          `<div class="gx-home-tools">${music.display('home')}${music.button()}${B(settingsIcon(),'menu','quiet small gx-home-settings','aria-label="设置" title="设置"')}${B(playerAvatar(0) + `<span class="gx-home-player-name">${esc(S.name)}</span>`, 'go', 'gx-home-profile quiet small', `data-page="profile" aria-label="玩家资料：${esc(S.name)}"`)}</div>`,
        ) +
        body(
          `<div class="wf-hero" data-ui="home.start">${skin ? `<img class="gx-logo" src="visual/assets/ui/wordmark-v01.svg" alt="推理小说家的对决"><div class="gx-fan" aria-hidden="true">${face(22, '首页')}${face(1, '首页')}</div>` : ''}<h1>开始一场对决</h1></div><div class="wf-stack" data-ui="home.play">${window.DuelOnline?.rememberedRoom() ? B('返回房间','resume-room','wide') : ''}${S.saved ? B('继续对局', 'resume', 'main wide') : ''}${B((skin?.icon('online') || '') + '创建房间', 'create-room', S.saved ? 'wide' : 'main wide')}${B(skin.icon('join') + '加入房间', 'join-room', 'wide')}</div><section class="wf-section" data-ui="home.material"><h3>我的素材</h3><div class="wf-stack wf-stack-spaced">${L('decks', '灵感构成', 'wide')}${L('library', '图鉴', 'wide')}${L('cardbacks', '牌背', 'wide')}${L('achievements', '成就', 'wide')}</div></section><div class="wf-row" data-ui="home.footer">${L('updates', MYSTERY_RELEASES[0][0], 'quiet small')}${L('messages', '赛果消息', 'quiet small')}</div>`,
        )
      );
    if (id === 'cardbacks')
      return (
        header('牌背', CARD_BACKS.filter(unlocked).length + ' / ' + CARD_BACKS.length) +
        body(
          `<div class="wf-owned-backs">${CARD_BACKS.map((back) => `<article data-unlocked="${unlocked(back)}"><div class="wf-back-preview">${backThumb(back.id, 'large')}${unlocked(back) ? '' : lockIcon()}</div><strong>${esc(back.name)}</strong>${unlocked(back) ? '' : `<small>${esc(back.achievement)}</small>`}</article>`).join('')}</div>`,
        ) +
        footer(L('achievements', '查看成就'))
      );

    if (id === 'achievements') {
      const goals = CARD_BACKS.filter((back) => back.achievement);
      return (
        header('成就', goals.filter(unlocked).length + ' / ' + goals.length) +
        body(
          goals
            .map(
              (back) =>
                `<article class="wf-achievement" data-ui="achievement.${back.id}" data-unlocked="${unlocked(back)}"><div><small>${unlocked(back) ? (skin?.icon('achievements') || '') + '已完成' : lockIcon() + '未完成'}</small><h3>${esc(back.achievement)}</h3><p>${unlocked(back) ? '已获得' : '奖励'} · ${esc(back.name)}牌背</p></div>${backThumb(back.id)}</article>`,
            )
            .join(''),
        ) +
        footer(L('cardbacks', '查看牌背'))
      );
    }
    if (id === 'decks')
      return (
        header('我的灵感') +
        body(
          `${S.decks.map((deck, index) => `<div class="wf-list-row wf-deck-row">${backThumb(availableBack(deck.cardBack).id)}<div class="wf-deck-info"><strong>${esc(deck.name)}</strong><small>${deck.cards.length}张</small></div>${B('编辑', 'edit-deck', 'small', `data-index="${index}"`)}${B('导出', 'export-deck', 'quiet small', `data-index="${index}"`)}${B(trashIcon(), 'delete-deck', 'quiet small', `data-index="${index}" aria-label="删除卡组${esc(deck.name)}"`)}</div>`).join('') || '<p class="wf-empty">暂无卡组</p>'}`,
        ) + footer(`<div class="wf-stack wf-deck-tools">${B('新建卡组', 'new-deck', 'wide')}${L('import', '导入卡组', 'wide')}</div>`)
      );
    if (id === 'editor' || id === 'library') return libraryView();
    if (id === 'card') return detailView();
    if (id === 'import' || id === 'export') {
      const exp = id === 'export';
      if (exp && !S.decks.length)
        return (
          header('导出卡组') + body('<p>暂无可导出的卡组</p>') + footer(B('新建卡组', 'new-deck', 'main'))
        );
      return (
        header(exp ? '导出卡组' : '导入卡组') +
        body(
          `<textarea id="wf-share" class="wf-field" aria-label="卡组文本" ${exp ? 'readonly' : ''} placeholder="粘贴卡组文本">${exp ? esc(D.encode({ name: S.deckName, cards: S.draft }, C)) : ''}</textarea>${error()}`,
        ) +
        footer(
          exp
            ? B(S.copied ? '已复制' : '复制', 'copy-deck', 'main')
            : B('取消', 'back') + B('导入', 'import-deck', 'main'),
        )
      );
    }
    if (id === 'roomdeck')
      return (
        header('选择卡组') +
        body(
          `${S.decks.map((deck, index) => `<div class="wf-list-row room-deck-row">${skin ? backThumb(availableBack(deck.cardBack).id) : ''}<div><strong>${esc(deck.name)}</strong></div><div class="room-deck-actions">${B('查看', 'preview-deck', 'small', `data-index="${index}" aria-label="查看卡组${esc(deck.name)}"`)}${B(S.roomDeck === index ? '已选' : '选择', 'choose-deck', 'small', `data-index="${index}"`)}</div></div>`).join('')}${S.decks.length ? B('编辑卡组', 'edit-from-room', 'wide') : B('新建卡组', 'new-deck', 'wide')}`,
        )
      );
    if (id === 'scene') return sceneView();
    if (id === 'grave')
      return (
        header('墓地', S.match.grave.length + '张') +
        body(
          S.grave.length
            ? [...S.match.grave]
                .reverse()
                .map(
                  (card) =>
                    `<div class="wf-list-row" data-owner="${card.owner}"><button type="button" class="wf-scene-face" data-act="grave-card" data-key="${card.key}" aria-label="查看${esc(c(card.id).name)}的效果">${face(card.id, '墓地', false, card.blood, 'wf-grave-art gx-card')}</button><div><strong>${esc(c(card.id).name)}</strong>${qualities(card.id)}${cardMeta(card,'',true)}</div>${B('查看', 'grave-card', 'small', `data-key="${card.key}"`)}</div>`,
                )
                .join('')
            : '<p>暂无卡牌</p>',
        )
      );
    if (id === 'hints') return lessonHints();
    if (id === 'actionlog') {
      const events = S.online ? S.actionLog || S.match.events : S.match.events;
      return header('行动日志','仅展示公开行动') + body(events.length ?
        `<ol class="gx-log-list">${[...events].reverse().map(event=>`<li data-event-id="${event.id}"><small>${event.turn ? '第 '+event.turn+' 轮' : '出题阶段'}</small>${esc(gameText(event.text))}</li>`).join('')}</ol>` : '<p>本局还没有公开行动。</p>');
    }
    if (id === 'menu' && S.tutorial)
      return header('单人教程') + body(`${settingsView()}<div class="wf-stack">
        ${L('rules', '游戏规则', 'wide')}
        ${S.match.finalStart ? B('重试最后一回合', 'retry-final', 'wide') : ''}
        ${B('重新开始教程', 'tutorial', 'wide')}${L('home', '退出教程', 'wide')}</div>${music.display('menu')}`);
    if (id === 'menu')
      return (
        header('设置', S.match && !S.spectating ? '…游戏仍在进行中…' : '') +
        body(
          `${settingsView()}<div class="wf-stack">${L('rules', '规则', 'wide')}${S.match ? L('actionlog','行动日志','wide') + B(S.online ? '返回首页（联机对局继续）' : '保存并返回首页', 'pause', 'wide') + (S.spectating ? B('退出观战', 'exit-spectator', 'wide') : L('surrender', '投降', 'wide')) : ''}</div>${music.display('menu')}`,
        )
      );
    if (id === 'rules')
      return (
        header('规则') +
        body(
          MYSTERY_RULE_SECTIONS
            .map(
              ([title, text]) => `<section><h3>${title}</h3><p class="wf-rule-text">${text}</p></section>`,
            )
            .join(''),
        )
      );
    if (id === 'surrender')
      return (
        header('确定投降？') +
        body('<p>你会输掉本场对决。</p>') +
        footer(B('取消', 'back') + B('投降', 'confirm-surrender', 'main'))
      );

    if (id === 'eliminated')
      return (
        header('你已淘汰', '', false) +
        body('<p>' + esc(identity.lossText(S.match.players[0].dead)) + '</p>') +
        footer(B('退出对局', 'leave-match') + B('继续观战', 'spectate', 'main'))
      );
    if (id === 'prepare') return roomPreparation();
    if (id === 'joinroom') return joinRoom();
    if (id === 'deckpreview') return deckPreview();
    if (id === 'room') return room();
    if (id === 'result') return S.tutorial ? lessonResult() : result();
    if (id === 'response') return responseView();
    if (id === 'replace')
      return (
        header('开始新对局？') +
        body('<p>开始后会覆盖尚未结束的单人对局。</p>') +
        footer(B('取消', 'back') + B('开始新对局', 'replace', 'main'))
      );
    if (id === 'messages')
      return (
        header('赛果消息') +
        body(
          S.results
            .map(
              (r) => {
                const shown = identity.result(r);
                return `<section><small>${esc(r.date)} · ${esc(shown.names.join('、'))}</small><h3>${esc(shown.winner)} 获胜</h3></section>`;
              },
            )
            .join('') || '<p>暂时没有已结束的对局。</p>',
        )
      );
    if (id === 'updates')
      return header('版本更新', MYSTERY_RELEASES[0][0]) +
        body(MYSTERY_RELEASES.map(([version,notes])=>`<section class="wf-release" data-version="${version}"><h3>${version}</h3><ul>${notes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul></section>`).join(''));
    throw Error('未知页面 ' + id);
  }
  return {
    view,
    boardView,
    mountTabletop,
    drawTargetArrow,
    loadDeck,
    newDeckDraft,
    cardList,
    refreshCollection,
    requestDeletion,
    finishDeletion,
    valid,
    deckCount,
    backDefinition,
    unlocked,
    esc,
    playerName,
  };
};
