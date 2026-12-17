import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deal,setup,investigate,play,nextOwnTurn} from './fixtures.mjs';
const {Match} = Duel;
const encounter=(a,t,...extras)=>investigate(setup(
  deal([1,8,9,a,...extras],[3,6,12,t]),[[1,0,0]]
));

const canInvestigate=g=>g.request.options.some(o=>o.action==='investigate');

test('每回合一次调查：非法输入不计次，失败回库不返还，布置仍可继续',()=>{
  const g=setup(deal([1,8,9,-16],[3,6,12,25]),[[1,0,0]]);
  assert.equal(g.investigationUsed,false);
  assert.throws(()=>g.submit([1000]));
  assert.equal(g.investigationUsed,false);
  investigate(g);
  assert.equal(g.request.kind,'play');
  assert.equal(g.investigationUsed,true);
  assert.ok(g.players[0].deck.some(c=>c.id===16&&c.blood));
  assert.equal(canInvestigate(g),false);
  assert.throws(()=>investigate(g));
  play(g,'place',0,0);
  play(g,'place',1,0);
  assert.equal(canInvestigate(g),false);
  g.submit([0]);
  assert.equal(g.turn.id,1);
  assert.equal(g.investigationUsed,false);
  assert.ok(canInvestigate(g));
  g.submit([0]);
  assert.equal(g.turn.id,0);
  assert.equal(g.investigationUsed,false);
  assert.ok(canInvestigate(g));
});

test('成功取得奖励后不能再调查，恢复存档保留次数，旧规则存档明确拒绝',()=>{
  const g=investigate(setup(deal([1,8,9,3],[1,6,12])));
  g.submit([]);
  assert.equal(g.request.kind,'play');
  assert.equal(g.turn.hand.length,7);
  assert.ok(g.investigationUsed);
  assert.equal(canInvestigate(g),false);
  const restored=Match.restore(g.save());
  assert.ok(restored.investigationUsed);
  assert.deepEqual(restored.request,g.request);
  const oldSave=g.save();delete oldSave.rulesVersion;
  assert.throws(()=>Match.restore(oldSave),/规则已更新/);
  nextOwnTurn(restored);
  assert.ok(canInvestigate(restored));
});

test('效果改查和接替调查牌属于同一次调查',()=>{
  const redirect=encounter(8,25);
  assert.match(redirect.request.text,/改查/);
  assert.ok(redirect.investigationUsed);
  redirect.submit([0]);
  assert.equal(redirect.request.kind,'support');
  assert.equal(redirect.inv.field.index,1);
  redirect.submit([]);
  assert.equal(redirect.request.kind,'play');
  assert.equal(canInvestigate(redirect),false);
  const swap=encounter(1,1,3);
  assert.match(swap.request.text,/接替调查/);
  swap.submit([0]);
  assert.equal(swap.request.kind,'continue');
  assert.ok(swap.investigationUsed);
  swap.submit([0]);
  assert.equal(swap.request.kind,'support');
  swap.submit([]);
  assert.equal(swap.request.kind,'play');
  assert.equal(canInvestigate(swap),false);
});
test('起手牌、非法操作、计时和补牌',()=>{
  const g=deal([1],[1],[1],[1]);
  assert.deepEqual(g.order.map(p=>p.hand.length),[2,3,4,5]);
  assert.ok(g.request.options.every(o=>o.action!=='investigate'));
  assert.throws(()=>g.submit([1000]));
  assert.equal(g.history.length,0);
  setup(g);
  assert.deepEqual(g.players.map(p=>p.hand.length),[5,5,5,5]);
  play(g,'place',0,0,0,40000);
  assert.equal(g.turn.bank,290000);
  assert.equal(g.turn.fields[0].mis[0].known,false);
  g.submit('timeout');
  assert.equal(g.turn,g.order[1]);
});
test('出题后放先查，识破后才可中断，血染现场藏匿回手',()=>{
  const g=investigate(setup(deal([1,2,3,-13],[1,2,3,25,1]),[[1,0,0],[1,0,0]]));
  assert.match(g.request.text,/现场藏匿/);
  g.submit([]); // Keep the lower misdirection on the table.
  assert.equal(g.request.kind,'continue');
  assert.equal(g.grave[0].id,1);
  g.submit([1]);
  assert.equal(g.players[1].fields[0].mis[0].id,25);
  assert.equal(g.players[0].hand.at(-1).id,13);
  assert.equal(g.winner,null);
  assert.ok(g.investigationUsed);
  assert.equal(canInvestigate(g),false);
});
test('失败不触发主动中断，血染调查牌仍入墓',()=>{
  const g=encounter(-13,25);
  assert.equal(g.winner.id,1);
  assert.equal(g.grave[0].id,13);
});
test('误导失败保持正面，在所属回合翻回且仍已知',()=>{
  const g=encounter(16,25);
  const t=g.players[1].fields[0].mis[0];
  assert.ok(t.up&&t.known);
  g.submit([0]);
  assert.ok(!t.up&&t.known);
});
test('批量佐证保留手牌并强制取得对方牌库奖励',()=>{
  const g=investigate(setup(deal([1,8,9,1,-16,7],[3,10,11])));
  const support=g.turn.hand[0];
  assert.throws(()=>g.submit([0,0]));
  g.submit([0,1]);
  assert.equal(g.events.filter(e=>e.text.includes('佐证')).length,1);
  assert.equal(g.turn.hand.length,7);
  assert.ok(g.turn.hand.includes(support));
  assert.ok(g.turn.hand.slice(-3).every(c=>c.owner===1));
  assert.equal(g.grave.length,2);
  assert.equal(g.players[1].deck.length,9);
});
test('零张佐证无展示事件，超时后结算并跳到下一人',()=>{
  const g=investigate(setup(deal([1,2,3,16],[1,2,3])));
  g.submit('timeout');
  assert.equal(g.events.filter(e=>e.text.includes('佐证')).length,0);
  assert.equal(g.turn.id,1);
  assert.equal(g.grave.length,1);
});
test('血染转手后入墓由携带入局者败北',()=>{
  const g=setup(deal([1,8,9,3],[1,6,12,11,7,8,9,10,-16]));
  investigate(g);
  g.submit([]);
  assert.equal(g.turn.hand[4].id,16);
  nextOwnTurn(g);
  investigate(g,4,1,1);
  g.submit([]);
  assert.equal(g.winner.id,0);
  assert.match(g.players[1].dead,/血染/);
});
test('最后一个现场被破，奖励和血染调查牌入墓均被截断',()=>{
  const g=setup(deal([7,8,9,3,3,-1],[1,1,1]));
  for(let i=0;i<3;i++){
    if(i)nextOwnTurn(g);
    investigate(g,0,1,i);g.submit([]);
  }
  assert.equal(g.winner.id,0);
  assert.equal(g.grave.length,5);
  assert.equal(g.inv.attack.blood,true);
  assert.equal(g.players[1].deck.length,6);
});
test('空库只在回合末检查毕业',()=>{
  const g=setup(deal([1],[1]));
  const p=g.turn;
  g.draw(p,100);
  assert.ok(!p.dead);
  g.bottom(p.hand[0],p);
  g.submit([0]);
  assert.ok(!p.dead);
  g.submit([0]);
  g.draw(p,1);
  g.submit([0]);
  assert.match(p.dead,/毕业/);
});
test('假死与假活能救回将入墓的血染牌',()=>{
  const g=encounter(-13,25,4);
  assert.match(g.request.text,/假死与假活/);
  assert.equal(g.request.rescue.fatal,true,'自己的血染牌入墓必须给出淘汰风险提示');
  assert.equal(g.request.rescue.target.owner,0);
  assert.equal(g.request.rescue.target.blood,true);
  g.submit([0]);
  assert.equal(g.winner,null);
  assert.equal(g.grave[0].id,4);
  assert.ok(g.turn.hand.at(-1).blood);
});
test('同时触发由调查者排序，先捕获可覆盖回库',()=>{
  const g=encounter(-32,-17);
  assert.equal(g.request.kind,'order');
  const reverse=Match.restore(g.save());
  g.submit([0,1]);g.submit([1]);
  assert.ok(g.turn.hand.some(c=>c.id===17));
  reverse.submit([1,0]);
  assert.equal(reverse.players[1].deck.at(-1).id,17);
  assert.equal(reverse.request.kind,'continue');
});
test('血染移用真实文书整列移除，不给奖励',()=>{
  const g=encounter(-23,25);
  assert.equal(g.winner.id,1);
  const kill=investigate(setup(deal([1,2,3,-23],[-8,9,10,25,25]),[[1,0,0],[1,0,0]]));
  assert.equal(kill.winner.id,0);
  assert.equal(kill.grave.length,3);
  assert.equal(kill.players[1].deck.length,10);
  assert.equal(kill.players[1].fields[0].center,null);
});
test('血染密文未支付时留场翻回，已知记录保留',()=>{
  const g=investigate(setup(deal([16,16,16,3],[1,2,3,-38]),[[1,0,0]]));
  const c=g.players[1].fields[0].mis[0];
  assert.ok(!c.up&&c.known);
  assert.equal(g.grave.length,1);
});
test('回合外重排保持中心，拒绝重复选牌',()=>{
  const g=setup(deal([1,7,8,-6,5],[3,7,8,25]),[[0,0,0],[0,1,0]]);
  g.submit([0]);investigate(g,0,0);
  assert.equal(g.request.kind,'move');
  assert.throws(()=>g.submit([[0],[0],[]]));
  g.submit([[],[],[1,0]]);
  assert.deepEqual(g.players[0].fields[2].mis.map(c=>c.id),[5,6]);
  assert.equal(g.players[0].fields[2].center.id,8);
  assert.equal(g.turn.id,1);
});
test('提前投降后保留原牌，跳过死者且可以调查其现场',()=>{
  const g=setup(deal([1,2,3],[1,2,3],[1,2,3]));
  g.submit('surrender');
  assert.equal(g.players[0].hand.length,5);
  assert.ok(g.request.options.some(o=>o.action==='investigate'&&o.seat===0));
  assert.notEqual(g.turn.id,0);
});
