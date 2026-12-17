import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createProductionServer} from '../server/http-server.mjs';
import {createBrowserHarness, pause} from '../visual/wireframes/browser-harness.mjs';

const profileDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'duel-image-cache-'));
const server = createProductionServer();
const originalHandler = server.listeners('request')[0];
server.removeListener('request', originalHandler);
let traffic = [], replaceArt = false, tab;
const replacement = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLj0AAAAASUVORK5CYII=', 'base64');
const replacedPath = '/mystery-duel/' + (MYSTERY_CARDS[0].preview || MYSTERY_CARDS[0].face);
const cardPaths = new Set(MYSTERY_CARDS.map(card => '/mystery-duel/' + (card.preview || card.face)));
server.on('request', (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  res.once('finish', () => {
    if (cardPaths.has(pathname)) traffic.push({
      status: res.statusCode, bytes: res.statusCode === 200 ? Number(res.getHeader('Content-Length') || 0) : 0,
    });
  });
  // Change a test response without ever editing the project's card artwork.
  if (replaceArt && pathname === replacedPath) {
    res.setHeader('ETag', '"updated-art"');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (req.headers['if-none-match'] === '"updated-art"') res.writeHead(304).end();
    else res.writeHead(200, {'Content-Type': 'image/png', 'Content-Length': replacement.length}).end(replacement);
    return;
  }
  originalHandler(req, res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/mystery-duel/`;

async function wait(expression) {
  for (let i = 0; i < 200; i++) {
    if (tab.errors.length) throw Error(tab.errors.join('\n'));
    if (await tab.evaluate(expression)) return;
    await pause(50);
  }
  throw Error('Timed out: ' + expression);
}
const ready = () => wait('!!window.TableStyle && !!navigator.serviceWorker.controller');
const loadCards = () => tab.evaluate(`(async () => {
  await Promise.all(MYSTERY_CARDS.map(async card => {
    const image = new Image(); image.src = (card.preview || card.face); await image.decode();
  }));
  const cache = await caches.open('mystery-duel-images:' + (await navigator.serviceWorker.ready).scope + ':v1');
  return (await Promise.all(MYSTERY_CARDS.map(card => cache.match((card.preview || card.face))))).filter(Boolean).length;
})()`);
const downloaded = () => traffic.reduce((total, item) => total + item.bytes, 0);

async function openBrowser() {
  tab = await createBrowserHarness({profileDirectory});
  await tab.cdp('Network.enable');
  // Model an embedded browser whose ordinary HTTP image cache is disabled.
  await tab.cdp('Network.setCacheDisabled', {cacheDisabled: true});
  await tab.cdp('Page.addScriptToEvaluateOnNewDocument', {source: `
    localStorage.setItem('mystery.solo.player.v1', JSON.stringify({name:'图片缓存校验',muted:true}));
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', event => __csp.push(event.violatedDirective));
  `});
  await tab.cdp('Page.navigate', {url: base});
  await ready();
}

try {
  await openBrowser();
  await tab.evaluate(`Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});DuelImagePreload.cards([15]);`);
  await pause(450);
  const preloaded=()=>tab.evaluate(`(async()=>{const cache=await caches.open('mystery-duel-images:'+(await navigator.serviceWorker.ready).scope+':v1');return Boolean(await cache.match(MYSTERY_CARDS[14].preview||MYSTERY_CARDS[14].face));})()`);
  assert.equal(await preloaded(),false,'省流量模式不会额外预加载卡图');
  await tab.evaluate(`navigator.connection.saveData=false;DuelImagePreload.cards([15]);`);
  for(let i=0;i<100 && !await preloaded();i++)await pause(50);
  assert.equal(await preloaded(),true,'空闲预加载会把尚未显示的卡图保存到本地');
  assert.equal(await loadCards(), 38, '首次使用的卡图全部存入磁盘缓存');
  console.log('首次读取卡图：' + (downloaded() / 1024 ** 2).toFixed(2) + ' MiB');
  traffic = [];
  await tab.cdp('Page.reload'); await pause(150); await ready();
  assert.equal(await loadCards(), 38);
  await pause(300);
  assert.equal(downloaded(), 0, '禁用 HTTP 缓存后刷新也不重传卡图正文');
  console.log('刷新页面：卡图下载 0 字节，读取本地缓存');
  assert.deepEqual(await tab.evaluate('__csp'), []);
  await tab.cdp('Network.clearBrowserCache');
  await tab.close({force:true}); tab = null;

  traffic = [];
  await openBrowser();
  assert.equal(await loadCards(), 38);
  await pause(300);
  assert.equal(downloaded(), 0, '清空 HTTP 缓存并重启浏览器进程后，图片仍从磁盘读取');
  console.log('强制结束并重启浏览器进程：卡图下载 0 字节，38 张均保留');

  replaceArt = true;
  const previous = await tab.evaluate('(async()=> (await (await fetch((MYSTERY_CARDS[0].preview || MYSTERY_CARDS[0].face))).arrayBuffer()).byteLength)()');
  assert.ok(previous > replacement.length, '更新检查在后台进行，先显示已存卡图');
  await wait(`(async()=>{
    const cache = await caches.open('mystery-duel-images:' + (await navigator.serviceWorker.ready).scope + ':v1');
    return (await cache.match((MYSTERY_CARDS[0].preview || MYSTERY_CARDS[0].face)))?.headers.get('ETag') === '"updated-art"';
  })()`);
  assert.equal(await tab.evaluate('(async()=> (await (await fetch((MYSTERY_CARDS[0].preview || MYSTERY_CARDS[0].face))).arrayBuffer()).byteLength)()'), replacement.length);
  console.log('卡图更新：仅替换变化的图片，随后读取新图');

  const keys = await tab.evaluate(`(async()=>{
    await fetch('api/online/health');
    const cache = await caches.open('mystery-duel-images:' + (await navigator.serviceWorker.ready).scope + ':v1');
    return (await cache.keys()).map(request => request.url);
  })()`);
  assert.ok(keys.every(url => /\/visual\/assets\/(cards|characters|ui)\//.test(url)), '页面、接口、脚本和身份数据不进入图片缓存');
  await tab.cdp('Network.emulateNetworkConditions', {offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  assert.ok(await tab.evaluate('(async()=> (await (await fetch((MYSTERY_CARDS[1].preview || MYSTERY_CARDS[1].face))).arrayBuffer()).byteLength > 0)()'), '网络不可用时仍能读取已保存的卡图');
  assert.deepEqual(tab.errors, []);
  assert.deepEqual(await tab.evaluate('__csp'), []);
  await tab.close();
  tab = await createBrowserHarness();
  await tab.cdp('Page.addScriptToEvaluateOnNewDocument', {source: `
    Object.defineProperty(navigator, 'serviceWorker', {get(){throw Error('Storage disabled by host');}});
  `});
  await tab.cdp('Page.navigate', {url: base});
  await wait('!!window.TableStyle');
  assert.ok(await tab.evaluate(`(async()=>{const image=new Image();image.src=(MYSTERY_CARDS[1].preview || MYSTERY_CARDS[1].face);await image.decode();return image.naturalWidth>0;})()`));
  assert.deepEqual(tab.errors, []);
  console.log('图片缓存通过：禁用 HTTP 缓存、刷新、进程重启、仅更新变化卡图、离线读取、严格 CSP，以及不支持持久缓存时正常显示图片。');
} finally {
  if (tab) await tab.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  const absolute = path.resolve(profileDirectory);
  if (absolute.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(absolute).startsWith('duel-image-cache-')) {
    fs.rmSync(absolute, {recursive:true, force:true, maxRetries:10, retryDelay:100});
  }
}
