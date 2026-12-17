// User-approved rule text for the font size preview.
(() => {
  const texts = [
    '回合开始时，手牌补至五张。',
    '每回合最多发起一次调查。',
    '调查失败也会消耗调查次数。',
    '自己的回合可以多次布置误导。',
    '误导通常从最外侧开始调查。',
    '一般有共同素质即可识破误导。',
    '破解中心须满足全部素质。',
    '佐证牌展示后仍留在手中。',
    '血染牌进入墓地，原持有者淘汰。',
    '血染牌用作佐证不会进入墓地。',
    '血染效果会替代普通效果。',
    '回合末牌库为空则淘汰。',
    '失去最后一处现场即淘汰。',
    '最后一位存活的玩家获胜。',
  ];
  const tips=Object.freeze(texts.map((text,index)=>Object.freeze({id:index+1,text})));
  function next(previous,random=Math.random){
    const choices=tips.filter(tip=>tip.id!==previous);
    return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
  }
  globalThis.DuelRuleHints={tips,next};
})();
