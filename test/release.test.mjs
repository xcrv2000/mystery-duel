import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createProductionServer,PRODUCTION_ASSETS,validateProductionAssets} from '../server/http-server.mjs';
import {VERSION} from '../server/version.mjs';
import '../game/releases.js';

test('卡图和人物网页副本齐全，首次图片传输小于原始资源的三成',()=>{
  const entries=[...MYSTERY_CARDS.map(card=>({source:card.face,preview:card.preview})),...MYSTERY_PEOPLE.map(person=>({source:person.portrait,preview:person.preview}))];
  let original=0,light=0;
  for(const entry of entries){
    assert.ok(entry.preview?.endsWith('.webp'));
    const data=fs.readFileSync(new URL('../'+entry.preview,import.meta.url));
    assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');
    original+=fs.statSync(new URL('../'+entry.source,import.meta.url)).size;light+=data.length;
  }
  assert.ok(light<original*.3);
});

test('1.0 发布版本一致，全部生产资源可从根路径及部署前缀获取，工具与私有文件不公开',async()=>{
  assert.equal(VERSION,'1.0.0');assert.equal(MYSTERY_RELEASES[0][0],'v1.0');
  validateProductionAssets();
  for(const prefix of ['/mystery-duel','']){
    const server=createProductionServer({basePath:prefix});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base=`http://127.0.0.1:${server.address().port}${prefix}`;
    try{
      const health=await(await fetch(base+'/api/online/health')).json();
      assert.equal(health.version,VERSION);
      const files=[...PRODUCTION_ASSETS,...MYSTERY_MUSIC_TRACKS.map(t=>'audio/music/'+t.file)];
      for(const file of files){
        const response=await fetch(base+'/'+file.split('/').map(encodeURIComponent).join('/'),{method:'HEAD'});
        assert.equal(response.status,200,file);
        assert.equal(response.headers.get('x-game-version'),VERSION);
        assert.equal(Number(response.headers.get('content-length')),fs.statSync(new URL('../'+file,import.meta.url)).size,file);
      }
      for(const file of ['index.html','online.html']){
        const html=await(await fetch(base+'/'+file)).text();
        const urls=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
        for(const url of urls){
          assert.ok(!/^(?:https?:|\/\/|\/)/i.test(url),'页面只使用相对的同源资源：'+url);
          assert.equal((await fetch(base+'/'+url,{method:'HEAD'})).status,200,url);
        }
      }
      for(const file of ['review.html','mask-editor.html','game/review-notes.json','game/review.js','game/mask-editor.js',
        'api/review-state','api/face-marks','README.md','DEPLOY.md','.env','.git/config','training/README.md','data/game.json','scripts/serve.mjs']){
        assert.equal((await fetch(base+'/'+file)).status,404,file);
      }
      assert.equal((await fetch(base+'/audio/music/'+encodeURIComponent('What a Wonderful World · Louis Armstrong .m4a'))).status,404);
    }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  }
});
