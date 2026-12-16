// Shared browser client for the online lobby and the game table. The guest
// token lives in localStorage and is sent only in a request header; it is never
// put in a URL, room state or event payload.
(() => {
  'use strict';
  const API = 'api/online';
  const TOKEN_KEY = 'mystery.duel.guest.v1';
  const ROOM_KEY = 'mystery.duel.room.v1';
  let memoryToken = '';

  function createToken() {
    if (globalThis.crypto?.getRandomValues) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    }
    // Only a fallback for very old browsers. Production requires HTTPS and
    // modern browser features for the game itself.
    return Array.from({length: 48}, () => Math.floor(Math.random() * 16).toString(16)).join('');
  }

  function token() {
    let stored = '';
    try {
      stored = localStorage.getItem(TOKEN_KEY) || '';
    } catch {}
    if (!/^[a-f0-9]{32,128}$/i.test(stored)) {
      stored = memoryToken || createToken();
      memoryToken = stored;
      try {
        localStorage.setItem(TOKEN_KEY, stored);
      } catch {}
    }
    return stored.toLowerCase();
  }

  function rememberRoom(code) {
    try {
      if (code) localStorage.setItem(ROOM_KEY, String(code).toUpperCase());
      else localStorage.removeItem(ROOM_KEY);
    } catch {}
  }

  function rememberedRoom() {
    try {
      return localStorage.getItem(ROOM_KEY) || '';
    } catch {
      return '';
    }
  }

  async function request(path, {method = 'GET', body} = {}) {
    const headers = {Accept: 'application/json', 'X-Player-Token': token()};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(API + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
    });
    let data = null;
    try {
      data = await response.json();
    } catch {}
    if (!response.ok) {
      const error = Error(data?.error || `联机服务请求失败（${response.status}）。`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  const encode = value => encodeURIComponent(String(value || '').trim().toUpperCase());

  const api = {
    create: body => request('/rooms', {method: 'POST', body}),
    get: code => request('/rooms/' + encode(code)),
    join: (code, body) => request('/rooms/' + encode(code) + '/join', {method: 'POST', body}),
    leave: code => request('/rooms/' + encode(code) + '/leave', {method: 'POST'}),
    ready: (code, ready) => request('/rooms/' + encode(code) + '/ready', {method: 'POST', body: {ready}}),
    loadout: (code, body) => request('/rooms/' + encode(code) + '/loadout', {method: 'POST', body}),
    bots: (code, body) => request('/rooms/' + encode(code) + '/bots', {method: 'POST', body}),
    start: code => request('/rooms/' + encode(code) + '/start', {method: 'POST'}),
    answer: (code, answer, requestId) => request('/rooms/' + encode(code) + '/answer', {method: 'POST', body: {answer,requestId}}),
    surrender: code => request('/rooms/' + encode(code) + '/surrender', {method: 'POST'}),
  };

  function parseBlock(block, onState) {
    const data = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
    }
    if (!data.length) return;
    try {
      onState?.(JSON.parse(data.join('\n')));
    } catch {}
  }

  // Fetch-based SSE lets us keep the guest token out of URLs. EventSource
  // cannot attach a custom header, so it is intentionally not used here.
  function subscribe(code, {onState, onError, onOpen} = {}) {
    const controller = new AbortController();
    let stopped = false;
    let retry = 700;
    let timer = null;

    async function connect() {
      if (stopped) return;
      try {
        const response = await fetch(API + '/rooms/' + encode(code) + '/events', {
          headers: {Accept: 'text/event-stream', 'X-Player-Token': token()},
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          let data = null;
          try {
            data = await response.json();
          } catch {}
          const error = Error(data?.error || `无法连接联机房间（${response.status}）。`);
          error.status = response.status;
          throw error;
        }
        retry = 700;
        onOpen?.();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!stopped) {
          const {value, done} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});
          let split = buffer.indexOf('\n\n');
          while (split >= 0) {
            parseBlock(buffer.slice(0, split), onState);
            buffer = buffer.slice(split + 2);
            split = buffer.indexOf('\n\n');
          }
        }
      } catch (error) {
        if (!stopped && error?.name !== 'AbortError') onError?.(error);
      }
      if (!stopped) {
        timer = setTimeout(connect, retry);
        retry = Math.min(5000, Math.round(retry * 1.6));
      }
    }

    connect();
    return {
      close() {
        stopped = true;
        clearTimeout(timer);
        controller.abort();
      },
    };
  }

  globalThis.DuelOnline = {token, api, subscribe, rememberRoom, rememberedRoom};
})();
