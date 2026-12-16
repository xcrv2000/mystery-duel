import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
const directory=path.dirname(fileURLToPath(import.meta.url));
const sourcePath=path.join(directory,'ia-wireframes-v04.html');
const cardArtPaths=new Map(JSON.parse(fs.readFileSync(path.join(directory,'..','cards-v06.json'),'utf8')).cards.map(card=>[Number(card.id),path.resolve(directory,'..','..',card.art_path)]));
const assets={'/wireframe-v04.js':'text/javascript; charset=utf-8','/wireframe-v04.css':'text/css; charset=utf-8','/wireframe-data-v02.js':'text/javascript; charset=utf-8','/deck-codec-v02.js':'text/javascript; charset=utf-8','/workspace-editor-v04.js':'text/javascript; charset=utf-8','/workspace-editor-v04.css':'text/css; charset=utf-8'};
export function createWireframeServer({statePath=path.join(directory,'workspace-edits.json')}={}){
 const streams=new Set();
 const empty=()=>({version:1,revision:4,updatedAt:0,text:{},layout:{},comments:[],widgetState:null});
 function readState(){try{return {...empty(),...JSON.parse(fs.readFileSync(statePath,'utf8')),revision:4};}catch{return empty();}}
 const json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');res.setHeader('Cache-Control','no-store');
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
  if(url.pathname==='/api/health'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({app:'mystery-wireframe-editor',version:4,source:sourcePath,statePath}));return;}
  if(url.pathname==='/api/state'&&req.method==='GET'){res.setHeader('Content-Type','application/json');res.end(json(readState()));return;}
  if(url.pathname==='/api/state'&&req.method==='POST'){
   if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`){res.writeHead(403);res.end('Origin not allowed');return;}
   try{let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>512000){res.writeHead(413);res.end('Too large');return;}}const next=JSON.parse(body),current=readState();if(next.revision!==4||Number(next.updatedAt)<Number(current.updatedAt)){res.writeHead(409);res.end('Preview updated; reload before editing.');return;}if(next.version!==1||!next.text||!next.layout||!Array.isArray(next.comments))throw Error('Invalid editor state');const temp=statePath+'.tmp';fs.mkdirSync(path.dirname(statePath),{recursive:true});fs.writeFileSync(temp,JSON.stringify(next,null,2));fs.renameSync(temp,statePath);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({saved:true,updatedAt:next.updatedAt}));}catch(error){res.writeHead(400);res.end(error.message);}return;
  }
  if(url.pathname==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});res.write(': connected\n\n');if(url.searchParams.get('revision')!=='4')res.write('event: source\ndata: revision-updated\n\n');streams.add(res);req.on('close',()=>streams.delete(res));return;}
  if(/^\/card-art\/(0[1-9]|[12][0-9]|3[0-8])\.png$/.test(url.pathname)){const filename=path.basename(url.pathname),artPath=[cardArtPaths.get(Number(filename.slice(0,2))),...['art-v03','art-v02','art-v01'].map(version=>path.join(directory,'..','assets','cards',version,filename))].find(file=>file&&fs.existsSync(file));if(!artPath){res.writeHead(404);res.end('Card art not found');return;}res.setHeader('Content-Type','image/png');res.end(fs.readFileSync(artPath));return;}
  if(assets[url.pathname]){res.setHeader('Content-Type',assets[url.pathname]);res.end(fs.readFileSync(path.join(directory,url.pathname.slice(1))));return;}
  if(url.pathname!=='/'&&url.pathname!=='/index.html'){res.writeHead(404);res.end('Not found');return;}
  const initial=json(readState()),fragment=fs.readFileSync(sourcePath,'utf8');res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>推理小说家的对决 · UI逻辑验收 v04</title><link rel="stylesheet" href="/workspace-editor-v04.css"><script>window.__wireframeWorkspace=${initial};try{const local=JSON.parse(localStorage.getItem('mystery-wireframe-workspace-v1')||'null');if(local&&local.revision===4&&local.updatedAt>window.__wireframeWorkspace.updatedAt)window.__wireframeWorkspace=local;}catch{}window.openai={widgetState:window.__wireframeWorkspace.widgetState,setWidgetState:async value=>{window.__wireframeWorkspace.widgetState=value;window.openai.widgetState=value;window.dispatchEvent(new CustomEvent('wireframe:review',{detail:value}));}};</script></head><body>${fragment}<script src="/workspace-editor-v04.js"></script></body></html>`);
 });
 const watched=new Set(['ia-wireframes-v04.html',...Object.keys(assets).map(name=>name.slice(1))]);
 const watcher=fs.watch(directory,(_event,file)=>{if(watched.has(String(file)))for(const stream of streams)stream.write('event: source\ndata: changed\n\n');});
 server.on('close',()=>{watcher.close();for(const stream of streams)stream.end();});return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const server=createWireframeServer();server.once('error',error=>{if(error.code==='EADDRINUSE')server.listen(0,'127.0.0.1');else throw error;});server.on('listening',()=>{const info={pid:process.pid,url:`http://127.0.0.1:${server.address().port}/`,source:sourcePath,version:4};fs.writeFileSync(path.join(directory,'preview-server.json'),JSON.stringify(info,null,2));console.log(JSON.stringify(info));});server.listen(Number(process.env.WIREFRAME_PORT||4189),'127.0.0.1');
}
