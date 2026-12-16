import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createGameServer} from '../../scripts/serve.mjs';
import '../../game/face-marks.js';
import {readFaceMarkState,defaultFaceMarksPath} from '../../scripts/face-mark-state.mjs';
const directory=path.dirname(fileURLToPath(import.meta.url));
const sourcePath=path.join(directory,'ia-wireframes-v05.html'),styleSource=path.join(directory,'style-lab-v06.html');
const cardManifest=JSON.parse(fs.readFileSync(path.join(directory,'..','cards-v06.json'),'utf8')).cards;
const cardPaths=new Map(cardManifest.map(card=>[card.id,{
 art:path.resolve(directory,'..','..',card.art_path),
 face:path.resolve(directory,'..','..',card.card_path),
 svg:path.resolve(directory,'..','..',card.svg_path)
}]));
const bloodFaces=new Map();
function bloodFace(entry,id,positions){
 const signature=JSON.stringify(positions[Number(id)]);
 const cached=bloodFaces.get(entry.svg);
 if(cached&&cached.signature===signature)return cached.source;
 globalThis.MYSTERY_FACE_MARK_POSITIONS=positions;
 const source=fs.readFileSync(entry.svg,'utf8');
 const rail='<path d="M16 16H208V1520H16Z" fill="#111116"/>';
 if(!source.includes(rail))throw Error('Card title edge missing');
 const gradient='<linearGradient id="blood-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111116"/><stop offset=".46" stop-color="#111116"/><stop offset=".72" stop-color="#570e23"/><stop offset="1" stop-color="#991b30"/></linearGradient>';
 const result=source.replace('</defs>',gradient+'</defs>').replace(rail,MYSTERY_FACE_MARKS.svg(Number(id))+'<path d="M16 16H208V1520H16Z" fill="url(#blood-rail)"/>');
 bloodFaces.set(entry.svg,{signature,source:result});
 return result;
}
const cardBack=path.join(directory,'..','assets','ui','card-back-v01.svg');
const gameAssets=new Map([
 ...globalThis.MYSTERY_CARD_BACKS.filter(back=>back.image).map(back=>['/'+back.image,path.resolve(directory,'../..',back.image)]),
 ['/wordmark-v01.svg',path.join(directory,'..','assets','ui','wordmark-v01.svg')],
 ...JSON.parse(fs.readFileSync(path.join(directory,'..','characters.json'),'utf8')).characters.map(c=>['/portraits/'+c.id+'.png',path.resolve(directory,'..',c.concept_image)])
]);
const assets=Object.fromEntries(['game-ui.js','game-ui.css','wireframe-v05.js','wireframe-v05.css','wireframe-data-v02.js','deck-codec-v02.js','workspace-editor-v05.js','workspace-editor-v05.css','style-lab-v05.js','style-lab-v05.css','style-a2.js','style-a2.css'].map(file=>['/'+file,file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8']));
const json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
export function createWireframeServer({statePath=path.join(directory,'workspace-edits.json'),styleStatePath=path.join(directory,'style-review-v05.json'),faceMarksPath=defaultFaceMarksPath,musicDirectory}={}){
 const gameServer=createGameServer({faceMarksPath,musicDirectory});
 const streams=new Set(),empty=()=>({version:1,revision:5,updatedAt:0,text:{},layout:{},comments:[],widgetState:null});
 const readState=file=>{try{return {...empty(),...JSON.parse(fs.readFileSync(file,'utf8')),revision:5};}catch{return empty();}};
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');res.setHeader('Cache-Control','no-store');
  if(url.pathname.startsWith('/play/')){req.url=url.pathname.slice(5)+url.search;gameServer.emit('request',req,res);return;}
  if(url.pathname.startsWith('/audio/music/')){gameServer.emit('request',req,res);return;}
  if(['/game/releases.js','/game/rule-sections.js','/game/room-views.js','/game/card-backs.js','/game/shared-ui.css','/game/hand-layout.js','/game/music-catalog.js','/game/music.js','/game/music.css'].includes(url.pathname)){
   res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8');
   res.end(fs.readFileSync(path.join(directory,'../..',url.pathname.slice(1))));return;
  }
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
  if(url.pathname==='/api/health'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({app:'mystery-wireframe-editor',version:5,source:sourcePath,statePath,styleSource,styleStatePath}));return;}
  if(['/api/state','/api/style-state'].includes(url.pathname)){
   const file=url.pathname==='/api/style-state'?styleStatePath:statePath;
   if(req.method==='GET'){res.setHeader('Content-Type','application/json');res.end(json(readState(file)));return;}
   if(req.method==='POST'){
    if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`){res.writeHead(403);res.end('Origin not allowed');return;}
    try{
     // A Chinese character may span two HTTP chunks. Decode the request as one stream.
     req.setEncoding('utf8');
     let body='',bytes=0;for await(const chunk of req){bytes+=Buffer.byteLength(chunk);body+=chunk;if(bytes>512000){res.writeHead(413);res.end('Too large');return;}}
     const next=JSON.parse(body),current=readState(file);if(next.revision!==5||Number(next.updatedAt)<Number(current.updatedAt)){res.writeHead(409);res.end('Preview updated; reload before editing.');return;}
     if(next.version!==1||!next.text||!next.layout||!Array.isArray(next.comments))throw Error('Invalid editor state');
     fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(next,null,2));fs.renameSync(file+'.tmp',file);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({saved:true,updatedAt:next.updatedAt}));
    }catch(error){res.writeHead(400);res.end(error.message);}return;
   }
  }
  if(url.pathname==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});res.write(': connected\n\n');if(url.searchParams.get('revision')!=='5')res.write('event: source\ndata: revision-updated\n\n');streams.add(res);req.on('close',()=>streams.delete(res));return;}
  const requestCard=/^\/card-(art|face)\/(\d{2})\.png$/.exec(url.pathname);
  if(requestCard){
   const [,layer,id]=requestCard;
   const entry=cardPaths.get(id);
   if(entry&&layer==='face'&&url.searchParams.get('blood')==='1'){
    res.setHeader('Content-Type','image/svg+xml; charset=utf-8');res.end(bloodFace(entry,id,readFaceMarkState(faceMarksPath).faces));return;
   }
   let file=entry?.[layer];
   if(entry&&layer==='art'&&!fs.existsSync(file)){
    file=['art-v03','art-v02','art-v01'].map(version=>path.join(directory,'..','assets','cards',version,id+'.png')).find(candidate=>fs.existsSync(candidate));
   }
   if(!file||!fs.existsSync(file)){res.writeHead(404);res.end('Card image not found');return;}
   res.setHeader('Content-Type','image/png');fs.createReadStream(file).pipe(res);return;
  }
  if(gameAssets.has(url.pathname)){
   res.setHeader('Content-Type',url.pathname.endsWith('.png')?'image/png':'image/svg+xml');
   fs.createReadStream(gameAssets.get(url.pathname)).pipe(res);return;
  }
  if(url.pathname==='/card-back-v01.svg'){
   res.setHeader('Content-Type','image/svg+xml');res.end(fs.readFileSync(cardBack));return;
  }
  if(assets[url.pathname]){res.setHeader('Content-Type',assets[url.pathname]);res.end(fs.readFileSync(path.join(directory,url.pathname.slice(1))));return;}
  const stylePage=['/styles','/styles/'].includes(url.pathname);if(!stylePage&&!['/','/index.html'].includes(url.pathname)){res.writeHead(404);res.end('Not found');return;}
  const file=stylePage?styleStatePath:statePath,api=stylePage?'/api/style-state':'/api/state',storageKey=stylePage?'mystery-style-review-v05':'mystery-wireframe-workspace-v1',initial=json(readState(file)),fragment=fs.readFileSync(stylePage?styleSource:sourcePath,'utf8');
  res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>推理小说家的对决 · ${stylePage?'黑红风格探索':'界面验收 · A+'}</title><link rel="stylesheet" href="/workspace-editor-v05.css"><script>window.__wireframeApi=${json(api)};window.__wireframeStorageKey=${json(storageKey)};window.__wireframeWorkspace=${initial};try{const local=JSON.parse(localStorage.getItem(window.__wireframeStorageKey)||'null');if(local&&local.revision===5&&local.updatedAt>window.__wireframeWorkspace.updatedAt)window.__wireframeWorkspace=local;}catch{}window.openai={widgetState:window.__wireframeWorkspace.widgetState,setWidgetState:async value=>{window.__wireframeWorkspace.widgetState=value;window.openai.widgetState=value;window.dispatchEvent(new CustomEvent('wireframe:review',{detail:value}));}};</script></head><body class="${stylePage?'style-lab-body':''}">${fragment}<script src="/workspace-editor-v05.js"></script></body></html>`);
 });
 const watched=new Set(['ia-wireframes-v05.html','style-lab-v06.html',...Object.keys(assets).map(name=>name.slice(1))]);
 const watcher=fs.watch(directory,(_event,file)=>{if(watched.has(String(file)))for(const stream of streams)stream.write('event: source\ndata: changed\n\n');});
 server.on('close',()=>{watcher.close();for(const stream of streams)stream.end();});return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const server=createWireframeServer();server.once('error',error=>{if(error.code==='EADDRINUSE')server.listen(0,'127.0.0.1');else throw error;});server.on('listening',()=>{const info={pid:process.pid,url:`http://127.0.0.1:${server.address().port}/`,source:sourcePath,version:5};fs.writeFileSync(path.join(directory,'preview-server.json'),JSON.stringify(info,null,2));console.log(JSON.stringify(info));});server.listen(Number(process.env.WIREFRAME_PORT||4189),'127.0.0.1');
}
