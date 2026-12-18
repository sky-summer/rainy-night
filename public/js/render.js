// 雨夜便利店 · Three.js 3D 渲染器
// 正交环绕相机（鼠标 / 触摸拖拽 360° 旋转 + 俯仰 + 缩放），街区与便利店室内双场景。
// 场景物体使用无光照的 MeshBasicMaterial（纯色 / 程序化 Canvas 贴图），角色与雨仍是手绘风格。

import * as THREE from '/vendor/three.module.js';
import {
  COLORS, FACING, STORE_INTERIOR, STORE_DOOR, INTERACTABLES, ITEMS,
  TRAFFIC_CYCLE, TRAFFIC_GREEN, TRAFFIC_YELLOW,
} from '/shared/world.js';
import * as Art from './art.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
// NPC / 宠物 id 为字符串，直接参与算术会得到 NaN 使头部绘制失效（无头），统一转成稳定数值种子。
function idSeed(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  let h = 17;
  const s = String(v == null ? '' : v);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h % 9973) + 1;
}

const CAM_DIST = 46;
const CHAR_W = 120, CHAR_H = 140, CHAR_FOOT_Y = 130;
const CHAR_SCALE = 0.0265; // 每个逻辑像素对应的世界单位
const STREET_FOCUS = { x: 11.7, y: 0.95, z: 10.6 };
const FONT_UI = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", system-ui, sans-serif';

const _v = new THREE.Vector3();
const rr = Art.roundRect;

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

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x070c1b, 1);
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this._texCache = new WeakMap();
    this._emojiTex = new Map();

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 240);

    // 相机状态
    this.yaw = Math.PI / 4; this.yawT = Math.PI / 4;
    this.pitch = 0.58; this.pitchT = 0.58;
    this.zoom = 1; this.zoomT = 1;
    this.zone = 'street';
    this.focus = new THREE.Vector3(STREET_FOCUS.x, STREET_FOCUS.y, STREET_FOCUS.z);
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3();
    this.vw = 1; this.vh = 1; this.ppu = 40; this.ppuBase = 40; this.dpr = 1;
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
    this.npc = { x: 7.82, y: 3.95 };
    this.npcBubble = null;
    this.propRefs = {};

    // 共享几何 / 材质
    this.geoShadow = new THREE.CircleGeometry(0.42, 24);
    this.matShadow = this.flat(0x02050e, { opacity: 0.42, transparent: true, fog: false, depthWrite: false });
    this.geoFootRing = new THREE.RingGeometry(0.33, 0.38, 40);
    this.matFootRing = this.flat(0xffd66e, { additive: true, opacity: 0.55, transparent: true, fog: false, depthWrite: false });
    this.geoPool = new THREE.PlaneGeometry(2.6, 2.0);
    this.geoRing = new THREE.RingGeometry(0.18, 0.24, 28);

    this.initTextures();
    this.buildStreet();
    this.buildShop();
    this.initHighlight();
    this.initWeather();
    this.resize();

    window.addEventListener('resize', () => this.resize());
  }

  // --------------------------- 基础工具 ---------------------------

  tex(canvas) {
    let t = this._texCache.get(canvas);
    if (t) return t;
    t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    this._texCache.set(canvas, t);
    return t;
  }

  softTex() {
    if (!this._softTex) this._softTex = this.tex(this.T.soft);
    return this._softTex;
  }

  emojiTex(ch) {
    let t = this._emojiTex.get(ch);
    if (!t) {
      t = this.tex(Art.makeEmojiTex(ch, 96, 62));
      this._emojiTex.set(ch, t);
    }
    return t;
  }

  matCanvas(canvas, opts = {}) {
    const transparent = Boolean(opts.transparent);
    return new THREE.MeshBasicMaterial({
      map: this.tex(canvas),
      transparent,
      opacity: opts.opacity == null ? 1 : opts.opacity,
      alphaTest: opts.alphaTest || 0,
      side: opts.side == null ? THREE.FrontSide : opts.side,
      depthWrite: opts.depthWrite == null ? !transparent && !opts.additive : opts.depthWrite,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: opts.fog !== false,
    });
  }

  flat(color, opts = {}) {
    const transparent = Boolean(opts.transparent) || (opts.opacity != null && opts.opacity < 1) || Boolean(opts.additive);
    const m = new THREE.MeshBasicMaterial({
      color,
      transparent,
      opacity: opts.opacity == null ? 1 : opts.opacity,
      side: opts.side == null ? THREE.FrontSide : opts.side,
      depthWrite: opts.depthWrite == null ? !transparent : opts.depthWrite,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: opts.fog !== false,
    });
    return m;
  }

  addMesh(parent, geo, material, x, y, z, opts = {}) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rz) m.rotation.z = opts.rz;
    if (opts.renderOrder != null) m.renderOrder = opts.renderOrder;
    parent.add(m);
    return m;
  }

  plane(parent, w, h, material, x, y, z, opts = {}) {
    return this.addMesh(parent, new THREE.PlaneGeometry(w, h), material, x, y, z, opts);
  }

  // 轴对齐盒：x0..x1（宽）, y0..y1（高度）, z0..z1（深，世界 y）
  box(parent, x0, x1, y0, y1, z0, z1, material, opts = {}) {
    return this.addMesh(
      parent,
      new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)),
      material,
      (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
      opts,
    );
  }

  // 六面材质盒
  boxMats(parent, x0, x1, y0, y1, z0, z1, m) {
    const base = m.all;
    const mats = [
      m.px || m.side || base, m.nx || m.side || base,
      m.py || m.top || base, m.ny || m.bottom || base,
      m.pz || m.front || base, m.nz || m.back || base,
    ];
    return this.addMesh(
      parent,
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0),
      mats,
      (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
    );
  }

  // 竖直墙面：face 'S' 朝 +z / 'N' 朝 -z（u=x 中心, v=z）；'E' 朝 +x / 'W' 朝 -x（u=z 中心, v=x）
  wall(parent, w, h, canvas, face, u, cy, v, opts = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.matCanvas(canvas, opts));
    if (face === 'S') m.position.set(u, cy, v);
    else if (face === 'N') { m.position.set(u, cy, v); m.rotation.y = Math.PI; }
    else if (face === 'E') { m.position.set(v, cy, u); m.rotation.y = Math.PI / 2; }
    else { m.position.set(v, cy, u); m.rotation.y = -Math.PI / 2; }
    parent.add(m);
    return m;
  }

  glowPlane(parent, x, y, z, sx, sz, color, opacity) {
    const mat = this.matCanvas(this.T.soft, { additive: true, transparent: true, opacity, fog: false, depthWrite: false });
    mat.color.setHex(color);
    return this.addMesh(parent, new THREE.PlaneGeometry(sx, sz), mat, x, y, z, { rx: -Math.PI / 2, renderOrder: 2 });
  }

  glowSprite(parent, x, y, z, sx, sy, color, opacity) {
    const mat = new THREE.SpriteMaterial({
      map: this.softTex(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    s.scale.set(sx, sy, 1);
    s.renderOrder = 4;
    parent.add(s);
    return s;
  }

  // --------------------------- 贴图 ---------------------------

  initTextures() {
    const A = Art;
    this.T = {
      soft: A.makeSoftGlow(128),
      orb: A.makeOrbSprite(),
      leaf: A.makeLeafTex(),
      ground: A.makeStreetGround(),
      storeFront: A.makeStoreFront(),
      storeSide: A.makeStoreSide(),
      sideFront: A.makeSideFront(),
      sideSide: A.makeSideSide(),
      backStore: A.makeBackWall(7.0, 3.0, {
        seed: 3, pipes: [70, 362], ventX: 214, vent: true,
        window: { x: 316, y: 44, w: 54, h: 44 }, plate: 150,
      }),
      backSide: A.makeBackWall(5.45, 3.55, {
        seed: 11, pipes: [110, 300], ventX: 176, door: 318, plate: 40,
        window: { x: 40, y: 54, w: 50, h: 44 },
      }),
      storeRoof: A.makeRoofTex(7.0, 5.2, { seed: 5, hatchX: 96, hatchY: 70, warm: 'rgba(255,190,110,.3)' }),
      sideRoof: A.makeRoofTex(5.45, 4.9, { seed: 9, hatchX: 230, hatchY: 150, warm: 'rgba(120,170,255,.16)' }),
      awning: A.makeAwning(),
      awningValance: A.makeAwningValance(),
      vmRed: A.makeVending('red'),
      vmBlue: A.makeVending('blue'),
      crate: A.makeCrateTex(),
      stripe: A.makePoleStripe(),
      bus: A.makeBusSign(),
      scooterBox: A.makeScooterBox(),
      fence: canvasOf(512, 64, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#233152';
        g.fillRect(0, 6, w, 5);
        g.fillRect(0, 48, w, 4);
        for (let x = 6; x < w; x += 16) {
          g.fillStyle = '#1e2b49'; g.fillRect(x, 6, 4, 54);
          g.fillStyle = 'rgba(150,185,245,.32)'; g.fillRect(x, 6, 1.4, 54);
          g.fillStyle = '#2c3c60'; g.beginPath(); g.moveTo(x - 1, 7); g.lineTo(x + 2, 0); g.lineTo(x + 5, 7); g.closePath(); g.fill();
        }
      }),
      roofSign: canvasOf(384, 96, (g, w, h) => {
        g.fillStyle = '#10203f'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#3f7fc4'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
        g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `800 40px ${FONT_UI}`;
        g.fillText('雨夜便利店', w / 2, h * 0.42);
        g.fillStyle = '#8fd6ff';
        g.font = '700 17px "Segoe UI", sans-serif';
        g.fillText('RAINY NIGHT · OPEN 24H', w / 2, h * 0.78);
      }),
      matTex: canvasOf(256, 96, (g, w, h) => {
        g.fillStyle = '#7c2f2a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(255,226,180,.8)'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
        g.fillStyle = 'rgba(255,236,214,.96)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `800 34px ${FONT_UI}`;
        g.fillText('欢 迎 光 临', w / 2, h / 2 + 2);
      }),
      // 室内
      shopFloor: A.makeShopFloor(),
      shopWallBack: A.makeShopWall(12, 3.2, {
        seed: 4,
        posters: [
          { x: 5.55, z: 1.72, w: 1.25, h: 1.1, title: '关东煮', subtitle: 'ODEN · 热腾腾', bg: '#fff3da', fg: '#b0471f', sub: '#b06a34' },
          { x: 7.95, z: 1.86, w: 1.05, h: 0.98, title: '雨夜电台', subtitle: 'FM 24.0', bg: '#e7f4ff', fg: '#2b5f92', sub: '#4f7ea8' },
        ],
        shelf: { x0: 0.35, x1: 4.6 },
      }),
      shopWallLeft: A.makeShopWall(8, 3.2, {
        seed: 6, clock: 5.6,
        posters: [{ x: 2.3, z: 1.62, w: 1.35, h: 1.12, title: '深夜食堂', subtitle: 'MIDNIGHT DINER', bg: '#fff1d6', fg: '#8a4b1c', sub: '#b06a34' }],
      }),
      shopWallRight: A.makeShopWall(8, 3.2, {
        seed: 8,
        posters: [{ x: 3.2, z: 1.72, w: 1.25, h: 1.05, title: '雨夜特调', subtitle: 'HOT COFFEE', bg: '#f3e8ff', fg: '#5b3a99', sub: '#7a5cb8' }],
        shelf: { x0: 0.4, x1: 2.2 },
      }),
      shopFrontL: A.makeShopFrontPiece(5.05, { seed: 3, mullion: true }),
      shopFrontR: A.makeShopFrontPiece(5.05, { seed: 9, mullion: true }),
      doorHeader: A.makeDoorHeader(),
      fridge: A.makeFridgeRow(),
      hotcase: A.makeHotCase(),
      coffee: A.makeCoffeeCorner(),
      freezer: A.makeFreezer(),
      gondolaSnack: A.makeGondola('snack'),
      gondolaNoodle: A.makeGondola('noodle'),
      counter: A.makeCounterFront(),
      magrack: A.makeMagRack(),
      jukebox: A.makeJukebox(),
      gacha: A.makeGacha(),
    };
  }

  // --------------------------- 街区场景 ---------------------------

  buildStreet() {
    const S = this.street = new THREE.Scene();
    S.background = new THREE.Color(0x070c1b);
    S.fog = new THREE.Fog(0x0b1330, 36, 78);

    // 地面与底座
    this.plane(S, 24, 22, this.matCanvas(this.T.ground), 12, 0, 11, { rx: -Math.PI / 2 });
    this.box(S, 0, 24, -1.42, -0.02, 0, 22, this.flat(0x0b1224));
    this.plane(S, 180, 180, this.flat(0x04070f), 12, -1.45, 11, { rx: -Math.PI / 2 });
    // 底座侧沿的微光边
    this.box(S, 0, 24, -0.08, 0, 22, 22.06, this.flat(0x30466e));
    this.box(S, -0.06, 0, -0.08, 0, 0, 22, this.flat(0x2a3d62));

    this.buildBuildings(S);
    this.buildStreetProps(S);
    this.buildStreetGlows(S);

    // 南侧铁艺围栏
    this.plane(S, 22.4, 0.96, this.matCanvas(this.T.fence, { transparent: true, alphaTest: 0.22 }), 12, 0.48, 21.25, { renderOrder: 2 });

    // 动态层
    this.streetLayer = new THREE.Group(); S.add(this.streetLayer);
    this.streetFx = new THREE.Group(); S.add(this.streetFx);
  }

  // 互动高亮环（街道 / 店内各一个）
  initHighlight() {
    this.hl = {};
    for (const zone of ['street', 'store']) {
      const parent = zone === 'street' ? this.street : this.shopLayer;
      const ring = this.addMesh(parent, new THREE.RingGeometry(0.47, 0.57, 56),
        this.flat(0xffd166, { additive: true, opacity: 0.8, fog: false, depthWrite: false }),
        0, 0.05, 0, { rx: -Math.PI / 2, renderOrder: 3 });
      ring.visible = false;
      this.hl[zone] = ring;
    }
  }

  buildBuildings(S) {
    const T = this.T;

    // ---------- 便利店 ----------
    // x: 8.5..15.5, z: 4.2..9.4, 高 3.0
    this.wall(S, 7.0, 3.0, T.storeFront, 'S', 12.0, 1.5, 9.4);
    this.wall(S, 5.2, 3.0, T.storeSide, 'E', 6.8, 1.5, 15.5);
    this.wall(S, 5.2, 3.0, T.storeSide, 'W', 6.8, 1.5, 8.5);
    this.wall(S, 7.0, 3.0, T.backStore, 'N', 12.0, 1.5, 4.2);
    this.plane(S, 7.0, 5.2, this.matCanvas(T.storeRoof), 12.0, 3.0, 6.8, { rx: -Math.PI / 2 });
    // 女儿墙压顶
    const rim = this.flat(0x3c4c72);
    this.box(S, 8.42, 15.58, 3.0, 3.1, 9.4, 9.5, rim);
    this.box(S, 8.42, 15.58, 3.0, 3.1, 4.1, 4.2, rim);
    this.box(S, 8.4, 8.5, 3.0, 3.1, 4.1, 9.5, rim);
    this.box(S, 15.5, 15.6, 3.0, 3.1, 4.1, 9.5, rim);
    // 屋顶设备：空调外机 / 排气管
    const acBody = this.flat(0x3a4a6a), acTop = this.flat(0x50648c), acDark = this.flat(0x1c2740);
    for (const [ax, az] of [[9.7, 5.5], [14.3, 5.45]]) {
      this.box(S, ax - 0.55, ax + 0.55, 3.0, 3.52, az - 0.4, az + 0.4, acBody);
      this.box(S, ax - 0.6, ax + 0.6, 3.52, 3.6, az - 0.45, az + 0.45, acTop);
      this.addMesh(S, new THREE.CylinderGeometry(0.26, 0.26, 0.05, 16), acDark, ax, 3.62, az);
    }
    this.addMesh(S, new THREE.CylinderGeometry(0.11, 0.11, 0.7, 10), this.flat(0x44557a), 13.25, 3.35, 5.3);
    this.addMesh(S, new THREE.CylinderGeometry(0.18, 0.14, 0.1, 10), this.flat(0x44557a), 13.25, 3.72, 5.3);
    // 屋顶灯牌
    const sign = this.plane(S, 2.6, 0.66, this.matCanvas(T.roofSign), 12.0, 3.66, 9.05);
    this.box(S, 10.9, 11.02, 3.1, 3.4, 9.03, 9.1, acDark);
    this.box(S, 12.98, 13.1, 3.1, 3.4, 9.03, 9.1, acDark);
    this.glowSprite(S, 12.0, 3.66, 9.15, 3.6, 1.6, 0x8fc8ff, 0.22);

    // 雨棚（斜面 + 垂边）
    {
      const x0 = 8.9, x1 = 15.1, zt = 9.42, zb = 10.22, yt = 2.78, yb = 2.36;
      const pos = new Float32Array([
        x0, yt, zt, x1, yt, zt, x1, yb, zb,
        x0, yt, zt, x1, yb, zb, x0, yb, zb,
      ]);
      const uv = new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const awMat = this.matCanvas(T.awning, { side: THREE.DoubleSide });
      S.add(new THREE.Mesh(geo, awMat));
      // 垂边
      const val = this.plane(S, 6.2, 0.28, this.matCanvas(T.awningValance, { transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }), (x0 + x1) / 2, yb - 0.13, zb + 0.01);
      val.renderOrder = 2;
      // 雨棚下暖光
      this.glowPlane(S, 12.0, 0.05, 10.35, 9.2, 3.2, 0xffc77a, 0.36);
    }
    // 门口地垫
    this.plane(S, 1.85, 0.72, this.matCanvas(T.matTex), STORE_DOOR.outside.x, 0.03, 9.8, { rx: -Math.PI / 2, renderOrder: 2 });

    // ---------- 深夜酒馆（侧楼） ----------
    // x: 15.85..21.3, z: 4.9..9.8, 高 3.55
    this.wall(S, 5.45, 3.55, T.sideFront, 'S', 18.575, 1.775, 9.8);
    this.wall(S, 4.9, 3.55, T.sideSide, 'E', 7.35, 1.775, 21.3);
    this.wall(S, 4.9, 3.55, T.sideSide, 'W', 7.35, 1.775, 15.85);
    this.wall(S, 5.45, 3.55, T.backSide, 'N', 18.575, 1.775, 4.9);
    this.plane(S, 5.45, 4.9, this.matCanvas(T.sideRoof), 18.575, 3.55, 7.35, { rx: -Math.PI / 2 });
    const rim2 = this.flat(0x3e4d70);
    this.box(S, 15.8, 21.36, 3.55, 3.66, 9.8, 9.9, rim2);
    this.box(S, 15.8, 21.36, 3.55, 3.66, 4.8, 4.9, rim2);
    this.box(S, 15.78, 15.88, 3.55, 3.66, 4.8, 9.9, rim2);
    this.box(S, 21.28, 21.38, 3.55, 3.66, 4.8, 9.9, rim2);
    // 屋顶水塔
    {
      const tx = 17.55, tz = 6.15;
      for (const [lx, lz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
        this.box(S, tx + lx - 0.04, tx + lx + 0.04, 3.55, 4.18, tz + lz - 0.04, tz + lz + 0.04, acDark);
      }
      this.addMesh(S, new THREE.CylinderGeometry(0.62, 0.62, 0.86, 18), this.flat(0x46587c), tx, 4.6, tz);
      this.addMesh(S, new THREE.CylinderGeometry(0.66, 0.66, 0.08, 18), this.flat(0x2c3a58), tx, 5.07, tz);
      this.addMesh(S, new THREE.CylinderGeometry(0.05, 0.6, 0.24, 18), this.flat(0x526690), tx, 5.22, tz);
    }
    // 屋顶天线
    {
      this.addMesh(S, new THREE.CylinderGeometry(0.025, 0.035, 1.5, 8), acDark, 20.35, 4.3, 6.15);
      for (const [ly, lw] of [[4.75, 0.62], [4.98, 0.46], [5.16, 0.3]]) {
        this.box(S, 20.35 - lw / 2, 20.35 + lw / 2, ly, ly + 0.035, 6.13, 6.17, acDark);
      }
    }
    // 屋顶空调
    this.box(S, 19.5, 20.5, 3.55, 4.0, 8.1, 8.8, acBody);
    this.box(S, 19.46, 20.54, 4.0, 4.07, 8.06, 8.84, acTop);

    // 酒馆门口的小灯笼
    this.box(S, 18.45, 18.65, 2.72, 2.8, 9.74, 9.9, acDark);
    this.addMesh(S, new THREE.SphereGeometry(0.15, 14, 10), this.flat(0xffb45e, { fog: false }), 18.55, 2.52, 9.92);
    this.addMesh(S, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), acDark, 18.55, 2.69, 9.92);
    this.addMesh(S, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), acDark, 18.55, 2.35, 9.92);
    this.glowSprite(S, 18.55, 2.52, 10.02, 2.4, 2.2, 0xff9a4a, 0.62);
    this.glowPlane(S, 18.55, 0.05, 10.15, 3.0, 1.9, 0xff9648, 0.34);
    // 酒馆屋顶小招牌
    this.glowSprite(S, 18.575, 3.25, 9.86, 3.0, 1.2, 0xff7a5a, 0.14);
  }

  buildStreetProps(S) {
    const T = this.T;
    const flat = (c, o) => this.flat(c, o);

    // ---------- 售货机 ----------
    const mkVending = (x0, x1, z0, z1, frontTex, bodyColor) => {
      const h = 1.8;
      const g = new THREE.Group();
      this.boxMats(g, x0, x1, 0, h, z0, z1, {
        all: flat(0x26344f), top: flat(0x36486c), side: flat(0x2b3a58), back: flat(0x1c2740),
        pz: this.matCanvas(frontTex),
      });
      this.box(g, x0 - 0.03, x1 + 0.03, h, h + 0.07, z0 - 0.03, z1 + 0.03, flat(bodyColor));
      S.add(g);
    };
    mkVending(16.55, 17.41, 9.86, 10.46, T.vmRed, 0x8e222c);
    mkVending(17.55, 18.41, 9.86, 10.46, T.vmBlue, 0x2a5fa8);

    // ---------- 电线杆与电线 ----------
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1b2542, transparent: true, opacity: 0.9 });
    const mkWire = (a, b, sag) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector3(
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag,
          a[2] + (b[2] - a[2]) * t,
        ));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat);
      S.add(line);
      return line;
    };
    const mkPole = (x, z, h, { lamp = null, trans = false } = {}) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const armMat = flat(0x33425f);
      this.addMesh(g, new THREE.CylinderGeometry(0.075, 0.115, h, 12), flat(0x2c3854), 0, h / 2, 0);
      this.addMesh(g, new THREE.BoxGeometry(1.15, 0.07, 0.08), armMat, 0, h - 0.35, 0);
      this.addMesh(g, new THREE.BoxGeometry(0.8, 0.06, 0.07), armMat, 0, h - 0.95, 0);
      for (const ix of [-0.48, -0.16, 0.16, 0.48]) {
        this.addMesh(g, new THREE.CylinderGeometry(0.035, 0.045, 0.1, 8), flat(0xcfd9ea), ix, h - 0.26, 0);
      }
      if (trans) {
        this.addMesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.5, 14), flat(0x3d4c6c), 0.3, h - 1.5, 0);
        this.addMesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), flat(0x2a3854), 0.3, h - 1.22, 0);
      }
      S.add(g);
      if (lamp) {
        const dx = lamp.x - x, dz = lamp.z - z;
        const len = Math.hypot(dx, dz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), armMat);
        arm.position.set(x + dx / 2, lamp.y + 0.18, z + dz / 2);
        arm.rotation.y = -Math.atan2(dz, dx);
        S.add(arm);
        this.addMesh(S, new THREE.BoxGeometry(0.52, 0.12, 0.24), flat(0x2b3550), lamp.x, lamp.y + 0.12, lamp.z);
        this.addMesh(S, new THREE.BoxGeometry(0.4, 0.04, 0.16), this.flat(0xffe9b8, { fog: false }), lamp.x, lamp.y + 0.04, lamp.z);
        this.glowSprite(S, lamp.x, lamp.y - 0.02, lamp.z, 1.8, 1.8, 0xffe0a0, 0.85);
        this.glowSprite(S, lamp.x, lamp.y - 0.12, lamp.z, 4.8, 4.2, 0xffc56e, 0.3);
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.45, lamp.y, 24, 1, true),
          this.flat(0xffd58a, { additive: true, opacity: 0.022, side: THREE.DoubleSide, fog: false, depthWrite: false }),
        );
        cone.position.set(lamp.x, lamp.y / 2, lamp.z);
        cone.renderOrder = 4;
        S.add(cone);
        this.glowPlane(S, lamp.x, 0.042, lamp.z, 6.4, 5.4, 0xffc56e, 0.28);
      }
    };
    mkPole(7.1, 10.13, 5.45, { trans: true, lamp: { x: 7.1, y: 4.0, z: 11.8 } });
    mkPole(22.12, 10.9, 5.2, { lamp: { x: 21.3, y: 3.92, z: 12.25 } });
    mkPole(1.7, 18.8, 5.1, { lamp: { x: 2.8, y: 3.9, z: 18.4 } });
    for (const dz of [-0.14, 0.14]) mkWire([7.1, 5.18, 10.13 + dz], [22.12, 4.93, 10.9 + dz], 0.55);
    for (const dz of [-0.14, 0.14]) mkWire([7.1 + dz, 5.18, 10.13], [1.7 + dz, 4.85, 18.8], 0.6);

    // ---------- 红绿灯 ----------
    {
      const g = new THREE.Group();
      const tx = 4.05, tz = 13.51;
      this.addMesh(g, new THREE.CylinderGeometry(0.065, 0.09, 3.3, 12), flat(0x2a3654), tx, 1.65, tz);
      this.box(g, tx - 0.13, tx + 0.13, 2.7, 3.34, tz - 0.12, tz + 0.12, flat(0x151c2e));
      const veh = [];
      for (const dir of [1, -1]) {
        const zf = tz + dir * 0.126;
        const mk = (y) => {
          const m = this.addMesh(g, new THREE.CircleGeometry(0.078, 18), this.flat(0x223050, { fog: false }), tx, y, zf);
          if (dir < 0) m.rotation.y = Math.PI;
          return m;
        };
        veh.push({ red: mk(3.18), yellow: mk(3.02), green: mk(2.86) });
      }
      // 行人灯
      this.box(g, tx - 0.13, tx + 0.13, 2.05, 2.4, tz - 0.1, tz + 0.1, flat(0x151c2e));
      const mkPed = (dir) => {
        const m = this.addMesh(g, new THREE.PlaneGeometry(0.17, 0.2), this.flat(0xff6a5a, { fog: false }), tx, 2.225, tz + dir * 0.106);
        if (dir < 0) m.rotation.y = Math.PI;
        return m;
      };
      const ped = [mkPed(1), mkPed(-1)];
      // 过街按钮
      this.box(g, tx - 0.07, tx + 0.07, 1.08, 1.3, tz + 0.08, tz + 0.16, flat(0x3a4763));
      this.addMesh(g, new THREE.CircleGeometry(0.04, 12), this.flat(0xffd166, { fog: false }), tx, 1.22, tz + 0.166);
      const pedGlow = this.glowSprite(g, tx, 2.225, tz + 0.24, 1.25, 1.25, 0x6dffb0, 0);
      S.add(g);
      this.tl = { veh, ped, pedGlow };
    }

    // ---------- 消防栓 ----------
    {
      const hx = 9.41, hz = 13.53;
      this.addMesh(S, new THREE.CylinderGeometry(0.17, 0.19, 0.07, 14), flat(0x7e2a24), hx, 0.035, hz);
      this.addMesh(S, new THREE.CylinderGeometry(0.115, 0.132, 0.5, 14), flat(0xd2493e), hx, 0.31, hz);
      this.addMesh(S, new THREE.SphereGeometry(0.12, 14, 10), flat(0xe45c4e), hx, 0.57, hz);
      this.addMesh(S, new THREE.CylinderGeometry(0.035, 0.05, 0.1, 8), flat(0xf0c05a), hx, 0.69, hz);
      for (const s of [-1, 1]) {
        const n = this.addMesh(S, new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), flat(0xb53a31), hx + s * 0.145, 0.37, hz);
        n.rotation.z = Math.PI / 2;
      }
      const n2 = this.addMesh(S, new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10), flat(0xb53a31), hx, 0.37, hz + 0.142);
      n2.rotation.x = Math.PI / 2;
    }

    // ---------- 垃圾桶 ----------
    {
      const bx = 14.84, bz = 10.14;
      this.addMesh(S, new THREE.CylinderGeometry(0.2, 0.18, 0.7, 16), flat(0x2f4a58), bx, 0.35, bz);
      this.addMesh(S, new THREE.CylinderGeometry(0.23, 0.23, 0.08, 16), flat(0x4b7080), bx, 0.74, bz);
      this.addMesh(S, new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16), flat(0x16202c), bx, 0.785, bz);
    }

    // ---------- 外卖摩托 ----------
    {
      const g = new THREE.Group();
      g.position.set(12.39, 0, 11.56);
      const bodyM = flat(0x2f8f8a), bodyL = flat(0x3aa6a0), dark = flat(0x161d2e);
      for (const wz of [-0.48, 0.5]) {
        const w = this.addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), dark, 0, 0.16, wz);
        w.rotation.z = Math.PI / 2;
        const hub = this.addMesh(g, new THREE.CylinderGeometry(0.07, 0.07, 0.11, 12), flat(0x6b7a94), 0, 0.16, wz);
        hub.rotation.z = Math.PI / 2;
      }
      this.box(g, -0.2, 0.2, 0.24, 0.56, -0.42, 0.3, bodyM);
      this.box(g, -0.17, 0.17, 0.46, 0.96, 0.3, 0.4, bodyL);
      this.box(g, -0.3, 0.3, 0.96, 1.02, 0.3, 0.38, dark);
      this.box(g, -0.17, 0.17, 0.57, 0.66, -0.26, 0.16, flat(0x1e2638));
      // 外卖箱
      this.boxMats(g, -0.28, 0.28, 0.5, 1.0, -0.68, -0.22, { all: this.matCanvas(T.scooterBox), top: flat(0x3a7fa8) });
      // 车灯
      this.addMesh(g, new THREE.CircleGeometry(0.075, 14), this.flat(0xffe9b0, { fog: false }), 0, 0.8, 0.405);
      this.glowSprite(g, 0, 0.8, 0.5, 1.6, 1.4, 0xffe1a0, 0.5);
      this.addMesh(g, new THREE.CircleGeometry(0.04, 10), this.flat(0xff5a4a, { fog: false }), 0, 0.62, -0.69, { ry: Math.PI });
      S.add(g);
      this.propRefs.scooter = g;
    }

    // ---------- 长椅 ----------
    {
      const g = new THREE.Group();
      g.position.set(10.72, 0, 19.96);
      const wood = flat(0xb57a4b), woodD = flat(0x93603a), iron = flat(0x222c44);
      this.box(g, -0.95, 0.95, 0.43, 0.49, -0.3, -0.17, wood);
      this.box(g, -0.95, 0.95, 0.43, 0.49, -0.13, 0.0, woodD);
      this.box(g, -0.95, 0.95, 0.64, 0.74, -0.37, -0.32, wood);
      this.box(g, -0.95, 0.95, 0.82, 0.92, -0.37, -0.32, woodD);
      for (const lx of [-0.82, 0.82]) {
        this.box(g, lx - 0.05, lx + 0.05, 0, 0.44, -0.3, 0.0, iron);
        this.box(g, lx - 0.04, lx + 0.04, 0.44, 0.93, -0.38, -0.31, iron);
      }
      this.box(g, -0.97, -0.85, 0.68, 0.74, -0.3, 0.0, iron);
      this.box(g, 0.85, 0.97, 0.68, 0.74, -0.3, 0.0, iron);
      S.add(g);
    }

    // ---------- 公交站牌 ----------
    {
      const g = new THREE.Group();
      g.position.set(15.8, 0, 19.58);
      this.addMesh(g, new THREE.CylinderGeometry(0.045, 0.06, 2.3, 10), flat(0x33425f), 0, 1.15, 0);
      this.addMesh(g, new THREE.CylinderGeometry(0.17, 0.19, 0.08, 12), flat(0x27324e), 0, 0.04, 0);
      this.box(g, -0.35, 0.35, 1.42, 2.3, 0.0, 0.05, flat(0x1c2740));
      this.plane(g, 0.64, 0.85, this.matCanvas(T.bus), 0, 1.86, 0.058);
      this.glowSprite(g, 0, 1.86, 0.2, 1.6, 1.8, 0xbfdcff, 0.2);
      S.add(g);
      this.propRefs.busstop = g;
    }

    // ---------- 行道树 ----------
    const mkTree = (px, pz) => {
      const base = new THREE.Group();
      base.position.set(px, 0, pz);
      this.box(base, -0.62, 0.62, 0, 0.34, -0.62, 0.62, flat(0x2d3b5a));
      this.box(base, -0.55, 0.55, 0.34, 0.37, -0.55, 0.55, flat(0x1d2a40));
      S.add(base);
      const t = new THREE.Group();
      t.position.set(px, 0.3, pz);
      this.addMesh(t, new THREE.CylinderGeometry(0.09, 0.16, 1.5, 10), flat(0x4b3a30), 0, 0.75, 0);
      const lobes = [
        [0, 2.02, 0, 0.86, 0x245c50],
        [-0.52, 1.8, 0.16, 0.62, 0x2b6e5d],
        [0.52, 1.86, -0.1, 0.66, 0x2a6859],
        [0.08, 2.5, 0.18, 0.58, 0x347f6a],
        [-0.15, 2.24, -0.42, 0.5, 0x2f7663],
        [0.42, 2.28, 0.36, 0.44, 0x35876f],
      ];
      for (const [lx, ly, lz, r, c] of lobes) {
        this.addMesh(t, new THREE.SphereGeometry(r, 14, 10), flat(c), lx, ly, lz);
      }
      S.add(t);
      return t;
    };
    this.propRefs['tree-left'] = mkTree(1.975, 19.775);
    this.propRefs['tree-right'] = mkTree(21.725, 19.775);

    // ---------- 后巷木箱 ----------
    const mkCrate = (x0, x1, y0, y1, z0, z1, ry = 0) => {
      const g = new THREE.Group();
      this.addMesh(g, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), this.matCanvas(T.crate), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      g.rotation.y = ry;
      S.add(g);
      return g;
    };
    mkCrate(16.25, 17.2, 0, 0.7, 3.15, 4.0, 0);
    mkCrate(17.45, 18.25, 0, 0.6, 3.45, 4.2, 0);
    mkCrate(16.5, 16.95, 0.7, 1.08, 3.32, 3.8, 0.28);
  }

  buildStreetGlows(S) {
    // 空气光晕
    this.glowSprite(S, 12.0, 2.3, 9.85, 8.6, 2.8, 0xffd9a0, 0.2);
    this.glowSprite(S, 12.0, 1.3, 10.0, 5.6, 2.0, 0xffe6bd, 0.16);
    this.glowSprite(S, 16.98, 1.2, 10.72, 2.6, 2.2, 0xff7a6e, 0.32);
    this.glowSprite(S, 17.98, 1.2, 10.72, 2.6, 2.2, 0x8fc4ff, 0.32);
    // 地面光池
    this.glowPlane(S, 12.0, 0.044, 10.45, 9.6, 3.4, 0xffc77a, 0.34);
    this.glowPlane(S, 16.98, 0.042, 11.0, 2.9, 2.2, 0xff7a6e, 0.26);
    this.glowPlane(S, 17.98, 0.042, 11.0, 2.9, 2.2, 0x8fc4ff, 0.26);
    this.glowPlane(S, 18.55, 0.043, 10.2, 2.8, 1.8, 0xff9648, 0.3);
  }

  // --------------------------- 便利店室内 ---------------------------

  buildShop() {
    const S = this.shop = new THREE.Scene();
    const T = this.T;
    const flat = (c, o) => this.flat(c, o);
    S.background = new THREE.Color(0x110e15);
    S.fog = null;

    // 垫底与地板
    this.plane(S, 90, 90, flat(0x0c0a10), 6, -0.06, 4, { rx: -Math.PI / 2 });
    this.plane(S, 12, 8, this.matCanvas(T.shopFloor), 6, 0, 4, { rx: -Math.PI / 2 });
    // 房间外沿包边（俯视看到的一圈厚度）
    const trim = flat(0x3b2c2a);
    this.box(S, -0.14, 12.14, -0.06, 0.02, -0.14, 0.0, trim);
    this.box(S, -0.14, 12.14, -0.06, 0.02, 8.0, 8.14, trim);
    this.box(S, -0.14, 0.0, -0.06, 0.02, -0.14, 8.14, trim);
    this.box(S, 12.0, 12.14, -0.06, 0.02, -0.14, 8.14, trim);

    // 四面墙（可被相机切入时隐藏）
    this.shopWalls = [
      { nx: 0, nz: 1, cx: 6, cz: 0, group: new THREE.Group() },
      { nx: 1, nz: 0, cx: 0, cz: 4, group: new THREE.Group() },
      { nx: -1, nz: 0, cx: 12, cz: 4, group: new THREE.Group() },
      { nx: 0, nz: -1, cx: 6, cz: 8, group: new THREE.Group() },
    ];
    const [gBack, gLeft, gRight, gFront] = this.shopWalls.map((w) => w.group);
    for (const w of this.shopWalls) S.add(w.group);

    this.wall(gBack, 12, 3.2, T.shopWallBack, 'S', 6, 1.6, 0);
    this.wall(gLeft, 8, 3.2, T.shopWallLeft, 'E', 4, 1.6, 0);
    this.wall(gRight, 8, 3.2, T.shopWallRight, 'W', 4, 1.6, 12);
    // 前墙：左右橱窗 + 门楣
    this.wall(gFront, 5.05, 3.2, T.shopFrontL, 'N', 2.525, 1.6, 8);
    this.wall(gFront, 5.05, 3.2, T.shopFrontR, 'N', 9.475, 1.6, 8);
    this.wall(gFront, 1.9, 0.96, T.doorHeader, 'N', 6.0, 2.72, 8);
    this.box(gFront, 4.93, 5.05, 0, 2.24, 7.9, 8.06, flat(0x2c5f7a));
    this.box(gFront, 6.95, 7.07, 0, 2.24, 7.9, 8.06, flat(0x2c5f7a));
    this.box(gFront, 5.05, 6.95, 2.2, 2.24, 7.94, 8.06, flat(0x22485e));

    // ---------- 后墙设备 ----------
    // 冷柜
    this.boxMats(S, 0.55, 4.95, 0, 1.95, 0.5, 1.1, {
      all: flat(0x1b2a44), top: flat(0x2c4262), side: flat(0x172338), back: flat(0x162238),
      pz: this.matCanvas(T.fridge),
    });
    // 热食柜
    this.boxMats(S, 5.25, 7.4, 0, 1.25, 0.5, 1.05, {
      all: flat(0xb8c6d6), top: flat(0xdbe6f2), side: flat(0x9fb0c4), back: flat(0x93a4b8),
      pz: this.matCanvas(T.hotcase),
    });
    // 咖啡角
    this.boxMats(S, 7.65, 9.8, 0, 1.9, 0.5, 1.05, {
      all: flat(0x4d3428), top: flat(0x6a4936), side: flat(0x3d2a20), back: flat(0x3a281e),
      pz: this.matCanvas(T.coffee),
    });
    // 冰淇淋柜
    this.boxMats(S, 10.0, 11.35, 0, 0.86, 0.65, 1.6, {
      all: flat(0xe2eaf2), top: this.matCanvas(T.freezer), side: flat(0xbfcedc), back: flat(0xbfcedc),
    });
    this.glowSprite(S, 6.3, 0.9, 1.1, 2.2, 1.6, 0xffb060, 0.3);
    this.glowSprite(S, 10.65, 1.1, 2.25, 1.8, 1.4, 0x9fd8ff, 0.26);
    this.glowSprite(S, 8.6, 1.2, 1.15, 2.0, 1.6, 0xffc070, 0.22);

    // ---------- 货架 ----------
    const mkGondola = (z0, z1, tex) => {
      const face = this.matCanvas(tex);
      this.boxMats(S, 1.55, 4.85, 0, 1.15, z0, z1, {
        all: flat(0x9aa9ba), top: flat(0xe2d3b8), side: flat(0x7d8fa4), front: face, back: face,
      });
      this.box(S, 1.62, 4.78, 1.15, 1.22, (z0 + z1) / 2 - 0.035, (z0 + z1) / 2 + 0.035, flat(0xffd166));
    };
    mkGondola(2.35, 2.97, T.gondolaSnack);
    mkGondola(4.45, 5.07, T.gondolaNoodle);

    // ---------- 收银台 ----------
    this.boxMats(S, 8.35, 11.3, 0, 1.02, 4.45, 5.4, {
      all: flat(0x8a5a36), top: flat(0xf1e4cc), back: flat(0x6e4528), side: flat(0x74502f),
      pz: this.matCanvas(T.counter),
    });
    // 收银机
    this.box(S, 8.7, 9.28, 1.02, 1.26, 4.62, 4.98, flat(0xdfe7ee));
    this.box(S, 8.74, 9.24, 1.26, 1.4, 4.74, 4.98, flat(0xc7d2de));
    this.plane(S, 0.38, 0.1, flat(0x86dcff, { fog: false }), 8.99, 1.33, 5.0);
    this.box(S, 8.84, 9.14, 1.02, 1.07, 5.0, 5.26, flat(0x7d8ba0));
    // 关东煮锅
    this.box(S, 9.66, 10.42, 1.02, 1.25, 4.6, 5.1, flat(0xc4d0dc));
    this.box(S, 9.7, 10.38, 1.25, 1.27, 4.64, 5.06, flat(0xf0a04a, { fog: false }));
    this.glowSprite(S, 10.04, 1.42, 4.88, 1.4, 1.0, 0xffb060, 0.4);
    // 小票机 / 零钱盒
    this.box(S, 10.6, 10.86, 1.02, 1.16, 4.7, 4.96, flat(0x2d3a52));
    this.box(S, 10.95, 11.22, 1.02, 1.1, 4.66, 4.98, flat(0x54a6a0));

    // ---------- 杂志架 / 点歌机 / 扭蛋机 / 伞架 ----------
    this.boxMats(S, 0.5, 3.15, 0, 1.02, 6.75, 7.37, {
      all: flat(0x8b6a48), top: flat(0xcaa87a), side: flat(0x6e5238), back: flat(0x7a5d40),
      nz: this.matCanvas(T.magrack),
    });
    {
      const jm = this.matCanvas(T.jukebox);
      this.boxMats(S, 3.5, 4.1, 0, 1.35, 6.6, 7.2, { all: jm, top: flat(0x3a2418) });
      this.glowSprite(S, 3.8, 0.95, 6.48, 1.5, 1.5, 0xffb45e, 0.42);
      this.glowPlane(S, 3.8, 0.045, 6.2, 2.3, 1.5, 0xffa85a, 0.3);
    }
    {
      const gm = this.matCanvas(T.gacha);
      const gs = flat(0xd85a5a);
      this.boxMats(S, 10.95, 11.5, 0, 1.35, 6.2, 7.15, { all: flat(0xe0c04a), top: flat(0xc23b3b), side: gs, nx: gm, pz: gs, nz: gs });
      this.glowSprite(S, 10.84, 1.0, 6.68, 1.4, 1.4, 0xffd27a, 0.34);
    }
    {
      this.box(S, 7.2, 7.6, 0, 0.5, 7.05, 7.45, flat(0x2f5a66));
      this.box(S, 7.26, 7.54, 0.5, 0.54, 7.11, 7.39, flat(0x14232c));
      const ucol = [0xffd166, 0xff8f7a, 0x64e0cd, 0xc0a6ff];
      ucol.forEach((c, i) => {
        const u = this.addMesh(S, new THREE.CylinderGeometry(0.022, 0.03, 0.88, 8), flat(c), 7.3 + (i % 2) * 0.16, 0.74, 7.2 + Math.floor(i / 2) * 0.14);
        u.rotation.z = (i % 2 ? 1 : -1) * 0.09;
        u.rotation.x = (i < 2 ? 1 : -1) * 0.07;
      });
    }
    // 角落绿植
    {
      this.addMesh(S, new THREE.CylinderGeometry(0.15, 0.11, 0.3, 12), flat(0xb56b4a), 11.6, 0.15, 3.1);
      for (const [lx, ly, lz, r] of [[0, 0.6, 0, 0.26], [-0.14, 0.5, 0.1, 0.17], [0.13, 0.52, -0.08, 0.17], [0.02, 0.82, 0.02, 0.15]]) {
        this.addMesh(S, new THREE.SphereGeometry(r, 10, 8), flat(0x2e7a5e), 11.6 + lx, ly, 3.1 + lz);
      }
    }

    // ---------- 吊灯 ----------
    for (const [lx, lz] of [[3.1, 3.0], [3.1, 5.5], [6.4, 3.1], [9.7, 3.6]]) {
      this.addMesh(S, new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), flat(0x2a2018, { fog: false }), lx, 2.99, lz);
      this.addMesh(S, new THREE.ConeGeometry(0.27, 0.22, 18, 1, true), flat(0xf0b24a, { side: THREE.DoubleSide }), lx, 2.68, lz);
      this.addMesh(S, new THREE.SphereGeometry(0.07, 10, 8), flat(0xfff2c8, { fog: false }), lx, 2.62, lz);
      this.glowSprite(S, lx, 2.6, lz, 2.7, 2.2, 0xffd28a, 0.5);
      this.glowPlane(S, lx, 0.04, lz, 4.4, 3.8, 0xffc87a, 0.2);
    }

    // ---------- 出口 / 玻璃透入的街光 ----------
    const ex = STORE_INTERIOR.exit;
    this.shopExitGlow = this.glowPlane(S, ex.x, 0.05, ex.y - 0.06, 2.5, 1.5, 0x8ff0c8, 0.32);
    this.glowPlane(S, 2.6, 0.042, 5.9, 4.4, 2.6, 0x6fa8ff, 0.1);
    this.glowPlane(S, 9.5, 0.042, 5.9, 4.4, 2.6, 0x6fa8ff, 0.1);

    // ---------- 动态层 ----------
    this.shopLayer = new THREE.Group(); S.add(this.shopLayer);
    this.shopFx = new THREE.Group(); S.add(this.shopFx);

    // ---------- 店员小满 ----------
    this.npcCanvas = document.createElement('canvas');
    this.npcCanvas.width = CHAR_W * 2;
    this.npcCanvas.height = CHAR_H * 2;
    {
      const g = this.npcCanvas.getContext('2d');
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.save();
      g.translate(60, CHAR_FOOT_Y);
      paintCharacter(g, { pal: COLORS.cream, face: 1, umbrella: false, moving: false, phase: 0, now: 0, id: 77, sit: false });
      g.restore();
    }
    const npcTex = this.tex(this.npcCanvas);
    npcTex.needsUpdate = true;
    const npcMat = new THREE.SpriteMaterial({ map: npcTex, transparent: true, depthWrite: false, fog: false });
    this.npcSprite = new THREE.Sprite(npcMat);
    this.npcSprite.center.set(60 / CHAR_W, (CHAR_H - CHAR_FOOT_Y) / CHAR_H);
    this.npcSprite.scale.set(CHAR_W * CHAR_SCALE, CHAR_H * CHAR_SCALE, 1);
    this.npcSprite.position.set(this.npc.x, 0, this.npc.y);
    this.npcSprite.renderOrder = 5;
    S.add(this.npcSprite);
    const nsh = this.addMesh(S, this.geoShadow, this.matShadow, this.npc.x, 0.015, this.npc.y + 0.03, { rx: -Math.PI / 2, renderOrder: 1 });
    nsh.scale.set(1, 0.62, 1);
  }

  // --------------------------- 天气（雨与涟漪） ---------------------------

  initWeather() {
    const N = 720;
    this.rainN = N;
    this.rainPos = new Float32Array(N * 6);
    this.rainData = [];
    for (let i = 0; i < N; i++) {
      this.rainData.push({
        x: (Math.random() - 0.5) * 36,
        z: (Math.random() - 0.5) * 36,
        y: Math.random() * 16,
        v: 15 + Math.random() * 7,
        len: 0.5 + Math.random() * 0.55,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xa9c8ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.rain = new THREE.LineSegments(geo, mat);
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 8;
    this.street.add(this.rain);

    this.ripplePool = [];
    const rgeo = new THREE.RingGeometry(0.075, 0.095, 20);
    for (let i = 0; i < 46; i++) {
      const m = new THREE.Mesh(rgeo, this.flat(0xbfdcff, { additive: true, opacity: 0, fog: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 3;
      this.street.add(m);
      this.ripplePool.push({ mesh: m, t: 0, life: 0.7, active: false });
    }
    this.rippleAcc = 0;
  }

  updateWeather(dt) {
    if (this.zone === 'street') {
      const fx = this.focus.x, fz = this.focus.z;
      const pos = this.rainPos, drops = this.rainData;
      for (let i = 0; i < this.rainN; i++) {
        const d = drops[i];
        d.y -= d.v * dt;
        d.x -= 1.5 * dt;
        if (d.y < -0.1) {
          d.y = 14 + Math.random() * 4;
          d.x = (Math.random() - 0.5) * 36;
          d.z = (Math.random() - 0.5) * 36;
          d.v = 15 + Math.random() * 7;
          d.len = 0.5 + Math.random() * 0.55;
        }
        const o = i * 6;
        pos[o] = fx + d.x; pos[o + 1] = d.y + d.len; pos[o + 2] = fz + d.z;
        pos[o + 3] = fx + d.x - 0.12; pos[o + 4] = d.y; pos[o + 5] = fz + d.z - 0.05;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;

      this.rippleAcc += dt * 26;
      while (this.rippleAcc >= 1) {
        this.rippleAcc -= 1;
        let slot = null;
        for (const r of this.ripplePool) { if (!r.active) { slot = r; break; } }
        if (!slot) break;
        slot.active = true;
        slot.t = 0;
        slot.life = 0.55 + Math.random() * 0.4;
        slot.mesh.position.set(fx + (Math.random() - 0.5) * 27, 0.036, fz + (Math.random() - 0.5) * 21);
        slot.mesh.visible = true;
      }
    }
    for (const r of this.ripplePool) {
      if (!r.active) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
      const s = 0.6 + k * 5.4;
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = 0.5 * (1 - k) * (1 - k);
    }
  }

  // --------------------------- 相机 ---------------------------

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.vw = w; this.vh = h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.ppuBase = w <= 760 ? clamp(w / 15.6, 20, 48) : clamp(Math.min(w / 25, h / 15.5), 26, 62);
    this._projZoom = null;
    this.applyProjection();
    if (this.overlay) {
      this.overlay.width = Math.round(w * dpr);
      this.overlay.height = Math.round(h * dpr);
    }
  }

  applyProjection() {
    const ppu = this.ppuBase * this.zoom;
    this.ppu = ppu;
    this._projZoom = this.zoom;
    const hw = this.vw / (2 * ppu), hh = this.vh / (2 * ppu);
    const c = this.camera;
    c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh;
    c.near = 0.1; c.far = 240;
    c.updateProjectionMatrix();
  }

  orbitBy(dx, dy) {
    this.yawT += dx * 0.0062;
    this.pitchT = clamp(this.pitchT - dy * 0.0042, 0.36, 1.12);
    this.lastOrbitAt = performance.now();
  }

  zoomBy(deltaY) {
    const f = deltaY > 0 ? 0.9 : 1.1;
    const lo = this.zone === 'store' ? 0.8 : 0.62;
    this.zoomT = clamp(this.zoomT * f, lo, 1.9);
    this.lastOrbitAt = performance.now();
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

  setZone(zone) {
    if (zone !== 'store' && zone !== 'street') zone = 'street';
    if (this.zone === zone) return;
    this.zone = zone;
    this.clearFx();
    this.pedGreenUntil = 0;
    const H = Math.PI / 2;
    if (zone === 'store') {
      this.yawT = Math.round(this.yawT / H) * H;
      this.yaw = this.yawT;
      this.pitchT = Math.max(this.pitchT, 0.72);
      this.pitch = this.pitchT;
      this.zoomT = Math.max(this.zoomT, 1.02);
      this.zoom = this.zoomT;
    } else {
      const q = Math.PI / 4;
      this.yawT = q + Math.round((this.yawT - q) / H) * H;
      this.yaw = this.yawT;
      this.pitchT = clamp(this.pitchT, 0.45, 0.86);
      this.pitch = this.pitchT;
      this.zoomT = clamp(this.zoomT, 0.62, 1.9);
      this.zoom = this.zoomT;
    }
    this.applyProjection();
    this.applyCamera();
  }

  applyCamera() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.camPos.set(
      this.camTarget.x + cp * c * CAM_DIST,
      this.camTarget.y + sp * CAM_DIST,
      this.camTarget.z + cp * s * CAM_DIST,
    );
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld();
  }

  updateCamera(dt, me) {
    const inStore = Boolean(me && me.zone === 'store');
    let wx, wy, wz;
    if (!me) { wx = STREET_FOCUS.x; wy = STREET_FOCUS.y; wz = STREET_FOCUS.z; }
    else if (inStore) { wx = me.x; wy = 0.55; wz = me.y; }
    else { wx = me.x; wy = 0.92; wz = me.y; }
    const rate = me ? 7.5 : 2.2;
    this.focus.x = damp(this.focus.x, wx, rate, dt);
    this.focus.y = damp(this.focus.y, wy, rate, dt);
    this.focus.z = damp(this.focus.z, wz, rate, dt);

    // 大厅时自动缓慢环绕
    if (!me && performance.now() - this.lastOrbitAt > 2000) this.yawT += dt * 0.1;

    this.yaw = damp(this.yaw, this.yawT, 9, dt);
    this.pitch = damp(this.pitch, this.pitchT, 9, dt);
    this.zoom = damp(this.zoom, this.zoomT, 8, dt);
    if (this._projZoom == null || Math.abs(this.zoom - this._projZoom) > 0.0004) this.applyProjection();

    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let shiftRight = 0, shiftUp = 0;
    if (!me) {
      if (this.vw > 900) shiftRight = 2.3;
      else if (this.vw <= 760) shiftUp = 1.6;
    }
    this.camTarget.set(
      this.focus.x - shiftRight * s + shiftUp * c,
      this.focus.y,
      this.focus.z + shiftRight * c + shiftUp * s,
    );
    this.applyCamera();
  }

  // 世界坐标 (x, 高度, z) → 屏幕像素
  project(x, y, z) {
    _v.set(x, y, z).project(this.camera);
    return [(_v.x * 0.5 + 0.5) * this.vw, (-_v.y * 0.5 + 0.5) * this.vh];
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
      root.add(sprite);
      const shadow = this.addMesh(root, this.geoShadow, this.matShadow, 0, 0.016, 0.03, { rx: -Math.PI / 2, renderOrder: 1 });
      shadow.scale.set(1, 0.62, 1);
      const ring = this.addMesh(root, this.geoFootRing, this.matFootRing, 0, 0.042, 0, { rx: -Math.PI / 2, renderOrder: 3 });
      obj = { root, sprite, mat, tex, canvas: c, ctx, sig: '', zone: null, ring, shadow };
      this.players.set(p.id, obj);
    }
    const z = p.zone === 'store' ? 'store' : 'street';
    if (obj.zone !== z) {
      obj.zone = z;
      (z === 'store' ? this.shopLayer : this.streetLayer).add(obj.root);
    }
    obj.root.visible = z === this.zone;
    obj.ring.visible = Boolean(p.isSelf);
    return obj;
  }

  drawPlayerSprite(p, obj, now) {
    const pal = COLORS[p.color] || COLORS.mustard;
    const f = FACING[p.dir] || FACING[2];
    const face = (f[0] * Math.sin(this.yaw) - f[1] * Math.cos(this.yaw)) >= -0.03 ? 1 : -1;
    const sitting = Boolean(p.sit);
    const moving = Boolean(p.moving) && !sitting;
    const actElapsed = p.actionId && p.actionStart ? (now - p.actionStart) / 1000 : 99;
    const actPhase = p.actionId && actElapsed >= 0 && actElapsed < 1.3 ? Math.floor(actElapsed * 24) : 0;
    const sig = `${p.color}|${face}|${p.umbrella ? 1 : 0}|${moving ? 1 : 0}|${sitting ? 1 : 0}|${p.actionId || ''}|${actPhase}|${moving ? Math.floor((p.phase || 0) * 2.6) : Math.floor(now / 110)}`;
    if (sig !== obj.sig) {
      obj.sig = sig;
      const g = obj.ctx;
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, CHAR_W, CHAR_H);
      g.save();
      g.translate(60, CHAR_FOOT_Y);
      paintCharacter(g, {
        pal, face, umbrella: p.umbrella, moving, phase: p.phase || 0, now, id: p.id,
        sit: sitting, actionId: p.actionId, actElapsed,
      });
      g.restore();
      obj.tex.needsUpdate = true;
    }
    obj.root.position.set(p.x, 0, p.y);
    obj.shadow.scale.set(sitting ? 0.9 : 1, 0.62, 1);
  }

  ensureLight(l) {
    let o = this.orbs.get(l.id);
    if (!o) {
      const group = new THREE.Group();
      const mat = new THREE.SpriteMaterial({
        map: this.tex(this.T.orb), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      });
      const orb = new THREE.Sprite(mat);
      orb.scale.set(1.45, 1.45, 1);
      orb.position.y = 0.95;
      orb.renderOrder = 6;
      group.add(orb);
      const poolMat = this.matCanvas(this.T.soft, { additive: true, transparent: true, opacity: 0.5, fog: false, depthWrite: false });
      poolMat.color.setHex(0xffcf7a);
      const pool = this.addMesh(group, this.geoPool, poolMat, 0, 0.035, 0, { rx: -Math.PI / 2, renderOrder: 2 });
      this.streetLayer.add(group);
      o = { group, orb, pool };
      this.orbs.set(l.id, o);
    }
    o.group.position.set(l.x, 0, l.y);
    return o;
  }

  updateDynamics(dt, state, now) {
    const players = state.players || [];
    const seen = new Set();
    for (const p of players) {
      seen.add(p.id);
      const obj = this.ensurePlayer(p);
      if (obj.zone === this.zone) this.drawPlayerSprite(p, obj, now);
      else obj.root.position.set(p.x, 0, p.y);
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
      o.orb.position.y = 0.95 + Math.sin(now / 520 + l.id * 1.7) * 0.13;
      o.pool.material.opacity = 0.42 + 0.14 * Math.sin(now / 380 + l.id * 1.3);
    }
    for (const [id, o] of this.orbs) {
      if (seenL.has(id)) continue;
      if (o.group.parent) o.group.parent.remove(o.group);
      o.orb.material.dispose();
      o.pool.material.dispose();
      this.orbs.delete(id);
    }
  }

  // --------------------------- 灯光状态 ---------------------------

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
      for (const set of tl.veh) {
        set.red.material.color.setHex(veh === 'r' ? cR : OFF);
        set.yellow.material.color.setHex(veh === 'y' ? cY : OFF);
        set.green.material.color.setHex(veh === 'g' ? cG : OFF);
      }
      let pedOn = ped === 'g';
      if (pedOn && !forced && t >= TRAFFIC_CYCLE - 1800) pedOn = Math.floor(now / 230) % 2 === 0;
      for (const m of tl.ped) m.material.color.setHex(pedOn ? 0x6dffb0 : 0xff6a5a);
      tl.pedGlow.material.opacity = pedOn ? 0.55 : 0;
    }
    if (this.shopExitGlow) {
      this.shopExitGlow.material.opacity = 0.3 + 0.14 * (0.5 + 0.5 * Math.sin(now / 420));
    }
  }

  // --------------------------- 特效 ---------------------------

  addFx(entry) {
    entry.t = 0;
    entry.zone = entry.zone || this.zone;
    (entry.zone === 'store' ? this.shopFx : this.streetFx).add(entry.group);
    this.fxList.push(entry);
    return entry;
  }

  disposeObj(obj) {
    obj.traverse((n) => {
      if (n.geometry && n.geometry !== this.geoPool && n.geometry !== this.geoRing && n.geometry !== this.geoShadow && n.geometry !== this.geoFootRing) {
        if (!n.userData.sharedGeo) n.geometry.dispose();
      }
      if (n.material) {
        const list = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of list) {
          if (!m.userData.sharedMat) m.dispose();
        }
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
    const mat = this.flat(0xcfe6ff, { additive: true, opacity: 0.6, fog: false, depthWrite: false });
    const mesh = new THREE.Mesh(this.geoRing, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.045, y);
    mesh.renderOrder = 3;
    (this.zone === 'store' ? this.shopLayer : this.streetLayer).add(mesh);
    this.splashes.push({ mesh, t: 0, life: 0.6, scale });
  }

  floater(x, y, text, color = '#ffe08a', zone) {
    this.floaters.push({ x, y, text, color, zone: zone || this.zone, t: 0, life: 1.55 });
  }

  spawnEmojiPop(icon, wx, wy, baseY = 0.4, drift = 0.9, dur = 1.25) {
    const grp = new THREE.Group();
    grp.position.set(wx, 0, wy);
    const mat = new THREE.SpriteMaterial({ map: this.emojiTex(icon), transparent: true, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.6, 0.6, 1);
    sp.position.set(0, baseY, 0);
    sp.renderOrder = 7;
    grp.add(sp);
    this.addFx({
      group: grp, life: dur,
      update: (e, k) => {
        sp.position.y = baseY + drift * (1 - (1 - k) * (1 - k));
        const sc = 0.42 + 0.3 * Math.min(1, k * 8);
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
      map: this.softTex(), color: 0xcfe8ff, size: 0.24, transparent: true, opacity: 0.85,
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
        mat.opacity = k > 0.85 ? 0.85 * (1 - k) / 0.15 : 0.85;
      },
    });
  }

  spawnLeaves(wx, wy, dur = 1.9) {
    const grp = new THREE.Group();
    const bits = [];
    const tex = this.tex(this.T.leaf);
    for (let i = 0; i < 11; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 7;
      const a = Math.random() * TAU, r = 0.3 + Math.random() * 0.95;
      sp.position.set(wx + Math.cos(a) * r, 2.1 + Math.random() * 0.75, wy + Math.sin(a) * r);
      const s = 0.2 + Math.random() * 0.12;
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
      sp.scale.set(0.34, 0.34, 1);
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
      case 'traffic': {
        this.pedGreenUntil = base + 6500;
        break;
      }
      case 'hydrant': {
        if (here) {
          this.spawnSpray(px, py, 0.32, 4.2);
          this.floater(px, py, '哗——', '#bfe6ff', zone);
        }
        break;
      }
      case 'scooter': {
        this.shakes.set(fx.o, base + 520);
        if (here) this.floater(px, py, '嘀嘀！', '#ffe08a', zone);
        break;
      }
      case 'tree': {
        this.shakes.set(fx.o, base + 1500);
        if (here) {
          this.spawnLeaves(px, py, 1.9);
          this.floater(px, py, '沙沙…', '#a8e6c4', zone);
        }
        break;
      }
      case 'bus': {
        this.shakes.set(fx.o, base + 720);
        if (here) this.floater(px, py, '🚌 夜班 N24', '#bfe0ff', zone);
        break;
      }
      case 'knock': {
        if (here) this.floater(px, py, '咚咚…', '#ffd9a0', zone);
        break;
      }
      case 'clerk': {
        if (fx.text) this.npcBubble = { text: fx.text, until: base + 5600 };
        break;
      }
      case 'jukebox': {
        if (here) this.spawnNotes(px, py, 1.1, 5);
        break;
      }
      case 'flavor': {
        if (here) this.floater(px, py, it && it.kind === 'read' ? '📖' : '☂', '#ffe8b8', zone);
        break;
      }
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
      s.mesh.material.opacity = 0.6 * (1 - k) * (1 - k);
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
    for (const zone of ['street', 'store']) {
      const ring = this.hl[zone];
      if (!ring) continue;
      if (zone !== this.zone) { ring.visible = false; continue; }
      if (!h || (h.zone || 'street') !== this.zone) { ring.visible = false; continue; }
      ring.visible = true;
      ring.position.set(h.x, 0.05, h.y);
      const s = (h.r || 1) / 0.55;
      ring.scale.set(s, s, 1);
      ring.material.opacity = 0.62 + 0.28 * Math.sin(this.now / 230);
    }
  }

  frame(state) {
    const perf = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (perf - (this._lastPerf || perf - 16)) / 1000));
    this._lastPerf = perf;
    this.time += dt;
    this.now = state && state.serverNow ? state.serverNow() : Date.now();
    const me = state ? state.me : null;
    const wantZone = me && me.zone === 'store' ? 'store' : 'street';
    if (wantZone !== this.zone) this.setZone(wantZone);

    this.updateCamera(dt, me);
    this.updateWeather(dt);
    this.updateDynamics(dt, state || {}, this.now);
    this.updateTelemetry(this.now);
    this.updateFx(dt, this.now);
    this.updateHighlight(state || {});

    // 室内切面：隐藏挡在相机与房间之间的墙
    for (const w of this.shopWalls) {
      const dot = (this.camPos.x - w.cx) * w.nx + (this.camPos.z - w.cz) * w.nz;
      w.group.visible = dot > 0.05;
    }

    const active = this.zone === 'store' ? this.shop : this.street;
    this.renderer.render(active, this.camera);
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
    ctx.fillStyle = isSelf ? 'rgba(36,27,7,.84)' : 'rgba(10,16,34,.72)';
    this.roundRect(ctx, bx, by, w, h, 10);
    ctx.fill();
    if (isSelf) {
      ctx.strokeStyle = 'rgba(255,214,110,.82)';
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
    ctx.fillStyle = 'rgba(252,248,238,.95)';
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
      const [nx, ny] = this.project(this.npc.x, 2.02, this.npc.y);
      const tagTop = this.drawTag(ctx, nx, ny, '小满 · 店员', '#ffe4b8', false);
      if (this.npcBubble) this.drawBubble(ctx, nx, tagTop, this.npcBubble.text, now, this.npcBubble.until);
    }

    // 玩家名牌与聊天气泡
    for (const p of players) {
      if ((p.zone || 'street') !== zone) continue;
      const [sx, sy] = this.project(p.x, 2.0, p.y);
      if (sx < -90 || sx > this.vw + 90 || sy < -30 || sy > this.vh + 60) continue;
      const pal = COLORS[p.color] || COLORS.mustard;
      const label = p.isSelf ? `${p.name} · 你` : p.name;
      const tagTop = this.drawTag(ctx, sx, sy, label, pal.tag, Boolean(p.isSelf));
      if (p.bubble && p.bubble.until > now) this.drawBubble(ctx, sx, tagTop, p.bubble.text, now, p.bubble.until);
    }

    // 飘字
    for (const f of this.floaters) {
      if (f.zone !== zone) continue;
      const k = f.t / f.life;
      const [fx, fy] = this.project(f.x, 1.3 + k * 0.9, f.y);
      ctx.save();
      ctx.globalAlpha = k < 0.72 ? 1 : Math.max(0, (1 - k) / 0.28);
      ctx.font = `700 15px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(6,10,24,.78)';
      ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fx, fy);
      ctx.restore();
    }
  }
}
