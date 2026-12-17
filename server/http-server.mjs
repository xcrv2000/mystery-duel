// Production HTTP server for the standalone game. Keep the listening socket on
// loopback; Caddy terminates TLS and forwards /mystery-duel/ to this process.
import {createServer} from 'node:http';
import {createReadStream, readdirSync, statSync} from 'node:fs';
import {extname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {OnlineHub} from './online.mjs';
import {VERSION} from './version.mjs';
import {serveAudio} from '../scripts/audio-range.mjs';
import {createImageValidators, IMAGE_EXTENSIONS} from '../scripts/image-cache-headers.mjs';
import '../game/catalog.js';
import '../game/music-catalog.js';

export const CSP = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data:",
  "media-src 'self'",
  "font-src 'self'",
  "style-src 'self'",
  "script-src 'self'",
  "connect-src 'self'",
].join('; ');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export const PRODUCTION_ASSETS = new Set([
  'index.html',
  'online.html',
  'image-cache-worker.js',
  'game/image-cache.js',
  'game/preferences.js','game/preferences.css','game/image-preload.js','game/action-animation.js',
  'game/rule-hints.js',
  'game/catalog.js',
  'game/card-backs.js',
  'game/card-overlays.js',
  'game/face-mark-positions.js',
  'game/face-marks.js',
  'game/rules.js',
  'game/effects.js',
  'game/tutorial.js',
  'game/tutorial-intro.js',
  'game/tutorial-intro.css',
  'game/hand-layout.js',
  'game/identity.js',
  'game/releases.js',
  'game/rule-sections.js',
  'game/skin.js',
  'game/room-views.js',
  'game/music-catalog.js',
  'game/music.js',
  'game/music.css',
  'game/views.js',
  'game/app.js',
  'game/online.js',
  'game/online-client.js',
  'game/online.css',
  'game/solo.css',
  'game/shared-ui.css',
  'visual/wireframes/wireframe-v05.css',
  'visual/wireframes/game-ui.css',
  'visual/wireframes/deck-codec-v02.js',
  'visual/assets/ui/card-back-v01.svg',
  ...globalThis.MYSTERY_CARD_BACKS.filter(back => back.image).map(back => back.image),
  'visual/assets/ui/wordmark-v01.svg',
  ...globalThis.MYSTERY_CARDS.map(card => card.face),
  ...globalThis.MYSTERY_CARDS.flatMap(card => card.preview ? [card.preview] : []),
  ...globalThis.MYSTERY_PEOPLE.map(person => person.portrait),
  ...globalThis.MYSTERY_PEOPLE.flatMap(person => person.preview ? [person.preview] : []),
]);

// A missing asset should stop deployment immediately, not appear as a broken
// face later. Directory-entry comparison also catches case mistakes on Linux.
function exactFile(root, relative) {
  let current = resolve(root);
  for (const segment of relative.split('/')) {
    let entries;
    try {
      entries = readdirSync(current);
    } catch {
      return false;
    }
    if (!entries.includes(segment)) return false;
    current = resolve(current, segment);
  }
  return statSync(current, {throwIfNoEntry: false})?.isFile() === true;
}

export function validateProductionAssets(root = fileURLToPath(new URL('../', import.meta.url))) {
  const missing = [...PRODUCTION_ASSETS].filter(relative => !exactFile(root, relative));
  for (const track of globalThis.MYSTERY_MUSIC_TRACKS) {
    if (!exactFile(root, 'audio/music/' + track.file)) missing.push('audio/music/' + track.file);
  }
  if (missing.length) {
    throw Error('生产资源缺失：' + missing.slice(0, 8).join('、') + (missing.length > 8 ? ' 等 ' + missing.length + ' 项' : ''));
  }
}

export function normalizeBasePath(value) {
  let base = String(value ?? '').trim();
  if (!base || base === '/') return '';
  if (!base.startsWith('/')) base = '/' + base;
  base = base.replace(/\/+$/, '');
  if (base.includes('..') || base.includes('\\')) throw Error('BASE_PATH 无效');
  return base;
}

function securityHeaders(res) {
  res.setHeader('X-Game-Version',VERSION);
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
}

export function createProductionServer({
  root = fileURLToPath(new URL('../', import.meta.url)),
  basePath = '/mystery-duel',
  dataDir = '',
  botDelayMs,
  hub: suppliedHub,
} = {}) {
  const base = normalizeBasePath(basePath);
  const rootAbs = resolve(root);
  validateProductionAssets(rootAbs);
  const hub = suppliedHub || new OnlineHub({dataDir, botDelayMs});
  const imageValidators = createImageValidators();

  const server = createServer(async (req, res) => {
    securityHeaders(res);
    if (!['GET', 'HEAD', 'POST'].includes(req.method)) {
      res.writeHead(405, {Allow: 'GET, HEAD, POST'});
      res.end();
      return;
    }
    let rawPath;
    try {
      rawPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    if (rawPath.includes('\0') || rawPath.includes('\\')) {
      res.writeHead(400);
      res.end();
      return;
    }
    let pathname = rawPath;
    if (base) {
      if (pathname === base) {
        res.writeHead(302, {Location: base + '/' + (new URL(req.url, 'http://localhost').search || '')});
        res.end();
        return;
      }
      if (!pathname.startsWith(base + '/')) {
        res.writeHead(404);
        res.end();
        return;
      }
      pathname = pathname.slice(base.length + 1);
    } else {
      pathname = pathname.replace(/^\/+/, '');
    }
    if (!pathname) pathname = 'index.html';

    // The game API shares the same prefix as static assets.
    if (pathname === 'api/online' || pathname.startsWith('api/online/')) {
      hub.handle(req, res, pathname);
      return;
    }

    if (pathname === 'online' || pathname === 'online/') pathname = 'online.html';
    if (pathname === 'index' || pathname === 'index/') pathname = 'index.html';
    if (req.method === 'POST') {
      res.writeHead(405, {Allow: 'GET, HEAD'});
      res.end();
      return;
    }
    if (pathname.split('/').some(segment => segment === '..' || segment === '.')) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (!pathname.startsWith('audio/music/') && !PRODUCTION_ASSETS.has(pathname)) {
      // Keep prototype, review-tool and future non-whitelisted files private.
      res.writeHead(404);
      res.end();
      return;
    }

    if (pathname.startsWith('audio/music/')) {
      const allowed = new Map(
        globalThis.MYSTERY_MUSIC_TRACKS.map(track => ['audio/music/' + track.file, track.file]),
      );
      const file = allowed.get(pathname);
      if (!file) {
        res.writeHead(404);
        res.end();
        return;
      }
      try {
        serveAudio(req, res, resolve(join(rootAbs, 'audio', 'music'), file));
      } catch {
        res.writeHead(404);
        res.end();
      }
      return;
    }

    const filePath = resolve(rootAbs, pathname);
    if (!filePath.startsWith(rootAbs + sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const stat = statSync(filePath, {throwIfNoEntry: false});
    if (!stat?.isFile()) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = extname(filePath).toLowerCase();
    const type = TYPES[ext];
    if (!type) {
      res.writeHead(404);
      res.end();
      return;
    }
    const image = IMAGE_EXTENSIONS.has(ext) ? imageValidators(req, filePath, stat) : null;
    if (image?.notModified) {
      res.writeHead(304, image.headers);
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
      ...image?.headers,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(filePath)
      .on('error', () => res.destroy())
      .pipe(res);
  });

  server.on('close', () => hub.close?.());
  server.hub = hub;
  return server;
}

export function startProductionServer({
  host = '127.0.0.1',
  port = 3020,
  ...options
} = {}) {
  const server = createProductionServer(options);
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolvePromise(server);
    });
  });
}
