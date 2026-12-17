import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deal,setup,investigate,play,nextOwnTurn} from './fixtures.mjs';
import {projectMatch} from '../server/view.mjs';
import '../game/rule-hints.js';

const attack=(g,id,seat,field=0)=>investigate(g,g.players[g.request.seat].hand.findIndex(card=>card.id===id),seat,field);
const keys=cards=>cards.map(card=>card.key).sort((a,b)=>a-b);
function checkCards(g){
  const cards=[...g.grave,...g.players.flatMap(p=>[...p.hand,...p.deck,...p.fields.flatMap(f=>[f.center,...f.mis])]),g.inv?.attack].filter(Boolean);
  assert.equal(cards.length,g.players.length*20);assert.equal(new Set(keys(cards)).size,cards.length);
}
const redeploy=blood=>{
  const g=setup(deal([1,7,8,blood?-6:6,5],[3,7,8,25]),[[0,0,0],[0,1,0]]);
  g.submit([0]);return investigate(g,0,0);
};

test('普通伪造死亡时间可跨全部现场重排，中心和回合保持不变',()=>{
  const g=redeploy(false),centers=keys(g.players[0].fields.map(f=>f.center));
  assert.equal(g.request.kind,'move');assert.equal(g.request.groups.length,3);
  assert.throws(()=>g.submit([[0],[0],[]]));
  g.submit([[],[],[1,0]]);
  assert.deepEqual(keys(g.players[0].fields.map(f=>f.center)),centers);
  assert.deepEqual(g.players[0].fields[2].mis.map(card=>card.id),[5,6]);
  assert.equal(g.turn.id,1);assert.equal(g.investigationUsed,true);checkCards(g);
});

test('血染伪造死亡时间收回全部误导，允许原手牌、回收牌及零张布置',()=>{
  const g=redeploy(true),me=g.players[0],centers=keys(me.fields.map(f=>f.center));
  assert.equal(g.request.kind,'redeploy');assert.equal(g.request.seat,0);assert.equal(g.turn.id,1);
  assert.equal(projectMatch(g,0).request.kind,'redeploy');
  assert.ok(projectMatch(g,0).request.options.some(option=>option.action==='place'&&option.seat===0));
  assert.deepEqual(projectMatch(g,1).request.options,[],'回合外重新布置的手牌选项只发给布置者');
  assert.ok(projectMatch(g,1).players[1].hand.every(card=>!card.id),'收回后的误导仍是对手不可见的手牌');
  assert.ok(me.fields.every(f=>f.mis.length===0));
  assert.equal(me.hand.length,7);
  assert.ok(g.request.options.every(option=>option.action==='end'||option.action==='place'&&option.seat===0));
  const original=me.hand.find(card=>![5,6].includes(card.id));
  const oldKey=original.key;
  g.submit([g.request.options.findIndex(option=>option.key===oldKey&&option.field===2)]);
  assert.equal(g.request.kind,'redeploy');assert.ok(me.fields[2].mis.some(card=>card.key===oldKey));
  const recalled=me.hand.find(card=>card.id===6&&card.blood);
  g.submit([g.request.options.findIndex(option=>option.key===recalled.key&&option.field===0)]);
  g.submit([0]);
  assert.equal(g.turn.id,1);assert.equal(g.request.seat,1);assert.equal(g.request.kind,'play');
  assert.equal(g.investigationUsed,true);assert.deepEqual(keys(me.fields.map(f=>f.center)),centers);checkCards(g);
  const zero=redeploy(true);zero.submit([0]);
  assert.ok(zero.players[0].fields.every(f=>f.mis.length===0));assert.equal(zero.turn.id,1);checkCards(zero);
  const timeout=redeploy(true);timeout.submit('timeout');assert.equal(timeout.turn.id,1);checkCards(timeout);
});

function lockedSite(blood){
  const g=deal([1,8,9,16,1,25],[3,6,9,blood?-12:12,16,1,5],[3,6,9,blood?-12:12,16,1,5]);
  const defender=g.order.at(-1).id,middle=g.order[1].id;
  setup(g,[[defender,0,0]]);attack(g,16,defender);
  return {g,defender,middle,field:g.players[defender].fields[0]};
}
test('普通假密室允许调查但拒绝佐证，到现场主人下一回合开始才解除',()=>{
  const {g,defender,middle,field}=lockedSite(false);
  assert.equal(field.supportLocked,true);assert.equal(field.locked,false);
  assert.ok(field.mis.some(card=>card.id===12));
  assert.equal(projectMatch(g,0).players[defender].fields[0].supportLocked,true);
  g.submit([0]);assert.equal(g.turn.id,middle);assert.equal(field.supportLocked,true);
  attack(g,12,defender);assert.equal(g.request.kind,'continue');g.submit([0]);
  assert.equal(g.request.kind,'support');assert.equal(g.request.supportBlocked,true);
  assert.equal(g.request.max,0);assert.deepEqual(g.request.options,[]);
  assert.equal(projectMatch(g,middle).request.supportBlocked,true,'联机调查者收到佐证封锁状态');
  assert.throws(()=>g.submit([0]));g.submit([]);
  assert.ok(field.center);assert.equal(g.request.kind,'play');assert.equal(field.supportLocked,true);
  g.submit([0]);assert.equal(g.turn.id,defender);assert.equal(field.supportLocked,false);checkCards(g);
});

test('血染假密室锁定现场并置底，当前回合末洗牌，主人下回合解除',()=>{
  const {g,defender,middle,field}=lockedSite(true),d=g.players[defender];
  assert.equal(field.locked,true);assert.equal(field.supportLocked,false);assert.equal(field.mis.length,0);
  assert.equal(d.deck.at(-1).id,12);assert.equal(d.deck.at(-1).blood,true);assert.ok(g.delayed.has(d));
  g.submit([0]);assert.equal(g.turn.id,middle);assert.equal(field.locked,true);assert.equal(g.delayed.size,0);
  assert.equal(g.request.options.some(option=>option.action==='investigate'&&option.seat===defender&&option.field===0),false);
  g.submit([0]);assert.equal(g.turn.id,defender);assert.equal(field.locked,false);checkCards(g);
});

function escapeSite(blood,extra=5){
  return setup(deal([1,8,9,12],[3,6,12,extra,blood?-31:31]),[[1,0,0],[1,0,0]]);
}
test('普通自杀伪装成他杀收回中心，其余误导入墓，没有侦破奖励',()=>{
  const g=escapeSite(false),d=g.players[1],f=d.fields[0],center=f.center;
  const deck=d.deck.length,hand=g.players[0].hand.length;
  attack(g,12,1);
  assert.equal(f.center,null);assert.equal(f.mis.length,0);assert.ok(d.hand.includes(center));
  assert.deepEqual(g.grave.map(card=>card.id).sort((a,b)=>a-b),[5,12,31]);
  assert.equal(d.deck.length,deck);assert.equal(g.players[0].hand.length,hand-1);
  assert.equal(g.request.kind,'play');assert.ok(!g.events.some(event=>event.type==='result'&&event.text.includes('完全侦破')));checkCards(g);
});

test('普通自杀伪装成他杀清场时，血染误导仍触发原主淘汰判定',()=>{
  const g=escapeSite(false,-5);attack(g,12,1);
  assert.equal(g.winner.id,0);assert.match(g.players[1].dead,/血染.*进入墓地/);checkCards(g);
});

test('普通自杀伪装成他杀撤回中心后，仍可用假死与假活救回待入墓误导',()=>{
  const g=setup(deal([1,8,9,12],[3,6,12,-5,31,4]),[[1,0,0],[1,0,0]]);
  attack(g,12,1);
  assert.equal(g.request.rescue.fatal,false);g.submit([]);
  assert.equal(g.request.rescue.fatal,true);assert.equal(g.request.rescue.target.id,5);g.submit([0]);
  assert.equal(g.players[1].dead,'');
  assert.ok(g.players[1].hand.some(card=>card.id===5&&card.blood));
  assert.ok(g.grave.some(card=>card.id===4));
  assert.equal(g.players[1].fields[0].center,null);assert.equal(g.players[1].fields[0].mis.length,0);checkCards(g);
});

test('血染自杀伪装成他杀将整个现场回到防守者牌库，不入墓、不发奖励',()=>{
  const g=escapeSite(true),d=g.players[1],f=d.fields[0],removed=[f.center,...f.mis];
  const deck=d.deck.length;attack(g,12,1);
  assert.equal(f.center,null);assert.equal(f.mis.length,0);
  assert.equal(d.deck.length,deck+3);assert.ok(removed.every(card=>d.deck.includes(card)));
  assert.ok(removed.every(card=>card.owner===1&&!card.up&&!card.known));
  assert.ok(!g.grave.some(card=>removed.includes(card)));assert.ok(g.delayed.has(d));assert.equal(g.winner,null);
  const saved=Duel.Match.restore(g.save());assert.deepEqual(saved.events,g.events);checkCards(g);
});

test('两种自杀伪装成他杀移除最后一处现场时照常淘汰，不发三张奖励',()=>{
  for(const blood of [false,true]){
    const g=setup(deal([1,8,9,3,3,12],[3,3,3,blood?-31:31]),[[1,2,0]]);
    for(const field of [0,1]){attack(g,3,1,field);g.submit([]);nextOwnTurn(g);}
    const d=g.players[1],before=d.deck.length,hand=g.players[0].hand.length;
    attack(g,12,1,2);
    assert.equal(g.winner.id,0);assert.equal(d.dead,'失去最后一处现场');
    assert.ok(d.fields.every(f=>!f.center&&f.mis.length===0));
    assert.equal(d.deck.length,blood?before+2:before);assert.equal(g.players[0].hand.length,hand-1);checkCards(g);
  }
});

test('规则提示池可全部审核，打开设置避开上一条；旧规则存档明确拒绝',()=>{
  assert.equal(DuelRuleHints.tips.length,14);assert.equal(new Set(DuelRuleHints.tips.map(t=>t.text)).size,14);
  for(const previous of DuelRuleHints.tips)for(const value of [0,.5,.99999])assert.notEqual(DuelRuleHints.next(previous.id,()=>value).id,previous.id);
  const g=setup(deal([1],[1]));assert.equal(g.save().rulesVersion,3);
  assert.throws(()=>Duel.Match.restore({...g.save(),rulesVersion:2}),/规则已更新/);
});
