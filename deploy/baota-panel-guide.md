# 雨夜便利店 · 宝塔面板部署指南（Linux 面板）

> 适用：宝塔 Linux 面板 8.x / 9.x，服务器 2C2G 或更高，系统 CentOS / Ubuntu / Debian 均可。
> 本项目是 **单进程 Node.js 服务**（HTTP 静态站 + WebSocket 房间，同一个端口 `3000`），只需要 Node.js ≥ 20，唯一依赖 `ws`（部署包已自带 `node_modules`，**无需在服务器上 npm install**）。
> 房间状态保存在进程内存里，必须单实例运行，不要开多进程 / cluster / 多副本负载均衡。

---

## 0. 先准备两样东西

| 项目 | 说明 |
| --- | --- |
| 部署包 | `rainy-night-bt-panel.zip`（约 0.7 MB，已含 `public/` 静态资源和 `node_modules/ws`）。上传到服务器 `/www/wwwroot/` 解压即可得到 `/www/wwwroot/rainy-night/` |
| Node.js 22 | 宝塔面板左侧「软件商店」→ 搜索 **Node.js版本管理器** → 安装 → 版本管理里安装 **v22.x**（最低 v20，不要用 v18） |

> 用 **域名 + HTTPS** 访问时还需在宝塔安装 Nginx（面板默认自带）；**只用 `http://服务器IP:3000` 直连**则不需要 Nginx。

---

## 1. 上传并解压部署包

1. 宝塔面板左侧「文件」→ 进入 `/www/wwwroot/`。
2. 点「上传」，选择本机的 `rainy-night-bt-panel.zip`，上传完成后点该压缩包右侧「解压」。
3. 解压后目录应为 `/www/wwwroot/rainy-night/`，里面直接能看到 `server/`、`public/`、`shared/`、`package.json`、`node_modules/`。
   - 如果解压出来多套了一层（如 `/www/wwwroot/rainy-night/rainy-night/`），进入内层，把里面的文件全选剪切到外层。
   - 若没有看到 `node_modules/ws`，可在宝塔「终端」执行：
     `cd /www/wwwroot/rainy-night && /www/server/nodejs/v22.*/bin/npm install --omit=dev`（或用 Node 版本管理器自带的 npm）。

---

## 2. 用宝塔「Node 项目」启动（推荐方式）

左侧「网站」→ 顶部「Node 项目」→「添加 Node 项目」：

| 字段 | 填写 |
| --- | --- |
| 项目名称 | `rainy-night`（任意） |
| 项目目录 | `/www/wwwroot/rainy-night` |
| 项目端口 | `3000` |
| 运行用户 | `www`（如启动后报权限错可改 `root`） |
| Node 版本 | `v22.x`（≥ 20） |
| 启动选项 / 启动命令 | `node server/index.js`（或 `npm start`） |
| 环境变量（可选） | `NODE_ENV=production`、`PORT=3000`、`MAX_PLAYERS=120`（看带宽，见第 6 节）、`ADMIN_KEY=你自己的管理员口令` |
| 守护进程 / 开机自启 | 勾选 |

点击「提交」后，项目列表里状态应为 **运行中**。如果不放心可以点项目「设置」→ 日志查看输出，正常会看到：

```
  ☂ 雨夜便利店已营业
  → 本机访问   http://localhost:3000
  → 监听地址   0.0.0.0:3000  (Node v22.x)
  → 房间上限   120 人 / 单 IP 8 连接
  → 管理员入口 已启用（口令来自环境变量 ADMIN_KEY）
```

> 若没有在环境变量里设置 `ADMIN_KEY`，日志会显示默认口令 `rainy-admin`——**公网部署请务必设置自己的 `ADMIN_KEY`**，否则任何人都能在大厅填默认口令当管理员。

### 2.1 先验证本机端口

宝塔「终端」里执行：

```bash
curl -s http://127.0.0.1:3000/api/status
# 期望返回：{"ok":true,"name":"雨夜便利店","online":0,"lights":7,"maxPlayers":120,...}
```

有返回说明 Node 服务本身已跑起来，接下来只差「怎么从外网访问」。

---

## 3. 选择访问方式

### 方式 A：IP + 端口直连（最快，不用域名、不用备案）

1. 宝塔左侧「安全」→ 放行端口 `3000`（协议 TCP）。
2. 到你云厂商控制台（阿里云 / 腾讯云 / 华为云等）的**安全组 / 防火墙**，同样放行入方向 TCP `3000`。
3. 浏览器打开 `http://你的服务器公网IP:3000` 即可；WebSocket 直连同一端口，不需要改 Nginx。

> 缺点：没有 HTTPS（浏览器地址栏显示不安全）；关掉 3000 端口即不可访问。适合先跑通验收。

### 方式 B：域名 + Nginx 反向代理 + HTTPS（正式推荐）

1. 在「Node 项目」里点该项目 →「设置」→「域名管理」→ 添加你的域名（如 `game.example.com`）。
   - 需先把域名 A 记录解析到服务器公网 IP；国内服务器走 80/443 需要域名已备案。
2. 在域名管理里开启「SSL」→ 选 Let's Encrypt 免费证书申请（或上传已有证书），并开启强制 HTTPS。
3. **关键一步：给 `/ws` 加上 WebSocket 升级头**。
   宝塔自动生成的站点反代配置默认不一定带 WebSocket 支持，缺少它会出现「页面能打开，但一直显示连接中 / 重连，聊天和多人全失效」。

   打开宝塔「网站」→ 找到该域名对应站点 →「设置」→「配置文件」，在 `server { ... }`（监听 443 的那个）里、原有 `location /` 之前，粘贴 `deploy/baota-nginx-websocket.conf` 中的 `location ^~ /ws { ... }` 段（内容见下），保存。宝塔会自动重载 Nginx，也可手动点「重载配置」。

   ```nginx
   location ^~ /ws {
       proxy_pass http://127.0.0.1:3000;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_buffering off;
       proxy_request_buffering off;
       proxy_cache off;
       proxy_read_timeout 120s;
       proxy_send_timeout 120s;
       proxy_connect_timeout 5s;
   }
   ```

   - 如果配置文件里已经存在 `location /ws { ... }`，只需确认其中有 `proxy_http_version 1.1`、`Upgrade $http_upgrade`、`Connection "upgrade"` 三行即可，不必重复添加。
   - 如果站点同时有 80（跳转）和 443（正文）两个 `server` 块，只改 **443** 那个。
   - 宝塔「安全」和云服务器安全组放行 80、443 即可；`3000` 可以不对公网放行（Node 监听 `0.0.0.0` 也能被本机 Nginx 反代；想更严格可在环境变量加 `HOST=127.0.0.1`）。

---

## 4. 上线后验收清单

1. `http://127.0.0.1:3000/api/status` 返回 JSON 且 `ok:true`。
2. 浏览器打开公网地址：能看到雨夜街区加载（顶部显示在线人数、拾光数量）。
3. 打开**两个**浏览器标签页（或两台设备）加入：
   - 在线人数变为 2，能互相看到对方的角色移动；
   - 在聊天框发一句，另一个窗口能收到；
   - 走近便利店自动门能走进去、点门/按 E 能进出，室内外是同一个 3D 场景。
4. 若页面顶部一直提示「重连 / 连接中」→ 说明 WebSocket 没通，90% 是方式 B 的 `/ws` 配置没加或加错 `server` 块，见下一节。
5. （可选）管理员验收：入口卡片「管理员口令」填你在 `ADMIN_KEY` 里设置的口令 → 进入后打开聊天室，标题旁出现「🛡 管理员」徽章；输入 `/who` 能看到在线名单，输入 `/help` 能看到全部管理指令。

---

## 5. 常见问题排查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 502 Bad Gateway | Node 项目未启动、启动命令不对、端口不是 3000 | 看 Node 项目日志；终端 `curl 127.0.0.1:3000/api/status` 是否通 |
| 项目启动即退出 | Node 版本 < 20、目录多套一层找不到 `server/index.js` | 切到 Node 22；确认 `/www/wwwroot/rainy-night/server/index.js` 存在 |
| 页面能开但一直「连接中 / 重连」 | Nginx 反代没带 WebSocket 升级头 | 按方式 B 第 3 步加 `location ^~ /ws`，重载 Nginx |
| 静态资源 404 / 白屏 | 上传目录结构不对，`public/` 不在项目根 | 确认 `/www/wwwroot/rainy-night/public/index.html` 存在 |
| 提示「房间已满」 | 达到 `MAX_PLAYERS` | 增大环境变量 `MAX_PLAYERS`，同时评估带宽（见第 6 节） |
| 外网连不上但本机 curl 正常 | 端口/安全组没放行 | 宝塔「安全」+ 云厂商安全组同时放行（方式 A 放 3000；方式 B 放 80/443） |
| `EACCES` 权限错误 | 运行用户 `www` 对目录无读权限 | 宝塔终端执行 `chown -R www:www /www/wwwroot/rainy-night` |
| 大厅填管理员口令提示「口令不正确」 | 环境变量没生效，或填的是旧口令 | 在 Node 项目「设置」→「环境变量」确认 `ADMIN_KEY`，保存后**重启项目**；不设置时默认是 `rainy-admin` |
| 管理员被「挡在门外」 | `/ban` 按 IP 封禁，同一出口 IP 的新连接都会被挡 | 用管理员执行 `/unban 名字或IP` 解除；重启服务端也会清空封禁 |

---

## 6. 2C2G 能同时容纳多少人（按带宽选 MAX_PLAYERS）

实测（本机真实 WebSocket 压测）：CPU 和内存完全不是瓶颈（100 人在线单核约 13%，RSS 约 67 MB），**真正的瓶颈是出站带宽**——每人会收到全场所有玩家的 20Hz 快照，总出站带宽约 `0.0038 × N²` Mbps。

| 服务器公网带宽 | 建议 `MAX_PLAYERS` 上限 |
| --- | --- |
| 1 Mbps | 约 15 |
| 3 Mbps | 约 25 ~ 28 |
| 5 Mbps | 约 32 ~ 36 |
| 10 Mbps | 约 45 ~ 50 |
| 20 Mbps | 约 70 |
| 50 Mbps | 约 110 |
| ≥ 60 Mbps | 可用默认 120 |

- 在宝塔 Node 项目「设置」→「环境变量」里加 `MAX_PLAYERS=30`（按上表调整），保存并重启项目即可。
- 按流量计费要额外算成本：100 人在线约 38 Mbps ≈ 17 GB/小时；120 人约 24 GB/小时。

---

## 7. 备选启动方式（不用「Node 项目」时）

### 7.1 宝塔 PM2 管理器

软件商店安装「PM2管理器」→ 添加项目：启动文件选 `/www/wwwroot/rainy-night/server/index.js`，运行目录 `/www/wwwroot/rainy-night`，Node 版本 22，端口 3000；或在宝塔终端：

```bash
cd /www/wwwroot/rainy-night
/www/server/nodejs/v22.*/bin/npm i -g pm2   # 若已有 pm2 可跳过
pm2 start deploy/ecosystem.config.cjs       # 已配好 HOST=127.0.0.1、PORT=3000、MAX_PLAYERS=120、日志到 logs/
pm2 save && pm2 startup
```

使用 PM2 时同样需要 Nginx 反代（或放行 3000 直连）；若走 Nginx 反代，记得加 `/ws` 的 WebSocket 配置。

### 7.2 宝塔 Docker

软件商店安装 Docker → 在项目目录的 `deploy/` 下已有 `docker-compose.yml` 和 `Dockerfile`，把项目上传到服务器后执行 `docker compose -f deploy/docker-compose.yml up -d`（具体端口映射见 compose 文件），其余反代步骤同上。

---

## 8. 后续更新代码

1. 本机改完后重新打包，或在宝塔「文件」里只覆盖上传改动的 `server/`、`shared/`、`public/` 目录。
2. 在 Node 项目列表点「重启」（房间在内存里，重启后在线玩家会自动重连，当前房间状态清零）。
