# 上线与服务器对接说明

面向服务器维护者。当前版本是 **v0.9 联机版**：一个独立的 Node/Bun 进程同时提供牌桌、联机大厅、房间 API 和 SSE；不需要数据库、外部 CDN 或论坛账号。

## 给服务器的最终参数

| 项目 | 值 |
| --- | --- |
| 仓库 | `https://github.com/xcrv2000/mystery-duel.git`（公开仓库） |
| 工作目录 | `/opt/mystery-duel` |
| 启动命令 | `cd /opt/mystery-duel && bun run server.js` |
| 监听 | `127.0.0.1:3020`，不直接对外开端口 |
| 游戏路径 | `https://qingyanghanhuo.com/mystery-duel/` |
| 反向代理 | Caddy 保留 `/mystery-duel` 前缀转发到 `127.0.0.1:3020` |
| SSE | `https://qingyanghanhuo.com/mystery-duel/api/online/rooms/<code>/events` |
| 数据目录 | `/opt/mystery-duel/data`（由运行账号拥有） |
| 健康检查 | `GET /mystery-duel/api/online/health` |
| 论坛数据库 | **不读取、不写入** |
| 论坛 Cookie | **不读取、不转发**；游戏用自己的本机访客令牌 |
| 运行环境 | 目标服务器已有 Bun；Node.js 20+ 也能运行同一入口 |

服务端只使用 Node 内置模块，没有 `npm install` / `bun install` 步骤。生产入口是仓库根目录的 `server.js`，不是 `scripts/serve.mjs`。

## 部署步骤

下面的路径和用户是建议值，由维护者按实际服务器调整。不要在共享 root 账号下长期运行游戏进程。

```sh
sudo useradd --system --home /opt/mystery-duel --shell /usr/sbin/nologin mystery-duel
sudo mkdir -p /opt/mystery-duel
sudo chown mystery-duel:mystery-duel /opt/mystery-duel

sudo -u mystery-duel git clone https://github.com/xcrv2000/mystery-duel.git /opt/mystery-duel

# 运行目录和数据目录由运行账号拥有
sudo -u mystery-duel mkdir -p /opt/mystery-duel/data
sudo chmod 700 /opt/mystery-duel/data
```

启动：

```sh
cd /opt/mystery-duel
sudo -u mystery-duel env \
  PORT=3020 \
  BASE_PATH=/mystery-duel \
  DUEL_DATA_DIR=/opt/mystery-duel/data \
  bun run server.js
```

服务只绑定 `127.0.0.1`，服务器防火墙不要放行 `3020`。进程启动时会逐一核对生产资源（包括 Linux 下的文件名大小写）；缺少卡面、音频或脚本会直接启动失败并打印缺失项，避免带着 404 资源上线。

如果使用进程管理器，把上面的环境变量写进它的服务定义即可；进程应能以 `mystery-duel` 用户读取 `/opt/mystery-duel`、写入 `/opt/mystery-duel/data`。游戏进程**不需要**任何论坛数据库、论坛 `.env` 或后台接口权限。

## Caddy

建议保留前缀，不使用 `handle_path` 剥离前缀：

```caddyfile
# 先匹配 SSE，确保实时事件不被缓冲。
handle /mystery-duel/api/online/rooms/*/events {
    reverse_proxy 127.0.0.1:3020 {
        flush_interval -1
    }
}

handle /mystery-duel* {
    reverse_proxy 127.0.0.1:3020
}
```

如果整站统一在 `reverse_proxy` 上配置 `flush_interval -1`，只保留通用的 `handle` 也可以；但联机对局和联机大厅依赖 SSE，不能让它被缓冲到一整个响应结束才送达。

注意：

- 服务器内部按 `/mystery-duel/...` 处理路径，因此请使用 `handle`，不要使用会剥离前缀的 `handle_path`。
- 如果维护者确实使用 `handle_path`，则启动服务器时设置 `BASE_PATH=/`，让进程在内部根路径提供页面；客户端所有资源与接口都用相对 URL，仍会落在游戏前缀下。此时还必须由 Caddy 把 `/mystery-duel`（无尾斜杠）重定向到 `/mystery-duel/`，否则相对路径会从域名根目录开始解析。更推荐直接使用上面的 `handle`，由游戏服务器自己完成跳转。
- `/mystery-duel` 无尾斜杠会 302 到 `/mystery-duel/`。
- 如果站点已有 `default-src 'self'; frame-ancestors 'none'`，本游戏**不需要**放开 `'unsafe-inline'` 脚本或样式，也不需要放行外部 CDN；前端已经去掉了内联脚本和内联 `style` 属性。服务器自己也会发送严格 CSP，多重 CSP 取交集即可。
- 游戏只使用同源资源。不要为该路径单独开放 `http://`、不要添加外部字体/CDN、不要嵌入 iframe。

## 对游戏运行目录的权限边界

游戏进程只需要：

- 读取 `/opt/mystery-duel` 中的代码和静态资源；
- 写入 `/opt/mystery-duel/data` 中的对局日志；
- 监听 `127.0.0.1:3020`。

**不要**交给游戏进程：

- `/opt/forum/.env`；
- 论坛数据库的写权限（本版本连读取也不需要）；
- 论坛 `/api/admin/*` 的任何凭据；
- 服务器 root 密码、私钥或共享 root 会话。

本版本不读取 `Cookie: sid`，不调用论坛 `/api/me`，不连接 `forum.db`。浏览器仍可能按同域 Cookie 规则把论坛 Cookie 发到同域请求，但游戏服务不解析它；如果维护者希望进一步减少暴露，可在 Caddy 转发该路径前移除 Cookie 请求头。

## 验证

```sh
curl -i https://qingyanghanhuo.com/mystery-duel/api/online/health
```

应返回 `200` 和类似 `{"ok":true,"rooms":...}` 的 JSON。

再用浏览器检查：

1. 打开 `https://qingyanghanhuo.com/mystery-duel/`，首页应出现「创建房间」「加入房间」和「单人对战」。
2. 打开 `https://qingyanghanhuo.com/mystery-duel/online.html`，填写笔名，创建一个 2 人房间并复制房间号。
3. 用另一个浏览器或手机打开首页「加入房间」或联机大厅，输入房间号；房主添加电脑或等待另一名真人，所有人准备后开始。
4. 开始后两个页面应进入牌桌；断网后重新打开同一房间号应能恢复，直到房间被清理或服务重启。
5. 对局结束（包括投降或只剩一名存活者）时，服务端应在 `/opt/mystery-duel/data` 写入 `game-<结束时间>-<房间号>.json`。

自动化测试可用 Node.js 20+ 运行：

```sh
node --test --test-isolation=none test/online.test.mjs
```

当前开发机没有 Bun，服务器入口在 Node.js 24 上验证过；进入 3020 后先用上面的健康检查和一局 2 人测试确认 Bun 进程能正常提供 SSE。

## 运行特性与边界

- 房间与进行中的对局在服务端内存中。服务重启会丢失未结束房间；已结束对局的完整文字日志保存在服务端，不会下发完整日志或回放。
- 浏览器本机保存访客令牌；清除站点数据会被视为新身份。首版没有账号找回、云备份或跨设备同步。
- 真人玩家断线后座位保留；服务器仍按响应时间 + 个人长考池推进，超时自动采用默认行动；客户端 SSE 会自动重连。
- 游戏支持 2 至 4 人，房主可添加电脑补齐。性能目标按设计稿为 10 桌 / 40 席位，但本次交付尚未进行这项压力验收。
- 联机版目前不下发逐步文字事件，只下发当前合法局面和最终结果；完整文字日志保留在服务端。
- 结束对局会在结果页保留一段时间（默认约 2 小时）；服务器重启不会保留内存中的结果页。

## 仓库体积提示

生产运行时只引用约 109MB 的资源。仓库中另有设计稿、多版本卡面资产、截图渲染目录和 6 个约 68MB 的卡面压缩包，体积可观：

- `.gitignore` 已排除 `visual/render-work/`、`visual/*.zip`、测试截图和 `data/`；
- 如果 GitHub 仓库体积成为问题，可把归档 zip 和旧版资产移到归档仓库或单独发布，但不要删除 `game/catalog.js`、`game/music-catalog.js` 引用的文件；
- `data/` 不应提交到仓库，生产日志只留在服务器。

## 仍待确认

- GitHub 仓库地址、仓库公开/私有方式，以及谁创建仓库。
- 服务器上空闲端口是否确定仍为 3020；路径已按 `/mystery-duel/` 准备。
- 服务器 Bun 版本（当前只在 Node.js 24 上实测）。
- 维护者 Caddy 中 `handle` / 已有安全头配置的实际顺序，建议按上面的 SSE 专用块先匹配再接入。
