import { test } from 'node:test';
import assert from 'node:assert/strict';
import {play, investigate} from './fixtures.mjs';
import '../game/tutorial.js';

const { Tutorial } = Duel;
const start = () => Tutorial.start('玩家', 0);

function lastTurn(n = 1) {
  const g = start();
  for (let i = 0; i < n; i++) play(g, 'place', i % 3, 0);
  g.submit([0]);
  assert.equal(g.request.kind, 'refill');
  assert.equal(g.refillCount, n + 1);
  assert.equal(g.players[0].hand.length, 5);
  g.submit([0]);
  return g;
}
function zones(g) {
  return [...g.grave, ...g.players.flatMap(p=>[
    ...p.hand,...p.deck,...p.fields.flatMap(f=>[f.center,...f.mis])
  ]),g.inv?.attack].filter(Boolean).map(c=>c.key).sort((a,b)=>a-b);
}
function checkCenter(g) {
  investigate(g,2,1,1);
  for(const target of [7,16]) {
    assert.equal(g.request.kind,'continue');
    assert.equal(g.inv.target.id,target);
    g.submit([0]);
  }
  assert.equal(g.request.kind,'support');
  assert.equal(g.inv.target.id,34);
  assert.ok(g.inv.target.blood);
}

test('教程开局保留暗牌，允许自由选择自己的出题现场',()=>{
  const g = start();
  assert.equal(g.request.kind,'setup');
  assert.equal(g.request.seat,0);
  assert.equal(g.turn,null);
  assert.deepEqual(g.players.map(p=>p.hand.length),[4,1]);
  assert.ok(g.request.options.every(o=>o.action==='end'||o.action==='place'&&o.seat===0));
  assert.ok(g.players[1].fields.flatMap(f=>[f.center,...f.mis]).every(c=>!c.up&&!c.known));
  const card=g.players[0].hand[2];
  play(g,'place',2,0,2);
  g.submit([0]);
  assert.equal(g.players[0].fields[2].mis[0],card);
  assert.equal(g.players[0].hand.length,5);
  assert.equal(g.players[0].deck.length,11);
  g.submit([0]);
  assert.equal(g.players[0].fields[2].mis[0],card);
});

test('出题布置 1 至 4 张均可跳转。回合开始实抽最后 5 张，全部敌方现场公开',()=>{
  for(let i=1;i<=4;i++){
    const g=lastTurn(i);
    assert.equal(g.turn.id,0);
    assert.equal(g.request.kind,'play');
    assert.equal(g.placed,i);
    assert.equal(g.turn.deck.length,0);
    assert.equal(g.turn.hand.length,5);
    assert.equal(g.turn.dead,'');
    assert.ok(g.players[1].fields.every(f=>f.mis.length && [f.center,...f.mis].every(c=>c.up&&c.known)));
    assert.deepEqual(zones(g),Array.from({length:40},(_,i)=>i+1));
    checkCenter(g);
    g.submit([1,2]);
    assert.equal(g.winner.id,0);
    assert.equal(g.request,null);
    assert.match(g.players[1].dead,/血染/);
    assert.equal(g.players[0].hand.length,4);
    assert.deepEqual(zones(g),Array.from({length:40},(_,i)=>i+1));
  }
});

test('穷举所有调查牌、目标和佐证组合，仅普通调查牌配合两种必要佐证可获胜',()=>{
  const initial=lastTurn();
  const winners=[];
  for (let card=0;card<5;card++) for(let f=0;f<3;f++){
    const g=initial.retry();
    investigate(g,card,1,f);
    while(g.request?.kind==='continue')g.submit([0]);
    if (g.request?.kind==='support') {
      for(let mask=0;mask<16;mask++){
        const branch=Tutorial.restore(g.save());
        const support=branch.turn.hand.flatMap((_,i)=>mask&(1<<i)?[i]:[]);
        branch.submit(support);
        if(branch.winner?.id===0)winners.push([card,f,support]);
        else if (!branch.winner) {
          assert.equal(branch.request.kind,'play');
          branch.submit([0]);
          assert.equal(branch.winner.id,1);
        }
      }
    } else if(!g.winner) {
      assert.equal(g.request.kind,'play');
      assert.ok(!g.request.options.some(o=>o.action==='investigate'));
      g.submit([0]);
      assert.equal(g.winner.id,1);
    } else assert.equal(g.winner.id,1);
  }
  assert.equal(winners.length,4);
  assert.ok(winners.every(([c,f,s])=>c===2 && f===1 && s.includes(1) && s.includes(2)));
});

test('结束回合毕业，失败可重试，中断不返还次数，血染调查牌实际入墓才失败',()=>{
  const g=lastTurn(3);
  g.submit([0]);
  assert.match(g.players[0].dead,/毕业/);
  const retry=g.retry();
  assert.equal(retry.placed,3);
  investigate(retry,2,1,1);
  retry.submit([1]);
  assert.match(retry.feedback(),/中断/);
  assert.ok(!retry.request.options.some(o=>o.action==='investigate'));
  const blood=retry.retry();
  investigate(blood,1,1,1);
  blood.submit([0]);
  assert.match(blood.players[0].dead,/血染/);
  assert.equal(blood.winner.id,1);
  assert.equal(blood.retry().players[0].hand.length,5);
});
