import assert from 'node:assert/strict';
import '../game/catalog.js';
import '../visual/wireframes/deck-codec-v02.js';
import '../game/rules.js';
import '../game/effects.js';
const {Match, randomAnswer, shuffle} = Duel;
let state = 113;
const random = () => ((state = Math.imul(22695477,state)+1 >>> 0) / 4294967296);
const n = Number(process.argv[2] || 500);
let moves = 0;
const kinds = new Set();
for (let i=0; i<n; i++) {
  const players = Array.from({length:i%3+2},(_,id) => ({
    name:'玩家'+id, cards:shuffle([...MYSTERY_CARDS],random).slice(0,20).map(c=>({id:c.id,blood:random()<i%5/10}))
  }));
  const game = new Match({seed:i,players});
  try {
    while (game.request) {
      kinds.add(game.request.kind);
      const pick = randomAnswer(game.request,random);
      if (game.history.length>1000) throw Error('没有结束');
      game.submit(pick);
      moves++;
      const cards = [...game.grave,...game.players.flatMap(p=>[...p.deck,...p.hand,
        ...p.fields.flatMap(f=>[f.center,...f.mis])]),game.inv?.attack].filter(Boolean);
      const keys = new Set(cards.map(c=>c.key));
      assert.equal(keys.size,players.length*20);
      assert.equal(keys.size,cards.length);
      assert.ok(cards.every(c=>Math.floor((c.key-1)/20)===c.owner));
    }
    assert.equal(game.live.length,1);
    assert.equal(game.winner,game.live[0]);
    if (i%5===0) {
      const restored = Match.restore(game.save());
      assert.equal(restored.winner.id,game.winner.id);
      assert.deepEqual(restored.events,game.events);
    }
  } catch (e) {
    console.error('seed',i,game.request?.text,game.events.slice(-5));
    throw e;
  }
}
console.log(n+' 局，'+moves+' 次提交',...kinds);
