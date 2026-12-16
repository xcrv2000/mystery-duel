// Lobby for guest-identity online rooms. Once a game starts this page hands
// over to index.html?room=CODE, where the normal table client takes over.
(() => {
  'use strict';
  const root = document.getElementById('mystery-wireframe-review');
  const phone = document.getElementById('wr-phone');
  const $ = selector => phone.querySelector(selector);
  const notice = document.getElementById('notice');
  const PROFILE_KEY = 'mystery.solo.player.v1';
  const AVATARS = globalThis.MYSTERY_PEOPLE.map(person => person.name);
  const PEOPLE = globalThis.MYSTERY_PEOPLE;
  const STARTER = [1, 6, 7, 12, 17, 26, 32, 34, 35, 38];
  const BLOOD_STARTER = [2, 4, 8, 13, 15, 19, 21, 23, 24, 37];
  const DEFAULT_DECKS = [
    {name: '普通诡计', cardBack: 'classic', cards: STARTER.flatMap(id => [{id, blood: false}, {id, blood: false}])},
    {name: '推理与重建', cardBack: 'classic', cards: STARTER.flatMap(id => [{id, blood: id === 35}, {id, blood: id === 35}])},
    {name: '血染手稿', cardBack: 'classic', cards: BLOOD_STARTER.flatMap(id => [{id, blood: [4, 8, 13, 24].includes(id)}, {id, blood: [4, 8, 13, 24].includes(id)}])},
  ];

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function validDeck(deck) {
    try {
      MysteryDeckCodec.validate(deck.cards, MYSTERY_CARDS);
      return Array.isArray(deck.cards) && deck.cards.length === 20;
    } catch {
      return false;
    }
  }

  function loadProfile() {
    const data = readJson(PROFILE_KEY) || {};
    const decks = (Array.isArray(data.decks) ? data.decks : []).filter(deck => deck && validDeck(deck));
    const safeDecks = decks.length ? decks : DEFAULT_DECKS;
    const preferred = Number(data.roomDeck);
    return {
      data,
      name: data.name && data.name !== '未署名' ? String(data.name).slice(0, 12) : '',
      avatar: Number.isInteger(data.avatar) && data.avatar >= 0 && data.avatar < AVATARS.length ? data.avatar : 0,
      decks: safeDecks,
      deckIndex: Number.isInteger(preferred) && preferred >= 0 && preferred < safeDecks.length ? preferred : 0,
      capacity: 2,
      joinCode: '',
    };
  }

  const params = new URLSearchParams(location.search);
  const inviteCode = (params.get('room') || '').trim().toUpperCase();
  const S = {
    profile: loadProfile(),
    view: 'home',
    room: null,
    busy: false,
    checking: false,
    connected: true,
    subscription: null,
    error: '',
    joinCode: inviteCode,
    checkingCode: '',
  };
  if (inviteCode) S.joinCode = inviteCode;
  else if (DuelOnline.rememberedRoom()) S.checkingCode = DuelOnline.rememberedRoom();

  function toast(text) {
    notice.textContent = text || '';
    clearTimeout(toast.timer);
    if (text) toast.timer = setTimeout(() => (notice.textContent = ''), 2200);
  }

  async function fallbackCopy(text) {
    const area = document.createElement('textarea');
    area.className = 'online-clipboard';
    area.value = text;
    phone.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    area.remove();
    if (!ok) toast('无法自动复制，请长按房间号手动复制。');
    return ok;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制。');
    } catch {
      if (await fallbackCopy(text)) toast('已复制。');
    }
  }

  function persistProfile() {
    const current = readJson(PROFILE_KEY) || {};
    writeJson(PROFILE_KEY, {
      ...current,
      name: S.profile.name || current.name || '未署名',
      avatar: S.profile.avatar,
      roomDeck: S.profile.deckIndex,
    });
  }

  function selectedDeck() {
    return S.profile.decks[S.profile.deckIndex] || S.profile.decks[0];
  }

  function payload() {
    const deck = selectedDeck();
    return {
      name: S.profile.name.trim(),
      avatar: S.profile.avatar,
      capacity: S.profile.capacity,
      deck: deck?.cards,
      deckName: deck?.name || '未命名卡组',
      cardBack: deck?.cardBack || 'classic',
    };
  }

  function avatarImage(index, extra = '') {
    return `<img class="online-avatar ${extra}" src="${esc(PEOPLE[index]?.portrait || '')}" alt="" width="56" height="56" loading="lazy">`;
  }

  function errorBanner() {
    return S.error
      ? `<p class="online-error" role="alert">${esc(S.error)}</p>`
      : '';
  }

  function connectionBanner() {
    if (S.connected) return '';
    return '<p class="online-reconnect" role="status">连接中断，正在重连…</p>';
  }

  function renderAvatarPicker() {
    return `<div class="online-avatars" role="group" aria-label="选择头像">${AVATARS.map((name, index) => `
      <button type="button" class="online-avatar-option" data-avatar="${index}" aria-pressed="${S.profile.avatar === index}" aria-label="${esc(name)}">
        ${avatarImage(index)}
        <span>${esc(name)}</span>
      </button>`).join('')}</div>`;
  }

  function renderDeckPicker() {
    return `<label class="wf-label" for="online-deck">对战卡组</label>
      <select id="online-deck" class="wf-field online-select">
        ${S.profile.decks.map((deck, index) => `<option value="${index}" ${S.profile.deckIndex === index ? 'selected' : ''}>${esc(deck.name || '未命名卡组')} · ${deck.cards.length} 张</option>`).join('')}
      </select>
      <p class="online-note">卡组在本机构筑；对局提交后由服务器校验并使用。</p>`;
  }

  function homeHTML() {
    return `<div class="wf-page online-page" data-screen="online-home">
      <header class="online-header">
        <div>
          <small class="online-kicker">MYSTERY DUEL · ONLINE</small>
          <h1>联机对战</h1>
          <p class="online-sub">2 至 4 人，和朋友们开一桌推理对决。</p>
        </div>
        <a class="wf-button quiet small" href="index.html">单机版</a>
      </header>
      <div class="wf-content">
        ${connectionBanner()}
        ${S.checking ? `<section class="online-card online-loading" role="status">
          <span class="online-spinner" aria-hidden="true"></span>
          <div><strong>正在恢复房间</strong><p>${esc(S.checkingCode)}</p></div>
        </section>` : ''}
        ${S.error ? errorBanner() : ''}
        <section class="online-card online-profile">
          <div class="online-profile-head">${avatarImage(S.profile.avatar, 'large')}<div><strong>你在牌桌上的名字</strong><p>笔名和卡组只保存在本机，不需要论坛账号。</p></div></div>
          <label class="wf-label" for="online-name">笔名（最多 12 个字）</label>
          <input id="online-name" class="wf-field" maxlength="12" autocomplete="nickname" placeholder="例如：波西" value="${esc(S.profile.name)}">
          <h3 class="online-subhead">头像</h3>
          ${renderAvatarPicker()}
          <h3 class="online-subhead">卡组</h3>
          ${renderDeckPicker()}
        </section>
        <section class="online-card">
          <div class="online-section-head"><div><h2>创建房间</h2><p>选好席位，再邀请朋友或用电脑补齐。</p></div></div>
          <div class="online-sizes" role="group" aria-label="房间席位">
            ${[2, 3, 4].map(size => `<button type="button" class="wf-button online-size" data-capacity="${size}" aria-pressed="${S.profile.capacity === size}"><strong>${size}</strong><small>人</small></button>`).join('')}
          </div>
          <button type="button" class="wf-button main wide online-primary" data-online="create" ${S.busy || S.checking ? 'disabled' : ''}>创建联机房间</button>
        </section>
        <section class="online-card">
          <div class="online-section-head"><div><h2>加入房间</h2><p>输入朋友分享的 6 位房间号。</p></div></div>
          <div class="online-join-row">
            <input id="online-code" class="wf-field online-code-input" maxlength="6" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDEF" aria-label="房间号" value="${esc(S.joinCode)}">
            <button type="button" class="wf-button main online-join" data-online="join" ${S.busy || S.checking ? 'disabled' : ''}>加入</button>
          </div>
        </section>
        <p class="online-footnote">对局数据由游戏服务器保存，不写入论坛数据库，也不会读取论坛 Cookie。</p>
      </div>
    </div>`;
  }

  function memberHTML(member, room) {
    const self = member.id === room.selfId;
    const tags = [
      member.host ? '<span class="online-tag online-tag-host">房主</span>' : '',
      member.bot ? '<span class="online-tag">电脑</span>' : '',
    ].join('');
    return `<li class="online-player ${self ? 'is-self' : ''}">
      ${avatarImage(member.avatar)}
      <div class="online-player-main"><strong>${esc(member.name)}${self ? '<span class="online-you">你</span>' : ''}</strong><span class="online-tags">${tags}</span></div>
      <span class="online-ready ${member.ready ? 'is-ready' : ''}">${member.ready ? '已准备' : '未准备'}</span>
    </li>`;
  }

  function lobbyHTML() {
    const room = S.room;
    const self = room.members.find(member => member.id === room.selfId);
    const isHost = room.hostId === room.selfId;
    const openSeats = Math.max(0, room.capacity - room.members.length);
    const canAddBot = isHost && openSeats > 0 && !S.busy;
    const invite = `${location.origin}${location.pathname}?room=${encodeURIComponent(room.code)}`;
    const selfBusy = S.busy ? 'disabled' : '';
    return `<div class="wf-page online-page online-room-page" data-screen="online-lobby">
      <header class="online-header">
        <div>
          <small class="online-kicker">MYSTERY DUEL · ONLINE</small>
          <h1>联机房间</h1>
          <p class="online-sub">${esc(self?.name || S.profile.name)} 的房间</p>
        </div>
        <button type="button" class="wf-button quiet small" data-online="leave" ${selfBusy}>离开</button>
      </header>
      <div class="wf-content">
        ${connectionBanner()}
        ${S.error ? errorBanner() : ''}
        <section class="online-room-code-card">
          <small>房间号</small>
          <strong class="online-room-code">${esc(room.code)}</strong>
          <div class="online-copy-row">
            <button type="button" class="wf-button small" data-online="copy-code">复制房间号</button>
            <button type="button" class="wf-button small" data-online="copy-invite">复制邀请链接</button>
          </div>
        </section>
        <section class="online-card">
          <div class="online-section-head"><div><h2>席位 ${room.members.length} / ${room.capacity}</h2><p>人齐并全部准备后，由房主开始。开始后会自动进入牌桌。</p></div></div>
          <ul class="online-player-list">
            ${room.members.map(member => memberHTML(member, room)).join('')}
            ${Array.from({length: openSeats}, () => '<li class="online-player online-empty"><span class="online-empty-mark">+</span><div><strong>等待加入</strong><span>空位</span></div><span class="online-ready">—</span></li>').join('')}
          </ul>
          ${isHost && openSeats > 0 ? `<button type="button" class="wf-button wide" data-online="add-bot" ${selfBusy || !canAddBot ? 'disabled' : ''}>添加电脑对手</button>` : ''}
          ${!isHost && !self?.ready ? '<p class="online-note">点了「准备」后，等房主开始。</p>' : ''}
          ${room.startBlock && isHost ? `<p class="online-hint">${esc(room.startBlock)}</p>` : ''}
        </section>
        <section class="online-actions">
          ${isHost
            ? `<button type="button" class="wf-button main wide online-primary" data-online="start" ${selfBusy || !room.canStart ? 'disabled' : ''}>开始对局</button>
               <button type="button" class="wf-button wide" data-online="ready" aria-pressed="${!!self?.ready}" ${selfBusy}>${self?.ready ? '取消准备' : '我准备好了'}</button>`
            : `<button type="button" class="wf-button main wide online-primary" data-online="ready" aria-pressed="${!!self?.ready}" ${selfBusy}>${self?.ready ? '取消准备' : '我准备好了'}</button>`}
        </section>
        <p class="online-footnote">邀请链接：${esc(invite)}</p>
      </div>
    </div>`;
  }

  function render() {
    phone.innerHTML = S.room ? lobbyHTML() : homeHTML();
  }

  function showRoom(room) {
    if (!room) return;
    if (room.kind === 'game' || room.kind === 'finished') {
      goGame(room.code || S.room?.code || S.checkingCode);
      return;
    }
    if (room.kind === 'error') {
      S.error = room.error || '房间状态异常。';
      return;
    }
    S.room = room;
    DuelOnline.rememberRoom(room.code);
    S.connected = true;
    openEvents(room.code);
    render();
  }

  function stopEvents() {
    S.subscription?.close();
    S.subscription = null;
  }

  function goGame(code) {
    if (!code) return;
    stopEvents();
    location.assign('./?room=' + encodeURIComponent(code));
  }

  function openEvents(code) {
    if (S.subscription?.code === code) return;
    stopEvents();
    let handle = null;
    handle = DuelOnline.subscribe(code, {
      onOpen: () => {
        if (S.room) {
          S.connected = true;
          const banner = phone.querySelector('.online-reconnect');
          banner?.remove();
        }
      },
      onState: state => {
        if (!state) return;
        if (state.kind === 'game' || state.kind === 'finished') {
          goGame(code);
          return;
        }
        if (state.kind === 'lobby') {
          S.room = state;
          S.connected = true;
          S.error = '';
          DuelOnline.rememberRoom(code);
          render();
        }
      },
      onError: error => {
        if ([403, 404].includes(error?.status)) {
          handle?.close();
          S.subscription = null;
          S.room = null;
          S.connected = true;
          S.error = error.message;
          DuelOnline.rememberRoom('');
          render();
          return;
        }
        S.connected = false;
        if (!phone.querySelector('.online-reconnect')) {
          const host = $('.wf-content');
          if (host) host.insertAdjacentHTML('afterbegin', connectionBanner());
        }
      },
    });
    handle.code = code;
    S.subscription = handle;
  }

  async function createRoom() {
    if (S.busy) return;
    if (!S.profile.name.trim()) {
      S.error = '请先填写笔名。';
      render();
      $('#online-name')?.focus();
      return;
    }
    S.busy = true;
    S.error = '';
    render();
    try {
      persistProfile();
      const state = await DuelOnline.api.create(payload());
      if (state.kind === 'lobby') showRoom(state);
      else goGame(state.code);
    } catch (error) {
      S.error = error.message;
    } finally {
      S.busy = false;
      render();
    }
  }

  async function joinRoom() {
    if (S.busy) return;
    const code = S.joinCode.trim().toUpperCase();
    if (!code) {
      S.error = '请输入房间号。';
      render();
      $('#online-code')?.focus();
      return;
    }
    if (!S.profile.name.trim()) {
      S.error = '请先填写笔名。';
      render();
      $('#online-name')?.focus();
      return;
    }
    S.busy = true;
    S.error = '';
    render();
    try {
      persistProfile();
      const state = await DuelOnline.api.join(code, payload());
      if (state.kind === 'lobby') showRoom(state);
      else goGame(state.code || code);
    } catch (error) {
      S.error = error.message;
    } finally {
      S.busy = false;
      render();
    }
  }

  async function runAction(action, button) {
    if (S.busy) return;
    const room = S.room;
    if (!room) return;
    S.busy = true;
    S.error = '';
    render();
    try {
      let result;
      if (action === 'ready') {
        const self = room.members.find(member => member.id === room.selfId);
        result = await DuelOnline.api.ready(room.code, !self?.ready);
      } else if (action === 'add-bot') {
        result = await DuelOnline.api.bots(room.code, {action: 'add'});
      } else if (action === 'remove-bot') {
        result = await DuelOnline.api.bots(room.code, {action: 'remove', id: button.dataset.id});
      } else if (action === 'start') {
        result = await DuelOnline.api.start(room.code);
      } else if (action === 'leave') {
        await DuelOnline.api.leave(room.code);
        stopEvents();
        DuelOnline.rememberRoom('');
        S.room = null;
        S.busy = false;
        render();
        return;
      } else if (action === 'copy-code') {
        await copyText(room.code);
        return;
      } else if (action === 'copy-invite') {
        await copyText(`推理小说家的对决 · 房间 ${room.code}\n${location.origin}${location.pathname}?room=${encodeURIComponent(room.code)}`);
        return;
      }
      if (result?.kind === 'lobby') {
        S.room = result;
        render();
      } else if (result?.kind === 'game' || result?.kind === 'finished') {
        goGame(room.code);
      }
    } catch (error) {
      S.error = error.message;
    } finally {
      S.busy = false;
      render();
    }
  }

  root.addEventListener('click', event => {
    const avatar = event.target.closest('[data-avatar]');
    if (avatar) {
      const index = Number(avatar.dataset.avatar);
      if (Number.isInteger(index) && index >= 0 && index < AVATARS.length) {
        S.profile.avatar = index;
        S.error = '';
        persistProfile();
        render();
      }
      return;
    }
    const capacity = event.target.closest('[data-capacity]');
    if (capacity) {
      S.profile.capacity = Number(capacity.dataset.capacity);
      S.error = '';
      render();
      return;
    }
    const button = event.target.closest('[data-online]');
    if (!button || button.disabled) return;
    const action = button.dataset.online;
    if (action === 'create') createRoom();
    else if (action === 'join') joinRoom();
    else runAction(action, button);
  });

  phone.addEventListener('input', event => {
    if (event.target.id === 'online-name') S.profile.name = event.target.value;
    if (event.target.id === 'online-code') {
      const code = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      event.target.value = code;
      S.joinCode = code;
    }
  });

  phone.addEventListener('change', event => {
    if (event.target.id === 'online-deck') {
      S.profile.deckIndex = Math.max(0, Math.min(S.profile.decks.length - 1, Number(event.target.value) || 0));
      persistProfile();
    }
  });

  async function boot() {
    render();
    const saved = (DuelOnline.rememberedRoom() || '').toUpperCase();
    if (saved && (!inviteCode || inviteCode === saved)) {
      S.checking = true;
      S.checkingCode = saved;
      render();
      try {
        const state = await DuelOnline.api.get(saved);
        if (state.kind === 'lobby') {
          S.room = state;
          S.checking = false;
          S.connected = true;
          openEvents(saved);
          render();
          return;
        }
        if (state.kind === 'game') {
          S.checking = false;
          goGame(saved);
          return;
        }
        DuelOnline.rememberRoom('');
        S.error = '上一局已结束，可以再开一桌。';
      } catch (error) {
        DuelOnline.rememberRoom('');
        if (![403, 404].includes(error.status)) S.error = error.message;
      }
      S.checking = false;
      render();
    }
  }

  boot();
})();
