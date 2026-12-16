import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

export const defaultFaceMarksPath=fileURLToPath(new URL('../game/face-mark-positions.js',import.meta.url));
const assignment='globalThis.MYSTERY_FACE_MARK_POSITIONS = ';
export function readFaceMarkState(file=defaultFaceMarksPath){
  const source=fs.readFileSync(file,'utf8');
  const start=source.indexOf(assignment);
  if(start<0)throw Error('Missing face coordinates');
  const json=source.slice(start+assignment.length).trim().replace(/;\s*$/,'');
  return {version:1,updatedAt:fs.statSync(file).mtimeMs,faces:JSON.parse(json)};
}
export function validateFaceMarks(faces){
  if(!faces||typeof faces!=='object'||Array.isArray(faces)||Object.keys(faces).length!==38)throw Error('坐标必须包含全部 38 张卡牌。');
  const clean={};
  for(let id=1;id<=38;id++){
    const list=faces[id];
    if(!Array.isArray(list)||list.length>40)throw Error('每张卡最多 40 个涂抹层。');
    clean[id]=list.map(bounds=>{
      if(!Array.isArray(bounds)||![4,5].includes(bounds.length)||!bounds.every(n=>typeof n==='number'&&Number.isFinite(n)))throw Error('位置与大小必须是有效数字。');
      const [x,y,w,h,angle=0]=bounds;
      if(x < -250||x>500||y < -375||y>750||w<.25||h<.25||w>750||h>1125||Math.abs(angle)>360)throw Error('位置或大小超出可编辑范围。');
      return [x,y,w,h,angle].map(n=>Math.round(n*10000)/10000);
    });
  }
  return clean;
}
export function faceMarkStateHandler(file=defaultFaceMarksPath){
  return async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    try{
      let current=readFaceMarkState(file);
      if(req.method==='GET'){res.end(JSON.stringify(current));return;}
      if(req.method!=='POST'){res.writeHead(405).end();return;}
      if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`){res.writeHead(403).end();return;}
      req.setEncoding('utf8');
      let body='',bytes=0;
      for await(const chunk of req){bytes+=Buffer.byteLength(chunk);if(bytes>128000){res.writeHead(413).end();return;}body+=chunk;}
      const incoming=JSON.parse(body);
      current=readFaceMarkState(file);
      if(incoming.version!==1||incoming.updatedAt!==current.updatedAt){res.writeHead(409).end(JSON.stringify({error:'项目坐标已有更新。请先导出当前坐标，再刷新页面。'}));return;}
      const faces=validateFaceMarks(incoming.faces);
      const source='// Editable coordinates. Saved by the local mask editor; the PNG art is unchanged.\n'+assignment+JSON.stringify(faces)+';\n';
      fs.writeFileSync(file+'.tmp',source);
      fs.renameSync(file+'.tmp',file);
      res.end(JSON.stringify(readFaceMarkState(file)));
    }catch(error){res.writeHead(400).end(JSON.stringify({error:error.message}));}
  };
}
