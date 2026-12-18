// 雨夜便利店 · 三渲二街区场景（街道微缩模型）
// 全部是真实 3D 几何：卡通材质 + 墨线描边（后期）+ 静态阴影 + 发光招牌/窗户触发泛光。

import * as THREE from '/vendor/three.module.js';

const PI = Math.PI;

export const STORE_BOX = { x0: 3.11, x1: 15.59, z0: 1.11, z1: 9.59, h: 3.2 };
export const STORE_DOOR_X = 9.35;
export const PUB_BOX = { x0: 15.85, x1: 21.3, z0: 4.9, z1: 9.8, h: 3.55 };

export function buildStreet(v) {
  const K = v.kit, T = v.T;
  const S = v.street = new THREE.Scene();
  v.propRefs = {};
  S.background = K.bgTexture();
  v.streetLayer = new THREE.Group(); S.add(v.streetLayer);
  v.streetFx = new THREE.Group(); S.add(v.streetFx);

  // ------------------------------ 灯光 ------------------------------
  const hemi = new THREE.HemisphereLight(0x6680d8, 0x221a36, 2.4);
  S.add(hemi);
  const sun = new THREE.DirectionalLight(0xa4b8ff, 0.9);
  // 小镇四次扩建后阴影范围覆盖整座街区（约 82 × 125，含东侧河堤码头区、南街生活区、南站铁道老仓区与南岸河堤夜市 / 绿地）
  sun.position.set(28.5, 20, 55.6);
  sun.target.position.set(39.8, 0, 61.1);
  S.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -68; sc.right = 68; sc.top = 68; sc.bottom = -68; sc.near = 2; sc.far = 190;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.08;
  S.add(sun);

  // ------------------------------ 微缩底座（覆盖整个小镇） ------------------------------
  const base = v.group(S);
  v.plane(base, 24, 22, K.toonMap(T.ground), 12, 0, 11, { rx: -PI / 2, cast: false });

  const slab = K.toon(0x14203f);
  v.box(base, -1.0, 80.6, -1.16, -0.02, -1.0, 123.2, slab, { cast: false, receive: false });
  // 顶沿亮边
  const rim = K.toon(0x33487a);
  v.box(base, -1.0, 80.6, -0.02, 0.04, -1.0, -0.72, rim, { cast: false, receive: false });
  v.box(base, -1.0, 80.6, -0.02, 0.04, 122.92, 123.2, rim, { cast: false, receive: false });
  v.box(base, -1.0, -0.72, -0.02, 0.04, -0.72, 122.92, rim, { cast: false, receive: false });
  v.box(base, 80.32, 80.6, -0.02, 0.04, -0.72, 122.92, rim, { cast: false, receive: false });
  // 金色腰线 + 下层底盘
  v.box(base, -1.06, 80.66, -1.4, -1.16, -1.06, 123.26, K.toon(0xb08a45), { cast: false, receive: false });
  v.box(base, -1.55, 81.15, -1.95, -1.4, -1.55, 123.75, K.toon(0x080d22), { cast: false, receive: false });

  // ------------------------------ 便利店外观 ------------------------------
  // 店体墙体 / 室内家具在 toon-shop.js 里（同一场景、带门洞的真实房间）；
  // 这里只做外立面、屋顶与招牌。v.storeFacade 在进店俯视时整体隐藏（剖开屋顶）。
  (function store() {
    const g = v.group(S);
    v.storeFacade = g;
    const { x0, x1, z0, z1, h } = STORE_BOX;
    const DOOR_X = STORE_DOOR_X;

    // 屋顶板 + 女儿墙
    v.box(g, x0 - 0.08, x1 + 0.08, h, h + 0.12, z0 - 0.08, z1 + 0.08, K.toon(0x8592b4));
    const par = K.toon(0xa7b1cc);
    v.box(g, x0 - 0.08, x1 + 0.08, h + 0.12, h + 0.42, z0 - 0.08, z0 + 0.16, par);
    v.box(g, x0 - 0.08, x1 + 0.08, h + 0.12, h + 0.42, z1 - 0.16, z1 + 0.08, par);
    v.box(g, x0 - 0.08, x0 + 0.16, h + 0.12, h + 0.42, z0 + 0.16, z1 - 0.16, par);
    v.box(g, x1 - 0.16, x1 + 0.08, h + 0.12, h + 0.42, z0 + 0.16, z1 - 0.16, par);

    // 屋顶空调（顶面贴风扇贴图）
    const acSide = K.toon(0xb7c2d6);
    const acTop = K.toonMap(T.acTop);
    const acMats = [acSide, acSide, acTop, acSide, acSide, acSide];
    const acUnit = (ax0, ax1, ay0, ay1, az0, az1) => v.boxM(g, ax0, ax1, ay0, ay1, az0, az1, acMats);
    acUnit(4.85, 6.05, h + 0.12, h + 0.84, 4.3, 5.2);
    acUnit(6.35, 7.55, h + 0.12, h + 0.84, 4.3, 5.2);
    v.box(g, 4.95, 6.95, h + 0.12, h + 0.2, 5.2, 5.3, acSide);
    // 屋顶通风管
    v.cyl(g, 12.9, h + 0.12, h + 1.27, 4.0, 0.11, 0.11, K.toon(0xa9b5cb), { seg: 12 });
    v.cyl(g, 12.9, h + 1.27, h + 1.42, 4.0, 0.19, 0.19, K.toon(0x8d9ab4), { seg: 12 });
    v.cyl(g, 12.9, h + 1.04, h + 1.16, 4.0, 0.16, 0.16, K.toon(0x8d9ab4), { seg: 12 });
    // 屋顶检修口
    v.box(g, 11.3, 12.7, h + 0.12, h + 0.56, 2.3, 3.6, K.toon(0xd8deea));
    v.box(g, 11.2, 12.8, h + 0.56, h + 0.66, 2.2, 3.7, K.toon(0xedf0f6));

    // ---------- 正立面：基座 / 两侧橱窗 / 门柱 ----------
    const fg = K.toon(0x235749);
    const fgLt = K.toon(0x2c6a5c);
    v.box(g, x0, x1, 0, 0.16, z1, z1 + 0.09, K.toon(0x3b4a66));
    const win = (cx, w) => {
      v.plane(g, w, 1.86, K.glowMap(T.windowDisplay, 1.16), cx, 1.37, z1 + 0.02);
      v.plane(g, w, 1.86, K.glowMap(T.glassPane, 1, { transparent: true, opacity: 0.85, depthWrite: false }), cx, 1.37, z1 + 0.035);
      v.box(g, cx - w / 2 - 0.1, cx + w / 2 + 0.1, 0.4, 0.47, z1, z1 + 0.16, fgLt);
    };
    win(5.875, 4.55);
    win(12.825, 4.55);
    // 竖向窗框 / 门柱
    for (const [a, b] of [[3.3, 3.46], [6.0, 6.12], [8.18, 8.4], [10.3, 10.52], [12.5, 12.62], [15.22, 15.4]]) {
      v.box(g, a, b, 0, 2.62, z1, z1 + 0.1, fg);
    }
    // 横梁
    v.box(g, x0, x1, 2.3, 2.44, z1, z1 + 0.1, fg);
    v.box(g, x0, x1, 2.62, 2.78, z1, z1 + 0.12, fg);
    // 门楣暗框
    v.box(g, 8.4, 10.3, 2.5, 2.62, z1 - 0.02, z1 + 0.1, fg);

    // ---------- 玻璃自动门（双扇，感应滑动） ----------
    const doorGlass = K.glowMap(T.glassPane, 1, { transparent: true, opacity: 0.55, depthWrite: false });
    const mkDoorPanel = (cx, handleSide) => {
      const d = v.group(g, cx, 0, 0);
      v.plane(d, 0.8, 2.3, doorGlass, 0, 1.36, z1 + 0.035);
      v.box(d, -0.42, -0.36, 0.06, 2.56, z1 + 0.02, z1 + 0.08, fgLt);
      v.box(d, 0.36, 0.42, 0.06, 2.56, z1 + 0.02, z1 + 0.08, fgLt);
      v.box(d, -0.42, 0.42, 2.5, 2.56, z1 + 0.02, z1 + 0.08, fgLt);
      v.box(d, -0.42, 0.42, 0.06, 0.12, z1 + 0.02, z1 + 0.08, fgLt);
      // 把手
      v.box(d, handleSide * 0.2 - 0.025, handleSide * 0.2 + 0.025, 0.92, 1.4, z1 + 0.08, z1 + 0.11, K.toon(0xf3ead4));
      // 自动门贴纸
      v.box(d, -0.19, 0.19, 1.56, 1.68, z1 + 0.082, z1 + 0.086, K.toon(0x2f6a5b));
      return d;
    };
    const doorL = mkDoorPanel(8.92, 1);
    const doorR = mkDoorPanel(9.78, -1);
    v.storeDoor = { left: doorL, right: doorR, baseL: 8.92, baseR: 9.78, open: 0 };

    // ---------- 店头大招牌（发光） ----------
    v.box(g, 4.4, 14.3, 2.8, 3.78, z1 - 0.02, z1 + 0.24, K.toon(0xf3ead4));
    v.plane(g, 8.6, 0.9, K.glowMap(T.sign, 1.42), DOOR_X, 3.29, z1 + 0.255);
    v.glowSprite(g, DOOR_X, 3.1, z1 + 1.0, 10.5, 2.6, 0xffd08a, 0.14);

    // ---------- 遮阳棚（横跨整面） ----------
    const aw = v.boxM(g, 3.6, 15.1, -0.035, 0.035, -0.5, 0.5, [
      K.toon(0xefe7d4), K.toon(0xefe7d4), K.toonMap(T.stripes), K.toon(0x3f7a66),
      K.toon(0xefe7d4), K.toon(0xefe7d4),
    ]);
    aw.position.set(DOOR_X, 2.56, z1 + 0.46);
    aw.rotation.x = 0.3;
    // 垂边（波浪下缘）
    v.plane(g, 11.4, 0.32, K.glowMap(T.valance, 1.0, { transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, fog: false }), DOOR_X, 2.26, z1 + 0.955);

    // 西墙（朝 -x）：排水管 / 暖窗 / 海报
    v.cyl(g, x0 - 0.06, 0, h, 4.4, 0.055, 0.055, K.toon(0x93a0ba), { seg: 10 });
    v.plane(g, 0.92, 0.62, K.glowMap(T.litWindow2, 1.1), x0 - 0.02, 2.0, 4.2, { ry: -PI / 2 });
    v.box(g, x0 - 0.05, x0, 2.34, 2.4, 3.68, 4.72, K.toon(0x4a5678));
    v.box(g, x0 - 0.05, x0, 1.6, 1.66, 3.68, 4.72, K.toon(0x4a5678));
    v.plane(g, 0.62, 0.85, K.glowMap(T.poster0, 1.0), x0 - 0.02, 1.35, 6.8, { ry: -PI / 2 });

    // 东墙（朝 +x）：排水管 / 空调外机 / 海报
    v.cyl(g, x1 + 0.06, 0, h, 4.2, 0.055, 0.055, K.toon(0x93a0ba), { seg: 10 });
    v.box(g, x1, x1 + 0.3, 1.9, 2.56, 2.0, 3.2, K.toon(0xb7c2d6));
    v.plane(g, 0.56, 0.56, K.toonMap(T.acTop), x1 + 0.31, 2.23, 2.6, { ry: PI / 2 });
    v.plane(g, 0.56, 0.76, K.glowMap(T.poster1, 1.0), x1 + 0.02, 1.5, 6.1, { ry: PI / 2 });

    // 北墙（朝 -z）：后门 / 门灯 / 横幅 / 管线
    v.box(g, 11.0, 12.0, 0, 2.12, z0 - 0.08, z0, K.toon(0x2f6a5b));
    v.box(g, 11.16, 11.84, 0.35, 1.15, z0 - 0.1, z0 - 0.08, K.toon(0x275a4d));
    v.box(g, 11.35, 11.53, 0.98, 1.06, z0 - 0.12, z0 - 0.1, K.toon(0xc9d2e2));
    v.box(g, 11.25, 11.75, 2.24, 2.36, z0 - 0.14, z0, K.toon(0x4a5678));
    v.glowSprite(g, 11.5, 2.2, z0 - 0.22, 1.5, 1.1, 0xffc780, 0.5);
    v.plane(g, 2.6, 0.28, K.glowMap(T.banner, 1.0), 13.9, 2.35, z0 - 0.02, { ry: PI });
    v.cyl(g, 4.0, 0, h, z0 - 0.06, 0.055, 0.055, K.toon(0x8a97b3), { seg: 10 });
  })();

  // ------------------------------ 酒馆外观 ------------------------------
  (function pub() {
    const g = v.group(S);
    const { x0, x1, z0, z1, h } = PUB_BOX;

    v.box(g, x0, x1, 0, h, z0, z1, K.toon(0x6f7ea4));
    v.box(g, x0 - 0.08, x1 + 0.08, h, h + 0.12, z0 - 0.08, z1 + 0.08, K.toon(0x606c92));
    const par = K.toon(0x8c98ba);
    v.box(g, x0 - 0.08, x1 + 0.08, h + 0.12, h + 0.42, z0 - 0.08, z0 + 0.16, par);
    v.box(g, x0 - 0.08, x1 + 0.08, h + 0.12, h + 0.42, z1 - 0.16, z1 + 0.08, par);
    v.box(g, x0 - 0.08, x0 + 0.16, h + 0.12, h + 0.42, z0 + 0.16, z1 - 0.16, par);
    v.box(g, x1 - 0.16, x1 + 0.08, h + 0.12, h + 0.42, z0 + 0.16, z1 - 0.16, par);

    // 天台水塔
    const tank = v.group(g, 19.85, h + 0.12, 6.3);
    const legM = K.toon(0x2c3654);
    for (const [lx, lz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
      v.box(tank, lx - 0.05, lx + 0.05, 0, 0.62, lz - 0.05, lz + 0.05, legM);
    }
    v.box(tank, -0.5, 0.5, 0.56, 0.64, -0.5, 0.5, legM);
    v.cyl(tank, 0, 0.62, 1.62, 0, 0.56, 0.56, K.toon(0x8a99c2), { seg: 18 });
    v.cyl(tank, 0, 1.62, 1.84, 0, 0.12, 0.62, K.toon(0x9aa8cf), { seg: 18 });
    v.cyl(tank, 0, 1.62, 1.68, 0, 0.6, 0.6, K.toon(0xb9c4e0), { seg: 18 });

    // 天线
    v.cyl(g, 16.95, h + 0.12, h + 2.35, 5.55, 0.03, 0.04, K.toon(0x2c3654), { seg: 8 });
    for (const [ay, aw] of [[h + 2.2, 0.9], [h + 2.0, 0.7], [h + 1.8, 0.55]]) {
      v.box(g, 16.95 - aw / 2, 16.95 + aw / 2, ay - 0.025, ay + 0.025, 5.53, 5.57, K.toon(0x2c3654));
    }
    // 天台空调
    const acSide = K.toon(0xb7c2d6);
    v.boxM(g, 17.25, 18.25, h + 0.12, h + 0.84, 5.0, 5.8, [acSide, acSide, K.toonMap(T.acTop), acSide, acSide, acSide]);
    // 屋顶灯（暖）
    v.cyl(g, 18.95, h + 0.12, h + 0.9, 8.3, 0.11, 0.11, K.toon(0x2c3654), { seg: 8 });
    v.box(g, 18.85, 19.05, h + 0.9, h + 0.96, 8.2, 8.42, K.toon(0x2c3654));
    v.glowSprite(g, 18.95, h + 0.86, 8.3, 1.6, 1.1, 0xffc680, 0.45);

    // 正面：招牌
    v.box(g, 17.35, 19.75, 2.3, 3.08, z1 - 0.02, z1 + 0.12, K.toon(0x2d2238));
    v.plane(g, 2.26, 0.75, K.glowMap(T.pubSign, 1.2), 18.55, 2.69, z1 + 0.13);

    // 正面：木门
    v.box(g, 18.2, 18.88, 0, 2.14, z1 - 0.02, z1 + 0.08, K.toon(0x3c2a45));
    v.box(g, 18.28, 18.8, 0.35, 1.05, z1 + 0.08, z1 + 0.1, K.toon(0x4d3757));
    v.box(g, 18.28, 18.8, 1.22, 1.9, z1 + 0.08, z1 + 0.1, K.toon(0x4d3757));
    v.cyl(g, 18.76, 0.92, 1.12, z1 + 0.11, 0.025, 0.025, K.toon(0xe0b25e), { seg: 8 });
    // 门楣小窗
    v.plane(g, 0.5, 0.2, K.glowMap(T.litWindow2, 1.1), 18.54, 2.2, z1 + 0.09);

    // 正面：一楼暖窗
    v.box(g, 19.1, 20.78, 1.18, 2.3, z1 - 0.02, z1 + 0.08, K.toon(0x2d3a5c));
    v.plane(g, 1.52, 1.0, K.glowMap(T.litWindow, 1.22), 19.94, 1.74, z1 + 0.09);
    // 窗台花箱
    v.box(g, 19.15, 20.72, 1.02, 1.16, z1 + 0.08, z1 + 0.26, K.toon(0x7a5a44));
    for (let i = 0; i < 5; i++) {
      v.ico(g, 19.35 + i * 0.3, 1.24, z1 + 0.17, 0.12, K.toon(i % 2 ? 0x3f8b6d : 0x52a17e), { detail: 0, cast: false });
    }

    // 二楼暖窗 + 小阳台栏杆
    v.box(g, 19.25, 20.45, 2.58, 3.24, z1 - 0.02, z1 + 0.08, K.toon(0x2d3a5c));
    v.plane(g, 1.1, 0.56, K.glowMap(T.litWindow2, 1.1), 19.85, 2.91, z1 + 0.09);
    const rail = K.toon(0x27314e);
    v.box(g, 19.0, 20.7, 2.42, 2.46, z1 + 0.28, z1 + 0.32, rail);
    v.box(g, 19.0, 20.7, 2.72, 2.76, z1 + 0.28, z1 + 0.32, rail);
    for (let i = 0; i <= 6; i++) {
      v.box(g, 19.0 + i * 0.283 - 0.015, 19.0 + i * 0.283 + 0.015, 2.42, 2.76, z1 + 0.285, z1 + 0.315, rail);
    }
    v.box(g, 19.0, 20.7, 2.4, 2.44, z1 + 0.02, z1 + 0.32, K.toon(0x8a95b6));

    // 红灯笼
    v.cyl(g, 17.9, 2.44, 2.62, z1 + 0.26, 0.015, 0.015, K.toon(0x2c2238), { seg: 6 });
    v.ico(g, 17.9, 2.12, z1 + 0.26, 0.24, K.glow(0xff7a52, 1.9), { detail: 1, cast: false });
    v.cyl(g, 17.9, 2.33, 2.38, z1 + 0.26, 0.1, 0.12, K.toon(0x2d2238), { seg: 12 });
    v.cyl(g, 17.9, 1.86, 1.91, z1 + 0.26, 0.12, 0.1, K.toon(0x2d2238), { seg: 12 });
    v.glowSprite(g, 17.9, 2.12, z1 + 0.42, 2.2, 2.2, 0xff8a58, 0.45);

    // 东墙（朝 +x）：暖窗 / 外机 / 铁梯
    v.plane(g, 0.7, 0.62, K.glowMap(T.litWindow2, 1.05), x1 + 0.02, 1.85, 7.3, { ry: PI / 2 });
    v.box(g, x1, x1 + 0.24, 2.0, 2.5, 5.4, 6.2, K.toon(0xb7c2d6));
    const lad = K.toon(0x27314e);
    v.box(g, x1 + 0.06, x1 + 0.1, 0.5, h + 0.3, 8.72, 8.76, lad);
    v.box(g, x1 + 0.06, x1 + 0.1, 0.5, h + 0.3, 9.08, 9.12, lad);
    for (let i = 0; i < 10; i++) {
      const ry = 0.65 + i * 0.32;
      v.box(g, x1 + 0.07, x1 + 0.09, ry - 0.02, ry + 0.02, 8.76, 9.08, lad);
    }
    v.cyl(g, x1 + 0.06, 0, h, 5.05, 0.055, 0.055, K.toon(0x8a97b3), { seg: 10 });

    // 北墙（朝 -z）：旧海报 / 小窗 / 管线
    v.plane(g, 0.66, 0.62, K.glowMap(T.litWindow2, 0.8), 20.2, 2.2, z0 - 0.02, { ry: PI });
    v.plane(g, 0.6, 0.84, K.glowMap(T.poster2, 1.0), 16.6, 1.55, z0 - 0.02, { ry: PI });
    v.cyl(g, x0 + 0.25, 0, h, z0 - 0.06, 0.05, 0.05, K.toon(0x8a97b3), { seg: 10 });
  })();

  // ------------------------------ 自动售货机 ×2 ------------------------------
  (function vending() {
    const build = (x0, x1, kind, tex) => {
      const z0 = 9.86, z1 = 10.46;
      const body = kind === 'red' ? 0xd94a45 : 0x3d6ec4;
      v.box(S, x0, x1, 0, 1.84, z0, z1, K.toon(body));
      v.box(S, x0 - 0.03, x1 + 0.03, 1.84, 1.94, z0 - 0.03, z1 + 0.03, K.toon(0xe4ebf5));
      v.box(S, x0, x1, 0, 0.08, z0, z1, K.toon(0x2b3554));
      v.plane(S, 0.8, 1.68, K.glowMap(tex, 1.18), (x0 + x1) / 2, 0.92, z1 + 0.012);
      v.glowSprite(S, (x0 + x1) / 2, 1.1, z1 + 0.35, 2.3, 1.8, kind === 'red' ? 0xff7a70 : 0x7fa8ff, 0.22);
    };
    build(16.55, 17.41, 'red', T.vmRed);
    build(17.55, 18.41, 'blue', T.vmBlue);
  })();

  // ------------------------------ 红绿灯 ------------------------------
  (function traffic() {
    const g = v.group(S);
    const poleM = K.toon(0x8f9bb6);
    v.cyl(g, 4.05, 0, 3.98, 13.51, 0.075, 0.11, poleM, { seg: 12 });
    v.cyl(g, 4.05, 0, 0.16, 13.51, 0.17, 0.19, K.toon(0x6c7a98), { seg: 12 });
    // 车辆灯箱
    v.box(g, 3.86, 4.24, 2.6, 3.42, 13.46, 13.68, K.toon(0x394560));
    v.box(g, 3.83, 4.27, 3.38, 3.45, 13.6, 13.78, K.toon(0x2b3652));
    // 行人灯箱
    v.box(g, 3.93, 4.17, 1.94, 2.32, 13.5, 13.68, K.toon(0x394560));
    v.box(g, 3.91, 4.19, 2.3, 2.35, 13.62, 13.76, K.toon(0x2b3652));
    // 按钮盒
    v.box(g, 3.99, 4.11, 1.02, 1.2, 13.58, 13.7, K.toon(0xe8c24a));
    v.cyl(g, 4.05, 1.08, 1.14, 13.71, 0.028, 0.028, K.glow(0xfff1c4, 1.5), { seg: 10, rx: PI / 2, cast: false });

    const mkMat = () => new THREE.MeshBasicMaterial({ color: 0x243250 });
    const lamp = (x, y, r) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 22), mkMat());
      m.position.set(x, y, 13.685);
      v.finish(m, g, { cast: false });
      return m.material;
    };
    const tl = { veh: [], ped: [], pedGlow: null };
    const red = lamp(4.05, 3.26, 0.105);
    const yellow = lamp(4.05, 3.02, 0.105);
    const green = lamp(4.05, 2.78, 0.105);
    tl.veh.push({ red, yellow, green });
    tl.ped.push(lamp(4.05, 2.13, 0.08));
    tl.pedGlow = v.glowSprite(g, 4.05, 2.13, 13.78, 0.9, 0.9, 0x6dffb0, 0);
    v.tl = tl;
  })();

  // ------------------------------ 人行横道标志牌 ------------------------------
  (function crossSign() {
    const g = v.group(S);
    v.cyl(g, 3.46, 0, 2.72, 13.93, 0.04, 0.05, K.toon(0x8f9bb6), { seg: 10 });
    v.box(g, 3.28, 3.64, 2.44, 2.8, 13.9, 13.95, K.toon(0x2f63c8));
    v.plane(g, 0.34, 0.34, K.glowMap(T.crossSign, 1.15), 3.46, 2.62, 13.96);
  })();

  // ------------------------------ 消防栓 / 垃圾桶 ------------------------------
  (function hydrantBin() {
    // 消防栓
    const g = v.group(S);
    const red = K.toon(0xd8453c);
    v.cyl(g, 9.41, 0, 0.09, 13.53, 0.19, 0.21, K.toon(0xb73630), { seg: 14 });
    v.cyl(g, 9.41, 0.09, 0.62, 13.53, 0.13, 0.15, red, { seg: 14 });
    v.cyl(g, 9.41, 0.62, 0.7, 13.53, 0.17, 0.17, red, { seg: 14 });
    v.cyl(g, 9.41, 0.7, 0.82, 13.53, 0.09, 0.14, K.toon(0xe8b04a), { seg: 14 });
    v.cyl(g, 9.41, 0.82, 0.9, 13.53, 0.05, 0.05, K.toon(0xe8b04a), { seg: 10 });
    v.rod(g, 9.16, 0.46, 13.53, 9.66, 0.46, 13.53, 0.065, red, { seg: 10 });
    v.cyl(g, 9.15, 0.38, 0.54, 13.53, 0.085, 0.085, K.toon(0xe8b04a), { seg: 10 });
    v.rod(g, 9.41, 0.46, 13.53, 9.41, 0.46, 13.74, 0.06, red, { seg: 10 });
    v.cyl(g, 9.41, 0.4, 0.52, 13.75, 0.075, 0.075, K.toon(0xe8b04a), { seg: 10 });

    // 垃圾桶
    v.cyl(S, 14.84, 0, 0.6, 10.14, 0.2, 0.17, K.toon(0x4f7c72), { seg: 14 });
    v.cyl(S, 14.84, 0.6, 0.7, 10.14, 0.22, 0.22, K.toon(0x3f665e), { seg: 14 });
    v.cyl(S, 14.84, 0.7, 0.76, 10.14, 0.06, 0.2, K.toon(0x365950), { seg: 14 });
    v.box(S, 14.72, 14.96, 0.36, 0.46, 10.3, 10.35, K.toon(0x22304a));
  })();

  // ------------------------------ 外卖摩托 ------------------------------
  (function scooter() {
    const g = v.group(S, 12.39, 0, 11.5);
    v.propRefs.scooter = g;
    const cream = K.toon(0xe9e6de), dark = K.toon(0x2a3452), steel = K.toon(0x93a0ba);
    const mkWheel = (lz) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16), dark);
      w.rotation.z = PI / 2; w.position.set(0, 0.24, lz);
      v.finish(w, g, {});
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 12), steel);
      hub.rotation.z = PI / 2; hub.position.set(0, 0.24, lz);
      v.finish(hub, g, {});
    };
    mkWheel(-0.46); mkWheel(0.42);
    // 踏板与车身
    v.box(g, -0.2, 0.2, 0.3, 0.38, -0.38, 0.12, dark);
    v.box(g, -0.19, 0.19, 0.38, 0.84, 0.0, 0.82, cream);
    v.box(g, -0.22, 0.22, 0.52, 0.6, 0.06, 0.76, dark);
    // 前挡板 + 车头
    v.box(g, -0.19, 0.19, 0.36, 1.02, -0.46, -0.3, cream);
    v.box(g, -0.21, 0.21, 0.42, 0.56, -0.52, -0.42, dark);
    // 车把
    v.rod(g, -0.29, 1.08, -0.4, 0.29, 1.08, -0.4, 0.03, dark, { seg: 8 });
    v.rod(g, 0, 0.62, -0.43, 0, 1.08, -0.4, 0.035, dark, { seg: 8 });
    // 座垫
    v.box(g, -0.16, 0.16, 0.84, 0.95, 0.14, 0.64, dark);
    // 前灯
    v.ico(g, 0, 0.92, -0.51, 0.08, K.glow(0xffe4ae, 1.7), { detail: 1, cast: false });
    // 外卖箱
    v.boxM(g, -0.3, 0.3, 1.02, 1.6, 0.32, 0.92, [
      K.toonMap(T.scooterBox), K.toonMap(T.scooterBox), K.toon(0xef8a3c), K.toon(0xef8a3c),
      K.toonMap(T.scooterBox), K.toonMap(T.scooterBox),
    ]);
    v.box(g, -0.29, 0.29, 1.6, 1.66, 0.35, 0.9, K.toon(0xd9782f));
    // 停车支架
    v.rod(g, -0.09, 0.3, 0.4, -0.09, 0.36, 0.52, 0.025, dark, { seg: 6 });
    v.rod(g, 0.09, 0.3, 0.4, 0.09, 0.36, 0.52, 0.025, dark, { seg: 6 });
  })();

  // ------------------------------ 长椅 ------------------------------
  (function bench() {
    const g = v.group(S);
    const wood = K.toon(0xc08a56), woodD = K.toon(0xa97545), iron = K.toon(0x2b3554);
    for (const lx of [9.94, 11.5]) {
      v.box(g, lx - 0.05, lx + 0.05, 0, 0.46, 19.66, 19.74, iron);
      v.box(g, lx - 0.05, lx + 0.05, 0, 0.46, 20.14, 20.22, iron);
      v.box(g, lx - 0.05, lx + 0.05, 0.42, 0.48, 19.66, 20.22, iron);
      // 靠背支柱
      v.box(g, lx - 0.045, lx + 0.045, 0.44, 1.0, 20.2, 20.3, iron);
    }
    // 座板
    for (const [z0, z1] of [[19.68, 19.83], [19.87, 20.02], [20.06, 20.21]]) {
      v.box(g, 9.84, 11.62, 0.46, 0.52, z0, z1, wood);
    }
    // 靠背
    const b1 = v.box(g, 9.86, 11.6, 0.66, 0.8, 20.24, 20.32, wood);
    const b2 = v.box(g, 9.86, 11.6, 0.86, 1.0, 20.28, 20.36, woodD);
    b1.rotation.x = -0.1; b2.rotation.x = -0.1;
  })();

  // ------------------------------ 公交站牌 ------------------------------
  (function busstop() {
    const g = v.group(S, 15.8, 0, 19.58);
    v.propRefs.busstop = g;
    v.cyl(g, 0, 0, 0.1, 0, 0.2, 0.22, K.toon(0x76839f), { seg: 12 });
    v.cyl(g, 0, 0.1, 2.78, 0, 0.045, 0.055, K.toon(0xb9c4d8), { seg: 10 });
    v.box(g, -0.33, 0.33, 1.86, 2.68, -0.03, 0.04, K.toon(0x24509e));
    v.plane(g, 0.6, 0.75, K.glowMap(T.bus, 1.2), 0, 2.27, 0.045);
    // 时刻表小牌
    v.box(g, -0.16, 0.16, 1.2, 1.64, -0.02, 0.03, K.toon(0xf3ecd9));
    v.box(g, -0.16, 0.16, 1.2, 1.28, 0.03, 0.045, K.toon(0x2e8b6b));
    // 顶盖
    v.box(g, -0.22, 0.22, 2.7, 2.78, -0.05, 0.07, K.toon(0x2f63c8));
  })();

  // ------------------------------ 行道树 ×2 ------------------------------
  (function trees() {
    const build = (tx, tz, key) => {
      const g = v.group(S);
      // 花坛
      v.box(g, tx - 0.56, tx + 0.56, 0, 0.36, tz - 0.56, tz + 0.56, K.toon(0x4d5f8a));
      v.box(g, tx - 0.6, tx + 0.6, 0.36, 0.44, tz - 0.6, tz + 0.6, K.toon(0x62779f));
      v.box(g, tx - 0.46, tx + 0.46, 0.44, 0.45, tz - 0.46, tz + 0.46, K.toon(0x2c3858), { cast: false });
      // 树干
      v.cyl(g, tx, 0.42, 1.95, tz, 0.11, 0.15, K.toon(0x6b5a58), { seg: 12 });
      // 树冠（低面数多面体，卡通块面）
      const canopy = v.group(g, tx, 0, tz);
      v.propRefs[key] = canopy;
      v.ico(canopy, 0, 2.45, 0, 0.98, K.toon(0x3a8069), { detail: 1 }).scale.set(1.08, 0.9, 1.08);
      v.ico(canopy, -0.66, 2.14, 0.18, 0.68, K.toon(0x2f6c5a), { detail: 1 });
      v.ico(canopy, 0.62, 2.2, -0.24, 0.62, K.toon(0x4a8d75), { detail: 1 });
      v.ico(canopy, 0.14, 3.06, 0.1, 0.56, K.toon(0x52977e), { detail: 1 });
    };
    build(1.975, 19.775, 'tree-left');
    build(21.725, 19.775, 'tree-right');
  })();

  // ------------------------------ 电线杆 / 路灯 / 电线 ------------------------------
  (function poles() {
    const mkPole = (px, pz, h, opts = {}) => {
      const g = v.group(S);
      v.cyl(g, px, 0, h, pz, 0.1, 0.155, K.toon(0x9aa6bf), { seg: 14 });
      // 黄黑警示底
      const sb = v.cyl(g, px, 0, 1.18, pz, 0.175, 0.19, K.toonMap(T.stripe), { seg: 14 });
      sb.castShadow = false;
      // 横担
      const arm = K.toon(0x5d6a8c);
      v.box(g, px - 0.95, px + 0.95, h - 0.52, h - 0.44, pz - 0.05, pz + 0.05, arm);
      v.box(g, px - 0.72, px + 0.72, h - 1.0, h - 0.93, pz - 0.05, pz + 0.05, arm);
      // 绝缘子
      const ins = K.toon(0xe2e8f2);
      for (const ix of [-0.86, -0.34, 0.34, 0.86]) {
        v.cyl(g, px + ix, h - 0.44, h - 0.3, pz, 0.055, 0.075, ins, { seg: 8 });
      }
      for (const ix of [-0.62, 0.62]) v.cyl(g, px + ix, h - 0.93, h - 0.82, pz, 0.05, 0.068, ins, { seg: 8 });
      // 变压器
      if (opts.trans) {
        v.cyl(g, px + 0.34, h - 1.75, h - 1.05, pz + 0.02, 0.25, 0.25, K.toon(0x7e8ba9), { seg: 14 });
        v.cyl(g, px + 0.34, h - 1.05, h - 0.96, pz + 0.02, 0.2, 0.27, K.toon(0x93a0bc), { seg: 14 });
        v.box(g, px + 0.12, px + 0.56, h - 1.42, h - 1.36, pz + 0.2, pz + 0.29, K.toon(0x6c7996));
      }
      // 路灯
      if (opts.lamp) {
        const L = opts.lamp;
        v.rod(g, px, h - 0.36, pz, L.x, L.y + 0.16, L.z, 0.05, K.toon(0x59667f), { seg: 8 });
        v.box(g, L.x - 0.2, L.x + 0.2, L.y - 0.02, L.y + 0.12, L.z - 0.17, L.z + 0.17, K.toon(0x4a5678));
        v.box(g, L.x - 0.14, L.x + 0.14, L.y - 0.06, L.y - 0.02, L.z - 0.11, L.z + 0.11, K.glow(0xffe2ae, 2.0), { cast: false });
        v.glowSprite(g, L.x, L.y - 0.12, L.z, 2.6, 2.2, 0xffc87a, 0.5);
        v.glowPool(g, L.x, 0.028, L.z, 7.2, 7.2, 0xffb266, 0.16);
      }
    };
    mkPole(7.1, 10.13, 5.45, { trans: true, lamp: { x: 7.1, y: 4.0, z: 11.8 } });
    mkPole(22.12, 10.9, 5.2, { lamp: { x: 21.3, y: 3.92, z: 12.25 } });
    mkPole(1.7, 18.8, 5.1, { lamp: { x: 2.8, y: 3.9, z: 18.4 } });

    // 电线（悬链线）
    const wires = [
      [[7.95, 4.93, 10.13], [21.28, 4.68, 10.9], 0.55],
      [[6.25, 4.93, 10.13], [22.96, 4.68, 10.9], 0.7],
      [[7.7, 4.45, 10.13], [2.42, 4.58, 18.8], 0.5],
      [[6.5, 4.45, 10.13], [0.98, 4.58, 18.8], 0.62],
      [[7.36, 4.1, 10.13], [8.62, 3.09, 8.7], 0.28],
      [[22.34, 4.45, 10.9], [21.33, 3.68, 8.4], 0.3],
    ];
    const wireMat = new THREE.LineBasicMaterial({ color: 0x131c36 });
    for (const [a, b, sag] of wires) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pts.push(new THREE.Vector3(
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t - Math.sin(PI * t) * sag,
          a[2] + (b[2] - a[2]) * t,
        ));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, wireMat);
      line.layers.set(1);
      S.add(line);
    }
  })();

  // 南侧铁艺围栏已拆除：原 fences 位置现在是通往中央广场 / 雨夜大道的路口

  // ------------------------------ 后巷杂物 / 酒馆门口小物 ------------------------------
  (function clutter() {
    const g = v.group(S);
    // 木箱堆（后巷）
    const crates = [-0.18, -0.14, 0.16, -0.2, 0.3, 0.1, 0.15, -0.25, 0.2];
    const mkCrate = (cx, cy, cz, s, ry) => {
      const m = v.box(g, cx - s / 2, cx + s / 2, cy, cy + s, cz - s / 2, cz + s / 2, K.toonMap(T.crate), { ry });
      m.position.set(cx, cy + s / 2, cz);
      m.rotation.y = ry;
      return m;
    };
    mkCrate(16.82, 0, 3.98, 0.84, crates[0]);
    mkCrate(17.58, 0, 4.06, 0.78, crates[3]);
    mkCrate(16.88, 0.84, 3.99, 0.62, 0.42);
    // 纸箱
    v.box(g, 17.26, 17.78, 0, 0.46, 3.32, 3.82, K.toon(0xc79b66));
    v.box(g, 17.3, 17.74, 0.46, 0.5, 3.36, 3.78, K.toon(0xb08452));
    // 酒馆门口花盆
    v.cyl(g, 21.55, 0, 0.42, 10.25, 0.2, 0.15, K.toon(0xc46a48), { seg: 12 });
    v.ico(g, 21.55, 0.68, 10.25, 0.32, K.toon(0x3f8b6d), { detail: 1 });
    v.ico(g, 21.78, 0.6, 10.3, 0.2, K.toon(0x52a17e), { detail: 1 });
    // 店门口小地垫（街道侧）
    v.plane(g, 1.9, 0.62, K.glowMap(T.matStreet, 1.0, { transparent: false }), STORE_DOOR_X, 0.022, 9.92, { rx: -PI / 2 });
  })();

  // ------------------------------ 灯箱立柱「24」 ------------------------------
  (function pylon() {
    const g = v.group(S);
    v.cyl(g, 7.86, 0, 3.3, 11.42, 0.06, 0.08, K.toon(0x8f9bb6), { seg: 10 });
    v.cyl(g, 7.86, 0, 0.14, 11.42, 0.16, 0.18, K.toon(0x6c7a98), { seg: 12 });
    v.box(g, 7.52, 8.2, 2.48, 3.86, 11.38, 11.44, K.toon(0x1f4384));
    v.box(g, 7.48, 8.24, 3.86, 3.94, 11.34, 11.48, K.toon(0x24509e));
    v.box(g, 7.46, 8.26, 2.42, 2.5, 11.34, 11.48, K.toon(0x24509e));
    // 正反两面灯箱画
    v.plane(g, 0.62, 0.78, K.glowMap(T.pylon, 1.35), 7.86, 3.42, 11.445);
    v.plane(g, 0.62, 0.78, K.glowMap(T.pylon, 1.35), 7.86, 3.42, 11.375, { ry: PI });
    // 下方小牌「便利店」
    v.box(g, 7.54, 8.18, 2.02, 2.34, 11.38, 11.44, K.toon(0xf3ecd9));
    v.plane(g, 0.58, 0.26, K.glowMap(T.smallSign, 1.1), 7.86, 2.18, 11.445);
    v.plane(g, 0.58, 0.26, K.glowMap(T.smallSign, 1.1), 7.86, 2.18, 11.375, { ry: PI });
    v.glowSprite(g, 7.86, 3.4, 11.5, 2.6, 2.2, 0x7fb0ff, 0.2);
  })();

  // ------------------------------ 街面暖光 / 冷光氛围 ------------------------------
  (function glows() {
    // 店前暖光池
    v.glowPool(S, 9.35, 0.03, 10.9, 9.4, 4.8, 0xffb266, 0.13);
    // 酒馆窗口暖光池
    v.glowPool(S, 19.95, 0.03, 10.35, 3.4, 3.0, 0xffb066, 0.13);
    // 红灯笼光池
    v.glowPool(S, 17.95, 0.032, 10.15, 2.6, 2.4, 0xff8a58, 0.2);
  })();
}
