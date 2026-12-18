// 雨夜便利店 · 三渲二室内（嵌入街区同一场景，不切换场景）
// 房间 12 × 8、高 3.2 的局部坐标系整体平移 STORE_ORIGIN 后放进街区：
// 墙体采用双面材质（室内暖白 / 室外蓝灰），进店后按相机方位自动切开挡视线的墙。

import * as THREE from '/vendor/three.module.js';
import { STORE_ORIGIN } from '/shared/world.js';

const PI = Math.PI;

export function buildShop(v) {
  const K = v.kit, T = v.T;
  const OX = STORE_ORIGIN.x, OZ = STORE_ORIGIN.z;
  // 室内几何统一挂到偏移组里（局部坐标直接沿用 0..12 × 0..8）
  const R = v.storeRoot = new THREE.Group();
  R.position.set(OX, 0, OZ);
  v.street.add(R);
  v.shopWalls = [];

  // 动态层（世界坐标）：玩家 / 特效 / 店员 / 高亮环都直接加到同一场景
  v.shopLayer = new THREE.Group(); v.street.add(v.shopLayer);
  v.shopFx = new THREE.Group(); v.street.add(v.shopFx);

  // ------------------------------ 店内暖光 ------------------------------
  // 不再有独立场景灯光：整条街共用同一套光照，室内靠 3 盏暖色点光源提亮
  const warmA = new THREE.PointLight(0xffd29a, 26, 14, 1.45);
  warmA.position.set(2.7, 2.55, 3.3);
  R.add(warmA);
  const warmB = new THREE.PointLight(0xffd9ae, 24, 14, 1.45);
  warmB.position.set(8.9, 2.55, 3.5);
  R.add(warmB);
  const warmC = new THREE.PointLight(0xffc98c, 15, 10, 1.5);
  warmC.position.set(6.0, 2.3, 6.4);
  R.add(warmC);
  // 门口一点冷白夜光，让门槛处有冷暖对比
  const doorCool = new THREE.PointLight(0x9fc4ff, 6, 6, 1.6);
  doorCool.position.set(6.0, 2.0, 7.6);
  R.add(doorCool);

  // ------------------------------ 地板 ------------------------------
  v.plane(R, 12, 8, K.toonMap(T.shopFloor), 6, 0.02, 4, { rx: -PI / 2, cast: false });

  // ------------------------------ 四面墙（可切面） ------------------------------
  const wallC = K.toon(0xf2e8d6);    // 室内墙面
  const extC = K.toon(0xb9c0d4);     // 室外墙面（与外立面一致）
  const baseC = K.toon(0x3d8770);
  const trimC = K.toon(0x2a5a50);
  const frameDark = K.toon(0x2c4a56);

  // 内表面朝向 inner 的墙面盒：内侧用暖白，其余面用室外蓝灰
  const wallBox = (g, x0, x1, y0, y1, z0, z1, inner) => {
    const m = [extC, extC, extC, extC, extC, extC];
    if (inner === 'px') m[0] = wallC;
    else if (inner === 'nx') m[1] = wallC;
    else if (inner === 'pz') m[4] = wallC;
    else m[5] = wallC;
    return v.boxM(g, x0, x1, y0, y1, z0, z1, m);
  };

  const addWallGroup = (nx, nz, cx, cz, build) => {
    const g = v.group(R);
    build(g);
    // cx/cz 存世界坐标，供渲染器按相机所在方位切面
    v.shopWalls.push({ nx, nz, cx: OX + cx, cz: OZ + cz, group: g });
  };

  const windowFrame = (g, cx, cy, w, h, z) => {
    // 窗框（朝 -z 内表面）
    v.box(g, cx - w / 2 - 0.08, cx + w / 2 + 0.08, cy - h / 2 - 0.08, cy - h / 2, z - 0.03, z + 0.02, frameDark);
    v.box(g, cx - w / 2 - 0.08, cx + w / 2 + 0.08, cy + h / 2, cy + h / 2 + 0.08, z - 0.03, z + 0.02, frameDark);
    v.box(g, cx - w / 2 - 0.08, cx - w / 2, cy - h / 2, cy + h / 2, z - 0.03, z + 0.02, frameDark);
    v.box(g, cx + w / 2, cx + w / 2 + 0.08, cy - h / 2, cy + h / 2, z - 0.03, z + 0.02, frameDark);
    v.box(g, cx - 0.035, cx + 0.035, cy - h / 2, cy + h / 2, z - 0.03, z + 0.01, frameDark);
    v.box(g, cx - w / 2, cx + w / 2, cy - 0.03, cy + 0.03, z - 0.03, z + 0.01, frameDark);
  };

  // 后墙（z=0，内法线 +z）
  addWallGroup(0, 1, 6, 0, (g) => {
    wallBox(g, -0.24, 12.24, 0, 3.2, -0.24, 0, 'pz');
    v.box(g, -0.24, 12.24, 0, 0.16, 0, 0.03, baseC, { cast: false });
    v.box(g, -0.24, 12.24, 2.96, 3.2, 0, 0.035, K.toon(0xe6d8bf), { cast: false });
    // 横幅 / 海报
    v.plane(g, 3.4, 0.64, K.glowMap(T.banner, 1.0), 2.75, 2.62, 0.03);
    v.plane(g, 0.78, 1.07, K.glowMap(T.poster0, 1.0), 6.3, 2.32, 0.03);
    v.plane(g, 0.74, 1.02, K.glowMap(T.poster1, 1.0), 8.65, 2.36, 0.03);
    v.plane(g, 0.7, 0.96, K.glowMap(T.poster2, 1.0), 10.55, 2.42, 0.03);
  });

  // 左墙（x=12，内法线 -x）
  addWallGroup(-1, 0, 12, 4, (g) => {
    wallBox(g, 12, 12.24, 0, 3.2, -0.24, 8.24, 'nx');
    v.box(g, 11.97, 12, 0, 0.16, -0.24, 8.24, baseC, { cast: false });
    v.box(g, 11.965, 12, 2.96, 3.2, -0.24, 8.24, K.toon(0xe6d8bf), { cast: false });
    v.plane(g, 0.74, 1.02, K.glowMap(T.poster1, 1.0), 11.97, 1.8, 2.5, { ry: -PI / 2 });
    v.plane(g, 0.8, 1.1, K.glowMap(T.poster0, 1.0), 11.97, 1.72, 5.4, { ry: -PI / 2 });
    // 挂钟
    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), K.glowMap(T.clock, 1.0));
    clk.position.set(11.965, 2.4, 0.72);
    clk.rotation.y = -PI / 2;
    v.finish(clk, g, { cast: false });
  });

  // 右墙（x=0，内法线 +x）
  addWallGroup(1, 0, 0, 4, (g) => {
    wallBox(g, -0.24, 0, 0, 3.2, -0.24, 8.24, 'px');
    v.box(g, 0, 0.03, 0, 0.16, -0.24, 8.24, baseC, { cast: false });
    v.box(g, 0, 0.035, 2.96, 3.2, -0.24, 8.24, K.toon(0xe6d8bf), { cast: false });
    v.plane(g, 0.74, 1.02, K.glowMap(T.poster2, 1.0), 0.03, 1.78, 2.0, { ry: PI / 2 });
    v.plane(g, 0.8, 1.1, K.glowMap(T.poster1, 1.0), 0.03, 1.74, 4.3, { ry: PI / 2 });
    // 小挂钟
    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.28, 28), K.glowMap(T.clock, 1.0));
    clk.position.set(0.035, 2.42, 6.4);
    clk.rotation.y = PI / 2;
    v.finish(clk, g, { cast: false });
  });

  // 前墙（z=8，内法线 -z）：两侧夜雨窗 + 中间真实门洞（局部 x 5.05..6.95）
  addWallGroup(0, -1, 6, 8, (g) => {
    wallBox(g, -0.24, 5.05, 0, 3.2, 8, 8.24, 'nz');
    wallBox(g, 6.95, 12.24, 0, 3.2, 8, 8.24, 'nz');
    wallBox(g, 5.05, 6.95, 2.62, 3.2, 8, 8.24, 'nz');
    // 踢脚线
    v.box(g, -0.24, 5.05, 0, 0.16, 7.97, 8, baseC, { cast: false });
    v.box(g, 6.95, 12.24, 0, 0.16, 7.97, 8, baseC, { cast: false });
    // 两侧夜景窗（室内看出去的雨夜）
    v.plane(g, 2.4, 1.8, K.glowMap(T.nightView, 1.02), 2.45, 1.72, 7.975, { ry: PI });
    windowFrame(g, 2.45, 1.72, 2.4, 1.8, 7.97);
    v.plane(g, 2.4, 1.8, K.glowMap(T.nightView, 1.02), 9.55, 1.72, 7.975, { ry: PI });
    windowFrame(g, 9.55, 1.72, 2.4, 1.8, 7.97);
    // 门框内侧收边
    v.box(g, 4.93, 5.07, 0, 2.66, 7.96, 8.28, trimC);
    v.box(g, 6.93, 7.07, 0, 2.66, 7.96, 8.28, trimC);
    v.box(g, 5.07, 6.93, 2.58, 2.7, 7.96, 8.28, trimC);
  });

  // ------------------------------ 后墙设备：冷柜 / 热食柜 / 咖啡角 ------------------------------
  // 冷柜
  v.box(R, 0.55, 4.95, 0, 1.98, 0.5, 1.1, K.toon(0xecf0f5));
  v.box(R, 0.5, 5.0, 1.98, 2.06, 0.46, 1.14, K.toon(0xf8fafd));
  v.box(R, 0.5, 0.56, 0, 1.98, 0.46, 1.14, K.toon(0x9fb0c6));
  v.box(R, 4.94, 5.0, 0, 1.98, 0.46, 1.14, K.toon(0x9fb0c6));
  v.plane(R, 4.3, 1.81, K.glowMap(T.fridge, 1.08), 2.75, 1.0, 1.105);
  v.glowSprite(R, 2.75, 1.1, 1.55, 5.2, 2.2, 0xbfe4ff, 0.22);

  // 热食柜（关东煮）
  v.box(R, 5.25, 7.4, 0, 1.28, 0.5, 1.04, K.toon(0xe2e7ef));
  v.box(R, 5.21, 7.44, 1.28, 1.37, 0.47, 1.08, K.toon(0xf4f7fb));
  v.box(R, 5.25, 7.4, 0, 0.12, 0.5, 1.08, K.toon(0xb98a4a));
  v.plane(R, 2.0, 1.16, K.glowMap(T.hotcase, 1.16), 6.325, 0.68, 1.045);
  v.glowSprite(R, 6.3, 0.9, 1.45, 3.4, 2.1, 0xffc070, 0.3);

  // 咖啡角
  v.box(R, 7.65, 9.8, 0, 0.86, 0.5, 1.05, K.toon(0xf2e4cd));
  v.box(R, 7.62, 9.83, 0.86, 0.94, 0.47, 1.08, K.toon(0xfff6e6));
  v.box(R, 7.65, 9.8, 0, 0.1, 0.47, 1.08, K.toon(0xb98a4a));
  // 咖啡机
  v.box(R, 7.95, 8.47, 0.94, 1.66, 0.56, 0.97, K.toon(0x505b74));
  v.box(R, 7.93, 8.49, 1.66, 1.72, 0.54, 0.99, K.toon(0x6a7690));
  v.plane(R, 0.5, 0.625, K.glowMap(T.coffeeMachine, 1.08), 8.21, 1.3, 0.975);
  // 纸杯摞 + 小罐
  v.cyl(R, 8.72, 0.94, 1.16, 0.8, 0.06, 0.075, K.toon(0xf7f1e4), { seg: 12 });
  v.cyl(R, 8.72, 1.16, 1.2, 0.8, 0.08, 0.08, K.toon(0x3d8770), { seg: 12 });
  v.cyl(R, 8.74, 0.94, 1.1, 0.62, 0.055, 0.055, K.toon(0xd9854c), { seg: 10 });
  // 微波炉
  v.box(R, 8.85, 9.47, 0.94, 1.52, 0.56, 0.97, K.toon(0xdfe4ec));
  v.plane(R, 0.56, 0.38, K.glowMap(T.microwave, 1.08), 9.16, 1.23, 0.975);
  v.glowSprite(R, 9.0, 1.25, 1.35, 2.8, 1.7, 0xffd08a, 0.22);

  // ------------------------------ 冰淇淋柜 ------------------------------
  v.box(R, 10.0, 11.35, 0, 0.82, 0.65, 1.6, K.toon(0xe4edf7));
  v.box(R, 10.0, 11.35, 0, 0.1, 0.61, 1.64, K.toon(0x7fa0cf));
  v.plane(R, 1.26, 0.88, K.glowMap(T.freezerTop, 1.08), 10.675, 0.832, 1.125, { rx: -PI / 2 });
  v.box(R, 10.0, 10.05, 0.82, 0.9, 0.65, 1.6, K.toon(0x8fb0dd));
  v.box(R, 11.3, 11.35, 0.82, 0.9, 0.65, 1.6, K.toon(0x8fb0dd));
  v.box(R, 10.05, 11.3, 0.82, 0.9, 0.65, 0.7, K.toon(0x8fb0dd));
  v.box(R, 10.05, 11.3, 0.82, 0.9, 1.55, 1.6, K.toon(0x8fb0dd));
  v.glowSprite(R, 10.7, 1.0, 1.5, 2.3, 1.7, 0xbfe0ff, 0.2);

  // ------------------------------ 货架 ×2 ------------------------------
  const gondola = (x0, x1, z0, z1, tex) => {
    v.box(R, x0, x1, 0, 1.12, z0 + 0.07, z1 - 0.07, K.toon(0xf4eee0));
    v.box(R, x0 - 0.05, x1 + 0.05, 1.12, 1.2, z0 + 0.02, z1 - 0.02, K.toon(0x3d8770));
    v.box(R, x0 - 0.05, x0 + 0.03, 0, 1.12, z0 + 0.02, z1 - 0.02, K.toon(0xe6dac2));
    v.box(R, x1 - 0.03, x1 + 0.05, 0, 1.12, z0 + 0.02, z1 - 0.02, K.toon(0xe6dac2));
    const w = 3.2, h = 1.125, cx = (x0 + x1) / 2;
    v.plane(R, w, h, K.glowMap(tex, 1.03), cx, 0.565, z1 - 0.062);
    v.plane(R, w, h, K.glowMap(tex, 1.03), cx, 0.565, z0 + 0.062, { ry: PI });
  };
  gondola(1.55, 4.85, 2.35, 2.97, T.gondolaSnack);
  gondola(1.55, 4.85, 4.45, 5.07, T.gondolaNoodle);

  // ------------------------------ 收银台 ------------------------------
  v.box(R, 8.35, 11.3, 0, 0.98, 4.45, 5.4, K.toon(0xf7efe1));
  v.box(R, 8.3, 11.35, 0.98, 1.07, 4.4, 5.45, K.toon(0xfff8ec));
  v.box(R, 8.35, 11.3, 0, 0.12, 4.4, 5.45, K.toon(0x3d8770));
  v.plane(R, 2.88, 0.9, K.glowMap(T.counter, 1.02), 9.825, 0.52, 4.448, { ry: PI });
  v.plane(R, 2.88, 0.9, K.glowMap(T.counter, 1.02), 9.825, 0.52, 5.405);
  // 收银机
  v.box(R, 10.32, 10.95, 1.07, 1.45, 4.62, 5.02, K.toon(0x4a5670));
  v.box(R, 10.42, 10.86, 1.45, 1.7, 4.65, 4.73, K.toon(0x2c3650));
  v.plane(R, 0.36, 0.2, K.glowMap(T.posScreen, 1.25), 10.64, 1.575, 4.736);
  // 关东煮锅
  v.cyl(R, 8.82, 1.07, 1.29, 4.92, 0.24, 0.24, K.toon(0xaab6c8), { seg: 18 });
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.205, 20), K.glow(0xe9a04e, 1.05));
  soup.position.set(8.82, 1.3, 4.92);
  soup.rotation.x = -PI / 2;
  v.finish(soup, R, { cast: false });
  for (let i = 0; i < 3; i++) {
    v.rod(R, 8.82 + (i - 1) * 0.09, 1.3, 4.92 + (i - 1) * 0.04, 8.82 + (i - 1) * 0.11, 1.52, 4.92 + (i - 1) * 0.05, 0.012, K.toon(0xd9b07a), { seg: 6 });
    v.ico(R, 8.82 + (i - 1) * 0.1, 1.42, 4.92 + (i - 1) * 0.045, 0.04, K.toon([0xf2c94c, 0xe4776a, 0xf4e6c8][i]), { detail: 0, cast: false });
  }
  // 小物
  v.box(R, 9.4, 9.64, 1.07, 1.26, 4.68, 4.92, K.toon(0xe9dcc4));
  v.cyl(R, 9.86, 1.07, 1.34, 4.74, 0.055, 0.055, K.toon(0xd0d7e2), { seg: 10 });
  v.cyl(R, 9.86, 1.34, 1.58, 4.74, 0.03, 0.05, K.toon(0xe4776a), { seg: 10 });

  // ------------------------------ 杂志架 / 点歌机 / 扭蛋机 / 伞架 / 绿植 ------------------------------
  // 杂志架（正面朝 -z）
  v.box(R, 0.5, 3.15, 0, 1.0, 6.75, 7.37, K.toon(0x7a6358));
  v.box(R, 0.46, 3.19, 1.0, 1.07, 6.72, 7.4, K.toon(0x5d4b43));
  v.plane(R, 2.52, 0.886, K.glowMap(T.magFront, 1.04), 1.825, 0.52, 6.744, { ry: PI });

  // 点歌机
  v.box(R, 3.5, 4.1, 0, 1.35, 6.6, 7.2, K.toon(0xb8395a));
  const jtop = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.58, 16, 1, false, 0, PI), K.toon(0xb8395a));
  jtop.rotation.z = PI / 2;
  jtop.rotation.y = PI / 2;
  jtop.position.set(3.8, 1.35, 6.9);
  v.finish(jtop, R, {});
  v.plane(R, 0.54, 0.98, K.glowMap(T.jukebox, 1.26), 3.8, 0.76, 6.594, { ry: PI });
  v.glowSprite(R, 3.8, 1.0, 6.4, 2.3, 2.3, 0xff7fa0, 0.3);

  // 扭蛋机 ×2
  const gacha = (z0, z1, color, tex) => {
    v.box(R, 10.98, 11.47, 0, 1.3, z0, z1, K.toon(color));
    v.box(R, 10.95, 11.5, 1.3, 1.4, z0 - 0.02, z1 + 0.02, K.toon(0xf4eee0));
    v.plane(R, 0.4, 0.68, K.glowMap(tex, 1.08), 10.972, 0.82, (z0 + z1) / 2, { ry: -PI / 2 });
  };
  gacha(6.2, 6.66, 0xe85c5c, T.gachaRed);
  gacha(6.69, 7.15, 0x4d8fd6, T.gachaBlue);
  v.glowSprite(R, 10.72, 0.9, 6.68, 2.2, 1.9, 0xffd0a0, 0.22);

  // 伞架（门口）
  v.box(R, 7.18, 7.62, 0, 0.5, 7.0, 7.46, K.toon(0x6c7992));
  v.box(R, 7.15, 7.65, 0.5, 0.58, 6.97, 7.49, K.toon(0x8d99b0));
  const uCols = [0xf2c94c, 0x4f9fa8, 0xe06fa0, 0x3f5f9e];
  for (let i = 0; i < 4; i++) {
    const ux = 7.26 + (i % 2) * 0.26, uz = 7.1 + Math.floor(i / 2) * 0.24;
    const u = v.cyl(R, ux, 0.12, 0.92, uz, 0.028, 0.045, K.toon(uCols[i]), { seg: 10 });
    u.rotation.z = (i % 2 ? -1 : 1) * 0.07;
    v.cyl(R, ux, 0.92, 1.1, uz, 0.018, 0.018, K.toon(0xe8eef6), { seg: 8 });
  }

  // 绿植（右前角）
  v.cyl(R, 11.6, 0, 0.42, 3.05, 0.24, 0.18, K.toon(0xc76f4a), { seg: 14 });
  v.cyl(R, 11.6, 0.42, 0.5, 3.05, 0.26, 0.26, K.toon(0xd9825c), { seg: 14 });
  v.ico(R, 11.6, 0.95, 3.05, 0.32, K.toon(0x3f8b6d), { detail: 1 });
  v.ico(R, 11.44, 0.76, 2.92, 0.22, K.toon(0x2f735a), { detail: 1 });
  v.ico(R, 11.8, 0.8, 3.2, 0.24, K.toon(0x52a17e), { detail: 1 });

  // ------------------------------ 吊灯 ×4 ------------------------------
  for (const [lx, lz] of [[3.1, 3.0], [3.1, 5.5], [6.4, 3.1], [9.7, 3.6]]) {
    v.cyl(R, lx, 2.62, 3.22, lz, 0.012, 0.012, K.toon(0x3a4460), { seg: 6, cast: false });
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.34, 0.24, 18, 1, true),
      K.toon(0x2f6f62, { side: THREE.DoubleSide }),
    );
    shade.position.set(lx, 2.54, lz);
    v.finish(shade, R, { cast: false });
    v.ico(R, lx, 2.42, lz, 0.085, K.glow(0xffe2a8, 2.1), { detail: 1, cast: false });
    v.glowSprite(R, lx, 2.44, lz, 1.9, 1.6, 0xffd28a, 0.42);
  }

  // 门口地垫 + 透进来的夜光
  v.plane(R, 1.5, 0.56, K.glowMap(T.mat, 1.0), 6.0, 0.045, 7.36, { rx: -PI / 2 });
  v.plane(R, 2.8, 1.8, K.glow(0x7f9cff, 1, { transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }), 6.0, 0.05, 6.9, { rx: -PI / 2, layer: 1, order: 2 });

  v.shopExitGlow = v.glowPool(R, 6.0, 0.055, 7.1, 2.9, 2.3, 0x8fe0ff, 0.3);
  // 店员世界坐标
  v.npc = { x: OX + 7.82, y: OZ + 3.95 };
}
