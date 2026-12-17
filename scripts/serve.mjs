import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {reviewStateHandler} from './review-state.mjs';
import {faceMarkStateHandler,defaultFaceMarksPath} from './face-mark-state.mjs';
import {serveAudio} from './audio-range.mjs';
import {OnlineHub} from '../server/online.mjs';
import {createImageValidators, IMAGE_EXTENSIONS} from './image-cache-headers.mjs';
import '../game/catalog.js';

// Explicit routes for the game and its annotation entry.
const root = new URL('../',import.meta.url);
const files = new Set([
  'image-cache-worker.js','game/image-cache.js',
  'game/preferences.js','game/preferences.css','game/image-preload.js','game/action-animation.js',
  'game/rule-hints.js',
  'index.html','online.html','game/online.js', 'review.html','game/review.js','game/review.css',
  'game/catalog.js','game/card-backs.js','game/card-overlays.js','game/rules.js','game/effects.js','game/tutorial.js','game/skin.js',
  'game/views.js','game/app.js','game/solo.css','game/shared-ui.css','game/room-views.js','game/identity.js','game/releases.js','game/rule-sections.js',
  'game/tutorial-intro.js','game/tutorial-intro.css','game/hand-layout.js','game/face-marks.js',
  'game/face-mark-positions.js','mask-editor.html','game/mask-editor.js','game/mask-editor.css',
  'game/music-catalog.js','game/music.js','game/music.css',
  'game/online-client.js','game/online.css',
  'visual/wireframes/wireframe-v05.css','visual/wireframes/game-ui.css',
  'visual/wireframes/workspace-editor-v05.js','visual/wireframes/workspace-editor-v05.css',
  'visual/wireframes/deck-codec-v02.js','visual/assets/ui/card-back-v01.svg',
  'visual/assets/ui/wordmark-v01.svg',
  ...globalThis.MYSTERY_CARD_BACKS.filter(back=>back.image).map(back=>back.image),
  ...MYSTERY_CARDS.map(c=>c.face),...MYSTERY_PEOPLE.map(p=>p.portrait),
  ...MYSTERY_CARDS.flatMap(c=>c.preview?[c.preview]:[]),...MYSTERY_PEOPLE.flatMap(p=>p.preview?[p.preview]:[])
]);
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml'
};
export function createGameServer({reviewStatePath=fileURLToPath(new URL('../game/review-notes.json',import.meta.url)),faceMarksPath=defaultFaceMarksPath,musicDirectory=fileURLToPath(new URL('../audio/music/',import.meta.url))}={}) {
const review=reviewStateHandler(reviewStatePath);
const marks=faceMarkStateHandler(faceMarksPath);
const online=new OnlineHub();
const imageValidators=createImageValidators();
const server=createServer((req,res) => {
  let file;
  try {
    file = decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)) || 'index.html';
  } catch { res.writeHead(400).end(); return; }
  if (file === 'api/online' || file.startsWith('api/online/')) {online.handle(req,res,file);return;}
  if (file === 'api/review-state') {review(req,res);return;}
  if (file === 'api/face-marks') {marks(req,res);return;}
  const musicFile=/^audio\/music\/([^/\\:\0]+\.(?:mp3|m4a|aac|ogg|wav|flac|webm))$/iu.exec(file);
  if(musicFile){serveAudio(req,res,resolve(musicDirectory,musicFile[1]));return;}
  if (file === 'review' || file === 'review/') {res.writeHead(302,{Location:'/review.html'}).end();return;}
  if (!files.has(file)) { res.writeHead(404).end(); return; }
  const path = file === 'game/face-mark-positions.js' ? faceMarksPath : fileURLToPath(new URL(file,root));
  const stat = statSync(path,{throwIfNoEntry:false});
  if (!stat) { res.writeHead(404).end();return; }
  const ext = extname(path);
  const image = IMAGE_EXTENSIONS.has(ext) ? imageValidators(req,path,stat) : null;
  if(image?.notModified){res.writeHead(304,image.headers).end();return;}
  res.writeHead(200,{
    'Content-Type':types[ext], 'Content-Length':stat.size,
    'Cache-Control':'no-store', ...image?.headers
  });
  if (req.method==='HEAD') res.end();
  else createReadStream(path).on('error',()=>res.destroy()).pipe(res);
});
server.on('close',()=>online.close());
return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
const server=createGameServer();
server.listen(Number(process.env.PORT || 4191),'127.0.0.1',()=>{
  console.log('推理小说家的对决 · http://127.0.0.1:'+server.address().port+'/');
  console.log('游戏批注 · http://127.0.0.1:'+server.address().port+'/review.html');
});
}
