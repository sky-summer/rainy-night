// 雨夜便利店 · 程序化美术贴图库（Canvas 2D 生成，供三维渲染器贴到几何体上）
// 旧版等距立面与道具贴图（makeStoreFront 等）沿用原来的绘制代码，保证美术风格一致。
import { STORE_INTERIOR } from '/shared/world.js';

const TW2 = 32;
const TH2 = 16;
const Z = 46;
const TAU = Math.PI * 2;
const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Segoe UI", sans-serif';
const NUM_FONT = '"DIN Alternate", "Bahnschrift", "Segoe UI", "Microsoft YaHei", sans-serif';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function px(x, y, z = 0) { return [(x - y) * TW2, (x + y) * TH2 - z * Z]; }
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function poly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function makeTex(w, h, res = 2) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * res);
  c.height = Math.ceil(h * res);
  const x = c.getContext('2d');
  x.scale(res, res);
  return { c, x, w, h };
}
function paintBricks(g, w, h, { line = 'rgba(8,12,24,.28)', light = 'rgba(150,175,225,.055)', rowH = 11, brickW = 26, seed = 3 } = {}) {
  g.save();
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  let r = 0;
  for (let y = 0; y < h; y += rowH, r++) {
    g.fillStyle = line;
    g.fillRect(0, y, w, 1);
    const off = r % 2 ? brickW / 2 : 0;
    for (let x = -brickW + off; x < w; x += brickW) g.fillRect(x, y, 1, rowH);
    for (let k = 0; k < 2; k++) {
      const bi = Math.floor(hash(r * 13.1 + k * 5.7 + seed) * (w / brickW + 1));
      if (hash(r * 3.3 + bi * 7.1 + seed) > 0.4) {
        g.fillStyle = light;
        g.fillRect(off + bi * brickW + 1, y + 1, brickW - 2, rowH - 2);
      }
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 立面贴图（在“墙面本地坐标”里绘制，按竖向条带裁剪后贴到等距墙上）
// ---------------------------------------------------------------------------

function makeStoreFront() {
  const W = 448, H = 138;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#27314e'; g.fillRect(0, 0, W, H);
  for (let i = 1; i < 7; i++) { g.fillStyle = 'rgba(9,14,28,.25)'; g.fillRect(i * 64 - 1, 0, 2, H); }
  // 顶部招牌区
  let fg = g.createLinearGradient(0, 0, 0, 48);
  fg.addColorStop(0, '#253458'); fg.addColorStop(1, '#17213a');
  g.fillStyle = fg; g.fillRect(0, 0, W, 48);
  g.fillStyle = 'rgba(130,165,232,.36)'; g.fillRect(0, 0, W, 2.5);
  g.fillStyle = 'rgba(5,9,20,.55)'; g.fillRect(0, 44, W, 4);

  // 发光招牌
  g.save();
  g.shadowColor = 'rgba(125,218,255,.95)'; g.shadowBlur = 18;
  let sg = g.createLinearGradient(0, 8, 0, 41);
  sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#e6f7ff'); sg.addColorStop(1, '#c0e9ff');
  roundRect(g, 13, 8, 422, 32, 7); g.fillStyle = sg; g.fill();
  g.restore();
  roundRect(g, 13, 8, 422, 32, 7); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.stroke();
  let bg = g.createLinearGradient(0, 13, 0, 35);
  bg.addColorStop(0, '#23a8ee'); bg.addColorStop(1, '#0a6db8');
  roundRect(g, 22, 13, 54, 22, 7); g.fillStyle = bg; g.fill();
  g.fillStyle = '#ffffff'; g.font = `800 14px ${FONT}`; g.textAlign = 'center'; g.fillText('24H', 49, 25);
  g.fillStyle = '#0a2a4a'; g.font = `900 23px ${FONT}`; g.textAlign = 'left'; g.fillText('雨夜便利店', 88, 24.8);
  g.textAlign = 'right'; g.fillStyle = '#1f6fa2'; g.font = `800 8.5px ${FONT}`; g.fillText('OPEN ALL NIGHT', 424, 19.5);
  g.fillStyle = '#4c90b8'; g.font = `700 7px ${FONT}`; g.fillText('RAINY NIGHT MART · EST. 2026', 424, 31);

  // 橱窗底色
  g.fillStyle = '#141d34'; g.fillRect(0, 48, W, 90);

  function glassBay(x, y, w, h, r, inner) {
    g.save();
    roundRect(g, x, y, w, h, r); g.clip();
    inner(x, y, w, h);
    // 顶部阴影
    const sh = g.createLinearGradient(0, y, 0, y + 13);
    sh.addColorStop(0, 'rgba(8,14,30,.52)'); sh.addColorStop(1, 'rgba(8,14,30,0)');
    g.fillStyle = sh; g.fillRect(x, y, w, 13);
    // 玻璃反光
    g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(175,222,255,.13)';
    g.beginPath(); g.moveTo(x + w * 0.08, y + h); g.lineTo(x + w * 0.3, y); g.lineTo(x + w * 0.44, y); g.lineTo(x + w * 0.2, y + h); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x + w * 0.54, y + h); g.lineTo(x + w * 0.74, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.6, y + h); g.closePath(); g.fill();
    g.restore();
    g.restore();
    roundRect(g, x, y, w, h, r); g.strokeStyle = '#0d162c'; g.lineWidth = 4.5; g.stroke();
    roundRect(g, x - 1.5, y - 1.5, w + 3, h + 3, r + 1); g.strokeStyle = 'rgba(130,160,220,.22)'; g.lineWidth = 1; g.stroke();
  }

  const snacks = ['#ff6b6b', '#ffd166', '#5fd7c6', '#6fa8ff', '#f39ad9', '#ff9d55', '#b9e46a', '#f6f1e4', '#ff7f9e', '#8fdcff'];

  function shelfWindow(x, y, w, h, seed, poster) {
    let bg2 = g.createLinearGradient(0, y, 0, y + h);
    bg2.addColorStop(0, '#fff8df'); bg2.addColorStop(0.5, '#ffe7a8'); bg2.addColorStop(1, '#efb660');
    g.fillStyle = bg2; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(150,88,30,.28)'; g.fillRect(x, y, w, 8.5);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y + 8.5, w, 1.5);
    for (let row = 0; row < 4; row++) {
      const sy = y + 25 + row * 11.5;
      g.fillStyle = 'rgba(124,74,24,.42)'; g.fillRect(x + 2, sy + 7, w - 4, 2);
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 2, sy + 7, w - 4, 0.7);
      const n = 14;
      for (let i = 0; i < n; i++) {
        const hgt = 4.4 + hash(seed + row * 17 + i * 3.1) * 3.4;
        g.fillStyle = snacks[Math.floor(hash(seed + row * 31 + i * 7.7) * snacks.length)];
        roundRect(g, x + 4.5 + i * ((w - 9) / n), sy + 7 - hgt, (w - 9) / n - 1.6, hgt, 1); g.fill();
      }
    }
    if (poster) {
      roundRect(g, x + w - 38, y + 13, 31, 23, 3); g.fillStyle = 'rgba(210,60,48,.92)'; g.fill();
      g.fillStyle = '#fff2d6'; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.fillText(poster, x + w - 22.5, y + 25);
    }
  }

  // 左橱窗（零食饮料）
  glassBay(15, 57, 104, 66, 4, (x, y, w, h) => {
    shelfWindow(x, y, w, h, 1.7, '');
    g.fillStyle = '#fff'; g.globalAlpha = 0.85; g.font = `800 8px ${NUM_FONT}`; g.textAlign = 'left'; g.fillText('SNACKS · DRINKS', x + 5, y + 5.2); g.globalAlpha = 1;
    g.beginPath(); g.arc(x + w - 12, y + 9, 5.5, 0, TAU); g.fillStyle = 'rgba(12,120,190,.9)'; g.fill();
    g.fillStyle = '#fff'; g.font = `800 5.5px ${NUM_FONT}`; g.textAlign = 'center'; g.fillText('24', x + w - 12, y + 9.4);
  });

  // 自动门
  glassBay(131, 54, 90, 80, 4, (x, y, w, h) => {
    let dg = g.createLinearGradient(0, y, 0, y + h);
    dg.addColorStop(0, '#fffbea'); dg.addColorStop(0.45, '#ffeab5'); dg.addColorStop(1, '#ffd07b');
    g.fillStyle = dg; g.fillRect(x, y, w, h);
    // 天花板灯带
    g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x + 9, y + 5, 23, 3); g.fillRect(x + 52, y + 5, 25, 3);
    // 透视地砖
    g.beginPath(); g.moveTo(x + 2, y + 32); g.lineTo(x + w - 2, y + 32); g.lineTo(x + w - 2, y + h); g.lineTo(x + 2, y + h); g.closePath(); g.fillStyle = 'rgba(255,228,166,.5)'; g.fill();
    g.strokeStyle = 'rgba(182,118,48,.28)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + 6 + i * 20, y + h); g.lineTo(x + 28 + i * 8, y + 32); g.stroke(); }
    // 左侧货架
    g.fillStyle = 'rgba(150,88,32,.55)'; g.fillRect(x + 3, y + 13, 19, 33);
    for (let r = 0; r < 3; r++) {
      g.fillStyle = 'rgba(255,240,205,.55)'; g.fillRect(x + 5, y + 20 + r * 9, 15, 1.8);
      for (let i = 0; i < 4; i++) {
        const hgt = 4 + hash(r * 9 + i * 3.3) * 2.5;
        g.fillStyle = snacks[(r * 4 + i) % snacks.length];
        g.fillRect(x + 5.5 + i * 3.7, y + 20 + r * 9 - hgt, 2.8, hgt);
      }
    }
    // 收银台与店员
    g.fillStyle = 'rgba(72,96,128,.62)'; g.beginPath(); g.arc(x + 67, y + 15.5, 5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(236,246,255,.75)'; roundRect(g, x + 58, y + 19.5, 18, 12, 4); g.fill();
    g.fillStyle = 'rgba(215,120,80,.85)'; roundRect(g, x + 60, y + 23, 14, 10, 2); g.fill();
    g.fillStyle = '#bd7f3b'; g.fillRect(x + 56, y + 28, 29, 14);
    g.fillStyle = '#f5d6a0'; g.fillRect(x + 54, y + 26, 32, 4);
    // 关东煮小锅
    g.fillStyle = '#8b5a2a'; roundRect(g, x + 58, y + 22, 15, 4.5, 2); g.fill();
    // 欢迎地垫
    roundRect(g, x + 27, y + h - 16, 36, 12, 3); g.fillStyle = 'rgba(176,68,52,.68)'; g.fill();
    g.fillStyle = 'rgba(255,238,214,.9)'; g.font = `700 6px ${FONT}`; g.textAlign = 'center'; g.fillText('欢迎光临', x + 45, y + h - 9.6);
    // 门缝
    g.fillStyle = '#101a30'; g.fillRect(x + w / 2 - 2.4, y - 1, 4.8, h + 2);
    // 拉手
    g.fillStyle = '#eef5ff'; roundRect(g, x + w / 2 - 7.5, y + 37, 3, 17, 1.5); g.fill(); roundRect(g, x + w / 2 + 4.5, y + 37, 3, 17, 1.5); g.fill();
    // 24H 贴纸
    roundRect(g, x + 7, y + 9.5, 25, 12, 3); g.fillStyle = 'rgba(17,126,196,.94)'; g.fill();
    g.fillStyle = '#fff'; g.font = `800 8px ${NUM_FONT}`; g.textAlign = 'center'; g.fillText('24H', x + 19.5, y + 16);
  });

  // 中间热食橱窗
  glassBay(234, 58, 84, 65, 4, (x, y, w, h) => {
    let hg = g.createLinearGradient(0, y, 0, y + h);
    hg.addColorStop(0, '#3a2a24'); hg.addColorStop(0.45, '#7c4a2c'); hg.addColorStop(1, '#d68a3f');
    g.fillStyle = hg; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,210,130,.85)'; g.fillRect(x + 18, y + 4, 46, 2.5);
    // 暖柜
    roundRect(g, x + 8, y + 22, 42, 36, 3); g.fillStyle = '#2a1a14'; g.fill();
    g.strokeStyle = 'rgba(255,190,100,.65)'; g.lineWidth = 1.5; g.stroke();
    const warm = ['#ffb347', '#ff8c42', '#ffe08a', '#f25f5c', '#ffd166', '#f6bd60'];
    for (let r = 0; r < 3; r++) {
      g.fillStyle = 'rgba(255,220,160,.55)'; g.fillRect(x + 11, y + 33 + r * 9.5, 36, 1.5);
      for (let i = 0; i < 7; i++) {
        const hgt = 3.6 + hash(r * 11 + i * 2.9) * 2.8;
        g.fillStyle = warm[(r * 3 + i) % warm.length];
        roundRect(g, x + 12 + i * 4.9, y + 33 + r * 9.5 - hgt, 3.7, hgt, 1.2); g.fill();
      }
    }
    // 咖啡机
    roundRect(g, x + 56, y + 28, 21, 32, 3); g.fillStyle = '#20242f'; g.fill();
    roundRect(g, x + 59, y + 32, 15, 9, 1.5); g.fillStyle = '#4c5a72'; g.fill();
    g.fillStyle = '#ffbf4a'; g.beginPath(); g.arc(x + 62, y + 50, 1.8, 0, TAU); g.fill();
    g.fillStyle = '#62d8ff'; g.beginPath(); g.arc(x + 68, y + 50, 1.8, 0, TAU); g.fill();
    g.fillStyle = '#f2ece1'; roundRect(g, x + 63, y + 52, 7, 7, 1.5); g.fill();
    // 小海报
    roundRect(g, x + w - 25, y + 6, 20, 14, 2); g.fillStyle = '#fff3d7'; g.fill();
    g.fillStyle = '#9a3c2c'; g.font = `800 7.5px ${FONT}`; g.textAlign = 'center'; g.fillText('关东煮', x + w - 15, y + 13.3);
    // 热气
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + 16 + i * 9, y + 19); g.quadraticCurveTo(x + 19 + i * 9, y + 14, x + 15 + i * 9, y + 9); g.stroke(); }
  });

  // 右橱窗
  glassBay(328, 58, 100, 65, 4, (x, y, w, h) => {
    shelfWindow(x, y, w, h, 5.3, '新品');
    g.fillStyle = 'rgba(255,255,255,.8)'; g.font = `800 7.5px ${NUM_FONT}`; g.textAlign = 'left'; g.fillText('BENTO · ONIGIRI', x + 5, y + 5.6);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 5, y + 9, 30, 2);
  });

  // 窗台
  for (const [x, w] of [[15, 104], [234, 84], [328, 100]]) {
    g.fillStyle = '#121b32'; g.fillRect(x - 3, 122, w + 6, 11);
    g.fillStyle = 'rgba(130,165,230,.22)'; g.fillRect(x - 3, 122, w + 6, 1.5);
  }
  // 立柱高光
  for (const x of [123.5, 225.5, 322.5, 434]) {
    g.fillStyle = 'rgba(120,152,214,.16)'; g.fillRect(x - 1, 50, 2, 82);
    g.fillStyle = 'rgba(6,10,22,.32)'; g.fillRect(x + 1.5, 50, 1.4, 82);
  }
  // 底部踢脚
  g.fillStyle = '#111930'; g.fillRect(0, 133, 131, 5); g.fillRect(221, 133, 227, 5);
  g.fillStyle = 'rgba(120,150,210,.22)'; g.fillRect(0, 133, 131, 1.2); g.fillRect(221, 133, 227, 1.2);
  return c;
}

function makeStoreSide() {
  const W = 333, H = 138;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#1f2944'; g.fillRect(0, 0, W, H);
  paintBricks(g, W, H, { seed: 7 });
  // 顶部压顶
  let tg = g.createLinearGradient(0, 0, 0, 10); tg.addColorStop(0, '#44557a'); tg.addColorStop(1, '#2a3858');
  g.fillStyle = tg; g.fillRect(0, 0, W, 10);
  g.fillStyle = 'rgba(150,185,245,.28)'; g.fillRect(0, 0, W, 2);
  // 墙面污渍
  let st = g.createLinearGradient(0, 10, 0, 70); st.addColorStop(0, 'rgba(5,9,20,.4)'); st.addColorStop(1, 'rgba(5,9,20,0)');
  g.fillStyle = st; g.fillRect(0, 10, W, 60);
  // 排水管
  g.fillStyle = '#33425f'; g.fillRect(25, 8, 8, H - 8);
  g.fillStyle = 'rgba(160,190,245,.28)'; g.fillRect(26.5, 8, 2, H - 8);
  g.fillStyle = '#1a243c'; g.fillRect(23, 36, 12, 3); g.fillRect(23, 96, 12, 3);
  // 排风格栅
  roundRect(g, 78, 34, 52, 24, 3); g.fillStyle = '#16203a'; g.fill();
  g.strokeStyle = '#3b4d70'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(130,160,220,.25)'; g.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84, 40 + i * 4.5); g.lineTo(124, 40 + i * 4.5); g.stroke(); }
  // 后门
  roundRect(g, 206, 50, 72, 82, 3); g.fillStyle = '#18223a'; g.fill();
  g.strokeStyle = '#3d4d6f'; g.lineWidth = 3; g.stroke();
  roundRect(g, 214, 60, 56, 30, 2); g.fillStyle = '#263654'; g.fill();
  let wg = g.createLinearGradient(0, 60, 0, 90); wg.addColorStop(0, '#f6c983'); wg.addColorStop(1, '#c98342');
  roundRect(g, 217, 63, 50, 24, 1.5); g.fillStyle = wg; g.fill();
  g.fillStyle = 'rgba(40,30,26,.55)'; g.fillRect(241.5, 63, 1.6, 24);
  g.fillStyle = '#3b4c6d'; g.fillRect(214, 98, 56, 26);
  g.fillStyle = 'rgba(140,170,230,.3)'; g.fillRect(214, 98, 56, 1.5);
  g.fillStyle = '#c8d6f0'; roundRect(g, 269, 96, 3, 12, 1.5); g.fill();
  // 小壁灯
  roundRect(g, 292, 60, 12, 7, 3); g.fillStyle = '#3d4c6e'; g.fill();
  let lampG = g.createRadialGradient(298, 70, 0, 298, 70, 26); lampG.addColorStop(0, 'rgba(255,214,140,.55)'); lampG.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = lampG; g.fillRect(270, 44, 56, 56);
  g.fillStyle = '#ffe1a6'; g.beginPath(); g.arc(298, 68, 3, 0, TAU); g.fill();
  // 底部
  g.fillStyle = '#121a2e'; g.fillRect(0, H - 7, W, 7);
  return c;
}

function makeSideFront() {
  const W = 349, H = 163;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#232d4a'; g.fillRect(0, 0, W, H);
  paintBricks(g, W, H, { seed: 11 });
  let tg = g.createLinearGradient(0, 0, 0, 11); tg.addColorStop(0, '#48597e'); tg.addColorStop(1, '#2d3c5e');
  g.fillStyle = tg; g.fillRect(0, 0, W, 11);
  g.fillStyle = 'rgba(155,190,248,.3)'; g.fillRect(0, 0, W, 2);
  let st = g.createLinearGradient(0, 11, 0, 72); st.addColorStop(0, 'rgba(4,8,18,.45)'); st.addColorStop(1, 'rgba(4,8,18,0)');
  g.fillStyle = st; g.fillRect(0, 11, W, 60);

  // 卷帘门
  roundRect(g, 9, 88, 106, 68, 3); g.fillStyle = '#141c31'; g.fill();
  g.strokeStyle = '#3d4e72'; g.lineWidth = 3; g.stroke();
  g.save(); roundRect(g, 12, 91, 100, 62, 2); g.clip();
  g.fillStyle = '#1c2740'; g.fillRect(12, 91, 100, 62);
  for (let y = 92; y < 154; y += 5.2) {
    g.fillStyle = 'rgba(150,180,235,.11)'; g.fillRect(12, y, 100, 1.3);
    g.fillStyle = 'rgba(4,8,18,.36)'; g.fillRect(12, y + 3.6, 100, 1.4);
  }
  g.restore();
  g.fillStyle = '#8b9bbd'; roundRect(g, 52, 139, 20, 4, 2); g.fill();

  // 暖光酒馆霓虹窗
  g.save();
  g.shadowColor = 'rgba(255,164,58,.95)'; g.shadowBlur = 26;
  let ng = g.createLinearGradient(0, 26, 0, 128);
  ng.addColorStop(0, '#ffd978'); ng.addColorStop(0.48, '#ffb347'); ng.addColorStop(1, '#ff9132');
  roundRect(g, 126, 26, 158, 102, 9); g.fillStyle = ng; g.fill();
  g.restore();
  roundRect(g, 126, 26, 158, 102, 9); g.strokeStyle = '#ffe9b0'; g.lineWidth = 2.6; g.stroke();
  roundRect(g, 133, 33, 144, 88, 5); g.strokeStyle = 'rgba(118,52,8,.38)'; g.lineWidth = 1.5; g.stroke();
  // 霓虹窗内：两行简体大字
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,247,220,.34)'; g.font = `900 31px ${FONT}`;
  g.fillText('深夜', 205, 58.5); g.fillText('酒馆', 205, 90.5);
  g.fillStyle = '#4b1e07'; g.font = `900 31px ${FONT}`;
  g.fillText('深夜', 205, 57); g.fillText('酒馆', 205, 89);
  // 两侧小装饰
  g.strokeStyle = 'rgba(100,40,8,.42)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(143, 46); g.lineTo(143, 101); g.moveTo(267, 46); g.lineTo(267, 101); g.stroke();
  g.fillStyle = 'rgba(95,38,8,.55)'; g.beginPath(); g.arc(143, 46, 2.6, 0, TAU); g.fill(); g.beginPath(); g.arc(143, 101, 2.6, 0, TAU); g.fill();
  g.beginPath(); g.arc(267, 46, 2.6, 0, TAU); g.fill(); g.beginPath(); g.arc(267, 101, 2.6, 0, TAU); g.fill();
  g.fillStyle = 'rgba(86,34,8,.65)'; g.font = `800 7.5px ${NUM_FONT}`; g.fillText('LATE NIGHT · HOT WINE', 205, 112);
  // 窗台
  g.fillStyle = '#3a486a'; g.fillRect(120, 128, 170, 5);
  g.fillStyle = 'rgba(255,220,160,.4)'; g.fillRect(120, 128, 170, 1.3);

  // 纸灯笼
  g.strokeStyle = '#2a1b12'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(307, 22); g.lineTo(307, 48); g.stroke();
  g.save(); g.shadowColor = 'rgba(255,104,56,.95)'; g.shadowBlur = 18;
  let lg = g.createRadialGradient(304, 58, 2, 307, 62, 15); lg.addColorStop(0, '#ffcf7a'); lg.addColorStop(0.55, '#ff7c42'); lg.addColorStop(1, '#d94322');
  g.fillStyle = lg; g.beginPath(); g.ellipse(307, 63, 10.5, 13.5, 0, 0, TAU); g.fill(); g.restore();
  g.fillStyle = '#ffd48a'; roundRect(g, 301, 49, 12, 3.5, 1.5); g.fill(); roundRect(g, 302, 75.5, 10, 3.5, 1.5); g.fill();
  g.strokeStyle = 'rgba(120,30,10,.4)'; g.lineWidth = 1;
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(307, 63, 6 + i * 2.3 + 2.3, 12, 0, 0, TAU); g.stroke(); }
  g.fillStyle = '#ffc857'; g.fillRect(306, 79, 2, 9);
  g.fillStyle = '#2c3b5c'; roundRect(g, 296, 92, 22, 28, 3); g.fill();
  g.fillStyle = '#ffcf6b'; g.beginPath(); g.arc(307, 106, 2.4, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,205,120,.35)'; g.fillRect(301, 98, 12, 2);

  // 底部
  g.fillStyle = '#11192c'; g.fillRect(0, H - 8, W, 8);
  g.fillStyle = 'rgba(130,160,220,.22)'; g.fillRect(0, H - 8, W, 1.2);
  return c;
}

function makeSideSide() {
  const W = 314, H = 163;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#1c2640'; g.fillRect(0, 0, W, H);
  paintBricks(g, W, H, { seed: 19 });
  let tg = g.createLinearGradient(0, 0, 0, 11); tg.addColorStop(0, '#3c4c70'); tg.addColorStop(1, '#26334f');
  g.fillStyle = tg; g.fillRect(0, 0, W, 11);
  g.fillStyle = 'rgba(150,185,245,.25)'; g.fillRect(0, 0, W, 2);
  let st = g.createLinearGradient(0, 11, 0, 90); st.addColorStop(0, 'rgba(4,8,18,.5)'); st.addColorStop(1, 'rgba(4,8,18,0)');
  g.fillStyle = st; g.fillRect(0, 11, W, 80);
  // 排水管
  for (const x of [20, 286]) {
    g.fillStyle = '#303f5c'; g.fillRect(x, 8, 7, H - 8);
    g.fillStyle = 'rgba(155,185,240,.25)'; g.fillRect(x + 1.4, 8, 1.8, H - 8);
    g.fillStyle = '#162038'; g.fillRect(x - 2, 50, 11, 3); g.fillRect(x - 2, 112, 11, 3);
  }
  // 空调外机
  roundRect(g, 52, 58, 74, 44, 4); g.fillStyle = '#28344f'; g.fill();
  g.strokeStyle = '#485b80'; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = '#1b243c'; g.beginPath(); g.arc(104, 80, 15, 0, TAU); g.fill();
  g.strokeStyle = '#46587c'; g.lineWidth = 2; g.stroke();
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.5;
    g.beginPath(); g.moveTo(104, 80); g.lineTo(104 + Math.cos(a) * 12, 80 + Math.sin(a) * 12); g.stroke();
  }
  g.fillStyle = '#53678f'; g.beginPath(); g.arc(104, 80, 2.5, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(150,180,235,.28)'; g.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(59, 68 + i * 5); g.lineTo(82, 68 + i * 5); g.stroke(); }
  g.fillStyle = '#19233b'; g.fillRect(58, 102, 7, 10); g.fillRect(114, 102, 7, 10);
  g.fillStyle = '#10182a'; g.fillRect(46, 111, 24, 4);
  // 小暖窗
  roundRect(g, 166, 66, 60, 42, 3); g.fillStyle = '#2c3a59'; g.fill();
  g.save(); g.shadowColor = 'rgba(255,175,85,.7)'; g.shadowBlur = 12;
  let wg = g.createLinearGradient(0, 70, 0, 104); wg.addColorStop(0, '#ffd58d'); wg.addColorStop(1, '#dd8e45');
  g.fillStyle = wg; g.fillRect(171, 71, 50, 32); g.restore();
  g.fillStyle = '#3a2a22'; g.fillRect(195, 71, 2.2, 32); g.fillRect(171, 85.6, 50, 2.2);
  g.fillStyle = 'rgba(90,50,26,.5)'; g.beginPath(); g.moveTo(172, 71); g.lineTo(184, 71); g.lineTo(176, 103); g.lineTo(172, 103); g.closePath(); g.fill();
  g.fillStyle = '#44567a'; g.fillRect(162, 108, 68, 4.5);
  g.fillStyle = 'rgba(160,190,245,.3)'; g.fillRect(162, 108, 68, 1.2);
  // 强弱电箱
  roundRect(g, 240, 42, 24, 32, 3); g.fillStyle = '#2a3753'; g.fill(); g.strokeStyle = '#465a80'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#d2a44c'; g.beginPath(); g.arc(252, 52, 2, 0, TAU); g.fill();
  // 底部
  g.fillStyle = '#101828'; g.fillRect(0, H - 8, W, 8);
  g.fillStyle = 'rgba(130,160,220,.2)'; g.fillRect(0, H - 8, W, 1.2);
  return c;
}

function makeVending(kind) {
  const W = 56, H = 72;
  const { c, x: g } = makeTex(W, H, 3);
  g.textBaseline = 'middle';
  const red = kind === 'red';
  roundRect(g, 0, 0, W, H, 4); g.fillStyle = red ? '#d63c44' : '#e8f3ff'; g.fill();
  let bg = g.createLinearGradient(0, 0, 0, H);
  if (red) { bg.addColorStop(0, '#ec5a5d'); bg.addColorStop(0.5, '#cf3540'); bg.addColorStop(1, '#a52330'); }
  else { bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.55, '#e3f1ff'); bg.addColorStop(1, '#b8d5f5'); }
  roundRect(g, 0.5, 0.5, W - 1, H - 1, 4); g.fillStyle = bg; g.fill();
  // 顶栏
  roundRect(g, 4, 4, W - 8, 10, 2.5); g.fillStyle = red ? '#7e1822' : '#1f70d2'; g.fill();
  g.fillStyle = '#fff'; g.font = `800 8px ${NUM_FONT}`; g.textAlign = 'center';
  g.fillText(red ? 'DRINK' : 'ICE', W / 2, 9.3);
  // 展示窗
  roundRect(g, 5, 17, 46, 29, 2.5); g.fillStyle = red ? '#f7fcff' : '#aee3ff'; g.fill();
  g.strokeStyle = red ? 'rgba(80,18,24,.5)' : 'rgba(30,80,140,.4)'; g.lineWidth = 1.2; g.stroke();
  const cans = red
    ? ['#ff6b6b', '#ffd166', '#4fc7e8', '#9be36d', '#ff9a5c', '#f4f0e8', '#e36bb0', '#5c8cff']
    : ['#ffd166', '#ff8fab', '#7fe3ff', '#b3f0b0', '#fff0c2', '#ffb26b', '#d4b8ff', '#7cc8ff'];
  for (let r = 0; r < 3; r++) {
    g.fillStyle = 'rgba(40,60,100,.25)'; g.fillRect(6.5, 23.2 + r * 8.8, 43, 1.2);
    for (let i = 0; i < 7; i++) {
      const hgt = 5.6 + hash(r * 7 + i * 3.1 + (red ? 0 : 20)) * 1.8;
      g.fillStyle = cans[(r * 3 + i) % cans.length];
      roundRect(g, 8 + i * 5.9, 23.2 + r * 8.8 - hgt, 4.2, hgt, 1.2); g.fill();
    }
  }
  g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(255,255,255,.4)';
  g.beginPath(); g.moveTo(10, 46); g.lineTo(20, 17); g.lineTo(26, 17); g.lineTo(16, 46); g.closePath(); g.fill(); g.restore();
  // 取货口
  roundRect(g, 7, 52, 33, 9, 2); g.fillStyle = red ? '#5e121b' : '#1d4f8e'; g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(9, 54, 29, 1.2);
  // 按键与投币
  g.fillStyle = red ? '#7e1822' : '#1f5eb0'; roundRect(g, 43, 51, 9, 12, 2); g.fill();
  g.fillStyle = '#ffd166'; g.beginPath(); g.arc(47.5, 54.5, 1.4, 0, TAU); g.fill();
  g.fillStyle = '#dfe9fb'; g.fillRect(46.3, 57.5, 2.4, 4);
  // 底部文字
  g.fillStyle = red ? '#ffe1c4' : '#24558f'; g.font = `700 6.5px ${FONT}`; g.textAlign = 'left';
  g.fillText(red ? '冷饮 · COLD' : '冰品 · FROZEN', 7, 66.5);
  g.fillStyle = red ? 'rgba(255,255,255,.35)' : 'rgba(30,80,150,.25)'; g.fillRect(43, 66, 9, 2);
  return c;
}


// ===========================================================================
// 新版贴图：地面俯视图、室内、道具与通用光效（供 render.js 的三维场景使用）
// ===========================================================================

const PUDDLES = [
  [8.1, 16.85, 1.05, 0.42], [15.7, 17.3, 1.45, 0.48], [21.1, 15.05, 0.75, 0.3],
  [10.85, 12.65, 0.62, 0.3], [19.45, 12.4, 0.85, 0.36], [19.25, 20.15, 0.75, 0.26],
  [3.3, 15.8, 0.5, 0.26], [12.8, 3.55, 0.8, 0.26], [6.0, 11.3, 0.5, 0.24],
  [20.9, 17.8, 0.6, 0.26], [9.2, 18.95, 0.55, 0.2], [17.1, 15.2, 0.6, 0.24],
];

function makeSoftGlow(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.22, 'rgba(255,255,255,.66)');
  grd.addColorStop(0.5, 'rgba(255,255,255,.24)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeAwning() {
  // 便利店雨棚斜面：14 条青白相间条纹 7.0 × 0.74（世界格）
  const W = 560, H = 64;
  const { c, x: g } = makeTex(W, H, 2);
  const n = 14, sw = W / n;
  for (let i = 0; i < n; i++) {
    const teal = i % 2 === 0;
    g.fillStyle = teal ? '#2ea3b8' : '#f1e7cf';
    g.fillRect(i * sw, 0, sw + 0.6, H);
    const sg = g.createLinearGradient(0, 0, 0, H);
    sg.addColorStop(0, 'rgba(6,12,28,.46)');
    sg.addColorStop(0.42, 'rgba(6,12,28,.05)');
    sg.addColorStop(1, 'rgba(255,255,255,.18)');
    g.fillStyle = sg;
    g.fillRect(i * sw, 0, sw + 0.6, H);
    g.fillStyle = 'rgba(8,14,30,.22)';
    g.fillRect(i * sw, 0, 1, H);
  }
  g.fillStyle = 'rgba(8,14,30,.45)';
  g.fillRect(0, 0, W, 3);
  g.fillStyle = 'rgba(255,255,255,.32)';
  g.fillRect(0, H - 3, W, 3);
  return c;
}

function makeAwningValance() {
  // 雨棚外沿波浪垂边（透明底）
  const W = 560, H = 30;
  const { c, x: g } = makeTex(W, H, 2);
  const n = 14, sw = W / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 === 0 ? '#258fa4' : '#e2d7be';
    g.beginPath();
    g.moveTo(i * sw, 0);
    g.lineTo((i + 1) * sw + 0.5, 0);
    g.lineTo((i + 1) * sw + 0.5, H * 0.55);
    g.quadraticCurveTo(i * sw + sw / 2, H + 5, i * sw, H * 0.55);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(i * sw, 0, sw, 2.5);
  }
  return c;
}

// ------------------------------ 街道俯视地面 ------------------------------

function makeStreetGround() {
  const S = 64; // 每格像素（画布分辨率 1536 × 1408）
  const W = 24 * S, H = 22 * S;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = (x) => x * S, Y = (y) => y * S;

  const palette = {
    walk: ['#28324f', '#2c3756', '#25304c', '#2a3554'],
    south: ['#242e49', '#28324f', '#222b45', '#26304b'],
    back: ['#1a2239', '#1d263f', '#182036', '#1b243c'],
    road: ['#151b2e', '#181f34', '#141a2c', '#171d31'],
  };
  g.fillStyle = '#232c48';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 22; j++) {
      const cx = i + 0.5, cy = j + 0.5;
      let zone = 'walk';
      if (cy >= 14.08 && cy <= 18.52) zone = 'road';
      else if (cy > 18.52) zone = 'south';
      else if (cy < 4.3) zone = 'back';
      const h = hash(i * 37.7 + j * 91.3 + 5.1);
      g.fillStyle = palette[zone][Math.floor(h * 4)];
      g.fillRect(i * S, j * S, S + 0.5, S + 0.5);
      if (zone === 'walk' && h > 0.72) {
        g.fillStyle = 'rgba(150,190,255,.045)';
        g.fillRect(i * S, j * S, S, S);
      }
      if (h > 0.3) {
        const rg = g.createRadialGradient(
          i * S + S * hash(i * 3.1 + j * 7.7), j * S + S * hash(i * 5.3 + j * 1.9), 0,
          i * S + S / 2, j * S + S / 2, S * 0.8,
        );
        rg.addColorStop(0, 'rgba(255,255,255,.035)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.fillRect(i * S, j * S, S, S);
      }
    }
  }
  // 地砖缝
  g.strokeStyle = 'rgba(9,14,28,.34)';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i <= 24; i++) { g.moveTo(i * S, 0); g.lineTo(i * S, H); }
  for (let j = 0; j <= 22; j++) { g.moveTo(0, j * S); g.lineTo(W, j * S); }
  g.stroke();

  // 道路（y 14.08 ~ 18.52）
  const roadY0 = 14.08, roadY1 = 18.52;
  g.save();
  g.beginPath();
  g.rect(0, Y(roadY0), W, Y(roadY1 - roadY0));
  g.clip();
  const rg = g.createLinearGradient(0, Y(roadY0), 0, Y(roadY1));
  rg.addColorStop(0, '#1b2238');
  rg.addColorStop(0.5, '#171d31');
  rg.addColorStop(1, '#1a2036');
  g.fillStyle = rg;
  g.fillRect(0, Y(roadY0), W, Y(roadY1 - roadY0));
  for (let k = 0; k < 1100; k++) {
    g.fillStyle = `rgba(${140 + Math.floor(hash(k * 1.7) * 40)},${168 + Math.floor(hash(k * 2.9) * 28)},226,${(0.025 + hash(k * 4.1) * 0.05).toFixed(3)})`;
    g.fillRect(hash(k * 3.3) * W, Y(roadY0) + hash(k * 5.9) * Y(roadY1 - roadY0), 1 + hash(k * 7.1) * 2, 1.4);
  }
  // 车道虚线
  g.fillStyle = 'rgba(214,227,252,.55)';
  for (let x = 0.5; x < 24; x += 1.9) {
    if (x + 1.0 > 4.35 && x < 7.05) continue;
    g.fillRect(X(x), Y(16.23), X(1.0), Y(0.12));
  }
  // 边线
  g.fillStyle = 'rgba(205,220,248,.32)';
  g.fillRect(0, Y(14.42), W, Y(0.075));
  g.fillRect(0, Y(18.2), W, Y(0.075));
  // 停止线
  g.fillStyle = 'rgba(220,233,255,.58)';
  g.fillRect(X(7.12), Y(14.55), X(0.24), Y(16.18 - 14.55));
  // 导向箭头
  const arrow = (ax, ay, dir) => {
    g.fillStyle = 'rgba(212,226,252,.4)';
    g.fillRect(X(ax), Y(ay - 0.12), X(0.55 * dir), Y(0.24));
    g.beginPath();
    g.moveTo(X(ax + 0.55 * dir), Y(ay - 0.3));
    g.lineTo(X(ax + 1.02 * dir), Y(ay));
    g.lineTo(X(ax + 0.55 * dir), Y(ay + 0.3));
    g.closePath();
    g.fill();
  };
  arrow(14.6, 15.35, 1);
  arrow(11.4, 17.2, -1);
  // 斑马线
  for (let y = 14.42; y + 0.34 <= 18.22; y += 0.6) {
    g.fillStyle = 'rgba(223,235,255,.62)';
    g.fillRect(X(4.72), Y(y), X(2.0), Y(0.34));
  }
  g.fillStyle = 'rgba(16,24,46,.24)';
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.ellipse(X(4.8 + hash(k * 3.1) * 1.7), Y(14.5 + hash(k * 7.7 + 1.3) * 3.5), 18 * hash(k + 3), 9 * hash(k + 8), 0, 0, TAU);
    g.fill();
  }
  g.restore();

  // 路缘
  for (const [x0, x1] of [[0, 4.55], [6.86, 24]]) {
    g.fillStyle = '#4b5c7d';
    g.fillRect(X(x0), Y(14.06), X(x1 - x0), Y(0.2));
    g.fillRect(X(x0), Y(18.55), X(x1 - x0), Y(0.2));
    g.fillStyle = '#1a2239';
    g.fillRect(X(x0), Y(14.26), X(x1 - x0), Y(0.08));
    g.fillRect(X(x0), Y(18.47), X(x1 - x0), Y(0.08));
    g.fillStyle = 'rgba(150,185,245,.3)';
    g.fillRect(X(x0), Y(14.08), X(x1 - x0), 2);
    g.fillRect(X(x0), Y(18.57), X(x1 - x0), 2);
  }
  // 南侧小平台
  g.fillStyle = 'rgba(60,78,112,.42)';
  g.fillRect(X(4.55), Y(18.6), X(6.86 - 4.55), Y(0.46));

  // 停车位线
  const bay = { x0: 9.15, y0: 10.55, x1: 13.35, y1: 13.4 };
  g.fillStyle = 'rgba(222,235,255,.42)';
  const seg = (x, y, w, h) => g.fillRect(X(x), Y(y), X(w), Y(h));
  seg(bay.x0, bay.y0, bay.x1 - bay.x0, 0.07);
  seg(bay.x0, bay.y1 - 0.07, bay.x1 - bay.x0, 0.07);
  seg(bay.x0, bay.y0, 0.07, bay.y1 - bay.y0);
  seg(bay.x1 - 0.07, bay.y0, 0.07, bay.y1 - bay.y0);
  seg(bay.x0 + 0.07, 11.5, bay.x1 - bay.x0 - 0.14, 0.07);
  seg(bay.x0 + 0.07, 12.46, bay.x1 - bay.x0 - 0.14, 0.07);

  // 水洼
  for (const [x, y, rx, ry] of PUDDLES) {
    g.save();
    g.fillStyle = 'rgba(10,17,38,.58)';
    g.beginPath();
    g.ellipse(X(x), Y(y), rx * S, ry * S, 0, 0, TAU);
    g.fill();
    const pg = g.createLinearGradient(X(x - rx), Y(y - ry), X(x + rx), Y(y + ry));
    pg.addColorStop(0, 'rgba(96,144,220,.2)');
    pg.addColorStop(0.5, 'rgba(50,90,160,.06)');
    pg.addColorStop(1, 'rgba(160,200,255,.16)');
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(X(x), Y(y), rx * S * 0.92, ry * S * 0.9, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(165,205,255,.2)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(X(x), Y(y), rx * S * 0.92, ry * S * 0.9, 0, 0.15, Math.PI * 0.95);
    g.stroke();
    g.restore();
  }
  // 井盖
  for (const [mx, my, r, small] of [[14.9, 15.0, 0.34, false], [20.6, 19.35, 0.26, true]]) {
    g.save();
    g.beginPath();
    g.arc(X(mx), Y(my), r * S, 0, TAU);
    g.fillStyle = small ? '#1a2237' : '#202941';
    g.fill();
    g.strokeStyle = 'rgba(140,170,230,.32)';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(10,16,30,.6)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(X(mx), Y(my), r * S * 0.68, 0, TAU);
    g.stroke();
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.ellipse(X(mx + i * r * 0.28), Y(my), r * S * 0.07, r * S * 0.42, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }
  // 排水口
  for (const dx of [9.9, 14.2, 18.8]) {
    g.fillStyle = '#111829';
    g.fillRect(X(dx), Y(13.93), X(0.62), Y(0.17));
    g.strokeStyle = 'rgba(140,170,225,.24)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(X(dx + 0.08 + i * 0.11), Y(13.95));
      g.lineTo(X(dx + 0.08 + i * 0.11), Y(14.08));
      g.stroke();
    }
  }
  // 建筑底部 / 墙边环境阴影
  const sh = (x0, y0, x1, y1, a) => {
    const gr = g.createLinearGradient(0, Y(y0), 0, Y(y1));
    gr.addColorStop(0, `rgba(4,8,20,${a})`);
    gr.addColorStop(1, 'rgba(4,8,20,0)');
    g.fillStyle = gr;
    g.fillRect(X(x0), Y(y0), X(x1 - x0), Y(y1 - y0));
  };
  sh(8.2, 9.4, 15.8, 12.3, 0.45);
  sh(15.6, 9.8, 21.6, 11.5, 0.34);
  g.fillStyle = 'rgba(4,8,20,.5)';
  g.fillRect(X(8.3), Y(4.1), X(7.4), Y(5.4));
  g.fillRect(X(15.7), Y(4.8), X(5.8), Y(5.1));
  // 建筑投下的长影（北侧）
  g.fillStyle = 'rgba(4,8,20,.28)';
  g.fillRect(X(9.6), Y(2.6), X(5.8), Y(1.7));
  g.fillRect(X(16.6), Y(3.3), X(4.6), Y(1.6));

  // 湿地面反光
  g.save();
  g.globalCompositeOperation = 'screen';
  const streak = g.createLinearGradient(0, Y(14.4), 0, Y(18.3));
  streak.addColorStop(0, 'rgba(255,150,80,0)');
  streak.addColorStop(0.5, 'rgba(255,150,80,.06)');
  streak.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = streak;
  g.beginPath();
  g.moveTo(X(18.3), Y(14.4)); g.lineTo(X(19.6), Y(14.4));
  g.lineTo(X(18.8), Y(18.2)); g.lineTo(X(17.7), Y(18.2));
  g.closePath();
  g.fill();
  const streak2 = g.createLinearGradient(0, Y(9.6), 0, Y(13.8));
  streak2.addColorStop(0, 'rgba(120,200,255,.14)');
  streak2.addColorStop(1, 'rgba(120,200,255,0)');
  g.fillStyle = streak2;
  g.beginPath();
  g.moveTo(X(9.0), Y(9.6)); g.lineTo(X(14.6), Y(9.6));
  g.lineTo(X(13.6), Y(13.6)); g.lineTo(X(8.2), Y(13.4));
  g.closePath();
  g.fill();
  g.restore();
  return c;
}

// ------------------------------ 建筑外墙 / 屋顶 ------------------------------

function makeBackWall(wUnits, hUnits, opts = {}) {
  // 建筑的背面 / 侧面通用砖墙（360° 环绕时可见）
  const W = Math.round(wUnits * 64), H = Math.round(hUnits * 46);
  const { c, x: g } = makeTex(W, H, 2);
  const seed = opts.seed || 3;
  g.textBaseline = 'middle';
  g.fillStyle = '#1e2842';
  g.fillRect(0, 0, W, H);
  paintBricks(g, W, H, { seed, rowH: 9, brickW: 24 });
  // 顶部压顶
  const tg = g.createLinearGradient(0, 0, 0, 9);
  tg.addColorStop(0, '#43547b');
  tg.addColorStop(1, '#283757');
  g.fillStyle = tg;
  g.fillRect(0, 0, W, 9);
  g.fillStyle = 'rgba(150,185,245,.28)';
  g.fillRect(0, 0, W, 2);
  // 顶部霉渍
  let st = g.createLinearGradient(0, 9, 0, 62);
  st.addColorStop(0, 'rgba(5,9,20,.46)');
  st.addColorStop(1, 'rgba(5,9,20,0)');
  g.fillStyle = st;
  g.fillRect(0, 9, W, 53);
  // 排水管
  const pipes = opts.pipes || [Math.round(W * 0.1)];
  for (const px0 of pipes) {
    g.fillStyle = '#303f5d';
    g.fillRect(px0, 7, 6, H - 7);
    g.fillStyle = 'rgba(155,185,240,.26)';
    g.fillRect(px0 + 1.2, 7, 1.6, H - 7);
    g.fillStyle = '#162038';
    g.fillRect(px0 - 2, H * 0.38, 10, 3);
    g.fillRect(px0 - 2, H * 0.78, 10, 3);
  }
  // 排风格栅
  if (opts.vent !== false) {
    const vx = opts.ventX ?? Math.round(W * 0.36), vy = H * 0.3;
    roundRect(g, vx, vy, 44, 20, 3);
    g.fillStyle = '#16203a';
    g.fill();
    g.strokeStyle = '#3b4d70';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(130,160,220,.25)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(vx + 5, vy + 5 + i * 3.6);
      g.lineTo(vx + 39, vy + 5 + i * 3.6);
      g.stroke();
    }
  }
  // 暖光小窗
  if (opts.window) {
    const { x, y, w, h } = opts.window;
    roundRect(g, x - 3, y - 3, w + 6, h + 6, 3);
    g.fillStyle = '#2c3a59';
    g.fill();
    g.save();
    g.shadowColor = 'rgba(255,175,85,.75)';
    g.shadowBlur = 14;
    const wg = g.createLinearGradient(0, y, 0, y + h);
    wg.addColorStop(0, '#ffd994');
    wg.addColorStop(1, '#d98a44');
    g.fillStyle = wg;
    g.fillRect(x, y, w, h);
    g.restore();
    g.fillStyle = '#3a2a22';
    g.fillRect(x + w / 2 - 1.2, y, 2.4, h);
    g.fillRect(x, y + h * 0.46, w, 2.2);
    g.fillStyle = 'rgba(90,50,26,.42)';
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w * 0.28, y); g.lineTo(x + w * 0.14, y + h); g.lineTo(x, y + h);
    g.closePath();
    g.fill();
    g.fillStyle = '#44567a';
    g.fillRect(x - 4, y + h + 2, w + 8, 3.6);
  }
  // 后门
  if (opts.door) {
    const dx = opts.door === true ? Math.round(W * 0.62) : opts.door, dw = 46, dh = H * 0.62, dy = H - dh - 6;
    roundRect(g, dx, dy, dw, dh, 2);
    g.fillStyle = '#18223a';
    g.fill();
    g.strokeStyle = '#3d4d6f';
    g.lineWidth = 2.6;
    g.stroke();
    roundRect(g, dx + 6, dy + 8, dw - 12, 14, 1.5);
    g.fillStyle = '#263654';
    g.fill();
    g.fillStyle = 'rgba(255,205,130,.5)';
    g.fillRect(dx + 8, dy + 10, dw - 16, 10);
    g.fillStyle = '#c8d6f0';
    roundRect(g, dx + dw - 10, dy + dh * 0.5, 2.6, 9, 1.3);
    g.fill();
  }
  // 涂鸦式小标牌
  if (opts.plate) {
    const bx = opts.plate === true ? Math.round(W * 0.72) : opts.plate, by = H * 0.26;
    roundRect(g, bx, by, 38, 22, 3);
    g.fillStyle = '#2b3a5b';
    g.fill();
    g.strokeStyle = '#4a5e88';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = 'rgba(255,220,150,.75)';
    g.font = `800 8px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('配电箱', bx + 19, by + 11.5);
  }
  // 底部
  g.fillStyle = '#101828';
  g.fillRect(0, H - 7, W, 7);
  g.fillStyle = 'rgba(130,160,220,.2)';
  g.fillRect(0, H - 7, W, 1.2);
  return c;
}

function makeRoofTex(wUnits, dUnits, opts = {}) {
  const S = 64;
  const W = Math.round(wUnits * S), H = Math.round(dUnits * S);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const seed = opts.seed || 5;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#2f3a56');
  bg.addColorStop(0.5, '#2a3450');
  bg.addColorStop(1, '#242e48');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 防水卷材接缝
  g.strokeStyle = 'rgba(10,16,32,.35)';
  g.lineWidth = 1.4;
  for (let x = 56; x < W; x += 56) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, H - 8); g.stroke(); }
  for (let y = 48; y < H; y += 48) { g.beginPath(); g.moveTo(8, y); g.lineTo(W - 8, y); g.stroke(); }
  // 污渍与反光
  for (let k = 0; k < 16; k++) {
    const x = 12 + hash(k * 3.1 + seed) * (W - 24);
    const y = 12 + hash(k * 7.7 + seed * 2) * (H - 24);
    const r = 10 + hash(k * 5.3 + seed) * 26;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    if (k % 3 === 0) {
      rg.addColorStop(0, 'rgba(170,205,255,.09)');
      rg.addColorStop(1, 'rgba(170,205,255,0)');
    } else {
      rg.addColorStop(0, 'rgba(6,10,22,.28)');
      rg.addColorStop(1, 'rgba(6,10,22,0)');
    }
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 检修口
  const hx = opts.hatchX ?? W * 0.2, hy = opts.hatchY ?? H * 0.25;
  roundRect(g, hx, hy, 30, 26, 3);
  g.fillStyle = '#3a4664';
  g.fill();
  g.strokeStyle = 'rgba(150,180,235,.35)';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = 'rgba(10,16,32,.4)';
  g.fillRect(hx + 6, hy + 11, 18, 2);
  // 女儿墙边框
  g.lineWidth = 7;
  g.strokeStyle = '#44547a';
  g.strokeRect(3.5, 3.5, W - 7, H - 7);
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(165,195,250,.35)';
  g.strokeRect(1, 1, W - 2, H - 2);
  g.strokeStyle = 'rgba(6,10,22,.5)';
  g.strokeRect(8, 8, W - 16, H - 16);
  // 角落暖色反光（便利店灯牌照亮屋顶边）
  const lg = g.createLinearGradient(0, H, 0, H - 60);
  lg.addColorStop(0, opts.warm || 'rgba(255,190,110,.22)');
  lg.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = lg;
  g.fillRect(7, H - 60, W - 14, 53);
  return c;
}

// ------------------------------ 室内贴图 ------------------------------

function makeShopFloor() {
  const S = 64;
  const W = 12 * S, H = 8 * S;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#e9dcc4';
  g.fillRect(0, 0, W, H);
  const ts = 0.8 * S;
  for (let i = 0; i < W / ts; i++) {
    for (let j = 0; j < H / ts; j++) {
      const h = hash(i * 13.7 + j * 7.3 + 2.2);
      g.fillStyle = h > 0.5 ? '#f0e5d0' : '#e7d8bd';
      g.fillRect(i * ts, j * ts, ts + 0.5, ts + 0.5);
      if (h > 0.78) {
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.fillRect(i * ts + 3, j * ts + 3, ts * 0.4, 2.2);
      }
    }
  }
  g.strokeStyle = 'rgba(150,120,84,.3)';
  g.lineWidth = 1.4;
  g.beginPath();
  for (let x = 0; x <= W; x += ts) { g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = 0; y <= H; y += ts) { g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke();
  // 出口地垫
  g.save();
  roundRect(g, (6 - 0.95) * S, 6.86 * S, 1.9 * S, 0.74 * S, 10);
  g.fillStyle = '#b5483d';
  g.fill();
  g.strokeStyle = 'rgba(255,225,190,.65)';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = 'rgba(255,236,214,.94)';
  g.font = `700 ${0.28 * S}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('欢 迎 光 临', 6 * S, 7.23 * S);
  g.restore();
  // 货架 / 柜台底部的柔和落影
  g.save();
  g.shadowColor = 'rgba(72,46,22,.75)';
  g.shadowBlur = 18;
  g.shadowOffsetX = 6;
  g.shadowOffsetY = 8;
  g.fillStyle = 'rgba(72,46,22,.34)';
  for (const col of STORE_INTERIOR.colliders) {
    g.fillRect(col.x * S, col.y * S, col.w * S, col.d * S);
  }
  g.restore();
  // 墙边阴影
  const eg = g.createLinearGradient(0, 0, 26, 0);
  eg.addColorStop(0, 'rgba(80,50,26,.34)');
  eg.addColorStop(1, 'rgba(80,50,26,0)');
  g.fillStyle = eg;
  g.fillRect(0, 0, 26, H);
  g.save(); g.translate(W, 0); g.scale(-1, 1); g.fillStyle = eg; g.fillRect(0, 0, 26, H); g.restore();
  const tg = g.createLinearGradient(0, 0, 0, 30);
  tg.addColorStop(0, 'rgba(80,50,26,.4)');
  tg.addColorStop(1, 'rgba(80,50,26,0)');
  g.fillStyle = tg;
  g.fillRect(0, 0, W, 30);
  // 吊灯暖光
  g.save();
  g.globalCompositeOperation = 'screen';
  for (const [lx, ly] of [[2.6, 4.3], [6.1, 3.4], [9.2, 5.2], [6.0, 6.4], [10.2, 2.1]]) {
    const rg = g.createRadialGradient(lx * S, ly * S, 0, lx * S, ly * S, 3.0 * S);
    rg.addColorStop(0, 'rgba(255,246,220,.36)');
    rg.addColorStop(0.5, 'rgba(255,238,200,.12)');
    rg.addColorStop(1, 'rgba(255,238,200,0)');
    g.fillStyle = rg;
    g.fillRect((lx - 3) * S, (ly - 3) * S, 6 * S, 6 * S);
  }
  g.restore();
  // 暖色暗角
  const vg = g.createRadialGradient(W * 0.5, H * 0.48, H * 0.25, W * 0.5, H * 0.5, H * 0.9);
  vg.addColorStop(0, 'rgba(70,40,20,0)');
  vg.addColorStop(1, 'rgba(70,40,20,.32)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  return c;
}

function makeShopWall(wUnits, hUnits, opts = {}) {
  // 室内暖色墙面（带护墙板）
  const W = Math.round(wUnits * 64), H = Math.round(hUnits * 46);
  const { c, x: g } = makeTex(W, H, 2);
  const seed = opts.seed || 4;
  g.textBaseline = 'middle';
  // 上半墙：奶油色，顶部灯光渐亮
  let bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fbf0d8');
  bg.addColorStop(0.55, '#f3e2c2');
  bg.addColorStop(1, '#e9d3ae');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 细腻墙纸竖纹
  g.fillStyle = 'rgba(190,150,96,.11)';
  for (let x = 10; x < W; x += 22) g.fillRect(x, 0, 4, H);
  // 护墙板（底部约 0.95 世界单位）
  const wh = Math.round(0.95 * 46);
  const wg = g.createLinearGradient(0, H - wh, 0, H);
  wg.addColorStop(0, '#3a9aa0');
  wg.addColorStop(1, '#2a757d');
  g.fillStyle = wg;
  g.fillRect(0, H - wh, W, wh);
  // 护墙板竖条
  g.fillStyle = 'rgba(10,40,48,.24)';
  for (let x = 0; x < W; x += 26) g.fillRect(x, H - wh + 10, 2, wh - 10);
  g.fillStyle = 'rgba(255,255,255,.16)';
  for (let x = 3; x < W; x += 26) g.fillRect(x, H - wh + 10, 1.4, wh - 10);
  // 腰线
  g.fillStyle = '#f7ecd4';
  g.fillRect(0, H - wh - 5, W, 6);
  g.fillStyle = 'rgba(140,100,56,.35)';
  g.fillRect(0, H - wh + 1, W, 2);
  // 踢脚线
  g.fillStyle = '#1e3d50';
  g.fillRect(0, H - 7, W, 7);
  // 顶部灯槽阴影
  const tg = g.createLinearGradient(0, 0, 0, 16);
  tg.addColorStop(0, 'rgba(120,80,40,.3)');
  tg.addColorStop(1, 'rgba(120,80,40,0)');
  g.fillStyle = tg;
  g.fillRect(0, 0, W, 16);
  // 挂画 / 海报
  const posters = opts.posters || [];
  for (const p of posters) {
    const px0 = p.x * 64, py0 = (hUnits - p.z - p.h) * 46, pw = p.w * 64, ph = p.h * 46;
    g.save();
    g.shadowColor = 'rgba(90,60,30,.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    roundRect(g, px0, py0, pw, ph, 4);
    g.fillStyle = p.bg || '#fff6e2';
    g.fill();
    g.restore();
    roundRect(g, px0, py0, pw, ph, 4);
    g.strokeStyle = '#a9763f';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = p.fg || '#7a4a1e';
    g.textAlign = 'center';
    g.font = `800 ${Math.min(13, ph * 0.26)}px ${FONT}`;
    g.fillText(p.title, px0 + pw / 2, py0 + ph * 0.34);
    g.font = `700 ${Math.min(8.5, ph * 0.17)}px ${NUM_FONT}`;
    g.fillStyle = p.sub || '#b06a34';
    g.fillText(p.subtitle || '', px0 + pw / 2, py0 + ph * 0.66);
  }
  // 挂钟
  if (opts.clock) {
    const cx = opts.clock * 64, cy = H * 0.3, r = 19;
    g.fillStyle = '#fff7e6';
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = '#8a5a2c'; g.lineWidth = 3.4; g.stroke();
    g.fillStyle = '#6a4a2e';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath();
      g.arc(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, 1.2, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 2.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 6, cy - 8); g.stroke();
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 9, cy + 3); g.stroke();
    g.fillStyle = '#c8542e'; g.beginPath(); g.arc(cx, cy, 2, 0, TAU); g.fill();
  }
  // 高位置物架（装饰）
  if (opts.shelf) {
    const sy = (hUnits - 2.35) * 46, sx0 = opts.shelf.x0 * 64, sx1 = opts.shelf.x1 * 64;
    g.fillStyle = 'rgba(120,80,40,.28)';
    g.fillRect(sx0, sy, sx1 - sx0, 5);
    const cols = ['#e9a04a', '#74c4a8', '#e8786a', '#f2d06b', '#8fb2ec', '#f7f1e4', '#c7a1e8'];
    for (let x = sx0 + 8; x < sx1 - 12; x += 17) {
      const hh = 12 + hash(x * 1.7 + seed) * 9;
      g.fillStyle = cols[Math.floor(hash(x * 2.3 + seed) * cols.length)];
      roundRect(g, x, sy - hh, 12, hh, 2);
      g.fill();
    }
  }
  return c;
}

function makeShopFrontPiece(wUnits, opts = {}) {
  // 室内看到的前墙（玻璃橱窗 + 夜雨街景），wUnits 宽、3.2 高
  const W = Math.round(wUnits * 64), H = Math.round(3.2 * 46);
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 墙体
  const wg = g.createLinearGradient(0, 0, 0, H);
  wg.addColorStop(0, '#f8edd6');
  wg.addColorStop(1, '#ead8b8');
  g.fillStyle = wg;
  g.fillRect(0, 0, W, H);
  // 橱窗
  const wx = opts.winX ?? 26, ww = opts.winW ?? (W - 52);
  const wy = H * 0.2, wh = H * 0.56;
  g.save();
  roundRect(g, wx, wy, ww, wh, 4);
  g.clip();
  // 外面的雨夜
  const ng = g.createLinearGradient(0, wy, 0, wy + wh);
  ng.addColorStop(0, '#0f1a3a');
  ng.addColorStop(0.55, '#1a2b55');
  ng.addColorStop(1, '#243a68');
  g.fillStyle = ng;
  g.fillRect(wx, wy, ww, wh);
  // 街灯光晕与远处招牌
  for (const [lx, ly, r, col] of [[0.22, 0.3, 46, 'rgba(255,200,120,.4)'], [0.72, 0.24, 38, 'rgba(255,150,80,.34)'], [0.5, 0.72, 52, 'rgba(110,180,255,.22)']]) {
    const gx = wx + ww * lx, gy = wy + wh * ly;
    const rg = g.createRadialGradient(gx, gy, 0, gx, gy, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  // 雨丝
  g.strokeStyle = 'rgba(190,220,255,.32)';
  g.lineWidth = 1.3;
  for (let i = 0; i < 46; i++) {
    const rx = wx + hash(i * 3.7 + (opts.seed || 1)) * ww;
    const ry = wy + hash(i * 7.1 + 4) * wh;
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx - 3, ry + 13);
    g.stroke();
  }
  // 玻璃反光
  g.fillStyle = 'rgba(200,230,255,.1)';
  g.beginPath(); g.moveTo(wx + ww * 0.08, wy + wh); g.lineTo(wx + ww * 0.26, wy); g.lineTo(wx + ww * 0.38, wy); g.lineTo(wx + ww * 0.18, wy + wh); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(wx + ww * 0.56, wy + wh); g.lineTo(wx + ww * 0.72, wy); g.lineTo(wx + ww * 0.77, wy); g.lineTo(wx + ww * 0.61, wy + wh); g.closePath(); g.fill();
  g.restore();
  // 窗框
  roundRect(g, wx, wy, ww, wh, 4);
  g.strokeStyle = '#3b8e95';
  g.lineWidth = 7;
  g.stroke();
  roundRect(g, wx + 4, wy + 4, ww - 8, wh - 8, 3);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 2;
  g.stroke();
  if (opts.mullion) {
    g.fillStyle = '#3b8e95';
    g.fillRect(wx + ww / 2 - 3.5, wy, 7, wh);
  }
  // 窗台
  g.fillStyle = '#d9bf96';
  g.fillRect(wx - 8, wy + wh + 4, ww + 16, 6);
  g.fillStyle = 'rgba(120,80,40,.35)';
  g.fillRect(wx - 8, wy + wh + 10, ww + 16, 2);
  // 上方灯箱条：OPEN 24H
  g.fillStyle = '#2b5f92';
  roundRect(g, wx + ww * 0.18, 8, ww * 0.64, 18, 5);
  g.fill();
  g.fillStyle = '#eaf7ff';
  g.font = `800 11px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('RAINY NIGHT MART · OPEN 24H', wx + ww / 2, 17.6);
  // 底部护墙板
  const wh2 = Math.round(0.95 * 46);
  const bg2 = g.createLinearGradient(0, H - wh2, 0, H);
  bg2.addColorStop(0, '#3a9aa0');
  bg2.addColorStop(1, '#2a757d');
  g.fillStyle = bg2;
  g.fillRect(0, H - wh2, W, wh2);
  g.fillStyle = '#f7ecd4';
  g.fillRect(0, H - wh2 - 5, W, 6);
  g.fillStyle = '#1e3d50';
  g.fillRect(0, H - 7, W, 7);
  return c;
}

function makeDoorHeader() {
  const W = 122, H = 54;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#22385c';
  g.fillRect(0, 0, W, H);
  // 玻璃气窗透出的夜色
  const ng = g.createLinearGradient(0, 0, 0, H);
  ng.addColorStop(0, '#132048');
  ng.addColorStop(1, '#243b6a');
  g.fillStyle = ng;
  g.fillRect(6, 6, W - 12, H - 12);
  g.strokeStyle = 'rgba(180,212,255,.3)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const x = 8 + hash(i * 3.1) * (W - 16);
    g.beginPath(); g.moveTo(x, 8 + hash(i * 5.3) * 12); g.lineTo(x - 2, 24 + hash(i * 5.3) * 12); g.stroke();
  }
  g.fillStyle = '#2b5f92';
  roundRect(g, 28, 16, 66, 20, 5);
  g.fill();
  g.fillStyle = '#fff';
  g.font = `800 11px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('24H · 欢迎光临', W / 2, 27);
  return c;
}

// ------------------------------ 店内道具正面贴图 ------------------------------

const SNACK_COLORS = ['#ff6b6b', '#ffd166', '#5fd7c6', '#6fa8ff', '#f39ad9', '#ff9d55', '#b9e46a', '#f6f1e4', '#ff7f9e', '#8fdcff', '#c0a6ff', '#ffb347'];

function makeFridgeRow() {
  // 4 门玻璃冷柜：4.4 × 1.95 世界格
  const W = 440, H = 195;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 机身
  g.fillStyle = '#dfe8f2';
  g.fillRect(0, 0, W, H);
  // 顶部灯箱
  const hg = g.createLinearGradient(0, 0, 0, 34);
  hg.addColorStop(0, '#3d8fd6');
  hg.addColorStop(1, '#1c5d9e');
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 34);
  g.fillStyle = '#eaf7ff';
  g.font = `800 17px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('COLD DRINKS · 冷饮', W / 2, 18);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(0, 31, W, 2);
  // 四扇玻璃门
  const dw = (W - 20) / 4;
  for (let d = 0; d < 4; d++) {
    const x0 = 10 + d * dw + 5, y0 = 42, w = dw - 10, h = 128;
    g.save();
    roundRect(g, x0, y0, w, h, 4);
    g.clip();
    // 冷光内部
    const ig = g.createLinearGradient(0, y0, 0, y0 + h);
    ig.addColorStop(0, '#d9f6ff');
    ig.addColorStop(0.5, '#aee6ff');
    ig.addColorStop(1, '#7cc8ee');
    g.fillStyle = ig;
    g.fillRect(x0, y0, w, h);
    // 层架与饮料
    for (let r = 0; r < 4; r++) {
      const sy = y0 + 32 + r * 26;
      g.fillStyle = 'rgba(28,70,110,.4)';
      g.fillRect(x0 + 2, sy, w - 4, 2.4);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillRect(x0 + 2, sy, w - 4, 1);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const bh = 16 + hash(d * 17 + r * 7 + i * 3.3) * 5;
        const bw = (w - 14) / n - 2;
        g.fillStyle = SNACK_COLORS[Math.floor(hash(d * 5.1 + r * 13 + i * 7.7) * SNACK_COLORS.length)];
        roundRect(g, x0 + 7 + i * ((w - 14) / n), sy - bh, bw, bh, 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.fillRect(x0 + 8.5 + i * ((w - 14) / n), sy - bh + 3, bw - 4, 2);
        g.fillStyle = 'rgba(20,40,80,.28)';
        g.fillRect(x0 + 7 + i * ((w - 14) / n), sy - 3.5, bw, 2.2);
      }
    }
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath(); g.moveTo(x0 + w * 0.1, y0 + h); g.lineTo(x0 + w * 0.34, y0); g.lineTo(x0 + w * 0.46, y0); g.lineTo(x0 + w * 0.22, y0 + h); g.closePath(); g.fill();
    g.restore();
    // 门框
    roundRect(g, x0, y0, w, h, 4);
    g.strokeStyle = '#51657f';
    g.lineWidth = 3;
    g.stroke();
    // 把手
    g.fillStyle = '#f4f8ff';
    roundRect(g, x0 + w - 10, y0 + h * 0.42, 4, 26, 2);
    g.fill();
  }
  // 底部踢脚与散热格栅
  g.fillStyle = '#aebccd';
  g.fillRect(0, H - 20, W, 20);
  g.fillStyle = 'rgba(40,60,90,.4)';
  for (let x = 10; x < W - 10; x += 8) g.fillRect(x, H - 15, 4, 10);
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.fillRect(0, 36, W, 3);
  return c;
}

function makeHotCase() {
  // 热食柜：2.15 × 1.25 世界格
  const W = 215, H = 125;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 柜体（木色）
  const bg = g.createLinearGradient(0, 46, 0, H);
  bg.addColorStop(0, '#9a6438');
  bg.addColorStop(1, '#6d4324');
  g.fillStyle = bg;
  g.fillRect(0, 46, W, H - 46);
  g.fillStyle = 'rgba(255,220,160,.18)';
  g.fillRect(0, 46, W, 3);
  // 柜体面板
  g.strokeStyle = 'rgba(40,20,8,.42)';
  g.lineWidth = 2;
  for (let x = 10; x < W; x += 39) { g.strokeRect(x, 62, 30, 34); }
  g.fillStyle = '#ffe6b8';
  g.font = `800 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('关东煮 · 热食', W / 2, 110);
  // 暖光展示区
  g.save();
  roundRect(g, 0, 0, W, 52, 3);
  g.clip();
  const hg = g.createLinearGradient(0, 0, 0, 52);
  hg.addColorStop(0, '#5a3320');
  hg.addColorStop(0.35, '#93582f');
  hg.addColorStop(1, '#f2a94e');
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 52);
  // 顶灯
  g.fillStyle = 'rgba(255,236,190,.95)';
  g.fillRect(14, 4, W - 28, 3);
  // 关东煮格子锅
  roundRect(g, 12, 18, 92, 30, 3);
  g.fillStyle = '#3a2118';
  g.fill();
  g.strokeStyle = 'rgba(255,196,110,.8)';
  g.lineWidth = 2;
  g.stroke();
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 5; i++) {
      const x = 15 + i * 18, y = 20 + r * 14;
      g.fillStyle = r === 0 ? 'rgba(255,225,160,.75)' : 'rgba(255,196,110,.6)';
      g.fillRect(x, y, 15, 11);
      g.fillStyle = ['#fff3d0', '#f3c26b', '#e98a45', '#ffe08a', '#d96c4a'][(i + r * 2) % 5];
      g.beginPath();
      g.ellipse(x + 7.5, y + 6, 5, 3.4, 0, 0, TAU);
      g.fill();
    }
  }
  // 蒸包笼
  roundRect(g, 112, 20, 40, 27, 3);
  g.fillStyle = '#6b3f22';
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#fff4dc';
    g.beginPath();
    g.arc(119 + i * 9, 31 + (i % 2) * 6, 5.4, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(170,120,70,.4)';
    g.beginPath();
    g.arc(119 + i * 9, 29.6 + (i % 2) * 6, 1.6, 0, TAU);
    g.fill();
  }
  // 烤肠滚轮
  roundRect(g, 158, 20, 46, 27, 3);
  g.fillStyle = '#2f1c14';
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = ['#e2563f', '#f07a4a', '#d9482f', '#f59a5c'][i];
    roundRect(g, 162 + i * 10.5, 24 + (i % 2) * 6, 6, 15, 3);
    g.fill();
  }
  // 热气
  g.strokeStyle = 'rgba(255,255,255,.3)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(24 + i * 14, 17);
    g.quadraticCurveTo(27 + i * 14, 11, 23 + i * 14, 7);
    g.stroke();
  }
  // 玻璃反光
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.beginPath(); g.moveTo(W * 0.55, 52); g.lineTo(W * 0.7, 0); g.lineTo(W * 0.8, 0); g.lineTo(W * 0.65, 52); g.closePath(); g.fill();
  g.restore();
  // 框
  roundRect(g, 1, 1, W - 2, 50, 3);
  g.strokeStyle = '#3c2416';
  g.lineWidth = 3;
  g.stroke();
  // 柜体上方小标签
  roundRect(g, 4, 4, 40, 14, 3);
  g.fillStyle = '#fff3d7';
  g.fill();
  g.fillStyle = '#9a3c2c';
  g.font = `800 8px ${FONT}`;
  g.fillText('热食 HOT', 24, 11.5);
  return c;
}

function makeCoffeeCorner() {
  // 咖啡机 + 微波炉组合柜：2.15 × 1.9 世界格
  const W = 215, H = 190;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 柜体底色
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f4e8d2');
  bg.addColorStop(1, '#dcc6a2');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 顶部暖灯带
  g.fillStyle = '#ffd98c';
  g.fillRect(0, 0, W, 6);
  g.fillStyle = 'rgba(255,220,150,.5)';
  g.fillRect(0, 6, W, 5);
  // 吊柜 + 马克杯
  g.fillStyle = '#c9a371';
  g.fillRect(8, 20, W - 16, 30);
  g.fillStyle = 'rgba(60,36,14,.35)';
  g.fillRect(8, 48, W - 16, 2.4);
  for (let i = 0; i < 7; i++) {
    g.fillStyle = ['#fff', '#ffe1b8', '#9fd8d0', '#f3b0a4', '#fff', '#f7d97a', '#b8d2f2'][i];
    roundRect(g, 18 + i * 26, 28, 15, 18, 4);
    g.fill();
    g.fillStyle = 'rgba(80,44,20,.35)';
    g.fillRect(18 + i * 26, 35, 15, 2);
  }
  // ---- 咖啡机（左） ----
  roundRect(g, 16, 62, 88, 112, 6);
  g.fillStyle = '#242b3a';
  g.fill();
  g.strokeStyle = '#4b5873';
  g.lineWidth = 2;
  g.stroke();
  // 屏幕
  roundRect(g, 24, 70, 72, 20, 3);
  g.fillStyle = '#10304a';
  g.fill();
  g.fillStyle = '#6fe0ff';
  g.font = `800 10px ${NUM_FONT}`;
  g.textAlign = 'left';
  g.fillText('COFFEE', 29, 80.5);
  g.fillStyle = '#ffcf6b';
  g.beginPath(); g.arc(88, 80, 2.4, 0, TAU); g.fill();
  // 按钮
  for (let i = 0; i < 4; i++) {
    g.fillStyle = ['#ffbf4a', '#62d8ff', '#ff8d7a', '#b6f0a0'][i];
    g.beginPath();
    g.arc(30 + i * 16, 99, 3.4, 0, TAU);
    g.fill();
  }
  // 出液口与杯
  g.fillStyle = '#3a4660';
  roundRect(g, 44, 106, 18, 12, 2);
  g.fill();
  g.fillStyle = '#0d1220';
  g.fillRect(51, 116, 4, 5);
  g.fillStyle = '#fdf6ea';
  g.beginPath();
  g.moveTo(42, 132); g.lineTo(64, 132); g.lineTo(60, 160); g.lineTo(46, 160); g.closePath();
  g.fill();
  g.fillStyle = '#b5793f';
  g.beginPath();
  g.ellipse(53, 133, 11, 3, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.36)';
  g.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(48 + i * 5, 128);
    g.quadraticCurveTo(51 + i * 5, 121, 48 + i * 5, 115);
    g.stroke();
  }
  // 滴水盘
  g.fillStyle = '#39445c';
  roundRect(g, 32, 162, 54, 7, 2);
  g.fill();
  // ---- 微波炉（右） ----
  roundRect(g, 112, 86, 92, 62, 5);
  g.fillStyle = '#e8eef5';
  g.fill();
  g.strokeStyle = '#93a3b8';
  g.lineWidth = 2;
  g.stroke();
  roundRect(g, 118, 93, 54, 44, 3);
  g.fillStyle = '#1a2233';
  g.fill();
  // 炉内暖光
  const glow = g.createRadialGradient(145, 116, 0, 145, 116, 34);
  glow.addColorStop(0, 'rgba(255,196,110,.75)');
  glow.addColorStop(1, 'rgba(255,196,110,0)');
  g.fillStyle = glow;
  g.fillRect(118, 93, 54, 44);
  g.fillStyle = 'rgba(255,225,170,.8)';
  roundRect(g, 130, 120, 26, 12, 3);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.beginPath(); g.moveTo(124, 137); g.lineTo(138, 93); g.lineTo(146, 93); g.lineTo(132, 137); g.closePath(); g.fill();
  // 控制面板
  g.fillStyle = '#2f3a4c';
  g.fillRect(177, 93, 20, 44);
  g.fillStyle = '#7fe6b0';
  g.fillRect(180, 97, 14, 7);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = '#c7d3e3';
    g.beginPath();
    g.arc(183 + i * 4.5, 111 + j * 7, 1.5, 0, TAU);
    g.fill();
  }
  // 咖啡机旁小牌子
  roundRect(g, 112, 62, 92, 18, 4);
  g.fillStyle = '#2b5f92';
  g.fill();
  g.fillStyle = '#eaf7ff';
  g.font = `800 9px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('热饮 · HOT DRINKS', 158, 71.5);
  // 底部柜门
  g.fillStyle = 'rgba(120,80,40,.3)';
  for (let x = 10; x < W - 10; x += 52) {
    roundRect(g, x, 158, 44, 26, 3);
    g.strokeStyle = 'rgba(120,80,40,.42)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#b98a55';
    g.beginPath();
    g.arc(x + 38, 171, 2.4, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(120,80,40,.3)';
  }
  g.fillStyle = '#3a2a1a';
  g.fillRect(0, H - 5, W, 5);
  return c;
}

function makeFreezer() {
  const W = 135, H = 95;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(1, '#cfe1f3');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#d5e4f4';
  g.fillRect(0, 0, W, 14);
  g.fillStyle = 'rgba(80,110,150,.35)';
  g.fillRect(0, 14, W, 2);
  // 玻璃推拉盖的侧视
  g.fillStyle = 'rgba(150,220,255,.65)';
  roundRect(g, 8, 20, W - 16, 16, 4);
  g.fill();
  g.strokeStyle = '#7f9dc0';
  g.lineWidth = 2.4;
  g.stroke();
  // 蓝色标签
  roundRect(g, 14, 44, 70, 36, 6);
  g.fillStyle = '#1f78c8';
  g.fill();
  g.fillStyle = '#fff';
  g.font = `800 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('ICE CREAM', 49, 56);
  g.font = `700 10px ${FONT}`;
  g.fillText('冰品 · 雪糕', 49, 71);
  // 雪花
  g.strokeStyle = '#8fd8ff';
  g.lineWidth = 2;
  g.save();
  g.translate(108, 60);
  for (let i = 0; i < 3; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
  }
  g.restore();
  g.fillStyle = '#8fa9c7';
  g.fillRect(0, H - 8, W, 8);
  return c;
}

function makeGondola(theme) {
  // 货架正面：3.3 × 1.15 世界格；theme: 'snack' | 'noodle'
  const W = 330, H = 115;
  const { c, x: g } = makeTex(W, H, 2);
  const snack = theme !== 'noodle';
  g.textBaseline = 'middle';
  // 底板
  g.fillStyle = snack ? '#f6edd9' : '#f0e4cd';
  g.fillRect(0, 0, W, H);
  // 顶部分类条
  const hg = g.createLinearGradient(0, 0, 0, 24);
  if (snack) { hg.addColorStop(0, '#f0a13c'); hg.addColorStop(1, '#d97f22'); }
  else { hg.addColorStop(0, '#e2604f'); hg.addColorStop(1, '#be4335'); }
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 24);
  g.fillStyle = '#fff8e8';
  g.font = `800 13px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(snack ? '零食 · SNACKS' : '速食 · NOODLES', W / 2, 12.5);
  g.fillStyle = 'rgba(255,255,255,.28)';
  g.fillRect(0, 22, W, 2);
  // 四层货架
  for (let r = 0; r < 4; r++) {
    const sy = 40 + r * 19;
    g.fillStyle = 'rgba(140,96,52,.5)';
    g.fillRect(4, sy, W - 8, 2.6);
    g.fillStyle = 'rgba(255,255,255,.65)';
    g.fillRect(4, sy, W - 8, 0.9);
    const n = snack ? 16 : 12;
    for (let i = 0; i < n; i++) {
      const cw = (W - 14) / n;
      const x = 7 + i * cw;
      const h1 = hash(r * 17 + i * 3.7 + (snack ? 1 : 40));
      const col = SNACK_COLORS[Math.floor(hash(r * 31 + i * 7.7 + (snack ? 0 : 20)) * SNACK_COLORS.length)];
      if (snack) {
        const bh = 12 + h1 * 4.5;
        roundRect(g, x + 1, sy - bh, cw - 3, bh, 2.4);
        g.fillStyle = col;
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.42)';
        g.fillRect(x + 2.5, sy - bh + 3, cw - 6, 2.2);
        g.fillStyle = 'rgba(60,30,10,.25)';
        g.fillRect(x + 1, sy - 2.5, cw - 3, 2);
      } else {
        const bh = 13 + h1 * 2.5;
        g.fillStyle = '#fdfbf5';
        g.beginPath();
        g.moveTo(x + 1.5, sy - 1);
        g.lineTo(x + cw - 3, sy - 1);
        g.lineTo(x + cw - 1.5, sy - bh);
        g.lineTo(x + 3, sy - bh);
        g.closePath();
        g.fill();
        g.fillStyle = col;
        g.fillRect(x + 3, sy - bh + 3, cw - 6, bh * 0.45);
        g.fillStyle = '#fdfbf5';
        g.beginPath();
        g.ellipse(x + cw / 2 - 1, sy - bh - 0.5, cw * 0.36, 2.4, 0, 0, TAU);
        g.fill();
      }
    }
  }
  // 底部踢脚
  g.fillStyle = '#8a5a34';
  g.fillRect(0, H - 10, W, 10);
  g.fillStyle = 'rgba(255,220,170,.25)';
  g.fillRect(0, H - 10, W, 1.6);
  // 两侧立板
  g.fillStyle = 'rgba(120,80,40,.4)';
  g.fillRect(0, 0, 4, H);
  g.fillRect(W - 4, 0, 4, H);
  return c;
}

function makeCounterFront() {
  // 收银台正面：2.95 × 1.05 世界格
  const W = 295, H = 105;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f6ecd8');
  bg.addColorStop(1, '#e3cda8');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 台面边沿
  g.fillStyle = '#8a5a34';
  g.fillRect(0, 0, W, 10);
  g.fillStyle = 'rgba(255,225,180,.45)';
  g.fillRect(0, 0, W, 2.4);
  // 青色装饰带
  g.fillStyle = '#3a9aa0';
  g.fillRect(0, 16, W, 22);
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.fillRect(0, 16, W, 2);
  g.fillStyle = '#fff8e8';
  g.font = `800 14px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('收银台 · CASHIER', W / 2, 27.5);
  // 木格栅
  g.strokeStyle = 'rgba(120,80,40,.36)';
  g.lineWidth = 2;
  for (let x = 12; x < W; x += 26) {
    g.beginPath(); g.moveTo(x, 46); g.lineTo(x, H - 10); g.stroke();
  }
  // 小贴纸（猫爪与小票）
  roundRect(g, W - 74, 52, 54, 32, 5);
  g.fillStyle = '#fffaf0';
  g.fill();
  g.strokeStyle = 'rgba(120,80,40,.4)';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = '#c96a4a';
  g.font = `800 10px ${FONT}`;
  g.fillText('今日推荐', W - 47, 62);
  g.fillStyle = '#6a4a2e';
  g.font = `700 9px ${FONT}`;
  g.fillText('关东煮 ¥12', W - 47, 75);
  g.fillStyle = '#2a1c10';
  g.fillRect(0, H - 7, W, 7);
  return c;
}

function makeMagRack() {
  const W = 265, H = 100;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#e9d6b4');
  bg.addColorStop(1, '#d2b98e');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 顶部招牌
  const hg = g.createLinearGradient(0, 0, 0, 22);
  hg.addColorStop(0, '#3a9aa0');
  hg.addColorStop(1, '#25737b');
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 22);
  g.fillStyle = '#f4fffb';
  g.font = `800 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('杂志 · MAGAZINES', W / 2, 11.5);
  // 两排杂志封面
  for (let r = 0; r < 2; r++) {
    const sy = 28 + r * 34;
    g.fillStyle = 'rgba(90,60,30,.35)';
    g.fillRect(6, sy + 26, W - 12, 3);
    for (let i = 0; i < 7; i++) {
      const x = 8 + i * 36;
      const col = ['#e86f5c', '#f2b544', '#5ab8c9', '#8f8ae0', '#e88ab0', '#6fbf7c', '#f08e3c'][(i + r * 3) % 7];
      roundRect(g, x, sy, 32, 26, 2.4);
      g.fillStyle = '#fbf6ea';
      g.fill();
      g.fillStyle = col;
      g.fillRect(x + 1.4, sy + 1.4, 29.2, 10);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.font = `800 6px ${FONT}`;
      g.fillText(['雨夜', '周刊', '城市', '晚安', '星象', '料理', '旅行'][(i + r * 3) % 7], x + 16, sy + 6.5);
      g.fillStyle = 'rgba(60,40,20,.42)';
      g.fillRect(x + 4, sy + 15, 22, 2);
      g.fillRect(x + 4, sy + 19.5, 16, 2);
      g.fillStyle = col;
      g.beginPath();
      g.arc(x + 25, sy + 22, 3.4, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = '#7c5a34';
  g.fillRect(0, H - 7, W, 7);
  return c;
}

function makeJukebox() {
  const W = 60, H = 135;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 拱形机身
  g.beginPath();
  g.moveTo(3, H);
  g.lineTo(3, 34);
  g.quadraticCurveTo(3, 4, 30, 4);
  g.quadraticCurveTo(57, 4, 57, 34);
  g.lineTo(57, H);
  g.closePath();
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#c2452f');
  bg.addColorStop(0.5, '#8f2f26');
  bg.addColorStop(1, '#5d1d1b');
  g.fillStyle = bg;
  g.fill();
  // 霓虹拱线
  g.strokeStyle = '#ffd479';
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(9, 40);
  g.quadraticCurveTo(9, 11, 30, 11);
  g.quadraticCurveTo(51, 11, 51, 40);
  g.stroke();
  g.strokeStyle = '#7ff0e6';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(12, 40);
  g.quadraticCurveTo(12, 14, 30, 14);
  g.quadraticCurveTo(48, 14, 48, 40);
  g.stroke();
  // 唱片窗
  const rg = g.createRadialGradient(30, 52, 0, 30, 52, 22);
  rg.addColorStop(0, '#ffe9a8');
  rg.addColorStop(0.55, '#ffb347');
  rg.addColorStop(1, '#9c3c18');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(30, 52, 20, 0, TAU);
  g.fill();
  g.strokeStyle = '#ffe9b0';
  g.lineWidth = 2.4;
  g.stroke();
  g.fillStyle = '#241512';
  g.beginPath(); g.arc(30, 52, 8.5, 0, TAU); g.fill();
  g.fillStyle = '#ffcf6b';
  g.beginPath(); g.arc(30, 52, 2.6, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(20,10,8,.5)';
  g.lineWidth = 1;
  for (let r = 10; r <= 18; r += 3.4) { g.beginPath(); g.arc(30, 52, r, 0, TAU); g.stroke(); }
  // 曲目按键
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = ['#ffd166', '#72e0d0', '#ff8e7a', '#bfa6ff'][(i * 4 + j) % 4];
    roundRect(g, 12 + j * 9.6, 78 + i * 7, 7, 4.5, 1.5);
    g.fill();
  }
  // 喇叭格栅
  g.fillStyle = 'rgba(20,8,8,.6)';
  roundRect(g, 11, 98, 38, 26, 4);
  g.fill();
  g.strokeStyle = 'rgba(255,200,140,.4)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.moveTo(14, 103 + i * 5.4); g.lineTo(46, 103 + i * 5.4); g.stroke();
  }
  g.fillStyle = '#ffd479';
  g.font = `800 8px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('♪ 点歌', 30, 35);
  return c;
}

function makeGacha() {
  const W = 55, H = 135;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  // 机身
  roundRect(g, 3, 46, 49, 86, 7);
  const bg = g.createLinearGradient(0, 46, 0, H);
  bg.addColorStop(0, '#f0677a');
  bg.addColorStop(0.6, '#d33f5d');
  bg.addColorStop(1, '#9d2545');
  g.fillStyle = bg;
  g.fill();
  // 玻璃球罩
  g.beginPath();
  g.arc(27.5, 30, 25, Math.PI * 0.9, Math.PI * 2.1);
  g.lineTo(52.5, 48);
  g.lineTo(2.5, 48);
  g.closePath();
  const gg = g.createRadialGradient(20, 20, 2, 28, 30, 30);
  gg.addColorStop(0, '#f2fdff');
  gg.addColorStop(0.5, '#bfeaff');
  gg.addColorStop(1, '#6fb6e0');
  g.fillStyle = gg;
  g.fill();
  g.strokeStyle = '#f7fbff';
  g.lineWidth = 3;
  g.stroke();
  // 彩色扭蛋
  const balls = [[17, 32, '#ff6b6b'], [29, 24, '#ffd166'], [39, 34, '#5fd7c6'], [25, 39, '#b9a1ff'], [35, 41, '#ff9f68'], [13, 42, '#7fd4ff'], [45, 23, '#ff8fb8']];
  for (const [bx, by, col] of balls) {
    const bgr = g.createRadialGradient(bx - 2.4, by - 2.6, 0.6, bx, by, 6);
    bgr.addColorStop(0, '#ffffff');
    bgr.addColorStop(0.34, col);
    bgr.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = bgr;
    g.beginPath();
    g.arc(bx, by, 5.8, 0, TAU);
    g.fill();
  }
  // 高光
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(27.5, 30, 19, Math.PI * 1.08, Math.PI * 1.42);
  g.stroke();
  // 旋钮与出蛋口
  g.fillStyle = '#f7f2e6';
  g.beginPath(); g.arc(27.5, 70, 9, 0, TAU); g.fill();
  g.strokeStyle = '#8c94a8'; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = '#566078';
  g.fillRect(25.6, 60, 3.8, 20);
  g.fillRect(18, 68, 19, 3.8);
  roundRect(g, 13, 90, 29, 22, 4);
  g.fillStyle = 'rgba(24,8,16,.72)';
  g.fill();
  g.strokeStyle = 'rgba(255,220,230,.5)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#fff2d8';
  g.font = `800 9px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('扭蛋', 27.5, 122);
  g.fillStyle = '#ffe9a8';
  g.font = `700 7px ${NUM_FONT}`;
  g.fillText('¥ 6', 27.5, 55);
  return c;
}

// ------------------------------ 街道道具贴图 ------------------------------

function makeBusSign() {
  const W = 132, H = 176;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  roundRect(g, 3, 3, W - 6, H - 6, 12);
  g.fillStyle = '#1d4e9e';
  g.fill();
  g.strokeStyle = '#e8f2ff';
  g.lineWidth = 4;
  g.stroke();
  roundRect(g, 9, 9, W - 18, H - 18, 8);
  g.strokeStyle = 'rgba(200,225,255,.4)';
  g.lineWidth = 1.6;
  g.stroke();
  // 圆形 BUS 标志
  g.beginPath();
  g.arc(W / 2, 46, 27, 0, TAU);
  g.fillStyle = '#f3f9ff';
  g.fill();
  g.fillStyle = '#1d4e9e';
  g.font = `900 20px ${NUM_FONT}`;
  g.textAlign = 'center';
  g.fillText('BUS', W / 2, 40);
  g.font = `700 10px ${FONT}`;
  g.fillText('夜班', W / 2, 58);
  g.fillStyle = '#eaf4ff';
  g.font = `800 21px ${FONT}`;
  g.fillText('雨夜线', W / 2, 92);
  g.fillStyle = '#ffd166';
  g.font = `800 17px ${NUM_FONT}`;
  g.fillText('N24', W / 2, 114);
  g.fillStyle = '#d5e6ff';
  g.font = `700 10.5px ${FONT}`;
  g.fillText('末班 02:30', W / 2, 134);
  g.fillStyle = 'rgba(210,230,255,.78)';
  g.font = `700 8px ${NUM_FONT}`;
  g.fillText('NIGHT SERVICE · 7 MIN', W / 2, 152);
  return c;
}

function makeScooterBox() {
  const W = 110, H = 110;
  const { c, x: g } = makeTex(W, H, 2);
  g.textBaseline = 'middle';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#ffd06a');
  bg.addColorStop(0.5, '#f5b23c');
  bg.addColorStop(1, '#d98e22');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 封箱胶带
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(0, H / 2 - 7, W, 14);
  g.fillStyle = 'rgba(120,70,10,.28)';
  g.fillRect(0, H / 2 - 8, W, 2);
  g.fillRect(0, H / 2 + 7, W, 2);
  // 深色圆角标签
  roundRect(g, 16, 16, 78, 78, 12);
  g.fillStyle = 'rgba(62,36,8,.86)';
  g.fill();
  g.fillStyle = '#ffd875';
  g.font = `900 42px ${NUM_FONT}`;
  g.textAlign = 'center';
  g.fillText('24', W / 2, 48);
  g.font = `800 10px ${FONT}`;
  g.fillStyle = '#ffe9b8';
  g.fillText('深夜配送', W / 2, 80);
  return c;
}

function makeCrateTex() {
  const W = 96, H = 96;
  const { c, x: g } = makeTex(W, H, 2);
  g.fillStyle = '#8f6238';
  g.fillRect(0, 0, W, H);
  // 木板条
  for (let i = 0; i < 4; i++) {
    const y = i * 24;
    const lg = g.createLinearGradient(0, y, 0, y + 24);
    lg.addColorStop(0, i % 2 ? '#a77544' : '#9a6b3d');
    lg.addColorStop(1, '#7c5330');
    g.fillStyle = lg;
    g.fillRect(0, y + 1.5, W, 21);
    g.fillStyle = 'rgba(30,16,6,.5)';
    g.fillRect(0, y, W, 2);
  }
  // 边框 + 斜撑
  g.strokeStyle = '#b58552';
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.strokeStyle = 'rgba(40,22,8,.35)';
  g.lineWidth = 2;
  g.strokeRect(8.6, 8.6, W - 17.2, H - 17.2);
  g.strokeStyle = '#a97845';
  g.lineWidth = 7;
  g.beginPath(); g.moveTo(10, 86); g.lineTo(86, 10); g.stroke();
  g.fillStyle = '#4a3420';
  for (const [nx, ny] of [[8, 8], [88, 8], [8, 88], [88, 88]]) {
    g.beginPath(); g.arc(nx, ny, 2, 0, TAU); g.fill();
  }
  return c;
}

function makePoleStripe() {
  // 电线杆 / 信号灯杆的黄黑警示带（平铺纹理）
  const W = 64, H = 64;
  const { c, x: g } = makeTex(W, H, 2);
  g.fillStyle = '#e9b93c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1c2233';
  for (let i = -2; i < 5; i++) {
    g.beginPath();
    g.moveTo(i * 24, 0);
    g.lineTo(i * 24 + 12, 0);
    g.lineTo(i * 24 + 12 + 32, H);
    g.lineTo(i * 24 + 32, H);
    g.closePath();
    g.fill();
  }
  // 磨损
  g.fillStyle = 'rgba(30,36,56,.28)';
  for (let k = 0; k < 12; k++) g.fillRect(hash(k * 3.3) * W, hash(k * 5.1) * H, 4 + hash(k) * 5, 2);
  return c;
}

function makeOrbSprite() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = S / 2;
  // 光晕
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, 'rgba(255,244,200,1)');
  gr.addColorStop(0.18, 'rgba(255,220,130,.85)');
  gr.addColorStop(0.42, 'rgba(255,190,80,.32)');
  gr.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // 四角星
  g.save();
  g.translate(r, r);
  g.fillStyle = 'rgba(255,252,235,.98)';
  g.shadowColor = 'rgba(255,220,130,.9)';
  g.shadowBlur = 10;
  const star = (rad, waist) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? rad : waist;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  };
  star(44, 11);
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, 6, 0, TAU);
  g.fill();
  g.restore();
  return c;
}

function makeEmojiTex(ch, size = 96, font = 62) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${font}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  g.fillText(ch, size / 2, size / 2 + 4);
  return c;
}

function makeLeafTex() {
  const c = document.createElement('canvas');
  c.width = 24; c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#58b794';
  g.beginPath();
  g.moveTo(1, 8);
  g.quadraticCurveTo(12, -2, 23, 8);
  g.quadraticCurveTo(12, 18, 1, 8);
  g.fill();
  g.strokeStyle = 'rgba(20,70,50,.5)';
  g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(3, 8); g.lineTo(21, 8); g.stroke();
  return c;
}


export {
  TAU, FONT, NUM_FONT, clamp, lerp, hash, roundRect,
  makeTex, paintBricks,
  makeStoreFront, makeStoreSide, makeSideFront, makeSideSide, makeVending,
  makeSoftGlow, makeAwning, makeAwningValance, makeStreetGround,
  makeBackWall, makeRoofTex,
  makeShopFloor, makeShopWall, makeShopFrontPiece, makeDoorHeader,
  makeFridgeRow, makeHotCase, makeCoffeeCorner, makeFreezer, makeGondola, makeCounterFront,
  makeMagRack, makeJukebox, makeGacha,
  makeBusSign, makeScooterBox, makeCrateTex, makePoleStripe, makeOrbSprite, makeEmojiTex, makeLeafTex,
};
