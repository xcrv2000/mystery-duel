import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../game/catalog.js';
import '../game/rules.js';
import '../game/identity.js';

test('主播模式只改变显示，保留自己和原始对局名字，单次替换交叉角色名',()=>{
  const players=[{id:0,name:'自己的笔名',avatar:0},{id:1,name:'玩家甲',avatar:1},{id:2,name:'玩家甲乙',avatar:2}];
  const S={name:players[0].name,streamerMode:false,match:{players},botAvatars:[1,2]};
  const identity=Duel.identity(S);
  assert.equal(identity.playerName(1),'玩家甲');
  S.streamerMode=true;
  assert.equal(identity.playerName(0),'自己的笔名');
  assert.equal(identity.playerName(1),'波西');
  assert.equal(identity.text('自己的笔名 以身份替换调查 玩家甲乙 · 现场Ⅰ'),'自己的笔名 以身份替换调查 金袭 · 现场Ⅰ');
  assert.equal(identity.text('玩家甲 · 现场Ⅰ、玩家甲乙 · 现场Ⅱ'),'波西 · 现场Ⅰ、金袭 · 现场Ⅱ');
  players[1].name='金袭';players[2].name='波西';
  assert.equal(identity.text('金袭 以身份替换调查 波西 · 现场Ⅰ'),'波西 以身份替换调查 金袭 · 现场Ⅰ');
  players[1].name='[a].*';
  assert.equal(identity.text('[a].* 的回合'),'波西 的回合');
  assert.equal(players[1].name,'[a].*');
  S.streamerMode=false;
  assert.equal(identity.playerName(1),'[a].*');
});
test('新赛果按记录的头像显示，旧赛果缺少头像时使用代称，关闭后恢复',()=>{
  const S={name:'自己',streamerMode:true,botAvatars:[1]};
  const identity=Duel.identity(S);
  const record={names:['另一位','自己'],winner:'另一位',winnerId:1,players:[{id:1,name:'另一位',avatar:2},{id:0,name:'自己',avatar:0}]};
  assert.deepEqual(identity.result(record),{names:['金袭','自己'],winner:'金袭'});
  assert.deepEqual(identity.result({names:['自己','隐私昵称'],winner:'隐私昵称'}),{names:['自己','玩家2'],winner:'玩家2'});
  S.streamerMode=false;
  assert.deepEqual(identity.result(record),{names:['另一位','自己'],winner:'另一位'});
});
