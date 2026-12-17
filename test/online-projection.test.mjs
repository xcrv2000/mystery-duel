import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../server/engine.mjs';
import {projectMatch} from '../server/view.mjs';

test('公开日志旋转座位和归属，暗中布置不向任何观看者发送牌面',()=>{
  const cards=[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:false},{id,blood:false}]);
  const match=new Match({players:[0,1,2,3].map(i=>({name:'玩家'+i,avatar:i,cards})),seed:8});
  const seat=match.request.seat;
  const choice=match.request.options.findIndex(option=>option.action==='place');
  match.submit([choice]);
  const placed=match.events.find(event=>event.type==='place');
  const revealed=match.players[seat].hand[0];
  match.show(match.players[seat],[revealed],'展示');
  for(let viewer=0;viewer<4;viewer++){
    const view=projectMatch(match,viewer),place=view.events.find(event=>event.id===placed.id),show=view.events.at(-1);
    assert.deepEqual(place.cards,[]);
    assert.equal(place.actor,(seat-viewer+4)%4);
    assert.equal(place.field.seat,(seat-viewer+4)%4);
    assert.equal(show.cards[0].owner,(revealed.owner-viewer+4)%4);
    assert.equal(show.cards[0].id,revealed.id);
    assert.equal('history' in view,false);
    assert.equal('config' in view,false);
  }
});

test('救回血染牌的淘汰警告只发给当前响应者，并旋转卡牌原主',()=>{
  const cards=[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:false},{id,blood:false}]);
  const match=new Match({players:[0,1,2].map(i=>({name:'玩家'+i,avatar:i,cards})),seed:8});
  match.request={kind:'pick',seat:2,text:'假死与假活',min:0,max:1,options:[{card:{id:4,owner:2,blood:false}}],rescue:{fatal:true,target:{id:13,owner:2,blood:true}}};
  assert.equal(projectMatch(match,2).request.rescue.target.owner,0);
  assert.equal(projectMatch(match,2).request.rescue.fatal,true);
  for(const viewer of [0,1]){
    const request=projectMatch(match,viewer).request;
    assert.equal('rescue' in request,false);
    assert.deepEqual(request.options,[]);
    assert.equal(request.text,'');
  }
});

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
