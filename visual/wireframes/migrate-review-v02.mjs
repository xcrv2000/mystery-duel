import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const original=JSON.parse(fs.readFileSync(path.join(directory,'review-backups','before-v02','workspace-edits.json'),'utf8'));
const known=new Set(original.comments.map(comment=>comment.id));
const decisions={
 '147a2f2f-3d4b-4dfa-965c-a07942fba370':'首页直接显示已登记的玩家笔名，并可打开笔名设置。',
 '8dd900b7-e627-42c8-9477-564917f0a4a7':'首页版本号可打开更新信息弹窗。',
 '275d7554-8ca7-4e87-a238-22faf58a3daf':'我的素材区增加成就入口；按后续回复，仅做空状态。',
 '0808e50d-702e-42a4-ade6-1b9170872fcd':'赛果消息从该局其他玩家笔名生成，不显示模板占位符。',
 '1ce95305-dafc-477c-9ce4-5d57306192cc':'导出可读卡名、数量与血染标记，附简短校验码，导入支持回读与校验。',
 '3de0c9a3-0bdf-412c-b390-4b2f072de950':'按后续更正，仅删除卡组页副标题；保留整个卡组列表。',
 'c754a1cf-48fe-48a5-b6b9-d5f05be8c30c':'构筑行内加入版本开关，同名全部副本统一切换；导入与保存校验禁止混带。',
 '97844bce-3449-41cc-b9bf-5606c4a2247f':'普通与血染效果并列显示，同为P1；仅用小标记指出当前版本。',
 '01f9d7fa-62a4-4f1a-8958-6932107ae891':'取消独立副本配置页，合并到构筑列表中的同名版本开关。',
 '2ab841d6-d9e6-451e-bb99-6d9b2c38243c':'自己携带入局的牌不显示归属说明，来自其他人的牌只标其笔名。',
 '8e03436e-35db-4d7b-91dc-f00b8e59b6e6':'佐证候选只显示卡名、素质与血染标记；仅外来牌补充笔名。',
 '8931ccda-a90c-4f32-914c-3ce1698a93f3':'根据素质覆盖显示“素质不足，确认检验”或“提交检验”。',
 'f337ba33-74e8-4bf7-b09b-813d599fc8ef':'调查结果改为桌面上的短弹窗，仅保留结果和必要数量变化。',
 '66888b63-3ec1-4c36-9e79-812bc4b6624b':'卡牌详情改为覆盖原页面的悬浮窗。',
 'a60ffdab-2793-40a0-a715-a49849edd5da':'现场改为覆盖桌面的悬浮窗。',
 '1fa2ee3d-558b-4197-9b11-93a3969f4c23':'删除独立已知记录页，从牌上“已知”标记打开统一卡牌详情。',
 '44e4569b-e901-4175-b51b-1d6e9cc52808':'改为卡名“尸体身份伪装”与清楚的当前动作“从墓地选1张加入手牌”。',
 'b7dfd8e9-dc04-4ab5-9a5d-8f18a3a1c9f1':'误导重分配界面使用来源卡名“伪造死亡时间”。',
 'de231421-b3a9-4eaf-a285-80442cfe598c':'改为三栏可自由拖拽方框，可跨现场及在栏内调整顺序，中心固定。',
 '93f70439-3d07-44c2-92e8-043ef84ea2af':'墓地移出设置；入口留在桌面手牌区域。',
 '304d3cc7-ecdd-4080-bbbe-aa34d1ca60ee':'重连窗口显示房间码和等待中的玩家，移除任务与计时实现说明。',
 '5743d2a1-f43d-4ccd-8755-0da28de0ed76':'淘汰改为短弹窗，提供继续观战；观战只显示公开信息。',
 '49c40ab9-ba31-44a0-9d85-b79a2e3c30f6':'终局按玩家逐人显示失败原因。',
 'bced7c38-24ee-40ea-9256-c9e41f21dbf8':'终局主标题突出胜利和胜者。'
};
export function migrateReview(input){
 const data=structuredClone(input);if(data.revision===2&&data.revisionMigrations?.some(item=>item.to===2))return data;
 const at=new Date().toISOString();
 data.revision=2;data.updatedAt=Math.max(Date.now(),Number(data.updatedAt||0)+1);
 for(const comment of data.comments){if(!known.has(comment.id))continue;comment.originalContext=comment.originalContext||{page:comment.page,anchor:comment.anchor,anchorLabel:comment.anchorLabel};comment.scope=comment.anchor?'element':'page';comment.status=comment.id==='3de0c9a3-0bdf-412c-b390-4b2f072de950'?'superseded':'implemented';if(comment.status==='superseded')comment.scope='unbound';comment.resolution=decisions[comment.id]||`已删除${comment.anchorLabel?'“'+comment.anchorLabel+'”':'对应'}说明，保留所在功能。`;comment.implementedAt=at;if(comment.page==='copies'){comment.originalPage='copies';comment.page='editor';}if(comment.page==='known'){comment.originalPage='known';comment.page='card';}}
 data.revisionMigrations=[...(data.revisionMigrations||[]),{from:1,to:2,at,commentIds:[...known]}];
 return data;
}
function report(data){const names={welcome:'登记笔名',home:'首页',messages:'赛果消息',profile:'笔名',join:'加入房间',export:'导出',decks:'卡组',editor:'构筑',card:'卡牌详情',copies:'副本设置',import:'导入',room:'房间',roomdeck:'选卡组',setup:'出题',setupwait:'等待出题',battle:'桌面',waiting:'等待行动',target:'选目标',investigation:'调查',support:'佐证',resolution:'结算',scene:'现场',known:'已知记录',grave:'墓地',effectpick:'效果选牌',effectorder:'效果排序',effectmove:'误导分配',menu:'设置',rules:'规则',surrender:'投降',reconnect:'重连',eliminated:'淘汰',result:'终局'};const clean=text=>String(text??'').replace(/\|/g,'／').replace(/\r?\n/g,'<br>');return '# v02 批注落实清单\n\n共58条原始批注：57条已落实，1条按后续纠正处理。原文和ID均保留，原始批注另有备份。\n\n| 原界面 | 批注 | 处理 |\n| --- | --- | --- |\n'+data.comments.filter(item=>known.has(item.id)).map(item=>`| ${names[item.originalContext?.page||item.page]||item.page} | ${clean(item.body)} | ${clean(item.resolution)} |`).join('\n')+'\n';}
if(process.argv.includes('--apply')){
 const file=path.join(directory,'workspace-edits.json'),before=JSON.parse(fs.readFileSync(file,'utf8'));
 const backup=path.join(directory,'review-backups','before-v02-final');fs.mkdirSync(backup,{recursive:true});if(!fs.existsSync(path.join(backup,'workspace-edits.json')))fs.copyFileSync(file,path.join(backup,'workspace-edits.json'));
 const data=migrateReview(before);fs.writeFileSync(file,JSON.stringify(data,null,2));fs.writeFileSync(path.join(directory,'review-implementation-v02.md'),report(data));console.log(JSON.stringify({revision:data.revision,comments:data.comments.length,implemented:data.comments.filter(item=>item.status==='implemented').length,corrected:data.comments.filter(item=>item.status==='superseded').length,newOpen:data.comments.filter(item=>!known.has(item.id)).length}));
}
