// 雨夜便利店 · 三渲二（cel-shading）3D 渲染器
// 透视环绕微缩场景：4 阶卡通材质 + 法线/深度墨线描边 + Bloom 泛光 + 冷蓝夜色 / 暖黄店光。
// 街区与便利店室内是两个独立场景；相机用鼠标/触摸拖拽旋转、滚轮缩放，移动方向跟随屏幕。

import * as THREE from '/vendor/three.module.js';
import {
  COLORS, FACING, STORE_ORIGIN, STORE_DOOR, INTERACTABLES, ITEMS,
  TRAFFIC_CYCLE, TRAFFIC_GREEN, TRAFFIC_YELLOW, BUS_ROUTE, BUS_LOOP, BUS_LINES, TRAIN_ROUTE, TRAIN_LINE_2, busPose, trainPose, trainPose2,
  weatherAt, lightningAt, townEventAt,
  INTERIORS, INTERIOR_BY_ID, isInteriorZone, zoneOf,
} from '/shared/world.js';
import * as Art from './art.js';
import { createKit, ToonPost } from './toon.js';
import * as ToonArt from './toon-art.js';
import { buildStreet } from './toon-street.js';
import { buildShop } from './toon-shop.js';
import { buildTown } from './toon-town.js';
import { buildInteriors } from './toon-interiors.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
// 角色动画需要一个数值种子。NPC / 宠物 id 是字符串（如 npc-commuter / pet-xxx），
// 直接参与算术会得到 NaN，导致 Math.sin(NaN) 让头部坐标失效、头被整个跳过。这里统一转成稳定数值。
function idSeed(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  let h = 17;
  const s = String(v == null ? '' : v);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h % 9973) + 1;
}

const CHAR_W = 120, CHAR_H = 140, CHAR_FOOT_Y = 130;
const CHAR_SCALE = 0.019; // 每个逻辑像素对应的世界单位（人物约 1.9 高，比店门矮一点，微缩感更足）
const FONT_UI = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", system-ui, sans-serif';

const _v = new THREE.Vector3();
const _wantPos = new THREE.Vector3();
const _wantTgt = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const rr = Art.roundRect;

/** 房间机位：站在门那一侧往屋里看（门所在的那面墙会被自动剖开） */
function roomYaw(room) {
  switch (room.door.side) {
    case 'S': return PI / 2;
    case 'N': return -PI / 2;
    case 'W': return PI;
    default: return 0;
  }
}

// 便利店在世界里的中心（局部坐标 (6,4) → 世界）
const STORE_CX = STORE_ORIGIN.x + 6, STORE_CZ = STORE_ORIGIN.z + 4;
// 小镇世界中心与微缩底座范围（相机取景用；东侧河堤码头区 + 南街生活区 + 南站铁道老仓区）
const TOWN_CX = 39.8, TOWN_CZ = 61.1;
const TOWN_VIEW = { x0: -1.0, x1: 80.6, z0: -1.0, z1: 123.2 };
// 相机统一规则：室内与街道共用同一套俯仰范围、放大上限与贴身取景，
// 这样在街上也能像在屋里一样自由缩放、拉到贴身斜俯视。
const CAM_PITCH_LO = 0.3, CAM_PITCH_HI = 0.94;        // 拖拽俯仰范围（不让拉成纯顶视）
const CAM_PITCH_NEAR_LO = 0.34, CAM_PITCH_NEAR_HI = 0.84; // 拉近后的俯仰范围
const CAM_NEAR_ZOOM = 2.4;                            // 室内外统一的放大上限（相对各自基准距离）
const CAM_FOCUS_NEAR_Y = 0.9;                         // 贴身时的焦点高度（与室内一致）
// 雨丝 / 涟漪避开店内空间（从店外看是雨夜，店内不淋雨）
const STORE_FOOT = { x0: 3.02, x1: 15.68, z0: 1.02, z1: 9.72 };

function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  return c;
}

// ---------------------------------------------------------------------------
// 手绘角色（绘制在 120×140 的逻辑画布上，脚底锚点 (60, 130)）
// ---------------------------------------------------------------------------
function paintCharacter(g, o) {
  const pal = o.pal;
  const face = o.face;
  const now = o.now || 0;
  const id = idSeed(o.id || 1);
  const phase = (o.phase || 0) * 1.15;
  const moving = Boolean(o.moving) && !o.sit;
  g.clearRect(-60, -130, 120, 140);
  g.save();
  let hop = 0, wave = 0, spin = 0;
  const actElapsed = o.actElapsed == null ? 99 : o.actElapsed;
  if (o.actionId && actElapsed < 1.25) {
    const k = 1 - actElapsed / 1.25;
    if (o.actionId === 'wave') wave = Math.sin(actElapsed * 16) * 0.55 * k;
    else if (o.actionId === 'note' || o.actionId === 'heart') spin = Math.sin(actElapsed * 7) * 0.16 * k;
    else if (o.actionId === 'sleep') hop = -Math.abs(Math.sin(actElapsed * Math.PI * 1.6)) * 3 * k;
    else hop = Math.abs(Math.sin(actElapsed * Math.PI * 2.2)) * 8 * k;
  }
  const bob = moving ? Math.abs(Math.sin(phase)) * 2 : Math.sin(now / 900 + id * 1.3) * 0.7;
  const lift = hop - (moving ? bob : 0);
  g.translate(0, -lift);
  const tilt = moving ? Math.sin(phase) * 0.035 : 0;
  g.rotate(tilt);
  const swing = moving ? Math.sin(phase) * 4.4 : 0;

  // 腿
  if (o.sit) {
    for (const side of [-1, 1]) {
      const lx = side * 4.6 + face * 1.0;
      g.fillStyle = pal.pants;
      rr(g, lx - 3.2, -26, 6.4, 12, 3); g.fill();
      rr(g, lx + face * 4 - 3.2, -20, 6.4, 18.5, 3); g.fill();
      g.fillStyle = '#161b2c';
      rr(g, lx + face * 4 - 3.8 + face * 1.1, -5.2, 8, 4.6, 2.2); g.fill();
    }
  } else {
    for (const side of [-1, 1]) {
      const lx = side * 4.6 + (side === 1 ? swing * 0.55 : -swing * 0.55) + face * 0.6;
      const ly = -15 + Math.max(0, side * swing) * 0.45;
      g.fillStyle = pal.pants;
      rr(g, lx - 3.2, ly, 6.4, 13.5, 3); g.fill();
      g.fillStyle = '#161b2c';
      rr(g, lx - 3.8 + face * 1.1, ly + 11.2, 8, 4.6, 2.2); g.fill();
    }
  }

  // 后侧手臂
  const armSwing = moving ? -swing * 0.8 : Math.sin(now / 1000 + id * 2) * 0.5;
  g.save();
  g.translate(face * -9, -35);
  g.rotate(armSwing * 0.055 - 0.12);
  g.fillStyle = pal.coatDark;
  rr(g, -3.2, 0, 6.4, 16, 3.2); g.fill();
  g.fillStyle = '#f0c6a2';
  g.beginPath(); g.arc(0, 16, 2.9, 0, TAU); g.fill();
  g.restore();

  // 大衣
  const cg = g.createLinearGradient(-11, -42, 12, -10);
  cg.addColorStop(0, pal.coat); cg.addColorStop(0.62, pal.coat); cg.addColorStop(1, pal.coatDark);
  g.fillStyle = cg;
  rr(g, -11 - face * 0.6, -41, 22, 29, 8); g.fill();
  rr(g, -11.5 - face * 0.6, -19, 23, 9, 4); g.fill();
  g.strokeStyle = 'rgba(12,18,36,.26)'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(face * 2.4, -39); g.lineTo(face * 2.4, -11); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.5)';
  for (const by of [-33, -25, -17]) { g.beginPath(); g.arc(face * 2.4, by, 1.05, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(10,16,32,.18)';
  rr(g, face * 4 - 4, -24, 7.5, 3, 1.5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-7, -38.5); g.quadraticCurveTo(-9.5, -35, -9.5, -31); g.stroke();

  // 围巾
  g.fillStyle = pal.accent;
  rr(g, -9, -43.5, 18, 6.8, 3.2); g.fill();
  rr(g, face * 6 - 2.8, -40.5, 5.6, 11, 2.6); g.fill();
  g.fillStyle = 'rgba(0,0,0,.1)';
  rr(g, -9, -39, 18, 2, 1); g.fill();

  // 头
  const hy = -51.5 + Math.sin(now / 850 + id) * 0.4;
  g.fillStyle = '#f2c8a3';
  g.beginPath(); g.arc(face * 0.8, hy, 9.8, 0, TAU); g.fill();
  g.fillStyle = '#e7b48d';
  g.beginPath(); g.arc(-9.2 + face * 0.8, hy + 1.4, 2.4, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,120,120,.24)';
  g.beginPath(); g.arc(face * 5.6, hy + 3.2, 2.3, 0, TAU); g.fill();
  g.beginPath(); g.arc(face * -2.6, hy + 3.4, 1.8, 0, TAU); g.fill();
  g.fillStyle = '#2a2030';
  const eyeShift = face * 1.6;
  if (o.sit) {
    // 坐着时眯着眼
    g.strokeStyle = '#2a2030'; g.lineWidth = 1.3; g.lineCap = 'round';
    g.beginPath(); g.arc(eyeShift - 2.9, hy + 1.1, 1.6, 0.15, Math.PI - 0.15); g.stroke();
    g.beginPath(); g.arc(eyeShift + 3.1, hy + 1.1, 1.6, 0.15, Math.PI - 0.15); g.stroke();
  } else {
    g.beginPath(); g.ellipse(eyeShift - 2.9, hy + 0.8, 1.15, 1.55, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(eyeShift + 3.1, hy + 0.8, 1.15, 1.55, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.beginPath(); g.arc(eyeShift - 3.2, hy + 0.2, 0.45, 0, TAU); g.fill();
    g.beginPath(); g.arc(eyeShift + 2.8, hy + 0.2, 0.45, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(130,66,60,.75)'; g.lineWidth = 1.1; g.lineCap = 'round';
  g.beginPath(); g.arc(eyeShift + 0.3, hy + 3.4, 2, 0.2, Math.PI - 0.2); g.stroke();
  // 头发
  g.fillStyle = '#261d2e';
  g.beginPath();
  g.arc(0, hy - 2, 10.3, Math.PI * 0.96, Math.PI * 2.04);
  g.quadraticCurveTo(face * 7, hy - 5.5, face * 4.5, hy - 2.2);
  g.quadraticCurveTo(face * 0.5, hy - 6, face * -6.5, hy - 1.6);
  g.quadraticCurveTo(-10.6, hy - 1, -10.2, hy + 2.5);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(170,160,210,.3)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(-1.5, hy - 2, 7.4, Math.PI * 1.12, Math.PI * 1.48); g.stroke();

  // 前侧手臂
  if (o.umbrella) {
    g.fillStyle = pal.coat;
    g.save();
    g.translate(face * 9, -36);
    g.rotate(face * -0.62 + spin);
    rr(g, -3.3, 0, 6.6, 14, 3.2); g.fillStyle = pal.coatDark; g.fill();
    g.restore();
    g.fillStyle = '#f0c6a2';
    g.beginPath(); g.arc(face * 12.5, -27, 3, 0, TAU); g.fill();
  } else {
    g.save();
    g.translate(face * 9, -36);
    const wa = o.actionId === 'wave' && actElapsed < 1.25 ? -2.2 + wave : (moving ? swing * 0.06 : 0.12);
    g.rotate(face * wa);
    g.fillStyle = pal.coatDark;
    rr(g, -3.3, 0, 6.6, 15.5, 3.2); g.fill();
    g.fillStyle = '#f0c6a2';
    g.beginPath(); g.arc(0, 15.8, 2.9, 0, TAU); g.fill();
    g.restore();
  }

  // 雨伞
  if (o.umbrella) {
    const cx = face * 4;
    const rimY = -79 + spin * 20 + (moving ? Math.sin(phase) * 1.2 : 0);
    const handX = face * 12.5, handY = -27;
    g.strokeStyle = '#d9e3f2'; g.lineWidth = 2.3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, rimY - 18); g.lineTo(handX, handY + 2); g.stroke();
    g.strokeStyle = '#a9b6cf'; g.lineWidth = 3.2;
    g.beginPath(); g.arc(handX - 2.5, handY + 4, 3.5, -0.4, Math.PI * 0.95); g.stroke();
    const rx = 31, topY = rimY - 23;
    g.save();
    g.beginPath();
    g.moveTo(cx - rx, rimY);
    g.quadraticCurveTo(cx - rx * 0.9, topY, cx, topY);
    g.quadraticCurveTo(cx + rx * 0.9, topY, cx + rx, rimY);
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const x1 = cx + rx - (2 * rx * i) / steps;
      const x0 = cx + rx - (2 * rx * (i + 1)) / steps;
      g.quadraticCurveTo((x1 + x0) / 2, rimY + 6.5, x0, rimY);
    }
    g.closePath();
    const ug = g.createLinearGradient(0, topY, 0, rimY + 5);
    ug.addColorStop(0, pal.umbrella); ug.addColorStop(0.6, pal.umbrella); ug.addColorStop(1, pal.umbrellaDark);
    g.fillStyle = ug; g.fill();
    g.strokeStyle = 'rgba(10,16,34,.28)'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = 'rgba(12,18,36,.2)'; g.lineWidth = 1.1;
    for (let i = 1; i < steps; i++) {
      const bx = cx + rx - (2 * rx * i) / steps;
      g.beginPath(); g.moveTo(cx, topY); g.quadraticCurveTo((cx + bx) / 2, topY + 6, bx, rimY); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - rx * 0.66, rimY - 7); g.quadraticCurveTo(cx - rx * 0.42, topY + 3, cx - rx * 0.12, topY + 1.4); g.stroke();
    g.fillStyle = '#e8eef8'; rr(g, cx - 1.5, topY - 6.5, 3, 7.5, 1.5); g.fill();
    g.restore();
    const drip = (now / 140 + id) % 3;
    g.fillStyle = 'rgba(190,225,255,.7)';
    for (let i = 0; i < 3; i++) {
      const dx = [cx - 27, cx + 5, cx + 26][i];
      const dy = rimY + 7 + ((drip + i * 0.8) % 2) * 10;
      g.beginPath(); g.ellipse(dx, dy, 1.3, 2.4, 0, 0, TAU); g.fill();
    }
  } else {
    g.save();
    g.translate(face * 12.5, -25);
    g.rotate(face * -0.16 + (moving ? swing * 0.03 : 0));
    g.strokeStyle = pal.umbrella; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 2); g.lineTo(face * 2.5, -27); g.stroke();
    g.strokeStyle = pal.umbrellaDark; g.lineWidth = 5.6;
    g.beginPath(); g.moveTo(face * 1.6, -15); g.lineTo(face * 2.0, -19); g.stroke();
    g.strokeStyle = '#dfe7f4'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(face * 2.5, -27); g.lineTo(face * 2.8, -33); g.stroke();
    g.strokeStyle = '#b9c5db'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(face * 0.6, 3.5, 3, Math.PI * 0.1, Math.PI * 0.95); g.stroke();
    g.restore();
    g.fillStyle = '#f0c6a2'; g.beginPath(); g.arc(face * 11.5, -26, 3, 0, TAU); g.fill();
  }

  g.restore();
}

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------

export class Renderer {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.overlay = overlay || null;
    this.octx = overlay ? overlay.getContext('2d') : null;

    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false,
    });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    // 软件渲染（无头测试 / 无 GPU）时降低抗锯齿采样，保证可交互帧率
    let lowPower = false;
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rname = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      lowPower = /swiftshader|llvmpipe|software/i.test(String(rname));
    } catch (e) { /* ignore */ }
    this.lowPower = lowPower;
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this._texCache = new WeakMap();
    this._emojiTex = new Map();

    this.kit = createKit(this.renderer);
    this.post = new ToonPost(this.renderer, {
      samples: lowPower ? 0 : 4,
      threshold: 1.05,
      bloom: 0.72,
      exposure: 1.0,
    });

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1400);
    this.camera.layers.enable(1);

    // 相机状态（球坐标：yaw 方位 / pitch 仰角 / zoom 缩放）
    this.zone = 'street';
    this.yaw = PI / 4; this.yawT = PI / 4;
    this.pitch = 0.58; this.pitchT = 0.58;
    this.zoom = 1; this.zoomT = 1;
    this.streetBase = 52; this.shopBase = 24; this.roomBase = 24; this.roomBaseByZone = {};
    this.focus = new THREE.Vector3(TOWN_CX, 1.4, TOWN_CZ);
    this.camTarget = new THREE.Vector3(TOWN_CX, 1.4, TOWN_CZ);
    this.camPos = new THREE.Vector3();
    this.vw = 1; this.vh = 1; this.dpr = 1;
    this.lastOrbitAt = -1e9;
    this.now = 0;
    this.time = 0;
    this._lastPerf = 0;

    // 动态内容
    this.players = new Map();
    this.orbs = new Map();
    this.fxList = [];
    this.floaters = [];
    this.splashes = [];
    this.shakes = new Map();
    this.pedGreenUntil = 0;
    // 画质档位 / 天气 / 小镇事件 / 路径光点
    this.maxDpr = 2;
    this.quality = 'high';
    this.rainActive = 1600;
    this.weather = null;
    this.lightning = { flash: 0, hit: false, slot: -1 };
    this.event = { kind: null };
    this.onThunder = null;
    this.onFirework = null;
    this._fwAcc = 0.3;
    this._lastThunderSlot = -1;
    this.marketSprites = [];
    this.fwParticles = [];
    this.pathDots = [];
    this.pathZone = 'street';
    this.npc = { x: STORE_ORIGIN.x + 7.82, y: STORE_ORIGIN.z + 3.95 };
    this.npcBubble = null;
    this.propRefs = {};
    this.tl = null;
    // 进出店相机曲线过渡 / 自动门 / 点击店门拾取盒
    this.camTween = null;
    this.doorOpen = 0;
    this._ray = new THREE.Raycaster();
    this._doorBox = new THREE.Box3(new THREE.Vector3(8.28, 0, 9.3), new THREE.Vector3(10.42, 2.8, 10.35));
    this._doorBoxes = [this._doorBox];
    for (const r of INTERIORS) {
      // 真实门洞的拾取盒（点击门洞 = 便捷进 / 出屋，和便利店自动门一致）
      const dr = r.door, ox = r.origin.x, oz = r.origin.z;
      const hw = dr.w / 2 + 0.15;
      const box = new THREE.Box3();
      if (dr.side === 'N') box.set(new THREE.Vector3(dr.at - hw, 0, oz - 0.55), new THREE.Vector3(dr.at + hw, 2.8, oz + 0.6));
      else if (dr.side === 'S') box.set(new THREE.Vector3(dr.at - hw, 0, oz + r.size.d - 0.6), new THREE.Vector3(dr.at + hw, 2.8, oz + r.size.d + 0.55));
      else if (dr.side === 'W') box.set(new THREE.Vector3(ox - 0.55, 0, dr.at - hw), new THREE.Vector3(ox + 0.6, 2.8, dr.at + hw));
      else box.set(new THREE.Vector3(ox + r.size.w - 0.6, 0, dr.at - hw), new THREE.Vector3(ox + r.size.w + 0.55, 2.8, dr.at + hw));
      this._doorBoxes.push(box);
    }

    // 动态共享几何 / 材质
    this.geoShadow = new THREE.CircleGeometry(0.42, 22);
    this.matShadow = new THREE.MeshBasicMaterial({ color: 0x0a1430, transparent: true, opacity: 0.46, depthWrite: false });
    this.geoFootRing = new THREE.RingGeometry(0.3, 0.35, 36);
    this.matFootRing = new THREE.MeshBasicMaterial({ color: 0xffd66e, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
    this.geoPool = new THREE.PlaneGeometry(2.4, 1.9);
    this.geoRing = new THREE.RingGeometry(0.18, 0.24, 24);

    this.initTextures();
    buildStreet(this);
    buildShop(this);
    buildTown(this);
    buildInteriors(this);
    this.initNpc();
    this.initHighlight();
    this.initWeather();
    this.initBuses();
    this.initTrain();
    this.resize();

    window.addEventListener('resize', () => this.resize());
  }

  // --------------------------- 贴图 ---------------------------

  initTextures() {
    this.T = {
      soft: Art.makeSoftGlow(128),
      orb: Art.makeOrbSprite(),
      leaf: Art.makeLeafTex(),
      // 街区
      ground: ToonArt.makeGround(),
      glass: ToonArt.makeStoreGlass(),
      windowDisplay: ToonArt.makeWindowDisplay(),
      glassPane: ToonArt.makeGlassPane(),
      sign: ToonArt.makeStoreSign(),
      pylon: ToonArt.makePylon(),
      smallSign: ToonArt.makeSmallSign(),
      pubSign: ToonArt.makePubSign(),
      stripes: ToonArt.makeStripes('#2e8b6b', '#f1ead8', 16),
      valance: ToonArt.makeAwningValance(),
      vmRed: ToonArt.makeVendingFront('red'),
      vmBlue: ToonArt.makeVendingFront('blue'),
      stripe: ToonArt.makePoleStripe(),
      bus: ToonArt.makeBusSign(),
      scooterBox: ToonArt.makeScooterBox(),
      crate: ToonArt.makeCrate(),
      acTop: ToonArt.makeAcTop(),
      banner: ToonArt.makeBanner(),
      crossSign: ToonArt.makeCrossSign(),
      litWindow: ToonArt.makeLitWindow(2, 2),
      litWindow2: ToonArt.makeLitWindow(3, 1),
      poster0: ToonArt.makePoster(0),
      poster1: ToonArt.makePoster(1),
      poster2: ToonArt.makePoster(2),
      matStreet: ToonArt.makeMat(),
      // 店内
      shopFloor: ToonArt.makeShopFloor(),
      fridge: ToonArt.makeFridgeFront(),
      hotcase: ToonArt.makeHotCaseFront(),
      coffeeMachine: ToonArt.makeCoffeeMachine(),
      microwave: ToonArt.makeMicrowave(),
      freezerTop: ToonArt.makeFreezerTop(),
      gondolaSnack: ToonArt.makeGondola('snack'),
      gondolaNoodle: ToonArt.makeGondola('noodle'),
      counter: ToonArt.makeCounterPanel(),
      magFront: ToonArt.makeMagFront(),
      jukebox: ToonArt.makeJukeboxFront(),
      gachaRed: ToonArt.makeGachaFront('#e85c5c'),
      gachaBlue: ToonArt.makeGachaFront('#4d8fd6'),
      nightView: ToonArt.makeNightView(false),
      nightDoor: ToonArt.makeNightView(true),
      mat: ToonArt.makeMat(),
      clock: ToonArt.makeClock(),
      posScreen: ToonArt.makePosScreen(),
    };
    // 预先转成 GPU 纹理（部分共享材质用）
    for (const k of ['ground', 'glass', 'windowDisplay', 'glassPane', 'sign', 'pylon', 'pubSign', 'vmRed', 'vmBlue', 'fridge', 'hotcase',
      'freezerTop', 'gondolaSnack', 'gondolaNoodle', 'counter', 'magFront', 'jukebox', 'gachaRed', 'gachaBlue',
      'nightView', 'nightDoor', 'shopFloor', 'banner', 'acTop', 'litWindow', 'litWindow2', 'clock']) {
      this.kit.tex(this.T[k]);
    }
  }

  tex(canvas) { return this.kit.tex(canvas); }

  softTex() {
    if (!this._softTex) this._softTex = this.kit.tex(this.T.soft);
    return this._softTex;
  }

  emojiTex(ch) {
    let t = this._emojiTex.get(ch);
    if (!t) {
      t = this.kit.tex(Art.makeEmojiTex(ch, 96, 62));
      this._emojiTex.set(ch, t);
    }
    return t;
  }

  // --------------------------- 几何 / 材质工具 ---------------------------

  finish(m, parent, opts = {}) {
    if (opts.rx != null) m.rotation.x = opts.rx;
    if (opts.ry != null) m.rotation.y = opts.ry;
    if (opts.rz != null) m.rotation.z = opts.rz;
    const layer = opts.layer == null ? 0 : opts.layer;
    m.layers.set(layer);
    if (m.isMesh) {
      const solid = layer === 0;
      m.castShadow = opts.cast === true || (opts.cast !== false && solid);
      m.receiveShadow = opts.receive === true || (opts.receive !== false && solid);
    }
    if (opts.order != null) m.renderOrder = opts.order;
    if (parent) parent.add(m);
    return m;
  }

  group(parent, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (parent) parent.add(g);
    return g;
  }

  box(parent, x0, x1, y0, y1, z0, z1, material, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.finish(m, parent, opts);
  }

  // mats: [px, nx, py, ny, pz, nz]
  boxM(parent, x0, x1, y0, y1, z0, z1, mats, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), mats);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.finish(m, parent, opts);
  }

  cyl(parent, x, y0, y1, z, rTop, rBot, material, opts = {}) {
    const rx = opts.rx || 0, rz = opts.rz || 0;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, Math.abs(y1 - y0), opts.seg || 14, 1, Boolean(opts.open)), material);
    m.position.set(x, (y0 + y1) / 2, z);
    return this.finish(m, parent, opts);
  }

  rod(parent, ax, ay, az, bx, by, bz, r, material, opts = {}) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.001, dir.length());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, opts.seg || 8, 1), material);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const layer = opts.layer == null ? 0 : opts.layer;
    m.layers.set(layer);
    if (layer === 0) { m.castShadow = opts.cast !== false; m.receiveShadow = opts.receive !== false; }
    if (opts.order != null) m.renderOrder = opts.order;
    if (parent) parent.add(m);
    return m;
  }

  plane(parent, w, h, material, x, y, z, opts = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    return this.finish(m, parent, opts);
  }

  ico(parent, x, y, z, r, material, opts = {}) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, opts.detail == null ? 1 : opts.detail), material);
    m.position.set(x, y, z);
    return this.finish(m, parent, opts);
  }

  glowSprite(parent, x, y, z, sx, sy, color, opacity = 1, order = 4) {
    const mat = new THREE.SpriteMaterial({
      map: this.softTex(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    s.scale.set(sx, sy, 1);
    s.layers.set(1);
    s.renderOrder = order;
    parent.add(s);
    return s;
  }

  // 地面光斑（加色混合贴花，不参与描边 / 阴影）
  glowPool(parent, x, y, z, sx, sz, color, opacity) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.softTex(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
    m.position.set(x, y, z);
    m.rotation.x = -PI / 2;
    m.layers.set(1);
    m.renderOrder = 2;
    parent.add(m);
    return m;
  }

  setLayer(obj, layer) {
    obj.traverse((n) => n.layers.set(layer));
    return obj;
  }

  // --------------------------- 高亮环 / 店员 / 天气 ---------------------------

  initHighlight() {
    this.hl = {};
    for (const zone of ['street', 'store', ...INTERIORS.map((r) => r.id)]) {
      const parent = zone === 'street' ? this.streetLayer : this.shopLayer;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.47, 0.57, 52),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      ring.rotation.x = -PI / 2;
      ring.position.set(0, 0.08, 0);
      ring.layers.set(1);
      ring.renderOrder = 3;
      ring.visible = false;
      parent.add(ring);
      this.hl[zone] = ring;
    }
    // 点击移动的目的地光圈（街道层，随目标点脉动）
    const mk = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 36),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mk.rotation.x = -PI / 2;
    mk.position.set(0, 0.07, 0);
    mk.layers.set(1);
    mk.renderOrder = 3;
    mk.visible = false;
    this.streetLayer.add(mk);
    this.moveMarker = mk;
  }

  initNpc() {
    const c = document.createElement('canvas');
    c.width = CHAR_W * 2; c.height = CHAR_H * 2;
    const ctx = c.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.save();
    ctx.translate(60, CHAR_FOOT_Y);
    paintCharacter(ctx, { pal: COLORS.cream || COLORS.mustard, face: 1, umbrella: false, moving: false, now: 0, id: 7, sit: false });
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const root = new THREE.Group();
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    spr.center.set(60 / CHAR_W, (CHAR_H - CHAR_FOOT_Y) / CHAR_H);
    spr.scale.set(CHAR_W * CHAR_SCALE, CHAR_H * CHAR_SCALE, 1);
    spr.renderOrder = 5;
    spr.layers.set(1);
    root.add(spr);
    const shadow = new THREE.Mesh(this.geoShadow, this.matShadow);
    shadow.rotation.x = -PI / 2; shadow.position.set(0, 0.022, 0.04); shadow.scale.set(1, 0.62, 1);
    shadow.layers.set(1); shadow.renderOrder = 1;
    root.add(shadow);
    root.position.set(this.npc.x, 0, this.npc.y);
    this.shopLayer.add(root);
  }

  initWeather() {
    const N = 1600;
    this.rainN = N;
    this.rainPos = new Float32Array(N * 6);
    this.rainData = [];
    for (let i = 0; i < N; i++) {
      this.rainData.push({
        x: (Math.random() - 0.5) * 84,
        z: (Math.random() - 0.5) * 96,
        y: Math.random() * 20,
        v: 17 + Math.random() * 8,
        len: 0.55 + Math.random() * 0.6,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xbcd4ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false;
    this.rain.layers.set(1);
    this.rain.renderOrder = 8;
    this.street.add(this.rain);

    this.ripplePool = [];
    const rgeo = new THREE.RingGeometry(0.075, 0.095, 18);
    for (let i = 0; i < 52; i++) {
      const m = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({
        color: 0xbfdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      m.rotation.x = -PI / 2;
      m.visible = false;
      m.layers.set(1);
      m.renderOrder = 3;
      this.street.add(m);
      this.ripplePool.push({ mesh: m, t: 0, life: 0.7, active: false });
    }
    this.rippleAcc = 0;
  }

  // --------------------------- N24 夜班环线巴士 ---------------------------

  // 按 BUS_ROUTE.lane 生成闭合圆角环线（四段直线 + 四个四分之一圆弧），供两班车按弧长巡航
  initBuses() {
    this.busObjs = this.busObjs || [];
    this.busLoop = null;
    if (!BUS_ROUTE || !BUS_ROUTE.lane || !this.busObjs.length) return;
    // 路径几何来自共享层（与给定时刻表的服务端同一份），这里只负责摆车
    this.busLoop = BUS_LOOP;
    for (const b of this.busObjs) b.visible = true;
    this.updateBuses(performance.now());
  }

  // --------------------------- 小镇周期事件：夜市灯笼 / 烟花 / 停电 ---------------------------

  buildMarketLights() {
    const tex = this.softTex();
    const pts = [];
    // 南街夜市（夜市烤肠摊 25.6,54.15）与老街夜市小摊（27.2,15.05）两串灯笼
    for (let x = 22.4; x <= 32.2; x += 1.35) pts.push([x, 2.95, 55.9]);
    for (let x = 23.0; x <= 31.6; x += 1.35) pts.push([x, 2.85, 13.9]);
    for (let z = 14.1; z <= 17.2; z += 1.3) pts.push([24.2, 2.7, z]);
    pts.forEach(([x, y, z], i) => {
      const mat = new THREE.SpriteMaterial({
        map: tex, color: i % 2 ? 0xffd27a : 0xff9a6b, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, y, z);
      sp.scale.set(1.45, 1.45, 1);
      sp.layers.set(1);
      sp.renderOrder = 7;
      sp.visible = false;
      this.street.add(sp);
      this.marketSprites.push(sp);
    });
  }

  spawnFirework() {
    const tex = this.softTex();
    const cx = 16 + Math.random() * 46;
    const cz = 10 + Math.random() * 38;
    const cy = 6.6 + Math.random() * 4.2;
    const palette = [0xffd166, 0xff8fb1, 0x9fe8ff, 0xffb3f0, 0xa6ffcf, 0xffe6a8];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const n = this.quality === 'low' ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + Math.random() * 0.4;
      const speed = (3.0 + Math.random() * 2.3) * (i % 2 ? 1 : 0.72);
      const mat = new THREE.SpriteMaterial({
        map: tex, color, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(cx, cy, cz);
      sp.scale.setScalar(0.62);
      sp.layers.set(1);
      sp.renderOrder = 9;
      this.street.add(sp);
      this.fwParticles.push({
        sp, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.85 + 0.75, vz: (Math.random() - 0.5) * 1.6,
        age: 0, life: 1.1 + Math.random() * 0.5,
      });
    }
  }

  updateTownEvent(dt) {
    const ev = townEventAt(this.now);
    this.event = ev;
    if (ev.kind === 'market') {
      if (!this.marketSprites.length) this.buildMarketLights();
      for (let i = 0; i < this.marketSprites.length; i++) {
        const s = this.marketSprites[i];
        s.visible = true;
        s.material.opacity = 0.42 + 0.26 * Math.sin(this.time * 2.6 + i * 0.8);
      }
    } else {
      for (const s of this.marketSprites) s.visible = false;
    }
    if (ev.kind === 'fireworks') {
      this._fwAcc += dt;
      if (this._fwAcc >= 0.56) {
        this._fwAcc = 0;
        this.spawnFirework();
        if (this.onFirework) this.onFirework();
      }
    } else {
      this._fwAcc = 0.3;
    }
    for (let i = this.fwParticles.length - 1; i >= 0; i--) {
      const f = this.fwParticles[i];
      f.age += dt;
      const k = f.age / f.life;
      if (k >= 1) {
        if (f.sp.parent) f.sp.parent.remove(f.sp);
        f.sp.material.dispose();
        this.fwParticles.splice(i, 1);
        continue;
      }
      f.vy -= 2.4 * dt;
      f.sp.position.x += f.vx * dt;
      f.sp.position.y += f.vy * dt;
      f.sp.position.z += f.vz * dt;
      const s = 0.48 + 0.95 * (1 - Math.abs(k - 0.5) * 0.7);
      f.sp.scale.setScalar(s);
      f.sp.material.opacity = Math.max(0, (1 - k) * 0.95);
    }
  }

  // 三条夜班线共六班车：全部按共享时刻表运行，到站停靠（dwell）再开往下一站
  updateBuses(now) {
    const buses = this.busObjs;
    if (!buses || !buses.length) return;
    for (const bus of buses) {
      const li = bus.userData.line || 0;
      const idx = bus.userData.fleet || 0;
      const pose = busPose(now, idx, li);
      bus.position.set(pose.x, 0.02, pose.z);
      bus.rotation.y = pose.yaw; // 模型车头朝 +x
    }
  }

  updateWeather(dt) {
    {
      const w = weatherAt(this.now || Date.now());
      this.weather = w;
      const inten = w.intensity;
      const activeDrops = Math.max(140, Math.min(this.rainActive || this.rainN, Math.round((this.rainActive || this.rainN) * (0.24 + 0.76 * inten))));
      if (this.rain) this.rain.material.opacity = 0.2 + 0.27 * inten;
      const fx = this.focus.x, fz = this.focus.z; // 雨幕跟随镜头焦点，覆盖整座小镇
      const pos = this.rainPos, drops = this.rainData;
      for (let i = 0; i < this.rainN; i++) {
        if (i >= activeDrops) {
          const o0 = i * 6;
          pos[o0 + 1] = -60; pos[o0 + 4] = -60;
          continue;
        }
        const d = drops[i];
        d.y -= d.v * dt;
        d.x -= 1.8 * dt;
        if (d.y < -0.2) {
          d.y = 16 + Math.random() * 6;
          d.x = (Math.random() - 0.5) * 84;
          d.z = (Math.random() - 0.5) * 128;
          d.v = 17 + Math.random() * 8;
          d.len = 0.55 + Math.random() * 0.6;
        }
        const o = i * 6;
        const wx = fx + d.x, wz = fz + d.z;
        if (wx > STORE_FOOT.x0 && wx < STORE_FOOT.x1 && wz > STORE_FOOT.z0 && wz < STORE_FOOT.z1) {
          // 店内空间：把雨丝两端压到地下（不可见）
          pos[o] = wx; pos[o + 1] = -50; pos[o + 2] = wz;
          pos[o + 3] = wx; pos[o + 4] = -50; pos[o + 5] = wz;
        } else {
          pos[o] = wx; pos[o + 1] = d.y + d.len; pos[o + 2] = wz;
          pos[o + 3] = wx - 0.16; pos[o + 4] = d.y; pos[o + 5] = wz - 0.07;
        }
      }
      this.rain.geometry.attributes.position.needsUpdate = true;

      this.rippleAcc += dt * (6 + 28 * inten);
      while (this.rippleAcc >= 1) {
        this.rippleAcc -= 1;
        let slot = null;
        for (const r of this.ripplePool) { if (!r.active) { slot = r; break; } }
        if (!slot) break;
        slot.active = true;
        slot.t = 0;
        slot.life = 0.55 + Math.random() * 0.45;
        // 涟漪只落在店外（绕开便利店屋顶投影），范围覆盖整座小镇
        let rx = 0, rz = 0;
        for (let k = 0; k < 6; k++) {
          rx = 1.6 + Math.random() * 77.4; rz = 3.2 + Math.random() * 118.0;
          if (!(rx > STORE_FOOT.x0 && rx < STORE_FOOT.x1 && rz > STORE_FOOT.z0 && rz < STORE_FOOT.z1)) break;
        }
        slot.mesh.position.set(rx, 0.038, rz);
        slot.mesh.visible = true;
      }
    }
    for (const r of this.ripplePool) {
      if (!r.active) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
      const s = 0.7 + k * 6.4;
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = 0.62 * (1 - k) * (1 - k);
    }
  }

  // --------------------------- Y01 夜班慢车（雨夜南站 ↔ 西道口） ---------------------------

  initTrain() {
    const train = this.trainObj;
    if (!train || !TRAIN_ROUTE) return;
    this.trainOff = 0;
    train.visible = true;
    this.updateTrain(performance.now());
    if (this.trainObj2) { this.trainObj2.visible = true; this.updateTrain2(performance.now()); }
  }

  // 一轮 40 秒：南站停靠 → 2.2s 驶向西道口 → 西道口停靠 → 2.2s 驶回南站（位置来自共享时刻表）
  updateTrain(now) {
    const train = this.trainObj;
    if (!train || !TRAIN_ROUTE) return;
    const pose = trainPose(now + (this.trainOff || 0));
    train.position.set(pose.x, 0.13, pose.z);
    train.rotation.y = pose.rotY;
    train.visible = true;
  }

  // Y02 老仓支线与 Y01 共用轨道，时刻表独立，班次错开。
  updateTrain2(now) {
    const train = this.trainObj2;
    if (!train || !TRAIN_LINE_2) return;
    const pose = trainPose2(now);
    train.position.set(pose.x, 0.13, pose.z);
    train.rotation.y = pose.rotY;
    train.visible = true;
  }

  // --------------------------- 相机 ---------------------------

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.vw = w; this.vh = h;
    let dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr || 2);
    if (this.lowPower) dpr = Math.min(dpr, 1);
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.post.resize(w, h, dpr);

    const tan = Math.tan((this.camera.fov * PI / 180) / 2);
    // 取景距离：街道视角在 zoom=1 时能看到整座小镇（约 82×125，含河堤、南街、南站铁道区与南岸河堤夜市），拉近后跟随角色；店内沿用贴身俯瞰
    this.streetBase = clamp(Math.max(79.4 / tan, 66.0 / (tan * aspect)), 44, 620);
    this.shopBase = clamp(Math.max(6.5 / tan, 7.4 / (tan * aspect)), 17, 135);
    // 嵌在街区里的房间：按各自的开间 / 进深算取景距离（与便利店同一套规则）
    this.roomBaseByZone = {};
    for (const r of INTERIORS) {
      const base = Math.max((r.size.d / 2 + 2.5) / tan, (r.size.w / 2 + 1.4) / (tan * aspect));
      this.roomBaseByZone[r.id] = clamp(base, 15, 135);
    }
    // 室内外统一：最近都能拉到约 14 世界单位的贴身斜俯
    this.roomBase = clamp(Math.max(9.0 / tan, 8.2 / (tan * aspect)), 16, 120);
    this.closeDist = clamp(this.roomBase / CAM_NEAR_ZOOM, 7.5, 18);
    this.streetCloseZoom = clamp(this.streetBase / this.closeDist, 8, 80);

    if (this.overlay) {
      this.overlay.width = Math.round(w * dpr);
      this.overlay.height = Math.round(h * dpr);
    }
    this.applyCamera();
  }

  /** 画质档位：high（默认 2x 像素比 + Bloom）/ mid / low（低端手机省电） */
  setQuality(level) {
    const q = level === 'mid' || level === 'low' ? level : 'high';
    this.quality = q;
    this.maxDpr = q === 'high' ? 2 : q === 'mid' ? 1.5 : 1;
    this.rainActive = q === 'high' ? this.rainN : q === 'mid' ? Math.round(this.rainN * 0.62) : Math.round(this.rainN * 0.36);
    if (this.post) this.post.bloomStrength = q === 'high' ? 0.72 : q === 'mid' ? 0.5 : 0.28;
    this.resize();
  }

  /** 双击地面 / 点「回到全景」：回到该区域的默认取景，并取消拉近 */
  resetView() {
    const H = PI / 2;
    if (isInteriorZone(this.zone)) {
      const room = INTERIOR_BY_ID[this.zone];
      this.zoomT = 1;
      if (room) this.yawT = roomYaw(room);
      this.pitchT = clamp(Math.max(this.pitchT, 0.72), 0.5, 0.86);
    } else {
      this.zoomT = 1;
      this.yawT = PI / 4 + Math.round((this.yawT - PI / 4) / H) * H;
      this.pitchT = 0.58;
    }
    this.lastOrbitAt = performance.now();
  }

  /** 屏幕点落在哪扇门洞的拾取盒上：'store' / INTERIORS 的 id / null */
  hitDoorInfo(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this._ray.setFromCamera(ndc, this.camera);
    for (let i = 0; i < this._doorBoxes.length; i++) {
      if (this._ray.ray.intersectsBox(this._doorBoxes[i])) return i === 0 ? 'store' : INTERIORS[i - 1].id;
    }
    return null;
  }

  // --------------------------- 点击寻路：地面光点 ---------------------------
  ensurePathDots() {
    if (this.pathDots.length) return;
    const tex = this.softTex();
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, color: 0x9fe8ff, transparent: true, opacity: 0.52,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.42, 0.42, 1);
      sp.visible = false;
      sp.layers.set(1);
      sp.renderOrder = 5;
      sp.userData.on = false;
      this.street.add(sp);
      this.pathDots.push(sp);
    }
  }

  setMovePath(path, zone) {
    this.clearMovePath();
    if (!path || path.length < 2) return;
    this.ensurePathDots();
    this.pathZone = zone || this.zone;
    const pts = [];
    let px = path[0].x, py = path[0].y;
    for (let i = 1; i < path.length && pts.length < 34; i++) {
      const qx = path[i].x, qy = path[i].y;
      const dx = qx - px, dy = qy - py, len = Math.hypot(dx, dy);
      if (len < 0.08) { px = qx; py = qy; continue; }
      for (let d = 0.45; d < len && pts.length < 34; d += 0.95) {
        pts.push({ x: px + (dx / len) * d, y: py + (dy / len) * d });
      }
      px = qx; py = qy;
    }
    for (let i = 0; i < pts.length; i++) {
      const sp = this.pathDots[i];
      sp.position.set(pts[i].x, 0.075, pts[i].y);
      sp.userData.on = true;
      sp.visible = true;
    }
  }

  clearMovePath() {
    for (const sp of this.pathDots) {
      sp.userData.on = false;
      sp.visible = false;
    }
  }

  orbitBy(dx, dy) {
    this.yawT += dx * 0.0062;
    // 室内外同一套俯仰范围：不允许拉成纯顶视（过陡俯视会拍到墙外空场、把招牌与角色裁掉）
    this.pitchT = clamp(this.pitchT - dy * 0.0042, CAM_PITCH_LO, CAM_PITCH_HI);
    this.lastOrbitAt = performance.now();
  }

  /** 按倍率缩放（滚轮 / 双指捏合 / 键盘共用），室内外规则一致 */
  zoomScale(f) {
    if (!(f > 0)) return;
    const interior = isInteriorZone(this.zone);
    const lo = interior ? (this.zone === 'store' ? 0.72 : 0.78) : 0.62;
    // 街道可一路缩到与室内相同的贴身距离；便利店维持温和的拉近范围
    const hi = interior ? (this.zone === 'store' ? 1.45 : CAM_NEAR_ZOOM) : this.streetCloseZoom;
    this.zoomT = clamp(this.zoomT * f, lo, hi);
    // 拉近后统一压住俯仰角，避免变成纯顶视
    if (this.zoomT > 1.2) this.pitchT = clamp(this.pitchT, CAM_PITCH_NEAR_LO, CAM_PITCH_NEAR_HI);
    this.lastOrbitAt = performance.now();
  }

  zoomBy(deltaY) {
    this.zoomScale(deltaY > 0 ? 0.9 : 1.1);
  }

  // 屏幕方向（右为 +x，下为 +y，长度 ≤ 1）→ 世界方向
  groundInput(sx, sy) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    let wx = sx * s + sy * c;
    let wy = -sx * c + sy * s;
    const len = Math.hypot(wx, wy);
    if (len < 0.0001) return [0, 0];
    if (len > 1) { wx /= len; wy /= len; }
    return [wx, wy];
  }

  /**
   * 切换视角模式（街道环绕 ↔ 店内俯瞰）。
   * 不是切换场景：便利店和街区在同一个世界里，进出店只是相机沿弧线平滑飞近 / 飞回。
   * instant=true 用于重连 / 首次进入时直接落位。
   */
  setZone(zone, instant = false) {
    zone = zoneOf(zone);
    if (this.zone === zone) return;
    const fromPos = this.camPos.clone();
    const fromTarget = this.camTarget.clone();
    this.zone = zone;
    this.pedGreenUntil = 0;
    const H = PI / 2;
    const interior = isInteriorZone(zone);
    const room = INTERIOR_BY_ID[zone];
    if (interior) {
      // 全部室内都嵌在街区里：机位对齐 90°；房间从门那一侧往里看，门墙自动剖开
      this.yawT = room ? roomYaw(room) : Math.round(this.yawT / H) * H;
      this.yaw = this.yawT;
      this.pitchT = clamp(Math.max(this.pitchT, 0.72), 0.5, 0.86);
      this.pitch = this.pitchT;
      this.zoomT = room ? 1.0 : clamp(Math.max(this.zoomT, 1.04), 0.72, 1.45);
      this.zoom = this.zoomT;
      this.focus.set(room ? room.cx : STORE_CX, 0.9, room ? room.cz : STORE_CZ);
    } else {
      const q = PI / 4;
      this.yawT = q + Math.round((this.yawT - q) / H) * H;
      this.yaw = this.yawT;
      this.pitchT = clamp(this.pitchT, CAM_PITCH_NEAR_LO, CAM_PITCH_NEAR_HI);
      this.pitch = this.pitchT;
      this.zoomT = clamp(this.zoomT, 0.62, this.streetCloseZoom);
      this.zoom = this.zoomT;
      this.focus.set(TOWN_CX, 1.4, TOWN_CZ);
    }
    for (const [id, rec] of this.interiorRooms) rec.group.visible = true;
    this.camTarget.copy(this.focus);
    this.renderer.shadowMap.needsUpdate = true;
    if (instant) {
      this.camTween = null;
      this.applyCamera();
      return;
    }
    this.camTween = {
      t: 0,
      raw: 0,
      dur: interior ? 1.35 : 1.15,
      fromPos,
      fromTarget,
      arc: interior ? 1.9 : 1.3,
    };
  }

  /** 按当前 yaw/pitch/zoom/focus + camTarget 计算相机位姿 */
  cameraPose(pos, target) {
    const room = INTERIOR_BY_ID[this.zone];
    const base = this.zone === 'street'
      ? this.streetBase
      : (this.zone === 'store' ? this.shopBase : (this.roomBaseByZone[this.zone] || this.roomBase));
    const dist = base / this.zoom;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    target.copy(this.camTarget);
    pos.set(
      target.x + cp * c * dist,
      target.y + sp * dist,
      target.z + cp * s * dist,
    );
  }

  applyCamera() {
    this.cameraPose(this.camPos, _tgt);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(_tgt);
    this.camera.updateMatrixWorld();
  }

  updateCamera(dt, me) {
    const inStore = this.zone === 'store';
    const room = INTERIOR_BY_ID[this.zone];
    const interior = inStore || Boolean(room);
    const lobby = !me;
    let wx, wy, wz, rate;
    if (interior) {
      const ccx = inStore ? STORE_CX : room.cx, ccz = inStore ? STORE_CZ : room.cz;
      // 拉近时镜头有限跟随角色，并夹在房间内，避免拍到墙外的空场 / 裁掉招牌
      const k = clamp(0.28 + (this.zoom - 1.0) * 0.35, 0.28, 0.62);
      const mx = inStore ? 3.0 : room.size.w * 0.25, mz = inStore ? 2.2 : room.size.d * 0.25;
      wx = clamp(ccx + (me.x - ccx) * k, ccx - mx, ccx + mx);
      wz = clamp(ccz + (me.y - ccz) * k, ccz - mz, ccz + mz);
      wy = 0.9;
      rate = 4.5;
    } else if (lobby) {
      wx = TOWN_CX; wy = 1.4; wz = TOWN_CZ;
      rate = 2.4;
    } else {
      // 视野能装下整座小镇时画面居中；拉近后跟随角色，并限制在微缩底座范围内，避免镜头拍到空白
      const dist = this.streetBase / this.zoom;
      const halfH = dist * Math.tan((this.camera.fov * PI / 180) / 2);
      const viewW = halfH * 2 * this.camera.aspect;
      const viewD = (halfH * 2) / Math.max(0.34, Math.sin(Math.max(0.2, this.pitch)));
      const spanX = TOWN_VIEW.x1 - TOWN_VIEW.x0;
      const spanZ = TOWN_VIEW.z1 - TOWN_VIEW.z0;
      wx = viewW >= spanX ? (TOWN_VIEW.x0 + TOWN_VIEW.x1) / 2 : clamp(me.x, TOWN_VIEW.x0 + viewW / 2, TOWN_VIEW.x1 - viewW / 2);
      wz = viewD >= spanZ ? (TOWN_VIEW.z0 + TOWN_VIEW.z1) / 2 : clamp(me.y, TOWN_VIEW.z0 + viewD / 2, TOWN_VIEW.z1 - viewD / 2);
      // 越贴近越向室内那套取景靠拢：焦点高度降到 0.9、跟随更快，和屋里手感一致
      const near = clamp((60 - dist) / Math.max(1, 60 - this.closeDist), 0, 1);
      wy = 1.4 + (CAM_FOCUS_NEAR_Y - 1.4) * near;
      rate = 3.8 + (4.5 - 3.8) * near;
    }
    this.focus.x = damp(this.focus.x, wx, rate, dt);
    this.focus.y = damp(this.focus.y, wy, rate, dt);
    this.focus.z = damp(this.focus.z, wz, rate, dt);

    // 大厅无人时缓慢自动环绕
    if (lobby && performance.now() - this.lastOrbitAt > 2600) this.yawT += dt * 0.085;

    this.yaw = damp(this.yaw, this.yawT, 9, dt);
    this.pitch = damp(this.pitch, this.pitchT, 9, dt);
    this.zoom = damp(this.zoom, this.zoomT, 8, dt);

    // 大厅界面偏移：把微缩场景挪到右侧（桌面）/ 上方（移动端），避开 UI 卡片
    let shiftRight = 0, shiftUp = 0;
    if (lobby) {
      if (this.vw > 900) shiftRight = 4.8;
      else if (this.vw <= 760) shiftUp = 2.4;
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.camTarget.set(
      this.focus.x - shiftRight * s + shiftUp * c,
      this.focus.y,
      this.focus.z + shiftRight * c + shiftUp * s,
    );

    // 目标机位（当前参数下的落点）
    this.cameraPose(_wantPos, _wantTgt);
    const tw = this.camTween;
    if (tw) {
      tw.t += dt;
      const raw = clamp(tw.t / tw.dur, 0, 1);
      tw.raw = raw;
      const e = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      this.camPos.copy(tw.fromPos).lerp(_wantPos, e);
      this.camPos.y += Math.sin(PI * e) * tw.arc;
      _tgt.copy(tw.fromTarget).lerp(_wantTgt, e);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(_tgt);
      this.camera.updateMatrixWorld();
      if (raw >= 1) this.camTween = null;
    } else {
      this.camPos.copy(_wantPos);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(_wantTgt);
      this.camera.updateMatrixWorld();
    }
  }

  // 世界坐标 (x, 高度, z) → 屏幕像素
  project(x, y, z) {
    _v.set(x, y, z).project(this.camera);
    return [(_v.x * 0.5 + 0.5) * this.vw, (-_v.y * 0.5 + 0.5) * this.vh];
  }

  // 屏幕点（CSS 像素）→ 地面 y=0 的世界坐标（点击移动用），没打中地面返回 null
  groundPoint(clientX, clientY) {
    const ndcX = (clientX / Math.max(1, this.vw)) * 2 - 1;
    const ndcY = -(clientY / Math.max(1, this.vh)) * 2 + 1;
    _v.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(this.camera.position);
    if (Math.abs(_v.y) < 1e-5) return null;
    const t = -this.camera.position.y / _v.y;
    if (!(t > 0) || t > 800) return null;
    return { x: this.camera.position.x + _v.x * t, z: this.camera.position.z + _v.z * t };
  }

  setMoveMarker(x, z) {
    if (!this.moveMarker) return;
    this.moveMarker.position.set(x, 0.07, z);
    this.moveMarker.visible = true;
  }

  clearMoveMarker() {
    if (this.moveMarker) this.moveMarker.visible = false;
  }

  // --------------------------- 角色 / 拾光 ---------------------------

  ensurePlayer(p) {
    let obj = this.players.get(p.id);
    if (!obj) {
      const c = document.createElement('canvas');
      c.width = CHAR_W * 2; c.height = CHAR_H * 2;
      const ctx = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      const root = new THREE.Group();
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.center.set(60 / CHAR_W, (CHAR_H - CHAR_FOOT_Y) / CHAR_H);
      sprite.scale.set(CHAR_W * CHAR_SCALE, CHAR_H * CHAR_SCALE, 1);
      sprite.renderOrder = 5;
      sprite.layers.set(1);
      root.add(sprite);
      const shadow = new THREE.Mesh(this.geoShadow, this.matShadow);
      shadow.rotation.x = -PI / 2; shadow.position.set(0, 0.022, 0.03); shadow.scale.set(1, 0.62, 1);
      shadow.layers.set(1); shadow.renderOrder = 1;
      root.add(shadow);
      const ring = new THREE.Mesh(this.geoFootRing, this.matFootRing);
      ring.rotation.x = -PI / 2; ring.position.set(0, 0.06, 0);
      ring.layers.set(1); ring.renderOrder = 3;
      root.add(ring);
      obj = { root, sprite, mat, tex, canvas: c, ctx, sig: '', zone: null, ring, shadow };
      this.players.set(p.id, obj);
    }
    // 单场景：所有角色都在同一个世界里（街道与店内仅一墙/一门之隔），不再按区域隐藏
    const z = zoneOf(p.zone);
    if (obj.zone !== z) {
      obj.zone = z;
      if (!obj.root.parent) this.streetLayer.add(obj.root);
    }
    obj.root.visible = true;
    obj.ring.visible = Boolean(p.isSelf);
    return obj;
  }

  drawPlayerSprite(p, obj, now) {
    const pal = COLORS[p.color] || COLORS.mustard;
    const f = FACING[p.dir] || FACING[2];
    const face = (f[0] * Math.sin(this.yaw) - f[1] * Math.cos(this.yaw)) >= -0.03 ? 1 : -1;
    const riding = Boolean(p.ride);
    const sitting = Boolean(p.sit) || riding;
    const moving = Boolean(p.moving) && !sitting;
    const actElapsed = p.actionId && p.actionStart ? (now - p.actionStart) / 1000 : 99;
    const actPhase = p.actionId && actElapsed >= 0 && actElapsed < 1.3 ? Math.floor(actElapsed * 24) : 0;
    // 室内自动收伞（状态不变，出门又撑回来），避免屋里顶着一把伞
    const indoor = isInteriorZone(zoneOf(p.zone || 'street'));
    const showUmbrella = Boolean(p.umbrella) && !indoor && !riding;
    const sig = `${p.color}|${face}|${showUmbrella ? 1 : 0}|${moving ? 1 : 0}|${sitting ? 1 : 0}|${p.actionId || ''}|${actPhase}|${moving ? Math.floor((p.phase || 0) * 2.6) : Math.floor(now / 110)}`;
    if (sig !== obj.sig) {
      obj.sig = sig;
      const g = obj.ctx;
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, CHAR_W, CHAR_H);
      g.save();
      g.translate(60, CHAR_FOOT_Y);
      paintCharacter(g, {
        pal, face, umbrella: showUmbrella, moving, phase: p.phase || 0, now, id: p.id,
        sit: sitting, actionId: p.actionId, actElapsed,
      });
      g.restore();
      obj.tex.needsUpdate = true;
    }
    // 坐在车上：人物抬到车窗高度、略缩小，并让贴图盖在车身之上（剖视感），影子 / 光圈收起
    if (riding) {
      obj.root.position.set(p.x, 0.45, p.y);
      obj.sprite.scale.set(CHAR_W * CHAR_SCALE * 0.78, CHAR_H * CHAR_SCALE * 0.78, 1);
      obj.shadow.visible = false;
      obj.ring.visible = false;
      if (obj.riding !== true) { obj.riding = true; obj.mat.depthTest = false; obj.mat.needsUpdate = true; }
    } else {
      obj.root.position.set(p.x, 0, p.y);
      obj.sprite.scale.set(CHAR_W * CHAR_SCALE, CHAR_H * CHAR_SCALE, 1);
      obj.shadow.visible = true;
      obj.ring.visible = Boolean(p.isSelf);
      if (obj.riding === true) { obj.riding = false; obj.mat.depthTest = true; obj.mat.needsUpdate = true; }
    }
    obj.shadow.scale.set(sitting ? 0.9 : 1, 0.62, 1);
  }

  ensureLight(l) {
    let o = this.orbs.get(l.id);
    if (!o) {
      const group = new THREE.Group();
      const mat = new THREE.SpriteMaterial({
        map: this.kit.tex(this.T.orb), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      const orb = new THREE.Sprite(mat);
      orb.scale.set(0.95, 0.95, 1);
      orb.position.y = 1.0;
      orb.layers.set(1);
      orb.renderOrder = 6;
      group.add(orb);
      const poolMat = new THREE.MeshBasicMaterial({
        map: this.softTex(), color: 0xffcf7a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const pool = new THREE.Mesh(this.geoPool, poolMat);
      pool.rotation.x = -PI / 2;
      pool.position.y = 0.05;
      pool.layers.set(1);
      pool.renderOrder = 2;
      group.add(pool);
      this.streetLayer.add(group);
      o = { group, orb, pool };
      this.orbs.set(l.id, o);
    }
    o.group.position.set(l.x, 0, l.y);
    return o;
  }

  updateDynamics(dt, state, now) {
    if (this.moveMarker && this.moveMarker.visible) {
      const sc = 1 + 0.16 * Math.sin(now / 190);
      this.moveMarker.scale.set(sc, sc, 1);
      this.moveMarker.material.opacity = 0.62 + 0.24 * Math.sin(now / 260);
    }
    const players = state.players || [];
    const seen = new Set();
    for (const p of players) {
      seen.add(p.id);
      const obj = this.ensurePlayer(p);
      this.drawPlayerSprite(p, obj, now);
    }
    for (const [id, obj] of this.players) {
      if (seen.has(id)) continue;
      if (obj.root.parent) obj.root.parent.remove(obj.root);
      obj.mat.dispose();
      obj.tex.dispose();
      this.players.delete(id);
    }

    // 拾光
    const lights = state.lights || [];
    const seenL = new Set();
    for (const l of lights) {
      seenL.add(l.id);
      const o = this.ensureLight(l);
      o.orb.position.y = 1.0 + Math.sin(now / 520 + l.id * 1.7) * 0.14;
      o.pool.material.opacity = 0.34 + 0.1 * Math.sin(now / 380 + l.id * 1.3);
    }
    for (const [id, o] of this.orbs) {
      if (seenL.has(id)) continue;
      if (o.group.parent) o.group.parent.remove(o.group);
      o.orb.material.dispose();
      o.pool.material.dispose();
      this.orbs.delete(id);
    }
  }

  // --------------------------- 红绿灯 / 出口微光 ---------------------------

  updateTelemetry(now) {
    const tl = this.tl;
    if (tl) {
      const t = ((now % TRAFFIC_CYCLE) + TRAFFIC_CYCLE) % TRAFFIC_CYCLE;
      let veh = t < TRAFFIC_GREEN ? 'g' : t < TRAFFIC_YELLOW ? 'y' : 'r';
      let ped = veh === 'r' ? 'g' : 'r';
      const forced = now < this.pedGreenUntil;
      if (forced) { veh = 'r'; ped = 'g'; }
      const OFF = 0x243250;
      const cR = 0xff5b4a, cY = 0xffd15c, cG = 0x55f0a0;
      const setLamp = (mat, hex, on) => {
        mat.color.setHex(on ? hex : OFF);
        if (on) mat.color.multiplyScalar(1.9);
      };
      for (const set of tl.veh) {
        setLamp(set.red, cR, veh === 'r');
        setLamp(set.yellow, cY, veh === 'y');
        setLamp(set.green, cG, veh === 'g');
      }
      let pedOn = ped === 'g';
      if (pedOn && !forced && t >= TRAFFIC_CYCLE - 1800) pedOn = Math.floor(now / 230) % 2 === 0;
      for (const m of tl.ped) {
        m.color.setHex(pedOn ? 0x6dffb0 : 0xff6a5a);
        m.color.multiplyScalar(pedOn ? 1.8 : 1.0);
      }
      tl.pedGlow.material.opacity = pedOn ? 0.55 : 0;
    }
    if (this.shopExitGlow) {
      this.shopExitGlow.material.opacity = 0.26 + 0.14 * (0.5 + 0.5 * Math.sin(now / 420));
    }
  }

  // --------------------------- 特效 ---------------------------

  addFx(entry) {
    entry.t = 0;
    entry.zone = entry.zone || this.zone;
    this.setLayer(entry.group, 1);
    (entry.zone === 'store' ? this.shopFx : this.streetFx).add(entry.group);
    this.fxList.push(entry);
    return entry;
  }

  disposeObj(obj) {
    obj.traverse((n) => {
      if (n.geometry && n.geometry !== this.geoPool && n.geometry !== this.geoRing && n.geometry !== this.geoShadow && n.geometry !== this.geoFootRing) {
        n.geometry.dispose();
      }
      if (n.material) {
        const list = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of list) if (m && !m.userData.shared) m.dispose();
      }
    });
  }

  clearFx() {
    for (const e of this.fxList) {
      if (e.group.parent) e.group.parent.remove(e.group);
      this.disposeObj(e.group);
    }
    this.fxList.length = 0;
    this.floaters.length = 0;
    this.npcBubble = null;
    for (const s of this.splashes) {
      if (s.mesh.parent) s.mesh.parent.remove(s.mesh);
      s.mesh.material.dispose();
    }
    this.splashes.length = 0;
  }

  splash(x, y, scale = 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.geoRing, mat);
    mesh.rotation.x = -PI / 2;
    mesh.position.set(x, 0.06, y);
    mesh.layers.set(1);
    mesh.renderOrder = 3;
    (this.zone === 'store' ? this.shopLayer : this.streetLayer).add(mesh);
    this.splashes.push({ mesh, t: 0, life: 0.62, scale });
  }

  floater(x, y, text, color = '#ffe08a', zone) {
    this.floaters.push({ x, y, text, color, zone: zone || this.zone, t: 0, life: 1.55 });
  }

  spawnEmojiPop(icon, wx, wy, baseY = 0.4, drift = 0.9, dur = 1.25) {
    const grp = new THREE.Group();
    grp.position.set(wx, 0, wy);
    const mat = new THREE.SpriteMaterial({ map: this.emojiTex(icon), transparent: true, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.46, 0.46, 1);
    sp.position.set(0, baseY, 0);
    sp.renderOrder = 7;
    grp.add(sp);
    this.addFx({
      group: grp, life: dur,
      update: (e, k) => {
        sp.position.y = baseY + drift * (1 - (1 - k) * (1 - k));
        const sc = 0.5 + 0.34 * Math.min(1, k * 8);
        sp.scale.set(sc, sc, 1);
        mat.opacity = k < 0.72 ? 1 : Math.max(0, (1 - k) / 0.28);
      },
    });
  }

  spawnSpray(wx, wy, baseY = 0.3, dur = 4.2) {
    const N = 90;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const reset = (i) => {
      const a = Math.random() * TAU;
      const r = Math.random() * 0.1;
      pos[i * 3] = wx + Math.cos(a) * r;
      pos[i * 3 + 1] = baseY + Math.random() * 0.1;
      pos[i * 3 + 2] = wy + Math.sin(a) * r;
      vel[i * 3] = (Math.random() - 0.5) * 1.5 + Math.cos(a) * 0.55;
      vel[i * 3 + 1] = 2.2 + Math.random() * 1.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.5 + Math.sin(a) * 0.55;
    };
    for (let i = 0; i < N; i++) reset(i);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.softTex(), color: 0xcfe8ff, size: 0.2, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 7;
    const grp = new THREE.Group();
    grp.add(pts);
    this.addFx({
      group: grp, life: dur,
      update: (e, k, dt) => {
        const step = Math.min(0.04, dt);
        for (let i = 0; i < N; i++) {
          pos[i * 3] += vel[i * 3] * step;
          pos[i * 3 + 1] += vel[i * 3 + 1] * step;
          pos[i * 3 + 2] += vel[i * 3 + 2] * step;
          vel[i * 3 + 1] -= 6.2 * step;
          if (pos[i * 3 + 1] < 0.04) reset(i);
        }
        geo.attributes.position.needsUpdate = true;
        mat.opacity = k > 0.85 ? 0.9 * (1 - k) / 0.15 : 0.9;
      },
    });
  }

  spawnLeaves(wx, wy, dur = 1.9) {
    const grp = new THREE.Group();
    const bits = [];
    const tex = this.kit.tex(this.T.leaf);
    for (let i = 0; i < 11; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 7;
      const a = Math.random() * TAU, r = 0.3 + Math.random() * 0.95;
      sp.position.set(wx + Math.cos(a) * r, 2.2 + Math.random() * 0.95, wy + Math.sin(a) * r);
      const s = 0.18 + Math.random() * 0.12;
      sp.scale.set(s, s * 0.72, 1);
      grp.add(sp);
      bits.push({ sp, mat, vy: 0.45 + Math.random() * 0.5, sw: 0.5 + Math.random() * 0.8, ph: Math.random() * 6, rot: (Math.random() - 0.5) * 3.5 });
    }
    this.addFx({
      group: grp, life: dur,
      update: (e, k, dt, now) => {
        for (const b of bits) {
          b.sp.position.y -= b.vy * dt;
          b.sp.position.x += Math.sin(now / 300 + b.ph) * b.sw * dt * 0.7;
          b.mat.rotation += b.rot * dt;
          b.mat.opacity = k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1;
        }
      },
    });
  }

  spawnNotes(wx, wy, baseY = 1.15, count = 5) {
    const grp = new THREE.Group();
    const notes = [];
    for (let i = 0; i < count; i++) {
      const icon = i % 2 ? '🎵' : '🎶';
      const mat = new THREE.SpriteMaterial({ map: this.emojiTex(icon), transparent: true, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 7;
      sp.position.set(wx, baseY, wy - 0.2);
      sp.scale.set(0.3, 0.3, 1);
      sp.material.opacity = 0;
      grp.add(sp);
      notes.push({ sp, mat, delay: i * 0.13, dx: (Math.random() - 0.5) * 0.9, ph: Math.random() * 6 });
    }
    this.addFx({
      group: grp, life: 1.95,
      update: (e, k, dt, now) => {
        for (const n of notes) {
          const t = e.t - n.delay;
          if (t <= 0) { n.mat.opacity = 0; continue; }
          const kk = Math.min(1, t / 1.25);
          n.sp.position.y = baseY + kk * 1.3;
          n.sp.position.x = wx + n.dx * kk + Math.sin(now / 260 + n.ph) * 0.12;
          n.mat.opacity = kk < 0.72 ? 1 : Math.max(0, (1 - kk) / 0.28);
        }
      },
    });
  }

  triggerFx(fx) {
    if (!fx) return;
    const it = INTERACTABLES.find((x) => x.id === fx.o) || null;
    const zone = it ? it.zone : (fx.zone || this.zone);
    const base = fx.n || this.now;
    const px = it ? it.x : 0, py = it ? it.y : 0;
    const here = zone === this.zone;
    switch (fx.k) {
      case 'item': {
        const item = ITEMS[fx.item];
        if (here) {
          this.spawnEmojiPop(item ? item.icon : '✨', px, py, 0.35, 0.95, 1.25);
          this.floater(px, py, item ? item.name : '小物件', '#ffe08a', zone);
        }
        break;
      }
      case 'sit':
        break;
      case 'traffic':
        this.pedGreenUntil = base + 6500;
        break;
      case 'hydrant':
        if (here) {
          this.spawnSpray(px, py, 0.32, 4.2);
          this.floater(px, py, '哗——', '#bfe6ff', zone);
        }
        break;
      case 'scooter':
        this.shakes.set(fx.o, base + 520);
        if (here) this.floater(px, py, '嘀嘀！', '#ffe08a', zone);
        break;
      case 'tree':
        this.shakes.set(fx.o, base + 1500);
        if (here) {
          this.spawnLeaves(px, py, 1.9);
          this.floater(px, py, '沙沙…', '#a8e6c4', zone);
        }
        break;
      case 'bus':
        this.shakes.set(fx.o, base + 720);
        if (here) this.floater(px, py, '🚌 夜班 N24', '#bfe0ff', zone);
        break;
      case 'train': {
        this.shakes.set(fx.o, base + 900);
        if (here) this.floater(px, py, '🚆 Y01 夜班慢车', '#ffd9a0', zone);
        break;
      }
      case 'knock':
        if (here) this.floater(px, py, '咚咚…', '#ffd9a0', zone);
        break;
      case 'clerk':
        if (fx.text) this.npcBubble = { text: fx.text, until: base + 5600 };
        break;
      case 'jukebox':
        if (here) this.spawnNotes(px, py, 1.1, 5);
        break;
      case 'flavor':
        if (here) {
          const ic = {
            read: '📖', umbrella: '☂', cat: '🐱', diner: '🍜', intercom: '🏢', netcafe: '🎮',
            flower: '💐', pond: '🦆', subway: '🚇', postbox: '📮', notice: '📋',
            cinema: '🎬', laundry: '🧺', records: '💿', ferry: '⛴', pier: '⚓', lantern: '🏮', telescope: '🔭',
            townhall: '🏛', library: '📖', clinic: '🩹', school: '🏫', busstation: '🚌', nightmarket: '🌭',
            gas: '⛽', bakery: '🥖', barber: '💈', oldwarehouse: '🧱', inn: '🏨', firestation: '🚒',
          };
          this.floater(px, py, (it && ic[it.kind]) || '✨', '#ffe8b8', zone);
        }
        break;
      default:
        break;
    }
  }

  applyShakes(now) {
    const refs = this.propRefs;
    if (!refs) return;
    for (const key of Object.keys(refs)) {
      const obj = refs[key];
      const until = this.shakes.get(key);
      if (until && now < until) {
        const amp = Math.min(1, ((until - now) / 1000) * 2.4);
        const t = now / 26;
        if (key === 'scooter') {
          obj.position.y = Math.abs(Math.sin(t)) * 0.035 * amp;
          obj.rotation.z = Math.sin(t * 1.3) * 0.03 * amp;
        } else if (key.startsWith('tree')) {
          obj.rotation.z = Math.sin(t) * 0.05 * amp;
          obj.rotation.x = Math.cos(t * 0.8) * 0.022 * amp;
        } else if (key === 'busstop') {
          obj.rotation.x = Math.sin(t * 1.2) * 0.07 * amp;
        } else {
          obj.rotation.z = Math.sin(t) * 0.04 * amp;
        }
      } else if (obj.rotation.z || obj.rotation.x || obj.position.y) {
        obj.rotation.z = damp(obj.rotation.z, 0, 14, 0.016);
        obj.rotation.x = damp(obj.rotation.x, 0, 14, 0.016);
        obj.position.y = damp(obj.position.y, 0, 14, 0.016);
      }
    }
  }

  updateFx(dt, now) {
    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const e = this.fxList[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.life);
      e.update(e, k, dt, now);
      if (e.t >= e.life) {
        if (e.group.parent) e.group.parent.remove(e.group);
        this.disposeObj(e.group);
        this.fxList.splice(i, 1);
      }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t >= f.life) this.floaters.splice(i, 1);
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) {
        if (s.mesh.parent) s.mesh.parent.remove(s.mesh);
        s.mesh.material.dispose();
        this.splashes.splice(i, 1);
        continue;
      }
      const sc = (0.45 + k * 2.6) * s.scale;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.opacity = 0.62 * (1 - k) * (1 - k);
    }
    for (const [key, until] of this.shakes) {
      if (now >= until) this.shakes.delete(key);
    }
    this.applyShakes(now);
    if (this.npcBubble && now >= this.npcBubble.until) this.npcBubble = null;
  }

  // --------------------------- 高亮环 / 主循环 ---------------------------

  updateHighlight(state) {
    const h = state.highlight || null;
    for (const zone of Object.keys(this.hl)) {
      const ring = this.hl[zone];
      if (!ring) continue;
      if (zone !== this.zone) { ring.visible = false; continue; }
      if (!h || (h.zone || 'street') !== this.zone) { ring.visible = false; continue; }
      ring.visible = true;
      ring.position.set(h.x, 0.08, h.y);
      const s = (h.r || 1) / 0.55;
      ring.scale.set(s, s, 1);
      ring.material.opacity = 0.62 + 0.28 * Math.sin(this.now / 230);
    }
  }

  /** 屏幕点是否落在便利店自动门上（用于鼠标点击进店 / 点击门离开） */
  hitDoor(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this._ray.setFromCamera(ndc, this.camera);
    return this._doorBoxes.some((b) => this._ray.ray.intersectsBox(b) !== null);
  }

  /** 自动门：有人靠近（或正在进出店）就向两侧滑开 */
  updateDoor(dt, me) {
    const d = this.storeDoor;
    if (!d) return;
    let want = 0;
    if (me) {
      const near = Math.hypot(me.x - STORE_CX, me.y - 9.8) < 2.1;
      if (near || (this.zone === 'store' && Math.hypot(me.x - STORE_CX, me.y - 8.6) < 1.8)) want = 1;
    }
    this.doorOpen = damp(this.doorOpen, want, 8.5, dt);
    const o = this.doorOpen;
    d.left.position.x = d.baseL - o * 0.78;
    d.right.position.x = d.baseR + o * 0.78;
    d.open = o;
  }

  frame(state) {
    const perf = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (perf - (this._lastPerf || perf - 16)) / 1000));
    this._lastPerf = perf;
    this.time += dt;
    this.now = state && state.serverNow ? state.serverNow() : Date.now();
    const me = state ? state.me : null;
    const wantZone = zoneOf(me && me.zone);
    if (wantZone !== this.zone) this.setZone(wantZone);
    // 所有房间常驻显示（嵌在街区里，街上就能看到屋里的灯）；雨也统一常显，和便利店一致
    for (const [id, rec] of this.interiorRooms) rec.group.visible = true;

    this.updateCamera(dt, me);
    this.updateWeather(dt);
    const bolt = lightningAt(this.now);
    this.lightning = bolt;
    if (bolt.hit && bolt.slot !== this._lastThunderSlot) {
      this._lastThunderSlot = bolt.slot;
      if (this.onThunder) this.onThunder(bolt);
    }
    this.updateDynamics(dt, state || {}, this.now);
    this.updateBuses(this.now);
    this.updateTrain(this.now);
    this.updateTrain2(this.now);
    this.updateTelemetry(this.now);
    this.updateTownEvent(dt);
    this.updateFx(dt, this.now);
    this.updateHighlight(state || {});
    this.updateDoor(dt, me);
    for (const sp of this.pathDots) {
      const show = Boolean(sp.userData.on) && this.zone === this.pathZone;
      sp.visible = show;
      if (show) sp.material.opacity = 0.4 + 0.24 * Math.sin(this.time * 5 + sp.position.x * 1.7);
    }

    // 进店剖视：隐藏屋顶 / 招牌 / 遮阳棚等外立面，并按相机方位隐藏挡在镜头前的墙
    const tw = this.camTween;
    const cut = this.zone === 'store' && (!tw || tw.raw > 0.42);
    if (this.storeFacade) this.storeFacade.visible = !cut;
    for (const w of this.shopWalls) {
      if (!cut) { w.group.visible = true; continue; }
      const dot = (this.camPos.x - w.cx) * w.nx + (this.camPos.z - w.cz) * w.nz;
      w.group.visible = dot > 0.05;
    }
    // 其余房间与便利店同一套剖视：进屋隐藏本栋外立面（屋顶 / 招牌 / 橱窗），并按相机方位切开挡视线的墙
    for (const id of Object.keys(this.roomWalls || {})) {
      const inside = this.zone === id && (!tw || tw.raw > 0.42);
      const fac = this.facades && this.facades[id];
      if (fac) fac.visible = !inside;
      for (const w of this.roomWalls[id]) {
        if (!inside) { w.group.visible = true; continue; }
        const dot = (this.camPos.x - w.cx) * w.nx + (this.camPos.z - w.cz) * w.nz;
        w.group.visible = dot > 0.05;
      }
      const lights = this.roomLights && this.roomLights[id];
      if (lights) for (const l of lights) l.visible = inside;
    }

    // 始终渲染同一个场景：街区 + 嵌在其中的便利店
    this.post.render(this.street, this.camera);
    this.drawOverlay(state || {}, this.now);
  }

  // --------------------------- 2D 覆盖层 ---------------------------

  roundRect(ctx, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  wrapLines(ctx, text, maxW, maxLines = 4) {
    const lines = [];
    let cur = '';
    for (const ch of String(text)) {
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      const test = cur + ch;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) return lines;
      } else cur = test;
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  drawTag(ctx, x, y, text, color, isSelf) {
    const font = `700 ${isSelf ? 13 : 12}px ${FONT_UI}`;
    ctx.save();
    ctx.font = font;
    const w = ctx.measureText(text).width + (isSelf ? 22 : 18);
    const h = isSelf ? 24 : 21;
    const bx = x - w / 2, by = y - h;
    ctx.fillStyle = isSelf ? 'rgba(36,27,7,.86)' : 'rgba(10,16,34,.74)';
    this.roundRect(ctx, bx, by, w, h, 10);
    ctx.fill();
    if (isSelf) {
      ctx.strokeStyle = 'rgba(255,214,110,.85)';
      ctx.lineWidth = 1.4;
      this.roundRect(ctx, bx, by, w, h, 10);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + h / 2 + 0.5);
    ctx.restore();
    return by;
  }

  drawBubble(ctx, x, topY, text, now, until) {
    ctx.save();
    ctx.font = `600 13px ${FONT_UI}`;
    const lines = this.wrapLines(ctx, text, 196, 4);
    let w = 0;
    for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
    w += 24;
    const lh = 18;
    const h = lines.length * lh + 14;
    const bx = clamp(x - w / 2, 8, Math.max(8, this.vw - w - 8));
    const by = Math.max(8, topY - h - 6);
    const rem = until - now;
    ctx.globalAlpha = rem < 450 ? Math.max(0, rem / 450) : 1;
    ctx.fillStyle = 'rgba(252,248,238,.96)';
    this.roundRect(ctx, bx, by, w, h, 12);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(clamp(x, bx + 10, bx + w - 22), by + h - 1);
    ctx.lineTo(clamp(x, bx + 16, bx + w - 28) + 7, by + h + 8);
    ctx.lineTo(clamp(x, bx + 22, bx + w - 34) + 14, by + h - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#23304a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, bx + 12, by + 8 + i * lh));
    ctx.restore();
  }

  drawOverlay(state, now) {
    const ctx = this.octx;
    if (!ctx) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);
    const zone = this.zone;
    const players = state.players || [];

    // 店员（店内）
    if (zone === 'store') {
      const [nx, ny] = this.project(this.npc.x, 1.98, this.npc.y);
      const tagTop = this.drawTag(ctx, nx, ny, '小满 · 店员', '#ffe4b8', false);
      if (this.npcBubble) this.drawBubble(ctx, nx, tagTop, this.npcBubble.text, now, this.npcBubble.until);
    }

    // 玩家名牌与聊天气泡（两人都撑伞并挨在一起时显示「共伞」）
    const zonePlayers = players.filter((p) => (p.zone || 'street') === zone);
    for (const p of zonePlayers) {
      const [sx, sy] = this.project(p.x, p.ride ? 2.5 : p.sit ? 1.72 : 2.08, p.y);
      if (sx < -90 || sx > this.vw + 90 || sy < -30 || sy > this.vh + 60) continue;
      const pal = COLORS[p.color] || COLORS.mustard;
      let label = p.isSelf ? `${p.name} · 你` : p.name;
      if (p.umbrella && !p.ride) {
        const shared = zonePlayers.some((q) => q !== p && q.umbrella && !q.ride && Math.hypot(q.x - p.x, q.y - p.y) < 1.3);
        if (shared) label += ' ☂共伞';
      }
      const tagTop = this.drawTag(ctx, sx, sy, label, pal.tag, Boolean(p.isSelf));
      if (p.bubble && p.bubble.until > now) this.drawBubble(ctx, sx, tagTop, p.bubble.text, now, p.bubble.until);
    }

    // 飘字
    for (const f of this.floaters) {
      if (f.zone !== zone) continue;
      const k = f.t / f.life;
      const [fx, fy] = this.project(f.x, 1.5 + k * 0.9, f.y);
      ctx.save();
      ctx.globalAlpha = k < 0.72 ? 1 : Math.max(0, (1 - k) / 0.28);
      ctx.font = `700 15px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(6,10,24,.8)';
      ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fx, fy);
      ctx.restore();
    }

    // 闪电：整屏一瞬冷白；街区跳闸：灯光闪几下后短暂变暗
    const flash = this.lightning ? this.lightning.flash : 0;
    if (flash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(196,220,255,${(flash * 0.38).toFixed(3)})`;
      ctx.fillRect(0, 0, this.vw, this.vh);
      ctx.restore();
    }
    if (this.event && this.event.kind === 'blackout') {
      const flick = 0.5 + 0.5 * Math.sin(now / 85) * Math.sin(now / 57 + 1.3);
      const kill = this.event.leftMs < 700 ? Math.max(0, this.event.leftMs / 700) : 1;
      ctx.save();
      ctx.fillStyle = `rgba(5,8,20,${((0.34 + 0.12 * flick) * kill).toFixed(3)})`;
      ctx.fillRect(0, 0, this.vw, this.vh);
      ctx.restore();
    }
  }
}
