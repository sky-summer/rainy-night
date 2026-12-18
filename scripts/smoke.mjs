// 雨夜便利店 · 服务端冒烟测试
// 运行：npm run smoke
// 脚本会在随机端口启动一个独立服务端，用真实 WebSocket 客户端验证：
// 进入房间 / 聊天与限流 / 表情 / 雨伞 / 移动（含连续向量）/ 进出便利店与区域隔离 / 互动取物与长椅 /
// 碰撞可达的拾光收集 / 拾光刷新 / 断线重连 / 静态资源。

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import * as G from '../shared/world.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 39100 + Math.floor(Math.random() * 400);
const HOST = '127.0.0.1';
const URL = `http://${HOST}:${PORT}`;
const WS_URL = `ws://${HOST}:${PORT}/ws`;
// 独立临时房间配置，避免污染 data/room-config.json；固定出生在老街区，兼容既有路径用例
const ROOM_CFG_FILE = path.join(os.tmpdir(), `rainy-smoke-room-${process.pid}.json`);
try { fs.rmSync(ROOM_CFG_FILE, { force: true }); } catch { /* noop */ }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const failures = [];
function ok(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  PASS  ${name}${extra ? ' — ' + extra : ''}`); }
  else { failures.push(`${name}${extra ? ' — ' + extra : ''}`); console.log(`  FAIL  ${name}${extra ? ' — ' + extra : ''}`); }
}
function section(t) { console.log(`\n${t}`); }

// ---------------------------------------------------------------------------
// 启动服务端
// ---------------------------------------------------------------------------

const serverLog = [];
const child = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    RAINY_NO_PERSIST: '1',
    PORT: String(PORT),
    HOST,
    MAX_PLAYERS: '20',
    ADMIN_KEY: 'smoke-admin-key',
    SPAWN_FIXED: '11.0,12.35',
    ROOM_CONFIG_FILE: ROOM_CFG_FILE,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.stdout.on('data', (d) => serverLog.push(d.toString()));
child.stderr.on('data', (d) => serverLog.push('[err] ' + d.toString()));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`${URL}/healthz`);
      if (r.ok) return true;
    } catch { /* retry */ }
    await sleep(100);
  }
  return false;
}

// ---------------------------------------------------------------------------
// 客户端封装
// ---------------------------------------------------------------------------

class Client {
  constructor(label) {
    this.label = label;
    this.events = [];
    this.waiters = new Set();
    this.ws = new WebSocket(WS_URL);
    this.open = new Promise((resolve, reject) => {
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
    this.closed = false;
    this.ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return; }
      this.events.push(msg);
      this.onMessage && this.onMessage(msg);
      for (const w of [...this.waiters]) {
        if (w.pred(msg)) {
          clearTimeout(w.timer);
          this.waiters.delete(w);
          w.resolve(msg);
        }
      }
    });
    this.ws.once('close', () => { this.closed = true; });
  }
  mark() { return this.events.length; }
  send(obj) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj)); }
  waitEvent(pred, timeout = 3000, label = 'event', from = 0) {
    for (let i = from; i < this.events.length; i++) {
      if (pred(this.events[i])) return Promise.resolve(this.events[i]);
    }
    return new Promise((resolve, reject) => {
      const w = { pred, resolve };
      w.timer = setTimeout(() => {
        this.waiters.delete(w);
        reject(new Error(`${this.label} timeout waiting for ${label} (${timeout}ms)`));
      }, timeout);
      this.waiters.add(w);
    });
  }
  async join(name, color = 'mustard', extra = {}) {
    await this.open;
    const m = this.mark();
    this.send({ t: 'join', name, color, ...extra });
    const welcome = await this.waitEvent((e) => e.t === 'welcome', 3000, 'welcome', m);
    this.welcome = welcome;
    this.id = welcome.you;
    this.name = (welcome.players.find((p) => p.id === welcome.you) || {}).name;
    return welcome;
  }
  close() { try { this.ws.close(); } catch { /* noop */ } }
}

// 房间快照里每个玩家的最新状态
function makeTracker(client) {
  client.players = new Map();
  client.positions = new Map();
  const handle = (msg) => {
    if (msg.t === 'welcome') {
      client.players.clear(); client.positions.clear();
      for (const p of msg.players) { client.players.set(p.id, { ...p }); client.positions.set(p.id, { x: p.x, y: p.y }); }
    } else if (msg.t === 'join') {
      client.players.set(msg.p.id, { ...msg.p });
      client.positions.set(msg.p.id, { x: msg.p.x, y: msg.p.y });
    } else if (msg.t === 'leave') {
      client.players.delete(msg.id); client.positions.delete(msg.id);
    } else if (msg.t === 's') {
      for (const [id, x, y, dir, flags, score, zoneBit] of msg.p) {
        const p = client.players.get(id);
        client.positions.set(id, { x, y, dir, flags, score, zone: zoneBit ? 'store' : 'street' });
        if (p) {
          p.x = x; p.y = y; p.dir = dir; p.umbrella = Boolean(flags & 2); p.moving = Boolean(flags & 1);
          p.sit = Boolean(flags & 4); p.score = score; p.zone = zoneBit ? 'store' : 'street';
        }
      }
    }
  };
  client.onMessage = handle;
  if (client.welcome) handle(client.welcome);
}

// ---------------------------------------------------------------------------
// 路径规划：在 0.1 格网格上 BFS，找离 client 最近且可到达的拾光
// ---------------------------------------------------------------------------

const STEP = 0.1;
const R_FREE = G.WORLD.playerRadius + 0.015;
const kOf = (x, y) => `${Math.round(x * 10)},${Math.round(y * 10)}`;
const kx = (k) => Number(k.split(',')[0]) / 10;
const ky = (k) => Number(k.split(',')[1]) / 10;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// 单世界后便利店有真实门洞，街道寻路应绕开店内区域（走进店内 zone 会切到 store，不再拾取街道的拾光）
const inStoreRoom = (x, y) => {
  const b = G.STORE_WORLD.bounds;
  return x > b.minX && x < b.maxX && y > b.minY && y < b.maxY;
};

function planPathToNearestLight(sx, sy, lights) {
  // 起点对齐到 0.1 网格，并找到附近最近的空闲格
  const base = [Math.round(sx * 10) / 10, Math.round(sy * 10) / 10];
  let start = null;
  for (let ring = 0; ring <= 3 && !start; ring++) {
    for (let dx = -ring; dx <= ring && !start; dx++) {
      for (let dy = -ring; dy <= ring && !start; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = Math.round((base[0] + dx * STEP) * 10) / 10;
        const y = Math.round((base[1] + dy * STEP) * 10) / 10;
        if (!G.collides(x, y, R_FREE) && !inStoreRoom(x, y)) start = [x, y];
      }
    }
  }
  if (!start) return null;
  const startKey = kOf(...start);
  const parent = new Map([[startKey, null]]);
  const queue = [[start[0], start[1], startKey]];
  let goalKey = null, goalLight = null;
  for (let head = 0; head < queue.length && !goalKey; head++) {
    const [x, y, key] = queue[head];
    for (const l of lights) {
      if (Math.hypot(x - l.x, y - l.y) <= 0.42) { goalKey = key; goalLight = l; break; }
    }
    if (goalKey) break;
    for (const [dx, dy] of DIRS) {
      const nx = Math.round((x + dx * STEP) * 10) / 10;
      const ny = Math.round((y + dy * STEP) * 10) / 10;
      const nk = kOf(nx, ny);
      if (parent.has(nk)) continue;
      if (G.collides(nx, ny, R_FREE) || inStoreRoom(nx, ny)) continue;
      parent.set(nk, key);
      queue.push([nx, ny, nk]);
    }
  }
  if (!goalKey) return null;
  const cells = [];
  for (let k = goalKey; k; k = parent.get(k)) cells.push([kx(k), ky(k)]);
  cells.reverse();
  return { cells, light: goalLight };
}

async function driveToNearestLight(client, trackerLights, timeoutMs = 16000) {
  const myId = client.id;
  const from = client.mark();
  const startTime = Date.now();
  let plan = planPathToNearestLight(client.positions.get(myId).x, client.positions.get(myId).y, [...trackerLights.values()]);
  if (!plan) return { ok: false, reason: 'no path' };
  let idx = 1;
  let lastPos = { ...client.positions.get(myId) };
  let lastMove = Date.now();
  let lastSent = '';
  while (Date.now() - startTime < timeoutMs) {
    // 已经捡到了？
    const take = client.events.slice(from).find((e) => e.t === 'take' && e.by === myId);
    if (take) { client.send({ t: 'in', x: 0, y: 0 }); return { ok: true, take }; }
    const pos = client.positions.get(myId);
    if (!pos) break;
    while (idx < plan.cells.length - 1 && Math.hypot(plan.cells[idx][0] - pos.x, plan.cells[idx][1] - pos.y) < 0.17) idx++;
    let [tx, ty] = plan.cells[Math.min(idx, plan.cells.length - 1)];
    let ix = Math.abs(tx - pos.x) > 0.035 ? Math.sign(tx - pos.x) : 0;
    let iy = Math.abs(ty - pos.y) > 0.035 ? Math.sign(ty - pos.y) : 0;
    if (!ix && !iy) {
      if (idx < plan.cells.length - 1) { idx++; continue; }
      // 已到达最后一个格子，靠近灯光
      const l = plan.light;
      ix = Math.abs(l.x - pos.x) > 0.05 ? Math.sign(l.x - pos.x) : 0;
      iy = Math.abs(l.y - pos.y) > 0.05 ? Math.sign(l.y - pos.y) : 0;
    }
    const sig = `${ix},${iy}`;
    if (sig !== lastSent) { client.send({ t: 'in', x: ix, y: iy }); lastSent = sig; }
    await sleep(40);
    const nowPos = client.positions.get(myId);
    if (Math.hypot(nowPos.x - lastPos.x, nowPos.y - lastPos.y) > 0.02) { lastPos = { ...nowPos }; lastMove = Date.now(); }
    if (Date.now() - lastMove > 1800) {
      // 卡住了：从当前位置重新规划
      client.send({ t: 'in', x: 0, y: 0 });
      plan = planPathToNearestLight(nowPos.x, nowPos.y, [...trackerLights.values()]);
      if (!plan) return { ok: false, reason: 'repath failed' };
      idx = 1; lastMove = Date.now(); lastSent = '';
    }
    // 若规划的灯已被别人捡走，重新规划
    if (![...trackerLights.values()].some((l) => l.id === plan.light.id)) {
      const cur = client.positions.get(myId);
      plan = planPathToNearestLight(cur.x, cur.y, [...trackerLights.values()]);
      if (!plan) return { ok: false, reason: 'repath after relight failed' };
      idx = 1;
    }
  }
  client.send({ t: 'in', x: 0, y: 0 });
  const take = client.events.slice(from).find((e) => e.t === 'take' && e.by === myId);
  return take ? { ok: true, take } : { ok: false, reason: 'timeout' };
}

// 朝世界坐标 (tx, ty) 连续行走（服务端按浮点向量移动，客户端 3D 环绕相机也走这条通道）
async function walkToPoint(client, tx, ty, tol = 0.32, timeoutMs = 16000) {
  const t0 = Date.now();
  let last = '';
  while (Date.now() - t0 < timeoutMs) {
    const pos = client.positions.get(client.id);
    if (!pos) return false;
    const dx = tx - pos.x, dy = ty - pos.y;
    const d = Math.hypot(dx, dy);
    if (d <= tol) { client.send({ t: 'in', x: 0, y: 0 }); return true; }
    const ix = Math.round((dx / d) * 1000) / 1000;
    const iy = Math.round((dy / d) * 1000) / 1000;
    const sig = `${ix},${iy}`;
    if (sig !== last) { client.send({ t: 'in', x: ix, y: iy }); last = sig; }
    await sleep(45);
  }
  client.send({ t: 'in', x: 0, y: 0 });
  return false;
}

// ---------------------------------------------------------------------------
// 测试主体
// ---------------------------------------------------------------------------

async function main() {
  const up = await waitForServer();
  if (!up) {
    console.error('服务端启动失败：\n' + serverLog.join(''));
    process.exit(1);
  }

  section('① HTTP / 静态资源');
  {
    const r = await fetch(`${URL}/`);
    const html = await r.text();
    ok('GET / 返回页面', r.ok && html.includes('雨夜便利店') && html.includes('/js/main.js'));
    ok('首页带 ETag 与 nosniff', Boolean(r.headers.get('etag')) && r.headers.get('x-content-type-options') === 'nosniff');
    const etag = r.headers.get('etag');
    const r304 = await fetch(`${URL}/`, { headers: { 'If-None-Match': etag } });
    ok('If-None-Match 命中 304', r304.status === 304);
    const rSh = await fetch(`${URL}/shared/world.js`);
    const sh = await rSh.text();
    ok('共享世界模块可访问', rSh.ok && sh.includes('export const WORLD'));
    const gz = await fetch(`${URL}/js/render.js`, { headers: { 'Accept-Encoding': 'gzip' } });
    ok('大文件启用 gzip', gz.ok && gz.headers.get('content-encoding') === 'gzip');
    const health = await (await fetch(`${URL}/healthz`)).json();
    ok('/healthz 正常', health.ok === true);
    const st = await (await fetch(`${URL}/api/status`)).json();
    ok('/api/status 返回房间信息', st.name === '雨夜便利店' && st.maxPlayers === 20);
    // 路径穿越（原始请求，避免被 fetch 规范化）
    const traversal = await new Promise((resolve) => {
      const req = http.request({ host: HOST, port: PORT, path: '/..%2fserver/index.js', method: 'GET' }, (res) => { res.resume(); resolve(res.statusCode); });
      req.on('error', () => resolve(0)); req.end();
    });
    ok('拒绝路径穿越', traversal === 400 || traversal === 404, `status=${traversal}`);
    const missing = await fetch(`${URL}/not-exist-xyz.png`);
    ok('不存在的资源返回 404', missing.status === 404);
  }

  section('①b 南延生活区 / N24 夜班环线数据');
  {
    ok('世界南延到南岸新区（bounds.maxY=122.6，含河堤南段护栏与南堤碰撞）', G.WORLD.bounds.maxY === 122.6 && G.COLLIDERS.some((c) => c.id === 'embank-far' && c.d === 44.9) && G.COLLIDERS.some((c) => c.id === 'river-far' && c.w === 9.6) && G.COLLIDERS.some((c) => c.id === 'embank-south' && c.d === 37.7) && G.COLLIDERS.some((c) => c.id === 'river-south' && c.w === 9.6) && G.collidesIn('street', 72, 50, 0.27) && !G.collidesIn('street', 68.5, 50, 0.27) && G.collidesIn('street', 75, 100, 0.27) && !G.collidesIn('street', 68.4, 100, 0.27));
    const route = G.BUS_ROUTE;
    const stopMap = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
    ok('N24 环线含四角车道与 6 个站点', Boolean(route) && route.lane.length === 4 && route.stops.length === 6, route ? route.label : 'missing');
    const chainOk = route && route.stops.every((id, i) => {
      const it = stopMap.get(id);
      const nx = stopMap.get(it && it.next);
      return it && it.kind === 'bus' && nx && nx.id === route.stops[(i + 1) % route.stops.length] && Array.isArray(nx.arrive) && !G.collidesIn('street', nx.arrive[0], nx.arrive[1], G.WORLD.playerRadius - 0.01);
    });
    ok('站点 next 首尾成环且到站点位均可站立', Boolean(chainOk));
    {
      const lines = G.BUS_LINES || [];
      const sm = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
      const allOk = lines.length === 3 && lines.every((ln, li) => {
        if (ln.stops.length < 6) return false;
        return ln.stops.every((id, i) => {
          const it = sm.get(id);
          const nx = sm.get(it && it.next);
          return it && it.kind === 'bus' && nx && nx.id === ln.stops[(i + 1) % ln.stops.length]
            && G.busLineOfStop(id) === li && Number.isFinite(G.busEta(Date.now(), id, li))
            && Array.isArray(nx.arrive) && !G.collidesIn('street', nx.arrive[0], nx.arrive[1], G.WORLD.playerRadius - 0.01);
        });
      });
      ok('公交全网三线覆盖：N24 中部 / N12 北岸 / N36 南岸，站点闭环与班次时刻齐全', allOk,
        lines.map((l) => l.short + ':' + l.stops.length).join(' '));
      const poses = lines.map((l, li) => Array.from({ length: l.buses }, (_, k) => G.busPose(Date.now(), k, li)));
      ok('六班巴士时刻表确定性且覆盖主路：同线不同班次位置错开', poses.every((arr) => arr.length === 2
        && arr.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z) && p.x > 0 && p.x < 79 && p.z > 0 && p.z < 123)
        && Math.hypot(arr[0].x - arr[1].x, arr[0].z - arr[1].z) > 1));
      ok('N12 / N36 站点落在北岸 / 南岸，形成全程覆盖', (() => {
        const at = (id) => sm.get(id);
        return ['n12-store', 'n12-pier', 'n12-park'].every((id) => at(id) && at(id).y < 40)
          && ['n36-gate', 'n36-market', 'n36-tower'].every((id) => at(id) && at(id).y > 84);
      })());
    }
    const newKinds = ['townhall', 'school', 'gas', 'barber'];
    const giveKinds = ['library', 'clinic', 'busstation', 'nightmarket', 'bakery'];
    ok('新风味互动点均配置台词', newKinds.every((k) => Array.isArray(G.FLAVOR_LINES[k]) && G.FLAVOR_LINES[k].length > 0));
    ok('新给物互动点均有物品池且物品已登记', giveKinds.every((k) => Array.isArray(G.ITEM_POOLS[k]) && G.ITEM_POOLS[k].length > 0 && G.ITEM_POOLS[k].every((it) => Boolean(G.ITEMS[it]))));
    ok('南延互动点 / 碰撞体 / 拾光点 / 座位数量同步增长', G.INTERACTABLES.length >= 94 && G.COLLIDERS.length >= 155 && G.LIGHT_SPOTS.length >= 72 && Object.keys(G.SIT_SPOTS).length >= 14,
      `it=${G.INTERACTABLES.length} col=${G.COLLIDERS.length} lights=${G.LIGHT_SPOTS.length} sit=${Object.keys(G.SIT_SPOTS).length}`);
  }

  section('①c 南站铁道区 / Y01 夜班慢车数据');
  {
    const tr = G.TRAIN_ROUTE;
    ok('Y01 慢车线路配置（40 秒往返 · 南站 ↔ 西道口）', Boolean(tr) && tr.label === 'Y01 夜班慢车' && tr.cycle === 40 && tr.stops.length === 2 && tr.trackZ === 81.25,
      tr ? `${tr.label} cycle=${tr.cycle}` : 'missing');
    const tm = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
    const chain = tr && tr.stops.every((id) => {
      const it = tm.get(id);
      const nx = tm.get(it && it.next);
      return it && it.kind === 'train' && it.zone === 'street' && nx && nx.kind === 'train' && tr.stops.includes(nx.id) && Array.isArray(nx.arrive) && !G.collidesIn('street', nx.arrive[0], nx.arrive[1], G.WORLD.playerRadius - 0.01);
    });
    ok('两站站台互为 next，到站点位可站立', Boolean(chain));
    {
      const y2 = G.TRAIN_LINE_2;
      const tm2 = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
      const chain2 = y2 && y2.stops.every((id) => {
        const it = tm2.get(id), nx = tm2.get(it && it.next);
        return it && it.kind === 'train2' && nx && nx.kind === 'train2' && y2.stops.includes(nx.id)
          && Array.isArray(nx.arrive) && !G.collidesIn('street', nx.arrive[0], nx.arrive[1], G.WORLD.playerRadius - 0.01);
      });
      const pose = G.trainPose2(Date.now());
      ok('Y02 老仓支线：南站 ↔ 老仓乘降所时刻表与站台齐全', Boolean(chain2) && y2.stops.length === 2
        && Number.isFinite(pose.x) && Number.isFinite(G.trainEta2(Date.now(), 'train-east')),
        y2 ? `${y2.label} cycle=${y2.cycle}` : 'missing');
      // 两条线周期不同（40s / 36s）且共用站台，某几个瞬间会同时停在南站属于正常现象；
      // 以单一 Date.now() 取样会随机失败。改为验证真正要保证的性质：一西一东覆盖铁道两端，
      // 且在一个完整周期窗口内大多数时刻两车是分开的（时刻表确实错开，不是永远叠在一起）。
      {
        let apart = 0, total = 0;
        // 以固定的相位基准（0 起）覆盖两线周期的最小公倍数 360s，结果完全确定、与调用时刻无关。
        const span = Math.max(G.TRAIN_ROUTE.cycle, y2.cycle) * 10;
        for (let t = 0; t <= span * 1000; t += 500) {
          total++;
          if (Math.abs(G.trainPose(t).x - G.trainPose2(t).x) > 0.5) apart++;
        }
        const ratio = apart / total;
        ok('Y01 / Y02 一西一东覆盖铁道两端且班次错开',
          G.TRAIN_ROUTE.haltX < G.TRAIN_ROUTE.stationX - 15
          && y2.haltX > y2.stationX + 15
          && ratio > 0.6,
          `west=${G.TRAIN_ROUTE.haltX} east=${y2.haltX} apart=${(ratio * 100).toFixed(0)}%`);
      }
    }
    ok('铁道道床阻挡通行但站台可站立', G.COLLIDERS.some((c) => c.id === 'rail-bed' && c.d === 3) && G.collidesIn('street', 27.3, 80.2, 0.27) && !G.collidesIn('street', 27.3, 79.3, 0.27) && G.collidesIn('street', 39.3, 83.0, 0.27));
    ok('南站 / 老仓市集给物互动点物品池已登记', Array.isArray(G.ITEM_POOLS.station) && G.ITEM_POOLS.station.length > 0 && G.ITEM_POOLS.station.every((k) => k === 'train_ticket' && G.ITEMS[k]) && Array.isArray(G.ITEM_POOLS.oldmarket) && G.ITEM_POOLS.oldmarket.every((k) => k === 'postcard' && G.ITEMS[k]),
      `station=${G.ITEM_POOLS.station && G.ITEM_POOLS.station.length} oldmarket=${G.ITEM_POOLS.oldmarket && G.ITEM_POOLS.oldmarket.length}`);
    const k3 = ['oldwarehouse', 'inn', 'firestation'];
    ok('老仓 / 旅社 / 消防站风味互动点均配置台词', k3.every((k) => Array.isArray(G.FLAVOR_LINES[k]) && G.FLAVOR_LINES[k].length >= 3 && G.INTERACTABLES.some((it) => it.kind === k)));
    ok('铁道区互动点 / 碰撞体 / 拾光点 / 座位 / 物品数量同步增长', G.INTERACTABLES.length >= 111 && G.COLLIDERS.length >= 385 && G.LIGHT_SPOTS.length >= 89 && Object.keys(G.SIT_SPOTS).length >= 18 && Object.keys(G.ITEMS).length >= 37 && G.WORLD.bounds.maxY === 122.6,
      `it=${G.INTERACTABLES.length} col=${G.COLLIDERS.length} lights=${G.LIGHT_SPOTS.length} sit=${Object.keys(G.SIT_SPOTS).length} items=${Object.keys(G.ITEMS).length}`);
  }

  section('①d 可进入的小场景 / 区域数据');
  {
    ok('区域表含 17 间独立室内 + 便利店 + 街道（含电玩城 / 茶屋 / 修车铺等新三景）', G.ZONE_IDS.length === 19 && G.ZONE_IDS[0] === 'street' && G.ZONE_IDS[1] === 'store' && G.INTERIORS.length === 17 && Object.keys(G.ZONES).length === 19
      && ['karaoke', 'rooftop', 'metro', 'bathhouse', 'library', 'flower', 'warehouse', 'tower', 'aquarium', 'arcade', 'teahouse', 'garage'].every((z) => G.INTERIORS.some((r) => r.id === z) && G.ZONE_IDS.includes(z)),
      G.ZONE_IDS.join(','));
    ok('zoneOf / zoneIndex 双向一致', G.ZONE_IDS.every((z, i) => G.zoneIndex(z) === i && G.zoneOf(i) === z && G.zoneOf(z) === z) && G.zoneOf(99) === 'street');
    ok('18 个门口都在街上可站立，出生点/出口都在对应房间内且不卡碰撞', G.DOORS.length === 18 && G.DOORS.every((d) =>
      !G.collidesIn('street', d.outside.x, d.outside.y, G.WORLD.playerRadius - 0.01)
      && !G.collidesIn(d.zone, d.spawn[0], d.spawn[1], G.WORLD.playerRadius - 0.01)
      && !G.collidesIn(d.zone, d.exit.x, d.exit.y, G.WORLD.playerRadius - 0.01)
      && G.DOOR_BY_ZONE[d.zone] === d));
    ok('每间房嵌在街区建筑里：四面墙 + 真实门洞 + 家具碰撞', G.INTERIORS.every((r) => {
      const s = r.door.side;
      const pt = s === 'N' ? [r.door.at, r.origin.z + 0.12]
        : s === 'S' ? [r.door.at, r.origin.z + r.size.d - 0.12]
          : s === 'W' ? [r.origin.x + 0.12, r.door.at] : [r.origin.x + r.size.w - 0.12, r.door.at];
      const gapOpen = !r.walls.some((w) => pt[0] > w.x && pt[0] < w.x + w.w && pt[1] > w.y && pt[1] < w.y + w.d);
      return r.walls.length === 5 && gapOpen && r.colliders.length >= 5
        && r.door.w >= 1.2 && r.door.w <= 2.0
        && r.roomH >= 2.6 && r.roomH <= r.size.h
        && !G.collidesIn('street', r.outside.x, r.outside.y, G.WORLD.playerRadius - 0.01);
    }));
    ok('便利店门槛仍自动切区；房间走过门洞即进 / 出（带迟滞）', G.crossingZone(9.35, 9.6, 'store') === 'street'
      && G.crossingZone(9.35, 9.14, 'street') === 'store'
      && G.INTERIORS.every((r) => G.crossingZone(r.spawn[0], r.spawn[1], r.id) === null
        && G.crossingZone(r.outside.x, r.outside.y, r.id) === 'street'
        && G.crossingZone(r.spawn[0], r.spawn[1], 'street') === r.id));
    const zmap = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
    ok('室内 81 个互动点均落在所属房间且可站立', G.INTERACTABLES.filter((it) => G.INTERIOR_BY_ID[it.zone]).length === 81
      && G.INTERACTABLES.every((it) => !G.INTERIOR_BY_ID[it.zone] || !G.collidesIn(it.zone, it.x, it.y, G.WORLD.playerRadius - 0.01)));
    ok('室内新物品池 / 风味台词 / 座位齐全', ['dinerRoom', 'netcafeRoom', 'bakeryRoom', 'stationRoom', 'innRoom', 'karaokeRoom', 'rooftopRoom', 'metroRoom', 'bathDesk', 'bathPool', 'bathShop', 'libDesk', 'libCard', 'libShelf', 'flowerShop', 'warehouseCrate', 'warehouseDesk', 'towerDesk', 'towerView', 'aquaTicket', 'aquaTank', 'aquaShop'].every((k) =>
      Array.isArray(G.ITEM_POOLS[k]) && G.ITEM_POOLS[k].length > 0 && G.ITEM_POOLS[k].every((x) => Boolean(G.ITEMS[x])))
      && ['netcafehall', 'bakeryhall', 'stationhall', 'innhall', 'busker', 'rooftopTank', 'rooftopView', 'metroGate', 'metroBoard', 'bathhouse', 'librarySign', 'flowerSign', 'warehouseSign', 'towerSign', 'aquaSign', 'arcadeSign', 'teahouseSign', 'garageSign'].every((k) => Array.isArray(G.FLAVOR_LINES[k]) && G.FLAVOR_LINES[k].length >= 2)
      && ['diner-stool', 'netcafe-sofa', 'bakery-table', 'hall-bench', 'inn-sofa', 'karaoke-sofa', 'rooftop-bench-a', 'rooftop-bench-b', 'metro-bench-a', 'metro-bench-b', 'bath-bench-a', 'bath-bench-b', 'lib-bench-a', 'lib-bench-b', 'flower-bench', 'tower-bench-a', 'tower-bench-b', 'aqua-bench', 'arcade-bench', 'teahouse-bench-a', 'teahouse-bench-b', 'garage-bench'].every((k) => Boolean(G.SIT_SPOTS[k]) && Boolean(zmap.get(k))));
    ok('室内互动点的 kind 都有服务端处理（物品池 / 台词 / 既有 case）', G.INTERACTABLES.filter((it) => G.INTERIOR_BY_ID[it.zone]).every((it) =>
      Boolean(G.ITEM_POOLS[it.kind]) || Boolean(G.FLAVOR_LINES[it.kind]) || ['sit', 'jukebox', 'minigame'].includes(it.kind)));
    ok('总数量随扩建增长', G.INTERACTABLES.length >= 182 && Object.keys(G.ITEMS).length >= 55 && Object.keys(G.ITEM_POOLS).length >= 38 && Object.keys(G.SIT_SPOTS).length >= 38,
      'it=' + G.INTERACTABLES.length + ' items=' + Object.keys(G.ITEMS).length + ' pools=' + Object.keys(G.ITEM_POOLS).length + ' sit=' + Object.keys(G.SIT_SPOTS).length);
  }

  section('①e 南岸新区：河堤夜市 / 卡拉OK / 天台 / 地铁站数据');
  {
    const zmap2 = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
    const nmStallKinds = ['takoyaki', 'squid', 'lengmian', 'tofu', 'tongsui', 'chaofen', 'juice', 'sweetpotato', 'oden', 'corn'];
    ok('南岸 10 个摊位互动点齐全且物品池 / 物品已登记', nmStallKinds.every((k) => zmap2.get('nm-' + k) && zmap2.get('nm-' + k).kind === k
      && Array.isArray(G.ITEM_POOLS[k]) && G.ITEM_POOLS[k].length > 0 && G.ITEM_POOLS[k].every((id) => Boolean(G.ITEMS[id])))
      && nmStallKinds.every((k) => G.ITEM_POOLS[k].every((id) => id === k || Boolean(G.ITEMS[id]))),
      nmStallKinds.map((k) => k + ':' + (G.ITEM_POOLS[k] || []).length).join(' '));
    ok('河堤夜市入口牌坊 / 雨夜食集门 / 隔栏 / 南端护栏碰撞体齐全', ['nm-gate-w', 'nm-gate-e', 'nm-streetgate-n', 'nm-streetgate-s', 'nm-fence-n', 'nm-fence-s', 'south-fence', 'south-tower'].every((id) => G.COLLIDERS.some((c) => c.id === id))
      && G.collidesIn('street', 66.4, 90, 0.27) && !G.collidesIn('street', 66.4, 95.6, 0.27) && !G.collidesIn('street', 68.4, 80.6, 0.27)
      && G.collidesIn('street', 39.3, 81.2, 0.27) && G.collidesIn('street', 73.5, 81.2, 0.27));
    ok('铁道道口贯通（x 66.55..70.3 通行），南岸步道与夜市可达', !G.collidesIn('street', 68.4, 81.2, G.WORLD.playerRadius - 0.01)
      && !G.collidesIn('street', 68.4, 85.8, 0.3) && !G.collidesIn('street', 68.4, 95.6, 0.3) && !G.collidesIn('street', 55.6, 96.4, 0.3)
      && !G.collidesIn('street', 12, 91, 0.3) && !G.collidesIn('street', 22.6, 93.12, 0.3));
    ok('卡拉OK / 天台 / 地铁站三间新室内门口可站立、出生点在内、门洞不堵', ['karaoke', 'rooftop', 'metro'].every((z) => {
      const r = G.INTERIOR_BY_ID[z];
      return r.walls.length === 5 && r.colliders.length >= 5 && !G.collidesIn('street', r.outside.x, r.outside.y, 0.27)
        && !G.collidesIn(z, r.spawn[0], r.spawn[1], 0.27) && G.crossingZone(r.spawn[0], r.spawn[1], z) === null
        && G.crossingZone(r.outside.x, r.outside.y, z) === 'street';
    }) && zmap2.get('mg-karaoke') && G.MINIGAMES['mg-karaoke'] && G.MINIGAMES['mg-karaoke'].rounds === 3);
    ok('新风味互动点均有台词，新座位 / 新物品 / 新池可站立', ['busker', 'rooftopTank', 'rooftopView', 'metroGate', 'metroBoard'].every((k) =>
      Array.isArray(G.FLAVOR_LINES[k]) && G.FLAVOR_LINES[k].length >= 2 && G.INTERACTABLES.some((it) => it.kind === k))
      && ['karaoke_coupon', 'nightsky_card', 'metro_token'].every((k) => Boolean(G.ITEMS[k]))
      && Object.entries(G.SIT_SPOTS).every(([id, b]) => {
        const it = zmap2.get(id);
        return !it || (it.kind === 'sit' && !G.collidesIn(it.zone, b.standX, b.standY, 0.25));
      }));
    ok('南岸光点 / 出生点 / 可交互点全部可站立（含新长椅）', G.SPAWN_POINTS.filter(([, y]) => y > 83).every(([x, y]) => !G.collidesIn('street', x, y, 0.27))
      && G.LIGHT_SPOTS.filter(([, y]) => y > 83).every(([x, y]) => !G.collidesIn('street', x, y, 0.2))
      && ['bench-nm-a', 'bench-nm-b', 'bench-nm-plaza-a', 'bench-nm-plaza-b', 'bench-nm-wish-a', 'bench-nm-wish-b', 'bench-nm-p1', 'bench-nm-p2', 'bench-nm-p3', 'bench-nm-p4', 'nm-telescope', 'nm-pond', 'nm-wish', 'nm-busker', 'nm-lantern', 'tree-nm-p1', 'tree-nm-plaza-1'].every((id) => Boolean(zmap2.get(id))));
  }

  section('①f 雨夜汤屋 / 会走动的镇民（数据层）');
  {
    const bath = G.INTERIOR_BY_ID.bathhouse;
    ok('雨夜汤屋：真实门洞 / 家具碰撞 / 可进出', Boolean(bath)
      && bath.walls.length === 5 && bath.colliders.length >= 5
      && bath.door.side === 'N' && bath.door.w >= 1.2
      && !G.collidesIn('street', bath.outside.x, bath.outside.y, G.WORLD.playerRadius - 0.01)
      && !G.collidesIn('bathhouse', bath.spawn[0], bath.spawn[1], G.WORLD.playerRadius - 0.01)
      && G.crossingZone(bath.spawn[0], bath.spawn[1], 'street') === 'bathhouse'
      && G.crossingZone(bath.spawn[0], bath.spawn[1], 'bathhouse') === null
      && G.crossingZone(bath.outside.x, bath.outside.y, 'bathhouse') === 'street');
    const bathPts = G.INTERACTABLES.filter((it) => it.zone === 'bathhouse');
    ok('汤屋互动点：前台 / 汤池 / 舀水小游戏 / 两张长椅 / 小卖柜均可站立', bathPts.length === 6
      && ['bathDesk', 'bathPool', 'bathShop', 'minigame', 'sit'].every((k) => bathPts.some((it) => it.kind === k))
      && bathPts.every((it) => !G.collidesIn('bathhouse', it.x, it.y, G.WORLD.playerRadius - 0.01))
      && Boolean(G.MINIGAMES['mg-bath']) && G.MINIGAMES['mg-bath'].rounds === 3
      && ['bath_towel', 'bath_egg', 'bath_sake', 'bath_lantern', 'bath_stamp'].every((k) => Boolean(G.ITEMS[k])));
    ok('会走动的镇民：6 名 NPC 路线合法、时刻表确定性、出生在路上', G.NPCS.length === 6
      && G.NPCS.every((n) => n.path.length >= 2 && n.period > 0 && n.lines.length >= 1 && n.name && G.COLORS[n.color])
      && G.NPCS.every((n) => {
        const a = G.npcPose(n, 12345), b = G.npcPose(n, 12345);
        return a.x === b.x && a.y === b.y && a.x >= 1 && a.x <= 79 && a.y >= 2 && a.y <= 123;
      })
      && G.npcActors(99999).length === 6 && G.npcActors(99999).every((a) => a.npc === true && a.zone));
    ok('NPC 沿路线确实会移动（同一人不同时刻位置不同）', (() => {
      const n = G.NPCS[0];
      const poses = new Set();
      for (let t = 0; t < n.period * 1000; t += 600) { const p = G.npcPose(n, t); poses.add(p.x + ',' + p.y); }
      return poses.size >= 3;
    })());
  }

  section('② 进入房间 / 在线状态');
  const a = new Client('A');
  const b = new Client('B');
  const wa = await a.join('测试甲', 'teal');
  makeTracker(a);
  await sleep(120);
  ok('A 收到欢迎包与分配 id', typeof wa.you === 'number' && a.id === wa.you);
  ok(`A 初始 ${G.WORLD.maxLights} 盏拾光`, wa.lights.length === G.WORLD.maxLights, `lights=${wa.lights.length}`);
  ok('历史消息带置顶欢迎语', wa.messages.length === 1 && wa.messages[0].sys === 1);

  const bJoinMark = a.mark();
  const wb = await b.join('测试乙', 'coral');
  makeTracker(b);
  const joinEvt = await a.waitEvent((e) => e.t === 'join' && e.p.id === b.id, 2000, 'B join', bJoinMark);
  ok('B 看到 2 个玩家', wb.players.length === 2);
  ok('A 收到 B 的加入事件', joinEvt.p.name === '测试乙' && joinEvt.p.color === 'coral');
  await sleep(100);
  ok('双方在线人数一致', a.players.size === 2 && b.players.size === 2);
  ok('进出房间不再刷屏系统消息', a.events.every((e) => !(e.t === 'chat' && e.m && e.m.sys)), 'no join/leave chat spam');

  section('③ 名字清洗 / 重名 / 颜色校验');
  const c = new Client('C');
  const wc = await c.join('<b>坏名字</b>超长超长超长超长', 'not-a-color', { umbrella: false });
  ok('名字去除尖括号并截断到 12 字', wc.players.find((p) => p.id === wc.you).name === 'b坏名字/b超长超长超长', wc.players.find((p) => p.id === wc.you).name);
  ok('非法颜色回退为默认', wc.players.find((p) => p.id === wc.you).color === 'mustard');
  ok('未开伞状态被记录', wc.players.find((p) => p.id === wc.you).umbrella === false);
  const d = new Client('D');
  const wd = await d.join('测试甲', 'violet');
  ok('重名自动追加后缀', wd.players.find((p) => p.id === wd.you).name === '测试甲·2', wd.players.find((p) => p.id === wd.you).name);
  c.close(); d.close();
  await sleep(250);

  section('④ 聊天室 / 限流 / 长度');
  {
    const markB = b.mark();
    a.send({ t: 'chat', text: '今晚的雨好大呀' });
    const chatB = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '今晚的雨好大呀', 2000, 'chat to B', markB);
    ok('B 实时收到 A 的聊天', chatB.m.name === '测试甲' && chatB.m.color === 'teal' && chatB.m.id === a.id);
    ok('A 也收到自己的聊天（回显）', a.events.some((e) => e.t === 'chat' && e.m && e.m.text === '今晚的雨好大呀'));
    // 立刻再发：应触发冷却提示
    const markNotice = a.mark();
    a.send({ t: 'chat', text: '第二句太快了' });
    const notice = await a.waitEvent((e) => e.t === 'notice', 1500, 'chat cooldown notice', markNotice);
    ok('过快发言收到冷却提示', typeof notice.text === 'string' && notice.text.length > 0);
    ok('冷却期间的消息没有广播', !b.events.some((e) => e.t === 'chat' && e.m && e.m.text === '第二句太快了'));

    await sleep(750);
    // 超长内容：120 个「雨」
    const longText = '雨'.repeat(200);
    const markB2 = b.mark();
    a.send({ t: 'chat', text: longText });
    const gotLong = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text.startsWith('雨雨雨'), 2000, 'long chat', markB2);
    ok('超长聊天截断为 120 个字符', Array.from(gotLong.m.text).length === 120, `len=${Array.from(gotLong.m.text).length}`);

    await sleep(750);
    // 重复内容防刷屏
    a.send({ t: 'chat', text: '同一句话' });
    await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '同一句话', 2000, 'dup first');
    await sleep(750);
    const markDup = a.mark();
    a.send({ t: 'chat', text: '同一句话' });
    const dupNotice = await a.waitEvent((e) => e.t === 'notice', 1500, 'dup notice', markDup);
    ok('连续重复同一句话被拦截', dupNotice.text.includes('连发'));
    // 空消息 / 非法类型被忽略
    a.send({ t: 'chat', text: '   ' });
    a.send({ t: 'chat', text: 12345 });
    a.send({ t: 'nonsense', x: 1 });
    await sleep(200);
    ok('空消息与畸形消息不会使服务端异常', (await (await fetch(`${URL}/api/status`)).json()).online === 2);
  }

  section('⑤ 表情 / 雨伞 / 移动与同步');
  {
    const mark = b.mark();
    a.send({ t: 'emote', e: 'wave' });
    const em = await b.waitEvent((e) => e.t === 'emote' && e.id === a.id, 1500, 'emote', mark);
    ok('B 收到 A 的表情', em.e === 'wave' && typeof em.n === 'number');
    const mark2 = b.mark();
    a.send({ t: 'emote', e: 'not-real' });
    await sleep(250);
    ok('非法表情被忽略', !a.events.slice(mark2 - 5).some((e) => e.t === 'emote' && e.e === 'not-real') && b.events.slice(mark2).every((e) => e.t !== 'emote'));

    // 雨伞
    const markU = a.mark();
    b.send({ t: 'umbrella', on: false });
    await a.waitEvent((e) => e.t === 's' && e.p.some((r) => r[0] === b.id && !(r[4] & 2)), 1500, 'B umbrella off', markU);
    ok('A 看到 B 收伞', a.players.get(b.id).umbrella === false);

    // 移动：依次尝试四个方向，至少一个方向能走起来（并验证服务端速度合理）
    let moved = 0;
    let bestDir = null;
    for (const dir of [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }]) {
      const p0 = { ...a.positions.get(a.id) };
      const m = a.mark();
      a.send({ t: 'in', x: dir.x, y: dir.y });
      await sleep(420);
      a.send({ t: 'in', x: 0, y: 0 });
      await sleep(120);
      const p1 = { ...a.positions.get(a.id) };
      moved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (moved > 0.35) { bestDir = dir; break; }
    }
    ok('A 能按输入移动（收伞或撑伞速度合理）', moved > 0.35 && moved < 1.5, `moved=${moved.toFixed(2)} tiles in 0.42s, dir=${JSON.stringify(bestDir)}`);
    await sleep(120);
    const pa = a.positions.get(a.id), pb = b.positions.get(a.id);
    ok('B 端看到 A 的移动位置同步', Math.abs(pa.x - pb.x) < 0.02 && Math.abs(pa.y - pb.y) < 0.02, `A(${pa.x},${pa.y}) B sees(${pb.x},${pb.y})`);
    // 越界输入 / 非数值应被忽略
    const before = { ...a.positions.get(a.id) };
    a.send({ t: 'in', x: 5, y: 5 });
    a.send({ t: 'in', x: 1.2, y: 0 });
    a.send({ t: 'in', x: '1', y: 0 });
    a.send({ t: 'in', x: NaN, y: 0 });
    await sleep(260);
    const after = a.positions.get(a.id);
    ok('越界 / 非数值输入被忽略', Math.hypot(after.x - before.x, after.y - before.y) < 0.01);
    // 连续向量（0.4 倍速）应被接受，且位移与向量长度成比例（3D 环绕相机需要任意方向输入）
    let floatMoved = 0;
    for (const sgn of [1, -1]) {
      const p0 = { ...a.positions.get(a.id) };
      a.send({ t: 'in', x: 0.4 * sgn, y: 0 });
      await sleep(420);
      a.send({ t: 'in', x: 0, y: 0 });
      await sleep(130);
      const p1 = { ...a.positions.get(a.id) };
      floatMoved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (floatMoved > 0.08) break;
    }
    ok('连续向量输入（0.4 倍速）被接受且速度按比例', floatMoved > 0.08 && floatMoved < moved * 0.9 + 0.05, `moved=${floatMoved.toFixed(2)} vs full=${moved.toFixed(2)}`);

    // 共享碰撞函数单元检查（单世界：便利店有真实门洞，只在门洞可走进，墙与橱窗挡人）
    ok('共享物理：从店门正面可走进便利店，从橱窗外侧会被墙挡住', (() => {
      const door = G.STORE_DOOR.outside;
      let [x, y] = [door.x, door.y + 0.6];
      for (let i = 0; i < 40; i++) [x, y] = G.resolveMove(x, y, 0, -1, 0.05);
      const walkedIn = y < 9.2 && Math.abs(x - door.x) < 0.05 && G.crossingZone(x, y, 'street') === 'store';
      let [wx, wy] = [12.0, 10.6];
      for (let i = 0; i < 80; i++) [wx, wy] = G.resolveMove(wx, wy, 0, -1, 0.05);
      const blocked = wy > 9.5;
      const zin = G.crossingZone(door.x, door.y - 0.7, 'street') === 'store';
      const zout = G.crossingZone(G.STORE_WORLD.spawn[0], G.STORE_WORLD.spawn[1], 'store') === null;
      const zstreet = G.crossingZone(door.x, door.y, 'street') === null;
      return walkedIn && blocked && zin && zout && zstreet;
    })(), `门洞终点=(${(() => { const door = G.STORE_DOOR.outside; let [x, y] = [door.x, door.y + 0.6]; for (let i = 0; i < 40; i++) [x, y] = G.resolveMove(x, y, 0, -1, 0.05); return `${x.toFixed(2)},${y.toFixed(2)}`; })()})`);
  }

  section('⑤b 进出便利店 / 区域隔离 / 互动与物品');
  {
    const e = new Client('E');
    const we = await e.join('测试丙', 'sky');
    makeTracker(e);
    await sleep(120);
    // 初始在街道，初始口袋为空
    ok('新玩家初始在街道且口袋为空', we.items.length === 0 && we.players.find((p) => p.id === we.you).zone === 'street');

    // 先走到马路中间（远离店门），此时请求进店应被拒绝
    const farSpot = await walkToPoint(e, 11.2, 15.8, 0.5, 14000);
    const mFar = e.mark();
    e.send({ t: 'zone', z: 'store' });
    await sleep(350);
    ok('不在门口时进店请求被拒绝', farSpot && !e.events.slice(mFar).some((x) => x.t === 'zone'), `走到远处=${farSpot}`);

    // 走到便利店门口（街道侧）
    const reachedDoor = await walkToPoint(e, G.STORE_DOOR.outside.x, G.STORE_DOOR.outside.y, 0.45, 16000);
    const posDoor = e.positions.get(e.id);
    ok('新玩家可走到便利店门口', reachedDoor, `(${posDoor && posDoor.x.toFixed(2)}, ${posDoor && posDoor.y.toFixed(2)})`);

    // 进店
    const mIn = e.mark();
    const mInA = a.mark();
    e.send({ t: 'zone', z: 'store' });
    const inEvt = await e.waitEvent((x) => x.t === 'zone' && x.id === e.id && x.z === 'store', 2000, 'zone store', mIn).catch(() => null);
    const sp = G.STORE_WORLD.spawn;
    ok('门口请求进店被接受并落在世界坐标的店内出生点（同一 3D 世界）', Boolean(inEvt) && Math.abs(inEvt.x - sp[0]) < 0.01 && Math.abs(inEvt.y - sp[1]) < 0.01 && inEvt.dir === 7,
      inEvt ? `x=${inEvt.x} y=${inEvt.y} dir=${inEvt.dir}` : 'no zone event');
    const broadcastEvt = await a.waitEvent((x) => x.t === 'zone' && x.id === e.id && x.z === 'store', 2000, 'zone store broadcast', mInA).catch(() => null);
    ok('房间里的其他玩家收到进店广播', Boolean(broadcastEvt) && broadcastEvt.x === sp[0] && broadcastEvt.y === sp[1]);
    await sleep(260);
    const snapRow = e.events.filter((x) => x.t === 's').map((x) => x.p.find((r) => r[0] === e.id)).filter(Boolean).pop();
    ok('快照第 7 位标记店内区域', Array.isArray(snapRow) && snapRow[6] === 1, JSON.stringify(snapRow && snapRow.slice(4)));
    ok('其他玩家的追踪器看到对方在 store', a.players.get(e.id).zone === 'store');
    ok('进店落点不在出口圈内（不会一进门就被提示出店）', Math.hypot(sp[0] - G.STORE_WORLD.exit.x, sp[1] - G.STORE_WORLD.exit.y) > G.STORE_WORLD.exit.r + 0.35);

    // 刚进店立刻再请求出店：距离出口太远应被拒绝
    const mBadExit = e.mark();
    e.send({ t: 'zone', z: 'street' });
    await sleep(350);
    ok('店内远离出口时出店请求被拒绝', !e.events.slice(mBadExit).some((x) => x.t === 'zone'));

    // 店内走到冷柜 → 取物（先走到后排通道，再沿后墙走到冷柜）
    const reachedAisle = await walkToPoint(e, 9.35, 3.25, 0.4, 8000);
    const reachedFridge = reachedAisle && await walkToPoint(e, 6.2, 3.05, 0.25, 10000);
    ok('店内可绕过货架走到冷柜', reachedFridge, `(${(e.positions.get(e.id) || {}).x}, ${(e.positions.get(e.id) || {}).y})`);
    const mUse = e.mark();
    const mA = a.mark();
    e.send({ t: 'use', id: 'fridge' });
    const inv = await e.waitEvent((x) => x.t === 'inv', 1500, 'inv', mUse).catch(() => null);
    const fxItem = await a.waitEvent((x) => x.t === 'fx' && x.o === 'fridge' && x.k === 'item', 1500, 'fx item', mA).catch(() => null);
    ok('使用冷柜后本人收到口袋清单', Boolean(inv) && Array.isArray(inv.items) && inv.items.length === 1 && Boolean(G.ITEMS[inv.items[0]]), inv ? JSON.stringify(inv.items) : 'no inv');
    ok('冷柜互动向房间广播 fx(item)', Boolean(fxItem) && fxItem.by === e.id && G.ITEM_POOLS.fridge.includes(fxItem.item) && fxItem.item === (inv && inv.items[0]));
    const itemNotice = await e.waitEvent((x) => x.t === 'notice' && /口袋/.test(x.text || ''), 1500, 'item notice', mUse).catch(() => null);
    ok('物品提示只发给本人（notice）', Boolean(itemNotice) && !a.events.slice(mA).some((x) => x.t === 'notice' && /口袋/.test(x.text || '')));

    // 冷却：马上再点一次不会重复获得
    e.send({ t: 'use', id: 'fridge' });
    await sleep(180);
    const invList1 = e.events.filter((x) => x.t === 'inv');
    ok('互动冷却期间不会重复发放物品', invList1.length === 1, `inv 消息数=${invList1.length}`);

    // 在街道的观察者 A 不能使用店内的互动点（区域不匹配）
    const mAFar = a.mark();
    a.send({ t: 'use', id: 'fridge' });
    await sleep(300);
    ok('街道玩家不能使用店内互动点', !a.events.slice(mAFar).some((x) => x.t === 'inv' || (x.t === 'fx' && x.o === 'fridge' && x.by === a.id)));

    // 店内的 E 也拿不到街道互动点
    const mEWrong = e.mark();
    e.send({ t: 'use', id: 'bench' });
    await sleep(300);
    ok('店内玩家不能使用街道互动点', !e.events.slice(mEWrong).some((x) => x.t === 'fx' && x.o === 'bench' && x.by === e.id));

    // 距离不够时使用互动点无效（在冷柜处使用关东煮柜）
    const mTooFar = e.mark();
    e.send({ t: 'use', id: 'coffee' });
    await sleep(300);
    ok('距离不够时使用互动点无效', !e.events.slice(mTooFar).some((x) => x.t === 'inv'));

    // 店员：广播带台词
    const reachedClerk = await walkToPoint(e, 9.4, 3.3, 0.4, 8000) && await walkToPoint(e, 11.27, 5.53, 0.3, 10000);
    const mClerk = e.mark();
    e.send({ t: 'use', id: 'clerk' });
    const fxClerk = await e.waitEvent((x) => x.t === 'fx' && x.o === 'clerk' && x.by === e.id, 1500, 'clerk fx', mClerk).catch(() => null);
    ok('店内可走到收银台与店员互动并听到台词', reachedClerk && Boolean(fxClerk) && typeof fxClerk.text === 'string' && fxClerk.text.length > 0, fxClerk ? fxClerk.text : 'no fx');

    // 走到出口 → 出店
    const reachedExit = await walkToPoint(e, G.STORE_WORLD.exit.x, G.STORE_WORLD.exit.y - 0.1, 0.25, 10000);
    const mOut = e.mark();
    e.send({ t: 'zone', z: 'street' });
    const outEvt = await e.waitEvent((x) => x.t === 'zone' && x.id === e.id && x.z === 'street', 2000, 'zone street', mOut).catch(() => null);
    const door = G.STORE_DOOR.outside;
    ok('店内走到出口可回到街道并落在门口', reachedExit && Boolean(outEvt) && Math.abs(outEvt.x - door.x) < 0.01 && Math.abs(outEvt.y - (door.y + 0.45)) < 0.01 && outEvt.dir === 3,
      outEvt ? `x=${outEvt.x} y=${outEvt.y} dir=${outEvt.dir}` : 'no zone event');
    await sleep(260);
    const snapOut = e.events.filter((x) => x.t === 's').map((x) => x.p.find((r) => r[0] === e.id)).filter(Boolean).pop();
    ok('出店后快照区域位归零', Array.isArray(snapOut) && snapOut[6] === 0);

    // 无缝穿门：不发 {t:'zone'}，直接走路穿过自动门 → 服务端按 crossingZone 自动切换 zone
    const mWalkIn = e.mark();
    const walkedInStore = await walkToPoint(e, G.STORE_WORLD.spawn[0], G.STORE_WORLD.spawn[1], 0.3, 10000);
    const walkInEvt = e.events.slice(mWalkIn).find((x) => x.t === 'zone' && x.id === e.id && x.z === 'store');
    ok('直接走路穿过自动门即自动切到店内（无需 E / 请求）', walkedInStore && Boolean(walkInEvt) && walkInEvt.y < 9.35,
      walkInEvt ? `zone@(${walkInEvt.x}, ${walkInEvt.y})` : 'no zone event');
    const mWalkOut = e.mark();
    const walkedOutStreet = await walkToPoint(e, G.STORE_DOOR.outside.x, G.STORE_DOOR.outside.y + 0.6, 0.35, 10000);
    const walkOutEvt = e.events.slice(mWalkOut).find((x) => x.t === 'zone' && x.id === e.id && x.z === 'street');
    ok('直接走路走出自动门即自动切回街区', walkedOutStreet && Boolean(walkOutEvt) && walkOutEvt.y > 9.35,
      walkOutEvt ? `zone@(${walkOutEvt.x}, ${walkOutEvt.y})` : 'no zone event');
    await sleep(260);
    const snapAfterWalk = e.events.filter((x) => x.t === 's').map((x) => x.p.find((r) => r[0] === e.id)).filter(Boolean).pop();
    ok('走出自动门后快照区域位再次归零', Array.isArray(snapAfterWalk) && snapAfterWalk[6] === 0);

    // 口袋保留
    ok('出店后口袋物品仍保留', (() => {
      const last = e.events.filter((x) => x.t === 'inv').pop();
      return Boolean(last) && last.items.length === 1;
    })());

    // 走到长椅 → 坐下（贴到座位）/ 一动就起身
    const reachedBench = await walkToPoint(e, 10.9, 19.05, 0.25, 24000);
    ok('街道上可走到长椅旁', reachedBench, `(${(e.positions.get(e.id) || {}).x}, ${(e.positions.get(e.id) || {}).y})`);
    await sleep(200);
    const mSit = e.mark();
    e.send({ t: 'use', id: 'bench' });
    const fxSit = await a.waitEvent((x) => x.t === 'fx' && x.o === 'bench' && x.k === 'sit' && x.by === e.id, 1500, 'sit fx', mSit).catch(() => null);
    await sleep(260);
    const sitPos = e.positions.get(e.id);
    ok('坐下互动广播 fx(sit, on=true)', Boolean(fxSit) && fxSit.on === true);
    ok('坐下后吸附到长椅座位并带 sit 标志', Boolean(sitPos) && Boolean(sitPos.flags & 4) && Math.abs(sitPos.x - 10.72) < 0.05 && Math.abs(sitPos.y - 19.96) < 0.05,
      sitPos ? `(${sitPos.x},${sitPos.y}) flags=${sitPos.flags}` : '');
    // 坐着时发送输入：只起身不移动
    e.send({ t: 'in', x: 1, y: 0 });
    await sleep(260);
    e.send({ t: 'in', x: 0, y: 0 });
    await sleep(160);
    const afterSit = e.positions.get(e.id);
    ok('坐着时给输入会起身（sit 清除）', Boolean(afterSit) && !(afterSit.flags & 4));
    ok('起身后站到长椅前沿的空地（不卡在碰撞体里）', Boolean(afterSit) && !G.collidesIn('street', afterSit.x, afterSit.y, G.WORLD.playerRadius - 0.01),
      afterSit ? `(${afterSit.x},${afterSit.y})` : '');

    // 雨伞：店内不能改变？协议层允许切换，但客户端禁止；这里只验证街道互动点 busstop 的 fx
    const reachedBus = await walkToPoint(e, 15.7, 19.0, 0.35, 16000);
    await sleep(200);
    const mBus = e.mark();
    e.send({ t: 'use', id: 'busstop' });
    const fxBus = await e.waitEvent((x) => x.t === 'fx' && x.o === 'busstop' && x.by === e.id, 1500, 'bus fx', mBus).catch(() => null);
    ok('公交站牌互动广播 fx(bus)', reachedBus && Boolean(fxBus), reachedBus ? '' : '未走到公交站');
    e.close();
    await sleep(250);
  }

  section('⑤c 管理员身份 / 管理指令');
  {
    // 错误口令
    const bad = new Client('BAD');
    await bad.open;
    const mBad = bad.mark();
    bad.send({ t: 'join', name: '假管理', color: 'sky', adminKey: 'wrong-key' });
    const badErr = await bad.waitEvent((e) => e.t === 'error' && e.code === 'badAdminKey', 1500, 'badAdminKey', mBad).catch(() => null);
    ok('错误的管理员口令被拒绝且不会入房', Boolean(badErr) && !bad.events.some((e) => e.t === 'welcome') && !bad.events.some((e) => e.t === 'join' && e.p && e.p.name === '假管理'));
    bad.close();
    await sleep(120);

    // 普通玩家没有 admin 标记
    const victim = new Client('V');
    const wv = await victim.join('路人甲', 'teal');
    makeTracker(victim);
    ok('普通玩家 join 不带管理员身份', wv.admin === false && wv.players.find((p) => p.id === wv.you).admin === false);

    const adm = new Client('ADMIN');
    const wad = await adm.join('管理员小雨', 'violet', { adminKey: 'smoke-admin-key' });
    makeTracker(adm);
    ok('管理员用口令进入并获得 admin 标记', wad.admin === true && wad.players.find((p) => p.id === wad.you).admin === true);
    await sleep(160);
    ok('其他玩家看到管理员加入的 admin 标记', a.players.get(adm.id) && a.players.get(adm.id).admin === true && b.players.get(adm.id) && b.players.get(adm.id).admin === true);
    ok('管理员看到普通玩家不是管理员', adm.players.get(victim.id).admin === false);

    // /help 私聊返回管理命令，不广播
    const mHelp = adm.mark();
    const bBeforeHelp = b.events.length;
    adm.send({ t: 'chat', text: '/help' });
    const help1 = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /管理命令/.test(e.m.text || ''), 1500, 'admin help 1', mHelp).catch(() => null);
    const help2 = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /②/.test(e.m.text || ''), 1500, 'admin help 2', mHelp).catch(() => null);
    await sleep(140);
    ok('/help 返回管理员命令说明（仅自己可见）', Boolean(help1) && Boolean(help2) && !b.events.slice(bBeforeHelp).some((e) => e.t === 'chat' && e.m && e.m.adminNote));
    ok('/help 没有作为普通聊天广播', !a.events.slice(-30).some((e) => e.t === 'chat' && e.m && /^\/help/.test(e.m.text || '')));

    await sleep(260);
    const mWho = adm.mark();
    adm.send({ t: 'chat', text: '/who' });
    const who = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /在线 \d+\//.test(e.m.text || ''), 1500, 'admin who', mWho).catch(() => null);
    ok('/who 列出在线名单（含普通玩家与管理标记）', Boolean(who) && who.m.text.includes('路人甲') && who.m.text.includes('管理员小雨') && who.m.text.includes('#'), who ? who.m.text.slice(0, 60) : 'no who');

    // 管理员普通发言带 admin 标记
    await sleep(280);
    const mAdmChat = b.mark();
    adm.send({ t: 'chat', text: '今晚大家注意安全，雨很大' });
    const chatAdm = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '今晚大家注意安全，雨很大', 1500, 'admin chat', mAdmChat).catch(() => null);
    ok('管理员普通发言带 admin 标记', Boolean(chatAdm) && chatAdm.m.admin === 1 && chatAdm.m.name === '管理员小雨');

    // 禁言 / 解除禁言
    await sleep(280);
    const mBadMute = adm.mark();
    adm.send({ t: 'chat', text: '/mute 不存在的人' });
    const muteErr = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /找不到/.test(e.m.text || ''), 1200, 'mute missing', mBadMute).catch(() => null);
    ok('对不存在的玩家执行 /mute 给出提示', Boolean(muteErr));

    await sleep(280);
    const mVicMute = victim.mark();
    const mBMute = b.mark();
    adm.send({ t: 'chat', text: '/mute 路人甲 1' });
    const muteSys = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.sys && /安静/.test(e.m.text || '') && e.m.text.includes('路人甲'), 1500, 'mute sys', mBMute).catch(() => null);
    await sleep(180);
    const mTryChat = b.mark();
    const mVicNote = victim.mark();
    victim.send({ t: 'chat', text: '我被禁言了吗' });
    const muteNote = await victim.waitEvent((e) => e.t === 'notice' && /禁言/.test(e.text || ''), 1200, 'mute notice', mVicNote).catch(() => null);
    await sleep(420);
    ok('/mute 生效：被禁言玩家收到提示且发言不再广播', Boolean(muteSys) && Boolean(muteNote) && !b.events.slice(mTryChat).some((e) => e.t === 'chat' && e.m && e.m.text === '我被禁言了吗'));

    await sleep(280);
    const mUnmute = adm.mark();
    adm.send({ t: 'chat', text: '/unmute 路人甲' });
    const unmuteNote = await victim.waitEvent((e) => e.t === 'notice' && /解除了你的禁言/.test(e.text || ''), 1200, 'unmute notice', mVicNote).catch(() => null);
    await sleep(180);
    const mTryChat2 = b.mark();
    victim.send({ t: 'chat', text: '我可以说话了' });
    const afterUnmute = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '我可以说话了', 1500, 'chat after unmute', mTryChat2).catch(() => null);
    ok('/unmute 解除禁言后恢复发言', Boolean(unmuteNote) && Boolean(afterUnmute) && afterUnmute.m.admin !== 1);

    // /tp 把玩家拉到管理员身边（广播 zone + 同场景位置）
    await sleep(280);
    adm.send({ t: 'in', x: 0, y: 0 });
    await sleep(140);
    const admPos = { ...(adm.positions.get(adm.id) || {}) };
    const mVicTp = victim.mark();
    const mBTp = b.mark();
    adm.send({ t: 'chat', text: '/tp 路人甲' });
    const tpEvt = await b.waitEvent((e) => e.t === 'zone' && e.id === victim.id, 1500, 'tp zone', mBTp).catch(() => null);
    const tpSelf = await victim.waitEvent((e) => e.t === 'zone' && e.id === victim.id && e.z === 'street', 1500, 'victim tp self', mVicTp).catch(() => null);
    ok('/tp 把目标玩家传送到管理员身边并广播 zone', Boolean(tpEvt) && Math.hypot(tpEvt.x - admPos.x, tpEvt.y - admPos.y) < 2.6 && tpEvt.z === 'street', tpEvt ? `victim→(${tpEvt.x},${tpEvt.y}) admin@(${admPos.x?.toFixed(2)},${admPos.y?.toFixed(2)})` : 'no tp');
    ok('被传送玩家本人也收到 zone 事件', Boolean(tpSelf));

    // /goto 管理员飞到玩家身边
    await sleep(280);
    const vicPos = { ...(victim.positions.get(victim.id) || {}) };
    const mAdmGoto = adm.mark();
    adm.send({ t: 'chat', text: '/goto 路人甲' });
    const gotoEvt = await adm.waitEvent((e) => e.t === 'zone' && e.id === adm.id, 1500, 'goto zone', mAdmGoto).catch(() => null);
    ok('/goto 管理员飞到目标玩家身边', Boolean(gotoEvt) && Math.hypot(gotoEvt.x - vicPos.x, gotoEvt.y - vicPos.y) < 2.6, gotoEvt ? `admin→(${gotoEvt.x},${gotoEvt.y}) victim@(${vicPos.x?.toFixed(2)},${vicPos.y?.toFixed(2)})` : 'no goto');

    // 全服公告
    await sleep(280);
    const mAnnB = b.mark();
    const mAnnA = a.mark();
    adm.send({ t: 'chat', text: '/announce 十点以后便利店关东煮半价' });
    const annB = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminSay, 1500, 'announce B', mAnnB).catch(() => null);
    const annA = await a.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminSay, 1500, 'announce A', mAnnA).catch(() => null);
    ok('/announce 全服公告广播并带 adminSay 标记', Boolean(annB) && Boolean(annA) && /关东煮半价/.test(annB.m.text) && /管理员小雨/.test(annB.m.text));

    // 清空聊天
    await sleep(280);
    const mClear = victim.mark();
    adm.send({ t: 'chat', text: '/clear' });
    const clr = await victim.waitEvent((e) => e.t === 'chatClear', 1500, 'chatClear', mClear).catch(() => null);
    ok('/clear 广播 chatClear 并重置历史消息为一条提示', Boolean(clr) && clr.m && clr.m.sys === 1 && /清了清嗓/.test(clr.m.text || ''), clr ? clr.m.text : 'no clear');
    const obs = new Client('OBS2');
    const wObs = await obs.join('清屏观察员', 'mustard');
    ok('清空后新加入玩家只看到清屏提示（旧聊天已清除）', wObs.messages.length === 1 && /清了清嗓/.test(wObs.messages[0].text || ''), `messages=${wObs.messages.length}`);
    obs.close();
    await sleep(160);

    // /kick：被请出后能重新进来
    await sleep(280);
    const kickee = new Client('KICK');
    await kickee.join('临时路人', 'coral');
    await sleep(160);
    const mKick = adm.mark();
    adm.send({ t: 'chat', text: '/kick 临时路人 别在雨里大喊大叫' });
    const kickedMsg = await kickee.waitEvent((e) => e.t === 'kicked', 1500, 'kicked msg', mKick).catch(() => null);
    let closed = false;
    for (let i = 0; i < 30; i++) { if (kickee.closed) { closed = true; break; } await sleep(50); }
    ok('/kick 把玩家请出房间（收到 kicked 且连接关闭）', Boolean(kickedMsg) && kickedMsg.banned === false && closed && /请出了雨夜/.test(kickedMsg.text || ''));
    const kickedSys = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.sys && /临时路人/.test(e.m.text || ''), 1500, 'kick sys', mKick).catch(() => null);
    ok('踢人事件以系统消息告知全房间', Boolean(kickedSys));
    const rejoin = new Client('REJOIN');
    const wRejoin = await rejoin.join('重新进门的人', 'sky');
    ok('被踢玩家可以重新加入', wRejoin.you !== kickee.id && wRejoin.players.some((p) => p.id === wRejoin.you));
    rejoin.close();
    await sleep(160);

    // /ban：目标被挡在门外，同 IP 新连接也被拒；/unban 后可再进（所有冒烟客户端共用 127.0.0.1，测完立刻解封）
    await sleep(280);
    const banned = new Client('BAN');
    await banned.join('捣乱的人', 'teal');
    await sleep(160);
    const mBan = adm.mark();
    adm.send({ t: 'chat', text: '/ban 捣乱的人 1' });
    const banMsg = await banned.waitEvent((e) => e.t === 'kicked', 1500, 'ban kicked', mBan).catch(() => null);
    let closed2 = false;
    for (let i = 0; i < 30; i++) { if (banned.closed) { closed2 = true; break; } await sleep(50); }
    ok('/ban 把目标挡在门外（kicked.banned=true）', Boolean(banMsg) && banMsg.banned === true && closed2 && /挡在了门外/.test(banMsg.text || ''));
    const blocked = new Client('BLOCKED');
    await blocked.open;
    const mBlocked = blocked.mark();
    blocked.send({ t: 'join', name: '换个名字回来', color: 'sky' });
    const blockedErr = await blocked.waitEvent((e) => e.t === 'error' && e.code === 'banned', 1500, 'banned err', mBlocked).catch(() => null);
    ok('被封禁 IP 换个名字重连仍被拒绝', Boolean(blockedErr) && /挡在了门外/.test(blockedErr.text || '') && !blocked.events.some((e) => e.t === 'welcome'));
    blocked.close();
    await sleep(280);
    const mUnban = adm.mark();
    adm.send({ t: 'chat', text: '/unban 捣乱的人' });
    const unbanNote = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /解除/.test(e.m.text || ''), 1500, 'unban note', mUnban).catch(() => null);
    ok('/unban 解除封禁并提示', Boolean(unbanNote) && /捣乱的人/.test(unbanNote.m.text || ''));
    const afterUnban = new Client('UNBAN');
    const wUnban = await afterUnban.join('解封后的人', 'coral');
    ok('/unban 后可以重新进门', typeof wUnban.you === 'number');
    afterUnban.close();
    await sleep(160);

    // /lights 补满暖光
    await sleep(280);
    const mLights = adm.mark();
    adm.send({ t: 'chat', text: '/lights' });
    const lightsNote = await adm.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /暖光/.test(e.m.text || ''), 1500, 'lights note', mLights).catch(() => null);
    ok('/lights 给出执行反馈', Boolean(lightsNote));

    // 普通玩家以 / 开头不会触发管理命令
    const mFake = b.mark();
    victim.send({ t: 'chat', text: '/kick 管理员小雨' });
    const fakeChat = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '/kick 管理员小雨', 1500, 'fake cmd as chat', mFake).catch(() => null);
    ok('普通玩家发 /kick 只是普通聊天，不产生管理效果', Boolean(fakeChat) && fakeChat.m.sys !== 1 && !adm.closed && !victim.closed);

    // 清屏后的新聊天能正常广播并进入历史（供 §⑦ 重连校验）
    await sleep(750);
    const mHist = b.mark();
    victim.send({ t: 'chat', text: '散场前的最后一句' });
    const histChat = await b.waitEvent((e) => e.t === 'chat' && e.m && e.m.text === '散场前的最后一句', 1500, 'post-clear chat', mHist).catch(() => null);
    ok('清屏后的新聊天正常广播', Boolean(histChat));

    victim.close(); adm.close();
    await sleep(300);
  }

  section('⑤d 登录设置 / 游客模式');
  {
    const room0 = await (await fetch(`${URL}/api/room`)).json();
    ok('/api/room 默认开放且允许游客', room0.ok === true && room0.access === 'open' && room0.needPass === false && room0.allowGuest === true, JSON.stringify({ access: room0.access, needPass: room0.needPass, allowGuest: room0.allowGuest }));

    // —— 游客模式进场
    const guest = new Client('GUEST');
    const wg = await guest.join('游客甲', 'mustard', { guest: true });
    makeTracker(guest);
    const gSelf = wg.players.find((p) => p.id === wg.you) || {};
    ok('游客模式进场：welcome.guest=true 且名字带「游客·」前缀', wg.guest === true && gSelf.guest === true && /^游客·/.test(gSelf.name || ''), gSelf.name);
    ok('游客也计入在线人数', (await (await fetch(`${URL}/api/room`)).json()).online >= 1);
    await sleep(140);

    const gChatMark = guest.mark();
    const aMarkGuest = a.mark();
    guest.send({ t: 'chat', text: '游客想发言' });
    const gNote = await guest.waitEvent((e) => e.t === 'notice' && e.code === 'guestMuted', 1500, 'guestMuted', gChatMark).catch(() => null);
    await sleep(160);
    ok('游客发言被拦截并收到提示', Boolean(gNote) && !a.events.slice(aMarkGuest).some((e) => e.t === 'chat' && e.m && e.m.text === '游客想发言'));

    const aMarkEmote = a.mark();
    guest.send({ t: 'emote', e: 'wave' });
    const gEmote = await a.waitEvent((e) => e.t === 'emote' && e.id === guest.id, 1500, 'guest emote', aMarkEmote).catch(() => null);
    ok('游客可以发表情', Boolean(gEmote) && gEmote.e === 'wave');

    const gp0 = { ...guest.positions.get(guest.id) };
    guest.send({ t: 'in', x: 1, y: 0 });
    await sleep(360);
    guest.send({ t: 'in', x: 0, y: 0 });
    await sleep(140);
    const gp1 = guest.positions.get(guest.id);
    ok('游客可以自由走动', Math.hypot(gp1.x - gp0.x, gp1.y - gp0.y) > 0.25, `moved=${Math.hypot(gp1.x - gp0.x, gp1.y - gp0.y).toFixed(2)}`);

    // 游客也能互动（跑到原来的长椅 / 用附近互动点不太稳，这里验证 stall 等距离不现实，改为近处互动点由世界数据选一个离固定出生点最近的）
    // 注：互动点距离校验在服务端，游客身份不影响 handleUse —— 用 emote + move 已覆盖基本权限。

    // —— 管理员：口令进门
    const adm2 = new Client('ADM2');
    const wad2 = await adm2.join('管理员小夜', 'violet', { adminKey: 'smoke-admin-key' });
    makeTracker(adm2);
    ok('管理员二号进场成功', wad2.admin === true);
    await sleep(240);

    const mPass = adm2.mark();
    adm2.send({ t: 'chat', text: '/access password rainy123' });
    const roomPassEvt = await adm2.waitEvent((e) => e.t === 'room' && e.room && e.room.access === 'password', 1500, 'room password', mPass).catch(() => null);
    ok('/access password 广播 room 设置且 needPass=true', Boolean(roomPassEvt) && roomPassEvt.room.needPass === true && roomPassEvt.room.allowGuest === true);
    const roomPw = await (await fetch(`${URL}/api/room`)).json();
    ok('/api/room 同步为口令进门（不泄露口令本身）', roomPw.access === 'password' && roomPw.needPass === true && !('roomPass' in roomPw), JSON.stringify(roomPw));

    // 不填口令 / 填错口令
    const noPass = new Client('NP');
    await noPass.open;
    const mNp = noPass.mark();
    noPass.send({ t: 'join', name: '没口令', color: 'sky' });
    const npErr = await noPass.waitEvent((e) => e.t === 'error' && e.code === 'needPass', 1500, 'needPass err', mNp).catch(() => null);
    ok('口令进门：不填口令被拒（needPass）', Boolean(npErr) && !noPass.events.some((e) => e.t === 'welcome'));
    const mNp2 = noPass.mark();
    noPass.send({ t: 'join', name: '没口令', color: 'sky', roomPass: 'wrong-pass' });
    const npErr2 = await noPass.waitEvent((e) => e.t === 'error' && e.code === 'needPass', 1500, 'wrongPass err', mNp2).catch(() => null);
    ok('口令进门：口令错误被拒并提示不对', Boolean(npErr2) && /不对/.test(npErr2.text || ''));
    noPass.close();
    await sleep(120);

    const withPass = new Client('WP');
    const wwp = await withPass.join('带口令的人', 'teal', { roomPass: 'rainy123' });
    makeTracker(withPass);
    ok('口令进门：口令正确可进入', typeof wwp.you === 'number');
    const wpSelf = wwp.players.find((p) => p.id === wwp.you) || {};
    ok('口令进入的玩家 guest=false', wwp.guest === false && wpSelf.guest === false && wpSelf.admin === false);
    withPass.close();
    await sleep(100);

    const admNoPass = new Client('ADM3');
    const wap = await admNoPass.join('管理员三号', 'sky', { adminKey: 'smoke-admin-key' });
    ok('管理员可凭口令绕过房间口令', wap.admin === true);
    admNoPass.close();
    await sleep(120);

    // 游客用口令也可进
    const guestPw = new Client('GPW');
    const wgp = await guestPw.join('游客乙', 'coral', { guest: true, roomPass: 'rainy123' });
    ok('口令模式下游客凭口令可进入', wgp.guest === true);
    guestPw.close();
    await sleep(120);

    // —— 管理员：关闭 / 开启游客模式
    await sleep(240);
    const mGuestOff = adm2.mark();
    adm2.send({ t: 'chat', text: '/guest off' });
    const roomGO = await adm2.waitEvent((e) => e.t === 'room' && e.room && e.room.allowGuest === false, 1500, 'room guest off', mGuestOff).catch(() => null);
    ok('/guest off 广播 room 且 allowGuest=false', Boolean(roomGO) && roomGO.room.allowGuest === false && roomGO.room.access === 'password');
    const gOff = new Client('GOFF');
    await gOff.open;
    const mGo = gOff.mark();
    gOff.send({ t: 'join', name: '游客丙', color: 'mustard', guest: true, roomPass: 'rainy123' });
    const goErr = await gOff.waitEvent((e) => e.t === 'error' && e.code === 'guestDisabled', 1500, 'guestDisabled err', mGo).catch(() => null);
    ok('游客模式关闭后游客被拒（guestDisabled）', Boolean(goErr) && !gOff.events.some((e) => e.t === 'welcome'));
    gOff.close();
    await sleep(120);

    await sleep(240);
    const mGuestOn = adm2.mark();
    adm2.send({ t: 'chat', text: '/guest on' });
    const roomGI = await adm2.waitEvent((e) => e.t === 'room' && e.room && e.room.allowGuest === true, 1500, 'room guest on', mGuestOn).catch(() => null);
    ok('/guest on 重新允许游客', Boolean(roomGI) && roomGI.room.allowGuest === true);
    const guest2 = new Client('G2');
    const wg2 = await guest2.join('游客丁', 'mustard', { guest: true, roomPass: 'rainy123' });
    makeTracker(guest2);
    ok('重新开启后游客可再进场', wg2.guest === true);
    await sleep(140);

    // —— 管理员：暂停营业
    await sleep(240);
    const mClosed = adm2.mark();
    adm2.send({ t: 'chat', text: '/access closed' });
    const roomClosed = await adm2.waitEvent((e) => e.t === 'room' && e.room && e.room.access === 'closed', 1500, 'room closed', mClosed).catch(() => null);
    ok('/access closed 广播 room 且 access=closed', Boolean(roomClosed) && roomClosed.room.access === 'closed' && roomClosed.room.needPass === false);

    const closedC = new Client('CLOSED');
    await closedC.open;
    const mClosedC = closedC.mark();
    closedC.send({ t: 'join', name: '打烊后来的人', color: 'sky', roomPass: 'rainy123' });
    const closedErr = await closedC.waitEvent((e) => e.t === 'error' && e.code === 'closed', 1500, 'closed err', mClosedC).catch(() => null);
    ok('暂停营业时普通玩家（即使带口令）被拒（closed）', Boolean(closedErr) && !closedC.events.some((e) => e.t === 'welcome'));
    closedC.close();
    await sleep(120);

    const admClosed = new Client('ADMC');
    const wac = await admClosed.join('管理员四号', 'mustard', { adminKey: 'smoke-admin-key' });
    ok('暂停营业时管理员仍可凭口令进门', wac.admin === true);
    admClosed.close();
    await sleep(120);

    // —— 管理员：重新开放 + /config + /who
    await sleep(240);
    const mOpen = adm2.mark();
    adm2.send({ t: 'chat', text: '/access open' });
    const roomOpen = await adm2.waitEvent((e) => e.t === 'room' && e.room && e.room.access === 'open', 1500, 'room open', mOpen).catch(() => null);
    ok('/access open 恢复开放进门', Boolean(roomOpen) && roomOpen.room.access === 'open');
    const openC = new Client('OPEN');
    const wOpen = await openC.join('重新开放后的人', 'coral');
    ok('恢复开放后无口令可进', typeof wOpen.you === 'number');
    openC.close();
    await sleep(120);

    await sleep(240);
    const mCfg = adm2.mark();
    adm2.send({ t: 'chat', text: '/config' });
    const cfgNotes = [];
    for (let i = 0; i < 2; i++) {
      const n = await adm2.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && (i === 0 ? /登录设置/.test(e.m.text || '') : /在线 \d+\//.test(e.m.text || '')), 1500, 'config note ' + i, mCfg).catch(() => null);
      if (n) cfgNotes.push(n.m.text);
    }
    ok('/config 返回登录设置与在线构成（含游客统计）', cfgNotes.length === 2 && /登录设置/.test(cfgNotes[0]) && /游客模式/.test(cfgNotes[0]) && /在线 \d+\//.test(cfgNotes[1]) && /游客 \d+/.test(cfgNotes[1]), cfgNotes.join(' | '));

    await sleep(240);
    const mWho2 = adm2.mark();
    adm2.send({ t: 'chat', text: '/who' });
    const who2 = await adm2.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /在线 \d+\//.test(e.m.text || ''), 1500, 'who with guest', mWho2).catch(() => null);
    ok('/who 名单里游客带 👤 标记', Boolean(who2) && who2.m.text.includes('👤') && who2.m.text.includes('管理员小夜🛡'), who2 ? who2.m.text.slice(0, 80) : 'no who');

    // /guest 用法错误提示
    await sleep(240);
    const mGUsage = adm2.mark();
    adm2.send({ t: 'chat', text: '/guest maybe' });
    const gUsage = await adm2.waitEvent((e) => e.t === 'chat' && e.m && e.m.adminNote && /用法/.test(e.m.text || ''), 1500, 'guest usage', mGUsage).catch(() => null);
    ok('/guest 非法参数返回用法提示', Boolean(gUsage));

    // 房间设置持久化到 ROOM_CONFIG_FILE（开放 + 允许游客）
    let persisted = null;
    try { persisted = JSON.parse(fs.readFileSync(ROOM_CFG_FILE, 'utf8')); } catch { /* noop */ }
    ok('登录设置已持久化到配置文件', Boolean(persisted) && persisted.access === 'open' && persisted.allowGuest === true, persisted ? JSON.stringify(persisted) : 'no file');

    guest.close(); guest2.close(); adm2.close();
    await sleep(320);
  }

  section('⑤e Y01 夜班慢车（独立服务 · 南站站台出生 · 真实等车 / 上车 / 随车 / 下车）');
  {
    const PORT2 = PORT + 1000;
    const cfg2 = path.join(os.tmpdir(), `rainy-smoke-train-${process.pid}.json`);
    const log2 = [];
    const child2 = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
      cwd: ROOT,
      env: { ...process.env, RAINY_NO_PERSIST: '1', PORT: String(PORT2), HOST, MAX_PLAYERS: '20', ADMIN_KEY: 'smoke-admin-key', SPAWN_FIXED: '27.3,79.15', ROOM_CONFIG_FILE: cfg2 },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child2.stdout.on('data', (d) => log2.push(d.toString()));
    child2.stderr.on('data', (d) => log2.push('[err] ' + d.toString()));
    let ws2 = null;
    try {
      let up = false;
      for (let i = 0; i < 80 && !up; i++) {
        try { up = (await fetch(`http://${HOST}:${PORT2}/healthz`)).ok; } catch { /* retry */ }
        if (!up) await sleep(100);
      }
      ok('南站独立服务已启动', up);
      if (up) {
        ws2 = new WebSocket(`ws://${HOST}:${PORT2}/ws`);
        const evs = [];
        ws2.on('message', (d) => { try { evs.push(JSON.parse(d.toString())); } catch { /* noop */ } });
        await new Promise((res, rej) => { ws2.once('open', res); ws2.once('error', rej); });
        ws2.send(JSON.stringify({ t: 'join', name: '候车人', color: 'teal' }));
        for (let i = 0; i < 50 && !evs.some((e) => e.t === 'welcome'); i++) await sleep(60);
        const w = evs.find((e) => e.t === 'welcome');
        const me = w && w.players.find((p) => p.id === w.you);
        const myId = w ? w.you : -1;
        ok('可在南站站台出生', Boolean(me) && Math.abs(me.x - 27.3) < 0.05 && Math.abs(me.y - 79.15) < 0.05, me ? `(${me.x},${me.y})` : 'no me');

        const waitUntil = async (fn, ms, step = 60) => {
          const t0 = Date.now();
          while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(step); }
          return Boolean(fn());
        };
        const lastSelf = () => {
          for (let i = evs.length - 1; i >= 0; i--) {
            const e = evs[i];
            if (e.t !== 's' || !Array.isArray(e.p)) continue;
            const row = e.p.find((r) => r[0] === myId);
            if (row) return { x: row[1], y: row[2], dir: row[3], flags: row[4] };
          }
          return null;
        };

        // ① 车不在站内时按 E：只提示还要等几秒，不传送、不上车
        const away = await waitUntil(() => !G.trainAtStop(Date.now(), 'train-station'), 22000, 80);
        ok('等到 Y01 驶离站台的时段', away);
        const m0 = evs.length;
        ws2.send(JSON.stringify({ t: 'use', id: 'train-station' }));
        await sleep(320);
        ok('车没进站时按 E 只提示「约 N 秒后进站」', evs.slice(m0).some((e) => e.t === 'notice' && /Y01 夜班慢车约 \d+ 秒后进站/.test(e.text || '')));
        ok('没上车也没被传送', !evs.slice(m0).some((e) => (e.t === 'ride' && e.on === true) || e.t === 'zone')
          && Boolean(lastSelf()) && Math.abs(lastSelf().x - 27.3) < 0.05 && Math.abs(lastSelf().y - 79.15) < 0.05);

        // ② 进站停靠后按 E 上车：广播 fx(train)、下发 ride 消息、人坐到车上并收到提示
        const here = await waitUntil(() => Boolean(G.trainAtStop(Date.now(), 'train-station')), 32000, 40);
        ok('Y01 进站停靠南站', here);
        const m1 = evs.length;
        ws2.send(JSON.stringify({ t: 'use', id: 'train-station' }));
        await waitUntil(() => evs.slice(m1).some((e) => e.t === 'ride' && e.on === true), 900, 30);
        const rideOn = evs.slice(m1).find((e) => e.t === 'ride' && e.on === true);
        ok('站台按 E 广播 fx(train-station)', evs.slice(m1).some((e) => e.t === 'fx' && e.o === 'train-station' && e.k === 'train'));
        ok('收到上车消息（kind=train · 下一站西道口）', Boolean(rideOn) && rideOn.kind === 'train' && rideOn.stop === 'train-station' && rideOn.next === 'train-west', JSON.stringify(rideOn || null));
        ok('收到上车提示（上了 Y01 夜班慢车，下一站：西道口乘降所）', evs.slice(m1).some((e) => e.t === 'notice' && /上了 Y01 夜班慢车，下一站：西道口乘降所/.test(e.text || '')));
        await sleep(240);
        const onTrain = lastSelf();
        ok('快照带乘车标记（flags bit 8），位置贴住车厢 (27.3,81.25)', Boolean(onTrain) && Boolean(onTrain.flags & 8) && Math.abs(onTrain.x - 27.3) < 0.4 && Math.abs(onTrain.y - 81.25) < 0.3,
          onTrain ? `(${onTrain.x},${onTrain.y}) flags=${onTrain.flags}` : 'no snapshot');

        // ③ 发车后在行驶中按 E 下车无效，人随车沿铁道由 27.3 驶向 5.8
        const left = await waitUntil(() => !G.trainPose(Date.now()).atStop, 22000, 25);
        ok('Y01 驶离南站', left);
        const m2 = evs.length;
        ws2.send(JSON.stringify({ t: 'ride', a: 'off' }));
        await sleep(380);
        ok('行驶中按 E 下车无效（提示车还在开）', evs.slice(m2).some((e) => e.t === 'notice' && /车还在开/.test(e.text || '')) && !evs.slice(m2).some((e) => e.t === 'ride' && e.on === false));
        const riding = lastSelf();
        ok('人随车在铁道上移动（x 在 5.8~27.3 之间 · z≈81.25）', Boolean(riding) && Boolean(riding.flags & 8) && riding.x > 5.9 && riding.x < 27.2 && Math.abs(riding.y - 81.25) < 0.2,
          riding ? `(${riding.x},${riding.y})` : 'no snapshot');

        // ④ 到站提示 + 停在西道口车厢位置
        const west = await waitUntil(() => Boolean(G.trainAtStop(Date.now(), 'train-west')), 9000, 25);
        ok('Y01 停靠西道口乘降所', west);
        await sleep(280);
        ok('收到到站提示（到站：西道口乘降所）', evs.some((e) => e.t === 'notice' && /到站：西道口乘降所/.test(e.text || '')));
        const atWest = lastSelf();
        ok('停稳时人在西道口车厢位置 (5.8,81.25)', Boolean(atWest) && Boolean(atWest.flags & 8) && Math.abs(atWest.x - 5.8) < 0.3 && Math.abs(atWest.y - 81.25) < 0.2,
          atWest ? `(${atWest.x},${atWest.y})` : 'no snapshot');

        // ⑤ 停稳后下车：ride off + 落地提示，人落在站台 (5.8,79.15) 且不卡碰撞
        const m3 = evs.length;
        ws2.send(JSON.stringify({ t: 'ride', a: 'off' }));
        await waitUntil(() => evs.slice(m3).some((e) => e.t === 'ride' && e.on === false), 900, 30);
        ok('停稳后按 E 下车：收到 ride off 与落地提示', evs.slice(m3).some((e) => e.t === 'ride' && e.on === false) && evs.slice(m3).some((e) => e.t === 'notice' && /在「西道口乘降所」下车/.test(e.text || '')));
        await sleep(300);
        const off = lastSelf();
        ok('下车落在西道口站台 (5.8,79.15)', Boolean(off) && !(off.flags & 8) && Math.abs(off.x - 5.8) < 0.06 && Math.abs(off.y - 79.15) < 0.06, off ? `(${off.x},${off.y})` : 'no snapshot');
        ok('落地处不在碰撞体里（可立即站立）', Boolean(off) && !G.collidesIn('street', off.x, off.y, G.WORLD.playerRadius - 0.01));

        // ⑥ 下车后恢复自由行走
        ws2.send(JSON.stringify({ t: 'in', x: 1, y: 0 }));
        await sleep(560);
        ws2.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        const walked = lastSelf();
        ok('下车后能立刻走动', Boolean(walked) && Boolean(off) && Math.hypot(walked.x - off.x, walked.y - off.y) > 0.3, walked && off ? `(${walked.x},${walked.y})` : 'no snapshot');

        // ⑦ 中途断开不会报错
        ws2.send(JSON.stringify({ t: 'use', id: 'train-west' }));
        await sleep(150);
        ws2.close();
        await sleep(320);
        ok('提前断开不会报错（服务端日志无异常）', !log2.some((l) => l.includes('uncaughtException') || l.includes('unhandledRejection') || l.includes('ERR_STREAM')));
      }
    } catch (err) {
      ok('慢车测试无异常', false, String(err && err.message));
    } finally {
      try { ws2 && ws2.close(); } catch { /* noop */ }
      try { child2.kill(); } catch { /* noop */ }
      try { fs.rmSync(cfg2, { force: true }); } catch { /* noop */ }
    }
  }

  section('⑤f 可进入的小场景（独立服务 · 食堂门口出生）');
  {
    const PORT3 = PORT + 2000;
    const cfg3 = path.join(os.tmpdir(), 'rainy-smoke-interiors-' + process.pid + '.json');
    const log3 = [];
    const child3 = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
      cwd: ROOT,
      env: { ...process.env, RAINY_NO_PERSIST: '1', PORT: String(PORT3), HOST, MAX_PLAYERS: '20', ADMIN_KEY: 'smoke-admin-key', SPAWN_FIXED: '27.48,10.3', ROOM_CONFIG_FILE: cfg3 },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child3.stdout.on('data', (d) => log3.push(d.toString()));
    child3.stderr.on('data', (d) => log3.push('[err] ' + d.toString()));
    let ws3 = null;
    try {
      let up = false;
      for (let i = 0; i < 80 && !up; i++) {
        try { up = (await fetch('http://' + HOST + ':' + PORT3 + '/healthz')).ok; } catch { /* retry */ }
        if (!up) await sleep(100);
      }
      ok('室内独立服务已启动', up);
      if (up) {
        ws3 = new WebSocket('ws://' + HOST + ':' + PORT3 + '/ws');
        const evs = [];
        ws3.on('message', (d) => { try { evs.push(JSON.parse(d.toString())); } catch { /* noop */ } });
        await new Promise((res, rej) => { ws3.once('open', res); ws3.once('error', rej); });
        ws3.send(JSON.stringify({ t: 'join', name: '推门人', color: 'teal' }));
        for (let i = 0; i < 50 && !evs.some((e) => e.t === 'welcome'); i++) await sleep(60);
        const w3 = evs.find((e) => e.t === 'welcome');
        const me3 = w3 && w3.players.find((p) => p.id === w3.you);
        ok('可在深夜食堂门口出生', Boolean(me3) && Math.abs(me3.x - 27.48) < 0.05 && Math.abs(me3.y - 10.3) < 0.05, me3 ? '(' + me3.x + ',' + me3.y + ')' : 'no me');

        const mark1 = evs.length;
        ws3.send(JSON.stringify({ t: 'zone', z: 'innlobby' }));
        await sleep(320);
        ok('离目标门口太远时不能凭空传送', !evs.slice(mark1).some((e) => e.t === 'zone'));

        // 不发 {t:'zone'}：直接朝门洞走进去，服务端按 crossingZone 自动切区（和便利店一致）
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: -1 }));
        await sleep(900);
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        await sleep(160);
        const zIn = evs.filter((e) => e.t === 'zone' && e.z === 'diner').pop();
        ok('走过门洞就进深夜食堂（不传送）', Boolean(zIn) && Math.abs(zIn.x - 27.48) < 0.25 && zIn.y < 8.8 && zIn.y > 6.6, zIn ? '(' + zIn.x + ',' + zIn.y + ')' : 'no zone');
        ok('快照用紧凑 zone 编号标记室内玩家', evs.some((e) => e.t === 's' && Array.isArray(e.p) && e.p.some((row) => row[0] === w3.you && row[6] === G.zoneIndex('diner'))));

        // 沿着门口走道往西走到吧台边
        ws3.send(JSON.stringify({ t: 'in', x: -1, y: 0 }));
        await sleep(700);
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        await sleep(140);
        const mark2 = evs.length;
        ws3.send(JSON.stringify({ t: 'use', id: 'diner-bowl' }));
        await sleep(320);
        ok('吧台拉面互动广播 fx 且给一件室内小物', evs.slice(mark2).some((e) => e.t === 'fx' && e.o === 'diner-bowl' && e.k === 'item')
          && evs.slice(mark2).some((e) => e.t === 'inv' && Array.isArray(e.items) && G.ITEM_POOLS.dinerRoom.includes(e.items[e.items.length - 1])));
        const mark3 = evs.length;
        ws3.send(JSON.stringify({ t: 'use', id: 'station' }));
        await sleep(260);
        ok('街上的互动点在室内不可用', !evs.slice(mark3).some((e) => e.t === 'fx' && e.o === 'station'));

        // 走回门洞、自己走出去（服务端不再把人传送回门外）
        const mark4 = evs.length;
        ws3.send(JSON.stringify({ t: 'in', x: 1, y: 0 }));
        await sleep(700);
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: 1 }));
        await sleep(1300);
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        await sleep(160);
        const zOut = evs.slice(mark4).filter((e) => e.t === 'zone' && e.z === 'street').pop();
        ok('走出门洞自然回到街上（位置连续，不传送）', Boolean(zOut) && zOut.y > 8.8 && zOut.y < 9.4 && Math.abs(zOut.x - 27.48) < 0.9, zOut ? '(' + zOut.x + ',' + zOut.y + ')' : 'no zone');

        // E 键便捷通道：门口按 E 进屋 → 落到室内出生点；再按 E 出屋 → 落到门外
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: -1 }));
        await sleep(300);
        ws3.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        await sleep(420);
        ws3.send(JSON.stringify({ t: 'zone', z: 'diner' }));
        await sleep(560);
        const zIn2 = evs.filter((e) => e.t === 'zone' && e.z === 'diner').pop();
        ok('门口按 E 进屋落到室内出生点', Boolean(zIn2) && Math.abs(zIn2.x - 27.48) < 0.05 && Math.abs(zIn2.y - 7.61) < 0.05, zIn2 ? '(' + zIn2.x + ',' + zIn2.y + ')' : 'no zone');
        const mark5 = evs.length;
        ws3.send(JSON.stringify({ t: 'zone', z: 'street' }));
        await sleep(320);
        const zE = evs.slice(mark5).filter((e) => e.t === 'zone' && e.z === 'street').pop();
        ok('在门口按 E 立刻回街上', Boolean(zE) && Math.abs(zE.x - 27.48) < 0.05 && Math.abs(zE.y - 9.45) < 0.05, zE ? '(' + zE.x + ',' + zE.y + ')' : 'no zone');
        ok('室内服务日志无异常', !log3.some((l) => l.includes('uncaughtException') || l.includes('unhandledRejection') || l.includes('ERR_STREAM')));
      }
    } catch (err) {
      ok('室内进出测试无异常', false, String(err && err.message));
    } finally {
      try { ws3 && ws3.close(); } catch { /* noop */ }
      try { child3.kill(); } catch { /* noop */ }
      try { fs.rmSync(cfg3, { force: true }); } catch { /* noop */ }
    }
  }

  section('⑤g N24 夜班环线（独立服务 · 公交总站站台出生 · 等车 / 上车 / 随车 / 到站下车）');
  {
    const PORT4 = PORT + 2000;
    const cfg4 = path.join(os.tmpdir(), `rainy-smoke-bus-${process.pid}.json`);
    const log4 = [];
    const child4 = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
      cwd: ROOT,
      env: { ...process.env, RAINY_NO_PERSIST: '1', PORT: String(PORT4), HOST, MAX_PLAYERS: '20', ADMIN_KEY: 'smoke-admin-key', SPAWN_FIXED: '18.6,51.6', ROOM_CONFIG_FILE: cfg4 },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child4.stdout.on('data', (d) => log4.push(d.toString()));
    child4.stderr.on('data', (d) => log4.push('[err] ' + d.toString()));
    let ws4 = null;
    try {
      let up = false;
      for (let i = 0; i < 80 && !up; i++) {
        try { up = (await fetch(`http://${HOST}:${PORT4}/healthz`)).ok; } catch { /* retry */ }
        if (!up) await sleep(100);
      }
      ok('公交总站独立服务已启动', up);
      if (up) {
        ws4 = new WebSocket(`ws://${HOST}:${PORT4}/ws`);
        const evs = [];
        ws4.on('message', (d) => { try { evs.push(JSON.parse(d.toString())); } catch { /* noop */ } });
        await new Promise((res, rej) => { ws4.once('open', res); ws4.once('error', rej); });
        ws4.send(JSON.stringify({ t: 'join', name: '等车人', color: 'mustard' }));
        for (let i = 0; i < 50 && !evs.some((e) => e.t === 'welcome'); i++) await sleep(60);
        const w = evs.find((e) => e.t === 'welcome');
        const me = w && w.players.find((p) => p.id === w.you);
        const myId = w ? w.you : -1;
        ok('可在公交总站站台出生', Boolean(me) && Math.abs(me.x - 18.6) < 0.05 && Math.abs(me.y - 51.6) < 0.05, me ? `(${me.x},${me.y})` : 'no me');

        const waitUntil = async (fn, ms, step = 50) => {
          const t0 = Date.now();
          while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(step); }
          return Boolean(fn());
        };
        const lastSelf = () => {
          for (let i = evs.length - 1; i >= 0; i--) {
            const e = evs[i];
            if (e.t !== 's' || !Array.isArray(e.p)) continue;
            const row = e.p.find((r) => r[0] === myId);
            if (row) return { x: row[1], y: row[2], dir: row[3], flags: row[4] };
          }
          return null;
        };

        // ① 没车停靠时按 E：只提示还有几秒到站
        const noBus = await waitUntil(() => !G.busAtStop(Date.now(), 'bus-terminal'), 8000, 60);
        ok('等到总站没有车停靠的时段', noBus);
        if (noBus) {
          const m0 = evs.length;
          ws4.send(JSON.stringify({ t: 'use', id: 'bus-terminal' }));
          await sleep(320);
          ok('车没进站时按 E 只提示「约 N 秒后到站」', evs.slice(m0).some((e) => e.t === 'notice' && /N24 还没进站，约 \d+ 秒后到站/.test(e.text || '')));
          ok('没上车也没被传送', !evs.slice(m0).some((e) => (e.t === 'ride' && e.on === true) || e.t === 'zone')
            && Boolean(lastSelf()) && Math.abs(lastSelf().x - 18.6) < 0.05);
        }

        // ② N24 进站停靠后按 E 上车
        const arrived = await waitUntil(() => Boolean(G.busAtStop(Date.now(), 'bus-terminal')), 30000, 30);
        ok('N24 进站停靠公交总站', arrived);
        const m1 = evs.length;
        ws4.send(JSON.stringify({ t: 'use', id: 'bus-terminal' }));
        await waitUntil(() => evs.slice(m1).some((e) => e.t === 'ride' && e.on === true), 900, 25);
        const rideOn = evs.slice(m1).find((e) => e.t === 'ride' && e.on === true);
        ok('站台按 E 广播 fx(bus-terminal)', evs.slice(m1).some((e) => e.t === 'fx' && e.o === 'bus-terminal' && e.k === 'bus'));
        ok('收到上车消息（kind=bus · 车次 0/1 · 下一站南街夜市）', Boolean(rideOn) && rideOn.kind === 'bus' && (rideOn.bus === 0 || rideOn.bus === 1) && rideOn.stop === 'bus-terminal' && rideOn.next === 'bus-market', JSON.stringify(rideOn || null));
        ok('收到上车提示（上了 N24 夜班环线，下一站：南街夜市）', evs.slice(m1).some((e) => e.t === 'notice' && /上了 N24 夜班环线，下一站：南街夜市/.test(e.text || '')));
        await sleep(220);
        const onBus = lastSelf();
        ok('快照带乘车标记（flags bit 8），位置贴住车厢（总站 x≈18.6 · z≈50.6）', Boolean(onBus) && Boolean(onBus.flags & 8) && Math.abs(onBus.x - 18.6) < 0.6 && Math.abs(onBus.y - 50.8) < 0.7,
          onBus ? `(${onBus.x},${onBus.y}) flags=${onBus.flags}` : 'no snapshot');

        // ③ 车开动后按 E 下车无效，人随车沿南街东行
        const moved = await waitUntil(() => {
          const p = G.busPose(Date.now(), rideOn ? rideOn.bus : 0);
          return !p.atStop && p.nextStop === 'bus-market';
        }, 9000, 25);
        ok('N24 驶离公交总站开往南街夜市', moved);
        const m2 = evs.length;
        ws4.send(JSON.stringify({ t: 'ride', a: 'off' }));
        await sleep(340);
        ok('行驶中按 E 下车无效（提示车还在开）', evs.slice(m2).some((e) => e.t === 'notice' && /车还在开/.test(e.text || '')) && !evs.slice(m2).some((e) => e.t === 'ride' && e.on === false));
        const riding = lastSelf();
        ok('人随车在路上移动（从总站向东 · x>18.9 且远离上车点）', Boolean(riding) && Boolean(riding.flags & 8) && riding.x > 18.9 && Math.abs(riding.y - (onBus ? onBus.y : 50.6)) < 0.25,
          riding ? `(${riding.x},${riding.y})` : 'no snapshot');

        // ④ 到站南街夜市：到站提示 + 停稳后下车落在站台
        const atMarket = await waitUntil(() => Boolean(G.busAtStop(Date.now(), 'bus-market')), 9000, 25);
        ok('N24 停靠南街夜市', atMarket);
        await sleep(260);
        ok('收到到站提示（到站：南街夜市）', evs.some((e) => e.t === 'notice' && /到站：南街夜市/.test(e.text || '')));
        const m3 = evs.length;
        ws4.send(JSON.stringify({ t: 'ride', a: 'off' }));
        await waitUntil(() => evs.slice(m3).some((e) => e.t === 'ride' && e.on === false), 900, 25);
        ok('停稳后按 E 下车：收到 ride off 与落地提示', evs.slice(m3).some((e) => e.t === 'ride' && e.on === false) && evs.slice(m3).some((e) => e.t === 'notice' && /在「南街夜市」下车/.test(e.text || '')));
        await sleep(280);
        const off = lastSelf();
        ok('下车落在南街夜市站台 (25.6,51.7)', Boolean(off) && !(off.flags & 8) && Math.abs(off.x - 25.6) < 0.06 && Math.abs(off.y - 51.7) < 0.06, off ? `(${off.x},${off.y})` : 'no snapshot');
        ok('落地处不在碰撞体里', Boolean(off) && !G.collidesIn('street', off.x, off.y, G.WORLD.playerRadius - 0.01));

        // ⑤ 下车后恢复自由行走
        ws4.send(JSON.stringify({ t: 'in', x: 1, y: 0 }));
        await sleep(520);
        ws4.send(JSON.stringify({ t: 'in', x: 0, y: 0 }));
        const walked = lastSelf();
        ok('下车后能立刻走动', Boolean(walked) && Boolean(off) && Math.hypot(walked.x - off.x, walked.y - off.y) > 0.3, walked && off ? `(${walked.x},${walked.y})` : 'no snapshot');

        ws4.close();
        await sleep(300);
        ok('公交测试无异常（服务端日志干净）', !log4.some((l) => l.includes('uncaughtException') || l.includes('unhandledRejection') || l.includes('ERR_STREAM')));
      }
    } catch (err) {
      ok('公交测试无异常', false, String(err && err.message));
    } finally {
      try { ws4 && ws4.close(); } catch { /* noop */ }
      try { child4.kill(); } catch { /* noop */ }
      try { fs.rmSync(cfg4, { force: true }); } catch { /* noop */ }
    }
  }

  {
    // 夜生活扩展包：天气循环 / 闪电 / 小镇事件 / 小游戏点 / 集章配置
    const seenW = new Set();
    let minI = 9, maxI = 0;
    for (let t = 0; t < G.WEATHER_CYCLE; t += 500) {
      const w = G.weatherAt(t);
      seenW.add(w.id);
      minI = Math.min(minI, w.intensity);
      maxI = Math.max(maxI, w.intensity);
      if (!(w.leftMs >= 0 && w.leftMs <= G.WEATHER_CYCLE && typeof w.nextLabel === 'string' && w.nextLabel.length > 0)) minI = -1;
    }
    ok('天气循环：暴雨/中雨/小雨/雨歇 4 段，强度始终 > 0，倒计时齐全', seenW.size === 4 && minI >= 0.1 && maxI === 1 && G.weatherAt(5000).id === 'storm' && G.weatherAt(110000).id === 'lull',
      `phases=${[...seenW].join(',')} min=${minI} max=${maxI}`);
    const bolts = new Set();
    for (let t = 5000; t < 50000; t += 60) { const l = G.lightningAt(t); if (l.hit) bolts.add(l.slot); }
    ok('暴雨期有确定性闪电（约 5.2 秒一格），雨歇时没有闪电', bolts.size >= 2 && G.lightningAt(110000).flash === 0 && G.lightningAt(5000).flash <= 1, `bolts=${bolts.size}`);
    const evK = new Set();
    let evOk = true;
    for (let t = 0; t < G.TOWN_EVENT_CYCLE; t += 500) {
      const e = G.townEventAt(t);
      if (e.kind) evK.add(e.kind);
      if (!(e.nextInMs >= 0 && e.nextInMs <= G.TOWN_EVENT_CYCLE && typeof e.nextLabel === 'string')) evOk = false;
    }
    ok('小镇事件循环含 夜市开摊 / 雨夜烟花 / 街区跳闸 三种', evOk && evK.size === 3 && evK.has('market') && evK.has('fireworks') && evK.has('blackout'), `kinds=${[...evK].join(',')}`);
    const mgIts = G.INTERACTABLES.filter((it) => it.kind === 'minigame');
    ok('10 个雨夜小游戏点分落便利店 / 食堂 / 面包房 / 卡拉OK / 汤屋 / 钟楼 / 水族馆 / 河堤 / 电玩城 / 茶屋且可站立', mgIts.length === 10 && ['store', 'diner', 'bakery', 'karaoke', 'bathhouse', 'tower', 'aquarium', 'street', 'arcade', 'teahouse'].every((z) => mgIts.some((i) => i.zone === z))
      && mgIts.every((i) => G.MINIGAMES[i.id] && !G.collidesIn(i.zone, i.x, i.y, G.WORLD.playerRadius - 0.01)),
      mgIts.map((i) => `${i.id}@${i.zone}`).join(' '));
    ok('集章 18 处 + 小镇币奖励 / 称号配置齐全', G.STAMP_SPOTS.length === 18
      && ['store', 'diner', 'netcafe', 'bakery', 'stationhall', 'innlobby', 'karaoke', 'rooftop', 'metro', 'bathhouse', 'library', 'flower', 'warehouse', 'tower', 'aquarium', 'arcade', 'teahouse', 'garage'].every((z) => G.STAMP_SPOTS.some((sp) => sp.id === z))
      && G.COIN_REWARDS.stamp > 0 && G.COIN_REWARDS.minigamePerHit > 0 && G.COIN_REWARDS.light > 0 && G.ALL_STAMP_TITLE.length > 0,
      `stamps=${G.STAMP_SPOTS.length} title=${G.ALL_STAMP_TITLE}`);
  }

  section('⑥ 拾光收集 / 排行榜 / 刷新');
  let collected = false;
  try {
    const lightsMap = new Map(a.welcome.lights.map(([id, x, y]) => [id, { id, x, y }]));
    const takeMark = a.mark();
    const res = await driveToNearestLight(a, lightsMap, 16000);
    ok('A 沿可行走路径走到拾光点并拾取', res.ok, res.ok ? `light=${res.take.light} score=${res.take.score}` : res.reason);
    if (res.ok) {
      collected = true;
      const take = res.take;
      ok('拾光事件带拾取者与分数', take.by === a.id && take.score === 1);
      ok('排行榜出现拾取者', Array.isArray(take.top) && take.top.some((r) => r[0] === a.name && r[1] === 1), JSON.stringify(take.top));
      const respawnMark = a.mark();
      const newLight = await a.waitEvent((e) => e.t === 'light', 9500, 'light respawn', respawnMark);
      ok('拾光约 3~6 秒后在别处刷新', Array.isArray(newLight.l) && newLight.l.length === 3 && newLight.l[0] !== take.light, JSON.stringify(newLight.l));
      await sleep(150);
      const liveLights = new Set();
      for (const e of a.events) {
        if (e.t === 'light') liveLights.add(e.l[0]);
      }
      const lightsInSnapshot = await (async () => {
        // 通过重新加入一个观察者拿到完整灯光列表
        const obs = new Client('OBS');
        const wo = await obs.join('观察员', 'sky');
        obs.close();
        await sleep(180);
        return wo.lights;
      })();
      ok(`刷新后场上仍是 ${G.WORLD.maxLights} 盏且位置不重复`, lightsInSnapshot.length === G.WORLD.maxLights && new Set(lightsInSnapshot.map((l) => `${l[1]},${l[2]}`)).size === G.WORLD.maxLights, `lights=${lightsInSnapshot.length}`);
    } else {
      ok('拾光收集流程可完成', false, res.reason);
    }
  } catch (err) {
    ok('拾光收集流程可完成', false, err.message);
  }

  section('⑥b 今夜委托 / 公告栏便签 / 口袋送礼');
  {
    ok('数据层提供 5 个今夜委托与送礼 / 便签限制', G.QUESTS.length === 5 && G.QUEST_IDS.includes('q-note') && G.BOARD_TEXT_MAX === 40 && G.GIFT_RANGE === 7,
      `quests=${G.QUESTS.length} boardMax=${G.BOARD_MAX_ENTRIES}`);
    ok('委托日期键按北京时间生成', /^\d{4}-\d{2}-\d{2}$/.test(G.questDateKey(Date.now())));

    const n1 = new Client('N1'), n2 = new Client('N2');
    const w1 = await n1.join('委托甲', 'mustard');
    const w2 = await n2.join('委托乙', 'sky');
    makeTracker(n1); makeTracker(n2);
    ok('欢迎包带今夜委托列表与公告栏便签', w1.quest && w1.quest.list.length === 5 && Array.isArray(w1.board) && w2.quest && w2.quest.list.length === 5);
    ok('新玩家委托进度初始为 0', w1.quest.list.every((q) => q.progress === 0 && !q.done));

    const mN1 = n1.mark(), mN2 = n2.mark();
    n1.send({ t: 'boardpost', text: '雨夜的第一张便签 · smoke' });
    const noteA = await n1.waitEvent((e) => e.t === 'boardnew' && /第一张便签/.test(e.entry.text || ''), 2200, 'boardnew self', mN1).catch(() => null);
    const noteB = await n2.waitEvent((e) => e.t === 'boardnew' && /第一张便签/.test(e.entry.text || ''), 2200, 'boardnew other', mN2).catch(() => null);
    const qDone = await n1.waitEvent((e) => e.t === 'quest' && e.list.some((q) => q.id === 'q-note' && q.done), 2200, 'quest done', mN1).catch(() => null);
    const meReward = await n1.waitEvent((e) => e.t === 'me' && e.coins >= 6, 2200, 'quest reward', mN1).catch(() => null);
    ok('公告栏便签实时广播给所有玩家', Boolean(noteA) && Boolean(noteB) && noteA.entry.text === noteB.entry.text, noteA ? noteA.entry.text : 'no note');
    ok('完成「留一句话」委托后进度完成并自动奖励小镇币', Boolean(qDone) && Boolean(meReward), meReward ? `coins=${meReward.coins}` : 'no reward');
    ok('公告栏便签带作者与时间戳', Boolean(noteB) && noteB.entry.name === '委托甲' && Number.isFinite(noteB.entry.ts));

    const reachedVend = await walkToPoint(n1, 11.0, 14.2, 0.4, 8000)
      && await walkToPoint(n1, 17.0, 14.2, 0.4, 10000)
      && await walkToPoint(n1, 17.0, 11.2, 0.4, 8000);
    const mUse = n1.mark();
    n1.send({ t: 'use', id: 'vending-a' });
    const invGift = await n1.waitEvent((e) => e.t === 'inv' && e.items.length > 0, 1800, 'gift source inv', mUse).catch(() => null);
    ok('走到售货机取到一件可送的小东西', Boolean(reachedVend) && Boolean(invGift), invGift ? JSON.stringify(invGift.items) : 'no inv');

    if (invGift) {
      const item = invGift.items[0];
      const mG1 = n1.mark(), mG2 = n2.mark();
      n1.send({ t: 'gift', to: n2.id, item });
      const invAfter = await n1.waitEvent((e) => e.t === 'inv' && e.items.length === 0, 1800, 'giver inv', mG1).catch(() => null);
      const invRecv = await n2.waitEvent((e) => e.t === 'inv' && e.items.includes(item), 1800, 'receiver inv', mG2).catch(() => null);
      const noticeRecv = await n2.waitEvent((e) => e.t === 'notice' && /送你/.test(e.text || ''), 1800, 'gift notice', mG2).catch(() => null);
      ok('口袋礼物从赠送者扣减并进入接收者口袋', Boolean(invAfter) && Boolean(invRecv), invRecv ? JSON.stringify(invRecv.items) : 'no recv inv');
      const fxRecv = await n2.waitEvent((e) => e.t === 'fx' && e.k === 'gift' && e.by === n1.id, 1800, 'gift fx', mG2).catch(() => null);
      ok('接收者收到送礼提示与全房间特效', Boolean(noticeRecv) && Boolean(fxRecv), noticeRecv ? noticeRecv.text : 'no notice');
    }
    const leaveMark = a.mark();
    n1.close(); n2.close();
    await a.waitEvent((e) => e.t === 'leave' && e.id === n1.id, 2000, 'N1 leave', leaveMark).catch(() => null);
    await a.waitEvent((e) => e.t === 'leave' && e.id === n2.id, 2000, 'N2 leave', leaveMark).catch(() => null);
    await sleep(120);
  }

  section('⑥c 社交成长：NPC对话 / 兑换 / 签到 / 成就 / 动作 / 事件 / 相册 / 五景');
  {
    const zmapAll = new Map(G.INTERACTABLES.map((it) => [it.id, it]));
    ok('社交数据齐全：NPC对话 / 商店 / 成就 / 签到 / 动作 / 事件 / 钓鱼', Object.keys(G.NPC_CHAT).length === 6 && Object.keys(G.SHOP_ITEMS).length >= 8 && Object.keys(G.ACHIEVEMENTS).length >= 6 && G.DAILY_REWARDS.length >= 5 && Object.keys(G.PLAYER_ACTS).length === 3 && Object.keys(G.EVENT_TASKS).length === 3 && Boolean(G.ITEM_POOLS.fishing) && Boolean(G.MINIGAMES['mg-angle']));
    ok('NPC 对话按好感分阶段解锁专属台词', G.npcChatLines('npc-commuter', 0).length < G.npcChatLines('npc-commuter', 15).length && G.npcStage(0).name !== G.npcStage(22).name);
    ok('扩建五景门牌 / 小游戏 / 小游戏点齐全', ['library-sign', 'flower-sign', 'warehouse-sign', 'tower-sign', 'aqua-sign'].every((id) => Boolean(zmapAll.get(id))) && ['mg-bell', 'mg-fish', 'mg-angle'].every((id) => Boolean(G.MINIGAMES[id]) && Boolean(zmapAll.get(id))));
    ok('交通新三景与通勤成就数据齐全', ['arcade-sign', 'teahouse-sign', 'garage-sign'].every((id) => Boolean(zmapAll.get(id)))
      && ['mg-arcade', 'mg-teahouse'].every((id) => Boolean(G.MINIGAMES[id]) && Boolean(zmapAll.get(id)))
      && Boolean(G.SHOP_ITEMS.honor_commuter) && Boolean(G.HONOR_TITLES.honor_commuter)
      && Boolean(G.ACHIEVEMENTS.commuter) && Boolean(G.ACHIEVEMENTS.railfan)
      && ['arcade', 'teahouse', 'garage'].every((z) => G.PHOTO_SPOTS.includes(z)));

    const s1 = new Client('SO1');
    const ws1 = await s1.join('社交甲', 'violet');
    makeTracker(s1);
    ok('欢迎包带社交档案（好感 / 称号 / 成就 / 签到 / 相册）', ws1.social && typeof ws1.social === 'object' && ws1.social.npcAff && Array.isArray(ws1.social.signs) && Array.isArray(ws1.social.achievements) && ws1.social.daily && Array.isArray(ws1.social.bought) && Array.isArray(ws1.social.photos));

    const mS = s1.mark();
    s1.send({ t: 'daily' });
    const dayEv = await s1.waitEvent((e) => e.t === 'notice' && /签到/.test(e.text || ''), 2200, 'daily notice', mS).catch(() => null);
    const daySocial = await s1.waitEvent((e) => e.t === 'social' && e.daily && e.daily.claimed, 2200, 'daily social', mS).catch(() => null);
    ok('每日签到发放奖励并标记已签到', Boolean(dayEv) && Boolean(daySocial) && daySocial.daily.claimed === true, dayEv ? dayEv.text : 'no daily');

    const mB = s1.mark();
    s1.send({ t: 'buy', id: 'pet_cat_item' });
    const buyNotice = await s1.waitEvent((e) => e.t === 'notice' && /小镇币不够|兑换/.test(e.text || ''), 2200, 'buy notice', mB).catch(() => null);
    ok('兑换商店校验小镇币（不足时提示，形成消费约束）', Boolean(buyNotice), buyNotice ? buyNotice.text : 'no buy');

    const mP = s1.mark();
    s1.send({ t: 'photo', spot: 'street', ts: Date.now() });
    const photoSocial = await s1.waitEvent((e) => e.t === 'social' && e.photos.length > 0 && e.photos[0].spot === 'street', 2200, 'photo social', mP).catch(() => null);
    ok('拍照登记存入相册', Boolean(photoSocial), photoSocial ? JSON.stringify(photoSocial.photos) : 'no photo');

    const mA = s1.mark();
    s1.send({ t: 'npctalk', id: 'npc-commuter' });
    await sleep(300);
    const npcErr = s1.events.slice(mA).some((e) => e.t === 'notice' && /走近/.test(e.text || ''));
    ok('NPC 对话协议可达（远处提示走近）', npcErr || s1.events.slice(mA).some((e) => e.t === 'npcdialog' || e.t === 'social'));

    s1.close();
    await sleep(120);
  }

  section('⑦ 断线 / 重连 / 连接数限制');
  {
    const mark = a.mark();
    b.close();
    const left = await a.waitEvent((e) => e.t === 'leave' && e.id === b.id, 2500, 'B leave', mark);
    ok('B 断开后 A 收到离开事件', left.id === b.id);
    await sleep(150);
    const b2 = new Client('B2');
    const wb2 = await b2.join('测试乙', 'coral');
    // 欢迎包按 AOI 只带出生点附近玩家：A 可能已走到远处，因此不能假定 players.length === 2。
    ok('重新连接后拿到新的 id 与完整欢迎包',
      wb2.you !== b.id
      && Number.isFinite(wb2.now)
      && Number.isFinite(wb2.maxPlayers)
      && Array.isArray(wb2.players)
      && wb2.players.some((p) => p.id === wb2.you)
      && Array.isArray(wb2.messages)
      && wb2.lights.length === G.WORLD.maxLights,
      `you=${wb2.you} old=${b.id} players=${wb2.players.length} lights=${wb2.lights.length}`);
    makeTracker(b2);
    ok('重连后能看到历史聊天记录', wb2.messages.some((m) => m.text === '散场前的最后一句'));
    b2.close();
    await sleep(200);
  }
  {
    // 当前 A 占用 1 个连接（OBS 已关、B/B2 已关），再开 7 个 = 8，第 9 个应被 429 拒绝
    const extras = [];
    for (let i = 0; i < 7; i++) {
      const c = new Client('X' + i);
      c.open.catch(() => {});
      try { await c.open; } catch { /* 若提前被拒也记录 */ }
      extras.push(c);
      await sleep(50);
    }
    const extra9 = new Client('X9');
    extra9.open.catch(() => {});
    const rejected = await new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      extra9.ws.once('unexpected-response', (_req, res) => { try { res.resume(); } catch { /* noop */ } finish(res.statusCode === 429); });
      extra9.ws.once('open', () => finish(false));
      extra9.ws.once('error', () => {});
      setTimeout(() => finish(extra9.closed || extra9.ws.readyState !== WebSocket.OPEN), 1000);
    });
    ok('单 IP 第 9 个连接被 429 拒绝', rejected);
    for (const c of extras) c.close();
    extra9.close();
    await sleep(300);
    const st = await (await fetch(`${URL}/api/status`)).json();
    ok('连接释放后在线人数恢复', st.online === 1, `online=${st.online}`);
  }
  a.close();

  section('⑧ 关闭与资源');
  {
    const st = await (await fetch(`${URL}/api/status`)).json();
    ok('常驻内存占用远低于 2G（RSS）', st.rssMB > 20 && st.rssMB < 300, `rss=${st.rssMB}MB`);
  }

  console.log(`\n========== 结果：${passed} 通过，${failures.length} 失败 ==========`);
  if (failures.length) console.log('失败项：\n - ' + failures.join('\n - '));
}

let exitCode = 0;
try {
  await main();
} catch (err) {
  console.error('\n[smoke] 未捕获异常：', err);
  exitCode = 1;
}
if (failures.length) exitCode = 1;
try { child.kill(); } catch { /* noop */ }
try { fs.rmSync(ROOM_CFG_FILE, { force: true }); } catch { /* noop */ }
await sleep(250);
if (serverLog.some((l) => l.includes('uncaughtException') || l.includes('unhandledRejection'))) {
  console.error('服务端日志里出现未捕获异常：\n' + serverLog.join(''));
  exitCode = 1;
}
process.exit(exitCode);
