// 雨夜便利店 · 客户端入口
// 网络、输入（键盘 / 点击地面自动寻路 + 拖拽旋转）、环绕相机、进出便利店、互动、乘车、聊天室、HUD、音效与主循环

import {
  WORLD, COLORS, COLOR_IDS, EMOTES, EMOTE_IDS, ITEMS, INTERACTABLES,
  STORE_DOOR, STORE_WORLD, BENCH_SPOT, randomGuestName, sitSpotFor,
  DOORS, DOOR_BY_ZONE, isInteriorZone, zoneOf,
  normalizeInput, resolveMoveIn, speedFor, dirIndexFromVec,
  collidesIn, ZONES, BUS_ROUTE, BUS_LINES, busEta, trainEta, trainEta2, busLineOfStop, ridePose,
  weatherAt, townEventAt, STAMP_SPOTS, COIN_REWARDS, MINIGAMES, ALL_STAMP_TITLE,
  QUESTS, GIFT_RANGE, BOARD_TEXT_MAX, npcActors, questDateKey,
  NPCS, NPC_CHAT, NPC_GIFT_RANGE, npcStage, npcChatLines,
  SHOP_ITEMS, HONOR_TITLES, ACHIEVEMENTS, DAILY_REWARDS, PHOTO_SPOTS,
  PLAYER_ACTS, ACT_RANGE, EVENT_TASKS,
} from '/shared/world.js';
import { Renderer } from './render-toon.js';
import { RainRadio, STATIONS } from './audio.js';

const $ = (sel) => document.querySelector(sel);
// 触屏 / 手机等粗指针设备：提示文案与交互引导换一套说法
const COARSE = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(pointer: coarse)').matches;

const els = {
  app: $('#app'),
  canvas: $('#scene'),
  overlay: $('#overlay'),
  hud: $('#hud'),
  onlineCount: $('#onlineCount'),
  chatOnline: $('#chatOnline'),
  btnUmbrella: $('#btnUmbrella'),
  umbrellaLabel: $('#umbrellaLabel'),
  btnMusic: $('#btnMusic'),
  btnStation: $('#btnStation'),
  musicLabel: $('#musicLabel'),
  musicSub: $('#musicSub'),
  myScore: $('#myScore'),
  topList: $('#topList'),
  emoteDock: $('#emoteDock'),
  btnChat: $('#btnChat'),
  chatFabLabel: $('#chatFabLabel'),
  chatBadge: $('#chatBadge'),
  adminBadge: $('#adminBadge'),
  guestBadge: $('#guestBadge'),
  guestHint: $('#guestHint'),
  adminPanel: $('#adminPanel'),
  adminRoomStatus: $('#adminRoomStatus'),
  btnAdminGuest: $('#btnAdminGuest'),
  adminPassForm: $('#adminPassForm'),
  adminPassInput: $('#adminPassInput'),
  chatPanel: $('#chatPanel'),
  chatList: $('#chatList'),
  chatForm: $('#chatForm'),
  chatInput: $('#chatInput'),
  chatCount: $('#chatCount'),
  btnSend: $('#btnSend'),
  btnCloseChat: $('#btnCloseChat'),
  interactBar: $('#interactBar'),
  interactIcon: $('#interactIcon'),
  interactText: $('#interactText'),
  interactSub: $('#interactSub'),
  btnBag: $('#btnBag'),
  bagCount: $('#bagCount'),
  bagPanel: $('#bagPanel'),
  bagGrid: $('#bagGrid'),
  btnCloseBag: $('#btnCloseBag'),
  btnQuest: $('#btnQuest'),
  questCount: $('#questCount'),
  questPanel: $('#questPanel'),
  questGrid: $('#questGrid'),
  questDay: $('#questDay'),
  btnCloseQuest: $('#btnCloseQuest'),
  btnBoard: $('#btnBoard'),
  boardPanel: $('#boardPanel'),
  boardList: $('#boardList'),
  boardForm: $('#boardForm'),
  boardInput: $('#boardInput'),
  btnBoardPost: $('#btnBoardPost'),
  btnCloseBoard: $('#btnCloseBoard'),
  giftBar: $('#giftBar'),
  giftItemName: $('#giftItemName'),
  giftTargets: $('#giftTargets'),
  btnCloseGift: $('#btnCloseGift'),
  toast: $('#toast'),
  keyhints: $('#keyhints'),
  lobby: $('#lobby'),
  lobbyCard: $('.lobby-card'),
  nameInput: $('#nameInput'),
  adminKey: $('#adminKey'),
  roomPassField: $('#roomPassField'),
  roomPass: $('#roomPass'),
  roomState: $('#roomState'),
  roomStateText: $('#roomStateText'),
  btnGuest: $('#btnGuest'),
  btnDice: $('#btnDice'),
  colorSwatches: $('#colorSwatches'),
  btnEnter: $('#btnEnter'),
  lobbyError: $('#lobbyError'),
  reconnect: $('#reconnect'),
  reconnectTitle: $('#reconnectTitle'),
  reconnectText: $('#reconnectText'),
  btnReconnect: $('#btnReconnect'),
  btnWeather: $('#btnWeather'),
  weatherIcon: $('#weatherIcon'),
  weatherLabel: $('#weatherLabel'),
  btnPhoto: $('#btnPhoto'),
  btnQuality: $('#btnQuality'),
  btnPassport: $('#btnPassport'),
  coinCount: $('#coinCount'),
  passportPanel: $('#passportPanel'),
  stampGrid: $('#stampGrid'),
  passportTitle: $('#passportTitle'),
  passportFoot: $('#passportFoot'),
  btnClosePassport: $('#btnClosePassport'),
  photoBar: $('#photoBar'),
  btnShot: $('#btnShot'),
  btnPhotoExit: $('#btnPhotoExit'),
  minigame: $('#minigame'),
  mgIcon: $('#mgIcon'),
  mgTitle: $('#mgTitle'),
  mgSub: $('#mgSub'),
  mgZone: $('#mgZone'),
  mgCursor: $('#mgCursor'),
  mgRound: $('#mgRound'),
  mgHits: $('#mgHits'),
  mgStop: $('#mgStop'),
  mgClose: $('#mgClose'),
  mgResult: $('#mgResult'),
};

const STORAGE_KEY = 'rainy-night-profile-v1';
const MAX_RECONNECT = 6;

// ---------------------------------------------------------------------------
// 状态
// ---------------------------------------------------------------------------

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch { return {}; }
}
function saveProfile() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: state.name, color: state.color, music: state.musicPref, station: state.musicStation, quality: state.quality }));
  } catch { /* 忽略隐私模式下的存储失败 */ }
}

const profile = loadProfile();

const state = {
  joined: false,
  joinedOnce: false,
  connecting: false,
  entering: false,
  serverRejected: false,
  online: 1,
  isGuest: false,
  joinAsGuest: false,
  room: { access: 'open', needPass: false, allowGuest: true },
  aoiCell: 12,
  aoiRadius: 1,
  me: null,
  players: new Map(),
  lights: new Map(),
  top: [],
  input: { x: 0, y: 0 },
  messages: [],
  ws: null,
  chatOpen: false,
  unread: 0,
  name: '',
  adminKey: '',
  color: COLORS[profile.color] ? profile.color : 'mustard',
  musicPref: profile.music !== false,
  musicStation: STATIONS.some((s) => s.id === profile.station) ? profile.station : STATIONS[0].id,
  reconnectAttempts: 0,
  reconnectTimer: null,
  pingTimer: null,
  pingSeq: 0,
  pingSent: new Map(),
  emoteCooldownUntil: 0,
  inLobby: true,
  firstWelcomeShown: false,
  items: [],
  bagOpen: false,
  prompt: null,
  interactCooldownUntil: 0,
  // 雨夜集章册 / 小镇币 / 称号
  coins: 0,
  stamps: [],
  title: '',
  passportOpen: false,
  // 今夜委托 / 公告栏 / 送礼
  quests: [],
  questDay: '',
  questOpen: false,
  board: [],
  boardOpen: false,
  giftItem: null,
  // 社交成长：NPC 好感 / 称号 / 成就 / 签到 / 兑换 / 相册
  npcAff: {},
  signs: [],
  achievements: [],
  daily: { day: '', claimed: false, streak: 0 },
  bought: [],
  photos: [],
  npcDialogOpen: false,
  npcDialog: null,
  actOpen: false,
  shopOpen: false,
  achOpen: false,
  albumOpen: false,
  routesOpen: false,
  // 画质档位：auto（自动）/ high / mid / low
  quality: ['high', 'mid', 'low'].includes(profile.quality) ? profile.quality : 'auto',
  // 拍照模式 / 小游戏 / 自动互动 / 共伞
  photoMode: false,
  photoPending: false,
  mg: null,
  autoInteract: null,
  rideBellOn: false,
  shareBuddyId: null,
  lastEventKind: undefined,
  eventCount: 0,
  eventGoal: 0,
  eventDone: false,
  lastTap: { t: 0, x: 0, y: 0 },
};

let clockOffset = 0;
const serverNow = () => Date.now() + clockOffset;

const keys = new Set();
const orbit = { pointerId: null, x: 0, y: 0 };
// 点击 / 触摸轻点候选：位移很小且很快抬手 = 点地图移动；否则算拖拽旋转
const clickTap = { id: null, x: 0, y: 0, t: 0, moved: 0 };
let moveTarget = null;   // 点击移动：{ tx, ty, path, i, lx, ly, stuckSince }
let pinchActive = false; // 本轮多指手势发生过缩放（抬手不算点击）
let lastSentInput = { x: 99, y: 99 };
let toastTimer = null;
let hintTimer = null;
let lastFrame = performance.now();
let lastPromptSig = '';

const renderer = new Renderer(els.canvas, els.overlay);
const radio = new RainRadio(state.musicStation);
const IT_BY_ID = Object.fromEntries(INTERACTABLES.map((it) => [it.id, it]));
const BUS_STOP_IDS = new Set(BUS_LINES.flatMap((l) => l.stops));

// 画质档位：auto 时按设备粗判（软件渲染 / 低配手机 → 中，普通手机 → 中，桌面 → 高）
function resolveQuality() {
  if (state.quality !== 'auto') return state.quality;
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
  const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  if (renderer.lowPower) return 'low';
  if (cores <= 4 || mem <= 4) return 'mid';
  return COARSE ? 'mid' : 'high';
}
let curQuality = resolveQuality();
renderer.setQuality(curQuality);
// 帧率自适应：auto 模式下连续掉帧时自动降档（不影响手动选择的档位）
const fpsGuard = { slow: 0, checkAt: 0, downgraded: false };
function adaptQuality(dtMs) {
  if (state.quality !== 'auto' || !state.joinedOnce || fpsGuard.downgraded) return;
  if (dtMs > 34) fpsGuard.slow++; else fpsGuard.slow = Math.max(0, fpsGuard.slow - 1);
  const now = performance.now();
  if (now - fpsGuard.checkAt < 4000) return;
  fpsGuard.checkAt = now;
  const order = ['high', 'mid', 'low'];
  const idx = order.indexOf(curQuality);
  if (fpsGuard.slow > 40 && idx < order.length - 1) {
    curQuality = order[idx + 1];
    renderer.setQuality(curQuality);
    fpsGuard.slow = 0;
    if (curQuality === 'low') fpsGuard.downgraded = true;
    renderQualityUI();
    showToast(`帧率偏低，已自动降到「${Q_LABELS[curQuality]}」画质`, 2200);
  }
}
renderer.onThunder = () => radio.sfx('thunder');
renderer.onFirework = () => radio.sfx('firework');
const Q_LABELS = { high: '高', mid: '中', low: '低' };

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

function formatTime(ts) {
  const d = new Date(ts || Date.now());
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function showToast(text, ms = 2200, gold = false) {
  els.toast.textContent = text;
  els.toast.classList.toggle('gold', gold);
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), ms);
}

function popEl(el) {
  if (!el || !el.animate) return;
  try {
    el.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
      { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' },
    );
  } catch { /* noop */ }
}

function parseRide(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') {
    return {
      kind: raw.kind === 'train' || raw.kind === 'train2' ? raw.kind : 'bus',
      bus: typeof raw.bus === 'number' ? raw.bus : 0,
      line: typeof raw.line === 'number' ? raw.line : 0,
      stop: raw.stop || null,
      next: raw.next || null,
    };
  }
  return { kind: 'bus', bus: 0, line: 0, stop: null, next: null };
}

function makePlayer(raw) {
  return {
    id: raw.id,
    name: raw.name,
    color: COLORS[raw.color] ? raw.color : 'mustard',
    x: raw.x, y: raw.y,
    tx: raw.x, ty: raw.y,
    dir: raw.dir || 2,
    moving: false,
    remoteMoving: false,
    umbrella: raw.umbrella !== false,
    score: raw.score || 0,
    phase: Math.random() * 6,
    rippleAcc: 0,
    actionId: null,
    actionStart: 0,
    bubble: null,
    isSelf: false,
    admin: Boolean(raw.admin),
    guest: Boolean(raw.guest),
    zone: zoneOf(raw.zone),
    sit: Boolean(raw.sit),
    ride: parseRide(raw.ride),
  };
}

function send(obj) {
  const ws = state.ws;
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  try {
    ws.send(JSON.stringify(obj));
    return true;
  } catch { return false; }
}

// ---------------------------------------------------------------------------
// 大厅 / 进入
// ---------------------------------------------------------------------------

function buildSwatches() {
  els.colorSwatches.textContent = '';
  for (const id of COLOR_IDS) {
    const pal = COLORS[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.dataset.color = id;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', `${pal.name}色雨伞`);
    b.setAttribute('aria-checked', String(id === state.color));
    b.title = `${pal.name}色雨伞`;
    b.style.setProperty('--sw', pal.umbrella);
    b.addEventListener('click', () => selectColor(id));
    els.colorSwatches.appendChild(b);
  }
}

function selectColor(id) {
  if (!COLORS[id]) return;
  state.color = id;
  for (const b of els.colorSwatches.children) b.setAttribute('aria-checked', String(b.dataset.color === id));
}

function setLobbyError(text) {
  if (!text) { els.lobbyError.hidden = true; els.lobbyError.textContent = ''; return; }
  els.lobbyError.textContent = text;
  els.lobbyError.hidden = false;
}

function setEnterLoading(on) {
  els.btnEnter.disabled = on;
  const label = els.btnEnter.querySelector('.enter-text');
  if (label) label.textContent = on ? '正在撑伞…' : '撑伞出门';
  els.btnEnter.style.opacity = on ? '0.82' : '';
  if (on) {
    if (els.btnGuest) els.btnGuest.disabled = true;
  } else {
    renderRoomState();
  }
}

function enterGameUI() {
  state.inLobby = false;
  els.app.classList.remove('is-lobby');
  els.app.classList.add('is-playing');
  els.hud.setAttribute('aria-hidden', 'false');
  els.lobby.setAttribute('aria-hidden', 'true');
  els.btnEnter.blur();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  setChatOpen(false);
  setBagOpen(false);
  clearTimeout(hintTimer);
  els.keyhints.classList.remove('dimmed');
  hintTimer = setTimeout(() => els.keyhints.classList.add('dimmed'), 32000);
  renderOnline();
  updateUmbrellaUI();
  syncZoneUI();
  renderBag();
  refreshInteract(true);
  els.canvas.style.cursor = 'grab';
}

function apiUrl(path) {
  // 兼容部署在 /rainy/ 之类子路径下
  let base = location.pathname;
  const last = base.split('/').pop();
  if (last && !last.includes('.')) base += '/';
  else if (!base.endsWith('/')) base = base.replace(/[^/]*$/, '');
  return `${location.origin}${base}${path}`;
}

function applyRoom(room) {
  if (!room || typeof room !== 'object') return;
  const access = room.access === 'password' || room.access === 'closed' ? room.access : 'open';
  state.room = {
    access,
    needPass: access === 'password',
    allowGuest: room.allowGuest !== false,
  };
  renderRoomState();
  renderAdminPanel();
}

function renderRoomState() {
  if (!els.roomState || !els.roomStateText) return;
  const r = state.room || { access: 'open', needPass: false, allowGuest: true };
  const access = r.access;
  els.roomState.classList.toggle('is-password', access === 'password');
  els.roomState.classList.toggle('is-closed', access === 'closed');
  let txt;
  if (access === 'closed') txt = '暂停营业中 · 只有管理员能进门';
  else if (access === 'password') txt = '今晚口令进门 · 找店主问问口令';
  else txt = '开放进门 · 直接撑伞出门';
  if (r.allowGuest !== false) txt += ' · 游客模式开放';
  else if (access !== 'closed') txt += ' · 游客暂时关闭';
  els.roomStateText.textContent = txt;

  if (els.roomPassField) els.roomPassField.hidden = access !== 'password';
  if (els.btnGuest) {
    const allowGuest = r.allowGuest !== false && access !== 'closed';
    els.btnGuest.disabled = !allowGuest;
    els.btnGuest.setAttribute('aria-disabled', String(!allowGuest));
    els.btnGuest.title = allowGuest
      ? '游客模式：可以散步、互动、发表情，不能发言'
      : access === 'closed'
        ? '今晚暂停营业，暂时进不去'
        : '管理员暂时关闭了游客模式，填个昵称正式进来吧';
    const small = els.btnGuest.querySelector('.guest-text small');
    if (small) {
      small.textContent = allowGuest
        ? '可以散步互动 · 不能发言'
        : access === 'closed'
          ? '今晚暂停营业中'
          : '管理员暂时关闭了游客模式';
    }
  }
}

function renderAdminPanel() {
  const r = state.room || { access: 'open', allowGuest: true };
  const accText = r.access === 'closed' ? '暂停营业' : r.access === 'password' ? '口令进门' : '开放进门';
  const guestText = r.allowGuest === false ? '游客关' : '游客开';
  if (els.adminRoomStatus) els.adminRoomStatus.textContent = `${accText} · ${guestText}`;
  if (els.btnAdminGuest) els.btnAdminGuest.textContent = r.allowGuest === false ? '游客：关' : '游客：开';
  if (els.adminPanel) {
    for (const b of els.adminPanel.querySelectorAll('.adm-chip[data-admin-cmd]')) {
      const cmd = b.dataset.adminCmd || '';
      b.classList.toggle('is-active', (cmd === '/access open' && r.access === 'open') || (cmd === '/access closed' && r.access === 'closed'));
    }
  }
}

async function refreshRoomInfo() {
  if (location.protocol === 'file:') { renderRoomState(); return; }
  try {
    const res = await fetch(apiUrl('api/room'), { cache: 'no-store' });
    if (!res.ok) throw new Error('bad status');
    const data = await res.json();
    if (!data || !data.ok) throw new Error('bad body');
    applyRoom(data);
    if (typeof data.online === 'number') { state.online = data.online; renderOnline(); }
  } catch {
    if (els.roomStateText) els.roomStateText.textContent = '暂时读不到进门设置，直接试试撑伞出门吧';
    if (els.btnGuest) els.btnGuest.disabled = false;
  }
}

function startEnter(isGuest = false) {
  if (state.entering || state.connecting || state.joined) return;
  if (location.protocol === 'file:') {
    setLobbyError('请通过服务器地址打开（例如 http://localhost:3000），直接双击 index.html 无法联机。');
    return;
  }
  if (isGuest && state.room && (state.room.allowGuest === false || state.room.access === 'closed')) {
    setLobbyError(state.room.access === 'closed' ? '🌧 今晚雨夜暂停营业，改天再来。' : '管理员暂时关闭了游客模式，填个昵称正式进来吧。');
    renderRoomState();
    return;
  }
  state.joinAsGuest = Boolean(isGuest);
  const typed = els.nameInput.value.trim();
  state.name = typed || randomGuestName();
  state.adminKey = els.adminKey ? els.adminKey.value.trim() : '';
  if (!COLORS[state.color]) state.color = 'mustard';
  els.nameInput.value = state.name;
  saveProfile();
  setLobbyError('');
  state.entering = true;
  state.serverRejected = false;
  setEnterLoading(true);

  // 浏览器要求音频在用户手势中启动
  radio.enabled = state.musicPref;
  if (radio.started) {
    radio.setEnabled(radio.enabled).then(() => updateMusicUI()).catch(() => updateMusicUI());
  } else {
    radio.init().then(() => updateMusicUI()).catch(() => updateMusicUI());
  }
  updateMusicUI();

  openSocket();
}

// ---------------------------------------------------------------------------
// WebSocket
// ---------------------------------------------------------------------------

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

function cleanupSocket() {
  const ws = state.ws;
  if (!ws) return;
  ws.onopen = null; ws.onmessage = null; ws.onclose = null; ws.onerror = null;
  try { ws.close(); } catch { /* noop */ }
  state.ws = null;
}

function openSocket() {
  cleanupSocket();
  state.connecting = true;
  let socket;
  try {
    socket = new WebSocket(wsUrl());
  } catch {
    state.connecting = false;
    onConnectionLost();
    return;
  }
  state.ws = socket;
  socket.onopen = () => {
    if (state.ws !== socket) return;
    state.connecting = false;
    const hello = {
      t: 'join',
      name: state.name,
      color: state.color,
      umbrella: true,
      guest: Boolean(state.joinAsGuest),
      roomPass: els.roomPass ? els.roomPass.value.trim() : '',
    };
    if (!state.joinAsGuest && state.adminKey) hello.adminKey = state.adminKey;
    socket.send(JSON.stringify(hello));
  };
  socket.onmessage = (ev) => {
    if (state.ws !== socket) return;
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    handleMessage(msg);
  };
  socket.onclose = () => {
    if (state.ws !== socket) return;
    state.ws = null;
    state.connecting = false;
    onConnectionLost();
  };
  socket.onerror = () => { /* onclose 会接手 */ };
}

function onConnectionLost() {
  state.joined = false;
  stopPing();
  lastSentInput = { x: 99, y: 99 };

  if (!state.joinedOnce) {
    // 还没进过门：留在大厅提示
    state.entering = false;
    setEnterLoading(false);
    if (state.serverRejected) { state.serverRejected = false; return; }
    if (radio.started) radio.applyEnabled(false);
    setLobbyError('连不上雨夜服务器，确认服务已启动（npm start）后再试一次。');
    return;
  }
  // 已经玩过：尝试自动重连
  if (!navigator.onLine) {
    showReconnect('网络好像断开了，恢复后会自动重连。', true);
    return;
  }
  scheduleReconnect();
}

function scheduleReconnect() {
  if (state.reconnectTimer) return;
  if (state.connecting) return;
  if (state.reconnectAttempts >= MAX_RECONNECT) {
    showReconnect('还是连不上，检查网络后再点一次吧。', true);
    return;
  }
  state.reconnectAttempts += 1;
  const max = MAX_RECONNECT;
  showReconnect(`正在重新连接雨夜…（${state.reconnectAttempts}/${max}）`, false);
  const delay = Math.min(4500, 900 + state.reconnectAttempts * 600);
  state.reconnectTimer = setTimeout(() => {
    state.reconnectTimer = null;
    if (state.joined || state.connecting) return;
    showReconnect(`正在重新连接雨夜…（${state.reconnectAttempts}/${max}）`, false);
    openSocket();
  }, delay);
}

function manualReconnect() {
  if (state.connecting || state.joined) return;
  if (state.reconnectTimer) { clearTimeout(state.reconnectTimer); state.reconnectTimer = null; }
  state.reconnectAttempts = 0;
  showReconnect('正在重新连接雨夜…', false);
  openSocket();
}

function showReconnect(text, retryOnly) {
  els.reconnect.hidden = false;
  els.reconnectTitle.textContent = retryOnly ? '暂时连不上雨夜' : '雨点打乱了信号';
  els.reconnectText.textContent = text;
  els.btnReconnect.disabled = Boolean(state.connecting);
  els.btnReconnect.querySelector('.enter-text').textContent = state.connecting ? '正在连接…' : '立即重连';
}

function hideReconnect() {
  els.reconnect.hidden = true;
  els.btnReconnect.disabled = false;
}

function startPing() {
  stopPing();
  state.routesTimer = setInterval(() => { if (state.routesOpen) renderRoutes(); }, 1000);
  state.pingTimer = setInterval(() => {
    if (!state.joined) return;
    const c = ++state.pingSeq;
    state.pingSent.set(c, performance.now());
    if (state.pingSent.size > 8) {
      const first = state.pingSent.keys().next().value;
      state.pingSent.delete(first);
    }
    send({ t: 'ping', c });
  }, 5000);
}
function stopPing() {
  if (state.pingTimer) { clearInterval(state.pingTimer); state.pingTimer = null; }
  state.pingSent.clear();
}

// ---------------------------------------------------------------------------
// 消息处理
// ---------------------------------------------------------------------------

function handleMessage(msg) {
  switch (msg.t) {
    case 'welcome': return onWelcome(msg);
    case 'join': return onPlayerJoin(msg);
    case 'leave': return onPlayerLeave(msg);
    case 's': return onSnapshot(msg);
    case 'room': return onRoom(msg);
    case 'chat': return onChat(msg.m);
    case 'chatClear': return onChatClear(msg);
    case 'kicked': return onKicked(msg);
    case 'emote': return onEmote(msg);
    case 'act': return onAct(msg);
    case 'eventprogress': return onEventProgress(msg);
    case 'eventdone': return onEventDone(msg);
    case 'take': return onTake(msg);
    case 'light': return onLightSpawn(msg.l);
    case 'zone': return onZone(msg);
    case 'ride': return onRide(msg);
    case 'fx': return onFx(msg);
    case 'inv': return onInv(msg);
    case 'quest': return onQuest(msg);
    case 'board': return onBoard(msg);
    case 'boardnew': return onBoardNew(msg);
    case 'social': return onSocial(msg);
    case 'npcdialog': return onNpcDialog(msg);
    case 'me': return onProfile(msg);
    case 'mg': return openMinigame(msg.id);
    case 'mgdone': return onMgDone(msg);
    case 'notice': showToast(msg.text || '慢一点～', 2200); return;
    case 'pong': return onPong(msg);
    case 'full': {
      state.serverRejected = true;
      state.entering = false;
      setEnterLoading(false);
      setLobbyError(`小店的屋檐站满啦（最多 ${msg.max || WORLD.maxPlayers} 人），稍等片刻再进门～`);
      cleanupSocket();
      return;
    }
    case 'error': return onServerError(msg);
    default: return;
  }
}

function applySelfZone(z, x, y, dir) {
  const me = state.me;
  if (!me) return;
  z = zoneOf(z);
  const prev = me.zone || 'street';
  me.zone = z;
  me.x = x; me.y = y; me.tx = x; me.ty = y; me.dir = dir;
  me.sit = false; me.moving = false; me.remoteMoving = false;
  if (prev !== z) {
    renderer.setZone(z);
    syncZoneUI();
    if (z === 'store') showToast('推门进店，暖气裹着关东煮的香味。', 2400, true);
    else showToast('回到雨夜街区，伞面又响起了雨声。', 2200);
    lastSentInput = { x: 99, y: 99 };
    if (moveTarget) cancelAutoMove(true);
    updateInput();
    refreshInteract(true);
  }
}

function onZone(msg) {
  const p = state.players.get(msg.id);
  if (!p) return;
  const z = zoneOf(msg.z);
  if (p === state.me) {
    applySelfZone(z, msg.x, msg.y, msg.dir);
    return;
  }
  p.zone = z;
  p.x = msg.x; p.y = msg.y; p.tx = msg.x; p.ty = msg.y;
  p.dir = msg.dir;
  p.sit = false; p.moving = false; p.remoteMoving = false;
  p.ride = null;
  p.bubble = null;
}

// 乘车的权威状态（上车 / 下车）：自己收到的 ride 消息带车种与车次，位置由快照持续同步
function onRide(msg) {
  if (!state.me) return;
  if (msg.on) {
    state.me.ride = { kind: msg.kind === 'train' || msg.kind === 'train2' ? msg.kind : 'bus', bus: typeof msg.bus === 'number' ? msg.bus : 0, line: typeof msg.line === 'number' ? msg.line : 0, stop: msg.stop || null, next: msg.next || null };
    state.me.sit = false;
    if (moveTarget) cancelAutoMove(true); // 上车后不再自动走路，也熄灭目的地光圈
    state.input.x = 0; state.input.y = 0;
    sendInput(true);
  } else {
    state.me.ride = null;
  }
  lastPromptSig = '';
  refreshInteract(true);
}

function onFx(msg) {
  renderer.triggerFx(msg);
}

function onInv(msg) {
  state.items = Array.isArray(msg.items) ? msg.items.slice() : [];
  renderBag();
  popEl(els.btnBag);
}
function onEventProgress(msg) {
  state.eventCount = msg.count || 0;
  state.eventGoal = msg.goal || 0;
  showToast(`${EVENT_TASKS[msg.kind] ? EVENT_TASKS[msg.kind].icon : '✨'} 事件进度 ${msg.count}/${msg.goal}`, 1400, true);
}
function onEventDone(msg) {
  state.eventDone = true;
  showToast(`🎉 ${msg.label} 全员协力完成！`, 3000, true);
}
function onAct(msg) {
  const by = state.players.get(msg.by);
  const to = state.players.get(msg.to);
  const lines = {
    highfive: `🙌 ${by ? by.name : '有人'} 和 ${to ? to.name : '身边的人'} 击了个掌！`,
    dance: `💃 ${by ? by.name : '有人'} 邀请 ${to ? to.name : '身边的人'} 共舞。`,
    follow: `👣 ${by ? by.name : '有人'} 开始跟随 ${to ? to.name : '身边的人'}。`,
  };
  showToast(lines[msg.a] || '✨ 互动了一下', 2000, true);
  renderer.triggerFx({ t: 'fx', n: msg.n, o: msg.to, k: 'reward', by: msg.by, text: msg.icon || '✨' });
}

function onWelcome(msg) {
  state.connecting = false;
  state.entering = false;
  state.serverRejected = false;
  state.reconnectAttempts = 0;
  if (state.reconnectTimer) { clearTimeout(state.reconnectTimer); state.reconnectTimer = null; }
  hideReconnect();
  setEnterLoading(false);
  clockOffset = msg.now - Date.now();
  state.joined = true;
  state.joinedOnce = true;
  lastSentInput = { x: 99, y: 99 };

  state.players.clear();
  state.lights.clear();
  for (const raw of msg.players || []) {
    const p = makePlayer(raw);
    state.players.set(p.id, p);
  }
  state.me = state.players.get(msg.you) || null;
  if (state.me) { state.me.isSelf = true; state.me.tx = state.me.x; state.me.ty = state.me.y; if (state.me.ride) state.me.sit = false; }
  cancelAutoMove(true);
  for (const l of msg.lights || []) state.lights.set(l[0], { id: l[0], x: l[1], y: l[2] });
  state.items = Array.isArray(msg.items) ? msg.items.slice() : [];
  state.quests = msg.quest && Array.isArray(msg.quest.list) ? msg.quest.list : [];
  state.questDay = (msg.quest && msg.quest.day) || '';
  state.board = Array.isArray(msg.board) ? msg.board.slice() : [];
  renderQuest();
  renderBoard();
  state.coins = msg.profile && Number.isFinite(msg.profile.coins) ? Math.max(0, Math.floor(msg.profile.coins)) : 0;
  state.stamps = msg.profile && Array.isArray(msg.profile.stamps) ? msg.profile.stamps.filter((z) => STAMP_SPOTS.some((sp) => sp.id === z)) : [];
  state.title = msg.profile && typeof msg.profile.title === 'string' ? msg.profile.title : '';
  if (msg.social) applySocial(msg.social);
  state.autoInteract = null;
  state.lastEventKind = undefined;
  if (state.mg) closeMinigame();
  if (state.photoMode) setPhotoMode(false);
  if (state.passportOpen) setPassportOpen(false);

  state.messages = Array.isArray(msg.messages) ? msg.messages.slice(-60) : [];
  state.online = typeof msg.online === 'number' ? msg.online : (msg.players ? msg.players.length : 1);
  state.top = Array.isArray(msg.top) ? msg.top.slice() : computeTop();
  state.aoiCell = Number(msg.aoiCell) > 0 ? Number(msg.aoiCell) : state.aoiCell;
  state.aoiRadius = Number.isInteger(msg.aoiRadius) ? msg.aoiRadius : state.aoiRadius;
  state.isGuest = Boolean(msg.guest || (state.me && state.me.guest));
  applyRoom(msg.room);
  state.unread = 0;
  lastPromptSig = '';
  state.prompt = null;
  // 首次进入 / 重连：直接落到对应视角（不播飞入动画）
  renderer.setZone(zoneOf(state.me && state.me.zone), true);
  rebuildChat();
  renderOnline();
  renderTop();
  renderScore();
  updateAdminUI();
  updateUmbrellaUI();
  updateMusicUI();
  renderPassport();
  renderQualityUI();
  enterGameUI();
  sendInput(true);
  startPing();
  // 空闲时预生成当前区域的寻路栅格，第一次点击地面不卡顿
  setTimeout(() => {
    try { navGrid(zoneOf(state.me && state.me.zone)); } catch { /* noop */ }
  }, 800);

  // 立刻 ping 一次，校准红绿灯时钟
  const c = ++state.pingSeq;
  state.pingSent.set(c, performance.now());
  send({ t: 'ping', c });

  if (!state.firstWelcomeShown) {
    state.firstWelcomeShown = true;
    if (state.me && state.me.admin) {
      showToast(`🛡 欢迎，管理员 ${state.me.name}。打开聊天框输入 /help 查看管理命令`, 4400, true);
    } else if (state.isGuest) {
      showToast('👤 游客模式：可以散步、互动、发表情，但不能发言。聊天框上方也有登录设置说明～', 3800, true);
    } else {
      const who = state.me ? state.me.name : '路人';
      showToast(COARSE
        ? `欢迎来到雨夜，${who}。轻点地面就会走过去，点自动门或按互动按钮就能进店～`
        : `欢迎来到雨夜，${who}。拖动画面转一转，去便利店门口按 E 进店吧～`, 3400, true);
    }
  } else if (state.me && state.me.admin) {
    showToast(`🛡 管理员 ${state.me.name} 回来了`, 2200, true);
  } else if (state.isGuest) {
    showToast('👤 游客模式回来了，继续逛逛吧～', 2000, true);
  } else {
    showToast('欢迎回来，雨还在下～', 2000, true);
  }
}

function updateAdminUI() {
  const isAdmin = Boolean(state.me && state.me.admin);
  const isGuest = Boolean(state.isGuest) && !isAdmin;
  if (els.adminBadge) els.adminBadge.hidden = !isAdmin;
  els.app.classList.toggle('is-admin', isAdmin);
  els.app.classList.toggle('is-guest', isGuest);
  if (els.guestBadge) els.guestBadge.hidden = !isGuest;
  if (els.guestHint) els.guestHint.hidden = !isGuest;
  if (els.adminPanel) els.adminPanel.hidden = !isAdmin;
  if (els.chatInput) {
    els.chatInput.disabled = isGuest;
    els.chatInput.placeholder = isGuest
      ? '游客模式不能发言…（可散步、互动、发表情）'
      : isAdmin
        ? '管理员：输入 /help 查看管理命令（Enter 发送）'
        : '说点什么…（Enter 发送）';
  }
  if (els.btnSend) els.btnSend.disabled = isGuest;
  renderAdminPanel();
}

function onRoom(msg) {
  const room = msg && msg.room ? msg.room : msg;
  applyRoom(room);
  if (state.me && state.me.admin) {
    // 管理员自己的设置面板随时同步
    renderAdminPanel();
  }
}

function onChatClear(msg) {
  state.messages = msg && msg.m ? [msg.m] : [];
  state.unread = 0;
  rebuildChat();
  if (msg && msg.m) showToast(msg.m.text, 2400);
}

function onServerError(msg) {
  const text = (msg && msg.text) || '没能进入雨夜，检查一下再试试。';
  if (state.joined) { showToast(text, 2600); return; }
  state.entering = false;
  state.connecting = false;
  state.serverRejected = true;
  state.joinAsGuest = false;
  setEnterLoading(false);
  cleanupSocket();
  els.app.classList.add('is-lobby');
  els.lobby.setAttribute('aria-hidden', 'false');
  if (msg && msg.code === 'needPass') {
    state.room.access = 'password'; state.room.needPass = true;
  } else if (msg && msg.code === 'closed') {
    state.room.access = 'closed';
  } else if (msg && msg.code === 'guestDisabled') {
    state.room.allowGuest = false;
  }
  renderRoomState();
  setLobbyError(text);
  if (msg && msg.code === 'needPass' && els.roomPass) {
    requestAnimationFrame(() => { try { els.roomPass.focus({ preventScroll: true }); } catch { /* noop */ } });
  }
}

function onKicked(msg) {
  returnToLobby((msg && msg.text) || '你被管理员请出了雨夜。');
}

/** 被请出/封禁后回到大厅：清空房间状态但保留昵称、颜色与管理员口令输入 */
function returnToLobby(text) {
  stopPing();
  cleanupSocket();
  if (radio.started) radio.applyEnabled(false);
  state.joined = false;
  state.joinedOnce = false;
  state.entering = false;
  state.connecting = false;
  state.firstWelcomeShown = false;
  state.isGuest = false;
  state.joinAsGuest = false;
  state.me = null;
  state.players.clear();
  state.lights.clear();
  state.items = [];
  state.messages = [];
  state.top = [];
  state.unread = 0;
  state.prompt = null;
  state.inLobby = true;
  state.chatOpen = false;
  state.bagOpen = false;
  lastPromptSig = '';
  lastSentInput = { x: 99, y: 99 };
  els.app.classList.remove('is-playing', 'in-store', 'chat-open', 'is-admin');
  els.app.classList.add('is-lobby');
  els.hud.setAttribute('aria-hidden', 'true');
  els.lobby.setAttribute('aria-hidden', 'false');
  els.chatPanel.classList.remove('open');
  els.chatPanel.setAttribute('aria-hidden', 'true');
  els.bagPanel.classList.remove('open');
  els.bagPanel.setAttribute('aria-hidden', 'true');
  els.btnChat.setAttribute('aria-expanded', 'false');
  els.interactBar.classList.remove('show');
  els.interactBar.setAttribute('aria-hidden', 'true');
  hideReconnect();
  state.reconnectAttempts = 0;
  setEnterLoading(false);
  updateAdminUI();
  refreshRoomInfo();
  renderOnline();
  renderTop();
  renderScore();
  renderBag();
  updateBadge();
  setLobbyError(text || '你被管理员请出了雨夜。');
}

function onPlayerJoin(msg) {
  // AOI 模式下不在 join 广播里直接建人（可能不在视野内），等下一帧快照的 j 增量再出现在场景里
  if (typeof msg.online === 'number') state.online = msg.online;
  if (Array.isArray(msg.top)) state.top = msg.top.slice();
  else state.top = computeTop();
  renderOnline();
  renderTop();
}

function onPlayerLeave(msg) {
  const id = typeof msg === 'object' && msg ? msg.id : msg;
  if (typeof msg === 'object' && msg) {
    if (typeof msg.online === 'number') state.online = msg.online;
    if (Array.isArray(msg.top)) state.top = msg.top.slice();
  }
  if (state.players.has(id)) state.players.delete(id);
  if (!Array.isArray(msg && msg.top)) state.top = computeTop();
  renderOnline();
  renderTop();
}

function onSnapshot(msg) {
  const list = msg.p || [];
  // AOI 增量：d = 离开视野的玩家 id；j = 进入视野的玩家公开信息
  if (Array.isArray(msg.d)) {
    for (const id of msg.d) {
      if (state.me && id === state.me.id) continue;
      state.players.delete(id);
    }
  }
  if (Array.isArray(msg.j)) {
    const meId = state.me ? state.me.id : -1;
    for (const row of msg.j) {
      if (!Array.isArray(row)) continue;
      const [id, name, color, flags, score, umbrella, zone, sit, ride] = row;
      if (id === meId) continue;
      const admin = Boolean(flags & 1);
      const guest = Boolean(flags & 2);
      const existing = state.players.get(id);
      if (existing) {
        existing.name = typeof name === 'string' ? name : existing.name;
        existing.score = Number.isFinite(score) ? score : existing.score;
        existing.admin = admin;
        existing.guest = guest;
        existing.umbrella = Boolean(umbrella);
        existing.zone = zoneOf(zone);
        existing.sit = Boolean(sit);
        existing.ride = Boolean(ride);
        continue;
      }
      const p = makePlayer({
        id, name, color, admin, guest,
        umbrella: Boolean(umbrella),
        score: Number.isFinite(score) ? score : 0,
        zone: zoneOf(zone),
        sit: Boolean(sit),
        ride: Boolean(ride),
        x: 0, y: 0, dir: 2,
      });
      p.tx = 0; p.ty = 0;
      p.fresh = true; // 等同一帧 p 列表给出坐标，避免从 (0,0) 滑入
      state.players.set(id, p);
    }
  }
  for (const row of list) {
    const [id, x, y, dir, flags, score, zone] = row;
    const p = state.players.get(id);
    if (!p) continue;
    p.tx = x; p.ty = y;
    p.remoteMoving = Boolean(flags & 1);
    const prevScore = p.score;
    p.score = score;
    const sit = Boolean(flags & 4);
    const riding = Boolean(flags & 8);
    const z = zoneOf(zone);
    if (p === state.me) {
      const wasSit = p.sit;
      p.sit = sit;
      // 乘车状态以 ride 消息（上下车）为准；这里只在服务端说已下车时兜底清掉
      if (!riding && p.ride) p.ride = null;
      if (sit !== wasSit || riding) {
        // 坐下贴合座位 / 起身挪到椅子前沿 / 坐在车上：都直接采纳服务端坐标
        p.x = x; p.y = y; p.tx = x; p.ty = y; p.dir = dir;
      }
      if ((p.zone || 'street') !== z) applySelfZone(z, x, y, dir);
      continue;
    }
    p.dir = dir;
    p.umbrella = Boolean(flags & 2);
    const zoneChanged = (p.zone || 'street') !== z;
    const sitChanged = p.sit !== sit;
    const rideChanged = Boolean(p.ride) !== riding;
    p.zone = z;
    p.sit = sit;
    p.ride = riding;
    if (p.fresh) {
      p.x = x; p.y = y; p.tx = x; p.ty = y;
      p.fresh = false;
    } else if (zoneChanged || rideChanged || (sit && sitChanged)) { p.x = x; p.y = y; }
    if (zoneChanged) p.bubble = null;
    if (p.score !== prevScore) { /* 远端分数变化由 take 事件驱动榜单 */ }
  }
}

function onPong(msg) {
  const sent = state.pingSent.get(msg.c);
  if (sent !== undefined) {
    state.pingSent.delete(msg.c);
    const rtt = performance.now() - sent;
    clockOffset = msg.s + rtt / 2 - Date.now();
  }
}

function onChat(m) {
  if (!m) return;
  state.messages.push(m);
  if (state.messages.length > 80) state.messages.splice(0, state.messages.length - 80);
  const nearBottom = els.chatList.scrollHeight - els.chatList.scrollTop - els.chatList.clientHeight < 90;
  appendChat(m, true);
  const mine = state.me && m.id === state.me.id;
  if (m.sys) {
    if (m.adminSay) showToast(m.text, 4200, true);
  } else {
    const p = state.players.get(m.id);
    if (p) p.bubble = { text: m.text, until: serverNow() + 5600 };
    if (!state.chatOpen && !mine) {
      state.unread += 1;
      updateBadge();
    }
  }
  if (state.chatOpen && (nearBottom || mine || m.sys)) scrollChatToBottom();
}

function onEmote(msg) {
  const p = state.players.get(msg.id);
  if (!p || !EMOTE_IDS.includes(msg.e)) return;
  p.actionId = msg.e;
  p.actionStart = msg.n || serverNow();
}

function computeTop() {
  return [...state.players.values()]
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, 5)
    .map((p) => [p.name, p.score, p.color]);
}

function onTake(msg) {
  state.lights.delete(msg.light);
  const who = state.players.get(msg.by);
  if (who) who.score = msg.score;
  const mine = state.me && msg.by === state.me.id;
  if (mine) {
    state.me.score = msg.score;
    renderer.floater(msg.x, msg.y, '+1 拾光', '#ffe184', 'street');
    radio.chime(msg.score);
    showToast(`✨ 拾到一缕暖光 · 今夜第 ${msg.score} 缕`, 1700, true);
  } else {
    renderer.floater(msg.x, msg.y, `${who ? who.name : '有人'} +1`, '#d9e9ff', 'street');
  }
  if (who) {
    const name = who.name, color = who.color;
    const rest = (state.top || []).filter((r) => r[0] !== name);
    if (who.score > 0) rest.push([name, who.score, color]);
    state.top = rest.sort((a, b) => b[1] - a[1]).slice(0, 5);
  } else if (mine && state.me) {
    const rest = (state.top || []).filter((r) => r[0] !== state.me.name);
    if (state.me.score > 0) rest.push([state.me.name, state.me.score, state.me.color]);
    state.top = rest.sort((a, b) => b[1] - a[1]).slice(0, 5);
  }
  renderScore();
  renderTop();
  if (mine) popEl(els.myScore);
}

function onLightSpawn(l) {
  if (!Array.isArray(l)) return;
  state.lights.set(l[0], { id: l[0], x: l[1], y: l[2] });
}

// ---------------------------------------------------------------------------
// 互动 / 进出便利店 / 口袋
// ---------------------------------------------------------------------------

function syncZoneUI() {
  const z = state.me ? state.me.zone : 'street';
  els.app.classList.toggle('in-store', z !== 'street');
}

// 坐在车上时的互动提示：行驶中显示到站倒计时；停靠时提示可在本站下车
function ridePrompt(ride, now) {
  const pose = ridePose(ride, now);
  if (!pose) return null;
  const isTrain = ride.kind === 'train' || ride.kind === 'train2';
  const icon = isTrain ? '🚆' : '🚌';
  const name = ride.kind === 'train2' ? 'Y02 支线' : isTrain ? 'Y01 慢车' : (BUS_LINES[ride.line || 0] || BUS_LINES[0]).short + ' 环线';
  if (pose.atStop) {
    const it = IT_BY_ID[pose.atStop];
    const label = it ? it.label : '本站';
    const dwell = pose.dwellLeft != null ? pose.dwellLeft : pose.eta;
    const left = Math.max(1, Math.ceil(dwell || 0));
    return { kind: 'ride', icon: '🚪', text: `下车 · ${label}`, sub: `${icon} ${name}停靠中 · 约 ${left} 秒后发车` };
  }
  const nextIt = IT_BY_ID[pose.nextStop];
  const nextLabel = nextIt ? nextIt.label : '下一站';
  const eta = Math.max(1, Math.ceil(pose.eta || 0));
  return { kind: 'ride', icon, text: `${icon} ${name} · 约 ${eta} 秒后到 ${nextLabel}`, sub: '坐着看雨 · 到站停稳后按 E 或点按钮下车' };
}

// 互动点的提示文案：公交站 / 慢车站台按共享时刻表显示「还有几秒进站 / 进站停靠中可上车」
function interactPrompt(me, it) {
  let text = it.verb;
  let sub = it.label;
  if (it.kind === 'sit' && me.sit) text = '起身继续散步';
  if (it.kind === 'bus' && it.next && BUS_STOP_IDS.has(it.id)) {
    const li = busLineOfStop(it.id);
    const line = BUS_LINES[li] || BUS_LINES[0];
    const eta = busEta(serverNow(), it.id, li);
    if (eta != null && eta <= 0.001) { text = `🚌 ${line.short} 进站停靠中 · 上车`; sub = `${it.label} · 上车后随车去下一站`; }
    else if (eta != null) { text = `等 ${line.short} 进站 · 约 ${Math.max(1, Math.ceil(eta))} 秒`; sub = `${it.label} · 车停稳后再上车`; }
  } else if (it.kind === 'train' || it.kind === 'train2') {
    const y2 = it.kind === 'train2';
    const short = y2 ? 'Y02' : 'Y01';
    const eta = y2 ? trainEta2(serverNow(), it.id) : trainEta(serverNow(), it.id);
    if (eta != null && eta <= 0.001) { text = `🚆 ${short} 进站停靠中 · 上车`; sub = `${it.label} · 上车后随车去下一站`; }
    else if (eta != null) { text = `等 ${short} 进站 · 约 ${Math.max(1, Math.ceil(eta))} 秒`; sub = `${it.label} · 车停稳后再上车`; }
  }
  return { kind: 'use', id: it.id, item: it, icon: it.icon, text, sub };
}

/** 门提示对应的拾取盒归属：在室内时出口提示 z 是 'street'，但命中的是当前这间屋的拾取盒 */
function doorPromptHitId(pr, me) {
  if (!pr || !me) return null;
  return pr.z === 'street' ? (me.zone || 'street') : pr.z;
}

function refreshInteract(force = false) {
  const me = state.me;
  let prompt = null;
  if (state.joined && me) {
    const zone = me.zone || 'street';
    if (me.ride) {
      const sNow = serverNow();
      prompt = ridePrompt(me.ride, sNow);
      const rp = ridePose(me.ride, sNow);
      const at = Boolean(rp && rp.atStop);
      if (at && !state.rideBellOn) radio.sfx('bell');
      state.rideBellOn = at;
    } else {
      state.rideBellOn = false;
      const inStore = zone === 'store';
      let nearIt = null, nearD = Infinity;
      for (const it of INTERACTABLES) {
        if (it.zone !== zone) continue;
        const d = Math.hypot(me.x - it.x, me.y - it.y);
        if (d <= it.r && d < nearD) { nearD = d; nearIt = it; }
      }
      if (inStore || DOOR_BY_ZONE[zone]) {
        const ex = DOOR_BY_ZONE[zone] && DOOR_BY_ZONE[zone].exit;
        if (ex && Math.hypot(me.x - ex.x, me.y - ex.y) <= ex.r + 0.2) {
          const d = DOOR_BY_ZONE[zone];
          prompt = { kind: 'door', z: 'street', icon: '🚪', text: d.leave, sub: d.label + ' · 出口' };
        }
      } else {
        for (const d of DOORS) {
          if (Math.hypot(me.x - d.outside.x, me.y - d.outside.y) <= d.radius + 0.25) {
            prompt = { kind: 'door', z: d.zone, icon: d.icon, text: d.enter, sub: d.label + ' · ' + d.sub };
            break;
          }
        }
      }
      if (!prompt && nearIt) prompt = interactPrompt(me, nearIt);
    }
  }
  state.prompt = prompt;
  const sig = prompt ? `${prompt.kind}|${prompt.id || prompt.z}|${prompt.icon}|${prompt.text}` : '';
  if (sig !== lastPromptSig || force) {
    lastPromptSig = sig;
    if (!prompt) {
      els.interactBar.classList.remove('show');
      els.interactBar.setAttribute('aria-hidden', 'true');
    } else {
      els.interactIcon.textContent = prompt.icon;
      els.interactText.textContent = prompt.text;
      els.interactSub.textContent = prompt.sub;
      els.interactBar.classList.add('show');
      els.interactBar.setAttribute('aria-hidden', 'false');
    }
  }
}

function computeHighlight() {
  const pr = state.prompt;
  if (!pr || !state.me) return null;
  if (pr.kind === 'ride') return null; // 坐在车上不显示地面光圈
  if (pr.kind === 'use') {
    const it = pr.item;
    return it ? { x: it.x, y: it.y, r: it.r, zone: it.zone } : null;
  }
  const d = DOOR_BY_ZONE[pr.z];
  if (pr.z !== 'street' && d) return { x: d.outside.x, y: d.outside.y, r: 0.95, zone: 'street' };
  const cur = DOOR_BY_ZONE[state.me.zone];
  if (cur) return { x: cur.exit.x, y: cur.exit.y, r: cur.exit.r, zone: state.me.zone };
  return { x: STORE_WORLD.exit.x, y: STORE_WORLD.exit.y, r: STORE_WORLD.exit.r, zone: 'store' };
}

function doInteract() {
  const pr = state.prompt;
  if (!state.joined || !state.me || !pr) return;
  const now = performance.now();
  if (now < state.interactCooldownUntil) return;
  state.interactCooldownUntil = now + (pr.kind === 'door' ? 700 : pr.kind === 'ride' ? 600 : 240);
  if (pr.kind === 'use') send({ t: 'use', id: pr.id });
  else if (pr.kind === 'door') send({ t: 'zone', z: pr.z });
  else if (pr.kind === 'ride') send({ t: 'ride', a: 'off' });
  popEl(els.interactIcon);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(pr.kind === 'ride' ? 22 : 12); } catch { /* noop */ }
  }
}

function renderBag() {
  const items = state.items || [];
  els.bagCount.textContent = String(items.length);
  els.btnBag.classList.toggle('has-items', items.length > 0);
  els.btnBag.setAttribute('aria-pressed', String(state.bagOpen));
  els.bagPanel.classList.toggle('open', state.bagOpen);
  els.bagPanel.setAttribute('aria-hidden', String(!state.bagOpen));
  if (!state.bagOpen) return;
  els.bagGrid.textContent = '';
  if (!items.length) {
    const p = document.createElement('p');
    p.className = 'bag-empty';
    p.textContent = '口袋里空空的。去便利店逛逛，或者跟街上的东西互动一下吧。';
    els.bagGrid.appendChild(p);
    return;
  }
  for (const id of items) {
    const item = ITEMS[id];
    if (!item) continue;
    const d = document.createElement('div');
    d.className = 'bag-item';
    const ic = document.createElement('span');
    ic.className = 'bag-ic'; ic.textContent = item.icon; ic.setAttribute('aria-hidden', 'true');
    const nm = document.createElement('span');
    nm.className = 'bag-nm'; nm.textContent = item.name;
    const g = document.createElement('button');
    g.type = 'button';
    g.className = 'bag-gift-btn';
    g.textContent = '🎁';
    g.title = `把「${item.name}」送给身边的人`;
    g.setAttribute('aria-label', g.title);
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      state.giftItem = state.giftItem === id ? null : id;
      renderBag();
    });
    d.append(ic, nm, g);
    els.bagGrid.appendChild(d);
  }
  renderGiftTargets();
}

function setBagOpen(open) {
  const next = Boolean(open) && state.joined;
  if (next === state.bagOpen) return;
  state.bagOpen = next;
  if (next && state.chatOpen) setChatOpen(false);
  if (next && state.passportOpen) setPassportOpen(false);
  if (next && state.questOpen) setQuestOpen(false);
  if (next && state.boardOpen) setBoardOpen(false);
  if (!next) state.giftItem = null;
  renderBag();
}

// ---------------------------------------------------------------------------
// 发送动作
// ---------------------------------------------------------------------------

function sendInput(force = false) {
  if (!state.joined) return;
  const rx = Math.round(state.input.x * 1000) / 1000;
  const ry = Math.round(state.input.y * 1000) / 1000;
  if (!force && rx === lastSentInput.x && ry === lastSentInput.y) return;
  if (send({ t: 'in', x: rx, y: ry })) lastSentInput = { x: rx, y: ry };
}

function toggleUmbrella() {
  if (!state.joined || !state.me) return;
  if (isInteriorZone(state.me.zone)) { showToast('屋里不用撑伞，门口有伞架可以放。', 1800); return; }
  state.me.umbrella = !state.me.umbrella;
  send({ t: 'umbrella', on: state.me.umbrella });
  updateUmbrellaUI();
  renderer.splash(state.me.x, state.me.y, 1.05);
}

function updateUmbrellaUI() {
  const open = state.me ? state.me.umbrella : true;
  els.btnUmbrella.setAttribute('aria-pressed', String(open));
  els.umbrellaLabel.textContent = open ? '撑伞中 · 收起' : '未撑伞 · 撑开';
}

function triggerEmote(id) {
  if (!state.joined || !EMOTE_IDS.includes(id)) return;
  const now = performance.now();
  if (now < state.emoteCooldownUntil) return;
  state.emoteCooldownUntil = now + 460;
  send({ t: 'emote', e: id });
  const all = els.emoteDock.querySelectorAll('.emote-btn');
  for (const b of all) {
    if (b.dataset.emote === id) {
      b.classList.add('cooling');
      setTimeout(() => b.classList.remove('cooling'), 470);
    }
  }
}

async function toggleMusic() {
  if (!radio.supported) { showToast('当前浏览器不支持环境音合成'); return; }
  if (!radio.started) {
    radio.enabled = true;
    await radio.init();
  } else {
    await radio.toggle();
  }
  state.musicPref = radio.enabled;
  saveProfile();
  updateMusicUI();
  showToast(radio.enabled ? `🎵 雨夜电台已打开 · ${radio.station.name}` : '🔇 雨夜电台已静音', 1500);
}

async function switchStation(step = 1) {
  if (!radio.supported) { showToast('当前浏览器不支持电台合成'); return; }
  const st = await radio.cycleStation(step);
  if (!st) return;
  state.musicStation = st.id;
  state.musicPref = radio.enabled;
  saveProfile();
  updateMusicUI();
  showToast(`📻 换台：${st.name} · FM ${st.fm}`, 1700);
}

function updateMusicUI() {
  const st = radio.station;
  if (!radio.supported) {
    els.btnMusic.classList.add('is-muted');
    els.btnMusic.setAttribute('aria-pressed', 'false');
    els.musicLabel.textContent = '雨夜电台 · 不支持';
    return;
  }
  const on = radio.enabled;
  els.btnMusic.classList.toggle('is-muted', !on);
  els.btnMusic.setAttribute('aria-pressed', String(on));
  els.btnMusic.title = `${on ? '静音' : '打开'}雨夜电台（Y）· 按 Z / X 换台`;
  els.musicLabel.textContent = on ? `雨夜电台 · ${st.name}` : '雨夜电台 · 已静音';
  if (els.musicSub) els.musicSub.textContent = st.sub;
}

// ---------------------------------------------------------------------------
// HUD 渲染
// ---------------------------------------------------------------------------

function renderOnline() {
  const local = state.players.size || 1;
  const n = typeof state.online === 'number' && state.online >= local ? state.online : local;
  els.onlineCount.textContent = String(n);
  els.chatOnline.textContent = String(n);
}

function renderScore() {
  els.myScore.textContent = String(state.me ? state.me.score : 0);
}

function renderTop() {
  const box = els.topList;
  box.textContent = '';
  const rows = [];
  const top = state.top || [];
  const myName = state.me ? state.me.name : '';
  for (let i = 0; i < top.length; i++) {
    const [name, score, color] = top[i];
    rows.push({ name, score, color, rank: i + 1, me: name === myName });
  }
  if (state.me && state.me.score > 0 && !rows.some((r) => r.me)) {
    rows.push({ name: state.me.name, score: state.me.score, color: state.me.color, rank: rows.length + 1, me: true });
  }
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'sb-empty';
    li.textContent = '还没有人拾到暖光，去街上走走吧';
    box.appendChild(li);
    return;
  }
  for (const r of rows) {
    const li = document.createElement('li');
    li.className = 'sb-row' + (r.me ? ' me' : '');
    const rank = document.createElement('span'); rank.className = 'sb-rank'; rank.textContent = String(r.rank);
    const name = document.createElement('span'); name.className = 'sb-name'; name.textContent = r.me ? `${r.name}（你）` : r.name;
    name.style.color = (COLORS[r.color] && COLORS[r.color].tag) || '#e8f0ff';
    const pts = document.createElement('span'); pts.className = 'sb-pts'; pts.textContent = String(r.score);
    li.append(rank, name, pts);
    box.appendChild(li);
  }
}

// ---------------------------------------------------------------------------
// 聊天室
// ---------------------------------------------------------------------------

function scrollChatToBottom() {
  const doScroll = () => { els.chatList.scrollTop = els.chatList.scrollHeight; };
  doScroll();
  requestAnimationFrame(doScroll);
}

function updateBadge() {
  const n = state.unread;
  els.chatBadge.hidden = n <= 0;
  els.chatBadge.textContent = n > 99 ? '99+' : String(n);
}

function setChatOpen(open) {
  if (open === state.chatOpen) {
    if (open) { scrollChatToBottom(); els.chatInput.focus({ preventScroll: true }); }
    return;
  }
  state.chatOpen = open;
  els.app.classList.toggle('chat-open', open);
  els.chatPanel.classList.toggle('open', open);
  els.chatPanel.setAttribute('aria-hidden', String(!open));
  els.btnChat.setAttribute('aria-expanded', String(open));
  els.chatFabLabel.textContent = open ? '收起聊天室' : '打开聊天室';
  if (open) {
    if (state.bagOpen) setBagOpen(false);
    if (state.passportOpen) setPassportOpen(false);
    if (state.questOpen) setQuestOpen(false);
    if (state.boardOpen) setBoardOpen(false);
    state.unread = 0;
    updateBadge();
    scrollChatToBottom();
    requestAnimationFrame(() => {
      scrollChatToBottom();
      els.chatInput.focus({ preventScroll: true });
    });
  } else {
    els.chatInput.blur();
  }
}

function appendChat(m, animate = true) {
  const el = document.createElement('div');
  if (m.sys) {
    el.className = 'msg sys' + (m.adminSay ? ' admin-say' : '') + (m.adminNote ? ' admin-note' : '');
    const tx = document.createElement('div');
    tx.className = 'sys-text';
    tx.textContent = m.text;
    el.appendChild(tx);
  } else {
    const mine = state.me && m.id === state.me.id;
    const fromAdmin = Boolean(m.admin);
    el.className = 'msg' + (mine ? ' mine' : '') + (fromAdmin ? ' from-admin' : '');
    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    const name = document.createElement('span');
    name.className = 'msg-name';
    name.textContent = `${fromAdmin ? '🛡 ' : ''}${m.name}${mine ? '（你）' : ''}`;
    if (!fromAdmin) name.style.color = (COLORS[m.color] && COLORS[m.color].tag) || '#ffd166';
    const tm = document.createElement('span');
    tm.className = 'msg-time';
    tm.textContent = formatTime(m.ts);
    meta.append(name, tm);
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = m.text;
    el.append(meta, bubble);
  }
  if (!animate) el.style.animation = 'none';
  els.chatList.appendChild(el);
  while (els.chatList.children.length > 140) els.chatList.removeChild(els.chatList.firstChild);
}

function rebuildChat() {
  els.chatList.textContent = '';
  for (const m of state.messages) appendChat(m, false);
  updateBadge();
  if (state.chatOpen) scrollChatToBottom();
}

function submitChat() {
  if (state.isGuest && !(state.me && state.me.admin)) {
    showToast('👤 游客模式不能发言；退出后填个昵称正式进入就能聊天啦', 2600);
    return;
  }
  const raw = els.chatInput.value;
  const text = raw.trim();
  if (!text) return;
  if (!state.joined) { showToast('还没连上雨夜，稍等一下…'); return; }
  if (text.length > WORLD.chatMax) { showToast('说得有点长，精简一下吧'); return; }
  send({ t: 'chat', text });
  els.chatInput.value = '';
  els.chatCount.textContent = `0/${WORLD.chatMax}`;
}

function buildEmoteDock() {
  els.emoteDock.textContent = '';
  EMOTES.forEach((em) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'emote-btn';
    b.dataset.emote = em.id;
    b.title = `${em.label}（快捷键 ${em.key}）`;
    b.setAttribute('aria-label', `${em.label}，快捷键 ${em.key}`);
    const ic = document.createElement('span'); ic.textContent = em.icon; ic.setAttribute('aria-hidden', 'true');
    const k = document.createElement('kbd'); k.textContent = em.key;
    b.append(ic, k);
    b.addEventListener('click', () => { triggerEmote(em.id); b.blur(); });
    els.emoteDock.appendChild(b);
  });
}

// ---------------------------------------------------------------------------
// 输入：键盘 + 点击地面自动寻路（手机端不再需要虚拟摇杆） + 环绕相机
// ---------------------------------------------------------------------------

// 坐着时一走动就起身：与服务端一致，座位在长椅碰撞体里时先挪到前沿空地
function standUpLocal(me) {
  me.sit = false;
  if (collidesIn(me.zone || 'street', me.x, me.y)) {
    const spot = sitSpotFor(me.x, me.y) || BENCH_SPOT;
    me.x = spot.standX; me.y = spot.standY;
    me.tx = spot.standX; me.ty = spot.standY;
  }
}

function updateInput() {
  const me = state.me;
  let sx = ((keys.has('d') || keys.has('arrowright')) ? 1 : 0) - ((keys.has('a') || keys.has('arrowleft')) ? 1 : 0);
  let sy = ((keys.has('s') || keys.has('arrowdown')) ? 1 : 0) - ((keys.has('w') || keys.has('arrowup')) ? 1 : 0);
  if (me && me.ride) { sx = 0; sy = 0; } // 坐在车上不能走动，到位靠 E / 互动按钮下车
  if (sx || sy) {
    if (moveTarget) cancelAutoMove(true); // 键盘接管，取消点击移动
    const [wx, wy] = renderer.groundInput(sx, sy);
    state.input.x = wx;
    state.input.y = wy;
    if (me && me.sit) standUpLocal(me);
  } else if (!steerAutoMove()) {
    state.input.x = 0;
    state.input.y = 0;
  }
  sendInput(false);
}

// ---------------------------------------------------------------------------
// 点击地面移动：区域栅格（0.25 格）A* 之外最省事的 BFS + 视线拉直，逐帧朝下一个路点走
// ---------------------------------------------------------------------------

const NAV_STEP = 0.25;
const NAV_CLEAR = WORLD.playerRadius + 0.06; // 栅格可走判定略留余量
const navCache = new Map();

function navGrid(zone) {
  let g = navCache.get(zone);
  if (g) return g;
  const z = ZONES[zone] || ZONES.street;
  const b = z.bounds;
  const w = Math.max(1, Math.ceil((b.maxX - b.minX) / NAV_STEP));
  const h = Math.max(1, Math.ceil((b.maxY - b.minY) / NAV_STEP));
  const cells = new Uint8Array(w * h); // 1 = 可走
  for (let iy = 0; iy < h; iy++) {
    const y = b.minY + (iy + 0.5) * NAV_STEP;
    for (let ix = 0; ix < w; ix++) {
      const x = b.minX + (ix + 0.5) * NAV_STEP;
      cells[iy * w + ix] = collidesIn(zone, x, y, NAV_CLEAR) ? 0 : 1;
    }
  }
  g = { zone, minX: b.minX, minY: b.minY, w, h, cells };
  navCache.set(zone, g);
  return g;
}

// 栅格上的视线检测：沿线段采样，经过的格子都可走
function navLineFree(g, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy);
  const n = Math.max(1, Math.ceil(d / (NAV_STEP * 0.4)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ix = Math.floor((ax + dx * t - g.minX) / NAV_STEP);
    const iy = Math.floor((ay + dy * t - g.minY) / NAV_STEP);
    if (ix < 0 || iy < 0 || ix >= g.w || iy >= g.h) return false;
    if (!g.cells[iy * g.w + ix]) return false;
  }
  return true;
}

/** 规划从 (sx,sy) 到 (tx,ty) 的行走折线（点列）；不可达返回 null。 */
function planPath(zone, sx, sy, tx, ty) {
  const g = navGrid(zone);
  const { w, h, cells, minX, minY } = g;
  const cx = (ix) => minX + (ix + 0.5) * NAV_STEP;
  const cy = (iy) => minY + (iy + 0.5) * NAV_STEP;
  const inGrid = (ix, iy) => ix >= 0 && iy >= 0 && ix < w && iy < h;
  const freeAt = (ix, iy) => inGrid(ix, iy) && Boolean(cells[iy * w + ix]);
  const clampCell = (x, y) => [
    Math.min(w - 1, Math.max(0, Math.floor((x - minX) / NAV_STEP))),
    Math.min(h - 1, Math.max(0, Math.floor((y - minY) / NAV_STEP))),
  ];
  // 所在格被挡（贴着墙 / 点到障碍物里）时，在附近按环向外找最近的可走格
  const nearestFree = (ix, iy, px, py, maxR) => {
    if (freeAt(ix, iy)) return [ix, iy];
    for (let r = 1; r <= maxR; r++) {
      let best = null, bd = Infinity;
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = ix + dx, ny = iy + dy;
          if (!freeAt(nx, ny)) continue;
          const d = (cx(nx) - px) ** 2 + (cy(ny) - py) ** 2;
          if (d < bd) { bd = d; best = [nx, ny]; }
        }
      }
      if (best) return best;
    }
    return null;
  };

  const [six, siy] = clampCell(sx, sy);
  const [tix0, tiy0] = clampCell(tx, ty);
  const s = nearestFree(six, siy, sx, sy, 4);
  const t = nearestFree(tix0, tiy0, tx, ty, 8);
  if (!s || !t) return null;
  // 点中的格子本身可走、且点没踩进碰撞体：最后一小段就走到手指点的精确位置
  const exact = t[0] === tix0 && t[1] === tiy0
    && !collidesIn(zone, tx, ty, WORLD.playerRadius + 0.02);
  const ex = exact ? tx : cx(t[0]);
  const ey = exact ? ty : cy(t[1]);

  const startIdx = s[1] * w + s[0];
  const goalIdx = t[1] * w + t[0];
  const pts = [];
  if (startIdx !== goalIdx) {
    const prev = new Int32Array(w * h).fill(-1);
    const queue = new Int32Array(w * h);
    let qh = 0, qt = 0;
    queue[qt++] = startIdx;
    prev[startIdx] = startIdx;
    let found = false;
    while (qh < qt && !found) {
      const cur = queue[qh++];
      const x0 = cur % w, y0 = (cur - x0) / w;
      for (let k = 0; k < 4; k++) {
        const nx = x0 + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y0 + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (!freeAt(nx, ny)) continue;
        const ni = ny * w + nx;
        if (prev[ni] !== -1) continue;
        prev[ni] = cur;
        if (ni === goalIdx) { found = true; break; }
        queue[qt++] = ni;
      }
    }
    if (!found) return null;
    for (let cur = goalIdx; cur !== startIdx; cur = prev[cur]) {
      pts.push({ x: cx(cur % w), y: cy(Math.floor(cur / w)) });
    }
    pts.reverse();
  }
  pts.push({ x: ex, y: ey });

  // 视线拉直：每个锚点尽量直接连到最远的看得见的路点
  const out = [];
  let ax = sx, ay = sy;
  for (let i = 0; i < pts.length;) {
    let far = i;
    for (let j = pts.length - 1; j > i; j--) {
      if (navLineFree(g, ax, ay, pts[j].x, pts[j].y)) { far = j; break; }
    }
    out.push(pts[far]);
    ax = pts[far].x; ay = pts[far].y;
    i = far + 1;
  }
  return out;
}

function cancelAutoMove(clearMarker = true) {
  moveTarget = null;
  state.autoInteract = null;
  if (clearMarker) { renderer.clearMoveMarker(); renderer.clearMovePath(); }
}

/** 朝下一个路点转向，写入 state.input；已到达 / 失效返回 false。 */
function steerAutoMove() {
  const me = state.me;
  const m = moveTarget;
  if (!m || !me || me.ride || me.sit) return false;
  const zone = me.zone || 'street';
  if (m.zone !== zone) { cancelAutoMove(true); return false; }
  let wp = m.path[m.i];
  while (wp) {
    const d = Math.hypot(wp.x - me.x, wp.y - me.y);
    const isLast = m.i === m.path.length - 1;
    // 中间路点给一点提前转向的量，最后一个路点要真的走到点击处
    if (d <= (isLast ? 0.1 : 0.18)) { m.i++; wp = m.path[m.i]; continue; }
    break;
  }
  if (!wp) {
    const done = m;
    cancelAutoMove(true);
    if (done.auto) state.autoInteract = done.auto; // 到达后自动按一下目标（进店 / 互动）
    return false;
  }
  const dx = wp.x - me.x, dy = wp.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  state.input.x = dx / d;
  state.input.y = dy / d;
  return true;
}

// 每帧驱动点击移动（同时做卡住检测：几乎不动就重规划，实在过不去就停）
function stepAutoMove(dt) {
  const me = state.me;
  if (!state.joined || !me || !moveTarget) return;
  if (me.ride) {
    cancelAutoMove(true);
    state.input.x = 0; state.input.y = 0;
    sendInput(false);
    return;
  }
  if (me.sit) standUpLocal(me);
  if (!steerAutoMove()) {
    state.input.x = 0; state.input.y = 0;
    sendInput(false);
    return;
  }
  const m = moveTarget;
  if (Math.hypot(me.x - m.px, me.y - m.py) > 0.05) {
    m.px = me.x; m.py = me.y; m.stuck = 0;
  } else {
    m.stuck += dt;
    if (m.stuck > 1.1) {
      const np = planPath(m.zone, me.x, me.y, m.tx, m.ty);
      if (np && np.length) {
        m.path = np; m.i = 0; m.stuck = 0; m.px = me.x; m.py = me.y;
        const end = np[np.length - 1];
        renderer.setMoveMarker(end.x, end.y);
        renderer.setMovePath(np, m.zone);
      } else {
        cancelAutoMove(true);
        state.input.x = 0; state.input.y = 0;
        sendInput(false);
        return;
      }
    }
  }
  // 方向变化才需要同步给服务端，节流到 ~11Hz
  const nowMs = performance.now();
  if (nowMs - m.lastSend >= 90) { m.lastSend = nowMs; sendInput(false); }
}

// 轻点地面：规划路径并亮起目的地光圈；auto 表示走到后自动互动（{kind:'use',id} / {kind:'door',z}）
function startAutoMove(tx, ty, auto = null, wholeWay = false) {
  const me = state.me;
  if (!me || me.ride) return;
  const zone = me.zone || 'street';
  const b = (ZONES[zone] || ZONES.street).bounds;
  tx = Math.min(b.maxX - NAV_STEP, Math.max(b.minX + NAV_STEP, tx));
  ty = Math.min(b.maxY - NAV_STEP, Math.max(b.minY + NAV_STEP, ty));
  const dx = tx - me.x, dy = ty - me.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) { cancelAutoMove(true); return; } // 点的就是脚下：原地不动
  // 点到很远的地方（地平线 / 远处屋顶）：截断成朝那个方向走一段
  if (d > 48 && !wholeWay) { tx = me.x + (dx / d) * 48; ty = me.y + (dy / d) * 48; }
  const path = planPath(zone, me.x, me.y, tx, ty);
  if (!path || !path.length) { showToast('那边过不去，换个地方点点看。', 1600); return; }
  const end = path[path.length - 1];
  moveTarget = { zone, tx: end.x, ty: end.y, path, i: 0, px: me.x, py: me.y, stuck: 0, lastSend: 0, auto };
  state.autoInteract = null;
  renderer.setMoveMarker(end.x, end.y);
  renderer.setMovePath(path, zone);
}

// 到达目的地后：等服务端同步位置，把「自动按一下」落到真实互动上
function stepAutoInteract() {
  const a = state.autoInteract;
  const me = state.me;
  if (!a || !me) return;
  if (me.ride || moveTarget) { state.autoInteract = null; return; }
  refreshInteract(true);
  const pr = state.prompt;
  const ok = a.kind === 'door'
    ? Boolean(pr && pr.kind === 'door' && pr.z === a.z)
    : Boolean(pr && pr.kind === 'use' && pr.id === a.id);
  if (ok) {
    state.autoInteract = null;
    state.interactCooldownUntil = 0;
    doInteract();
    return;
  }
  // 已走到互动点跟前、但提示被别的提示（如室内出口）占着：直接触发这个互动
  if (a.kind === 'use') {
    const it = INTERACTABLES.find((x) => x.id === a.id);
    if (it && it.zone === (me.zone || 'street') && Math.hypot(me.x - it.x, me.y - it.y) <= it.r - 0.05) {
      state.autoInteract = null;
      state.interactCooldownUntil = 0;
      send({ t: 'use', id: it.id });
      popEl(els.interactIcon);
      return;
    }
  }
  a.tries = (a.tries || 0) + 1;
  if (a.tries > 50) {
    state.autoInteract = null;
    showToast('那边被挡住了，往里走两步再点点看～', 1800);
  }
}

/** 轻点画面：门 → 走过去进出；互动点 → 走过去并自动互动；否则走向地面 */
function handleCanvasTap(clientX, clientY, pointerType) {
  const me = state.me;
  if (!me) return;
  // 室内优先判互动点：从门外斜看进屋时，指向室内物件的射线可能先穿过门洞拾取盒；
  // 而直接点门洞时，地面落点已在屋外（不在物件的可互动半径里），不会误判成互动点
  const touch = pointerType === 'touch' || COARSE;
  const zone = me.zone || 'street';
  const pickIa = () => {
    if (me.ride) return null;
    const gp = renderer.groundPoint(clientX, clientY);
    if (!gp) return null;
    const maxScreen = touch ? 42 : 28;
    let best = null, bd = Infinity;
    for (const it of INTERACTABLES) {
      if (it.zone !== zone) continue;
      if (it.kind === 'sit' && me.sit) continue;
      // 落点必须真的在它的可互动范围里（再靠近屏幕投影才认，避免把普通地面当成点物件）
      if (Math.hypot(gp.x - it.x, gp.z - it.y) > it.r) continue;
      // 点物件本身或脚下地面投影都算点中（室内斜俯视时两者屏幕间距约 30~40px）
      let d = Infinity;
      for (const hy of [0.72, 0.06]) {
        const [sx, sy] = renderer.project(it.x, hy, it.y);
        if (sx < -40 || sx > window.innerWidth + 40 || sy < -40 || sy > window.innerHeight + 40) continue;
        const dd = Math.hypot(sx - clientX, sy - clientY);
        if (dd < d) d = dd;
      }
      if (d < maxScreen && d < bd) { bd = d; best = it; }
    }
    return best;
  };
  const useIa = (best) => {
    const dist = Math.hypot(me.x - best.x, me.y - best.y);
    if (state.prompt && state.prompt.kind === 'use' && state.prompt.id === best.id && dist <= best.r) {
      doInteract();
      return;
    }
    // 已在互动范围里（如刚进屋就站在点位旁、门口提示优先级更高）：直接触发这个互动，别原地干等
    if (dist <= best.r) {
      const now = performance.now();
      if (now < state.interactCooldownUntil) return;
      state.interactCooldownUntil = now + 240;
      send({ t: 'use', id: best.id });
      popEl(els.interactIcon);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(12); } catch { /* noop */ }
      }
      return;
    }
    startAutoMove(best.x, best.y, { kind: 'use', id: best.id });
    showToast(`带你去「${best.label}」～`, 1300);
  };
  if (zone !== 'street') {
    const best = pickIa();
    if (best) { useIa(best); return; }
  }
  // 1) 已站在门口，点的正是这扇门才直接进出（点到别的门仍按远门走过去，避免误进当前门）
  if (state.prompt && state.prompt.kind === 'door') {
    const wantZ = doorPromptHitId(state.prompt, me);
    const hitZ = renderer.hitDoorInfo ? renderer.hitDoorInfo(clientX, clientY) : (renderer.hitDoor(clientX, clientY) ? wantZ : null);
    if (hitZ === wantZ) { doInteract(); return; }
  }
  // 2) 点到任意一扇门（哪怕离得远）：先走过去，到了自动进 / 出
  const dz = renderer.hitDoorInfo ? renderer.hitDoorInfo(clientX, clientY) : null;
  if (dz) {
    const door = DOOR_BY_ZONE[dz];
    if (door) {
      if (me.zone === 'street') { startAutoMove(door.outside.x, door.outside.y, { kind: 'door', z: dz }, true); return; }
      if (me.zone === dz) { startAutoMove(door.exit.x, door.exit.y, { kind: 'door', z: 'street' }, true); return; }
    }
  }
  // 3) 街上点到附近互动点的投影（落点也要在它的可互动范围内，避免把普通地面误判成点物件）
  {
    const best = pickIa();
    if (best) { useIa(best); return; }
  }
  tapGround(clientX, clientY);
  if (pointerType === 'touch' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(8); } catch { /* noop */ }
  }
}

// 轻点屏幕（没点在门上时）：走到点中的地面
function tapGround(clientX, clientY) {
  const me = state.me;
  if (!me) return;
  if (me.ride) { showToast('车还在开，到站停稳后再下车走走吧。', 1800); return; }
  const gp = renderer.groundPoint(clientX, clientY);
  if (!gp) return;
  startAutoMove(gp.x, gp.z);
}

function clearKeys() {
  if (keys.size) {
    keys.clear();
    updateInput();
  }
}

function isTypingTarget(t) {
  return Boolean(t) && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}
function isButtonTarget(t) {
  return Boolean(t) && (t.tagName === 'BUTTON' || t.tagName === 'A');
}

window.addEventListener('keydown', (e) => {
  const t = e.target;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  if (k === 'escape') {
    if (state.mg) { closeMinigame(); e.preventDefault(); return; }
    if (state.photoMode) { setPhotoMode(false); e.preventDefault(); return; }
    if (state.passportOpen) {
      setPassportOpen(false);
      e.preventDefault();
      return;
    }
    if (state.bagOpen) {
      if (state.giftItem) { state.giftItem = null; renderBag(); }
      else setBagOpen(false);
      e.preventDefault();
      return;
    }
    if (state.npcDialogOpen) { closeNpcDialog(); e.preventDefault(); return; }
    if (state.actOpen) { setActOpen(false); e.preventDefault(); return; }
    if (state.shopOpen) { setShopOpen(false); e.preventDefault(); return; }
    if (state.achOpen) { setAchOpen(false); e.preventDefault(); return; }
    if (state.dailyOpen) { setDailyOpen(false); e.preventDefault(); return; }
    if (state.albumOpen) { setAlbumOpen(false); e.preventDefault(); return; }
    if (state.routesOpen) { setRoutesOpen(false); e.preventDefault(); return; }
    if (state.questOpen) {
      setQuestOpen(false);
      e.preventDefault();
      return;
    }
    if (state.boardOpen) {
      setBoardOpen(false);
      e.preventDefault();
      return;
    }
    if (state.chatOpen) {
      setChatOpen(false);
      if (isTypingTarget(t)) t.blur();
      e.preventDefault();
    }
    return;
  }
  if (isTypingTarget(t)) return; // 输入框里的按键交给表单
  if (state.inLobby || !state.joinedOnce) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (state.mg) {
    if (k === 'e' || k === ' ' || k === 'enter' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) mgHit();
    }
    return;
  }
  if (state.photoMode) {
    if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) savePhoto(); return; }
    if (k === 'v') { e.preventDefault(); if (!e.repeat) setPhotoMode(false); return; }
  }
  if (isButtonTarget(t) && (k === 'enter' || e.code === 'Space')) return; // 让按钮保持原生键盘操作

  if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
    e.preventDefault();
    if (!keys.has(k)) { keys.add(k); updateInput(); }
    return;
  }
  if (k === ' ' || e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) toggleUmbrella();
    return;
  }
  if (k === 'e' || k === 'f') {
    e.preventDefault();
    if (!e.repeat) doInteract();
    return;
  }
  if (k === 'b') {
    e.preventDefault();
    setBagOpen(!state.bagOpen);
    return;
  }
  if (k === 'j') {
    e.preventDefault();
    setPassportOpen(!state.passportOpen);
    return;
  }
  if (k === 'v') {
    e.preventDefault();
    if (!e.repeat) setPhotoMode(!state.photoMode);
    return;
  }
  if (k === 'k') {
    e.preventDefault();
    setQuestOpen(!state.questOpen);
    return;
  }
  if (k === 'l') {
    e.preventDefault();
    setBoardOpen(!state.boardOpen);
    return;
  }
  if (k === 'u') { e.preventDefault(); setShopOpen(!state.shopOpen); return; }
  if (k === 'i') { e.preventDefault(); setAchOpen(!state.achOpen); return; }
  if (k === 'o') { e.preventDefault(); setDailyOpen(!state.dailyOpen); return; }
  if (k === 'p') { e.preventDefault(); setAlbumOpen(!state.albumOpen); return; }
  if (k === 'm') { e.preventDefault(); setRoutesOpen(!state.routesOpen); return; }
  if (k === 'n') { e.preventDefault(); if (!e.repeat) talkToNpc(); return; }
  if (k === 'g') { e.preventDefault(); setActOpen(!state.actOpen); return; }
  if (k === 'h') { e.preventDefault(); if (!e.repeat) send({ t: 'eventhelp' }); return; }
  if (k === 'q' || k === 'r') {
    // Q / R 也可以旋转视角（没有鼠标时方便）
    e.preventDefault();
    renderer.orbitBy(k === 'q' ? 60 : -60, 0);
    return;
  }
  if (k === '+' || k === '=' || k === '-' || k === '_') {
    // + / - 缩放（没有滚轮 / 触屏时方便；街道与室内同一套缩放规则）
    e.preventDefault();
    renderer.zoomScale(k === '+' || k === '=' ? 1.1 : 0.9);
    return;
  }
  if (k === 'enter' || k === 't') {
    e.preventDefault();
    if (state.isGuest && !(state.me && state.me.admin)) {
      if (!state.chatOpen) setChatOpen(true);
      showToast('👤 游客模式不能发言，可以散步、互动、发表情', 2000);
      return;
    }
    if (!state.chatOpen) setChatOpen(true); else els.chatInput.focus({ preventScroll: true });
    return;
  }
  if (k === 'y') { e.preventDefault(); toggleMusic(); return; }
  if (k === 'z' || k === 'x') {
    e.preventDefault();
    if (!e.repeat) switchStation(k === 'z' ? 1 : -1);
    return;
  }
  if (k >= '1' && k <= '6' && k.length === 1) {
    e.preventDefault();
    const em = EMOTES[Number(k) - 1];
    if (em) triggerEmote(em.id);
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (keys.delete(k)) updateInput();
});

window.addEventListener('blur', () => {
  keys.clear();
  endOrbit(null);
  updateInput();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { keys.clear(); endOrbit(null); updateInput(); }
});

// 指针操作：
// - 鼠标：左键轻点地面 = 走过去；按住拖动 = 旋转视角；滚轮 = 缩放
// - 触屏：单指轻点地面 = 走过去（点自动门 = 进出）；单指拖动 = 旋转视角；双指捏合 = 缩放
const tapSlopFor = (e) => (e.pointerType === 'touch' ? 10 : 5);

function startOrbit(e) {
  if (orbit.pointerId !== null) return;
  orbit.pointerId = e.pointerId;
  orbit.x = e.clientX; orbit.y = e.clientY;
  try { els.canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  els.canvas.style.cursor = 'grabbing';
  e.preventDefault();
}

function endOrbit(e) {
  if (orbit.pointerId === null) return;
  if (e && e.pointerId !== undefined && e.pointerId !== orbit.pointerId) return;
  const id = orbit.pointerId;
  orbit.pointerId = null;
  try { if (els.canvas.hasPointerCapture(id)) els.canvas.releasePointerCapture(id); } catch { /* noop */ }
  els.canvas.style.cursor = state.joined ? 'grab' : 'default';
}

// 触屏双指捏合缩放（街道与室内同一套缩放规则）
const touches = new Map();
let pinch = null;
const pinchDist = () => {
  const pts = [...touches.values()];
  return pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
};
function endTouch(e) {
  touches.delete(e.pointerId);
  if (pinch && touches.size < 2) pinch = null;
  if (!touches.size) pinchActive = false;
}

els.canvas.addEventListener('pointerdown', (e) => {
  if (!state.joined) return;
  if (state.chatOpen && window.innerWidth <= 760) { setChatOpen(false); return; }
  if (e.pointerType === 'mouse') {
    if (e.button !== 0) return;
    clickTap.id = e.pointerId; clickTap.x = e.clientX; clickTap.y = e.clientY;
    clickTap.t = performance.now(); clickTap.moved = 0; clickTap.slop = tapSlopFor(e);
    startOrbit(e);
    return;
  }
  // 触屏 / 触控笔：第一根手指先当「轻点候选」，小幅抖动不转视角，超过阈值才算拖拽旋转
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1) {
    clickTap.id = e.pointerId; clickTap.x = e.clientX; clickTap.y = e.clientY;
    clickTap.t = performance.now(); clickTap.moved = 0; clickTap.slop = tapSlopFor(e);
    startOrbit(e);
    return;
  }
  // 第二根手指落下：进入双指缩放，这次手势不再算轻点 / 拖拽旋转
  pinchActive = true;
  clickTap.id = null;
  endOrbit();
  if (touches.size === 2) pinch = { dist: pinchDist() };
  e.preventDefault();
});

els.canvas.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) {
      const d = pinchDist();
      if (pinch.dist > 0 && d > 0) renderer.zoomScale(d / pinch.dist);
      pinch.dist = d;
      e.preventDefault();
      return;
    }
  }
  if (clickTap.id === e.pointerId) {
    clickTap.moved = Math.max(clickTap.moved, Math.hypot(e.clientX - clickTap.x, e.clientY - clickTap.y));
  }
  if (e.pointerId === orbit.pointerId) {
    // 轻点候选在抖动范围内先不转视角；超过阈值才当成拖拽旋转
    if (clickTap.id === e.pointerId && clickTap.moved <= clickTap.slop) return;
    const dx = e.clientX - orbit.x;
    const dy = e.clientY - orbit.y;
    orbit.x = e.clientX; orbit.y = e.clientY;
    renderer.orbitBy(dx, dy);
    e.preventDefault();
    return;
  }
  // 悬停在自动门上：鼠标变成可点击的手型（提示「点门进店 / 点门离开」）
  if (e.pointerType === 'mouse' && state.joined && orbit.pointerId === null) {
    const wantZ = state.prompt && state.prompt.kind === 'door' ? doorPromptHitId(state.prompt, state.me) : null;
    const onDoor = state.prompt && state.prompt.kind === 'door'
      && (renderer.hitDoorInfo ? renderer.hitDoorInfo(e.clientX, e.clientY) : (renderer.hitDoor(e.clientX, e.clientY) ? wantZ : null)) === wantZ;
    els.canvas.style.cursor = onDoor ? 'pointer' : state.joined ? 'grab' : 'default';
  }
});

els.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
els.canvas.addEventListener('pointerup', (e) => {
  endTouch(e);
  const isTap = clickTap.id === e.pointerId
    && clickTap.moved <= clickTap.slop
    && performance.now() - clickTap.t < 650
    && !pinchActive;
  if (clickTap.id === e.pointerId) clickTap.id = null;
  if (isTap && state.joined) {
    const nowT = performance.now();
    const last = state.lastTap || { t: 0, x: 0, y: 0 };
    const isDouble = nowT - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 34;
    state.lastTap = { t: nowT, x: e.clientX, y: e.clientY };
    if (isDouble) {
      // 双击画面：取消自动行走并把镜头复位到该区域的全景取景
      cancelAutoMove(true);
      renderer.resetView();
      showToast('镜头已复位', 1200);
    } else {
      handleCanvasTap(e.clientX, e.clientY, e.pointerType);
    }
  }
  endOrbit(e);
});
els.canvas.addEventListener('pointercancel', (e) => {
  endTouch(e);
  if (clickTap.id === e.pointerId) clickTap.id = null;
  endOrbit(e);
});
els.canvas.addEventListener('lostpointercapture', (e) => { endTouch(e); endOrbit(e); });

// 滚轮缩放（正交相机 zoom）
els.canvas.addEventListener('wheel', (e) => {
  if (!state.joined) return;
  e.preventDefault();
  renderer.zoomBy(e.deltaY);
}, { passive: false });

// ---------------------------------------------------------------------------
// 事件绑定
// ---------------------------------------------------------------------------

els.btnEnter.addEventListener('click', () => startEnter(false));
if (els.btnWeather) els.btnWeather.addEventListener('click', () => {
  const w = weatherAt(serverNow());
  showToast(`${w.icon} 今晚雨势：${w.label} · 约 ${Math.max(1, Math.ceil(w.leftMs / 1000))} 秒后转${w.nextLabel}`, 2400);
});
if (els.btnQuality) els.btnQuality.addEventListener('click', cycleQuality);
if (els.btnPhoto) els.btnPhoto.addEventListener('click', () => setPhotoMode(!state.photoMode));
if (els.btnShot) els.btnShot.addEventListener('click', savePhoto);
if (els.btnPhotoExit) els.btnPhotoExit.addEventListener('click', () => setPhotoMode(false));
if (els.btnPassport) els.btnPassport.addEventListener('click', () => setPassportOpen(!state.passportOpen));
if (els.btnClosePassport) els.btnClosePassport.addEventListener('click', () => setPassportOpen(false));
if (els.mgStop) els.mgStop.addEventListener('click', mgHit);
if (els.mgClose) els.mgClose.addEventListener('click', closeMinigame);
if (els.minigame) els.minigame.addEventListener('pointerdown', (e) => { if (e.target === els.minigame) closeMinigame(); });
if (els.btnGuest) els.btnGuest.addEventListener('click', () => startEnter(true));
els.nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); startEnter(false); }
});
if (els.roomPass) els.roomPass.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); startEnter(false); }
});
if (els.adminKey) els.adminKey.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); startEnter(false); }
});
els.nameInput.addEventListener('input', () => { setLobbyError(''); });
if (els.roomPass) els.roomPass.addEventListener('input', () => { setLobbyError(''); });
if (els.btnDice) els.btnDice.addEventListener('click', () => {
  els.nameInput.value = randomGuestName();
  const others = COLOR_IDS.filter((c) => c !== state.color);
  selectColor(others[Math.floor(Math.random() * others.length)]);
  setLobbyError('');
});

// 管理员登录设置面板（仅在管理员聊天框里可见）
if (els.adminPanel) {
  els.adminPanel.addEventListener('click', (e) => {
    const chip = e.target && e.target.closest ? e.target.closest('[data-admin-cmd]') : null;
    if (!chip) return;
    if (!state.joined || !state.me || !state.me.admin) return;
    const cmd = chip.dataset.adminCmd || '';
    if (!cmd) return;
    send({ t: 'chat', text: cmd });
    if (chip.blur) chip.blur();
  });
}
if (els.btnAdminGuest) {
  els.btnAdminGuest.addEventListener('click', () => {
    if (!state.joined || !state.me || !state.me.admin) return;
    const allow = !(state.room && state.room.allowGuest !== false);
    send({ t: 'chat', text: `/guest ${allow ? 'on' : 'off'}` });
    els.btnAdminGuest.blur();
  });
}
if (els.adminPassForm) {
  els.adminPassForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.joined || !state.me || !state.me.admin) return;
    const v = (els.adminPassInput && els.adminPassInput.value || '').trim();
    if (!v) {
      showToast('先输入 1~24 字的房间口令，再点「口令进门」', 2200);
      if (els.adminPassInput) els.adminPassInput.focus();
      return;
    }
    send({ t: 'chat', text: `/access password ${v}` });
    els.adminPassInput.value = '';
    els.adminPassInput.blur();
  });
}

els.btnUmbrella.addEventListener('click', (e) => { toggleUmbrella(); e.currentTarget.blur(); });
els.btnMusic.addEventListener('click', (e) => { toggleMusic(); e.currentTarget.blur(); });
els.btnStation.addEventListener('click', (e) => { switchStation(1); e.currentTarget.blur(); });
els.interactBar.addEventListener('click', (e) => { doInteract(); e.currentTarget.blur(); });
els.btnBag.addEventListener('click', (e) => { setBagOpen(!state.bagOpen); e.currentTarget.blur(); });
els.btnCloseBag.addEventListener('click', () => setBagOpen(false));
els.btnQuest.addEventListener('click', (e) => { setQuestOpen(!state.questOpen); e.currentTarget.blur(); });
els.btnCloseQuest.addEventListener('click', () => setQuestOpen(false));
els.btnBoard.addEventListener('click', (e) => { setBoardOpen(!state.boardOpen); e.currentTarget.blur(); });
els.btnCloseBoard.addEventListener('click', () => setBoardOpen(false));
if ($('#btnShop')) $('#btnShop').addEventListener('click', (e) => { setShopOpen(!state.shopOpen); e.currentTarget.blur(); });
if ($('#btnCloseShop')) $('#btnCloseShop').addEventListener('click', () => setShopOpen(false));
if ($('#btnAch')) $('#btnAch').addEventListener('click', (e) => { setAchOpen(!state.achOpen); e.currentTarget.blur(); });
if ($('#btnCloseAch')) $('#btnCloseAch').addEventListener('click', () => setAchOpen(false));
if ($('#btnDaily')) $('#btnDaily').addEventListener('click', (e) => { setDailyOpen(!state.dailyOpen); e.currentTarget.blur(); });
if ($('#btnCloseDaily')) $('#btnCloseDaily').addEventListener('click', () => setDailyOpen(false));
if ($('#btnAlbum')) $('#btnAlbum').addEventListener('click', (e) => { setAlbumOpen(!state.albumOpen); e.currentTarget.blur(); });
if ($('#btnCloseAlbum')) $('#btnCloseAlbum').addEventListener('click', () => setAlbumOpen(false));
if ($('#btnRoutes')) $('#btnRoutes').addEventListener('click', (e) => { setRoutesOpen(!state.routesOpen); e.currentTarget.blur(); });
if ($('#btnCloseRoutes')) $('#btnCloseRoutes').addEventListener('click', () => setRoutesOpen(false));
if ($('#btnTalk')) $('#btnTalk').addEventListener('click', (e) => { talkToNpc(); e.currentTarget.blur(); });
if ($('#btnCloseNpc')) $('#btnCloseNpc').addEventListener('click', () => closeNpcDialog());
if ($('#btnAct')) $('#btnAct').addEventListener('click', (e) => { setActOpen(!state.actOpen); e.currentTarget.blur(); });
if ($('#btnCloseAct')) $('#btnCloseAct').addEventListener('click', () => setActOpen(false));
if ($('#btnEvent')) $('#btnEvent').addEventListener('click', (e) => { send({ t: 'eventhelp' }); e.currentTarget.blur(); });
els.boardForm.addEventListener('submit', (e) => { e.preventDefault(); submitBoard(); });
els.btnCloseGift.addEventListener('click', () => { state.giftItem = null; renderBag(); });

els.btnChat.addEventListener('click', (e) => {
  setChatOpen(!state.chatOpen);
  e.currentTarget.blur();
});
els.btnCloseChat.addEventListener('click', () => setChatOpen(false));
els.chatForm.addEventListener('submit', (e) => { e.preventDefault(); submitChat(); });
els.chatInput.addEventListener('input', () => {
  const n = Math.min(WORLD.chatMax, Array.from(els.chatInput.value).length);
  els.chatCount.textContent = `${n}/${WORLD.chatMax}`;
});

// 手机端：点击聊天面板外部时收起
document.addEventListener('pointerdown', (e) => {
  if (!state.chatOpen || window.innerWidth > 760) return;
  const t = e.target;
  if (els.chatPanel.contains(t) || els.btnChat.contains(t)) return;
  setChatOpen(false);
});

els.btnReconnect.addEventListener('click', manualReconnect);
window.addEventListener('online', () => {
  if (state.joinedOnce && !state.joined && !state.connecting) {
    if (state.reconnectTimer) { clearTimeout(state.reconnectTimer); state.reconnectTimer = null; }
    state.reconnectAttempts = 0;
    showReconnect('网络恢复了，正在回到雨夜…', false);
    openSocket();
  }
});

// ---------------------------------------------------------------------------
// 主循环：本地预测 + 远程插值 + 渲染
// ---------------------------------------------------------------------------

function stepPlayers(dt) {
  const players = [...state.players.values()];
  const prev = new Map();
  for (const p of players) prev.set(p, [p.x, p.y]);

  if (state.joined && state.me) {
    const me = state.me;
    const ix = state.input.x, iy = state.input.y;
    if (me.ride) {
      // 坐在车上：位置直接跟共享时刻表里的车走（与服务端同一份时刻表），不做本地预测
      const pose = ridePose(me.ride, serverNow());
      if (pose) { me.x = pose.x; me.y = pose.z; me.dir = pose.dir; }
      me.tx = me.x; me.ty = me.y;
    } else if (me.sit) {
      // 坐着时不动，等起身
    } else if (ix || iy) {
      const n = normalizeInput(ix, iy);
      if (n) {
        const [ux, uy] = n;
        const dist = speedFor(me.umbrella) * dt;
        const [nx, ny] = resolveMoveIn(me.zone || 'street', me.x, me.y, ux, uy, dist);
        me.x = nx; me.y = ny;
        me.dir = dirIndexFromVec(ux, uy);
        // 家具密集的室内若本地预测被挡而服务端已滑过去，及时校正，避免越差越远
        if (Math.hypot(me.tx - me.x, me.ty - me.y) > 1.2) { me.x = me.tx; me.y = me.ty; }
      }
    } else {
      const dx = me.tx - me.x, dy = me.ty - me.y;
      const d = Math.hypot(dx, dy);
      if (d > 1.2) { me.x = me.tx; me.y = me.ty; }
      else if (d > 0.0005 && d < 0.9) {
        const k = 1 - Math.exp(-dt * 9);
        me.x += dx * k; me.y += dy * k;
      }
    }
  }

  for (const p of players) {
    if (p !== state.me) {
      const k = 1 - Math.exp(-dt * 14);
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
    }
    const [ox, oy] = prev.get(p);
    const moved = Math.hypot(p.x - ox, p.y - oy);
    p.moving = moved > (dt * 0.35);
    if (moved > 0.0002) p.phase += moved * 7.2;
  }

  // 本地玩家的脚下水花
  const me = state.me;
  if (state.joined && me && !me.sit && (state.input.x || state.input.y)) {
    me.rippleAcc += speedFor(me.umbrella) * dt;
    if (me.rippleAcc > 0.62) {
      me.rippleAcc = 0;
      renderer.splash(me.x, me.y, 0.85);
    }
  }
}

// 会走动的镇民：按服务器时钟生成 NPC 伪玩家，靠近时冒一句招呼（纯客户端，无网络开销）
const npcLastGreet = new Map();
function updateNpcActors(now) {
  const actors = npcActors(now);
  const me = state.me;
  for (const a of actors) {
    const near = me && me.zone === a.zone && Math.hypot(me.x - a.x, me.y - a.y) < 3.6;
    if (near && a._lines && a._lines.length) {
      const last = npcLastGreet.get(a.id) || 0;
      if (now - last > 9000) {
        npcLastGreet.set(a.id, now);
        const line = a._lines[Math.floor(Math.abs(me.x + me.y + now / 1000) / 3) % a._lines.length];
        a.bubble = { text: line, until: now + 4200 };
      }
    }
  }
  return actors;
}

function petActors() {
  const me = state.me;
  if (!me || !state.joinedOnce) return [];
  const owned = state.bought || [];
  const out = [];
  let slot = 0;
  const add = (boughtId, name, color, dx, dy) => {
    if (!owned.includes(boughtId)) return;
    out.push({
      id: 'pet-' + boughtId, name, color,
      x: me.x + dx, y: me.y + dy, dir: me.dir,
      moving: me.moving, umbrella: false, ride: me.ride, sit: false,
      isPet: true,
    });
    slot++;
  };
  add('pet_cat_item', '🐈‍⬛ 黑猫', 'mustard', -0.9, 1.0);
  add('pet_dog_item', '🐕 柴犬', 'coral', 0.9, 1.0);
  return out;
}

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  adaptQuality(dt * 1000);
  stepAutoMove(dt);
  stepAutoInteract();
  stepPlayers(dt);
  if (state.joined) refreshInteract();
  if (state.joinedOnce) updateMood();
  const npcs = updateNpcActors(serverNow());
  const pets = petActors();
  renderer.frame({
    me: state.joinedOnce ? state.me : null,
    players: [...state.players.values(), ...npcs, ...pets],
    lights: [...state.lights.values()],
    highlight: state.joined ? computeHighlight() : null,
    serverNow,
  });
  if (state.photoPending) {
    state.photoPending = false;
    exportPhoto();
  }
}

// ---------------------------------------------------------------------------
// 雨夜集章册 / 小镇币 / 称号
// ---------------------------------------------------------------------------

function onProfile(msg) {
  const prevCoins = state.coins;
  const prevStamps = (state.stamps || []).length;
  state.coins = Number.isFinite(msg.coins) ? Math.max(0, Math.floor(msg.coins)) : state.coins;
  state.stamps = Array.isArray(msg.stamps) ? msg.stamps.filter((z) => STAMP_SPOTS.some((sp) => sp.id === z)) : state.stamps;
  state.title = typeof msg.title === 'string' ? msg.title : state.title;
  if (state.stamps.length > prevStamps) radio.sfx('stamp');
  else if (state.coins > prevCoins) radio.sfx('coin');
  renderPassport();
  if (els.btnPassport) popEl(els.btnPassport);
}

function renderPassport() {
  if (els.coinCount) els.coinCount.textContent = String(state.coins || 0);
  const have = new Set(state.stamps || []);
  if (els.passportTitle) {
    els.passportTitle.textContent = state.title ? `· ${state.title}` : '';
    els.passportTitle.hidden = !state.title;
  }
  if (els.btnPassport) els.btnPassport.classList.toggle('complete', have.size >= STAMP_SPOTS.length);
  if (!els.stampGrid) return;
  els.stampGrid.textContent = '';
  for (const sp of STAMP_SPOTS) {
    const got = have.has(sp.id);
    const d = document.createElement('div');
    d.className = 'stamp' + (got ? ' got' : '');
    const ic = document.createElement('span');
    ic.className = 'stamp-ic'; ic.textContent = sp.icon; ic.setAttribute('aria-hidden', 'true');
    const nm = document.createElement('span');
    nm.className = 'stamp-nm'; nm.textContent = sp.label;
    const st = document.createElement('span');
    st.className = 'stamp-state'; st.textContent = got ? '已盖章' : '未盖章';
    d.append(ic, nm, st);
    els.stampGrid.appendChild(d);
  }
  if (els.passportFoot) {
    els.passportFoot.textContent = have.size >= STAMP_SPOTS.length
      ? `已集齐全部 ${STAMP_SPOTS.length} 枚！称号「${ALL_STAMP_TITLE}」已佩戴 · 继续在小游戏里赢小镇币吧`
      : `已集齐 ${have.size}/${STAMP_SPOTS.length} 枚 · 在任意小屋里互动一次就能盖章 · 集齐获得称号「${ALL_STAMP_TITLE}」与 ${COIN_REWARDS.allStamps} 枚小镇币`;
  }
}

function setPassportOpen(open) {
  const next = Boolean(open) && state.joined;
  if (next === state.passportOpen) return;
  state.passportOpen = next;
  els.passportPanel.classList.toggle('open', next);
  els.passportPanel.setAttribute('aria-hidden', String(!next));
  if (els.btnPassport) els.btnPassport.setAttribute('aria-pressed', String(next));
  if (next) {
    if (state.chatOpen) setChatOpen(false);
    if (state.bagOpen) setBagOpen(false);
    if (state.questOpen) setQuestOpen(false);
    if (state.boardOpen) setBoardOpen(false);
    if (state.photoMode) setPhotoMode(false);
    renderPassport();
    popEl(els.btnPassport);
  }
}

// ---------------------------------------------------------------------------
// 今夜委托 / 小镇留言板 / 口袋送礼
// ---------------------------------------------------------------------------

function renderQuest() {
  if (els.questCount) {
    const done = (state.quests || []).filter((q) => q.done).length;
    els.questCount.textContent = `${done}/${QUESTS.length}`;
  }
  if (els.questPanel) els.questPanel.classList.toggle('complete', (state.quests || []).length > 0 && state.quests.every((q) => q.done));
  if (els.questDay) els.questDay.textContent = state.questDay ? `· ${state.questDay}` : '';
  if (!els.questGrid) return;
  if (!state.quests.length) {
    state.quests = QUESTS.map((q) => ({ id: q.id, icon: q.icon, title: q.title, sub: q.sub, goal: q.goal, reward: q.reward, progress: 0, done: false }));
  }
  els.questGrid.textContent = '';
  for (const q of state.quests) {
    const row = document.createElement('div');
    row.className = 'quest-item' + (q.done ? ' done' : '');
    const top = document.createElement('div');
    top.className = 'quest-top';
    const ic = document.createElement('span');
    ic.className = 'quest-ic'; ic.textContent = q.icon; ic.setAttribute('aria-hidden', 'true');
    const nm = document.createElement('span');
    nm.className = 'quest-name'; nm.textContent = q.title;
    const rw = document.createElement('span');
    rw.className = 'quest-reward'; rw.textContent = `+${q.reward} 币`;
    top.append(ic, nm, rw);
    const sub = document.createElement('div');
    sub.className = 'quest-sub'; sub.textContent = q.sub;
    const track = document.createElement('div');
    track.className = 'quest-track';
    const fill = document.createElement('div');
    fill.className = 'quest-fill';
    fill.style.width = `${Math.round((q.progress || 0) / Math.max(1, q.goal) * 100)}%`;
    track.appendChild(fill);
    const foot = document.createElement('div');
    foot.className = 'quest-foot-row';
    const prog = document.createElement('span');
    prog.textContent = `${q.progress || 0} / ${q.goal}`;
    const stat = document.createElement('span');
    stat.textContent = q.done ? '已完成 ✓' : '进行中';
    foot.append(prog, stat);
    row.append(top, sub, track, foot);
    els.questGrid.appendChild(row);
  }
}

function setQuestOpen(open) {
  const next = Boolean(open) && state.joined;
  if (next === state.questOpen) return;
  state.questOpen = next;
  if (next) {
    if (state.chatOpen) setChatOpen(false);
    if (state.bagOpen) setBagOpen(false);
    if (state.passportOpen) setPassportOpen(false);
    if (state.boardOpen) setBoardOpen(false);
    if (state.photoMode) setPhotoMode(false);
    renderQuest();
    if (els.btnQuest) popEl(els.btnQuest);
  }
  if (els.questPanel) {
    els.questPanel.classList.toggle('open', next);
    els.questPanel.setAttribute('aria-hidden', String(!next));
  }
  if (els.btnQuest) els.btnQuest.setAttribute('aria-pressed', String(next));
}

function onQuest(msg) {
  state.quests = Array.isArray(msg.list) ? msg.list : [];
  if (msg.day) state.questDay = msg.day;
  renderQuest();
  if (els.btnQuest) popEl(els.btnQuest);
}

function renderBoard() {
  if (!els.boardList) return;
  els.boardList.textContent = '';
  const list = (state.board || []).slice(-24).reverse();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'gift-empty';
    empty.textContent = '还没有便签。写下第一句，贴在公告栏上吧。';
    els.boardList.appendChild(empty);
    return;
  }
  for (const e of list) {
    const row = document.createElement('div');
    row.className = 'board-entry';
    const meta = document.createElement('div');
    meta.className = 'board-meta';
    const when = e.ts ? new Date(e.ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
    const who = document.createElement('span');
    who.textContent = e.name || '路人';
    const at = document.createElement('span');
    at.textContent = when;
    meta.append(who, at);
    const text = document.createElement('div');
    text.className = 'board-text'; text.textContent = e.text || '';
    row.append(meta, text);
    els.boardList.appendChild(row);
  }
}

function setBoardOpen(open) {
  const next = Boolean(open) && state.joined;
  if (next === state.boardOpen) return;
  state.boardOpen = next;
  if (next) {
    if (state.chatOpen) setChatOpen(false);
    if (state.bagOpen) setBagOpen(false);
    if (state.passportOpen) setPassportOpen(false);
    if (state.questOpen) setQuestOpen(false);
    renderBoard();
    if (els.btnBoard) popEl(els.btnBoard);
  }
  if (els.boardPanel) {
    els.boardPanel.classList.toggle('open', next);
    els.boardPanel.setAttribute('aria-hidden', String(!next));
  }
  if (els.btnBoard) els.btnBoard.setAttribute('aria-pressed', String(next));
}

function onBoard(msg) {
  state.board = Array.isArray(msg.entries) ? msg.entries.slice() : [];
  setBoardOpen(true);
}

function onBoardNew(msg) {
  if (!msg || !msg.entry) return;
  state.board.push(msg.entry);
  if (state.board.length > 24) state.board.splice(0, state.board.length - 24);
  renderBoard();
  if (!state.boardOpen && msg.entry.id !== (state.me && state.me.id)) {
    showToast(`📋 ${msg.entry.name} 在公告栏留了新便签`, 1800, true);
  }
}

function submitBoard() {
  if (!state.joined || !els.boardInput) return;
  const text = els.boardInput.value.replace(/\s+/g, ' ').trim().slice(0, BOARD_TEXT_MAX);
  if (!text) { showToast('先写一句话再贴上去吧～', 1500); return; }
  if (!send({ t: 'boardpost', text })) return;
  els.boardInput.value = '';
  showToast('📋 便签贴好了。', 1500, true);
}

function renderGiftTargets() {
  if (!els.giftBar || !els.giftTargets) return;
  const item = state.giftItem && ITEMS[state.giftItem] ? ITEMS[state.giftItem] : null;
  if (!item) { els.giftBar.hidden = true; return; }
  els.giftBar.hidden = false;
  if (els.giftItemName) els.giftItemName.textContent = item.name;
  const me = state.me;
  const near = me ? [...state.players.values()].filter((p) => p.id !== me.id && p.zone === me.zone && Math.hypot(p.x - me.x, p.y - me.y) <= GIFT_RANGE) : [];
  els.giftTargets.textContent = '';
  if (!near.length) {
    const hint = document.createElement('span');
    hint.className = 'gift-empty';
    hint.textContent = `身边 ${GIFT_RANGE} 步内没有可以送的人。`;
    els.giftTargets.appendChild(hint);
    return;
  }
  for (const p of near) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gift-chip';
    b.textContent = `🎁 ${p.name}`;
    b.addEventListener('click', () => sendGift(p.id));
    els.giftTargets.appendChild(b);
  }
}

function sendGift(toId) {
  const item = state.giftItem;
  if (!item || !state.joined || !state.items.includes(item)) return;
  if (!send({ t: 'gift', to: Number(toId), item })) return;
  state.giftItem = null;
  renderBag();
}

// ---------------------------------------------------------------------------
// 社交成长：NPC 对话 / 好感 · 称号 · 成就 · 签到 · 兑换商店 · 相册
// ---------------------------------------------------------------------------

function applySocial(s) {
  if (!s) return;
  state.npcAff = s.npcAff && typeof s.npcAff === 'object' ? { ...s.npcAff } : {};
  state.signs = Array.isArray(s.signs) ? s.signs.slice() : [];
  state.achievements = Array.isArray(s.achievements) ? s.achievements.slice() : [];
  state.daily = s.daily ? { ...s.daily } : { day: '', claimed: false, streak: 0 };
  state.bought = Array.isArray(s.bought) ? s.bought.slice() : [];
  state.photos = Array.isArray(s.photos) ? s.photos.slice() : [];
  renderAllSocial();
}
function onSocial(msg) { applySocial(msg); }
function npcPoseOf(npc, now) {
  const path = npc.path, seg = path.length - 1;
  const t = ((now / 1000 + npc.phase) % npc.period) / npc.period;
  const fwd = t < 0.5, u = fwd ? t * 2 : (t - 0.5) * 2;
  const scaled = u * seg, i = Math.min(seg - 1, Math.floor(scaled)), local = scaled - i;
  const a = path[i], b = path[i + 1];
  return { x: a[0] + (b[0] - a[0]) * local, y: a[1] + (b[1] - a[1]) * local };
}
function nearestNpc(range = NPC_GIFT_RANGE) {
  const me = state.me;
  if (!me || me.zone !== 'street') return null;
  const now = serverNow();
  let best = null, bestD = Infinity;
  for (const npc of NPCS) {
    const pose = npcPoseOf(npc, now);
    const d = Math.hypot(me.x - pose.x, me.y - pose.y);
    if (d < bestD && d <= range) { bestD = d; best = npc; }
  }
  return best;
}
function onNpcDialog(msg) {
  state.npcDialog = { id: msg.id, name: msg.name, text: msg.text, aff: msg.aff, stage: msg.stage };
  state.npcDialogOpen = true;
  renderNpcPanel();
  const panel = $('#npcPanel');
  if (panel) { panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); }
  showToast(`💬 ${msg.name}：${msg.text}`, 3200, true);
}
function closeNpcDialog() {
  state.npcDialogOpen = false;
  const panel = $('#npcPanel');
  if (panel) { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
}
function talkToNpc() {
  if (!state.joined) return;
  const npc = nearestNpc();
  if (!npc) { showToast('附近没有可以聊天的镇民，走近一点吧～', 1600); return; }
  send({ t: 'npctalk', id: npc.id });
}
function giftNpc(itemId) {
  if (!state.joined || !itemId) return;
  const npc = state.npcDialog ? NPCS.find((n) => n.id === state.npcDialog.id) : nearestNpc();
  if (!npc) { showToast('走近镇民再送礼物吧～', 1600); return; }
  if (send({ t: 'npcgift', id: npc.id, item: itemId })) {
    const i = state.items.indexOf(itemId);
    if (i >= 0) { state.items.splice(i, 1); renderBag(); }
  }
}
function renderNpcPanel() {
  const d = state.npcDialog;
  const box = $('#npcDialogBody');
  if (!box || !d) return;
  const aff = state.npcAff[d.id] || d.aff || 0;
  const stage = npcStage(aff);
  const chat = NPC_CHAT[d.id];
  const likes = chat ? chat.likes.map((k) => ITEMS[k]).filter(Boolean).map((it) => it.icon).join('') : '';
  const mine = (state.items || []).filter((k, i, a) => a.indexOf(k) === i);
  box.innerHTML = '';
  const head = document.createElement('div'); head.className = 'npc-head';
  head.textContent = `${d.name} · 好感 ${aff}（${stage.name}）`;
  const line = document.createElement('div'); line.className = 'npc-line';
  line.textContent = `“${d.text}”`;
  const hint = document.createElement('div'); hint.className = 'npc-hint';
  hint.textContent = `喜欢的礼物 ${likes || '暂无'} · 送喜欢的 +3 好感`;
  box.append(head, line, hint);
  const row = document.createElement('div'); row.className = 'npc-gifts';
  for (const k of mine.slice(0, 10)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'npc-gift';
    b.textContent = `${ITEMS[k].icon} ${ITEMS[k].name}`;
    b.addEventListener('click', () => giftNpc(k));
    row.appendChild(b);
  }
  if (!mine.length) row.textContent = '口袋空空的，先去互动收集些小东西吧。';
  box.appendChild(row);
}
function renderShop() {
  const grid = $('#shopGrid');
  if (!grid) return;
  grid.innerHTML = '';
  for (const [id, def] of Object.entries(SHOP_ITEMS)) {
    const owned = (state.bought || []).includes(id);
    const card = document.createElement('div'); card.className = 'shop-card' + (owned ? ' owned' : '');
    const icon = document.createElement('div'); icon.className = 'shop-icon'; icon.textContent = def.icon;
    const name = document.createElement('div'); name.className = 'shop-name'; name.textContent = def.name;
    const sub = document.createElement('div'); sub.className = 'shop-sub'; sub.textContent = def.sub || '';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'shop-buy';
    btn.textContent = owned ? '已兑换' : `${def.cost} 币`;
    btn.disabled = owned || state.coins < def.cost;
    btn.addEventListener('click', () => { if (send({ t: 'buy', id })) showToast(`🛒 兑换了「${def.name}」`, 1600, true); });
    card.append(icon, name, sub, btn);
    grid.appendChild(card);
  }
  const coin = $('#shopCoins');
  if (coin) coin.textContent = `🪙 ${state.coins}`;
}
function setShopOpen(open) {
  state.shopOpen = Boolean(open);
  const p = $('#shopPanel');
  if (p) { p.classList.toggle('open', state.shopOpen); p.setAttribute('aria-hidden', String(!state.shopOpen)); }
  if (state.shopOpen) { closeAllPanelsExcept('shop'); renderShop(); }
}
function renderAchievements() {
  const list = $('#achList');
  if (!list) return;
  list.innerHTML = '';
  const done = new Set(state.achievements || []);
  for (const [id, def] of Object.entries(ACHIEVEMENTS)) {
    const row = document.createElement('div'); row.className = 'ach-row' + (done.has(id) ? ' done' : '');
    const i = document.createElement('span'); i.className = 'ach-icon'; i.textContent = def.icon;
    const t = document.createElement('span'); t.className = 'ach-text';
    t.textContent = `${def.title} · ${def.sub}${done.has(id) ? ' ✓' : ''}`;
    row.append(i, t);
    list.appendChild(row);
  }
}
function setAchOpen(open) {
  state.achOpen = Boolean(open);
  const p = $('#achPanel');
  if (p) { p.classList.toggle('open', state.achOpen); p.setAttribute('aria-hidden', String(!state.achOpen)); }
  if (state.achOpen) { closeAllPanelsExcept('ach'); renderAchievements(); }
}
function renderDaily() {
  const box = $('#dailyBody');
  if (!box) return;
  const d = state.daily || {};
  const today = questDateKey();
  const claimed = d.day === today && d.claimed;
  const streak = d.streak || 0;
  const reward = DAILY_REWARDS[Math.min(streak, DAILY_REWARDS.length - 1)];
  box.innerHTML = '';
  const info = document.createElement('div'); info.className = 'daily-info';
  info.textContent = `连续签到 ${streak} 天 · 今日奖励 ${reward} 币`;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'daily-btn';
  btn.textContent = claimed ? '今日已签到 ✓' : '签到领币'; btn.disabled = claimed;
  btn.addEventListener('click', () => { if (send({ t: 'daily' })) showToast('📅 签到成功', 1600, true); });
  const week = document.createElement('div'); week.className = 'daily-week';
  week.textContent = DAILY_REWARDS.map((r, i) => `${i + 1}天:${r}`).join('  ');
  box.append(info, btn, week);
}
function setDailyOpen(open) {
  state.dailyOpen = Boolean(open);
  const p = $('#dailyPanel');
  if (p) { p.classList.toggle('open', state.dailyOpen); p.setAttribute('aria-hidden', String(!state.dailyOpen)); }
  if (state.dailyOpen) { closeAllPanelsExcept('daily'); renderDaily(); }
}
function renderAlbum() {
  const grid = $('#albumGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const photos = (state.photos || []).slice().reverse();
  if (!photos.length) { grid.textContent = '还没有拍下照片，按 V 进入拍照模式，再点「保存画面」。'; return; }
  for (const ph of photos) {
    const card = document.createElement('div'); card.className = 'album-card';
    const t = document.createElement('div'); t.className = 'album-time';
    const d = new Date(ph.ts);
    t.textContent = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const n = document.createElement('div'); n.className = 'album-name'; n.textContent = ph.spot || '雨夜随手拍';
    card.append(t, n);
    grid.appendChild(card);
  }
}
function setAlbumOpen(open) {
  state.albumOpen = Boolean(open);
  const p = $('#albumPanel');
  if (p) { p.classList.toggle('open', state.albumOpen); p.setAttribute('aria-hidden', String(!state.albumOpen)); }
  if (state.albumOpen) { closeAllPanelsExcept('album'); renderAlbum(); }
}
function setRoutesOpen(open) {
  state.routesOpen = Boolean(open);
  const p = $('#routesPanel');
  if (p) { p.classList.toggle('open', state.routesOpen); p.setAttribute('aria-hidden', String(!state.routesOpen)); }
  if (state.routesOpen) { closeAllPanelsExcept('routes'); renderRoutes(); }
}
function renderRoutes() {
  const list = $('#routesList');
  if (!list) return;
  list.innerHTML = '';
  const now = serverNow();
  const byId = IT_BY_ID;
  for (let li = 0; li < BUS_LINES.length; li++) {
    const line = BUS_LINES[li];
    const box = document.createElement('div'); box.className = 'route-block';
    const head = document.createElement('div'); head.className = 'route-head';
    head.textContent = `🚌 ${line.label} · ${line.buses} 班 · ${Math.round(20 + line.stops.length * 6)}s/圈`;
    box.appendChild(head);
    const row = document.createElement('div'); row.className = 'route-stops';
    for (const id of line.stops) {
      const it = byId[id];
      const eta = busEta(now, id, li);
      const chip = document.createElement('span'); chip.className = 'route-chip' + (eta != null && eta <= 0.001 ? ' here' : '');
      chip.textContent = `${it ? it.label : id} ${eta == null ? '' : eta <= 0.001 ? '进站' : Math.ceil(eta) + 's'}`;
      row.appendChild(chip);
    }
    box.appendChild(row);
    list.appendChild(box);
  }
  const rails = document.createElement('div'); rails.className = 'route-block';
  rails.innerHTML = `<div class="route-head">🚆 Y01 夜班慢车 · 南站 ↔ 西道口</div><div class="route-stops"><span class="route-chip">南站 ${Math.ceil(trainEta(now, 'train-station'))}s</span><span class="route-chip">西道口 ${Math.ceil(trainEta(now, 'train-west'))}s</span></div>`;
  list.appendChild(rails);
  const rails2 = document.createElement('div'); rails2.className = 'route-block';
  rails2.innerHTML = `<div class="route-head">🚆 Y02 老仓支线 · 南站 ↔ 老仓</div><div class="route-stops"><span class="route-chip">2 站台 ${Math.ceil(trainEta2(now, 'train-station-y2'))}s</span><span class="route-chip">老仓 ${Math.ceil(trainEta2(now, 'train-east'))}s</span></div>`;
  list.appendChild(rails2);
}
function setActOpen(open) {
  state.actOpen = Boolean(open);
  const p = $('#actPanel');
  if (p) { p.classList.toggle('open', state.actOpen); p.setAttribute('aria-hidden', String(!state.actOpen)); }
  if (state.actOpen) { closeAllPanelsExcept('act'); renderAct(); }
}
function renderAct() {
  const list = $('#actTargets');
  if (!list) return;
  list.innerHTML = '';
  const me = state.me;
  const near = me ? [...state.players.values()].filter((p) => p.id !== me.id && p.zone === me.zone && Math.hypot(p.x - me.x, p.y - me.y) <= ACT_RANGE) : [];
  if (!near.length) { list.textContent = `身边 ${ACT_RANGE} 步内没有其他玩家。`; return; }
  for (const p of near) {
    const row = document.createElement('div'); row.className = 'act-row';
    const nm = document.createElement('span'); nm.className = 'act-name'; nm.textContent = p.name;
    const btns = document.createElement('span'); btns.className = 'act-btns';
    for (const [id, def] of Object.entries(PLAYER_ACTS)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'act-btn';
      b.textContent = def.icon; b.title = def.name;
      b.addEventListener('click', () => { if (send({ t: 'act', a: id, to: p.id })) showToast(`${def.icon} ${def.name} → ${p.name}`, 1400, true); });
      btns.appendChild(b);
    }
    row.append(nm, btns);
    list.appendChild(row);
  }
}
function closeAllPanelsExcept(keep) {
  if (keep !== 'act' && state.actOpen) setActOpen(false);
  if (keep !== 'shop' && state.shopOpen) setShopOpen(false);
  if (keep !== 'ach' && state.achOpen) setAchOpen(false);
  if (keep !== 'daily' && state.dailyOpen) setDailyOpen(false);
  if (keep !== 'album' && state.albumOpen) setAlbumOpen(false);
  if (keep !== 'routes' && state.routesOpen) setRoutesOpen(false);
  if (keep !== 'npc' && state.npcDialogOpen) closeNpcDialog();
}
function renderAllSocial() {
  renderNpcPanel(); renderShop(); renderAchievements(); renderDaily(); renderAlbum(); renderPassport();
}
function recordPhoto() {
  const spot = (state.me && state.me.zone) || 'street';
  if (send({ t: 'photo', spot, ts: Date.now() })) showToast('🖼 已存入相册', 1400, true);
}

// ---------------------------------------------------------------------------
// 画质档位（高 / 中 / 低 / 自动）
// ---------------------------------------------------------------------------

function renderQualityUI() {
  if (!els.btnQuality) return;
  els.btnQuality.textContent = `✨ ${Q_LABELS[curQuality] || '高'}`;
  els.btnQuality.title = `画质：${Q_LABELS[curQuality] || '高'}（当前${state.quality === 'auto' ? '自动' : '手动'}，点击切换）`;
  els.btnQuality.setAttribute('aria-label', `画质：${Q_LABELS[curQuality] || '高'}，点击切换`);
}

function cycleQuality() {
  const order = ['auto', 'high', 'mid', 'low'];
  const next = order[(order.indexOf(state.quality) + 1) % order.length];
  state.quality = next;
  fpsGuard.downgraded = false;
  fpsGuard.slow = 0;
  curQuality = resolveQuality();
  renderer.setQuality(curQuality);
  saveProfile();
  renderQualityUI();
  showToast(`画质：${Q_LABELS[curQuality] || '高'}${state.quality === 'auto' ? '（自动）' : ''}`, 1600);
}

// ---------------------------------------------------------------------------
// 拍照模式（V）：隐藏界面 · 保存当前画面（含名牌与聊天气泡）
// ---------------------------------------------------------------------------

function setPhotoMode(on) {
  on = Boolean(on) && state.joined;
  if (on === state.photoMode) return;
  state.photoMode = on;
  els.app.classList.toggle('photo-mode', on);
  if (els.photoBar) els.photoBar.hidden = !on;
  if (on) {
    cancelAutoMove(true);
    if (state.bagOpen) setBagOpen(false);
    if (state.passportOpen) setPassportOpen(false);
    if (state.chatOpen) setChatOpen(false);
    showToast('📷 拍照模式：拖动转视角，按 V 退出 · 按 Enter 或点「保存照片」', 2600);
  }
}

function savePhoto() {
  if (!state.photoMode) return;
  state.photoPending = true;
}

function exportPhoto() {
  try {
    const w = els.canvas.width, h = els.canvas.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(els.canvas, 0, 0, w, h);
    g.drawImage(els.overlay, 0, 0, w, h);
    const url = c.toDataURL('image/png');
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `rainy-night-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('📷 照片已保存到下载文件夹', 2200, true);
    recordPhoto();
  } catch (err) {
    showToast('保存失败：' + (err && err.message ? err.message : '浏览器限制'), 2600);
  }
}

// ---------------------------------------------------------------------------
// 雨夜小游戏（便利店扫码 / 食堂出餐 / 面包房拉花 共用一条计时光标）
// ---------------------------------------------------------------------------

function openMinigame(id) {
  const mg = MINIGAMES[id];
  if (!mg || !state.joined || state.mg) return;
  if (state.photoMode) setPhotoMode(false);
  if (state.chatOpen) setChatOpen(false);
  if (state.bagOpen) setBagOpen(false);
  if (state.passportOpen) setPassportOpen(false);
  cancelAutoMove(true);
  const s = {
    id, mg, round: 0, hits: 0, t0: performance.now(), raf: 0, over: false, pressAt: 0, closeTimer: 0,
    zonePos: [0.32, 0.58, 0.22],
  };
  state.mg = s;
  els.mgIcon.textContent = mg.icon;
  els.mgTitle.textContent = mg.title;
  els.mgSub.textContent = mg.sub;
  els.mgStop.textContent = mg.action;
  els.mgClose.textContent = '✕';
  els.mgStop.disabled = false;
  els.mgResult.hidden = true;
  els.mgResult.textContent = '';
  els.mgRound.textContent = `第 1 / ${mg.rounds} 次`;
  els.mgHits.textContent = '命中 0';
  els.mgZone.style.width = `${(mg.zoneW * 100).toFixed(1)}%`;
  els.mgZone.style.left = `${(s.zonePos[0] * 100).toFixed(1)}%`;
  els.mgZone.classList.remove('flash-ok', 'flash-miss');
  els.minigame.hidden = false;
  els.minigame.setAttribute('aria-hidden', 'false');
  els.minigame.classList.add('open');
  mgTick();
}

function mgCursorPos(s, now) {
  const p = (((now - s.t0) / s.mg.span) % 1 + 1) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

function mgTick() {
  const s = state.mg;
  if (!s || s.over) return;
  els.mgCursor.style.left = `${(mgCursorPos(s, performance.now()) * 100).toFixed(2)}%`;
  s.raf = requestAnimationFrame(mgTick);
}

function mgHit() {
  const s = state.mg;
  if (!s || s.over) return;
  const now = performance.now();
  if (now - (s.pressAt || 0) < 180) return;
  s.pressAt = now;
  const pos = mgCursorPos(s, now);
  const zStart = s.zonePos[s.round] ?? 0.3;
  const hit = pos >= zStart && pos <= zStart + s.mg.zoneW;
  if (hit) s.hits += 1;
  els.mgHits.textContent = `命中 ${s.hits}`;
  els.mgZone.classList.remove('flash-ok', 'flash-miss');
  void els.mgZone.offsetWidth;
  els.mgZone.classList.add(hit ? 'flash-ok' : 'flash-miss');
  if (hit) radio.sfx('coin');
  s.round += 1;
  if (s.round >= s.mg.rounds) { finishMinigame(); return; }
  s.t0 = performance.now();
  els.mgRound.textContent = `第 ${s.round + 1} / ${s.mg.rounds} 次`;
  els.mgZone.style.left = `${((s.zonePos[s.round] ?? 0.3) * 100).toFixed(1)}%`;
}

function finishMinigame() {
  const s = state.mg;
  if (!s || s.over) return;
  s.over = true;
  if (s.raf) cancelAnimationFrame(s.raf);
  els.mgResult.hidden = false;
  els.mgResult.textContent = s.hits > 0 ? `命中 ${s.hits}/${s.mg.rounds}，正在结算…` : '这次没命中，下次再来～';
  els.mgStop.disabled = true;
  send({ t: 'minigame', id: s.id, hits: s.hits });
  if (s.hits === 0) {
    s.closeTimer = setTimeout(() => { if (state.mg === s) closeMinigame(); }, 1300);
  }
}

function onMgDone(msg) {
  const s = state.mg;
  if (!s || s.id !== msg.id) return;
  s.over = true;
  if (s.raf) cancelAnimationFrame(s.raf);
  const coins = Number(msg.coins) || 0;
  els.mgResult.hidden = false;
  els.mgResult.textContent = coins > 0
    ? `🎉 命中 ${msg.hits}/${s.mg.rounds}，获得 ${coins} 枚小镇币！`
    : (Number(msg.hits) > 0 ? `命中 ${msg.hits}/${s.mg.rounds}，这次没拿到小镇币～` : '这次没命中，再试一次吧～');
  els.mgStop.disabled = true;
  els.mgClose.textContent = '收下';
  clearTimeout(s.closeTimer);
  s.closeTimer = setTimeout(() => { if (state.mg === s) closeMinigame(); }, 2200);
}

function closeMinigame() {
  const s = state.mg;
  if (!s) return;
  if (s.raf) cancelAnimationFrame(s.raf);
  if (s.closeTimer) clearTimeout(s.closeTimer);
  state.mg = null;
  els.minigame.classList.remove('open');
  els.minigame.hidden = true;
  els.minigame.setAttribute('aria-hidden', 'true');
  els.mgStop.disabled = false;
  els.mgClose.textContent = '✕';
}

// ---------------------------------------------------------------------------
// 氛围：天气角标 / 小镇事件横幅 / 共伞提示（每 200ms 刷一次）
// ---------------------------------------------------------------------------

let lastMoodAt = 0;
function updateMood() {
  const perf = performance.now();
  if (perf - lastMoodAt < 200) return;
  lastMoodAt = perf;
  const sNow = serverNow();
  const w = weatherAt(sNow);
  if (els.weatherLabel) els.weatherLabel.textContent = w.label;
  if (els.weatherIcon) els.weatherIcon.textContent = w.icon;
  if (els.btnWeather) els.btnWeather.title = `今晚雨势：${w.label} · 约 ${Math.max(1, Math.ceil(w.leftMs / 1000))} 秒后转${w.nextLabel}`;
  const ev = townEventAt(sNow);
  if (ev.kind && ev.kind !== state.lastEventKind) {
    radio.sfx(ev.kind === 'blackout' ? 'stamp' : 'bell');
    showToast(`${ev.icon} 小镇事件：${ev.label} — ${ev.sub}（约 ${Math.ceil(ev.leftMs / 1000)} 秒）`, 3800, true);
  } else if (!ev.kind && state.lastEventKind) {
    const done = { market: '🏮 夜市收摊了，摊主们陆续收灯', fireworks: '🎆 烟花散尽，雨还在下', blackout: '💡 街区来电了' };
    if (done[state.lastEventKind]) showToast(done[state.lastEventKind], 2200);
  }
  state.lastEventKind = ev.kind;
  // 事件可参与按钮：有可参与事件时显示，跨周期重置进度
  const btnEv = $('#btnEvent');
  if (btnEv) {
    const task = ev.kind && EVENT_TASKS[ev.kind] ? EVENT_TASKS[ev.kind] : null;
    btnEv.hidden = !task || !state.joined;
    if (task) {
      const cycle = Math.floor(sNow / 150000);
      if (state._evCycle !== cycle) { state._evCycle = cycle; state.eventCount = 0; state.eventDone = false; }
      const iconEl = $('#eventIcon');
      const progEl = $('#eventProgress');
      if (iconEl) iconEl.textContent = task.icon;
      if (progEl) progEl.textContent = state.eventDone ? '完成' : `${Math.min(state.eventCount, task.goal)}/${task.goal}`;
      btnEv.title = `${ev.label} · ${task.title}（H / 点击参与）`;
    }
  }
  // 共撑一把伞：靠近同样撑伞的人时提示一次
  const me = state.me;
  if (me && me.umbrella && !me.ride) {
    let buddy = null;
    const z = me.zone || 'street';
    for (const p of state.players.values()) {
      if (p === me || !p.umbrella || p.ride) continue;
      if ((p.zone || 'street') !== z) continue;
      if (Math.hypot(p.x - me.x, p.y - me.y) < 1.3) { buddy = p; break; }
    }
    const bid = buddy ? buddy.id : null;
    if (bid && bid !== state.shareBuddyId) showToast(`☂ 和 ${buddy.name} 共撑一把伞，雨好像小了一点`, 2400, true);
    state.shareBuddyId = bid;
  } else {
    state.shareBuddyId = null;
  }
}

// ---------------------------------------------------------------------------
// 初始化
// ---------------------------------------------------------------------------

function initLobby() {
  buildSwatches();
  buildEmoteDock();
  // 触屏设备把入口卡片底部的键位提示换成触屏操作说明
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const foot = document.querySelector('.lobby-foot');
  if (coarse && foot) {
    foot.innerHTML = '<span><kbd>轻点地面</kbd> 自动走过去</span><span><kbd>拖动画面</kbd> 转视角</span><span><kbd>双指捏合</kbd> 缩放</span><span><kbd>互动按钮</kbd> 进店 / 上下车</span>';
  }
  els.nameInput.value = typeof profile.name === 'string' && profile.name ? profile.name : randomGuestName();
  selectColor(state.color);
  updateMusicUI();
  updateUmbrellaUI();
  renderBag();
  renderPassport();
  renderQualityUI();
  const ikey = document.querySelector('.interact-key');
  if (ikey) ikey.textContent = (COARSE || coarse) ? '点' : 'E';
  els.chatCount.textContent = `0/${WORLD.chatMax}`;
  els.app.classList.add('is-lobby');
  renderRoomState();
  renderAdminPanel();
  renderOnline();
  renderTop();
  renderScore();
  refreshRoomInfo();
}

initLobby();
requestAnimationFrame(loop);

// 调试 / 自动化测试句柄（不影响游戏逻辑）
window.__RAINY__ = { state, renderer, radio, send, doInteract, openMinigame, mgHit, setPhotoMode, savePhoto, cycleQuality, setPassportOpen, setQuestOpen, setBoardOpen, renderBag, renderQuest, renderBoard, submitBoard, sendGift, talkToNpc, giftNpc, setShopOpen, setAchOpen, setDailyOpen, setAlbumOpen, setRoutesOpen, renderRoutes, setActOpen, nearestNpc, recordPhoto };
