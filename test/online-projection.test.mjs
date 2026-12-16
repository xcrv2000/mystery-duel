import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../server/engine.mjs';
import {projectMatch} from '../server/view.mjs';

test('四个视角中所有可见卡牌的原主均随座位旋转，转手血染牌仍指向原主',()=>{
  const cards=[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:false},{id,blood:false}]);
  const match=new Match({players:[0,1,2,3].map(i=>({name:'玩家'+i,avatar:i,cards})),seed:8});
  const source=match.players[2].hand.pop();
  source.blood=true;source.up=true;
  match.players[1].fields[0].mis.push(source);
  match.grave.push(match.players[3].deck.pop());
  const attack=match.players[1].hand[0];
  match.turn=match.players[1];
  match.inv={field:match.players[2].fields[0],attack,target:source,q:[],shared:[]};
  match.request={kind:'pick',seat:1,text:'选择',min:1,max:1,options:[{card:source,seat:2}]};
  const check=(card,viewer)=>assert.equal(card.owner,(match.players.length+originals.get(card.key)-viewer)%4);
  const originals=new Map(match.players.flatMap(p=>[...p.hand,...p.deck,...p.fields.flatMap(f=>[f.center,...f.mis])]).concat(match.grave).filter(Boolean).map(c=>[c.key,c.owner]));
  for(let viewer=0;viewer<4;viewer++){
    const view=projectMatch(match,viewer);
    assert.equal(view.players[0].name,'玩家'+viewer);
    for(const p of view.players){
      for(const card of [...p.hand,...p.fields.flatMap(f=>[f.center,...f.mis])].filter(c=>c?.id))check(card,viewer);
      if(p.id)assert.ok(p.hand.every(c=>!('id' in c)));
    }
    for(const card of view.grave)check(card,viewer);
    if(viewer===1){
      check(view.inv.attack,viewer);check(view.inv.target,viewer);check(view.request.options[0].card,viewer);
      assert.equal(view.inv.target.owner,1,'转手后原主是相对座位 1，不能按所在现场算归属');
      assert.equal(view.request.options[0].seat,1);
    }else{assert.equal(view.inv,null);assert.deepEqual(view.request.options,[]);}
  }
  assert.equal(source.owner,2,'投影不改写服务端原始归属');
});
