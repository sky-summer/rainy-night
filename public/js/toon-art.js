// 雨夜便利店 · 三渲二风格程序化贴图（全部用 Canvas 现画，零图片资源）
// 配色：冷蓝紫夜色 + 便利店暖光；色块干净、边缘利落，配合卡通材质与墨线描边。

export const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", system-ui, sans-serif';
const TAU = Math.PI * 2;

export function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  return c;
}

function rr(g, x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath();
  g.moveTo(x + q, y);
  g.arcTo(x + w, y, x + w, y + h, q);
  g.arcTo(x + w, y + h, x, y + h, q);
  g.arcTo(x, y + h, x, y, q);
  g.arcTo(x, y, x + w, y, q);
  g.closePath();
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const SNACK_COLORS = ['#e4574f', '#f08a3e', '#f2c94c', '#4fae7a', '#3f88d6', '#8a6ad8', '#e06fa0', '#f3e9d2'];
const NOODLE_COLORS = ['#d94a45', '#2f63c8', '#e8a13a', '#3f8f6a', '#7a5bbf', '#d95f8a', '#eadcc2'];
const CAN_COLORS = ['#e4574f', '#3f88d6', '#f2c94c', '#4fae7a', '#f3e9d2', '#f08a3e', '#8a6ad8', '#e06fa0'];

// ---------------------------------------------------------------------------
// 地面（24 × 22 世界单位 → 1536 × 1408）
// ---------------------------------------------------------------------------

export function makeGround() {
  const S = 64, W = 24 * S, H = 22 * S;
  return canvasOf(W, H, (g) => {
    const X = (x) => x * S, Y = (y) => y * S;
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(X(x), Y(y), X(w), Y(h)); };

    // 人行道底色 + 淡格
    g.fillStyle = '#3a4c76';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 22; j++) {
        if (((i + j) & 1) === 0) { g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(i * S, j * S, S, S); }
      }
    }
    // 南侧人行道 / 后巷
    rect(0, 18.89, 24, 22 - 18.89, '#34466f');
    rect(0, 0, 24, 4.2, '#32436b');
    // 地砖缝
    g.strokeStyle = 'rgba(16,24,48,.34)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 24; i++) { g.moveTo(i * S, 0); g.lineTo(i * S, H); }
    for (let j = 0; j <= 22; j++) { g.moveTo(0, j * S); g.lineTo(W, j * S); }
    g.stroke();

    // 车行道
    rect(0, 14.08, 24, 18.55 - 14.08, '#232f54');
    g.fillStyle = 'rgba(255,255,255,.022)';
    g.fillRect(0, Y(15.5), W, Y(2.6));

    // 路缘石
    for (const [a, b] of [[0, 4.5], [6.92, 24]]) {
      rect(a, 13.74, b - a, 0.34, '#6078a4');
      rect(a, 13.74, b - a, 0.08, '#7e96c2');
      rect(a, 14.04, b - a, 0.07, '#18233f');
      rect(a, 18.55, b - a, 0.34, '#6078a4');
      rect(a, 18.55, b - a, 0.08, '#7e96c2');
      rect(a, 18.84, b - a, 0.07, '#18233f');
    }

    // 斑马线
    g.fillStyle = '#e9f0ff';
    for (let y = 14.32; y + 0.34 <= 18.3; y += 0.62) g.fillRect(X(4.72), Y(y), X(2.06), Y(0.34));

    // 边线 / 中线虚线 / 停止线
    g.fillStyle = 'rgba(228,238,255,.82)';
    for (const [a, b] of [[0, 4.46], [6.96, 24]]) {
      g.fillRect(X(a), Y(14.48), X(b - a), Y(0.075));
      g.fillRect(X(a), Y(18.08), X(b - a), Y(0.075));
    }
    for (let x = 0.4; x < 24; x += 1.95) {
      if (x + 1.05 > 4.3 && x < 7.1) continue;
      g.fillRect(X(x), Y(16.2), X(1.05), Y(0.12));
    }
    g.fillRect(X(7.12), Y(14.58), X(0.24), Y(1.54));
    // 导向箭头
    const arrow = (ax, ay, dir) => {
      g.fillStyle = 'rgba(232,240,255,.9)';
      g.fillRect(X(ax), Y(ay - 0.11), X(0.6 * dir), Y(0.22));
      g.beginPath();
      g.moveTo(X(ax + 0.6 * dir), Y(ay - 0.32));
      g.lineTo(X(ax + 1.1 * dir), Y(ay));
      g.lineTo(X(ax + 0.6 * dir), Y(ay + 0.32));
      g.closePath(); g.fill();
    };
    arrow(14.2, 15.32, 1);
    arrow(11.9, 17.28, -1);

    // 店前车位线（在店门右侧，门正前方留出通道）
    g.fillStyle = '#e8f0ff';
    rect(10.8, 10.55, 4.2, 0.09, '#e8f0ff');
    rect(10.8, 13.31, 4.2, 0.09, '#e8f0ff');
    rect(10.8, 10.55, 0.09, 2.85, '#e8f0ff');
    rect(14.91, 10.55, 0.09, 2.85, '#e8f0ff');
    rect(10.89, 11.5, 4.02, 0.08, '#e8f0ff');
    rect(10.89, 12.45, 4.02, 0.08, '#e8f0ff');

    // 店前地坪提亮 + 暖光溢出（新店面 x 3.1..15.6，门在 x 9.35）
    g.fillStyle = 'rgba(255,255,255,.045)';
    g.fillRect(X(3.6), Y(9.59), X(11.6), Y(4.0));
    const spill = (cx, cy, r, col0) => {
      const rad = g.createRadialGradient(X(cx), Y(cy), 0, X(cx), Y(cy), X(r));
      rad.addColorStop(0, col0);
      rad.addColorStop(1, col0.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = rad;
      g.fillRect(X(cx - r), Y(cy - r), X(r * 2), Y(r * 2));
    };
    spill(9.35, 10.5, 3.6, 'rgba(255,178,98,.24)');
    spill(12.9, 10.3, 2.8, 'rgba(255,178,98,.13)');
    spill(17.3, 11.2, 2.0, 'rgba(255,118,118,.15)');
    spill(18.9, 10.6, 2.6, 'rgba(255,192,112,.18)');
    spill(2.9, 17.9, 2.6, 'rgba(255,214,150,.10)');
    spill(21.4, 12.2, 2.6, 'rgba(255,214,150,.09)');

    // 水洼（色块 + 亮边 + 高光）
    const puddles = [
      [3.3, 15.5, 1.05, 0.42], [8.2, 16.95, 1.25, 0.44], [12.9, 16.2, 1.5, 0.5], [16.6, 15.3, 1.05, 0.4],
      [20.7, 16.8, 1.35, 0.46], [10.2, 13.02, 0.95, 0.34], [14.6, 12.25, 0.85, 0.32], [6.3, 11.5, 1.2, 0.5],
      [2.6, 12.4, 0.9, 0.4], [19.4, 12.35, 1.0, 0.4], [15.2, 20.25, 1.1, 0.34], [7.4, 20.45, 0.9, 0.3],
      [16.4, 11.9, 1.1, 0.4], [19.9, 6.2, 1.1, 0.4], [12.6, 19.9, 0.8, 0.28],
    ];
    for (const [x, y, rx, ry] of puddles) {
      g.fillStyle = '#2b3f70';
      g.beginPath(); g.ellipse(X(x), Y(y), X(rx), Y(ry), 0, 0, TAU); g.fill();
      g.fillStyle = '#3f568c';
      g.beginPath(); g.ellipse(X(x - rx * 0.12), Y(y - ry * 0.14), X(rx * 0.66), Y(ry * 0.48), 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(168,204,255,.55)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(X(x), Y(y), X(rx * 0.86), Y(ry * 0.82), 0, Math.PI * 1.05, Math.PI * 1.9); g.stroke();
      g.strokeStyle = 'rgba(16,26,54,.6)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(X(x), Y(y), X(rx * 0.96), Y(ry * 0.9), 0, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
    }

    // 井盖
    for (const [mx, my, r] of [[14.9, 15.0, 0.36], [20.4, 19.3, 0.28]]) {
      g.fillStyle = '#24345a'; g.beginPath(); g.arc(X(mx), Y(my), X(r), 0, TAU); g.fill();
      g.strokeStyle = '#546da0'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#3b5080'; g.lineWidth = 3;
      g.beginPath(); g.arc(X(mx), Y(my), X(r * 0.62), 0, TAU); g.stroke();
      g.beginPath();
      for (let i = -1; i <= 1; i++) { g.moveTo(X(mx + i * r * 0.34), Y(my - r * 0.5)); g.lineTo(X(mx + i * r * 0.34), Y(my + r * 0.5)); }
      g.stroke();
    }

    // 排水口
    for (const dx of [9.9, 14.2, 18.8]) {
      rect(dx, 13.82, 0.66, 0.2, '#16203a');
      g.fillStyle = '#4c6292';
      for (let i = 0; i < 5; i++) g.fillRect(X(dx + 0.07 + i * 0.12), Y(13.86), X(0.045), Y(0.13));
    }

    // 建筑落地阴影
    rect(3.0, 9.59, 12.7, 0.36, 'rgba(10,16,36,.46)');
    rect(2.86, 1.11, 0.25, 8.5, 'rgba(10,16,36,.34)');
    rect(15.62, 9.8, 5.82, 0.38, 'rgba(10,16,36,.46)');
    rect(15.85, 4.56, 5.45, 0.34, 'rgba(10,16,36,.4)');
    for (const [tx, tz] of [[1.975, 19.775], [21.725, 19.775]]) {
      g.fillStyle = 'rgba(10,16,36,.4)';
      g.beginPath(); g.ellipse(X(tx + 0.25), Y(tz + 0.3), X(1.25), Y(0.85), 0, 0, TAU); g.fill();
    }
  });
}

// ---------------------------------------------------------------------------
// 材质贴图
// ---------------------------------------------------------------------------

// 条纹（遮阳棚顶 / 垂边）
export function makeStripes(c1, c2, n = 16) {
  return canvasOf(512, 96, (g, w, h) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? c2 : c1;
      g.fillRect((i * w) / n, 0, w / n + 1, h);
    }
    // 顶部压边
    g.fillStyle = 'rgba(10,20,30,.2)';
    g.fillRect(0, 0, w, 8);
  });
}

// 垂边（带波浪下缘，透明底）
export function makeAwningValance() {
  return canvasOf(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const n = 16, sw = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#f1ead8' : '#2e8b6b';
      g.beginPath();
      g.moveTo(i * sw, 8);
      g.lineTo((i + 1) * sw, 8);
      g.lineTo((i + 1) * sw, h - 14);
      g.quadraticCurveTo(i * sw + sw / 2, h + 6, i * sw, h - 14);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(12,24,36,.28)';
    g.fillRect(0, 8, w, 6);
  });
}

// 便利店正面橱窗（含自动门；约 6.1u × 2.34u）
export function makeStoreGlass() {
  return canvasOf(1024, 220, (g, w, h) => {
    // 暖色室内底
    const bgGrad = g.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#ffe9b8');
    bgGrad.addColorStop(0.55, '#ffd98f');
    bgGrad.addColorStop(1, '#f4bd6a');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, w, h);

    // 吊灯光晕
    for (const lx of [70, 170, 600, 720, 860, 960]) {
      const rad = g.createRadialGradient(lx, 26, 0, lx, 26, 62);
      rad.addColorStop(0, 'rgba(255,248,214,.9)');
      rad.addColorStop(0.35, 'rgba(255,232,170,.42)');
      rad.addColorStop(1, 'rgba(255,225,150,0)');
      g.fillStyle = rad;
      g.fillRect(lx - 64, 0, 128, 110);
      g.fillStyle = '#fff6d8';
      g.beginPath(); g.arc(lx, 26, 7, 0, TAU); g.fill();
    }

    // 货架横板
    const shelfY = [78, 122, 166, 206];
    // 每层商品
    for (let row = 0; row < 3; row++) {
      const baseY = shelfY[row + 1] - 2;
      let x = 8;
      let i = 0;
      while (x < w - 16) {
        const bw = 9 + Math.floor(hash(row * 31 + i * 7) * 7);
        const bh = 20 + Math.floor(hash(row * 17 + i * 13) * 14);
        const col = CAN_COLORS[Math.floor(hash(row * 53 + i * 11) * CAN_COLORS.length)];
        const skip = x > 250 && x < 522; // 门内留空一点
        if (!skip) {
          g.fillStyle = col;
          rr(g, x, baseY - bh, bw, bh, 2.5); g.fill();
          g.fillStyle = 'rgba(255,255,255,.72)';
          g.fillRect(x + 1.5, baseY - bh * 0.62, bw - 3, bh * 0.24);
          g.fillStyle = 'rgba(20,26,44,.14)';
          g.fillRect(x + bw - 2, baseY - bh, 2, bh);
        }
        x += bw + 2 + Math.floor(hash(row * 7 + i * 3) * 3);
        i++;
      }
    }
    // 货架板
    for (const y of shelfY) { g.fillStyle = '#c98b3f'; g.fillRect(0, y, w, 5); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(0, y, w, 1.5); }
    // 地脚暖色反光
    const floor = g.createLinearGradient(0, 190, 0, h);
    floor.addColorStop(0, 'rgba(240,180,100,0)');
    floor.addColorStop(1, 'rgba(232,160,74,.75)');
    g.fillStyle = floor; g.fillRect(0, 190, w, 30);

    // 自动门（x 252~520）
    const d0 = 252, d1 = 520;
    g.fillStyle = 'rgba(255,244,214,.16)';
    g.fillRect(d0, 0, d1 - d0, h);
    // 门内透过看到的两侧货架与暖光
    const dg = g.createLinearGradient(0, 0, 0, h);
    dg.addColorStop(0, 'rgba(255,238,196,.32)');
    dg.addColorStop(1, 'rgba(240,170,86,.36)');
    g.fillStyle = dg; g.fillRect(d0 + 8, 10, d1 - d0 - 16, h - 20);
    // 门缝
    g.fillStyle = 'rgba(40,60,58,.5)';
    g.fillRect((d0 + d1) / 2 - 2, 0, 4, h);
    // 拉手
    g.fillStyle = '#fdf6e4';
    for (const hx of [(d0 + d1) / 2 - 16, (d0 + d1) / 2 + 10]) { rr(g, hx, 98, 6, 46, 3); g.fill(); }
    // 自动门贴纸
    g.fillStyle = '#2f6a5b';
    rr(g, (d0 + d1) / 2 - 46, 22, 92, 24, 6); g.fill();
    g.fillStyle = '#fff6dd';
    g.font = `700 15px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('自动门', (d0 + d1) / 2, 35);

    // 玻璃斜向高光
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [sx, sw] of [[40, 44], [540, 60], [700, 34], [900, 48]]) {
      g.fillStyle = 'rgba(255,255,255,.10)';
      g.beginPath();
      g.moveTo(sx, 0); g.lineTo(sx + sw, 0); g.lineTo(sx + sw - 62, h); g.lineTo(sx - 62, h);
      g.closePath(); g.fill();
    }
    g.restore();

    // 深绿色窗框
    const frame = '#235749';
    g.fillStyle = frame;
    g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
    for (const fx of [0, 244, 516, w - 10]) g.fillRect(fx, 0, 10, h);
  });
}

// 店头大招牌（1024 × 160）
export function makeStoreSign() {
  return canvasOf(1024, 160, (g, w, h) => {
    g.fillStyle = '#fff8e6'; g.fillRect(0, 0, w, h);
    // 绿色上下条
    g.fillStyle = '#2e8b6b'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#e8b04a'; g.fillRect(0, 12, w, 4);
    // 左侧 24H 块
    g.fillStyle = '#2e8b6b'; g.fillRect(24, 30, 190, 96);
    g.fillStyle = '#fff8e6';
    g.font = `800 68px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('24', 104, 72);
    g.font = `800 34px ${FONT}`;
    g.fillText('H', 170, 92);
    g.font = `700 16px ${FONT}`;
    g.fillText('OPEN', 70, 112);
    // 主标题
    g.fillStyle = '#1e4f45';
    g.textAlign = 'left';
    g.font = `800 82px ${FONT}`;
    g.fillText('雨夜便利店', 250, 76);
    g.fillStyle = '#2e8b6b';
    g.font = `700 22px "Segoe UI", ${FONT}`;
    g.fillText('RAINY NIGHT MART  ·  OPEN 24 HOURS', 256, 128);
    // 右侧小圆标
    g.fillStyle = '#e8b04a';
    g.beginPath(); g.arc(936, 78, 36, 0, TAU); g.fill();
    g.fillStyle = '#fff8e6';
    g.font = `800 26px ${FONT}`; g.textAlign = 'center';
    g.fillText('便', 936, 70);
    g.font = `700 14px ${FONT}`;
    g.fillText('MART', 936, 92);
  });
}

// 路边立柱灯箱「24」（256 × 320）
export function makePylon() {
  return canvasOf(256, 320, (g, w, h) => {
    g.fillStyle = '#2f63c8'; rr(g, 4, 4, w - 8, h - 8, 22); g.fill();
    g.strokeStyle = '#eaf1ff'; g.lineWidth = 8; rr(g, 12, 12, w - 24, h - 24, 16); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.beginPath(); g.arc(200, 70, 62, 0, TAU); g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 132px ${FONT}`;
    g.fillText('24', 106, 112);
    g.font = `800 58px ${FONT}`;
    g.fillText('H', 196, 138);
    g.fillStyle = '#dbe8ff';
    g.font = `700 34px ${FONT}`;
    g.fillText('深夜营业', 128, 208);
    g.fillStyle = '#eaf1ff';
    rr(g, 30, 244, w - 60, 46, 10); g.fill();
    g.fillStyle = '#2f63c8';
    g.font = `800 30px ${FONT}`;
    g.fillText('雨夜便利店', 128, 268);
  });
}

// 酒馆招牌（384 × 128）
export function makePubSign() {
  return canvasOf(384, 128, (g, w, h) => {
    g.fillStyle = '#4a2531'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e0a45c'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = 'rgba(224,164,92,.45)'; g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = '#ffe2ac';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 66px ${FONT}`;
    g.fillText('深夜酒馆', w / 2, 58);
    g.fillStyle = '#e0a45c';
    g.font = `700 18px "Segoe UI", ${FONT}`;
    g.fillText('OPEN  ·  IZAKAYA', w / 2, 102);
  });
}

// 自动售货机正面（256 × 440），kind: 'red' | 'blue'
export function makeVendingFront(kind) {
  const frame = kind === 'red' ? '#d94a45' : '#3d6ec4';
  return canvasOf(256, 440, (g, w, h) => {
    g.fillStyle = frame; g.fillRect(0, 0, w, h);
    // 展示窗
    const grad = g.createLinearGradient(0, 16, 0, 290);
    grad.addColorStop(0, '#f2f8ff');
    grad.addColorStop(1, '#c9e0fb');
    g.fillStyle = grad;
    rr(g, 16, 16, w - 32, 274, 10); g.fill();
    // 商品三排
    for (let row = 0; row < 3; row++) {
      const baseY = 98 + row * 88;
      for (let i = 0; i < 6; i++) {
        const x = 26 + i * 35;
        const col = CAN_COLORS[Math.floor(hash(row * 19 + i * 7 + (kind === 'red' ? 1 : 5)) * CAN_COLORS.length)];
        g.fillStyle = col;
        rr(g, x, baseY - 54, 26, 54, 5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.fillRect(x + 3, baseY - 38, 20, 14);
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(x + 13, baseY - 58, 8, 0, TAU); g.fill();
        // 冷光小灯
        g.fillStyle = 'rgba(255,255,255,.16)';
        g.fillRect(x + 2, baseY - 50, 4, 46);
      }
      // 层板
      g.fillStyle = 'rgba(70,100,150,.35)';
      g.fillRect(18, baseY + 2, w - 36, 5);
    }
    // 展示窗高光
    g.save();
    g.beginPath(); rr(g, 16, 16, w - 32, 274, 10); g.clip();
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath(); g.moveTo(30, 16); g.lineTo(96, 16); g.lineTo(20, 290); g.lineTo(-20, 290); g.closePath(); g.fill();
    g.restore();

    // 右侧操作区
    g.fillStyle = '#2b3550';
    rr(g, 188, 302, 44, 34, 6); g.fill();
    g.fillStyle = '#7ff0c4'; g.fillRect(196, 310, 28, 8);
    g.fillStyle = '#ffd166'; g.fillRect(196, 322, 12, 6); g.fillStyle = '#ff8a8a'; g.fillRect(212, 322, 12, 6);
    // 投币口
    g.fillStyle = '#1b2338';
    rr(g, 196, 346, 20, 30, 4); g.fill();
    g.fillStyle = '#8ea4c8'; g.fillRect(203, 352, 6, 16);

    // 取货口
    g.fillStyle = '#1b2338';
    rr(g, 22, 372, 150, 46, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.14)';
    rr(g, 30, 380, 134, 14, 5); g.fill();
    // 品牌条
    g.fillStyle = 'rgba(255,255,255,.92)';
    rr(g, 24, 302, 146, 40, 8); g.fill();
    g.fillStyle = frame;
    g.font = `800 24px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(kind === 'red' ? '冰镇汽水' : '深夜冷饮', 97, 322);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.font = `700 13px "Segoe UI", ${FONT}`;
    g.fillText(kind === 'red' ? 'COLD DRINK · 24H' : 'NIGHT SODA · 24H', 97, 356);
  });
}

// 电线杆底部的斜条纹（黄黑警示）
export function makePoleStripe() {
  return canvasOf(64, 128, (g, w, h) => {
    g.fillStyle = '#1d2744'; g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2); g.rotate(-Math.PI / 4);
    g.fillStyle = '#e7bf4e';
    for (let i = -6; i < 6; i++) g.fillRect(i * 34, -200, 17, 400);
    g.restore();
  });
}

// 公交站牌（256 × 320）
export function makeBusSign() {
  return canvasOf(256, 320, (g, w, h) => {
    g.fillStyle = '#2f63c8'; rr(g, 4, 4, w - 8, h - 8, 20); g.fill();
    g.fillStyle = '#eaf1ff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 112px ${FONT}`;
    g.fillText('24', 104, 86);
    g.font = `800 52px ${FONT}`;
    g.fillText('H', 194, 104);
    // 小巴士
    g.fillStyle = '#eaf1ff';
    rr(g, 42, 156, 172, 64, 12); g.fill();
    g.fillStyle = '#2f63c8';
    rr(g, 56, 170, 52, 26, 5); g.fill();
    rr(g, 116, 170, 52, 26, 5); g.fill();
    g.fillStyle = '#1d2744';
    g.beginPath(); g.arc(84, 224, 13, 0, TAU); g.fill();
    g.beginPath(); g.arc(172, 224, 13, 0, TAU); g.fill();
    g.fillStyle = '#eaf1ff';
    g.font = `800 30px ${FONT}`;
    g.fillText('夜班 N24', w / 2, 264);
    g.font = `700 15px "Segoe UI", ${FONT}`;
    g.fillStyle = '#bcd2ff';
    g.fillText('RAINY NIGHT BUS', w / 2, 294);
  });
}

// 外卖箱（128 × 128）
export function makeScooterBox() {
  return canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#ef8a3c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd9a8'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff3dc';
    rr(g, 24, 42, 80, 44, 10); g.fill();
    g.fillStyle = '#ef8a3c';
    g.font = `800 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('外卖', 64, 65);
  });
}

// 木箱（128 × 128）
export function makeCrate() {
  return canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#bd8a55'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a97744';
    for (let i = 1; i < 4; i++) g.fillRect(0, i * 32 - 3, w, 6);
    g.strokeStyle = '#7a522c'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeStyle = '#d9ab72'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke();
  });
}

// 店内地板（12 × 8 → 1024 × 683）
export function makeShopFloor() {
  const W = 1024, H = 683;
  return canvasOf(W, H, (g) => {
    g.fillStyle = '#eadcc4'; g.fillRect(0, 0, W, H);
    const cw = W / 12, ch = H / 8;
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 8; j++) {
        g.fillStyle = ((i + j) & 1) ? '#efe4cf' : '#e3d3b9';
        g.fillRect(i * cw, j * ch, cw + 1, ch + 1);
      }
    }
    g.strokeStyle = 'rgba(160,134,98,.55)'; g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 12; i++) { g.moveTo(i * cw, 0); g.lineTo(i * cw, H); }
    for (let j = 0; j <= 8; j++) { g.moveTo(0, j * ch); g.lineTo(W, j * ch); }
    g.stroke();
    // 吊灯下的暖光池
    for (const [lx, lz] of [[3.1, 3.0], [3.1, 5.5], [6.4, 3.1], [9.7, 3.6]]) {
      const px = (lx / 12) * W, py = (lz / 8) * H;
      const rad = g.createRadialGradient(px, py, 0, px, py, 150);
      rad.addColorStop(0, 'rgba(255,244,208,.55)');
      rad.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = rad; g.fillRect(px - 150, py - 150, 300, 300);
    }
  });
}

// 冷柜正面（4.4u × 1.85u → 512 × 216）
export function makeFridgeFront() {
  return canvasOf(512, 216, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e8f5ff'); grad.addColorStop(1, '#bfddfb');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 四扇门（每扇 128 宽）
    for (let d = 0; d < 4; d++) {
      const dx = d * 128;
      // 四层
      for (let row = 0; row < 4; row++) {
        const baseY = 56 + row * 40;
        g.fillStyle = 'rgba(80,110,160,.35)';
        g.fillRect(dx + 8, baseY + 2, 112, 4);
        for (let i = 0; i < 6; i++) {
          const bx = dx + 12 + i * 18;
          const col = CAN_COLORS[Math.floor(hash(d * 23 + row * 11 + i * 5) * CAN_COLORS.length)];
          g.fillStyle = col;
          rr(g, bx, baseY - 28, 13, 28, 3); g.fill();
          g.fillStyle = 'rgba(255,255,255,.78)';
          g.fillRect(bx + 2, baseY - 19, 9, 8);
          g.fillStyle = '#fff';
          g.fillRect(bx + 3, baseY - 32, 7, 5);
        }
      }
      // 门把手
      g.fillStyle = '#7f8ea8';
      rr(g, dx + 116, 82, 6, 54, 3); g.fill();
      // 玻璃高光
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.beginPath();
      g.moveTo(dx + 16, 0); g.lineTo(dx + 52, 0); g.lineTo(dx + 8, h); g.lineTo(dx - 28, h);
      g.closePath(); g.fill();
      // 门框
      g.fillStyle = '#9fb0c6';
      g.fillRect(dx, 0, 6, h);
    }
    g.fillStyle = '#9fb0c6';
    g.fillRect(w - 6, 0, 6, h);
    g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
  });
}

// 热食柜正面（2.15u × 1.25u → 512 × 296）
export function makeHotCaseFront() {
  return canvasOf(512, 296, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#fff0c2'); grad.addColorStop(1, '#ffcf85');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 顶部暖灯
    g.fillStyle = '#fff7dc';
    rr(g, 40, 14, w - 80, 16, 8); g.fill();
    // 三个关东煮锅
    for (let k = 0; k < 3; k++) {
      const cx = 96 + k * 160;
      g.fillStyle = '#aab6c8';
      g.beginPath(); g.ellipse(cx, 196, 66, 26, 0, 0, TAU); g.fill();
      g.fillStyle = '#8d9bb0';
      g.beginPath(); g.ellipse(cx, 190, 66, 24, 0, 0, TAU); g.fill();
      g.fillStyle = '#e9a04e';
      g.beginPath(); g.ellipse(cx, 190, 56, 18, 0, 0, TAU); g.fill();
      // 串串
      g.strokeStyle = '#d9b07a'; g.lineWidth = 5; g.lineCap = 'round';
      for (let s = -2; s <= 2; s++) {
        g.beginPath(); g.moveTo(cx + s * 18, 190); g.lineTo(cx + s * 22, 126 - (s & 1) * 12); g.stroke();
        g.fillStyle = NOODLE_COLORS[(s + k + 4) % 6];
        g.beginPath(); g.arc(cx + s * 22, 132 - (s & 1) * 12, 11, 0, TAU); g.fill();
      }
      // 蒸汽
      g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 5; g.lineCap = 'round';
      for (let s = -1; s <= 1; s++) {
        g.beginPath();
        g.moveTo(cx + s * 26, 110);
        g.quadraticCurveTo(cx + s * 26 + 14, 88, cx + s * 26, 68);
        g.quadraticCurveTo(cx + s * 26 - 12, 52, cx + s * 26 + 4, 36);
        g.stroke();
      }
    }
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (const sx of [30, 250, 430]) {
      g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + 46, 0); g.lineTo(sx + 4, h); g.lineTo(sx - 42, h); g.closePath(); g.fill();
    }
    // 边框
    g.strokeStyle = '#c98a45'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  });
}

// 咖啡机正面（240 × 300）
export function makeCoffeeMachine() {
  return canvasOf(240, 300, (g, w, h) => {
    g.fillStyle = '#3c4762'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4d5a7a'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#ffe9c2';
    g.font = `800 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('热咖啡', w / 2, 24);
    // 屏幕
    g.fillStyle = '#1c2a44'; rr(g, 26, 60, w - 52, 84, 10); g.fill();
    g.fillStyle = '#7fe3ff';
    g.beginPath(); g.moveTo(80, 112); g.lineTo(128, 112); g.lineTo(122, 134); g.lineTo(86, 134); g.closePath(); g.fill();
    g.strokeStyle = '#7fe3ff'; g.lineWidth = 4;
    g.beginPath(); g.arc(138, 116, 12, -1.2, 1.2); g.stroke();
    g.strokeStyle = 'rgba(180,240,255,.8)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(100, 104); g.quadraticCurveTo(108, 96, 100, 88); g.stroke();
    g.beginPath(); g.moveTo(112, 104); g.quadraticCurveTo(120, 96, 112, 88); g.stroke();
    // 三个按钮
    const btn = ['#8be28b', '#ffd166', '#7fb4ff'];
    for (let i = 0; i < 3; i++) {
      g.fillStyle = btn[i];
      g.beginPath(); g.arc(52 + i * 68, 178, 16, 0, TAU); g.fill();
      g.fillStyle = 'rgba(20,30,50,.35)';
      g.beginPath(); g.arc(52 + i * 68, 180, 7, 0, TAU); g.fill();
    }
    // 出液口 + 接水盘
    g.fillStyle = '#232c44'; rr(g, 94, 206, 52, 24, 6); g.fill();
    g.fillStyle = '#2a3550'; rr(g, 40, 252, w - 80, 26, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(50, 258, w - 100, 5);
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.font = `700 14px "Segoe UI", ${FONT}`; g.fillText('HOT · 24H', w / 2, 150);
  });
}

// 微波炉正面（240 × 160）
export function makeMicrowave() {
  return canvasOf(240, 160, (g, w, h) => {
    g.fillStyle = '#cfd7e3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9aa8bd'; g.fillRect(0, h - 16, w, 16);
    // 炉窗
    g.fillStyle = '#26314a'; rr(g, 16, 16, 148, 112, 8); g.fill();
    const glow = g.createRadialGradient(92, 74, 4, 92, 74, 62);
    glow.addColorStop(0, 'rgba(255,190,110,.9)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = glow; g.fillRect(24, 24, 132, 96);
    // 便当剪影
    g.fillStyle = '#7a4a2f'; rr(g, 62, 82, 60, 24, 6); g.fill();
    g.fillStyle = '#ffe7bd'; rr(g, 70, 70, 44, 16, 6); g.fill();
    g.fillStyle = '#e4574f'; g.beginPath(); g.arc(90, 78, 5, 0, TAU); g.fill();
    // 玻璃高光
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.beginPath(); g.moveTo(40, 16); g.lineTo(70, 16); g.lineTo(28, 128); g.lineTo(-2, 128); g.closePath(); g.fill();
    // 控制面板
    g.fillStyle = '#2a3348'; rr(g, 176, 22, 48, 44, 6); g.fill();
    g.fillStyle = '#8dffb0'; g.font = `700 22px "Segoe UI", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('0:30', 200, 45);
    for (let r = 0; r < 3; r++) for (let c2 = 0; c2 < 3; c2++) {
      g.fillStyle = (r + c2) % 2 ? '#8794aa' : '#6c7992';
      g.beginPath(); g.arc(186 + c2 * 16, 86 + r * 16, 5, 0, TAU); g.fill();
    }
    g.fillStyle = '#e8eef6'; g.font = `700 12px "Segoe UI", ${FONT}`; g.fillText('叮！', 200, 138);
  });
}

// 冰柜顶面（1.35u × 0.95u → 512 × 360）
export function makeFreezerTop() {
  return canvasOf(512, 360, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e3f2ff'); grad.addColorStop(1, '#bcdcf8');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 雪糕排
    const pops = ['#ff8fa8', '#7fe0c0', '#ffd766', '#a86a4a', '#fff1d6', '#7fb4ff', '#c8a8ff', '#ff9d6b'];
    for (let r = 0; r < 4; r++) {
      for (let c2 = 0; c2 < 6; c2++) {
        const px = 30 + c2 * 78, py = 26 + r * 80;
        const col = pops[(r * 6 + c2 * 3) % pops.length];
        g.fillStyle = col; rr(g, px, py, 56, 54, 12); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, px + 8, py + 8, 40, 12, 6); g.fill();
        g.fillStyle = '#d9b07a'; rr(g, px + 23, py + 50, 10, 26, 4); g.fill();
      }
      g.fillStyle = 'rgba(90,130,180,.3)'; g.fillRect(16, 92 + r * 80, w - 32, 5);
    }
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath(); g.moveTo(60, 0); g.lineTo(160, 0); g.lineTo(60, h); g.lineTo(-40, h); g.closePath(); g.fill();
    g.fillStyle = '#6f93c4'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
  });
}

// 货架商品面（3.3u × 1.15u → 512 × 180），kind: 'snack' | 'noodle'
export function makeGondola(kind) {
  return canvasOf(512, 180, (g, w, h) => {
    g.fillStyle = '#f6f0e1'; g.fillRect(0, 0, w, h);
    // 顶条
    g.fillStyle = '#2e8b6b'; g.fillRect(0, 0, w, 30);
    g.fillStyle = '#fff6e0';
    g.font = `800 19px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(kind === 'snack' ? '零食 SNACK' : '速食 NOODLES', 14, 16);
    g.textAlign = 'right';
    g.font = `700 14px "Segoe UI", ${FONT}`;
    g.fillText('24H', w - 14, 16);

    const rows = [46, 100, 154];
    for (let row = 0; row < 3; row++) {
      const baseY = rows[row] + 32;
      const cols = kind === 'snack' ? SNACK_COLORS : NOODLE_COLORS;
      const step = 38;
      for (let i = 0; i < 13; i++) {
        const x = 8 + i * step;
        const col = cols[Math.floor(hash(row * 37 + i * 9) * cols.length)];
        if (kind === 'snack') {
          const bh = 36 + Math.floor(hash(row * 5 + i * 15) * 8);
          g.fillStyle = col; rr(g, x, baseY - bh, 30, bh, 6); g.fill();
          g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(x + 3, baseY - bh * 0.6, 24, 11);
          g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 25, baseY - bh, 5, bh);
        } else {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(x + 2, baseY); g.lineTo(x + 30, baseY); g.lineTo(x + 34, baseY - 42); g.lineTo(x - 2, baseY - 42);
          g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,.86)'; g.fillRect(x - 2, baseY - 42, 36, 8);
          g.fillStyle = 'rgba(255,255,255,.72)'; g.fillRect(x + 4, baseY - 26, 22, 12);
        }
      }
      // 层板
      g.fillStyle = '#d8c8ab'; g.fillRect(0, rows[row] + 32, w, 5);
    }
    g.fillStyle = 'rgba(90,70,40,.25)'; g.fillRect(0, h - 4, w, 4);
  });
}

// 收银台正面（512 × 160）
export function makeCounterPanel() {
  return canvasOf(512, 160, (g, w, h) => {
    g.fillStyle = '#f8f0e1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2e8b6b'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 34, w, 34);
    g.fillStyle = '#e8b04a'; g.fillRect(0, 12, w, 5);
    // 品牌块
    g.fillStyle = '#2e8b6b'; rr(g, 26, 36, 86, 70, 12); g.fill();
    g.fillStyle = '#fff6e0'; g.font = `800 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('雨', 69, 72);
    g.textAlign = 'left';
    g.fillStyle = '#1e4f45'; g.font = `800 44px ${FONT}`;
    g.fillText('雨夜便利店', 132, 66);
    g.fillStyle = '#2e8b6b'; g.font = `700 18px "Segoe UI", ${FONT}`;
    g.fillText('RAINY NIGHT MART · 24H', 134, 104);
    g.fillStyle = 'rgba(255,246,224,.92)'; g.font = `700 18px ${FONT}`;
    g.fillText('欢迎光临  ·  关东煮热卖中', 30, h - 17);
  });
}

// 杂志架正面（512 × 180）
export function makeMagFront() {
  return canvasOf(512, 180, (g, w, h) => {
    g.fillStyle = '#6e5a52'; g.fillRect(0, 0, w, h);
    const covers = ['#e4574f', '#f2c94c', '#3f88d6', '#4fae7a', '#e06fa0', '#8a6ad8', '#f08a3e', '#f3e9d2', '#7fd6d0', '#ffb3c7', '#b7e778', '#ffd9a0'];
    let idx = 0;
    for (let row = 0; row < 2; row++) {
      for (let c2 = 0; c2 < 6; c2++) {
        const x = 14 + c2 * 82 + (row ? 6 : 0), y = 16 + row * 84;
        g.fillStyle = covers[idx % covers.length];
        rr(g, x, y, 66, 68, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,.86)';
        g.fillRect(x + 5, y + 6, 42, 9);
        g.fillRect(x + 5, y + 52, 26, 6);
        g.fillStyle = 'rgba(20,26,44,.22)';
        g.beginPath(); g.arc(x + 38, y + 36, 16, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.arc(x + 38, y + 36, 8, 0, TAU); g.fill();
        idx++;
      }
      g.fillStyle = '#4f403b'; g.fillRect(0, 16 + row * 84 + 70, w, 8);
    }
  });
}

// 点歌机正面（220 × 400）
export function makeJukeboxFront() {
  return canvasOf(220, 400, (g, w, h) => {
    g.fillStyle = '#b8395a'; g.fillRect(0, 0, w, h);
    // 拱形内框
    g.fillStyle = '#fff1cf';
    g.beginPath();
    g.moveTo(22, h - 20); g.lineTo(22, 140);
    g.arc(w / 2, 140, w / 2 - 22, Math.PI, 0);
    g.lineTo(w - 22, h - 20);
    g.closePath(); g.fill();
    // 霓虹灯管
    const tubes = ['#ffd166', '#ff8f6b', '#ff6f91', '#b98cff', '#6fd6ff'];
    g.lineWidth = 12; g.lineCap = 'round';
    for (let i = 0; i < tubes.length; i++) {
      const tx = 40 + i * 35;
      g.strokeStyle = tubes[i];
      g.beginPath();
      g.moveTo(tx, 350);
      g.lineTo(tx, 140 + Math.abs(i - 2) * 16);
      g.stroke();
    }
    g.fillStyle = '#5c2338';
    g.font = `800 26px "Segoe UI", ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('JUKEBOX', w / 2, 60);
    // 喇叭格栅
    g.fillStyle = '#3a1f2c'; rr(g, 26, 356, w - 52, 30, 8); g.fill();
    g.fillStyle = 'rgba(255,220,190,.55)';
    for (let i = 0; i < 10; i++) g.fillRect(36 + i * 15, 362, 8, 18);
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.beginPath(); g.moveTo(52, 96); g.lineTo(82, 70); g.lineTo(68, 200); g.lineTo(38, 220); g.closePath(); g.fill();
  });
}

// 扭蛋机正面（200 × 340），bodyColor: 机身色
export function makeGachaFront(bodyColor) {
  return canvasOf(200, 340, (g, w, h) => {
    g.fillStyle = bodyColor; g.fillRect(0, 0, w, h);
    // 展示窗
    const grad = g.createLinearGradient(0, 20, 0, 170);
    grad.addColorStop(0, '#e8f6ff'); grad.addColorStop(1, '#b9dcfa');
    g.fillStyle = grad; rr(g, 16, 20, w - 32, 150, 14); g.fill();
    const caps = ['#ff8fa8', '#ffd766', '#7fe0c0', '#7fb4ff', '#c8a8ff', '#ff9d6b'];
    for (let r = 0; r < 4; r++) for (let c2 = 0; c2 < 4; c2++) {
      const cx = 40 + c2 * 40 + (r & 1 ? 14 : 0), cy = 52 + r * 32;
      g.fillStyle = caps[(r * 4 + c2) % caps.length];
      g.beginPath(); g.arc(cx, cy, 14, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.beginPath(); g.arc(cx - 4, cy - 5, 5, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.beginPath(); g.moveTo(36, 20); g.lineTo(66, 20); g.lineTo(34, 170); g.lineTo(4, 170); g.closePath(); g.fill();
    // 旋钮
    g.fillStyle = '#f5f1e6'; g.beginPath(); g.arc(w / 2, 216, 34, 0, TAU); g.fill();
    g.fillStyle = '#39435c'; g.beginPath(); g.arc(w / 2, 216, 16, 0, TAU); g.fill();
    g.strokeStyle = '#39435c'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, 216); g.lineTo(w / 2 + 20, 200); g.stroke();
    // 取蛋口
    g.fillStyle = '#232c44'; rr(g, 48, 272, w - 96, 42, 10); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; rr(g, 58, 280, w - 116, 10, 5); g.fill();
    // 标签
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.font = `800 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('雨夜扭蛋', w / 2, 190);
  });
}

// 夜雨窗景（店内门窗看出去的蓝夜）
export function makeNightView(vertical = false) {
  const W = vertical ? 256 : 320, H = vertical ? 384 : 240;
  return canvasOf(W, H, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1a2c58');
    grad.addColorStop(0.6, '#111d40');
    grad.addColorStop(1, '#0a1230');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 远处楼影
    g.fillStyle = '#0b1430';
    for (let i = 0; i < 6; i++) {
      const bw = w * (0.12 + hash(i * 7.3) * 0.12), bh = h * (0.22 + hash(i * 3.1 + 2) * 0.3);
      g.fillRect(i * w / 6, h - bh, bw, bh);
      g.fillStyle = 'rgba(255,214,150,.7)';
      for (let k = 0; k < 3; k++) if (hash(i * 11 + k * 5) > 0.45) g.fillRect(i * w / 6 + 8 + k * 14, h - bh + 12 + k * 16, 7, 9);
      g.fillStyle = '#0b1430';
    }
    // 路灯暖光
    const lx = w * 0.72, ly = h * 0.32;
    const rad = g.createRadialGradient(lx, ly, 0, lx, ly, w * 0.42);
    rad.addColorStop(0, 'rgba(255,214,150,.85)');
    rad.addColorStop(0.25, 'rgba(255,190,110,.35)');
    rad.addColorStop(1, 'rgba(255,180,100,0)');
    g.fillStyle = rad; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe6b8'; g.beginPath(); g.arc(lx, ly, 9, 0, TAU); g.fill();
    // 路面
    g.fillStyle = '#16224a'; g.fillRect(0, h * 0.78, w, h * 0.22);
    g.fillStyle = 'rgba(255,200,130,.35)'; g.fillRect(lx - 12, h * 0.78, 24, h * 0.22);
    g.fillStyle = 'rgba(220,232,255,.5)'; g.fillRect(0, h * 0.78, w, 5);
    // 雨丝
    g.strokeStyle = 'rgba(186,214,255,.5)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const sx = hash(i * 13.7) * w, sy = hash(i * 7.1 + 3) * h * 0.85, len = 10 + hash(i * 3.3) * 16;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - len * 0.28, sy + len); g.stroke();
    }
  });
}

// 欢迎地垫（256 × 96）
export function makeMat() {
  return canvasOf(256, 96, (g, w, h) => {
    g.fillStyle = '#cf5a4a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffe7c4'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#fff0d6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 36px ${FONT}`; g.fillText('欢 迎 光 临', w / 2, h / 2 + 2);
  });
}

// 挂钟（128 × 128）
export function makeClock() {
  return canvasOf(128, 128, (g, w, h) => {
    const cx = 64, cy = 64;
    g.fillStyle = '#2d3852'; g.beginPath(); g.arc(cx, cy, 62, 0, TAU); g.fill();
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(cx, cy, 54, 0, TAU); g.fill();
    g.strokeStyle = '#2d3852'; g.lineWidth = 4; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.lineTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50); g.stroke();
    }
    // 10:10
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 24, cy - 16); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 22, cy - 26); g.stroke();
    g.fillStyle = '#e4574f'; g.beginPath(); g.arc(cx, cy, 5, 0, TAU); g.fill();
  });
}

// 海报（160 × 220），kind: 0 关东煮 / 1 雨夜电台 / 2 热咖啡
export function makePoster(kind) {
  const sets = [
    { bg: '#fff1d6', fg: '#b0471f', title: '关东煮', sub: 'ODEN · 热腾腾', icon: '#e9a04e' },
    { bg: '#e7f4ff', fg: '#2b5f92', title: '雨夜电台', sub: 'FM 24.0', icon: '#4f8fd0' },
    { bg: '#f3e8ff', fg: '#5b3a99', title: '热咖啡', sub: 'HOT COFFEE', icon: '#a06f4a' },
  ];
  const s = sets[kind % sets.length];
  return canvasOf(160, 220, (g, w, h) => {
    g.fillStyle = s.bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = s.fg; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 1) {
      // 收音机
      g.fillStyle = s.icon; rr(g, 34, 48, 92, 56, 8); g.fill();
      g.fillStyle = s.bg; g.beginPath(); g.arc(58, 76, 15, 0, TAU); g.fill();
      g.fillStyle = s.fg; g.beginPath(); g.arc(58, 76, 6, 0, TAU); g.fill();
      g.fillRect(84, 62, 32, 7); g.fillRect(84, 78, 32, 6);
    } else if (kind === 2) {
      g.fillStyle = s.icon; rr(g, 48, 58, 64, 50, 8); g.fill();
      g.fillStyle = s.bg; rr(g, 40, 66, 22, 20, 5); g.fill();
      g.strokeStyle = s.icon; g.lineWidth = 5;
      g.beginPath(); g.moveTo(80, 54); g.quadraticCurveTo(90, 42, 80, 32); g.stroke();
      g.beginPath(); g.moveTo(96, 54); g.quadraticCurveTo(106, 42, 96, 32); g.stroke();
    } else {
      g.fillStyle = s.icon; g.beginPath(); g.ellipse(80, 80, 40, 20, 0, 0, TAU); g.fill();
      g.strokeStyle = '#b06a34'; g.lineWidth = 5;
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(80 + i * 16, 76); g.lineTo(80 + i * 20, 52); g.stroke(); }
    }
    g.fillStyle = s.fg; g.font = `800 30px ${FONT}`; g.fillText(s.title, w / 2, 140);
    g.font = `700 14px ${FONT}`; g.fillStyle = s.icon; g.fillText(s.sub, w / 2, 172);
  });
}

// 空调外机顶面（128 × 128）
export function makeAcTop() {
  return canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#b7c2d6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#95a2bb'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#8e9db8'; g.beginPath(); g.arc(56, 64, 38, 0, TAU); g.fill();
    g.strokeStyle = '#6c7b96'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      g.beginPath(); g.moveTo(56 + Math.cos(a) * 34, 64 + Math.sin(a) * 34); g.lineTo(56 - Math.cos(a) * 34, 64 - Math.sin(a) * 34); g.stroke();
    }
    g.fillStyle = '#d5dcea'; g.beginPath(); g.arc(56, 64, 9, 0, TAU); g.fill();
    for (const [sx, sy] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { g.fillStyle = '#8a98b2'; g.beginPath(); g.arc(sx, sy, 4, 0, TAU); g.fill(); }
  });
}

// 店内横幅（512 × 96）
export function makeBanner() {
  return canvasOf(512, 96, (g, w, h) => {
    g.fillStyle = '#2e8b6b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8b04a'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.fillStyle = '#fff6e0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 42px ${FONT}`; g.fillText('雨夜便利店 · 24H', w / 2, h / 2 - 2);
  });
}

// 人行横道标志牌（128 × 128）
export function makeCrossSign() {
  return canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#2f63c8'; rr(g, 2, 2, w - 4, h - 4, 14); g.fill();
    g.strokeStyle = '#eaf1ff'; g.lineWidth = 5; rr(g, 9, 9, w - 18, h - 18, 9); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(64, 20); g.lineTo(110, 100); g.lineTo(18, 100); g.closePath(); g.fill();
    g.fillStyle = '#1b2748';
    g.beginPath(); g.arc(64, 48, 8, 0, TAU); g.fill();
    g.fillRect(58, 58, 12, 24);
    g.lineWidth = 6; g.strokeStyle = '#1b2748'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(64, 80); g.lineTo(52, 98); g.stroke();
    g.beginPath(); g.moveTo(64, 80); g.lineTo(78, 96); g.stroke();
    g.beginPath(); g.moveTo(58, 64); g.lineTo(46, 78); g.stroke();
    g.beginPath(); g.moveTo(70, 64); g.lineTo(84, 74); g.stroke();
  });
}

// 暖光小窗（酒馆窗户等，横向）
export function makeLitWindow(cols = 2, rows = 2) {
  return canvasOf(192, 160, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffe6ae'); grad.addColorStop(1, '#ffc36e');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 窗内暖色小物剪影
    g.fillStyle = 'rgba(150,80,40,.4)';
    g.fillRect(18, h * 0.6, 30, h * 0.4);
    g.fillRect(w - 62, h * 0.5, 44, h * 0.5);
    g.beginPath(); g.arc(w * 0.5, h * 0.52, 16, 0, TAU); g.fill();
    const frame = '#3a2a44';
    g.fillStyle = frame;
    for (let i = 0; i <= cols; i++) g.fillRect((i * w) / cols - 5, 0, 10, h);
    for (let j = 0; j <= rows; j++) g.fillRect(0, (j * h) / rows - 5, w, 10);
    g.strokeStyle = '#2a2036'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  });
}

// 小灯箱牌「24H 便利店」（224 × 96）
export function makeSmallSign() {
  return canvasOf(224, 96, (g, w, h) => {
    g.fillStyle = '#fff6e2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2e8b6b'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#1e4f45'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 28px ${FONT}`; g.fillText('24H 便利店', w / 2, h / 2 + 2);
  });
}

// 收银机小屏（160 × 96）
export function makePosScreen() {
  return canvasOf(160, 96, (g, w, h) => {
    g.fillStyle = '#16223c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7fe3ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 40px "Segoe UI", ${FONT}`; g.fillText('¥ 24', w / 2, 40);
    g.fillStyle = 'rgba(127,227,255,.6)'; g.fillRect(20, 70, w - 40, 6);
  });
}


// 橱窗暖光陈列（480 × 240，无门，供便利店外立面两侧橱窗）
export function makeWindowDisplay() {
  return canvasOf(480, 240, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffe9b8');
    bg.addColorStop(0.55, '#ffd98f');
    bg.addColorStop(1, '#f2b968');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // 吊灯光晕
    for (const lx of [80, 240, 400]) {
      const rad = g.createRadialGradient(lx, 30, 0, lx, 30, 84);
      rad.addColorStop(0, 'rgba(255,248,214,.95)');
      rad.addColorStop(0.4, 'rgba(255,232,170,.4)');
      rad.addColorStop(1, 'rgba(255,225,150,0)');
      g.fillStyle = rad; g.fillRect(lx - 84, 0, 168, 130);
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(lx, 30, 7, 0, TAU); g.fill();
      g.fillStyle = '#2e6f62';
      g.fillRect(lx - 2, 0, 4, 18);
      g.fillRect(lx - 14, 16, 28, 6);
    }
    // 货架横板与商品
    const shelves = [96, 144, 192, 232];
    for (let row = 0; row < 3; row++) {
      const baseY = shelves[row + 1] - 3;
      let x = 6, i = 0;
      while (x < w - 12) {
        const bw = 12 + Math.floor(hash(row * 41 + i * 7) * 8);
        const bh = 24 + Math.floor(hash(row * 23 + i * 11) * 16);
        const col = CAN_COLORS[Math.floor(hash(row * 61 + i * 13) * CAN_COLORS.length)];
        g.fillStyle = col;
        rr(g, x, baseY - bh, bw, bh, 3); g.fill();
        g.fillStyle = 'rgba(255,255,255,.72)';
        g.fillRect(x + 2, baseY - bh * 0.62, bw - 4, bh * 0.24);
        g.fillStyle = 'rgba(20,26,44,.14)';
        g.fillRect(x + bw - 2, baseY - bh, 2, bh);
        x += bw + 3 + Math.floor(hash(row * 9 + i * 5) * 4);
        i++;
      }
    }
    for (const y of shelves) {
      g.fillStyle = '#c98b3f'; g.fillRect(0, y, w, 5);
      g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(0, y, w, 1.6);
    }
    const floor = g.createLinearGradient(0, 198, 0, h);
    floor.addColorStop(0, 'rgba(240,180,100,0)');
    floor.addColorStop(1, 'rgba(232,160,74,.8)');
    g.fillStyle = floor; g.fillRect(0, 198, w, h - 198);
  });
}

// 玻璃反光层（透明底 + 斜向高光条，供橱窗 / 自动门叠加）
export function makeGlassPane() {
  return canvasOf(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, 'rgba(206,228,255,.20)');
    bg.addColorStop(0.5, 'rgba(150,190,240,.06)');
    bg.addColorStop(1, 'rgba(190,222,255,.16)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 斜向高光条
    const streak = (x, wd, a) => {
      g.save();
      g.translate(x, 0);
      g.rotate(0.42);
      g.fillStyle = `rgba(230,242,255,${a})`;
      g.fillRect(0, -140, wd, h + 280);
      g.restore();
    };
    streak(58, 30, 0.16);
    streak(104, 9, 0.12);
    streak(206, 22, 0.10);
    // 边缘微亮（玻璃厚度感）
    g.strokeStyle = 'rgba(220,238,255,.22)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
}
