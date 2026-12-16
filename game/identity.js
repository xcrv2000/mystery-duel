/* Display aliases are kept separate from the names stored in a match. */
(() => {
  'use strict';
  Duel.identity = S => {
    const role = avatar => MYSTERY_PEOPLE[avatar]?.name || '其他玩家';
    function playerName(seat) {
      const p = S.match?.players[seat];
      if (seat === 0) return p?.name ?? S.name;
      const avatar = p?.avatar ?? S.botAvatars[seat-1];
      return S.streamerMode ? role(avatar) : p?.name ?? role(avatar);
    }
    function text(value) {
      const source = String(value ?? '');
      if (!S.streamerMode || !S.match) return source;
      const aliases = new Map(S.match.players.slice(1).map(p=>[p.name,role(p.avatar)]));
      for (const name of [S.name,S.match.players[0].name]) aliases.set(name,name);
      const names = [...aliases.keys()].filter(Boolean).sort((a,b)=>b.length-a.length);
      const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const pattern = new RegExp('(?:'+names.map(escape).join('|')+')(?=\\s|的|将|$)','g');
      return source.replace(pattern, name=>aliases.get(name));
    }
    function result(record) {
      if (!S.streamerMode) return {names:record.names,winner:record.winner};
      const players = record.players;
      if (players) return {
        names:players.map(p=>p.id===0?p.name:role(p.avatar)),
        winner:players.find(p=>p.id===record.winnerId)?.id===0
          ? players.find(p=>p.id===0).name
          : role(players.find(p=>p.id===record.winnerId)?.avatar),
      };
      // Earlier local results contain names only. They have no avatar mapping.
      const labels = new Map(record.names.map((name,i)=>[name,name===S.name?name:'玩家'+(i+1)]));
      return {names:record.names.map(name=>labels.get(name)),winner:labels.get(record.winner)||'获胜玩家'};
    }
    const lossText = value => value === '失去最后一处现场' ? '最后一处现场已失守。' : text(value);
    return {playerName,text,result,lossText};
  };
})();
