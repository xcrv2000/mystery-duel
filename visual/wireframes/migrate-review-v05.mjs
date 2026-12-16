import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const resolutions={
 'fc6dc892-c5f9-4a1b-b1ea-be96d25088da':'目标提示窗加大，增加留白与字级，并放大确认按钮。',
 '7ce9fe9a-12ff-4811-bb60-d1f412c54452':'目标窗右侧的对勾改为明确的“确认”文字按钮，保留窗外取消与改选逻辑。',
 '812f0ea1-abc7-4b0e-aaf2-f7d39748478d':'三处己方现场移入重排悬浮窗，可拖动或点选移动、调整顺序；确认才更新原桌面，取消丢弃草稿。',
 'daaaba1c-b44b-4098-a0e6-f7c80cd2f7e2':'双方桌面现场取消列内滚动条，显示最内与最外端，夹层用“剩余N张”折叠。点折叠可看完整现场；重排窗中的隐藏误导也可通过独立选牌层操作。',
 '6cecfbac-4043-4022-946e-aebec79b478f':'现场详情将“误导／中心”移至各张卡图或牌背下方；仅对自己或公开的牌显示真实卡图。',
 'f3520425-e378-45a5-8b9e-b77796cc06e4':'墓地每一行加入现有真实卡图，保留名字、素质、血染与归属信息。',
 'cc093c00-0996-4a2b-975f-d96ecf854554':'墓地移到牌桌左上角，主体框与玩家头像同尺寸，下方标注墓地并显示数量。'
};
export function migrateReviewV05(input){
 const data=structuredClone(input);if(data.revision===5)return data;if(data.revision!==4)throw Error('Expected revision 4');
 const at=new Date().toISOString();data.revision=5;data.updatedAt=Math.max(Date.now(),Number(data.updatedAt||0)+1);
 for(const comment of data.comments){if(!resolutions[comment.id])continue;comment.originalContext=comment.originalContext||{page:comment.page,anchor:comment.anchor,anchorLabel:comment.anchorLabel};comment.status='implemented';comment.resolution=resolutions[comment.id];comment.implementedAt=at;}
 for(const values of Object.values(data.text||{}))for(const [key,value] of Object.entries(values))if(key.startsWith('v4/'))values['v5/'+key.slice(3)]??=value;
 const previousScreen=data.widgetState?.privateContent?.screen;
 data.widgetState={modelContent:{...(data.widgetState?.modelContent||{}),version:5,currentScreen:'自由行动'},privateContent:{...(data.widgetState?.privateContent||{}),screen:'battle'}};
 data.revisionMigrations=[...(data.revisionMigrations||[]),{from:4,to:5,at,previousScreen,commentIds:Object.keys(resolutions)}];return data;
}
if(process.argv.includes('--apply')){
 const file=path.join(directory,'workspace-edits.json'),raw=JSON.parse(fs.readFileSync(file,'utf8')),backup=path.join(directory,'review-backups','before-v05-final');
 fs.mkdirSync(backup,{recursive:true});if(!fs.existsSync(path.join(backup,'workspace-edits.json')))fs.copyFileSync(file,path.join(backup,'workspace-edits.json'));
 const data=migrateReviewV05(raw);fs.writeFileSync(file,JSON.stringify(data,null,2));
 const clean=text=>String(text||'').replace(/\|/g,'／').replace(/\n/g,'<br>');
 fs.writeFileSync(path.join(directory,'review-implementation-v05.md'),'# v05 批注落实\n\n本轮7条批注保留原文、范围与ID。\n\n| 界面 | 批注 | 落实 |\n| --- | --- | --- |\n'+data.comments.filter(item=>resolutions[item.id]).map(item=>`| ${item.page} | ${clean(item.body)} | ${clean(item.resolution)} |`).join('\n')+'\n');
 const styles=path.join(directory,'style-review-v05.json');if(!fs.existsSync(styles))fs.writeFileSync(styles,JSON.stringify({version:1,revision:5,updatedAt:Date.now(),text:{},layout:{},comments:[],widgetState:{modelContent:{version:5,currentScreen:'斜切拼贴'},privateContent:{screen:'style-a'}}},null,2));
 console.log(JSON.stringify({revision:data.revision,comments:data.comments.length,appliedThisRound:data.comments.filter(item=>resolutions[item.id]).length,remainingOpen:data.comments.filter(item=>!['implemented','superseded'].includes(item.status)).length}));
}
