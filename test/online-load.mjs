import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomAnswer} from '../server/engine.mjs';

const runtime=process.env.DUEL_RUNTIME_EXE || process.execPath;
const socket=createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'duel-release-load-'));
const child=spawn(runtime,['server.js'],{cwd:new URL('../',import.meta.url),windowsHide:true,
  env:{...process.env,PORT:String(port),BASE_PATH:'/mystery-duel',DUEL_DATA_DIR:directory},stdio:['ignore','pipe','pipe']});
let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>output+=chunk);
const base=`http://127.0.0.1:${port}/mystery-duel`,connections=[],latencies=[];
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const deck=[1,6,7,12,17,26,32,34,35,38].flatMap(id=>[{id,blood:false},{id,blood:false}]);
const start=performance.now();let submissions=0;
async function call(route,token,body){
  const began=performance.now();
  const response=await fetch(base+'/api/online'+route,{method:body===undefined?'GET':'POST',
    headers:{'X-Player-Token':token,'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const data=await response.json();latencies.push(performance.now()-began);
  assert.equal(response.status,200,JSON.stringify(data));return data;
}
async function listen(code,token){
  const controller=new AbortController();
  const response=await fetch(base+`/api/online/rooms/${code}/events`,{headers:{'X-Player-Token':token},signal:controller.signal});
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/event-stream/);
  const reader=response.body.getReader(),decoder=new TextDecoder();let frames=0,buffer='';
  const pump=(async()=>{
    try{while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});
      let end;while((end=buffer.indexOf('\n\n'))>=0){const block=buffer.slice(0,end);buffer=buffer.slice(end+2);
        const line=block.split('\n').find(s=>s.startsWith('data: '));if(!line)continue;
        const state=JSON.parse(line.slice(6));assert.ok(state.selfId);assert.ok(!JSON.stringify(state).includes(token));frames++;
      }
    }}catch(error){if(!controller.signal.aborted)throw error;}
  })();
  const connection={controller,pump,get frames(){return frames}};connections.push(connection);
  for(let i=0;i<100 && !frames;i++)await pause(10);
  assert.ok(frames,'SSE sends an initial state');
}
try{
  child.on('error',error=>output+=String(error));
  let ready=false;
  for(let i=0;i<150;i++){
    try{ready=(await fetch(base+'/api/online/health')).ok;}catch{}
    if(ready)break;if(child.exitCode!==null)throw Error(output);await pause(100);
  }
  assert.ok(ready,'Server starts: '+output);
  const rooms=await Promise.all(Array.from({length:10},async(_,table)=>{
    const tokens=Array.from({length:4},(_,seat)=>(table*4+seat+1).toString(16).padStart(48,'0'));
    const payload=seat=>({name:`桌${table}席${seat}`,avatar:seat,capacity:4,deck,cardBack:'classic'});
    const room=await call('/rooms',tokens[0],payload(0));
    for(let seat=1;seat<4;seat++)await call(`/rooms/${room.code}/join`,tokens[seat],payload(seat));
    await Promise.all(tokens.map(async token=>{await call(`/rooms/${room.code}/ready`,token,{ready:true});await listen(room.code,token);}));
    return {code:room.code,tokens};
  }));
  await Promise.all(rooms.map(room=>call(`/rooms/${room.code}/start`,room.tokens[0],{})));
  assert.equal(connections.length,40);assert.ok(connections.every(c=>c.frames>0));
  await Promise.all(rooms.map(async room=>{
    for(let turn=0;turn<1200;turn++){
      const view=await call('/rooms/'+room.code,room.tokens[0]);
      if(view.kind==='finished'){assert.ok(view.view.winner);return;}
      assert.equal(view.kind,'game');
      const seat=view.clock.requestSeat;
      const active=seat===0?view:await call('/rooms/'+room.code,room.tokens[seat]);
      assert.ok(active.clock.active);assert.equal(active.view.request.seat,0);
      assert.ok(Array.isArray(active.view.request.options));
      await call(`/rooms/${room.code}/answer`,room.tokens[seat],{answer:randomAnswer(active.view.request),requestId:active.requestId});
      submissions++;
    }
    throw Error('Game did not finish: '+room.code);
  }));
  assert.equal(fs.readdirSync(directory).filter(file=>file.endsWith('.json')).length,10);
  latencies.sort((a,b)=>a-b);
  console.log(JSON.stringify({runtime,tables:10,seats:40,sseConnections:connections.length,submissions,
    seconds:Number(((performance.now()-start)/1000).toFixed(2)),httpP95Ms:Number(latencies[Math.floor(latencies.length*.95)].toFixed(2)),
    completedLogs:10,frames:connections.reduce((sum,c)=>sum+c.frames,0)}));
}finally{
  for(const c of connections)c.controller.abort();
  await Promise.all(connections.map(c=>c.pump));
  child.kill();await pause(500);
  const absolute=path.resolve(directory),temp=path.resolve(os.tmpdir());
  if(absolute.startsWith(temp+path.sep) && path.basename(absolute).startsWith('duel-release-load-'))fs.rmSync(absolute,{recursive:true,force:true});
}
