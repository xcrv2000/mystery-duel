import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';

const directory=path.dirname(fileURLToPath(import.meta.url));
export function createWireframeServer({statePath=path.join(directory,'workspace-edits.json')}={}){
  const streams=new Set();
  const empty=()=>({version:1,updatedAt:0,text:{},layout:{},comments:[],widgetState:null});
  function readState(){try{return {...empty(),...JSON.parse(fs.readFileSync(statePath,'utf8'))};}catch{return empty();}}
  const safeJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c');
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    res.setHeader('Cache-Control','no-store');
    if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    if(url.pathname==='/api/health'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({app:'mystery-wireframe-editor',version:1,source:path.join(directory,'ia-wireframes-v01.html'),statePath}));return;}
    if(url.pathname==='/api/state'&&req.method==='GET'){res.setHeader('Content-Type','application/json');res.end(safeJSON(readState()));return;}
    if(url.pathname==='/api/state'&&req.method==='POST'){
      const origin=req.headers.origin;
      if(origin&&origin!==`http://${req.headers.host}`){res.writeHead(403);res.end('Origin not allowed');return;}
      try{
        let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>512000){res.writeHead(413);res.end('Too large');return;}}
        const next=JSON.parse(body);
        if(next.version!==1||!next.text||typeof next.text!=='object'||!Array.isArray(next.comments)||!next.layout||typeof next.layout!=='object')throw Error('Invalid editor state');
        const current=readState();
        if(Number(next.updatedAt)<Number(current.updatedAt)){res.writeHead(409);res.end('Newer saved changes exist. Reload the preview.');return;}
        const temporary=statePath+'.tmp';fs.mkdirSync(path.dirname(statePath),{recursive:true});fs.writeFileSync(temporary,JSON.stringify(next,null,2));fs.renameSync(temporary,statePath);
        res.setHeader('Content-Type','application/json');res.end(JSON.stringify({saved:true,updatedAt:next.updatedAt}));
      }catch(error){res.writeHead(400);res.end(error.message);}
      return;
    }
    if(url.pathname==='/api/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});res.write(': connected\n\n');streams.add(res);req.on('close',()=>streams.delete(res));return;
    }
    const files={'/workspace-editor.js':['workspace-editor.js','text/javascript; charset=utf-8'],'/workspace-editor.css':['workspace-editor.css','text/css; charset=utf-8']};
    if(files[url.pathname]){const [file,type]=files[url.pathname];res.setHeader('Content-Type',type);res.end(fs.readFileSync(path.join(directory,file)));return;}
    if(url.pathname!=='/'&&url.pathname!=='/index.html'){res.writeHead(404);res.end('Not found');return;}
    const fragment=fs.readFileSync(path.join(directory,'ia-wireframes-v01.html'),'utf8');
    const initial=safeJSON(readState());
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>推理小说家的对决 · 可编辑线框</title><link rel="stylesheet" href="/workspace-editor.css"><script>window.__wireframeWorkspace=${initial};try{const local=JSON.parse(localStorage.getItem('mystery-wireframe-workspace-v1')||'null');if(local&&local.updatedAt>window.__wireframeWorkspace.updatedAt)window.__wireframeWorkspace=local;}catch{}window.openai={widgetState:window.__wireframeWorkspace.widgetState,setWidgetState:async value=>{window.__wireframeWorkspace.widgetState=value;window.openai.widgetState=value;window.dispatchEvent(new CustomEvent('wireframe:review',{detail:value}));}};</script></head><body>${fragment}<script src="/workspace-editor.js"></script></body></html>`);
  });
  const watcher=fs.watch(directory,(_event,file)=>{if(['ia-wireframes-v01.html','workspace-editor.js','workspace-editor.css'].includes(String(file)))for(const stream of streams)stream.write('event: source\ndata: changed\n\n');});
  server.on('close',()=>{watcher.close();for(const stream of streams)stream.end();});
  return server;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const server=createWireframeServer();
  const preferred=Number(process.env.WIREFRAME_PORT||4189);
  server.once('error',error=>{if(error.code==='EADDRINUSE')server.listen(0,'127.0.0.1');else throw error;});
  server.on('listening',()=>{const info={pid:process.pid,url:`http://127.0.0.1:${server.address().port}/`,source:path.join(directory,'ia-wireframes-v01.html')};fs.writeFileSync(path.join(directory,'preview-server.json'),JSON.stringify(info,null,2));console.log(JSON.stringify(info));});
  server.listen(preferred,'127.0.0.1');
}
