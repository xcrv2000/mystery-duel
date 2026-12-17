import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OnlineHub} from '../server/online.mjs';
import {createProductionServer} from '../server/http-server.mjs';

const TOKEN_A = 'a'.repeat(48);
const TOKEN_B = 'b'.repeat(48);
const TOKEN_C = 'c'.repeat(48);
const starter = [1, 6, 7, 12, 17, 26, 32, 34, 35, 38];
const makeDeck = () =>
  starter.flatMap(id => [{id, blood: false}, {id, blood: false}]);

async function withServer(options, run) {
  const hub = new OnlineHub({botDelayMs: 5, ...options});
  const server = createProductionServer({basePath: '/mystery-duel', hub});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/mystery-duel`;
  try {
    await run({base, hub});
  } finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }
}

async function call(base, path, {token, method = 'GET', body} = {}) {
  if (path.endsWith('/answer') && body && !('requestId' in body)) {
    const current=await call(base,path.slice(0,-7),{token});
    body={...body,requestId:current.data.requestId};
  }
  const headers = {Accept: 'application/json'};
  if (token) headers['X-Player-Token'] = token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {}
  return {status: response.status, data, headers: response.headers};
}

function payload(name, avatar = 0) {
  return {
    name,
    avatar,
    capacity: 2,
    deck: makeDeck(),
    deckName: '测试卡组',
    cardBack: 'classic',
  };
}

async function newRoom(base, token = TOKEN_A, state = payload('甲')) {
  const result = await call(base, '/api/online/rooms', {token, method: 'POST', body: state});
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.kind, 'lobby');
  return result.data;
}

async function join(base, code, token, name, avatar = 1) {
  const result = await call(base, `/api/online/rooms/${code}/join`, {
    token,
    method: 'POST',
    body: payload(name, avatar),
  });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  return result.data;
}

async function prepareTwoHumans(base) {
  const room = await newRoom(base);
  await join(base, room.code, TOKEN_B, '乙');
  for (const token of [TOKEN_A, TOKEN_B]) {
    const result = await call(base, `/api/online/rooms/${room.code}/ready`, {
      token,
      method: 'POST',
      body: {ready: true},
    });
    assert.equal(result.status, 200);
  }
  return room.code;
}

async function state(base, token, code) {
  const result = await call(base, `/api/online/rooms/${code}`, {token});
  assert.equal(result.status, 200, JSON.stringify(result.data));
  return result.data;
}

async function activeToken(base, code, tokens) {
  for (const token of tokens) {
    const current = await state(base, token, code);
    if (current.clock?.active) return token;
  }
  return null;
}

async function waitFor(fn, {timeout = 1500, interval = 10} = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await fn();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  return null;
}

test('生产入口提供严格 CSP、路径前缀，并隐藏开发工具页面', async () => {
  await withServer({}, async ({base}) => {
    const index = await fetch(base + '/');
    assert.equal(index.status, 200);
    assert.equal(index.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.match(index.headers.get('content-security-policy'), /style-src 'self'/);
    assert.match(index.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(index.headers.get('x-frame-options'), 'DENY');
    assert.equal((await fetch(base + '/review.html')).status, 404);
    assert.equal((await fetch(base + '/mask-editor.html')).status, 404);
    assert.equal((await fetch(base + '/api/review-state')).status, 404);
    assert.equal((await fetch(base + '/../../README.md')).status, 404);
    assert.equal((await fetch(base + '/api/online/health')).status, 200);
    for(const file of ['The Best Is Yet to Come · Frank Sinatra .m4a','What a Wonderful World · Louis Armstrong .m4a'])
      assert.equal((await fetch(base+'/audio/music/'+encodeURIComponent(file))).status,404);
  });
  await withServer({}, async ({base}) => {
    const root = base.replace(/\/mystery-duel$/, '');
    const redirect = await fetch(root + '/mystery-duel', {redirect: 'manual'});
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), '/mystery-duel/');
  });
});

test('新增牌背可从生产前缀加载，经创建、加入和换卡组后保留到所有玩家视角', async () => {
  await withServer({}, async ({base, hub}) => {
    const backs = globalThis.MYSTERY_CARD_BACKS.filter(back => back.image);
    for (const back of backs) {
      const image = await fetch(base + '/' + back.image);
      assert.equal(image.status, 200);
      assert.equal(image.headers.get('content-type'), 'image/png');
      assert.ok((await image.arrayBuffer()).byteLength > 1000);
    }
    const tokens = [TOKEN_A, TOKEN_B, TOKEN_C];
    const room = await newRoom(base, TOKEN_A, {...payload('甲'), capacity: 3, cardBack: backs[0].id});
    const endpoint = `/api/online/rooms/${room.code}`;
    for (let i = 1; i < tokens.length; i++) {
      const joined = await call(base, endpoint + '/join', {
        token: tokens[i], method: 'POST', body: {...payload('玩家' + i, i), cardBack: backs[i].id},
      });
      assert.equal(joined.status, 200);
    }
    for (const back of [...backs, {id: 'unknown'}, backs[0]]) {
      const changed = await call(base, endpoint + '/loadout', {
        token: TOKEN_A, method: 'POST', body: {...payload('甲'), cardBack: back.id},
      });
      assert.equal(changed.status, 200);
      assert.equal(hub.rooms.get(room.code).members[0].cardBack, back.id === 'unknown' ? 'classic' : back.id);
    }
    for (const token of tokens) await call(base, endpoint + '/ready', {token, method: 'POST', body: {ready: true}});
    assert.equal((await call(base, endpoint + '/start', {token: TOKEN_A, method: 'POST'})).status, 200);
    for (let i = 0; i < tokens.length; i++) {
      const current = await state(base, tokens[i], room.code);
      assert.equal(current.view.players[0].back, backs[i].id);
      assert.deepEqual(current.view.players.map(player => player.back).sort(), backs.map(back => back.id).sort());
    }
  });
});

test('两名真人各自只能看到合法视野，未行动者不能提交', async () => {
  await withServer({}, async ({base}) => {
    const code = await prepareTwoHumans(base);
    const started = await call(base, `/api/online/rooms/${code}/start`, {
      token: TOKEN_A,
      method: 'POST',
    });
    assert.equal(started.status, 200);
    assert.equal(started.data.kind, 'game');
    // Setup visits seat 1 first, so B has the active request.
    const viewA = await state(base, TOKEN_A, code);
    const viewB = await state(base, TOKEN_B, code);
    assert.equal(viewB.clock.active, true);
    assert.equal(viewA.clock.active, false);
    assert.equal(viewB.view.request.seat, 0);
    assert.equal(viewB.view.request.options.length > 0, true);
    assert.equal(viewA.view.request.options.length, 0);
    assert.equal(viewA.view.request.text, '');
    for (const player of viewA.view.players) {
      if (player.id === 0) {
        assert.ok(player.hand.every(card => Number.isInteger(card.id)));
        assert.ok(player.fields.every(field => Number.isInteger(field.center.id)));
      } else {
        assert.ok(player.hand.length > 0);
        assert.ok(player.hand.every(card => !('id' in card)));
        assert.ok(player.deck.every(card => !('id' in card)));
        assert.ok(player.fields.every(field => !('id' in field.center)));
        assert.ok(player.hand.every(card => card.key < 0));
      }
    }
    assert.ok(viewA.view.events.every(event=>event.type==='draw' && event.cards.length===0),
      '初始日志只有公开补牌张数，不含暗牌牌面');
    assert.equal('config' in viewA.view, false);
    assert.equal('history' in viewA.view, false);
    // A may not answer B's request.
    const wrong = await call(base, `/api/online/rooms/${code}/answer`, {
      token: TOKEN_A,
      method: 'POST',
      body: {answer: [0]},
    });
    assert.equal(wrong.status, 400);
    assert.match(wrong.data.error, /还没有轮到你/);
    const revision = (await state(base, TOKEN_A, code)).revision;
    // Invalid choices do not advance the game.
    const invalid = await call(base, `/api/online/rooms/${code}/answer`, {
      token: TOKEN_B,
      method: 'POST',
      body: {answer: [9999]},
    });
    assert.equal(invalid.status, 400);
    const after = await state(base, TOKEN_A, code);
    assert.equal(after.revision, revision);
    assert.equal(after.view.request.seat, 1);
    // End B's setup; then A gets the active request.
    const endB = await call(base, `/api/online/rooms/${code}/answer`, {
      token: TOKEN_B,
      method: 'POST',
      body: {answer: [0]},
    });
    assert.equal(endB.status, 200);
    const hostTurn = await waitFor(async () => {
      const current = await state(base, TOKEN_A, code);
      return current.clock?.active ? current : null;
    });
    assert.ok(hostTurn, 'A should become active after B ends setup');
    assert.equal(hostTurn.view.request.seat, 0);
    assert.equal(hostTurn.view.request.kind, 'setup');
  });
});

test('房间可以通过 SSE 主动推送，且事件不包含玩家身份令牌', async () => {
  await withServer({}, async ({base}) => {
    const code = await prepareTwoHumans(base);
    await call(base, `/api/online/rooms/${code}/start`, {token: TOKEN_A, method: 'POST'});
    const controller = new AbortController();
    const response = await fetch(base + `/api/online/rooms/${code}/events`, {
      headers: {'X-Player-Token': TOKEN_A, Accept: 'text/event-stream'},
      signal: controller.signal,
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/event-stream/);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    while (!text.includes('data:')) {
      const {value, done} = await reader.read();
      if (done) break;
      text += decoder.decode(value, {stream: true});
    }
    controller.abort();
    assert.match(text, /retry: 1500/);
    const line = text.split('\n').find(entry => entry.startsWith('data: '));
    const payload = JSON.parse(line.slice(6));
    assert.equal(payload.kind, 'game');
    assert.equal(payload.view.request.options.length, 0);
    assert.equal(JSON.stringify(payload).includes(TOKEN_A), false);
  });
});

test('房主可以补齐机器人，机器人会自动完成出题', async () => {
  await withServer({}, async ({base}) => {
    const room = await newRoom(base);
    const add = await call(base, `/api/online/rooms/${room.code}/bots`, {
      token: TOKEN_A,
      method: 'POST',
      body: {action: 'add'},
    });
    assert.equal(add.status, 200);
    assert.equal(add.data.members.length, 2);
    const ready = await call(base, `/api/online/rooms/${room.code}/ready`, {
      token: TOKEN_A,
      method: 'POST',
      body: {ready: true},
    });
    assert.equal(ready.status, 200);
    const start = await call(base, `/api/online/rooms/${room.code}/start`, {
      token: TOKEN_A,
      method: 'POST',
    });
    assert.equal(start.status, 200);
    const hostTurn = await waitFor(async () => {
      const current = await state(base, TOKEN_A, room.code);
      return current.clock?.active ? current : null;
    });
    assert.ok(hostTurn, 'bot should automatically finish its setup');
    assert.equal(hostTurn.view.request.kind, 'setup');
    assert.equal(hostTurn.view.players[0].name, '甲');
    const bot = hostTurn.view.players.find(player => player.name !== '甲');
    assert.ok(bot);
    assert.ok(bot.hand.every(card => !('id' in card)));
    const finish = await call(base, `/api/online/rooms/${room.code}/answer`, {
      token: TOKEN_A,
      method: 'POST',
      body: {answer: [0]},
    });
    assert.equal(finish.status, 200);
  });
});

test('每个响应窗口由服务端计时，超时后自动采用默认行动', async () => {
  await withServer({responseMs: 20}, async ({base, hub}) => {
    const code = await prepareTwoHumans(base);
    const started = await call(base, `/api/online/rooms/${code}/start`, {
      token: TOKEN_A,
      method: 'POST',
    });
    assert.equal(started.status, 200);
    const room = hub.rooms.get(code);
    // The real first-turn clock is 30s + the 300s long-think bank. Empty the
    // bank only in this test so the timeout path can be exercised quickly.
    for (const player of room.match.players) player.bank = 0;
    clearTimeout(room.timer);
    hub.schedule(room);
    const timedOut = await waitFor(async () => {
      return room.match.events.some(event => event.text.includes('操作超时')) ? room : null;
    }, {timeout: 1000, interval: 5});
    assert.ok(timedOut, 'server timer should submit a timeout');
    assert.ok(timedOut.match.history.some(([answer]) => answer === 'timeout'));
  });
});

test('共享房间卡组选择校验权限、取消真人准备，并支持房主配置机器人', async()=>{
  await withServer({},async({base,hub})=>{
    const room=await newRoom(base);
    await join(base,room.code,TOKEN_B,'乙');
    const path=`/api/online/rooms/${room.code}`;
    await call(base,path+'/ready',{token:TOKEN_B,method:'POST',body:{ready:true}});
    const changed=await call(base,path+'/loadout',{token:TOKEN_B,method:'POST',body:{...payload('乙'),deckName:'换过的卡组'}});
    assert.equal(changed.status,200);
    assert.equal(changed.data.members.find(m=>m.name==='乙').ready,false);
    const target=hub.rooms.get(room.code).members[0];
    const denied=await call(base,path+'/loadout',{token:TOKEN_B,method:'POST',body:{...payload('篡改'),memberId:target.id}});
    assert.equal(denied.status,403);
    const invalid=await call(base,path+'/loadout',{token:TOKEN_B,method:'POST',body:{deck:[]}});
    assert.equal(invalid.status,400);
    assert.equal(hub.rooms.get(room.code).members[1].deckName,'换过的卡组');
    await call(base,path+'/leave',{token:TOKEN_B,method:'POST'});
    const added=await call(base,path+'/bots',{token:TOKEN_A,method:'POST',body:{action:'add'}});
    const bot=added.data.members.find(m=>m.bot);
    const configured=await call(base,path+'/loadout',{token:TOKEN_A,method:'POST',body:{...payload('电脑'),memberId:bot.id,deckIndex:2}});
    assert.equal(configured.status,200);
    assert.equal(configured.data.members.find(m=>m.bot).deckIndex,2);
  });
});

test('重复或缺失窗口编号的答案不能变成下一次布置',async()=>{
  await withServer({},async({base,hub})=>{
    const code=await prepareTwoHumans(base);
    await call(base,`/api/online/rooms/${code}/start`,{token:TOKEN_A,method:'POST'});
    const token=await activeToken(base,code,[TOKEN_A,TOKEN_B]);
    const before=await state(base,token,code);
    const answer=[before.view.request.options.findIndex(o=>o.action==='place')];
    assert.ok(answer[0]>=0);
    const path=`/api/online/rooms/${code}/answer`;
    const sent=await call(base,path,{token,method:'POST',body:{answer,requestId:before.requestId}});
    assert.equal(sent.status,200);
    const count=hub.rooms.get(code).match.history.length;
    const replay=await call(base,path,{token,method:'POST',body:{answer,requestId:before.requestId}});
    assert.equal(replay.status,400);
    assert.match(replay.data.error,/行动窗口已结束/);
    const missing=await call(base,path,{token,method:'POST',body:{answer,requestId:null}});
    assert.equal(missing.status,400);
    assert.equal(hub.rooms.get(code).match.history.length,count);
  });
});

test('对局结束时写入服务端日志，并把最终结果留在房间里', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'duel-online-data-'));
  try {
    await withServer({dataDir}, async ({base, hub}) => {
      const code = await prepareTwoHumans(base);
      const start = await call(base, `/api/online/rooms/${code}/start`, {
        token: TOKEN_A,
        method: 'POST',
      });
      assert.equal(start.status, 200);
      const end = await call(base, `/api/online/rooms/${code}/surrender`, {
        token: TOKEN_A,
        method: 'POST',
      });
      assert.equal(end.status, 200, JSON.stringify(end.data));
      assert.equal(end.data.kind, 'finished');
      assert.equal(end.data.view.winner.name, '乙');
      assert.ok(hub.rooms.get(code).finishedAt);
      const files = fs.readdirSync(dataDir).filter(name => name.startsWith('game-'));
      assert.equal(files.length, 1);
      const record = JSON.parse(fs.readFileSync(path.join(dataDir, files[0]), 'utf8'));
      assert.equal(record.winner.name, '乙');
      assert.equal(record.players.length, 2);
      assert.ok(Array.isArray(record.history));
      assert.ok(Array.isArray(record.events));
      assert.ok(record.events.some(event => event.type === 'win'));
    });
  } finally {
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
});

test('任意席位的玩家投降都会保留对局并记录淘汰原因', async () => {
  await withServer({}, async ({base}) => {
    const room = await newRoom(base, TOKEN_A, {...payload('甲'), capacity: 3});
    await join(base, room.code, TOKEN_B, '乙');
    await join(base, room.code, TOKEN_C, '丙');
    for (const token of [TOKEN_A, TOKEN_B, TOKEN_C]) {
      const ready = await call(base, `/api/online/rooms/${room.code}/ready`, {
        token,
        method: 'POST',
        body: {ready: true},
      });
      assert.equal(ready.status, 200);
    }
    const start = await call(base, `/api/online/rooms/${room.code}/start`, {
      token: TOKEN_A,
      method: 'POST',
    });
    assert.equal(start.status, 200);
    // Everyone ends setup.
    for (let i = 0; i < 3; i++) {
      const token = await activeToken(base, room.code, [TOKEN_A, TOKEN_B, TOKEN_C]);
      assert.ok(token, 'one of the three humans should have the setup request');
      const current = await state(base, token, room.code);
      if (current.view.request.kind === 'setup') {
        const ended = await call(base, `/api/online/rooms/${room.code}/answer`, {
          token,
          method: 'POST',
          body: {answer: [0]},
        });
        assert.equal(ended.status, 200);
      }
    }
    const active = await activeToken(base, room.code, [TOKEN_A, TOKEN_B, TOKEN_C]);
    const candidates = [TOKEN_A, TOKEN_B, TOKEN_C].filter(token => token !== active);
    const victim = candidates[0];
    const before = await state(base, TOKEN_A, room.code);
    const victimName = victim === TOKEN_A ? '甲' : victim === TOKEN_B ? '乙' : '丙';
    const surrendered = await call(base, `/api/online/rooms/${room.code}/surrender`, {
      token: victim,
      method: 'POST',
    });
    assert.equal(surrendered.status, 200, JSON.stringify(surrendered.data));
    const after = await state(base, TOKEN_A, room.code);
    const dead = after.view.players.find(player => player.name === victimName);
    assert.ok(dead.dead.includes('主动投降'));
    assert.ok(after.view.request, 'the remaining game continues');
    assert.ok(before.view.players.length === 3);
  });
});
