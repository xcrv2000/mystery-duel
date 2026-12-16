# 交接：推理小说家的对决 · 联机版上线

日期：2026-12-16。工作区：`E:\2025+\AI编程\推理小说家的对决`。

## 用户已确认的方向

- 目标是把真人联机版上线到 GitHub，并由朋友服务器通过 `https://qingyanghanhuo.com/mystery-duel/` 运行。
- 上线前必须有真人联机；不能只交单机静态页。
- **不接入论坛账号**。当前使用浏览器本机访客令牌，不读取论坛 Cookie、`/api/me`、`forum.db`、`/opt/forum/.env` 或后台凭据。
- 挂载路径、端口定为 `/mystery-duel/`、`127.0.0.1:3020`。

## 当前状态

生产入口和联机主流程已经实现，并已推送到公开仓库 <https://github.com/xcrv2000/mystery-duel>。用户朋友还需要完成服务器上的 Caddy 和进程部署；本会话没有服务器 SSH 权限。

- 启动：`node server.js`；朋友服务器命令：`bun run server.js`，工作目录建议 `/opt/mystery-duel`。
- 本机预览：`http://127.0.0.1:3020/mystery-duel/` 当前由本会话的 Node 进程提供，使用项目默认 `data/` 目录；若该进程结束，重新执行 `node server.js` 即可。不要把本机预览当成朋友服务器上的部署结果。
- 部署参数、Caddy 片段、权限红线、体积说明：见 [DEPLOY.md](./DEPLOY.md)。
- 用户可读的功能与启动说明：见 [README.md](./README.md)。

## 这次实现的关键点

- 服务端权威规则：`server/engine.mjs` 复用浏览器规则模块；`server/online.mjs` 管理房间、行动校验、超时、机器人、SSE、终局日志；`server/view.mjs` 按玩家裁切合法视野。
- 视野投影把观看者旋转到 `players[0]`，沿用单机前端“我是 0 号座位”的假设。隐藏牌的 `id`、牌主、血染标记和可逆 key 都不会发给其他玩家；`request.options` 只发给当前行动者。
- 生产静态入口：`server/http-server.mjs`。只监听回环地址，默认路径前缀 `/mystery-duel`，严格 CSP，生产环境不暴露 `review.html`、`mask-editor.html` 或批注/涂脸写入接口。
- 联机大厅：`online.html` + `game/online.js` + `game/online.css`；手机竖屏、笔名/头像/卡组、2–4 人房间、准备、添加/移除电脑。
- 游戏内联机：`game/app.js` 识别 `?room=CODE` 后改为 SSE 接收服务端视图，所有操作只向服务端提交答案索引；单人流程在没有 `?room=` 时保持原样。
- 身份：`game/online-client.js` 在 localStorage 保存 `mystery.duel.guest.v1`，通过 `X-Player-Token` 请求头发送。SSE 用带自定义请求头的 `fetch` 流，不使用会把令牌放进 URL 的 `EventSource`。
- 首页「创建房间」和「加入房间」都进入联机：创建房间跳到联机大厅，加入房间使用当前笔名/卡组直接输入房间号。原有本机单人流程移到独立的「单人对战」按钮；本地无联机服务时加入房间仍回退显示旧的“联机服务尚未接入”提示。
- 本机单人准备页的标题改为「单人对战」，避免和在线创建混淆；联机大厅仍负责创建房间、选席位、准备和添加电脑。
- 为满足论坛已有的严格 CSP，生产前端移除了内联 `style`：`game/skin.js` 改用 `data-quality`，`game/views.js` 改用 `data-order`、`data-card-count`、`data-fan` 和工具类；`scripts/card-overlays.mjs` 生成时会剥离 `style`；样式补在 `game/shared-ui.css`。以后不要重新引入内联脚本/样式。
- 发布记录已加 v0.9；相关旧测试断言（`test/streamer-ui.mjs`、`visual/wireframes/check-game-ui.mjs`）同步更新。`test/rooms-ui.mjs` 为异步加入房间增加了等待。

## 已验证

- `node --test --test-isolation=none test/rules.test.mjs test/tutorial.test.mjs test/online.test.mjs test/identity.test.mjs test/music.test.mjs`：35 通过（其中联机 7 项覆盖严格 CSP/前缀、双人视野隔离、未行动者拒绝提交、SSE、机器人自动结束出题、服务端超时、任意席位投降、终局日志落盘）。
- `node test/ui.mjs`、`test/rooms-ui.mjs`、`test/baseline-ui.mjs`、`test/tutorial-ui.mjs`、`test/review-ui.mjs`、`test/review-changes-ui.mjs`、`test/streamer-ui.mjs`、`test/music-ui.mjs`、`test/music-files-ui.mjs`：在首页入口调整后全部通过。首页离线流程测试已改用 `[data-act=local-room]`，联机 `create-room` 不再进入本地房间准备。
- 本机 Edge 手工冒烟：大厅创建房间、添加电脑、准备开始、机器人自动出题、房主出题/布置/结束回合、投降结算、两真人通过首页“加入房间”进入同一房间并开局；页面无 CSP 违规、无资源加载错误。
- 本机只有 Node.js 24，没有 Bun；`bun run server.js` 尚未实测。入口只依赖 Node 内置模块，但上线前应在服务器上跑一次健康检查和一局 2 人测试。

## 未完成 / 待决定

1. **GitHub**：公开仓库 <https://github.com/xcrv2000/mystery-duel> 已建立并推送。`.gitignore` 已排除 `visual/render-work/`、`visual/*.zip`、`data/`、测试截图；草稿提交约 779MB，生产运行时引用约 109MB。不要在未确认的情况下删除 `game/catalog.js` / `game/music-catalog.js` 引用的旧版本卡面，当前正式卡面分散在 deck-v01/02/04/05/06。
2. **服务器**：朋友仍需配置 Caddy、SSE 专用 `flush_interval -1` 路径、独立运行账号和 `/opt/mystery-duel/data` 写权限。所有细节在 DEPLOY.md。用 `handle` 保留前缀；不要给 root、论坛 `.env`、论坛数据库或后台凭据。
3. **发布验收缺口**：10 桌 / 40 席位并发压测尚未做；联机大厅到牌桌的自动化浏览器测试尚未补，目前是手工冒烟。
4. **设计稿中尚未实现的部分**：断线玩家没有独立的“响应耗尽后 30 秒重连计时器”语义（目前仍按响应 + 长考池推进）；玩家离开后不保证收到已结束对局的结果；房间/进行中对局只在内存，服务重启会丢；联机牌桌不下发逐步文字事件；淘汰者当前仍可能看到自己的手牌/现场，不是纯公开观察视图。如果这些成为上线阻塞项，需要另立实现任务。
5. **首页入口已调整**：`创建房间` 和 `加入房间` 都进入联机；本机单人流程独立为 `单人对战`，使用 `local-room` 动作，避免再被误当成在线建房。`game/room-views.js` 的单人准备页标题也同步改为「单人对战」。
6. **原原型**：`visual/wireframes` 的独立原型没有接入联机 API；共享房间说明文本已同步。不要为了原型破坏生产入口的相对路径。

## 协作注意

- 不要重新引入 `style="..."`、内联脚本、外部 CDN、外部字体；会直接被严格 CSP 拦截。
- 不要在生产入口重新打开 `api/review-state`、`api/face-marks` 或校准/批注页面。
- 令牌、房间状态、SSE 载荷不要写入日志或 URL；`recordGame` 只保存服务端日志，不包含令牌。
- 修改 `server/view.mjs` 后先跑 `test/online.test.mjs`，尤其检查隐藏牌字段和等待玩家的 `request.options`。
- 修改 `game/app.js` 的在线分支后，至少手工回归：单人本地房间、`?room=` 联机进入、行动提交、投降结果、返回首页重进房间。

## 建议加载的技能

- `diagnose`：排查 Caddy → SSE、重连、Bun/Node 运行时兼容问题时使用。
- `grill-me` 或 `grill-with-docs`：决定首页联机/单机入口重排、是否补论坛账号、断线计时与赛果补投规则时使用。
- `to-issues`：把上述“未完成”拆成独立 issue 时使用。
- `handoff`：再次交接给其他代理时使用。
