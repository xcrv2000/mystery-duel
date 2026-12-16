import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createProductionServer} from '../server/http-server.mjs';
import {createGameServer} from '../scripts/serve.mjs';
import {createImageValidators} from '../scripts/image-cache-headers.mjs';

test('生产与本机服务对未变化的卡图返回无图片正文的 304，页面和接口保持实时', async () => {
  for (const [server, prefix] of [[createProductionServer(), '/mystery-duel'], [createGameServer(), '']]) {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}${prefix}`;
    try {
      const image = base + '/' + MYSTERY_CARDS[0].face.split('/').map(encodeURIComponent).join('/');
      const initial = await fetch(image);
      assert.equal(initial.status, 200);
      assert.ok((await initial.arrayBuffer()).byteLength > 0);
      const etag = initial.headers.get('ETag');
      const modified = initial.headers.get('Last-Modified');
      assert.ok(etag && modified);
      for (const headers of [
        {'If-None-Match': etag},
        {'If-None-Match': '"old", W/' + etag},
        {'If-None-Match': '*'},
        {'If-Modified-Since': modified},
      ]) {
        const response = await fetch(image, {headers});
        assert.equal(response.status, 304);
        assert.equal((await response.arrayBuffer()).byteLength, 0);
        assert.equal(response.headers.get('ETag'), etag);
        assert.equal(response.headers.get('Content-Length'), null);
      }
      const changed = await fetch(image, {method: 'HEAD', headers: {
        'If-None-Match': '"outdated"', 'If-Modified-Since': modified,
      }});
      assert.equal(changed.status, 200, 'ETag 优先于日期，变化后重新发送图片');
      for (const file of ['index.html', 'image-cache-worker.js', 'game/image-cache.js', 'game/catalog.js', 'api/online/health']) {
        const response = await fetch(base + '/' + file);
        assert.equal(response.status, 200, file);
        assert.equal(response.headers.get('Cache-Control'), 'no-store', file);
        await response.arrayBuffer();
      }
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
});

test('卡图内容变化时校验标识更新，相同内容在重新部署后保持相同标识', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'duel-image-tags-'));
  const file = path.join(directory, 'card.png');
  const validate = createImageValidators();
  const req = {headers: {}};
  try {
    fs.writeFileSync(file, 'first image');
    const first = validate(req, file, fs.statSync(file)).headers.ETag;
    fs.utimesSync(file, new Date(), new Date(Date.now() + 2000));
    assert.equal(validate(req, file, fs.statSync(file)).headers.ETag, first);
    assert.equal(createImageValidators()(req, file, fs.statSync(file)).headers.ETag, first);
    fs.writeFileSync(file, 'other image');
    const changed = validate({headers: {'if-none-match': first}}, file, fs.statSync(file));
    assert.notEqual(changed.headers.ETag, first);
    assert.equal(changed.notModified, false);
  } finally {
    fs.unlinkSync(file);
    fs.rmdirSync(directory);
  }
});
