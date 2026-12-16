// Production entry point. Start with:
//   node server.js
// or the server's preferred runtime:
//   bun run server.js
import {fileURLToPath} from 'node:url';
import {startProductionServer} from './server/http-server.mjs';
import {VERSION} from './server/version.mjs';

const port = Number(process.env.PORT || 3020);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT 必须是 1 至 65535 的整数。');
  process.exit(1);
}
const basePath = process.env.BASE_PATH || '/mystery-duel';
const dataDir = process.env.DUEL_DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
const botDelayMs = process.env.DUEL_BOT_DELAY_MS === undefined
  ? undefined
  : Math.max(0, Number(process.env.DUEL_BOT_DELAY_MS) || 0);

const server = await startProductionServer({
  host: '127.0.0.1',
  port,
  basePath,
  dataDir,
  botDelayMs,
});
const address = server.address();
console.log('推理小说家的对决 · v'+VERSION);
console.log(`本机地址： http://127.0.0.1:${address.port}${basePath === '/' || !basePath ? '' : basePath}/`);
console.log(`对战大厅： http://127.0.0.1:${address.port}${basePath === '/' || !basePath ? '' : basePath}/online.html`);
console.log(`数据目录： ${dataDir}`);
console.log('只监听回环地址；请通过 Caddy 暴露 HTTPS，并保留路径前缀。');

function shutdown() {
  server.close(() => process.exit(0));
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
