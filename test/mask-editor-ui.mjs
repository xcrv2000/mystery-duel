import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createGameServer} from '../scripts/serve.mjs';
import {createWireframeServer} from '../visual/wireframes/serve-wireframes-v05.mjs';
import {defaultFaceMarksPath,readFaceMarkState} from '../scripts/face-mark-state.mjs';
import {createBrowserHarness,pause} from '../visual/wireframes/browser-harness.mjs';

const file=path.resolve('test/.mask-editor-'+process.pid+'.js');
const fixture=readFaceMarkState(defaultFaceMarksPath);
fixture.faces[1]=[[123,159,48,47,-8]];
fs.writeFileSync(file,'globalThis.MYSTERY_FACE_MARK_POSITIONS = '+JSON.stringify(fixture.faces)+';\n');
const before=readFaceMarkState(file);
const game=createGameServer({faceMarksPath:file}),demo=createWireframeServer({faceMarksPath:file});
for(const server of [game,demo])await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+game.address().port;
const tab=await createBrowserHarness(),{cdp,evaluate,click,input,errors}=tab;
const value=id=>evaluate('Number(document.getElementById('+JSON.stringify(id)+').value)');
async function wait(text='全部坐标已保存'){for(let i=0;i<100;i++){if(await evaluate('document.getElementById("save-status")?.textContent.includes('+JSON.stringify(text)+')'))return;await pause(50);}throw Error('Editor failed to load');}
async function shot(name){if(process.env.DUEL_SCREENSHOTS)await tab.screenshot('test/screens/mask-tool-'+name+'.png');}
async function drag(selector,dx,dy){
  const p=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=5;i++)await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+dx*i/5,y:p.y+dy*i/5,buttons:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+dx,y:p.y+dy,button:'left',clickCount:1});
}
try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:base+'/mask-editor.html'});await wait();
  assert.equal(await evaluate('document.querySelectorAll("[data-card]").length'),38);
  const x=await value('bound-x');
  await input('#bound-x',String(x+20));
  await evaluate('document.getElementById("bound-x").dispatchEvent(new Event("change"))');
  assert.match(await evaluate('document.getElementById("save-status").textContent'),/未保存/);
  await click('[data-face-select="0"]');
  const xBefore=await value('bound-x'),yBefore=await value('bound-y');
  await drag('.face-hit.selected',18,12);
  assert.ok(await value('bound-x')>xBefore+10);
  assert.ok(await value('bound-y')>yBefore+10);
  const wBefore=await value('bound-w'),hBefore=await value('bound-h');
  await drag('[data-face-hit="0"] [data-handle="1,1"]',14,16);
  assert.ok(await value('bound-w')>wBefore+10&&await value('bound-h')>hBefore+10,'四角缩放');
  const scaled=await value('bound-w');
  await click('#undo');assert.ok(Math.abs(await value('bound-w')-wBefore)<.2);
  await click('#redo');assert.equal(await value('bound-w'),scaled);
  const beforeRotation={x:await value('bound-x'),y:await value('bound-y'),w:await value('bound-w'),h:await value('bound-h'),angle:await value('bound-angle')};
  assert.equal(await evaluate('document.querySelectorAll("[data-rotate]").length'),1,'只为选中层显示旋转手柄');
  await drag('[data-face-hit="0"] [data-rotate]',30,12);
  assert.ok(Math.abs(await value('bound-angle')-beforeRotation.angle)>5,'拖动圆形手柄旋转');
  assert.equal(await value('bound-x'),beforeRotation.x);assert.equal(await value('bound-y'),beforeRotation.y);
  assert.equal(await value('bound-w'),beforeRotation.w);assert.equal(await value('bound-h'),beforeRotation.h);
  await click('#undo');assert.equal(await value('bound-angle'),beforeRotation.angle);
  await click('#redo');assert.ok(Math.abs(await value('bound-angle')-beforeRotation.angle)>5);
  await input('#bound-angle','26');await evaluate('document.getElementById("bound-angle").dispatchEvent(new Event("change"))');
  assert.ok(await evaluate(`document.querySelector('[data-face-hit="0"]').getAttribute('transform').includes('rotate(22)')`));
  const count=before.faces[1].length;
  await click('#duplicate-face');assert.equal(await evaluate('document.querySelectorAll("[data-face-select]").length'),count+1);
  await click('#delete-face');await click('#add-face');await click('#delete-face');
  assert.equal(await evaluate('document.querySelectorAll("[data-face-select]").length'),count);
  await click('[data-face-select="0"]');await click('#solo-mask');
  assert.equal(await evaluate('[...document.querySelectorAll(".gx-face-marks [data-face]")].filter(e=>getComputedStyle(e).display!=="none").length'),1);
  await click('#solo-mask');await click('#show-masks');
  assert.equal(await evaluate('document.querySelectorAll(".gx-face-marks").length'),0);
  await click('#show-masks');await shot('desktop');
  // Draft recovery happens before saving and never changes the project file.
  assert.deepEqual(readFaceMarkState(file).faces,before.faces);
  await cdp('Page.reload');await wait('已恢复未保存草稿');
  const editedX=await value('bound-x');
  await click('#save-all');
  for(let i=0;i<100;i++){if(await evaluate('document.getElementById("save-all").disabled'))break;await pause(30);}
  await pause(150);
  const after=readFaceMarkState(file);
  assert.notDeepEqual(after.faces[1],before.faces[1]);
  assert.ok(Math.abs(after.faces[1][0][0]*4.096-editedX)<.15);
  const post=body=>fetch(base+'/api/face-marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post({...before})).status,409,'旧坐标不能覆盖新保存');
  const invalid=structuredClone(after);invalid.faces[1][0][2]=-2;
  assert.equal((await post(invalid)).status,400,'拒绝无效大小');
  assert.deepEqual(readFaceMarkState(file).faces,after.faces);
  const gameData=await(await fetch(base+'/game/face-mark-positions.js')).text();
  assert.ok(gameData.includes(JSON.stringify(after.faces)),'游戏加载保存后的坐标');
  const proto=await(await fetch('http://127.0.0.1:'+demo.address().port+'/card-face/01.png?blood=1')).text();
  assert.ok(proto.includes('translate('+after.faces[1][0][0]+' '+after.faces[1][0][1]+')'),'原型同步新坐标');
  await cdp('Page.reload');await wait();
  assert.equal(await value('bound-x'),editedX);
  await click('[data-card="35"]');await shot('card35');
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(100);
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await shot('mobile');
  assert.deepEqual(errors,[]);
  console.log('工具通过 · 38张选卡、数字微调、拖动与缩放、旋转、增删复制、撤销重做、原图对照、草稿、保存与双版读取、冲突保护、小屏');
}finally{
  await tab.close();
  for(const server of [game,demo]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  for(const suffix of ['','.tmp'])fs.rmSync(file+suffix,{force:true});
}
