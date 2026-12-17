// In-memory online rooms for a small group (target: ten tables). No database,
// cookies or forum access are required. A browser-generated guest token is the
// only credential and is never included in room state or SSE payloads.
import {randomBytes, randomInt, timingSafeEqual} from 'node:crypto';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {Match, cards, deckCodec, people, randomAnswer} from './engine.mjs';
import {projectMatch} from './view.mjs';
import {VERSION} from './version.mjs';
import '../game/card-backs.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CARD_BACKS = new Set(globalThis.MYSTERY_CARD_BACKS.map(back => back.id));
const MAX_BODY = 64 * 1024;
const BOT_DECKS = [
  [1, 6, 7, 12, 17, 26, 32, 34, 35, 38],
  [2, 4, 8, 13, 15, 19, 21, 23, 24, 37],
  [3, 5, 9, 11, 14, 18, 20, 22, 25, 30],
  [6, 10, 16, 24, 27, 28, 29, 31, 33, 36],
];

const cleanName = value =>
  [...String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 12).join('');
const normalizeCode = value => String(value ?? '').trim().toUpperCase();
const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
};
const validToken = token => /^[a-f0-9]{32,128}$/i.test(token || '');
const normalizeToken = token => (validToken(token) ? token.toLowerCase() : '');

function cleanDeck(deck) {
  const list = Array.isArray(deck) ? deck : deck?.cards;
  if (!Array.isArray(list)) throw Error('缺少卡组。');
  const clean = list.map(card => ({id: Number(card.id), blood: Boolean(card.blood)}));
  deckCodec.validate(clean, cards);
  return clean;
}

function memberView(member) {
  return {
    id: member.id,
    name: member.name,
    avatar: member.avatar,
    bot: member.bot,
    ready: member.bot || member.ready,
    host: false,
  };
}

function lobbyState(room, member) {
  const humans = room.members.filter(entry => !entry.bot);
  const full = room.members.length === room.capacity;
  const allReady = humans.every(entry => entry.ready);
  const canStart = room.status === 'lobby' && full && allReady && humans.length > 0;
  let startBlock = '';
  if (!full) startBlock = '席位未满，请邀请好友或添加机器人。';
  else if (!allReady) startBlock = '等待所有玩家准备。';
  else if (!humans.length) startBlock = '至少需要一名真人玩家。';
  return {
    kind: 'lobby',
    code: room.code,
    revision: room.revision,
    status: room.status,
    selfId: member.id,
    hostId: room.hostId,
    capacity: room.capacity,
    members: room.members.map(entry => ({
      ...memberView(entry),
      host: entry.id === room.hostId,
      ...(entry.bot && member.id===room.hostId ? {deckIndex:entry.deckIndex} : {}),
    })),
    canStart,
    startBlock,
    startedAt: room.startedAt,
  };
}

function gameState(room, member) {
  if (room.error) {
    return {
      kind: 'error',
      code: room.code,
      revision: room.revision,
      status: room.status,
      selfId: member.id,
      error: room.error,
    };
  }
  const viewerSeat = room.members.findIndex(entry => entry.id === member.id);
  const match = room.match;
  const finished = room.status === 'finished' || !!match.winner;
  const view = projectMatch(match, viewerSeat);
  const request = match.request;
  let clock = null;
  if (request) {
    const player = match.players[request.seat];
    const deadline = room.reqStarted + 30000 + (player.bank || 0);
    clock = {
      active: request.seat === viewerSeat,
      requestSeat: view.request?.seat ?? null,
      remainingMs: Math.max(0, deadline - Date.now()),
      bankMs: player.bank || 0,
    };
  }
  return {
    kind: finished ? 'finished' : 'game',
    code: room.code,
    revision: room.revision,
    status: room.status,
    selfId: member.id,
    view,
    requestId: request ? room.requestSeq : null,
    clock,
    finishedAt: room.finishedAt || null,
  };
}

export class OnlineHub {
  constructor({
    dataDir = '',
    botDelayMs = 650,
    responseMs = 30000,
    roomTtlMs = 2 * 60 * 60 * 1000,
  } = {}) {
    this.rooms = new Map();
    this.dataDir = dataDir;
    this.botDelayMs = botDelayMs;
    this.responseMs = responseMs;
    this.roomTtlMs = roomTtlMs;
    if (dataDir) mkdirSync(dataDir, {recursive: true});
    this.sweeper = setInterval(() => this.sweep(), 10 * 60 * 1000);
    this.sweeper.unref?.();
  }

  close() {
    clearInterval(this.sweeper);
    for (const room of this.rooms.values()) {
      clearTimeout(room.timer);
      for (const client of room.subscribers) {
        clearInterval(client.ping);
        try {
          client.res.end();
        } catch {}
      }
    }
    this.rooms.clear();
  }

  sweep() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (room.status === 'finished' && room.finishedAt && now - room.finishedAt > this.roomTtlMs) {
        this.dropRoom(code);
      } else if (room.status === 'lobby' && now - room.createdAt > 24 * 60 * 60 * 1000) {
        this.dropRoom(code);
      }
    }
  }

  dropRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    clearTimeout(room.timer);
    for (const client of room.subscribers) {
      clearInterval(client.ping);
      try {
        client.res.end();
      } catch {}
    }
    this.rooms.delete(code);
  }

  newRoomCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
    throw Error('暂时无法创建房间，请稍后再试。');
  }

  newMember({name, avatar, deck, deckName, cardBack, bot = false, token = ''}) {
    return {
      id: randomBytes(6).toString('hex'),
      token,
      name,
      avatar,
      deck,
      deckName: String(deckName ?? '').trim().slice(0, 20),
      cardBack,
      bot,
      ready: bot,
    };
  }

  newRoom({member, capacity}) {
    const code = this.newRoomCode();
    member.ready = false;
    const room = {
      code,
      revision: 0,
      status: 'lobby',
      capacity,
      hostId: member.id,
      members: [member],
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
      match: null,
      timer: null,
      requestSeq: 0,
      reqStarted: 0,
      subscribers: new Set(),
      error: '',
    };
    this.rooms.set(code, room);
    return room;
  }

  memberFor(room, token) {
    const safe = normalizeToken(token);
    if (!safe) return null;
    return room.members.find(entry => !entry.bot && safeEqual(entry.token, safe)) || null;
  }

  bump(room) {
    room.revision++;
  }

  stateFor(room, member) {
    if (room.status === 'lobby') return lobbyState(room, member);
    return gameState(room, member);
  }

  broadcast(room) {
    for (const client of [...room.subscribers]) {
      const member = room.members.find(entry => entry.id === client.memberId);
      if (!member) {
        this.closeClient(client);
        continue;
      }
      const payload = this.stateFor(room, member);
      try {
        client.res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {
        this.closeClient(client);
      }
    }
  }

  closeClient(client) {
    clearInterval(client.ping);
    client.room.subscribers.delete(client);
    try {
      client.res.end();
    } catch {}
  }

  touch(room) {
    this.bump(room);
    this.broadcast(room);
  }

  finishRoom(room) {
    if (room.status === 'finished') return;
    clearTimeout(room.timer);
    room.timer = null;
    room.status = 'finished';
    room.finishedAt = Date.now();
    room.reqStarted = 0;
    this.recordGame(room);
    this.touch(room);
  }

  recordGame(room) {
    if (!this.dataDir || !room.match) return;
    try {
      const match = room.match;
      const record = {
        code: room.code,
        startedAt: room.startedAt,
        finishedAt: room.finishedAt,
        winner: match.winner
          ? {name: match.winner.name, avatar: match.winner.avatar, playerId: match.winner.id}
          : null,
        players: room.members.map(member => ({
          id: member.id,
          name: member.name,
          avatar: member.avatar,
          bot: member.bot,
          deck: member.deck,
        })),
        rulesVersion: match.save().rulesVersion,
        config: match.config,
        history: match.history,
        events: match.events,
        end: {
          round: match.round,
          players: match.players.map(player => ({
            id: player.id,
            name: player.name,
            dead: player.dead || '',
            position: player.position,
          })),
        },
      };
      const name = `game-${room.finishedAt}-${room.code}.json`;
      writeFileSync(join(this.dataDir, name), JSON.stringify(record, null, 2), {flag: 'wx'});
    } catch (error) {
      console.error('无法保存联机对局日志：', error.message);
    }
  }

  nextRequest(room) {
    const match = room.match;
    if (!match || match.winner) {
      this.finishRoom(room);
      return;
    }
    const request = match.request;
    if (!request) return;
    room.reqStarted = Date.now();
    room.requestSeq++;
    this.touch(room);
    this.schedule(room);
  }

  schedule(room) {
    clearTimeout(room.timer);
    room.timer = null;
    if (room.status !== 'playing' || !room.match || room.match.winner) return;
    const request = room.match.request;
    if (!request) return;
    const seat = request.seat;
    const player = room.match.players[seat];
    const seq = room.requestSeq;
    const token = request;
    if (player.bot) {
      room.timer = setTimeout(() => {
        if (room.requestSeq !== seq || room.match?.request !== token) return;
        this.submitInternal(room, randomAnswer(request), {allowAnySeat: true, bot: true});
      }, this.botDelayMs);
      room.timer.unref?.();
      return;
    }
    const deadline = room.reqStarted + this.responseMs + (player.bank || 0);
    const wait = Math.max(0, deadline - Date.now());
    room.timer = setTimeout(() => {
      if (room.requestSeq !== seq || room.match?.request !== token) return;
      this.submitInternal(room, 'timeout', {allowAnySeat: true});
    }, wait);
    room.timer.unref?.();
  }

  submitInternal(room, answer, {allowAnySeat = false, bot = false} = {}) {
    if (room.status !== 'playing' || !room.match) throw Error('房间不在对局中。');
    const match = room.match;
    if (match.winner) throw Error('对局已结束。');
    const request = match.request;
    if (!request) throw Error('当前没有可响应的操作。');
    if (!allowAnySeat && !bot) throw Error('内部错误。');
    const elapsed = this.responseMs > 0 ? Date.now() - room.reqStarted : 0;
    try {
      match.submit(answer, elapsed);
    } catch (error) {
      if (bot) {
        // A random bot answer should always validate. If it does not, close the
        // room with an explicit error instead of leaving players on a dead turn.
        room.error = '电脑行动失败：' + error.message;
        clearTimeout(room.timer);
        room.timer = null;
        room.status = 'finished';
        room.finishedAt = Date.now();
        this.recordGame(room);
        this.touch(room);
        return;
      }
      throw error;
    }
    clearTimeout(room.timer);
    room.timer = null;
    if (match.winner) {
      this.finishRoom(room);
      return;
    }
    if (match.request) {
      this.nextRequest(room);
      return;
    }
    // The generator always yields a request until a winner exists, but guard
    // against an unexpected terminal state anyway.
    room.error = '对局状态异常：缺少下一步行动请求。';
    room.status = 'finished';
    room.finishedAt = Date.now();
    this.recordGame(room);
    this.touch(room);
  }

  submitFromMember(room, member, answer, requestId) {
    const seat = room.members.findIndex(entry => entry.id === member.id);
    const match = room.match;
    if (room.status !== 'playing' || !match) throw Error('房间不在对局中。');
    if (match.winner) throw Error('对局已结束。');
    if (answer === 'surrender') {
      const player = match.players[seat];
      if (!player || player.dead) throw Error('你已经淘汰，不能投降。');
      return this.submitSurrender(room, member, seat);
    }
    if (!Number.isSafeInteger(requestId) || requestId!==room.requestSeq)
      throw Error('这个行动窗口已结束，请根据当前牌桌重新选择。');
    const request = match.request;
    if (!request) throw Error('当前没有可响应的操作。');
    if (request.seat !== seat) throw Error('还没有轮到你行动。');
    this.bump(room);
    // Invalidate timers for the old request before entering the engine. A
    // validation failure below leaves the request and its timer untouched.
    const previousSeq = room.requestSeq;
    const now = Date.now();
    const elapsed = now - room.reqStarted;
    try {
      match.submit(answer, elapsed);
    } catch (error) {
      room.revision--;
      if (room.requestSeq !== previousSeq) throw error;
      throw error;
    }
    clearTimeout(room.timer);
    room.timer = null;
    if (match.winner) {
      this.finishRoom(room);
      return;
    }
    if (match.request) {
      this.nextRequest(room);
      return;
    }
    room.error = '对局状态异常：缺少下一步行动请求。';
    room.status = 'finished';
    room.finishedAt = Date.now();
    this.recordGame(room);
    this.touch(room);
  }

  submitSurrender(room, member, seat) {
    const match = room.match;
    const player = match.players[seat];
    const before = match.request;
    // This mirrors Rules.submit('surrender') for any seat. The shared rules
    // engine only supports seat 0 surrender, while an online viewer can be at
    // any seat.
    match.lose(player, '主动投降');
    if (match.winner) {
      match.request = null;
      this.finishRoom(room);
      return;
    }
    if (match.request === before && (before?.seat === seat || match.turn?.id === seat)) {
      match.advance([]);
    }
    if (match.winner) {
      this.finishRoom(room);
      return;
    }
    this.bump(room);
    if (match.request && match.request !== before) {
      clearTimeout(room.timer);
      room.timer = null;
      this.nextRequest(room);
    } else if (match.request) {
      // The surrender did not change the active request (for example during
      // another player's turn). Keep that request's clock running rather than
      // awarding the current actor a fresh response window.
      this.broadcast(room);
    } else {
      room.error = '对局状态异常：缺少下一步行动请求。';
      room.status = 'finished';
      room.finishedAt = Date.now();
      this.recordGame(room);
      this.touch(room);
    }
  }

  async readJson(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) throw Error('请求内容过大。');
      chunks.push(chunk);
    }
    if (!chunks.length) return {};
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw Error('请求格式无效。');
    }
  }

  json(res, status, value) {
    const body = JSON.stringify(value);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  }

  fail(res, status, message) {
    this.json(res, status, {error: message});
  }

  memberFromRequest(req, room) {
    return this.memberFor(room, req.headers['x-player-token']);
  }

  /** Handle every route below /api/online. */
  async handle(req, res, pathname) {
    const suffix = pathname.replace(/^api\/online\/?/, '');
    const parts = suffix.split('/').filter(Boolean).map(part => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
    try {
      if (parts[0] === 'health' && req.method === 'GET') {
        this.json(res, 200, {ok: true, version:VERSION, rooms: this.rooms.size});
        return true;
      }
      if (parts.length === 1 && parts[0] === 'rooms' && req.method === 'POST') {
        const body = await this.readJson(req);
        const token = normalizeToken(req.headers['x-player-token']);
        if (!token) return this.fail(res, 401, '缺少本机身份，请刷新页面重试。'), true;
        const capacity = Number(body.capacity);
        if (!Number.isInteger(capacity) || capacity < 2 || capacity > 4)
          return this.fail(res, 400, '房间人数须为 2 至 4 人。'), true;
        const name = cleanName(body.name);
        if (!name) return this.fail(res, 400, '请填写笔名。'), true;
        const avatar = Number(body.avatar);
        if (!Number.isInteger(avatar) || avatar < 0 || avatar >= people.length)
          return this.fail(res, 400, '头像无效。'), true;
        let deck;
        try {
          deck = cleanDeck(body.deck);
        } catch (error) {
          return this.fail(res, 400, error.message), true;
        }
        const cardBack = CARD_BACKS.has(body.cardBack) ? body.cardBack : 'classic';
        const member = this.newMember({
          name,
          avatar,
          deck,
          deckName: body.deckName,
          cardBack,
          token,
        });
        const room = this.newRoom({member, capacity});
        this.bump(room);
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      if (parts[0] !== 'rooms' || !parts[1]) {
        this.fail(res, 404, '接口不存在。');
        return true;
      }
      const code = normalizeCode(parts[1]);
      const room = this.rooms.get(code);
      if (!room) {
        this.fail(res, 404, '房间不存在或已结束。');
        return true;
      }
      if (parts.length === 2 && req.method === 'GET') {
        const member = this.memberFromRequest(req, room);
        if (!member) return this.fail(res, 403, '你不在这个房间中。'), true;
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      if (parts[2] === 'join' && req.method === 'POST') {
        const body = await this.readJson(req);
        const existing = this.memberFromRequest(req, room);
        if (existing) {
          this.json(res, 200, this.stateFor(room, existing));
          return true;
        }
        if (room.status !== 'lobby')
          return this.fail(res, 409, '对局已经开始，无法加入。'), true;
        const token = normalizeToken(req.headers['x-player-token']);
        if (!token) return this.fail(res, 401, '缺少本机身份，请刷新页面重试。'), true;
        if (room.members.length >= room.capacity)
          return this.fail(res, 409, '房间已满。'), true;
        const name = cleanName(body.name);
        if (!name) return this.fail(res, 400, '请填写笔名。'), true;
        const avatar = Number(body.avatar);
        if (!Number.isInteger(avatar) || avatar < 0 || avatar >= people.length)
          return this.fail(res, 400, '头像无效。'), true;
        let deck;
        try {
          deck = cleanDeck(body.deck);
        } catch (error) {
          return this.fail(res, 400, error.message), true;
        }
        const member = this.newMember({
          name,
          avatar,
          deck,
          deckName: body.deckName,
          cardBack: CARD_BACKS.has(body.cardBack) ? body.cardBack : 'classic',
          token,
        });
        room.members.push(member);
        this.bump(room);
        this.broadcast(room);
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      const member = this.memberFromRequest(req, room);
      if (!member) {
        this.fail(res, 403, '你不在这个房间中。');
        return true;
      }

      if (parts[2] === 'events' && req.method === 'GET') {
        this.openEvents(req, res, room, member);
        return true;
      }

      if (parts[2] === 'leave' && req.method === 'POST') {
        if (room.status === 'playing')
          return this.fail(res, 409, '对局进行中，关闭页面后可以用同一房间号重连。'), true;
        if (room.status === 'finished') {
          this.json(res, 200, {ok: true});
          return true;
        }
        const index = room.members.findIndex(entry => entry.id === member.id);
        if (index >= 0) room.members.splice(index, 1);
        for (const client of [...room.subscribers]) {
          if (client.memberId === member.id) this.closeClient(client);
        }
        if (!room.members.some(entry => !entry.bot)) {
          this.dropRoom(room.code);
        } else {
          if (room.hostId === member.id) {
            const next = room.members.find(entry => !entry.bot && entry.id !== member.id);
            if (next) room.hostId = next.id;
          }
          this.bump(room);
          this.broadcast(room);
        }
        this.json(res, 200, {ok: true});
        return true;
      }

      if (parts[2] === 'loadout' && req.method === 'POST') {
        if (room.status !== 'lobby') return this.fail(res,409,'对局已经开始。'),true;
        const body = await this.readJson(req);
        const target = body.memberId ? room.members.find(entry=>entry.id===body.memberId) : member;
        if (!target || (target.id!==member.id && (!target.bot || member.id!==room.hostId)))
          return this.fail(res,403,'只能调整自己的卡组，房主可以调整机器人卡组。'),true;
        let deck;
        if (body.random && target.bot) {
          deck=BOT_DECKS[randomInt(BOT_DECKS.length)].flatMap(id=>[{id,blood:false},{id,blood:false}]);
        } else {
          try { deck=cleanDeck(body.deck); }
          catch(error) { return this.fail(res,400,error.message),true; }
        }
        target.deck=deck;
        target.deckName=String(body.deckName || '随机普通卡组').slice(0,40);
        target.cardBack=CARD_BACKS.has(body.cardBack)?body.cardBack:'classic';
        if (target.bot) target.deckIndex=body.random?undefined:Number(body.deckIndex);
        else target.ready=false;
        this.bump(room);this.broadcast(room);
        this.json(res,200,this.stateFor(room,member));
        return true;
      }

      if (parts[2] === 'ready' && req.method === 'POST') {
        if (room.status !== 'lobby') return this.fail(res, 409, '对局已经开始。'), true;
        const body = await this.readJson(req);
        member.ready = Boolean(body.ready);
        this.bump(room);
        this.broadcast(room);
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      if (parts[2] === 'bots' && req.method === 'POST') {
        if (room.status !== 'lobby') return this.fail(res, 409, '对局已经开始。'), true;
        if (member.id !== room.hostId) return this.fail(res, 403, '只有房主可以调整电脑。'), true;
        const body = await this.readJson(req);
        if (body.action === 'add') {
          if (room.members.length >= room.capacity)
            return this.fail(res, 409, '房间席位已满。'), true;
          const used = new Set(room.members.map(entry => entry.avatar));
          let avatar = people.findIndex((_, index) => !used.has(index));
          if (avatar < 0) avatar = room.members.length % people.length;
          const bot = this.newMember({
            name: people[avatar].name,
            avatar,
            deck: BOT_DECKS[(room.members.length + 1) % BOT_DECKS.length].flatMap(id => [
              {id, blood: false},
              {id, blood: false},
            ]),
            cardBack: 'classic',
            bot: true,
          });
          room.members.push(bot);
          this.bump(room);
          this.broadcast(room);
          this.json(res, 200, this.stateFor(room, member));
          return true;
        }
        if (body.action === 'remove') {
          const index = [...room.members]
            .map((entry, i) => ({entry, i}))
            .reverse()
            .find(({entry}) => entry.bot && (!body.id || entry.id === body.id))?.i;
          if (index === undefined) return this.fail(res, 404, '找不到这个电脑席位。'), true;
          room.members.splice(index, 1);
          this.bump(room);
          this.broadcast(room);
          this.json(res, 200, this.stateFor(room, member));
          return true;
        }
        this.fail(res, 400, '无法识别的电脑操作。');
        return true;
      }

      if (parts[2] === 'start' && req.method === 'POST') {
        if (member.id !== room.hostId) return this.fail(res, 403, '只有房主可以开始对局。'), true;
        if (room.status !== 'lobby') return this.fail(res, 409, '对局已经开始。'), true;
        const humans = room.members.filter(entry => !entry.bot);
        if (room.members.length !== room.capacity)
          return this.fail(res, 409, '席位未满，请邀请好友或添加机器人。'), true;
        if (!humans.length) return this.fail(res, 409, '至少需要一名真人玩家。'), true;
        if (!humans.every(entry => entry.ready))
          return this.fail(res, 409, '等待所有玩家准备。'), true;
        const players = room.members.map(entry => ({
          name: entry.name,
          avatar: entry.avatar,
          cards: entry.deck.map(card => ({...card})),
          back: entry.cardBack || 'classic',
        }));
        let match;
        try {
          match = new Match({
            players,
            seed: randomBytes(4).readUInt32LE(0),
          });
        } catch (error) {
          return this.fail(res, 400, '无法开始对局：' + error.message), true;
        }
        // The shared rules engine does not care about the flag, but the room
        // scheduler needs to distinguish human seats from computer seats.
        match.players.forEach((player, index) => {
          player.bot = !!room.members[index].bot;
        });
        room.match = match;
        room.status = 'playing';
        room.startedAt = Date.now();
        room.reqStarted = Date.now();
        room.requestSeq++;
        this.bump(room);
        this.broadcast(room);
        this.schedule(room);
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      if (parts[2] === 'answer' && req.method === 'POST') {
        if (room.status !== 'playing') return this.fail(res, 409, '当前不在对局中。'), true;
        const body = await this.readJson(req);
        try {
          this.submitFromMember(room, member, body.answer, body.requestId);
        } catch (error) {
          return this.fail(res, 400, error.message), true;
        }
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      if (parts[2] === 'surrender' && req.method === 'POST') {
        if (room.status !== 'playing') return this.fail(res, 409, '当前不在对局中。'), true;
        try {
          this.submitFromMember(room, member, 'surrender');
        } catch (error) {
          return this.fail(res, 400, error.message), true;
        }
        this.json(res, 200, this.stateFor(room, member));
        return true;
      }

      this.fail(res, 404, '接口不存在。');
      return true;
    } catch (error) {
      if (!res.headersSent) this.fail(res, 400, error.message || '请求失败。');
      else {
        try {
          res.end();
        } catch {}
      }
      return true;
    }
  }

  openEvents(req, res, room, member) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    });
    res.write('retry: 1500\n\n');
    const client = {room, res, memberId: member.id, ping: null};
    client.ping = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        this.closeClient(client);
      }
    }, 20000);
    client.ping.unref?.();
    room.subscribers.add(client);
    const initial = this.stateFor(room, member);
    res.write(`data: ${JSON.stringify(initial)}\n\n`);
    req.on('close', () => {
      clearInterval(client.ping);
      room.subscribers.delete(client);
    });
    res.on('error', () => {
      clearInterval(client.ping);
      room.subscribers.delete(client);
    });
  }

  roomSummary() {
    return [...this.rooms.values()].map(room => ({
      code: room.code,
      status: room.status,
      capacity: room.capacity,
      players: room.members.length,
      startedAt: room.startedAt,
      finishedAt: room.finishedAt,
    }));
  }
}

export {cleanName, cleanDeck, memberView};
