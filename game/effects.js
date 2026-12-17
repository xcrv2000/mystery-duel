// Card text follows the main table in 设计06. A blood variant replaces the
// entire normal ability. "p" is the investigator, "d" the field controller.
(() => {
'use strict';
const {Rules, def, title, overlap, remove, hidden, visible} = Duel;
const shares = (a,b) => overlap(def(a).q,def(b).q);

class Match extends Rules {
  hits(a) {
    return [1,7,9,10,13,14,16,28,29,32,35,36,37].includes(a.id) || a.id===25 && !a.blood;
  }
  fails(a) { return [8,22,23].includes(a.id) || a.blood && [7,9,10,16,25,36].includes(a.id); }

  swap(f, card, zone) {
    const i = zone.indexOf(card);
    if (i<0 || !f.center) return;
    zone[i] = hidden(f.center);
    f.center = hidden(card);
    this.log(f.player.name+' 交换了中心诡计');
  }
  refill(f, from, count) {
    for (let i=0; i<count && from.deck.length; i++) this.place(f,from.deck.shift());
  }
  *overcome(a,t) {
    const p = this.turn;
    if (a.blood) {
      if (!p.deck.length || !(yield* this.yes(p,'血染·证词误导 · 牌库顶1张入墓，改为识破？'))) return false;
      return yield* this.bury(p.deck[0],false,true);
    }
    const [cost] = yield* this.pick(p,'证词误导 · 弃置1张有共同素质的手牌，改为识破',
      p.hand.filter(c => shares(c,t)), {min:0,max:1});
    return cost ? yield* this.bury(cost,true,true) : false;
  }
  *solved(a,f) {
    if (!a.blood) return;
    switch (a.id) {
      case 8: case 28: this.hand(a,this.turn); break;
      case 24: this.bottom(a,this.turn); break;
      case 25: yield* this.buryAll(f.player.hand,false); break;
      case 35: this.bottom(a,this.players[a.owner],false); break;
    }
  }
  *interrupted(a) {
    if (!a.blood) return;
    switch (a.id) {
      case 13: this.hand(a,this.turn); break;
      case 29: this.bottom(a,this.turn); break;
      case 32: {
        const f = yield* this.site(this.turn,'他杀伪装成自杀或意外 · 将此牌布置在最内侧',this.own,true);
        if (f) this.place(f,this.take(a),true);
        break;
      }
    }
  }
  *hit(a,t,f) {
    const p = this.turn, d = f.player, ctx = this.inv, b = a.blood;
    const prompt = title(a)+' · ';
    const rest = f.mis.filter(c => c!==t);
    const optional = {min:0,max:1};
    switch (a.id) {
      case 1: {
        if (b) {
          if (!(yield* this.yes(p,prompt+'置底并从牌库选一张接替调查？'))) return;
          this.bottom(a,p);
          const [next] = yield* this.pick(p,'从牌库选择新调查牌',p.deck);
          if (next || !p.dead) this.setAttack(remove(p.deck,next || p.deck[0]));
        } else {
          const [next] = yield* this.pick(p,prompt+'选择接替调查的手牌',p.hand,optional);
          if (next) { this.hand(a,p); this.setAttack(remove(p.hand,next)); }
        }
        break;
      }
      case 7: ctx.chooseNext.add(f); break;
      case 9: {
        if (b && ctx.usedSwap || !p.hand.length) return;
        const dest = yield* this.site(p,prompt+'选择要交换的中心',b?this.fields:this.own,true);
        if (!dest) return;
        const [c] = yield* this.pick(p,'选择与中心交换的手牌',p.hand);
        if (c) { this.swap(dest,c,p.hand); if (b) ctx.usedSwap = true; }
        break;
      }
      case 10: {
        if (!b) {
          const pair = yield* this.mislead(p,prompt+'选择与同现场中心交换的误导',this.own);
          if (pair) {
            const {f:dest,c,index} = pair;
            dest.mis[index] = dest.center;
            dest.center = c;
            this.log(p.name+' 交换了中心和误导');
          }
          return;
        }
        const top = p.deck.slice(0,3);
        const [c] = yield* this.pick(p,prompt+'选择与中心交换的牌，未选牌置底',top,optional);
        if (c) {
          const dest = yield* this.site(p,'选择交换的现场',this.own);
          if (dest) { this.swap(dest,c,p.deck); remove(top,c); }
        }
        const order = top.length>1 ? yield* this.pick(p,'按置底顺序点选，最后一张在最底层',top,
          {min:top.length,kind:'order'}) : top;
        for (const card of order) this.bottom(card,p,false);
        break;
      }
      case 13: {
        const choice = yield* this.mislead(p,prompt+(b?'让误导回到原持有者手中':'收回自己的误导'),
          b?this.fields:this.own, ({c})=>c!==t,true);
        if (choice) this.hand(choice.c,b?this.players[choice.c.owner]:p);
        break;
      }
      case 14: {
        if (b) {
          if (!(yield* this.yes(p,prompt+'置底换牌并中止调查？'))) return;
          const extra = yield* this.pick(p,'选择额外置底的手牌，可不选',p.hand,{min:0,max:p.hand.length});
          this.bottom(a,p);
          for (const c of extra) this.bottom(c,p);
          this.draw(p,extra.length+2);
          ctx.stop = true;
        } else {
          const [c] = yield* this.pick(p,prompt+'选择置底后换抽的手牌',p.hand,optional);
          if (c) { this.bottom(c,p,false); this.draw(p,1); }
        }
        break;
      }
      case 16: yield* this.buryAll(d.deck.slice(0,3),false); break;
      case 25:
        this.show(d,d.hand);
        yield* this.buryAll(d.hand.filter(c=>shares(c,t)));
        break;
      case 28:
        if (rest.length>=4) {
          if (b) yield* this.buryAll(rest.slice(-3).reverse(),false);
          else for (const c of rest.slice(-3)) this.hand(c,this.players[c.owner]);
        }
        break;
      case 29: {
        const dest = yield* this.site(p,prompt+'选择补充误导的现场',this.own);
        if (dest) this.refill(dest,b?d:p,rest.length-dest.mis.length);
        break;
      }
      case 32:
        if (b) {
          if (f.mis.includes(t) && (yield* this.yes(p,prompt+'将'+title(t)+'加入手牌？'))) this.hand(t,p);
        } else {
          const [c] = yield* this.pick(d,prompt+'选择收回的误导',rest);
          if (c) this.hand(c,d);
        }
        break;
      case 35: {
        const [c] = yield* this.pick(p,prompt+'选择展示并借用素质的牌',b?p.deck:p.hand);
        if (c) { this.show(p,[c]); ctx.q = [...def(c).q]; }
        break;
      }
      case 36: {
        const c = rest.at(-1);
        if (c) {
          if (b) yield* this.bury(c,c.up);
          else this.hand(c,this.players[c.owner]);
        }
        break;
      }
      case 37: {
        const dests = d.fields.filter(s=>s.center && s!==f && (!b || s.mis.length));
        if (!b && !rest.length) return;
        const dest = yield* this.site(p,prompt+(b?'选一处让最内侧误导入墓':'选择下张误导移往的现场'),dests);
        if (!dest) return;
        if (b) yield* this.bury(dest.mis[0],dest.mis[0].up);
        else dest.mis.push(remove(f.mis,rest.at(-1)));
        break;
      }
    }
  }
  *failed(a,t,f) {
    const p = this.turn, d = f.player, b = a.blood;
    const prompt = title(a)+' · ';
    switch (a.id) {
      case 7: case 10: case 16: this.bottom(a,p); break;
      case 8: {
        if (!b && this.inv.changed) return;
        const dest = yield* this.site(p,prompt+'改查另一处现场',this.fields.filter(s=>
          s!==f && this.canEnter(s,a,true) && (!b || !this.visited.has(s))),true);
        if (dest) { this.inv.changed = true; this.redirect(dest); }
        break;
      }
      case 9: {
        const dest = yield* this.site(p,prompt+'选择接替调查牌入墓的中心',this.own,true);
        if (dest) {
          const old = dest.center;
          dest.center = hidden(a);
          this.inv.attack = old;
          this.log(p.name+' 将调查牌与中心交换');
        }
        break;
      }
      case 22:
        if (b) yield* this.buryAll([...f.mis].reverse(),false);
        else if (f.mis.includes(t)) yield* this.bury(t);
        break;
      case 23:
        if (b) {
          const batch = [];
          for (const s of d.fields.filter(s=>s.center)) {
            this.reveal(s.center);
            if (s.center.blood) batch.push(...[...s.mis].reverse(),s.center);
          }
          yield* this.buryAll(batch,false);
        } else if (f.center) this.reveal(f.center);
        break;
      case 25: this.draw(p,3); this.bottom(a,this.players[a.owner]); break;
      case 36:
        if (f.mis.includes(t)) this.hand(t,this.players[t.owner]);
        this.bottom(a,this.players[a.owner],false);
        break;
    }
  }
  *rearrange(d, fields, text) {
    const cards = fields.flatMap(s=>s.mis);
    if (!cards.length || cards.length===1 && fields.length===1) return;
    const groups = fields.map(s=>({index:s.index,center:visible(s.center),items:s.mis.map(c=>cards.indexOf(c))}));
    const answer = yield* this.ask(d,'move',text,cards.map(c=>({label:title(c),card:visible(c)})),
      cards.length,cards.length,{groups});
    answer.forEach((row,i)=>{ fields[i].mis = row.map(j=>cards[j]); });
    this.log(d.name+' 重新排列了'+fields.map(f=>'现场'+'ⅠⅡⅢ'[f.index]).join('、')+'的误导',[],'rearrange',{actor:d.id});
  }
  *blockedAttack(a,t,f) {
    const d = f.player, b = t.blood, prompt = title(t)+' · ';
    const here = () => f.mis.includes(t);
    const recall = () => { if (here()) this.hand(t,d); };
    switch (t.id) {
      case 2: {
        if (!here()) return;
        if (b) {
          if (!(yield* this.yes(d,prompt+'回库并从牌库重新布置？'))) return;
          this.bottom(t,d);
          const [c] = yield* this.pick(d,'从牌库选1张布置',d.deck);
          if (c && f.center) this.place(f,remove(d.deck,c));
        } else {
          const [c] = yield* this.pick(d,prompt+'用手牌替换此误导',d.hand,{min:0,max:1});
          if (c) {
            const i = f.mis.indexOf(t);
            recall();
            f.mis.splice(i,0,hidden(remove(d.hand,c)));
          }
        }
        break;
      }
      case 3: case 27: {
        if (t.id===27 && !f.center) return;
        const stillOnTable = here();
        const cards = yield* this.pick(d,prompt+(t.id===3?'从墓地加入手牌':'按布置顺序选择墓地里的牌'),
          this.grave,{min:b?2:1});
        for (const c of cards) {
          if (t.id===3) this.hand(c,d);
          else this.place(f,remove(this.grave,c));
        }
        if (b && stillOnTable) recall();
        break;
      }
      case 6:
        if(b){
          const cards=d.fields.filter(site=>site.center).flatMap(site=>[...site.mis]);
          for(const card of cards)this.hand(card,d);
          this.log(d.name+' 收回了所有现场的误导',[],'recall',{actor:d.id,count:cards.length});
          while(!this.winner&&!d.dead&&(yield* this.action(d,true,'redeploy'))){}
        }else yield* this.rearrange(d,d.fields.filter(site=>site.center),prompt+'重新分配并排列所有现场的误导');
        break;
      case 12:
        if (b) {
          f.locked = true;
          if(here())this.bottom(t,d);
          this.log(d.name+' 的现场'+'ⅠⅡⅢ'[f.index]+'禁止其他玩家调查，持续至其下一回合开始');
        } else {
          f.supportLocked = true;
          this.log(d.name+' 的现场'+'ⅠⅡⅢ'[f.index]+'禁止其他玩家使用佐证，持续至其下一回合开始');
        }
        break;
      case 20:
        if (b) {
          if (f.center && d.deck.length && (yield* this.yes(d,prompt+'从牌库顶布置3张？'))) this.refill(f,d,3);
          if (here()) this.bottom(t,d);
        } else if (f.center) {
          const [c] = yield* this.pick(d,prompt+'从手牌布置误导',d.hand,{min:0,max:1});
          if (c) this.place(f,remove(d.hand,c));
        }
        break;
    }
  }
  *broken(a,t,f) {
    const p = this.turn, d = f.player, ctx = this.inv, b = t.blood;
    const prompt = title(t)+' · ';
    const here = () => f.mis.includes(t);
    const recall = () => { if (here()) this.hand(t,d); };
    const recycle = (owner=d) => { if (here()) this.bottom(t,owner); };
    const others = d.fields.filter(s=>s!==f && s.center);
    const rest = f.mis.filter(c=>c!==t);
    const discard = function* (engine,player,n) {
      const cards = yield* engine.pick(player,prompt+'选择弃置的手牌',player.hand,{min:n});
      yield* engine.buryAll(cards);
    };
    switch (t.id) {
      case 5:
        if (b) {
          recall();
          yield* discard(this,d,2);
          if (!this.winner) this.draw(d,4);
        }
        ctx.stop = true;
        break;
      case 11:
        if (b) {
          yield* this.buryAll(p.deck.slice(0,3),false);
          if (!this.winner && !p.dead) recall();
        } else yield* discard(this,p,1);
        break;
      case 15: {
        const dest = yield* this.site(p,prompt+'选择改查目标',this.fields.filter(s=>
          s!==f && this.canEnter(s,ctx.attack,true,b)));
        if (dest) this.redirect(dest);
        if (b && here() && dest) {
          const move = yield* this.site(d,prompt+'选择此牌移往的现场',this.fields.filter(s=>s!==f && s!==dest));
          if (move) move.mis.push(remove(f.mis,t));
        }
        break;
      }
      case 17:
        if (b) { if (ctx.attack===a) ctx.q = []; recycle(); }
        else {
          const [q] = yield* this.choose(d,prompt+'移除一种共同素质',ctx.shared,label=>({label}));
          if (ctx.attack===a) ctx.q = ctx.q.filter(v=>v!==q);
        }
        break;
      case 18:
        this.refill(f,b?p:d,3-rest.length);
        if (b) recycle();
        break;
      case 19:
        if (b) {
          this.draw(d,3);
          const [c] = yield* this.pick(d,prompt+'选择要布置的手牌',d.hand);
          if (c) this.place(f,remove(d.hand,c));
          recall();
        } else {
          const from = yield* this.site(d,prompt+'移来最外侧的误导',others.filter(s=>s.mis.length));
          if (from) f.mis.push(from.mis.pop());
        }
        break;
      case 21: {
        const zone = b?d.deck:d.hand;
        const [c] = yield* this.pick(d,prompt+'选择与中心交换的牌',zone,{min:0,max:1});
        if (c) this.swap(f,c,zone);
        if (b) recycle();
        break;
      }
      case 26: {
        if (b) this.draw(p,3);
        this.show(p,p.hand);
        const [c] = yield* this.pick(d,prompt+'从调查者手中选择一张与中心交换',p.hand);
        if (c) this.swap(f,c,p.hand);
        if (b) recycle(this.players[t.owner]);
        break;
      }
      case 30: {
        const dests = b?this.fields.filter(s=>s!==f):others;
        if (dests.length) {
          const cards = yield* this.pick(d,prompt+'按移动顺序选择误导',rest,{min:0,max:rest.length});
          for (const c of cards) {
            const dest = yield* this.site(d,'将'+title(c)+'移往哪处现场？',dests);
            if (dest) dest.mis.push(remove(f.mis,c));
          }
        }
        if (b) recall();
        break;
      }
      case 31: {
        if(!f.center)return;
        f.withdrawn=true;
        const center=f.center,mis=[...f.mis].reverse();
        const pending=[];
        if(b){
          for(const card of [center,...mis])this.bottom(card,d);
          this.log(d.name+' 将现场'+'ⅠⅡⅢ'[f.index]+'的中心和全部误导收回牌库，回合结束洗牌',[],'field-return',{actor:d.id,field:{seat:d.id,index:f.index}});
        }else{
          this.hand(center,d);
          this.log(d.name+' 将现场'+'ⅠⅡⅢ'[f.index]+'的中心收回手牌',[],'field-return',{actor:d.id,field:{seat:d.id,index:f.index}});
        }
        if(!d.fields.some(site=>site.center))pending.push([d,'失去最后一处现场']);
        if(ctx.field===f)ctx.stop=true;
        if(!b)for(const card of mis){
          if(this.winner)break;
          yield* this.bury(card,card.up,false,pending);
        }
        yield* this.defeats(pending);
        break;
      }
      case 33: {
        if (!f.center.up && (yield* this.yes(d,prompt+'揭示中心，施加本回合限制？'))) {
          this.reveal(f.center);
          if (b) {
            this.tax.set(f,(this.tax.get(f)||0)+1);
            if (p.deck.length<3) ctx.stop = true;
          } else this.silenced.push(...def(f.center).q);
        }
        if (b) recycle();
        break;
      }
      case 34: {
        const options = p.hand.filter(c=>shares(c,t));
        if (b) {
          this.show(p,p.hand);
          const n = yield* this.buryAll(options);
          if (n<3 && !this.winner && !p.dead) recall();
        } else {
          const [c] = yield* this.pick(p,prompt+'弃置有共同素质的手牌',options);
          if (!c || !(yield* this.bury(c,true,true))) ctx.stop = true;
        }
        break;
      }
      case 38: {
        if (b) {
          const dest = yield* this.site(p,prompt+'揭示符合条件的中心',
            this.own.filter(s=>!s.center.up && shares(s.center,t)));
          if (dest) this.reveal(dest.center);
          else {
            ctx.stop = true;
            if (here()) { t.up=false; ctx.keep=true; }
          }
        } else {
          const pair = yield* this.mislead(p,prompt+'揭示并收回有共同素质的误导',
            this.own,({c})=>c!==t && !c.up && shares(c,t));
          if (pair) { this.reveal(pair.c); this.hand(pair.c,p); }
          else ctx.stop = true;
        }
        break;
      }
    }
  }
}
Duel.Match = Match;
})();
