// 雨夜便利店 · 联机服务端
// 单进程 Node.js + ws：静态资源、WebSocket 房间、权威移动、聊天室、表情与拾光。
// 面向 2C2G 小服务器设计：零数据库、零构建步骤，内存中维护状态。

import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import * as Game from '../shared/world.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SHARED_DIR = path.join(ROOT, 'shared');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_PLAYERS = Math.max(2, Number(process.env.MAX_PLAYERS || Game.WORLD.maxPlayers));
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const MAX_CONN_PER_IP = Math.max(2, Number(process.env.MAX_CONN_PER_IP || 8));
// 管理员口令：公网部署请务必用环境变量 ADMIN_KEY 覆盖默认值
const ADMIN_KEY_ENV = String(process.env.ADMIN_KEY || '').trim();
const ADMIN_KEY = ADMIN_KEY_ENV || 'rainy-admin';
const TICK_MS = 50; // 20Hz 状态同步
const STARTED_AT = Date.now();

// ---------------------------------------------------------------------------
// 小镇兴趣区域（AOI）：只把九宫格内的附近玩家塞进快照
// ---------------------------------------------------------------------------

const AOI_CELL = Math.max(4, Number(process.env.AOI_CELL || Game.WORLD.aoiCell || 12));
const AOI_RADIUS = Math.min(2, Math.max(0, Math.round(Number(process.env.AOI_RADIUS ?? Game.WORLD.aoiRadius ?? 1))));

// ---------------------------------------------------------------------------
// 登录设置（管理员可改，落盘到 data/room-config.json，重启后保留）
// access: open（开放进入）| password（需要房间口令）| closed（暂停营业，管理员仍可进）
// allowGuest: 是否允许游客模式（游客可逛、可互动，但不能发言）
// ---------------------------------------------------------------------------

const ROOM_CFG_FILE = process.env.ROOM_CONFIG_FILE
  ? path.resolve(process.env.ROOM_CONFIG_FILE)
  : path.join(ROOT, 'data', 'room-config.json');
const DEFAULT_ROOM_CONFIG = Object.freeze({ access: 'open', roomPass: '', allowGuest: true });

function loadRoomConfig() {
  const cfg = { ...DEFAULT_ROOM_CONFIG };
  try {
    const raw = JSON.parse(fs.readFileSync(ROOM_CFG_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      if (raw.access === 'open' || raw.access === 'password' || raw.access === 'closed') cfg.access = raw.access;
      if (typeof raw.roomPass === 'string') cfg.roomPass = raw.roomPass.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
      if (typeof raw.allowGuest === 'boolean') cfg.allowGuest = raw.allowGuest;
    }
  } catch { /* 首次运行还没有配置文件 */ }
  if (cfg.access === 'password' && !cfg.roomPass) cfg.access = 'open';
  return cfg;
}

const room = loadRoomConfig();

function saveRoomConfig() {
  try {
    fs.mkdirSync(path.dirname(ROOM_CFG_FILE), { recursive: true });
    fs.writeFileSync(ROOM_CFG_FILE, JSON.stringify({ access: room.access, roomPass: room.roomPass, allowGuest: room.allowGuest }, null, 2));
  } catch (err) {
    console.error('[room] 保存登录设置失败:', err.message);
  }
}

/** 对外公开的登录设置（不含房间口令本身） */
function roomPublic() {
  return { access: room.access, needPass: room.access === 'password', allowGuest: room.allowGuest };
}

function roomAccessText() {
  return room.access === 'open' ? '开放进入' : room.access === 'closed' ? '暂停营业' : '需要房间口令';
}

function roomPassOk(input) {
  if (typeof input !== 'string') return false;
  const given = input.trim().slice(0, 32);
  if (!given || !room.roomPass) return false;
  const a = Buffer.from(given, 'utf8');
  const b = Buffer.from(room.roomPass, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// 静态文件服务
// ---------------------------------------------------------------------------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.webmanifest']);

const fileCache = new Map(); // absPath -> { mtimeMs, raw, gzip, etag, type, cache }

function resolveStatic(pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (rel.includes('\0')) return null;
  if (rel === '/') rel = '/index.html';
  const isShared = rel === '/shared/world.js';
  const base = isShared ? SHARED_DIR : PUBLIC_DIR;
  const sub = isShared ? 'world.js' : rel.replace(/^\/+/, '');
  const abs = path.resolve(base, sub);
  if (abs !== base && !abs.startsWith(base + path.sep)) return null;
  return abs;
}

async function getFile(abs) {
  let stat;
  try {
    stat = await fsp.stat(abs);
  } catch {
    return null;
  }
  if (!stat.isFile()) return null;
  const ext = path.extname(abs).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const cached = fileCache.get(abs);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached;

  const raw = await fsp.readFile(abs);
  const entry = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    raw,
    gzip: null,
    etag: `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
    type,
    compressible: COMPRESSIBLE.has(ext),
  };
  fileCache.set(abs, entry);
  return entry;
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  let pathname;
  try {
    pathname = new URL(req.url || '/', 'http://localhost').pathname;
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  if (pathname === '/healthz') {
    sendJson(res, 200, { ok: true, uptime: Math.round((Date.now() - STARTED_AT) / 1000) });
    return;
  }
  if (pathname === '/api/status') {
    sendJson(res, 200, {
      ok: true,
      name: '雨夜便利店',
      online: joinedPlayers(),
      lights: lights.size,
      maxPlayers: MAX_PLAYERS,
      access: room.access,
      allowGuest: room.allowGuest,
      uptime: Math.round((Date.now() - STARTED_AT) / 1000),
      node: process.version,
      rssMB: Math.round(process.memoryUsage().rss / 1048576),
    });
    return;
  }
  if (pathname === '/api/room') {
    sendJson(res, 200, {
      ok: true,
      ...roomPublic(),
      online: joinedPlayers(),
      maxPlayers: MAX_PLAYERS,
    });
    return;
  }

  const abs = resolveStatic(pathname);
  if (!abs) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad path');
    return;
  }
  let entry;
  try {
    entry = await getFile(abs);
  } catch {
    entry = null;
  }
  if (!entry) {
    // SPA 风格的兜底：未知的无扩展名路径回首页，其余 404
    if (!path.extname(pathname)) {
      try {
        entry = await getFile(path.join(PUBLIC_DIR, 'index.html'));
      } catch {
        entry = null;
      }
    }
    if (!entry) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('404 · 这里的雨停了');
      return;
    }
  }

  const headers = {
    'Content-Type': entry.type,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Vary': 'Accept-Encoding',
    'ETag': entry.etag,
  };

  if (req.headers['if-none-match'] === entry.etag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  let body = entry.raw;
  if (entry.compressible && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
    if (!entry.gzip) entry.gzip = zlib.gzipSync(entry.raw, { level: 6 });
    body = entry.gzip;
    headers['Content-Encoding'] = 'gzip';
  }
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(method === 'HEAD' ? undefined : body);
});

// ---------------------------------------------------------------------------
// 房间状态
// ---------------------------------------------------------------------------

/** @type {Map<number, any>} */
const players = new Map(); // 已加入的玩家
const wsClients = new Set(); // 所有 WS 连接（含未加入）
const ipConns = new Map(); // ip -> 连接数
const messages = []; // 最近 36 条聊天 / 系统消息
const MAX_HISTORY = 36;

// ---------------------------------------------------------------------------
// 轻量持久化：玩家档案（小镇币 / 集章 / 称号）与最近聊天记录
// 默认写到项目 data/ 目录；测试用 RAINY_NO_PERSIST=1 关闭，避免互相污染
// ---------------------------------------------------------------------------
const DATA_DIR = process.env.RAINY_NO_PERSIST === '1' ? '' : (process.env.DATA_DIR || path.join(ROOT, 'data'));
const PROFILES_FILE = DATA_DIR ? path.join(DATA_DIR, 'profiles.json') : '';
const CHAT_FILE = DATA_DIR ? path.join(DATA_DIR, 'chat.json') : '';
let profiles = {};
if (DATA_DIR) {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch { /* noop */ }
  if (PROFILES_FILE) {
    try {
      const raw = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
      if (raw && typeof raw === 'object') profiles = raw;
    } catch { /* 首次运行没有档案 */ }
  }
  if (CHAT_FILE) {
    try {
      const arr = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8'));
      if (Array.isArray(arr)) messages.push(...arr.slice(-MAX_HISTORY));
    } catch { /* 首次运行没有聊天记录 */ }
  }
}
// 小镇公告栏便签：所有玩家共享，落盘 data/board.json（测试模式下只留内存）
const BOARD_FILE = DATA_DIR ? path.join(DATA_DIR, 'board.json') : '';
function cleanBoardEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const text = String(e.text || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, Game.BOARD_TEXT_MAX);
  if (!text) return null;
  return {
    id: Number(e.id) || 0,
    name: String(e.name || '路人').slice(0, 12),
    text,
    ts: Number(e.ts) || Date.now(),
  };
}
let boardNotes = [];
// 全服事件参与进度：按事件周期序号分桶，跨周期自动清零（不落盘，轻量）
const eventProgress = new Map(); // key = `${cycleIndex}:${kind}` -> { count, done }
function currentEventKey(now) {
  const ev = Game.townEventAt(now);
  const cycle = Math.floor(now / Game.TOWN_EVENT_CYCLE);
  return ev ? { ev, key: `${cycle}:${ev.kind}` } : { ev: null, key: '' };
}
if (BOARD_FILE) {
  try {
    const arr = JSON.parse(fs.readFileSync(BOARD_FILE, 'utf8'));
    if (Array.isArray(arr)) boardNotes = arr.map(cleanBoardEntry).filter(Boolean).slice(-Game.BOARD_MAX_ENTRIES);
  } catch { /* 首次运行没有便签 */ }
}
function persistBoard() {
  if (!BOARD_FILE) return;
  try { fs.writeFileSync(BOARD_FILE, JSON.stringify(boardNotes)); } catch (err) { console.error('[board] 保存便签失败:', err.message); }
}
function boardPublic() { return boardNotes.map((e) => ({ ...e })); }

let persistProfilesTimer = null;
function persistProfiles() {
  if (!PROFILES_FILE) return;
  clearTimeout(persistProfilesTimer);
  persistProfilesTimer = setTimeout(() => {
    try { fs.writeFileSync(PROFILES_FILE, JSON.stringify(profiles)); } catch { /* noop */ }
  }, 300);
  if (typeof persistProfilesTimer.unref === 'function') persistProfilesTimer.unref();
}
function persistChat() {
  if (!CHAT_FILE) return;
  try { fs.writeFileSync(CHAT_FILE, JSON.stringify(messages.slice(-MAX_HISTORY))); } catch { /* noop */ }
}
messages.push({ sys: 1, text: '欢迎来到雨夜聊天室。雨很大，说话可以慢一点、暖一点。', ts: STARTED_AT });
let nextPlayerId = 1;
let shuttingDown = false;

// 拾光
const lights = new Map(); // id -> { id, x, y, spot }
let pendingSpawns = 0; // 正在排队刷新的拾光数量
let nextLightId = 1;
const lightRespawnTimers = new Set();

// 管理员封禁（按 IP，进程内有效）：ip -> { name, until, at }
const bans = new Map();
const MAX_BAN_MINUTES = 7 * 24 * 60;

// 每个 IP 的消息速率记录（防止恶意握手）
const joinFailures = new Map();

function isAdminKey(input) {
  if (typeof input !== 'string' || !input) return false;
  const a = Buffer.from(input.slice(0, 64), 'utf8');
  const b = Buffer.from(ADMIN_KEY, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function activeBan(ip, now = Date.now()) {
  const b = bans.get(ip);
  if (!b) return null;
  if (b.until !== 0 && b.until <= now) { bans.delete(ip); return null; }
  return b;
}

function banRemainText(ban, now = Date.now()) {
  if (!ban || ban.until === 0) return '本次营业期间';
  const mins = Math.max(1, Math.ceil((ban.until - now) / 60000));
  return mins >= 60 ? `${Math.ceil(mins / 60)} 小时` : `${mins} 分钟`;
}

function joinedPlayers() {
  return players.size;
}

function sanitizeName(input) {
  if (typeof input !== 'string') return '';
  let s = input.normalize('NFC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  s = Array.from(s).slice(0, Game.WORLD.nameMax).join('');
  return s;
}

function sanitizeChat(input) {
  if (typeof input !== 'string') return '';
  let s = input.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  s = Array.from(s).slice(0, Game.WORLD.chatMax).join('');
  return s;
}

function uniqueName(base) {
  const taken = new Set([...players.values()].map((p) => p.name));
  if (!taken.has(base)) return base;
  const chars = Array.from(base);
  for (let i = 2; i < 100; i++) {
    const suffix = `·${i}`;
    const stem = chars.slice(0, Math.max(1, Game.WORLD.nameMax - suffix.length)).join('');
    const candidate = `${stem}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${chars.slice(0, 8).join('')}·${Math.floor(Math.random() * 900 + 100)}`;
}

function pickSpawn() {
  // 测试/演示可用 SPAWN_FIXED="x,y" 固定出生点（仅当位置可站立时生效）
  const fixed = typeof process.env.SPAWN_FIXED === 'string' ? process.env.SPAWN_FIXED.trim() : '';
  if (fixed) {
    const m = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(fixed);
    if (m) {
      const fx = Number(m[1]), fy = Number(m[2]);
      if (Number.isFinite(fx) && Number.isFinite(fy) && !Game.collides(fx, fy)) return [fx, fy];
    }
  }
  for (let i = 0; i < 20; i++) {
    const base = Game.SPAWN_POINTS[Math.floor(Math.random() * Game.SPAWN_POINTS.length)];
    const x = Math.max(Game.WORLD.bounds.minX + 1, Math.min(Game.WORLD.bounds.maxX - 1, base[0] + (Math.random() - 0.5) * 0.5));
    const y = Math.max(Game.WORLD.bounds.minY + 1, Math.min(Game.WORLD.bounds.maxY - 1, base[1] + (Math.random() - 0.5) * 0.5));
    if (!Game.collides(x, y)) return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  }
  return [Game.SPAWN_POINTS[0][0], Game.SPAWN_POINTS[0][1]];
}

function leaderboard() {
  return [...players.values()]
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt || a.id - b.id)
    .slice(0, 5)
    .map((p) => [p.name, p.score, p.color]);
}

function freshQuests(saved, now = Date.now()) {
  const day = Game.questDateKey(now);
  const q = { day, done: {}, progress: {} };
  if (saved && saved.day === day) {
    if (Array.isArray(saved.done)) for (const id of saved.done) if (Game.QUEST_IDS.includes(id)) q.done[id] = true;
    if (saved.progress && typeof saved.progress === 'object') {
      for (const def of Game.QUESTS) {
        const v = Number(saved.progress[def.id]);
        if (Number.isFinite(v) && v > 0) q.progress[def.id] = Math.min(def.goal, Math.floor(v));
      }
    }
  }
  return q;
}
function questPublic(p) {
  return Game.QUESTS.map((def) => ({
    id: def.id, icon: def.icon, title: def.title, sub: def.sub,
    goal: def.goal, reward: def.reward,
    progress: Math.min(def.goal, (p.quests && p.quests.progress && p.quests.progress[def.id]) || 0),
    done: Boolean(p.quests && p.quests.done && p.quests.done[def.id]),
  }));
}
function sendQuest(p) {
  if (!p || !p.ws) return;
  send(p.ws, { t: 'quest', day: (p.quests && p.quests.day) || Game.questDateKey(), list: questPublic(p) });
}
/** 成就判定：全部基于已有行为，达成后发称号提示并推送 */
function checkAchievements(p) {
  if (!p || !Game.ACHIEVEMENTS) return;
  if (!Array.isArray(p.achievements)) p.achievements = [];
  let changed = false;
  const earn = (id) => {
    if (!Game.ACHIEVEMENTS[id] || p.achievements.includes(id)) return;
    p.achievements.push(id);
    changed = true;
    const def = Game.ACHIEVEMENTS[id];
    send(p.ws, { t: 'notice', text: `🏆 成就达成「${def.title}」· ${def.sub}` });
    broadcast({ t: 'fx', n: Date.now(), o: p.id, k: 'achieve', by: p.id, text: def.title }, { essential: true });
  };
  if (p.joinedAt) earn('first_step');
  const stamps = (p.stamps || []).length;
  if (stamps >= 5) earn('stamp5');
  if (stamps >= Game.STAMP_SPOTS.length) earn('all_stamps');
  const visited = p.visitedZones || new Set();
  if (visited.size >= Game.ZONE_IDS.length) earn('zones_all');
  const played = p.playedGames || new Set();
  if (played.size >= Object.keys(Game.MINIGAMES).length) earn('games_all');
  if (Object.values(p.npcAff || {}).some((a) => a >= 22)) earn('friend');
  if ((p.coins || 0) >= 100) earn('rich');
  if (new Set(p.items || []).size >= 10) earn('collector');
  const transits = p.transits || new Set();
  if (['n24', 'n12', 'n36'].every((id) => transits.has(id))) earn('commuter');
  if (transits.has('y01') && transits.has('y02')) earn('railfan');
  if (changed) { saveProfileOf(p); sendSocial(p); }
}
function sendSocial(p) {
  if (!p || !p.ws) return;
  send(p.ws, {
    t: 'social',
    npcAff: { ...(p.npcAff || {}) },
    signs: (p.signs || []).slice(),
    achievements: (p.achievements || []).slice(),
    daily: { ...(p.daily || {}) },
    bought: (p.bought || []).slice(),
    photos: (p.photos || []).slice(),
  });
}
/** 推进今夜委托；完成后自动发币并提示，跨天自动重置 */
function advanceQuest(p, id, n = 1) {
  if (!p || !p.quests) return;
  const def = Game.QUESTS.find((q) => q.id === id);
  if (!def) return;
  const now = Date.now();
  if (p.quests.day !== Game.questDateKey(now)) p.quests = freshQuests(null, now);
  if (p.quests.done[id]) return;
  const prev = Math.min(def.goal, p.quests.progress[id] || 0);
  const next = Math.min(def.goal, prev + Math.max(1, Math.floor(n)));
  if (next === prev) return;
  p.quests.progress[id] = next;
  if (next >= def.goal) {
    p.quests.done[id] = true;
    grantCoins(p, def.reward);
    send(p.ws, { t: 'notice', text: `✅ 今夜委托「${def.title}」完成 · 小镇币 +${def.reward}` });
    broadcast({ t: 'fx', n: now, o: id, k: 'quest', by: p.id, text: `完成委托：${def.title}` }, { essential: true });
  }
  saveProfileOf(p);
  sendQuest(p);
}

function publicProfile(p) {
  return { coins: Math.max(0, Math.floor(p.coins || 0)), stamps: (p.stamps || []).slice(), title: p.title || '', npcAff: { ...(p.npcAff || {}) } };
}
function sendProfile(p) {
  if (p && p.ws) send(p.ws, { t: 'me', ...publicProfile(p) });
}
function saveProfileOf(p) {
  if (!p || !p.profileKey) return;
  profiles[p.profileKey] = {
    coins: Math.max(0, Math.floor(p.coins || 0)), stamps: (p.stamps || []).slice(), title: p.title || '',
    npcAff: p.npcAff && Object.keys(p.npcAff).length ? { ...p.npcAff } : undefined,
    sign: Array.isArray(p.signs) ? p.signs.slice() : undefined,
    ach: Array.isArray(p.achievements) ? p.achievements.slice() : undefined,
    daily: p.daily ? { day: p.daily.day, claimed: Boolean(p.daily.claimed), streak: p.daily.streak || 0 } : undefined,
    bought: Array.isArray(p.bought) ? p.bought.slice() : undefined,
    photos: Array.isArray(p.photos) ? p.photos.slice(-24) : undefined,
    transit: p.transits && p.transits.size ? Array.from(p.transits).slice(0, 16) : undefined,
    quest: p.quests ? { day: p.quests.day, done: Object.keys(p.quests.done), progress: { ...p.quests.progress } } : undefined,
  };
  persistProfiles();
}
function loadProfileOf(p) {
  const saved = p.profileKey ? profiles[p.profileKey] : null;
  if (!saved || typeof saved !== 'object') return;
  p.coins = Number.isFinite(saved.coins) ? Math.max(0, Math.floor(saved.coins)) : 0;
  p.stamps = Array.isArray(saved.stamps) ? saved.stamps.filter((z) => Game.STAMP_SPOTS.some((sp) => sp.id === z)) : [];
  p.title = typeof saved.title === 'string' ? saved.title.slice(0, 24) : '';
  p.npcAff = {};
  if (saved.npcAff && typeof saved.npcAff === 'object') {
    for (const [k, v] of Object.entries(saved.npcAff)) {
      const n = Number(v);
      if (Game.NPC_CHAT[k] && Number.isFinite(n) && n > 0) p.npcAff[k] = Math.min(999, Math.floor(n));
    }
  }
  p.signs = Array.isArray(saved.sign) ? saved.sign.filter((x) => (Game.HONOR_TITLES || {})[x]).slice(0, 32) : [];
  p.achievements = Array.isArray(saved.ach) ? saved.ach.filter((x) => (Game.ACHIEVEMENTS || {})[x]).slice(0, 32) : [];
  p.bought = Array.isArray(saved.bought) ? saved.bought.slice(0, 64) : [];
  p.photos = Array.isArray(saved.photos) ? saved.photos.slice(-24) : [];
  p.transits = new Set(Array.isArray(saved.transit) ? saved.transit.slice(0, 16) : []);
  p.daily = saved.daily && saved.daily.day === Game.questDateKey()
    ? { day: saved.daily.day, claimed: Boolean(saved.daily.claimed), streak: Math.max(0, Math.floor(saved.daily.streak || 0)) }
    : { day: Game.questDateKey(), claimed: false, streak: 0 };
  p.quests = freshQuests(saved.quest);
}
function grantCoins(p, n) {
  if (!p || !(n > 0)) return;
  p.coins = Math.max(0, Math.floor(p.coins || 0)) + Math.floor(n);
  saveProfileOf(p);
  sendProfile(p);
}
/** 在某间可盖章的小屋里成功互动一次，就盖一枚章；集齐 6 枚获得称号 */
function maybeStamp(p, zone) {
  const spot = Game.STAMP_SPOTS.find((sp) => sp.id === zone);
  if (!spot || p.stamps.includes(zone)) return;
  p.stamps.push(zone);
  advanceQuest(p, 'q-stamp');
  const all = p.stamps.length >= Game.STAMP_SPOTS.length;
  if (all) p.title = Game.ALL_STAMP_TITLE;
  p.coins = Math.max(0, Math.floor(p.coins || 0)) + Game.COIN_REWARDS.stamp + (all ? Game.COIN_REWARDS.allStamps : 0);
  saveProfileOf(p);
  sendProfile(p);
  send(p.ws, {
    t: 'notice',
    text: `📍 集章 +1：${spot.icon} ${spot.label}（${p.stamps.length}/${Game.STAMP_SPOTS.length}）· 小镇币 +${Game.COIN_REWARDS.stamp}${all ? ` · 集齐！获得称号「${Game.ALL_STAMP_TITLE}」再 +${Game.COIN_REWARDS.allStamps}` : ''}`,
  });
}

function playerPublic(p) {
  return {
    id: p.id, name: p.name, color: p.color,
    x: p.x, y: p.y, dir: p.dir, umbrella: p.umbrella, score: p.score,
    zone: p.zone, sit: Boolean(p.sit), ride: p.ride ? { kind: p.ride.kind, bus: p.ride.bus || 0, line: p.ride.line || 0 } : null,
    admin: Boolean(p.admin), guest: Boolean(p.guest),
  };
}

const INTERACTABLES = new Map(Game.INTERACTABLES.map((it) => [it.id, it]));

function send(ws, obj) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  } catch {
    /* 忽略单连接发送异常，close 事件会做清理 */
  }
}

function broadcast(obj, { exceptId = null, essential = false } = {}) {
  const str = typeof obj === 'string' ? obj : JSON.stringify(obj);
  for (const c of wsClients) {
    if (!c.joined) continue;
    if (exceptId !== null && c.id === exceptId) continue;
    const ws = c.ws;
    if (ws.readyState !== WebSocket.OPEN) continue;
    // 慢客户端：状态快照可丢帧，避免内存被拖爆
    if (!essential && ws.bufferedAmount > 96 * 1024) continue;
    try {
      ws.send(str);
    } catch {
      /* noop */
    }
  }
}

function pushMessage(m, { save = true } = {}) {
  if (save) {
    messages.push(m);
    if (messages.length > MAX_HISTORY) messages.splice(0, messages.length - MAX_HISTORY);
    persistChat();
  }
  broadcast({ t: 'chat', m }, { essential: true });
}

// ---------------------------------------------------------------------------
// 管理员（口令进入，聊天框 / 指令管理）
// ---------------------------------------------------------------------------

function adminNotice(p, text) {
  send(p.ws, { t: 'chat', m: { sys: 1, adminNote: 1, text, ts: Date.now() } });
}

function findPlayerByQuery(query) {
  const s = String(query || '').trim();
  if (!s) return null;
  const raw = s.startsWith('#') ? s.slice(1) : s;
  if (/^\d+$/.test(raw)) {
    const hit = players.get(Number(raw));
    if (hit) return hit;
  }
  const bare = s.startsWith('@') ? s.slice(1) : s;
  for (const p of players.values()) if (p.name === bare) return p;
  const lower = bare.toLowerCase();
  for (const p of players.values()) if (p.name.toLowerCase() === lower) return p;
  return null;
}

/** 从「名字 + 附加参数」里按最长名字前缀匹配目标玩家，返回 [player, 剩余文本] */
function matchPlayerPrefix(rest) {
  const s = String(rest || '').trim();
  if (!s) return [null, ''];
  const byLen = [...players.values()].sort((a, b) => b.name.length - a.name.length);
  for (const p of byLen) {
    if (s === p.name) return [p, ''];
    if (s.startsWith(p.name) && /^[\s,，]/.test(s[p.name.length] || '')) return [p, s.slice(p.name.length).trim()];
  }
  const m = s.match(/^(\S+)\s*([\s\S]*)$/);
  return [findPlayerByQuery(m ? m[1] : s), (m && m[2] ? m[2] : '').trim()];
}

function findNearbySpot(zone, x, y) {
  const bounds = (Game.ZONES[zone] || Game.ZONES.street).bounds;
  const offsets = [
    [0, 0], [0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85],
    [0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85],
    [1.35, 0], [-1.35, 0], [0, 1.35], [0, -1.35], [1.35, 1.35], [-1.35, -1.35],
  ];
  const pad = 0.56;
  for (const [dx, dy] of offsets) {
    const nx = Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, x + dx));
    const ny = Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, y + dy));
    if (!Game.collidesIn(zone, nx, ny)) return { x: nx, y: ny };
  }
  return null;
}

function kickPlayer(target, text, banned = false) {
  if (!target || !target.ws) return;
  send(target.ws, { t: 'kicked', text, banned: Boolean(banned) });
  try { target.ws.close(4003, banned ? 'banned by admin' : 'kicked by admin'); } catch { /* noop */ }
}

function handleAdminCommand(p, raw, now) {
  const m = raw.match(/^\/([a-zA-Z]+)(?:\s+([\s\S]*))?$/);
  if (!m) { adminNotice(p, '指令格式不对，输入 /help 查看管理命令。'); return; }
  const cmd = m[1].toLowerCase();
  const rest = (m[2] || '').trim();

  switch (cmd) {
    case 'help': {
      adminNotice(p, '🛡 管理命令 ①：/who 在线名单 · /kick 名字 [原因] · /ban 名字 [分钟，0=本次营业] · /unban 名字或IP · /mute 名字 [分钟] · /unmute 名字');
      adminNotice(p, '🛡 管理命令 ②：/tp 名字 拉到身边 · /goto 名字 自己过去 · /announce 内容 全服公告 · /clear 清空聊天 · /lights 补满街角暖光');
      adminNotice(p, '🛡 登录设置 ③：/access open|password 口令|closed 进门方式 · /guest on|off 游客模式 · /config 查看登录设置');
      return;
    }
    case 'who':
    case 'list': {
      const list = [...players.values()].map((x) => `#${x.id} ${x.name}${x.admin ? '🛡' : x.guest ? '👤' : ''}(${Game.zoneLabel(x.zone)}${x.mutedUntil > now ? '·禁言' : ''})`).join(' · ');
      adminNotice(p, `🛡 在线 ${players.size}/${MAX_PLAYERS}：${list || '（空无一人）'}`);
      return;
    }
    case 'access': {
      const sp = rest.indexOf(' ');
      const action = (sp === -1 ? rest : rest.slice(0, sp)).toLowerCase();
      const tail = sp === -1 ? '' : rest.slice(sp + 1).trim();
      if (action === 'open') {
        room.access = 'open';
        saveRoomConfig();
        broadcast({ t: 'room', room: roomPublic() }, { essential: true });
        pushMessage({ sys: 1, text: `🔓 管理员 ${p.name} 把进入方式设为：开放进入`, ts: now });
        adminNotice(p, '已设为开放进入，所有人都可以进门。');
        return;
      }
      if (action === 'closed') {
        room.access = 'closed';
        saveRoomConfig();
        broadcast({ t: 'room', room: roomPublic() }, { essential: true });
        pushMessage({ sys: 1, text: `🌧 管理员 ${p.name} 把雨夜设为暂停营业（管理员可凭口令进门）`, ts: now });
        adminNotice(p, '已设为暂停营业：普通玩家和游客进不来，管理员仍可凭口令进门。');
        return;
      }
      if (action === 'password') {
        const pass = tail.replace(/\s+/g, ' ').trim().slice(0, 24);
        if (!pass && !room.roomPass) { adminNotice(p, '用法：/access password 你的口令（1~24 个字符）'); return; }
        room.access = 'password';
        if (pass) room.roomPass = pass;
        saveRoomConfig();
        broadcast({ t: 'room', room: roomPublic() }, { essential: true });
        pushMessage({ sys: 1, text: `🔐 管理员 ${p.name} 把进入方式设为：需要房间口令`, ts: now });
        adminNotice(p, `已设为口令进门，当前房间口令：${room.roomPass}（只告诉要来的人哦）。`);
        return;
      }
      adminNotice(p, '用法：/access open · /access password 口令 · /access closed');
      return;
    }
    case 'guest': {
      const v = rest.toLowerCase();
      if (v !== 'on' && v !== 'off') { adminNotice(p, `用法：/guest on|off（当前游客模式：${room.allowGuest ? '允许' : '禁止'}）`); return; }
      room.allowGuest = v === 'on';
      saveRoomConfig();
      broadcast({ t: 'room', room: roomPublic() }, { essential: true });
      pushMessage({
        sys: 1,
        text: room.allowGuest ? `👤 管理员 ${p.name} 打开了游客模式（游客可逛可互动，不能发言）` : `👤 管理员 ${p.name} 关闭了游客模式`,
        ts: now,
      });
      adminNotice(p, `游客模式已${room.allowGuest ? '开启' : '关闭'}。`);
      return;
    }
    case 'config':
    case 'room': {
      const list = [...players.values()];
      const admins = list.filter((x) => x.admin).length;
      const guests = list.filter((x) => x.guest && !x.admin).length;
      const members = list.length - admins - guests;
      adminNotice(p, `⚙ 登录设置：${roomAccessText()} · 游客模式：${room.allowGuest ? '允许' : '禁止'}${room.access === 'password' ? ` · 房间口令：${room.roomPass}` : ''}`);
      adminNotice(p, `👥 在线 ${players.size}/${MAX_PLAYERS}：正式玩家 ${members} · 游客 ${guests} · 管理员 ${admins}`);
      return;
    }
    case 'kick': {
      const [t, reason] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用 /who 看在线名单（重名/带空格的名字可写 #编号）。'); return; }
      if (t === p) { adminNotice(p, '不能把自己请出去哦，/help 看看别的命令。'); return; }
      const why = reason ? `（${reason.slice(0, 30)}）` : '';
      pushMessage({ sys: 1, text: `🛡 管理员 ${p.name} 把「${t.name}」请出了雨夜${why}`, ts: now });
      kickPlayer(t, `你被管理员 ${p.name} 请出了雨夜${why}，换个名字可以再进来。`, false);
      return;
    }
    case 'ban': {
      const [t, tail] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用法：/ban 名字 [分钟，0=本次营业]'); return; }
      if (t === p) { adminNotice(p, '不能封禁自己哦。'); return; }
      const parsed = /^\d+$/.test(tail) ? Number(tail) : NaN;
      const mins = Number.isFinite(parsed) ? Math.min(MAX_BAN_MINUTES, parsed) : 60;
      const until = mins === 0 ? 0 : now + mins * 60000;
      bans.set(t.ip, { name: t.name, until, at: now });
      const span = mins === 0 ? '本次营业期间' : `${mins} 分钟`;
      pushMessage({ sys: 1, text: `🛡 管理员 ${p.name} 把「${t.name}」挡在了门外（${span}）`, ts: now });
      kickPlayer(t, `你被管理员 ${p.name} 挡在了门外（${span}）。`, true);
      return;
    }
    case 'unban': {
      const q = rest.replace(/^@/, '').trim();
      if (!q) { adminNotice(p, '用法：/unban 名字或 IP'); return; }
      let hit = null;
      for (const [ip, b] of [...bans.entries()]) {
        if (ip === q || b.name === q) { bans.delete(ip); hit = b; }
      }
      adminNotice(p, hit ? `已解除「${hit.name}」的封禁，可以重新进门了。` : '没有找到对应的封禁记录。');
      return;
    }
    case 'mute': {
      const [t, tail] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用法：/mute 名字 [分钟，默认 10]'); return; }
      if (t === p) { adminNotice(p, '不能把自己禁言哦。'); return; }
      const parsed = /^\d+$/.test(tail) ? Number(tail) : NaN;
      const mins = Number.isFinite(parsed) ? Math.min(1440, Math.max(1, parsed)) : 10;
      t.mutedUntil = now + mins * 60000;
      send(t.ws, { t: 'notice', text: `🔇 你被管理员 ${p.name} 禁言了 ${mins} 分钟，先安静听会儿雨吧。` });
      pushMessage({ sys: 1, text: `🛡 管理员 ${p.name} 让「${t.name}」安静 ${mins} 分钟`, ts: now });
      adminNotice(p, `已禁言「${t.name}」${mins} 分钟。`);
      return;
    }
    case 'unmute': {
      const [t] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用法：/unmute 名字'); return; }
      t.mutedUntil = 0;
      send(t.ws, { t: 'notice', text: `🔊 管理员 ${p.name} 解除了你的禁言，可以说话啦。` });
      adminNotice(p, `已解除「${t.name}」的禁言。`);
      return;
    }
    case 'tp':
    case 'tphere': {
      const [t] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用法：/tp 名字（把 TA 拉到身边）'); return; }
      if (t === p) { adminNotice(p, '你就站在自己身边呀。'); return; }
      const spot = findNearbySpot(p.zone, p.x, p.y);
      if (!spot) { adminNotice(p, '你身边太挤了，换个位置再试试。'); return; }
      t.zone = p.zone;
      t.x = spot.x; t.y = spot.y;
      t.vx = 0; t.vy = 0; t.moving = false; t.sit = false; t.dir = 2;
      broadcast({
        t: 'zone', n: now, id: t.id, z: t.zone,
        x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100, dir: t.dir,
      }, { essential: true });
      send(t.ws, { t: 'notice', text: `✨ 管理员 ${p.name} 把你带到了 TA 身边。` });
      adminNotice(p, `已把「${t.name}」带到你身边。`);
      return;
    }
    case 'goto': {
      const [t] = matchPlayerPrefix(rest);
      if (!t) { adminNotice(p, '找不到这个玩家，用法：/goto 名字（自己飞到 TA 身边）'); return; }
      if (t === p) { adminNotice(p, '你就在这里呀。'); return; }
      const spot = findNearbySpot(t.zone, t.x, t.y);
      if (!spot) { adminNotice(p, `「${t.name}」身边太挤了，稍后再试。`); return; }
      p.zone = t.zone;
      p.x = spot.x; p.y = spot.y;
      p.vx = 0; p.vy = 0; p.moving = false; p.sit = false; p.dir = t.dir;
      p.zoneCooldownUntil = now + 350;
      broadcast({
        t: 'zone', n: now, id: p.id, z: p.zone,
        x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, dir: p.dir,
      }, { essential: true });
      adminNotice(p, `✨ 你来到了「${t.name}」身边。`);
      return;
    }
    case 'announce':
    case 'say': {
      const text = sanitizeChat(rest);
      if (!text) { adminNotice(p, '用法：/announce 公告内容'); return; }
      pushMessage({ sys: 1, adminSay: 1, text: `📢 管理员 ${p.name}：${text}`, ts: now });
      return;
    }
    case 'clear': {
      messages.length = 0;
      const fresh = { sys: 1, text: '🧹 聊天室被管理员清了清嗓，雨声还在继续。', ts: now };
      messages.push(fresh);
      persistChat();
      broadcast({ t: 'chatClear', m: fresh, by: p.name, n: now }, { essential: true });
      return;
    }
    case 'lights': {
      const used = new Set([...lights.values()].map((l) => l.spot));
      let added = 0;
      for (let i = 0; i < Game.LIGHT_SPOTS.length && lights.size < Game.WORLD.maxLights; i++) {
        if (used.has(i)) continue;
        const l = addLight(i);
        used.add(i);
        added += 1;
        broadcast({ t: 'light', l: [l.id, l.x, l.y] }, { essential: true });
      }
      adminNotice(p, added ? `✨ 已补上 ${added} 盏街角暖光。` : '街上的暖光已经够多了。');
      return;
    }
    default:
      adminNotice(p, `没有 /${cmd} 这条指令，输入 /help 查看管理命令。`);
  }
}

// ---------------------------------------------------------------------------
// 拾光（可收集物）
// ---------------------------------------------------------------------------

function spawnInitialLights() {
  const spots = [...Game.LIGHT_SPOTS.keys()];
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  for (const spot of spots.slice(0, Game.WORLD.maxLights)) addLight(spot);
}

function addLight(spot) {
  const [x, y] = Game.LIGHT_SPOTS[spot];
  const l = { id: nextLightId++, x, y, spot };
  lights.set(l.id, l);
  return l;
}

function scheduleLightRespawn(delay = 2600 + Math.floor(Math.random() * 3600)) {
  pendingSpawns += 1;
  const timer = setTimeout(() => {
    lightRespawnTimers.delete(timer);
    attemptRespawnLight(0);
  }, delay);
  lightRespawnTimers.add(timer);
  if (typeof timer.unref === 'function') timer.unref();
}

function attemptRespawnLight(attempt) {
  if (shuttingDown) { pendingSpawns = Math.max(0, pendingSpawns - 1); return; }
  if (lights.size >= Game.WORLD.maxLights) {
    pendingSpawns = Math.max(0, pendingSpawns - 1);
    return;
  }
  const used = new Set([...lights.values()].map((l) => l.spot));
  const candidates = [];
  for (let i = 0; i < Game.LIGHT_SPOTS.length; i++) {
    if (used.has(i)) continue;
    const [x, y] = Game.LIGHT_SPOTS[i];
    let tooClose = false;
    for (const p of players.values()) {
      if (p.zone !== 'street') continue;
      if (Math.hypot(p.x - x, p.y - y) < 1.4) { tooClose = true; break; }
    }
    if (!tooClose) candidates.push(i);
  }
  if (!candidates.length) {
    if (attempt < 5) {
      const timer = setTimeout(() => {
        lightRespawnTimers.delete(timer);
        attemptRespawnLight(attempt + 1);
      }, 1400);
      lightRespawnTimers.add(timer);
      if (typeof timer.unref === 'function') timer.unref();
      return;
    }
    // 玩家把刷新点都占住了：释放名额，稍后再排队
    pendingSpawns = Math.max(0, pendingSpawns - 1);
    const timer = setTimeout(() => {
      lightRespawnTimers.delete(timer);
      scheduleLightRespawn(0);
    }, 900);
    lightRespawnTimers.add(timer);
    if (typeof timer.unref === 'function') timer.unref();
    return;
  }
  const spot = candidates[Math.floor(Math.random() * candidates.length)];
  const l = addLight(spot);
  pendingSpawns = Math.max(0, pendingSpawns - 1);
  broadcast({ t: 'light', l: [l.id, l.x, l.y] }, { essential: true });
}

function collectLights(now) {
  if (!lights.size) return;
  const taken = [];
  for (const l of lights.values()) {
    let best = null;
    let bestD = Infinity;
    for (const p of players.values()) {
      if (p.zone !== 'street') continue;
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d <= Game.WORLD.collectRadius && d < bestD) { bestD = d; best = p; }
    }
    if (best) taken.push([l, best]);
  }
  for (const [l, p] of taken) {
    if (!lights.delete(l.id)) continue;
    p.score += 1;
    grantCoins(p, Game.COIN_REWARDS.light);
    broadcast({
      t: 'take',
      n: now,
      light: l.id,
      by: p.id,
      x: l.x,
      y: l.y,
      score: p.score,
      top: leaderboard(),
    }, { essential: true });
    scheduleLightRespawn();
  }
}

// ---------------------------------------------------------------------------
// 加入 / 离开
// ---------------------------------------------------------------------------

function aoiVisibleFor(p) {
  const cx = Math.floor(p.x / AOI_CELL), cy = Math.floor(p.y / AOI_CELL);
  const set = new Set();
  for (const q of players.values()) {
    if (Math.abs(Math.floor(q.x / AOI_CELL) - cx) <= AOI_RADIUS && Math.abs(Math.floor(q.y / AOI_CELL) - cy) <= AOI_RADIUS) set.add(q);
  }
  return set;
}

function joinRoom(c, msg) {
  if (c.joined) return;
  if (shuttingDown) { send(c.ws, { t: 'error', code: 'closing', text: '雨夜正在打烊，稍后再来。' }); return; }
  if (players.size >= MAX_PLAYERS) {
    send(c.ws, { t: 'full', max: MAX_PLAYERS });
    return;
  }
  const ban = activeBan(c.ip);
  if (ban) {
    send(c.ws, { t: 'error', code: 'banned', text: `你被管理员挡在了门外（${banRemainText(ban)}）。` });
    return;
  }
  const keyInput = typeof msg.adminKey === 'string' ? msg.adminKey.trim() : '';
  if (keyInput && !isAdminKey(keyInput)) {
    send(c.ws, { t: 'error', code: 'badAdminKey', text: '管理员口令不正确；普通玩家把口令留空即可。' });
    return;
  }
  const isAdmin = Boolean(keyInput) && isAdminKey(keyInput);
  const wantGuest = msg.guest === true || msg.guest === 1;
  // 管理员可忽略登录限制（暂停营业 / 房间口令 / 关闭游客）进门处理事务
  if (!isAdmin) {
    if (room.access === 'closed') {
      send(c.ws, { t: 'error', code: 'closed', text: '🌧 今晚雨夜暂停营业，改天再来。' });
      return;
    }
    if (room.access === 'password' && !roomPassOk(msg.roomPass)) {
      const given = typeof msg.roomPass === 'string' && msg.roomPass.trim();
      send(c.ws, { t: 'error', code: 'needPass', text: given ? '房间口令不对，再问问店主吧。' : '今晚进门需要房间口令。' });
      return;
    }
    if (wantGuest && !room.allowGuest) {
      send(c.ws, { t: 'error', code: 'guestDisabled', text: '管理员暂时关闭了游客模式，填个昵称正式进来吧。' });
      return;
    }
  }
  const isGuest = wantGuest && !isAdmin;
  const color = Game.COLORS[msg.color] ? msg.color : Game.DEFAULT_COLOR;
  const umbrella = msg.umbrella !== false;
  const [x, y] = pickSpawn();
  const typedName = sanitizeName(msg.name) || Game.randomGuestName();
  const baseName = isGuest ? `游客·${Game.randomGuestName()}` : typedName;
  const profileKey = isGuest ? '' : typedName.toLowerCase();

  const p = {
    id: c.id,
    ws: c.ws,
    ip: c.ip,
    name: uniqueName(baseName),
    color,
    x, y,
    vx: 0, vy: 0,
    dir: 2, // 面向镜头
    moving: false,
    umbrella,
    score: 0,
    zone: 'street', // 'street' | 'store'
    sit: false,
    ride: null, // 乘坐中的车：{ kind: 'bus', bus: 0|1 } | { kind: 'train' }
    items: [],
    coins: 0,
    stamps: [],
    title: '',
    npcAff: {},
    signs: [],
    achievements: [],
    bought: [],
    photos: [],
    visitedZones: new Set(['street']),
    playedGames: new Set(),
    transits: new Set(),
    followId: null,
    daily: { day: Game.questDateKey(), claimed: false, streak: 0 },
    npcTalkCooldown: 0,
    profileKey: '',
    mgCooldownUntil: 0,
    zoneCooldownUntil: 0,
    useCooldownUntil: 0,
    admin: isAdmin,
    guest: isGuest,
    mutedUntil: 0,
    adminCooldownUntil: 0,
    joinedAt: Date.now(),
    joined: true,
    chatCooldownUntil: 0,
    lastChatText: '',
    lastChatAt: 0,
    actionCooldownUntil: 0,
    tokens: 60,
    lastRefill: performance.now(),
    vis: new Set(),
    profileKey,
  };
  loadProfileOf(p);
  if (!p.quests) p.quests = freshQuests(null, Date.now());
  players.set(p.id, p);
  c.joined = true;
  c.player = p;

  // 首次欢迎包：只带出生点周围 AOI 内的玩家（自己一定在里面）
  const vis = aoiVisibleFor(p);
  vis.add(p);
  p.vis = new Set([...vis].map((q) => q.id));
  send(c.ws, {
    t: 'welcome',
    you: p.id,
    now: Date.now(),
    players: [...vis].map(playerPublic),
    lights: [...lights.values()].map((l) => [l.id, l.x, l.y]),
    messages,
    maxPlayers: MAX_PLAYERS,
    tick: TICK_MS,
    items: p.items,
    profile: publicProfile(p),
    admin: isAdmin,
    guest: isGuest,
    online: players.size,
    top: leaderboard(),
    room: roomPublic(),
    aoiCell: AOI_CELL,
    aoiRadius: AOI_RADIUS,
    quest: { day: p.quests.day, list: questPublic(p) },
    board: boardPublic(),
    social: {
      npcAff: { ...(p.npcAff || {}) },
      signs: (p.signs || []).slice(),
      achievements: (p.achievements || []).slice(),
      daily: { ...(p.daily || {}) },
      bought: (p.bought || []).slice(),
      photos: (p.photos || []).slice(),
    },
  });
  broadcast({ t: 'join', p: playerPublic(p), online: players.size, top: leaderboard() }, { exceptId: p.id, essential: true });
}

// ---------------------------------------------------------------------------
// 进出便利店 & 街区互动
// ---------------------------------------------------------------------------

function handleZone(c, msg) {
  if (!c.joined) return;
  const p = c.player;
  const now = Date.now();
  if (now < p.zoneCooldownUntil) return;
  const target = Game.zoneOf(msg.z);
  if (target === p.zone || !Game.ZONES[target]) return;

  // 所有房间都嵌在街区里（便利店 + 5 间小屋），正常进出靠行走穿过门洞（tick 中的 crossingZone）；
  // {t:'zone'} 是所有门的便捷通道（E 键 / 点击门），镜头飞入 / 飞出由客户端补间完成。
  if (target === 'street') {
    const door = Game.DOOR_BY_ZONE[p.zone];
    if (!door) return;
    if (Math.hypot(p.x - door.exit.x, p.y - door.exit.y) > door.exit.r + 0.35) return;
    p.zone = 'street';
    p.x = door.outside.x;
    p.y = door.outside.y + (door.zone === 'store' ? 0.45 : 0); // 便利店门槛外一点，避免立刻被拉回
    p.dir = 3; // 面朝门外
  } else {
    if (p.zone !== 'street') return;
    const door = Game.DOOR_BY_ZONE[target];
    if (!door) return;
    if (Math.hypot(p.x - door.outside.x, p.y - door.outside.y) > door.radius + 0.45) return;
    p.zone = target;
    p.x = door.spawn[0];
    p.y = door.spawn[1];
    p.dir = 7; // 面朝店内
  }
  p.vx = 0; p.vy = 0; p.moving = false; p.sit = false;
  p.zoneCooldownUntil = now + 400;
  if (p.visitedZones) p.visitedZones.add(p.zone);
  checkAchievements(p);
  broadcast({ t: 'zone', n: now, id: p.id, z: p.zone, x: p.x, y: p.y, dir: p.dir }, { essential: true });
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function giveItem(p, it, pool, now) {
  if (p.items.length >= Game.MAX_ITEMS) {
    send(p.ws, { t: 'notice', text: '口袋装不下啦，先在心里回味一下吧。' });
    return;
  }
  const list = Game.ITEM_POOLS[pool];
  if (!list || !list.length) return;
  const itemId = pickRandom(list);
  const item = Game.ITEMS[itemId];
  if (!item) return;
  p.items.push(itemId);
  advanceQuest(p, 'q-taste');
  send(p.ws, { t: 'inv', items: p.items });
  broadcast({ t: 'fx', n: now, o: it.id, k: 'item', by: p.id, item: itemId }, { essential: true });
  send(p.ws, { t: 'notice', text: `${item.icon} 拿到了「${item.name}」，已放进口袋。` });
  // 夜市开摊事件期间，夜市小摊 / 烤肠摊 / 河堤夜市摊位多送几枚小镇币
  const marketStall = it.kind === 'stall' || it.kind === 'nightmarket' || NM_STALL_KINDS.has(it.kind);
  if (marketStall && Game.townEventAt(now).kind === 'market') {
    grantCoins(p, Game.COIN_REWARDS.marketBonus);
    send(p.ws, { t: 'notice', text: `🏮 夜市开摊加成：小镇币 +${Game.COIN_REWARDS.marketBonus}` });
  }
}

function nextBusMinutes(now) {
  // 夜班 N24：每 7 分钟一班（真实时刻表留作彩蛋）
  return 7 - (Math.floor(now / 60000) % 7);
}

// ---------------------------------------------------------------------------
// 真实乘车：站台等车 → 车停靠时按 E 上车 → 坐在车上随车移动 → 到站按 E 下车
// 车次位置完全由共享时刻表（Game.busPose / Game.trainPose）按服务器时钟算出，
// 服务端不再把人瞬移，只负责校验「车确实停在这个站」并把乘客位置绑在车上。
// ---------------------------------------------------------------------------

function stopLabel(id) {
  const it = INTERACTABLES.get(id);
  return it ? it.label : id;
}

function boardBus(p, it, now) {
  if (p.ride) return;
  const lineIndex = Game.busLineOfStop(it.id);
  const line = Game.BUS_LINES[lineIndex];
  const at = Game.busAtStop(now, it.id, lineIndex);
  if (!at) {
    const eta = Game.busEta(now, it.id, lineIndex);
    const wait = eta == null ? null : Math.max(1, Math.ceil(eta));
    send(p.ws, { t: 'notice', text: wait == null ? `🚌 ${line.short} 还在路上跑，稍等一会儿。` : `🚌 ${line.short} 还没进站，约 ${wait} 秒后到站，在站牌下等一会儿吧。` });
    return;
  }
  p.ride = { kind: 'bus', bus: at.index, line: lineIndex, lastStop: it.id };
  advanceQuest(p, 'q-ride');
  markTransit(p, line.id);
  p.vx = 0; p.vy = 0; p.moving = false; p.sit = false; p.dir = 2;
  const pose = Game.ridePose(p.ride, now);
  if (pose) { p.x = pose.x; p.y = pose.z; }
  broadcast({ t: 'fx', n: now, o: it.id, k: 'bus', by: p.id }, { essential: true });
  send(p.ws, { t: 'ride', on: true, kind: 'bus', bus: at.index, line: lineIndex, stop: it.id, next: at.nextStop });
  send(p.ws, { t: 'notice', text: `🚌 上了 ${line.label}，下一站：${stopLabel(at.nextStop)}。坐稳，到站按 E 下车。` });
}

function boardTrain(p, it, now) {
  if (p.ride) return;
  const isY2 = it.kind === 'train2';
  const at = isY2 ? Game.trainAtStop2(now, it.id) : Game.trainAtStop(now, it.id);
  if (!at) {
    const eta = isY2 ? Game.trainEta2(now, it.id) : Game.trainEta(now, it.id);
    const wait = eta == null ? null : Math.max(1, Math.ceil(eta));
    const name = isY2 ? 'Y02 老仓支线' : 'Y01 夜班慢车';
    send(p.ws, { t: 'notice', text: wait == null ? `🚆 ${name} 还在铁道上跑，稍等一会儿。` : `🚆 ${name}约 ${wait} 秒后进站，在站台黄线内等一会儿吧。` });
    return;
  }
  p.ride = { kind: isY2 ? 'train2' : 'train', lastStop: it.id };
  advanceQuest(p, 'q-ride');
  markTransit(p, isY2 ? 'y02' : 'y01');
  p.vx = 0; p.vy = 0; p.moving = false; p.sit = false; p.dir = 2;
  const pose = Game.ridePose(p.ride, now);
  if (pose) { p.x = pose.x; p.y = pose.z; }
  broadcast({ t: 'fx', n: now, o: it.id, k: isY2 ? 'train2' : 'train', by: p.id }, { essential: true });
  send(p.ws, { t: 'ride', on: true, kind: p.ride.kind, stop: it.id, next: at.nextStop });
  send(p.ws, { t: 'notice', text: `🚆 上了 ${isY2 ? 'Y02 老仓支线' : 'Y01 夜班慢车'}，下一站：${stopLabel(at.nextStop)}。坐稳，到站按 E 下车。` });
}

/** 乘车打卡：坐遍三条公交 / 两班慢车解锁成就与称号 */
function markTransit(p, lineId) {
  if (!p.transits) p.transits = new Set();
  p.transits.add(lineId);
  checkAchievements(p);
  sendSocial(p);
}

function alightVehicle(p, now) {
  if (!p.ride) return;
  const pose = Game.ridePose(p.ride, now);
  const icon = p.ride.kind === 'bus' ? '🚌' : '🚆';
  if (!pose || !pose.atStop) {
    const nextLabel = pose ? stopLabel(pose.nextStop) : '下一站';
    const eta = pose ? Math.max(1, Math.ceil(pose.eta)) : 0;
    send(p.ws, { t: 'notice', text: `${icon} 车还在开，坐稳啦～下一站：${nextLabel}（约 ${eta} 秒）。` });
    return;
  }
  const stopIt = INTERACTABLES.get(pose.atStop);
  const label = stopIt ? stopIt.label : pose.atStop;
  const arrive = stopIt && stopIt.arrive ? stopIt.arrive : [p.x, p.y];
  p.ride = null;
  p.zone = 'street';
  p.sit = false;
  p.x = arrive[0];
  p.y = arrive[1];
  p.vx = 0; p.vy = 0; p.moving = false; p.dir = 2;
  p.zoneCooldownUntil = now + 400;
  send(p.ws, { t: 'ride', on: false });
  send(p.ws, { t: 'notice', text: `${icon} 在「${label}」下车。雨大路滑，慢点走。` });
  broadcast({
    t: 'zone', n: now, id: p.id, z: 'street',
    x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, dir: p.dir,
  }, { essential: true });
}

const NM_STALL_KINDS = new Set(['takoyaki', 'squid', 'lengmian', 'tofu', 'tongsui', 'chaofen', 'juice', 'sweetpotato', 'oden', 'corn']);

function handleUse(c, msg) {
  if (!c.joined) return;
  const p = c.player;
  const now = Date.now();
  if (now < p.useCooldownUntil) return;
  const it = INTERACTABLES.get(msg.id);
  if (!it || it.zone !== p.zone) return;
  if (Math.hypot(p.x - it.x, p.y - it.y) > it.r + 0.35) return;
  p.useCooldownUntil = now + 420;
  maybeStamp(p, it.zone);

  switch (it.kind) {
    case 'notice': {
      send(p.ws, { t: 'board', entries: boardPublic() });
      send(p.ws, { t: 'notice', text: '📋 公告栏可以留下便签了：写一句给今晚路过的人。' });
      break;
    }
    case 'sit': {
      const B = Game.SIT_SPOTS[it.id] || Game.BENCH_SPOT;
      if (p.sit) {
        p.sit = false;
        p.x = B.standX; p.y = B.standY; p.dir = B.dir;
        send(p.ws, { t: 'notice', text: '起身，继续在雨里散步。' });
      } else {
        p.sit = true;
        p.x = B.sitX; p.y = B.sitY; p.dir = B.dir;
        p.vx = 0; p.vy = 0; p.moving = false;
        send(p.ws, { t: 'notice', text: '你在长椅上坐下，看了一会儿雨。' });
      }
      broadcast({ t: 'fx', n: now, o: it.id, k: 'sit', by: p.id, on: p.sit, sp: it.id }, { essential: true });
      break;
    }
    case 'traffic': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'traffic', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: '🚦 行人灯亮起绿灯，可以过马路啦。' });
      break;
    }
    case 'hydrant': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'hydrant', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: '🚰 哗——消防栓喷出一道小水柱。' });
      break;
    }
    case 'scooter': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'scooter', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: '🛵 嘀嘀——外卖摩托的喇叭在雨里响了两声。' });
      break;
    }
    case 'tree': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'tree', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: '🌳 树叶沙沙，落下一阵雨珠。' });
      break;
    }
    case 'bus': {
      if (it.next) {
        // N24 环线站台：车停靠在站里才能上车（停靠 2.8 秒），否则提示还要等多久
        boardBus(p, it, now);
        break;
      }
      broadcast({ t: 'fx', n: now, o: it.id, k: 'bus', by: p.id }, { essential: true });
      const mins = nextBusMinutes(now);
      send(p.ws, { t: 'notice', text: mins == null ? '🚌 夜班 N24 已经收车了，末班 02:30。' : `🚌 夜班 N24，下一班约 ${mins} 分钟后到站（末班 02:30）。` });
      break;
    }
    case 'train':
    case 'train2': {
      // 慢车站台：车停在站里才能上车；上车后随车行驶，到站按 E 下车
      boardTrain(p, it, now);
      break;
    }
    case 'minigame': {
      // 客户端收到 mg 后弹出小游戏；成绩由 {t:'minigame'} 上报结算
      send(p.ws, { t: 'mg', id: it.id });
      broadcast({ t: 'fx', n: now, o: it.id, k: 'flavor', by: p.id }, { essential: true });
      break;
    }
    case 'knock': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'knock', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: pickRandom(Game.FLAVOR_LINES.knock) });
      break;
    }
    case 'clerk': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'clerk', by: p.id, text: pickRandom(Game.CLERK_LINES) }, { essential: true });
      break;
    }
    case 'jukebox': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'jukebox', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: '🎵 点歌机亮起暖黄的灯，放起一首雨夜小调。' });
      break;
    }
    case 'read':
    case 'umbrella': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'flavor', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: pickRandom(Game.FLAVOR_LINES[it.kind]) });
      break;
    }
    case 'wish': {
      // 广场喷泉许愿：复用洒水粒子特效，在喷泉坐标喷起一小簇水花
      broadcast({ t: 'fx', n: now, o: it.id, k: 'hydrant', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: pickRandom(Game.FLAVOR_LINES.wish) });
      break;
    }
    case 'stall': {
      // 夜市小摊：老板塞给你一份热乎的小吃
      giveItem(p, it, 'hot', now);
      break;
    }
    case 'diner':
    case 'intercom':
    case 'netcafe':
    case 'flower':
    case 'notice':
    case 'pond':
    case 'subway':
    case 'postbox':
    case 'cat':
    case 'laundry':
    case 'ferry':
    case 'pier':
    case 'telescope':
    case 'townhall':
    case 'school':
    case 'gas':
    case 'barber':
    case 'oldwarehouse':
    case 'inn':
    case 'firestation':
    case 'netcafehall':
    case 'bakeryhall':
    case 'stationhall':
    case 'innhall':
    case 'busker':
    case 'rooftopTank':
    case 'rooftopView':
    case 'metroGate':
    case 'metroBoard':
    case 'bathhouse':
    case 'librarySign':
    case 'flowerSign':
    case 'warehouseSign':
    case 'towerSign':
    case 'aquaSign':
    case 'arcadeSign':
    case 'teahouseSign':
    case 'garageSign': {
      broadcast({ t: 'fx', n: now, o: it.id, k: 'flavor', by: p.id }, { essential: true });
      send(p.ws, { t: 'notice', text: pickRandom(Game.FLAVOR_LINES[it.kind] || Game.FLAVOR_LINES.read) });
      break;
    }
    case 'vend':
    case 'crate':
    case 'fridge':
    case 'ice':
    case 'hot':
    case 'bento':
    case 'coffee':
    case 'snack':
    case 'noodle':
    case 'gacha':
    case 'cinema':
    case 'records':
    case 'lantern':
    case 'library':
    case 'clinic':
    case 'busstation':
    case 'nightmarket':
    case 'bakery':
    case 'station':
    case 'oldmarket':
    case 'dinerRoom':
    case 'netcafeRoom':
    case 'bakeryRoom':
    case 'stationRoom':
    case 'innRoom':
    case 'takoyaki':
    case 'squid':
    case 'lengmian':
    case 'tofu':
    case 'tongsui':
    case 'chaofen':
    case 'juice':
    case 'sweetpotato':
    case 'oden':
    case 'corn':
    case 'karaokeRoom':
    case 'rooftopRoom':
    case 'metroRoom':
    case 'bathDesk':
    case 'bathPool':
    case 'bathShop':
    case 'libDesk':
    case 'libCard':
    case 'libShelf':
    case 'flowerShop':
    case 'warehouseCrate':
    case 'warehouseDesk':
    case 'towerDesk':
    case 'towerView':
    case 'aquaTicket':
    case 'aquaTank':
    case 'aquaShop':
    case 'fishing':
    case 'arcadeCabinet':
    case 'arcadeClaw':
    case 'teaCounter':
    case 'teaShelf':
    case 'garageTool':
    case 'garageLift': {
      giveItem(p, it, it.kind, now);
      break;
    }
    default:
      break;
  }
}

function leaveRoom(c, reason = 'left') {
  const p = c.player;
  if (!p || !c.joined) return;
  if (p.rideTimer) { clearTimeout(p.rideTimer); p.rideTimer = null; }
  players.delete(p.id);
  c.joined = false;
  c.player = null;
  broadcast({ t: 'leave', id: p.id, online: players.size, top: leaderboard() }, { essential: true });
}

function getIp(req) {
  if (TRUST_PROXY) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff;
  }
  return (req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}

// ---------------------------------------------------------------------------
// WebSocket
// ---------------------------------------------------------------------------

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });

server.on('upgrade', (req, socket, head) => {
  let pathname = '';
  try {
    pathname = new URL(req.url || '/', 'http://localhost').pathname;
  } catch {
    socket.destroy();
    return;
  }
  if (pathname !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  if (shuttingDown) {
    socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const ip = getIp(req);
  const count = ipConns.get(ip) || 0;
  if (count >= MAX_CONN_PER_IP) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req, ip);
  });
});

wss.on('connection', (ws, req, ip) => {
  ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
  const c = {
    ws,
    ip,
    id: nextPlayerId++,
    joined: false,
    player: null,
    alive: true,
    connectedAt: Date.now(),
    joinDeadline: setTimeout(() => {
      if (!c.joined) { try { ws.close(4001, 'join timeout'); } catch { /* noop */ } }
    }, 15000),
  };
  if (typeof c.joinDeadline.unref === 'function') c.joinDeadline.unref();
  wsClients.add(c);

  ws.on('pong', () => { c.alive = true; });

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    if (data.length > 4096) return;
    const nowPerf = performance.now();
    // 令牌桶：正常客户端约 1~10 条/秒，25/s 的补充速率足够宽裕
    const elapsed = Math.max(0, nowPerf - c.lastRefill);
    c.tokens = Math.min(60, c.tokens + (elapsed / 1000) * 25);
    c.lastRefill = nowPerf;
    if (c.tokens < 1) return;
    c.tokens -= 1;

    let msg;
    try {
      msg = JSON.parse(data.toString('utf8'));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    switch (msg.t) {
      case 'join': {
        joinRoom(c, msg);
        break;
      }
      case 'ping': {
        send(ws, { t: 'pong', c: typeof msg.c === 'number' ? msg.c : 0, s: Date.now() });
        break;
      }
      case 'in': {
        if (!c.joined) return;
        const p = c.player;
        if (p.ride) return; // 坐在车上时不受移动输入影响
        const v = Game.normalizeInput(msg.x, msg.y);
        if (!v) return;
        if ((v[0] || v[1]) && p.followId) p.followId = null; // 手动移动即取消跟随
        p.vx = v[0];
        p.vy = v[1];
        if (v[0] || v[1]) {
          p.dir = Game.dirIndexFromVec(v[0], v[1]);
          if (p.sit) {
            // 一走动就起身：座位在长椅碰撞体里，先站到椅子前沿的空地
            p.sit = false;
            if (Game.collidesIn(p.zone, p.x, p.y)) {
              const spot = Game.sitSpotFor(p.x, p.y);
              p.x = spot.standX;
              p.y = spot.standY;
            }
          }
        }
        break;
      }
      case 'umbrella': {
        if (!c.joined) return;
        c.player.umbrella = Boolean(msg.on);
        break;
      }
      case 'zone': {
        handleZone(c, msg);
        break;
      }
      case 'ride': {
        if (!c.joined) return;
        if (msg.a === 'off') alightVehicle(c.player, Date.now());
        break;
      }
      case 'use': {
        handleUse(c, msg);
        break;
      }
      case 'minigame': {
        if (!c.joined) return;
        const p = c.player;
        const now = Date.now();
        if (now < p.mgCooldownUntil) return;
        const it = INTERACTABLES.get(msg.id);
        if (!it || it.kind !== 'minigame' || !Game.MINIGAMES[it.id] || it.zone !== p.zone) return;
        if (Math.hypot(p.x - it.x, p.y - it.y) > it.r + 0.7) return;
        const mg = Game.MINIGAMES[it.id];
        const hits = Math.max(0, Math.min(mg.rounds, Math.round(Number(msg.hits) || 0)));
        if (hits >= 2 && p.playedGames) p.playedGames.add(it.id);
        p.mgCooldownUntil = now + 3500;
        if (hits >= 2) advanceQuest(p, 'q-play');
        if (hits <= 0) {
          send(p.ws, { t: 'notice', text: '手滑了一下，再试一次吧～' });
          send(p.ws, { t: 'mgdone', id: it.id, hits: 0, coins: 0 });
          return;
        }
        const coins = hits * Game.COIN_REWARDS.minigamePerHit;
        grantCoins(p, coins);
        broadcast({ t: 'fx', n: now, o: it.id, k: 'reward', by: p.id, text: `+${coins} 小镇币` }, { essential: true });
        p.title = p.title || '';
        // 钓鱼小游戏额外给一条鱼；宠物伙伴购买后由客户端渲染跟班
        if (it.id === 'mg-angle' && hits >= 2 && p.items.length < Game.MAX_ITEMS) {
          const pool = Game.ITEM_POOLS.fishing;
          const fish = pool[Math.floor(Math.random() * pool.length)];
          p.items.push(fish);
          send(p.ws, { t: 'inv', items: p.items });
          send(p.ws, { t: 'notice', text: `🎣 钓到了「${Game.ITEMS[fish].name}」，已放进口袋！` });
        }
        send(p.ws, { t: 'notice', text: `🎮 ${mg.title} 完成 ${hits}/${mg.rounds}，获得 ${coins} 枚小镇币。` });
        send(p.ws, { t: 'mgdone', id: it.id, hits, coins });
        break;
      }
      case 'emote': {
        if (!c.joined) return;
        const p = c.player;
        const now = Date.now();
        if (!Game.EMOTE_IDS.includes(msg.e) || now < p.actionCooldownUntil) return;
        p.actionCooldownUntil = now + 450;
        broadcast({ t: 'emote', n: now, id: p.id, e: msg.e }, { essential: true });
        break;
      }
      case 'act': {
        // 玩家互动：击掌 / 共舞 / 跟随（同区域 4 步内）
        if (!c.joined) return;
        const p = c.player;
        const act = String(msg.a || '');
        if (!Game.ACT_IDS.includes(act)) return;
        const now = Date.now();
        if (now < (p.actionCooldownUntil || 0)) return;
        const to = players.get(Number(msg.to));
        if (!to || to.id === p.id || p.zone !== to.zone || Math.hypot(p.x - to.x, p.y - to.y) > Game.ACT_RANGE) {
          send(p.ws, { t: 'notice', text: '走近一点（4 步内）再互动吧。' });
          return;
        }
        p.actionCooldownUntil = now + 600;
        if (act === 'follow') {
          // 再点一次取消跟随
          p.followId = p.followId === to.id ? null : to.id;
          send(p.ws, { t: 'notice', text: p.followId ? `👣 你开始跟随 ${to.name}。` : '👣 你停止了跟随。' });
        }
        const def = Game.PLAYER_ACTS[act];
        broadcast({ t: 'act', n: now, by: p.id, to: to.id, a: act, icon: def.icon }, { essential: true });
        break;
      }
      case 'boardpost': {
        if (!c.joined) return;
        const p = c.player;
        const now = Date.now();
        if (p.guest) { send(p.ws, { t: 'notice', text: '👤 游客可以在公告栏看看，留言请先用昵称进门。' }); return; }
        if (p.mutedUntil > now) { send(p.ws, { t: 'notice', text: '🔇 被禁言的时候先别留言啦。' }); return; }
        if (now < (p.boardCooldownUntil || 0)) return;
        p.boardCooldownUntil = now + 3000;
        const clean = cleanBoardEntry({ id: p.id, name: p.name, text: msg.text, ts: now });
        if (!clean) return;
        boardNotes.push(clean);
        if (boardNotes.length > Game.BOARD_MAX_ENTRIES) boardNotes.splice(0, boardNotes.length - Game.BOARD_MAX_ENTRIES);
        persistBoard();
        broadcast({ t: 'boardnew', entry: clean }, { essential: true });
        advanceQuest(p, 'q-note');
        send(p.ws, { t: 'notice', text: '📋 便签贴好了，路过的人都能看到。' });
        break;
      }
      case 'gift': {
        if (!c.joined) return;
        const p = c.player;
        const to = players.get(Number(msg.to));
        const itemId = String(msg.item || '');
        if (!to || to.id === p.id || !Game.ITEMS[itemId]) return;
        if (p.zone !== to.zone || Math.hypot(p.x - to.x, p.y - to.y) > Game.GIFT_RANGE) {
          send(p.ws, { t: 'notice', text: '🎁 对方走远啦，走近一点（7 步内）再送吧。' });
          return;
        }
        if (p.giftCooldownUntil && Date.now() < p.giftCooldownUntil) return;
        const idx = p.items.indexOf(itemId);
        if (idx < 0) { send(p.ws, { t: 'notice', text: '口袋里已经没有这件东西了。' }); return; }
        if (to.items.length >= Game.MAX_ITEMS) { send(p.ws, { t: 'notice', text: '对方的口袋装满啦。' }); return; }
        p.giftCooldownUntil = Date.now() + 800;
        p.items.splice(idx, 1);
        to.items.push(itemId);
        send(p.ws, { t: 'inv', items: p.items });
        send(to.ws, { t: 'inv', items: to.items });
        send(p.ws, { t: 'notice', text: `🎁 你把「${Game.ITEMS[itemId].name}」送给了 ${to.name}。` });
        send(to.ws, { t: 'notice', text: `🎁 ${p.name} 送你一件「${Game.ITEMS[itemId].name}」，已放进口袋。` });
        broadcast({ t: 'fx', n: Date.now(), o: to.id, k: 'gift', by: p.id, item: itemId }, { essential: true });
        break;
      }
      case 'npctalk': {
        // 走近 NPC 深聊：每次对话 +1 好感（10 秒冷却），解锁阶段台词
        if (!c.joined) return;
        const p = c.player;
        const npcId = String(msg.id || '');
        if (!Game.NPC_CHAT[npcId]) return;
        const npc = Game.NPCS.find((n) => n.id === npcId);
        if (!npc || p.zone !== npc.zone) return;
        const pose = Game.npcPose(npc, Date.now());
        if (Math.hypot(p.x - pose.x, p.y - pose.y) > Game.NPC_GIFT_RANGE) {
          send(p.ws, { t: 'notice', text: '💬 走近一点再和对方聊聊吧。' });
          return;
        }
        const now = Date.now();
        if (now < (p.npcTalkCooldown || 0)) return;
        p.npcTalkCooldown = now + 10000;
        const aff = Math.min(999, (p.npcAff[npcId] || 0) + 1);
        p.npcAff[npcId] = aff;
        const stage = Game.npcStage(aff);
        const lines = Game.npcChatLines(npcId, aff);
        const line = lines[Math.floor(Math.random() * lines.length)];
        send(p.ws, { t: 'npcdialog', id: npcId, name: npc.name, text: line, aff, stage: stage.name });
        sendSocial(p);
        saveProfileOf(p);
        checkAchievements(p);
        break;
      }
      case 'npcgift': {
        // 送礼物给 NPC：喜欢的 +3，其他 +1，好感提升解锁专属台词
        if (!c.joined) return;
        const p = c.player;
        const npcId = String(msg.id || '');
        const itemId = String(msg.item || '');
        const chat = Game.NPC_CHAT[npcId];
        if (!chat || !Game.ITEMS[itemId]) return;
        const npc = Game.NPCS.find((n) => n.id === npcId);
        if (!npc || p.zone !== npc.zone) return;
        const pose = Game.npcPose(npc, Date.now());
        if (Math.hypot(p.x - pose.x, p.y - pose.y) > Game.NPC_GIFT_RANGE) {
          send(p.ws, { t: 'notice', text: '🎁 走近一点再送礼物吧。' });
          return;
        }
        const idx = p.items.indexOf(itemId);
        if (idx < 0) { send(p.ws, { t: 'notice', text: '口袋里没有这件东西了。' }); return; }
        p.items.splice(idx, 1);
        send(p.ws, { t: 'inv', items: p.items });
        const liked = chat.likes.includes(itemId);
        const gain = liked ? 3 : 1;
        const aff = Math.min(999, (p.npcAff[npcId] || 0) + gain);
        p.npcAff[npcId] = aff;
        const stage = Game.npcStage(aff);
        send(p.ws, { t: 'notice', text: `🎁 ${npc.name} ${liked ? '很喜欢' : '收下'}「${Game.ITEMS[itemId].name}」· 好感 +${gain}（${stage.name}）` });
        broadcast({ t: 'fx', n: Date.now(), o: npcId, k: 'gift', by: p.id, item: itemId }, { essential: true });
        sendSocial(p);
        saveProfileOf(p);
        checkAchievements(p);
        break;
      }
      case 'buy': {
        // 小镇币兑换：称号 / 伞皮肤 / 礼物盒，形成经济闭环
        if (!c.joined) return;
        const p = c.player;
        const id = String(msg.id || '');
        const def = Game.SHOP_ITEMS[id];
        if (!def) return;
        if ((p.bought || []).includes(id)) { send(p.ws, { t: 'notice', text: '这个已经兑换过啦。' }); return; }
        if ((p.coins || 0) < def.cost) { send(p.ws, { t: 'notice', text: `小镇币不够，还差 ${def.cost - (p.coins || 0)} 枚。` }); return; }
        p.coins = Math.max(0, Math.floor(p.coins)) - def.cost;
        if (!Array.isArray(p.bought)) p.bought = [];
        p.bought.push(id);
        if (def.kind === 'title' && def.title) {
          if (!p.signs) p.signs = [];
          if (!p.signs.includes(id)) p.signs.push(id);
          p.title = def.title;
        }
        if (def.kind === 'item' && def.item) {
          if (p.items.length < Game.MAX_ITEMS) { p.items.push(def.item); send(p.ws, { t: 'inv', items: p.items }); }
          else { p.coins += def.cost; p.bought.pop(); send(p.ws, { t: 'notice', text: '口袋满了，先腾个位置再来兑换。' }); return; }
        }
        sendProfile(p);
        sendSocial(p);
        saveProfileOf(p);
        send(p.ws, { t: 'notice', text: `🛒 兑换「${def.name}」成功 · 小镇币 -${def.cost}` });
        broadcast({ t: 'fx', n: Date.now(), o: p.id, k: 'reward', by: p.id, text: `兑换 ${def.name}` }, { essential: true });
        break;
      }
      case 'daily': {
        // 每日签到：按北京时间刷新，连续天数递增奖励
        if (!c.joined) return;
        const p = c.player;
        const today = Game.questDateKey();
        if (!p.daily) p.daily = { day: today, claimed: false, streak: 0 };
        if (p.daily.day !== today) {
          const yesterday = new Date(Date.now() - 86400000 + 8 * 3600000).toISOString().slice(0, 10);
          p.daily.streak = p.daily.day === yesterday ? (p.daily.streak || 0) + 1 : 1;
          p.daily.day = today;
          p.daily.claimed = false;
        }
        if (!p.daily.streak) p.daily.streak = 1;
        if (p.daily.claimed) { send(p.ws, { t: 'notice', text: '今天已经签到过啦，明天再来～' }); return; }
        p.daily.claimed = true;
        const rewards = Game.DAILY_REWARDS;
        const reward = rewards[Math.min(Math.max(0, p.daily.streak - 1), rewards.length - 1)];
        grantCoins(p, reward);
        sendSocial(p);
        saveProfileOf(p);
        send(p.ws, { t: 'notice', text: `📅 连续签到第 ${p.daily.streak} 天 · 小镇币 +${reward}` });
        break;
      }
      case 'photo': {
        // 拍照登记：把拍摄场景与时间存入相册（明信片收藏册）
        if (!c.joined) return;
        const p = c.player;
        const spot = String(msg.spot || 'street').slice(0, 24);
        if (!Array.isArray(p.photos)) p.photos = [];
        p.photos.push({ spot, ts: Number(msg.ts) || Date.now() });
        if (p.photos.length > 24) p.photos.splice(0, p.photos.length - 24);
        sendSocial(p);
        saveProfileOf(p);
        checkAchievements(p);
        break;
      }
      case 'eventhelp': {
        // 参与全服事件：夜市摆摊 / 点亮烟花 / 抢修电路，累计达标全员奖励
        if (!c.joined) return;
        const p = c.player;
        const now = Date.now();
        const { ev, key } = currentEventKey(now);
        if (!ev || !Game.EVENT_TASKS[ev.kind]) { send(p.ws, { t: 'notice', text: '现在没有需要帮忙的小镇事件。' }); return; }
        if (p.eventCooldownUntil && now < p.eventCooldownUntil) return;
        p.eventCooldownUntil = now + Game.EVENT_COOLDOWN;
        let st = eventProgress.get(key);
        if (!st) { st = { count: 0, done: false }; eventProgress.set(key, st); }
        const task = Game.EVENT_TASKS[ev.kind];
        grantCoins(p, task.reward);
        if (!st.done) {
          st.count += 1;
          if (st.count >= task.goal) {
            st.done = true;
            broadcast({ t: 'eventdone', n: now, kind: ev.kind, label: ev.label }, { essential: true });
            for (const q of players.values()) grantCoins(q, task.reward * 2);
            send(p.ws, { t: 'notice', text: `🎉 ${ev.label}：大家一起完成了！全员小镇币 +${task.reward * 2}` });
          } else {
            broadcast({ t: 'eventprogress', n: now, kind: ev.kind, count: st.count, goal: task.goal }, { essential: true });
          }
        }
        send(p.ws, { t: 'notice', text: `${task.icon} ${task.verb} · 小镇币 +${task.reward}（本次事件 ${Math.min(st.count, task.goal)}/${task.goal}）` });
        broadcast({ t: 'fx', n: now, o: p.id, k: ev.kind, by: p.id, text: task.icon }, { essential: true });
        break;
      }
      case 'chat': {
        if (!c.joined) return;
        const p = c.player;
        const now = Date.now();
        // 游客模式：可以逛街、互动、发表情，但不能发言
        if (p.guest) {
          if (now < p.chatCooldownUntil) return;
          p.chatCooldownUntil = now + 1500;
          send(ws, { t: 'notice', code: 'guestMuted', text: '👤 游客模式只能逛街和互动；想发言请退出后用昵称正式进入。' });
          return;
        }
        const text = sanitizeChat(msg.text);
        if (!text) return;
        if (p.admin && text.startsWith('/')) {
          if (now < p.adminCooldownUntil) return;
          p.adminCooldownUntil = now + 220;
          handleAdminCommand(p, text, now);
          return;
        }
        if (p.mutedUntil > now) {
          const left = Math.ceil((p.mutedUntil - now) / 1000);
          const span = left >= 60 ? `${Math.ceil(left / 60)} 分钟` : `${left} 秒`;
          send(ws, { t: 'notice', text: `🔇 你被管理员禁言了，${span}后再发言吧。` });
          return;
        }
        if (now < p.chatCooldownUntil) {
          send(ws, { t: 'notice', text: '慢一点，雨夜还长，喘口气再发～' });
          return;
        }
        if (text === p.lastChatText && now - p.lastChatAt < 4000) {
          send(ws, { t: 'notice', text: '同一句话不用连发两遍哦' });
          return;
        }
        p.chatCooldownUntil = now + 650;
        p.lastChatText = text;
        p.lastChatAt = now;
        const m = { id: p.id, name: p.name, color: p.color, text, ts: now };
        if (p.admin) m.admin = 1;
        pushMessage(m);
        break;
      }
      default:
        break;
    }
  });

  ws.on('close', () => {
    clearTimeout(c.joinDeadline);
    wsClients.delete(c);
    const n = (ipConns.get(ip) || 1) - 1;
    if (n <= 0) ipConns.delete(ip); else ipConns.set(ip, n);
    leaveRoom(c, 'close');
  });
  ws.on('error', () => {
    try { ws.terminate(); } catch { /* noop */ }
  });
});

// 心跳：清理半开连接
const heartbeat = setInterval(() => {
  for (const c of wsClients) {
    if (!c.alive) {
      try { c.ws.terminate(); } catch { /* noop */ }
      continue;
    }
    c.alive = false;
    try { c.ws.ping(); } catch { /* noop */ }
  }
}, 30000);
if (typeof heartbeat.unref === 'function') heartbeat.unref();

// ---------------------------------------------------------------------------
// 主循环：20Hz 移动模拟 + 快照广播
// ---------------------------------------------------------------------------

let lastTick = performance.now();

function tick() {
  const nowPerf = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (nowPerf - lastTick) / 1000));
  lastTick = nowPerf;
  const now = Date.now();

  for (const p of players.values()) {
    if (p.ride) {
      // 坐在车上：位置每 tick 跟随共享时刻表里的车（移动 / 停靠），不响应任何移动输入
      const pose = Game.ridePose(p.ride, now);
      if (pose) {
        p.x = pose.x;
        p.y = pose.z;
        p.dir = pose.dir;
        // 每到一站停靠时通知一次（可下车）
        if (pose.atStop && pose.atStop !== p.ride.lastStop) {
          p.ride.lastStop = pose.atStop;
          const dest = INTERACTABLES.get(pose.atStop);
          if (dest) {
            const icon = p.ride.kind === 'bus' ? '🚌' : '🚆';
            send(p.ws, { t: 'notice', text: `${icon} 到站：${dest.label}。按 E 下车。` });
          }
        }
      }
      p.vx = 0; p.vy = 0; p.moving = false;
      continue;
    }
    // 跟随：自动朝目标移动，保持约 1.6 步距离；目标跨区或走远则停止
    if (p.followId) {
      const target = players.get(p.followId);
      if (!target || target.zone !== p.zone || Math.hypot(p.x - target.x, p.y - target.y) > 30) {
        p.followId = null;
      } else {
        const dx = target.x - p.x, dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.6) {
          p.vx = dx / dist; p.vy = dy / dist;
          p.dir = Game.dirIndexFromVec(p.vx, p.vy);
        } else { p.vx = 0; p.vy = 0; }
      }
    }
    if (p.vx || p.vy) {
      const beforeX = p.x;
      const beforeY = p.y;
      if (p.sit) { p.vx = 0; p.vy = 0; p.moving = false; continue; }
      const [nx, ny] = Game.resolveMoveIn(p.zone, p.x, p.y, p.vx, p.vy, Game.speedFor(p.umbrella) * dt);
      p.x = nx;
      p.y = ny;
      p.moving = Math.hypot(nx - beforeX, ny - beforeY) > 0.0008;
      // 同一 3D 世界里正常行走穿过自动门：跨过门槛线即切换 zone（不是场景切换，只是视野/互动范围变化）
      if (p.moving && now >= p.zoneCooldownUntil) {
        const nz = Game.crossingZone(p.x, p.y, p.zone);
        if (nz && nz !== p.zone) {
          p.zone = nz;
          p.zoneCooldownUntil = now + 350;
          if (p.visitedZones) p.visitedZones.add(nz);
          checkAchievements(p);
          broadcast({
            t: 'zone', n: now, id: p.id, z: p.zone,
            x: Math.round(p.x * 100) / 100,
            y: Math.round(p.y * 100) / 100,
            dir: p.dir,
          }, { essential: true });
        }
      }
    } else {
      p.moving = false;
    }
  }

  if (players.size > 0) {
    collectLights(now);
    // AOI 网格：每个格子只向九宫格内的附近玩家发送快照
    const cells = new Map();
    for (const p of players.values()) {
      const key = `${Math.floor(p.x / AOI_CELL)},${Math.floor(p.y / AOI_CELL)}`;
      let list = cells.get(key);
      if (!list) { list = []; cells.set(key, list); }
      list.push(p);
    }
    for (const p of players.values()) {
      const ws = p.ws;
      if (!ws || ws.readyState !== WebSocket.OPEN) continue;
      // 慢客户端：这一帧先跳过（不更新 p.vis，下一帧再补发 j 增量）
      if (ws.bufferedAmount > 96 * 1024) continue;
      const cx = Math.floor(p.x / AOI_CELL), cy = Math.floor(p.y / AOI_CELL);
      const visible = [];
      const wanted = new Set();
      for (let dx = -AOI_RADIUS; dx <= AOI_RADIUS; dx++) {
        for (let dy = -AOI_RADIUS; dy <= AOI_RADIUS; dy++) {
          const list = cells.get(`${cx + dx},${cy + dy}`);
          if (!list) continue;
          for (const q of list) { visible.push(q); wanted.add(q.id); }
        }
      }
      if (wanted.size === 0) wanted.add(p.id);
      const prev = p.vis || new Set();
      let addedJson = '';
      for (const q of visible) {
        if (prev.has(q.id)) continue;
        const flags = (q.admin ? 1 : 0) | (q.guest ? 2 : 0);
        addedJson += `${addedJson ? ',' : ''}${JSON.stringify([q.id, q.name, q.color, flags, q.score, q.umbrella ? 1 : 0, Game.zoneIndex(q.zone), q.sit ? 1 : 0, q.ride ? 1 : 0])}`;
      }
      let lostJson = '';
      for (const id of prev) {
        if (wanted.has(id)) continue;
        lostJson += `${lostJson ? ',' : ''}${id}`;
      }
      p.vis = wanted;
      const snap = [];
      for (const q of visible) {
        snap.push(JSON.stringify([
          q.id,
          Math.round(q.x * 100) / 100,
          Math.round(q.y * 100) / 100,
          q.dir,
          (q.moving ? 1 : 0) | (q.umbrella ? 2 : 0) | (q.sit ? 4 : 0) | (q.ride ? 8 : 0),
          q.score,
          Game.zoneIndex(q.zone),
        ]));
      }
      let frame = `{"t":"s","n":${now},"p":[${snap.join(',')}]`;
      if (addedJson) frame += `,"j":[${addedJson}]`;
      if (lostJson) frame += `,"d":[${lostJson}]`;
      frame += '}';
      try { ws.send(frame); } catch { /* 忽略单连接发送异常 */ }
    }
  }
}

const tickTimer = setInterval(tick, TICK_MS);

// ---------------------------------------------------------------------------
// 启动 / 退出
// ---------------------------------------------------------------------------

spawnInitialLights();

server.listen(PORT, HOST, () => {
  console.log(`\n  ☂  雨夜便利店已营业`);
  console.log(`  → 本机访问   http://localhost:${PORT}`);
  console.log(`  → 监听地址   ${HOST}:${PORT}  (Node ${process.version})`);
  console.log(`  → 房间上限   ${MAX_PLAYERS} 人 / 单 IP ${MAX_CONN_PER_IP} 连接`);
  if (ADMIN_KEY_ENV) console.log('  → 管理员入口 已启用（口令来自环境变量 ADMIN_KEY）');
  else console.log(`  → 管理员口令 ${ADMIN_KEY}（默认值，公网部署请用环境变量 ADMIN_KEY 修改）\n`);
});

server.on('error', (err) => {
  console.error('[server] error:', err.message);
  if (err.code === 'EADDRINUSE') process.exit(1);
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] ${signal} received, closing...`);
  clearInterval(tickTimer);
  clearInterval(heartbeat);
  for (const timer of lightRespawnTimers) clearTimeout(timer);
  for (const c of wsClients) {
    try { c.ws.close(1001, 'server closing'); } catch { /* noop */ }
  }
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('[server] uncaughtException:', err);
});
process.on('unhandledRejection', (err) => {
  console.error('[server] unhandledRejection:', err);
});
