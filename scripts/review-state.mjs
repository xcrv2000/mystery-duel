import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';

export const emptyReview = () => ({
  version:1,revision:5,updatedAt:0,text:{},layout:{},comments:[],widgetState:null,
});

export function reviewStateHandler(file) {
  function read() {
    try { return JSON.parse(readFileSync(file,'utf8')); }
    catch(error) { if(error.code==='ENOENT')return emptyReview(); throw error; }
  }
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    if(req.method==='GET') {
      try { res.end(JSON.stringify(read())); }
      catch { res.writeHead(500).end(JSON.stringify({error:'无法读取批注文件'})); }
      return;
    }
    if(req.method!=='POST') {res.writeHead(405,{Allow:'GET, POST'}).end();return;}
    if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host) {
      res.writeHead(403).end();return;
    }
    try {
      req.setEncoding('utf8');
      let body='',bytes=0;
      for await(const chunk of req) {
        bytes+=Buffer.byteLength(chunk);
        if(bytes>4*1024*1024) {res.writeHead(413).end('批注文件超过 4 MB，请先导出归档');return;}
        body+=chunk;
      }
      const next=JSON.parse(body);
      if(next.version!==1 || next.revision!==5 || !Number.isFinite(next.updatedAt) ||
        !next.text || !next.layout || !Array.isArray(next.comments))
        throw Error('批注数据格式不正确');
      if(next.updatedAt<read().updatedAt) {
        res.writeHead(409).end('批注已在其他页面更新，请刷新后继续');return;
      }
      mkdirSync(dirname(file),{recursive:true});
      writeFileSync(file+'.tmp',JSON.stringify(next,null,2));
      renameSync(file+'.tmp',file);
      res.end(JSON.stringify({saved:true,updatedAt:next.updatedAt}));
    } catch(error) {
      res.writeHead(400).end(JSON.stringify({error:error.message}));
    }
  };
}
