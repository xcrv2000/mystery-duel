// Script the deal and the time jump only. All actions in the last turn use Match.
(() => {
  'use strict';
  const { Match, title } = Duel;
  const deck = ids => ids.map(id => ({ id: Math.abs(id), blood: id < 0 }));

  class Tutorial extends Match {
    static stages = Object.freeze([
      {id:'letter',page:'lessonletter',label:'桌上的笔记'},
      {id:'flow',page:'lessonflow',label:'流程说明'},
      {id:'tour',page:'lessontour',label:'界面说明'},
      {id:'setup',page:'setup',label:'出题阶段'},
      {id:'refill',label:'补牌'},
      {id:'finish',label:'结束'},
    ]);

    static stage(match,page) {
      const intro = this.stages.findIndex(s=>s.page && s.page===page && s.id!=='setup');
      const index = intro>=0 ? intro : match.request?.kind==='setup' ? 3 : match.request?.kind==='refill' ? 4 : 5;
      return {...this.stages[index],number:index+1,total:this.stages.length};
    }

    static nextPage(page) {
      const index=this.stages.findIndex(s=>s.page===page);
      return index>=0 && index<3 ? this.stages[index+1].page : null;
    }

    static start(name, avatar) {
      const rival = avatar === 1 || name === '波西' ? 2 : 1;
      const g = new Tutorial({
        seed: 1,
        players: [
          {
            name, avatar, back: 'classic',
            // Three centers, four opening cards, the intervening turns, the last draw.
            cards: deck([1, 6, 17, 20, 11, 27, 5, 14, 15, 18, 22, 25, 30, 31, 33, 21, -12, 3, 2, 19]),
          },
          {
            name: MYSTERY_PEOPLE[rival].name, avatar: rival, back: 'classic',
            cards: deck([9, -34, 10, 28, 16, 7, 23, 13, 24, 35, 38, 18, 15, 27, 25, 26, 17, 31, 33, 1]),
          },
        ],
      });
      // Place inside-out. The middle site tests observation, then science.
      for (const field of [0, 1, 1, 2]) {
        const key = g.players[1].hand[0].key;
        g.submit([g.request.options.findIndex(o => o.key === key && o.field === field)]);
      }
      g.submit([0]);
      return g;
    }

    arrange(items) { return items; }

    get placed() {
      return this.players[0].fields.reduce((n, f) => n + f.mis.length, 0);
    }

    get missingKeyCard() {
      // The only winning investigation and its two required evidence cards.
      return [3, 12, 2].some(id => !this.players[0].hand.some(card => card.id === id));
    }

    *setup() {
      yield* super.setup();
      if (this.winner) return;
      const [me, rival] = this.players;
      this.refillCount = 5 - (4 - this.placed);
      yield* this.ask(me, 'refill', '出题完成', [{label:'跳到最后一回合'}]);
      if (this.winner) return;

      // The skipped turns consume the remaining hand and all but the final
      // five cards of our deck. Keep the player's original field layout.
      this.finalStart = this.history.length;
      this.round = 3;
      const spent = [...me.hand.splice(0), ...me.deck.splice(0, me.deck.length - 5)];
      for (const card of spent) {
        card.up = card.known = true;
        this.grave.push(card);
      }
      for (const field of rival.fields) {
        for (const card of [field.center, ...field.mis]) this.reveal(card);
      }
      // Rules.run now starts the human turn and draws the last five cards.
    }

    retry() {
      return Tutorial.restore({...this.save(), history:this.history.slice(0, this.finalStart)});
    }

    // Explain the actual outcome without suggesting another investigation.
    feedback() {
      if (this.winner?.id === 0)
        return '你用一张调查牌连续识破两层误导，再用佐证补齐中心的素质。对手的血染牌进入墓地，你成为唯一的幸存者，立刻获胜。';
      if (this.players[0].dead.includes('血染'))
        return '你打出的血染牌在调查收尾时进入墓地，携带它入局的你立即出局。用它佐证则只需展示，不会进入墓地。';
      const miss = this.events.find(e => e.type === 'miss');
      if (miss)
        return '调查牌和「' + title(miss.cards[0]) + '」没有共同素质。只有调查到中心时，才能用其他手牌佐证。';
      if (this.events.some(e => e.type === 'result' && e.text.includes('主动中断')))
        return '你中断了调查。已识破的误导不会恢复，但本回合的调查次数也不会返还。';
      if (this.players[1].fields.some(f => !f.center))
        return '你侦破了普通中心，获得了奖励，但对手还有现场。要在一次调查内取胜，试着找出对手的血染牌。';
      if (this.investigationUsed)
        return '中心的素质没有全部覆盖。检验前，点选手牌补上所有标有「缺」的素质。';
      return '你在击败对手前结束了回合。牌库抽空后仍能行动，要把握最后一次调查。';
    }
  }
  Duel.Tutorial = Tutorial;
})();
