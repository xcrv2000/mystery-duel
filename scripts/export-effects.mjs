import fs from 'node:fs';
import '../game/catalog.js';

const notes = {
  6: '普通版：单现场重排偏弱，待设计新效果。',
  12: '普通版：禁止同回合再次调查，与每回合一次调查重叠，待改。',
  31: '普通／血染版：限制本回合再次发起调查的部分，需结合一次调查规则重审。',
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
  '本轮只整理并标记待修订项，**尚未改动任何卡牌效果**。当前规则每回合最多发起一次调查；改查现场、替换调查牌和继续向内调查仍属于同一次调查。\n\n' +
  '重点待定：06「伪造死亡时间」普通版、12「假密室」普通版、31「自杀伪装成他杀」的两种版本。可在 CSV 的“修订想法”列记录新文案；定稿后同时更新设计06、运行时效果、卡面与测试。\n\n' +
  '| 编号 | 卡名 | 素质 | 普通效果 | 血染效果 | 修订备注 |\n| --- | --- | --- | --- | --- | --- |\n' +
  rows.map(row => '| '+row.map(escape).join(' | ')+' |').join('\n') + '\n');
const csv = [['编号','卡名','素质','普通效果','血染效果','修订备注','修订想法'],...rows.map(row=>[...row,ideas.get(String(row[0]))||''])];
fs.writeFileSync(new URL('卡牌效果对照表.csv',directory),'\ufeff'+csv.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
console.log('已导出 38 种卡牌、76 段效果，以及待修订标记。');
