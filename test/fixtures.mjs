import '../game/catalog.js';
import '../visual/wireframes/deck-codec-v02.js';
import '../game/rules.js';
import '../game/effects.js';

const {Match}=Duel;
const cards=ids=>ids.map(n=>({id:Math.abs(n),blood:n<0}));
const player=i=>({name:['白卷','波西','金袭','米小洛'][i],avatar:i,back:'classic',
  cards:cards(Array.from({length:20},(_,i)=>i+1))});

// Describe the desired order after shuffling. Negative numbers mean blood.
// Use real, validated decks and real command history even for browser fixtures.
export function deal(...plans){
  const players=plans.map((_,i)=>player(i));
  let seed=0,probe;
  do { probe=new Match({players,seed:++seed}); } while(probe.order[0].id!==0);
  probe.players.forEach((p,i)=>{
    const plan=plans[i].slice();
    const order=[...p.fields.map(f=>f.center),...p.hand,...p.deck];
    let next=38;
    while(plan.length<20) {
      if(!plan.some(id=>Math.abs(id)===next))plan.push(next);
      next--;
    }
    const list=cards(plan);
    order.forEach((c,n)=>{players[i].cards[(c.key-1)%20]=list[n];});
  });
  return new Match({seed,players});
}
export function play(g,action,field,seat,card=0,elapsed=0) {
  const me=g.players[g.request.seat];
  const i=g.request.options.findIndex(o=>o.action===action && o.key===me.hand[card].key &&
    o.field===field && o.seat===seat);
  if(i<0)throw Error('No matching '+action+' request');
  g.submit([i],elapsed);
}
export function setup(g, moves=[]) {
  for(const [seat,field,card] of moves){
    while(g.request.seat!==seat)g.submit([0]);
    play(g,'place',field,seat,card);
  }
  while(g.request.kind==='setup')g.submit([0]);
  return g;
}
export function investigate(g,card=0,seat=1,field=0){
  play(g,'investigate',field,seat,card);
  return g;
}
export function nextOwnTurn(g) {
  const p=g.turn;
  do {
    if(g.request?.kind!=='play')throw Error('Expected free action before ending turn');
    g.submit([0]);
  } while(!g.winner && g.turn!==p);
  return g;
}
