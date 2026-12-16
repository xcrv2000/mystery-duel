import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const write=(p,s)=>fs.writeFileSync(path.join(root,p),s,'utf8');
const deck=json('visual/cards-v04.json'),old=json('visual/cards-v03.json'),audit=json('visual/revisions/card-comments-v04.json'),reviews=json('visual/revisions/anatomy-v04-review-notes.json');
const assetCheck=json('visual/card-assets-check-v04.json'),uiCheck=json('visual/ui-v01-check.json');
if(!assetCheck.Pass||!uiCheck.pass||uiCheck.source_manifest!=='visual/cards-v04.json')throw new Error('Final checks are not current or passing');
if(audit.jobs.length!==16||Object.keys(reviews).length!==16||deck.cards.some(c=>c.status!=='complete'))throw new Error('Incomplete review or render');
const commentIds=audit.jobs.flatMap(j=>j.comments).sort((a,b)=>a-b);
if(JSON.stringify(commentIds)!==JSON.stringify(Array.from({length:19},(_,i)=>i+1)))throw new Error('Comment coverage');
audit.status='reviewed';audit.review_date='2026-12-13';
for(const job of audit.jobs){const c=deck.cards.find(c=>c.id===job.id);job.status='reviewed';job.art_path=c.art_path;job.card_path=c.card_path;job.svg_path=c.svg_path;job.prompt_path=c.prompt_path;job.review_result=reviews[c.id];job.revision_history=c.revision_history;const receipt=json('visual/cards-v04-status/'+c.id+'.json');receipt.status='reviewed';receipt.final_art_path=c.art_path;receipt.final_prompt_path=c.prompt_path;write('visual/cards-v04-status/'+c.id+'.json',JSON.stringify(receipt,null,2)+'\n');}
write('visual/revisions/card-comments-v04.json',JSON.stringify(audit,null,2)+'\n');
const docPath='推理小说家的对决 设计09：38张卡牌资产.md';let doc=read(docPath);
doc=doc.replace(/当前版本v03：.*?状态：/,'当前版本v04：已完成本轮19条人体结构批注，修订16张卡。状态：');
for(const [a,b] of [['visual/卡牌总览-v03.html','visual/卡牌总览-v04.html'],['visual/cards-38-v03.zip','visual/cards-38-v04.zip'],['visual/38张卡牌总览-v03.png','visual/38张卡牌总览-v04.png'],['visual/cards-v03.json','visual/cards-v04.json']])doc=doc.replaceAll(a,b);
for(const c of deck.cards){const p=old.cards.find(x=>x.id===c.id);doc=doc.replaceAll(p.card_path,c.card_path).replaceAll(p.prompt_path,c.prompt_path);}
const counts={};for(const c of deck.cards){const v=c.card_path.match(/deck-v\d+/)[0];counts[v]=(counts[v]||0)+1;}
const groups=Object.entries(counts).sort((a,b)=>b[0].localeCompare(a[0])).map(([v,n])=>n+'张 '+v).join('、');
doc=doc.replace(/^- 当前完整卡面由.*$/m,'- 当前完整卡面由'+groups+'组成，每张包含PNG与自带插画的SVG；具体路径以资产清单为准。').replace('art-v01、art-v02 与 art-v03','art-v01、art-v02、art-v03 与 art-v04').replace('cards-v01、cards-v02、cards-v03 对应目录','cards-v01、cards-v02、cards-v03、cards-v04 对应目录');
doc=doc.replace('## 卡牌目录','- [人体结构修订记录](推理小说家的对决 设计12：人体结构修订.md)：本轮19条批注与16张卡的修绘、复查和提示词。\n\n## 卡牌目录');write(docPath,doc);
const revPath='推理小说家的对决 设计12：人体结构修订.md';let rev=read(revPath).replace('19条批注对应16张卡，局部修绘与逐项复查中。','19条批注对应16张卡，修绘、卡框复查、导出与引用同步完成。').replace('visual/prompts/cards-v04/20.txt','visual/prompts/cards-v04/20-refine.txt');
rev=rev.replace('最终将同步交互卡牌总览、38张PNG下载包、卡牌目录，以及手机UI的素材引用与静态预览。','已同步交互卡牌总览、38张PNG下载包、卡牌目录，以及手机UI的素材引用与静态预览。');
rev+='\n## 交付与验证结果\n\n- [打开v04卡牌总览](visual/卡牌总览-v04.html)\n- [38张PNG下载包](visual/cards-38-v04.zip)\n- [38张卡面总览](visual/38张卡牌总览-v04.png)\n- [同步更新的手机UI](visual/prototypes/手机竖屏UI-v01.html)\n- [逐张复查说明](visual/revisions/anatomy-v04-review-notes.json)\n- [资产检查](visual/card-assets-check-v04.json) · [总览交互](visual/card-gallery-check-v04.json) · [打包检查](visual/card-package-check-v04.json)\n\n38张卡名与素质、原画和卡面尺寸、SVG内嵌图一致性、原画独立性与文件齐全性均通过核对。本轮16张替换，其余22张沿用v03清单对应文件。总览交互通过；手机UI已改用v04素材，并重出静态预览，三尺寸45项既有检查通过。\n\n《掩盖真正死因》在[首次结构修正提示词](visual/prompts/cards-v04/20.txt)之后，另做一次[手掌向内收的微调](visual/prompts/cards-v04/20-refine.txt)，确保最终窄卡框中能看到完整手掌。\n';write(revPath,rev);
for(const p of ['visual/prototypes/brand-spec.md','推理小说家的对决 设计11：手机竖屏UI.md']){let t=read(p);t=t.replaceAll('cards-v03.json','cards-v04.json').replace('已确认的v03资产','已确认的v04资产').replace('已确认的v03资产','已确认的v04资产').replace('已确认的v03','已确认的v04').replace('当前 v03','当前 v04').replace('已确认的v03','已确认的v04');if(p.includes('设计11'))t+='\n卡牌素材更新：已同步[设计12的人体结构修订](推理小说家的对决 设计12：人体结构修订.md)，当前原型与静态预览引用v04卡面，界面布局不变。\n';write(p,t);}
let prototype=read('visual/prototypes/手机竖屏UI-v01.html').replace('../卡牌总览-v03.html','../卡牌总览-v04.html');write('visual/prototypes/手机竖屏UI-v01.html',prototype);
const ui=json('visual/ui-v01.json');ui.source_cards='visual/cards-v04.json';ui.card_asset_revision=4;ui.verification={passed:true,scenarios:uiCheck.viewports.reduce((n,v)=>n+v.tests.length,0),runtimeErrors:uiCheck.viewports.flatMap(v=>v.runtimeErrors)};write('visual/ui-v01.json',JSON.stringify(ui,null,2)+'\n');
for(const p of ['visual/卡牌说明.txt','visual/export/使用说明.txt']){let t=read(p).replace(/^当前版本：v\d+.*$/m,'当前版本：v04，2026-12-13。本轮按19条人体结构批注修订16张卡，完整包仍为38张。');write(p,t);}
const cast=json('visual/characters.json').characters,quote=s=>'"'+String(s).replaceAll('"','""')+'"';
const csv='编号,卡名,素质,角色,事件,卡面文件\n'+deck.cards.map(c=>[c.id,c.name,c.qualities.join('、'),c.cast.map(id=>cast.find(p=>p.id===id).name).join('、'),c.event,path.basename(c.card_path)].map(quote).join(',')).join('\n');write('visual/export/卡牌清单.csv','\uFEFF'+csv+'\n');
fs.copyFileSync(path.join(root,'visual/卡牌总览.html'),path.join(root,'visual/卡牌总览-v04.html'));fs.copyFileSync(path.join(root,'visual/38张卡牌总览.png'),path.join(root,'visual/38张卡牌总览-v04.png'));
console.log(JSON.stringify({pass:true,cards:38,revised:16,comments:19,deckFolders:counts,uiAssets:4}));
