(() => {
  'use strict';
  const root = document.getElementById('mystery-wireframe-review'),
    phone = document.getElementById('wr-phone');
  const $ = (selector) => root.querySelector(selector),
    C = window.MYSTERY_CARDS,
    D = window.MysteryDeckCodec;

  const { Match, Tutorial, randomAnswer, shuffle } = Duel;
  const clone = structuredClone;
  const requestedRoom = (new URLSearchParams(location.search).get('room') || '').trim().toUpperCase();
  const storagePrefix = window.DuelReview?.storagePrefix || 'mystery.solo';
  const userKey = storagePrefix + '.player.v1',
    dealKey = storagePrefix + '.deal.v1';
  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }
  let noticeTimer;
  function notice(text) {
    const el = $('#notice');
    el.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (el.textContent = ''), 2600);
  }
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      notice('本地存储不可用，本次进度只能保留到关闭页面。');
    }
  }
  const user = read(userKey) || {};
  const preferences = DuelPreferences.init(storagePrefix + '.preferences.v1');
  const starter = (ids, blood = []) =>
    ids.flatMap((id) => Array.from({ length: 2 }, () => ({ id, blood: blood.includes(id) })));
  const S = {
    name: typeof user.name === 'string' && user.name.trim() ? user.name.trim() : '未署名',
    avatar: user.avatar || 0,
    bots: user.bots || 1,
    muted: !!user.muted,
    streamerMode: !!user.streamerMode,
    results: user.results || [],
    achievements: new Set(user.achievements || []),
    decks: user.decks ?? [
      { name: '普通诡计', cards: starter([1, 6, 7, 12, 17, 26, 32, 34, 35, 38]) },
      { name: '推理与重建', cards: starter([1, 6, 7, 12, 17, 26, 32, 34, 35, 38], [35]) },
      { name: '血染手稿', cards: starter([2, 4, 8, 13, 15, 19, 21, 23, 24, 37], [4, 8, 13, 24]) },
    ],
    page: 'home',
    history: [],
    scroll: {},
    match: null,
    get tutorial() { return this.match instanceof Tutorial; },
    saved: read(dealKey),
    roomDeck: user.roomDeck || 0,
    roomSize: 2,
    roomMode: '2',
    roomConnection: location.protocol === 'file:' ? 'local' : 'online',
    joinCode: '',
    activeDeck: 0,
    deckBack: 'classic',
    draft: [],
    versions: {},
    search: '',
    quality: '',
    libraryBlood: false,
    onlySelected: false,
    opponent: 0,
    regionHTML: {},
    online: null,
  };
  let joinPending = false;
  const music = DuelMusic.init({muted:S.muted,storageKey:storagePrefix+'.music.session.v1',onMute:muted=>{
    S.muted=muted;
    savePlayer();
  }});
  function savePlayer({avatar = S.avatar} = {}) {
    const { name, bots, muted, streamerMode, decks, roomDeck, results } = S;
    write(userKey, {
      name,
      avatar,
      bots,
      muted,
      streamerMode,
      decks,
      roomDeck,
      results,
      achievements: [...S.achievements],
    });
  }
  function resetBots() {
    S.botDecks = {};
    S.botAvatars = [1, 3, 2, 4, 5, 0].filter((i) => i !== S.avatar);
  }
  resetBots();
  const tables = new Set(['setup', 'battle', 'target', 'effectmove']);
  const modals = new Set([
    'profile',
    'import',
    'export',
    'card',
    'roomdeck',
    'deckpreview',
    'scene',
    'grave',
    'response',
    'menu',
    'rules',
    'surrender',
    'eliminated',
    'messages',
    'updates',
    'replace',
    'hints',
    'actionlog',
  ]);
  const isModal = (page) => modals.has(page);
  const targeting = () => S.page === 'target' && !!S.selected;
  const choosingSupport = () => !S.waiting && S.match?.request?.kind === 'support';
  const needsResponse = () => !S.waiting && ['pick', 'order', 'confirm'].includes(S.match?.request?.kind);
  const legal = (seat, index) =>
    S.match.request.options.findIndex(
      (o) => o.action === S.action && o.key === S.selected?.key && o.seat === seat && o.field === index,
    );
  const identity = Duel.identity(S);
  const views = Duel.views(S, {
    identity,
    render,
    savePlayer,
    isModal,
    legal,
    needsResponse,
    choosingSupport,
    targeting,
  });
  const {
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
  } = views;

  function render() {
    if (window.DuelReview) window.DuelReview.context = {
      screen: S.page, tutorial: S.tutorial, kind: S.page.startsWith('lesson') ? '' : S.match?.request?.kind,
      action: targeting() ? S.action : '',
    };
    if (tables.has(S.page)) {
      mountTabletop(boardView());
      tickClock();
      return;
    }
    const html = view(S.page);
    if (isModal(S.page)) {
      const live = phone.querySelector(':scope > .wf-page');
      live.inert = true;
      live.classList.add('wf-backdrop-live');
      phone.querySelectorAll(':scope > .wf-floating,:scope > .wf-scrim').forEach((el) => el.remove());
      const cls =
        S.page === 'card'
          ? 'card-detail'
          : ['surrender', 'eliminated', 'replace'].includes(S.page)
            ? 'short'
            : '';
      phone.insertAdjacentHTML(
        'afterbegin',
        `<section class="wf-floating ${cls}" data-screen="${S.page}"
      role="dialog" aria-modal="true">${html}</section>`,
      );
      phone.insertAdjacentHTML('beforeend', '<div class="wf-scrim" data-act="back"></div>');
    } else phone.innerHTML = `<div class="wf-page" data-screen="${S.page}">${html}</div>`;
    if (S.online?.busy) {
      for (const control of phone.querySelectorAll('[data-act=add-bot],[data-act=remove-online-bot],[data-act=online-ready],[data-act=start-game],[data-act=choose-deck],[data-act=leave-room],select[data-online-bot]')) control.disabled=true;
    }
    window.dispatchEvent(new CustomEvent('duel:render', { detail: { screen: S.page } }));
  }
  function refreshIdentity() {
    const page = S.page;
    const content = (phone.querySelector('.wf-floating') || phone).querySelector('.wf-content');
    const top = content?.scrollTop || 0;
    if (isModal(page)) {
      S.page = [...S.history].reverse().find(id=>!isModal(id)) || 'home';
      S.regionHTML = {};
      render();
      S.page = page;
    }
    render();
    const current = (phone.querySelector('.wf-floating') || phone).querySelector('.wf-content');
    if (current) current.scrollTop = top;
  }
  function stopOnlineView({forget = false} = {}) {
    const online = S.online;
    if (!online) return;
    try {
      online.subscription?.close();
    } catch {}
    if (forget || S.match?.winner) DuelOnline.rememberRoom('');
    S.online = null;
    const params = new URLSearchParams(location.search);
    if (params.has('room')) {
      params.delete('room');
      const query = params.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
    }
  }
  function go(id, { remember = true } = {}) {
    const old = phone.querySelector('.wf-content');
    if (old) S.scroll[S.page] = old.scrollTop;
    if (id === 'home' && S.online) stopOnlineView();
    if (id === 'home') {
      if (S.tutorial && location.hash === '#tutorial') {
        history.replaceState(null, '', location.href.split('#')[0]);
      }
      S.history = [];
      remember = false;
      S.match = null;
      S.spectating = false;
      clearTimeout(botTimer);
      resetBots();
    }
    if (id === 'profile' || id === 'welcome') { S.profileName = null; S.oldAvatar = S.avatar; }
    if (id === 'achievements') {
      S.achievements.add('lattice');
      savePlayer();
    }
    if (id === 'library') {
      S.search = '';
      S.quality = '';
      S.onlySelected = false;
    }
    if (remember && id !== S.page) S.history.push(S.page);
    S.page = id;
    S.error = '';
    S.copied = false;
    render();
    const content = phone.querySelector('.wf-content');
    if (content) content.scrollTop = S.scroll[id] || 0;
  }
  function back() {
    if (S.page === 'eliminated' || S.page === 'welcome') return;
    if (S.page === 'room' && S.online?.lobby) { leaveOnlineRoom(); return; }
    if (S.page === 'profile') S.avatar = S.oldAvatar;
    if (targeting()) {
      cancelTarget();
      return;
    }
    go(S.history.pop() || 'home', { remember: false });
  }
  function openCard(id, context = 'library', blood = false, owner = 0, key) {
    S.detail = { id: Number(id), context, blood, owner, key };
    go('card');
  }
  function inspect(card, context) {
    openCard(card.id, context, card.blood, card.owner, card.key);
  }
  function beginGame() {
    if (S.bots !== S.roomSize - 1) {
      notice('请先用机器人补齐房间席位。');
      return;
    }
    const deck = S.decks[S.roomDeck];
    D.validate(deck.cards, C);
    const players = [{ name: S.name, avatar: S.avatar, cards: deck.cards, back: deck.cardBack || 'classic' }];
    for (const avatar of S.botAvatars.slice(0, S.bots)) {
      const name = MYSTERY_PEOPLE[avatar].name;
      const selected = S.decks[S.botDecks[avatar]];
      players.push({
        name: name === S.name ? name + '·电脑' : name,
        avatar,
        back: selected?.cardBack || 'classic',
        cards: selected?.cards ?? shuffle([...C], Math.random)
          .slice(0, 20)
          .map(({ id }) => ({ id, blood: false })),
      });
    }
    savePlayer();
    const match = new Match({ players, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    while (match.request?.kind === 'setup' && match.request.seat !== 0)
      match.submit(randomAnswer(match.request));
    joinMatch(match, 0);
  }
  function joinMatch(match, elapsed) {
    if (!(match instanceof Tutorial)) S.roomSize = match.players.length;
    Object.assign(S, {
      match,
      opponent: 0,
      handScroll: 0,
      toast: null,
      spectating: false,
      regionHTML: {},
      news: [],
      scroll: {},
    });
    sync(elapsed);
  }
  function startTutorial() {
    joinMatch(Tutorial.start(S.name, S.avatar), 0);
    go('lessonletter', {remember:false});
  }
  let beganAt = 0,
    botTimer,
    bubbleTimer,
    reviewPausedAt = 0;
  const elapsed = () => (S.tutorial || S.waiting ? 0 : Math.max(0, (reviewPausedAt || Date.now()) - beganAt));
  if (window.DuelReview) window.addEventListener('wireframe:mode', event => {
    if (event.detail.mode !== 'browse' && !reviewPausedAt) {
      reviewPausedAt = Date.now();
      clearTimeout(botTimer);
    } else if (event.detail.mode === 'browse' && reviewPausedAt) {
      beganAt += Date.now() - reviewPausedAt;
      reviewPausedAt = 0;
      if (S.waiting && S.match?.request) scheduleBot();
    }
  });
  function checkpoint() {
    if (S.online || S.tutorial || !S.match || S.match.winner) return;
    S.saved = { ...S.match.save(), elapsed: elapsed() };
    write(dealKey, S.saved);
  }
  function record() {
    if (S.online || S.tutorial) return;
    const g = S.match;
    S.results.unshift({
      date: new Date().toLocaleString('zh-CN'),
      names: g.order.map((p) => p.name),
      winner: g.winner.name,
      players: g.order.map(({id,name,avatar})=>({id,name,avatar})),
      winnerId: g.winner.id,
    });
    // The most recent completed deal is kept as a replayable local log.
    write(storagePrefix + '.last.v1', g.save());
    savePlayer();
    write(dealKey, null);
    S.saved = null;
  }
  function sync(ms = 0) {
    clearTimeout(botTimer);
    if (handGesture) finishHandGesture(false);
    if (drag) finishDrag(false);
    const g = S.match,
      me = g.players[0],
      req = g.request;
    S.history = [];
    if (g.winner) {
      record();
      go('result', { remember: false });
      return;
    }
    Object.assign(S, {
      setup: req.kind === 'setup' || req.kind === 'refill',
      waiting: req.seat !== 0,
      readySeats: g.players.map((p) => p.ready),
      turnSeat: req.seat,
      hand: me.hand,
      grave: g.grave,
      inv: g.inv,
      selected: null,
      support: [],
      choices: [],
      arCollapsed: false,
      arrowPointer: null,
      target: null,
      hoverField: null,
      moveListField: null,
      moveSelected: null,
      hintLevel: 0,
    });
    if (S.tutorial && !g.investigationUsed) S.handScroll = 0;
    beganAt = (reviewPausedAt || Date.now()) - ms;
    if (req.seat) S.opponent = req.seat - 1;
    else if (g.inv?.field.player.id > 0) S.opponent = g.inv.field.player.id - 1;
    else if (g.turn?.id) S.opponent = g.turn.id - 1;
    if (req.kind === 'move' && !S.waiting) resetArrangement();
    S.page = S.setup ? 'setup' : req.kind === 'move' && !S.waiting ? 'effectmove' : 'battle';
    checkpoint();
    render();
    if (me.dead && !S.spectating) go('eliminated');
    else if (needsResponse()) go('response');
    if (S.waiting) scheduleBot();
    if (!S.tutorial) announce();
    window.dispatchEvent(new CustomEvent('duel:actions',{detail:{events:S.news || []}}));
    DuelImagePreload.cards(S.hand.map(card=>card.id));
  }
  function hydrateOnlineView(raw) {
    const players = raw.players;
    for (const player of players) {
      for (const field of player.fields) field.player = player;
    }
    if (Array.isArray(raw.order)) raw.order = raw.order.map(player => players[player.id] || player);
    if (raw.turn) raw.turn = players[raw.turn.id] || raw.turn;
    if (raw.winner) raw.winner = players[raw.winner.id] || raw.winner;
    if (raw.inv?.field) {
      const ref = raw.inv.field;
      raw.inv.field = players[ref.seat]?.fields[ref.index] || ref;
    }
    return raw;
  }

  function applyOnlineState(state) {
    const online = S.online;
    if (!online || !state) return;
    if (state.kind === 'lobby') {
      if (state.revision < online.revision) return;
      online.revision = state.revision;
      online.connected = true;
      const entering = !online.lobby;
      online.lobby = state;
      S.roomSize = state.capacity;
      S.error = '';
      if (entering) { S.match = null; S.page = 'room'; S.history = ['home','prepare']; }
      render();
      return;
    }
    if (state.kind === 'error') {
      const message = '联机房间出现错误：' + (state.error || '状态异常');
      stopOnlineView({forget: true});
      go('home', {remember: false});
      notice(message);
      return;
    }
    if (!['game', 'finished'].includes(state.kind)) return;
    if (Number.isFinite(state.revision) && state.revision <= online.revision) return;
    online.revision = state.revision;
    online.connected = true;
    online.lobby = null;
    const g = hydrateOnlineView(state.view);
    const heldPage = ['actionlog','menu','rules'].includes(S.page) ? S.page : null;
    const freshMatch = online.lastEventId === undefined || (g.id !== undefined && online.matchId !== g.id);
    const lastEvent = freshMatch ? 0 : online.lastEventId || 0;
    const newEvents = (g.events || []).filter(event=>event.id>lastEvent);
    if(freshMatch)S.actionLog=[];
    online.matchId=g.id;
    online.lastEventId=g.events.at(-1)?.id || lastEvent;
    S.actionLog=[...(S.actionLog || []),...newEvents].slice(-1500);
    const me = g.players[0];
    const req = g.request;
    if (!req && !g.winner) {
      notice('联机房间暂时没有新的行动请求。');
      return;
    }
    S.match = g;
    S.hand = me.hand;
    S.grave = g.grave;
    S.inv = g.inv;
    S.news = freshMatch ? [] : newEvents;
    S.toast = null;
    S.history = [];
    S.selected = null;
    S.support = [];
    S.choices = [];
    S.arCollapsed = false;
    S.arrowPointer = null;
    S.target = null;
    S.hoverField = null;
    S.moveListField = null;
    S.moveSelected = null;
    S.hintLevel = 0;
    S.regionHTML = {};
    S.online.deadline = state.clock ? Date.now() + state.clock.remainingMs : 0;
    S.online.requestId = state.requestId;
    S.online.bankMs = state.clock?.bankMs ?? 0;
    S.online.active = !!state.clock?.active;
    S.online.generation = (S.online.generation || 0) + 1;
    if (g.winner) {
      S.online.finished = true;
      const onlineId=online.code+':'+g.id;
      if (!S.results.some(result=>result.onlineId===onlineId)) {
        S.results.unshift({onlineId,date:new Date(state.finishedAt || Date.now()).toLocaleString('zh-CN'),
          names:g.order.map(p=>p.name),winner:g.winner.name,winnerId:g.winner.id,
          players:g.order.map(({id,name,avatar})=>({id,name,avatar}))});
        savePlayer();
      }
      S.page = 'result';
      go('result', {remember: false});
      return;
    }
    Object.assign(S, {
      setup: req.kind === 'setup' || req.kind === 'refill',
      waiting: req.seat !== 0,
      readySeats: g.players.map(player => player.ready),
      turnSeat: req.seat,
    });
    if (req.seat) S.opponent = req.seat - 1;
    else if (g.inv?.field.player.id > 0) S.opponent = g.inv.field.player.id - 1;
    else if (g.turn?.id) S.opponent = g.turn.id - 1;
    if (req.kind === 'move' && !S.waiting) resetArrangement();
    S.page = S.setup ? 'setup' : req.kind === 'move' && !S.waiting ? 'effectmove' : 'battle';
    beganAt = Date.now();
    render();
    if (me.dead && !S.spectating) go('eliminated');
    else if (needsResponse()) go('response');
    else if(heldPage){S.history=[S.page];go(heldPage,{remember:false});}
    announce();
    window.dispatchEvent(new CustomEvent('duel:actions',{detail:{events:S.news}}));
    DuelImagePreload.cards(S.hand.map(card=>card.id));
  }

  async function submitOnline(answer) {
    const online = S.online;
    if (!online || online.busy || online.finished) return;
    online.busy = true;
    try {
      const state = await DuelOnline.api.answer(online.code, answer, online.requestId);
      applyOnlineState(state);
    } catch (error) {
      notice(error.message || '操作没有提交成功。');
    } finally {
      if (S.online === online) online.busy = false;
    }
  }

  function connectOnline(code) {
    stopOnlineView({forget: true});
    const online = {
      code,
      revision: -1,
      busy: false,
      connected: false,
      subscription: null,
      deadline: 0,
      bankMs: 0,
      active: false,
      finished: false,
      generation: 0,
    };
    S.online = online;
    const url = new URL(location.href);
    url.searchParams.set('room',code);
    history.replaceState(null,'',url);
    DuelOnline.rememberRoom(code);
    notice('正在进入联机房间 ' + code + '…');
    render();
    const subscription = DuelOnline.subscribe(code, {
      onOpen: () => {
        if (S.online === online) online.connected = true;
      },
      onState: state => {
        if (S.online === online) applyOnlineState(state);
      },
      onError: error => {
        if (S.online !== online) return;
        if ([403, 404].includes(error.status)) {
          const message = '联机房间已结束或无法进入：' + error.message;
          stopOnlineView({forget: true});
          go('home', {remember: false});
          notice(message);
          return;
        }
        online.connected = false;
        notice('联机连接中断，正在重连…');
      },
    });
    online.subscription = subscription;
  }

  function roomLoadout(index = S.roomDeck) {
    const deck = S.decks[index];
    if (!deck) throw Error('请先选择或创建一副卡组。');
    return {name:S.name,avatar:S.avatar,deck:deck.cards,deckName:deck.name,cardBack:deck.cardBack || 'classic'};
  }
  async function onlineAction(run) {
    const online = S.online;
    if (!online || online.busy) return;
    online.busy = true;
    render();
    try { const state = await run(online); if (S.online===online && state?.kind) applyOnlineState(state); }
    catch (error) { S.error = error.message; }
    finally { if (S.online===online) { online.busy=false; render(); } }
  }
  async function leaveOnlineRoom() {
    await onlineAction(async online=>{
      await DuelOnline.api.leave(online.code);
      stopOnlineView({forget:true});
      go('home',{remember:false});
    });
  }
  async function enterInvitedRoom(code) {
    try {
      let state;
      try { state = await DuelOnline.api.get(code); }
      catch (error) { if (error.status!==403) throw error; state = await DuelOnline.api.join(code,roomLoadout()); }
      connectOnline(code);
      applyOnlineState(state);
    } catch(error) { go('joinroom',{remember:false}); S.joinCode=code; S.error=error.message; render(); }
  }
  function enterInitialPage() {
    if (requestedRoom) enterInvitedRoom(requestedRoom);
    else if (location.hash==='#tutorial') startTutorial();
    else if (new URLSearchParams(location.search).get('create')==='1') { S.roomMode=String(S.roomSize); go('prepare'); }
    else render();
  }

  function scheduleBot() {
    if (reviewPausedAt) return;
    const g = S.match;
    clearTimeout(botTimer);
    botTimer = setTimeout(
      () => {
        if (S.match !== g || !g.request || !S.waiting) return;
        if (!tables.has(S.page) || document.hidden) {
          scheduleBot();
          return;
        }
        submit(randomAnswer(g.request));
      },
      S.spectating ? 450 : 1050,
    );
  }
  function submit(answer) {
    if (S.online) {
      submitOnline(answer);
      return;
    }
    const g = S.match,
      start = g.events.length;
    g.submit(answer, elapsed());
    S.news = g.events.slice(start);
    sync();
  }
  function announce() {
    const events = S.news;
    const result = events.find((e) => e.type === 'loss') || events.find((e) => e.type === 'result');
    if (result) {
      const [label, ...rest] = identity.text(result.text).split(' · ');
      const title = result.type === 'loss' ? '淘汰' : rest[0];
      const detail = result.type === 'loss' ? label.split(' ')[0] : rest[1];
      S.toast = { title, detail };
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        S.toast = null;
        phone.querySelector('.vr-result-bubble')?.remove();
      }, 3000);
      if (tables.has(S.page)) render();
    }
    const feed = phone.querySelector('.vr-tabletop');
    if (!feed) return;
    feed.querySelector('.broadcast')?.remove();
    const log = events.filter((e) => ['attack', 'hit', 'miss', 'show', 'loss'].includes(e.type));
    if (!log.length && S.waiting && events.length) log.push(events.at(-1));
    if (!log.length) return;
    const el = document.createElement('div');
    el.className = 'broadcast';
    el.setAttribute('role', 'status');
    el.textContent = log.map((e) => identity.text(e.text)).join('　');
    feed.append(el);
    setTimeout(() => el.remove(), 3400);
  }
  function leave() {
    if (S.online) {
      go('home');
      return;
    }
    const g = S.match;
    clearTimeout(botTimer);
    while (g.request) g.submit(randomAnswer(g.request));
    record();
    go('home');
  }
  function clockText(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  }
  function tickClock() {
    const g = S.match,
      clock = $('#clock');
    if (!g?.request || !clock) return;
    if (S.online) {
      if (!S.online.active) {
        clock.textContent =
          '第 ' + g.round + ' 轮 · ' + identity.playerName(g.request.seat) + ' 行动中';
        return;
      }
      const remaining = Math.max(0, S.online.deadline - Date.now());
      const responseLeft = Math.max(0, remaining - S.online.bankMs);
      const bankLeft = Math.min(remaining, S.online.bankMs);
      clock.textContent =
        '响应 ' + clockText(responseLeft) + ' · 长考 ' + clockText(bankLeft);
      return;
    }
    if (S.tutorial) {
      clock.textContent = S.setup ? '单人教程 · 不计时' :
        g.inv ? '调查进行中' : g.investigationUsed ? '本回合已调查' : '还可调查 1 次';
      return;
    }
    const used = elapsed(),
      bank = g.players[0].bank;
    if (S.waiting)
      clock.textContent = '第 ' + g.round + ' 轮 · ' + identity.playerName(g.request.seat) + ' 行动中';
    else
      clock.textContent =
        '响应 ' + clockText(30000 - used) + ' · 长考 ' + clockText(bank - Math.max(0, used - 30000));
  }
  setInterval(() => {
    tickClock();
    if (!reviewPausedAt && !S.online && S.match?.request && !S.waiting && elapsed() >= 30000 + S.match.players[0].bank) submit('timeout');
  }, 250);
  window.addEventListener('pagehide', checkpoint);
  function resetArrangement() {
    const req = S.match.request;
    S.moveFields = req.groups.map((g) => g.items.map((i) => ({ ...req.options[i].card, key: String(i) })));
    S.moveListField = null;
    S.moveSelected = null;
  }
  function pickBoardField(seat, index) {
    if (!targeting() || legal(seat, index) < 0) return false;
    S.target = index;
    S.arrowPointer = null;
    render();
    return true;
  }
  function beginTarget(action) {
    S.action = action;
    S.target = null;
    S.arrowPointer = null;
    S.history = [];
    go('target', { remember: false });
  }
  function cancelTarget() {
    S.selected = null;
    S.target = null;
    S.arrowPointer = null;
    S.history = [];
    go(S.setup ? 'setup' : 'battle', { remember: false });
  }
  function toggleSupport(key) {
    if (!choosingSupport()) return;
    if(S.match.request.supportBlocked){notice('受「假密室」限制，此中心不能使用佐证。');return;}
    const from = phone.querySelector(`[data-hand-key="${key}"]`)?.getBoundingClientRect(),
      adding = !S.support.includes(key);
    S.support = adding ? [...S.support, key] : S.support.filter((value) => value !== key);
    S.arCollapsed = false;
    render();
    if (adding && from && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      requestAnimationFrame(() => {
        const target = phone.querySelector(`.ar-support-projection[data-key="${key}"]`),
          to = target?.getBoundingClientRect();
        if (!to) return;
        const ghost = document.createElement('div');
        ghost.className = 'ar-card-flight';
        ghost.textContent = Duel.def(S.hand.find((card) => card.key === key)).name;
        Object.assign(ghost.style, {
          left: from.left + 'px',
          top: from.top + 'px',
          width: from.width + 'px',
          height: from.height + 'px',
        });
        document.body.append(ghost);
        ghost.animate(
          [
            { transform: 'translate(0,0)', opacity: 0.8 },
            {
              transform: `translate(${to.left - from.left}px,${to.top - from.top}px) scale(.58)`,
              opacity: 0.1,
            },
          ],
          { duration: 220, easing: 'ease-out' },
        ).onfinish = () => ghost.remove();
      });
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      notice('已复制。');
    } catch {
      $('#wf-share')?.select();
      notice('文本已选中，请手动复制。');
    }
  }

  root.addEventListener('click', async (event) => {
    if (window.DuelReview && !phone.contains(event.target)) return;
    const button = event.target.closest('[data-act]');
    if (S.backPicker && !event.target.closest('.wf-back-selector')) {
      S.backPicker = false;
      phone.querySelector('.wf-back-options')?.remove();
    }
    if (targeting() && !button && !event.target.closest('.ar-target-cue')) {
      cancelTarget();
      return;
    }
    if (!button || button.disabled || button.closest('[inert]')) return;
    const { act: action } = button.dataset;
    const index = Number(button.dataset.index),
      key = Number(button.dataset.key);
    const g = S.match,
      req = g?.request;
    if (action === 'set-font-size' || action === 'set-color-mode') {
      preferences.set(action === 'set-font-size' ? 'fontSize' : 'colorMode',button.dataset.value);
      refreshIdentity();
      return;
    }
    if (action === 'tutorial') {
      startTutorial();
      return;
    }
    if (action === 'intro-page') {
      if (!['lessonletter','lessontour','lessonflow'].includes(button.dataset.page)) return;
      go(button.dataset.page, {remember:false});
      return;
    }
    if (action === 'lesson-next' || action === 'intro-play') {
      const next=Tutorial.nextPage(S.page);
      if (next) go(next, {remember:false});
      return;
    }
    if (action === 'practice') {
      go('home');
      S.roomMode = String(S.roomSize);
      S.roomConnection = 'local';
      go('prepare');
      return;
    }
    if (action === 'retry-final') {
      joinMatch(g.retry(), 0);
      return;
    }
    if (action === 'next-hint') {
      S.hintLevel++;
      render();
      return;
    }
    if (action === 'to-final') {
      submit([0]);
      return;
    }
    if (action === 'go') {
      go(button.dataset.page);
      return;
    }
    if (action === 'back') {
      back();
      return;
    }
    if (action === 'avatar') {
      S.profileName = $('#wf-name')?.value ?? S.profileName;
      S.avatar = index;
      render();
      return;
    }
    if (action === 'toggle-streamer') {
      S.profileName = $('#wf-name').value;
      S.streamerMode = !S.streamerMode;
      savePlayer({avatar:S.oldAvatar ?? S.avatar});
      refreshIdentity();
      return;
    }
    if (action === 'save-profile') {
      const signingIn = S.page === 'welcome';
      const name = $('#wf-name').value.trim();
      if (!name) {
        $('#wf-error').textContent = '请输入笔名。';
        return;
      }
      S.name = name;
      resetBots();
      savePlayer();
      go('home');
      if (signingIn) enterInitialPage();
      return;
    }
    if (action === 'create-room') {
      S.roomMode = String(S.roomSize);
      go('prepare');
      return;
    }
    if (action === 'room-connection') { S.roomConnection=button.dataset.mode; render(); return; }
    if (action === 'room-mode') {
      S.roomMode = button.dataset.mode;
      render();
      return;
    }
    if (action === 'create-prepared-room') {
      if (S.roomMode === 'tutorial') {
        startTutorial();
      } else {
        S.roomSize = Number(S.roomMode);
        if (S.roomConnection === 'online') {
          if (joinPending) return;
          joinPending=true;
          try {
            const state=await DuelOnline.api.create({...roomLoadout(),capacity:S.roomSize});
            connectOnline(state.code); applyOnlineState(state);
          } catch (error) { S.error=error.message; render(); }
          finally { joinPending=false; }
          return;
        }
        S.bots = 0;
        resetBots();
        go('room');
      }
      return;
    }
    if (action === 'join-room') {
      go('joinroom');
      return;
    }
    if (action === 'resume-room') { await enterInvitedRoom(DuelOnline.rememberedRoom()); return; }
    if (action === 'leave-room') { await leaveOnlineRoom(); return; }
    if (action === 'online-ready') {
      await onlineAction(o=>DuelOnline.api.ready(o.code,!o.lobby.members.find(m=>m.id===o.lobby.selfId)?.ready));
      return;
    }
    if (action === 'remove-online-bot') {
      await onlineAction(o=>DuelOnline.api.bots(o.code,{action:'remove',id:button.dataset.id}));
      return;
    }
    if (action === 'copy-room') {
      try {
        const url=new URL('index.html',location.href);
        url.searchParams.set('room',S.online.code);
        await navigator.clipboard.writeText(url.href);
        notice('邀请链接已复制。');
      } catch { notice('房间号：'+S.online.code); }
      return;
    }
    if (action === 'submit-join') {
      S.joinCode = $('#wf-room-code').value.trim();
      if (!S.joinCode) {
        S.error = '请输入房间号。';
        render();
        return;
      }
      if (joinPending) return;
      const deck = S.decks[S.roomDeck];
      if (!deck) {
        S.error = '请先选择或创建一副 20 张的卡组。';
        render();
        return;
      }
      joinPending = true;
      S.error = '正在加入房间…';
      render();
      try {
        const state = await DuelOnline.api.join(S.joinCode.toUpperCase(), {
          name: S.name || '未署名',
          avatar: S.avatar,
          deck: deck.cards,
          deckName: deck.name,
          cardBack: deck.cardBack || 'classic',
        });
        DuelOnline.rememberRoom(state.code || S.joinCode.toUpperCase());
        connectOnline(state.code || S.joinCode.toUpperCase());
        applyOnlineState(state);
        joinPending=false;
        return;
      } catch (failure) {
        joinPending = false;
        if (!failure.status || (failure.status === 404 && !failure.data?.error))
          S.error = '联机服务尚未接入，暂时无法加入房间。';
        else if (failure.status === 404) S.error = '房间不存在或已结束。';
        else S.error = failure.message || '无法加入房间。';
        render();
        return;
      }
    }
    if (action === 'preview-deck') {
      S.previewDeck = index;
      go('deckpreview');
      return;
    }
    if (action === 'preview-card') {
      openCard(button.dataset.id, 'deckpreview', button.dataset.blood === 'true');
      return;
    }
    if (action === 'again') {
      if (S.online) {
        stopOnlineView({forget: true});
        S.match=null;
        S.roomMode=String(S.roomSize);
        go('prepare');
        return;
      }
      S.match = null;
      S.roomMode = String(S.roomSize);
      S.history = ['home'];
      resetBots();
      go('prepare', { remember: false });
      return;
    }
    if (action === 'resume') {
      try {
        joinMatch(Match.restore(S.saved), S.saved.elapsed || 0);
      } catch (e) {
        console.error(e);
        notice('无法恢复此存档，请开始新对局。');
      }
      return;
    }
    if (action === 'start-game') {
      if (S.online?.lobby) { await onlineAction(o=>DuelOnline.api.start(o.code)); return; }
      if (S.saved) go('replace');
      else beginGame();
      return;
    }
    if (action === 'replace') {
      beginGame();
      return;
    }
    if (action === 'add-bot') {
      if (S.online?.lobby) { await onlineAction(o=>DuelOnline.api.bots(o.code,{action:'add'})); return; }
      S.bots = Math.min(S.roomSize - 1, S.bots + 1);
      render();
      return;
    }
    if (action === 'remove-bot') {
      S.botAvatars.push(...S.botAvatars.splice(index, 1));
      S.bots = Math.max(0, S.bots - 1);
      render();
      return;
    }
    if (action === 'choose-deck') {
      if (S.online?.lobby) {
        await onlineAction(async o=>{
          const state=await DuelOnline.api.loadout(o.code,roomLoadout(index));
          S.roomDeck=index; savePlayer(); back(); return state;
        });
        return;
      }
      S.roomDeck = index;
      savePlayer();
      back();
      return;
    }
    if (action === 'edit-from-room') {
      loadDeck(S.roomDeck);
      S.editReturn = 'room';
      back();
      go('editor');
      return;
    }
    if (action === 'copy-deck') {
      await copyText($('#wf-share').value);
      return;
    }
    if (action === 'delete-deck') {
      requestDeletion(Number(button.dataset.index));
      return;
    }
    if (action === 'cancel-delete' || action === 'confirm-delete') {
      finishDeletion(action === 'confirm-delete');
      return;
    }
    if (action === 'new-deck') {
      newDeckDraft();
      S.editReturn = ['room', 'roomdeck'].includes(S.page) ? 'room' : 'decks';
      go('editor');
      return;
    }
    if (action === 'edit-deck' || action === 'export-deck') {
      loadDeck(Number(button.dataset.index));
      S.editReturn = 'decks';
      go(action === 'edit-deck' ? 'editor' : 'export');
      return;
    }
    if (action === 'plus' || action === 'minus') {
      const id = Number(button.dataset.id);
      if (action === 'plus' && S.draft.length < 20 && deckCount(id) < 4)
        S.draft.push({ id, blood: Boolean(S.versions[id]) });
      else if (action === 'minus') {
        const i = S.draft.findLastIndex((card) => card.id === id);
        if (i >= 0) S.draft.splice(i, 1);
      }
      refreshCollection();
      return;
    }
    if (action === 'version') {
      const id = Number(button.dataset.id),
        blood = !S.versions[id];
      S.versions[id] = blood;
      S.draft.forEach((card) => {
        if (card.id === id) card.blood = blood;
      });
      refreshCollection();
      return;
    }
    if (action === 'filter') {
      S.quality = button.dataset.value;
      refreshCollection();
      return;
    }
    if (action === 'selected-only') {
      S.onlySelected = !S.onlySelected;
      refreshCollection();
      return;
    }
    if (action === 'library-card') {
      openCard(button.dataset.id, 'library', S.page === 'editor' ? Boolean(S.versions[button.dataset.id]) : S.libraryBlood);
      return;
    }
    if (action === 'library-mode') {
      S.libraryBlood = button.dataset.blood === 'true';
      refreshCollection();
      return;
    }
    if (action === 'save-deck') {
      if (!valid()) return;
      S.decks[S.activeDeck] = {
        name: S.deckName.trim() || '未命名卡组',
        cards: clone(S.draft),
        cardBack: S.deckBack,
      };
      if (S.editReturn === 'room') S.roomDeck = S.activeDeck;
      savePlayer();
      back();
      return;
    }
    if (action === 'import-deck') {
      try {
        const deck = D.decode($('#wf-share').value, C);
        S.scroll.editor = 0;
        S.activeDeck = S.decks.length;
        S.draft = deck.cards;
        S.deckName = deck.name;
        S.deckBack = 'classic';
        S.backPicker = false;
        S.versions = Object.fromEntries(deck.cards.map((card) => [card.id, card.blood]));
        S.editReturn = 'decks';
        back();
        go('editor');
      } catch (error) {
        $('#wf-error').textContent = error.message;
      }
      return;
    }

    if (action === 'move-select') {
      S.moveSelected = button.dataset.key;
      S.moveListField = null;
      render();
      return;
    }
    if (action === 'move-list') {
      S.moveListField = Number(button.dataset.field);
      render();
      return;
    }
    if (action === 'close-move-list') {
      S.moveListField = null;
      render();
      return;
    }
    if (action === 'move-to') {
      if (S.moveSelected)
        moveCard(
          S.moveSelected,
          Number(button.dataset.field),
          S.moveFields[Number(button.dataset.field)].length,
        );
      return;
    }
    if (action === 'move-up' || action === 'move-down') {
      const from = S.moveFields.findIndex((list) => list.some((card) => card.key === S.moveSelected));
      if (from >= 0) {
        const index = S.moveFields[from].findIndex((card) => card.key === S.moveSelected);
        moveCard(S.moveSelected, from, index + (action === 'move-up' ? 2 : -1));
      }
      return;
    }
    if (action === 'toggle-back-picker') {
      S.backPicker = !S.backPicker;
      refreshCollection();
      return;
    }
    if (action === 'select-back') {
      const back = backDefinition(button.dataset.back);
      if (!unlocked(back)) return;
      S.deckBack = back.id;
      S.backPicker = false;
      refreshCollection();
      return;
    }
    if (action === 'detail-mode') {
      S.detail.previewBlood = button.dataset.blood === 'true';
      render();
      return;
    }
    if (action === 'projection-detail') {
      openCard(
        button.dataset.id,
        'investigation',
        button.dataset.blood === 'true',
        Number(button.dataset.owner),
      );
      return;
    }
    if (action === 'toggle-mute') {
      music.toggle();
      return;
    }

    if (action === 'opponent') {
      S.opponent = index;
      S.target = null;
      render();
      return;
    }
    if (['board-field', 'table-card', 'fold-scene'].includes(action)) {
      const seat = Number(button.dataset.seat),
        i = Number(button.dataset.field);
      if (targeting()) {
        if (!pickBoardField(seat, i)) notice('此现场不可用');
        return;
      }
      if (!g.players[seat].fields[i].center) return;
      S.sceneSeat = seat;
      S.sceneIndex = i;
      go('scene');
      return;
    }
    if (action === 'field-card') {
      const f = g.players[S.sceneSeat].fields[S.sceneIndex];
      const card = [f.center, ...f.mis].find((c) => c.key === key);
      if (card && (S.sceneSeat === 0 || card.known || card.up))
        inspect(card, card.up ? 'public' : S.sceneSeat === 0 ? 'private' : 'known');
      return;
    }
    if (action === 'grave-card') {
      inspect(
        g.grave.find((c) => c.key === key),
        'grave',
      );
      return;
    }
    if (action === 'choice-card') {
      inspect(req.options[index].card, 'effect');
      return;
    }
    if (action === 'hand-card') {
      if (Date.now() < S.suppressHandClickUntil) return;
      const card = S.hand.find((c) => c.key === key);
      if (targeting()) {
        if (card === S.selected) cancelTarget();
        else {
          S.selected = card;
          S.target = null;
          render();
        }
      } else if (choosingSupport()) toggleSupport(key);
      else inspect(card, 'hand');
      return;
    }
    if (action === 'use-place' || action === 'use-investigate') {
      S.selected = S.hand.find((c) => c.key === S.detail.key);
      if (S.selected) beginTarget(action === 'use-place' ? 'place' : 'investigate');
      return;
    }
    if (action === 'cancel-target') {
      cancelTarget();
      return;
    }
    if (action === 'submit-target') {
      const i = legal(S.action === 'place' ? 0 : S.opponent + 1, S.target);
      if (i >= 0) submit([i]);
      return;
    }
    if (action === 'menu') {
      S.ruleTip=DuelRuleHints.next(S.ruleTip?.id);
      go('menu');
      return;
    }
    if (action === 'pause') {
      checkpoint();
      go('home');
      return;
    }
    if (action === 'confirm-surrender') {
      submit('surrender');
      return;
    }
    if (action === 'spectate') {
      S.spectating = true;
      S.history = [];
      go('battle', { remember: false });
      return;
    }
    if (action === 'leave-match' || action === 'exit-spectator') {
      leave();
      return;
    }
    if (action === 'collapse-ar' || action === 'expand-ar') {
      S.arCollapsed = action === 'collapse-ar';
      render();
      return;
    }
    if (action === 'respond-now') {
      go('response');
      return;
    }
    if (action === 'support-toggle') {
      toggleSupport(key);
      return;
    }
    if (action === 'submit-support') {
      submit(S.support.map((k) => S.hand.findIndex((c) => c.key === k)));
      return;
    }
    if (action === 'pick') {
      if (S.choices.includes(index)) S.choices = S.choices.filter((i) => i !== index);
      else if (req.max === 1) S.choices = [index];
      else if (S.choices.length < req.max) S.choices.push(index);
      const top = $('.wf-floating .wf-content').scrollTop;
      render();
      $('.wf-floating .wf-content').scrollTop = top;
      return;
    }
    if (action === 'cancel-rearrange') {
      resetArrangement();
      render();
      return;
    }
    if (action === 'confirm-effect') {
      submit(req.kind === 'move' ? S.moveFields.map((row) => row.map((c) => Number(c.key))) : S.choices);
      return;
    }
    if (action === 'default-order') {
      submit(g.defaultAnswer(req));
      return;
    }
    if (['accept', 'interrupt'].includes(action)) {
      submit([1]);
      return;
    }
    if (['continue-investigation', 'finish-setup', 'finish-redeploy', 'end-turn', 'skip'].includes(action)) {
      submit([0]);
      return;
    }
  });
  root.addEventListener('change', async (event) => {
    const memberId = event.target.dataset.onlineBot;
    if (memberId) {
      const deckIndex=Number(event.target.value);
      await onlineAction(o=>DuelOnline.api.loadout(o.code,{memberId,deckIndex,...(deckIndex<0?{random:true}:roomLoadout(deckIndex))}));
      return;
    }
    const bot = event.target.dataset.bot;
    if (bot !== undefined) S.botDecks[bot] = Number(event.target.value);
  });
  root.addEventListener('input', (event) => {
    if (event.target.id === 'wf-search') {
      S.search = event.target.value;
      $('#wf-card-list').innerHTML = cardList();
    }
    if (event.target.id === 'wf-deck-name') S.deckName = event.target.value;
    if (event.target.id === 'wf-name') S.profileName = event.target.value;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (phone.querySelector('[data-delete-index]')) finishDeletion(false);
    else if (S.backPicker) {
      S.backPicker = false;
      refreshCollection();
    } else if (isModal(S.page) || targeting()) back();
  });
  let drag = null;
  function moveCard(key, target, index) {
    const from = S.moveFields.findIndex((list) => list.some((card) => card.key === key));
    if (from < 0 || target < 0 || target >= S.moveFields.length) return;
    const oldIndex = S.moveFields[from].findIndex((card) => card.key === key),
      card = S.moveFields[from].splice(oldIndex, 1)[0];
    if (from === target && index > oldIndex) index--;
    S.moveFields[target].splice(Math.max(0, Math.min(index, S.moveFields[target].length)), 0, card);
    render();
  }
  function finishDrag(commit) {
    if (!drag) return;
    drag.ghost?.remove();
    phone.querySelectorAll('.wf-drop-column.over').forEach((column) => column.classList.remove('over'));
    const saved = drag;
    drag = null;
    if (saved.moving) S.suppressTableClickUntil = Date.now() + 350;
    if (commit && saved.moving && saved.target !== null) moveCard(saved.key, saved.target, saved.index);
  }
  root.addEventListener('pointerdown', (event) => {
    if (S.page !== 'effectmove') return;
    const el = event.target.closest('[data-drag-key]');
    if (!el || event.button > 0) return;
    drag = {
      key: el.dataset.dragKey,
      x: event.clientX,
      y: event.clientY,
      moving: false,
      target: null,
      index: 0,
      element: el,
    };
    el.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove', (event) => {
    if (!drag) return;
    if (!drag.moving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    event.preventDefault();
    if (!drag.moving) {
      drag.moving = true;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'wf-drag-ghost';
      drag.ghost.textContent = drag.element.textContent;
      drag.ghost.style.width = drag.element.getBoundingClientRect().width + 'px';
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = event.clientX + 12 + 'px';
    drag.ghost.style.top = event.clientY + 12 + 'px';
    const element = document.elementFromPoint(event.clientX, event.clientY),
      column = element?.closest('[data-drop-field]');
    phone.querySelectorAll('.wf-drop-column.over').forEach((col) => col.classList.remove('over'));
    if (column) {
      column.classList.add('over');
      drag.target = Number(column.dataset.dropField);
      const cards = [...column.querySelectorAll('[data-drag-key]')];
      drag.index = cards.findIndex(
        (card) => event.clientY > card.getBoundingClientRect().top + card.getBoundingClientRect().height / 2,
      );
      if (drag.index < 0) drag.index = cards.length;
    } else drag.target = null;
  });
  root.addEventListener('pointerup', () => finishDrag(true));
  root.addEventListener('pointercancel', () => finishDrag(false));
  let handGesture = null,
    handPressTimer = null;
  root.addEventListener('wheel', event => {
    const rail = event.target.closest('.vr-hand-scroll');
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;
    const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? rail.clientWidth : 1;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    const previous = rail.scrollLeft;
    rail.scrollLeft += delta * unit;
    if (rail.scrollLeft !== previous) {
      event.preventDefault();
      S.handScroll = rail.scrollLeft;
      drawTargetArrow();
    }
  }, {passive:false});
  function clearHandPress() {
    clearTimeout(handPressTimer);
    handPressTimer = null;
  }
  root.addEventListener('pointerdown', (event) => {
    if (S.spectating || !tables.has(S.page)) return;
    const el = event.target.closest('[data-hand-key]');
    if (!el || event.button > 0) return;
    const card = S.hand.find((card) => card.key === Number(el.dataset.handKey));
    if (!card) return;
    handGesture = {
      key: card.key,
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
      moving: false,
      origin: S.setup ? 'setup' : 'battle',
      scrollStart: el.closest('.vr-hand-scroll').scrollLeft,
    };
    if (choosingSupport())
      handPressTimer = setTimeout(() => {
        S.suppressHandClickUntil = Date.now() + 650;
        handGesture = null;
        inspect(card, 'hand');
      }, 450);
  });
  root.addEventListener('pointermove', (event) => {
    if (handGesture) {
      const dx = event.clientX - handGesture.x,
        dy = event.clientY - handGesture.y;
      if (Math.abs(dx) > 7 || Math.abs(dy) > 7) clearHandPress();
      if (!handGesture.moving && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) {
        S.suppressHandClickUntil = Date.now() + 350;
        if (event.pointerType === 'touch') {
          handGesture = null;
          return;
        }
        handGesture.scrolling = true;
        root.setPointerCapture(event.pointerId);
      }
      if (handGesture.scrolling) {
        event.preventDefault();
        const rail = phone.querySelector('.vr-hand-scroll');
        rail.scrollLeft = handGesture.scrollStart - dx;
        S.handScroll = rail.scrollLeft;
        drawTargetArrow();
        return;
      }
      if (!handGesture.moving) {
        if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
        if (S.inv || S.waiting || S.spectating || S.match.request.kind === 'refill') {
          handGesture = null;
          return;
        }
        handGesture.moving = true;
        root.setPointerCapture(event.pointerId);
        S.selected = S.hand.find((card) => card.key === handGesture.key);
        S.action = S.setup ? 'place' : 'investigate';
        root.classList.add('dragging');
        beginTarget(S.action);
      }
      event.preventDefault();
      const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('.vr-column'),
        seat = hit ? Number(hit.dataset.seat) : null;
      if (hit && (!S.setup || seat === 0)) {
        const action = seat === 0 ? 'place' : 'investigate';
        if (S.action !== action) {
          S.action = action;
          render();
        }
        S.hoverField =
          legal(seat, Number(hit.dataset.field)) >= 0 ? { seat, index: Number(hit.dataset.field) } : null;
      } else S.hoverField = null;
      phone
        .querySelectorAll('.vr-column.pointer-hover')
        .forEach((column) => column.classList.remove('pointer-hover'));
      if (S.hoverField)
        phone
          .querySelector(`.vr-column[data-seat="${S.hoverField.seat}"][data-field="${S.hoverField.index}"]`)
          ?.classList.add('pointer-hover');
    }
    if (targeting() && S.target === null) {
      const table = phone.querySelector(':scope > .wf-page > .vr-tabletop');
      if (!table) return;
      const rect = table.getBoundingClientRect();
      S.arrowPointer = {
        x: Math.max(4, Math.min(rect.width - 4, event.clientX - rect.left)),
        y: Math.max(4, Math.min(rect.height - 4, event.clientY - rect.top)),
      };
      drawTargetArrow();
    }
  });
  function finishHandGesture(commit) {
    root.classList.remove('dragging');
    clearHandPress();
    if (!handGesture) return;
    const gesture = handGesture;
    handGesture = null;
    if (gesture.scrolling) {
      S.suppressHandClickUntil = Date.now() + 350;
      try {root.releasePointerCapture(gesture.id);}catch{}
      return;
    }
    if (gesture.moving) {
      S.suppressHandClickUntil = Date.now() + 350;
      try {
        root.releasePointerCapture(gesture.id);
      } catch {}
      if (commit && S.hoverField && pickBoardField(S.hoverField.seat, S.hoverField.index)) return;
      cancelTarget();
    }
  }
  root.addEventListener('pointerup', () => finishHandGesture(true));
  root.addEventListener('pointercancel', () => finishHandGesture(false));
  root.addEventListener('contextmenu', (event) => {
    const el = event.target.closest('[data-hand-key]');
    if (el && choosingSupport()) {
      event.preventDefault();
      const card = S.hand.find((card) => card.key === Number(el.dataset.handKey));
      if (card) inspect(card, 'hand');
    }
  });
  root.addEventListener('keydown', (event) => {
    const el = event.target.closest('[data-hand-key]');
    if (el && event.shiftKey && event.key === 'Enter') {
      event.preventDefault();
      const card = S.hand.find((card) => card.key === Number(el.dataset.handKey));
      if (card) inspect(card, 'hand');
    }
  });
  root.addEventListener(
    'scroll',
    (event) => {
      if (event.target.classList?.contains('vr-hand-scroll')) S.handScroll = event.target.scrollLeft;
    },
    true,
  );
  new ResizeObserver(() => requestAnimationFrame(drawTargetArrow)).observe(phone);
  root.addEventListener('keydown', (event) => {
    const el = event.target.closest('[data-drag-key]');
    if (!el || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const from = S.moveFields.findIndex((list) => list.some((card) => card.key === el.dataset.dragKey)),
      index = S.moveFields[from].findIndex((card) => card.key === el.dataset.dragKey);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const to = from + (event.key === 'ArrowLeft' ? -1 : 1);
      if (to >= 0 && to < S.moveFields.length) moveCard(el.dataset.dragKey, to, S.moveFields[to].length);
    } else moveCard(el.dataset.dragKey, from, index + (event.key === 'ArrowUp' ? 2 : -1));
    phone.querySelector(`[data-drag-key="${el.dataset.dragKey}"]`)?.focus({ preventScroll: true });
  });

  if (window.DuelReview) {
    const uiKeys = ['page','history','scroll','opponent','action','target','detail','support',
      'sceneSeat','sceneIndex','hintLevel','arCollapsed','handScroll','spectating',
      'moveFields','moveSelected','moveListField','choices','bots','botDecks','botAvatars',
      'roomDeck','roomSize','roomMode','joinCode','previewDeck','activeDeck','draft','deckName','deckBack','editReturn','backPicker',
      'search','quality','libraryBlood','onlySelected','versions','targetCardKey','profileName','oldAvatar'];
    window.DuelReview.captureGame = () => structuredClone({
      match:S.online?null:S.match?.save(),onlineCode:S.online?.code,tutorial:S.tutorial,elapsed:elapsed(),
      selectedKey:S.selected?.key,
      ui:Object.fromEntries(uiKeys.filter(k=>S[k]!==undefined).map(k=>[k,S[k]])),
    });
    window.DuelReview.restoreGame = snapshot => {
      if (S.name==='未署名') { go('welcome',{remember:false}); return; }
      if (snapshot.onlineCode && !S.online) { enterInvitedRoom(snapshot.onlineCode); return; }
      clearTimeout(botTimer);
      if (S.online && snapshot.onlineCode) {
        // A review preview restores UI state only; live cards stay server-owned.
      } else if (snapshot.match) {
        const Type = snapshot.tutorial ? Tutorial : Match;
        const match = Type.restore(snapshot.match);
        if (match.winner) {
          Object.assign(S, {match,hand:match.players[0].hand,inv:match.inv,grave:match.grave});
        } else joinMatch(match, snapshot.elapsed || 0);
      } else { S.match = null; S.spectating = false; }
      const ui = snapshot.ui || {};
      if (ui.bots !== undefined && ui.roomSize === undefined) S.roomSize = Math.max(2,ui.bots+1);
      for (const key of uiKeys) if (key in ui) S[key] = structuredClone(ui[key]);
      S.selected = S.hand?.find(card=>card.key === snapshot.selectedKey) || null;
      S.regionHTML = {};
      if (!snapshot.match && isModal(S.page)) {
        const destination=S.page;
        S.page=[...S.history].reverse().find(page=>!isModal(page)) || 'home';
        render();
        S.page=destination;
      }
      render();
    };
    window.DuelReview.renderGame = () => {
      // Recreate the original markup before applying preview edits again.
      const snapshot = window.DuelReview.captureGame();
      phone.innerHTML = '';
      window.DuelReview.restoreGame(snapshot);
    };
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#tutorial' && S.page === 'home') startTutorial();
  });
  if (S.name === '未署名') go('welcome',{remember:false});
  else enterInitialPage();
})();
