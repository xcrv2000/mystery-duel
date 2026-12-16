import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const write=(p,s)=>fs.writeFileSync(path.join(root,p),s,'utf8');
const deck=json('visual/cards-v05.json'),old=json('visual/cards-v04.json'),audit=json('visual/revisions/card-comments-v05.json'),reviews=json('visual/revisions/hand-details-v05-review-notes.json');
const assetCheck=json('visual/card-assets-check-v05.json'),uiCheck=json('visual/ui-v01-check.json');
if(!assetCheck.Pass||!uiCheck.pass||uiCheck.source_manifest!=='visual/cards-v05.json')throw Error('Current checks not passing');
if(audit.jobs.length!==11||Object.keys(reviews).length!==11||deck.cards.some(c=>c.status!=='complete'))throw Error('Incomplete review/render');
if(JSON.stringify(audit.jobs.flatMap(j=>j.comments).sort((a,b)=>a-b))!==JSON.stringify(Array.from({length:13},(_,i)=>i+1)))throw Error('Comment coverage');
audit.status='reviewed';audit.review_date='2026-12-13';
for(const j of audit.jobs){const c=deck.cards.find(c=>c.id===j.id);j.status='reviewed';for(const k of ['art_path','card_path','svg_path','prompt_path'])j[k]=c[k];j.review_result=reviews[c.id];j.revision_history=c.revision_history;const receipt=json(`visual/cards-v05-status/${c.id}.json`);receipt.status='reviewed';receipt.final_art_path=c.art_path;receipt.final_prompt_path=c.prompt_path;write(`visual/cards-v05-status/${c.id}.json`,JSON.stringify(receipt,null,2)+'\n');}
write('visual/revisions/card-comments-v05.json',JSON.stringify(audit,null,2)+'\n');
const docPath='推理小说家的对决 设计09：38张卡牌资产.md';let doc=read(docPath).replace(/当前版本v04：.*?状态：/,'当前版本v05：已按本轮13条手部与肩臂细节批注修订11张卡。状态：');
for(const [a,b] of [['visual/卡牌总览-v04.html','visual/卡牌总览-v05.html'],['visual/cards-38-v04.zip','visual/cards-38-v05.zip'],['visual/38张卡牌总览-v04.png','visual/38张卡牌总览-v05.png'],['visual/cards-v04.json','visual/cards-v05.json']])doc=doc.replaceAll(a,b);
for(const c of deck.cards){const p=old.cards.find(x=>x.id===c.id);doc=doc.replaceAll(p.card_path,c.card_path).replaceAll(p.prompt_path,c.prompt_path);}
const counts={};for(const c of deck.cards){const v=c.card_path.match(/deck-v\d+/)[0];counts[v]=(counts[v]||0)+1;}
const groups=Object.entries(counts).sort((a,b)=>b[0].localeCompare(a[0])).map(([v,n])=>n+'张 '+v).join('、');
doc=doc.replace(/^- 当前完整卡面由.*$/m,'- 当前完整卡面由'+groups+'组成，每张包含PNG与自带插画的SVG；具体路径以资产清单为准。').replace('art-v03 与 art-v04','art-v03、art-v04 与 art-v05').replace('cards-v03、cards-v04 对应目录','cards-v03、cards-v04、cards-v05 对应目录');
doc=doc.replace('## 卡牌目录','- [手部细节修订记录](推理小说家的对决 设计13：手部细节修订.md)：本轮13条批注、11张卡及逐张提示词。\n\n## 卡牌目录');write(docPath,doc);
const rows=audit.jobs.map(j=>`| ${j.id} ${j.name} | ${j.comments.join('、')} | ${reviews[j.id]} | [提示词](${j.prompt_path}) |`).join('\n');
const rev=`# 推理小说家的对决：手部细节修订\n\n日期：2026-12-13。当前版本v05。按v04总览上的13条批注修订11张卡，另27张沿用v04清单。所有旧版本保留。\n\n修改范围为握笔、控屏、持面具、按指纹、拿纸、抓布与握印章的手指、左右朝向、手腕连接，以及《掩盖真正死因》倒地人物的肩臂。保持角色造型、叙事、卡框、卡名、素质与既有UI布局。\n\n原画使用内置image_gen逐张局部修绘；卡框、中文卡名和素质书签仍由统一SVG母版输出。每张均检查原画及最终窄卡框中的手部可见性。\n\n| 卡牌 | 批注编号 | 复查结果 | 实际提示词 |\n| --- | --- | --- | --- |\n${rows}\n\n## 交付与检查\n\n- [v05交互卡牌总览](visual/卡牌总览-v05.html)\n- [38张完整PNG下载包](visual/cards-38-v05.zip)\n- [38张总览图](visual/38张卡牌总览-v05.png)\n- [同步更新的手机UI](visual/prototypes/手机竖屏UI-v01.html)\n- [修改审计](visual/revisions/card-comments-v05.json) · [逐张复查说明](visual/revisions/hand-details-v05-review-notes.json)\n- [资产检查](visual/card-assets-check-v05.json) · [总览交互](visual/card-gallery-check-v05.json) · [打包检查](visual/card-package-check-v05.json)\n\n38张卡名、素质、1024×1536尺寸、文件齐全、SVG内嵌图一致、插画独立与本轮替换范围均通过检查。手机UI引用v05素材并重出静态预览，三尺寸45项检查通过；完整ZIP包含38张PNG、便携CSV与说明。\n`;
write('推理小说家的对决 设计13：手部细节修订.md',rev);
for(const p of ['visual/prototypes/brand-spec.md','推理小说家的对决 设计11：手机竖屏UI.md']){let t=read(p).replaceAll('cards-v04.json','cards-v05.json').replaceAll('已确认的v04','已确认的v05').replaceAll('当前 v04','当前 v05');if(p.includes('设计11'))t+='\n卡牌素材更新：已同步[设计13的手部细节修订](推理小说家的对决 设计13：手部细节修订.md)，当前原型与静态预览引用v05卡面，界面布局不变。\n';write(p,t);}
write('visual/prototypes/手机竖屏UI-v01.html',read('visual/prototypes/手机竖屏UI-v01.html').replace('../卡牌总览-v04.html','../卡牌总览-v05.html'));
const ui=json('visual/ui-v01.json');ui.source_cards='visual/cards-v05.json';ui.card_asset_revision=5;ui.verification={passed:true,scenarios:uiCheck.viewports.reduce((n,v)=>n+v.tests.length,0),runtimeErrors:uiCheck.viewports.flatMap(v=>v.runtimeErrors)};write('visual/ui-v01.json',JSON.stringify(ui,null,2)+'\n');
for(const p of ['visual/卡牌说明.txt','visual/export/使用说明.txt'])write(p,read(p).replace(/^当前版本：v\d+.*$/m,'当前版本：v05，2026-12-13。本轮按13条手部与肩臂细节批注修订11张卡，完整包仍为38张。'));
const cast=json('visual/characters.json').characters,q=s=>'"'+String(s).replaceAll('"','""')+'"';
write('visual/export/卡牌清单.csv','\uFEFF编号,卡名,素质,角色,事件,卡面文件\n'+deck.cards.map(c=>[c.id,c.name,c.qualities.join('、'),c.cast.map(id=>cast.find(p=>p.id===id).name).join('、'),c.event,path.basename(c.card_path)].map(q).join(',')).join('\n')+'\n');
for(const [a,b] of [['visual/卡牌总览.html','visual/卡牌总览-v05.html'],['visual/38张卡牌总览.png','visual/38张卡牌总览-v05.png']])fs.copyFileSync(path.join(root,a),path.join(root,b));
console.log(JSON.stringify({pass:true,cards:38,revised:11,comments:13,deckFolders:counts,uiAssets:5}));
