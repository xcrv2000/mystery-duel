import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const resolutions={
 '2cdd49af-24cf-4cfd-9fa9-1f15ec5c5591':'首页“我的素材”增加牌背入口，展示原型中拥有的三款牌背。',
 '4b2501f7-71c8-4fab-be91-5e3261e937f0':'每套卡组名称左侧显示该卡组使用的牌背缩略图。',
 'fa802f53-13bb-449d-ad17-c119da0dd217':'构筑页卡组名左侧增加牌背框，点击下拉选择，随卡组保存并恢复。',
 '057544d3-aec7-4b07-8f54-71a672b0b2ed':'卡组元信息与搜索卡名之间增加分割线。',
 '59dc9316-d3e7-47f1-b761-b12a0312f6a5':'选好现场后在悬浮窗右侧显示小对勾确认；点其他现场重新选择，点空白或按Esc取消，提交前不消耗卡。',
 '04e9b266-2493-4dc8-adb3-1b2c810068a5':'等待行动时，当前行动者的头像外显示旋转圆环，与查看哪个对手相互独立。',
 '0896a082-eab7-4acd-9c85-7375c21a1d56':'回合外需要响应时，中央、本人头像和底部操作区同时显示“需要你行动”；可完成选牌后返回原回合。',
 '73cff8ce-c122-40f4-a2c9-12bcbbe025c8':'设置改成牌桌右上角齿轮按钮，左侧为可切换并记住状态的静音按钮。',
 '545f7b55-3419-4933-a451-e66b7ae086e9':'调查左列或中列时窗口靠右，调查右列时靠左，保留目标现场的可见部分。',
 'd47c5cc6-844d-4fd1-9882-b092d4f8bd75':'调查窗口改为竖排，对方响应牌在上、自己的调查牌在下，两张均可点击查阅效果。',
 '0a3a37cc-fd75-411d-879f-a3d78249605e':'佐证窗口扩大至中上区域，保留底部手牌可操作，投影与覆盖结果同步更新。',
 '86ed5a0a-8e4c-4516-ad4f-b3ef0b687670':'窗口收起后挂载左边界，标记“调查待完成”或“佐证待完成”；展开保留当前进度。',
 '58906fb0-e014-43b7-be77-d595911c3f28':'结算为半张手牌宽的短横幅，从右侧进入界面中上方，三秒后自动滑出。',
 '413e8b7e-9c03-4d60-a9f2-a256388d43b9':'按操作对象安排窗口：选己方现场或误导时窗口在上部，选对手现场时提示在下部。',
 'cbb77bf7-7fcf-4740-8032-e1a40e4b78a5':'详情依次为卡名、已有卡图与右侧素质、约三分之一高度分割线、当前模式、另一模式、附加文字；图鉴可切换阅读模式。',
 '4854f122-04b0-4bc1-9fa0-eee048960329':'对手现场按中心到最外侧误导排列；自己的现场反向排列，中心在底部。',
 '94f1b581-8ea1-408f-bc2e-9afad5ef1bf9':'墓地全部卡牌都标出所属玩家笔名，包括自己的牌；详情中同样保留名字。',
 '6cce6ba0-0a33-409e-867d-1e78f21fc764':'安排顺序标题下增加“当前有多个事件同时发生，请决定它们的顺序”。'
};
export function migrateReviewV04(input){
 const data=structuredClone(input);if(data.revision===4)return data;if(data.revision!==3)throw Error('Expected revision 3');
 const at=new Date().toISOString();data.revision=4;data.updatedAt=Math.max(Date.now(),Number(data.updatedAt||0)+1);
 for(const comment of data.comments){if(!resolutions[comment.id])continue;comment.originalContext=comment.originalContext||{page:comment.page,anchor:comment.anchor,anchorLabel:comment.anchorLabel};comment.status='implemented';comment.resolution=resolutions[comment.id];comment.implementedAt=at;}
 for(const values of Object.values(data.text||{}))for(const [key,value] of Object.entries(values))if(key.startsWith('v3/'))values['v4/'+key.slice(3)]??=value;
 const previousScreen=data.widgetState?.privateContent?.screen;
 data.widgetState={modelContent:{...(data.widgetState?.modelContent||{}),version:4,currentScreen:'首页'},privateContent:{...(data.widgetState?.privateContent||{}),screen:'home'}};
 data.revisionMigrations=[...(data.revisionMigrations||[]),{from:3,to:4,at,previousScreen,commentIds:Object.keys(resolutions)}];return data;
}
if(process.argv.includes('--apply')){
 const file=path.join(directory,'workspace-edits.json'),raw=JSON.parse(fs.readFileSync(file,'utf8')),backup=path.join(directory,'review-backups','before-v04-final');
 fs.mkdirSync(backup,{recursive:true});if(!fs.existsSync(path.join(backup,'workspace-edits.json')))fs.copyFileSync(file,path.join(backup,'workspace-edits.json'));
 const data=migrateReviewV04(raw);fs.writeFileSync(file,JSON.stringify(data,null,2));
 const clean=text=>String(text||'').replace(/\|/g,'／').replace(/\n/g,'<br>');
 fs.writeFileSync(path.join(directory,'review-implementation-v04.md'),'# v04 细节批注落实\n\n本轮18条批注保留原文、范围和ID。\n\n| 界面 | 批注 | 落实 |\n| --- | --- | --- |\n'+data.comments.filter(item=>resolutions[item.id]).map(item=>`| ${item.page} | ${clean(item.body)} | ${clean(item.resolution)} |`).join('\n')+'\n');
 console.log(JSON.stringify({revision:data.revision,comments:data.comments.length,appliedThisRound:data.comments.filter(item=>resolutions[item.id]).length,remainingOpen:data.comments.filter(item=>!['implemented','superseded'].includes(item.status)).length}));
}
