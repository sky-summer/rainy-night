// 雨夜便利店 · 可进入的室内场景（全部嵌在街区建筑里，和便利店完全一致）
// 每间房占用一栋现有建筑的外轮廓：外墙 0.24 厚、门那一侧留真实门洞，
// 墙体内外双面材质（室内暖色 / 室外沿用楼体原色），进屋后按相机方位自动切开挡视线的墙。
// 房间常驻显示：街上能看到屋里的灯，屋顶 / 招牌等外立面由 toon-town 的 facades 组负责，进屋时整体隐藏。

import * as THREE from '/vendor/three.module.js';
import { INTERIORS } from '/shared/world.js';

const PI = Math.PI;
const T = 0.24;        // 墙厚（与 shared/world.js 的 WALL_T 一致）
const DOOR_H = 2.36;   // 门洞净高

function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + q, y);
  g.arcTo(x + w, y, x + w, y + h, q);
  g.arcTo(x + w, y + h, x, y + h, q);
  g.arcTo(x, y + h, x, y, q);
  g.arcTo(x, y, x + w, y, q);
  g.closePath();
}

const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", sans-serif';

/** 房间横招牌 / 发车屏 */
function makeSign(main, sub, bg, fg, accent, w = 640, h = 176) {
  return canvasOf(w, h, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    roundRect(g, 8, 8, W - 16, H - 16, 22);
    g.fillStyle = bg; g.fill();
    g.lineWidth = 7; g.strokeStyle = accent; g.stroke();
    g.fillStyle = accent;
    roundRect(g, 8, 8, 14, H - 16, 7); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg;
    g.font = `bold ${Math.round(H * 0.36)}px ${FONT}`;
    g.fillText(main, W / 2 + 4, sub ? H * 0.42 : H * 0.52);
    if (sub) {
      g.fillStyle = accent;
      g.font = `${Math.round(H * 0.17)}px ${FONT}`;
      g.fillText(sub, W / 2 + 4, H * 0.76);
    }
  });
}

/** 室内地砖：细网格 + 轻微噪点，避免大块纯色 */
function makeFloor(theme) {
  return canvasOf(256, 256, (g, W, H) => {
    const base = '#' + theme.floor.toString(16).padStart(6, '0');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, H); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(W, i * 64); g.stroke();
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(0,0,0,${0.015 + Math.random() * 0.025})`;
      g.fillRect(Math.random() * W, Math.random() * H, 3, 3);
    }
  });
}

/** 屏幕 / 柜门贴图：几行发光小字 */
function makePanel(lines, bg, fg, accent) {
  return canvasOf(256, 160, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    lines.forEach((ln, i) => {
      g.fillStyle = i === 0 ? accent : fg;
      g.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? 25 : 20}px ${FONT}`;
      g.fillText(ln, 22, 34 + i * 32);
    });
  });
}

/** 把 0xRRGGBB 压暗（用于室外墙裙） */
function darken(hex, k) {
  const r = Math.round(((hex >> 16) & 255) * k);
  const gg = Math.round(((hex >> 8) & 255) * k);
  const b = Math.round((hex & 255) * k);
  return (r << 16) | (gg << 8) | b;
}

export function buildInteriors(v) {
  const K = v.kit;
  const S = v.street;
  v.interiorRooms = new Map();
  v.roomWalls = {};        // zone -> [{ nx, nz, cx, cz, group }]（内法线 + 墙心世界坐标）
  v.roomLights = {};       // zone -> 进屋才点亮的补光
  v.entranceMarkers = [];  // 保留字段（已改为真实门洞 + 门口地垫，不再用悬浮引导牌）

  for (const r of INTERIORS) {
    const { w, d } = r.size;
    const H = r.roomH;
    const t = r.theme;
    const OX = r.origin.x, OZ = r.origin.z;
    const g = v.group(S, OX, 0, OZ);
    const side = r.door.side.toLowerCase();   // 'n' | 's' | 'w' | 'e'

    const wallC = K.toon(t.wall);
    const extC = K.toon(t.ext);
    const baseC = K.toon(darken(t.ext, 0.62));
    const trim = K.toon(t.trim);
    const crown = K.toon(darken(t.wall, 0.86));
    const dark = K.toon(0x1b2340);

    /** 墙体盒：朝向室内的那个面用暖色墙纸，其余用楼体外墙色 */
    const wallBox = (grp, x0, x1, y0, y1, z0, z1, inner) => {
      const m = [extC, extC, extC, extC, extC, extC];
      if (inner === 'px') m[0] = wallC;
      else if (inner === 'nx') m[1] = wallC;
      else if (inner === 'pz') m[4] = wallC;
      else m[5] = wallC;
      return v.boxM(grp, x0, x1, y0, y1, z0, z1, m);
    };

    // ------------------------------ 四面墙（可切面） ------------------------------
    const groups = { n: v.group(g), s: v.group(g), w: v.group(g), e: v.group(g) };
    const INNER = { n: 'pz', s: 'nz', w: 'px', e: 'nx' };
    const outward = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

    for (const seg of r.walls) {
      const sd = seg.id.split('-wall-')[1][0];
      const grp = groups[sd];
      const x0 = seg.x - OX, x1 = x0 + seg.w, z0 = seg.y - OZ, z1 = z0 + seg.d;
      wallBox(grp, x0, x1, 0, H, z0, z1, INNER[sd]);
      // 室外墙裙（比墙体略凸出 0.05）
      const [ox, oz] = outward[sd];
      const bx0 = ox < 0 ? x0 - 0.05 : x0, bx1 = ox > 0 ? x1 + 0.05 : x1;
      const bz0 = oz < 0 ? z0 - 0.05 : z0, bz1 = oz > 0 ? z1 + 0.05 : z1;
      v.box(grp, bx0, bx1, 0, 0.42, bz0, bz1, baseC, { cast: false });
      // 室内踢脚线 + 顶部压条（贴着内表面）
      if (sd === 'n') {
        v.box(grp, x0, x1, 0, 0.14, z1, z1 + 0.03, trim, { cast: false });
        v.box(grp, x0, x1, H - 0.14, H, z1, z1 + 0.035, crown, { cast: false });
      } else if (sd === 's') {
        v.box(grp, x0, x1, 0, 0.14, z0 - 0.03, z0, trim, { cast: false });
        v.box(grp, x0, x1, H - 0.14, H, z0 - 0.035, z0, crown, { cast: false });
      } else if (sd === 'w') {
        v.box(grp, x1, x1 + 0.03, 0, 0.14, z0, z1, trim, { cast: false });
        v.box(grp, x1, x1 + 0.035, H - 0.14, H, z0, z1, crown, { cast: false });
      } else {
        v.box(grp, x0 - 0.03, x0, 0, 0.14, z0, z1, trim, { cast: false });
        v.box(grp, x0 - 0.035, x0, H - 0.14, H, z0, z1, crown, { cast: false });
      }
    }

    // ------------------------------ 真实门洞：门楣 + 门框 + 门槛 ------------------------------
    const a0 = r.door.a0 - (side === 'w' || side === 'e' ? OZ : OX);
    const a1 = r.door.a1 - (side === 'w' || side === 'e' ? OZ : OX);
    const dg = groups[side];
    const alongX = side === 'n' || side === 's';
    const gap = alongX
      ? { x0: a0, x1: a1, z0: side === 'n' ? 0 : d - T, z1: side === 'n' ? T : d }
      : { x0: side === 'w' ? 0 : w - T, x1: side === 'w' ? T : w, z0: a0, z1: a1 };
    // 门楣（门洞上方仍是墙）
    wallBox(dg, gap.x0, gap.x1, DOOR_H, H, gap.z0, gap.z1, INNER[side]);
    // 门框（比墙略厚，颜色用房间主色）
    if (alongX) {
      v.box(dg, gap.x0 - 0.1, gap.x0, 0, DOOR_H, gap.z0 - 0.03, gap.z1 + 0.03, trim, { cast: false });
      v.box(dg, gap.x1, gap.x1 + 0.1, 0, DOOR_H, gap.z0 - 0.03, gap.z1 + 0.03, trim, { cast: false });
      v.box(dg, gap.x0 - 0.1, gap.x1 + 0.1, DOOR_H - 0.1, DOOR_H, gap.z0 - 0.03, gap.z1 + 0.03, trim, { cast: false });
      // 门槛发光条
      v.box(dg, gap.x0, gap.x1, 0.012, 0.05, gap.z0 - 0.06, gap.z1 + 0.06, K.glow(t.accent, 0.55), { cast: false, receive: false });
    } else {
      v.box(dg, gap.x0 - 0.03, gap.x1 + 0.03, 0, DOOR_H, gap.z0 - 0.1, gap.z0, trim, { cast: false });
      v.box(dg, gap.x0 - 0.03, gap.x1 + 0.03, 0, DOOR_H, gap.z1, gap.z1 + 0.1, trim, { cast: false });
      v.box(dg, gap.x0 - 0.03, gap.x1 + 0.03, DOOR_H - 0.1, DOOR_H, gap.z0 - 0.1, gap.z1 + 0.1, trim, { cast: false });
      v.box(dg, gap.x0 - 0.06, gap.x1 + 0.06, 0.012, 0.05, gap.z0, gap.z1, K.glow(t.accent, 0.55), { cast: false, receive: false });
    }
    // 门内一点暖光溢出
    const doorMid = alongX ? [(gap.x0 + gap.x1) / 2, (gap.z0 + gap.z1) / 2] : [(gap.x0 + gap.x1) / 2, (gap.z0 + gap.z1) / 2];
    v.glowSprite(g, doorMid[0], 1.5, doorMid[1], 2.6, 2.2, t.glow, 0.2, 3);

    // 登记切墙信息（世界坐标）
    v.roomWalls[r.id] = [
      { nx: 0, nz: 1, cx: OX + w / 2, cz: OZ, group: groups.n },
      { nx: 0, nz: -1, cx: OX + w / 2, cz: OZ + d, group: groups.s },
      { nx: 1, nz: 0, cx: OX, cz: OZ + d / 2, group: groups.w },
      { nx: -1, nz: 0, cx: OX + w, cz: OZ + d / 2, group: groups.e },
    ];

    // ------------------------------ 地板 ------------------------------
    const floorMat = K.toonMap(makeFloor(t));
    v.plane(g, w, d, floorMat, w / 2, 0.02, d / 2, { rx: -PI / 2, cast: false });
    // 进门一条暖色地毯，把人往屋里引
    const rugLen = Math.min(2.4, (alongX ? d : w) * 0.5);
    if (alongX) {
      const rz = side === 'n' ? T + rugLen / 2 + 0.05 : d - T - rugLen / 2 - 0.05;
      v.plane(g, r.door.w * 0.9, rugLen, K.glow(t.accent, 0.26), doorMid[0], 0.035, rz, { rx: -PI / 2, cast: false });
    } else {
      const rx = side === 'w' ? T + rugLen / 2 + 0.05 : w - T - rugLen / 2 - 0.05;
      v.plane(g, rugLen, r.door.w * 0.9, K.glow(t.accent, 0.26), rx, 0.035, doorMid[1], { rx: -PI / 2, cast: false });
    }

    // ------------------------------ 室内灯光 ------------------------------
    // 深色主题（网咖）需要更强的光才能看出室内细节，浅色主题（食堂 / 面包房）压一点避免过曝
    const lum = (((t.wall >> 16) & 255) * 0.2126 + ((t.wall >> 8) & 255) * 0.7152 + (t.wall & 255) * 0.0722) / 255;
    const boost = 1 + (1 - lum) * 1.2;
    const main = new THREE.PointLight(t.glow, (13 + Math.max(w, d) * 1.05) * boost, Math.max(w, d) * 1.9, 1.4);
    main.position.set(w / 2, Math.min(H - 0.5, 2.7), d / 2);
    g.add(main);
    // 进屋才点亮的补光（放在门内侧，让门口也暖起来）
    const fill = new THREE.PointLight(t.accent, 9 * boost, Math.max(w, d) * 1.3, 1.5);
    fill.position.set(
      alongX ? doorMid[0] : (side === 'w' ? T + 1.4 : w - T - 1.4),
      Math.min(H - 0.6, 2.3),
      alongX ? (side === 'n' ? T + 1.4 : d - T - 1.4) : doorMid[1],
    );
    fill.visible = false;
    g.add(fill);
    v.roomLights[r.id] = [fill];
    // 吊灯罩 + 光晕
    const lampY = Math.min(H - 0.45, 2.78);
    v.glowSprite(g, w / 2, lampY - 0.06, d / 2, 2.0, 2.0, t.glow, 0.24, 3);
    v.cyl(g, w / 2, lampY, lampY + 0.2, d / 2, 0.18, 0.42, K.toon(t.trim), { cast: false });
    v.rod(g, w / 2, lampY + 0.2, d / 2, w / 2, H, d / 2, 0.02, K.toon(0x2b3550), { cast: false });

    // ------------------------------ 墙上招牌（门对面的那面墙） ------------------------------
    const opp = { n: 's', s: 'n', w: 'e', e: 'w' }[side];
    const accentHex = '#' + t.accent.toString(16).padStart(6, '0');
    const signMat = K.glowMap(makeSign(r.label, r.sub, '#14203f', '#ffe9bf', accentHex), 1.05);
    const sw = Math.min(4.4, (opp === 'n' || opp === 's' ? w : d) * 0.56);
    const sy = Math.min(H - 0.62, 2.36);
    if (opp === 'n') v.plane(groups.n, sw, sw * 0.275, signMat, w / 2, sy, T + 0.03, { cast: false });
    else if (opp === 's') v.plane(groups.s, sw, sw * 0.275, signMat, w / 2, sy, d - T - 0.03, { ry: PI, cast: false });
    else if (opp === 'w') v.plane(groups.w, sw, sw * 0.275, signMat, T + 0.03, sy, d / 2, { ry: PI / 2, cast: false });
    else v.plane(groups.e, sw, sw * 0.275, signMat, w - T - 0.03, sy, d / 2, { ry: -PI / 2, cast: false });

    // ------------------------------ 家具 ------------------------------
    const wood = K.toon(t.wood);
    const lightWood = K.toon(t.accent);
    const soft = K.toon(t.trim);
    for (const p of r.props) {
      if (!p.solid) continue;
      const x0 = p.x, x1 = p.x + p.w, z0 = p.z, z1 = p.z + p.d;
      const y1 = Math.min(p.h, H - 0.2);
      switch (p.type) {
        case 'counter': {
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
          v.box(g, x0 - 0.06, x1 + 0.06, y1, y1 + 0.1, z0 - 0.06, z1 + 0.06, lightWood, { cast: false });
          v.plane(g, p.w * 0.8, 0.16, K.glow(t.accent, 0.6), (x0 + x1) / 2, y1 * 0.55, z1 + 0.012, { cast: false });
          for (let i = 0; i < 3; i++) {
            const bx = x0 + 0.8 + i * (p.w - 1.6) / 2;
            v.cyl(g, bx, y1 + 0.1, y1 + 0.28, (z0 + z1) / 2, 0.16, 0.2, K.toon(0xf6ead2), { cast: false });
          }
          break;
        }
        case 'desk': {
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
          v.box(g, x0 - 0.04, x1 + 0.04, y1, y1 + 0.06, z0 - 0.06, z1 + 0.06, K.toon(0x1b2540), { cast: false });
          for (let i = 0; i < 3; i++) {
            const sx = x0 + 0.9 + i * (p.w - 1.8) / 2;
            v.box(g, sx - 0.42, sx + 0.42, y1 + 0.06, y1 + 0.68, z0 + 0.22, z0 + 0.3, K.toon(0x101830), { cast: false });
            v.plane(g, 0.76, 0.54, K.glow(t.accent, 0.9), sx, y1 + 0.38, z0 + 0.31, { cast: false });
            v.box(g, sx - 0.3, sx + 0.3, y1 + 0.06, y1 + 0.1, z0 + 0.55, z0 + 0.75, K.toon(0x2b3655), { cast: false });
          }
          break;
        }
        case 'shelf': {
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
          for (let i = 1; i <= 3; i++) {
            const sy2 = y1 * i / 4;
            v.box(g, x0 - 0.03, x1 + 0.03, sy2, sy2 + 0.06, z1 - 0.02, z1 + 0.08, lightWood, { cast: false });
            for (let j = 0; j < 5; j++) {
              const bx = x0 + 0.4 + j * (p.w - 0.8) / 4;
              v.box(g, bx - 0.2, bx + 0.2, sy2 + 0.06, sy2 + 0.34, z0 + 0.2, z0 + 0.62,
                K.toon(j % 2 ? 0xe8b878 : 0xf3d9ad), { cast: false });
            }
          }
          v.plane(g, p.w * 0.9, 0.12, K.glow(t.glow, 0.6), (x0 + x1) / 2, y1 - 0.14, z1 + 0.015, { cast: false });
          break;
        }
        case 'cabinet': {
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x2e3a58));
          v.plane(g, p.w * 0.72, p.h * 0.56, K.glowMap(makePanel(['OPEN', '24H', 'RAINY'], '#142038', '#bfe6ff', accentHex), 0.95), (x0 + x1) / 2, y1 * 0.55, z1 + 0.015, { cast: false });
          v.box(g, x0 - 0.05, x1 + 0.05, y1, y1 + 0.08, z0 - 0.05, z1 + 0.05, trim, { cast: false });
          break;
        }
        case 'board': {
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x17203a));
          const lines = r.id === 'stationhall'
            ? ['Y01 夜班慢车', '1 站台 · 约 12 分', '西道口 · 南站']
            : r.id === 'metro' ? ['1 号线 · 末班 00:40', '雨夜镇 → 雾灯镇', '旧码头 · 唱片行']
            : r.id === 'innlobby' ? ['雨夜旅社', '302 空房', '热水 24H'] : ['通宵套餐', '22:00 - 08:00', '自助咖啡'];
          v.plane(g, p.w * 0.9, 0.9, K.glowMap(makePanel(lines, '#101a30', '#cfe6ff', accentHex), 1.05), (x0 + x1) / 2, Math.min(0.86, y1 - 0.5), z1 + 0.02, { cast: false });
          break;
        }
        case 'sofa': {
          v.box(g, x0, x1, 0, y1 * 0.7, z0, z1, soft);
          v.box(g, x0, x1, y1 * 0.7, y1, z0, z0 + 0.26, soft);
          v.box(g, x0, x0 + 0.22, y1 * 0.5, y1, z0, z1, soft, { cast: false });
          v.box(g, x1 - 0.22, x1, y1 * 0.5, y1, z0, z1, soft, { cast: false });
          break;
        }
        case 'bench': {
          v.box(g, x0, x1, 0, 0.16, z0, z1, wood);
          v.box(g, x0, x1, 0.16, y1, z0, z0 + 0.14, wood);
          for (const lx of [x0 + 0.2, x1 - 0.2]) v.box(g, lx - 0.08, lx + 0.08, 0, 0.16, z0 + 0.1, z1 - 0.1, dark, { cast: false });
          break;
        }
        case 'stool': {
          v.cyl(g, (x0 + x1) / 2, y1 - 0.12, y1, (z0 + z1) / 2, 0.34, 0.34, lightWood, { cast: false });
          v.cyl(g, (x0 + x1) / 2, 0, y1 - 0.12, (z0 + z1) / 2, 0.08, 0.08, dark, { cast: false });
          break;
        }
        case 'table': {
          v.box(g, x0, x1, y1 - 0.1, y1, z0, z1, wood);
          for (const lx of [x0 + 0.14, x1 - 0.14]) for (const lz of [z0 + 0.14, z1 - 0.14]) {
            v.box(g, lx - 0.06, lx + 0.06, 0, y1 - 0.1, lz - 0.06, lz + 0.06, dark, { cast: false });
          }
          v.cyl(g, (x0 + x1) / 2, y1, y1 + 0.22, (z0 + z1) / 2, 0.12, 0.16, K.toon(0xf6ead2), { cast: false });
          break;
        }
        case 'crate': {
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
          v.box(g, x0 - 0.02, x1 + 0.02, y1 - 0.05, y1 + 0.03, z0 - 0.02, z1 + 0.02, lightWood, { cast: false });
          v.plane(g, p.w * 0.7, p.h * 0.4, K.glow(t.accent, 0.35), (x0 + x1) / 2, y1 * 0.5, z1 + 0.012, { cast: false });
          break;
        }
        case 'plant': {
          v.cyl(g, (x0 + x1) / 2, 0, y1 * 0.55, (z0 + z1) / 2, 0.3, 0.22, wood, { cast: false });
          v.ico(g, (x0 + x1) / 2, y1 * 0.8, (z0 + z1) / 2, 0.44, K.toon(0x4a8f6b), { cast: false });
          break;
        }
        // ---------------- 南岸新区新家具：卡拉OK / 天台 / 地铁站 ----------------
        case 'stage': {
          // 小舞台：深色台面 + 霓虹包边 + 中央立麦
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x3a2a5c));
          v.box(g, x0 - 0.04, x1 + 0.04, y1, y1 + 0.05, z0 - 0.04, z1 + 0.04, K.toon(0xff7ad9), { cast: false });
          v.plane(g, p.w - 0.5, 0.08, K.glow(t.accent, 0.85), (x0 + x1) / 2, y1 + 0.055, z1 + 0.03, { cast: false });
          v.cyl(g, (x0 + x1) / 2, y1 + 0.05, y1 + 0.68, (z0 + z1) / 2, 0.05, 0.11, K.toon(0x2b2540), { cast: false });
          v.ico(g, (x0 + x1) / 2, y1 + 0.78, (z0 + z1) / 2, 0.12, K.toon(0xdfe6ff), { cast: false });
          break;
        }
        case 'screen': {
          // 点歌大屏：深色外框 + 发光歌词
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x141a30));
          const kScr = makeSign('♪ 雨夜点唱', '正在播放 · 下一首：河堤晚风', '#1a1038', '#ffd9ff', accentHex);
          v.plane(g, p.w * 0.94, p.h * 0.86, K.glowMap(kScr, 1.15), (x0 + x1) / 2, p.h * 0.55, z1 + 0.02, { cast: false });
          break;
        }
        case 'speaker': {
          // 音箱：深色箱体 + 两个发光振膜
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x1a1730));
          for (const ry of [y1 * 0.3, y1 * 0.68]) {
            v.box(g, x0 + 0.1, x1 - 0.1, ry - 0.16, ry + 0.16, z1, z1 + 0.02, K.toon(0x2b2548), { cast: false });
            v.plane(g, 0.24, 0.24, K.glow(t.glow, 0.5), (x0 + x1) / 2, ry, z1 + 0.03, { cast: false });
          }
          break;
        }
        case 'mic': {
          // 立麦
          v.cyl(g, (x0 + x1) / 2, 0, 0.06, (z0 + z1) / 2, 0.2, 0.24, K.toon(0x232238), { cast: false });
          v.rod(g, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, (x0 + x1) / 2, y1, (z0 + z1) / 2, 0.03, K.toon(0xb9c2e6), { cast: false });
          v.ico(g, (x0 + x1) / 2, y1 + 0.07, (z0 + z1) / 2, 0.1, K.toon(0xe6ecff), { cast: false });
          v.glowSprite(g, (x0 + x1) / 2, y1 + 0.1, (z0 + z1) / 2, 0.5, 0.5, t.glow, 0.35, 2);
          break;
        }
        case 'tank': {
          // 屋顶水塔：圆柱罐体 + 锥顶 + 支架
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rr = Math.min(p.w, p.d) * 0.46;
          v.cyl(g, cx, y1 - 0.4, y1, cz, rr * 0.9, rr, K.toon(0x8d7a66));
          v.cyl(g, cx, y1, y1 + 0.48, cz, 0.05, rr * 0.96, K.toon(0x5f5348));
          for (const dx of [-rr * 0.7, rr * 0.7]) for (const dz of [-rr * 0.7, rr * 0.7]) {
            v.box(g, cx + dx - 0.05, cx + dx + 0.05, 0, y1 - 0.4, cz + dz - 0.05, cz + dz + 0.05, K.toon(0x3a3550), { cast: false });
          }
          v.box(g, cx - rr - 0.05, cx + rr + 0.05, y1 - 0.04, y1 + 0.02, cz - rr - 0.05, cz + rr + 0.05, K.toon(0x3a3550), { cast: false });
          break;
        }
        case 'ac': {
          // 空调外机：箱体 + 风扇格栅
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0xcfd6e4));
          v.box(g, x0 + 0.06, x1 - 0.06, 0.08, y1 - 0.08, z1, z1 + 0.02, K.toon(0x8f9bb4), { cast: false });
          v.cyl(g, (x0 + x1) / 2, y1 * 0.15, y1 * 0.75, z1 + 0.025, 0.02, 0.02, K.toon(0x6b7791), { cast: false });
          v.plane(g, 0.3, 0.3, K.glow(t.accent, 0.35), (x0 + x1) / 2, y1 * 0.5, z1 + 0.03, { cast: false });
          break;
        }
        case 'planter': {
          // 花箱：木箱 + 一排绿植和小花
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
          v.box(g, x0 - 0.03, x1 + 0.03, y1 - 0.04, y1 + 0.02, z0 - 0.03, z1 + 0.03, lightWood, { cast: false });
          for (let i = 0; i < 4; i++) {
            const fx = x0 + 0.3 + i * (p.w - 0.6) / 3;
            v.ico(g, fx, y1 + 0.2, (z0 + z1) / 2, 0.22, K.toon(i % 2 ? 0x4a8f6b : 0x3f7d5e), { cast: false });
            v.ico(g, fx + 0.08, y1 + 0.34, (z0 + z1) / 2 + 0.05, 0.08, K.toon(i % 2 ? 0xffc7e0 : 0xffe08a), { cast: false });
          }
          break;
        }
        case 'neon': {
          // 霓虹灯牌：发光招牌 + 背板
          v.box(g, x0 - 0.05, x1 + 0.05, 0, y1 + 0.1, z0, z1, K.toon(0x1b1738));
          const neonMat = K.glowMap(makeSign(p.text || '雨夜天台', 'ROOFTOP · 24H', '#1a1436', '#ffe8ff', '#ff7ad9', 640, 176), 1.25);
          v.plane(g, p.w, p.h * 0.9, neonMat, (x0 + x1) / 2, y1 * 0.55, z1 + 0.03, { cast: false });
          break;
        }
        case 'scope': {
          // 天台望远镜：三脚架 + 倾斜镜筒
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          for (const [dx, dz] of [[-0.16, -0.14], [0.16, -0.14], [0, 0.18]]) {
            v.rod(g, cx, y1 * 0.55, cz, cx + dx, 0, cz + dz, 0.025, K.toon(0x3a3550));
          }
          v.rod(g, cx - 0.28, y1 * 0.86, cz - 0.22, cx + 0.28, y1 * 1.02, cz + 0.22, 0.09, K.toon(0x4b5a80));
          v.rod(g, cx + 0.28, y1 * 1.02, cz + 0.22, cx + 0.36, y1 * 1.05, cz + 0.28, 0.12, K.toon(0xb9c6e6));
          v.glowSprite(g, cx + 0.37, y1 * 1.06, cz + 0.29, 0.5, 0.5, t.glow, 0.35, 2);
          break;
        }
        case 'lights': {
          // 天台灯串：横杆 + 一排暖灯
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          v.box(g, x0, x1, y1 - 0.04, y1 + 0.02, cz - 0.04, cz + 0.04, K.toon(0x2b2540), { cast: false });
          for (let i = 0; i < 6; i++) {
            const lx = x0 + 0.3 + i * (p.w - 0.6) / 5;
            v.ico(g, lx, y1 - 0.16, cz, 0.07, K.glow(0xffd98a, 0.9), { cast: false });
            v.glowSprite(g, lx, y1 - 0.16, cz, 0.6, 0.6, 0xffd98a, 0.3, 2);
          }
          break;
        }
        case 'tvm': {
          // 自动售票机：深蓝机箱 + 发光触摸屏 + 出票口
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x2c3b66));
          v.plane(g, p.w * 0.72, p.h * 0.42, K.glowMap(makePanel(['售票 TICKET', '单程 · 纪念票', '末班 00:40'], '#0e1a36', '#bfe4ff', accentHex), 1.0), (x0 + x1) / 2, y1 * 0.68, z1 + 0.02, { cast: false });
          v.box(g, x0 + 0.16, x1 - 0.16, y1 * 0.3, y1 * 0.38, z1, z1 + 0.04, K.toon(0x101830), { cast: false });
          v.plane(g, p.w * 0.5, 0.06, K.glow(t.accent, 0.7), (x0 + x1) / 2, y1 * 0.34, z1 + 0.045, { cast: false });
          break;
        }
        case 'gate': {
          // 进站闸机：机身 + 顶部指示灯 + 通道箭头
          v.box(g, x0, x1, 0, y1, z0, z1, K.toon(0x8fa0c4));
          v.box(g, x0 - 0.03, x1 + 0.03, y1 - 0.08, y1 + 0.02, z0 - 0.03, z1 + 0.03, K.toon(0x2c3b66), { cast: false });
          v.plane(g, p.w * 0.6, 0.1, K.glow(0x7fd6ff, 0.8), (x0 + x1) / 2, y1 - 0.18, z1 + 0.02, { cast: false });
          v.glowSprite(g, (x0 + x1) / 2, y1 + 0.05, (z0 + z1) / 2, 0.8, 0.8, 0x7fd6ff, 0.22, 2);
          break;
        }
        default:
          v.box(g, x0, x1, 0, y1, z0, z1, wood);
      }
    }

    // 房间里飘一点暖色光斑
    for (let i = 0; i < 3; i++) {
      v.glowSprite(g, w * (0.25 + i * 0.25), 0.12, d * (0.35 + (i % 2) * 0.3), 1.6, 1.1, t.glow, 0.08, 2);
    }

    v.interiorRooms.set(r.id, { group: g, room: r });
  }

  // ------------------------------ 街上的门口地垫（真实门洞外侧） ------------------------------
  for (const r of INTERIORS) {
    const { x, y } = r.outside;
    const alongX = r.door.side === 'N' || r.door.side === 'S';
    const hw = alongX ? r.door.w * 0.62 : 0.42;
    const hd = alongX ? 0.42 : r.door.w * 0.62;
    v.box(S, x - hw, x + hw, 0.03, 0.065, y - hd, y + hd,
      K.glow(r.theme.accent, 0.42), { cast: false, receive: false, order: 2 });
    v.glowSprite(S, x, 0.09, y, alongX ? 3.0 : 2.2, alongX ? 2.2 : 3.0, r.theme.glow, 0.16, 2);
  }
}
