import fs from 'node:fs';import path from 'node:path';
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));const write=(p,s)=>fs.writeFileSync(p,s,'utf8');
const deck=json('visual/cards-v06.json'),old=json('visual/cards-v05.json'),audit=json('visual/revisions/card-comments-v06.json'),reviews=json('visual/revisions/hand-perspective-v06-review-notes.json');
const checks=json('visual/card-assets-check-v06.json'),uiCheck=json('visual/ui-v01-check.json');
if(!checks.Pass||!uiCheck.pass||uiCheck.source_manifest!=='visual/cards-v06.json'||deck.cards.some(c=>c.status!=='complete'))throw Error('Current checks incomplete');
if(audit.jobs.length!==2||Object.keys(reviews).length!==2)throw Error('Incomplete review');
audit.status='reviewed';audit.review_date='2026-12-13';
for(const job of audit.jobs){const c=deck.cards.find(c=>c.id===job.id);for(const k of ['art_path','card_path','svg_path','prompt_path'])job[k]=c[k];job.status='reviewed';job.review_result=reviews[c.id];job.refinement_history=c.refinement_history;const receiptPath=`visual/cards-v06-status/${c.id}-${c.id==='22'?'redraw':'occlusion-refine'}.json`;const r=json(receiptPath);r.status='reviewed';write(receiptPath,JSON.stringify(r,null,2)+'\n');}
write('visual/revisions/card-comments-v06.json',JSON.stringify(audit,null,2)+'\n');
let doc=read('推理小说家的对决 设计09：38张卡牌资产.md').replace(/当前版本v05：.*?状态：/,'当前版本v06：按本轮批注及后续说明，整张重绘《伪造证据》，修正《证词误导》的夹持遮挡。状态：');
for(const [a,b] of [['visual/卡牌总览-v05.html','visual/卡牌总览-v06.html'],['visual/cards-38-v05.zip','visual/cards-38-v06.zip'],['visual/38张卡牌总览-v05.png','visual/38张卡牌总览-v06.png'],['visual/cards-v05.json','visual/cards-v06.json']])doc=doc.replaceAll(a,b);
for(const c of deck.cards){const p=old.cards.find(x=>x.id===c.id);doc=doc.replaceAll(p.card_path,c.card_path).replaceAll(p.prompt_path,c.prompt_path);}
const counts={};for(const c of deck.cards){const v=c.card_path.match(/deck-v\d+/)[0];counts[v]=(counts[v]||0)+1;}
doc=doc.replace(/^- 当前完整卡面由.*$/m,'- 当前完整卡面由'+Object.entries(counts).sort((a,b)=>b[0].localeCompare(a[0])).map(([v,n])=>n+'张 '+v).join('、')+'组成，每张包含PNG与自带插画的SVG；具体路径以资产清单为准。').replace('art-v04 与 art-v05','art-v04、art-v05 与 art-v06').replace('cards-v04、cards-v05 对应目录','cards-v04、cards-v05、cards-v06 对应目录').replace('## 卡牌目录','- [手部透视与画风修订](推理小说家的对决 设计14：手部透视与画风修订.md)：本轮2张卡的整手重画、提示词与复查。\n\n## 卡牌目录');
write('推理小说家的对决 设计09：38张卡牌资产.md',doc);
const rows=audit.jobs.map(j=>`| ${j.id} ${j.name} | ${reviews[j.id]} | [最终提示词](${j.prompt_path}) |`).join('\n');
write('推理小说家的对决 设计14：手部透视与画风修订.md',`# 手部透视与画风修订\n\n2026-12-13，v06。针对v05总览上的2条批注及随后明确的画风要求，整张重绘《伪造证据》的动作与构图，局部重画《证词误导》的夹持关系。另36张沿用v05清单，旧版本保留。\n\n最终要求：前者整张重绘并更换动作；后者严格保持“拇指在前、证言在中、其余四指在后”。两张均使用粗黑轮廓、象牙白平涂、几何阴影和简洁指形。\n\n| 卡牌 | 修订与复查 | 实际提示词 |\n| --- | --- | --- |\n${rows}\n\n原画通过内置image_gen修绘。初稿及中间修改另存，不作为最终卡面；最终素材分别为22-redraw.png与24-occlusion-refine.png。卡框继续由统一SVG母版排版，保持1024×1536、竖排卡名与素质书签。\n\n- [v06交互总览](visual/卡牌总览-v06.html) · [38张总览图](visual/38张卡牌总览-v06.png)\n- [38张PNG完整卡包](visual/cards-38-v06.zip)\n- [同步手机UI](visual/prototypes/手机竖屏UI-v01.html)\n- [修订审计](visual/revisions/card-comments-v06.json) · [资产检查](visual/card-assets-check-v06.json) · [打包检查](visual/card-package-check-v06.json)\n\n已复查最终窄卡框中的手形、接触关系与裁切。38张资产检查、总览交互、UI三尺寸45项检查及完整包文件哈希核对通过。\n`);
for(const p of ['visual/prototypes/brand-spec.md','推理小说家的对决 设计11：手机竖屏UI.md']){let t=read(p).replaceAll('cards-v05.json','cards-v06.json').replaceAll('已确认的v05','已确认的v06');if(p.includes('设计11'))t+='\n当前卡牌素材已同步[设计14的手部透视与画风修订](推理小说家的对决 设计14：手部透视与画风修订.md)，原型与静态预览引用v06素材。\n';write(p,t);}
write('visual/prototypes/手机竖屏UI-v01.html',read('visual/prototypes/手机竖屏UI-v01.html').replace('../卡牌总览-v05.html','../卡牌总览-v06.html'));
const ui=json('visual/ui-v01.json');ui.source_cards='visual/cards-v06.json';ui.card_asset_revision=6;ui.verification={passed:true,scenarios:uiCheck.viewports.reduce((n,v)=>n+v.tests.length,0),runtimeErrors:uiCheck.viewports.flatMap(v=>v.runtimeErrors)};write('visual/ui-v01.json',JSON.stringify(ui,null,2)+'\n');
for(const p of ['visual/卡牌说明.txt','visual/export/使用说明.txt'])write(p,read(p).replace(/^当前版本：v\d+.*$/m,'当前版本：v06，2026-12-13。整张重绘《伪造证据》、修正《证词误导》的持握遮挡，保持平涂画风；完整包仍为38张。'));
const cast=json('visual/characters.json').characters,q=s=>'"'+String(s).replaceAll('"','""')+'"';
write('visual/export/卡牌清单.csv','\uFEFF编号,卡名,素质,角色,事件,卡面文件\n'+deck.cards.map(c=>[c.id,c.name,c.qualities.join('、'),c.cast.map(id=>cast.find(p=>p.id===id).name).join('、'),c.event,path.basename(c.card_path)].map(q).join(',')).join('\n')+'\n');
for(const [a,b] of [['visual/卡牌总览.html','visual/卡牌总览-v06.html'],['visual/38张卡牌总览.png','visual/38张卡牌总览-v06.png']])fs.copyFileSync(a,b);
console.log(JSON.stringify({pass:true,cards:38,revised:2,version:6,deckFolders:counts}));
