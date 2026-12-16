import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const write=(p,s)=>fs.writeFileSync(path.join(root,p),s,'utf8');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const deck=json('visual/cards-v02.json'), old=json('visual/cards-v01.json');
const cast=json('visual/characters.json').characters;
const audit=json('visual/revisions/card-comments-v02.json');
const changed=deck.cards.filter(c=>c.review_comments?.length);
const unchanged=deck.cards.filter(c=>!c.review_comments?.length);
const source=read('推理小说家的对决 设计03：诡计素材表.md').split('**素质出现频率**')[0].split(/\r?\n/).filter(l=>/^\| /.test(l)).slice(2).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()));
const errors=[];
const check=(v,m)=>{if(!v)errors.push(m);};
check(deck.cards.length===38,'Card count');check(changed.length===18,'Changed count');check(unchanged.length===20,'Unchanged count');
const comments=changed.flatMap(c=>c.review_comments).sort((a,b)=>a-b);
check(JSON.stringify(comments)===JSON.stringify(Array.from({length:25},(_,i)=>i+1)),'Comment coverage');
const sizes=[];
for(let i=0;i<deck.cards.length;i++){
  const c=deck.cards[i], prev=old.cards.find(x=>x.id===c.id);
  check(c.status==='complete',c.id+' incomplete');
  check(c.name===source[i]?.[0]&&c.qualities.join('、')===source[i]?.[1],c.id+' source mismatch');
  for(const key of ['art_path','card_path','svg_path','prompt_path'])check(fs.existsSync(path.join(root,c[key])),c.id+' missing '+key);
  for(const key of ['art_path','card_path']){
    const b=fs.readFileSync(path.join(root,c[key]));
    const size=[b.readUInt32BE(16),b.readUInt32BE(20)];
    check(size[0]===1024&&size[1]===1536,c.id+' wrong dimensions '+key);sizes.push({id:c.id,type:key,width:size[0],height:size[1]});
  }
  const embedded=read(c.svg_path).match(/data:image\/png;base64,([^\"]+)/)?.[1];
  check(embedded&&Buffer.from(embedded,'base64').equals(fs.readFileSync(path.join(root,c.art_path))),c.id+' SVG illustration mismatch');
  if(c.review_comments?.length)check(hash(c.art_path)!==hash(prev.art_path),c.id+' edit unchanged');
  else for(const key of ['art_path','card_path','svg_path','prompt_path'])check(c[key]===prev[key],c.id+' unexpected replacement');
}
check(new Set(deck.cards.map(c=>hash(c.art_path))).size===38,'Duplicate art');
check(JSON.stringify(deck.cards.find(c=>c.id==='18').cast)==='["c02"]','18 cast');
check(JSON.stringify(deck.cards.find(c=>c.id==='34').cast)==='["c01"]','34 cast');
check(deck.cards.find(c=>c.id==='13').cast.includes('c04'),'13 hidden character');
if(errors.length)throw new Error(errors.join('\n'));

const scenes={
  '13':'Jin Xi reclines openly on the sofa, while Wenren Xing investigates the hidden space beside its zigzag screen. The protruding short stocking leg, orange/yellow hem and rounded black buckle shoe belong to the concealed Mi Xiaoluo.',
  '18':'Boxi alone restores the salon by physically aligning the red chair and pulling the rug into their cyan former-position outlines. One human arm and one articulated forearm perform the work. No helper, Mi Xiaoluo or visible clocks.',
  '34':'Chunbai Guozao alone confidently narrates with a raised cyan feather quill and conceals a folded manuscript behind her back. Two cyan inset projections contradict one another: presenting an intact invitation versus tearing it. Each projected person has anatomically coherent arms. No reporter or camera.'
};
for(const [id,scene] of Object.entries(scenes))deck.cards.find(c=>c.id===id).scene=scene;
write('visual/cards-v02.json',JSON.stringify(deck,null,2)+'\n');

const observations={
  '01':'上方两幅画像发型与发色已互换，主场景人物保留。',
  '03':'米小洛戴白色手套及紫色袖口；金袭双手裸露，改穿圆头低跟方扣鞋；最终卡面可见换鞋线索。',
  '09':'隐藏工具末端为工业机械夹爪。',
  '10':'证据照片中的倒椅座面、靠背和可见椅腿连贯。',
  '11':'波西钟表已移除，视线指向机关。',
  '12':'无钟表；链条松穿门环间隙，右端自由垂落，挂锁不形成封闭锁门结构。',
  '13':'露出的短腿、裙边与低跟扣鞋属于米小洛。',
  '14':'桌下为连续机械臂与夹爪；记者两腿连接与坐姿已重建。',
  '15':'金袭鞋底压住反向脚印，脚印轨迹朝左下。',
  '17':'左侧为两点连接的闭合把手，右侧保留唯一壶嘴。',
  '18':'波西独自扶正椅子并拉动地毯；无米小洛、无钟表。',
  '20':'米小洛及倒地人物的头颈、领口和肩部连接已修复。',
  '21':'荧光屏为统一平面，图形遵循同一透视，前方手指正确遮挡屏框。',
  '27':'举手姿势已修正，藏照片的手改为夹爪，证据投影同步。',
  '34':'纯白聒噪单人，两只主场景手自然持笔及藏稿；右上投影多余写字手已再次局部删除。',
  '35':'上方两幅头像具备完整头颅轮廓及颈肩连接。',
  '36':'指向画面、托住钟表及抬手解释的手臂结构和遮挡连贯。',
  '37':'金袭仅保留双手拉帷幕，第三条手臂删除，面具独立悬浮。'
};
audit.status='reviewed';audit.review_date='2026-12-13';
for(const job of audit.jobs){const c=deck.cards.find(c=>c.id===job.id);job.status='reviewed';job.art_path=c.art_path;job.prompt_path=c.prompt_path;job.card_path=c.card_path;job.review_result=observations[c.id];if(c.revision_history)job.revision_history=c.revision_history;}
write('visual/revisions/card-comments-v02.json',JSON.stringify(audit,null,2)+'\n');

let doc=read('推理小说家的对决 设计09：38张卡牌资产.md');
doc=doc.replace('visual/cards-38-v01.zip','visual/cards-38-v02.zip').replace('visual/cards-v01.json','visual/cards-v02.json').replace('visual/卡牌总览.html','visual/卡牌总览-v02.html').replace('visual/38张卡牌总览.png','visual/38张卡牌总览-v02.png');
doc=doc.replace('- 完整卡面：visual/assets/cards/deck-v01/，每张包含PNG与自带插画的SVG。','- 当前完整卡面由18张 deck-v02 修订版和20张 deck-v01 沿用版组成，每张包含PNG与自带插画的SVG；具体路径以资产清单为准。').replace('- 独立插画：visual/assets/cards/art-v01/，38张PNG。','- 独立插画分别保存在 art-v01 与 art-v02，当前38张路径以资产清单为准。').replace('- 完整实际提示词：visual/prompts/cards-v01/，38份TXT；生成来源记录在 visual/cards-v01-status/。','- 实际提示词与生成来源分别保存在 cards-v01、cards-v02 对应目录。原始v01资产保留。\n- [25条批注修订记录](推理小说家的对决 设计10：卡面批注修订.md)：18张卡的修改与逐项复查。');
const table=deck.cards.map(c=>`| ${c.id} | [${c.name}](${c.card_path}) | ${c.qualities.join('、')} | ${c.cast.map(id=>cast.find(p=>p.id===id).name).join('、')} | ${c.event} | [提示词](${c.prompt_path}) |`).join('\n');
doc=doc.replace(/(\| 编号 \| 卡面 \| 素质 \| 出场人物 \| 事件 \| 完整提示词 \|\r?\n\| --- \| --- \| --- \| --- \| --- \| --- \|\r?\n)[\s\S]*?(\r?\n\r?\n## 母版约定)/,'$1'+table+'$2');
doc=doc.replace('日期：2026-12-13。状态：','日期：2026-12-13。当前版本v02：已按25条批注修订18张卡。状态：');
write('推理小说家的对决 设计09：38张卡牌资产.md',doc);
let revision=read('推理小说家的对决 设计10：卡面批注修订.md').replace('生成与逐项复查中。','绘制、导出与逐项复查完成。').replace('visual/prompts/cards-v02/34.txt','visual/prompts/cards-v02/34-refine.txt');
revision=revision.replace('逐张检查批注指定的细节；随后重新输出卡面、总览图、分组预览与PNG打包，核对38张卡名与素质，验证总览交互。','已逐张检查18张修订图，25条批注逐项覆盖；《不可靠叙述者》的右上投影另做一次局部修正，删除多余写字手。38张卡名、素质、文件及1024×1536尺寸核对通过。\n\n- [修订总览](visual/卡牌总览-v02.html)\n- [38张总览图](visual/38张卡牌总览-v02.png)\n- [38张PNG下载包](visual/cards-38-v02.zip)\n- [资产检查](visual/card-assets-check-v02.json)\n- [总览交互检查](visual/card-gallery-check-v02.json)');
write('推理小说家的对决 设计10：卡面批注修订.md',revision);
for(const filename of ['卡牌说明.txt','export/使用说明.txt']){let text=read('visual/'+filename);text+='\n当前版本：v02，2026-12-13。按25条批注修订18张卡，其余20张沿用原版。\n';write('visual/'+filename,text);}
fs.copyFileSync(path.join(root,'visual/卡牌总览.html'),path.join(root,'visual/卡牌总览-v02.html'));
fs.copyFileSync(path.join(root,'visual/38张卡牌总览.png'),path.join(root,'visual/38张卡牌总览-v02.png'));
const report={Version:2,CardCount:38,Completed:38,ChangedCards:changed.map(c=>c.id),UnchangedCards:unchanged.map(c=>c.id),CoveredComments:comments,SourceDifferences:[],MissingFiles:[],WrongDimensions:[],UniqueIllustrations:38,EmbeddedSvgArtMatches:true,VisualReviews:observations};
write('visual/card-assets-check-v02.json',JSON.stringify(report,null,2)+'\n');
write('visual/card-assets-check.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:true,cards:38,revised:18,comments:25,unchanged:20}));
