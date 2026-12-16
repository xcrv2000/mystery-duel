import {createReadStream,statSync} from 'node:fs';
import {extname} from 'node:path';

const mime={'.mp3':'audio/mpeg','.m4a':'audio/mp4','.aac':'audio/aac','.ogg':'audio/ogg','.wav':'audio/wav','.flac':'audio/flac','.webm':'audio/webm'};
export function serveAudio(req,res,file){
  const stat=statSync(file,{throwIfNoEntry:false});
  if(!stat?.isFile()){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',mime[extname(file).toLowerCase()]||'application/octet-stream');
  res.setHeader('Accept-Ranges','bytes');
  res.setHeader('Cache-Control','no-store');
  let start=0,end=stat.size-1,status=200;
  if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();return;}
    if(!match[1])start=Math.max(0,stat.size-Number(match[2]));
    else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=stat.size){res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();return;}
    status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${stat.size}`);
  }
  res.writeHead(status,{'Content-Length':end-start+1});
  if(req.method==='HEAD'){res.end();return;}
  createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
}
