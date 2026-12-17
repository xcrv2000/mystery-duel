# v1.0 上线与服务器对接

发布标签：`v1.0.0`。生产入口为根目录 `server.js`，同时提供单人、教程、联机房间与 SSE。无需数据库、论坛账号或第三方依赖安装。AI 保持随机行动；离线训练管线不包含在本次发布中。

## 运行参数

| 项目 | 值 |
| --- | --- |
| 仓库 | <https://github.com/xcrv2000/mystery-duel> |
| 发布版本 | `v1.0.0` |
| 工作目录 | `/opt/mystery-duel` |
| 启动命令 | `bun run server.js` 或 `node server.js` |
| 监听 | `127.0.0.1:3020` |
| 外部路径 | `https://qingyanghanhuo.com/mystery-duel/` |
| BASE_PATH | `/mystery-duel`，反向代理保留此前缀 |
| 日志目录 | `/opt/mystery-duel/data` |
| 健康检查 | `GET /mystery-duel/api/online/health`，`version` 应为 `1.0.0` |
| 本地验证运行时 | Node.js 24.14.0、Bun 1.4.5（Windows） |
| 持续集成 | Linux Node.js 20/24、Bun 1.4.5；Windows Edge 界面回归 |

生产入口逐一核对资源文件及文件名大小写，缺少脚本、卡图、牌背或音频时会拒绝启动。`review.html`、`mask-editor.html`、批注接口、校准接口、训练和日志文件均不对外提供。

## 首次部署

由服务器维护者执行，使用独立账号运行：

```sh
sudo useradd --system --home-dir /opt/mystery-duel --shell /usr/sbin/nologin mystery-duel
sudo install -d -o mystery-duel -g mystery-duel /opt/mystery-duel
sudo -u mystery-duel git clone --branch v1.0.0 --depth 1 https://github.com/xcrv2000/mystery-duel.git /opt/mystery-duel
sudo -u mystery-duel mkdir -p /opt/mystery-duel/data
sudo chmod 700 /opt/mystery-duel/data
```

已有 checkout 升级时先等活动房间结束，再获取标签并切换：

```sh
cd /opt/mystery-duel
sudo -u mystery-duel git fetch --tags origin
sudo -u mystery-duel git checkout --detach v1.0.0
```

先手动启动并确认健康检查：

```sh
cd /opt/mystery-duel
sudo -u mystery-duel env PORT=3020 BASE_PATH=/mystery-duel DUEL_DATA_DIR=/opt/mystery-duel/data bun run server.js
```

Bun 需要能由运行账号执行。可先执行 `command -v bun` 查看实际路径。若 Bun 只安装在 root 的个人目录，应由维护者将它安装到独立账号可读、可执行的位置。Node.js 可直接替代 Bun。

## systemd 常驻服务

模板见 [deploy/mystery-duel.service](deploy/mystery-duel.service)。把 `ExecStart` 改成服务器实际 Bun 路径，或改成 Node.js 的绝对路径加 `server.js`，然后：

```sh
sudo cp /opt/mystery-duel/deploy/mystery-duel.service /etc/systemd/system/mystery-duel.service
sudo systemctl daemon-reload
sudo systemctl enable --now mystery-duel
sudo systemctl status mystery-duel
sudo journalctl -u mystery-duel -n 50
```

更新版本后使用 `sudo systemctl restart mystery-duel`。重启会清空进行中的房间，所以应先等对局结束。运行账号仅需读取代码、写入 `data/`、监听回环端口；不需要论坛数据库、论坛 `.env`、论坛后台凭据或 root 权限。

## Caddy

[deploy/Caddyfile.fragment](deploy/Caddyfile.fragment) 是可放入现有站点的片段：

```caddyfile
handle /mystery-duel/api/online/rooms/*/events {
    reverse_proxy 127.0.0.1:3020 {
        flush_interval -1
    }
}
handle /mystery-duel* {
    reverse_proxy 127.0.0.1:3020
}
```

将片段放到站点兜底路由之前。用 `handle` 保留前缀，不用 `handle_path` 剥离前缀。无尾斜杠的 `/mystery-duel` 会由游戏服务重定向到 `/mystery-duel/`。按 [Caddy 官方说明](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)，负的 `flush_interval` 会关闭响应缓冲、及时发送事件。

服务只绑定回环地址，不需要对外开放 3020。服务自己发送严格 CSP，不需要放开内联脚本、内联样式或外部 CDN。客户端身份只通过游戏自己的请求头令牌发送，不读取或依赖论坛 Cookie、`/api/me`、`forum.db`。

## 图片缓存

HTTPS 游戏入口会自动注册同路径下的 `image-cache-worker.js`。已使用的卡图、人物图和牌背保存到浏览器的 Cache Storage，刷新或关闭浏览器进程后可继续读取；不预先下载整副卡图。图片先从本地显示，再在后台用 ETag 校验，只下载发生变化的图片。相同图片重新部署后保留相同 ETag，未变化时返回没有图片正文的 304。

页面、脚本、联机接口、玩家身份和音乐不进入这份缓存，页面与脚本仍使用 `no-store`。缓存脚本也使用 `no-store`，后续更新可自动生效。Caddy 应保留上游的 ETag、Last-Modified 和 Cache-Control 响应头，不能屏蔽缓存脚本路径。

运行时使用 WebP 网页副本，44 张卡图和头像约 15MB（PNG 母版约 76MB）。首页空闲时以两个低优先级并发预加载常用牌，图鉴按需预加载全卡池，省流量或 2G 网络跳过预加载。

首次使用某张图仍需下载一次。清除站点数据会一并清除图片缓存；禁用 Service Worker 或站点存储的内置浏览器会退回普通 HTTP 图片缓存与条件校验。不要为了验收缓存而清除站点数据，可刷新页面或重启浏览器再检查卡图实际传输量。

## 上线验收

```sh
curl -fsS https://qingyanghanhuo.com/mystery-duel/api/online/health
```

应返回类似 `{"ok":true,"version":"1.0.0","rooms":0}`。

1. 新浏览器进入游戏先签到；填写笔名后进入首页，只有「创建房间」「加入房间」作为开始入口。
2. 创建房间选择人数和联机方式。房间号在右上角分两行放大显示。主机复制邀请链接，另一台设备签到后继续加入同一房间。
3. 双方准备后开始，检查两人的手牌和暗牌视野不同。尝试刷新重连、完成出题、布置、调查、结束回合和投降。
4. 回到首页查看赛果消息；刷新结算页不会重复记入赛果。
5. 创建房间也可选择单人练习，或开始完整教程。音乐切换界面时继续播放，曲库为 7 首。
6. `review.html`、`mask-editor.html`、`api/review-state`、`api/face-marks` 应为 404。
7. 完成的联机对局在 `data/` 留下 `game-<时间>-<房间号>.json`，记录不包含访客令牌。

## 自动检查与验证边界

```sh
npm test
npm run test:random
npm run test:release
npm run test:online-load
```

Windows Edge 环境另运行 `npm run test:ui`，覆盖 17 组真实浏览器回归。其中图片缓存检查在禁用普通 HTTP 缓存后验证刷新、浏览器进程重启、图片更新、离线读取及不支持持久缓存时的回退；规则修订检查覆盖随机提示、回合外重新布置，以及保留完整中心检验界面时封锁佐证区域。接口和并发检查不需要额外依赖。

当前规则存档版本为 3。更新后，旧版未结束的单人对局会提示重新开始；玩家资料、卡组、字体与配色设置保留。规则小提示的 14 条文案已于 2026-12-17 经用户审核确认。

本地在 Node.js 24.14.0、Bun 1.4.5 下分别完成 10 桌 / 40 席位、40 条 SSE 连接的完整对局与日志验证；这是本机验收，实际服务器的网络、Caddy 配置和性能仍需上线时按上述步骤确认。CI 负责检查 Linux 运行环境。

房间、正在进行的对局和结算页保存在进程内存，重启后消失；完成日志保存在磁盘。浏览器清除站点数据会成为新访客，首版没有账号找回、跨设备同步、云存档或完整回放。联机出题按席位依次处理，断线时仍按响应时间和长考池自动推进，SSE 自动重连。淘汰后可保留自己的原手牌和现场继续观战，这是已确认的界面行为。

尚未在本会话执行远端服务器部署。GitHub 推送与本机验收完成，不代表公网地址已上线。
