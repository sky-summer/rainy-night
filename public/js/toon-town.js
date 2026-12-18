// 雨夜便利店 · 小镇扩建区（广场 / 商铺 / 公园 / 地铁口）
// 与街区共用同一个 THREE.Scene 与同一套三渲二材质：全部是程序化几何 + 画布贴图，无外部资源。
// 碰撞体与互动点坐标和 shared/world.js 保持一致。

import * as THREE from '/vendor/three.module.js';
import { INTERIOR_BY_ID, BUS_LINES } from '/shared/world.js';

const PI = Math.PI;
const TAU = Math.PI * 2;

function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function tiledMat(v, canvas, rx, rz, opts) {
  const t = v.kit.tex(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, rz);
  return v.kit.toonMap(t, opts);
}

function makeAsphalt() {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#18213a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 1.6 + 0.4;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(120,150,210,.07)' : 'rgba(4,8,20,.16)';
      g.fillRect(x, y, r, r);
    }
    g.strokeStyle = 'rgba(8,12,28,.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

function makePlazaTile() {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#2a3453';
    g.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let iy = 0; iy < n; iy++) {
      for (let ix = 0; ix < n; ix++) {
        const tint = (ix + iy) % 2 ? '#2b3555' : '#33405f';
        g.fillStyle = tint;
        g.fillRect(ix * s + 2, iy * s + 2, s - 4, s - 4);
        if ((ix * 7 + iy * 3) % 5 === 0) {
          g.fillStyle = 'rgba(140,170,225,.07)';
          g.fillRect(ix * s + 6, iy * s + 6, s - 12, s - 12);
        }
      }
    }
    g.strokeStyle = '#1b2440';
    g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(170,200,255,.10)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
}

function makeGrass() {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#173a32';
    g.fillRect(0, 0, w, h);
    const cols = ['#1e463c', '#215044', '#14322b', '#1a4036'];
    for (let i = 0; i < 520; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      g.strokeStyle = cols[i % cols.length];
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (Math.random() - 0.5) * 4, y - 2 - Math.random() * 3);
      g.stroke();
    }
    for (let i = 0; i < 20; i++) {
      g.fillStyle = 'rgba(255,220,150,.20)';
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, 1.4, 0, TAU);
      g.fill();
    }
  });
}

function makePond() {
  return canvasOf(512, 256, (g, w, h) => {
    const lg = g.createLinearGradient(0, 0, w, h);
    lg.addColorStop(0, '#0f2c4c');
    lg.addColorStop(0.5, '#143a62');
    lg.addColorStop(1, '#0d2744');
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, TAU);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 18; i++) {
      const cx = Math.random() * w, cy = Math.random() * h;
      const r = 12 + Math.random() * 46;
      g.strokeStyle = `rgba(160,205,255,${0.06 + Math.random() * 0.1})`;
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(cx, cy, r, r * 0.42, 0, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const cx = 60 + Math.random() * (w - 120), cy = 50 + Math.random() * (h - 100);
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, 34);
      rg.addColorStop(0, 'rgba(255,214,150,.35)');
      rg.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = rg;
      g.fillRect(cx - 36, cy - 36, 72, 72);
    }
    g.restore();
    g.strokeStyle = 'rgba(170,200,235,.28)';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, TAU);
    g.stroke();
  });
}

function makeSign(w, h, bg, main, sub, fg, accent, border) {
  return canvasOf(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const rg = g.createLinearGradient(0, 0, 0, h);
    rg.addColorStop(0, 'rgba(255,255,255,.10)');
    rg.addColorStop(1, 'rgba(0,0,0,.16)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = border || accent;
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = accent;
    g.shadowBlur = 16;
    g.fillStyle = fg;
    const hasSub = Boolean(sub);
    const mfs = Math.round(h * (hasSub ? 0.44 : 0.56));
    g.font = `800 ${mfs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
    g.fillText(main, w / 2, hasSub ? h * 0.40 : h * 0.52);
    if (hasSub) {
      g.shadowBlur = 8;
      g.fillStyle = accent;
      g.font = `600 ${Math.round(h * 0.18)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      g.fillText(sub, w / 2, h * 0.76);
    }
  });
}

function makeRiver() {
  return canvasOf(512, 1024, (g, w, h) => {
    const lg = g.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, '#0a1a34');
    lg.addColorStop(0.5, '#12305a');
    lg.addColorStop(1, '#0b1e3c');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    // 横向水波
    for (let i = 0; i < 300; i++) {
      const y = Math.random() * h, x = Math.random() * w, len = 16 + Math.random() * 78;
      g.strokeStyle = Math.random() < 0.76
        ? `rgba(120,170,235,${0.05 + Math.random() * 0.1})`
        : `rgba(255,214,150,${0.05 + Math.random() * 0.08})`;
      g.lineWidth = 1.4 + Math.random() * 2.2;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + len * 0.3, y - 4, x + len * 0.6, y + 4, x + len, y);
      g.stroke();
    }
    // 倒影光斑（暖 / 粉 / 冷）
    const cols = ['rgba(255,196,120,.17)', 'rgba(255,130,200,.10)', 'rgba(130,200,255,.12)'];
    for (let i = 0; i < 24; i++) {
      const rx = Math.random() * w, ry = Math.random() * h, rw = 26 + Math.random() * 86;
      const rg = g.createRadialGradient(rx, ry, 0, rx, ry, rw);
      rg.addColorStop(0, cols[i % cols.length]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.translate(rx, ry); g.scale(1, 0.22); g.translate(-rx, -ry);
      g.fillStyle = rg;
      g.fillRect(rx - rw, ry - rw, rw * 2, rw * 2);
      g.restore();
    }
  });
}

function makePlanks() {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#3b2f33';
    g.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      g.fillStyle = r % 2 ? '#46373b' : '#3b2f35';
      g.fillRect(0, r * rh + 1, w, rh - 2);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,14,18' : '130,108,118'},${0.08 + Math.random() * 0.1})`;
        g.lineWidth = 1;
        const y = r * rh + 3 + Math.random() * (rh - 6);
        const x0 = Math.random() * w;
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 20 + Math.random() * 60, y); g.stroke();
      }
      g.fillStyle = 'rgba(12,10,18,.55)';
      g.fillRect(0, r * rh, w, 1.6);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = 'rgba(170,195,240,.07)';
        g.fillRect(Math.random() * w, r * rh + 3, 22 + Math.random() * 50, 2);
      }
    }
    for (let r = 0; r < rows; r++) {
      const x = (((r * 73 + 40) % w) + w) % w;
      g.fillStyle = 'rgba(12,10,18,.45)';
      g.fillRect(x, r * rh, 1.5, rh);
    }
  });
}

function makeStripe2(a, b) {
  return canvasOf(64, 64, (g, w, h) => {
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let x = -h; x < w + h; x += 16) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 8, 0); g.lineTo(x + 8 + h, h); g.lineTo(x + h, h);
      g.closePath(); g.fill();
    }
  });
}

function makePoster(title, sub, c1, c2, accent, fg) {
  return canvasOf(256, 384, (g, w, h) => {
    const lg = g.createLinearGradient(0, 0, 0, h);
    lg.addColorStop(0, c1);
    lg.addColorStop(1, c2);
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    // 抽象雨夜：月亮 / 斜雨 / 城市剪影
    g.fillStyle = accent;
    g.globalAlpha = 0.85;
    g.beginPath(); g.arc(w * 0.68, h * 0.27, 44, 0, TAU); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(220,235,255,.26)';
    g.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const x = Math.random() * w, y = Math.random() * h * 0.72;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9, y + 22); g.stroke();
    }
    g.fillStyle = 'rgba(6,10,24,.82)';
    for (let i = 0; i < 6; i++) {
      const bx = i * 44 + Math.random() * 8, bh = 46 + Math.random() * 84;
      g.fillRect(bx, h - bh, 38, bh);
      g.fillStyle = 'rgba(255,214,150,.85)';
      for (let k = 0; k < 3; k++) if (Math.random() < 0.6) g.fillRect(bx + 7 + k * 10, h - bh + 12 + Math.random() * 20, 5, 7);
      g.fillStyle = 'rgba(6,10,24,.82)';
    }
    g.textAlign = 'center';
    g.fillStyle = fg;
    g.font = '800 42px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
    g.fillText(title, w / 2, h - 64);
    g.fillStyle = accent;
    g.font = '600 17px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText(sub, w / 2, h - 34);
    g.strokeStyle = 'rgba(255,240,210,.55)';
    g.lineWidth = 5;
    g.strokeRect(6, 6, w - 12, h - 12);
  });
}

function makeVertSign(text, bg, fg, accent) {
  return canvasOf(96, 384, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const rg = g.createLinearGradient(0, 0, 0, h);
    rg.addColorStop(0, 'rgba(255,255,255,.10)');
    rg.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = accent;
    g.lineWidth = 5;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = accent;
    g.shadowBlur = 14;
    g.fillStyle = fg;
    const chars = [...text];
    const step = (h - 40) / chars.length;
    g.font = `800 ${Math.min(54, Math.round(step * 0.78))}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
    chars.forEach((ch, i) => g.fillText(ch, w / 2, 20 + step * (i + 0.5)));
  });
}

// ---------------- 南延生活区 / N24 公交专用贴图 ----------------
const FONT_CJK = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// 公交总站发车信息屏
function makeDeparture() {
  return canvasOf(512, 208, (g, w, h) => {
    g.fillStyle = '#081422';
    g.fillRect(0, 0, w, h);
    const hg = g.createLinearGradient(0, 0, 0, 44);
    hg.addColorStop(0, '#17345c');
    hg.addColorStop(1, '#0e2240');
    g.fillStyle = hg;
    g.fillRect(0, 0, w, 44);
    g.fillStyle = '#ffcf5c';
    g.font = `800 24px ${FONT_CJK}`;
    g.textBaseline = 'middle';
    g.fillText('雨夜公交 · 发车信息', 18, 23);
    g.fillStyle = '#9fc6ff';
    g.font = '700 15px "Consolas","Courier New",monospace';
    g.textAlign = 'right';
    g.fillText('DEPARTURES', w - 18, 24);
    g.textAlign = 'left';
    const rows = [
      ['N24', '夜班环线', '23:35', '候车中'],
      ['N24', '夜班环线', '00:05', '候车中'],
      ['N24', '夜班环线', '00:35', '候车中'],
      ['N12', '末班夜车', '02:30', '雨夜照常'],
    ];
    rows.forEach((r, i) => {
      const y = 66 + i * 34;
      g.fillStyle = i % 2 ? 'rgba(30,60,100,.28)' : 'rgba(20,40,72,.28)';
      g.fillRect(10, y - 14, w - 20, 28);
      g.fillStyle = '#ffcf5c';
      g.font = '800 21px "Consolas","Courier New",monospace';
      g.fillText(r[0], 22, y);
      g.fillStyle = '#e8f2ff';
      g.font = `700 20px ${FONT_CJK}`;
      g.fillText(r[1], 96, y);
      g.fillStyle = '#9fffc8';
      g.font = '800 22px "Consolas","Courier New",monospace';
      g.fillText(r[2], 278, y);
      g.fillStyle = '#8fd0ff';
      g.font = `700 18px ${FONT_CJK}`;
      g.fillText(r[3], 396, y);
    });
    g.fillStyle = 'rgba(255,200,110,.10)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.strokeStyle = '#3f6aa8';
    g.lineWidth = 5;
    g.strokeRect(3, 3, w - 6, h - 6);
  });
}

// 站亭线路牌
function makeBusPanel(name, idx = 0) {
  return canvasOf(256, 320, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1a3a78');
    bg.addColorStop(1, '#0c1c40');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffc45c';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    // 顶部线路号
    g.fillStyle = '#ffc45c';
    roundRectPath(g, 22, 20, 92, 54, 12);
    g.fill();
    g.fillStyle = '#10203f';
    g.font = '900 32px "Consolas","Courier New",monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N24', 68, 48);
    g.fillStyle = '#eaf3ff';
    g.textAlign = 'left';
    g.font = `800 24px ${FONT_CJK}`;
    g.fillText('夜班环线', 126, 38);
    g.fillStyle = '#9fc6ff';
    g.font = '700 14px "Consolas","Courier New",monospace';
    g.fillText('NIGHT LOOP · 24H', 126, 62);
    // 本站站名
    g.fillStyle = '#7fb0e8';
    g.textAlign = 'center';
    g.font = `700 17px ${FONT_CJK}`;
    g.fillText('本 站  ·  STOP', w / 2, 112);
    g.fillStyle = '#ffffff';
    g.font = `900 ${name.length > 5 ? 34 : 40}px ${FONT_CJK}`;
    g.fillText(name, w / 2, 156);
    // 六站线路点
    g.strokeStyle = 'rgba(160,200,255,.45)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(36, 216); g.lineTo(w - 36, 216); g.stroke();
    for (let i = 0; i < 6; i++) {
      const x = 36 + (i * (w - 72)) / 5;
      if (i === idx) {
        g.fillStyle = '#ffc45c';
        g.beginPath(); g.arc(x, 216, 12, 0, TAU); g.fill();
        g.fillStyle = '#10203f';
        g.font = '800 13px "Consolas","Courier New",monospace';
        g.fillText('本站', x, 240);
      } else {
        g.fillStyle = '#9fc6ff';
        g.beginPath(); g.arc(x, 216, 6, 0, TAU); g.fill();
      }
    }
    g.fillStyle = '#d7e6ff';
    g.font = `700 17px ${FONT_CJK}`;
    g.fillText('每 7 分钟一班 · 末班 02:30', w / 2, 284);
  });
}

// 站牌灯箱
function makeBusStopSign(name) {
  return canvasOf(128, 184, (g, w, h) => {
    g.fillStyle = '#1d4e9e';
    roundRectPath(g, 3, 3, w - 6, h - 6, 14);
    g.fill();
    g.strokeStyle = '#e8f2ff';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#f3f9ff';
    g.beginPath(); g.arc(w / 2, 42, 24, 0, TAU); g.fill();
    g.fillStyle = '#1d4e9e';
    g.font = '900 17px "Consolas","Courier New",monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BUS', w / 2, 42);
    g.fillStyle = '#eaf4ff';
    g.font = `800 ${name.length > 6 ? 16 : 19}px ${FONT_CJK}`;
    g.fillText(name, w / 2, 86);
    g.fillStyle = '#ffd166';
    g.font = '800 24px "Consolas","Courier New",monospace';
    g.fillText('N24', w / 2, 120);
    g.fillStyle = '#d5e6ff';
    g.font = `700 12px ${FONT_CJK}`;
    g.fillText('夜班环线', w / 2, 142);
    g.font = '700 11px "Consolas","Courier New",monospace';
    g.fillText('末班 02:30', w / 2, 162);
  });
}

// 车头 LED 目的地屏
function makeBusDest() {
  return canvasOf(256, 56, (g, w, h) => {
    g.fillStyle = '#0a1120';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb347';
    g.font = `800 25px ${FONT_CJK}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ff9a2e';
    g.shadowBlur = 10;
    g.fillText('N24 夜班环线', w / 2, 29);
    g.strokeStyle = '#ffb347';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
  });
}

// 车身侧面线路标
function makeBusSide(name) {
  return canvasOf(320, 64, (g, w, h) => {
    g.fillStyle = '#f0e6cf';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#23636e';
    roundRectPath(g, 6, 8, 78, 48, 10);
    g.fill();
    g.fillStyle = '#ffe6a8';
    g.font = '900 26px "Consolas","Courier New",monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N24', 45, 33);
    g.fillStyle = '#1c3b44';
    g.textAlign = 'left';
    g.font = `800 26px ${FONT_CJK}`;
    g.fillText(name, 98, 29);
    g.fillStyle = '#7c5a2c';
    g.font = '700 13px "Consolas","Courier New",monospace';
    g.fillText('RAINY NIGHT TRANSIT', 99, 51);
  });
}

// 镇公所钟面
function makeClockFace() {
  return canvasOf(160, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f6ebd0';
    g.beginPath(); g.arc(w / 2, h / 2, 74, 0, TAU); g.fill();
    g.strokeStyle = '#c9a25c';
    g.lineWidth = 8;
    g.beginPath(); g.arc(w / 2, h / 2, 70, 0, TAU); g.stroke();
    g.strokeStyle = '#2a2a3c';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.lineWidth = i % 3 === 0 ? 5 : 3;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * 56, h / 2 + Math.sin(a) * 56);
      g.lineTo(w / 2 + Math.cos(a) * 64, h / 2 + Math.sin(a) * 64);
      g.stroke();
    }
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(-PI / 2 - 0.9) * 34, h / 2 + Math.sin(-PI / 2 - 0.9) * 34); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(-PI / 3) * 50, h / 2 + Math.sin(-PI / 3) * 50); g.stroke();
    g.fillStyle = '#c9a25c';
    g.beginPath(); g.arc(w / 2, h / 2, 7, 0, TAU); g.fill();
  });
}

// 诊所绿十字
function makeCrossSign() {
  return canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#ecfbf5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2fd690';
    roundRectPath(g, 48, 16, 32, 96, 6); g.fill();
    roundRectPath(g, 16, 48, 96, 32, 6); g.fill();
    g.strokeStyle = '#a8f5d6';
    g.lineWidth = 5;
    g.strokeRect(4, 4, w - 8, h - 8);
  });
}

// 加油站价格牌
function makeGasPrice() {
  return canvasOf(256, 320, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b2440');
    bg.addColorStop(1, '#0c1024');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0a53a';
    g.fillRect(0, 0, w, 62);
    g.fillStyle = '#20160a';
    g.font = `900 27px ${FONT_CJK}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('雨夜加油站', w / 2, 32);
    const rows = [['92#', '7.85'], ['95#', '8.32'], ['0#', '7.56']];
    rows.forEach((r, i) => {
      const y = 112 + i * 62;
      g.fillStyle = '#ffd166';
      g.font = '800 26px "Consolas","Courier New",monospace';
      g.textAlign = 'left';
      g.fillText(r[0], 26, y);
      g.fillStyle = '#f2f7ff';
      g.font = '800 38px "Consolas","Courier New",monospace';
      g.textAlign = 'right';
      g.fillText(r[1], w - 26, y - 2);
      g.strokeStyle = 'rgba(150,180,240,.28)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(18, y + 30); g.lineTo(w - 18, y + 30); g.stroke();
    });
    g.fillStyle = '#8fe6ff';
    g.font = `700 18px ${FONT_CJK}`;
    g.textAlign = 'center';
    g.fillText('24H 自助加油 · 雨夜照常', w / 2, 292);
    g.strokeStyle = '#ffb85c';
    g.lineWidth = 5;
    g.strokeRect(4, 4, w - 8, h - 8);
  });
}

// 理发店转灯斜条纹
function makeBarberPole() {
  return canvasOf(64, 128, (g, w, h) => {
    g.fillStyle = '#f5f0e6';
    g.fillRect(0, 0, w, h);
    const cols = ['#c93b3b', '#3459b8'];
    for (let k = 0; k < 2; k++) {
      g.fillStyle = cols[k];
      g.save();
      g.translate(k * 32, 0);
      for (let y = -64; y < h + 64; y += 40) {
        g.beginPath();
        g.moveTo(-20, y); g.lineTo(84, y + 44); g.lineTo(84, y + 64); g.lineTo(-20, y + 20);
        g.closePath(); g.fill();
      }
      g.restore();
    }
  });
}

// 小学旗杆上的小红旗
function makeFlag() {
  return canvasOf(128, 80, (g, w, h) => {
    g.fillStyle = '#d94545';
    g.fillRect(0, 0, w, h);
    const rg = g.createLinearGradient(0, 0, w, 0);
    rg.addColorStop(0, 'rgba(255,255,255,.16)');
    rg.addColorStop(1, 'rgba(0,0,0,.12)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd95c';
    g.beginPath(); g.arc(30, 24, 9, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(52 + (i % 2) * 17, 16 + Math.floor(i / 2) * 17 + 8, 4, 0, TAU); g.fill(); }
  });
}

// ---------------- 南站铁道老仓区专用贴图 ----------------
// 红砖墙（雨夜老仓 / 老仓市集 / 消防站）
function makeBrick(base = '#6d4a44', dark = '#573937', light = '#82594f', mortar = '#3a2b2e') {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    const rows = 8, bh = h / rows, bw = 64;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2);
      for (let x = -bw; x < w + bw; x += bw) {
        const t = Math.random();
        g.fillStyle = t < 0.34 ? base : t < 0.68 ? dark : light;
        g.fillRect(x + off + 1.6, r * bh + 1.6, bw - 3.2, bh - 3.2);
        g.fillStyle = 'rgba(255,255,255,.055)';
        g.fillRect(x + off + 1.6, r * bh + 1.6, bw - 3.2, 2.2);
        g.fillStyle = 'rgba(0,0,0,.16)';
        g.fillRect(x + off + 1.6, r * bh + bh - 4.6, bw - 3.2, 3);
      }
    }
    // 雨渍与旧墙斑
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(18,12,18,${0.05 + Math.random() * 0.08})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 20 + Math.random() * 66);
    }
    for (let i = 0; i < 8; i++) {
      const gx = Math.random() * w, gy = Math.random() * h, r = 12 + Math.random() * 26;
      const rg = g.createRadialGradient(gx, gy, 0, gx, gy, r);
      rg.addColorStop(0, 'rgba(20,26,34,.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
  });
}

// 铁道道床（道砟 + 横向枕木，沿 x 平铺）
function makeRailBed() {
  return canvasOf(256, 128, (g, w, h) => {
    g.fillStyle = '#343a49'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      const v = 52 + Math.random() * 58;
      g.fillStyle = `rgba(${v},${v + 4},${v + 18},${0.28 + Math.random() * 0.36})`;
      const r = 0.7 + Math.random() * 1.9;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, TAU); g.fill();
    }
    for (let x = 6; x < w; x += 64) {
      g.fillStyle = '#2a2320'; g.fillRect(x, 14, 17, h - 28);
      g.fillStyle = 'rgba(255,205,150,.10)'; g.fillRect(x, 14, 17, 3);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 12, 14, 5, h - 28);
    }
    const lg = g.createLinearGradient(0, 0, 0, h);
    lg.addColorStop(0, 'rgba(8,12,24,.6)'); lg.addColorStop(0.2, 'rgba(8,12,24,0)');
    lg.addColorStop(0.8, 'rgba(8,12,24,0)'); lg.addColorStop(1, 'rgba(8,12,24,.6)');
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
  });
}

// 盲道砖（黄色凸点）
function makeTactile() {
  return canvasOf(64, 64, (g, w, h) => {
    g.fillStyle = '#a8833b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d2a64e';
    for (let y = 8; y < h; y += 16) {
      for (let x = 8; x < w; x += 16) {
        g.beginPath(); g.ellipse(x, y, 3.6, 4.8, 0, 0, TAU); g.fill();
      }
    }
    g.fillStyle = 'rgba(42,28,10,.28)'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
    g.fillStyle = 'rgba(255,230,170,.12)'; g.fillRect(0, 2, w, 1.4);
  });
}

// 社区篮球场（蓝灰地坪 + 白线）
function makeCourt() {
  return canvasOf(512, 256, (g, w, h) => {
    g.fillStyle = '#3c4d70'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.024})`;
      g.fillRect(Math.random() * w, Math.random() * h, 18 + Math.random() * 54, 1.6);
    }
    for (let i = 0; i < 14; i++) {
      const gx = Math.random() * w, gy = Math.random() * h, r = 16 + Math.random() * 34;
      const rg = g.createRadialGradient(gx, gy, 0, gx, gy, r);
      rg.addColorStop(0, 'rgba(122,164,224,.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(238,236,220,.86)'; g.lineWidth = 5;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h - 14); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 42, 0, TAU); g.stroke();
    for (const s of [0, 1]) {
      const x0 = s ? w - 14 - 92 : 14;
      g.strokeRect(x0, h * 0.3, 92, h * 0.4);
      g.beginPath(); g.arc(s ? w - 14 : 14, h / 2, 92, 0, TAU); g.stroke();
      g.beginPath(); g.arc(s ? w - 14 - 92 : 14 + 92, h / 2, 26, 0, TAU); g.stroke();
    }
    // 雨点水渍
    g.fillStyle = 'rgba(14,22,42,.22)';
    for (let i = 0; i < 7; i++) {
      const px = 30 + Math.random() * (w - 60), py = 26 + Math.random() * (h - 52);
      g.beginPath(); g.ellipse(px, py, 10 + Math.random() * 24, 5 + Math.random() * 10, 0, 0, TAU); g.fill();
    }
  });
}

// 沙坑（游乐角）
function makeSand() {
  return canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#6d5b44'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = 86 + Math.random() * 54;
      g.fillStyle = `rgba(${v + 10},${v},${v - 22},${0.16 + Math.random() * 0.24})`;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 0.8 + Math.random() * 1.6, 0, TAU); g.fill();
    }
    for (let i = 0; i < 5; i++) {
      const px = Math.random() * w, py = Math.random() * h;
      g.fillStyle = 'rgba(24,20,18,.16)';
      g.beginPath(); g.ellipse(px, py, 14 + Math.random() * 26, 8 + Math.random() * 12, 0, 0, TAU); g.fill();
    }
  });
}

// 水洼贴花（径向渐变 + 亮边）
function makePuddle() {
  return canvasOf(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2); g.scale(1, 0.5); g.translate(-w / 2, -h / 2);
    const rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(12,20,40,.62)');
    rg.addColorStop(0.66, 'rgba(26,42,78,.46)');
    rg.addColorStop(0.88, 'rgba(120,160,225,.34)');
    rg.addColorStop(1, 'rgba(120,160,225,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,200,250,.32)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.28, h * 0.3, 0.1, 0.3, 2.4); g.stroke();
    g.restore();
  });
}

// 路面导向箭头（白漆，透明底，默认朝北/上）
function makeArrow() {
  return canvasOf(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(228,238,255,.9)';
    g.beginPath();
    g.moveTo(64, 8); g.lineTo(100, 50); g.lineTo(76, 50); g.lineTo(76, 120);
    g.lineTo(52, 120); g.lineTo(52, 50); g.lineTo(28, 50); g.closePath(); g.fill();
  });
}

// 南站发车信息屏
function makeStationBoard() {
  return canvasOf(512, 192, (g, w, h) => {
    g.fillStyle = '#081226'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a5a8c'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffcf6a'; g.font = '700 24px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('雨夜南站 · 发车信息', 22, 28);
    g.fillStyle = '#7fa8d8'; g.font = '600 16px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('车次', 24, 66); g.fillText('终到', 160, 66); g.fillText('时刻', 300, 66); g.fillText('状态', 400, 66);
    g.strokeStyle = 'rgba(127,168,216,.32)'; g.beginPath(); g.moveTo(18, 80); g.lineTo(w - 18, 80); g.stroke();
    const rows = [
      ['Y01', '西道口', '00:35', '候车中'],
      ['Y01', '西道口', '01:20', '正点'],
      ['货 4102', '河湾', '03:10', '通过'],
    ];
    rows.forEach((r, i) => {
      const y = 104 + i * 28;
      g.fillStyle = i === 0 ? '#ffd27a' : '#9fb6d8';
      g.font = '600 18px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(r[0], 24, y); g.fillText(r[1], 160, y); g.fillText(r[2], 300, y);
      g.fillStyle = i === 0 ? '#8fe6a8' : '#7f96b8';
      g.fillText(r[3], 400, y);
    });
  });
}

// 绿皮慢车车身腰线 + 线路字样
function makeTrainSide(name) {
  return canvasOf(512, 96, (g, w, h) => {
    g.fillStyle = '#e9dcc3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2d5548'; g.fillRect(0, 0, w, 40);
    g.fillStyle = '#b5483f'; g.fillRect(0, 46, w, 6);
    g.fillStyle = '#f1e6cf'; g.fillRect(0, 54, w, h - 54);
    g.fillStyle = '#efe3ca';
    g.font = '700 24px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${name} · RAINY NIGHT LOCAL`, w / 2, 74);
  });
}

// 车头 LED 目的地屏
function makeTrainDest() {
  return canvasOf(256, 64, (g, w, h) => {
    g.fillStyle = '#070b14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffc24a';
    g.font = '800 32px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Y01 夜班慢车', w / 2, h / 2 + 2);
  });
}

// 铁道口黄黑警示牌
function makeCrossbuck() {
  return canvasOf(256, 160, (g, w, h) => {
    g.fillStyle = '#e8b93c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1b1a1a'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#1b1a1a';
    g.font = '800 44px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('小心列车', w / 2, 58);
    g.font = '700 26px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('一停 · 二看 · 三通过', w / 2, 112);
  });
}


export function buildTown(v) {
  const K = v.kit;
  const S = v.street;
  const g = new THREE.Group();
  S.add(g);
  v.townLayer = g;
  // 可进入建筑的外立面组（屋顶 / 招牌 / 橱窗 / 雨棚），玩家进屋时整体隐藏以剖开屋顶
  v.facades = {};

  // ------------------------------ 地面 ------------------------------
  // 整座小镇的沥青底（低于老街手绘地面，只露在扩建区；东延河堤码头区 + 南延生活区）
  const under = v.plane(g, 80.4, 123.6, tiledMat(v, makeAsphalt(), 19.3, 29.6), 39.3, -0.012, 61.3, { rx: -PI / 2, cast: false });
  under.receiveShadow = true;

  // 中央广场铺地
  v.plane(g, 18.4, 15.4, tiledMat(v, makePlazaTile(), 5, 4), 31.4, 0.006, 18.3, { rx: -PI / 2, cast: false });

  // 雨夜大道（x 1.3..70.3，z 26.2..29.4，东端直通码头栈桥）
  v.plane(g, 69.0, 3.2, K.toon(0x101a30), 35.8, 0.005, 27.8, { rx: -PI / 2, cast: false });
  const curbM = K.toon(0x3a476b);
  v.box(g, 1.3, 70.3, 0.0, 0.1, 26.14, 26.24, curbM, { cast: false });
  v.box(g, 1.3, 70.3, 0.0, 0.1, 29.36, 29.46, curbM, { cast: false });
  for (let x = 3.2; x < 68.6; x += 3.4) {
    if (x > 29.6 && x < 33.2) continue; // 斑马线处留白
    if (x > 50.9 && x < 54.7) continue; // 河堤区斑马线处留白
    v.box(g, x, x + 1.7, 0.008, 0.02, 27.76, 27.86, K.toon(0x8e9cc2), { cast: false, receive: false });
  }
  // 广场—公园斑马线
  for (let i = 0; i < 6; i++) {
    const z = 26.55 + i * 0.46;
    v.plane(g, 2.7, 0.26, K.toon(0xc4cfe8), 31.4, 0.012, z, { rx: -PI / 2, cast: false });
  }
  // 河堤区斑马线（连接河畔广场与河畔公园）
  for (let i = 0; i < 6; i++) {
    const z = 26.55 + i * 0.46;
    v.plane(g, 2.7, 0.26, K.toon(0xc4cfe8), 53.3, 0.012, z, { rx: -PI / 2, cast: false });
  }

  // 公园草地（x 3..39.4，z 29.8..37.3）
  v.plane(g, 36.4, 7.5, tiledMat(v, makeGrass(), 10, 2.2), 21.2, 0.005, 33.55, { rx: -PI / 2, cast: false });

  // ------------------------------ 通用小件 ------------------------------
  const frameDark = K.toon(0x2b3654);
  const wood = K.toon(0xc08a56), woodD = K.toon(0xa97545), iron = K.toon(0x2b3554);
  const stone = K.toon(0x6b7896), stoneD = K.toon(0x4e5a78);

  function mkTree(id, cx, cz, half, scale = 1) {
    // 花坛
    v.box(g, cx - half, cx + half, 0, 0.34, cz - half, cz + half, K.toon(0x4d5f8a));
    v.box(g, cx - half - 0.04, cx + half + 0.04, 0.34, 0.42, cz - half - 0.04, cz + half + 0.04, K.toon(0x62779f));
    v.box(g, cx - half + 0.1, cx + half - 0.1, 0.42, 0.43, cz - half + 0.1, cz + half - 0.1, K.toon(0x2c3858), { cast: false });
    // 树干
    v.cyl(g, cx, 0.4, 1.9 * scale, cz, 0.1 * scale, 0.14 * scale, K.toon(0x6b5a58), { seg: 12 });
    // 树冠
    const canopy = v.group(g, cx, 0, cz);
    v.propRefs[id] = canopy;
    v.ico(canopy, 0, 2.4 * scale, 0, 0.95 * scale, K.toon(0x3a8069), { detail: 1 }).scale.set(1.08, 0.9, 1.08);
    v.ico(canopy, -0.64 * scale, 2.1 * scale, 0.18 * scale, 0.66 * scale, K.toon(0x2f6c5a), { detail: 1 });
    v.ico(canopy, 0.6 * scale, 2.16 * scale, -0.24 * scale, 0.6 * scale, K.toon(0x4a8d75), { detail: 1 });
    v.ico(canopy, 0.14 * scale, 3.0 * scale, 0.1 * scale, 0.54 * scale, K.toon(0x52977e), { detail: 1 });
  }

  function mkBench(cx, cz) {
    for (const lx of [cx - 0.78, cx + 0.78]) {
      v.box(g, lx - 0.05, lx + 0.05, 0, 0.46, cz - 0.3, cz - 0.22, iron);
      v.box(g, lx - 0.05, lx + 0.05, 0, 0.46, cz + 0.14, cz + 0.22, iron);
      v.box(g, lx - 0.05, lx + 0.05, 0.42, 0.48, cz - 0.3, cz + 0.22, iron);
      v.box(g, lx - 0.045, lx + 0.045, 0.44, 1.0, cz + 0.26, cz + 0.36, iron);
    }
    for (const [a, b] of [[-0.28, -0.13], [-0.09, 0.06], [0.1, 0.25]]) {
      v.box(g, cx - 0.9, cx + 0.9, 0.46, 0.52, cz + a, cz + b, wood);
    }
    v.box(g, cx - 0.88, cx + 0.88, 0.66, 0.8, cz + 0.28, cz + 0.36, wood);
    v.box(g, cx - 0.88, cx + 0.88, 0.86, 1.0, cz + 0.32, cz + 0.4, woodD);
  }

  function mkLamp(x, z, h = 3.4) {
    v.cyl(g, x, 0, h, z, 0.07, 0.11, K.toon(0x5a6788), { seg: 10 });
    v.cyl(g, x, 0, 0.14, z, 0.17, 0.19, K.toon(0x3c4868), { seg: 12 });
    v.box(g, x - 0.22, x + 0.22, h - 0.06, h + 0.05, z - 0.22, z + 0.22, K.toon(0x3d4969));
    v.ico(g, x, h + 0.2, z, 0.2, K.glow(0xffe2ae, 1.9), { detail: 1, cast: false });
    v.glowSprite(g, x, h + 0.16, z, 2.8, 2.4, 0xffc87a, 0.5);
    v.glowPool(g, x, 0.028, z, 6.8, 6.8, 0xffb266, 0.17);
  }

  // ------------------------------ 深夜食堂（x 23.4..31.4, z 3..9） ------------------------------
  (function diner() {
    const fg = v.group(g); v.facades.diner = fg;
    const RH = INTERIOR_BY_ID.diner.roomH; // 一层室内净高：以下归室内墙体，以上保留楼体
    const x0 = 23.4, x1 = 31.4, z0 = 3.0, z1 = 9.0, h = 3.0;
    // 屋顶与出檐
    v.box(fg, x0 - 0.22, x1 + 0.22, h, h + 0.2, z0 - 0.12, z1 + 0.3, K.toon(0x3b3140));
    v.box(fg, x0 - 0.05, x1 + 0.05, h + 0.2, h + 0.44, z0 - 0.05, z1 + 0.05, K.toon(0x4a3f52));
    // 正立面基座 / 木梁
    for (const bx of [x0, 26.1, 28.7, x1 - 0.16]) {
      v.box(fg, bx, bx + 0.16, 0, h, z1, z1 + 0.08, K.toon(0x3a2a2a));
    }
    // 左暖窗
    v.box(fg, 23.8, 26.42, 0.66, 2.26, z1, z1 + 0.05, K.toon(0x33262a));
    v.plane(fg, 2.42, 1.44, K.glowMap(v.T.litWindow, 1.28), 25.11, 1.46, z1 + 0.062);
    // 右暖窗（灶台）
    v.box(fg, 28.86, 31.1, 0.86, 2.26, z1, z1 + 0.05, K.toon(0x33262a));
    v.plane(fg, 2.06, 1.24, K.glowMap(v.T.litWindow2, 1.22), 29.98, 1.56, z1 + 0.062);
    // 木门（关闭的格子门）
    // 暖帘（三片）
    for (let i = 0; i < 3; i++) {
      const nx0 = 26.82 + i * 0.46;
      v.box(fg, nx0, nx0 + 0.42, 1.72, 2.24, z1 + 0.09, z1 + 0.12, K.toon(0x2f4468));
    }
    // 招牌（暖光）
    v.box(fg, 25.85, 28.95, 2.52, 3.26, z1 + 0.02, z1 + 0.14, K.toon(0x241714));
    v.plane(fg, 2.92, 0.64, K.glowMap(makeSign(512, 128, '#2a1a16', '深夜食堂', 'MIDNIGHT DINER · OPEN', '#ffe2b0', '#ffb05c', '#c98a4b'), 1.32), 27.4, 2.89, z1 + 0.155);
    // 灯笼 ×2
    for (const lx of [26.5, 28.3]) {
      v.cyl(fg, lx, 2.24, 2.42, z1 + 0.36, 0.015, 0.015, K.toon(0x2a1c1c), { seg: 6 });
      v.ico(fg, lx, 2.08, z1 + 0.36, 0.19, K.glow(0xff8248, 1.85), { detail: 1, cast: false }).scale.set(0.9, 1.15, 0.9);
      v.glowSprite(fg, lx, 2.08, z1 + 0.52, 1.9, 1.9, 0xff8a52, 0.45);
    }
    v.glowSprite(fg, 27.4, 1.8, z1 + 1.3, 9, 4, 0xffb267, 0.2);
    v.glowPool(fg, 27.4, 0.032, 10.0, 8, 3.6, 0xffb066, 0.17);
    // 侧面小窗（东墙朝广场）
    v.plane(fg, 1.2, 0.9, K.glowMap(v.T.litWindow2, 1.2), x1 + 0.02, 1.7, 5.6, { ry: PI / 2 });
    // 屋顶排烟管
    v.cyl(fg, 29.8, h + 0.2, h + 0.95, 5.2, 0.1, 0.12, K.toon(0x9aa6bf), { seg: 10 });
    v.cyl(fg, 29.8, h + 0.95, h + 1.08, 5.2, 0.18, 0.16, K.toon(0x76839f), { seg: 10 });
  })();

  // ------------------------------ 雨夜公寓（x 33.4..49.4, z 1.5..9.5, h 7.6） ------------------------------
  (function apartment() {
    const x0 = 33.4, x1 = 49.4, z0 = 1.5, z1 = 9.5, h = 7.6;
    v.box(g, x0, x1, 0, h, z0, z1, K.toon(0x4f5a80));
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.16, z0 - 0.12, z1 + 0.12, K.toon(0x394361));
    const par = K.toon(0x5f6c96);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.16, h + 0.42, z0 - 0.12, z0 + 0.12, par);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.16, h + 0.42, z1 - 0.12, z1 + 0.12, par);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.16, h + 0.42, z0 + 0.12, z1 - 0.12, par);
    v.box(g, x1 - 0.12, x1 + 0.12, h + 0.16, h + 0.42, z0 + 0.12, z1 - 0.12, par);
    // 竖向墙面分隔
    for (const px of [38.2, 43.0, 47.8]) v.box(g, px, px + 0.14, 0, h, z1, z1 + 0.05, K.toon(0x3f4a6c));
    // 窗格：6 列 × 3 行（底层中间留给门厅）
    const colsX = [34.9, 37.5, 40.1, 42.7, 45.3, 47.9];
    const rowsY = [1.95, 4.15, 6.1];
    for (let r = 0; r < rowsY.length; r++) {
      for (let c = 0; c < colsX.length; c++) {
        const cx = colsX[c], cy = rowsY[r];
        if (r === 0 && (c === 2 || c === 3)) continue; // 门厅
        const lit = (r * 3 + c * 5 + 2) % 4 !== 0;
        v.box(g, cx - 0.85, cx + 0.85, cy - 0.72, cy + 0.72, z1, z1 + 0.04, K.toon(0x2c3654));
        if (lit) {
          const tex = (r + c) % 2 ? v.T.litWindow2 : v.T.litWindow;
          v.plane(g, 1.5, 1.24, K.glowMap(tex, 1.05 + ((r + c) % 3) * 0.12), cx, cy, z1 + 0.052);
        } else {
          v.plane(g, 1.5, 1.24, K.toon(0x1e2a44), cx, cy, z1 + 0.052, { cast: false });
        }
        // 小阳台栏杆
        if (r > 0) {
          v.box(g, cx - 0.86, cx + 0.86, cy - 0.86, cy - 0.8, z1 + 0.05, z1 + 0.34, K.toon(0x6d7a9f));
          v.box(g, cx - 0.86, cx - 0.8, cy - 0.8, cy - 0.6, z1 + 0.05, z1 + 0.34, K.toon(0x6d7a9f));
          v.box(g, cx + 0.8, cx + 0.86, cy - 0.8, cy - 0.6, z1 + 0.05, z1 + 0.34, K.toon(0x6d7a9f));
        }
      }
    }
    // 门厅（x 41.4）
    v.box(g, 40.55, 42.25, 0, 2.35, z1, z1 + 0.06, K.toon(0x27314e));
    v.plane(g, 1.2, 1.75, K.glowMap(v.T.litWindow2, 0.95), 41.4, 1.2, z1 + 0.07);
    v.box(g, 39.8, 43.0, 2.45, 2.62, z1, z1 + 0.62, K.toon(0x2c3654));
    v.box(g, 41.5, 41.82, 1.05, 1.42, z1 + 0.07, z1 + 0.11, K.glow(0xffd28a, 1.25), { cast: false });
    v.plane(g, 2.5, 0.56, K.glowMap(makeSign(512, 128, '#2c3350', '雨夜公寓', 'RAINY NIGHT APTS', '#ffe7b8', '#ffd28a', '#7d8ab5'), 1.15), 41.4, 3.0, z1 + 0.06);
    v.glowSprite(g, 41.4, 2.2, z1 + 0.9, 5.5, 3.2, 0xffc98a, 0.22);
    v.glowPool(g, 41.4, 0.032, 10.4, 5.4, 3.2, 0xffb066, 0.17);
    // 楼顶设备
    v.boxM(g, 35.2, 36.5, h + 0.16, h + 0.8, 4.2, 5.1, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.boxM(g, 45.4, 46.7, h + 0.16, h + 0.8, 4.6, 5.5, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.cyl(g, 43.5, h + 0.16, h + 1.7, 5.0, 0.06, 0.08, K.toon(0x8f9bb6), { seg: 8 });
    v.ico(g, 43.5, h + 1.75, 5.0, 0.09, K.glow(0xff7a6a, 1.8), { detail: 0, cast: false });
    // 侧面少量亮窗
    v.plane(g, 0.9, 0.8, K.glowMap(v.T.litWindow2, 1.0), x0 - 0.02, 4.2, 5.5, { ry: -PI / 2 });
    v.plane(g, 0.9, 0.8, K.glowMap(v.T.litWindow, 0.95), x1 + 0.02, 6.1, 5.0, { ry: PI / 2 });
  })();

  // ------------------------------ 夜猫网咖（x 42.4..49.4, z 12..20, h 4.4） ------------------------------
  (function netcafe() {
    const fg = v.group(g); v.facades.netcafe = fg;
    const RH = INTERIOR_BY_ID.netcafe.roomH; // 一层室内净高：以下归室内墙体，以上保留楼体
    const x0 = 42.4, x1 = 49.4, z0 = 12.0, z1 = 20.0, h = 4.4;
    v.box(fg, x0, x1, RH, h, z0, z1, K.toon(0x3a3762));
    v.box(fg, x0 - 0.14, x1 + 0.14, h, h + 0.16, z0 - 0.14, z1 + 0.14, K.toon(0x2a2848));
    const par = K.toon(0x4a467a);
    v.box(fg, x0 - 0.14, x1 + 0.14, h + 0.16, h + 0.4, z0 - 0.14, z0 + 0.12, par);
    v.box(fg, x0 - 0.14, x1 + 0.14, h + 0.16, h + 0.4, z1 - 0.12, z1 + 0.14, par);
    v.box(fg, x0 - 0.14, x0 + 0.12, h + 0.16, h + 0.4, z0 + 0.12, z1 - 0.12, par);
    v.box(fg, x1 - 0.12, x1 + 0.14, h + 0.16, h + 0.4, z0 + 0.12, z1 - 0.12, par);
    // 西立面（朝广场 x = x0）
    v.plane(fg, 4.6, 0.72, K.glowMap(makeSign(512, 128, '#1a1436', '夜猫网咖', '24H · 开黑到天亮', '#ffe4ff', '#ff7ad9', '#8f6bff'), 1.38), x0 - 0.06, 3.55, 16.0, { ry: -PI / 2 });
    v.box(fg, x0 - 0.1, x0, 3.12, 3.98, 13.6, 18.4, K.toon(0x17122e));
    // 玻璃门
    // 两侧玻璃窗
    for (const wz of [13.5, 18.3]) {
      v.box(fg, x0 - 0.04, x0 + 0.02, 0.7, 2.35, wz - 1.05, wz + 1.05, K.toon(0x221d3e));
      v.plane(fg, 1.8, 1.38, K.glowMap(v.T.litWindow, 1.16), x0 - 0.052, 1.53, wz, { ry: -PI / 2 });
    }
    v.glowSprite(fg, x0 - 0.7, 2.5, 16.0, 6.5, 4.2, 0xa184ff, 0.24);
    v.glowPool(fg, x0 - 0.5, 0.033, 16.0, 4.2, 6.6, 0x8f7bff, 0.16);
    // 屋顶小设备
    v.boxM(fg, 44.5, 45.7, h + 0.16, h + 0.74, 14.0, 14.9, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.plane(fg, 1.0, 0.8, K.glowMap(v.T.litWindow2, 1.0), x0 - 0.02, 3.2, 18.6, { ry: -PI / 2 });
    v.plane(fg, 1.0, 0.7, K.glowMap(v.T.litWindow2, 0.9), x1 + 0.02, 2.4, 14.0, { ry: PI / 2 });
  })();

  // ------------------------------ 雨夜花店（x 42.4..49.4, z 21.6..26.2, h 3.6） ------------------------------
  (function flowerShop() {
    const x0 = 42.4, x1 = 49.4, z0 = 21.6, z1 = 26.2, h = 3.6;
    v.box(g, x0, x1, 0, h, z0, z1, K.toon(0x655260));
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.16, z0 - 0.12, z1 + 0.12, K.toon(0x473a4c));
    const par = K.toon(0x7c6880);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.16, h + 0.38, z0 - 0.12, z0 + 0.12, par);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.16, h + 0.38, z1 - 0.12, z1 + 0.12, par);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.16, h + 0.38, z0 + 0.12, z1 - 0.12, par);
    // 粉色遮阳棚
    const awn = v.box(g, x0 - 0.52, x0 + 0.02, 2.3, 2.38, z0 + 0.1, z1 - 0.1, K.toon(0xd98a9a));
    awn.rotation.z = 0.22;
    v.plane(g, 3.7, 0.55, K.glowMap(makeSign(512, 128, '#f3ead9', '雨夜花店', 'FLOWERS · 夜来香', '#3f6a55', '#d86a8a', '#c9a98a'), 1.1), x0 - 0.06, 2.95, 23.9, { ry: -PI / 2 });
    // 门与橱窗
    v.box(g, x0 - 0.04, x0 + 0.02, 0, 2.2, 22.45, 23.45, K.toon(0x3d3242));
    v.plane(g, 0.82, 1.6, K.glowMap(v.T.litWindow2, 1.05), x0 - 0.052, 1.18, 22.95, { ry: -PI / 2 });
    v.plane(g, 1.55, 1.5, K.glowMap(v.T.litWindow, 1.18), x0 - 0.052, 1.42, 24.8, { ry: -PI / 2 });
    v.box(g, x0 - 0.04, x0 + 0.02, 0.62, 2.22, 24.0, 24.08, K.toon(0x3d3242));
    v.box(g, x0 - 0.04, x0 + 0.02, 0.62, 2.22, 25.52, 25.6, K.toon(0x3d3242));
    // 门口花桶与花束
    const bucketM = K.toon(0x8a97b5);
    const flowerCols = [0xff9bb5, 0xffd166, 0xf4f4ff, 0xc79bff, 0xff8a6a];
    let fi = 0;
    for (const fz of [22.1, 22.6, 23.1, 24.3, 25.3, 25.85]) {
      v.cyl(g, x0 - 0.42, 0, 0.42, fz, 0.14, 0.19, bucketM, { seg: 10 });
      for (let k = 0; k < 3; k++) {
        v.ico(g, x0 - 0.42 + (k - 1) * 0.1, 0.56 + k * 0.05, fz + (k - 1) * 0.07, 0.11, K.toon(flowerCols[fi++ % flowerCols.length]), { detail: 0, cast: false });
      }
      v.ico(g, x0 - 0.42, 0.44, fz, 0.14, K.toon(0x3f8b6d), { detail: 0, cast: false });
    }
    v.glowSprite(g, x0 - 0.75, 1.7, 24.0, 4.6, 3.2, 0xffc7b0, 0.22);
    v.glowPool(g, x0 - 0.55, 0.032, 24.0, 3.2, 4.0, 0xffb890, 0.15);
    v.plane(g, 0.9, 0.7, K.glowMap(v.T.litWindow2, 0.95), x1 + 0.02, 2.2, 24.0, { ry: PI / 2 });
  })();

  // ------------------------------ 中央广场：喷泉 / 摊位 / 公告栏 / 树 / 长椅 / 灯 ------------------------------
  (function plaza() {
    // 喷泉（中心 31.4, 18.2）
    const fx = 31.4, fz = 18.2;
    v.cyl(g, fx, 0, 0.16, fz, 1.62, 1.7, stoneD, { seg: 28 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.44, 0.52, 30, 1, true), K.toon(0x7d8bab, { side: THREE.DoubleSide }));
    wall.position.set(fx, 0.42, fz);
    v.finish(wall, g, {});
    v.cyl(g, fx, 0.56, 0.66, fz, 1.42, 1.42, K.toon(0x93a1c0), { seg: 30 });
    // 水面
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.24, 28), K.glow(0x3f8fd8, 0.95, { transparent: true, opacity: 0.88, depthWrite: false }));
    water.rotation.x = -PI / 2;
    water.position.set(fx, 0.6, fz);
    v.finish(water, g, { cast: false, receive: false });
    v.plane(g, 2.2, 2.2, K.basic(0xffffff, {
      map: v.kit.tex(canvasOf(128, 128, (c) => {
        const rg = c.createRadialGradient(64, 64, 4, 64, 64, 62);
        rg.addColorStop(0, 'rgba(190,230,255,.75)');
        rg.addColorStop(0.5, 'rgba(130,190,255,.22)');
        rg.addColorStop(1, 'rgba(120,180,255,0)');
        c.fillStyle = rg; c.fillRect(0, 0, 128, 128);
      })),
      transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
    }), fx, 0.63, fz, { rx: -PI / 2, layer: 1, order: 2, cast: false });
    // 中柱与顶碗
    v.cyl(g, fx, 0.6, 1.42, fz, 0.2, 0.34, stone, { seg: 16 });
    v.cyl(g, fx, 1.42, 1.56, fz, 0.56, 0.42, K.toon(0x8794b3), { seg: 20 });
    v.cyl(g, fx, 1.56, 1.68, fz, 0.1, 0.3, stone, { seg: 14 });
    v.ico(g, fx, 1.94, fz, 0.2, K.glow(0x8fd6ff, 1.7), { detail: 1, cast: false });
    v.glowSprite(g, fx, 1.9, fz, 3.4, 3.2, 0x76c8ff, 0.5);
    v.glowSprite(g, fx, 0.9, fz, 5.6, 3.2, 0x5ba8ff, 0.2);
    v.glowPool(g, fx, 0.03, fz, 6.4, 6.4, 0x5ba8ff, 0.16);

    // 夜市小摊（中心 27.2, 14.15）
    const sx = 27.2, sz = 14.15;
    v.box(g, sx - 0.62, sx + 0.62, 0.42, 1.0, sz - 0.45, sz + 0.45, K.toon(0x7a4a3a));
    v.box(g, sx - 0.7, sx + 0.7, 1.0, 1.1, sz - 0.52, sz + 0.52, K.toon(0xc98a56));
    v.box(g, sx - 0.66, sx + 0.66, 0.42, 0.5, sz - 0.5, sz + 0.5, K.toon(0x5b352a));
    // 轮子
    for (const wx of [sx - 0.45, sx + 0.45]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14), K.toon(0x2a3452));
      w.rotation.x = PI / 2; w.position.set(wx, 0.2, sz + 0.46);
      v.finish(w, g, {});
    }
    // 立柱 + 条纹棚
    for (const [px, pz] of [[sx - 0.6, sz - 0.42], [sx + 0.6, sz - 0.42], [sx - 0.6, sz + 0.42], [sx + 0.6, sz + 0.42]]) {
      v.cyl(g, px, 1.1, 2.2, pz, 0.035, 0.04, K.toon(0x5b4a44), { seg: 8 });
    }
    v.boxM(g, sx - 0.82, sx + 0.82, 2.14, 2.22, sz - 0.6, sz + 0.6, [K.toon(0xf0e6d2), K.toon(0xf0e6d2), K.toonMap(v.T.stripes), K.toon(0x3f7a66), K.toon(0xf0e6d2), K.toon(0xf0e6d2)]);
    // 锅 + 热汽
    v.cyl(g, sx - 0.1, 1.1, 1.32, sz, 0.2, 0.2, K.toon(0xaab6c8), { seg: 16 });
    const soup = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), K.glow(0xe9a04e, 1.05));
    soup.rotation.x = -PI / 2; soup.position.set(sx - 0.1, 1.33, sz);
    v.finish(soup, g, { cast: false });
    v.glowSprite(g, sx, 1.55, sz, 2.6, 2.1, 0xffb267, 0.4);
    v.glowPool(g, sx, 0.033, sz + 0.55, 3.0, 2.8, 0xffb066, 0.18);

    // 小镇公告栏（中心 35.5, 12.15，面朝南）
    const nx = 35.5, nz = 12.15;
    v.box(g, nx - 0.72, nx - 0.58, 0, 2.1, nz - 0.08, nz + 0.06, K.toon(0x4d5a7d));
    v.box(g, nx + 0.58, nx + 0.72, 0, 2.1, nz - 0.08, nz + 0.06, K.toon(0x4d5a7d));
    v.box(g, nx - 0.8, nx + 0.8, 0.95, 1.92, nz - 0.06, nz + 0.04, K.toon(0x5d4634));
    v.box(g, nx - 0.86, nx + 0.86, 1.92, 2.08, nz - 0.12, nz + 0.14, K.toon(0x3d3030));
    v.box(g, nx - 0.62, nx - 0.14, 1.2, 1.76, nz + 0.04, nz + 0.055, K.toon(0xf0e7d2), { cast: false });
    v.box(g, nx - 0.06, nx + 0.42, 1.26, 1.8, nz + 0.04, nz + 0.055, K.toon(0xf6e2a8), { cast: false });
    v.box(g, nx + 0.46, nx + 0.7, 1.08, 1.7, nz + 0.04, nz + 0.055, K.toon(0xd9e7f5), { cast: false });
    v.glowSprite(g, nx, 1.85, nz + 0.42, 2.4, 1.4, 0xffe0a8, 0.26);

    // 长椅
    mkBench(25.4, 22.8);
    mkBench(37.4, 22.8);
    // 树
    mkTree('tree-plaza-1', 23.8, 12.2, 0.5);
    mkTree('tree-plaza-2', 39.0, 12.2, 0.5);
    mkTree('tree-plaza-3', 23.8, 24.6, 0.5);
    mkTree('tree-plaza-4', 39.0, 24.6, 0.5);
    // 广场灯
    mkLamp(24.0, 16.0, 3.5);
    mkLamp(38.8, 16.0, 3.5);
  })();

  // ------------------------------ 雨夜公园（x 3..39.4, z 29.8..37.3） ------------------------------
  (function park() {
    // 池塘（x 20.5..29, z 32..36.2，中心 24.75, 34.1）
    const px = 24.75, pz = 34.1;
    v.plane(g, 8.6, 4.3, K.toon(0x0e2238), px, 0.012, pz, { rx: -PI / 2, cast: false });
    v.plane(g, 8.5, 4.2, K.basic(0xffffff, {
      map: v.kit.tex(makePond()),
      transparent: true, opacity: 0.95, depthWrite: false,
    }), px, 0.02, pz, { rx: -PI / 2, layer: 1, order: 2, cast: false });
    // 池边石沿
    const rim = K.toon(0x5b6a8f);
    v.box(g, 20.35, 29.15, 0, 0.18, 31.9, 32.12, rim, { cast: false });
    v.box(g, 20.35, 29.15, 0, 0.18, 36.08, 36.3, rim, { cast: false });
    v.box(g, 20.35, 20.57, 0, 0.18, 32.12, 36.08, rim, { cast: false });
    v.box(g, 28.93, 29.15, 0, 0.18, 32.12, 36.08, rim, { cast: false });
    v.glowSprite(g, px, 0.55, pz, 8.2, 4.2, 0x5a9de0, 0.18);
    // 睡莲叶
    for (const [lx, lz] of [[22.3, 33.3], [26.8, 35.1], [27.6, 33.2], [23.0, 35.2]]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.26, 12, 0.3, TAU - 0.6), K.toon(0x2f7a5e));
      pad.rotation.x = -PI / 2; pad.position.set(lx, 0.035, lz);
      v.finish(pad, g, { cast: false });
    }
    // 凉亭（中心 9.0, 33.2）
    const gx = 9.0, gz = 33.2;
    v.plane(g, 2.4, 2.4, K.toon(0x4a5878), gx, 0.012, gz, { rx: -PI / 2, cast: false });
    for (const [cx, cz] of [[7.86, 32.06], [10.14, 32.06], [7.86, 34.34], [10.14, 34.34]]) {
      v.box(g, cx - 0.12, cx + 0.12, 0, 2.5, cz - 0.12, cz + 0.12, K.toon(0x7c3b34));
    }
    for (const [x0, x1, z0, z1] of [[7.86, 10.14, 31.98, 32.06], [7.86, 10.14, 34.34, 34.42], [7.78, 7.86, 32.06, 34.34], [10.14, 10.22, 32.06, 34.34]]) {
      v.box(g, x0, x1, 2.36, 2.5, z0, z1, K.toon(0x6b302b));
    }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 2.05, 0.92, 4), K.toon(0x3f6074, { side: THREE.DoubleSide }));
    roof.rotation.y = PI / 4;
    roof.position.set(gx, 2.96, gz);
    v.finish(roof, g, {});
    v.cyl(g, gx, 2.34, 2.5, gz, 0.03, 0.03, K.toon(0x2a334e), { seg: 6 });
    v.ico(g, gx, 2.24, gz, 0.18, K.glow(0xffd08a, 1.8), { detail: 1, cast: false });
    v.glowSprite(g, gx, 2.24, gz, 3.2, 2.6, 0xffc87a, 0.45);
    v.glowPool(g, gx, 0.03, gz, 5.2, 5.2, 0xffb266, 0.18);

    // 公园长椅
    mkBench(13.2, 34.3);
    mkBench(32.8, 33.6);
    // 公园树
    mkTree('tree-park-1', 4.6, 30.8, 0.45, 1.05);
    mkTree('tree-park-2', 17.4, 30.9, 0.45, 0.95);
    mkTree('tree-park-3', 18.6, 36.3, 0.45, 1.1);
    mkTree('tree-park-4', 31.2, 30.8, 0.45, 1.0);
    mkTree('tree-park-5', 38.0, 32.2, 0.45, 1.08);
    mkTree('tree-park-6', 4.8, 36.5, 0.45, 0.92);
    // 公园灯
    mkLamp(17.0, 32.0, 3.3);
    mkLamp(31.5, 35.8, 3.3);

    // 街角小猫（7.0, 30.85）
    const cx = 7.0, cz = 30.85;
    const catBody = v.ico(g, cx, 0.22, cz, 0.24, K.toon(0xd9895a), { detail: 1 });
    catBody.scale.set(1.35, 0.82, 0.95);
    v.ico(g, cx + 0.26, 0.3, cz + 0.02, 0.15, K.toon(0xd9895a), { detail: 1 });
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), K.toon(0xb06a44));
    earL.position.set(cx + 0.2, 0.45, cz - 0.05); v.finish(earL, g, {});
    const earR = earL.clone(); earR.position.set(cx + 0.33, 0.45, cz - 0.05); v.finish(earR, g, {});
    const tail = v.rod(g, cx - 0.3, 0.2, cz, cx - 0.56, 0.34, cz + 0.12, 0.04, K.toon(0xb06a44), { seg: 8 });
    tail.castShadow = false;
    v.box(g, cx - 0.5, cx - 0.2, 0.2, 0.36, cz - 0.18, cz + 0.18, K.toon(0xc9c2b8), { cast: false });
  })();

  // 地铁雨夜镇站现在是一间可进入的完整站厅（见 metroStation 立面与 toon-interiors 的 metro 室内）

  // ------------------------------ 绿色邮筒（48.6, 31.0） ------------------------------
  (function postbox() {
    const x = 48.6, z = 31.0;
    const green = K.toon(0x2f7a5a), greenD = K.toon(0x235f47);
    v.cyl(g, x, 0, 0.12, z, 0.24, 0.28, greenD, { seg: 14 });
    v.cyl(g, x, 0.12, 0.94, z, 0.23, 0.24, green, { seg: 14 });
    v.cyl(g, x, 0.94, 1.06, z, 0.27, 0.24, greenD, { seg: 14 });
    v.box(g, x - 0.16, x + 0.16, 0.78, 0.84, z - 0.24, z - 0.19, K.toon(0x0f1a1a), { cast: false });
    v.box(g, x - 0.1, x + 0.1, 0.42, 0.62, z - 0.245, z - 0.23, K.toon(0xd9e7d8), { cast: false });
    v.glowSprite(g, x, 0.7, z - 0.4, 1.6, 1.2, 0x7fd9a8, 0.16);
  })();

  // ============================ 东延：雨夜码头 · 河堤 ============================

  // ------------------------------ 河面 / 堤岸栏杆 / 河里的莲花河灯 ------------------------------
  (function river() {
    const stoneD = K.toon(0x4a5a82), stone = K.toon(0x64769f);
    // 河面（x 70.72..80.32, z 0.4..61.0；南延后一直流到镇南边缘）
    v.plane(g, 9.6, 122.6, tiledMat(v, makeRiver(), 2, 25.0), 75.52, 0.016, 61.7, { rx: -PI / 2, cast: false });
    // 河面波光与倒影光晕
    v.glowPool(g, 75.4, 0.03, 7.5, 10, 15, 0x4d86dc, 0.16);
    v.glowPool(g, 75.4, 0.03, 19.5, 10, 14, 0x6d8ff0, 0.14);
    v.glowPool(g, 75.4, 0.03, 34.0, 10, 12, 0x4d86dc, 0.16);
    v.glowPool(g, 74.9, 0.031, 30.7, 8, 5.5, 0xffb066, 0.24);
    v.glowPool(g, 75.4, 0.031, 28.0, 6, 4.2, 0xffc87a, 0.18);
    v.glowPool(g, 75.4, 0.03, 45.5, 10, 13, 0x4d86dc, 0.15);
    v.glowPool(g, 74.9, 0.031, 53.5, 8, 6, 0xffb066, 0.2);
    v.glowPool(g, 75.4, 0.03, 66.0, 10, 12, 0x4d86dc, 0.15);
    v.glowPool(g, 75.4, 0.03, 76.0, 10, 10, 0x4d86dc, 0.14);
    v.glowPool(g, 73.8, 0.031, 78.4, 5.2, 3.4, 0xffb066, 0.2);
    v.glowPool(g, 75.4, 0.03, 90.5, 10, 13, 0x4d86dc, 0.16);
    v.glowPool(g, 75.4, 0.03, 103.5, 10, 12, 0x6d8ff0, 0.14);
    v.glowPool(g, 75.4, 0.03, 115.5, 10, 13, 0x4d86dc, 0.15);
    v.glowPool(g, 73.8, 0.031, 119.0, 5.2, 3.6, 0xffb066, 0.24);
    v.glowPool(g, 75.6, 0.031, 93.5, 5.4, 4.2, 0xffc87a, 0.16);

    // 石砌堤岸（墙身 + 压顶 + 水线）
    v.box(g, 70.28, 70.74, 0, 0.44, 0.3, 79.66, stoneD);
    v.box(g, 70.2, 70.82, 0.44, 0.6, 0.3, 79.66, stone);
    v.box(g, 70.74, 70.79, 0.02, 0.1, 0.3, 79.66, K.toon(0x2c3c62), { cast: false });
    // 铁路桥西端低石台（桥面搭在堤岸南端，跨河到南岸）
    v.box(g, 70.28, 70.74, 0, 0.14, 79.66, 83.2, stoneD, { cast: false });
    // 南岸河堤（z 84.9..122.6，与 embank-south / river-south 碰撞体一致）
    v.box(g, 70.28, 70.74, 0, 0.44, 83.2, 122.6, stoneD, { cast: false });
    v.box(g, 70.2, 70.82, 0.44, 0.6, 83.2, 122.6, stone);
    v.box(g, 70.74, 70.79, 0.02, 0.1, 83.2, 122.6, K.toon(0x2c3c62), { cast: false });

    // 铁艺栏杆（码头牌坊处断开）
    const railM = K.toon(0x2c3450), railTop = K.toon(0x404d74);
    const railRun = (z0, z1) => {
      for (let z = z0 + 0.6; z < z1 - 0.2; z += 2.3) {
        v.box(g, 70.44, 70.56, 0.6, 1.34, z - 0.06, z + 0.06, railM);
        v.ico(g, 70.5, 1.39, z, 0.075, railTop, { detail: 0, cast: false });
      }
      v.box(g, 70.42, 70.58, 1.24, 1.34, z0, z1, railTop);
      v.box(g, 70.46, 70.54, 0.9, 0.98, z0, z1, railM);
    };
    railRun(0.8, 26.3);
    railRun(29.6, 79.64);
    railRun(85.0, 122.24);

    // 河里漂着的莲花河灯
    const lampCols = [0xffb35c, 0xff8fb8, 0xffd47a, 0xff9c6b];
    const lampPos = [
      [72.2, 3.4], [74.6, 5.8], [77.8, 4.2], [76.2, 9.6], [72.6, 12.2], [78.3, 15.4],
      [73.8, 17.0], [76.8, 22.6], [72.4, 24.4], [78.0, 34.2], [72.2, 35.6], [75.4, 37.4], [77.6, 31.9],
      [73.4, 43.6], [77.2, 46.8], [72.8, 52.2], [78.0, 55.6], [75.0, 58.8],
      [72.6, 62.6], [77.9, 65.8], [73.6, 69.4], [78.2, 72.8], [72.5, 76.6], [77.2, 78.6],
      [72.4, 88.6], [77.6, 90.2], [74.2, 94.8], [78.4, 98.2], [72.8, 101.6], [76.6, 105.4],
      [73.4, 109.2], [78.0, 112.6], [72.6, 116.4], [77.0, 119.6],
    ];
    lampPos.forEach(([lx, lz], i) => {
      const c = lampCols[i % lampCols.length];
      const pad = v.cyl(g, lx, 0.02, 0.075, lz, 0.2, 0.15, K.toon(0x2f6f5c), { seg: 10, cast: false });
      pad.scale.z = 0.85;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + i;
        v.ico(g, lx + Math.cos(a) * 0.12, 0.11, lz + Math.sin(a) * 0.1, 0.078, K.toon(k % 2 ? 0xffa7c4 : 0xffd9a0), { detail: 0, cast: false });
      }
      v.ico(g, lx, 0.18, lz, 0.07, K.glow(c, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, lx, 0.32, lz, 1.5, 1.1, c, 0.5);
      v.glowPool(g, lx, 0.034, lz, 1.9, 1.7, c, 0.24);
    });
  })();

  // ------------------------------ 雨夜影院（x 52.2..62.8, z 2.2..10.2, h 5.6） ------------------------------
  (function cinema() {
    const x0 = 52.2, x1 = 62.8, z0 = 2.2, z1 = 10.2, h = 5.6;
    const wall = K.toon(0x5a3040), wallD = K.toon(0x3a2130), trim = K.toon(0x8f6b55), gold = K.toon(0xcf9f62);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    // 屋顶 & 女儿墙
    v.box(g, x0 - 0.14, x1 + 0.14, h, h + 0.16, z0 - 0.14, z1 + 0.14, wallD);
    const par = K.toon(0x70404f);
    v.box(g, x0 - 0.14, x1 + 0.14, h + 0.16, h + 0.46, z0 - 0.14, z0 + 0.14, par);
    v.box(g, x0 - 0.14, x1 + 0.14, h + 0.16, h + 0.46, z1 - 0.14, z1 + 0.14, par);
    v.box(g, x0 - 0.14, x0 + 0.14, h + 0.16, h + 0.46, z0 + 0.14, z1 - 0.14, par);
    v.box(g, x1 - 0.14, x1 + 0.14, h + 0.16, h + 0.46, z0 + 0.14, z1 - 0.14, par);
    // 立面基座
    v.box(g, x0 - 0.02, x1 + 0.02, 0, 0.22, z1, z1 + 0.08, K.toon(0x2d1a24));
    // 门厅（三扇玻璃门）
    v.box(g, 56.0, 59.0, 0, 2.56, z1, z1 + 0.05, K.toon(0x2a1622));
    for (const dx of [56.62, 57.5, 58.38]) {
      v.plane(g, 0.74, 1.86, K.glowMap(v.T.litWindow2, 1.06), dx, 1.16, z1 + 0.062);
      v.box(g, dx - 0.42, dx + 0.42, 2.12, 2.2, z1 + 0.02, z1 + 0.09, trim);
    }
    v.box(g, 56.06, 59.0, 2.14, 2.56, z1 + 0.05, z1 + 0.12, trim);
    // 门两侧海报灯箱
    const posters = [
      [53.45, makePoster('雨夜慢车', 'SLOW TRAIN · 今晚首映', '#1d2b57', '#0b1026', '#ffd27a', '#fff3d6')],
      [54.85, makePoster('雾灯镇', 'FOG LAMP TOWN', '#3d1f4a', '#140d2b', '#ff9bd0', '#ffe6fb')],
      [60.2, makePoster('河堤之夜', 'NIGHT ON THE EMBANKMENT', '#12384a', '#081826', '#8fe6ff', '#e6fbff')],
      [61.6, makePoster('末班渡轮', 'THE LAST FERRY', '#4a221d', '#1c0c0c', '#ffb066', '#fff0d6')],
    ];
    for (const [px, tex] of posters) {
      v.box(g, px - 0.62, px + 0.62, 0.86, 2.62, z1, z1 + 0.05, K.toon(0x24141d));
      v.plane(g, 1.06, 1.6, K.glowMap(tex, 0.92), px, 1.74, z1 + 0.062);
      v.box(g, px - 0.62, px + 0.62, 2.56, 2.64, z1, z1 + 0.09, gold);
      v.glowSprite(g, px, 1.74, z1 + 0.4, 1.7, 1.9, 0xffd7a0, 0.18);
    }
    // 出檐雨棚（带一排小灯泡）
    v.box(g, 55.4, 59.6, 2.66, 3.02, z1, z1 + 1.3, K.toon(0xd8ccb4));
    v.box(g, 55.4, 59.6, 2.6, 2.66, z1 + 1.26, z1 + 1.34, gold);
    for (let bx = 55.72; bx < 59.4; bx += 0.41) {
      v.ico(g, bx, 2.56, z1 + 1.12, 0.055, K.glow(0xffe2a6, 2.2), { detail: 0, cast: false });
    }
    // 主招牌
    v.box(g, 55.1, 59.9, 3.3, 4.12, z1, z1 + 0.12, K.toon(0x241318));
    v.plane(g, 4.45, 0.68, K.glowMap(makeSign(768, 128, '#2a1420', '雨夜影院', 'MIDNIGHT CINEMA · 午夜场 00:20', '#ffe9c2', '#ffb057', '#d18f5a'), 1.36), 57.5, 3.71, z1 + 0.13);
    // 立面东侧的竖向霓虹灯牌
    v.rod(g, 62.15, 4.78, z1, 62.15, 4.78, z1 + 0.4, 0.045, K.toon(0x2c1a20), { seg: 8 });
    v.rod(g, 62.15, 3.3, z1, 62.15, 3.3, z1 + 0.4, 0.045, K.toon(0x2c1a20), { seg: 8 });
    v.box(g, 61.82, 62.48, 2.82, 5.32, z1 + 0.38, z1 + 0.52, K.toon(0x1e1018));
    v.plane(g, 0.56, 2.36, K.glowMap(makeVertSign('雨夜影院', '#1e1018', '#ffe4ff', '#ff7ad9'), 1.4), 62.15, 4.07, z1 + 0.525);
    v.glowSprite(g, 62.15, 4.07, z1 + 0.8, 2.1, 3.6, 0xff7ad9, 0.32);
    // 东侧墙（朝河堤步道）与西侧墙的暖窗
    for (const wz of [4.4, 7.6]) {
      v.box(g, x1 - 0.02, x1 + 0.05, 2.9, 4.2, wz - 0.62, wz + 0.62, K.toon(0x2a1622));
      v.plane(g, 1.04, 1.04, K.glowMap(v.T.litWindow, 1.02), x1 + 0.062, 3.55, wz, { ry: PI / 2 });
    }
    v.plane(g, 0.95, 0.9, K.glowMap(v.T.litWindow2, 0.98), x0 - 0.02, 3.4, 5.8, { ry: -PI / 2 });
    // 屋顶设备与转动的胶片盘霓虹
    v.boxM(g, 53.9, 55.2, h + 0.16, h + 0.8, 4.3, 5.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.box(g, 57.15, 57.25, h + 0.46, h + 1.62, 4.1, 4.2, K.toon(0x3a2a33));
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.14, 26), K.toon(0xc9d2e4));
    reel.rotation.x = PI / 2;
    reel.position.set(57.2, h + 2.1, 4.16);
    v.finish(reel, g, {});
    const reelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 14), K.glow(0xffb05c, 1.7));
    reelHub.rotation.x = PI / 2;
    reelHub.position.set(57.2, h + 2.1, 4.24);
    v.finish(reelHub, g, { cast: false });
    v.glowSprite(g, 57.2, h + 2.1, 4.6, 3.0, 3.0, 0xffc27a, 0.36);
    // 灯光氛围
    v.glowSprite(g, 57.5, 2.4, z1 + 1.2, 11.5, 4.6, 0xffb466, 0.22);
    v.glowSprite(g, 57.5, 1.5, z1 + 0.7, 6.2, 3.2, 0xffd08a, 0.2);
    v.glowPool(g, 57.5, 0.033, 11.7, 13, 6.4, 0xffb066, 0.19);
  })();

  // ------------------------------ 雨夜洗衣房（x 52.2..58.7, z 13..18.6, h 3.4） ------------------------------
  (function laundry() {
    const x0 = 52.2, x1 = 58.7, z0 = 13.0, z1 = 18.6, h = 3.4;
    const wall = K.toon(0x3f6a78), wallD = K.toon(0x2a4a56), par = K.toon(0x5d8b99), frame = K.toon(0x223a46);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.14, z0 - 0.12, z1 + 0.12, wallD);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.14, h + 0.38, z0 - 0.12, z0 + 0.12, par);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.14, h + 0.38, z1 - 0.12, z1 + 0.12, par);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.14, h + 0.38, z0 + 0.12, z1 - 0.12, par);
    v.box(g, x1 - 0.12, x1 + 0.12, h + 0.14, h + 0.38, z0 + 0.12, z1 - 0.12, par);
    // 店面玻璃
    v.box(g, 52.6, 58.3, 0.3, 2.5, z1, z1 + 0.05, frame);
    v.plane(g, 5.5, 2.0, K.glow(0x7fc4dc, 0.62), 55.45, 1.4, z1 + 0.06, { cast: false });
    // 三台滚筒洗衣机橱窗
    const drumMat = K.glow(0x9fe6ff, 1.28);
    for (const mx of [53.65, 54.95, 56.2]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 22), K.toon(0x2a4050));
      ring.rotation.x = PI / 2;
      ring.position.set(mx, 1.55, z1 + 0.09);
      v.finish(ring, g, { cast: false });
      const drum = new THREE.Mesh(new THREE.CircleGeometry(0.32, 22), drumMat);
      drum.position.set(mx, 1.55, z1 + 0.15);
      v.finish(drum, g, { cast: false });
      const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), K.glow(0x4f9fc4, 1.0, { transparent: true, opacity: 0.7 }));
      swirl.position.set(mx + 0.04, 1.6, z1 + 0.155);
      v.finish(swirl, g, { cast: false });
      v.glowSprite(g, mx, 1.55, z1 + 0.5, 2.0, 1.7, 0x9fe6ff, 0.3);
    }
    // 店门
    v.box(g, 57.0, 58.06, 0, 2.34, z1, z1 + 0.06, frame);
    v.plane(g, 0.8, 1.82, K.glowMap(v.T.litWindow2, 1.04), 57.53, 1.15, z1 + 0.07);
    v.box(g, 57.72, 57.86, 0.96, 1.42, z1 + 0.07, z1 + 0.11, K.toon(0xe8dcc8));
    // 青白条纹遮阳棚
    v.boxM(g, 52.45, 58.45, 2.46, 2.56, z1, z1 + 0.66, [
      K.toon(0x3f7c8c), K.toon(0x3f7c8c), K.toonMap(makeStripe2('#3f8ea0', '#f0ead8')), K.toon(0x2e5d6a), K.toon(0x3f7c8c), K.toon(0x3f7c8c),
    ]);
    // 招牌
    v.box(g, 52.75, 58.2, 2.76, 3.28, z1, z1 + 0.12, K.toon(0x16303b));
    v.plane(g, 4.75, 0.56, K.glowMap(makeSign(640, 128, '#14313d', '雨夜洗衣', '24H LAUNDROMAT · 自助烘干', '#dff7ff', '#7fe0ff', '#3f8ea6'), 1.34), 55.45, 3.02, z1 + 0.13);
    // 侧面窗
    v.plane(g, 0.85, 0.72, K.glowMap(v.T.litWindow2, 1.0), x1 + 0.02, 1.95, 15.6, { ry: PI / 2 });
    v.plane(g, 0.8, 0.67, K.glowMap(v.T.litWindow, 0.95), x0 - 0.02, 1.9, 16.0, { ry: -PI / 2 });
    // 屋顶设备
    v.boxM(g, 54.2, 55.3, h + 0.14, h + 0.7, 14.4, 15.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.glowSprite(g, 55.45, 1.7, z1 + 0.9, 8.0, 3.6, 0x9fdcff, 0.2);
    v.glowPool(g, 55.45, 0.033, 19.8, 9.0, 4.4, 0x7fcfff, 0.16);
  })();

  // ------------------------------ 雨夜唱片行（x 59.3..66.3, z 13..18.6, h 3.2） ------------------------------
  (function records() {
    const x0 = 59.3, x1 = 66.3, z0 = 13.0, z1 = 18.6, h = 3.2;
    const wall = K.toon(0x6a4638), wallD = K.toon(0x472c25), par = K.toon(0x8a5d48), frame = K.toon(0x2e1f1a);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.14, z0 - 0.12, z1 + 0.12, wallD);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.14, h + 0.36, z0 - 0.12, z0 + 0.12, par);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.14, h + 0.36, z1 - 0.12, z1 + 0.12, par);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.14, h + 0.36, z0 + 0.12, z1 - 0.12, par);
    v.box(g, x1 - 0.12, x1 + 0.12, h + 0.14, h + 0.36, z0 + 0.12, z1 - 0.12, par);
    // 橱窗暖光 + 黑胶唱片
    v.box(g, 59.85, 63.55, 0.5, 2.34, z1, z1 + 0.05, frame);
    v.plane(g, 3.4, 1.62, K.glowMap(v.T.litWindow, 1.08), 61.7, 1.42, z1 + 0.062);
    for (const [vx, vr, vc] of [[60.6, 0.5, 0x171a24], [61.9, 0.38, 0x252036], [62.9, 0.3, 0x1a1d2a]]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(vr, vr, 0.05, 24), K.toon(vc));
      disc.rotation.x = PI / 2;
      disc.position.set(vx, 1.5, z1 + 0.1);
      v.finish(disc, g, { cast: false });
      const label = new THREE.Mesh(new THREE.CircleGeometry(vr * 0.34, 16), K.glow(vc === 0x252036 ? 0xc0a6ff : 0xffc266, 1.25));
      label.position.set(vx, 1.5, z1 + 0.13);
      v.finish(label, g, { cast: false });
    }
    // 店门
    v.box(g, 63.95, 65.35, 0, 2.28, z1, z1 + 0.06, frame);
    v.plane(g, 1.06, 1.78, K.glowMap(v.T.litWindow2, 1.05), 64.65, 1.14, z1 + 0.07);
    v.box(g, 64.9, 65.04, 0.96, 1.4, z1 + 0.07, z1 + 0.11, K.toon(0xe8dcc8));
    // 木出檐
    v.box(g, x0 + 0.2, x1 - 0.2, 2.36, 2.46, z1, z1 + 0.55, K.toon(0x3c2a22));
    // 招牌
    v.box(g, 60.1, 65.9, 2.56, 3.06, z1, z1 + 0.12, K.toon(0x24160f));
    v.plane(g, 4.3, 0.5, K.glowMap(makeSign(640, 112, '#2a1a14', '雨夜唱片', 'VINYL · TAPES · 深夜试听', '#ffe6b8', '#ffb85c', '#b9794f'), 1.34), 63.0, 2.81, z1 + 0.13);
    // 侧面窗
    v.plane(g, 0.9, 0.78, K.glowMap(v.T.litWindow2, 1.0), x1 + 0.02, 1.72, 16.2, { ry: PI / 2 });
    v.plane(g, 0.82, 0.7, K.glowMap(v.T.litWindow, 0.94), x0 - 0.02, 1.66, 15.4, { ry: -PI / 2 });
    // 屋顶空调与排气管
    v.boxM(g, 61.3, 62.4, h + 0.14, h + 0.7, 14.3, 15.1, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0x3a2a24), K.toon(0x3a2a24), K.toon(0x3a2a24)]);
    v.cyl(g, 64.8, h + 0.14, h + 0.86, 15.2, 0.09, 0.11, K.toon(0x9aa6bf), { seg: 10 });
    v.glowSprite(g, 62.8, 1.7, z1 + 0.9, 7.8, 3.3, 0xffb466, 0.22);
    v.glowPool(g, 62.8, 0.033, 19.8, 9.0, 4.4, 0xffae5c, 0.17);
  })();

  // ------------------------------ 河畔广场（x 52..66.3, z 18.5..26.2） ------------------------------
  (function riverPlaza() {
    v.plane(g, 14.3, 7.7, tiledMat(v, makePlazaTile(), 3.9, 2.1), 59.15, 0.006, 22.35, { rx: -PI / 2, cast: false });
    mkTree('tree-river-plaza-1', 54.1, 22.3, 0.5, 0.92);
    mkTree('tree-river-plaza-2', 64.4, 22.3, 0.5, 0.96);
    mkBench(57.0, 23.8);
    mkBench(61.4, 23.8);
    mkLamp(54.6, 20.3, 3.3);
    mkLamp(63.8, 20.3, 3.3);
  })();

  // ------------------------------ 河堤木栈道（x 66.6..70.3，南北两段避开大道） ------------------------------
  (function promenade() {
    v.plane(g, 3.7, 25.0, tiledMat(v, makePlanks(), 1.6, 11.5), 68.45, 0.007, 13.7, { rx: -PI / 2, cast: false });
    // 南段木栈道（z 29.4..61.0，南延后一直通到河堤南端）
    v.plane(g, 3.7, 50.3, tiledMat(v, makePlanks(), 1.6, 23.2), 68.45, 0.007, 54.53, { rx: -PI / 2, cast: false });
    // 栈道压条与南端收边
    const edge = K.toon(0x3b3348);
    v.box(g, 66.5, 66.62, 0, 0.09, 1.2, 26.2, edge, { cast: false });
    v.box(g, 66.5, 66.62, 0, 0.09, 29.4, 79.66, edge, { cast: false });
    v.box(g, 66.6, 70.3, 0, 0.09, 1.08, 1.2, edge, { cast: false });
    v.box(g, 66.6, 70.3, 0, 0.09, 79.66, 79.78, edge, { cast: false });
    // 垂柳
    mkTree('tree-river-1', 67.15, 4.6, 0.45, 1.06);
    mkTree('tree-river-2', 67.15, 12.4, 0.45, 0.98);
    mkTree('tree-river-3', 67.15, 19.8, 0.45, 1.08);
    mkTree('tree-river-4', 67.15, 34.6, 0.45, 1.0);
    mkTree('tree-river-5', 67.15, 64.2, 0.45, 1.04);
    mkTree('tree-river-6', 67.15, 72.6, 0.45, 0.98);
    // 河堤长椅
    mkBench(69.3, 8.8);
    mkBench(69.3, 16.2);
    mkBench(69.3, 35.0);
    mkBench(69.3, 45.0);
    mkBench(69.3, 56.0);
    mkBench(69.3, 66.0);
    mkBench(69.3, 75.4);
    // 河堤路灯
    for (const lz of [2.2, 12.3, 21.5, 31.9, 37.2, 44.0, 54.5, 63.6, 70.2, 77.0]) mkLamp(69.9, lz, 3.3);
  })();

  // ------------------------------ 雨夜码头：牌坊 / 栈桥 / 末班渡轮 ------------------------------
  (function pier() {
    // 栈桥木面（x 70.3..77.85, z 26.5..29.35, 面高 0.24）
    v.box(g, 70.3, 77.85, 0.1, 0.24, 26.5, 29.35, K.toon(0x2f272e));
    v.plane(g, 7.55, 2.85, tiledMat(v, makePlanks(), 4, 1.5), 74.075, 0.245, 27.925, { rx: -PI / 2, cast: false });
    // 桥桩与侧梁
    const pile = K.toon(0x3a2e33), beam = K.toon(0x4a3a3c);
    for (const px of [71.0, 72.7, 74.4, 76.1, 77.5]) {
      for (const pz of [26.58, 29.27]) {
        v.cyl(g, px, 0.0, 0.34, pz, 0.11, 0.13, pile, { seg: 8 });
        v.ico(g, px, 0.36, pz, 0.13, K.toon(0x5a4a4c), { detail: 0 });
      }
    }
    v.box(g, 70.3, 77.85, 0.06, 0.16, 26.5, 26.64, beam, { cast: false });
    v.box(g, 70.3, 77.85, 0.06, 0.16, 29.21, 29.35, beam, { cast: false });
    v.box(g, 70.3, 70.42, 0.06, 0.24, 26.64, 29.21, K.toon(0x3b3036), { cast: false });

    // 码头牌坊（x ≈ 70.45，跨在雨夜大道东端）
    const gateR = K.toon(0x7c3b34), gateD = K.toon(0x5a2a27), cap = K.toon(0x3f6074);
    for (const gz of [26.58, 29.32]) {
      v.box(g, 70.34, 70.6, 0, 2.78, gz - 0.13, gz + 0.13, gateR);
      v.box(g, 70.28, 70.66, 0, 0.3, gz - 0.19, gz + 0.19, K.toon(0x53628a));
    }
    v.box(g, 70.3, 70.64, 2.42, 2.78, 26.26, 29.64, gateD);
    v.box(g, 70.12, 70.82, 2.78, 2.92, 26.1, 29.8, cap);
    v.box(g, 70.34, 70.6, 2.92, 3.04, 26.2, 29.7, K.toon(0x2e4a5c));
    // 牌匾（面朝西，正对雨夜大道）
    v.box(g, 70.28, 70.64, 1.92, 2.46, 27.12, 28.78, K.toon(0x2c1a18));
    v.plane(g, 1.56, 0.46, K.glowMap(makeSign(640, 188, '#231412', '雨夜码头', 'RIVERSIDE PIER', '#ffe6bc', '#ffb264', '#a86b4a'), 1.28), 70.27, 2.19, 27.95, { ry: -PI / 2 });
    v.glowSprite(g, 70.0, 2.2, 27.95, 4.6, 2.4, 0xffb870, 0.3);
    // 牌坊下的两盏灯笼
    for (const lz of [26.95, 28.95]) {
      v.cyl(g, 70.1, 2.3, 2.44, lz, 0.015, 0.015, K.toon(0x2a1c1c), { seg: 6 });
      const lan = v.ico(g, 70.1, 2.14, lz, 0.17, K.glow(0xff8248, 1.9), { detail: 1, cast: false });
      lan.scale.set(0.9, 1.16, 0.9);
      v.glowSprite(g, 70.1, 2.14, lz + 0.1, 1.9, 1.9, 0xff8a52, 0.46);
    }
    // 栈桥两侧的小灯柱
    for (const [lx, lz] of [[71.6, 26.7], [73.7, 26.7], [75.8, 26.7], [71.6, 29.15], [73.7, 29.15], [75.8, 29.15]]) {
      v.cyl(g, lx, 0.24, 1.52, lz, 0.035, 0.05, K.toon(0x2f272e), { seg: 8 });
      v.ico(g, lx, 1.58, lz, 0.085, K.glow(0xffdd9c, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, lx, 1.58, lz, 1.5, 1.3, 0xffc87a, 0.42);
    }
    v.glowPool(g, 73.8, 0.252, 27.9, 8.4, 4.4, 0xffb872, 0.16);

    // ---- 末班渡轮（泊在栈桥南侧 z 29.7..31.6） ----
    const hull = K.toon(0x27375c), hullD = K.toon(0x1b2742), cream = K.toon(0xe2d6bd), cabin = K.toon(0xd9cfb8);
    // 船身（船头三段收窄）
    v.box(g, 72.4, 77.6, 0.03, 0.58, 29.72, 31.62, hull);
    v.box(g, 77.4, 78.2, 0.04, 0.56, 29.93, 31.41, hull);
    v.box(g, 78.0, 78.72, 0.08, 0.54, 30.22, 31.12, hull);
    v.box(g, 78.5, 79.06, 0.14, 0.5, 30.45, 30.89, hull);
    // 船舷米色压条
    v.box(g, 72.38, 77.62, 0.5, 0.6, 29.7, 29.82, cream, { cast: false });
    v.box(g, 72.38, 77.62, 0.5, 0.6, 31.52, 31.64, cream, { cast: false });
    v.box(g, 77.42, 78.22, 0.5, 0.6, 29.91, 30.03, cream, { cast: false });
    v.box(g, 77.42, 78.22, 0.5, 0.6, 31.31, 31.43, cream, { cast: false });
    // 船尾封板
    v.box(g, 72.3, 72.42, 0.03, 0.58, 29.72, 31.62, hullD);
    // 甲板
    v.box(g, 72.5, 77.4, 0.58, 0.66, 29.86, 31.47, K.toon(0x8a6242));
    // 船舱
    v.box(g, 73.6, 76.9, 0.66, 1.72, 30.05, 31.3, cabin);
    v.plane(g, 2.4, 0.62, K.glowMap(v.T.litWindow, 1.06), 75.25, 1.27, 30.03, { ry: PI });
    v.plane(g, 2.4, 0.62, K.glowMap(v.T.litWindow, 1.06), 75.25, 1.27, 31.32);
    v.box(g, 73.45, 77.05, 1.72, 1.84, 29.95, 31.4, K.toon(0x35456b));
    // 顶棚栏杆与串灯
    for (const [rx, rz] of [[73.52, 30.0], [74.68, 30.0], [75.84, 30.0], [76.98, 30.0], [73.52, 31.34], [76.98, 31.34]]) {
      v.box(g, rx - 0.04, rx + 0.04, 1.84, 2.16, rz - 0.04, rz + 0.04, K.toon(0x6d7a9f));
    }
    v.box(g, 73.48, 77.02, 2.1, 2.16, 29.96, 30.04, K.toon(0x6d7a9f));
    v.box(g, 73.48, 73.56, 2.1, 2.16, 30.04, 31.3, K.toon(0x6d7a9f));
    v.box(g, 76.94, 77.02, 2.1, 2.16, 30.04, 31.3, K.toon(0x6d7a9f));
    for (let sx = 73.8; sx < 77.0; sx += 0.42) {
      v.ico(g, sx, 2.02, 30.05, 0.055, K.glow(0xffd490, 2.1), { detail: 0, cast: false });
      v.glowSprite(g, sx, 2.02, 30.12, 0.9, 0.9, 0xffc87a, 0.36);
    }
    // 烟囱
    v.cyl(g, 74.3, 1.84, 2.46, 30.68, 0.15, 0.19, K.toon(0xc25a4c), { seg: 12 });
    v.cyl(g, 74.3, 2.34, 2.52, 30.68, 0.17, 0.17, K.toon(0x2c2a33), { seg: 12 });
    // 船头桅杆与小旗
    v.rod(g, 77.85, 0.66, 30.68, 77.85, 2.72, 30.68, 0.035, K.toon(0x35456b), { seg: 8 });
    v.plane(g, 0.52, 0.3, K.toon(0xff8f7a, { side: THREE.DoubleSide }), 77.58, 2.5, 30.68);
    // 船身铭牌（朝北，栈桥上能看见）
    const nameTex = canvasOf(256, 48, (c) => {
      c.fillStyle = '#efe6d0'; c.fillRect(0, 0, 256, 48);
      c.fillStyle = '#243456'; c.font = '800 26px "PingFang SC","Microsoft YaHei",sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('雨夜渡轮 · RAINY FERRY', 128, 25);
    });
    v.plane(g, 1.9, 0.32, K.glowMap(nameTex, 0.95), 75.0, 0.34, 29.715, { ry: PI });
    // 船舱暖光与河面倒影
    v.glowSprite(g, 75.25, 1.4, 29.8, 6.8, 3.2, 0xffbe7a, 0.24);
    v.glowPool(g, 75.2, 0.034, 30.7, 8.0, 5.6, 0xffb066, 0.26);
  })();

  // ------------------------------ 河灯小摊（69.3, 31.4） ------------------------------
  (function lanternStall() {
    const sx = 69.3, sz = 31.4;
    const woodR = K.toon(0x6a3a3a), woodD = K.toon(0x4a2626);
    v.box(g, sx - 0.6, sx + 0.6, 0.36, 0.95, sz - 0.42, sz + 0.42, woodR);
    v.box(g, sx - 0.68, sx + 0.68, 0.95, 1.04, sz - 0.5, sz + 0.5, K.toon(0xc98a56));
    v.box(g, sx - 0.62, sx + 0.62, 0.18, 0.38, sz - 0.4, sz + 0.4, woodD);
    for (const [wx, wz] of [[sx - 0.45, sz + 0.45], [sx + 0.45, sz + 0.45]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 14), K.toon(0x2a3452));
      w.rotation.x = PI / 2;
      w.position.set(wx, 0.2, wz);
      v.finish(w, g, {});
    }
    for (const [px, pz] of [[sx - 0.56, sz - 0.42], [sx + 0.56, sz - 0.42], [sx - 0.56, sz + 0.42], [sx + 0.56, sz + 0.42]]) {
      v.cyl(g, px, 0.95, 2.08, pz, 0.035, 0.04, woodD, { seg: 8 });
    }
    v.boxM(g, sx - 0.76, sx + 0.76, 2.04, 2.12, sz - 0.6, sz + 0.6, [
      K.toon(0x7c3b34), K.toon(0x7c3b34), K.toonMap(makeStripe2('#a8423c', '#f2e3c8')), K.toon(0x6a2f2c), K.toon(0x7c3b34), K.toon(0x7c3b34),
    ]);
    // 摊上的河灯
    const lc = [0xffb35c, 0xff8fb8, 0xffd47a, 0xff9c6b, 0xffa7c4];
    for (let i = 0; i < 5; i++) {
      const lx = sx - 0.42 + (i % 3) * 0.36, lz = sz - 0.14 + Math.floor(i / 3) * 0.3;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU;
        v.ico(g, lx + Math.cos(a) * 0.08, 1.1, lz + Math.sin(a) * 0.08, 0.06, K.toon(0xffc9d8), { detail: 0, cast: false });
      }
      v.ico(g, lx, 1.14, lz, 0.06, K.glow(lc[i], 2.0), { detail: 0, cast: false });
    }
    // 棚下挂的三盏小灯笼
    for (const lx of [sx - 0.32, sx, sx + 0.32]) {
      v.cyl(g, lx, 1.66, 2.04, sz - 0.36, 0.012, 0.012, K.toon(0x2a1c1c), { seg: 6 });
      const lan = v.ico(g, lx, 1.5, sz - 0.36, 0.14, K.glow(0xff8248, 1.9), { detail: 1, cast: false });
      lan.scale.set(0.9, 1.14, 0.9);
      v.glowSprite(g, lx, 1.5, sz - 0.24, 1.6, 1.6, 0xff8a52, 0.44);
    }
    // 小招牌（朝北，对着码头来路）
    v.box(g, sx - 0.5, sx + 0.5, 1.76, 2.02, sz - 0.56, sz - 0.5, K.toon(0x2a1416));
    v.plane(g, 0.94, 0.24, K.glowMap(makeSign(384, 96, '#2a1416', '河灯', 'RIVER LANTERNS', '#ffe2b0', '#ff8a5c', '#a8503c'), 1.22), sx, 1.89, sz - 0.565, { ry: PI });
    v.glowSprite(g, sx, 1.5, sz - 0.6, 4.4, 3.0, 0xff9a62, 0.3);
    v.glowPool(g, sx, 0.035, sz - 0.55, 5.0, 3.6, 0xff9a62, 0.22);
  })();

  // ------------------------------ 河堤望远镜（69.6, 18.95） ------------------------------
  (function telescope() {
    const tx = 69.6, tz = 18.95;
    v.cyl(g, tx, 0, 0.14, tz, 0.2, 0.25, K.toon(0x3b476b), { seg: 14 });
    v.cyl(g, tx, 0.14, 1.2, tz, 0.07, 0.09, K.toon(0x55628a), { seg: 12 });
    v.box(g, tx - 0.15, tx + 0.15, 1.14, 1.3, tz - 0.12, tz + 0.12, K.toon(0x2c3450));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.145, 1.1, 16), K.toon(0x8a97b8));
    tube.rotation.z = -PI / 2 + 0.24;
    tube.position.set(tx + 0.24, 1.36, tz);
    v.finish(tube, g, {});
    v.ico(g, tx + 0.77, 1.49, tz, 0.095, K.glow(0x8fd6ff, 1.7), { detail: 0, cast: false });
    v.glowSprite(g, tx + 0.77, 1.49, tz, 1.2, 1.1, 0x8fd6ff, 0.34);
  })();

  // ------------------------------ 河畔公园（x 52..66.5, z 29.8..37.6） ------------------------------
  (function riverPark() {
    v.plane(g, 14.5, 7.8, tiledMat(v, makeGrass(), 4, 2.2), 59.25, 0.005, 33.7, { rx: -PI / 2, cast: false });
    // 从斑马线延伸进公园的石径
    v.plane(g, 1.4, 7.7, tiledMat(v, makePlazaTile(), 0.45, 2.1), 53.3, 0.008, 33.7, { rx: -PI / 2, cast: false });
    mkTree('tree-river-park-1', 54.2, 31.8, 0.45, 1.02);
    mkTree('tree-river-park-2', 64.5, 32.3, 0.45, 1.08);
    mkTree('tree-river-park-3', 59.6, 36.0, 0.45, 0.95);
    mkBench(61.8, 33.2);
    mkLamp(59.4, 31.55, 3.2);
  })();

  // ============================ 南延：雨夜南街 · 生活区 ============================

  // ------------------------------ 路网：公园西路 / 河堤路 / 雨夜南街 / 人行道与标线 ------------------------------
  (function southRoads() {
    const asphalt = K.toon(0x101a30), curb = K.toon(0x3a476b), lineM = K.toon(0x8e9cc2), lineW = K.toon(0xc4cfe8);
    // 公园西路（x 1.3..4.15）与河堤路（x 47.4..50.6），自雨夜大道向南接雨夜南街
    v.plane(g, 2.85, 21.8, asphalt, 2.725, 0.005, 40.3, { rx: -PI / 2, cast: false });
    v.plane(g, 3.2, 21.8, asphalt, 49.0, 0.005, 40.3, { rx: -PI / 2, cast: false });
    // 雨夜南街（x 1.3..66.5, z 48.0..51.2）
    v.plane(g, 65.2, 3.2, asphalt, 33.9, 0.005, 49.6, { rx: -PI / 2, cast: false });
    // 南侧人行道（z 51.2..52.75）与北侧人行道（两段，避开河堤路路口）
    v.plane(g, 65.2, 1.55, tiledMat(v, makePlazaTile(), 18, 0.5), 33.9, 0.006, 51.975, { rx: -PI / 2, cast: false });
    v.plane(g, 43.0, 1.2, tiledMat(v, makePlazaTile(), 12, 0.4), 25.78, 0.006, 47.4, { rx: -PI / 2, cast: false });
    v.plane(g, 15.8, 1.2, tiledMat(v, makePlazaTile(), 4.5, 0.4), 58.6, 0.006, 47.4, { rx: -PI / 2, cast: false });
    // 路缘石
    v.box(g, 1.18, 1.3, 0, 0.1, 29.5, 51.2, curb, { cast: false });
    v.box(g, 4.15, 4.27, 0, 0.1, 29.5, 47.9, curb, { cast: false });
    v.box(g, 47.28, 47.4, 0, 0.1, 29.5, 47.9, curb, { cast: false });
    v.box(g, 50.6, 50.72, 0, 0.1, 29.5, 47.9, curb, { cast: false });
    v.box(g, 4.27, 47.28, 0, 0.1, 47.88, 48.0, curb, { cast: false });
    v.box(g, 50.72, 66.5, 0, 0.1, 47.88, 48.0, curb, { cast: false });
    v.box(g, 1.3, 66.5, 0, 0.1, 51.2, 51.32, curb, { cast: false });
    // 南街中心虚线
    for (let x = 5.4; x < 62.6; x += 3.4) {
      if (x > 11.6 && x < 16.2) continue; // 公交总站前斑马线
      if (x > 33.5 && x < 37.5) continue; // 夜市/加油站之间斑马线
      if (x > 45.5 && x < 52.0) continue; // 河堤路路口
      v.box(g, x, x + 1.7, 0.008, 0.02, 49.55, 49.65, lineM, { cast: false, receive: false });
    }
    // 两条连接路中心虚线
    for (let z = 31.2; z < 47.5; z += 3.2) {
      if (!(z > 43.6)) v.box(g, 48.95, 49.05, 0.008, 0.02, z, z + 1.6, lineM, { cast: false, receive: false });
      if (!(z > 36.0 && z < 39.2) && !(z > 45.0)) v.box(g, 2.66, 2.76, 0.008, 0.02, z, z + 1.6, lineM, { cast: false, receive: false });
    }
    // 斑马线：南街（公交总站前、夜市与加油站之间）+ 河堤路（河畔南站北侧）+ 公园西路（公园南口）
    for (const cx of [14.3, 36.0]) {
      for (let i = 0; i < 6; i++) v.plane(g, 2.7, 0.26, lineW, cx, 0.012, 48.3 + i * 0.46, { rx: -PI / 2, cast: false });
    }
    for (let i = 0; i < 6; i++) {
      v.plane(g, 0.26, 2.7, lineW, 47.55 + i * 0.46, 0.012, 45.2, { rx: -PI / 2, cast: false });
      v.plane(g, 0.26, 2.7, lineW, 1.4 + i * 0.44, 0.012, 37.6, { rx: -PI / 2, cast: false });
    }
    // 后巷三棵老树与南街两侧路灯
    mkTree('tree-south-1', 8.0, 39.25, 0.45, 1.02);
    mkTree('tree-south-2', 24.5, 39.2, 0.45, 1.08);
    mkTree('tree-south-3', 43.2, 39.25, 0.45, 0.96);
    for (const [lx, lz] of [[17.0, 46.6], [28.7, 46.6], [37.1, 46.6], [60.1, 46.65]]) mkLamp(lx, lz, 3.3);
    for (const [lx, lz] of [[5.6, 52.2], [22.2, 52.3], [34.5, 52.3], [46.7, 52.3], [57.1, 52.3]]) mkLamp(lx, lz, 3.3);
  })();

  // ------------------------------ 市政北排：雨夜镇公所（x 5.4..15.8, z 40.6..47.0, h 5.2） ------------------------------
  (function townhall() {
    const x0 = 5.4, x1 = 15.8, z0 = 40.6, z1 = 47.0, h = 5.2;
    const wall = K.toon(0x6a6272), wallD = K.toon(0x4a4456), trim = K.toon(0xcdc0a6), roofD = K.toon(0x2c3350), col = K.toon(0xd6cbb4);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.5, z0 - 0.04, z1 + 0.08, wallD);
    v.box(g, x0 - 0.12, x1 + 0.12, h - 0.34, h, z0 - 0.12, z1 + 0.14, trim);
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.16, z0 - 0.12, z1 + 0.14, roofD);
    v.box(g, x0 - 0.1, x1 + 0.1, h + 0.16, h + 0.46, z0 - 0.1, z0 + 0.12, trim);
    v.box(g, x0 - 0.1, x0 + 0.12, h + 0.16, h + 0.46, z0 + 0.12, z1 + 0.12, trim);
    v.box(g, x1 - 0.12, x1 + 0.1, h + 0.16, h + 0.46, z0 + 0.12, z1 + 0.12, trim);
    // 门廊：四根石柱 + 檐部 + 牌匾 + 台阶
    for (const cx of [8.55, 9.85, 11.35, 12.65]) {
      v.cyl(g, cx, 0.46, 4.2, z1 + 0.42, 0.13, 0.15, col, { seg: 12 });
      v.box(g, cx - 0.2, cx + 0.2, 0.46, 0.62, z1 + 0.22, z1 + 0.62, col);
      v.box(g, cx - 0.19, cx + 0.19, 4.08, 4.22, z1 + 0.23, z1 + 0.61, col);
    }
    v.box(g, 8.25, 12.95, 4.22, 4.52, z1 + 0.02, z1 + 0.72, trim);
    v.box(g, 8.3, 12.9, 4.52, 5.08, z1 + 0.26, z1 + 0.52, wallD);
    v.plane(g, 4.3, 0.5, K.glowMap(makeSign(768, 128, '#251f33', '雨夜镇公所', 'RAINY TOWN HALL · 24H 值班', '#ffe9c4', '#ffb65c', '#c9a25c'), 1.3), 10.6, 4.8, z1 + 0.53);
    v.box(g, 8.15, 13.05, 0, 0.3, z1, z1 + 0.74, K.toon(0x8f8878), { cast: false });
    v.box(g, 8.05, 13.15, 0, 0.12, z1 + 0.74, z1 + 0.92, K.toon(0x7c7668), { cast: false });
    // 正门与两侧高窗
    v.box(g, 9.9, 11.3, 0.46, 2.72, z1, z1 + 0.05, wallD);
    v.plane(g, 1.26, 2.06, K.glowMap(v.T.litWindow2, 1.12), 10.6, 1.52, z1 + 0.06);
    v.box(g, 10.56, 10.64, 0.6, 2.6, z1 + 0.06, z1 + 0.09, trim);
    for (const wx of [6.35, 7.5, 13.7, 14.85]) {
      v.box(g, wx - 0.48, wx + 0.48, 0.98, 2.72, z1, z1 + 0.04, wallD);
      v.plane(g, 0.8, 1.56, K.glowMap(v.T.litWindow, 1.05), wx, 1.86, z1 + 0.05);
      v.box(g, wx - 0.54, wx + 0.54, 0.9, 0.98, z1, z1 + 0.1, trim);
      v.box(g, wx - 0.48, wx + 0.48, 3.5, 4.12, z1, z1 + 0.04, wallD);
      v.plane(g, 0.78, 0.54, K.glowMap(v.T.litWindow2, 0.95), wx, 3.82, z1 + 0.05);
      v.box(g, wx - 0.52, wx + 0.52, 3.44, 3.5, z1, z1 + 0.08, trim);
    }
    // 钟楼
    v.box(g, 9.4, 11.8, h, h + 2.45, 41.9, 44.3, wall);
    v.box(g, 9.3, 11.9, h + 2.45, h + 2.62, 41.8, 44.4, trim);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.72, 1.15, 4), K.toon(0x2c3350));
    spire.rotation.y = PI / 4;
    spire.position.set(10.6, h + 3.19, 43.1);
    v.finish(spire, g, {});
    v.rod(g, 10.6, h + 3.7, 43.1, 10.6, h + 4.35, 43.1, 0.035, K.toon(0xc9a25c), { seg: 6 });
    v.ico(g, 10.6, h + 4.42, 43.1, 0.11, K.glow(0xffd27a, 1.9), { detail: 1, cast: false });
    v.box(g, 10.0, 11.2, h + 0.75, h + 2.05, 44.3, 44.38, K.toon(0x1c1a2a));
    v.plane(g, 1.05, 1.05, K.glowMap(makeClockFace(), 1.12), 10.6, h + 1.4, 44.39);
    v.glowSprite(g, 10.6, h + 1.4, 44.8, 3.2, 3.0, 0xffd89a, 0.38);
    // 屋顶设备
    v.boxM(g, 6.5, 7.8, h + 0.16, h + 0.78, 42.4, 43.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    // 灯光
    v.glowSprite(g, 10.6, 2.6, z1 + 0.9, 9.5, 4.4, 0xffc47a, 0.22);
    v.glowSprite(g, 10.6, 1.5, z1 + 0.6, 5.0, 3.0, 0xffd9a0, 0.2);
    v.glowPool(g, 10.6, 0.034, 47.5, 11.5, 5.0, 0xffb66a, 0.2);
  })();

  // ------------------------------ 雨夜图书馆（x 18.2..27.6, z 40.9..47.2, h 4.9） ------------------------------
  (function library() {
    const x0 = 18.2, x1 = 27.6, z0 = 40.9, z1 = 47.2, h = 4.9;
    const wall = K.toon(0x6b3f3c), wallD = K.toon(0x45282b), trim = K.toon(0xd7c7a9), roofD = K.toon(0x2b2438), col = K.toon(0xdccfb6);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.45, z0 - 0.04, z1 + 0.08, wallD);
    v.box(g, x0 - 0.1, x1 + 0.1, h - 0.3, h, z0 - 0.1, z1 + 0.12, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h, h + 0.16, z0 - 0.1, z1 + 0.12, roofD);
    v.box(g, x0 - 0.1, x0 + 0.1, h + 0.16, h + 0.44, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x1 - 0.1, x1 + 0.1, h + 0.16, h + 0.44, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h + 0.16, h + 0.44, z1 - 0.1, z1 + 0.12, trim);
    // 高窗：一层四扇 + 二层小窗
    [19.55, 20.9, 24.55, 25.9].forEach((wx, i) => {
      v.box(g, wx - 0.52, wx + 0.52, 0.82, 2.78, z1, z1 + 0.04, wallD);
      v.plane(g, 0.86, 1.76, K.glowMap(i % 2 ? v.T.litWindow : v.T.litWindow2, 1.08), wx, 1.8, z1 + 0.05);
      v.box(g, wx - 0.56, wx + 0.56, 0.76, 0.86, z1, z1 + 0.1, trim);
      v.box(g, wx - 0.5, wx + 0.5, 3.5, 4.14, z1, z1 + 0.04, wallD);
      v.plane(g, 0.8, 0.54, K.glowMap(v.T.litWindow2, 0.94), wx, 3.82, z1 + 0.05);
      v.box(g, wx - 0.54, wx + 0.54, 3.44, 3.5, z1, z1 + 0.08, trim);
    });
    // 门廊（两柱 + 檐部 + 招牌 + 台阶）
    for (const cx of [21.75, 24.05]) {
      v.cyl(g, cx, 0.42, 3.38, z1 + 0.42, 0.14, 0.16, col, { seg: 12 });
      v.box(g, cx - 0.21, cx + 0.21, 0.42, 0.58, z1 + 0.2, z1 + 0.64, col);
      v.box(g, cx - 0.2, cx + 0.2, 3.26, 3.4, z1 + 0.21, z1 + 0.63, col);
    }
    v.box(g, 21.45, 24.35, 3.4, 3.74, z1, z1 + 0.72, trim);
    v.box(g, 21.3, 24.5, 3.78, 4.52, z1 + 0.2, z1 + 0.46, wallD);
    v.plane(g, 3.1, 0.64, K.glowMap(makeSign(640, 128, '#261a1a', '雨夜图书馆', 'LIBRARY · 深夜阅览室', '#ffe9c4', '#ffb65c', '#b98a5c'), 1.32), 22.9, 4.15, z1 + 0.47);
    v.box(g, 21.4, 24.4, 0.42, 2.72, z1, z1 + 0.05, wallD);
    v.plane(g, 1.16, 2.02, K.glowMap(v.T.litWindow, 1.16), 22.9, 1.52, z1 + 0.06);
    v.box(g, 22.86, 22.94, 0.52, 2.62, z1 + 0.06, z1 + 0.09, trim);
    v.box(g, 21.2, 24.6, 0, 0.2, z1 + 0.02, z1 + 0.9, K.toon(0x857f72), { cast: false });
    // 屋顶天窗
    v.box(g, 20.5, 25.3, h + 0.16, h + 0.5, 42.7, 44.2, wallD);
    v.plane(g, 4.5, 1.2, K.glow(0xffe0a8, 0.9), 22.9, h + 0.505, 43.45, { rx: -PI / 2, cast: false });
    for (const sx of [20.9, 22.4, 23.9, 25.0]) v.box(g, sx - 0.04, sx + 0.04, h + 0.5, h + 0.56, 42.7, 44.2, roofD, { cast: false });
    v.glowSprite(g, 22.9, h + 0.9, 43.45, 5.6, 3.0, 0xffd08a, 0.26);
    v.glowSprite(g, 22.9, 2.5, z1 + 0.8, 8.4, 4.2, 0xffbf78, 0.22);
    v.glowPool(g, 22.9, 0.034, 47.7, 9.6, 4.6, 0xffb66a, 0.19);
  })();

  // ------------------------------ 雨夜诊所（x 29.8..36.0, z 41.3..47.1, h 3.7） ------------------------------
  (function clinic() {
    const x0 = 29.8, x1 = 36.0, z0 = 41.3, z1 = 47.1, h = 3.7;
    const wall = K.toon(0x6aa39c), wallD = K.toon(0x3f6a68), trim = K.toon(0xe6f1ec), roofD = K.toon(0x2c414a);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.42, z0 - 0.04, z1 + 0.07, wallD);
    v.box(g, x0 - 0.1, x1 + 0.1, h - 0.26, h, z0 - 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h, h + 0.15, z0 - 0.1, z1 + 0.1, roofD);
    v.box(g, x0 - 0.1, x0 + 0.1, h + 0.15, h + 0.42, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x1 - 0.1, x1 + 0.1, h + 0.15, h + 0.42, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h + 0.15, h + 0.42, z1 - 0.1, z1 + 0.1, trim);
    // 两扇明亮橱窗
    for (const wx of [30.9, 34.9]) {
      v.box(g, wx - 0.82, wx + 0.82, 0.62, 2.34, z1, z1 + 0.04, trim);
      v.plane(g, 1.5, 1.56, K.glowMap(v.T.litWindow, 1.02), wx, 1.48, z1 + 0.05);
      v.box(g, wx - 0.03, wx + 0.03, 0.7, 2.26, z1 + 0.05, z1 + 0.075, trim);
    }
    // 玻璃门与雨棚
    v.box(g, 31.95, 33.85, 0, 2.42, z1, z1 + 0.05, wallD);
    v.plane(g, 1.5, 2.04, K.glowMap(v.T.litWindow2, 1.14), 32.9, 1.28, z1 + 0.06);
    for (const dx of [32.12, 32.9, 33.68]) v.box(g, dx - 0.035, dx + 0.035, 0.24, 2.3, z1 + 0.06, z1 + 0.09, trim);
    v.box(g, 31.7, 34.1, 2.3, 2.4, z1, z1 + 0.56, trim);
    v.box(g, 31.5, 34.3, 2.4, 2.5, z1 + 0.5, z1 + 0.58, K.toon(0xbfe8dc));
    // 招牌
    v.box(g, 30.35, 35.45, 2.66, 3.2, z1, z1 + 0.12, K.toon(0x103638));
    v.plane(g, 4.75, 0.5, K.glowMap(makeSign(640, 128, '#123c3f', '雨夜诊所', 'RAINY CLINIC · 24H 急诊', '#eafff7', '#7fffe0', '#3f9a8c'), 1.3), 32.9, 2.93, z1 + 0.13);
    // 屋顶发光绿十字
    v.box(g, 32.86, 32.94, h + 0.15, h + 1.5, 42.5, 42.64, K.toon(0x2c414a));
    v.box(g, 32.3, 33.5, h + 0.68, h + 0.92, 42.44, 42.62, K.glow(0x52ffb0, 1.75), { cast: false });
    v.box(g, 32.78, 33.02, h + 0.3, h + 1.45, 42.44, 42.62, K.glow(0x52ffb0, 1.75), { cast: false });
    v.glowSprite(g, 32.9, h + 0.95, 42.9, 3.2, 3.0, 0x66ffb8, 0.42);
    // 屋顶空调
    v.boxM(g, 34.2, 35.3, h + 0.15, h + 0.72, 43.6, 44.4, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.glowSprite(g, 32.9, 2.3, z1 + 0.8, 7.6, 3.8, 0xbff5e6, 0.2);
    v.glowPool(g, 32.9, 0.034, 47.5, 8.8, 4.4, 0x8ff0d0, 0.17);
  })();

  // ------------------------------ 雨夜小学（x 38.2..46.8, z 40.5..47.0, h 4.3） ------------------------------
  (function school() {
    const x0 = 38.2, x1 = 46.8, z0 = 40.5, z1 = 47.0, h = 4.3;
    const wall = K.toon(0x8a7656), wallD = K.toon(0x5b4636), trim = K.toon(0xd9cdb4), roofD = K.toon(0x30324e), red = K.toon(0x9c4b3c);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.46, z0 - 0.04, z1 + 0.08, wallD);
    v.box(g, x0 - 0.12, x1 + 0.12, h - 0.28, h, z0 - 0.12, z1 + 0.12, trim);
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.16, z0 - 0.12, z1 + 0.12, roofD);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.16, h + 0.44, z0 - 0.12, z0 + 0.12, red);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.16, h + 0.44, z0 + 0.12, z1 - 0.12, red);
    v.box(g, x1 - 0.12, x1 + 0.12, h + 0.16, h + 0.44, z0 + 0.12, z1 - 0.12, red);
    // 两排教室窗（一层暖黄 + 二层偏白）
    for (const wx of [39.3, 40.9, 44.1, 45.7]) {
      v.box(g, wx - 0.56, wx + 0.56, 0.9, 2.34, z1, z1 + 0.035, wallD);
      v.plane(g, 0.96, 1.32, K.glowMap(v.T.litWindow, 1.04), wx, 1.62, z1 + 0.045);
      v.box(g, wx - 0.03, wx + 0.03, 0.96, 2.28, z1 + 0.045, z1 + 0.07, trim);
      v.box(g, wx - 0.6, wx + 0.6, 0.84, 0.92, z1, z1 + 0.09, trim);
      v.box(g, wx - 0.56, wx + 0.56, 2.81, 3.83, z1, z1 + 0.035, wallD);
      v.plane(g, 0.96, 0.9, K.glowMap(v.T.litWindow2, 0.98), wx, 3.32, z1 + 0.045);
      v.box(g, wx - 0.03, wx + 0.03, 2.87, 3.77, z1 + 0.045, z1 + 0.07, trim);
    }
    // 正门 + 门廊 + 校牌
    v.box(g, 41.72, 43.28, 0.2, 2.34, z1, z1 + 0.05, wallD);
    v.plane(g, 1.36, 1.94, K.glowMap(v.T.litWindow2, 1.14), 42.5, 1.24, z1 + 0.06);
    v.box(g, 42.46, 42.54, 0.3, 2.2, z1 + 0.06, z1 + 0.09, trim);
    v.box(g, 41.35, 43.65, 2.42, 2.54, z1, z1 + 0.66, red);
    v.box(g, 41.4, 43.6, 2.4, 2.46, z1 + 0.6, z1 + 0.72, K.glow(0xffc46b, 1.05), { cast: false });
    v.box(g, 41.0, 44.0, 2.72, 3.24, z1 + 0.02, z1 + 0.14, K.toon(0x1b3a32));
    v.plane(g, 2.9, 0.46, K.glowMap(makeSign(640, 128, '#17352d', '雨夜小学', 'RAINY NIGHT PRIMARY SCHOOL', '#f4ffe6', '#ffd98a', '#7fae8a'), 1.28), 42.5, 2.98, z1 + 0.15);
    // 屋顶小钟亭
    v.box(g, 41.9, 43.1, h + 0.16, h + 1.05, 43.2, 44.4, wall);
    v.box(g, 41.8, 43.2, h + 1.05, h + 1.16, 43.1, 44.5, roofD);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.06, 0.5, 4), K.toon(0x9c4b3c));
    cap.rotation.y = PI / 4;
    cap.position.set(42.5, h + 1.4, 43.8);
    v.finish(cap, g, {});
    v.glowSprite(g, 42.5, h + 0.7, 44.2, 2.4, 2.0, 0xffd08a, 0.22);
    // 旗杆（贴在西南墙角，不挡人行道）
    v.cyl(g, 38.75, 0, 5.3, 47.1, 0.035, 0.055, K.toon(0xb9c4d8), { seg: 10 });
    v.box(g, 38.6, 38.9, 0, 0.22, 46.98, 47.2, wallD);
    v.ico(g, 38.75, 5.34, 47.1, 0.07, K.glow(0xffd27a, 1.8), { detail: 1, cast: false });
    v.plane(g, 1.05, 0.66, K.glowMap(makeFlag(), 0.92), 39.3, 4.9, 47.125);
    v.glowSprite(g, 42.5, 2.2, z1 + 0.8, 9.0, 4.0, 0xffc47a, 0.2);
    v.glowPool(g, 42.5, 0.034, 47.6, 9.6, 4.4, 0xffb66a, 0.18);
  })();

  // ------------------------------ 后巷：北排建筑的后门灯 / 小窗 / 垃圾桶 ------------------------------
  (function backLane() {
    const doors = [
      [13.1, 40.6, 1], [20.3, 40.9, 0], [25.6, 40.9, 1], [33.3, 41.3, 0], [40.4, 40.5, 1], [44.7, 40.5, 0],
    ];
    for (const [dx, dz, alt] of doors) {
      v.box(g, dx - 0.46, dx + 0.46, 0, 2.08, dz - 0.05, dz, K.toon(0x1a2238));
      v.plane(g, 0.66, 1.62, K.glowMap(alt ? v.T.litWindow2 : v.T.litWindow, 0.9), dx, 1.06, dz - 0.06, { ry: PI });
      v.ico(g, dx, 2.32, dz - 0.16, 0.065, K.glow(0xffdca0, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, dx, 2.3, dz - 0.4, 1.9, 1.6, 0xffc47a, 0.32);
      v.glowPool(g, dx, 0.032, dz - 0.75, 3.0, 2.2, 0xffb666, 0.16);
    }
    const bin = (bx, bz) => {
      v.cyl(g, bx, 0, 0.72, bz, 0.24, 0.2, K.toon(0x4a6a72), { seg: 12 });
      v.cyl(g, bx, 0.72, 0.82, bz, 0.27, 0.25, K.toon(0x33505a), { seg: 12 });
      v.box(g, bx - 0.15, bx + 0.15, 0.82, 0.87, bz - 0.05, bz + 0.05, K.toon(0x22323c));
    };
    bin(12.2, 39.4); bin(31.0, 39.5); bin(45.6, 39.3);
  })();

  // ------------------------------ 雨夜公交总站（x 6.6..21.6, z 53.0..59.2, h 4.8） ------------------------------
  (function busTerminal() {
    const x0 = 6.6, x1 = 21.6, z0 = 53.0, z1 = 59.2, h = 4.8;
    const wall = K.toon(0x3c5079), wallD = K.toon(0x263350), trim = K.toon(0xd9d2c0), roofD = K.toon(0x222b46), steel = K.toon(0x5a6788);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.52, z0 - 0.06, z1 + 0.06, wallD);
    v.box(g, x0 - 0.12, x1 + 0.12, h - 0.3, h, z0 - 0.12, z1 + 0.12, trim);
    v.box(g, x0 - 0.12, x1 + 0.12, h, h + 0.18, z0 - 0.12, z1 + 0.12, roofD);
    v.box(g, x0 - 0.12, x0 + 0.12, h + 0.18, h + 0.52, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x1 - 0.12, x1 + 0.12, h + 0.18, h + 0.52, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.12, x1 + 0.12, h + 0.18, h + 0.52, z0 - 0.12, z0 + 0.12, trim);
    // 候车大厅玻璃门（三扇）
    for (const dx of [9.9, 11.4, 12.9]) {
      v.box(g, dx - 0.56, dx + 0.56, 0.28, 2.45, z1, z1 + 0.04, wallD);
      v.plane(g, 0.94, 2.0, K.glowMap(v.T.litWindow2, 1.12), dx, 1.3, z1 + 0.05);
      v.box(g, dx - 0.02, dx + 0.02, 0.34, 2.38, z1 + 0.05, z1 + 0.08, trim);
    }
    v.box(g, 9.2, 13.6, 2.46, 2.62, z1, z1 + 0.2, trim);
    // 发车信息屏
    v.box(g, 14.55, 19.45, 1.28, 3.42, z1, z1 + 0.1, K.toon(0x0b1524));
    v.plane(g, 4.7, 1.94, K.glowMap(makeDeparture(), 1.08), 17.0, 2.35, z1 + 0.11);
    v.glowSprite(g, 17.0, 2.35, z1 + 0.55, 5.4, 3.0, 0x8fd0ff, 0.2);
    // 西侧橱窗与东侧竖招
    v.box(g, 7.05, 8.65, 0.7, 2.5, z1, z1 + 0.04, wallD);
    v.plane(g, 1.4, 1.6, K.glowMap(v.T.litWindow, 1.04), 7.85, 1.6, z1 + 0.05);
    v.box(g, 20.0, 20.96, 1.1, 3.4, z1, z1 + 0.12, K.toon(0x12233f));
    v.plane(g, 0.74, 2.1, K.glowMap(makeVertSign('公交总站', '#12233f', '#ffe7b0', '#ffb64a'), 1.34), 20.48, 2.25, z1 + 0.13);
    v.glowSprite(g, 20.48, 2.25, z1 + 0.6, 2.2, 3.0, 0xffc06a, 0.28);
    // 主招牌
    v.box(g, 8.3, 20.3, 3.78, 4.46, z1, z1 + 0.16, K.toon(0x101d38));
    v.plane(g, 11.4, 0.62, K.glowMap(makeSign(1024, 128, '#101d38', '雨夜公交 · RAINY TRANSIT', 'N24 夜班环线 · 城乡公交 · 24H 候车大厅', '#fff3d6', '#ffcf5c', '#ffcf5c'), 1.36), 14.2, 4.12, z1 + 0.17);
    // 出檐雨棚（前排立柱 + 檐口灯带 + 筒灯）
    v.box(g, 7.3, 21.3, 4.3, 4.58, 51.7, 53.1, K.toon(0x2f3c60));
    v.box(g, 7.28, 21.32, 4.24, 4.36, 51.68, 51.76, K.glow(0xffc46b, 1.15), { cast: false });
    for (let lx = 8.1; lx < 21; lx += 1.3) {
      v.ico(g, lx, 4.26, 52.35, 0.06, K.glow(0xffe2a6, 2.2), { detail: 0, cast: false });
    }
    for (const [cx, cz] of [[7.8, 52.3], [11.5, 52.3], [15.2, 52.3], [21.0, 52.3]]) {
      v.box(g, cx - 0.09, cx + 0.09, 0, 4.3, cz - 0.09, cz + 0.09, steel);
      v.box(g, cx - 0.14, cx + 0.14, 0, 0.3, cz - 0.14, cz + 0.14, wallD);
    }
    // 屋顶设备
    const acMats = [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)];
    v.boxM(g, 8.8, 10.4, h + 0.18, h + 0.84, 54.4, 55.3, acMats);
    v.boxM(g, 17.2, 18.6, h + 0.18, h + 0.84, 54.6, 55.5, acMats);
    v.cyl(g, 12.4, h + 0.18, h + 1.5, 57.3, 0.5, 0.5, K.toon(0x7a8aa8), { seg: 14 });
    v.cyl(g, 12.4, h + 1.5, h + 1.68, 57.3, 0.54, 0.54, K.toon(0x9aa8c4), { seg: 14 });
    // 灯光
    v.glowSprite(g, 14.2, 3.6, 52.9, 15, 5.0, 0xffc47a, 0.24);
    v.glowSprite(g, 17.0, 2.3, 52.6, 6.0, 3.2, 0x8fd0ff, 0.17);
    v.glowPool(g, 14.2, 0.034, 52.2, 15.5, 5.4, 0xffb66a, 0.2);
    v.glowPool(g, 17.0, 0.034, 51.7, 6.4, 3.0, 0x6fb0ff, 0.14);
  })();

  // ------------------------------ 南街夜市（x 22.8..33.6, z 52.7..59.4） ------------------------------
  (function nightMarket() {
    v.plane(g, 10.8, 6.7, tiledMat(v, makePlazaTile(), 3.4, 2.1), 28.2, 0.006, 56.05, { rx: -PI / 2, cast: false });
    const pole = K.toon(0x3c4868), woodS = K.toon(0xc08a56), dark = K.toon(0x2c3350);
    // 四角灯杆与串灯
    const corners = [[22.9, 52.85], [33.5, 52.85], [22.9, 59.2], [33.5, 59.2]];
    for (const [px, pz] of corners) {
      v.cyl(g, px, 0, 2.86, pz, 0.05, 0.075, pole, { seg: 10 });
      v.cyl(g, px, 0, 0.14, pz, 0.14, 0.16, dark, { seg: 10 });
      v.ico(g, px, 2.92, pz, 0.075, K.glow(0xffd98a, 2.1), { detail: 1, cast: false });
      v.glowSprite(g, px, 2.9, pz, 1.9, 1.7, 0xffc47a, 0.34);
    }
    const bulb = (x, y, z, i) => {
      const cols = [0xffd98a, 0xff9bc0, 0x9fe0ff, 0xffc46a];
      v.ico(g, x, y, z, 0.05, K.glow(cols[i % cols.length], 2.0), { detail: 0, cast: false });
    };
    const stringLine = (ax, az, bx, bz, y0, sag, n) => {
      for (let i = 1; i < n; i++) {
        const t = i / n;
        bulb(ax + (bx - ax) * t, y0 - Math.sin(PI * t) * sag, az + (bz - az) * t, i);
      }
    };
    stringLine(22.9, 52.85, 33.5, 52.85, 2.82, 0.42, 13);
    stringLine(22.9, 59.2, 33.5, 59.2, 2.82, 0.42, 13);
    stringLine(22.9, 52.85, 22.9, 59.2, 2.82, 0.4, 9);
    stringLine(33.5, 52.85, 33.5, 59.2, 2.82, 0.4, 9);

    // 烤肠摊（正面朝北）
    {
      const sx = 25.6, sz = 55.2;
      v.box(g, sx - 0.95, sx + 0.95, 0.14, 0.9, sz - 0.3, sz + 0.42, K.toon(0x4a5878));
      v.box(g, sx - 1.0, sx + 1.0, 0.9, 0.99, sz - 0.42, sz + 0.48, woodS);
      for (const [wx, wz] of [[sx - 0.72, sz - 0.34], [sx + 0.72, sz - 0.34]]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), K.toon(0x22283c));
        wheel.rotation.x = PI / 2;
        wheel.position.set(wx, 0.22, wz);
        v.finish(wheel, g, {});
      }
      // 烤盘与一排烤肠
      v.box(g, sx - 0.78, sx + 0.78, 1.0, 1.12, sz - 0.26, sz + 0.2, K.toon(0x3a3a44));
      v.box(g, sx - 0.72, sx + 0.72, 1.12, 1.135, sz - 0.2, sz + 0.14, K.glow(0xff7a3c, 1.1), { cast: false, receive: false });
      for (let i = 0; i < 6; i++) {
        const bx = sx - 0.6 + i * 0.24;
        v.rod(g, bx, 1.2, sz - 0.16, bx, 1.2, sz + 0.12, 0.05, K.toon(0xb5532c), { seg: 8 });
      }
      v.glowSprite(g, sx, 1.25, sz - 0.1, 2.6, 1.6, 0xff9448, 0.4);
      // 四柱与条纹棚
      for (const [px, pz] of [[sx - 0.92, sz - 0.44], [sx + 0.92, sz - 0.44], [sx - 0.92, sz + 0.52], [sx + 0.92, sz + 0.52]]) {
        v.box(g, px - 0.035, px + 0.035, 0, 2.22, pz - 0.035, pz + 0.035, dark);
      }
      v.boxM(g, sx - 1.08, sx + 1.08, 2.22, 2.34, sz - 0.6, sz + 0.6, [
        K.toon(0x8a3c34), K.toon(0x8a3c34), K.toonMap(makeStripe2('#a8423c', '#f2e3c8')), K.toon(0x8a3c34), K.toon(0xa8423c), K.toon(0x8a3c34),
      ]);
      v.box(g, sx - 1.08, sx + 1.08, 2.16, 2.24, sz - 0.66, sz - 0.6, K.toon(0xf2e3c8));
      // 棚下小灯笼
      for (const lx of [sx - 0.55, sx + 0.55]) {
        v.rod(g, lx, 2.22, sz - 0.15, lx, 2.08, sz - 0.15, 0.015, dark, { seg: 6 });
        v.ico(g, lx, 1.99, sz - 0.15, 0.11, K.glow(0xff9a5c, 1.9), { detail: 1, cast: false });
        v.glowSprite(g, lx, 1.99, sz - 0.15, 1.3, 1.2, 0xffa560, 0.36);
      }
      // 招牌（朝北）
      v.box(g, sx - 0.82, sx + 0.82, 1.72, 2.14, sz - 0.5, sz - 0.42, K.toon(0x331714));
      v.plane(g, 1.56, 0.38, K.glowMap(makeSign(512, 128, '#331714', '烤肠 · 关东煮', 'GRILL · HOT SOUP', '#ffe6c4', '#ffb066', '#b0503a'), 1.3), sx, 1.93, sz - 0.505, { ry: PI });
      v.glowSprite(g, sx, 1.6, sz - 0.6, 3.2, 2.6, 0xffb066, 0.3);
      v.glowPool(g, sx, 0.034, sz - 0.35, 4.6, 3.6, 0xff9a50, 0.22);
    }

    // 两张立式小圆桌
    for (const [tx, tz] of [[28.4, 55.2], [31.4, 56.4]]) {
      v.cyl(g, tx, 0, 0.92, tz, 0.04, 0.06, dark, { seg: 10 });
      v.cyl(g, tx, 0, 0.06, tz, 0.22, 0.24, dark, { seg: 12 });
      v.cyl(g, tx, 0.92, 0.98, tz, 0.36, 0.36, woodS, { seg: 16 });
      v.ico(g, tx, 1.05, tz, 0.055, K.glow(0xffd98a, 1.9), { detail: 0, cast: false });
      v.glowSprite(g, tx, 1.05, tz, 1.2, 1.0, 0xffc47a, 0.28);
    }
    // 长椅与两棵香樟
    mkBench(29.0, 58.2);
    mkTree('tree-plaza-s1', 23.6, 57.6, 0.45, 1.0);
    mkTree('tree-plaza-s2', 32.8, 58.1, 0.45, 0.94);
    v.glowPool(g, 28.2, 0.032, 55.9, 10.5, 6.2, 0xffb66a, 0.17);
  })();

  // ------------------------------ 雨夜加油站（x 35.4..45.0, z 52.9..59.0） ------------------------------
  (function gasStation() {
    v.plane(g, 10.0, 6.4, tiledMat(v, makePlazaTile(), 3, 2), 40.3, 0.006, 56.1, { rx: -PI / 2, cast: false });
    const cream = K.toon(0xdcd6c6), red = K.toon(0xc9483a), dark = K.toon(0x2a3350), steel = K.toon(0xb9c2d4);
    // 罩棚四柱
    for (const [cx, cz] of [[36.2, 53.8], [44.3, 53.8], [36.2, 57.2], [44.3, 57.2]]) {
      v.box(g, cx - 0.12, cx + 0.12, 0, 4.0, cz - 0.12, cz + 0.12, cream);
      v.box(g, cx - 0.13, cx + 0.13, 1.15, 1.55, cz - 0.13, cz + 0.13, red);
      v.box(g, cx - 0.19, cx + 0.19, 0, 0.32, cz - 0.19, cz + 0.19, dark);
    }
    // 罩棚
    v.box(g, 35.5, 45.0, 4.0, 4.4, 53.2, 57.8, cream);
    v.box(g, 35.42, 45.08, 4.06, 4.3, 53.12, 57.88, red);
    v.box(g, 35.52, 44.98, 4.12, 4.26, 53.14, 53.22, K.glow(0xffc46b, 1.15), { cast: false });
    v.box(g, 35.52, 44.98, 4.12, 4.26, 57.78, 57.86, K.glow(0xffc46b, 1.05), { cast: false });
    // 棚下灯板
    for (const lx of [38.55, 41.25]) {
      v.plane(g, 2.2, 0.5, K.glow(0xf2f7ff, 1.15), lx, 3.985, 55.5, { rx: PI / 2, cast: false });
      v.glowSprite(g, lx, 3.7, 55.5, 4.4, 2.4, 0xdfeaff, 0.3);
    }
    // 两台加油机
    for (const px of [38.55, 41.25]) {
      v.box(g, px - 0.52, px + 0.52, 0, 0.14, 54.75, 56.25, K.toon(0x59678c));
      v.box(g, px - 0.29, px + 0.29, 0.14, 1.62, 55.2, 55.8, K.toon(0xe8e4d8));
      v.box(g, px - 0.3, px + 0.3, 1.42, 1.64, 55.19, 55.81, red);
      v.box(g, px - 0.3, px + 0.3, 0.14, 0.32, 55.19, 55.81, red);
      v.plane(g, 0.4, 0.26, K.glow(0x9fffd0, 1.25), px, 1.15, 55.185, { ry: PI });
      v.plane(g, 0.4, 0.26, K.glow(0x9fffd0, 1.25), px, 1.15, 55.815);
      v.ico(g, px - 0.34, 1.38, 55.16, 0.05, K.glow(0xffa85c, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, px, 1.2, 55.0, 1.9, 1.7, 0xbfffe8, 0.22);
    }
    // 便利店小屋（x 42.4..44.9, z 55.0..58.6）
    v.box(g, 42.4, 44.9, 0, 2.6, 55.0, 58.6, K.toon(0x4a5a7c));
    v.box(g, 42.34, 44.96, 0, 0.4, 54.94, 58.66, dark);
    v.box(g, 42.32, 44.98, 2.58, 2.74, 54.92, 58.68, K.toon(0x2c3550));
    v.box(g, 42.5, 44.8, 2.74, 2.94, 55.4, 58.2, K.toon(0x3a4568));
    v.box(g, 42.55, 43.95, 0.75, 2.1, 54.96, 55.0, dark);
    v.plane(g, 1.28, 1.2, K.glowMap(v.T.litWindow2, 1.06), 43.25, 1.42, 54.955, { ry: PI });
    v.box(g, 44.15, 44.78, 0.02, 2.0, 54.96, 55.0, dark);
    v.plane(g, 0.56, 1.9, K.glowMap(v.T.litWindow, 1.1), 44.46, 1.02, 54.955, { ry: PI });
    v.box(g, 42.55, 44.78, 2.15, 2.5, 54.93, 55.02, K.toon(0x1b2438));
    v.plane(g, 2.1, 0.3, K.glowMap(makeSign(512, 96, '#1b2438', '补给站', 'COFFEE · HOT DRINKS', '#fff0d0', '#ffc06a', '#6f8ac0'), 1.26), 43.66, 2.325, 54.925, { ry: PI });
    v.glowSprite(g, 43.4, 1.8, 54.6, 4.2, 2.8, 0xffd08a, 0.3);
    // 价格牌塔（35.35, 53.15）
    v.box(g, 35.27, 35.43, 0, 3.55, 53.07, 53.23, steel);
    v.box(g, 34.68, 36.02, 1.7, 3.62, 52.92, 53.38, K.toon(0x10162a));
    v.plane(g, 1.24, 1.82, K.glowMap(makeGasPrice(), 1.12), 35.35, 2.66, 52.915);
    v.plane(g, 1.24, 1.82, K.glowMap(makeGasPrice(), 1.0), 35.35, 2.66, 53.385, { ry: PI });
    v.glowSprite(g, 35.35, 2.66, 52.6, 2.4, 3.0, 0xffc06a, 0.3);
    // 灯光
    v.glowPool(g, 39.9, 0.034, 55.4, 9.0, 5.6, 0xdfeaff, 0.15);
    v.glowPool(g, 43.6, 0.034, 54.4, 5.0, 3.4, 0xffb86a, 0.2);
  })();

  // ------------------------------ 河畔住宅 2 栋（x 48.2..56.2 / 58.0..65.8, z 53.2..59.2） ------------------------------
  (function riversideApts() {
    const mkApt = (x0, x1, z0, z1, h, cWall, cWallD, cTrim, seed) => {
      const wall = K.toon(cWall), wallD = K.toon(cWallD), trim = K.toon(cTrim), roofD = K.toon(0x222a44);
      v.box(g, x0, x1, 0, h, z0, z1, wall);
      v.box(g, x0 - 0.05, x1 + 0.05, 0, 0.5, z0 - 0.05, z1 + 0.05, wallD);
      v.box(g, x0 - 0.1, x1 + 0.1, h - 0.28, h, z0 - 0.1, z1 + 0.1, trim);
      v.box(g, x0 - 0.1, x1 + 0.1, h, h + 0.16, z0 - 0.1, z1 + 0.1, roofD);
      v.box(g, x0 - 0.1, x1 + 0.1, h + 0.16, h + 0.42, z0 - 0.1, z0 + 0.1, trim);
      v.box(g, x0 - 0.1, x1 + 0.1, h + 0.16, h + 0.42, z1 - 0.1, z1 + 0.1, trim);
      const nF = Math.round((h - 0.6) / 1.9);
      const cols = 4, span = (x1 - x0) / cols;
      const floorH = (h - 0.6) / nF;
      for (let f = 0; f < nF; f++) {
        const wy = 0.66 + floorH * (f + 0.5);
        if (f > 0) v.box(g, x0 - 0.03, x1 + 0.03, 0.6 + floorH * f - 0.05, 0.6 + floorH * f + 0.02, z0 - 0.05, z0 + 0.02, wallD, { cast: false });
        for (let c = 0; c < cols; c++) {
          const wx = x0 + span * (c + 0.5);
          const r = (f * 7 + c * 5 + seed * 3) % 9;
          v.box(g, wx - 0.56, wx + 0.56, wy - 0.62, wy + 0.62, z0 - 0.035, z0, wallD, { cast: false });
          if (r === 0 || r === 4) {
            v.plane(g, 0.94, 0.98, K.toon(0x141d36), wx, wy, z0 - 0.045, { ry: PI, cast: false });
          } else {
            v.plane(g, 0.94, 0.98, K.glowMap(r % 2 ? v.T.litWindow : v.T.litWindow2, 0.94 + (r % 3) * 0.05), wx, wy, z0 - 0.045, { ry: PI, cast: false });
          }
          if ((c === 1 || c === 2) && (f + c + seed) % 3 === 0) {
            v.box(g, wx - 0.62, wx + 0.62, wy - 0.78, wy - 0.66, z0 - 0.42, z0, wallD);
            v.box(g, wx - 0.6, wx + 0.6, wy - 0.66, wy - 0.1, z0 - 0.44, z0 - 0.4, K.toon(0x8a97b2), { cast: false });
          }
        }
      }
      // 单元门（居中偏左，朝北向雨夜南街）
      const dx = x0 + span * 1.5, dz = z0;
      v.box(g, dx - 0.62, dx + 0.62, 0, 2.3, dz - 0.05, dz, wallD);
      v.plane(g, 0.98, 1.92, K.glowMap(v.T.litWindow2, 1.12), dx, 1.14, dz - 0.06, { ry: PI });
      v.box(g, dx - 0.72, dx + 0.72, 2.32, 2.44, dz - 0.5, dz, trim);
      v.box(g, dx - 0.68, dx + 0.68, 2.4, 2.46, dz - 0.44, dz - 0.36, K.glow(0xffc46b, 1.05), { cast: false });
      v.ico(g, dx, 2.6, dz - 0.14, 0.06, K.glow(0xffe2ae, 2.1), { detail: 0, cast: false });
      v.box(g, dx + 0.78, dx + 0.98, 0.95, 1.35, dz - 0.07, dz - 0.02, K.toon(0x1a2238));
      v.plane(g, 0.1, 0.1, K.glow(0x7fffb0, 1.6), dx + 0.88, 1.2, dz - 0.075, { ry: PI });
      // 侧墙小窗
      v.plane(g, 0.8, 0.72, K.glowMap(v.T.litWindow2, 0.92), x0 - 0.045, 3.4, (z0 + z1) / 2, { ry: -PI / 2 });
      v.plane(g, 0.8, 0.72, K.glowMap(v.T.litWindow, 0.98), x1 + 0.045, 4.6, (z0 + z1) / 2 - 0.8, { ry: PI / 2 });
      // 屋顶：水箱 + 楼梯间 + 天线
      const tx = x0 + span * 2.5, tz = z1 - 1.5;
      v.box(g, tx - 0.62, tx + 0.62, h + 0.16, h + 0.9, tz - 0.5, tz + 0.5, wallD);
      v.cyl(g, x0 + span * 0.9, h + 0.16, h + 1.3, z1 - 1.6, 0.42, 0.42, K.toon(0x8a97b2), { seg: 14 });
      v.cyl(g, x0 + span * 0.9, h + 1.3, h + 1.42, z1 - 1.6, 0.46, 0.46, K.toon(0xa8b3c8), { seg: 14 });
      v.rod(g, x1 - 0.7, h + 0.16, z0 + 1.1, x1 - 0.7, h + 2.2, z0 + 1.1, 0.03, K.toon(0x8a97b2), { seg: 6 });
      v.ico(g, x1 - 0.7, h + 2.24, z0 + 1.1, 0.06, K.glow(0xff6a5a, 1.9), { detail: 0, cast: false });
      // 灯光
      v.glowSprite(g, dx, 1.9, dz - 0.7, 4.2, 3.0, 0xffc47a, 0.3);
      v.glowSprite(g, x0 + (x1 - x0) * 0.5, h * 0.55, z0 - 0.5, (x1 - x0) * 0.9, h * 0.8, 0xffb46a, 0.14);
      v.glowPool(g, dx, 0.034, dz - 0.9, 5.4, 3.2, 0xffb66a, 0.2);
    };
    mkApt(48.2, 56.2, 53.2, 59.2, 6.4, 0x6a5a72, 0x463a50, 0xcdbfa6, 1);
    mkApt(58.0, 65.8, 53.2, 59.2, 7.2, 0x4f6a7c, 0x33495c, 0xbfd0d8, 2);
  })();

  // ------------------------------ 河堤路东侧：雨夜面包房（53.4..59.4, z 41.6..47.2, h 3.5） ------------------------------
  (function bakery() {
    const fg = v.group(g); v.facades.bakery = fg;
    const RH = INTERIOR_BY_ID.bakery.roomH; // 一层室内净高：以下归室内墙体，以上保留楼体
    const x0 = 53.4, x1 = 59.4, z0 = 41.6, z1 = 47.2, h = 3.5;
    const wall = K.toon(0x7a5138), wallD = K.toon(0x4a2f24), trim = K.toon(0xe6d2b0), roofD = K.toon(0x2c2233);
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    v.box(fg, x0 - 0.1, x1 + 0.1, h - 0.26, h, z0 - 0.1, z1 + 0.1, trim);
    v.box(fg, x0 - 0.1, x1 + 0.1, h, h + 0.15, z0 - 0.1, z1 + 0.1, roofD);
    v.box(fg, x0 - 0.1, x0 + 0.1, h + 0.15, h + 0.4, z0 + 0.1, z1 + 0.1, trim);
    v.box(fg, x1 - 0.1, x1 + 0.1, h + 0.15, h + 0.4, z0 + 0.1, z1 + 0.1, trim);
    v.box(fg, x0 - 0.1, x1 + 0.1, h + 0.15, h + 0.4, z1 - 0.1, z1 + 0.1, trim);
    // 大橱窗（暖黄的烤炉光）
    v.box(fg, 53.95, 56.15, 0.62, 2.32, z1, z1 + 0.04, wallD);
    v.plane(fg, 2.08, 1.58, K.glowMap(v.T.litWindow, 1.12), 55.05, 1.47, z1 + 0.05);
    for (const sx of [54.3, 55.05]) v.box(fg, sx - 0.035, sx + 0.035, 0.68, 2.26, z1 + 0.05, z1 + 0.08, trim);
    v.box(fg, 53.9, 56.2, 0.56, 0.66, z1, z1 + 0.12, trim);
    // 门
    // 条纹遮阳棚
    v.boxM(fg, 53.6, 59.2, 2.44, 2.54, z1, z1 + 0.72, [
      K.toon(0xa85a32), K.toon(0xa85a32), K.toonMap(makeStripe2('#c26a3c', '#f6ead2')), K.toon(0xa85a32), K.toon(0xc26a3c), K.toon(0xa85a32),
    ]);
    v.box(fg, 53.6, 59.2, 2.38, 2.46, z1 + 0.66, z1 + 0.74, K.toon(0xf6ead2));
    // 招牌
    v.box(fg, 53.85, 58.95, 2.78, 3.32, z1, z1 + 0.12, K.toon(0x3a1f16));
    v.plane(fg, 4.72, 0.5, K.glowMap(makeSign(640, 128, '#3a1f16', '雨夜面包房', 'BAKERY · 现烤出炉 · 夜宵半价', '#ffe9c8', '#ffc06a', '#d49a5a'), 1.34), 56.4, 3.05, z1 + 0.13);
    // 侧窗与屋顶
    v.plane(fg, 0.82, 0.78, K.glowMap(v.T.litWindow2, 0.98), x1 + 0.045, 1.9, 44.0, { ry: PI / 2 });
    v.plane(fg, 0.8, 0.72, K.glowMap(v.T.litWindow, 0.92), x0 - 0.045, 1.9, 43.6, { ry: -PI / 2 });
    v.boxM(fg, 54.2, 55.3, h + 0.15, h + 0.72, 42.6, 43.4, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.cyl(fg, 57.8, h + 0.15, h + 1.15, 43.3, 0.14, 0.16, K.toon(0x8a6a5a), { seg: 10 });
    v.cyl(fg, 57.8, h + 1.1, h + 1.24, 43.3, 0.2, 0.2, K.toon(0x6a4a44), { seg: 10 });
    v.glowSprite(fg, 56.4, 2.3, z1 + 0.8, 7.6, 3.8, 0xffbd7a, 0.26);
    v.glowPool(fg, 56.4, 0.034, 47.6, 8.6, 4.4, 0xffb066, 0.2);
  })();

  // ------------------------------ 河堤路东侧：雨夜理发店（60.8..66.2, z 41.8..47.0, h 3.3） ------------------------------
  (function barber() {
    const x0 = 60.8, x1 = 66.2, z0 = 41.8, z1 = 47.0, h = 3.3;
    const wall = K.toon(0x2f5f5a), wallD = K.toon(0x1f3f3d), trim = K.toon(0xe6ddd0), roofD = K.toon(0x262c3a);
    v.box(g, x0, x1, 0, h, z0, z1, wall);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.42, z0 - 0.04, z1 + 0.07, wallD);
    v.box(g, x0 - 0.1, x1 + 0.1, h - 0.26, h, z0 - 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h, h + 0.15, z0 - 0.1, z1 + 0.1, roofD);
    v.box(g, x0 - 0.1, x0 + 0.1, h + 0.15, h + 0.4, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x1 - 0.1, x1 + 0.1, h + 0.15, h + 0.4, z0 + 0.1, z1 + 0.1, trim);
    v.box(g, x0 - 0.1, x1 + 0.1, h + 0.15, h + 0.4, z1 - 0.1, z1 + 0.1, trim);
    // 橱窗 + 镜子
    v.box(g, 61.25, 63.35, 0.66, 2.3, z1, z1 + 0.04, wallD);
    v.plane(g, 1.98, 1.52, K.glowMap(v.T.litWindow, 1.08), 62.3, 1.48, z1 + 0.05);
    v.box(g, 62.26, 62.34, 0.72, 2.24, z1 + 0.05, z1 + 0.08, trim);
    v.box(g, 61.2, 63.4, 0.6, 0.7, z1, z1 + 0.12, trim);
    // 门
    v.box(g, 64.18, 65.3, 0, 2.32, z1, z1 + 0.04, wallD);
    v.plane(g, 0.98, 1.92, K.glowMap(v.T.litWindow2, 1.12), 64.74, 1.16, z1 + 0.05);
    v.box(g, 64.92, 65.0, 0.9, 1.32, z1 + 0.05, z1 + 0.09, trim);
    // 红白条遮阳棚 + 招牌
    v.boxM(g, 61.1, 65.5, 2.32, 2.42, z1, z1 + 0.56, [
      K.toon(0xa53a3a), K.toon(0xa53a3a), K.toonMap(makeStripe2('#b53a3a', '#f0e8dc')), K.toon(0xa53a3a), K.toon(0xb53a3a), K.toon(0xa53a3a),
    ]);
    v.box(g, 61.05, 65.6, 2.62, 3.08, z1, z1 + 0.12, K.toon(0x173330));
    v.plane(g, 4.4, 0.42, K.glowMap(makeSign(640, 128, '#173330', '雨夜理发', 'BARBER · 洗剪吹 · 夜里不打烊', '#f3fff8', '#ffd27a', '#9bc7b0'), 1.32), 63.3, 2.85, z1 + 0.13);
    // 理发店转灯（经典红白蓝圆柱）
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 18), K.glowMap(makeBarberPole(), 1.18));
    barrel.position.set(65.72, 1.72, z1 + 0.3);
    v.finish(barrel, g, { cast: false });
    for (const cy of [1.13, 2.31]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 16), K.toon(0xd8d2c4));
      cap.position.set(65.72, cy, z1 + 0.3);
      v.finish(cap, g, {});
    }
    v.rod(g, 65.72, 2.36, z1 + 0.02, 65.72, 2.36, z1 + 0.3, 0.025, K.toon(0x5a6788), { seg: 6 });
    v.rod(g, 65.72, 1.1, z1 + 0.02, 65.72, 1.1, z1 + 0.3, 0.025, K.toon(0x5a6788), { seg: 6 });
    v.glowSprite(g, 65.72, 1.72, z1 + 0.55, 1.9, 2.3, 0xffc8d2, 0.32);
    // 侧窗与屋顶
    v.plane(g, 0.82, 0.76, K.glowMap(v.T.litWindow2, 0.96), x1 + 0.045, 1.85, 44.2, { ry: PI / 2 });
    v.plane(g, 0.8, 0.72, K.glowMap(v.T.litWindow, 0.92), x0 - 0.045, 1.85, 44.0, { ry: -PI / 2 });
    v.boxM(g, 61.6, 62.7, h + 0.15, h + 0.68, 42.8, 43.6, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.glowSprite(g, 63.4, 2.1, z1 + 0.8, 7.4, 3.6, 0xffd0b0, 0.22);
    v.glowPool(g, 63.4, 0.034, 47.5, 8.4, 4.2, 0xffb87a, 0.18);
  })();

  // ------------------------------ N24 站亭 ×6 与两班环线巴士 ------------------------------
  (function busFleet() {
    // 站亭：本地坐标里正面朝 -z（站台向路开），按 rot 旋转到实际朝向
    const mkShelter = (o) => {
      const grp = v.group(g, o.cx, 0, o.cz);
      grp.rotation.y = o.rot;
      const L = o.len, D = 1.5, hw = L / 2;
      const frame = K.toon(0x2f3d5c), roofC = K.toon(0x39496e), woodS = K.toon(0xc08a56);
      v.box(grp, -hw - 0.1, hw + 0.1, 0, 0.035, -D / 2 - 0.08, D / 2 + 0.06, K.toon(0x465478), { cast: false });
      for (const [px, pz] of [[-hw + 0.08, -D / 2 + 0.08], [hw - 0.08, -D / 2 + 0.08], [-hw + 0.08, D / 2 - 0.08], [hw - 0.08, D / 2 - 0.08]]) {
        v.box(grp, px - 0.05, px + 0.05, 0.03, 2.46, pz - 0.05, pz + 0.05, frame);
      }
      // 顶棚 + 檐口灯带
      v.box(grp, -hw - 0.14, hw + 0.14, 2.46, 2.62, -D / 2 - 0.18, D / 2 + 0.1, roofC);
      v.box(grp, -hw - 0.14, hw + 0.14, 2.40, 2.46, -D / 2 - 0.14, -D / 2 - 0.02, K.glow(0xffc46b, 1.1), { cast: false });
      // 背板玻璃 + 线路牌
      v.box(grp, -hw + 0.14, hw - 0.14, 0.42, 2.36, D / 2 - 0.07, D / 2, K.toon(0x24385a));
      v.plane(grp, L - 0.9, 1.5, K.glow(0x3f6ea8, 0.55, { transparent: true, opacity: 0.5, depthWrite: false }), 0, 1.5, D / 2 - 0.075, { ry: PI, cast: false });
      v.box(grp, hw - 1.06, hw - 0.18, 0.72, 2.2, D / 2 - 0.22, D / 2 - 0.07, K.toon(0x12223f));
      v.plane(grp, 0.74, 1.3, K.glowMap(makeBusPanel(o.name, o.idx), 1.06), hw - 0.62, 1.46, D / 2 - 0.225, { ry: PI });
      // 候车长椅（靠背板，不设座位）
      v.box(grp, -hw + 0.22, hw - 1.2, 0.42, 0.5, D / 2 - 0.56, D / 2 - 0.2, woodS);
      for (const bx of [-hw + 0.4, hw - 1.42]) v.box(grp, bx - 0.05, bx + 0.05, 0.03, 0.42, D / 2 - 0.46, D / 2 - 0.34, frame);
      // 站牌立柱（立在站亭左前角外侧）
      const sx = -hw - 0.26, sz = -D / 2 - 0.02;
      v.cyl(grp, sx, 0, 0.08, sz, 0.17, 0.19, K.toon(0x76839f), { seg: 12 });
      v.cyl(grp, sx, 0.08, 2.72, sz, 0.045, 0.055, K.toon(0xb9c4d8), { seg: 10 });
      v.box(grp, sx - 0.28, sx + 0.28, 1.84, 2.68, sz - 0.035, sz + 0.035, K.toon(0x1d4e9e));
      v.plane(grp, 0.5, 0.7, K.glowMap(makeBusStopSign(o.name), 1.22), sx, 2.26, sz - 0.045, { ry: PI });
      v.plane(grp, 0.5, 0.7, K.glowMap(makeBusStopSign(o.name), 1.05), sx, 2.26, sz + 0.045);
      v.ico(grp, sx, 2.78, sz, 0.07, K.glow(0xffc46b, 2.0), { detail: 1, cast: false });
      // 暖光
      v.ico(grp, 0, 2.34, 0, 0.07, K.glow(0xffe2ae, 2.1), { detail: 0, cast: false });
      v.glowSprite(grp, 0, 2.14, 0, 4.6, 3.0, 0xffc47a, 0.3);
      v.glowSprite(grp, sx, 2.4, sz, 1.6, 1.9, 0xffd08a, 0.3);
      v.glowPool(grp, 0, 0.036, 0, 5.2, 4.4, 0xffb666, 0.17);
    };
    [
      { cx: 35.6, cz: 25.1, len: 3.8, rot: PI, name: '雨夜广场（东）', idx: 0 },
      { cx: 26.4, cz: 25.1, len: 3.8, rot: PI, name: '雨夜广场（西）', idx: 1 },
      { cx: 5.05, cz: 33.8, len: 3.6, rot: PI / 2, name: '公园西路', idx: 2 },
      { cx: 18.6, cz: 51.9, len: 3.8, rot: 0, name: '雨夜公交总站', idx: 3 },
      { cx: 25.6, cz: 51.9, len: 3.8, rot: 0, name: '南街夜市', idx: 4 },
      { cx: 51.5, cz: 41.7, len: 3.6, rot: -PI / 2, name: '河畔南站', idx: 5 },
    ].forEach(mkShelter);

    // N12 / N36 新站亭（线路站牌与候车位）
    (function extraStops() {
      const pts = [
        [14.0, 12.45, 3.4, PI, '便利店前', 0], [26.5, 12.2, 3.4, PI, '食堂路口', 1],
        [39.5, 28.2, 3.4, 0, '广场南口', 2], [56.5, 11.8, 3.4, PI, '影院门前', 3],
        [68.6, 20.5, 3.2, -PI / 2, '河堤步道', 4], [68.6, 27.5, 3.2, -PI / 2, '雨夜码头', 5],
        [4.5, 28.5, 3.2, PI / 2, '公园西门', 6],
        [64.5, 87.0, 3.4, PI, '南岸牌坊', 7], [14.5, 87.0, 3.4, PI, '汤屋路口', 8],
        [5.5, 96.7, 3.2, PI / 2, '南岸绿地', 9], [15.0, 105.0, 3.2, PI / 2, '茶屋路口', 10],
        [64.5, 96.5, 3.4, PI, '雨夜食集', 11], [65.8, 113.5, 3.2, -PI / 2, '南岸河堤', 12],
        [34.0, 118.5, 3.4, 0, '水族馆南', 13], [44.0, 118.5, 3.4, 0, '钟楼南口', 14],
      ];
      for (const [cx, cz, len, rot, name, idx] of pts) mkShelter({ cx, cz, len, rot, name, idx });
    })();

    // 三条夜班线的六班巴士（模型面朝 +x；位置由渲染器按 BUS_LINES 时刻表驱动）
    const mkBus = (livery) => {
      const bus = new THREE.Group();
      const body = K.toon(livery.body), bodyD = K.toon(livery.dark), cream = K.toon(0xf0e6cf);
      // 车身
      v.box(bus, -1.78, 1.78, 0.26, 0.62, -0.6, 0.6, bodyD, { cast: false });
      v.box(bus, -1.8, 1.8, 0.62, 1.56, -0.62, 0.62, body, { cast: false });
      v.box(bus, -1.8, 1.8, 0.84, 0.98, -0.63, 0.63, cream, { cast: false });
      v.box(bus, -1.74, 1.74, 1.56, 1.68, -0.56, 0.56, cream, { cast: false });
      v.box(bus, -1.2, 0.4, 1.68, 1.82, -0.34, 0.34, bodyD, { cast: false });
      // 侧窗 + 车门 + 侧面线路标
      for (const sz of [-0.626, 0.626]) {
        const face = sz < 0 ? PI : 0;
        for (const wx of [-1.35, -0.52, 0.31, 1.14]) {
          v.plane(bus, 0.66, 0.44, K.glow(0xffe1aa, wx > 0 ? 1.08 : 0.94), wx, 1.24, sz, { ry: face, cast: false });
        }
        if (sz > 0) {
          v.box(bus, -0.36, 0.3, 0.58, 1.44, 0.62, 0.636, bodyD, { cast: false });
          v.plane(bus, 0.24, 0.5, K.glow(0xfff0c8, 0.9), -0.04, 1.2, 0.639, { cast: false });
          v.plane(bus, 0.24, 0.5, K.glow(0xfff0c8, 0.9), 0.24, 1.2, 0.639, { cast: false });
        }
        v.plane(bus, 1.5, 0.24, K.glowMap(makeBusSide(livery.name), 1.05), 0, 0.71, sz + (sz < 0 ? -0.004 : 0.004), { ry: face, cast: false });
      }
      // 前后挡风玻璃、目的地屏
      v.plane(bus, 1.08, 0.54, K.glow(0xbfe0ff, 0.85), 1.806, 1.18, 0, { ry: PI / 2, cast: false });
      v.plane(bus, 1.02, 0.44, K.glow(0xffd9a0, 0.8), -1.806, 1.22, 0, { ry: -PI / 2, cast: false });
      v.plane(bus, 0.86, 0.2, K.glowMap(makeBusDest(), 1.35), 1.812, 1.47, 0, { ry: PI / 2, cast: false });
      // 车灯
      for (const wz of [-0.4, 0.4]) {
        v.ico(bus, 1.82, 0.68, wz, 0.075, K.glow(0xffe2a6, 2.1), { detail: 0, cast: false });
        v.ico(bus, -1.82, 0.68, wz, 0.06, K.glow(0xff5a4a, 2.0), { detail: 0, cast: false });
      }
      v.glowSprite(bus, 2.2, 0.68, 0, 2.6, 1.7, 0xffe0a0, 0.42);
      v.glowSprite(bus, -2.1, 0.7, 0, 1.2, 0.9, 0xff6a55, 0.34);
      // 车轮
      for (const wx of [-1.12, 1.08]) for (const wz of [-0.6, 0.6]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16), K.toon(0x0e1322));
        wheel.rotation.x = PI / 2;
        wheel.position.set(wx, 0.24, wz);
        v.finish(wheel, bus, { cast: false });
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 12), K.toon(0x8a97b2));
        hub.rotation.x = PI / 2;
        hub.position.set(wx, 0.24, wz);
        v.finish(hub, bus, { cast: false });
      }
      // 车底阴影（跟随车身）
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x060b1c, transparent: true, opacity: 0.4, depthWrite: false }));
      shadow.rotation.x = -PI / 2;
      shadow.scale.set(2.0, 0.85, 1);
      shadow.position.y = 0.03;
      bus.add(shadow);
      return bus;
    };
    v.busObjs = [];
    const liveries = [
      { body: 0x2f7f8a, dark: 0x1d4c58, name: '夜班 N24' },
      { body: 0xc4883a, dark: 0x7c5222, name: '夜班 N24' },
      { body: 0x2f8ad0, dark: 0x1d5688, name: '北岸 N12' },
      { body: 0x3ea6d8, dark: 0x1a6a90, name: '北岸 N12' },
      { body: 0x9a5fd0, dark: 0x62378c, name: '南岸 N36' },
      { body: 0xba7ae0, dark: 0x7546a0, name: '南岸 N36' },
    ];
    for (let li = 0; li < BUS_LINES.length; li++) {
      const line = BUS_LINES[li];
      for (let k = 0; k < line.buses; k++) {
        const b = mkBus(liveries[v.busObjs.length % liveries.length]);
        b.userData.line = li;
        b.userData.fleet = k;
        v.busObjs.push(b);
      }
    }
    for (const b of v.busObjs) { b.visible = false; S.add(b); }
  })();
  // ============================ 南延二期：雨夜南站 · 铁道与老仓区 ============================

  // ------------------------------ 路网：镇南路 / 公园西路南延 / 社区绿地 / 篮球场 / 游乐角 / 停车场 ------------------------------
  (function south2Ground() {
    const asphalt = K.toon(0x101a30), curb = K.toon(0x3a476b), lineM = K.toon(0x8e9cc2), lineW = K.toon(0xc4cfe8);
    const tile = (x0, x1, z0, z1, rx, rz) => v.plane(g, x1 - x0, z1 - z0,
      tiledMat(v, makePlazaTile(), rx, rz), (x0 + x1) / 2, 0.006, (z0 + z1) / 2, { rx: -PI / 2, cast: false });

    // 公园西路南延（x 1.3..4.15，z 51.2..70.5）与东侧窄人行道（x 4.27..5.4）
    v.plane(g, 2.85, 19.3, asphalt, 2.725, 0.005, 60.85, { rx: -PI / 2, cast: false });
    tile(4.27, 5.4, 51.2, 70.5, 0.3, 5.0);
    // 镇南路（x 1.3..66.5，z 67.5..70.5）
    v.plane(g, 65.2, 3.0, asphalt, 33.9, 0.005, 69.0, { rx: -PI / 2, cast: false });
    tile(4.27, 5.4, 66.2, 70.5, 0.3, 1.1);
    // 北侧人行道（z 66.2..67.5，停车场入口 x 51.8..55.4 留缺）
    tile(4.27, 51.8, 66.2, 67.5, 12.0, 0.33);
    tile(55.4, 66.5, 66.2, 67.5, 2.8, 0.33);
    // 南侧人行道（z 70.5..72.45）与南站前广场
    tile(4.27, 66.5, 70.5, 72.45, 15.5, 0.5);
    v.plane(g, 17.8, 1.95, tiledMat(v, makePlazaTile(), 4.4, 0.5), 27.1, 0.008, 71.475, { rx: -PI / 2, cast: false });
    // 停车场入口坡道（跨北人行道接镇南路）
    v.plane(g, 3.6, 1.35, tiledMat(v, makeAsphalt(), 0.9, 0.35), 53.6, 0.0075, 66.875, { rx: -PI / 2, cast: false });
    // 西道口人行通道（x 4.3..7.3，z 72.45..78.1）与站西草坪
    tile(4.3, 7.3, 72.45, 78.1, 0.75, 1.4);
    v.plane(g, 2.75, 5.3, tiledMat(v, makeGrass(), 0.8, 1.5), 2.7, 0.005, 75.4, { rx: -PI / 2, cast: false });

    // 路缘石
    v.box(g, 1.18, 1.3, 0, 0.1, 51.2, 70.5, curb, { cast: false });
    v.box(g, 4.15, 4.27, 0, 0.1, 51.2, 66.2, curb, { cast: false });
    v.box(g, 4.15, 4.27, 0, 0.1, 66.2, 67.5, curb, { cast: false });
    // 镇南路北缘（停车场入口留缺）与南缘
    v.box(g, 4.27, 51.8, 0, 0.1, 67.38, 67.5, curb, { cast: false });
    v.box(g, 55.4, 66.5, 0, 0.1, 67.38, 67.5, curb, { cast: false });
    v.box(g, 4.27, 66.5, 0, 0.1, 70.5, 70.62, curb, { cast: false });
    // 停车场入口矮柱灯
    for (const sx of [51.72, 55.48]) {
      v.cyl(g, sx, 0, 0.78, 67.72, 0.1, 0.12, K.toon(0x6c7a98), { seg: 10 });
      v.ico(g, sx, 0.84, 67.72, 0.085, K.glow(0xffd27a, 1.8), { detail: 0, cast: false });
    }

    // 镇南路中心虚线
    for (let x = 5.6; x < 64.6; x += 3.2) {
      let skip = false;
      for (const cx of [9.0, 26.9, 45.0, 61.2]) if (Math.abs(x + 0.85 - cx) < 1.95) skip = true;
      if (skip) continue;
      v.box(g, x, x + 1.6, 0.008, 0.02, 68.95, 69.05, lineM, { cast: false, receive: false });
    }
    // 公园西路南延中心虚线
    for (let z = 52.4; z < 66.4; z += 2.9) {
      v.box(g, 2.66, 2.76, 0.008, 0.02, z, z + 1.5, lineM, { cast: false, receive: false });
    }
    // 斑马线：镇南路 ×4 + 公园西路南口
    for (const cx of [9.0, 26.9, 45.0, 61.2]) {
      for (let i = 0; i < 6; i++) {
        v.plane(g, 2.6, 0.26, lineW, cx, 0.013, 67.78 + i * 0.46, { rx: -PI / 2, cast: false });
      }
      v.box(g, cx - 2.9, cx - 1.85, 0.009, 0.018, 67.6, 67.72, lineW, { cast: false, receive: false });
      v.box(g, cx + 1.85, cx + 2.9, 0.009, 0.018, 70.28, 70.4, lineW, { cast: false, receive: false });
    }
    for (let i = 0; i < 6; i++) {
      v.plane(g, 0.26, 2.4, lineW, 1.48 + i * 0.45, 0.013, 68.9, { rx: -PI / 2, cast: false });
    }
    // 盲道（镇南路两侧人行道 + 过街接驳块）
    v.plane(g, 61.0, 0.34, tiledMat(v, makeTactile(), 36, 0.22), 34.4, 0.011, 66.62, { rx: -PI / 2, cast: false });
    v.plane(g, 61.0, 0.34, tiledMat(v, makeTactile(), 36, 0.22), 34.4, 0.011, 71.28, { rx: -PI / 2, cast: false });
    for (const cx of [9.0, 26.9, 45.0, 61.2]) {
      v.plane(g, 1.0, 0.62, tiledMat(v, makeTactile(), 0.6, 0.4), cx, 0.0115, 66.86, { rx: -PI / 2, cast: false });
      v.plane(g, 1.0, 0.62, tiledMat(v, makeTactile(), 0.6, 0.4), cx, 0.0115, 71.0, { rx: -PI / 2, cast: false });
    }

    // ---------------- 社区绿地（x 5.4..20.2，z 59.6..66.1） ----------------
    v.plane(g, 14.8, 6.5, tiledMat(v, makeGrass(), 4.2, 1.9), 12.8, 0.006, 62.85, { rx: -PI / 2, cast: false });
    v.plane(g, 14.8, 1.25, tiledMat(v, makePlazaTile(), 4.0, 0.34), 12.8, 0.008, 62.75, { rx: -PI / 2, cast: false });
    v.plane(g, 1.25, 6.5, tiledMat(v, makePlazaTile(), 0.34, 1.8), 11.9, 0.008, 62.85, { rx: -PI / 2, cast: false });
    // 花坛矮篱
    for (const [sx, sz, sw, sd] of [[6.6, 59.95, 2.2, 0.35], [18.4, 59.95, 1.5, 0.35], [6.3, 65.55, 1.3, 0.35], [19.2, 65.6, 1.1, 0.35], [15.0, 65.75, 1.6, 0.3]]) {
      v.box(g, sx - sw / 2, sx + sw / 2, 0, 0.22, sz - sd / 2, sz + sd / 2, K.toon(0x4b5d86), { cast: false });
      v.box(g, sx - sw / 2 + 0.08, sx + sw / 2 - 0.08, 0.22, 0.34, sz - sd / 2 + 0.05, sz + sd / 2 - 0.05, K.toon(0x2f6c5a));
      for (let k = 0; k < 3; k++) {
        v.ico(g, sx - sw / 2 + 0.3 + k * (sw - 0.6) / 2, 0.42, sz, 0.16 + (k % 2) * 0.04, K.toon(k % 2 ? 0x4a8d75 : 0x3a8069), { detail: 0 });
      }
    }

    // ---------------- 社区篮球场（x 22.4..34.6，z 60.0..65.9） ----------------
    v.box(g, 22.3, 34.7, 0, 0.055, 59.9, 66.0, K.toon(0x2b3554), { cast: false });
    v.plane(g, 12.2, 5.9, K.glowMap(makeCourt(), 0.82), 28.5, 0.062, 62.95, { rx: -PI / 2, cast: false });
    const hoopM = K.toon(0x33456b), boardM = K.glow(0xdfe6f2, 0.86), rimM = K.toon(0xdf7a3a);
    for (const side of [0, 1]) {
      const sgn = side ? 1 : -1;
      const px = side ? 35.05 : 21.95;
      const bx = side ? 34.72 : 22.28;
      v.cyl(g, px, 0, 0.28, 62.95, 0.17, 0.21, K.toon(0x3c4868), { seg: 12 });
      v.box(g, px - 0.07, px + 0.07, 0.28, 3.2, 62.88, 63.02, hoopM);
      v.rod(g, px, 3.05, 62.95, bx + sgn * 0.04, 2.98, 62.95, 0.045, hoopM, { seg: 8 });
      v.box(g, bx - 0.025, bx + 0.025, 2.58, 3.2, 62.5, 63.4, boardM);
      v.box(g, bx - 0.032, bx + 0.032, 2.72, 3.06, 62.72, 63.18, K.toon(0xc44a3c), { cast: false });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.026, 6, 16), rimM);
      rim.rotation.x = PI / 2;
      rim.position.set(side ? 34.36 : 22.64, 2.58, 62.95);
      v.finish(rim, g, { cast: false });
    }

    // ---------------- 游乐角（x 36.4..45.8，z 59.8..65.9） ----------------
    v.plane(g, 9.4, 6.1, tiledMat(v, makeSand(), 2.4, 1.6), 41.1, 0.007, 62.85, { rx: -PI / 2, cast: false });
    // 秋千架
    const frameM = K.toon(0x7888a8), seatM = K.toon(0x3d4c6c), chainM = K.toon(0x9aa8c2);
    const sy = 2.38, sz = 60.65;
    v.rod(g, 37.45, sy, sz, 39.95, sy, sz, 0.045, frameM, { seg: 10 });
    for (const ex of [37.55, 39.85]) {
      v.rod(g, ex, sy, sz, ex, 0.08, 60.22, 0.038, frameM, { seg: 8 });
      v.rod(g, ex, sy, sz, ex, 0.08, 61.08, 0.038, frameM, { seg: 8 });
      v.cyl(g, ex, 0, 0.06, 60.22, 0.1, 0.12, K.toon(0x56658a), { seg: 8 });
      v.cyl(g, ex, 0, 0.06, 61.08, 0.1, 0.12, K.toon(0x56658a), { seg: 8 });
    }
    for (const hx of [38.05, 39.2]) {
      v.rod(g, hx - 0.14, sy - 0.03, sz, hx - 0.14, 0.62, sz, 0.016, chainM, { seg: 6 });
      v.rod(g, hx + 0.14, sy - 0.03, sz, hx + 0.14, 0.62, sz, 0.016, chainM, { seg: 6 });
      v.box(g, hx - 0.2, hx + 0.2, 0.56, 0.62, sz - 0.1, sz + 0.1, seatM);
    }
    // 滑梯（塔台 + 滑道 + 爬梯）
    const slideX = 43.15;
    for (const [px, pz] of [[42.8, 62.0], [43.5, 62.0], [42.8, 62.62], [43.5, 62.62]]) {
      v.box(g, px - 0.04, px + 0.04, 0, 1.46, pz - 0.04, pz + 0.04, K.toon(0x5b6f96));
    }
    v.box(g, 42.72, 43.58, 1.42, 1.5, 61.94, 62.68, K.toon(0xc27a48));
    v.box(g, 42.85, 43.45, 1.5, 2.2, 61.98, 62.06, K.toon(0x7f92b8));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.62, 0.42, 4), K.toon(0xc9584a));
    roof.rotation.y = PI / 4;
    roof.position.set(slideX, 2.42, 62.31);
    roof.scale.set(1, 1, 0.8);
    v.finish(roof, g, { cast: false });
    for (const ex of [43.0, 43.3]) {
      const rail = v.box(g, ex - 0.03, ex + 0.03, 0.36, 0.46, 62.62, 63.68, K.toon(0xc9584a), { cast: false });
      rail.rotation.x = 0.98;
      rail.position.set(ex, 0.94, 63.15);
    }
    const ramp = v.box(g, 43.0, 43.3, 0.3, 0.38, 62.62, 63.68, K.toon(0xe2ab45), { cast: false });
    ramp.rotation.x = 0.98;
    ramp.position.set(43.15, 0.86, 63.15);
    for (const ly of [0.36, 0.72, 1.08]) v.box(g, 43.02, 43.28, ly - 0.025, ly + 0.025, 61.94, 62.0, K.toon(0x8a9ab8), { cast: false });
    // 弹簧摇摇乐（小木马）
    v.cyl(g, 40.6, 0.06, 0.34, 64.4, 0.06, 0.08, K.toon(0x9aa8c2), { seg: 8 });
    const rider = new THREE.Group();
    v.box(rider, -0.26, 0.26, 0.36, 0.48, -0.11, 0.11, K.toon(0xd27a56));
    v.box(rider, 0.14, 0.32, 0.46, 0.66, -0.09, 0.09, K.toon(0xd27a56));
    v.box(rider, -0.1, 0.08, 0.48, 0.54, -0.12, 0.12, K.toon(0xe8dcc2));
    rider.position.set(40.6, 0, 64.4);
    rider.rotation.y = 0.5;
    g.add(rider);

    // ---------------- 夜间停车场（x 48.0..66.3，z 59.8..66.1） ----------------
    v.plane(g, 18.3, 6.3, tiledMat(v, makeAsphalt(), 4.4, 1.5), 57.15, 0.019, 62.95, { rx: -PI / 2, cast: false });
    const bayLine = K.toon(0xc8d4ea);
    for (let i = 0; i <= 6; i++) {
      const x = 49.2 + i * 1.25;
      v.box(g, x - 0.035, x + 0.035, 0.02, 0.028, 60.3, 62.36, bayLine, { cast: false, receive: false });
    }
    v.box(g, 49.2, 56.7, 0.02, 0.028, 62.33, 62.4, bayLine, { cast: false, receive: false });
    for (let i = 0; i <= 5; i++) {
      const x = 59.3 + i * 1.25;
      v.box(g, x - 0.035, x + 0.035, 0.02, 0.028, 63.54, 65.86, bayLine, { cast: false, receive: false });
    }
    v.box(g, 59.3, 65.55, 0.02, 0.028, 63.54, 63.6, bayLine, { cast: false, receive: false });
    for (let z = 62.75; z < 63.5; z += 0.36) {
      v.box(g, 57.3, 58.7, 0.021, 0.028, z, z + 0.16, K.toon(0x8a98b8), { cast: false, receive: false });
    }
    for (const x of [49.825, 52.325, 54.825]) {
      v.box(g, x - 0.42, x + 0.42, 0.02, 0.1, 60.2, 60.3, K.toon(0x8a8f9c));
    }
    for (const x of [60.3, 63.7]) {
      v.box(g, x - 0.42, x + 0.42, 0.02, 0.1, 65.66, 65.76, K.toon(0x8a8f9c));
    }
    // 收费亭（65.4, 62.7）
    v.box(g, 65.05, 65.75, 0.02, 0.3, 62.35, 63.05, K.toon(0x5a6886));
    v.box(g, 65.08, 65.72, 0.3, 2.05, 62.38, 63.02, K.toon(0x7a8aa8));
    v.plane(g, 0.44, 0.48, K.glow(0xffe0a6, 1.02), 65.06, 1.42, 62.7, { ry: -PI / 2 });
    v.plane(g, 0.44, 0.48, K.glow(0xffd58a, 0.92), 65.4, 1.42, 62.37, { ry: PI });
    v.box(g, 64.9, 65.9, 2.05, 2.16, 62.2, 63.2, K.toon(0x3d4a68));
    v.ico(g, 65.4, 2.28, 62.7, 0.08, K.glow(0xffd27a, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, 65.4, 1.7, 62.7, 2.6, 2.0, 0xffc87a, 0.3);
    v.glowPool(g, 65.2, 0.03, 62.7, 3.6, 3.0, 0xffb66a, 0.2);
    // 停车场指示牌（48.9, 65.6）
    const parkSignTex = makeSign(256, 220, '#14356a', 'P', '夜间停车 · 24H', '#f2f6ff', '#ffd27a', '#6e93cf');
    v.cyl(g, 48.9, 0, 2.35, 65.6, 0.05, 0.065, K.toon(0x54628a), { seg: 8 });
    v.box(g, 48.45, 49.35, 1.72, 2.5, 65.56, 65.64, K.toon(0x183a72));
    v.plane(g, 0.86, 0.74, K.glowMap(parkSignTex, 1.12), 48.9, 2.11, 65.555, { ry: PI });
    v.plane(g, 0.86, 0.74, K.glowMap(parkSignTex, 1.12), 48.9, 2.11, 65.645);
    v.glowSprite(g, 48.9, 2.1, 65.6, 1.6, 1.5, 0x9fc2ff, 0.28);
    // 自行车棚架（x 61.2..63.3，z 60.2..60.55）
    for (const bx of [61.7, 62.8]) {
      v.rod(g, bx - 0.32, 0.02, 60.36, bx - 0.32, 0.62, 60.36, 0.028, K.toon(0x8a98b8), { seg: 8 });
      v.rod(g, bx + 0.32, 0.02, 60.36, bx + 0.32, 0.62, 60.36, 0.028, K.toon(0x8a98b8), { seg: 8 });
      v.rod(g, bx - 0.32, 0.62, 60.36, bx + 0.32, 0.62, 60.36, 0.028, K.toon(0x8a98b8), { seg: 8 });
    }
    const bikeWheel = (bx, bz, col) => {
      for (const wx of [-0.3, 0.3]) {
        const wh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 6, 14), K.toon(col));
        wh.position.set(bx + wx, 0.24, bz);
        v.finish(wh, g, { cast: false });
      }
      v.rod(g, bx - 0.3, 0.24, bz, bx - 0.05, 0.62, bz, 0.022, K.toon(col), { seg: 6 });
      v.rod(g, bx - 0.05, 0.62, bz, bx + 0.26, 0.6, bz, 0.022, K.toon(col), { seg: 6 });
      v.rod(g, bx + 0.26, 0.6, bz, bx + 0.3, 0.24, bz, 0.022, K.toon(col), { seg: 6 });
      v.rod(g, bx - 0.05, 0.62, bz, bx + 0.02, 0.42, bz, 0.022, K.toon(col), { seg: 6 });
      v.rod(g, bx + 0.02, 0.42, bz, bx + 0.26, 0.6, bz, 0.022, K.toon(col), { seg: 6 });
      v.box(g, bx + 0.2, bx + 0.36, 0.64, 0.68, bz - 0.16, bz + 0.16, K.toon(0x2b3554));
    };
    bikeWheel(61.55, 60.36, 0x4f8a7a);
    bikeWheel(62.65, 60.36, 0xb5564a);
  })();

  // ------------------------------ 站前街道细节：停放车辆 / 水洼 / 井盖 / 导向箭头 ------------------------------
  (function south2Roadside() {
    // 轿车（车长 2.0、宽 0.86，模型朝 +x；与 shared/world.js 的 car-* 碰撞体一一对应）
    function mkCar(cx, cz, rot, color) {
      const car = v.group(g, cx, 0.02, cz);
      car.rotation.y = rot;
      const body = K.toon(color);
      const bodyD = K.toon(new THREE.Color(color).multiplyScalar(0.62).getHex());
      const glass = K.toon(0x16243c), tire = K.toon(0x0d1220), hub = K.toon(0x8a97b2);
      v.box(car, -0.98, 0.98, 0.24, 0.64, -0.44, 0.44, body, { cast: false });
      v.box(car, -0.62, 0.7, 0.64, 1.04, -0.4, 0.4, glass, { cast: false });
      v.box(car, -0.56, 0.66, 1.04, 1.1, -0.36, 0.36, bodyD, { cast: false });
      v.box(car, 0.98, 1.02, 0.3, 0.48, -0.42, 0.42, bodyD, { cast: false });
      v.box(car, -1.02, -0.98, 0.3, 0.48, -0.42, 0.42, bodyD, { cast: false });
      for (const sz of [-0.41, 0.41]) {
        v.box(car, -0.08, 0.02, 0.64, 1.04, sz - 0.02, sz + 0.02, bodyD, { cast: false });
        v.box(car, 0.34, 0.42, 0.66, 1.02, sz - 0.015, sz + 0.015, glass, { cast: false });
      }
      for (const wz of [-0.3, 0.3]) {
        v.ico(car, 1.0, 0.52, wz, 0.055, K.glow(0xffe2a6, 1.9), { detail: 0, cast: false });
        v.ico(car, -1.0, 0.52, wz, 0.045, K.glow(0xff5a4a, 1.8), { detail: 0, cast: false });
      }
      for (const wx of [-0.62, 0.62]) for (const wz of [-0.42, 0.42]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), tire);
        w.rotation.x = PI / 2; w.position.set(wx, 0.17, wz); v.finish(w, car, { cast: false });
        const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 10), hub);
        hb.rotation.x = PI / 2; hb.position.set(wx, 0.17, wz); v.finish(hb, car, { cast: false });
      }
      const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: 0x060b1c, transparent: true, opacity: 0.34, depthWrite: false }));
      sh.rotation.x = -PI / 2; sh.position.y = 0.012; sh.scale.set(1.15, 0.5, 1);
      car.add(sh);
    }
    [
      // 雨夜南街北侧路缘（面向西）
      [6.0, 48.55, PI, 0x4f6b8a], [20.0, 48.55, PI, 0xc9c2b0], [44.0, 48.55, PI, 0x7a4a52],
      [55.0, 48.55, PI, 0x40685a], [61.5, 48.55, PI, 0x9a8aa8],
      // 镇南路北侧路缘（面向西）
      [13.8, 68.0, PI, 0x8a7a5a], [20.4, 68.0, PI, 0x506080], [33.6, 68.0, PI, 0xb8b4a8],
      [39.8, 68.0, PI, 0x6b4458], [49.0, 68.0, PI, 0x3e6a72], [57.6, 68.0, PI, 0x9c7040],
      // 镇南路南侧路缘（面向东）
      [14.6, 70.0, 0, 0x55657f], [39.0, 70.0, 0, 0xc4b9a4], [48.6, 70.0, 0, 0x7c5660], [57.0, 70.0, 0, 0x466f62],
      // 停车场（面向北 / 面向南）
      [49.825, 61.25, PI / 2, 0x4e6f92], [52.325, 61.25, PI / 2, 0xb8b0a0], [54.825, 61.25, PI / 2, 0x7a4e58],
      [60.3, 64.75, -PI / 2, 0x54687a], [63.7, 64.75, -PI / 2, 0xa8783e],
    ].forEach(([cx, cz, rot, col]) => mkCar(cx, cz, rot, col));

    // 水洼贴花
    const puddleMat = K.glowMap(makePuddle(), 1.0, { transparent: true, depthWrite: false, opacity: 0.88 });
    let pi = 0;
    for (const [px, pz, pw, ph, pr] of [
      [11.0, 69.7, 2.6, 1.1, 0.15], [28.6, 68.9, 2.2, 0.9, -0.2], [50.2, 69.3, 2.8, 1.1, 0.1],
      [18.0, 49.4, 2.4, 1.0, 0.2], [6.2, 61.0, 2.0, 0.9, -0.15], [13.2, 66.9, 2.2, 0.8, 0.05],
      [41.3, 68.6, 2.5, 1.0, 0.18], [58.6, 69.8, 2.3, 0.9, -0.1], [31.6, 66.85, 2.4, 1.1, 0.12],
      [56.0, 63.1, 2.0, 0.84, -0.12], [7.5, 74.6, 1.8, 0.8, 0.2], [26.5, 71.35, 2.0, 0.8, -0.08],
      [67.9, 68.2, 2.0, 0.9, 0.1], [39.2, 71.35, 2.1, 0.84, 0.05],
    ]) {
      const m = v.plane(g, pw, ph, puddleMat, px, 0.022 + (pi % 5) * 0.0005, pz, { rx: -PI / 2, cast: false });
      m.rotation.z = pr;
      m.renderOrder = 1;
      pi++;
    }

    // 井盖
    const manM = K.toon(0x2a3350), manR = K.toon(0x3d4a6b);
    for (const [mx, mz] of [[15.2, 69.4], [33.0, 68.7], [55.6, 69.9], [10.6, 49.9], [44.6, 50.0], [30.6, 27.5], [7.2, 27.3], [2.7, 57.8], [53.4, 63.1], [12.2, 63.3]]) {
      v.cyl(g, mx, 0.014, 0.026, mz, 0.25, 0.25, manM, { seg: 18, cast: false });
      v.cyl(g, mx, 0.026, 0.032, mz, 0.19, 0.19, manR, { seg: 18, cast: false });
      v.box(g, mx - 0.17, mx + 0.17, 0.03, 0.035, mz - 0.025, mz + 0.025, manM, { cast: false, receive: false });
      v.box(g, mx - 0.025, mx + 0.025, 0.03, 0.035, mz - 0.17, mz + 0.17, manM, { cast: false, receive: false });
    }

    // 路面导向箭头（白漆）
    const arrowMat = K.glowMap(makeArrow(), 0.7, { transparent: true, depthWrite: false });
    const drawArrow = (x, z, rotZ) => {
      const m = v.plane(g, 0.72, 1.5, arrowMat, x, 0.018, z, { rx: -PI / 2, cast: false });
      m.rotation.z = rotZ;
      m.renderOrder = 1;
    };
    for (const x of [17.0, 30.4, 42.4, 52.2, 59.8]) drawArrow(x, 68.28, PI / 2); // 镇南路西行
    for (const x of [11.6, 30.8, 42.6, 52.4, 58.2]) drawArrow(x, 69.72, -PI / 2); // 镇南路东行
    for (const x of [11.0, 24.5, 39.8, 51.8]) drawArrow(x, 48.72, PI / 2); // 雨夜南街西行
    for (const x of [10.6, 23.6, 40.6, 53.0]) drawArrow(x, 50.48, -PI / 2); // 雨夜南街东行
    for (const z of [55.4, 63.6]) drawArrow(2.08, z, PI); // 公园西路南行
    for (const z of [58.0, 65.6]) drawArrow(3.36, z, 0); // 公园西路北行
  })();

  // ------------------------------ 雨夜南站：站房 / 站台雨棚 / 铁道 / 铁路桥 / 道口 / 电报杆 / 水塔 ------------------------------
  (function south2Station() {
    const fg = v.group(g); v.facades.stationhall = fg;
    const RH = INTERIOR_BY_ID.stationhall.roomH; // 一层室内净高：以下归室内墙体，以上保留楼体
    const x0 = 21.5, x1 = 33.0, z0 = 72.45, z1 = 77.55, h = 5.2;
    const wall = K.toon(0x8a6a60), wallD = K.toon(0x5e463f), trim = K.toon(0xdfd0b6), baseM = K.toon(0x4a3a38);
    const roofD = K.toon(0x2d384c), dark = K.toon(0x1d2a3a);
    // 站房主体
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    v.box(fg, x0 - 0.14, x1 + 0.14, h - 0.28, h, z0 - 0.12, z1 + 0.12, trim);
    v.box(fg, x0 - 0.16, x1 + 0.16, h, h + 0.2, z0 - 0.14, z1 + 0.14, roofD);
    v.box(fg, x0 - 0.12, x1 + 0.12, h + 0.2, h + 0.44, z0 - 0.12, z0 + 0.05, trim);
    v.box(fg, x0 - 0.12, x1 + 0.12, h + 0.2, h + 0.44, z1 - 0.05, z1 + 0.12, trim);
    // 屋顶钟楼
    v.box(fg, 25.9, 28.7, h, h + 1.7, 73.6, 76.3, wall);
    v.box(fg, 25.78, 28.82, h + 1.5, h + 1.72, 73.48, 76.42, trim);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 1.95, 0.86, 4), roofD);
    cap.rotation.y = PI / 4; cap.scale.set(1, 1, 0.8); cap.position.set(27.3, h + 2.14, 74.95);
    v.finish(cap, fg, {});
    v.rod(fg, 27.3, h + 2.5, 74.95, 27.3, h + 3.1, 74.95, 0.035, K.toon(0xc9a25c), { seg: 6 });
    v.ico(fg, 27.3, h + 3.16, 74.95, 0.1, K.glow(0xffd27a, 1.9), { detail: 1, cast: false });
    v.glowSprite(fg, 27.3, h + 3.16, 74.95, 2.4, 2.4, 0xffd08a, 0.32);
    // 北立面：大钟 + 站名 + 发车屏
    v.box(fg, 26.74, 27.86, 4.1, 5.14, 72.28, 72.47, wallD);
    v.plane(fg, 0.88, 0.88, K.glowMap(makeClockFace(), 1.1), 27.3, 4.62, 72.275, { ry: PI });
    v.box(fg, 24.95, 29.65, 3.3, 4.05, 72.3, 72.46, K.toon(0x14294f));
    v.plane(fg, 4.4, 0.68, K.glowMap(makeSign(768, 128, '#16305c', '雨夜南站', 'NANZHAN · 雨夜镇站', '#f4f0e2', '#ffd27a', '#3f6ea8'), 1.28), 27.3, 3.675, 72.295, { ry: PI });
    v.box(fg, 26.62, 27.98, 2.72, 3.24, 72.34, 72.46, K.toon(0x0b1324));
    v.plane(fg, 1.28, 0.48, K.glowMap(makeStationBoard(), 1.1), 27.3, 2.98, 72.33, { ry: PI });
    // 中央玻璃门（四扇）
    v.box(fg, 25.8, 28.8, 2.56, 2.7, 72.32, 72.45, trim);
    // 两侧高窗
    for (const [wx, ww] of [[23.35, 1.2], [29.65, 1.25]]) {
      v.box(fg, wx - 0.06, wx + ww + 0.06, 0.95, 3.05, 72.36, 72.46, wallD);
      v.plane(fg, ww, 1.82, K.glowMap(v.T.litWindow, 1.04), wx + ww / 2, 1.98, 72.355, { ry: PI });
      v.box(fg, wx + ww / 2 - 0.035, wx + ww / 2 + 0.035, 0.98, 2.98, 72.33, 72.38, trim);
      v.box(fg, wx - 0.12, wx + ww + 0.12, 0.88, 0.98, 72.32, 72.48, trim);
      v.box(fg, wx - 0.1, wx + ww + 0.1, 2.98, 3.08, 72.34, 72.47, trim);
    }
    // 入口雨棚 + 吊灯
    v.box(fg, 25.25, 29.35, 2.96, 3.1, 71.65, 72.5, roofD);
    v.box(fg, 25.25, 29.35, 2.9, 2.97, 71.65, 71.73, trim);
    for (const bx of [25.45, 29.15]) v.rod(fg, bx, 2.94, 71.75, bx, 3.6, 72.42, 0.03, K.toon(0x3a4a68), { seg: 6 });
    v.ico(fg, 27.3, 2.84, 71.95, 0.085, K.glow(0xffe2ae, 2.1), { detail: 0, cast: false });
    v.glowSprite(fg, 27.3, 2.8, 71.95, 3.2, 2.4, 0xffc87a, 0.34);
    // 壁灯
    for (const wx of [24.6, 29.2]) {
      v.box(fg, wx - 0.07, wx + 0.07, 2.5, 2.7, 72.22, 72.42, K.toon(0x2c3a52));
      v.ico(fg, wx, 2.46, 72.22, 0.09, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
      v.glowSprite(fg, wx, 2.46, 72.14, 1.5, 1.3, 0xffc87a, 0.34);
    }
    // 自动打票机（22.5, 72.3）
    v.box(fg, 22.25, 22.75, 0, 1.34, 72.15, 72.45, K.toon(0x39527a));
    v.box(fg, 22.2, 22.8, 1.34, 1.42, 72.12, 72.45, K.toon(0x243a5e));
    v.plane(fg, 0.34, 0.25, K.glow(0x8fe6ff, 1.35), 22.5, 0.98, 72.14, { ry: PI });
    v.plane(fg, 0.38, 0.13, K.glowMap(makeSign(256, 88, '#14294f', '售票 TICKETS', '', '#f2f6ff', '#8fe6ff', '#4a6ea8'), 1.05), 22.5, 1.24, 72.14, { ry: PI });
    v.ico(fg, 22.5, 1.5, 72.28, 0.06, K.glow(0x8fe6ff, 1.8), { detail: 0, cast: false });
    v.glowSprite(fg, 22.5, 1.0, 72.1, 1.5, 1.4, 0x8fd8ff, 0.28);
    v.glowPool(fg, 27.3, 0.03, 71.4, 12.5, 4.2, 0xffb66a, 0.2);
    v.glowSprite(fg, 27.3, 2.6, 71.2, 8.5, 3.6, 0xffc47a, 0.22);

    // ---- 南立面（面向站台）：候车大厅玻璃门 / 两侧高窗 / 灯箱 / 钟楼三面钟 ----
    v.box(fg, 24.7, 29.9, 0.08, 2.72, 77.48, 77.6, dark);
    [25.55, 27.3, 29.05].forEach((gx, i) => {
      v.plane(fg, 1.02, 2.08, K.glowMap(i === 1 ? v.T.litWindow2 : v.T.litWindow, 1.06), gx, 1.24, 77.612);
    });
    for (const fx of [25.02, 26.4, 28.2, 29.58]) v.box(fg, fx - 0.05, fx + 0.05, 0.1, 2.5, 77.6, 77.7, trim);
    v.box(fg, 24.7, 29.9, 2.48, 2.66, 77.58, 77.72, trim);
    // 横楣玻璃与门楣
    v.plane(fg, 4.6, 0.3, K.glow(0xffe0a6, 0.9), 27.3, 2.86, 77.613);
    v.box(fg, 24.7, 29.9, 3.02, 3.14, 77.56, 77.68, wallD);
    for (const fx of [25.02, 26.4, 28.2, 29.58]) v.box(fg, fx - 0.04, fx + 0.04, 2.66, 3.04, 77.6, 77.68, trim, { cast: false });
    // 两侧高窗
    for (const wx of [22.75, 31.55]) {
      v.box(fg, wx - 0.72, wx + 0.72, 0.95, 2.58, 77.52, 77.62, wallD);
      v.plane(fg, 1.2, 1.42, K.glowMap(wx < 27 ? v.T.litWindow2 : v.T.litWindow, 1.02), wx, 1.78, 77.625);
      v.box(fg, wx - 0.8, wx + 0.8, 0.84, 0.95, 77.48, 77.66, trim);
      v.box(fg, wx - 0.04, wx + 0.04, 0.95, 2.58, 77.62, 77.67, trim, { cast: false });
    }
    // 上层小高窗（打破山墙空白）
    for (const wx of [23.4, 27.3, 31.1]) {
      v.box(fg, wx - 0.42, wx + 0.42, 3.74, 4.38, 77.52, 77.6, wallD);
      v.plane(fg, 0.66, 0.48, K.glowMap(v.T.litWindow2, 0.88), wx, 4.06, 77.605);
      v.box(fg, wx - 0.48, wx + 0.48, 3.66, 3.74, 77.5, 77.64, trim);
    }
    // 灯箱：候车大厅 · 1 站台
    v.box(fg, 25.0, 29.6, 3.3, 3.92, 77.48, 77.64, K.toon(0x14294f));
    v.plane(fg, 4.3, 0.5, K.glowMap(makeSign(640, 112, '#16305c', '候车大厅 · 1 站台', 'WAITING HALL · PLATFORM 1', '#f4f0e2', '#ffd27a', '#3f6ea8'), 1.26), 27.3, 3.61, 77.648);
    v.glowSprite(fg, 27.3, 3.58, 77.74, 5.6, 1.9, 0xffd08a, 0.26);
    // 站台南壁灯 ×2
    for (const wx of [24.2, 30.4]) {
      v.box(fg, wx - 0.07, wx + 0.07, 2.32, 2.52, 77.56, 77.76, K.toon(0x2c3a52));
      v.ico(fg, wx, 2.28, 77.74, 0.085, K.glow(0xffe0a8, 2.05), { detail: 0, cast: false });
      v.glowSprite(fg, wx, 2.26, 77.84, 2.4, 1.8, 0xffc87a, 0.34);
      v.glowPool(fg, wx, 0.022, 78.35, 3.4, 2.6, 0xffb66a, 0.2);
    }
    // 落水管 ×2
    for (const px of [21.6, 32.9]) v.box(fg, px - 0.045, px + 0.045, 0, h - 0.25, 77.55, 77.64, K.toon(0x3e4c66), { cast: false });
    // 钟楼东 / 西 / 南三面钟（北面大钟在主立面）
    v.box(fg, 28.66, 28.73, 5.68, 6.72, 74.41, 75.49, wallD, { cast: false });
    v.plane(fg, 0.72, 0.72, K.glowMap(makeClockFace(), 1.08), 28.735, 6.2, 74.95, { ry: PI / 2 });
    v.box(fg, 25.87, 25.94, 5.68, 6.72, 74.41, 75.49, wallD, { cast: false });
    v.plane(fg, 0.72, 0.72, K.glowMap(makeClockFace(), 1.08), 25.865, 6.2, 74.95, { ry: -PI / 2 });
    v.box(fg, 26.86, 27.74, 5.68, 6.72, 76.27, 76.34, wallD, { cast: false });
    v.plane(fg, 0.72, 0.72, K.glowMap(makeClockFace(), 1.08), 27.3, 6.2, 76.345);

    // ---- 站台（x 18..38，z 78.1..79.95，台面 0.16） ----
    v.box(fg, 18.0, 38.0, 0, 0.16, 78.1, 79.95, K.toon(0x4a566e), { cast: false });
    v.box(fg, 18.0, 38.0, 0.155, 0.178, 79.66, 79.86, K.toon(0xc99a3c), { cast: false });
    v.box(fg, 18.0, 38.0, 0.16, 0.175, 79.9, 79.97, K.toon(0x6c7890), { cast: false });
    // 雨棚立柱（与 plat-col-* 碰撞体一致）
    for (const cx of [18.4, 21.8, 25.2, 29.4, 32.8, 36.4]) {
      v.box(fg, cx - 0.07, cx + 0.07, 0.16, 3.1, 78.27, 78.41, K.toon(0x35476a));
      v.box(fg, cx - 0.15, cx + 0.15, 0.16, 0.3, 78.2, 78.48, K.toon(0x2b3a58));
      v.rod(fg, cx, 2.86, 78.4, cx, 3.0, 78.92, 0.028, K.toon(0x3a4c6c), { seg: 6 });
    }
    // 雨棚顶 + 椽条 + 采光带
    v.box(fg, 17.75, 38.25, 3.08, 3.26, 77.95, 80.06, roofD);
    v.box(fg, 17.75, 38.25, 3.02, 3.1, 77.95, 78.08, trim);
    v.box(fg, 17.75, 38.25, 3.02, 3.1, 79.93, 80.06, K.toon(0x4a5a76));
    for (let rx = 18.6; rx < 37.8; rx += 2.4) v.box(fg, rx - 0.06, rx + 0.06, 2.97, 3.09, 78.05, 79.96, K.toon(0x2f3d5a));
    v.plane(fg, 17.6, 1.25, K.glow(0x9fc2f0, 0.42, { transparent: true, opacity: 0.45, depthWrite: false }), 28.0, 3.272, 79.0, { rx: -PI / 2, cast: false });
    // 吊灯
    for (const lx of [20.2, 24.0, 28.2, 32.0, 36.0]) {
      v.rod(fg, lx, 2.78, 79.0, lx, 3.0, 79.0, 0.014, K.toon(0x2b3554), { seg: 6 });
      v.ico(fg, lx, 2.74, 79.0, 0.075, K.glow(0xffe2ae, 2.1), { detail: 0, cast: false });
      v.glowSprite(fg, lx, 2.7, 79.0, 2.2, 1.8, 0xffc87a, 0.36);
      v.glowPool(fg, lx, 0.172, 79.0, 4.4, 3.4, 0xffb66a, 0.2);
    }
    // 站台站名牌 ×2（与 platsign-* 碰撞体一致）
    for (const sx of [20.6, 34.6]) {
      v.cyl(fg, sx, 0.16, 2.34, 79.5, 0.05, 0.06, K.toon(0x54628a), { seg: 8 });
      v.box(fg, sx - 0.52, sx + 0.52, 2.02, 2.34, 79.47, 79.53, K.toon(0x17356e));
      const t = makeSign(512, 96, '#17356e', '雨夜南站', 'NANZHAN · 1 站台', '#f2f6ff', '#ffd27a', '#6e93cf');
      v.plane(fg, 0.98, 0.26, K.glowMap(t, 1.1), sx, 2.18, 79.465, { ry: PI });
      v.plane(fg, 0.98, 0.26, K.glowMap(t, 1.1), sx, 2.18, 79.535);
      v.ico(fg, sx, 2.42, 79.5, 0.06, K.glow(0xffd27a, 1.8), { detail: 0, cast: false });
    }

    // ---- 西道口乘降所（x 3.0..8.2，z 78.1..79.95） ----
    v.box(fg, 3.0, 8.2, 0, 0.16, 78.1, 79.95, K.toon(0x4a566e), { cast: false });
    v.box(fg, 3.0, 8.2, 0.155, 0.178, 79.66, 79.86, K.toon(0xc99a3c), { cast: false });
    // 小木棚
    v.box(fg, 4.65, 6.65, 0.36, 0.46, 78.28, 78.68, K.toon(0xb08a56));
    v.box(fg, 4.7, 4.8, 0.16, 0.36, 78.3, 78.6, K.toon(0x3d4a66));
    v.box(fg, 6.5, 6.6, 0.16, 0.36, 78.3, 78.6, K.toon(0x3d4a66));
    v.box(fg, 3.8, 7.6, 0.16, 2.16, 78.16, 78.28, K.toon(0x4d6157));
    v.box(fg, 3.8, 7.6, 1.06, 1.18, 78.13, 78.3, trim);
    for (const px of [3.75, 7.65]) v.box(fg, px - 0.06, px + 0.06, 0.16, 2.28, 78.79, 78.91, K.toon(0x3e5048));
    v.box(fg, 3.5, 7.9, 2.24, 2.37, 77.9, 79.02, roofD);
    v.box(fg, 3.5, 7.9, 2.18, 2.25, 77.9, 78.0, trim);
    v.box(fg, 4.9, 6.6, 2.36, 2.52, 77.94, 78.0, K.toon(0x17356e));
    v.plane(fg, 1.62, 0.32, K.glowMap(makeSign(512, 104, '#1b3b78', '西道口', 'XIDAOKOU · 乘降所', '#f2f5ff', '#ffd27a', '#6e93cf'), 1.15), 5.75, 2.44, 77.93, { ry: PI });
    v.ico(fg, 5.7, 2.02, 78.7, 0.07, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(fg, 5.7, 1.98, 78.66, 2.8, 2.1, 0xffc47a, 0.36);
    v.glowPool(fg, 5.7, 0.17, 79.0, 4.8, 3.4, 0xffb66a, 0.2);

    // ---- 铁道：道床 / 钢轨 / 南侧围栏 / 铁路桥 / 道口 / 电报杆 / 水塔 / 南岸树线 ----
    v.plane(fg, 80.2, 2.4, tiledMat(v, makeRailBed(), 33, 1), 40.9, 0.018, 81.25, { rx: -PI / 2, cast: false });
    for (const rz of [80.89, 81.61]) {
      v.box(fg, 0.8, 81.0, 0.05, 0.13, rz - 0.04, rz + 0.04, K.toon(0x93a0ba), { cast: false });
      v.box(fg, 0.8, 81.0, 0.13, 0.14, rz - 0.016, rz + 0.016, K.toon(0xd6e0f2), { cast: false, receive: false });
    }
    // 钢轨伸缩接头小块
    for (let jx = 4.0; jx < 80; jx += 8.0) {
      v.box(fg, jx - 0.12, jx + 0.12, 0.045, 0.14, 80.84, 81.66, K.toon(0x5a6782), { cast: false });
    }
    // 铁道南侧铁丝围栏（装饰，不可达；铁路桥跨河段留缺）
    for (let fx = 1.0; fx < 70.0; fx += 3.2) v.box(fg, fx - 0.045, fx + 0.045, 0, 1.15, 82.92, 83.01, K.toon(0x3a4662), { cast: false });
    for (const fy of [0.46, 0.82, 1.12]) v.box(fg, 0.9, 70.3, fy, fy + 0.035, 82.94, 82.99, K.toon(0x33405c), { cast: false });
    // 铁路桥（跨河 x 70.3..80.6，z 79.95..82.95）
    const steel = K.toon(0x46546e), steelD = K.toon(0x303c54);
    v.box(fg, 70.3, 80.6, -0.04, 0.04, 79.96, 82.94, steelD, { cast: false });
    for (const gz of [79.96, 82.8]) {
      v.box(fg, 70.3, 80.6, 0.04, 1.18, gz, gz + 0.14, steel);
      v.box(fg, 70.3, 80.6, 1.1, 1.24, gz - 0.02, gz + 0.16, K.toon(0x5a6a86));
      for (let px = 70.7; px <= 80.3; px += 2.4) v.box(fg, px - 0.07, px + 0.07, 0.04, 1.12, gz + 0.01, gz + 0.13, steelD);
    }
    for (const px of [72.9, 75.9, 78.9]) {
      v.rod(fg, px, 0.2, 80.04, px + 2.3, 1.08, 80.04, 0.03, steelD, { seg: 6 });
      v.rod(fg, px, 1.08, 82.88, px + 2.3, 0.2, 82.88, 0.03, steelD, { seg: 6 });
    }
    for (const px of [72.8, 77.3]) {
      v.box(fg, px - 0.22, px + 0.22, -0.06, 0.04, 80.2, 80.7, K.toon(0x5a6884));
      v.box(fg, px - 0.22, px + 0.22, -0.06, 0.04, 82.2, 82.7, K.toon(0x5a6884));
    }
    // 河堤尽头护栏 + 铁道道口（x 66.6..70.3）
    v.plane(fg, 3.7, 2.4, tiledMat(v, makePlanks(), 2.0, 1.3), 68.45, 0.022, 81.25, { rx: -PI / 2, cast: false });
    const fenceM = K.toon(0x2f3b5a);
    for (const fx of [66.62, 67.84, 69.06, 70.28]) v.box(fg, fx - 0.06, fx + 0.06, 0.09, 1.26, 79.64, 79.78, fenceM);
    v.box(fg, 66.55, 70.35, 1.18, 1.28, 79.62, 79.8, K.toon(0x46547a));
    v.box(fg, 66.55, 70.35, 0.66, 0.74, 79.66, 79.78, fenceM);
    v.box(fg, 67.55, 69.25, 0.92, 1.48, 79.58, 79.64, K.toon(0x1b1a1a));
    v.plane(fg, 1.56, 0.48, K.glowMap(makeCrossbuck(), 0.94), 68.4, 1.2, 79.575, { ry: PI });
    v.ico(fg, 66.62, 1.34, 79.6, 0.075, K.glow(0xff5a4a, 2.0), { detail: 0, cast: false });
    v.ico(fg, 70.28, 1.34, 79.6, 0.075, K.glow(0xff5a4a, 2.0), { detail: 0, cast: false });
    v.glowSprite(fg, 68.4, 1.2, 79.5, 2.6, 1.6, 0xffc46a, 0.26);

    // 站台后巷围栏（对应 yard-fence-1 / yard-fence-e 碰撞体）
    const wireFence = (fx0, fx1) => {
      v.box(fg, fx0, fx1, 0.3, 0.36, 78.15, 78.24, fenceM, { cast: false });
      v.box(fg, fx0, fx1, 0.86, 0.92, 78.15, 78.24, fenceM, { cast: false });
      for (let px = fx0; px <= fx1 + 0.01; px += 2.4) v.box(fg, px - 0.045, px + 0.045, 0, 1.15, 78.14, 78.26, K.toon(0x34425f), { cast: false });
    };
    wireFence(8.2, 18.0);
    wireFence(38.0, 66.55);

    // 铁路电报杆（z 83.55）+ 悬垂电线
    const poleM = K.toon(0x4a3b3a), wireM = K.basic(0x1b243c);
    const poleXs = [3.2, 11.0, 18.8, 26.6, 34.4, 42.2, 50.0, 57.8, 65.6, 73.4];
    const poleZ = 83.55, poleH = 5.0;
    for (const px of poleXs) {
      v.cyl(fg, px, 0, poleH, poleZ, 0.07, 0.11, poleM, { seg: 8 });
      v.box(fg, px - 0.025, px + 0.025, poleH - 0.66, poleH - 0.56, poleZ - 0.66, poleZ + 0.66, K.toon(0x3a2e2e));
      v.box(fg, px - 0.025, px + 0.025, poleH - 1.22, poleH - 1.14, poleZ - 0.5, poleZ + 0.5, K.toon(0x3a2e2e));
      for (const wz of [-0.56, 0, 0.56]) v.cyl(fg, px, poleH - 0.54, poleH - 0.42, poleZ + wz, 0.045, 0.045, K.toon(0x9fb0c8), { seg: 6 });
    }
    const wireCurve = (ax, ay, az, bx, by, bz) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(ax, ay, az),
        new THREE.Vector3((ax + bx) / 2, Math.min(ay, by) - 0.55, (az + bz) / 2),
        new THREE.Vector3(bx, by, bz),
      );
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.016, 4, false), wireM);
      v.finish(m, fg, { cast: false, receive: false });
    };
    for (let i = 0; i < poleXs.length - 1; i++) {
      for (const wz of [-0.56, 0, 0.56]) {
        wireCurve(poleXs[i], poleH - 0.42, poleZ + wz, poleXs[i + 1], poleH - 0.42, poleZ + wz);
      }
    }

    // 南岸水塔（13.8, 84.8，地标；草坡 / 树线改到南岸新区里）
    // 水塔（13.8, 84.8）
    const towerM = K.toon(0x56667e), towerD = K.toon(0x3c4a62);
    for (const [lx, lz] of [[13.1, 84.1], [14.5, 84.1], [13.1, 85.5], [14.5, 85.5]]) {
      v.rod(fg, lx, 0, lz, lx + (lx < 13.8 ? 0.28 : -0.28), 4.2, lz + (lz < 84.8 ? 0.28 : -0.28), 0.07, towerM, { seg: 8 });
    }
    v.rod(fg, 13.2, 1.4, 84.2, 14.4, 3.2, 85.4, 0.03, towerD, { seg: 6 });
    v.rod(fg, 14.4, 1.4, 84.2, 13.2, 3.2, 85.4, 0.03, towerD, { seg: 6 });
    v.cyl(fg, 13.8, 4.0, 4.25, 84.8, 1.55, 1.55, towerD, { seg: 18 });
    v.cyl(fg, 13.8, 4.25, 6.35, 84.8, 1.35, 1.5, towerM, { seg: 18 });
    v.cyl(fg, 13.8, 5.2, 5.32, 84.8, 1.54, 1.54, K.toon(0x74849c), { seg: 18 });
    const wtCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.58, 1.0, 18), K.toon(0x3a475e));
    wtCap.position.set(13.8, 6.85, 84.8);
    v.finish(wtCap, fg, {});
    v.rod(fg, 13.8, 7.3, 84.8, 13.8, 8.0, 84.8, 0.03, towerD, { seg: 6 });
    v.ico(fg, 13.8, 8.06, 84.8, 0.12, K.glow(0xff5a4a, 2.1), { detail: 1, cast: false });
    v.glowSprite(fg, 13.8, 8.06, 84.8, 1.9, 1.9, 0xff6a55, 0.42);
  })();

  // ------------------------------ 南排站前建筑：雨夜老仓（x 7.4..17.4, z 72.45..77.55） ------------------------------
  (function oldWarehouse() {
    const x0 = 7.4, x1 = 17.4, z0 = 72.45, z1 = 77.55, h = 5.0;
    const bM = tiledMat(v, makeBrick('#6d4a44', '#573937', '#82594f'), 2.4, 1.25);
    const roofM = K.toon(0x2c354a), trim = K.toon(0xb9a48a), dark = K.toon(0x2a2024);
    v.boxM(g, x0, x1, 0, h, z0, z1, [bM, bM, roofM, bM, bM, bM]);
    // 勒脚 / 女儿墙压顶
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.45, z0 - 0.04, z1 + 0.04, K.toon(0x4a3a38));
    v.box(g, x0 - 0.08, x1 + 0.08, h - 0.18, h + 0.06, z0 - 0.08, z0 + 0.06, trim);
    v.box(g, x0 - 0.08, x1 + 0.08, h - 0.18, h + 0.06, z1 - 0.06, z1 + 0.08, trim);
    v.box(g, x0 - 0.04, x1 + 0.04, h, h + 0.14, z0 + 0.06, z1 - 0.06, roofM);
    // 屋顶气楼 / 烟囱 / 天窗
    for (const sx of [9.0, 12.2]) {
      v.box(g, sx, sx + 1.9, h + 0.1, h + 0.72, 73.4, 76.2, K.toon(0x5a4a48));
      v.box(g, sx - 0.06, sx + 1.96, h + 0.72, h + 0.8, 73.34, 76.26, roofM);
      v.plane(g, 1.5, 0.36, K.glow(0xffd9a0, 0.78), sx + 0.95, h + 0.46, 73.32, { ry: PI });
    }
    v.box(g, 15.9, 16.7, h + 0.1, h + 1.2, 74.6, 75.4, K.toon(0x5a3e3a));
    v.box(g, 15.82, 16.78, h + 1.2, h + 1.3, 74.52, 75.48, K.toon(0x3a2e2c));
    // 大铁门（半开，暖光从里面漏出来）
    v.box(g, 10.0, 14.8, 0.1, 2.85, 72.38, 72.47, dark);
    v.plane(g, 4.2, 2.25, K.glow(0xffb867, 0.56), 12.4, 1.4, 72.375, { ry: PI });
    v.box(g, 12.5, 14.7, 0.12, 2.78, 72.32, 72.39, K.toon(0x46566c));
    for (const rx of [12.86, 13.22, 13.58, 13.94, 14.3]) v.box(g, rx - 0.025, rx + 0.025, 0.2, 2.7, 72.31, 72.325, K.toon(0x37475c), { cast: false });
    v.box(g, 12.46, 14.74, 2.76, 2.88, 72.3, 72.42, K.toon(0x2f3d52));
    v.box(g, 9.94, 14.86, 2.85, 3.0, 72.3, 72.47, K.toon(0x5a4a48));
    // 屋檐小吊灯
    v.ico(g, 11.2, 2.98, 72.1, 0.075, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, 11.2, 2.96, 72.06, 2.4, 1.9, 0xffc47a, 0.36);
    v.glowSprite(g, 12.4, 1.6, 72.0, 6.2, 3.4, 0xffb265, 0.28);
    v.glowPool(g, 12.4, 0.03, 71.7, 9.0, 4.6, 0xffb265, 0.22);
    // 旧标语大招牌
    v.box(g, 9.85, 14.95, 3.24, 4.28, 72.36, 72.47, K.toon(0x2c1e1c));
    v.plane(g, 4.8, 0.88, K.glowMap(makeSign(768, 160, '#5b3d38', '雨夜老仓', 'OLD WAREHOUSE · 1958 · 雨夜粮仓', '#f0dfc2', '#ffcf8a', '#b98d63'), 1.05), 12.4, 3.76, 72.355, { ry: PI });
    // 两侧带铁栅的小高窗
    for (const wx of [8.35, 9.55, 15.3, 16.5]) {
      v.box(g, wx - 0.36, wx + 0.36, 3.5, 4.14, 72.38, 72.47, dark);
      v.plane(g, 0.6, 0.5, K.glowMap(v.T.litWindow2, 0.88), wx, 3.82, 72.375, { ry: PI });
      for (const bx of [-0.2, 0, 0.2]) v.box(g, wx + bx - 0.02, wx + bx + 0.02, 3.5, 4.14, 72.35, 72.37, K.toon(0x1a1418), { cast: false });
    }
    // 墙角木箱 / 铁桶
    v.box(g, 16.3, 16.95, 0.02, 0.62, 72.02, 72.42, K.toon(0x8a6a44));
    v.box(g, 16.38, 16.87, 0.62, 1.06, 72.1, 72.4, K.toon(0x7a5c3a));
    v.cyl(g, 9.1, 0.02, 0.78, 72.26, 0.25, 0.27, K.toon(0x3f5f6a), { seg: 12 });
    v.cyl(g, 8.58, 0.02, 0.6, 72.3, 0.2, 0.22, K.toon(0x6a4a44), { seg: 12 });
    // 落水管
    for (const px of [7.52, 17.28]) v.box(g, px - 0.045, px + 0.045, 0, h - 0.2, 72.4, 72.49, K.toon(0x3e4c66), { cast: false });

    // ---- 南立面（面向铁道后巷）：铁栅高窗 / 南仓门 ----
    for (const wx of [9.8, 15.0, 16.2]) {
      v.box(g, wx - 0.42, wx + 0.42, 3.34, 4.12, z1 - 0.06, z1 + 0.03, dark);
      v.plane(g, 0.66, 0.56, K.glowMap(wx === 15.0 ? v.T.litWindow : v.T.litWindow2, 0.84), wx, 3.74, z1 + 0.035);
      v.box(g, wx - 0.48, wx + 0.48, 3.26, 3.34, z1 - 0.06, z1 + 0.07, trim);
      for (const bx of [-0.22, 0, 0.22]) v.box(g, wx + bx - 0.018, wx + bx + 0.018, 3.34, 4.12, z1 + 0.035, z1 + 0.05, K.toon(0x1a1418), { cast: false });
    }
    v.box(g, 11.5, 13.3, 0.1, 2.42, z1 - 0.04, z1 + 0.05, dark);
    v.plane(g, 0.74, 2.1, K.glow(0xffb867, 0.5), 12.0, 1.32, z1 + 0.056);
    v.box(g, 12.42, 13.24, 0.12, 2.36, z1 + 0.05, z1 + 0.085, K.toon(0x46566c));
    for (const rx of [12.58, 12.8, 13.02]) v.box(g, rx - 0.022, rx + 0.022, 0.24, 2.24, z1 + 0.085, z1 + 0.098, K.toon(0x37475c), { cast: false });
    v.box(g, 11.44, 13.36, 2.36, 2.54, z1 + 0.02, z1 + 0.15, K.toon(0x5a4a48));
    v.ico(g, 12.4, 2.74, z1 + 0.18, 0.075, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, 12.4, 2.72, z1 + 0.22, 2.6, 2.2, 0xffb872, 0.3);
    v.glowPool(g, 12.4, 0.022, z1 + 0.62, 4.6, 2.2, 0xffb265, 0.18);
    // 东立面（面向南站与通道）
    for (const wz of [73.6, 75.4]) {
      v.box(g, x1 - 0.04, x1 + 0.05, 3.34, 4.12, wz - 0.42, wz + 0.42, dark);
      v.plane(g, 0.66, 0.56, K.glowMap(wz < 75 ? v.T.litWindow : v.T.litWindow2, 0.86), x1 + 0.055, 3.74, wz, { ry: PI / 2 });
    }
    v.box(g, x1 - 0.04, x1 + 0.05, 0.1, 2.3, 74.7, 75.6, dark);
    v.plane(g, 0.76, 1.9, K.glowMap(v.T.litWindow2, 0.82), x1 + 0.056, 1.24, 75.15, { ry: PI / 2 });
    v.ico(g, x1 + 0.16, 2.52, 75.15, 0.075, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, x1 + 0.2, 2.5, 75.15, 2.4, 2.0, 0xffc47a, 0.3);
    // 屋顶气楼南侧暖光窗 + 通风帽
    for (const sx of [9.0, 12.2]) v.plane(g, 1.3, 0.3, K.glow(0xffd9a0, 0.66), sx + 0.95, h + 0.46, 76.207);
    v.cyl(g, 15.2, h + 0.14, h + 0.86, 73.4, 0.14, 0.16, K.toon(0x5a6478), { seg: 10 });
    v.cyl(g, 15.2, h + 0.86, h + 0.98, 73.4, 0.22, 0.22, K.toon(0x3c465a), { seg: 10 });
    for (const sx of [10.0, 13.2]) v.plane(g, 1.2, 0.5, K.glow(0xffcf95, 0.34), sx, h + 0.146, 76.8, { rx: -PI / 2, cast: false });
  })();

  // ------------------------------ 雨夜旅社（x 35.3..41.4, z 72.45..77.55, h 6.6） ------------------------------
  (function inn() {
    const fg = v.group(g); v.facades.innlobby = fg;
    const RH = INTERIOR_BY_ID.innlobby.roomH; // 一层室内净高：以下归室内墙体，以上保留楼体
    const x0 = 35.3, x1 = 41.4, z0 = 72.45, z1 = 77.55, h = 6.6;
    const wall = K.toon(0x765862), wallD = K.toon(0x4e3842), trim = K.toon(0xdccbb4), roofD = K.toon(0x2c3048), dark = K.toon(0x261c24);
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    v.box(fg, x0 - 0.12, x1 + 0.12, h - 0.22, h, z0 - 0.1, z1 + 0.1, trim);
    v.box(fg, x0 - 0.14, x1 + 0.14, h, h + 0.16, z0 - 0.12, z1 + 0.12, roofD);
    v.box(fg, x0 - 0.1, x1 + 0.1, h + 0.16, h + 0.4, z0 - 0.1, z0 + 0.05, trim);
    // 层间腰线
    for (const fy of [2.86, 4.72]) v.box(fg, x0 - 0.04, x1 + 0.04, fy, fy + 0.14, z0 - 0.05, z0 + 0.02, trim);
    // 二三层窗（3 列 × 2 排）
    const cols = [36.35, 37.95, 39.55];
    [3.25, 5.06].forEach((wy, r) => {
      cols.forEach((wx, i) => {
        const lit = (r * 3 + i * 2) % 5 !== 0;
        v.box(fg, wx - 0.44, wx + 0.44, wy - 0.12, wy + 1.2, z0 - 0.05, z0 + 0.02, wallD);
        const wmat = lit ? K.glowMap((i + r) % 2 ? v.T.litWindow : v.T.litWindow2, 1.04) : K.glow(0x172742, 0.85);
        v.plane(fg, 0.68, 1.02, wmat, wx, wy + 0.54, z0 - 0.055, { ry: PI });
        v.box(fg, wx - 0.5, wx + 0.5, wy - 0.2, wy - 0.1, z0 - 0.12, z0 + 0.02, trim);
        v.box(fg, wx - 0.04, wx + 0.04, wy - 0.1, wy + 1.12, z0 - 0.07, z0 - 0.04, trim, { cast: false });
        v.box(fg, wx - 0.42, wx + 0.42, wy + 0.5, wy + 0.56, z0 - 0.07, z0 - 0.04, trim, { cast: false });
      });
    });
    // 二层两个小阳台（头顶装饰，不挡路）
    for (const bx of [36.9, 39.75]) {
      v.box(fg, bx - 0.78, bx + 0.78, 3.0, 3.1, 71.98, 72.45, K.toon(0xc9b9a2));
      v.box(fg, bx - 0.78, bx + 0.78, 3.56, 3.64, 71.98, 72.06, dark);
      for (const px of [bx - 0.76, bx - 0.26, bx + 0.26, bx + 0.76]) v.box(fg, px - 0.03, px + 0.03, 3.1, 3.6, 72.0, 72.06, dark);
      v.box(fg, bx - 0.78, bx + 0.78, 3.16, 3.22, 71.98, 72.05, dark, { cast: false });
    }
    // 一层：门 + 两侧窗 + 雨棚
    for (const wx of [36.25, 40.45]) {
      v.box(fg, wx - 0.58, wx + 0.58, 0.98, 2.34, z0 - 0.06, z0 + 0.02, wallD);
      v.plane(fg, 0.94, 1.12, K.glowMap(wx < 38 ? v.T.litWindow2 : v.T.litWindow, 1.02), wx, 1.66, z0 - 0.065, { ry: PI });
      v.box(fg, wx - 0.64, wx + 0.64, 0.88, 0.98, z0 - 0.12, z0 + 0.02, trim);
      v.box(fg, wx - 0.04, wx + 0.04, 1.0, 2.3, z0 - 0.075, z0 - 0.055, trim, { cast: false });
    }
    v.box(fg, 37.1, 39.6, 2.48, 2.62, 71.7, 72.47, K.toon(0x3a2c38));
    v.box(fg, 37.1, 39.6, 2.42, 2.5, 71.7, 71.78, trim);
    for (const bx of [37.28, 39.42]) v.rod(fg, bx, 2.48, 71.8, bx, 3.02, 72.4, 0.03, K.toon(0x3a4a68), { seg: 6 });
    v.ico(fg, 38.35, 2.36, 71.98, 0.08, K.glow(0xffe0a8, 2.1), { detail: 0, cast: false });
    v.glowSprite(fg, 38.35, 2.32, 71.94, 2.9, 2.1, 0xffc87a, 0.34);
    // 横招牌 + 竖霓虹
    v.box(fg, 36.55, 40.15, 2.66, 3.02, 71.7, 71.78, K.toon(0x241a2e));
    v.plane(fg, 3.3, 0.34, K.glowMap(makeSign(640, 128, '#2a1c2e', '雨夜旅社', 'RAINY INN · 过夜 / 钟点 / 热水', '#ffe4f6', '#ff9bd0', '#a86b9c'), 1.22), 38.35, 2.84, 71.695, { ry: PI });
    v.box(fg, 40.72, 41.26, 2.95, 5.62, 72.24, 72.46, K.toon(0x221828));
    v.plane(fg, 0.46, 2.48, K.glowMap(makeVertSign('雨夜旅社', '#241a2e', '#ffe4ff', '#ff7ad9'), 1.34), 40.99, 4.28, 72.235, { ry: PI });
    v.glowSprite(fg, 40.99, 4.2, 72.0, 2.2, 3.8, 0xff7ad9, 0.34);
    // 空调外机
    for (const [ax, ay] of [[36.35, 3.02], [39.55, 4.82]]) {
      v.box(fg, ax - 0.32, ax + 0.32, ay, ay + 0.38, 72.16, 72.44, K.toon(0xb9c1cf));
      v.box(fg, ax - 0.24, ax + 0.24, ay + 0.07, ay + 0.31, 72.14, 72.17, K.toon(0x4a5568), { cast: false });
    }
    // 屋顶：水箱 / 天线 / 空调
    v.cyl(fg, 39.8, 6.76, 7.86, 75.4, 0.78, 0.82, K.toon(0x5a6a82), { seg: 14 });
    v.cyl(fg, 39.8, 7.86, 8.16, 75.4, 0.1, 0.85, K.toon(0x3d4a62), { seg: 14 });
    for (const [lx, lz] of [[39.25, 74.9], [40.35, 74.9], [39.25, 75.9], [40.35, 75.9]]) v.box(fg, lx - 0.05, lx + 0.05, 6.6, 6.78, lz - 0.05, lz + 0.05, K.toon(0x3d4a62));
    v.rod(fg, 36.4, 6.76, 75.8, 36.4, 8.5, 75.8, 0.03, K.toon(0x3a4662), { seg: 6 });
    v.box(fg, 36.1, 36.7, 8.1, 8.16, 75.78, 75.84, K.toon(0x3a4662));
    v.boxM(fg, 35.8, 36.9, 6.76, 7.16, 73.4, 74.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.glowSprite(fg, 38.35, 1.7, 71.8, 6.2, 3.4, 0xffb67a, 0.24);
    v.glowPool(fg, 38.35, 0.03, 71.6, 8.0, 4.2, 0xffb066, 0.2);

    // ---- 南立面（面向铁道）/ 东立面：客房窗、空调机与东墙小竖招 ----
    [3.25, 5.06].forEach((wy, r) => {
      [37.0, 39.7].forEach((wx, i) => {
        const lit = (r + i * 2) % 3 !== 1;
        v.box(fg, wx - 0.44, wx + 0.44, wy - 0.1, wy + 1.2, z1 - 0.04, z1 + 0.05, wallD);
        v.plane(fg, 0.68, 1.0, lit ? K.glowMap((i + r) % 2 ? v.T.litWindow2 : v.T.litWindow, 1.02) : K.glow(0x172742, 0.85), wx, wy + 0.56, z1 + 0.055);
        v.box(fg, wx - 0.5, wx + 0.5, wy - 0.2, wy - 0.1, z1 + 0.04, z1 + 0.14, trim);
      });
    });
    [3.25, 5.06].forEach((wy, r) => {
      [73.9, 75.9].forEach((wz, i) => {
        const lit = (r * 2 + i) % 3 !== 0;
        v.box(fg, x1 - 0.04, x1 + 0.05, wy - 0.1, wy + 1.2, wz - 0.44, wz + 0.44, wallD);
        v.plane(fg, 0.68, 1.0, lit ? K.glowMap((i + r) % 2 ? v.T.litWindow : v.T.litWindow2, 1.02) : K.glow(0x172742, 0.85), x1 + 0.055, wy + 0.56, wz, { ry: PI / 2 });
        v.box(fg, x1 + 0.04, x1 + 0.14, wy - 0.2, wy - 0.1, wz - 0.5, wz + 0.5, trim);
      });
    });
    for (const [ax, ay2] of [[38.35, 3.36], [40.55, 5.2]]) {
      v.box(fg, ax - 0.32, ax + 0.32, ay2, ay2 + 0.38, z1 + 0.04, z1 + 0.3, K.toon(0xb9c1cf));
      v.box(fg, ax - 0.24, ax + 0.24, ay2 + 0.07, ay2 + 0.31, z1 + 0.3, z1 + 0.32, K.toon(0x4a5568), { cast: false });
    }
    v.box(fg, x1 + 0.05, x1 + 0.11, 3.9, 5.3, 72.75, 73.15, K.toon(0x221828));
    v.plane(fg, 0.34, 1.2, K.glowMap(makeVertSign('旅社', '#241a2e', '#ffe4ff', '#ff7ad9'), 1.3), x1 + 0.115, 4.6, 72.95, { ry: PI / 2 });
    v.glowSprite(fg, x1 + 0.3, 4.6, 72.95, 2.2, 2.8, 0xff7ad9, 0.3);
    v.box(fg, x1 - 0.04, x1 + 0.05, 0, h - 0.25, z1 - 0.05, z1 + 0.04, K.toon(0x3e4c66), { cast: false });
  })();

  // ------------------------------ 雨夜老仓市集（x 43.8..53.6, z 72.45..77.55） ------------------------------
  (function oldMarket() {
    const x0 = 43.8, x1 = 53.6, z0 = 72.45, z1 = 77.55, h = 4.6;
    const bM = tiledMat(v, makeBrick('#664842', '#523634', '#7c584e'), 2.4, 1.1);
    const roofM = K.toon(0x2c354a), trim = K.toon(0xb9a48a), dark = K.toon(0x241c20);
    v.boxM(g, x0, x1, 0, h, z0, z1, [bM, bM, roofM, bM, bM, bM]);
    v.box(g, x0 - 0.04, x1 + 0.04, 0, 0.45, z0 - 0.04, z1 + 0.04, K.toon(0x463634));
    v.box(g, x0 - 0.08, x1 + 0.08, h - 0.18, h + 0.06, z0 - 0.08, z0 + 0.06, trim);
    v.box(g, x0 - 0.04, x1 + 0.04, h, h + 0.14, z0 + 0.06, z1 - 0.06, roofM);
    // 开敞门洞（三间摊位）
    v.box(g, 45.0, 52.4, 0.08, 2.72, 72.38, 72.47, dark);
    [45.35, 47.95, 50.55].forEach((sx, i) => {
      // 摊位暖光内景
      v.plane(g, 2.1, 1.5, K.glowMap(i % 2 ? v.T.litWindow : v.T.litWindow2, 0.98), sx + 1.15, 1.62, 72.375, { ry: PI });
      // 摊位台面与杂货
      v.box(g, sx, sx + 2.3, 0.08, 0.92, 72.3, 72.44, K.toon(0x6a523c));
      v.box(g, sx - 0.04, sx + 2.34, 0.92, 1.0, 72.26, 72.47, K.toon(0xc9a06a));
      for (let k = 0; k < 5; k++) {
        const cx = sx + 0.3 + k * 0.42;
        v.box(g, cx - 0.13, cx + 0.13, 1.0, 1.16 + (k % 2) * 0.1, 72.3, 72.44, K.toon([0xc9584a, 0x4f8a6a, 0xd9a44a, 0x5a6f9a, 0xb98a5c][k % 5]));
      }
      // 遮阳棚顶 + 条纹檐板
      const stripe = tiledMat(v, makeStripe2('#c95a4a', '#f0e4cc'), 2.1, 0.42);
      v.plane(g, 2.45, 0.62, stripe, sx + 1.15, 2.34, 72.17, { rx: -PI / 2, cast: false });
      v.plane(g, 2.45, 0.28, tiledMat(v, makeStripe2('#c95a4a', '#f0e4cc'), 2.1, 0.24), sx + 1.15, 2.12, 71.86, { ry: PI, cast: false });
      v.box(g, sx - 0.08, sx + 0.08, 2.26, 2.4, 71.8, 72.44, K.toon(0x3a2c26), { cast: false });
      v.box(g, sx + 2.22, sx + 2.38, 2.26, 2.4, 71.8, 72.44, K.toon(0x3a2c26), { cast: false });
      v.ico(g, sx + 1.15, 2.2, 72.08, 0.06, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, sx + 1.15, 1.8, 72.0, 3.2, 2.4, 0xffc47a, 0.32);
    });
    // 串灯
    for (let sx = 44.3; sx < 53.2; sx += 0.42) {
      const sy = 2.72 + Math.sin((sx - 44.3) * 0.9) * 0.05;
      v.ico(g, sx, sy, 72.2, 0.048, K.glow([0xffd27a, 0xffb066, 0xff8fb8][Math.round(sx * 10) % 3], 2.0), { detail: 0, cast: false });
    }
    // 主招牌
    v.box(g, 46.35, 50.95, 3.22, 4.12, 72.36, 72.47, K.toon(0x2e1e1c));
    v.plane(g, 4.4, 0.82, K.glowMap(makeSign(768, 144, '#553630', '雨夜老仓市集', 'NIGHT MARKET DEPOT · 旧物 / 杂货 / 热饮', '#f7e8cc', '#ffbf6a', '#c99a68'), 1.16), 48.65, 3.67, 72.355, { ry: PI });
    // 侧门高窗与落水管
    for (const wx of [44.35, 52.75]) {
      v.box(g, wx - 0.3, wx + 0.3, 3.42, 4.02, 72.38, 72.47, dark);
      v.plane(g, 0.5, 0.46, K.glowMap(v.T.litWindow2, 0.85), wx, 3.72, 72.375, { ry: PI });
    }
    for (const px of [43.92, 53.48]) v.box(g, px - 0.045, px + 0.045, 0, h - 0.2, 72.4, 72.49, K.toon(0x3e4c66), { cast: false });
    // 墙角货箱
    v.box(g, 44.0, 44.6, 0.02, 0.56, 72.12, 72.44, K.toon(0x8a6a44));
    v.box(g, 52.95, 53.45, 0.02, 0.5, 72.14, 72.44, K.toon(0x6f5a44));
    v.glowSprite(g, 48.7, 1.9, 72.0, 9.5, 3.8, 0xffb66a, 0.28);
    v.glowPool(g, 48.7, 0.03, 71.65, 11.5, 4.6, 0xffb265, 0.22);

    // ---- 南立面（面向铁道后巷）：两扇半开货栈门 + 暖光 + 南墙小招牌 ----
    for (const [dx, lit] of [[46.1, true], [50.6, false]]) {
      v.box(g, dx, dx + 2.6, 0.1, 2.66, z1 - 0.04, z1 + 0.05, dark);
      v.plane(g, 2.2, 2.0, lit ? K.glowMap(v.T.litWindow, 0.9) : K.glow(0xffb867, 0.42), dx + 1.3, 1.32, z1 + 0.056);
      for (let k = 0; k < 6; k++) v.box(g, dx + 0.18, dx + 2.42, 2.16 + k * 0.07, 2.2 + k * 0.07, z1 + 0.055, z1 + 0.075, K.toon(0x3a2c26), { cast: false });
      v.box(g, dx - 0.06, dx + 2.66, 2.66, 2.84, z1 - 0.04, z1 + 0.16, K.toon(0xb9a48a));
      v.ico(g, dx + 1.3, 3.0, z1 + 0.2, 0.075, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
      v.glowSprite(g, dx + 1.3, 2.96, z1 + 0.25, 3.0, 2.4, 0xffc47a, 0.32);
      v.glowPool(g, dx + 1.3, 0.022, z1 + 0.72, 5.0, 2.2, 0xffb265, 0.18);
    }
    v.box(g, 47.4, 50.0, 3.2, 3.78, z1 - 0.02, z1 + 0.1, K.toon(0x2e1e1c));
    v.plane(g, 2.4, 0.46, K.glowMap(makeSign(512, 104, '#553630', '老仓货栈门', 'DEPOT GATE · 旧物 / 杂货', '#f7e8cc', '#ffbf6a', '#c99a68'), 1.1), 48.7, 3.49, z1 + 0.106);
    // 屋顶：天窗条 ×3 / 通风帽 / 堆货 / 小水箱 / 串灯
    for (const sx of [45.4, 48.2, 51.0]) {
      v.box(g, sx, sx + 2.0, h, h + 0.2, 74.0, 75.4, K.toon(0x3a3c50));
      v.plane(g, 1.78, 1.12, K.glow(0xffd9a0, 0.62), sx + 1.0, h + 0.205, 74.7, { rx: -PI / 2, cast: false });
    }
    v.cyl(g, 52.7, h + 0.1, h + 0.8, 76.2, 0.16, 0.18, K.toon(0x5a6478), { seg: 10 });
    v.cyl(g, 52.7, h + 0.8, h + 0.92, 76.2, 0.24, 0.24, K.toon(0x3c465a), { seg: 10 });
    for (const [bx, bz, bs] of [[44.9, 73.4, 0.5], [45.6, 73.5, 0.42], [44.95, 74.1, 0.44], [50.2, 77.0, 0.46]]) {
      v.box(g, bx - bs / 2, bx + bs / 2, h + 0.14, h + 0.14 + bs * 0.8, bz - bs / 2, bz + bs / 2, K.toon(0x8a6a44));
    }
    v.cyl(g, 46.8, h + 0.14, h + 0.96, 76.2, 0.52, 0.56, K.toon(0x5a6a82), { seg: 14 });
    v.cyl(g, 46.8, h + 0.96, h + 1.06, 76.2, 0.6, 0.58, K.toon(0x3d4a62), { seg: 14 });
    for (const px of [45.0, 52.4]) v.rod(g, px, h + 0.14, 73.8, px, h + 1.5, 73.8, 0.03, K.toon(0x3a2c26), { seg: 6 });
    for (let k = 0; k <= 8; k++) {
      const sx = 45.0 + (k / 8) * 7.4;
      const sy2 = h + 1.42 - Math.sin((k / 8) * PI) * 0.34;
      v.ico(g, sx, sy2, 73.8, 0.045, K.glow([0xffd27a, 0xffb066, 0xff8fb8][k % 3], 1.9), { detail: 0, cast: false });
    }
  })();

  // ------------------------------ 镇南消防站（x 56.4..65.0, z 72.45..77.55, h 4.8） ------------------------------
  (function fireStation() {
    const x0 = 56.4, x1 = 65.0, z0 = 72.45, z1 = 77.55, h = 4.8;
    const bM = tiledMat(v, makeBrick('#7c4038', '#63312c', '#95514a'), 2.2, 1.15);
    const roofM = K.toon(0x2c354a), trim = K.toon(0xd8c9b0), dark = K.toon(0x211a1c), redM = K.toon(0xb5483f);
    // 砖墙体：左墩 / 中墩 / 右段 / 上部 / 底墙
    for (const [px0, px1] of [[56.4, 57.2], [59.6, 60.2], [62.6, 65.0]]) {
      v.boxM(g, px0, px1, 0, h, z0, z1, [bM, bM, roofM, bM, bM, bM]);
    }
    v.boxM(g, 56.4, 65.0, 2.55, h, z0, z1, [bM, bM, roofM, bM, bM, bM]);
    v.boxM(g, 57.2, 62.6, 0, 2.55, 75.4, z1, [bM, bM, roofM, bM, bM, bM]);
    // 檐口 / 女儿墙
    v.box(g, x0 - 0.1, x1 + 0.1, h - 0.2, h + 0.02, z0 - 0.08, z1 + 0.08, trim);
    v.box(g, x0 - 0.06, x1 + 0.06, h + 0.02, h + 0.18, z0 + 0.05, z1 - 0.05, roofM);
    // 车库一（敞开，停着消防车）
    v.box(g, 57.2, 59.6, 0.02, 0.06, 72.5, 75.4, K.toon(0x3a3f50), { cast: false });
    v.box(g, 57.2, 59.6, 2.15, 2.55, 72.5, 72.6, redM);
    for (let i = 0; i < 4; i++) v.box(g, 57.24, 59.56, 2.2 + i * 0.08, 2.24 + i * 0.08, 72.49, 72.51, K.toon(0x8f342d), { cast: false });
    // 车库二（卷帘门关闭）
    v.box(g, 60.2, 62.6, 0.04, 2.55, 72.47, 72.55, redM);
    for (let i = 0; i < 8; i++) v.box(g, 60.24, 62.56, 0.24 + i * 0.29, 0.27 + i * 0.29, 72.46, 72.48, K.toon(0x8f342d), { cast: false });
    v.box(g, 60.2, 62.6, 2.3, 2.55, 72.45, 72.52, K.toon(0x8f342d));
    // 消防车（停在敞开的一号库，车头朝北）
    (function fireTruck() {
      const body = K.toon(0xc23b32), bodyD = K.toon(0x8f2c26), silver = K.toon(0x9aa8bc), glass = K.toon(0x1a2a44);
      v.box(g, 57.68, 59.12, 0.44, 1.14, 73.0, 75.1, body); // 后车厢
      v.box(g, 57.74, 59.06, 1.14, 1.84, 72.9, 73.86, body); // 驾驶室
      v.box(g, 57.7, 59.1, 1.84, 1.94, 72.94, 73.82, bodyD);
      v.plane(g, 1.12, 0.46, K.glow(0x9fc6ea, 0.85), 58.4, 1.54, 72.885, { ry: PI }); // 前挡风
      v.box(g, 57.7, 59.1, 0.44, 0.58, 72.82, 73.0, silver); // 保险杠
      v.box(g, 57.62, 57.72, 0.62, 0.92, 72.86, 73.82, silver);
      v.box(g, 59.08, 59.18, 0.62, 0.92, 72.86, 73.82, silver);
      for (const wz of [72.78, 75.36]) for (const wx of [57.72, 59.08]) {
        if (wz < 73 && wx === 57.72) continue;
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 12), K.toon(0x0d1220));
        w.rotation.x = PI / 2;
        w.position.set(wx, 0.27, wz);
        v.finish(w, g, { cast: false });
      }
      // 车顶警灯与梯子
      for (const [lx, lc] of [[57.98, 0xff5a4a], [58.82, 0x6fb4ff]]) {
        v.ico(g, lx, 2.0, 73.36, 0.08, K.glow(lc, 2.2), { detail: 0, cast: false });
      }
      v.glowSprite(g, 58.4, 2.05, 73.36, 2.2, 1.6, 0xff7a6a, 0.36);
      for (const lz of [57.95, 58.85]) {
        v.rod(g, lz, 1.18, 73.5, lz, 1.18, 75.0, 0.028, silver, { seg: 6 });
        v.rod(g, lz, 1.34, 73.5, lz, 1.34, 75.0, 0.028, silver, { seg: 6 });
      }
      for (let rz = 73.7; rz < 75.0; rz += 0.24) v.box(g, 57.96, 58.84, 1.2, 1.32, rz - 0.025, rz + 0.025, silver, { cast: false });
      // 大灯
      for (const lx of [57.95, 58.85]) v.ico(g, lx, 0.82, 72.8, 0.055, K.glow(0xffe2a6, 1.9), { detail: 0, cast: false });
      v.glowPool(g, 58.4, 0.04, 72.2, 3.2, 2.4, 0xffc46a, 0.22);
    })();
    // 值班室门 + 窗（右段）
    v.box(g, 63.05, 63.78, 0.06, 2.25, 72.4, 72.47, dark);
    v.plane(g, 0.56, 1.95, K.glowMap(v.T.litWindow2, 1.0), 63.42, 1.2, 72.395, { ry: PI });
    v.box(g, 64.05, 64.72, 1.2, 2.06, 72.4, 72.47, dark);
    v.plane(g, 0.54, 0.72, K.glowMap(v.T.litWindow, 1.03), 64.38, 1.63, 72.395, { ry: PI });
    v.box(g, 64.0, 64.77, 1.1, 1.2, 72.36, 72.47, trim);
    // 大招牌
    v.box(g, 57.15, 63.15, 3.18, 3.95, 72.34, 72.47, K.toon(0x33191a));
    v.plane(g, 5.6, 0.68, K.glowMap(makeSign(768, 144, '#3a1c1c', '镇南消防站', 'FIRE STATION 119 · 24H 值勤', '#fff0dc', '#ffb25c', '#c2513c'), 1.12), 60.15, 3.56, 72.335, { ry: PI });
    // 训练塔 / 晾水带塔（东后角，高处）
    v.boxM(g, 63.2, 64.8, h, 8.2, 75.2, 76.9, [bM, bM, roofM, bM, bM, bM]);
    v.box(g, 63.1, 64.9, 8.2, 8.36, 75.1, 77.0, trim);
    v.box(g, 63.12, 64.88, 8.36, 8.6, 75.2, 76.9, roofM);
    for (const wy of [5.6, 6.9]) {
      v.box(g, 63.55, 64.45, wy, wy + 0.9, 75.14, 75.22, dark);
      v.plane(g, 0.82, 0.74, K.glowMap(v.T.litWindow2, 0.82), 64.0, wy + 0.45, 75.135, { ry: PI });
    }
    v.box(g, 63.35, 64.65, 7.0, 7.9, 75.09, 75.15, redM);
    v.plane(g, 1.16, 0.72, K.glowMap(makeSign(256, 160, '#8f2c26', '119', '镇南消防', '#fff2e0', '#ffd27a', '#e8a070'), 1.2), 64.0, 7.46, 75.08, { ry: PI });
    v.ico(g, 64.0, 8.8, 76.05, 0.1, K.glow(0xff5a4a, 2.0), { detail: 1, cast: false });
    v.glowSprite(g, 64.0, 8.8, 76.05, 1.8, 1.8, 0xff6a55, 0.36);
    // 门口暖光
    v.ico(g, 60.15, 4.55, 72.15, 0.08, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, 60.15, 2.6, 72.0, 8.0, 3.4, 0xffb870, 0.24);
    v.glowPool(g, 60.0, 0.03, 71.6, 9.5, 4.4, 0xffb066, 0.2);

    // ---- 南立面（面向铁道）/ 东立面（面向河堤停车场）：高窗、后门、红白腰线与 119 灯箱 ----
    for (const wx of [58.0, 60.6]) {
      v.box(g, wx - 0.5, wx + 0.5, 3.2, 4.04, z1 - 0.05, z1 + 0.04, dark);
      v.plane(g, 0.82, 0.66, K.glowMap(wx < 60 ? v.T.litWindow2 : v.T.litWindow, 0.86), wx, 3.62, z1 + 0.045);
      v.box(g, wx - 0.56, wx + 0.56, 3.1, 3.2, z1 - 0.04, z1 + 0.08, trim);
    }
    v.box(g, 61.7, 62.5, 0.1, 2.2, z1 - 0.04, z1 + 0.05, dark);
    v.plane(g, 0.6, 1.9, K.glowMap(v.T.litWindow2, 0.8), 62.1, 1.2, z1 + 0.056);
    v.box(g, 61.62, 62.58, 2.2, 2.36, z1 + 0.02, z1 + 0.14, trim);
    v.ico(g, 62.1, 2.56, z1 + 0.2, 0.075, K.glow(0xffe0a8, 2.0), { detail: 0, cast: false });
    v.glowSprite(g, 62.1, 2.54, z1 + 0.24, 2.6, 2.0, 0xffc47a, 0.3);
    v.glowPool(g, 62.1, 0.022, z1 + 0.65, 4.2, 2.2, 0xffb265, 0.18);
    v.box(g, x0 + 0.02, 61.6, 2.72, 2.98, z1, z1 + 0.035, redM, { cast: false });
    v.box(g, 62.62, x1 - 0.02, 2.72, 2.98, z1, z1 + 0.035, redM, { cast: false });
    v.box(g, x1 - 0.03, x1 + 0.07, 3.48, 4.34, 73.5, 75.3, K.toon(0x33191a));
    v.plane(g, 1.6, 0.72, K.glowMap(makeSign(384, 160, '#8f2c26', '119', '镇南消防站', '#fff2e0', '#ffd27a', '#e8a070'), 1.22), x1 + 0.076, 3.9, 74.4, { ry: PI / 2 });
    v.glowSprite(g, x1 + 0.25, 3.9, 74.4, 3.0, 2.0, 0xff7a5a, 0.34);
    for (const [wz, lit] of [[73.8, true], [75.6, false]]) {
      v.box(g, x1 - 0.04, x1 + 0.05, 1.0, 2.2, wz - 0.52, wz + 0.52, dark);
      v.plane(g, 0.86, 0.9, lit ? K.glowMap(v.T.litWindow, 0.95) : K.glow(0x172742, 0.85), x1 + 0.056, 1.6, wz, { ry: PI / 2 });
      v.box(g, x1 + 0.04, x1 + 0.14, 0.9, 1.0, wz - 0.58, wz + 0.58, trim);
    }
    for (const lz of [76.2, 76.8]) v.rod(g, x1 + 0.05, 0, lz, x1 + 0.05, h + 0.1, lz, 0.022, K.toon(0x8a97b2), { seg: 6 });
    for (let ly2 = 0.4; ly2 < h; ly2 += 0.36) v.box(g, x1 + 0.04, x1 + 0.08, ly2, ly2 + 0.03, 76.2, 76.8, K.toon(0x8a97b2), { cast: false });
    // 训练塔东 / 南面：亮窗 + 119 牌
    for (const [tz, lit] of [[75.7, true], [76.4, false]]) {
      v.box(g, 64.8, 64.87, 5.86, 6.52, tz - 0.28, tz + 0.28, dark);
      if (lit) v.plane(g, 0.42, 0.46, K.glowMap(v.T.litWindow2, 0.9), 64.875, 6.19, tz, { ry: PI / 2 });
    }
    v.box(g, 64.8, 64.88, 7.1, 7.82, 75.3, 76.8, K.toon(0x8f2c26));
    v.plane(g, 1.2, 0.56, K.glowMap(makeSign(384, 160, '#8f2c26', '119', '镇南消防站', '#fff2e0', '#ffd27a', '#e8a070'), 1.2), 64.886, 7.46, 76.05, { ry: PI / 2 });
    for (const tx of [63.75, 64.25]) {
      v.box(g, tx - 0.24, tx + 0.24, 5.9, 6.5, 76.9, 76.97, dark);
      v.plane(g, 0.38, 0.42, K.glowMap(tx < 64 ? v.T.litWindow : v.T.litWindow2, 0.85), tx, 6.2, 76.975);
    }
    // 屋顶（顶面 y = h + 0.18）：天窗 ×2 / 检修口 / 晾水带架
    const rf = h + 0.18;
    for (const sx of [57.6, 60.4]) {
      v.box(g, sx, sx + 1.8, rf, rf + 0.18, 74.2, 75.6, K.toon(0x3a3c50));
      v.plane(g, 1.6, 1.18, K.glow(0xffd9a0, 0.58), sx + 0.9, rf + 0.185, 74.9, { rx: -PI / 2, cast: false });
    }
    v.box(g, 62.2, 63.0, rf, rf + 0.4, 73.2, 73.9, K.toon(0x5a6478));
    v.box(g, 62.14, 63.06, rf + 0.4, rf + 0.48, 73.14, 73.96, K.toon(0x3c465a));
    for (const px of [61.2, 62.9]) {
      v.rod(g, px - 0.5, rf, 76.4, px, rf + 1.22, 76.4, 0.03, K.toon(0x8a97b2), { seg: 6 });
      v.rod(g, px + 0.5, rf, 76.4, px, rf + 1.22, 76.4, 0.03, K.toon(0x8a97b2), { seg: 6 });
    }
    v.rod(g, 61.2, rf + 1.18, 76.4, 62.9, rf + 1.18, 76.4, 0.035, K.toon(0xb5483f), { seg: 6 });
    for (let k = 0; k < 4; k++) v.cyl(g, 61.45 + k * 0.4, rf + 0.84, rf + 1.12, 76.4, 0.05, 0.05, K.toon(0xd9c9a8), { seg: 8 });
  })();


  // ============================ 南岸新区：雨夜卡拉OK / 南岸天台 外立面 ============================

  // ------------------------------ 南岸新区：雨夜卡拉OK（x 36..45, z 89.4..96.4, h 4.6） ------------------------------
  (function karaokeFacade() {
    const fg = v.group(g); v.facades.karaoke = fg;
    const RH = INTERIOR_BY_ID.karaoke.roomH;
    const x0 = 36.0, x1 = 45.0, z0 = 89.4, z1 = 96.4, h = 4.6;
    const wall = K.toon(0x3a2a5c), wallD = K.toon(0x231838), trim = K.toon(0xe8c8f2), roofD = K.toon(0x191330);
    const pink = 0xff5ac8, cyan = 0x6fe6ff;
    // 楼体（RH 以上）/ 屋顶与女儿墙
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    v.box(fg, x0 - 0.14, x1 + 0.14, h - 0.24, h, z0 - 0.14, z1 + 0.14, trim);
    v.box(fg, x0 - 0.16, x1 + 0.16, h, h + 0.2, z0 - 0.16, z1 + 0.16, roofD);
    v.box(fg, x0 - 0.14, x1 + 0.14, h + 0.2, h + 0.46, z0 - 0.14, z0 + 0.08, trim);
    v.box(fg, x0 - 0.14, x0 + 0.08, h + 0.2, h + 0.46, z0 + 0.08, z1 + 0.14, trim);
    v.box(fg, x1 - 0.08, x1 + 0.14, h + 0.2, h + 0.46, z0 + 0.08, z1 + 0.14, trim);
    v.box(fg, x1 - 0.14, x1 + 0.14, h + 0.2, h + 0.46, z1 - 0.08, z1 + 0.14, trim);

    // ---- 东立面（x = x1，门洞 z 92.1..93.7）----
    // 门口霓虹立柱
    for (const pz of [91.86, 93.94]) {
      v.box(fg, x1, x1 + 0.08, 0.12, 3.3, pz - 0.07, pz + 0.07, K.toon(0x2a1a44));
      v.box(fg, x1 + 0.06, x1 + 0.1, 0.3, 3.1, pz - 0.05, pz + 0.05, K.glow(pink, 1.25), { cast: false });
      v.glowSprite(fg, x1 + 0.25, 1.8, pz, 1.6, 2.8, pink, 0.34);
    }
    // 门楣雨棚 + 灯泡
    v.box(fg, x1, x1 + 0.9, 2.62, 2.74, 91.7, 94.1, roofD);
    v.box(fg, x1 + 0.82, x1 + 0.92, 2.56, 2.66, 91.7, 94.1, K.glow(pink, 1.15), { cast: false });
    for (let bz = 91.95; bz < 94.0; bz += 0.34) v.ico(fg, x1 + 0.74, 2.54, bz, 0.045, K.glow(0xffe2a6, 2.1), { detail: 0, cast: false });
    // 两扇霓虹橱窗（门两侧）
    for (const [wz0, wz1, kindT] of [[89.85, 91.6, 1], [94.2, 95.95, 0]]) {
      v.box(fg, x1, x1 + 0.05, 0.82, 2.42, wz0, wz1, wallD);
      v.plane(fg, wz1 - wz0 - 0.14, 1.42, K.glowMap(kindT ? v.T.litWindow2 : v.T.litWindow, 1.08), x1 + 0.062, 1.62, (wz0 + wz1) / 2, { ry: PI / 2 });
      v.box(fg, x1 + 0.05, x1 + 0.1, 0.72, 0.82, wz0 - 0.06, wz1 + 0.06, trim, { cast: false });
      v.box(fg, x1 + 0.05, x1 + 0.1, 2.42, 2.52, wz0 - 0.06, wz1 + 0.06, trim, { cast: false });
    }
    // 门上方横招
    v.box(fg, x1, x1 + 0.14, 2.9, 3.72, 90.2, 95.6, K.toon(0x1c1232));
    v.plane(fg, 5.0, 0.72, K.glowMap(makeSign(768, 128, '#24123e', '雨夜卡拉OK', 'KARAOKE · 通宵欢唱 · 霓虹点唱台', '#ffe4ff', '#ff7ad9', '#8f6bff'), 1.36), x1 + 0.15, 3.31, 92.9, { ry: PI / 2 });
    // ---- 北立面（z = z0，面向北侧广场）----
    v.box(fg, 37.35, 38.95, 0.95, 2.65, z0 - 0.05, z0, wallD);
    v.plane(fg, 1.4, 1.46, K.glowMap(v.T.litWindow2, 1.0), 38.15, 1.8, z0 - 0.062, { ry: PI });
    v.box(fg, 42.3, 43.9, 0.95, 2.65, z0 - 0.05, z0, wallD);
    v.plane(fg, 1.4, 1.46, K.glowMap(v.T.litWindow, 0.98), 43.1, 1.8, z0 - 0.062, { ry: PI });
    v.box(fg, 40.7, 42.1, 2.84, 3.52, z0 - 0.12, z0 - 0.02, K.toon(0x1c1232));
    v.plane(fg, 1.24, 0.56, K.glowMap(makeSign(512, 120, '#24123e', 'K 歌', '通宵欢唱', '#ffe4ff', '#ff7ad9', '#8f6bff'), 1.28), 41.4, 3.18, z0 - 0.13, { ry: PI });
    // 竖向霓虹招牌（西北角）
    v.box(fg, 36.5, 37.24, 3.1, 5.9, z0 - 0.2, z0 - 0.04, K.toon(0x1a1030));
    v.plane(fg, 0.56, 2.5, K.glowMap(makeVertSign('卡拉OK', '#24123e', '#ffe4ff', '#ff7ad9'), 1.32), 36.87, 4.52, z0 - 0.21, { ry: PI });
    v.glowSprite(fg, 36.87, 4.5, z0 - 0.5, 2.6, 3.8, pink, 0.34);
    // ---- 西立面（x = x0）与南立面（z = z1）----
    for (const wz of [91.2, 93.4]) {
      v.box(fg, x0 - 0.05, x0, 0.85, 2.35, wz - 0.55, wz + 0.55, wallD);
      v.plane(fg, 0.92, 1.28, K.glowMap(v.T.litWindow2, 0.95), x0 - 0.062, 1.6, wz, { ry: -PI / 2 });
    }
    for (const wx of [38.0, 41.2, 43.8]) {
      v.box(fg, wx - 0.55, wx + 0.55, 0.85, 2.35, z1, z1 + 0.05, wallD);
      v.plane(fg, 0.92, 1.28, K.glowMap(wx > 40 ? v.T.litWindow : v.T.litWindow2, 0.98), wx, 1.6, z1 + 0.062);
    }
    // ---- 屋顶：霓虹字牌 / 空调 / 迪斯科球 ----
    v.box(fg, 37.2, 43.6, h + 0.42, h + 1.36, 90.3, 90.48, K.toon(0x1c1232));
    v.plane(fg, 6.0, 0.86, K.glowMap(makeSign(768, 112, '#24123e', 'RAINY KARAOKE', '雨夜卡拉OK · 通宵欢唱', '#ffe4ff', '#ff7ad9', '#8f6bff'), 1.34), 40.4, h + 0.89, 90.28, { ry: PI });
    v.glowSprite(fg, 40.4, h + 0.9, 89.9, 8.0, 3.2, pink, 0.3);
    v.boxM(fg, 41.2, 42.4, h + 0.2, h + 0.62, 93.4, 94.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    v.cyl(fg, 38.2, h + 0.2, h + 0.86, 94.6, 0.06, 0.08, K.toon(0x46536e), { seg: 8 });
    v.ico(fg, 38.2, h + 0.98, 94.6, 0.24, K.glow(cyan, 1.1), { detail: 1, cast: false });
    v.glowSprite(fg, 38.2, h + 1.0, 94.6, 2.4, 2.4, cyan, 0.34);
    // 门口暖光
    v.glowSprite(fg, x1 + 0.7, 1.9, 92.9, 5.4, 3.2, pink, 0.28);
    v.glowPool(fg, x1 + 0.9, 0.034, 92.9, 6.2, 4.4, pink, 0.22);
    v.glowPool(fg, 41.4, 0.034, z0 - 1.2, 6.4, 3.4, 0xffb67a, 0.18);
  })();

  // ------------------------------ 南岸新区：南岸天台（x 36..45, z 100..107, h 7.2） ------------------------------
  (function rooftopFacade() {
    const fg = v.group(g); v.facades.rooftop = fg;
    const RH = INTERIOR_BY_ID.rooftop.roomH;
    const x0 = 36.0, x1 = 45.0, z0 = 100.0, z1 = 107.0, h = 7.2;
    const wall = K.toon(0x3c4868), wallD = K.toon(0x262f48), trim = K.toon(0xd6dff2), roofD = K.toon(0x1b2238);
    const amber = 0xffb066, violet = 0xa78bfa;
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    // 层间腰线
    for (const fy of [3.05, 5.25]) v.box(fg, x0 - 0.05, x1 + 0.05, fy, fy + 0.14, z0 - 0.05, z1 + 0.05, trim);
    // 屋顶 + 女儿墙
    v.box(fg, x0 - 0.16, x1 + 0.16, h - 0.26, h, z0 - 0.16, z1 + 0.16, trim);
    v.box(fg, x0 - 0.18, x1 + 0.18, h, h + 0.22, z0 - 0.18, z1 + 0.18, roofD);
    v.box(fg, x0 - 0.16, x1 + 0.16, h + 0.22, h + 0.52, z0 - 0.16, z0 + 0.06, trim);
    v.box(fg, x0 - 0.16, x0 + 0.06, h + 0.22, h + 0.52, z0 + 0.06, z1 + 0.16, trim);
    v.box(fg, x1 - 0.06, x1 + 0.16, h + 0.22, h + 0.52, z0 + 0.06, z1 + 0.16, trim);
    v.box(fg, x1 - 0.16, x1 + 0.16, h + 0.22, h + 0.52, z1 - 0.06, z1 + 0.16, trim);

    // ---- 东立面（x = x1，门洞 z 102.7..104.3）----
    v.box(fg, x1, x1 + 1.0, 2.55, 2.68, 102.2, 104.8, roofD);
    v.box(fg, x1 + 0.9, x1 + 1.02, 2.48, 2.6, 102.2, 104.8, K.glow(amber, 1.15), { cast: false });
    for (let bz = 102.4; bz < 104.8; bz += 0.36) v.ico(fg, x1 + 0.84, 2.46, bz, 0.045, K.glow(0xffe2a6, 2.1), { detail: 0, cast: false });
    for (const pz of [102.42, 104.58]) {
      v.box(fg, x1, x1 + 0.07, 0.1, 2.6, pz - 0.06, pz + 0.06, K.toon(0x26304a));
      v.box(fg, x1 + 0.06, x1 + 0.09, 0.3, 2.4, pz - 0.04, pz + 0.04, K.glow(violet, 1.1), { cast: false });
    }
    // 东立面一层橱窗（门两侧）
    v.box(fg, x1, x1 + 0.05, 0.82, 2.3, 100.5, 102.1, wallD);
    v.plane(fg, 1.42, 1.26, K.glowMap(v.T.litWindow, 1.04), x1 + 0.062, 1.56, 101.3, { ry: PI / 2 });
    v.box(fg, x1, x1 + 0.05, 0.82, 2.3, 104.9, 106.5, wallD);
    v.plane(fg, 1.42, 1.26, K.glowMap(v.T.litWindow2, 1.02), x1 + 0.062, 1.56, 105.7, { ry: PI / 2 });
    // 东立面楼层窗
    [3.5, 5.7].forEach((wy, r) => {
      [101.2, 103.5, 105.8].forEach((wz, i) => {
        const lit = (r * 3 + i) % 4 !== 0;
        v.box(fg, x1, x1 + 0.05, wy, wy + 0.86, wz - 0.42, wz + 0.42, wallD);
        v.plane(fg, 0.68, 0.7, lit ? K.glowMap((i + r) % 2 ? v.T.litWindow : v.T.litWindow2, 1.02) : K.glow(0x18233c, 0.9), x1 + 0.062, wy + 0.43, wz, { ry: PI / 2 });
        v.box(fg, x1 + 0.05, x1 + 0.12, wy - 0.08, wy, wz - 0.48, wz + 0.48, trim, { cast: false });
      });
    });
    // 竖向霓虹「南岸天台」
    v.box(fg, x1 + 0.05, x1 + 0.12, 2.9, 5.9, 100.5, 101.14, K.toon(0x1a1830));
    v.plane(fg, 0.54, 2.7, K.glowMap(makeVertSign('南岸天台', '#1a1830', '#ffe4ff', '#ff7ad9'), 1.3), x1 + 0.13, 4.4, 100.82, { ry: PI / 2 });
    v.glowSprite(fg, x1 + 0.45, 4.4, 100.82, 2.4, 3.8, violet, 0.32);
    // 北 / 南 / 西立面窗
    [3.5, 5.7].forEach((wy, r) => {
      [37.6, 39.8, 42.0, 44.2].forEach((wx, i) => {
        const litN = (r * 4 + i) % 3 !== 1;
        v.box(fg, wx - 0.4, wx + 0.4, wy, wy + 0.88, z0 - 0.05, z0, wallD);
        v.plane(fg, 0.64, 0.7, litN ? K.glowMap((i + r) % 2 ? v.T.litWindow2 : v.T.litWindow, 1.04) : K.glow(0x18233c, 0.9), wx, wy + 0.44, z0 - 0.062, { ry: PI });
        v.box(fg, wx - 0.4, wx + 0.4, wy, wy + 0.88, z1, z1 + 0.05, wallD);
        v.plane(fg, 0.64, 0.7, (r * 3 + i) % 4 !== 0 ? K.glowMap((i + r) % 2 ? v.T.litWindow : v.T.litWindow2, 1.04) : K.glow(0x18233c, 0.9), wx, wy + 0.44, z1 + 0.062);
      });
    });
    [3.5, 5.7].forEach((wy, r) => {
      [102.4, 104.8].forEach((wz, i) => {
        v.box(fg, x0 - 0.05, x0, wy, wy + 0.88, wz - 0.42, wz + 0.42, wallD);
        v.plane(fg, 0.68, 0.7, (r + i) % 3 ? K.glowMap(v.T.litWindow, 1.0) : K.glow(0x18233c, 0.9), x0 - 0.062, wy + 0.44, wz, { ry: -PI / 2 });
      });
    });
    // 东立面空调外机 ×2
    for (const [ay, az] of [[3.35, 101.9], [5.55, 105.0]]) {
      v.box(fg, x1 + 0.04, x1 + 0.38, ay, ay + 0.4, az - 0.34, az + 0.34, K.toon(0xb9c1cf));
      v.box(fg, x1 + 0.38, x1 + 0.4, ay + 0.06, ay + 0.34, az - 0.26, az + 0.26, K.toon(0x4a5568), { cast: false });
    }
    // ---- 屋顶：水塔 / 天线 / 大灯牌 ----
    v.cyl(fg, 41.0, h + 0.22, h + 1.24, 103.4, 0.72, 0.78, K.toon(0x6a7894), { seg: 14 });
    v.cyl(fg, 41.0, h + 1.24, h + 1.54, 103.4, 0.1, 0.8, K.toon(0x46536e), { seg: 14 });
    v.rod(fg, 37.8, h + 0.52, 105.6, 37.8, h + 2.3, 105.6, 0.03, K.toon(0x3a4662), { seg: 6 });
    v.box(fg, 37.4, 38.2, h + 1.9, h + 1.96, 105.54, 105.66, K.toon(0x3a4662));
    v.box(fg, 37.0, 44.0, h + 0.5, h + 1.52, 100.5, 100.68, K.toon(0x1b1830));
    v.plane(fg, 6.6, 0.94, K.glowMap(makeSign(768, 112, '#1a1830', '南岸天台', 'ROOFTOP TERRACE · 看夜市与河堤灯火', '#ffe9ff', '#ff7ad9', '#ffb066'), 1.34), 40.5, h + 1.01, 100.48, { ry: PI });
    v.glowSprite(fg, 40.5, h + 1.02, 100.1, 8.4, 3.4, violet, 0.3);
    v.boxM(fg, 42.2, 43.4, h + 0.22, h + 0.62, 104.4, 105.2, [K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toonMap(v.T.acTop), K.toon(0xb7c2d6), K.toon(0xb7c2d6), K.toon(0xb7c2d6)]);
    // 门口与北侧光晕
    v.glowSprite(fg, x1 + 0.7, 1.9, 103.5, 5.4, 3.2, amber, 0.26);
    v.glowPool(fg, x1 + 0.9, 0.034, 103.5, 6.4, 4.2, amber, 0.22);
    v.glowSprite(fg, 40.5, 2.2, z0 - 0.6, 7.0, 3.4, 0xffc98a, 0.22);
  })();

  // ------------------------------ 地铁雨夜镇站（x 39.9..47.1, z 30.45..38.15, h 4.8） ------------------------------
  (function metroStation() {
    const fg = v.group(g); v.facades.metro = fg;
    const RH = INTERIOR_BY_ID.metro.roomH;
    const x0 = 39.9, x1 = 47.1, z0 = 30.45, z1 = 38.15, h = 4.8;
    const wall = K.toon(0x5a6d94), wallD = K.toon(0x33405e), trim = K.toon(0xdbe6f8), roofD = K.toon(0x232c44);
    const blue = 0x6fc4ff;
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    // 墙面横向铝板线
    for (const fy of [3.62, 4.12]) v.box(fg, x0 - 0.04, x1 + 0.04, fy, fy + 0.1, z0 - 0.04, z1 + 0.04, trim);
    // 屋顶 + 檐口 + 采光顶
    v.box(fg, x0 - 0.2, x1 + 0.2, h - 0.26, h, z0 - 0.2, z1 + 0.2, trim);
    v.box(fg, x0 - 0.22, x1 + 0.22, h, h + 0.18, z0 - 0.22, z1 + 0.22, roofD);
    v.boxM(fg, 41.4, 45.6, h + 0.18, h + 0.44, 33.0, 36.0, [
      K.toon(0x2c3a58), K.toon(0x2c3a58), K.glow(0x9fd8ff, 0.7), K.toon(0x2c3a58), K.toon(0x2c3a58), K.toon(0x2c3a58),
    ]);
    // ---- 北立面（z = z0，门洞 x 42.55..44.45）----
    for (const [wx0, wx1] of [[40.25, 42.25], [44.75, 46.75]]) {
      v.box(fg, wx0, wx1, 0.5, 2.9, z0 - 0.05, z0 + 0.02, wallD);
      v.plane(fg, wx1 - wx0 - 0.1, 2.16, K.glowMap(v.T.litWindow, 1.04), (wx0 + wx1) / 2, 1.76, z0 - 0.062, { ry: PI });
      v.box(fg, wx0 - 0.06, wx1 + 0.06, 0.42, 0.52, z0 - 0.09, z0 + 0.02, trim, { cast: false });
      v.box(fg, wx0 - 0.06, wx1 + 0.06, 2.9, 3.0, z0 - 0.09, z0 + 0.02, trim, { cast: false });
      v.box(fg, (wx0 + wx1) / 2 - 0.04, (wx0 + wx1) / 2 + 0.04, 0.52, 2.9, z0 - 0.075, z0 - 0.05, trim, { cast: false });
    }
    // 入口雨棚 + 蓝色灯带 + 吊杆
    v.box(fg, 42.0, 45.0, 2.98, 3.14, 29.35, 30.5, roofD);
    v.box(fg, 42.0, 45.0, 2.9, 2.98, 29.4, 29.5, trim);
    v.box(fg, 42.1, 44.9, 2.86, 2.92, 29.52, 29.62, K.glow(blue, 1.2), { cast: false });
    for (const bx of [42.25, 44.75]) v.rod(fg, bx, 2.92, 29.6, bx, 3.45, 30.4, 0.028, K.toon(0x4a5c80), { seg: 6 });
    // 门头站名牌（朝北）
    v.box(fg, 41.6, 45.4, 3.34, 4.14, z0 - 0.18, z0 - 0.02, K.toon(0x12305e));
    v.plane(fg, 3.6, 0.72, K.glowMap(makeSign(768, 148, '#14408a', '地铁 M · 雨夜镇站', 'METRO · 1 号线 · 末班车 00:40', '#eaf2ff', '#9fd0ff', '#6ea6e8'), 1.36), 43.5, 3.74, z0 - 0.2, { ry: PI });
    v.glowSprite(fg, 43.5, 3.7, z0 - 0.7, 4.8, 2.2, blue, 0.26);
    // 门上方蓝色灯条
    v.box(fg, 42.5, 44.5, 2.6, 2.76, z0 - 0.07, z0 - 0.02, K.glow(blue, 1.1), { cast: false });
    // 蓝色标志柱（门口两侧）
    for (const px of [39.6, 47.4]) {
      const pz = z0 - 0.24;
      v.box(fg, px - 0.24, px + 0.24, 0.04, 2.6, pz - 0.24, pz + 0.24, K.toon(0x1c4a9c));
      v.box(fg, px - 0.28, px + 0.28, 2.6, 2.74, pz - 0.28, pz + 0.28, K.toon(0x143b80));
      const pyTex = canvasOf(64, 256, (c) => {
        c.fillStyle = '#1b4ea6'; c.fillRect(0, 0, 64, 256);
        c.fillStyle = '#eaf4ff'; c.font = '800 40px "PingFang SC","Microsoft YaHei",sans-serif'; c.textAlign = 'center';
        ['地', '铁', 'M'].forEach((ch, i) => c.fillText(ch, 32, 62 + i * 68));
      });
      v.plane(fg, 0.36, 1.9, K.glowMap(pyTex, 1.1), px, 1.42, pz - 0.25, { ry: PI });
      v.plane(fg, 0.36, 1.9, K.glowMap(pyTex, 1.1), px, 1.42, pz + 0.25);
      v.glowSprite(fg, px, 1.42, pz - 0.55, 2.0, 2.6, blue, 0.3);
    }
    // ---- 东 / 西 / 南立面：高窗条与百叶 ----
    for (const wz of [31.6, 33.4, 35.2, 37.0]) {
      for (const sx of [x0, x1]) {
        const x = sx === x0 ? x0 - 0.06 : x1 + 0.06;
        v.box(fg, sx === x0 ? x0 - 0.05 : x1, sx === x0 ? x0 : x1 + 0.05, 3.74, 4.24, wz - 0.62, wz + 0.62, wallD);
        v.plane(fg, 1.06, 0.42, K.glowMap((wz + sx) % 3 ? v.T.litWindow2 : v.T.litWindow, 0.9), x, 3.99, wz, { ry: sx === x0 ? -PI / 2 : PI / 2 });
      }
    }
    for (const wx of [41.0, 43.5, 46.0]) {
      v.box(fg, wx - 0.72, wx + 0.72, 3.74, 4.24, z1, z1 + 0.05, wallD);
      v.plane(fg, 1.24, 0.4, K.glowMap(wx === 43.5 ? v.T.litWindow : v.T.litWindow2, 0.9), wx, 3.99, z1 + 0.062);
    }
    // ---- 屋顶大招牌（朝北，面向雨夜大道）----
    v.box(fg, 41.0, 46.0, h + 0.2, h + 0.36, 30.58, 30.78, K.toon(0x1a2a4a));
    for (const px of [41.1, 44.8]) v.rod(fg, px, h + 0.2, 30.85, px, h + 0.56, 30.85, 0.04, K.toon(0x40527a), { seg: 6 });
    v.box(fg, 41.0, 46.0, h + 0.5, h + 1.32, 30.76, 30.94, K.toon(0x12305e));
    v.plane(fg, 4.7, 0.72, K.glowMap(makeSign(768, 112, '#14408a', '地铁 M · 雨夜镇站', '开往雾灯镇 · 末班车 00:40', '#eaf2ff', '#9fd0ff', '#6ea6e8'), 1.34), 43.5, h + 0.91, 30.74, { ry: PI });
    v.glowSprite(fg, 43.5, h + 0.92, 30.3, 7.4, 3.0, blue, 0.28);
    // 门口光晕
    v.glowSprite(fg, 43.5, 1.9, 29.4, 6.4, 3.4, blue, 0.24);
    v.glowPool(fg, 43.5, 0.034, 29.3, 7.6, 4.4, 0x5f9fff, 0.2);
  })();

  // ------------------------------ 雨夜汤屋（x 5.4..13.4, z 100.3..106.5, h 3.6，门在北侧 x≈9.4） ------------------------------
  (function bathhouseFacade() {
    const fg = v.group(g); v.facades.bathhouse = fg;
    const RH = INTERIOR_BY_ID.bathhouse.roomH;
    const x0 = 5.4, x1 = 13.4, z0 = 100.3, z1 = 106.5, h = 3.6;
    const wall = K.toon(0x7d6a5e), wallD = K.toon(0x5c4b42), wood = K.toon(0x8a6a4f);
    const roof = K.toon(0x2f2a3c), roofT = K.toon(0x45364a), trim = K.toon(0x3f2f2a);
    const warm = 0xffb27a, lantern = 0xffd2a6;
    // 楼体上半（净高以上）保留，进屋时随立面剖开
    v.box(fg, x0, x1, RH, h, z0, z1, wall);
    // 屋顶与起翘的檐
    v.box(fg, x0 - 0.18, x1 + 0.18, h - 0.16, h, z0 - 0.18, z1 + 0.18, roof);
    v.box(fg, x0 - 0.32, x1 + 0.32, h, h + 0.34, z0 - 0.34, z1 + 0.34, roofT);
    v.box(fg, x0 - 0.34, x1 + 0.34, h + 0.34, h + 0.5, z0 - 0.36, z0 - 0.16, trim);
    v.box(fg, x0 - 0.34, x1 + 0.34, h + 0.34, h + 0.5, z1 + 0.16, z1 + 0.36, trim);
    // ---- 北立面（z = z0，面向南岸绿地；门洞 x 8.5..10.3）----
    // 门两侧木格窗
    for (const [wx0, wx1] of [[5.8, 8.3], [10.5, 13.0]]) {
      v.box(fg, wx0, wx1, 0.85, 2.5, z0 - 0.06, z0, wallD);
      v.plane(fg, wx1 - wx0 - 0.2, 1.5, K.glowMap(v.T.litWindow2, 1.02), (wx0 + wx1) / 2, 1.62, z0 - 0.072);
      for (const gx of [wx0 + 0.4, wx0 + 1.1]) v.box(fg, gx, gx + 0.06, 0.85, 2.5, z0 - 0.09, z0 - 0.06, wood, { cast: false });
    }
    // 暖帘门楣 + 布帘
    v.box(fg, 8.3, 10.5, 2.42, 2.68, z0 - 0.12, z0 + 0.02, trim);
    for (let cx = 8.55; cx < 10.35; cx += 0.44) {
      v.box(fg, cx, cx + 0.36, 1.92, 2.44, z0 - 0.14, z0 - 0.11, K.toon(0xb4473f), { cast: false });
    }
    v.plane(fg, 1.7, 0.44, K.glowMap(makeSign(512, 112, '#7a2f2a', '汤屋', 'RAINY ONSEN', '#fff0dc', '#ffd2a6', '#8a3a34'), 1.3), 9.4, 2.26, z0 - 0.16);
    // 门口两只石灯笼
    for (const lx of [8.05, 10.75]) {
      v.box(fg, lx - 0.22, lx + 0.22, 0, 0.5, z0 - 0.75, z0 - 0.31, K.toon(0x6a6a72));
      v.box(fg, lx - 0.14, lx + 0.14, 0.5, 1.05, z0 - 0.66, z0 - 0.4, K.glow(lantern, 1.35), { cast: false });
      v.box(fg, lx - 0.26, lx + 0.26, 1.05, 1.18, z0 - 0.78, z0 - 0.28, roof);
      v.glowSprite(fg, lx, 0.82, z0 - 0.55, 1.5, 1.9, warm, 0.32);
    }
    // 屋檐下的红纸灯笼串（北立面）
    for (let lx = 5.9; lx < 13.1; lx += 1.15) {
      v.cyl(fg, lx, 2.74, 2.86, z0 - 0.24, 0.008, 0.008, trim, { seg: 5, cast: false });
      const b = v.ico(fg, lx, 2.58, z0 - 0.24, 0.13, K.glow(lantern, 1.5), { detail: 0, cast: false });
      b.scale.set(1, 1.2, 1);
    }
    // ---- 南立面（z = z1）：朝向绿地池塘，开口窗 ----
    for (const wx of [6.5, 9.4, 12.2]) {
      v.box(fg, wx - 0.7, wx + 0.7, 0.9, 2.5, z1, z1 + 0.06, wallD);
      v.plane(fg, 1.2, 1.5, K.glowMap(wx === 9.4 ? v.T.litWindow : v.T.litWindow2, 1.0), wx, 1.6, z1 + 0.072);
    }
    // ---- 东西侧小窗 ----
    for (const wz of [102.0, 104.6]) {
      v.box(fg, x1, x1 + 0.06, 0.95, 2.4, wz - 0.6, wz + 0.6, wallD);
      v.plane(fg, 1.0, 1.35, K.glowMap(v.T.litWindow, 0.98), x1 + 0.072, 1.6, wz, { ry: PI / 2 });
    }
    // ---- 屋顶大招牌（朝北，面指南岸主路）----
    v.box(fg, 6.6, 12.2, h + 0.5, h + 1.5, z0 - 0.1, z0 + 0.06, K.toon(0x3a1f22));
    v.plane(fg, 5.1, 0.86, K.glowMap(makeSign(768, 128, '#5a2420', '雨夜汤屋', '♨ 南岸温泉 · 泡走一身雨', '#fff0dc', '#ffb27a', '#8a3a34'), 1.36), 9.4, h + 1.0, z0 - 0.12);
    v.glowSprite(fg, 9.4, h + 1.0, z0 - 0.5, 7.4, 3.2, warm, 0.3);
    // 门口暖光池
    v.glowSprite(fg, 9.4, 1.9, z0 - 0.7, 6.0, 3.4, warm, 0.26);
    v.glowPool(fg, 9.4, 0.034, z0 - 1.1, 7.2, 4.0, 0xffa86a, 0.24);
  })();

  // ============================ 扩建五景：图书馆 / 花房 / 旧仓库 / 钟楼 / 水族馆 ============================
  (function expandedFacades() {
    const list = [
      { id: 'library', x0: 15, x1: 23, z0: 21, z1: 27, h: 3.8, at: 19, side: 'N', wall: 0xd9cdb4, wallD: 0xa89b7f, trim: 0x4a3f30, roof: 0x3a3228, glow: 0xffd98a, title: '雨夜图书馆', sub: '通宵阅览 · 借一本书', win: 0xffe9bf },
      { id: 'flower', x0: 24, x1: 32, z0: 60, z1: 66, h: 3.6, at: 28, side: 'N', wall: 0xcfe0d0, wallD: 0x93b197, trim: 0x35543c, roof: 0x2c4534, glow: 0xff9ec4, title: '雨夜花房', sub: '深夜花店 · 带花回家', win: 0xffd0e4 },
      { id: 'warehouse', x0: 49, x1: 57, z0: 58, z1: 64, h: 3.8, at: 53, side: 'S', wall: 0x8a8a92, wallD: 0x5c5c66, trim: 0x2f2f36, roof: 0x24242c, glow: 0xffc06a, title: '旧仓库', sub: '南站旧仓 · 谜题小屋', win: 0xffd9a0 },
      { id: 'tower', x0: 40, x1: 48, z0: 110, z1: 116, h: 4.2, at: 44, side: 'N', wall: 0xb9b2a2, wallD: 0x8a8272, trim: 0x3a3830, roof: 0x2a2820, glow: 0xffd98a, title: '雨夜钟楼', sub: '登顶俯瞰 · 全镇夜景', win: 0xffeec4 },
      { id: 'aquarium', x0: 30, x1: 39, z0: 108, z1: 114, h: 3.8, at: 34.5, side: 'N', wall: 0x9fc6dd, wallD: 0x5f92b0, trim: 0x1f3b52, roof: 0x18364f, glow: 0x6fe0ff, title: '南岸水族馆', sub: '深海水光 · 雨夜看海', win: 0xbff0ff },
      { id: 'arcade', x0: 2, x1: 9, z0: 20.5, z1: 26.5, h: 3.7, at: 5.5, side: 'N', wall: 0x4a3a72, wallD: 0x322852, trim: 0x1f1a38, roof: 0x18142c, glow: 0xff5fb0, title: '雨夜电玩城', sub: '通宵投币 · 街机与娃娃', win: 0x9fe8ff },
      { id: 'teahouse', x0: 15, x1: 21, z0: 106.5, z1: 111.5, h: 3.5, at: 18, side: 'N', wall: 0xd6cdb0, wallD: 0xa89b7f, trim: 0x4a382a, roof: 0x342b24, glow: 0xffcf8a, title: '南岸茶屋', sub: '雨夜热茶 · 避雨小屋', win: 0xffe3b4 },
      { id: 'garage', x0: 35, x1: 41, z0: 48, z1: 52.5, h: 3.4, at: 38, side: 'N', wall: 0x77808c, wallD: 0x565f6b, trim: 0x2a303a, roof: 0x222834, glow: 0xffb35f, title: '街角修车铺', sub: '雨夜补胎 · 老 Mechanic', win: 0xffd7a0 },
    ];
    for (const c of list) {
      const fg = v.group(g); v.facades[c.id] = fg;
      const R = INTERIOR_BY_ID[c.id], RH = R.roomH;
      const wall = K.toon(c.wall), wallD = K.toon(c.wallD), trim = K.toon(c.trim), roof = K.toon(c.roof);
      // 上半楼体（净高以上），进屋时随立面剖开
      v.box(fg, c.x0, c.x1, RH, c.h, c.z0, c.z1, wall);
      v.box(fg, c.x0 - 0.16, c.x1 + 0.16, c.h - 0.12, c.h, c.z0 - 0.16, c.z1 + 0.16, roof);
      v.box(fg, c.x0 - 0.28, c.x1 + 0.28, c.h, c.h + 0.3, c.z0 - 0.28, c.z1 + 0.28, trim);
      const front = c.side === 'S' ? c.z1 : c.z0;
      const out = c.side === 'S' ? 1 : -1;
      const gl = c.at - 1.0, gr = c.at + 1.0;
      // 门两侧发光窗
      for (const [wx0, wx1] of [[c.x0 + 0.4, gl - 0.15], [gr + 0.15, c.x1 - 0.4]]) {
        if (wx1 - wx0 < 0.4) continue;
        v.box(fg, wx0, wx1, 0.85, 2.4, front - (out < 0 ? 0.06 : 0), front + (out > 0 ? 0.06 : 0), wallD);
        v.plane(fg, wx1 - wx0 - 0.16, 1.4, K.glowMap(v.T.litWindow2, 1.0), (wx0 + wx1) / 2, 1.6, front + out * 0.072);
      }
      // 门楣灯带
      v.box(fg, gl, gr, 2.4, 2.62, front + (out < 0 ? -0.12 : 0), front + (out > 0 ? 0.12 : 0), trim);
      v.box(fg, gl + 0.1, gr - 0.1, 2.44, 2.58, front + out * 0.14, front + out * 0.12, K.glow(c.glow, 1.2), { cast: false });
      // 门口两盏壁灯
      for (const lx of [gl - 0.32, gr + 0.32]) {
        v.box(fg, lx - 0.13, lx + 0.13, 1.5, 1.9, front + out * 0.16, front + out * 0.1, K.glow(c.glow, 1.35), { cast: false });
        v.glowSprite(fg, lx, 1.7, front + out * 0.3, 1.2, 1.6, c.glow, 0.3);
      }
      // 屋顶大招牌
      const midY = c.h + 0.62;
      v.plane(fg, Math.min(c.x1 - c.x0 - 0.8, 4.6), 0.8, K.glowMap(makeSign(768, 128, '#' + c.trim.toString(16).padStart(6, '0'), c.title, c.sub, '#fff6e8', '#' + c.glow.toString(16).padStart(6, '0'), '#' + c.wallD.toString(16).padStart(6, '0')), 1.34), (c.x0 + c.x1) / 2, midY, front + out * 0.16);
      v.glowSprite(fg, c.at, 1.9, front + out * 0.7, (c.x1 - c.x0) * 0.9, 3.2, c.glow, 0.24);
      v.glowPool(fg, c.at, 0.034, front + out * 1.0, (c.x1 - c.x0) * 0.9, 4.0, c.glow, 0.2);
    }
  })();

  // ============================ 南岸新区：河堤夜市 · 雨夜食集 · 许愿树 · 南岸绿地 ============================
  (function southBank() {
    const T = (canvas, rx, rz) => tiledMat(v, canvas, rx, rz);
    const curbs = K.toon(0x46547a), curbsD = K.toon(0x33405c);
    const iron2 = K.toon(0x2f3a56);

    // ------------------------------ 地面铺装 ------------------------------
    // 河堤木栈道（道口 → 南岸牌坊 → 南端）：x 66.42..70.32，z 82.45..122.35
    v.plane(g, 3.9, 39.9, T(makePlanks(), 2.1, 21.5), 68.37, 0.024, 102.4, { rx: -PI / 2, cast: false });
    // 夜市与南广场铺地（x 44..66.36，z 84.95..122.3）
    v.plane(g, 22.36, 37.35, T(makePlazaTile(), 9, 15), 55.18, 0.008, 103.625, { rx: -PI / 2, cast: false });
    // 食集街主街暖色地毯（z 92.2..100.5，低透明度）
    v.plane(g, 19.6, 8.2, K.glow(0xffb066, 0.2, { transparent: true, opacity: 0.16, depthWrite: false }), 56.3, 0.011, 96.35, { rx: -PI / 2, cast: false });
    // 南岸绿地草地（x 1.3..44.0，z 83.3..122.2）
    v.plane(g, 42.7, 38.9, T(makeGrass(), 12, 11), 22.65, 0.006, 102.75, { rx: -PI / 2, cast: false });
    // 草地与夜市之间的石沿
    v.box(g, 43.94, 44.06, 0, 0.08, 84.95, 122.3, curbs, { cast: false });
    v.box(g, 1.3, 44.0, 0, 0.08, 122.14, 122.26, curbs, { cast: false });

    // 绿地碎石小径（自制贴图）
    const gravel = canvasOf(256, 128, (c, w, h) => {
      c.fillStyle = '#6f6653'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 340; i++) {
        c.fillStyle = i % 2 ? 'rgba(242,228,192,.15)' : 'rgba(30,24,18,.2)';
        c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.4, 0, TAU); c.fill();
      }
    });
    // 横向主路（z 95.6..97.8）+ 纵向路（x 31.2..33.6）+ 池塘南横路（z 112.4..114.6）+ 池塘东连路
    v.plane(g, 40.6, 2.2, T(gravel, 13, 1), 23.5, 0.0075, 96.7, { rx: -PI / 2, cast: false });
    v.plane(g, 2.4, 26.2, T(gravel, 1, 8), 32.4, 0.0075, 108.7, { rx: -PI / 2, cast: false });
    v.plane(g, 27.4, 2.2, T(gravel, 9, 1), 19.9, 0.0075, 113.5, { rx: -PI / 2, cast: false });
    v.plane(g, 2.0, 16.8, T(gravel, 1, 5), 16.2, 0.0075, 106.2, { rx: -PI / 2, cast: false });
    v.plane(g, 7.6, 5.8, T(gravel, 3, 2), 11.2, 0.008, 110.0, { rx: -PI / 2, cast: false });
    // 小径边石
    for (const [x0, x1, z0, z1] of [[3.2, 44.0, 95.52, 95.62], [3.2, 44.0, 97.78, 97.88], [31.12, 31.22, 97.8, 121.8], [33.58, 33.68, 97.8, 121.8]]) {
      v.box(g, x0, x1, 0, 0.05, z0, z1, curbsD, { cast: false });
    }

    // ------------------------------ 南岸水塔底座石台 ------------------------------
    v.box(g, 12.25, 15.35, 0, 0.1, 83.55, 85.85, K.toon(0x46547a), { cast: false });
    v.box(g, 12.65, 14.95, 0.1, 0.16, 83.9, 85.7, K.toon(0x5a6a8e), { cast: false });

    // ------------------------------ 河堤步道 / 夜市隔栏（x≈66.4） ------------------------------
    const fenceM = K.toon(0x3a3348), fenceW = K.toon(0x8a5a3e);
    const nmFence = (fz0, fz1) => {
      v.box(g, 66.34, 66.46, 0, 0.44, fz0, fz1, K.toon(0x4a5678));
      v.box(g, 66.32, 66.48, 0.44, 0.52, fz0, fz1, K.toon(0x6a7a9e), { cast: false });
      v.box(g, 66.36, 66.44, 1.02, 1.12, fz0, fz1, fenceW);
      v.box(g, 66.36, 66.44, 0.76, 0.84, fz0, fz1, fenceM);
      for (let pz = fz0 + 0.6; pz < fz1 - 0.1; pz += 2.2) {
        v.box(g, 66.35, 66.45, 0.52, 1.18, pz - 0.06, pz + 0.06, fenceW);
        v.ico(g, 66.4, 1.2, pz, 0.07, K.glow(0xffd08a, 1.4), { detail: 0, cast: false });
      }
    };
    nmFence(85.04, 94.45);
    nmFence(96.75, 122.3);

    // ------------------------------ 河堤夜市牌坊（z≈84.93，x 66.42..70.08） ------------------------------
    const gateRed = K.toon(0xb23a44), gateRedD = K.toon(0x7a2530), gateRoof = K.toon(0x2b2f4a), gold = K.toon(0xd9a85a);
    for (const px of [66.53, 70.19]) {
      v.box(g, px - 0.18, px + 0.18, 0, 0.46, 84.75, 85.11, stone);
      v.box(g, px - 0.14, px + 0.14, 0.46, 3.06, 84.79, 85.07, gateRed);
      v.box(g, px - 0.17, px + 0.17, 2.84, 3.02, 84.77, 85.09, gold, { cast: false });
      // 柱脚小石狮蹲座
      v.box(g, px - 0.2, px + 0.2, 0.46, 0.62, 84.73, 85.13, K.toon(0x8f9ab8), { cast: false });
    }
    v.box(g, 66.32, 70.4, 3.0, 3.26, 84.78, 85.08, gateRed);
    v.box(g, 66.32, 70.4, 3.26, 3.4, 84.84, 85.02, gateRedD);
    v.box(g, 66.18, 70.54, 3.4, 3.56, 84.66, 85.2, gateRoof);
    v.box(g, 66.32, 70.4, 3.56, 3.66, 84.74, 85.12, gold);
    v.box(g, 67.35, 69.37, 3.62, 4.14, 84.78, 84.88, K.toon(0x1c1430));
    const gateSign = K.glowMap(makeSign(640, 148, '#1c1430', '河堤夜市', 'EMBANKMENT NIGHT MARKET', '#ffe9c2', '#ffb057', '#ff8a4a'), 1.35);
    v.plane(g, 1.9, 0.46, gateSign, 68.36, 3.88, 84.775, { ry: PI });
    v.plane(g, 1.9, 0.46, gateSign, 68.36, 3.88, 84.885);
    // 横梁下的红灯笼
    for (const lx of [67.1, 68.0, 68.9, 69.8]) {
      v.cyl(g, lx, 2.72, 2.8, 84.93, 0.01, 0.01, K.toon(0x2a2438), { seg: 6, cast: false });
      v.ico(g, lx, 2.62, 84.93, 0.13, K.glow(0xff6a5a, 1.5), { detail: 1, cast: false });
      v.glowSprite(g, lx, 2.62, 84.93, 1.2, 1.2, 0xff7a55, 0.36);
    }
    v.glowSprite(g, 68.36, 3.4, 84.4, 6.4, 3.0, 0xffb66a, 0.32);
    v.glowPool(g, 68.36, 0.036, 85.7, 6.6, 3.8, 0xffb066, 0.24);
    v.glowPool(g, 68.36, 0.036, 83.9, 6.0, 3.0, 0xffb066, 0.18);

    // ------------------------------ 雨夜食集门（x≈66.44，z 94.45..96.55） ------------------------------
    for (const pz of [94.55, 96.65]) {
      v.box(g, 66.32, 66.56, 0, 0.36, pz - 0.12, pz + 0.12, stone);
      v.box(g, 66.35, 66.53, 0.36, 2.92, pz - 0.09, pz + 0.09, gateRed);
      v.box(g, 66.33, 66.55, 2.72, 2.88, pz - 0.11, pz + 0.11, gold, { cast: false });
    }
    v.box(g, 66.28, 66.6, 2.88, 3.08, 94.32, 96.88, gateRed);
    v.box(g, 66.22, 66.66, 3.08, 3.2, 94.28, 96.92, gateRoof);
    v.box(g, 66.34, 66.54, 3.2, 3.28, 94.38, 96.82, gold);
    const foodSign = K.glowMap(makeSign(512, 148, '#241626', '雨夜食集', 'FOOD STREET · 河堤夜市', '#ffe9c2', '#ffb057', '#ff8a4a'), 1.35);
    v.box(g, 66.28, 66.36, 2.28, 2.8, 95.0, 96.2, K.toon(0x1c1430));
    v.plane(g, 1.16, 0.44, foodSign, 66.272, 2.54, 95.6, { ry: -PI / 2 });
    v.plane(g, 1.16, 0.44, foodSign, 66.368, 2.54, 95.6, { ry: PI / 2 });
    for (const lz of [94.8, 95.6, 96.4]) {
      v.cyl(g, 66.44, 2.6, 2.68, lz, 0.01, 0.01, K.toon(0x2a2438), { seg: 6, cast: false });
      v.ico(g, 66.44, 2.5, lz, 0.12, K.glow(0xff7a5a, 1.5), { detail: 1, cast: false });
      v.glowSprite(g, 66.44, 2.5, lz, 1.1, 1.1, 0xff7a55, 0.34);
    }
    v.glowPool(g, 66.44, 0.036, 95.6, 4.2, 4.2, 0xffb066, 0.22);

    // ------------------------------ 高脚桌 ×3（北广场 z 87.35..88.25） ------------------------------
    for (const cx of [51.6, 56.2, 60.8]) {
      const cz = 87.8;
      v.cyl(g, cx, 0, 0.06, cz, 0.3, 0.34, iron2, { seg: 12 });
      v.cyl(g, cx, 0.06, 1.02, cz, 0.06, 0.08, K.toon(0x3c4a6a), { seg: 10 });
      v.cyl(g, cx, 1.02, 1.1, cz, 0.44, 0.44, K.toon(0xc08a56), { seg: 14 });
      v.cyl(g, cx, 1.1, 1.14, cz, 0.4, 0.42, K.toon(0xe6d2b0), { seg: 14, cast: false });
      // 桌上小灯笼
      v.cyl(g, cx, 1.14, 1.2, cz, 0.04, 0.05, K.toon(0x2a2438), { seg: 8, cast: false });
      v.ico(g, cx, 1.32, cz, 0.12, K.glow(0xffc87a, 1.7), { detail: 1, cast: false });
      v.glowSprite(g, cx, 1.34, cz, 1.6, 1.4, 0xffc87a, 0.34);
      // 三只圆凳
      for (const a of [0.6, 2.7, 4.7]) {
        const sx = cx + Math.cos(a) * 0.66, sz = cz + Math.sin(a) * 0.66;
        v.cyl(g, sx, 0, 0.5, sz, 0.17, 0.19, K.toon(0x4a3a56), { seg: 10 });
        v.cyl(g, sx, 0.5, 0.56, sz, 0.19, 0.19, K.toon(0xf0d8b8), { seg: 10, cast: false });
      }
      v.glowPool(g, cx, 0.036, cz, 3.2, 3.0, 0xffb066, 0.2);
    }

    // ------------------------------ 两排夜市摊位 ------------------------------
    const stalls = [
      // 北排（z0=90.8，朝南）
      { cx: 49.6, z0: 90.8, face: 'S', key: 'takoyaki', name: '章鱼小丸子', sub: 'TAKOYAKI · 现烤', body: 0x36586e, a: '#2b6f8f', b: '#f6ead2', acc: '#ffb057' },
      { cx: 53.4, z0: 90.8, face: 'S', key: 'squid', name: '铁板鱿鱼', sub: 'GRILLED SQUID', body: 0x7a3a34, a: '#a83a2e', b: '#ffe7c2', acc: '#ff8a4a' },
      { cx: 57.2, z0: 90.8, face: 'S', key: 'lengmian', name: '烤冷面', sub: 'LENG MIAN', body: 0x8a6a2e, a: '#d8a23a', b: '#fff1d0', acc: '#ffcf5a' },
      { cx: 61.0, z0: 90.8, face: 'S', key: 'tofu', name: '炸豆腐', sub: 'FRIED TOFU', body: 0x5b4a6e, a: '#7a5aa8', b: '#ffe9d0', acc: '#ffd27a' },
      { cx: 64.5, z0: 90.8, face: 'S', key: 'tongsui', name: '桂花糖水', sub: 'OSMANTHUS SWEET', body: 0x8a4a66, a: '#d46a92', b: '#fff0f4', acc: '#ff9bc8' },
      // 南排（z0=100.6，朝北）
      { cx: 49.6, z0: 100.6, face: 'N', key: 'chaofen', name: '豉油皇炒粉', sub: 'STIR-FRIED RICE ROLL', body: 0x5c4632, a: '#8a6a3a', b: '#f6ead2', acc: '#ffb057' },
      { cx: 53.4, z0: 100.6, face: 'N', key: 'juice', name: '鲜榨橙汁', sub: 'FRESH ORANGE', body: 0xb06a22, a: '#e08a2a', b: '#fff2d8', acc: '#ffd15a' },
      { cx: 57.2, z0: 100.6, face: 'N', key: 'sweetpotato', name: '烤红薯', sub: 'ROASTED YAM', body: 0x6a4632, a: '#a85a32', b: '#ffe8c4', acc: '#ffb057' },
      { cx: 61.0, z0: 100.6, face: 'N', key: 'oden', name: '关东煮', sub: 'ODEN · 热汤', body: 0x565a78, a: '#3a6a8a', b: '#f0ead8', acc: '#ffc87a' },
      { cx: 64.5, z0: 100.6, face: 'N', key: 'corn', name: '炭烤玉米', sub: 'CHARCOAL CORN', body: 0x8a7a2a, a: '#d8b23a', b: '#fff6d0', acc: '#ffd15a' },
    ];
    const mkStall = (o) => {
      const cx = o.cx, x0 = cx - 0.95, x1 = cx + 0.95, zA = o.z0, zB = o.z0 + 1.3;
      const dir = o.face === 'S' ? 1 : -1;
      const fz = o.face === 'S' ? zB : zA;
      const bz = o.face === 'S' ? zA : zB;
      const body = K.toon(o.body);
      // 柜体 + 台面 + 背板 + 立柱
      v.box(g, x0, x1, 0, 0.96, zA, zB, body);
      v.box(g, x0 - 0.04, x1 + 0.04, 0.96, 1.04, zA - 0.04, zB + 0.04, K.toon(0xf0e2c8));
      v.box(g, x0, x1, 1.04, 2.16, dir > 0 ? zA : zB - 0.08, dir > 0 ? zA + 0.08 : zB, K.toon(0x262033));
      for (const px of [x0 + 0.06, x1 - 0.06]) {
        v.box(g, px - 0.045, px + 0.045, 1.04, 2.28, bz - dir * 0.05 - 0.04, bz - dir * 0.05 + 0.04, K.toon(0x3a3550));
      }
      for (const px of [x0 + 0.06, x1 - 0.06]) v.box(g, px - 0.045, px + 0.045, 0.04, 0.96, fz - dir * 0.09 - 0.04, fz - dir * 0.09 + 0.04, body);
      // 条纹斜顶棚（顶面用条纹）
      const cz0 = Math.min(bz, fz + dir * 0.34), cz1 = Math.max(bz, fz + dir * 0.34);
      v.boxM(g, x0 - 0.08, x1 + 0.08, 2.24, 2.36, cz0, cz1, [
        K.toon(o.a), K.toon(o.a), K.toonMap(makeStripe2(o.a, o.b)), K.toon(o.a), K.toon(o.a), K.toon(o.a),
      ]);
      v.box(g, x0 - 0.08, x1 + 0.08, 2.18, 2.24, fz + dir * 0.26 - 0.04, fz + dir * 0.26 + 0.04, K.toon(o.b), { cast: false });
      // 檐下灯泡 ×4
      for (let i = 0; i < 4; i++) {
        const bx = x0 + 0.26 + i * 0.48;
        v.ico(g, bx, 2.14, fz + dir * 0.22, 0.05, K.glow(0xffe2a6, 2.1), { detail: 0, cast: false });
      }
      // 摊位招牌（前檐上方）
      const sz = fz + dir * 0.28;
      v.box(g, cx - 1.04, cx + 1.04, 2.44, 3.06, sz - 0.07, sz + 0.07, K.toon(0x231828));
      v.plane(g, 1.94, 0.54, K.glowMap(makeSign(480, 150, '#231828', o.name, o.sub, '#ffe9c4', o.acc, o.acc), 1.22), cx, 2.75, sz + dir * 0.075, { ry: dir > 0 ? 0 : PI });
      // 前脸小标签
      v.plane(g, 1.46, 0.22, K.glowMap(makeSign(384, 64, '#22182c', o.name, '', '#ffe9c0', o.acc, o.acc), 1.1), cx, 0.62, fz + dir * 0.012, { ry: dir > 0 ? 0 : PI, cast: false });
      // 柜台上的锅具 / 商品
      const pz = (fz + dir * 0.08) - dir * 0.18; // 台面内侧一点
      switch (o.key) {
        case 'takoyaki': {
          v.cyl(g, cx, 1.04, 1.12, pz, 0.38, 0.42, K.toon(0x262630), { seg: 14, cast: false });
          for (let i = 0; i < 6; i++) {
            const a = i * 1.05;
            v.ico(g, cx + Math.cos(a) * (0.15 + (i % 2) * 0.1), 1.18, pz + Math.sin(a) * (0.15 + (i % 2) * 0.1), 0.075, K.toon(0xd9a05a), { detail: 1, cast: false });
          }
          v.box(g, x1 - 0.42, x1 - 0.18, 1.04, 1.16, pz - 0.18, pz + 0.18, K.toon(0xe8c890), { cast: false });
          break;
        }
        case 'squid': {
          v.box(g, cx - 0.56, cx + 0.56, 1.04, 1.1, pz - 0.24, pz + 0.24, K.toon(0x22222e), { cast: false });
          for (let i = 0; i < 4; i++) v.rod(g, cx - 0.42 + i * 0.28, 1.14, pz - 0.18, cx - 0.42 + i * 0.28, 1.14, pz + 0.2, 0.035, K.toon(0xb0603a), { seg: 6, cast: false });
          v.plane(g, 0.8, 0.26, K.glow(0xff6a3a, 0.7), cx, 1.11, pz, { rx: -PI / 2, cast: false });
          break;
        }
        case 'lengmian': {
          v.box(g, cx - 0.5, cx + 0.5, 1.04, 1.09, pz - 0.22, pz + 0.22, K.toon(0x2a2830), { cast: false });
          for (const dx of [-0.24, 0.2]) v.box(g, cx + dx - 0.16, cx + dx + 0.16, 1.09, 1.16, pz - 0.14, pz + 0.14, K.toon(0xe6c98a), { cast: false });
          break;
        }
        case 'tofu': {
          v.cyl(g, cx, 1.04, 1.24, pz, 0.34, 0.36, K.toon(0x30303c), { seg: 14 });
          v.plane(g, 0.52, 0.52, K.glow(0xffb04a, 0.7), cx, 1.245, pz, { rx: -PI / 2, cast: false });
          for (let i = 0; i < 5; i++) v.box(g, cx - 0.3 + i * 0.13, cx - 0.2 + i * 0.13, 1.2, 1.3, pz - 0.06, pz + 0.08, K.toon(0xe8b860), { cast: false });
          break;
        }
        case 'tongsui': {
          v.cyl(g, cx - 0.18, 1.04, 1.3, pz, 0.3, 0.32, K.toon(0xb8c2d8), { seg: 14 });
          v.plane(g, 0.46, 0.46, K.glow(0xffd27a, 0.7), cx - 0.18, 1.305, pz, { rx: -PI / 2, cast: false });
          for (let i = 0; i < 3; i++) v.cyl(g, cx + 0.34 + (i % 2) * 0.02, 1.04 + i * 0.06, 1.1 + i * 0.06, pz - 0.1 + i * 0.1, 0.13, 0.1, K.toon(0xf6ead2), { seg: 12, cast: false });
          break;
        }
        case 'chaofen': {
          v.cyl(g, cx, 1.04, 1.16, pz, 0.42, 0.36, K.toon(0x262630), { seg: 14 });
          v.ico(g, cx, 1.2, pz, 0.26, K.toon(0xa8783e), { detail: 1, cast: false }).scale.set(1.1, 0.55, 1.1);
          v.box(g, cx + 0.34, cx + 0.62, 1.04, 1.12, pz - 0.18, pz + 0.18, K.toon(0xf0e2c8), { cast: false });
          break;
        }
        case 'juice': {
          v.box(g, cx - 0.44, cx - 0.1, 1.04, 1.52, pz - 0.18, pz + 0.18, K.toon(0x8a96a8));
          v.plane(g, 0.26, 0.26, K.glow(0xffb04a, 0.8), cx - 0.27, 1.3, pz - 0.19, { ry: PI });
          for (let i = 0; i < 4; i++) v.ico(g, cx + 0.12 + (i % 2) * 0.2, 1.14 + Math.floor(i / 2) * 0.14, pz - 0.12 + (i % 2) * 0.16, 0.1, K.toon(0xff9a3a), { detail: 1, cast: false });
          for (let i = 0; i < 3; i++) v.cyl(g, cx + 0.42 + (i % 2) * 0.12, 1.04 + i * 0.04, 1.2 + i * 0.04, pz - 0.12 + i * 0.1, 0.07, 0.05, K.toon(0xf6ead2), { seg: 10, cast: false });
          break;
        }
        case 'sweetpotato': {
          v.cyl(g, cx, 1.04, 1.46, pz, 0.32, 0.34, K.toon(0x3a3038), { seg: 14 });
          v.plane(g, 0.34, 0.34, K.glow(0xff7a3a, 0.95), cx, 1.24, pz - 0.33, { ry: PI });
          v.glowSprite(g, cx, 1.26, pz - 0.46, 1.0, 1.0, 0xff8a4a, 0.34);
          for (let i = 0; i < 3; i++) v.ico(g, cx - 0.16 + i * 0.16, 1.5, pz - 0.04 + (i % 2) * 0.08, 0.08, K.toon(0x8a4a5a), { detail: 1, cast: false });
          break;
        }
        case 'oden': {
          v.box(g, cx - 0.56, cx + 0.56, 1.04, 1.2, pz - 0.26, pz + 0.26, K.toon(0x3a4058));
          v.plane(g, 1.0, 0.44, K.glow(0xd9b070, 0.75), cx, 1.205, pz, { rx: -PI / 2, cast: false });
          for (let i = 0; i < 5; i++) {
            const sx = cx - 0.4 + i * 0.2;
            v.rod(g, sx, 1.2, pz, sx, 1.46, pz + 0.04, 0.014, K.toon(0xd9c09a), { seg: 5, cast: false });
            v.ico(g, sx, 1.26 + (i % 2) * 0.07, pz, 0.055, K.toon(i % 2 ? 0xe8c890 : 0xc87a4a), { detail: 0, cast: false });
          }
          break;
        }
        case 'corn': {
          v.box(g, cx - 0.54, cx + 0.54, 1.04, 1.1, pz - 0.22, pz + 0.22, K.toon(0x262630), { cast: false });
          v.plane(g, 0.9, 0.36, K.glow(0xff7a3a, 0.7), cx, 1.11, pz, { rx: -PI / 2, cast: false });
          for (let i = 0; i < 3; i++) v.rod(g, cx - 0.35 + i * 0.24, 1.14, pz - 0.2, cx - 0.32 + i * 0.24, 1.17, pz + 0.2, 0.045, K.toon(0xf0c84a), { seg: 8, cast: false });
          break;
        }
        default: break;
      }
      // 蒸汽
      for (let i = 0; i < 3; i++) v.glowSprite(g, cx - 0.26 + i * 0.26, 1.34 + i * 0.24, fz - dir * 0.16, 1.0, 1.3, 0xfff0dc, 0.1 - i * 0.02, 2);
      // 暖光
      v.glowSprite(g, cx, 2.2, fz + dir * 0.5, 3.4, 2.2, 0xffc87a, 0.28);
      v.glowPool(g, cx, 0.036, fz + dir * 0.85, 3.8, 2.4, 0xffb066, 0.2);
    };
    stalls.forEach(mkStall);

    // 街上空的灯笼串（横跨食集街）
    const lanternCols = [0xff6a5a, 0xffb35c, 0xff9bc8, 0xffd27a];
    for (const [si, sx] of [51.5, 55.3, 59.1, 62.75].entries()) {
      const zA = 92.55, zB = 100.2, y = 3.32;
      for (let k = 0; k < 4; k++) {
        const t0 = k / 4, t1 = (k + 1) / 4;
        const sag = (t) => y - Math.sin(t * PI) * 0.22;
        v.rod(g, sx, sag(t0), zA + (zB - zA) * t0, sx, sag(t1), zA + (zB - zA) * t1, 0.018, K.toon(0x2a2438), { seg: 5, cast: false });
      }
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4, lz = zA + (zB - zA) * t, ly = y - Math.sin(t * PI) * 0.22 - 0.2;
        const col = lanternCols[(si + k) % lanternCols.length];
        v.cyl(g, sx, ly + 0.1, ly + 0.22, lz, 0.01, 0.01, K.toon(0x2a2438), { seg: 5, cast: false });
        v.ico(g, sx, ly, lz, 0.13, K.glow(col, 1.5), { detail: 1, cast: false });
        v.glowSprite(g, sx, ly, lz, 1.4, 1.4, col, 0.32);
      }
    }

    // ------------------------------ 街头艺人小舞台（52.8..56.4, 105.4..106.8） ------------------------------
    v.box(g, 52.8, 56.4, 0, 0.24, 105.4, 106.8, K.toon(0x6a4a3a));
    v.box(g, 52.86, 56.34, 0.24, 0.28, 105.46, 106.74, K.toon(0x8a6248), { cast: false });
    // 背板 + 招牌
    v.box(g, 52.9, 56.3, 0.28, 2.5, 105.42, 105.54, K.toon(0x221a34));
    v.plane(g, 2.7, 0.62, K.glowMap(makeSign(640, 128, '#241a3a', '河堤 LIVE', '街头艺人 · 雨夜民谣', '#ffe9c2', '#ffb057', '#ff7ad9'), 1.26), 54.6, 1.96, 105.55);
    v.glowSprite(g, 54.6, 2.4, 105.9, 4.4, 2.4, 0xffb066, 0.26);
    // 音箱 ×2 + 立麦 + 高脚凳
    for (const px of [53.25, 55.95]) {
      v.box(g, px - 0.24, px + 0.24, 0.28, 1.14, 106.0, 106.36, K.toon(0x1a1730));
      for (const ry of [0.56, 0.94]) v.plane(g, 0.24, 0.24, K.glow(0xffb07a, 0.5), px, ry, 106.37, { cast: false });
    }
    v.cyl(g, 54.6, 0.28, 0.34, 106.05, 0.22, 0.26, K.toon(0x232238), { seg: 12 });
    v.rod(g, 54.6, 0.34, 106.05, 54.6, 1.72, 106.05, 0.026, K.toon(0xb9c2e6), { seg: 6 });
    v.ico(g, 54.6, 1.78, 106.05, 0.085, K.toon(0xe6ecff), { detail: 1, cast: false });
    v.glowSprite(g, 54.6, 1.8, 106.05, 0.9, 0.9, 0xffd9a0, 0.3);
    // 吉他立架
    v.box(g, 53.55, 53.95, 0.28, 0.92, 106.1, 106.24, K.toon(0xb0763e));
    v.rod(g, 53.75, 0.92, 106.17, 53.75, 1.34, 106.17, 0.035, K.toon(0x5a3a2a), { seg: 6, cast: false });
    // 舞台前沿灯带 + 观众地垫
    v.box(g, 52.86, 56.34, 0.14, 0.2, 106.78, 106.84, K.glow(0xffc87a, 1.05), { cast: false });
    v.plane(g, 3.2, 1.9, K.glow(0x6a4a9a, 0.3, { transparent: true, opacity: 0.4, depthWrite: false }), 54.6, 0.03, 107.75, { rx: -PI / 2, cast: false });
    v.glowPool(g, 54.6, 0.036, 107.6, 5.4, 4.0, 0xffb066, 0.22);
  })();


  // ============================ 南岸新区：长椅 / 绿地池塘 / 许愿树 / 河灯摊 / 望远镜 / 南端围栏 ============================
  (function southBankPark() {
    const T = (canvas, rx, rz) => tiledMat(v, canvas, rx, rz);
    const curbs = K.toon(0x46547a), curbsD = K.toon(0x33405c), iron2 = K.toon(0x2f3a56);

    // ------------------------------ 长椅（夜市广场 / 许愿树 / 河堤 / 绿地） ------------------------------
    for (const [cx, cz] of [
      [49.3, 105.0], [62.7, 105.0], [50.2, 113.8], [61.8, 113.8],
      [67.6, 97.8], [67.6, 113.8],
      [22.6, 94.0], [6.6, 100.2], [27.4, 100.2], [23.0, 113.4],
    ]) mkBench(cx, cz);

    // ------------------------------ 绿地乔木 ×8 + 夜市香樟 ×2 ------------------------------
    const parkTrees = [
      ['tree-nm-p1', 5.4, 90.2, 1.02], ['tree-nm-p2', 9.8, 87.6, 0.96], ['tree-nm-p3', 14.6, 90.4, 1.04],
      ['tree-nm-p4', 28.6, 88.0, 1.0], ['tree-nm-p5', 31.0, 94.5, 1.06], ['tree-nm-p6', 24.0, 110.6, 0.98],
      ['tree-nm-p7', 29.6, 116.2, 1.05], ['tree-nm-p8', 22.4, 118.4, 0.94],
    ];
    for (const [id, cx, cz, sc] of parkTrees) mkTree(id, cx, cz, 0.45, sc);
    for (const [id, cx, cz, sc] of [['tree-nm-plaza-1', 58.2, 108.8, 1.04], ['tree-nm-plaza-2', 63.8, 108.8, 1.0]]) {
      mkTree(id, cx, cz, 0.45, sc);
      // 香樟上挂一圈小暖灯
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + 0.4, lx = cx + Math.cos(a) * 0.72 * sc, lz = cz + Math.sin(a) * 0.72 * sc, ly = 2.6 + (i % 2) * 0.34;
        v.ico(g, lx, ly, lz, 0.075, K.glow(i % 2 ? 0xffc87a : 0xff8a6a, 1.6), { detail: 0, cast: false });
        v.glowSprite(g, lx, ly, lz, 0.9, 0.9, 0xffbe7a, 0.28);
      }
      v.glowPool(g, cx, 0.036, cz + 0.4, 4.4, 3.4, 0xffb066, 0.18);
    }

    // ------------------------------ 路灯：河堤步道 ×6 + 绿地 ×4 ------------------------------
    for (const lz of [88.2, 94.2, 100.2, 106.2, 112.2, 118.2]) mkLamp(66.5, lz, 3.2);
    for (const [lx, lz] of [[3.4, 89.0], [15.4, 99.6], [32.2, 102.4], [12.0, 116.6]]) mkLamp(lx, lz, 3.05);

    // ------------------------------ 南岸小池塘（x 8.2..14.2, z 107.8..112.2） ------------------------------
    (function pond() {
      const px = 11.2, pz = 110.0;
      v.plane(g, 5.9, 4.3, K.toon(0x0e2238), px, 0.012, pz, { rx: -PI / 2, cast: false });
      v.plane(g, 5.7, 4.1, K.basic(0xffffff, { map: v.kit.tex(makePond()), transparent: true, opacity: 0.95, depthWrite: false }), px, 0.026, pz, { rx: -PI / 2, layer: 1, order: 2, cast: false });
      // 池边石沿
      const rim = K.toon(0x5b6a8f), rimD = K.toon(0x3f4c6e);
      v.box(g, 8.1, 14.3, 0, 0.16, 107.68, 107.88, rim);
      v.box(g, 8.1, 14.3, 0, 0.16, 112.12, 112.32, rim);
      v.box(g, 8.1, 8.3, 0, 0.16, 107.88, 112.12, rim);
      v.box(g, 14.1, 14.3, 0, 0.16, 107.88, 112.12, rim);
      for (const [rx2, rz2, rr] of [[8.15, 107.75, 0.2], [14.25, 107.75, 0.18], [8.15, 112.25, 0.18], [14.25, 112.25, 0.2], [9.2, 107.72, 0.15], [13.1, 112.28, 0.16]]) {
        v.ico(g, rx2, 0.13, rz2, rr, rimD, { detail: 1, cast: false });
      }
      // 睡莲叶与小白花
      for (const [lx, lz, lr] of [[9.6, 108.8, 0.3], [12.4, 109.3, 0.26], [10.4, 111.2, 0.32], [12.8, 111.4, 0.24], [9.4, 110.3, 0.22]]) {
        const pad = new THREE.Mesh(new THREE.CircleGeometry(lr, 12, 0.3, TAU - 0.6), K.toon(0x2f7a5e));
        pad.rotation.x = -PI / 2; pad.position.set(lx, 0.034, lz);
        v.finish(pad, g, { cast: false });
        if (lr > 0.28) v.ico(g, lx + 0.06, 0.09, lz + 0.04, 0.06, K.toon(0xffe0ee), { detail: 0, cast: false });
      }
      // 芦苇丛
      for (const [rx3, rz3] of [[8.55, 108.1], [8.6, 111.6], [13.85, 108.15], [13.8, 111.9], [10.6, 107.95]]) {
        for (let i = 0; i < 4; i++) {
          const a = -0.3 + i * 0.2;
          v.rod(g, rx3, 0.08, rz3, rx3 + Math.sin(a) * 0.3, 0.72 + (i % 2) * 0.16, rz3 + Math.cos(a) * 0.12, 0.018, K.toon(0x5a7a4a), { seg: 5, cast: false });
        }
      }
      // 小鸭子（大鸭 + 小鸭）
      const mkDuck = (dx, dz, s) => {
        const b = v.ico(g, dx, 0.16 + s * 0.1, dz, 0.2 * s, K.toon(0xf0d060), { detail: 1, cast: false });
        b.scale.set(1.3, 0.82, 0.98);
        v.ico(g, dx + 0.22 * s, 0.3 + s * 0.16, dz, 0.13 * s, K.toon(0xf0d060), { detail: 1, cast: false });
        v.ico(g, dx + 0.34 * s, 0.3 + s * 0.16, dz - 0.02 * s, 0.045 * s, K.toon(0xe8862a), { detail: 0, cast: false });
        v.ico(g, dx + 0.2 * s, 0.35 + s * 0.17, dz - 0.07 * s, 0.02 * s, K.toon(0x1b1b1b), { detail: 0, cast: false });
        v.glowSprite(g, dx, 0.34 + s * 0.1, dz, 0.8, 0.6, 0xffe9b0, 0.16);
      };
      mkDuck(10.2, 109.1, 1.0);
      mkDuck(10.95, 109.35, 0.58);
      mkDuck(12.55, 110.85, 0.9);
      v.glowSprite(g, px, 0.6, pz, 7.0, 4.0, 0x5a9de0, 0.16);
      v.glowPool(g, px, 0.036, pz, 7.6, 5.4, 0x5a9de0, 0.18);
    })();

    // ------------------------------ 河堤观景望远镜（66.75, 105.0） ------------------------------
    (function telescope() {
      const tx = 66.75, tz = 105.0;
      v.cyl(g, tx, 0, 0.14, tz, 0.2, 0.26, K.toon(0x35425e), { seg: 12 });
      v.cyl(g, tx, 0.14, 0.96, tz, 0.07, 0.1, K.toon(0x4a5a7e), { seg: 10 });
      v.cyl(g, tx, 0.96, 1.08, tz, 0.14, 0.1, K.toon(0x2c3a58), { seg: 12 });
      v.rod(g, tx, 1.06, tz, tx + 0.34, 1.2, tz + 0.14, 0.1, K.toon(0x5a6c94), { seg: 10 });
      v.rod(g, tx + 0.34, 1.2, tz + 0.14, tx + 0.42, 1.23, tz + 0.17, 0.125, K.toon(0xc9d6f0), { seg: 10 });
      v.plane(g, 0.22, 0.22, K.glow(0x9fd8ff, 1.0), tx + 0.43, 1.23, tz + 0.175, { ry: PI / 2 });
      v.glowSprite(g, tx + 0.5, 1.23, tz + 0.18, 1.2, 1.2, 0x9fd8ff, 0.3);
      v.box(g, tx - 0.16, tx + 0.16, 1.02, 1.3, tz - 0.28, tz - 0.22, K.toon(0x1c2a48));
      v.plane(g, 0.28, 0.2, K.glowMap(makeSign(192, 96, '#14223c', '观景', '1 元', '#eaf4ff', '#8fd0ff', '#4a7ab0'), 1.0), tx, 1.16, tz - 0.29, { ry: PI });
      v.glowPool(g, tx + 0.2, 0.036, tz, 2.8, 2.4, 0x5f9fff, 0.18);
    })();

    // ------------------------------ 夜市河灯摊（66.7..68.1, 119.2..120.4） ------------------------------
    (function lanternStall() {
      const x0 = 66.7, x1 = 68.1, z0 = 119.2, z1 = 120.4;
      const woodC = K.toon(0x8a5a3e), woodD = K.toon(0x5c3a2a), pinkC = 0xff8fb8, goldC = 0xffd27a, redC = 0xff6a6a;
      // 木推车
      v.box(g, x0 + 0.08, x1 - 0.08, 0.18, 0.9, z0 + 0.06, z1 - 0.06, woodC);
      v.box(g, x0 + 0.04, x1 - 0.04, 0.9, 0.98, z0 + 0.02, z1 - 0.02, K.toon(0xe6d2b0), { cast: false });
      for (const [wx, wz] of [[x0 + 0.2, z1 - 0.08], [x1 - 0.2, z1 - 0.08], [x0 + 0.2, z0 + 0.08], [x1 - 0.2, z0 + 0.08]]) {
        v.ico(g, wx, 0.2, wz + 0.02, 0.18, woodD, { detail: 1 });
        v.ico(g, wx, 0.2, wz + 0.04, 0.08, K.toon(0xc9a25c), { detail: 0, cast: false });
      }
      // 立柱 + 粉红条纹顶棚
      for (const [px, pz] of [[x0 + 0.08, z0 + 0.1], [x1 - 0.08, z0 + 0.1], [x0 + 0.08, z1 - 0.1], [x1 - 0.08, z1 - 0.1]]) {
        v.box(g, px - 0.04, px + 0.04, 0.98, 2.28, pz - 0.04, pz + 0.04, woodD);
      }
      v.boxM(g, x0 - 0.06, x1 + 0.14, 2.24, 2.36, z0 - 0.04, z1 + 0.06, [
        K.toon(0xb24a6a), K.toon(0xb24a6a), K.toonMap(makeStripe2('#c25a7a', '#fbe6d8')), K.toon(0xb24a6a), K.toon(0xb24a6a), K.toon(0xb24a6a),
      ]);
      v.box(g, x1 + 0.08, x1 + 0.16, 2.16, 2.24, z0, z1 + 0.02, K.toon(0xfbe6d8), { cast: false });
      // 顶棚招牌（朝东面向步道）
      v.box(g, x1 + 0.02, x1 + 0.1, 2.42, 2.94, z0 + 0.12, z1 - 0.12, K.toon(0x2a1626));
      const ls = K.glowMap(makeSign(480, 150, '#2a1626', '河灯 · 许愿', '莲花河灯 · 10 元一盏', '#ffe4f0', '#ff9bc8', '#ff7ab0'), 1.24);
      v.plane(g, 1.12, 0.44, ls, x1 + 0.11, 2.68, (z0 + z1) / 2, { ry: PI / 2 });
      // 架上挂满莲花灯
      const lantCols = [pinkC, goldC, redC, 0xffb3d0, 0xffe0a0];
      let li = 0;
      for (const lx of [x0 + 0.28, x0 + 0.62, x0 + 0.96, x1 - 0.22]) {
        for (const lz of [z0 + 0.32, z0 + 0.66, z1 - 0.3]) {
          if (li % 5 === 4) { li++; continue; }
          const col = lantCols[li % lantCols.length];
          const ly = 1.5 + (li % 3) * 0.2;
          v.cyl(g, lx, ly + 0.14, ly + 0.3, lz, 0.008, 0.008, K.toon(0x2a2438), { seg: 5, cast: false });
          const petal = v.ico(g, lx, ly, lz, 0.13, K.glow(col, 1.5), { detail: 1, cast: false });
          petal.scale.set(1.15, 0.8, 1.15);
          v.glowSprite(g, lx, ly, lz, 1.2, 1.2, col, 0.34);
          li++;
        }
      }
      // 柜台上摆几盏样品
      for (const [sx2, col] of [[x0 + 0.42, pinkC], [x0 + 0.86, goldC], [x1 - 0.44, redC]]) {
        v.cyl(g, sx2, 0.98, 1.02, z0 + 0.46, 0.16, 0.12, K.toon(0x2f6f5c), { seg: 10, cast: false });
        const p = v.ico(g, sx2, 1.1, z0 + 0.46, 0.14, K.glow(col, 1.45), { detail: 1, cast: false });
        p.scale.set(1.2, 0.75, 1.2);
        v.glowSprite(g, sx2, 1.12, z0 + 0.46, 1.1, 1.1, col, 0.32);
      }
      v.glowSprite(g, (x0 + x1) / 2 + 0.3, 1.75, (z0 + z1) / 2, 3.4, 2.6, 0xff9bb8, 0.3);
      v.glowPool(g, (x0 + x1) / 2 + 0.4, 0.036, (z0 + z1) / 2, 4.2, 3.4, 0xff8fb0, 0.24);
      // 摊前地面一盏点亮的河灯
      const demo = v.ico(g, x1 + 0.32, 0.1, z1 - 0.05, 0.16, K.glow(0xffb3d0, 1.4), { detail: 1, cast: false });
      demo.scale.set(1.3, 0.55, 1.3);
      v.glowSprite(g, x1 + 0.32, 0.18, z1 - 0.05, 1.4, 1.0, 0xffb3d0, 0.34);
    })();

    // ------------------------------ 夜市许愿树（55.45..56.55, 115.65..116.75） ------------------------------
    (function wishTree() {
      const cx = 56.0, cz = 116.2;
      const stoneM = K.toon(0x4d5f8a), stoneL = K.toon(0x62779f), bark = K.toon(0x6b5a58);
      v.box(g, cx - 0.55, cx + 0.55, 0, 0.38, cz - 0.55, cz + 0.55, stoneM);
      v.box(g, cx - 0.59, cx + 0.59, 0.38, 0.46, cz - 0.59, cz + 0.59, stoneL);
      v.box(g, cx - 0.45, cx + 0.45, 0.46, 0.47, cz - 0.45, cz + 0.45, K.toon(0x2c3858), { cast: false });
      // 树干与枝干
      v.cyl(g, cx, 0.46, 3.1, cz, 0.24, 0.34, bark, { seg: 12 });
      v.rod(g, cx, 2.5, cz, cx - 1.0, 3.7, cz + 0.5, 0.11, bark, { seg: 8 });
      v.rod(g, cx, 2.7, cz, cx + 1.1, 3.9, cz - 0.35, 0.1, bark, { seg: 8 });
      v.rod(g, cx, 3.0, cz, cx + 0.25, 4.3, cz + 1.0, 0.09, bark, { seg: 8 });
      // 树冠
      const canopy = v.group(g, cx, 0, cz);
      v.ico(canopy, 0, 4.4, 0, 1.35, K.toon(0x2f6f5a), { detail: 1 }).scale.set(1.08, 0.86, 1.08);
      v.ico(canopy, -0.95, 4.0, 0.45, 0.95, K.toon(0x3a8069), { detail: 1 });
      v.ico(canopy, 1.0, 4.05, -0.3, 0.95, K.toon(0x275e4e), { detail: 1 });
      v.ico(canopy, 0.25, 5.15, 0.15, 0.95, K.toon(0x4a8d75), { detail: 1 });
      v.ico(canopy, -0.4, 4.9, -0.75, 0.8, K.toon(0x356f5c), { detail: 1 });
      // 满树灯笼
      const lantCols = [0xff7a6a, 0xffa7c4, 0xffd27a, 0xffb35c, 0xffe2a6];
      for (let i = 0; i < 30; i++) {
        const a = i * 2.399, r = 0.78 + (i % 5) * 0.3;
        const lx = cx + Math.cos(a) * r, lz = cz + Math.sin(a) * r * 0.92;
        const ly = 3.35 + ((i * 7) % 11) * 0.21;
        const col = lantCols[i % lantCols.length];
        v.cyl(g, lx, ly + 0.14, ly + 0.3, lz, 0.008, 0.008, K.toon(0x2a2438), { seg: 5, cast: false });
        const b = v.ico(g, lx, ly, lz, 0.1 + (i % 3) * 0.012, K.glow(col, 1.55), { detail: 0, cast: false });
        b.scale.set(1.0, 1.25, 1.0);
        v.glowSprite(g, lx, ly, lz, 1.05, 1.05, col, 0.32);
      }
      // 红丝带
      for (let i = 0; i < 10; i++) {
        const a = i * 1.9 + 0.7, r = 0.72 + (i % 3) * 0.24;
        const lx = cx + Math.cos(a) * r, lz = cz + Math.sin(a) * r;
        v.box(g, lx - 0.025, lx + 0.025, 3.0 + (i % 4) * 0.18, 3.5 + (i % 4) * 0.18, lz - 0.012, lz + 0.012, K.toon(0xe85a6a), { cast: false });
      }
      // 树脚小灯串 + 暖光
      for (const [gx, gz] of [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]]) {
        v.ico(g, cx + gx, 0.52, cz + gz, 0.07, K.glow(0xffd27a, 1.7), { detail: 0, cast: false });
        v.glowSprite(g, cx + gx, 0.55, cz + gz, 0.8, 0.8, 0xffc87a, 0.3);
      }
      v.glowSprite(g, cx, 4.0, cz, 9.0, 6.0, 0xffc87a, 0.24);
      v.glowSprite(g, cx, 2.4, cz, 5.4, 3.2, 0xffb066, 0.16);
      v.glowPool(g, cx, 0.036, cz, 8.6, 8.0, 0xffb066, 0.24);
    })();

    // ------------------------------ 南端围栏（z 122.3..122.5，x 0.8..70.3） ------------------------------
    (function southFence() {
      const fM = K.toon(0x2f3a56), fL = K.toon(0x46547a);
      v.box(g, 0.8, 70.3, 0, 0.3, 122.28, 122.5, K.toon(0x424f72));
      v.box(g, 0.8, 70.3, 0.3, 0.38, 122.24, 122.54, fL, { cast: false });
      for (let px = 1.1; px < 70.2; px += 2.55) {
        v.box(g, px - 0.06, px + 0.06, 0.32, 1.36, 122.33, 122.45, fM);
        v.box(g, px - 0.09, px + 0.09, 1.36, 1.44, 122.3, 122.48, fL);
        v.ico(g, px, 1.48, 122.39, 0.075, fL, { detail: 0, cast: false });
      }
      v.box(g, 0.8, 70.3, 1.2, 1.3, 122.34, 122.44, fM);
      v.box(g, 0.8, 70.3, 0.76, 0.84, 122.34, 122.44, fM);
      // 围栏外的暗色树篱收边（底座边缘内）
      for (let hx = 1.6; hx < 70.0; hx += 2.35) {
        const sc = 0.85 + ((hx * 7) % 5) * 0.06;
        v.ico(g, hx, 0.34 + sc * 0.22, 122.76, 0.52 * sc, K.toon((Math.round(hx) % 3) ? 0x234a3e : 0x2c5a4a), { detail: 1 });
      }
    })();

    // 西侧边界树篱（x≈0.85，底座内）
    for (let hz = 86.0; hz < 122.2; hz += 3.1) {
      const sc = 0.84 + ((hz * 3) % 4) * 0.07;
      v.ico(g, 0.82, 0.3 + sc * 0.22, hz, 0.5 * sc, K.toon((Math.round(hz) % 2) ? 0x234a3e : 0x2c5a4a), { detail: 1 });
    }

    // ------------------------------ 水洼贴花 ------------------------------
    const puddleMat = K.glowMap(makePuddle(), 1.0, { transparent: true, depthWrite: false, opacity: 0.88 });
    let pi = 0;
    for (const [px, pz, pw, ph, pr] of [
      [55.4, 95.1, 2.6, 1.0, 0.12], [58.6, 98.3, 2.2, 0.9, -0.18], [52.0, 103.2, 2.4, 0.9, 0.2],
      [60.2, 111.4, 2.6, 1.0, 0.08], [46.6, 99.0, 2.0, 0.85, -0.1], [50.6, 87.4, 2.0, 0.8, 0.16],
      [68.3, 91.4, 1.8, 0.8, 0.15], [68.0, 110.6, 2.0, 0.9, -0.12], [68.2, 117.2, 1.9, 0.85, 0.16],
      [20.5, 98.0, 2.2, 0.9, 0.1], [10.2, 104.4, 2.0, 0.85, -0.14], [27.2, 108.6, 2.2, 0.9, 0.18],
      [15.0, 117.8, 2.0, 0.8, 0.05], [34.4, 97.0, 1.9, 0.8, -0.1],
    ]) {
      const m = v.plane(g, pw, ph, puddleMat, px, 0.032 + (pi % 5) * 0.0005, pz, { rx: -PI / 2, cast: false });
      m.rotation.z = pr;
      m.renderOrder = 1;
      pi++;
    }
  })();

  // ------------------------------ Y01 夜班慢车（三节绿皮车，位置由渲染器按 TRAIN_ROUTE 时钟驱动） ------------------------------
  (function south2Fleet() {
    const train = new THREE.Group();
    const bodyM = K.toon(0x2f5a4c), darkM = K.toon(0x1e3d34), creamM = K.toon(0xe6d9c0), roofM = K.toon(0x34434f);
    const underM = K.toon(0x1b2536), wheelM = K.toon(0x0d1220), hubM = K.toon(0x7f8fa8);
    const mkCar = (withFront, withRear) => {
      const car = new THREE.Group();
      v.box(car, -2.25, 2.25, 0.52, 0.82, -0.68, 0.68, underM, { cast: false });
      v.box(car, -2.25, 2.25, 0.82, 1.98, -0.72, 0.72, bodyM, { cast: false });
      v.box(car, -2.2, 2.2, 1.98, 2.12, -0.62, 0.62, roofM, { cast: false });
      v.box(car, -2.05, 2.05, 2.12, 2.2, -0.46, 0.46, K.toon(0x3d4c59), { cast: false });
      // 车顶通风器
      for (const vx of [-1.4, 0, 1.4]) v.box(car, vx - 0.24, vx + 0.24, 2.2, 2.3, -0.2, 0.2, roofM, { cast: false });
      // 两侧车窗 / 腰线牌 / 车门
      for (const sz of [-0.723, 0.723]) {
        const face = sz < 0 ? PI : 0;
        for (let i = 0; i < 6; i++) {
          const wx = -1.66 + i * 0.664;
          const lit = (i + (withFront ? 0 : 1)) % 4 !== 0;
          v.plane(car, 0.48, 0.42, K.glow(lit ? 0xffe1aa : 0x24384c, lit ? 1.02 : 0.7), wx, 1.5, sz, { ry: face, cast: false });
        }
        v.plane(car, 1.7, 0.32, K.glowMap(makeTrainSide('Y01 夜班慢车'), 1.04), 0, 0.99, sz + (sz < 0 ? -0.004 : 0.004), { ry: face, cast: false });
        // 车门
        v.box(car, -2.15, -1.86, 0.82, 1.88, sz - 0.014, sz + 0.014, darkM, { cast: false });
        v.box(car, 1.86, 2.15, 0.82, 1.88, sz - 0.014, sz + 0.014, darkM, { cast: false });
        v.plane(car, 0.2, 0.34, K.glow(0xffe1aa, 0.88), -2.005, 1.48, sz + (sz < 0 ? -0.018 : 0.018), { ry: face, cast: false });
        v.plane(car, 0.2, 0.34, K.glow(0xffe1aa, 0.88), 2.005, 1.48, sz + (sz < 0 ? -0.018 : 0.018), { ry: face, cast: false });
      }
      // 转向架与车轮（每车 2 个转向架 × 4 轮）
      for (const bx of [-1.45, 1.45]) {
        v.box(car, bx - 0.5, bx + 0.5, 0.3, 0.46, -0.54, 0.54, underM, { cast: false });
        for (const wx of [bx - 0.28, bx + 0.28]) {
          for (const wz of [-0.56, 0.56]) {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14), wheelM);
            w.rotation.x = PI / 2;
            w.position.set(wx, 0.27, wz);
            v.finish(w, car, { cast: false });
            const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.13, 10), hubM);
            hb.rotation.x = PI / 2;
            hb.position.set(wx, 0.27, wz);
            v.finish(hb, car, { cast: false });
          }
        }
      }
      // 车端风挡
      if (!withFront) v.box(car, 2.25, 2.34, 0.82, 1.72, -0.3, 0.3, underM, { cast: false });
      if (!withRear) v.box(car, -2.34, -2.25, 0.82, 1.72, -0.3, 0.3, underM, { cast: false });
      if (withFront) {
        // 驾驶端：双前窗、LED 目的地屏、头灯
        v.plane(car, 0.46, 0.5, K.glow(0xbfe0ff, 0.92), 2.255, 1.5, -0.27, { ry: PI / 2, cast: false });
        v.plane(car, 0.46, 0.5, K.glow(0xbfe0ff, 0.92), 2.255, 1.5, 0.27, { ry: PI / 2, cast: false });
        v.box(car, 2.25, 2.27, 0.9, 1.02, -0.68, 0.68, creamM, { cast: false });
        v.box(car, 2.25, 2.27, 1.76, 2.02, -0.6, 0.6, K.toon(0x0b1324), { cast: false });
        v.plane(car, 1.08, 0.22, K.glowMap(makeTrainDest(), 1.24), 2.275, 1.89, 0, { ry: PI / 2, cast: false });
        for (const wz of [-0.42, 0.42]) v.ico(car, 2.28, 0.86, wz, 0.085, K.glow(0xffe2a6, 2.2), { detail: 0, cast: false });
        v.box(car, 2.25, 2.34, 0.5, 0.72, -0.66, 0.66, underM, { cast: false });
        v.glowSprite(car, 2.7, 0.9, 0, 3.2, 2.2, 0xffe0a0, 0.44);
      }
      if (withRear) {
        for (const wz of [-0.42, 0.42]) v.ico(car, -2.28, 0.86, wz, 0.07, K.glow(0xff5a4a, 2.0), { detail: 0, cast: false });
        v.plane(car, 0.92, 0.4, K.glow(0xffd9a0, 0.72), -2.255, 1.5, 0, { ry: -PI / 2, cast: false });
        v.glowSprite(car, -2.5, 0.9, 0, 1.5, 1.0, 0xff6a55, 0.32);
      }
      // 车底阴影
      const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 22), new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.38, depthWrite: false }));
      sh.rotation.x = -PI / 2; sh.position.y = 0.02; sh.scale.set(2.45, 0.82, 1);
      car.add(sh);
      return car;
    };
    const cTail = mkCar(false, true), cMid = mkCar(false, false), cFront = mkCar(true, false);
    cTail.position.x = -4.72; cMid.position.x = 0; cFront.position.x = 4.72;
    train.add(cTail, cMid, cFront);
    train.position.set(-40, 0.13, 81.25);
    train.visible = false;
    S.add(train);
    v.trainObj = train;

    // Y02 老仓支线：同轨另一班短车（两节），蓝紫涂装，与 Y01 时刻错开
    const train2 = new THREE.Group();
    const body2 = K.toon(0x3c4a72), dark2 = K.toon(0x25304f), roof2 = K.toon(0x1e2740);
    const mkCar2 = (withFront) => {
      const car = new THREE.Group();
      v.box(car, -2.25, 2.25, 0.52, 0.82, -0.68, 0.68, dark2, { cast: false });
      v.box(car, -2.25, 2.25, 0.82, 1.98, -0.72, 0.72, body2, { cast: false });
      v.box(car, -2.2, 2.2, 1.98, 2.12, -0.62, 0.62, roof2, { cast: false });
      for (const sz of [-0.723, 0.723]) {
        const face = sz < 0 ? PI : 0;
        for (let i = 0; i < 6; i++) {
          const wx = -1.66 + i * 0.664;
          v.plane(car, 0.48, 0.42, K.glow((i + (withFront ? 0 : 1)) % 4 !== 0 ? 0xffe1aa : 0x24384c, 1.0), wx, 1.5, sz, { ry: face, cast: false });
        }
        v.plane(car, 1.7, 0.32, K.glowMap(makeTrainSide('Y02 老仓支线'), 1.04), 0, 0.99, sz + (sz < 0 ? -0.004 : 0.004), { ry: face, cast: false });
      }
      for (const bx of [-1.45, 1.45]) {
        for (const wx of [bx - 0.28, bx + 0.28]) for (const wz of [-0.56, 0.56]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 12), K.toon(0x0d1220));
          w.rotation.x = PI / 2; w.position.set(wx, 0.27, wz);
          v.finish(w, car, { cast: false });
        }
      }
      if (withFront) {
        v.plane(car, 0.46, 0.5, K.glow(0xbfe0ff, 0.92), 2.255, 1.5, -0.27, { ry: PI / 2, cast: false });
        v.plane(car, 0.46, 0.5, K.glow(0xbfe0ff, 0.92), 2.255, 1.5, 0.27, { ry: PI / 2, cast: false });
        v.plane(car, 1.08, 0.22, K.glowMap(makeTrainDest(), 1.24), 2.275, 1.89, 0, { ry: PI / 2, cast: false });
        for (const wz of [-0.42, 0.42]) v.ico(car, 2.28, 0.86, wz, 0.085, K.glow(0xffe2a6, 2.2), { detail: 0, cast: false });
        v.glowSprite(car, 2.7, 0.9, 0, 3.2, 2.2, 0xffe0a0, 0.44);
      } else {
        for (const wz of [-0.42, 0.42]) v.ico(car, -2.28, 0.86, wz, 0.07, K.glow(0xff5a4a, 2.0), { detail: 0, cast: false });
      }
      const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.36, depthWrite: false }));
      sh.rotation.x = -PI / 2; sh.position.y = 0.02; sh.scale.set(2.4, 0.82, 1);
      car.add(sh);
      return car;
    };
    const c2a = mkCar2(false), c2b = mkCar2(true);
    c2a.position.x = -2.36; c2b.position.x = 2.36;
    train2.add(c2a, c2b);
    train2.position.set(-40, 0.13, 81.25);
    train2.visible = false;
    S.add(train2);
    v.trainObj2 = train2;
  })();


}
