import fs from 'node:fs';
import '../game/catalog.js';

const notes = {
  6: '已修订：普通版跨现场重排；血染版收回全部误导，再用全部手牌重新布置，可零张结束。',
  12: '已修订：普通版封锁佐证；血染版封锁调查并将本牌置底；持续至现场主人下一回合开始。',
  31: '已修订：普通版收回中心、其余误导入墓；血染版整处现场回库。均视为失去现场，无完全侦破奖励。',
};
const directory = new URL('../docs/', import.meta.url);
fs.mkdirSync(directory, {recursive:true});
// Preserve the editable column when the reference is regenerated later.
const ideas = new Map();
const csvPath = new URL('卡牌效果对照表.csv',directory);
if(fs.existsSync(csvPath)){
  const source=fs.readFileSync(csvPath,'utf8').replace(/^\ufeff/,'');
  const parsed=[];let row=[],field='',quoted=false;
  for(let i=0;i<source.length;i++){
    const char=source[i];
    if(char==='"'){
      if(quoted&&source[i+1]==='"'){field+='"';i++;}else quoted=!quoted;
    }else if(char===','&&!quoted){row.push(field);field='';}
    else if((char==='\n'||char==='\r')&&!quoted){
      if(char==='\r'&&source[i+1]==='\n')i++;
      row.push(field);parsed.push(row);row=[];field='';
    }else field+=char;
  }
  if(field||row.length){row.push(field);parsed.push(row);}
  const header=parsed.shift()||[],id=header.indexOf('编号'),idea=header.indexOf('修订想法');
  if(id>=0&&idea>=0)for(const record of parsed)ideas.set(record[id],record[idea]||'');
}
const escape = value => String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
const rows = MYSTERY_CARDS.map(card => [card.id,card.name,card.q.join('、'),card.normal,card.blood,notes[card.id] || '']);
fs.writeFileSync(new URL('卡牌效果对照表.md',directory),
  '# 当前卡牌效果对照表\n\n' +
  '本表从运行时 `game/catalog.js` 导出，覆盖 38 种卡牌的普通与血染效果。血染效果整段替代普通效果。更新日期：2026-12-17。\n\n' +
  '06「伪造死亡时间」、12「假密室」、31「自杀伪装成他杀」已按用户本轮确认修订。当前规则每回合最多发起一次调查；改查现场、替换调查牌和继续向内调查仍属于同一次调查。\n\n' +
  '本表对应规则存档版本3。普通「假密室」仍显示中心检验界面，仅锁定下方佐证区域。「自杀伪装成他杀」移除中心不算完全侦破，不发抽牌奖励，失去最后一处现场照常淘汰。可在 CSV 的“修订想法”列继续记录新文案；重新导出会保留该列。\n\n' +
  '| 编号 | 卡名 | 素质 | 普通效果 | 血染效果 | 修订备注 |\n| --- | --- | --- | --- | --- | --- |\n' +
  rows.map(row => '| '+row.map(escape).join(' | ')+' |').join('\n') + '\n');
const csv = [['编号','卡名','素质','普通效果','血染效果','修订备注','修订想法'],...rows.map(row=>[...row,ideas.get(String(row[0]))||''])];
fs.writeFileSync(new URL('卡牌效果对照表.csv',directory),'\ufeff'+csv.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
console.log('已导出 38 种卡牌、76 段效果，以及修订备注。');
