import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const resolutions={
 '8247d786-fbbc-4c1f-b564-6d009b37ccec':'血染开关已移到加号右侧，与数量控件同一行。',
 'ce2316c6-ffd7-4784-bfb2-77a5840d45dc':'出题与对局共用底部固定手牌区，中间区域留给辅助窗。',
 '6f0860a5-a401-4e58-abe8-de173b5258d7':'现场改为桌面上的三列叠牌，误导逐张露出并朝中央展开。',
 '845b3aaf-d8c5-4a8a-9ddf-989b89909bce':'完成出题后保留原牌桌，在头像显示对勾或灰色等待圈。',
 '5d67c474-334e-42ca-a703-e23ec43fdaf9':'固定对手头像、对手场区、中央辅助区、己方场区、手牌与回合控件。',
 'da201045-3b5f-4f4c-89be-f2eb96e8bc02':'选牌与现场之间用箭头连线，确认后才提交；具体诡计目标先选现场再二级选牌。',
 '98067204-7575-4a85-aab6-de832bb569fe':'调查在同一牌桌上进行，中央半透明辅助窗呈现信息和当前选择。',
 '6cd1c081-2c65-47aa-bfd7-e8c10334d5f0':'底部手牌高亮并可直接选佐证；选中牌投影到中央，原牌仍保留在手中。',
 'fdb0b7df-3f74-4e34-8e27-49f7537489e4':'调查结算改为不阻塞操作、自动收起的气泡。'
};
export function migrateReviewV03(input){const data=structuredClone(input);if(data.revision===3)return data;const at=new Date().toISOString();data.revision=3;data.updatedAt=Math.max(Date.now(),Number(data.updatedAt||0)+1);for(const comment of data.comments){if(!resolutions[comment.id])continue;comment.originalContext=comment.originalContext||{page:comment.page,anchor:comment.anchor,anchorLabel:comment.anchorLabel};comment.status='implemented';comment.resolution=resolutions[comment.id];comment.implementedAt=at;}const previousScreen=data.widgetState?.privateContent?.screen;data.widgetState={modelContent:{...(data.widgetState?.modelContent||{}),version:3,currentScreen:'自由行动'},privateContent:{...(data.widgetState?.privateContent||{}),screen:'battle'}};data.revisionMigrations=[...(data.revisionMigrations||[]),{from:2,to:3,at,previousScreen,commentIds:Object.keys(resolutions)}];return data;}
if(process.argv.includes('--apply')){const file=path.join(directory,'workspace-edits.json'),raw=JSON.parse(fs.readFileSync(file,'utf8'));const backup=path.join(directory,'review-backups','before-v03-final');fs.mkdirSync(backup,{recursive:true});if(!fs.existsSync(path.join(backup,'workspace-edits.json')))fs.copyFileSync(file,path.join(backup,'workspace-edits.json'));const data=migrateReviewV03(raw);fs.writeFileSync(file,JSON.stringify(data,null,2));const clean=text=>String(text||'').replace(/\|/g,'／').replace(/\n/g,'<br>');fs.writeFileSync(path.join(directory,'review-implementation-v03.md'),'# v03 UI逻辑批注落实\n\n本轮9条批注均保留原文与ID。\n\n| 界面 | 批注 | 落实 |\n| --- | --- | --- |\n'+data.comments.filter(item=>resolutions[item.id]).map(item=>`| ${item.page} | ${clean(item.body)} | ${clean(item.resolution)} |`).join('\n')+'\n');console.log(JSON.stringify({revision:data.revision,comments:data.comments.length,appliedThisRound:data.comments.filter(item=>resolutions[item.id]).length,remainingOpen:data.comments.filter(item=>!['implemented','superseded'].includes(item.status)).length}));}
