// Commands are indices into the current request. Only the resolver holds the
// corresponding physical cards, fields and continuations.
(() => {
'use strict';
const catalog = globalThis.MYSTERY_CARDS;
const def = card => catalog[card.id - 1];
const title = card => (card.blood ? '血染·' : '') + def(card).name;
const overlap = (a, b) => a.some(q => b.includes(q));
const placeName = field => field.player.name + ' · 现场' + 'ⅠⅡⅢ'[field.index];
const remove = (list, item) => {
  const i = list.indexOf(item);
  if (i < 0) throw Error('牌已离开原区域');
  return list.splice(i, 1)[0];
};
const hidden = card => Object.assign(card, {up:false, known:false});
const visible = card => ({id:card.id, owner:card.owner, blood:card.blood});
const randomInt = (random, n) => Math.floor(random() * n);
function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function randomAnswer(req, random = Math.random) {
  const {kind, options, min, max} = req;
  if (kind === 'move') {
    const result = req.groups.map(() => []);
    for (const i of shuffle(options.map((_,i) => i), random))
      result[randomInt(random, result.length)].push(i);
    return result;
  }
  if (kind === 'play' || kind === 'setup' || kind === 'redeploy') {
    // Sample action type first, so adding another opponent doesn't make ending
    // the turn arbitrarily unlikely. No card faces are needed to make decisions.
    const types = [...new Set(options.map(o => o.action))];
    const type = types[randomInt(random, types.length)];
    const choices = options.flatMap((o,i) => o.action === type ? [i] : []);
    return [choices[randomInt(random, choices.length)]];
  }
  return shuffle(options.map((_,i) => i), random).slice(0, min + randomInt(random, max-min+1));
}
function validate(req, answer) {
  if (!Array.isArray(answer)) return false;
  if (req.kind === 'move') {
    if (answer.length !== req.groups.length || !answer.every(Array.isArray)) return false;
    answer = answer.flat();
  }
  return answer.length >= req.min && answer.length <= req.max &&
    new Set(answer).size === answer.length &&
    answer.every(i => Number.isInteger(i) && i >= 0 && i < req.options.length);
}

class Rules {
  constructor(config) {
    if (config.players.length < 2 || config.players.length > 4) throw Error('人数须为 2 至 4 人');
    this.config = structuredClone(config);
    let seed = config.seed >>> 0;
    this.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    this.history = [];
    this.events = [];
    this.grave = [];
    this.winner = null;
    this.turn = null;
    this.inv = null;
    this.round = 0;
    this.delayed = new Set();
    this.players = config.players.map(({name, cards, avatar, back}, id) => {
      MysteryDeckCodec.validate(cards, catalog);
      const player = {id, name, avatar, back, hand:[], fields:[], ready:false, dead:'', bank:300000};
      player.deck = this.arrange(cards.map(({id:kind,blood}, i) =>
        hidden({key:id*20+i+1, id:kind, blood, owner:id})));
      player.fields = [0,1,2].map(index => ({
        index, player, center:player.deck.shift(), mis:[], locked:false, supportLocked:false
      }));
      return player;
    });
    this.order = this.arrange([...this.players]);
    this.order.forEach((p,i) => {
      p.position = i+1;
      this.draw(p, 6-this.players.length+i);
    });
    this.workflow = this.run();
    this.advance();
  }
  arrange(items) { return shuffle(items,this.random); }
  static restore({config,history,rulesVersion}) {
    if (rulesVersion !== 3) throw Error('规则已更新，旧对局无法继续，请开始新对局');
    const match = new this(config);
    for (const [answer, ms] of history) match.submit(answer, ms);
    return match;
  }
  save() { return {rulesVersion:3, config:this.config, history:this.history}; }
  log(text, cards = [], type = 'action', details = {}) {
    this.events.push({id:this.events.length+1,text,cards:cards.map(visible),type,turn:this.round,
      actor:this.turn?.id ?? null,...details});
  }
  get live() { return this.players.filter(p => !p.dead); }
  get fields() { return this.players.flatMap(p => p.fields).filter(f => f.center); }
  get own() { return this.turn.fields.filter(f => f.center); }
  advance(answer) {
    const step = this.workflow.next(answer);
    this.request = step.done ? null : step.value;
    if (!this.request && !this.winner) throw Error('缺少行动请求');
  }
  submit(answer, elapsed = 0) {
    const req = this.request;
    if (!req || this.winner) throw Error('对局已结束');
    if (answer === 'surrender') {
      if (this.players[0].dead) throw Error('已经淘汰');
      this.history.push([answer,0]);
      this.lose(this.players[0], '主动投降');
      if (this.winner) this.request = null;
      else if (req.seat === 0 || this.turn?.id === 0) this.advance([]);
      return;
    }
    const p = this.players[req.seat];
    const ms = Math.max(0, Math.round(elapsed));
    if (!Number.isFinite(ms)) throw Error('计时无效');
    if (ms >= 30000 + p.bank) answer = 'timeout';
    if (answer !== 'timeout' && !validate(req,answer)) throw Error('无效的行动');
    this.history.push([structuredClone(answer),ms]);
    p.bank = Math.max(0, p.bank-Math.max(0,ms-30000));
    if (answer === 'timeout') {
      this.log(p.name+' 操作超时');
      if (p === this.turn) this.forcedEnd = true;
      answer = this.defaultAnswer(req);
    }
    this.advance(answer);
  }
  defaultAnswer(req) {
    if (req.kind === 'order') return req.options.map((_,i) => i);
    return ['setup','play','redeploy','continue'].includes(req.kind) ? [0] : [];
  }
  *ask(p, kind, text, options, min=1, max=1, extra={}) {
    if (this.winner || p.dead) return [];
    const req = {kind, seat:p.id, text, options, min, max, ...extra};
    if (this.forcedEnd && p === this.turn) return this.defaultAnswer(req);
    return yield req;
  }
  *choose(p, text, items, describe, {min=1, max=min, kind='pick', ...extra}={}) {
    if ((!items.length || !max) && !extra.allowEmpty || p.dead || this.winner) return [];
    const indices = yield* this.ask(p, kind, text, items.map(describe),
      Math.min(min,items.length), Math.min(max,items.length),extra);
    return indices.map(i => items[i]);
  }
  *pick(p, text, cards, opts) {
    return yield* this.choose(p, text, [...cards], c => ({label:title(c), card:visible(c)}), opts);
  }
  *yes(p, text) {
    const [yes] = yield* this.ask(p, 'confirm', text, [{label:'跳过'}, {label:'发动'}]);
    return yes === 1;
  }
  *site(p, text, fields, optional=false) {
    const [field] = yield* this.choose(p, text, fields, f => ({label:placeName(f),
      field:f.index, seat:f.player.id}), {min:optional?0:1,max:1});
    return field;
  }
  *mislead(p, text, fields, filter=()=>true, optional=false) {
    const options = fields.flatMap(f => f.mis.map((c,index) => ({f,c,index}))).filter(filter);
    const [choice] = yield* this.choose(p, text, options, ({f,c,index}) => {
      const show = f.player === p || c.known || c.up;
      return {label:placeName(f)+' · 第'+(index+1)+'层'+(show?' '+title(c):' 暗牌'),
        card:show ? visible(c) : null};
    }, {min:optional?0:1,max:1});
    return choice;
  }
  *ordered(tasks) {
    const list = tasks.filter(Boolean);
    let order = list;
    if (list.length > 1 && !this.turn.dead) {
      order = yield* this.choose(this.turn, '按结算先后点选效果', list,
        t => ({label:t.label}), {min:list.length,kind:'order'});
    }
    for (const task of order) {
      if (this.winner) return;
      yield* task.run();
      if (this.turn.dead) return;
    }
  }
  lose(p, reason) {
    if (p.dead || this.winner) return;
    p.dead = reason;
    this.log(p.name+' 淘汰 · '+reason, [], 'loss',{actor:p.id});
    if (this.live.length === 1) {
      this.winner = this.live[0];
      this.log(this.winner.name+' 获胜', [], 'win',{actor:this.winner.id});
    }
  }
  draw(p, n, from=p) {
    const cards = from.deck.splice(0,Math.max(0,n));
    p.hand.push(...cards.map(hidden));
    if(cards.length)this.log(p.name+' 从'+(from===p?'自己的':from.name+'的')+'牌库抽取 '+cards.length+' 张牌',[],'draw',{actor:p.id,count:cards.length});
    return cards.length;
  }
  place(f, card, inner=false) {
    if (inner) f.mis.unshift(hidden(card));
    else f.mis.push(hidden(card));
    this.log(placeName(f)+' 布置了误导',[],'place',{actor:f.player.id,field:{seat:f.player.id,index:f.index}});
  }
  reveal(card) {
    if (card.up) return false;
    card.up = card.known = true;
    this.log('揭示 '+title(card), [card],'reveal');
    return true;
  }
  show(p, cards, verb='展示') {
    if (cards.length) this.log(p.name+' '+verb+' '+cards.map(title).join('、'),cards,'show',{actor:p.id});
  }
  canEnter(f, card, redirect=false, self=false) {
    if (!f.center || (f.player === this.turn && !self)) return false;
    if (f.locked && f.player !== this.turn || this.banned.has(f)) return false;
    if (this.tax.has(f) && this.turn.deck.length < 3) return false;
    return redirect || !this.blocked.get(f)?.some(q => !q.length || overlap(q,def(card).q));
  }
  *action(p, setup, kind=setup?'setup':'play') {
    const options = [{action:'end'}];
    for (const card of p.hand) {
      for (const f of this.fields) {
        const own = f.player === p;
        if (own || !setup && !this.investigationUsed && this.canEnter(f,card))
          options.push({action:own?'place':'investigate', key:card.key, seat:f.player.id, field:f.index});
      }
    }
    const [i] = yield* this.ask(p, kind, kind==='redeploy'?'伪造死亡时间 · 重新布置误导，或完成布置': '', options);
    if (p.dead || !i) return false;
    const choice = options[i];
    const f = this.players[choice.seat].fields[choice.field];
    const card = remove(p.hand,p.hand.find(c => c.key === choice.key));
    if (choice.action === 'place') this.place(f,card);
    else yield* this.investigate(card,f);
    return true;
  }
  *setup() {
    // No cross-player effects during setup. Resolve the computers immediately
    // so that the human may arrange their own cards without waiting.
    for (const p of [...this.players.slice(1),this.players[0]]) {
      while (!this.winner && !p.dead && (yield* this.action(p,true))) {}
      p.ready = true;
    }
    if (this.winner) return;
    for (const p of this.players) if (!p.dead) this.draw(p,5-p.hand.length);
  }
  *run() {
    yield* this.setup();
    while (!this.winner) {
      this.round++;
      for (const p of this.order) {
        if (this.winner) return;
        if (p.dead) continue;
        this.turn = p;
        this.forcedEnd = false;
        this.investigationUsed = false;
        this.visited = new Set();
        this.banned = new Set();
        this.blocked = new Map();
        this.silenced = [];
        this.tax = new Map();
        p.bank = 300000;
        for (const f of p.fields) {
          f.locked = false;
          f.supportLocked = false;
          if (f.center) for (const c of [f.center,...f.mis]) c.up = false;
        }
        this.draw(p,5-p.hand.length);
        this.log(p.name+' 的回合', [], 'turn');
        while (!this.winner && !p.dead && !this.forcedEnd && (yield* this.action(p,false))) {}
        if (this.winner) return;
        for (const owner of this.delayed) shuffle(owner.deck,this.random);
        this.delayed.clear();
        if (!p.deck.length) this.lose(p,'毕业 · 牌库耗尽');
      }
    }
  }
  // Finding a physical card by reference keeps its original owner independent
  // from its present controller. A moved trigger source cannot be moved twice.
  take(card) {
    if (this.inv?.attack === card) { this.inv.attack = null; return card; }
    for (const f of this.players.flatMap(player=>player.fields)) {
      if (f.center === card) { f.center = null; return card; }
      if (f.mis.includes(card)) return remove(f.mis,card);
    }
    for (const zone of [this.grave,...this.players.flatMap(p => [p.hand,p.deck])])
      if (zone.includes(card)) return remove(zone,card);
    throw Error('找不到实体卡 '+card.key);
  }
  hand(card,p) { p.hand.push(hidden(this.take(card))); }
  bottom(card,p,later=true) {
    p.deck.push(hidden(this.take(card)));
    if (later) this.delayed.add(p);
  }
  *bury(card, publicFace=true, cost=false, pending=null) {
    if (this.winner) return false;
    // A paid discard must actually be paid. No nested replacement of that cost.
    let rescuer;
    if (!cost) {
      const priority = this.order.indexOf(this.turn);
      for (let i=0; i<this.order.length; i++) {
        const p = this.order[(priority+i)%this.order.length];
        const saves = p.hand.filter(c => c !== card && c.id===4 && (c.blood || card.owner===p.id));
        if (!saves.length || p.dead) continue;
        const desc = publicFace ? title(card) : this.players[card.owner].name+' 的暗牌';
        const fatal = card.blood && card.owner===p.id;
        const [save] = yield* this.pick(p, '假死与假活 · 救回'+desc+'？普通版弃置，血染版置底',saves,
          {min:0,max:1,rescue:{fatal,target:publicFace || fatal ? visible(card) : null}});
        if (!save) continue;
        this.show(p,[save],'发动');
        if (save.blood) this.bottom(save,p,false);
        else yield* this.bury(save,true,true);
        rescuer = p;
        break;
      }
    }
    if (this.winner) return false;
    const field = this.fields.find(f => f.center===card);
    const sourceField = this.fields.find(f => f.center===card || f.mis.includes(card));
    if (rescuer) {
      this.hand(card,rescuer);
      this.log(rescuer.name+' 将牌救回手牌');
    } else {
      this.grave.push(this.take(card));
      card.up = card.known = true;
      this.log(title(card)+' 进入墓地',[card],'grave',sourceField?{field:{seat:sourceField.player.id,index:sourceField.index}}:{});
    }
    const losses = [];
    if (!rescuer && card.blood) losses.push([this.players[card.owner],title(card)+' 进入墓地']);
    if (field && !field.player.fields.some(f=>f.center)) losses.push([field.player,'失去最后一处现场']);
    if (pending) pending.push(...losses);
    else yield* this.defeats(losses);
    return !rescuer;
  }
  *defeats(losses) {
    const pending = losses.filter(([p],i) => !p.dead && losses.findIndex(([other])=>p===other)===i);
    let order = pending;
    if (pending.length>1 && !this.turn.dead)
      order = yield* this.choose(this.turn,'按先后点选淘汰顺序',pending,
        ([p,reason])=>({label:p.name+' · '+reason}),{min:pending.length,kind:'order'});
    for (const [p,reason] of order) this.lose(p,reason);
  }
  *buryAll(cards, publicFace=true) {
    // A batch is one movement for defeat timing. Never expose hidden cards
    // to the current player to let them choose ordering in advance.
    const batch = [...cards];
    if (batch.length < 2) {
      if (batch.length) return Number(yield* this.bury(batch[0],publicFace));
      return 0;
    }
    const pending = [];
    let count = 0;
    for (const card of batch) {
      if (this.winner) break;
      if (yield* this.bury(card,publicFace || card.up,false,pending)) count++;
    }
    yield* this.defeats(pending);
    return count;
  }
  enabled(card) { return card && !overlap(def(card).q,this.silenced); }
  redirect(field) {
    this.inv.field = field;
    this.visited.add(field);
    this.log('改查 '+placeName(field),[],'redirect',{field:{seat:field.player.id,index:field.index}});
  }
  setAttack(card) {
    this.inv.attack = card;
    this.inv.q = [...def(card).q];
    this.log(this.turn.name+' 以'+title(card)+'调查 '+placeName(this.inv.field), [card], 'attack',
      {actor:this.turn.id,field:{seat:this.inv.field.player.id,index:this.inv.field.index}});
  }
  *investigate(card,field) {
    // Only a confirmed new investigation spends the turn's allowance.
    // Redirecting or replacing its active card continues this same attempt.
    this.investigationUsed = true;
    const ctx = this.inv = {field, attack:null, target:null, chooseNext:new Set(), changed:false,
      usedSwap:false, stop:false, result:'失败', reward:0};
    const p = this.turn;
    this.setAttack(card);
    this.visited.add(field);
    while (!ctx.stop && !p.dead && !this.winner && ctx.attack && ctx.field.center) {
      const f = ctx.field;
      if (!this.canEnter(f,ctx.attack,true,true)) { ctx.stop=true; break; }
      if (!f.mis.length) {
        ctx.target = f.center;
        this.reveal(f.center);
        const supportBlocked = !!f.supportLocked && f.player!==p;
        const availableSupport = supportBlocked ? [] : p.hand;
        const support = yield* this.pick(p, supportBlocked?'假密室 · 本现场禁止使用佐证，仅检验调查牌素质':'选择佐证',availableSupport,
          {min:0,max:availableSupport.length,kind:'support',allowEmpty:true,supportBlocked});
        if (p.dead || this.winner) break;
        this.show(p,support,'佐证');
        const provided = new Set([...ctx.q,...support.flatMap(c=>def(c).q)]);
        if (def(f.center).q.every(q=>provided.has(q))) {
          ctx.result = '完全侦破';
          yield* this.bury(f.center);
          if (!this.winner && !p.dead && this.enabled(ctx.attack)) yield* this.solved(ctx.attack,f);
          if (!this.winner && !p.dead && p !== f.player) ctx.reward = this.draw(p,3,f.player);
        }
        break;
      }
      let target = f.mis.at(-1);
      if (ctx.chooseNext.has(f) && f.mis.length>1) {
        const pick = yield* this.mislead(p,'伪造案发时刻 · 选择下一个误导',[f]);
        if (p.dead) break;
        target = pick?.c || target;
      }
      ctx.target = target;
      this.reveal(target);
      ctx.shared = ctx.q.filter(q=>def(target).q.includes(q));
      let success = ctx.shared.length>0;
      if (!success && ctx.attack.id===24 && this.enabled(ctx.attack))
        success = yield* this.overcome(ctx.attack,target);
      if (p.dead || this.winner) break;
      const attack = ctx.attack;
      const tax = this.tax.get(f);
      this.log((success?'识破 ':'未识破 ')+title(target),[target], success?'hit':'miss');
      const trigger = (c,fn) => ({
        label:title(c)+' · '+(c===attack?'调查牌':'误导'),
        run:()=>this[fn](attack,target,f)
      });
      if (!success) {
        yield* this.ordered([
          this.enabled(attack) && this.fails(attack) && trigger(attack,'failed'),
          [2,3,6,12,20,27].includes(target.id) && trigger(target,'blockedAttack')
        ]);
        if (ctx.field !== f && !p.dead && !this.winner) continue;
        break;
      }
      yield* this.ordered([
        this.enabled(attack) && this.hits(attack) && trigger(attack,'hit'),
        [5,11,15,17,18,19,21,26,30,31,33,34,38].includes(target.id) && trigger(target,'broken'),
        tax && {label:'意外被误认成他杀 · 抽牌',run:function*(){ this.draw(p,3*tax); }.bind(this)}
      ]);
      if (this.winner || p.dead) break;
      if (f.mis.includes(target) && !ctx.keep) yield* this.bury(target);
      if (this.winner || p.dead || ctx.stop || !ctx.attack) break;
      if (!this.canEnter(ctx.field,ctx.attack,true,true)) { ctx.stop=true; break; }
      const [go] = yield* this.ask(p,'continue','已识破', [{label:'继续调查'},{label:'主动中断'}]);
      if (go === 1 && !p.dead) {
        ctx.result = '主动中断';
        if (this.enabled(ctx.attack)) yield* this.interrupted(ctx.attack);
        break;
      }
    }
    if (this.winner) return;
    if (ctx.stop || p.dead) ctx.result = '中止';
    if (['中止','主动中断'].includes(ctx.result) && ctx.attack?.blood &&
        ctx.attack.id===37 && this.enabled(ctx.attack)) this.bottom(ctx.attack,this.players[ctx.attack.owner],false);
    if (ctx.attack) yield* this.bury(ctx.attack);
    if (this.winner) return;
    const outcome = ctx.result==='完全侦破' ? '完全侦破 · +'+ctx.reward+'张' :
      ctx.result==='主动中断' ? ctx.result : '调查'+ctx.result;
    this.log(p.name+' · '+outcome, [], 'result');
    this.inv = null;
  }
}
globalThis.Duel = {Rules, def, title, overlap, placeName, remove, hidden, visible, randomAnswer, shuffle};
})();
