// 雨夜便利店 · 共享世界规则
// 这个文件同时被 Node 服务端和浏览器端加载，保证碰撞、速度、配色完全一致。

export const WORLD = Object.freeze({
  cols: 24,
  rows: 22,
  tileW: 64,
  tileH: 32,
  zUnit: 46,
  // 小镇五次扩建后可行走范围：西侧便利店街区 + 中部广场/商铺 + 南侧公园/地铁站 + 东延河堤码头区 + 南延生活区 + 南站铁道老仓区
  // + 铁路南侧的南岸新区（河堤夜市 / 卡拉OK / 天台 / 南岸绿地，站台到 z 80.6，铁路道口通到 z 122.6）
  bounds: { minX: 1.15, maxX: 78.85, minY: 2.85, maxY: 122.6 },
  // 兴趣区域（AOI）网格：只同步九宫格内的附近玩家，把 O(N²) 出站降到 O(N×同格人数)
  aoiCell: 12,
  aoiRadius: 1,
  playerRadius: 0.27,
  speedUmbrella: 2.45,
  speedOpen: 2.9,
  collectRadius: 0.62,
  maxLights: 12,
  maxPlayers: 120,
  chatMax: 120,
  nameMax: 12,
});

export const COLORS = Object.freeze({
  mustard: {
    id: 'mustard', name: '姜黄',
    coat: '#f4b942', coatDark: '#c88f2b', accent: '#ffe8b3',
    umbrella: '#ffd166', umbrellaDark: '#f0a93b',
    pants: '#26304c', tag: '#ffd166',
  },
  coral: {
    id: 'coral', name: '珊瑚',
    coat: '#ff7f6e', coatDark: '#d95b52', accent: '#ffe0d6',
    umbrella: '#ff9a8b', umbrellaDark: '#e26d62',
    pants: '#2a2f4a', tag: '#ff9c8c',
  },
  teal: {
    id: 'teal', name: '薄荷',
    coat: '#38c9b4', coatDark: '#1e9b8c', accent: '#d6fff7',
    umbrella: '#64e0cd', umbrellaDark: '#2fb5a4',
    pants: '#1f2c44', tag: '#5fe0cf',
  },
  violet: {
    id: 'violet', name: '暮紫',
    coat: '#a98bf5', coatDark: '#7e62cf', accent: '#ebe2ff',
    umbrella: '#c0a6ff', umbrellaDark: '#9276e0',
    pants: '#232a46', tag: '#c3a8ff',
  },
  cream: {
    id: 'cream', name: '奶白',
    coat: '#f0e2c6', coatDark: '#cbb896', accent: '#fff6e6',
    umbrella: '#f6e6c8', umbrellaDark: '#d9c3a0',
    pants: '#2b3350', tag: '#ffe4b8',
  },
  sky: {
    id: 'sky', name: '雾蓝',
    coat: '#6ea8ff', coatDark: '#467fd6', accent: '#e2efff',
    umbrella: '#8ec1ff', umbrellaDark: '#5f97ec',
    pants: '#1e2942', tag: '#8fc2ff',
  },
});

export const COLOR_IDS = Object.freeze(Object.keys(COLORS));
export const DEFAULT_COLOR = 'mustard';

export const EMOTES = Object.freeze([
  { id: 'wave', icon: '👋', label: '挥挥手', key: '1' },
  { id: 'heart', icon: '❤️', label: '比个心', key: '2' },
  { id: 'note', icon: '🎵', label: '哼首歌', key: '3' },
  { id: 'laugh', icon: '😄', label: '笑出声', key: '4' },
  { id: 'sleep', icon: '💤', label: '有点困', key: '5' },
  { id: 'star', icon: '✨', label: '许个愿', key: '6' },
]);
export const EMOTE_IDS = Object.freeze(EMOTES.map((e) => e.id));

// 8 个方向的世界向量（输入发送 -1/0/1）
export const INPUT_DIRS = Object.freeze([
  [0, 0],
  [1, 0], [1, 1], [0, 1], [-1, 1],
  [-1, 0], [-1, -1], [0, -1], [1, -1],
]);

// 朝向向量（1..8 与 INPUT_DIRS 对应，0 表示尚未移动）
export const FACING = Object.freeze([
  [0, 0],
  [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071],
  [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071],
]);

// 便利店室内（局部 12×8 地图）在街区世界里的原点：
// 世界坐标 = (STORE_ORIGIN.x + 室内 x, STORE_ORIGIN.z + 室内 y)
// 整栋店嵌在街区同一场景里，进店只是从门洞走进去，不切换场景。
export const STORE_ORIGIN = Object.freeze({ x: 3.35, z: 1.35 });

// 建筑 / 场景物体（同时用于碰撞与渲染）
// 便利店外轮廓 = 室内原点的 -0.24 外墙 + 12.24 宽 / 8.24 深
export const BUILDINGS = Object.freeze({
  store: { x: 3.11, y: 1.11, w: 12.48, d: 8.48, h: 3.2 },
  side: { x: 15.85, y: 4.9, w: 5.45, d: 4.9, h: 3.55 },
});

// ---------------------------------------------------------------------------
// 便利店室内（局部 12 × 8 地图）。整栋店嵌在街区同一物理世界里：
// 世界坐标 = 原点 + 室内局部坐标；前墙中间（局部 x 5.05..6.95）是真实门洞。
// ---------------------------------------------------------------------------

export const STORE_INTERIOR = Object.freeze({
  id: 'store',
  name: '雨夜便利店',
  cols: 12,
  rows: 8,
  height: 3.2,
  bounds: { minX: 0.5, maxX: 11.5, minY: 0.5, maxY: 8.0 },
  door: { x0: 5.05, x1: 6.95 },
  spawn: [6.0, 6.35],
  exit: { x: 6.0, y: 7.72, r: 0.55 },
  colliders: Object.freeze([
    { id: 'fridges', x: 0.55, y: 0.5, w: 4.4, d: 0.6 },     // 冷柜（后墙左）
    { id: 'hotcase', x: 5.25, y: 0.5, w: 2.15, d: 0.55 },   // 热食柜（后墙中）
    { id: 'coffeebar', x: 7.65, y: 0.5, w: 2.15, d: 0.55 }, // 咖啡机 / 微波炉柜（后墙右）
    { id: 'freezer', x: 10.0, y: 0.65, w: 1.35, d: 0.95 },  // 冰淇淋柜（右后角）
    { id: 'shelf-a', x: 1.55, y: 2.35, w: 3.3, d: 0.62 },   // 零食货架
    { id: 'shelf-b', x: 1.55, y: 4.45, w: 3.3, d: 0.62 },   // 速食货架
    { id: 'counter', x: 8.35, y: 4.45, w: 2.95, d: 0.95 },  // 收银台
    { id: 'magrack', x: 0.5, y: 6.75, w: 2.65, d: 0.62 },   // 杂志架
    { id: 'jukebox', x: 3.5, y: 6.6, w: 0.6, d: 0.6 },      // 点歌机
    { id: 'gacha', x: 10.95, y: 6.2, w: 0.55, d: 0.95 },    // 扭蛋机
    { id: 'umbrella', x: 7.15, y: 7.0, w: 0.5, d: 0.5 },    // 伞架
  ]),
});

// 便利店外壳墙体（世界坐标，前墙在门洞处留 1.9 宽缺口，可真实穿行）
export const STORE_WALLS = Object.freeze([
  { id: 'store-wall-back', x: 3.11, y: 1.11, w: 12.48, d: 0.24 },
  { id: 'store-wall-left', x: 15.35, y: 1.35, w: 0.24, d: 8.24 },
  { id: 'store-wall-right', x: 3.11, y: 1.35, w: 0.24, d: 8.24 },
  { id: 'store-front-left', x: 3.11, y: 9.35, w: 5.29, d: 0.24 },
  { id: 'store-front-right', x: 10.3, y: 9.35, w: 5.29, d: 0.24 },
]);

// 便利店室内换算到世界坐标后的可行走范围 / 出生点 / 出口 / 家具碰撞体
export const STORE_WORLD = Object.freeze({
  // maxY 越过前墙外沿（局部 8.6）：门洞条带可通行，走出门槛后由 crossingZone 切回街区
  bounds: {
    minX: STORE_ORIGIN.x + STORE_INTERIOR.bounds.minX,
    maxX: STORE_ORIGIN.x + STORE_INTERIOR.bounds.maxX,
    minY: STORE_ORIGIN.z + STORE_INTERIOR.bounds.minY,
    maxY: STORE_ORIGIN.z + 8.6,
  },
  spawn: [STORE_ORIGIN.x + STORE_INTERIOR.spawn[0], STORE_ORIGIN.z + STORE_INTERIOR.spawn[1]],
  exit: {
    x: STORE_ORIGIN.x + STORE_INTERIOR.exit.x,
    y: STORE_ORIGIN.z + STORE_INTERIOR.exit.y,
    r: STORE_INTERIOR.exit.r,
  },
  door: {
    x: STORE_ORIGIN.x + (STORE_INTERIOR.door.x0 + STORE_INTERIOR.door.x1) / 2,
    x0: STORE_ORIGIN.x + STORE_INTERIOR.door.x0,
    x1: STORE_ORIGIN.x + STORE_INTERIOR.door.x1,
    z: STORE_ORIGIN.z + 8.0,
    z1: STORE_ORIGIN.z + 8.24,
  },
  colliders: Object.freeze(STORE_INTERIOR.colliders.map((c) => ({
    id: c.id, x: STORE_ORIGIN.x + c.x, y: STORE_ORIGIN.z + c.y, w: c.w, d: c.d,
  }))),
  walls: STORE_WALLS,
});

// ---------------------------------------------------------------------------
// 可进入的室内场景（全部嵌在街区建筑里，和便利店一样有真实门洞，走过去就进屋）
// 每间房占用一栋现有建筑的外轮廓：origin = 建筑左上角（世界坐标），size = 外轮廓宽 / 深 / 高，
// door.side = 门开在哪面墙（N/S/W/E），door.at = 门洞中心（世界坐标），door.w = 门洞宽。
// 墙体（0.24 厚）在门洞处留缺口；家具 solid=true 同时生成碰撞体与模型。
// ---------------------------------------------------------------------------

const WALL_T = 0.24;

function makeRoom(def) {
  const o = def.origin, s = def.size;
  const x0 = o.x, x1 = o.x + s.w, z0 = o.z, z1 = o.z + s.d;
  const T = WALL_T;
  const dr = def.door;
  const a0 = dr.at - dr.w / 2, a1 = dr.at + dr.w / 2;
  const walls = [];
  const push = (id, x, y, w, d) => walls.push(Object.freeze({ id: def.id + '-' + id, x, y, w, d }));

  if (dr.side === 'N') { push('wall-n-l', x0, z0, a0 - x0, T); push('wall-n-r', a1, z0, x1 - a1, T); }
  else push('wall-n', x0, z0, s.w, T);
  if (dr.side === 'S') { push('wall-s-l', x0, z1 - T, a0 - x0, T); push('wall-s-r', a1, z1 - T, x1 - a1, T); }
  else push('wall-s', x0, z1 - T, s.w, T);
  if (dr.side === 'W') { push('wall-w-t', x0, z0, T, a0 - z0); push('wall-w-b', x0, a1, T, z1 - a1); }
  else push('wall-w', x0, z0, T, s.d);
  if (dr.side === 'E') { push('wall-e-t', x1 - T, z0, T, a0 - z0); push('wall-e-b', x1 - T, a1, T, z1 - a1); }
  else push('wall-e', x1 - T, z0, T, s.d);

  const inner = { minX: x0 + T, maxX: x1 - T, minY: z0 + T, maxY: z1 - T };
  // 区域边界：门那一侧向外多留 0.6，让人能走出门槛（由 crossingZone 切回街区）
  const bounds = { ...inner };
  // IN：按 E 进屋后站的位置（离门内沿 1.15，正好在「出口」提示范围内，进门即可再按 E 出门）
  const IN = 1.15, EX = 0.42;
  let spawn, exit, outside;
  if (dr.side === 'S') {
    bounds.maxY = z1 + 0.6; spawn = [dr.at, z1 - T - IN]; exit = { x: dr.at, y: z1 - T - EX, r: 0.55 }; outside = { x: dr.at, y: z1 + 0.45 };
  } else if (dr.side === 'N') {
    bounds.minY = z0 - 0.6; spawn = [dr.at, z0 + T + IN]; exit = { x: dr.at, y: z0 + T + EX, r: 0.55 }; outside = { x: dr.at, y: z0 - 0.45 };
  } else if (dr.side === 'W') {
    bounds.minX = x0 - 0.6; spawn = [x0 + T + IN, dr.at]; exit = { x: x0 + T + EX, y: dr.at, r: 0.55 }; outside = { x: x0 - 0.45, y: dr.at };
  } else {
    bounds.maxX = x1 + 0.6; spawn = [x1 - T - IN, dr.at]; exit = { x: x1 - T - EX, y: dr.at, r: 0.55 }; outside = { x: x1 + 0.45, y: dr.at };
  }

  const colliders = Object.freeze(def.props.filter((p) => p.solid).map((p) => Object.freeze({
    id: def.id + '-' + p.id, x: o.x + p.x, y: o.z + p.z, w: p.w, d: p.d,
    h: p.h || 0.9, type: p.type || 'box',
  })));

  return Object.freeze({
    id: def.id, label: def.label, icon: def.icon, sub: def.sub,
    enter: def.enter, leave: def.leave,
    origin: Object.freeze(o), size: Object.freeze(s),
    // 室内净高：一层可进入的空间高度；高于它的部分属于楼体立面（进屋时随立面一起剖开）
    roomH: def.roomH || Math.min(s.h, 3.4),
    theme: Object.freeze(def.theme),
    props: Object.freeze(def.props.map((p) => Object.freeze(p))),
    walls: Object.freeze(walls), colliders,
    inner: Object.freeze(inner), bounds: Object.freeze(bounds),
    door: Object.freeze({ side: dr.side, at: dr.at, w: dr.w, a0, a1 }),
    spawn: Object.freeze(spawn), exit: Object.freeze(exit), outside: Object.freeze(outside),
    doorRadius: def.doorRadius || 0.95,
    cx: o.x + s.w / 2, cz: o.z + s.d / 2,
  });
}

export const INTERIORS = Object.freeze([
  makeRoom({
    id: 'diner', label: '深夜食堂', icon: '🍜', sub: '通宵营业 · 一碗热拉面',
    enter: '掀开暖帘走进深夜食堂', leave: '掀帘回到雨夜街区',
    origin: { x: 23.4, z: 3.0 }, size: { w: 8.0, d: 6.0, h: 3.0 },
    door: { side: 'S', at: 27.48, w: 1.4 },
    theme: { floor: 0xf1e2c6, wall: 0xffeed4, trim: 0xa94238, accent: 0xffb45c, glow: 0xffc178, wood: 0x8d5a3b, ext: 0x6f5148 },
    props: [
      { id: 'kitchen', x: 0.4, z: 0.3, w: 4.4, d: 0.8, h: 1.45, type: 'shelf', solid: true },
      { id: 'bar', x: 0.4, z: 2.0, w: 4.4, d: 0.9, h: 1.12, type: 'counter', solid: true },
      { id: 'stool1', x: 0.9, z: 3.2, w: 0.7, d: 0.7, h: 0.62, type: 'stool', solid: true },
      { id: 'stool2', x: 2.3, z: 3.2, w: 0.7, d: 0.7, h: 0.62, type: 'stool', solid: true },
      { id: 'stool3', x: 3.7, z: 3.2, w: 0.7, d: 0.7, h: 0.62, type: 'stool', solid: true },
      { id: 'table', x: 5.3, z: 2.3, w: 1.7, d: 1.1, h: 0.76, type: 'table', solid: true },
      { id: 'fridge', x: 6.3, z: 0.3, w: 1.3, d: 0.8, h: 2.05, type: 'cabinet', solid: true },
    ],
  }),
  makeRoom({
    id: 'netcafe', label: '夜猫网咖', icon: '🎮', sub: '通宵开黑 · 还有空机位',
    enter: '推门溜进夜猫网咖', leave: '推门回到雨夜街区',
    origin: { x: 42.4, z: 12.0 }, size: { w: 7.0, d: 8.0, h: 4.4 },
    door: { side: 'W', at: 15.95, w: 1.4 },
    theme: { floor: 0x2b3350, wall: 0x3b4567, trim: 0x6c5ce7, accent: 0x70b7ff, glow: 0x7bc4ff, wood: 0x273052, ext: 0x3a3762 },
    props: [
      { id: 'pca', x: 0.6, z: 0.5, w: 4.4, d: 0.9, h: 0.92, type: 'desk', solid: true },
      { id: 'pcb', x: 0.6, z: 2.3, w: 4.4, d: 0.9, h: 0.92, type: 'desk', solid: true },
      { id: 'chair1', x: 1.1, z: 1.5, w: 0.7, d: 0.7, h: 0.55, type: 'stool', solid: true },
      { id: 'chair2', x: 3.3, z: 1.5, w: 0.7, d: 0.7, h: 0.55, type: 'stool', solid: true },
      { id: 'vm', x: 5.4, z: 0.5, w: 1.2, d: 0.8, h: 2.0, type: 'cabinet', solid: true },
      { id: 'sofa', x: 4.4, z: 5.0, w: 2.0, d: 1.1, h: 0.72, type: 'sofa', solid: true },
      { id: 'counter', x: 0.6, z: 6.6, w: 3.2, d: 0.9, h: 1.08, type: 'counter', solid: true },
    ],
  }),
  makeRoom({
    id: 'bakery', label: '雨夜面包房', icon: '🥐', sub: '刚出炉 · 黄油可颂',
    enter: '推门钻进雨夜面包房', leave: '推门回到雨夜街区',
    origin: { x: 53.4, z: 41.6 }, size: { w: 6.0, d: 5.6, h: 3.5 },
    door: { side: 'S', at: 57.32, w: 1.3 },
    theme: { floor: 0xf6e7c8, wall: 0xfff2d8, trim: 0xd99655, accent: 0xffc974, glow: 0xffd391, wood: 0xa9713f, ext: 0x7a5138 },
    props: [
      { id: 'shelf', x: 0.4, z: 0.3, w: 2.6, d: 0.8, h: 1.95, type: 'shelf', solid: true },
      { id: 'oven', x: 3.6, z: 0.3, w: 1.9, d: 1.0, h: 1.85, type: 'cabinet', solid: true },
      { id: 'display', x: 0.5, z: 1.9, w: 2.6, d: 0.9, h: 1.1, type: 'counter', solid: true },
      { id: 'table', x: 0.6, z: 3.6, w: 1.5, d: 1.0, h: 0.76, type: 'table', solid: true },
      { id: 'crates', x: 2.1, z: 4.2, w: 1.0, d: 0.8, h: 0.7, type: 'crate', solid: true },
    ],
  }),
  makeRoom({
    id: 'stationhall', label: '南站候车大厅', icon: '🚉', sub: '1 站台 · Y01 夜班慢车',
    enter: '推开玻璃门进候车大厅', leave: '推门回到南站站前',
    origin: { x: 21.5, z: 72.45 }, size: { w: 11.5, d: 5.1, h: 5.2 },
    door: { side: 'N', at: 27.3, w: 1.9 },
    theme: { floor: 0xdfe4ee, wall: 0xeef1f7, trim: 0x396a86, accent: 0x7fc8e8, glow: 0xffe0a6, wood: 0x4a6b80, ext: 0x8a6a60 },
    props: [
      { id: 'window', x: 0.8, z: 3.7, w: 3.4, d: 0.7, h: 1.6, type: 'counter', solid: true },
      { id: 'board', x: 7.0, z: 4.1, w: 3.0, d: 0.35, h: 1.45, type: 'board', solid: true },
      { id: 'bench1', x: 1.0, z: 1.7, w: 3.2, d: 0.8, h: 0.55, type: 'bench', solid: true },
      { id: 'bench2', x: 7.3, z: 1.7, w: 3.2, d: 0.8, h: 0.55, type: 'bench', solid: true },
      { id: 'kiosk', x: 9.9, z: 0.4, w: 1.2, d: 0.9, h: 1.6, type: 'cabinet', solid: true },
      { id: 'luggage', x: 0.6, z: 0.4, w: 1.1, d: 0.8, h: 0.8, type: 'crate', solid: true },
    ],
  }),
  makeRoom({
    id: 'innlobby', label: '雨夜旅社大堂', icon: '🏨', sub: '24 小时热水 · 还有空房',
    enter: '推门走进旅社大堂', leave: '推门回到镇南路',
    origin: { x: 35.3, z: 72.45 }, size: { w: 6.1, d: 5.1, h: 6.6 },
    door: { side: 'N', at: 38.35, w: 1.5 },
    theme: { floor: 0xead9c0, wall: 0xf7e9d2, trim: 0x7c5140, accent: 0xe7b980, glow: 0xffcf8f, wood: 0x7b5138, ext: 0x765862 },
    props: [
      { id: 'desk', x: 0.5, z: 3.4, w: 2.9, d: 0.9, h: 1.12, type: 'counter', solid: true },
      { id: 'keys', x: 0.6, z: 4.3, w: 2.6, d: 0.3, h: 1.5, type: 'board', solid: true },
      { id: 'sofa', x: 3.9, z: 2.5, w: 1.8, d: 1.1, h: 0.72, type: 'sofa', solid: true },
      { id: 'lamp', x: 4.7, z: 0.5, w: 1.0, d: 0.9, h: 0.7, type: 'table', solid: true },
      { id: 'luggage', x: 0.5, z: 0.5, w: 1.1, d: 0.8, h: 0.8, type: 'crate', solid: true },
      { id: 'plant', x: 5.0, z: 3.9, w: 0.7, d: 0.7, h: 1.1, type: 'plant', solid: true },
    ],
  }),
  // ---- 南岸新区（铁路以南）：雨夜卡拉OK / 南岸天台 / 地铁雨夜镇站（旧地铁口扩建为完整站厅） ----
  makeRoom({
    id: 'karaoke', label: '雨夜卡拉OK', icon: '🎤', sub: '通宵欢唱 · 霓虹点唱台',
    enter: '推开霓虹门走进雨夜卡拉OK', leave: '推门回到河堤夜市',
    origin: { x: 36.0, z: 89.4 }, size: { w: 9.0, d: 7.0, h: 4.6 },
    door: { side: 'E', at: 92.9, w: 1.6 },
    theme: { floor: 0x2e2444, wall: 0x3a2b5e, trim: 0x7a3b8c, accent: 0xff5fb0, glow: 0xff8fe0, wood: 0x3d2a5a, ext: 0x33284f },
    props: [
      { id: 'stage', x: 0.45, z: 0.35, w: 4.7, d: 1.5, h: 0.42, type: 'stage', solid: true },
      { id: 'screen', x: 1.0, z: 0.26, w: 3.6, d: 0.1, h: 2.2, type: 'screen', solid: true },
      { id: 'spk-l', x: 0.45, z: 1.95, w: 0.6, d: 0.6, h: 1.9, type: 'speaker', solid: true },
      { id: 'spk-r', x: 4.55, z: 1.95, w: 0.6, d: 0.6, h: 1.9, type: 'speaker', solid: true },
      { id: 'mic', x: 2.65, z: 2.15, w: 0.3, d: 0.3, h: 1.45, type: 'mic', solid: true },
      { id: 'sofa', x: 6.5, z: 1.35, w: 2.0, d: 1.1, h: 0.78, type: 'sofa', solid: true },
      { id: 'table', x: 0.7, z: 4.6, w: 1.2, d: 1.0, h: 0.76, type: 'table', solid: true },
      { id: 'stool1', x: 1.05, z: 4.1, w: 0.5, d: 0.45, h: 0.55, type: 'stool', solid: true },
      { id: 'stool2', x: 1.05, z: 5.65, w: 0.5, d: 0.5, h: 0.55, type: 'stool', solid: true },
      { id: 'bar', x: 4.7, z: 5.75, w: 3.2, d: 0.9, h: 1.08, type: 'counter', solid: true },
      { id: 'plant', x: 0.45, z: 6.0, w: 0.6, d: 0.6, h: 1.1, type: 'plant', solid: true },
    ],
  }),
  makeRoom({
    id: 'rooftop', label: '南岸天台', icon: '🌃', sub: '雨夜露台 · 看夜市与河堤灯火',
    enter: '推门走上南岸天台', leave: '下楼回到河堤夜市',
    origin: { x: 36.0, z: 100.0 }, size: { w: 9.0, d: 7.0, h: 7.2 },
    roomH: 2.75,
    door: { side: 'E', at: 103.5, w: 1.6 },
    theme: { floor: 0x8a6d58, wall: 0x6d5c74, trim: 0x4a3f5c, accent: 0xffb86b, glow: 0xffd08a, wood: 0x9c7a54, ext: 0x4b4768 },
    props: [
      { id: 'tank', x: 0.6, z: 0.5, w: 2.2, d: 1.7, h: 2.5, type: 'tank', solid: true },
      { id: 'ac1', x: 3.3, z: 0.42, w: 1.1, d: 0.58, h: 1.05, type: 'ac', solid: true },
      { id: 'ac2', x: 4.8, z: 0.42, w: 1.1, d: 0.58, h: 1.05, type: 'ac', solid: true },
      { id: 'planter', x: 6.4, z: 0.4, w: 2.2, d: 0.6, h: 0.55, type: 'planter', solid: true },
      { id: 'neon', x: 3.4, z: 0.27, w: 3.0, d: 0.1, h: 1.0, type: 'neon', text: '雨夜天台', solid: true },
      { id: 'bench-a', x: 5.0, z: 2.4, w: 2.0, d: 0.8, h: 0.55, type: 'bench', solid: true },
      { id: 'bench-b', x: 1.0, z: 4.8, w: 2.0, d: 0.8, h: 0.55, type: 'bench', solid: true },
      { id: 'crate', x: 3.6, z: 5.7, w: 0.8, d: 0.7, h: 0.7, type: 'crate', solid: true },
      { id: 'scope', x: 7.95, z: 5.55, w: 0.4, d: 0.4, h: 1.35, type: 'scope', solid: true },
      { id: 'lights', x: 2.4, z: 6.5, w: 4.8, d: 0.06, h: 2.1, type: 'lights', solid: true },
      { id: 'plant', x: 0.4, z: 6.1, w: 0.55, d: 0.55, h: 1.05, type: 'plant', solid: true },
    ],
  }),
  makeRoom({
    id: 'metro', label: '地铁雨夜镇站', icon: '🚇', sub: '1 号线 · 末班车 00:40',
    enter: '推开玻璃门走进地铁站厅', leave: '出站回到雨夜大道',
    origin: { x: 39.9, z: 30.45 }, size: { w: 7.2, d: 7.7, h: 4.8 },
    door: { side: 'N', at: 43.5, w: 1.9 },
    theme: { floor: 0xc9d3e4, wall: 0xe4ebf6, trim: 0x2f6db0, accent: 0x6fc4ff, glow: 0xbfe4ff, wood: 0x5c7897, ext: 0x3b4c72 },
    props: [
      { id: 'tvm-l', x: 0.5, z: 0.3, w: 1.1, d: 0.5, h: 1.75, type: 'tvm', solid: true },
      { id: 'tvm-r', x: 5.35, z: 0.3, w: 1.1, d: 0.5, h: 1.75, type: 'tvm', solid: true },
      { id: 'gate-w', x: 0.55, z: 3.2, w: 1.6, d: 0.55, h: 1.08, type: 'gate', solid: true },
      { id: 'gate-e', x: 4.75, z: 3.2, w: 1.6, d: 0.55, h: 1.08, type: 'gate', solid: true },
      { id: 'kiosk', x: 0.35, z: 2.3, w: 0.6, d: 0.9, h: 1.75, type: 'cabinet', solid: true },
      { id: 'bench-a', x: 0.5, z: 5.0, w: 2.0, d: 0.7, h: 0.55, type: 'bench', solid: true },
      { id: 'bench-b', x: 4.9, z: 5.0, w: 2.0, d: 0.7, h: 0.55, type: 'bench', solid: true },
      { id: 'board', x: 3.1, z: 5.0, w: 1.4, d: 0.2, h: 2.0, type: 'board', solid: true },
    ],
  }),
  makeRoom({
    id: 'bathhouse', label: '雨夜汤屋', icon: '♨️', sub: '南岸温泉 · 泡走一身雨',
    enter: '推开暖帘走进雨夜汤屋', leave: '推门回到南岸绿地',
    origin: { x: 5.4, z: 100.3 }, size: { w: 8.0, d: 6.2, h: 3.6 },
    door: { side: 'N', at: 9.4, w: 1.8 },
    theme: { floor: 0x6f8f8c, wall: 0x7d6a5e, trim: 0x3f2f2a, accent: 0xffb27a, glow: 0xffd2a6, wood: 0x8a6a4f, ext: 0x4a4b5e },
    props: [
      { id: 'neon', x: 0.6, z: 0.28, w: 2.0, d: 0.1, h: 0.92, type: 'neon', text: '雨夜汤屋', solid: true },
      { id: 'desk', x: 0.5, z: 1.7, w: 2.8, d: 0.9, h: 1.05, type: 'counter', solid: true },
      { id: 'towel', x: 0.5, z: 0.55, w: 1.4, d: 0.8, h: 1.9, type: 'cabinet', solid: true },
      { id: 'pool', x: 4.8, z: 1.5, w: 2.6, d: 2.4, h: 0.9, type: 'tank', solid: true },
      { id: 'plant', x: 7.1, z: 0.5, w: 0.55, d: 0.55, h: 1.1, type: 'plant', solid: true },
      { id: 'bench-a', x: 1.0, z: 4.9, w: 1.8, d: 0.7, h: 0.55, type: 'bench', solid: true },
      { id: 'bench-b', x: 4.6, z: 4.9, w: 1.8, d: 0.7, h: 0.55, type: 'bench', solid: true },
      { id: 'table', x: 3.5, z: 4.9, w: 1.0, d: 0.8, h: 0.76, type: 'table', solid: true },
      { id: 'drinks', x: 6.9, z: 4.75, w: 0.9, d: 0.7, h: 1.75, type: 'cabinet', solid: true },
      { id: 'neon2', x: 7.5, z: 2.9, w: 0.16, d: 1.5, h: 2.3, type: 'neon', text: '汤', solid: true },
    ],
  }),
  makeRoom({
    id: 'library', label: '雨夜图书馆', icon: '📚', sub: '通宵阅览 · 借一本书带走',
    enter: '推开玻璃门走进雨夜图书馆', leave: '还了书回到雨夜街区',
    origin: { x: 15, z: 21 }, size: { w: 8, d: 6, h: 3.8 },
    door: { side: 'N', at: 19, w: 1.8 },
    theme: { floor: 0x8a7a63, wall: 0xd9cdb4, trim: 0x4a3f30, accent: 0xffd98a, glow: 0xffe9bf, wood: 0x6b5238, ext: 0x4a4438 },
    props: [
      { id: 'neon', x: 0.5, z: 0.28, w: 2.4, d: 0.1, h: 0.9, type: 'neon', text: '雨夜图书馆', solid: true },
      { id: 'desk', x: 0.6, z: 1.6, w: 2.6, d: 0.9, h: 1.05, type: 'counter', solid: true },
      { id: 'card', x: 0.35, z: 0.6, w: 0.7, d: 0.7, h: 1.0, type: 'desk', solid: true },
      { id: 'shelf-l', x: 0.4, z: 3.2, w: 0.6, d: 2.0, h: 2.4, type: 'shelf', solid: true },
      { id: 'shelf-r', x: 6.8, z: 0.6, w: 0.6, d: 2.0, h: 2.4, type: 'shelf', solid: true },
      { id: 'shelf-b', x: 3.4, z: 4.1, w: 0.6, d: 1.4, h: 2.4, type: 'shelf', solid: true },
      { id: 'table', x: 5.0, z: 2.6, w: 1.3, d: 1.0, h: 0.76, type: 'table', solid: true },
      { id: 'bench-a', x: 4.3, z: 3.9, w: 1.8, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'bench-b', x: 6.2, z: 3.9, w: 1.8, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'lamp', x: 5.0, z: 4.6, w: 0.5, d: 0.5, h: 1.7, type: 'lights', solid: true },
    ],
  }),
  makeRoom({
    id: 'flower', label: '雨夜花房', icon: '🌷', sub: '深夜花店 · 带一束花回家',
    enter: '推开花房的玻璃门', leave: '抱着花回到雨夜街区',
    origin: { x: 24, z: 60 }, size: { w: 8, d: 6, h: 3.6 },
    door: { side: 'N', at: 28, w: 1.8 },
    theme: { floor: 0x6f8a72, wall: 0xcfe0d0, trim: 0x35543c, accent: 0xff9ec4, glow: 0xffd0e4, wood: 0x6a8a6a, ext: 0x3f5a48 },
    props: [
      { id: 'neon', x: 0.5, z: 0.28, w: 2.0, d: 0.1, h: 0.9, type: 'neon', text: '雨夜花房', solid: true },
      { id: 'counter', x: 0.6, z: 1.7, w: 2.4, d: 0.9, h: 1.0, type: 'counter', solid: true },
      { id: 'plant-a', x: 0.3, z: 4.6, w: 0.8, d: 0.8, h: 1.3, type: 'planter', solid: true },
      { id: 'plant-b', x: 4.6, z: 0.7, w: 0.8, d: 0.8, h: 1.3, type: 'planter', solid: true },
      { id: 'plant-c', x: 6.9, z: 0.7, w: 0.8, d: 0.8, h: 1.3, type: 'planter', solid: true },
      { id: 'bench', x: 2.0, z: 4.7, w: 2.0, d: 0.7, h: 0.5, type: 'bench', solid: true },
      { id: 'table', x: 5.5, z: 3.2, w: 1.2, d: 1.0, h: 0.76, type: 'table', solid: true },
      { id: 'plant-d', x: 7.0, z: 4.4, w: 0.7, d: 0.7, h: 1.6, type: 'plant', solid: true },
    ],
  }),
  makeRoom({
    id: 'warehouse', label: '旧仓库密室', icon: '🔎', sub: '南站旧仓 · 解开一屋谜题',
    enter: '推开旧仓库生锈的铁门', leave: '带着线索回到雨夜街区',
    origin: { x: 49, z: 58 }, size: { w: 8, d: 6, h: 3.8 },
    door: { side: 'S', at: 53, w: 1.8 },
    theme: { floor: 0x5a5a60, wall: 0x8a8a92, trim: 0x2f2f36, accent: 0xffc06a, glow: 0xffd9a0, wood: 0x6a5a4a, ext: 0x3a3a44 },
    props: [
      { id: 'neon', x: 0.5, z: 5.6, w: 2.2, d: 0.1, h: 0.9, type: 'neon', text: '旧仓库', solid: true },
      { id: 'crate-a', x: 1.2, z: 1.0, w: 1.4, d: 1.2, h: 1.1, type: 'crate', solid: true },
      { id: 'crate-b', x: 3.0, z: 1.0, w: 1.4, d: 1.2, h: 1.1, type: 'crate', solid: true },
      { id: 'crate-c', x: 6.3, z: 1.0, w: 1.2, d: 1.2, h: 0.9, type: 'crate', solid: true },
      { id: 'desk', x: 1.0, z: 3.8, w: 2.2, d: 0.9, h: 1.0, type: 'desk', solid: true },
      { id: 'board', x: 4.4, z: 0.5, w: 1.8, d: 0.2, h: 2.0, type: 'board', solid: true },
      { id: 'screen', x: 6.6, z: 3.6, w: 1.0, d: 0.6, h: 1.7, type: 'screen', solid: true },
      { id: 'lights', x: 1.0, z: 4.6, w: 0.4, d: 0.4, h: 1.0, type: 'lights', solid: true },
    ],
  }),
  makeRoom({
    id: 'tower', label: '雨夜钟楼', icon: '🕰️', sub: '登顶俯瞰 · 全镇尽收眼底',
    enter: '沿着旋梯登上雨夜钟楼', leave: '走下钟楼回到雨夜街区',
    origin: { x: 40, z: 110 }, size: { w: 8, d: 6, h: 4.2 },
    door: { side: 'N', at: 44, w: 1.8 },
    theme: { floor: 0x7a7468, wall: 0xb9b2a2, trim: 0x3a3830, accent: 0xffd98a, glow: 0xffeec4, wood: 0x6a5a48, ext: 0x4a4840 },
    props: [
      { id: 'neon', x: 0.5, z: 0.28, w: 2.0, d: 0.1, h: 0.9, type: 'neon', text: '雨夜钟楼', solid: true },
      { id: 'desk', x: 0.6, z: 1.6, w: 2.0, d: 0.9, h: 1.0, type: 'counter', solid: true },
      { id: 'scope', x: 6.6, z: 1.6, w: 1.0, d: 1.0, h: 1.6, type: 'scope', solid: true },
      { id: 'bench-a', x: 1.4, z: 4.7, w: 1.8, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'bench-b', x: 4.4, z: 4.7, w: 1.8, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'table', x: 5.4, z: 2.8, w: 1.0, d: 0.8, h: 0.76, type: 'table', solid: true },
      { id: 'screen', x: 0.4, z: 5.0, w: 1.4, d: 0.2, h: 1.8, type: 'board', solid: true },
      { id: 'lights', x: 7.0, z: 4.4, w: 0.4, d: 0.4, h: 1.8, type: 'lights', solid: true },
    ],
  }),
  makeRoom({
    id: 'arcade', label: '雨夜电玩城', icon: '🕹', sub: '通宵投币 · 街机与抓娃娃',
    enter: '推门走进雨夜电玩城', leave: '揣着游戏币回到雨夜街区',
    origin: { x: 2, z: 20.5 }, size: { w: 7, d: 6, h: 3.7 },
    door: { side: 'N', at: 5.5, w: 1.7 },
    theme: { floor: 0x3c3358, wall: 0x4a3a72, trim: 0x1f1a38, accent: 0xff5fb0, glow: 0x9fe8ff, wood: 0x413361, ext: 0x2d2748 },
    props: [
      { id: 'neon', x: 0.4, z: 0.28, w: 2.2, d: 0.1, h: 0.9, type: 'neon', text: '雨夜电玩城', solid: true },
      { id: 'cabinet-a', x: 0.5, z: 1.4, w: 0.8, d: 0.9, h: 1.85, type: 'screen', solid: true },
      { id: 'cabinet-b', x: 1.6, z: 1.4, w: 0.8, d: 0.9, h: 1.85, type: 'screen', solid: true },
      { id: 'cabinet-c', x: 0.5, z: 3.5, w: 0.8, d: 0.9, h: 1.85, type: 'screen', solid: true },
      { id: 'claw', x: 5.4, z: 1.2, w: 1.2, d: 1.0, h: 2.1, type: 'cabinet', solid: true },
      { id: 'counter', x: 0.5, z: 4.0, w: 2.2, d: 0.9, h: 1.05, type: 'counter', solid: true },
      { id: 'bench', x: 3.6, z: 4.6, w: 1.8, d: 0.7, h: 0.5, type: 'bench', solid: true },
      { id: 'pinball', x: 5.5, z: 3.8, w: 1.0, d: 1.6, h: 1.3, type: 'table', solid: true },
    ],
  }),
  makeRoom({
    id: 'teahouse', label: '南岸茶屋', icon: '🍵', sub: '雨夜热茶 · 南岸避雨小屋',
    enter: '掀开暖帘走进南岸茶屋', leave: '喝完茶回到南岸绿地',
    origin: { x: 15, z: 106.5 }, size: { w: 6, d: 5, h: 3.5 },
    door: { side: 'N', at: 18, w: 1.7 },
    theme: { floor: 0x7a6a52, wall: 0xd6cdb0, trim: 0x4a382a, accent: 0xffcf8a, glow: 0xffe3b4, wood: 0x8a6a48, ext: 0x5a5248 },
    props: [
      { id: 'neon', x: 0.4, z: 0.28, w: 1.8, d: 0.1, h: 0.86, type: 'neon', text: '南岸茶屋', solid: true },
      { id: 'counter', x: 0.5, z: 1.7, w: 2.4, d: 0.9, h: 1.05, type: 'counter', solid: true },
      { id: 'shelf', x: 0.4, z: 0.6, w: 1.2, d: 0.7, h: 1.9, type: 'shelf', solid: true },
      { id: 'table-a', x: 3.4, z: 1.8, w: 1.2, d: 0.9, h: 0.72, type: 'table', solid: true },
      { id: 'bench-a', x: 0.6, z: 3.8, w: 1.6, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'bench-b', x: 4.2, z: 4.0, w: 1.6, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'plant', x: 5.1, z: 0.5, w: 0.55, d: 0.55, h: 1.1, type: 'plant', solid: true },
      { id: 'screen', x: 1.0, z: 4.1, w: 1.6, d: 0.2, h: 1.6, type: 'board', solid: true },
    ],
  }),
  makeRoom({
    id: 'garage', label: '街角修车铺', icon: '🔧', sub: '雨夜补胎 · 老 Mechanic',
    enter: '推开卷帘门走进修车铺', leave: '推门回到雨夜南街',
    origin: { x: 35, z: 48 }, size: { w: 6, d: 4.5, h: 3.4 },
    door: { side: 'N', at: 38, w: 1.8 },
    theme: { floor: 0x5a5a62, wall: 0x77808c, trim: 0x2a303a, accent: 0xffb35f, glow: 0xffd7a0, wood: 0x6b6258, ext: 0x444b58 },
    props: [
      { id: 'neon', x: 0.4, z: 0.28, w: 2.0, d: 0.1, h: 0.9, type: 'neon', text: '修车铺', solid: true },
      { id: 'counter', x: 0.5, z: 1.1, w: 2.2, d: 0.8, h: 1.02, type: 'counter', solid: true },
      { id: 'lift', x: 3.6, z: 0.6, w: 1.9, d: 1.2, h: 1.15, type: 'crate', solid: true },
      { id: 'tool', x: 0.5, z: 2.6, w: 1.5, d: 0.6, h: 1.8, type: 'cabinet', solid: true },
      { id: 'bench', x: 4.4, z: 2.8, w: 0.6, d: 1.2, h: 0.55, type: 'bench', solid: true },
    ],
  }),
  makeRoom({
    id: 'aquarium', label: '南岸水族馆', icon: '🐠', sub: '深海水光 · 雨夜也能看海',
    enter: '走进南岸水族馆', leave: '离开水族馆回到南岸',
    origin: { x: 30, z: 108 }, size: { w: 9, d: 6, h: 3.8 },
    door: { side: 'N', at: 34.5, w: 2.0 },
    theme: { floor: 0x3a5f7a, wall: 0x9fc6dd, trim: 0x1f3b52, accent: 0x6fe0ff, glow: 0xbff0ff, wood: 0x3a5f7a, ext: 0x2a4a68 },
    props: [
      { id: 'neon', x: 0.5, z: 0.28, w: 2.4, d: 0.1, h: 0.9, type: 'neon', text: '南岸水族馆', solid: true },
      { id: 'counter', x: 0.6, z: 1.7, w: 2.4, d: 0.9, h: 1.0, type: 'counter', solid: true },
      { id: 'tank-a', x: 0.4, z: 2.0, w: 2.4, d: 0.8, h: 2.4, type: 'tank', solid: true },
      { id: 'tank-b', x: 6.0, z: 0.7, w: 2.4, d: 0.8, h: 2.4, type: 'tank', solid: true },
      { id: 'tank-c', x: 4.6, z: 3.8, w: 3.2, d: 1.0, h: 2.6, type: 'tank', solid: true },
      { id: 'bench-a', x: 1.4, z: 4.6, w: 1.8, d: 0.6, h: 0.5, type: 'bench', solid: true },
      { id: 'bench-b', x: 8.0, z: 3.6, w: 0.6, d: 1.8, h: 0.5, type: 'bench', solid: true },
      { id: 'shop', x: 8.0, z: 1.2, w: 0.7, d: 0.9, h: 1.8, type: 'cabinet', solid: true },
    ],
  }),
]);

export const INTERIOR_BY_ID = Object.freeze(Object.fromEntries(INTERIORS.map((r) => [r.id, r])));

/**
 * 玩家在同一世界坐标里穿过店门时的区域切换（带 3~4cm 迟滞，避免门槛抖动）。
 * 返回新 zone 或 null（不变）。服务端 tick 每帧调用。
 */
export function crossingZone(x, y, current) {
  const ox = STORE_ORIGIN.x, oz = STORE_ORIGIN.z;
  if (current === 'store') {
    const out = y > oz + 8.0 + 0.04 || x < ox + 0.55 || x > ox + 11.45 || y < oz + 0.5;
    return out ? 'street' : null;
  }
  // 嵌在街区里的房间：走出内墙线（带 4cm 迟滞）即回到街区
  const room = INTERIOR_BY_ID[current];
  if (room) {
    const b = room.inner;
    const out = x < b.minX - 0.04 || x > b.maxX + 0.04 || y < b.minY - 0.04 || y > b.maxY + 0.04;
    return out ? 'street' : null;
  }
  if (x > ox + 0.6 && x < ox + 11.4 && y > oz + 0.5 && y < oz + 8.0 - 0.03) return 'store';
  for (const r of INTERIORS) {
    const b = r.inner;
    if (x > b.minX + 0.03 && x < b.maxX - 0.03 && y > b.minY + 0.03 && y < b.maxY - 0.03) return r.id;
  }
  return null;
}

// 碰撞体：x/y 左上角（最小世界坐标），w/d 宽深
// 便利店不再是实心盒子：外墙分段 + 室内家具全部并入街区碰撞，只有门洞能进出
export const COLLIDERS = Object.freeze([
  ...STORE_WALLS,
  ...STORE_WORLD.colliders,
  { id: 'side', ...BUILDINGS.side },
  { id: 'vending-a', x: 16.55, y: 9.86, w: 0.86, d: 0.6 },
  { id: 'vending-b', x: 17.55, y: 9.86, w: 0.86, d: 0.6 },
  { id: 'scooter', x: 12.0, y: 10.88, w: 0.78, d: 1.36 },
  { id: 'bench', x: 9.75, y: 19.6, w: 1.95, d: 0.72 },
  { id: 'planter-left', x: 1.35, y: 19.15, w: 1.25, d: 1.25 },
  { id: 'planter-right', x: 21.1, y: 19.15, w: 1.25, d: 1.25 },
  { id: 'traffic-light', x: 3.92, y: 13.38, w: 0.26, d: 0.26 },
  { id: 'pole-main', x: 6.92, y: 9.95, w: 0.36, d: 0.36 },
  { id: 'pole-right', x: 21.95, y: 10.73, w: 0.34, d: 0.34 },
  { id: 'pole-left', x: 1.55, y: 18.65, w: 0.3, d: 0.3 },
  { id: 'hydrant', x: 9.28, y: 13.4, w: 0.26, d: 0.26 },
  { id: 'bin', x: 14.62, y: 9.92, w: 0.44, d: 0.44 },
  { id: 'bus-stop', x: 15.68, y: 19.45, w: 0.26, d: 0.26 },
  { id: 'crate-a', x: 16.25, y: 3.15, w: 0.95, d: 0.85 },
  { id: 'crate-b', x: 17.45, y: 3.45, w: 0.8, d: 0.75 },
  // ---------------- 小镇扩建区（东侧广场 / 商铺 / 南侧公园 / 地铁口） ----------------
  { id: 'apartment', x: 33.4, y: 1.5, w: 16.0, d: 8.0 },
  { id: 'flowershop', x: 42.4, y: 21.6, w: 7.0, d: 4.6 },
  { id: 'fountain', x: 30.1, y: 16.9, w: 2.6, d: 2.6 },
  { id: 'stall', x: 26.5, y: 13.6, w: 1.4, d: 1.1 },
  { id: 'notice', x: 34.7, y: 11.95, w: 1.6, d: 0.4 },
  { id: 'bench-plaza-a', x: 24.4, y: 22.4, w: 2.0, d: 0.8 },
  { id: 'bench-plaza-b', x: 36.4, y: 22.4, w: 2.0, d: 0.8 },
  { id: 'bench-park-a', x: 12.2, y: 33.9, w: 2.0, d: 0.8 },
  { id: 'bench-park-b', x: 31.8, y: 33.2, w: 2.0, d: 0.8 },
  { id: 'tree-plaza-1', x: 23.3, y: 11.7, w: 1.0, d: 1.0 },
  { id: 'tree-plaza-2', x: 38.5, y: 11.7, w: 1.0, d: 1.0 },
  { id: 'tree-plaza-3', x: 23.3, y: 24.1, w: 1.0, d: 1.0 },
  { id: 'tree-plaza-4', x: 38.5, y: 24.1, w: 1.0, d: 1.0 },
  { id: 'tree-park-1', x: 4.15, y: 30.35, w: 0.9, d: 0.9 },
  { id: 'tree-park-2', x: 16.95, y: 30.45, w: 0.9, d: 0.9 },
  { id: 'tree-park-3', x: 18.15, y: 35.85, w: 0.9, d: 0.9 },
  { id: 'tree-park-4', x: 30.75, y: 30.35, w: 0.9, d: 0.9 },
  { id: 'tree-park-5', x: 37.55, y: 31.75, w: 0.9, d: 0.9 },
  { id: 'tree-park-6', x: 4.35, y: 36.05, w: 0.9, d: 0.9 },
  { id: 'pond', x: 20.5, y: 32.0, w: 8.5, d: 4.2 },
  { id: 'pavilion-1', x: 7.74, y: 31.94, w: 0.24, d: 0.24 },
  { id: 'pavilion-2', x: 10.02, y: 31.94, w: 0.24, d: 0.24 },
  { id: 'pavilion-3', x: 7.74, y: 34.22, w: 0.24, d: 0.24 },
  { id: 'pavilion-4', x: 10.02, y: 34.22, w: 0.24, d: 0.24 },
  { id: 'postbox', x: 48.35, y: 30.75, w: 0.5, d: 0.5 },
  { id: 'lamp-plaza-1', x: 23.85, y: 15.85, w: 0.3, d: 0.3 },
  { id: 'lamp-plaza-2', x: 38.65, y: 15.85, w: 0.3, d: 0.3 },
  { id: 'lamp-park-1', x: 16.85, y: 31.85, w: 0.3, d: 0.3 },
  { id: 'lamp-park-2', x: 31.35, y: 35.65, w: 0.3, d: 0.3 },
  // ---------------- 河堤码头区（影院 / 洗衣房 / 唱片行 / 河堤步道 / 栈桥 / 渡轮） ----------------
  { id: 'cinema', x: 52.2, y: 2.2, w: 10.6, d: 8.0 },
  { id: 'laundry', x: 52.2, y: 13.0, w: 6.5, d: 5.6 },
  { id: 'records', x: 59.3, y: 13.0, w: 7.0, d: 5.6 },
  // 河道 / 堤岸：北段与南段挡住河面，栈桥所在 z 26.45..29.45 留出上桥通道
  { id: 'embank-n', x: 70.3, y: 0, w: 0.42, d: 26.45 },
  { id: 'embank-s', x: 70.3, y: 29.45, w: 0.42, d: 10.55 },
  { id: 'river-n', x: 70.72, y: 0, w: 9.6, d: 26.45 },
  { id: 'river-s', x: 70.72, y: 29.45, w: 9.6, d: 10.55 },
  // 南延河段（z 40.0..61.0）：堤岸压顶与河面继续挡到镇南边缘
  { id: 'embank-far', x: 70.3, y: 40.0, w: 0.42, d: 44.9 },
  { id: 'river-far', x: 70.72, y: 40.0, w: 9.6, d: 44.9 },
  { id: 'pier-end', x: 77.85, y: 26.45, w: 2.47, d: 3.0 },
  // 码头牌坊立柱
  { id: 'pier-gate-n', x: 70.32, y: 26.45, w: 0.26, d: 0.26 },
  { id: 'pier-gate-s', x: 70.32, y: 29.19, w: 0.26, d: 0.26 },
  // 河堤长沙发 / 广场长椅 / 河畔公园长椅
  { id: 'bench-river-a', x: 68.3, y: 8.4, w: 2.0, d: 0.8 },
  { id: 'bench-river-b', x: 68.3, y: 15.8, w: 2.0, d: 0.8 },
  { id: 'bench-river-c', x: 68.3, y: 34.6, w: 2.0, d: 0.8 },
  { id: 'bench-river-plaza-a', x: 56.0, y: 23.4, w: 2.0, d: 0.8 },
  { id: 'bench-river-plaza-b', x: 60.4, y: 23.4, w: 2.0, d: 0.8 },
  { id: 'bench-river-park', x: 60.8, y: 32.8, w: 2.0, d: 0.8 },
  // 河堤垂柳 / 河畔老树 / 广场树
  { id: 'tree-river-1', x: 66.7, y: 4.15, w: 0.9, d: 0.9 },
  { id: 'tree-river-2', x: 66.7, y: 11.95, w: 0.9, d: 0.9 },
  { id: 'tree-river-3', x: 66.7, y: 19.35, w: 0.9, d: 0.9 },
  { id: 'tree-river-4', x: 66.7, y: 34.15, w: 0.9, d: 0.9 },
  { id: 'tree-river-park-1', x: 53.75, y: 31.35, w: 0.9, d: 0.9 },
  { id: 'tree-river-park-2', x: 64.05, y: 31.85, w: 0.9, d: 0.9 },
  { id: 'tree-river-park-3', x: 59.15, y: 35.55, w: 0.9, d: 0.9 },
  { id: 'tree-river-plaza-1', x: 53.6, y: 21.8, w: 1.0, d: 1.0 },
  { id: 'tree-river-plaza-2', x: 63.9, y: 21.8, w: 1.0, d: 1.0 },
  // 河堤路灯
  { id: 'lamp-river-1', x: 69.75, y: 2.05, w: 0.3, d: 0.3 },
  { id: 'lamp-river-2', x: 69.75, y: 12.15, w: 0.3, d: 0.3 },
  { id: 'lamp-river-3', x: 69.75, y: 21.35, w: 0.3, d: 0.3 },
  { id: 'lamp-river-4', x: 69.75, y: 31.75, w: 0.3, d: 0.3 },
  { id: 'lamp-river-5', x: 69.75, y: 37.05, w: 0.3, d: 0.3 },
  { id: 'lamp-river-plaza-1', x: 54.45, y: 20.15, w: 0.3, d: 0.3 },
  { id: 'lamp-river-plaza-2', x: 63.65, y: 20.15, w: 0.3, d: 0.3 },
  { id: 'lamp-river-park', x: 59.25, y: 31.4, w: 0.3, d: 0.3 },
  // 河灯小摊 / 河堤望远镜
  { id: 'lantern-stall', x: 68.65, y: 30.95, w: 1.3, d: 0.9 },
  { id: 'telescope', x: 69.4, y: 18.75, w: 0.4, d: 0.4 },
  // ---------------- 南延生活区（镇政府 / 图书馆 / 诊所 / 小学 / 公交总站 / 夜市 / 加油站 / 面包房 / 理发店 / 河畔住宅 / 河堤南段） ----------------
  // 雨夜南街北侧一排（z 40.5..47.2）
  { id: 'townhall', x: 5.4, y: 40.6, w: 10.4, d: 6.4 },
  { id: 'library', x: 18.2, y: 40.9, w: 9.4, d: 6.3 },
  { id: 'clinic', x: 29.8, y: 41.3, w: 6.2, d: 5.8 },
  { id: 'school', x: 38.2, y: 40.5, w: 8.6, d: 6.5 },
  // 雨夜南街南侧一排（z 53.0..59.2）
  { id: 'terminal', x: 6.6, y: 53.0, w: 15.0, d: 6.2 },
  { id: 'term-col-1', x: 7.69, y: 52.19, w: 0.22, d: 0.22 },
  { id: 'term-col-2', x: 11.39, y: 52.19, w: 0.22, d: 0.22 },
  { id: 'term-col-3', x: 15.09, y: 52.19, w: 0.22, d: 0.22 },
  { id: 'term-col-4', x: 20.89, y: 52.19, w: 0.22, d: 0.22 },
  { id: 'snackstall', x: 24.6, y: 54.6, w: 2.0, d: 1.2 },
  { id: 'table-1', x: 28.15, y: 54.95, w: 0.5, d: 0.5 },
  { id: 'table-2', x: 31.15, y: 56.15, w: 0.5, d: 0.5 },
  { id: 'pole-market-1', x: 22.82, y: 52.77, w: 0.16, d: 0.16 },
  { id: 'pole-market-2', x: 33.42, y: 52.77, w: 0.16, d: 0.16 },
  { id: 'pole-market-3', x: 22.82, y: 59.12, w: 0.16, d: 0.16 },
  { id: 'pole-market-4', x: 33.42, y: 59.12, w: 0.16, d: 0.16 },
  { id: 'gas-pylon', x: 35.1, y: 52.9, w: 0.5, d: 0.5 },
  { id: 'gas-col-1', x: 36.08, y: 53.68, w: 0.24, d: 0.24 },
  { id: 'gas-col-2', x: 44.18, y: 53.68, w: 0.24, d: 0.24 },
  { id: 'gas-col-3', x: 36.08, y: 57.08, w: 0.24, d: 0.24 },
  { id: 'gas-col-4', x: 44.18, y: 57.08, w: 0.24, d: 0.24 },
  { id: 'gas-pump-1', x: 38.2, y: 54.8, w: 0.7, d: 1.4 },
  { id: 'gas-pump-2', x: 40.9, y: 54.8, w: 0.7, d: 1.4 },
  { id: 'gas-kiosk', x: 42.4, y: 55.0, w: 2.5, d: 3.6 },
  { id: 'apt-south-a', x: 48.2, y: 53.2, w: 8.0, d: 6.0 },
  { id: 'apt-south-b', x: 58.0, y: 53.2, w: 7.8, d: 6.0 },
  { id: 'barber', x: 60.8, y: 41.8, w: 5.4, d: 5.2 },
  // 公交站亭（只挡背板与候车凳，正面敞开可走进候车）
  { id: 'sh-plaza-e', x: 33.7, y: 24.35, w: 3.8, d: 0.55 },
  { id: 'sh-plaza-w', x: 24.5, y: 24.35, w: 3.8, d: 0.55 },
  { id: 'sh-park-w', x: 5.25, y: 32.0, w: 0.55, d: 3.6 },
  { id: 'sh-terminal', x: 16.7, y: 52.05, w: 3.8, d: 0.5 },
  { id: 'sh-market', x: 23.7, y: 52.05, w: 3.8, d: 0.5 },
  { id: 'sh-east', x: 51.7, y: 39.9, w: 0.55, d: 3.6 },
  // 南街与河堤南段的长椅 / 路灯 / 行道树
  { id: 'bench-market', x: 28.0, y: 57.8, w: 2.0, d: 0.8 },
  { id: 'bench-river-d', x: 68.3, y: 44.6, w: 2.0, d: 0.8 },
  { id: 'bench-river-e', x: 68.3, y: 55.6, w: 2.0, d: 0.8 },
  { id: 'lamp-river-6', x: 69.75, y: 43.85, w: 0.3, d: 0.3 },
  { id: 'lamp-river-7', x: 69.75, y: 54.35, w: 0.3, d: 0.3 },
  { id: 'lamp-s-1', x: 5.45, y: 52.05, w: 0.3, d: 0.3 },
  { id: 'lamp-s-2', x: 22.05, y: 52.15, w: 0.3, d: 0.3 },
  { id: 'lamp-s-3', x: 34.35, y: 52.15, w: 0.3, d: 0.3 },
  { id: 'lamp-s-4', x: 46.55, y: 52.15, w: 0.3, d: 0.3 },
  { id: 'lamp-s-5', x: 56.95, y: 52.15, w: 0.3, d: 0.3 },
  { id: 'lamp-s-n1', x: 16.85, y: 46.45, w: 0.3, d: 0.3 },
  { id: 'lamp-s-n2', x: 28.55, y: 46.45, w: 0.3, d: 0.3 },
  { id: 'lamp-s-n3', x: 36.95, y: 46.45, w: 0.3, d: 0.3 },
  { id: 'lamp-s-n4', x: 59.95, y: 46.35, w: 0.3, d: 0.3 },
  { id: 'bin-s-1', x: 11.98, y: 39.18, w: 0.44, d: 0.44 },
  { id: 'bin-s-2', x: 30.78, y: 39.28, w: 0.44, d: 0.44 },
  { id: 'bin-s-3', x: 45.4, y: 39.08, w: 0.44, d: 0.44 },
  { id: 'tree-south-1', x: 7.55, y: 38.8, w: 0.9, d: 0.9 },
  { id: 'tree-south-2', x: 24.05, y: 38.75, w: 0.9, d: 0.9 },
  { id: 'tree-south-3', x: 42.75, y: 38.8, w: 0.9, d: 0.9 },
  { id: 'tree-plaza-s1', x: 23.15, y: 57.15, w: 0.9, d: 0.9 },
  { id: 'tree-plaza-s2', x: 32.35, y: 57.65, w: 0.9, d: 0.9 },
  // ---------------- 南延二期：雨夜南站 · 铁道与老仓区（底座 z 61.6..86.6，可行走至站台 z 80.6） ----------------
  // 南排站前建筑（雨夜老仓 / 雨夜南站 / 雨夜旅社 / 老仓市集 / 镇南消防站）
  { id: 'oldwarehouse', x: 7.4, y: 72.45, w: 10.0, d: 5.1 },
  { id: 'oldmarket', x: 43.8, y: 72.45, w: 9.8, d: 5.1 },
  { id: 'firestation', x: 56.4, y: 72.45, w: 8.6, d: 5.1 },
  // 铁道走廊（z 79.98 起不可进入；x 66.55..70.3 留作南岸河堤夜市的铁道道口通道）与站台后巷围栏 / 河堤南端护栏
  { id: 'rail-bed', x: 0.5, y: 79.98, w: 66.05, d: 3.0 },
  { id: 'rail-bed-bridge', x: 70.3, y: 79.98, w: 10.1, d: 3.0 },
  { id: 'yard-fence-1', x: 8.2, y: 78.12, w: 9.8, d: 0.16 },
  { id: 'yard-fence-e', x: 38.0, y: 78.12, w: 28.6, d: 0.16 },
  // 站台雨棚立柱 / 站名牌 / 自动打票机
  ...[
    ['plat-col-1', 18.4, 78.34], ['plat-col-2', 21.8, 78.34], ['plat-col-3', 25.2, 78.34],
    ['plat-col-4', 29.4, 78.34], ['plat-col-5', 32.8, 78.34], ['plat-col-6', 36.4, 78.34],
  ].map(([id, x, y]) => ({ id, x: x - 0.09, y: y - 0.09, w: 0.18, d: 0.18 })),
  { id: 'platsign-1', x: 20.53, y: 79.43, w: 0.14, d: 0.14 },
  { id: 'platsign-2', x: 34.53, y: 79.43, w: 0.14, d: 0.14 },
  { id: 'ticket-machine', x: 22.25, y: 72.15, w: 0.5, d: 0.3 },
  // 西道口乘降所小棚：两根棚柱 + 候车木凳
  { id: 'halt-post-1', x: 3.69, y: 78.79, w: 0.12, d: 0.12 },
  { id: 'halt-post-2', x: 7.59, y: 78.79, w: 0.12, d: 0.12 },
  { id: 'halt-bench', x: 4.65, y: 78.26, w: 2.0, d: 0.44 },
  // 社区绿地 / 篮球场 / 游乐角 / 停车场
  { id: 'hoop-w', x: 21.86, y: 62.86, w: 0.18, d: 0.18 },
  { id: 'hoop-e', x: 34.96, y: 62.86, w: 0.18, d: 0.18 },
  { id: 'swing-frame', x: 37.3, y: 60.18, w: 2.8, d: 1.0 },
  { id: 'slide', x: 42.65, y: 61.95, w: 1.0, d: 1.75 },
  { id: 'spring-rider', x: 40.38, y: 64.18, w: 0.44, d: 0.44 },
  { id: 'park-booth', x: 65.05, y: 62.35, w: 0.7, d: 0.7 },
  { id: 'park-sign', x: 48.78, y: 65.48, w: 0.24, d: 0.24 },
  { id: 'bike-rack', x: 61.2, y: 60.12, w: 2.1, d: 0.42 },
  // 新长椅 / 新树
  { id: 'bench-pocket', x: 13.4, y: 64.55, w: 2.0, d: 0.8 },
  { id: 'bench-play', x: 43.8, y: 64.55, w: 2.0, d: 0.8 },
  { id: 'bench-river-f', x: 68.3, y: 65.6, w: 2.0, d: 0.8 },
  { id: 'bench-river-g', x: 68.3, y: 75.0, w: 2.0, d: 0.8 },
  { id: 'tree-river-5', x: 66.7, y: 63.75, w: 0.9, d: 0.9 },
  { id: 'tree-river-6', x: 66.7, y: 72.15, w: 0.9, d: 0.9 },
  { id: 'tree-pocket-1', x: 6.75, y: 60.55, w: 0.9, d: 0.9 },
  { id: 'tree-pocket-2', x: 16.15, y: 60.75, w: 0.9, d: 0.9 },
  { id: 'tree-pocket-3', x: 16.95, y: 64.35, w: 0.9, d: 0.9 },
  { id: 'tree-play-1', x: 44.75, y: 60.35, w: 0.9, d: 0.9 },
  // 新路灯（0.3×0.3 灯柱底座，与 mkLamp 坐标一一对应）
  ...[
    ['lamp-pocket-1', 6.0, 62.8], ['lamp-pocket-2', 19.4, 63.0],
    ['lamp-court-1', 21.0, 65.5], ['lamp-court-2', 35.6, 65.5],
    ['lamp-play-1', 37.2, 64.9],
    ['lamp-lot-1', 48.9, 65.7], ['lamp-lot-2', 64.4, 61.0],
    ['lamp-ws-1', 4.75, 56.0], ['lamp-ws-2', 4.75, 62.6], ['lamp-ws-3', 4.75, 66.75],
    ['lamp-corridor-1', 4.75, 74.8],
    ['lamp-zn-n1', 11.5, 67.2], ['lamp-zn-n2', 25.5, 67.2], ['lamp-zn-n3', 39.5, 67.2], ['lamp-zn-n4', 57.2, 67.2], ['lamp-zn-n5', 63.6, 67.2],
    ['lamp-zn-s1', 7.4, 70.8], ['lamp-zn-s2', 14.6, 70.8], ['lamp-zn-s3', 45.4, 70.8], ['lamp-zn-s4', 58.0, 70.8],
    ['lamp-st-1', 20.0, 71.0], ['lamp-st-2', 34.2, 71.0],
  ].map(([id, x, y]) => ({ id, x: x - 0.15, y: y - 0.15, w: 0.3, d: 0.3 })),
  // 路边停车与停车场泊位（车身 2.0×0.86；'x' 沿街横停，'z' 垂直泊位）
  ...[
    ['car-s1', 6.0, 48.55, 'x'], ['car-s2', 20.0, 48.55, 'x'], ['car-s3', 44.0, 48.55, 'x'], ['car-s4', 55.0, 48.55, 'x'], ['car-s5', 61.5, 48.55, 'x'],
    ['car-zn-n1', 13.8, 68.0, 'x'], ['car-zn-n2', 20.4, 68.0, 'x'], ['car-zn-n3', 33.6, 68.0, 'x'],
    ['car-zn-n4', 39.8, 68.0, 'x'], ['car-zn-n5', 49.0, 68.0, 'x'], ['car-zn-n6', 57.6, 68.0, 'x'],
    ['car-zn-s1', 14.6, 70.0, 'x'], ['car-zn-s2', 39.0, 70.0, 'x'], ['car-zn-s3', 48.6, 70.0, 'x'], ['car-zn-s4', 57.0, 70.0, 'x'],
    ['car-lot-1', 49.825, 61.25, 'z'], ['car-lot-2', 52.325, 61.25, 'z'], ['car-lot-3', 54.825, 61.25, 'z'],
    ['car-lot-4', 60.3, 64.75, 'z'], ['car-lot-5', 63.7, 64.75, 'z'],
  ].map(([id, x, y, axis]) => (axis === 'x'
    ? { id, x: x - 1.0, y: y - 0.43, w: 2.0, d: 0.86 }
    : { id, x: x - 0.43, y: y - 1.0, w: 0.86, d: 2.0 })),
  // ---------------- 南岸新区（铁路以南 z 83.2..122.6）：河堤夜市 / 卡拉OK / 南岸天台 / 南岸绿地 ----------------
  // 河道与石砌堤岸南延（embank-far / river-far 已覆盖到 z 84.9）
  { id: 'embank-south', x: 70.3, y: 84.9, w: 0.42, d: 37.7 },
  { id: 'river-south', x: 70.72, y: 84.9, w: 9.6, d: 37.7 },
  // 南岸南端护栏（bounds.maxY=122.6 前的收边）
  { id: 'south-fence', x: 0.8, y: 122.3, w: 69.5, d: 0.2 },
  // 南岸水塔底座 + 河堤步道与夜市之间的隔栏（x≈66.4，中段留雨夜食集门洞 z 94.65..96.55）
  { id: 'south-tower', x: 13.0, y: 84.0, w: 1.6, d: 1.6 },
  { id: 'nm-fence-n', x: 66.34, y: 85.04, w: 0.12, d: 9.41 },
  { id: 'nm-fence-s', x: 66.34, y: 96.75, w: 0.12, d: 25.55 },
  // 铁道道口两侧小立柱
  { id: 'cross-post-nw', x: 66.39, y: 79.64, w: 0.12, d: 0.14 },
  { id: 'cross-post-ne', x: 70.29, y: 79.64, w: 0.12, d: 0.14 },
  { id: 'cross-post-sw', x: 66.39, y: 82.82, w: 0.12, d: 0.14 },
  { id: 'cross-post-se', x: 70.29, y: 82.82, w: 0.12, d: 0.14 },
  // 河堤夜市入口牌坊立柱 / 雨夜食集门柱
  { id: 'nm-gate-w', x: 66.42, y: 84.82, w: 0.22, d: 0.22 },
  { id: 'nm-gate-e', x: 70.08, y: 84.82, w: 0.22, d: 0.22 },
  { id: 'nm-streetgate-n', x: 66.34, y: 94.45, w: 0.2, d: 0.2 },
  { id: 'nm-streetgate-s', x: 66.34, y: 96.55, w: 0.2, d: 0.2 },
  // 夜市两排摊位（北排朝南 z 90.8..92.1，南排朝北 z 100.6..101.9）
  ...['takoyaki', 'squid', 'lengmian', 'tofu', 'tongsui'].map((k, i) => ({ id: 'nm-stall-' + k, x: [49.6, 53.4, 57.2, 61.0, 64.5][i] - 0.95, y: 90.8, w: 1.9, d: 1.3 })),
  ...['chaofen', 'juice', 'sweetpotato', 'oden', 'corn'].map((k, i) => ({ id: 'nm-stall-' + k, x: [49.6, 53.4, 57.2, 61.0, 64.5][i] - 0.95, y: 100.6, w: 1.9, d: 1.3 })),
  // 高脚桌 ×3
  { id: 'nm-table-1', x: 51.15, y: 87.35, w: 0.9, d: 0.9 },
  { id: 'nm-table-2', x: 55.75, y: 87.35, w: 0.9, d: 0.9 },
  { id: 'nm-table-3', x: 60.35, y: 87.35, w: 0.9, d: 0.9 },
  // 街头艺人小舞台
  { id: 'nm-busker-stage', x: 52.8, y: 105.4, w: 3.6, d: 1.4 },
  // 广场 / 河堤 / 许愿树 / 绿地长椅
  { id: 'bench-nm-plaza-a', x: 48.3, y: 104.6, w: 2.0, d: 0.8 },
  { id: 'bench-nm-plaza-b', x: 61.7, y: 104.6, w: 2.0, d: 0.8 },
  { id: 'bench-nm-wish-a', x: 49.2, y: 113.4, w: 2.0, d: 0.8 },
  { id: 'bench-nm-wish-b', x: 60.8, y: 113.4, w: 2.0, d: 0.8 },
  { id: 'bench-nm-a', x: 66.6, y: 97.4, w: 2.0, d: 0.8 },
  { id: 'bench-nm-b', x: 66.6, y: 113.4, w: 2.0, d: 0.8 },
  { id: 'bench-nm-p1', x: 21.6, y: 93.6, w: 2.0, d: 0.8 },
  { id: 'bench-nm-p2', x: 5.6, y: 99.8, w: 2.0, d: 0.8 },
  { id: 'bench-nm-p3', x: 26.4, y: 99.8, w: 2.0, d: 0.8 },
  { id: 'bench-nm-p4', x: 22.0, y: 113.0, w: 2.0, d: 0.8 },
  // 河堤望远镜 / 河灯摊
  { id: 'nm-telescope', x: 66.55, y: 104.8, w: 0.4, d: 0.4 },
  { id: 'nm-lantern-stall', x: 66.7, y: 119.2, w: 1.4, d: 1.2 },
  // 绿地池塘
  { id: 'nm-pond', x: 8.2, y: 107.8, w: 6.0, d: 4.4 },
  // 南岸绿地 / 夜市广场的树（树干花坛 0.9×0.9；许愿树 1.1×1.1）
  ...[[5.4, 90.2], [9.8, 87.6], [14.6, 90.4], [28.6, 88.0], [31.0, 94.5], [24.0, 110.6], [29.6, 116.2], [22.4, 118.4]].map(([tx, tz], i) => ({ id: 'tree-nm-p' + (i + 1), x: tx - 0.45, y: tz - 0.45, w: 0.9, d: 0.9 })),
  { id: 'tree-nm-plaza-1', x: 57.75, y: 108.35, w: 0.9, d: 0.9 },
  { id: 'tree-nm-plaza-2', x: 63.35, y: 108.35, w: 0.9, d: 0.9 },
  { id: 'tree-nm-wish', x: 55.45, y: 115.65, w: 1.1, d: 1.1 },
  // 路灯（河堤灯柱 ×6 + 绿地灯 ×4）
  ...[
    ['lamp-nm-1', 66.5, 88.2], ['lamp-nm-2', 66.5, 94.2], ['lamp-nm-3', 66.5, 100.2],
    ['lamp-nm-4', 66.5, 106.2], ['lamp-nm-5', 66.5, 112.2], ['lamp-nm-6', 66.5, 118.2],
    ['lamp-nm-p1', 3.4, 89.0], ['lamp-nm-p2', 15.4, 99.6], ['lamp-nm-p3', 32.2, 102.4], ['lamp-nm-p4', 12.0, 116.6],
  ].map(([id, x, y]) => ({ id, x: x - 0.12, y: y - 0.12, w: 0.24, d: 0.24 })),
  // 可进入的室内：墙（门洞处留缺口）+ 家具，全部并入街区碰撞，只有门洞能进出
  ...INTERIORS.flatMap((r) => [...r.walls, ...r.colliders]),
]);

// 出生点（便利店门前广场）
export const SPAWN_POINTS = Object.freeze([
  [11.0, 12.35],
  [10.2, 11.6],
  [12.1, 13.2],
  [13.5, 12.6],
  [9.0, 12.4],
  [8.4, 11.0],
  [14.2, 11.5],
  [13.2, 13.3],
  // 小镇广场 / 公园 / 商业街入口
  [26.5, 15.5],
  [34.5, 20.5],
  [29.0, 23.5],
  [24.5, 19.0],
  [15.5, 32.2],
  [36.5, 35.0],
  [44.8, 28.0],
  [24.0, 28.0],
  [11.5, 28.0],
  // 河堤码头区：影院 / 洗衣房唱片行 / 河畔广场 / 河堤步道 / 栈桥 / 河畔公园
  [53.6, 11.4],
  [58.0, 12.2],
  [56.0, 21.6],
  [62.4, 21.6],
  [68.6, 14.4],
  [68.6, 23.4],
  [74.8, 27.8],
  [67.9, 32.4],
  [59.2, 34.0],
  [54.2, 34.2],
  // 南延生活区：后巷 / 雨夜南街 / 公交总站 / 夜市 / 加油站 / 面包房与理发店
  [17.0, 47.8],
  [28.0, 47.8],
  [37.1, 47.8],
  [13.4, 52.6],
  [28.0, 56.3],
  [39.9, 54.2],
  [55.4, 47.7],
  [62.0, 51.95],
  // 南站铁道老仓区：南站前广场 / 社区绿地 / 篮球场 / 游乐角 / 停车场 / 西道口站台
  [28.0, 71.2],
  [12.8, 62.9],
  [28.5, 66.5],
  [40.4, 62.4],
  [53.8, 64.5],
  [7.15, 78.6],
  // 南岸新区：河堤夜市入口 / 食集街 / 河堤步道 / 南广场 / 绿地 / 地铁站门前
  [68.4, 85.8],
  [50.0, 95.8],
  [56.5, 96.2],
  [62.0, 95.6],
  [54.5, 109.6],
  [59.0, 112.6],
  [68.4, 102.4],
  [12.0, 91.0],
  [23.5, 96.2],
  [43.5, 29.95],
]);

// 拾光刷新点（均为可行走区域）
export const LIGHT_SPOTS = Object.freeze([
  [8.2, 12.2],
  [12.5, 12.95],
  [14.8, 12.9],
  [19.2, 12.4],
  [21.3, 12.9],
  [5.65, 16.3],
  [11.8, 15.3],
  [17.5, 17.2],
  [21.2, 16.6],
  [8.4, 20.3],
  [13.6, 20.35],
  [19.8, 20.3],
  [2.25, 6.8],
  [17.05, 11.4],
  [19.4, 3.3],
  [3.2, 11.6],
  // 小镇广场 / 道路 / 公园 / 商铺门前
  [24.6, 14.6],
  [30.0, 12.4],
  [36.8, 14.8],
  [34.0, 23.6],
  [26.4, 25.6],
  [29.0, 20.3],
  [24.0, 27.8],
  [34.5, 27.8],
  [44.5, 27.8],
  [13.0, 27.8],
  [6.6, 31.6],
  [15.4, 32.4],
  [18.2, 34.8],
  [25.0, 30.9],
  [31.0, 32.3],
  [36.2, 34.3],
  [10.6, 35.8],
  [26.0, 36.75],
  [44.6, 10.6],
  [41.4, 19.2],
  [41.2, 25.2],
  [25.0, 11.6],
  [36.4, 27.7],
  // 河堤码头区：商铺门前 / 河畔广场 / 大道东段 / 河堤步道 / 栈桥 / 河畔公园
  [53.5, 11.5],
  [55.4, 20.2],
  [58.0, 21.6],
  [62.8, 20.2],
  [64.0, 25.0],
  [53.4, 27.8],
  [58.8, 27.8],
  [64.6, 27.8],
  [68.5, 6.8],
  [68.8, 15.0],
  [68.6, 23.4],
  [69.0, 33.3],
  [74.8, 28.2],
  [54.6, 34.0],
  [62.0, 35.4],
  [65.3, 30.6],
  [57.0, 36.4],
  // 南延生活区：后巷 / 雨夜南街 / 公交总站 / 夜市 / 加油站 / 河畔南段
  [17.1, 43.5],
  [28.8, 43.6],
  [37.2, 42.8],
  [8.2, 48.8],
  [20.6, 49.6],
  [31.5, 50.6],
  [42.0, 49.0],
  [52.0, 49.6],
  [60.0, 49.4],
  [26.5, 53.4],
  [30.2, 57.4],
  [40.0, 58.3],
  [57.1, 55.5],
  [51.25, 46.2],
  [68.2, 48.6],
  [68.3, 58.6],
  // 南站铁道老仓区：绿地 / 球场 / 游乐角 / 停车场 / 镇南路 / 站台 / 河堤南段
  [9.4, 63.1],
  [18.6, 65.6],
  [23.7, 63.5],
  [39.6, 63.4],
  [50.4, 64.4],
  [57.6, 63.2],
  [23.2, 71.5],
  [31.6, 71.4],
  [12.6, 71.2],
  [45.9, 71.4],
  [62.4, 71.2],
  [6.0, 74.4],
  [22.2, 78.7],
  [33.2, 78.7],
  [68.5, 62.6],
  [68.6, 70.0],
  [68.4, 77.6],
  // 南岸新区：河堤步道 / 河堤夜市食集 / 南广场 / 许愿树 / 南岸绿地
  [68.4, 86.6], [69.2, 93.0], [69.3, 99.0], [68.9, 104.2], [69.2, 110.5], [68.6, 115.4], [67.4, 121.0],
  [50.5, 96.0], [55.0, 94.8], [59.5, 96.4], [63.2, 94.9], [51.2, 98.9], [57.5, 98.5],
  [48.0, 88.3], [54.0, 86.6], [58.8, 86.8], [63.0, 87.0],
  [48.2, 103.2], [50.2, 109.4], [58.6, 104.2], [62.8, 110.2], [52.4, 111.8], [59.6, 117.8], [53.0, 119.8], [61.6, 120.2],
  [4.2, 87.4], [11.6, 92.2], [14.0, 100.8], [21.0, 95.4], [27.0, 90.2], [16.0, 102.6], [24.2, 106.4], [5.0, 112.6], [9.0, 118.6], [25.0, 120.4], [16.0, 118.0], [33.0, 114.3],
]);

export const TRAFFIC_CYCLE = 20000; // ms: 绿 8s → 黄 2s → 红 10s
export const TRAFFIC_GREEN = 8000;
export const TRAFFIC_YELLOW = 10000;

// ---------------------------------------------------------------------------
// N24 夜班环线公交：一条绕小镇中南部的环线（雨夜大道西行 → 公园西路南下 → 雨夜南街东行 → 河堤路北上）
// lane 为行驶方向右侧车道的 4 个拐角（依次 东北 → 西北 → 西南 → 东南，转弯半径 turnR）；
// 客户端按同一份数据生成圆角环线路径并驱动两班巴士，服务端按站点顺序完成「上车 → 下一站」。
// ---------------------------------------------------------------------------
export const BUS_ROUTE = Object.freeze({
  label: 'N24 夜班环线',
  short: 'N24',
  speed: 5.2,
  turnR: 1.5,
  dwell: 2.8, // 每站停靠秒数（到站开门，可上下车）
  buses: 2,   // 环线上同时跑两班（相位错开半圈）
  lane: Object.freeze([
    Object.freeze([49.8, 27.0]),
    Object.freeze([2.0, 27.0]),
    Object.freeze([2.0, 50.4]),
    Object.freeze([49.8, 50.4]),
  ]),
  // 站点顺序（行驶方向）与到站后可站立的空地
  stops: Object.freeze(['bus-plaza-e', 'bus-plaza-w', 'bus-park-w', 'bus-terminal', 'bus-market', 'bus-east']),
});

// 全域公交网：N24 中部环线 + N12 北环（便利店 / 广场 / 河堤码头）+ N36 南岸环（南站 / 夜市 / 五景）。
// 三条线共用同一套时刻算法与协议，站点按 line 索引归属，可在换乘站换线继续坐。
export const BUS_LINES = Object.freeze([
  Object.freeze({ id: 'n24', color: 0xc4883a, ...BUS_ROUTE }),
  Object.freeze({
    id: 'n12', label: 'N12 北岸环线', short: 'N12', color: 0x2f8ad0,
    speed: 5.0, turnR: 1.6, dwell: 2.6, buses: 2,
    lane: Object.freeze([
      Object.freeze([68.2, 11.6]),
      Object.freeze([3.0, 11.6]),
      Object.freeze([3.0, 28.0]),
      Object.freeze([68.2, 28.0]),
    ]),
    stops: Object.freeze(['n12-store', 'n12-diner', 'n12-plaza', 'n12-cinema', 'n12-river', 'n12-pier', 'n12-park']),
  }),
  Object.freeze({
    id: 'n36', label: 'N36 南岸环线', short: 'N36', color: 0x9a5fd0,
    speed: 5.0, turnR: 1.6, dwell: 2.6, buses: 2,
    lane: Object.freeze([
      Object.freeze([68.9, 86.0]),
      Object.freeze([4.0, 86.0]),
      Object.freeze([4.0, 120.0]),
      Object.freeze([68.9, 120.0]),
    ]),
    stops: Object.freeze(['n36-gate', 'n36-bath', 'n36-green', 'n36-karaoke', 'n36-market', 'n36-river', 'n36-aqua', 'n36-tower']),
  }),
]);

// ---------------------------------------------------------------------------
// Y01 夜班慢车（雨夜南站 ↔ 西道口乘降所）：绿皮慢车沿镇南铁道东西向行驶，
// 进站停靠南站站台（中心 x=27.3）与西道口（x=5.8），铁道中线 z=81.25，一圈 40 秒。
// 客户端按同一份数据与服务器时钟驱动列车，服务端按站点顺序完成「上车 → 下一站」。
// ---------------------------------------------------------------------------
export const TRAIN_ROUTE = Object.freeze({
  label: 'Y01 夜班慢车',
  short: 'Y01',
  cycle: 40,
  stationX: 27.3,
  haltX: 5.8,
  trackZ: 81.25,
  stops: Object.freeze(['train-station', 'train-west']),
});

// Y02 老仓支线：与 Y01 共用南站站台与道床，向东跑到老仓乘降所，补齐铁道东段的覆盖。
export const TRAIN_LINE_2 = Object.freeze({
  label: 'Y02 老仓支线',
  short: 'Y02',
  cycle: 36,
  stationX: 27.3,
  haltX: 56.0,
  trackZ: 81.25,
  stops: Object.freeze(['train-station-y2', 'train-east']),
});

// ---------------------------------------------------------------------------
// 公交 / 慢车：共用同一套确定性时刻（只取决于服务器时钟 now，毫秒）
// 车辆到站会停靠（dwell），玩家可以在站台等车、车停稳后上车、随车移动、到站下车。
// ---------------------------------------------------------------------------

const PI_T = Math.PI;

// 按 lane 的 4 个拐角生成闭合圆角环线（四段直线 + 四个四分之一圆弧）。
function buildLoopPath(lane, turnR) {
  const n = lane.length;
  const corners = [];
  for (let i = 0; i < n; i++) {
    const p = lane[i], a = lane[(i + n - 1) % n], b = lane[(i + 1) % n];
    const lenIn = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const lenOut = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const ui = [(p[0] - a[0]) / lenIn, (p[1] - a[1]) / lenIn];
    const uo = [(b[0] - p[0]) / lenOut, (b[1] - p[1]) / lenOut];
    const rr = Math.min(turnR || 1.2, lenIn / 2, lenOut / 2);
    corners.push({
      rr,
      start: [p[0] - ui[0] * rr, p[1] - ui[1] * rr],
      end: [p[0] + uo[0] * rr, p[1] + uo[1] * rr],
      c: [p[0] - ui[0] * rr + uo[0] * rr, p[1] - ui[1] * rr + uo[1] * rr],
      a0: Math.atan2(-uo[1], -uo[0]),
      a1: Math.atan2(ui[1], ui[0]),
    });
  }
  const pts = [];
  const push = (x, z) => {
    const last = pts[pts.length - 1];
    if (last && Math.hypot(last[0] - x, last[1] - z) < 0.02) return;
    pts.push([x, z]);
  };
  for (let i = 0; i < n; i++) {
    const cur = corners[i], nxt = corners[(i + 1) % n];
    let da = cur.a1 - cur.a0;
    while (da > PI_T) da -= PI_T * 2;
    while (da < -PI_T) da += PI_T * 2;
    const steps = 10;
    for (let k = 0; k <= steps; k++) {
      const a = cur.a0 + da * (k / steps);
      push(cur.c[0] + Math.cos(a) * cur.rr, cur.c[1] + Math.sin(a) * cur.rr);
    }
    const dx = nxt.start[0] - cur.end[0], dz = nxt.start[1] - cur.end[1];
    const segLen = Math.hypot(dx, dz);
    const segSteps = Math.max(1, Math.ceil(segLen));
    for (let k = 1; k <= segSteps; k++) push(cur.end[0] + dx * (k / segSteps), cur.end[1] + dz * (k / segSteps));
  }
  while (pts.length > 1) {
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02) pts.pop(); else break;
  }
  const cum = [0];
  let total = 0;
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(total);
  }
  return { pts, cum, total };
}

// N24 环线路径（共享一份，客户端渲染与服务端乘车都用它）
export const BUS_LOOP = Object.freeze(buildLoopPath(BUS_ROUTE.lane, BUS_ROUTE.turnR));

function sampleLoop(loop, s) {
  const n = loop.pts.length;
  const total = loop.total;
  s = ((s % total) + total) % total;
  let lo = 0, hi = n;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (loop.cum[mid] <= s) lo = mid; else hi = mid;
  }
  const a = loop.pts[lo], b = loop.pts[(lo + 1) % n];
  const seg = (loop.cum[lo + 1] - loop.cum[lo]) || 1;
  const k = (s - loop.cum[lo]) / seg;
  const x = a[0] + (b[0] - a[0]) * k;
  const z = a[1] + (b[1] - a[1]) * k;
  const ia = loop.pts[(lo + n - 1) % n], ib = loop.pts[(lo + 2) % n];
  const tx = ib[0] - ia[0], tz = ib[1] - ia[1];
  const len = Math.hypot(tx, tz) || 1;
  return { x, z, tx: tx / len, tz: tz / len };
}

function projectToLoop(loop, x, z) {
  let best = Infinity, bestS = 0;
  const pts = loop.pts, n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1e-9;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + dx * t, pz = a[1] + dz * t;
    const d = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (d < best) { best = d; bestS = loop.cum[i] + Math.sqrt(l2) * t; }
  }
  return bestS;
}

const _busScheds = new Map();
function busSchedule(lineIndex = 0) {
  if (_busScheds.has(lineIndex)) return _busScheds.get(lineIndex);
  const line = BUS_LINES[lineIndex] || BUS_LINES[0];
  const loop = buildLoopPath(line.lane, line.turnR);
  const n = line.stops.length;
  const byId = {};
  for (const it of INTERACTABLES) if (it && it.id) byId[it.id] = it;
  const stops = line.stops.map((id) => {
    const it = byId[id] || { id, x: 0, y: 0, label: id };
    return { id, label: it.label || id, s: projectToLoop(loop, it.x, it.y) };
  });
  const segs = [];
  let t = 0;
  for (let k = 0; k < n; k++) {
    const cur = stops[k], nxt = stops[(k + 1) % n];
    segs.push({ kind: 'dwell', stopIdx: k, stopId: cur.id, s: cur.s, t0: t, t1: t + line.dwell });
    t += line.dwell;
    const dist = (((nxt.s - cur.s) % loop.total) + loop.total) % loop.total;
    const dur = dist / line.speed;
    segs.push({ kind: 'move', from: k, to: (k + 1) % n, s0: cur.s, dist, t0: t, t1: t + dur });
    t += dur;
  }
  const sched = { loop, stops, segs, cycle: t, buses: line.buses, line };
  _busScheds.set(lineIndex, sched);
  return sched;
}

/**
 * 第 index 班 N24 在 now 时刻的位置与停靠状态。
 * 返回 { x, z, tx, tz, yaw, atStop, dwellLeft, nextStop, eta }：
 * atStop 为当前停靠的站点 id（行驶中为 null），eta 为抵达 nextStop 的剩余秒数。
 */
export function busPose(nowMs, index = 0, lineIndex = 0) {
  const sc = busSchedule(lineIndex);
  const count = sc.buses;
  const cycle = sc.cycle;
  const phase = ((((nowMs / 1000) + (index * cycle) / count) % cycle) + cycle) % cycle;
  let seg = sc.segs[0];
  let si = 0;
  for (let i = 0; i < sc.segs.length; i++) {
    if (phase >= sc.segs[i].t0 && phase < sc.segs[i].t1) { seg = sc.segs[i]; si = i; break; }
  }
  if (seg.kind === 'dwell') {
    const p = sampleLoop(sc.loop, seg.s);
    const nextIdx = (seg.stopIdx + 1) % sc.stops.length;
    let eta = seg.t1 - phase;
    const nxtSeg = sc.segs[si + 1];
    if (nxtSeg) eta += nxtSeg.t1 - nxtSeg.t0;
    return {
      x: p.x, z: p.z, tx: p.tx, tz: p.tz, yaw: Math.atan2(-p.tz, p.tx),
      atStop: seg.stopId, dwellLeft: seg.t1 - phase,
      nextStop: sc.stops[nextIdx].id, eta,
    };
  }
  const s = seg.s0 + (phase - seg.t0) * sc.line.speed;
  const p = sampleLoop(sc.loop, s);
  return {
    x: p.x, z: p.z, tx: p.tx, tz: p.tz, yaw: Math.atan2(-p.tz, p.tx),
    atStop: null, dwellLeft: 0,
    nextStop: sc.stops[seg.to].id, eta: seg.t1 - phase,
  };
}

/** 站点属于哪条公交线（默认 N24）。 */
export function busLineOfStop(stopId) {
  for (let i = 0; i < BUS_LINES.length; i++) if (BUS_LINES[i].stops.includes(stopId)) return i;
  return 0;
}

/** 某时刻停在 stopId 的那班车（没有则 null）。 */
export function busAtStop(nowMs, stopId, lineIndex = null) {
  const li = lineIndex == null ? busLineOfStop(stopId) : lineIndex;
  const sc = busSchedule(li);
  for (let i = 0; i < sc.buses; i++) {
    const p = busPose(nowMs, i, li);
    if (p.atStop === stopId) return Object.assign({ index: i, line: li }, p);
  }
  return null;
}

/** 距下一班公交停靠 stopId 还有多少秒（正在停靠返回 0）。 */
export function busEta(nowMs, stopId, lineIndex = null) {
  const li = lineIndex == null ? busLineOfStop(stopId) : lineIndex;
  const sc = busSchedule(li);
  const k = sc.stops.findIndex((s) => s.id === stopId);
  if (k < 0) return null;
  const seg = sc.segs.find((sg) => sg.kind === 'dwell' && sg.stopIdx === k);
  if (!seg) return null;
  let best = Infinity;
  for (let i = 0; i < sc.buses; i++) {
    const phase = ((((nowMs / 1000) + (i * sc.cycle) / sc.buses) % sc.cycle) + sc.cycle) % sc.cycle;
    if (phase >= seg.t0 && phase < seg.t1) return 0;
    let d = seg.t0 - phase;
    if (d < 0) d += sc.cycle;
    if (d < best) best = d;
  }
  return best;
}

/** 车辆在运行时的位置：renderer 按线路与班次摆放所有公交。 */
export function busLinePose(nowMs, lineIndex, busIndex) {
  return busPose(nowMs, busIndex, lineIndex);
}

/**
 * Y01 夜班慢车在 now 时刻的位置与停靠状态。
 * 返回 { x, z, rotY, atStop, nextStop, eta, moving }；停靠南站 / 西道口，单程 2.2s。
 */
export function trainPose(nowMs) {
  const R = TRAIN_ROUTE;
  const P = R.cycle * 1000, MOVE = 2200, T1 = 16700, T2 = T1 + MOVE, T3 = 36700, T4 = T3 + MOVE;
  const phase = (((nowMs % P) + P) % P);
  const ease = (k) => k * k * (3 - 2 * k);
  const A = R.stops[0], B = R.stops[1];
  if (phase < T1) {
    return { x: R.stationX, z: R.trackZ, rotY: PI_T, atStop: A, nextStop: B, eta: (T1 - phase) / 1000, moving: false };
  }
  if (phase < T2) {
    return {
      x: R.stationX + (R.haltX - R.stationX) * ease((phase - T1) / MOVE), z: R.trackZ, rotY: PI_T,
      atStop: null, nextStop: B, eta: (T2 - phase) / 1000, moving: true,
    };
  }
  if (phase < T3) {
    return { x: R.haltX, z: R.trackZ, rotY: 0, atStop: B, nextStop: A, eta: (T3 - phase) / 1000, moving: false };
  }
  if (phase < T4) {
    return {
      x: R.haltX + (R.stationX - R.haltX) * ease((phase - T3) / MOVE), z: R.trackZ, rotY: 0,
      atStop: null, nextStop: A, eta: (T4 - phase) / 1000, moving: true,
    };
  }
  return { x: R.stationX, z: R.trackZ, rotY: PI_T, atStop: A, nextStop: B, eta: (P - phase) / 1000, moving: false };
}

/** 距下一班 Y01 停靠 stopId 还有多少秒（正在停靠返回 0）。 */
export function trainEta(nowMs, stopId) {
  const P = TRAIN_ROUTE.cycle * 1000, MOVE = 2200, T1 = 16700, T2 = T1 + MOVE, T3 = 36700, T4 = T3 + MOVE;
  const phase = (((nowMs % P) + P) % P);
  if (stopId === TRAIN_ROUTE.stops[0]) {
    if (phase < T1 || phase >= T4) return 0;
    return (T4 - phase) / 1000;
  }
  if (stopId === TRAIN_ROUTE.stops[1]) {
    if (phase >= T2 && phase < T3) return 0;
    if (phase < T2) return (T2 - phase) / 1000;
    return ((P - phase) + T2) / 1000;
  }
  return null;
}

export function trainAtStop(nowMs, stopId) {
  const p = trainPose(nowMs);
  return p.atStop === stopId ? p : null;
}

/** Y02 老仓支线时刻（06:00-24:00 内与 Y01 共用站台与道床，班次错开）。 */
export function trainPose2(nowMs) {
  const R = TRAIN_LINE_2;
  const P = R.cycle * 1000, MOVE = 2600, T1 = 8000, T2 = T1 + MOVE, T3 = 25000, T4 = T3 + MOVE;
  const phase = (((nowMs % P) + P) % P);
  const ease = (k) => k * k * (3 - 2 * k);
  const A = R.stops[0], B = R.stops[1];
  if (phase < T1) return { x: R.stationX, z: R.trackZ, rotY: 0, atStop: A, nextStop: B, eta: (T1 - phase) / 1000, moving: false };
  if (phase < T2) return {
    x: R.stationX + (R.haltX - R.stationX) * ease((phase - T1) / MOVE), z: R.trackZ, rotY: 0,
    atStop: null, nextStop: B, eta: (T2 - phase) / 1000, moving: true,
  };
  if (phase < T3) return { x: R.haltX, z: R.trackZ, rotY: PI_T, atStop: B, nextStop: A, eta: (T3 - phase) / 1000, moving: false };
  if (phase < T4) return {
    x: R.haltX + (R.stationX - R.haltX) * ease((phase - T3) / MOVE), z: R.trackZ, rotY: PI_T,
    atStop: null, nextStop: A, eta: (T4 - phase) / 1000, moving: true,
  };
  return { x: R.stationX, z: R.trackZ, rotY: 0, atStop: A, nextStop: B, eta: (P - phase) / 1000, moving: false };
}

export function trainEta2(nowMs, stopId) {
  const P = TRAIN_LINE_2.cycle * 1000, MOVE = 2600, T1 = 8000, T2 = T1 + MOVE, T3 = 25000, T4 = T3 + MOVE;
  const phase = (((nowMs % P) + P) % P);
  if (stopId === TRAIN_LINE_2.stops[0]) {
    if (phase < T1 || phase >= T4) return 0;
    return (T4 - phase) / 1000;
  }
  if (stopId === TRAIN_LINE_2.stops[1]) {
    if (phase >= T2 && phase < T3) return 0;
    if (phase < T2) return (T2 - phase) / 1000;
    return ((P - phase) + T2) / 1000;
  }
  return null;
}

export function trainAtStop2(nowMs, stopId) {
  const p = trainPose2(nowMs);
  return p.atStop === stopId ? p : null;
}

/**
 * 乘客在车上的位置（服务端每 tick 把人放到车上，客户端用来算「到站 / 下一站」提示）。
 * ride: { kind: 'bus', bus: index } 或 { kind: 'train' }
 */
export function ridePose(ride, nowMs) {
  if (!ride) return null;
  if (ride.kind === 'bus') {
    const p = busPose(nowMs, ride.bus || 0, ride.line || 0);
    return {
      x: p.x - p.tx * 0.25, z: p.z - p.tz * 0.25,
      atStop: p.atStop, nextStop: p.nextStop, eta: p.eta, dwellLeft: p.dwellLeft,
      dir: 2,
    };
  }
  const t = ride.kind === 'train2' ? trainPose2(nowMs) : trainPose(nowMs);
  return { x: t.x, z: t.z, atStop: t.atStop, nextStop: t.nextStop, eta: t.eta, dwellLeft: t.eta, dir: 2 };
}

/**
 * 单位化的输入向量，返回 [vx, vy] 或 null。
 * 兼容旧的 8 向整数输入 (-1/0/1) 与新的连续方向输入（随镜头旋转后的浮点向量，长度 ≤ 1）。
 */
export function normalizeInput(ix, iy) {
  if (typeof ix !== 'number' || typeof iy !== 'number') return null;
  if (!Number.isFinite(ix) || !Number.isFinite(iy)) return null;
  if (Math.abs(ix) > 1.0001 || Math.abs(iy) > 1.0001) return null;
  if (ix === 0 && iy === 0) return [0, 0];
  const len = Math.hypot(ix, iy);
  return len > 1 ? [ix / len, iy / len] : [ix, iy];
}

/** 根据世界方向向量得到 1..8 的朝向编号 */
export function dirIndexFromVec(dx, dy) {
  if (!dx && !dy) return 0;
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 1; i < FACING.length; i++) {
    const dot = dx * FACING[i][0] + dy * FACING[i][1];
    if (dot > bestDot) { bestDot = dot; best = i; }
  }
  return best;
}

/** 由客户端摇杆 / 按键向量（屏幕语义）换算为世界 8 向输入 */
export function toWorldInput(sx, sy) {
  const a = sx;
  const b = sy * 2;
  let wx = a + b;
  let wy = b - a;
  const peak = Math.max(Math.abs(wx), Math.abs(wy));
  if (peak < 0.3) return [0, 0];
  wx /= peak;
  wy /= peak;
  return [Math.abs(wx) > 0.38 ? Math.sign(wx) : 0, Math.abs(wy) > 0.38 ? Math.sign(wy) : 0];
}

export function speedFor(umbrellaOpen) {
  return umbrellaOpen ? WORLD.speedUmbrella : WORLD.speedOpen;
}

// 长椅座位点（按互动点 id 索引）：sitX/sitY 坐在椅面上，standX/standY 是起身后站立的空地。
export const SIT_SPOTS = Object.freeze({
  // 老街长椅（长椅朝北，stand 在椅子北侧）
  bench: Object.freeze({ sitX: 10.72, sitY: 19.96, standX: 10.72, standY: 19.12, dir: 3 }),
  'bench-plaza-a': Object.freeze({ sitX: 25.4, sitY: 22.76, standX: 25.4, standY: 21.9, dir: 3 }),
  'bench-plaza-b': Object.freeze({ sitX: 37.4, sitY: 22.76, standX: 37.4, standY: 21.9, dir: 3 }),
  'bench-park-a': Object.freeze({ sitX: 13.2, sitY: 34.26, standX: 13.2, standY: 33.4, dir: 3 }),
  'bench-park-b': Object.freeze({ sitX: 32.8, sitY: 33.56, standX: 32.8, standY: 32.7, dir: 3 }),
  // 河堤码头区长椅（全部面向北：河堤长椅背靠栏杆，河畔/公园长椅面向来路）
  'bench-river-a': Object.freeze({ sitX: 69.3, sitY: 8.76, standX: 69.3, standY: 7.9, dir: 3 }),
  'bench-river-b': Object.freeze({ sitX: 69.3, sitY: 16.16, standX: 69.3, standY: 15.3, dir: 3 }),
  'bench-river-c': Object.freeze({ sitX: 69.3, sitY: 34.96, standX: 69.3, standY: 34.1, dir: 3 }),
  'bench-river-plaza-a': Object.freeze({ sitX: 57.0, sitY: 23.76, standX: 57.0, standY: 22.9, dir: 3 }),
  'bench-river-plaza-b': Object.freeze({ sitX: 61.4, sitY: 23.76, standX: 61.4, standY: 22.9, dir: 3 }),
  'bench-river-park': Object.freeze({ sitX: 61.8, sitY: 33.16, standX: 61.8, standY: 32.3, dir: 3 }),
  // 南延生活区：河堤南段两张长椅 + 南街夜市长椅（均面向北）
  'bench-river-d': Object.freeze({ sitX: 69.3, sitY: 44.76, standX: 69.3, standY: 44.1, dir: 3 }),
  'bench-river-e': Object.freeze({ sitX: 69.3, sitY: 55.76, standX: 69.3, standY: 55.1, dir: 3 }),
  'bench-market': Object.freeze({ sitX: 29.0, sitY: 57.96, standX: 29.0, standY: 57.3, dir: 3 }),
  // 南站铁道老仓区：绿地长椅 / 游乐角长椅 / 河堤南段两椅（均面向北）
  'bench-pocket': Object.freeze({ sitX: 14.4, sitY: 64.71, standX: 14.4, standY: 64.05, dir: 3 }),
  'bench-play': Object.freeze({ sitX: 44.8, sitY: 64.71, standX: 44.8, standY: 64.05, dir: 3 }),
  'bench-river-f': Object.freeze({ sitX: 69.3, sitY: 65.76, standX: 69.3, standY: 65.1, dir: 3 }),
  'bench-river-g': Object.freeze({ sitX: 69.3, sitY: 75.16, standX: 69.3, standY: 74.5, dir: 3 }),
  // 可进入的小场景：吧台凳 / 网咖沙发 / 面包房小桌 / 候车长椅 / 旅社沙发
  'diner-stool': Object.freeze({ sitX: 24.65, sitY: 6.55, standX: 24.65, standY: 7.45, dir: 7 }),
  'netcafe-sofa': Object.freeze({ sitX: 47.8, sitY: 17.55, standX: 47.8, standY: 16.4, dir: 3 }),
  'bakery-table': Object.freeze({ sitX: 54.75, sitY: 45.7, standX: 54.75, standY: 44.7, dir: 7 }),
  'hall-bench': Object.freeze({ sitX: 24.1, sitY: 74.55, standX: 24.1, standY: 73.55, dir: 3 }),
  'inn-sofa': Object.freeze({ sitX: 40.1, sitY: 75.5, standX: 40.1, standY: 74.45, dir: 3 }),
  // 南岸新区（河堤夜市 / 南岸绿地 / 卡拉OK / 天台 / 地铁站厅）
  'bench-nm-a': Object.freeze({ sitX: 67.6, sitY: 97.76, standX: 67.6, standY: 96.92, dir: 3 }),
  'bench-nm-b': Object.freeze({ sitX: 67.6, sitY: 113.76, standX: 67.6, standY: 112.92, dir: 3 }),
  'bench-nm-plaza-a': Object.freeze({ sitX: 49.3, sitY: 104.96, standX: 49.3, standY: 104.12, dir: 3 }),
  'bench-nm-plaza-b': Object.freeze({ sitX: 62.7, sitY: 104.96, standX: 62.7, standY: 104.12, dir: 3 }),
  'bench-nm-wish-a': Object.freeze({ sitX: 50.2, sitY: 113.76, standX: 50.2, standY: 112.92, dir: 3 }),
  'bench-nm-wish-b': Object.freeze({ sitX: 61.8, sitY: 113.76, standX: 61.8, standY: 112.92, dir: 3 }),
  'bench-nm-p1': Object.freeze({ sitX: 22.6, sitY: 93.96, standX: 22.6, standY: 93.12, dir: 3 }),
  'bench-nm-p2': Object.freeze({ sitX: 6.6, sitY: 100.16, standX: 6.6, standY: 99.32, dir: 3 }),
  'bench-nm-p3': Object.freeze({ sitX: 27.4, sitY: 100.16, standX: 27.4, standY: 99.32, dir: 3 }),
  'bench-nm-p4': Object.freeze({ sitX: 23.0, sitY: 113.36, standX: 23.0, standY: 112.52, dir: 3 }),
  'karaoke-sofa': Object.freeze({ sitX: 43.5, sitY: 91.3, standX: 43.5, standY: 90.15, dir: 3 }),
  'rooftop-bench-a': Object.freeze({ sitX: 42.0, sitY: 102.76, standX: 42.0, standY: 101.94, dir: 3 }),
  'rooftop-bench-b': Object.freeze({ sitX: 38.0, sitY: 105.16, standX: 38.0, standY: 104.34, dir: 3 }),
  'metro-bench-a': Object.freeze({ sitX: 41.4, sitY: 35.81, standX: 41.4, standY: 35.0, dir: 3 }),
  'metro-bench-b': Object.freeze({ sitX: 45.8, sitY: 35.81, standX: 45.8, standY: 35.0, dir: 3 }),
  // 雨夜汤屋休息长椅
  'bath-bench-a': Object.freeze({ sitX: 7.3, sitY: 105.55, standX: 7.3, standY: 104.6, dir: 3 }),
  'bath-bench-b': Object.freeze({ sitX: 10.9, sitY: 105.55, standX: 10.9, standY: 104.6, dir: 3 }),
  // 扩建五景座位
  'lib-bench-a': Object.freeze({ sitX: 20.2, sitY: 25.2, standX: 19.6, standY: 24.4, dir: 3 }),
  'lib-bench-b': Object.freeze({ sitX: 22.1, sitY: 25.2, standX: 22.1, standY: 24.4, dir: 3 }),
  'flower-bench': Object.freeze({ sitX: 27.0, sitY: 65.05, standX: 27.0, standY: 64.25, dir: 3 }),
  'tower-bench-a': Object.freeze({ sitX: 42.3, sitY: 115.0, standX: 42.3, standY: 114.2, dir: 3 }),
  'tower-bench-b': Object.freeze({ sitX: 45.3, sitY: 115.0, standX: 45.3, standY: 114.2, dir: 3 }),
  'aqua-bench': Object.freeze({ sitX: 32.3, sitY: 112.9, standX: 32.3, standY: 112.1, dir: 3 }),
  // 新三景座位
  'arcade-bench': Object.freeze({ sitX: 5.6, sitY: 25.1, standX: 5.6, standY: 24.5, dir: 3 }),
  'teahouse-bench-a': Object.freeze({ sitX: 15.6, sitY: 110.3, standX: 15.6, standY: 109.5, dir: 3 }),
  'teahouse-bench-b': Object.freeze({ sitX: 19.2, sitY: 110.5, standX: 19.2, standY: 109.7, dir: 3 }),
  'garage-bench': Object.freeze({ sitX: 39.4, sitY: 50.8, standX: 40.4, standY: 50.4, dir: 1 }),
});
// 兼容旧引用（默认老街长椅）
export const BENCH_SPOT = SIT_SPOTS.bench;

/** 根据玩家当前坐标找最近一张长椅的座位点（起身 / 客户端起身预测用） */
export function sitSpotFor(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const it of INTERACTABLES) {
    if (it.kind !== 'sit') continue;
    const d = Math.hypot(x - it.x, y - it.y);
    if (d < bestD) { bestD = d; best = it; }
  }
  return (best && SIT_SPOTS[best.id]) || BENCH_SPOT;
}

// 街道与便利店之间的门（世界坐标，街道侧；对应室内门洞 x 5.05..6.95 的中央）
export const STORE_DOOR = Object.freeze({
  outside: { x: 9.35, y: 9.95 }, // 街道侧门口（店门外沿 z = 9.59）
  enterRadius: 1.05,
});



/** 街上可进入的所有房间：全部嵌在街区里，走过门洞即进屋；E / 点击门是便捷通道 */
export const DOORS = Object.freeze([
  Object.freeze({
    zone: 'store', icon: '🏪', label: '雨夜便利店', sub: '24H 营业 · 推门进店',
    enter: '推门走进便利店', leave: '推门回到雨夜街区',
    outside: STORE_DOOR.outside, radius: STORE_DOOR.enterRadius,
    exit: STORE_WORLD.exit, spawn: STORE_WORLD.spawn,
  }),
  ...INTERIORS.map((r) => Object.freeze({
    zone: r.id, icon: r.icon, label: r.label, sub: r.sub,
    enter: r.enter, leave: r.leave,
    outside: r.outside, radius: r.doorRadius,
    exit: r.exit, spawn: r.spawn,
  })),
]);
export const DOOR_BY_ZONE = Object.freeze(Object.fromEntries(DOORS.map((d) => [d.zone, d])));

/** 快照里的紧凑 zone 编号（0=街道，1=便利店，其余按 INTERIORS 顺序） */
export const ZONE_IDS = Object.freeze(['street', 'store', ...INTERIORS.map((r) => r.id)]);
export function zoneIndex(z) { const i = ZONE_IDS.indexOf(z); return i < 0 ? 0 : i; }
export function zoneOf(v) {
  if (typeof v === 'string') return ZONES[v] ? v : 'street';
  return ZONE_IDS[v] || 'street';
}
export function isInteriorZone(z) { return z !== 'street' && Boolean(DOOR_BY_ZONE[z]); }
export function zoneLabel(z) {
  if (z === 'street') return '街上';
  if (z === 'store') return '店内';
  const d = DOOR_BY_ZONE[z];
  return d ? d.label : '街上';
}

// 区域定义：zone 名称 -> 规则（两侧都用世界坐标；店内外是同一套物理世界，只是活动范围不同）
export const ZONES = Object.freeze({
  street: Object.freeze({ id: 'street', bounds: WORLD.bounds, colliders: COLLIDERS }),
  store: Object.freeze({
    id: 'store',
    bounds: STORE_WORLD.bounds,
    colliders: Object.freeze([...STORE_WORLD.colliders, ...STORE_WALLS]),
  }),
  ...Object.fromEntries(INTERIORS.map((r) => [r.id, Object.freeze({
    id: r.id, bounds: r.bounds, colliders: Object.freeze([...r.walls, ...r.colliders]),
  })])),
});

/** 玩家圆形碰撞体是否与指定区域（边界 / 碰撞体）重叠 */
export function collidesIn(zone, x, y, r = WORLD.playerRadius) {
  const z = ZONES[zone] || ZONES.street;
  const b = z.bounds;
  if (x < b.minX + r || x > b.maxX - r || y < b.minY + r || y > b.maxY - r) return true;
  const list = z.colliders;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const nx = Math.max(c.x, Math.min(x, c.x + c.w));
    const ny = Math.max(c.y, Math.min(y, c.y + c.d));
    const dx = x - nx;
    const dy = y - ny;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

/** 带滑动碰撞的移动（指定区域）。返回新的 [x, y]，服务端与客户端预测共用。 */
export function resolveMoveIn(zone, x, y, vx, vy, dist, r = WORLD.playerRadius) {
  if (!vx && !vy) return [x, y];
  const mx = vx * dist;
  const my = vy * dist;
  if (!collidesIn(zone, x + mx, y + my, r)) return [x + mx, y + my];
  let nx = x;
  let ny = y;
  if (mx !== 0 && !collidesIn(zone, x + mx, y, r)) nx = x + mx;
  if (my !== 0 && !collidesIn(zone, nx, y + my, r)) ny = y + my;
  if (nx === x && ny === y) {
    // 斜着顶住拐角时，尝试把移动方向左右偏转，沿障碍边缘滑出去
    for (let i = 0; i < 6; i++) {
      const a = (i % 2 === 0 ? 1 : -1) * (0.45 + Math.floor(i / 2) * 0.42);
      const c = Math.cos(a), s = Math.sin(a);
      const rx = (vx * c - vy * s) * dist;
      const ry = (vx * s + vy * c) * dist;
      if (!collidesIn(zone, x + rx, y + ry, r)) { nx = x + rx; ny = y + ry; break; }
    }
  }
  return [nx, ny];
}

/** 街道（默认区域）的碰撞判断 */
export function collides(x, y, r = WORLD.playerRadius) {
  return collidesIn('street', x, y, r);
}

/**
 * 带滑动碰撞的移动（街道）。vx/vy 已单位化（或为 0），dist 为本帧位移（格）。
 * 返回新的 [x, y]，服务端与客户端预测共用同一实现。
 */
export function resolveMove(x, y, vx, vy, dist, r = WORLD.playerRadius) {
  return resolveMoveIn('street', x, y, vx, vy, dist, r);
}

// ---------------------------------------------------------------------------
// 物品 & 互动点
// ---------------------------------------------------------------------------

// 可收集的小物品（互动获得，放进「口袋」）
export const ITEMS = Object.freeze({
  cola: { name: '冰可乐', icon: '🥤' },
  soda: { name: '苏打汽水', icon: '🥤' },
  lemon_tea: { name: '柠檬茶', icon: '🧃' },
  can_coffee: { name: '罐装咖啡', icon: '☕' },
  cocoa: { name: '热可可', icon: '🍫' },
  energy: { name: '能量饮料', icon: '⚡' },
  mineral: { name: '矿泉水', icon: '💧' },
  milk: { name: '热牛奶', icon: '🥛' },
  coffee: { name: '现磨热咖啡', icon: '☕' },
  oden: { name: '关东煮', icon: '🍢' },
  bun: { name: '热包子', icon: '🥟' },
  onigiri: { name: '饭团', icon: '🍙' },
  bento: { name: '热便当', icon: '🍱' },
  noodle: { name: '杯面', icon: '🍜' },
  chips: { name: '薯片', icon: '🍿' },
  cookie: { name: '曲奇', icon: '🍪' },
  chocolate: { name: '巧克力', icon: '🍫' },
  candy: { name: '水果糖', icon: '🍬' },
  ice: { name: '雪糕', icon: '🍦' },
  ice2: { name: '冰淇淋', icon: '🍨' },
  sticker_cat: { name: '夜猫贴纸', icon: '🐱' },
  sticker_moon: { name: '月光贴纸', icon: '🌙' },
  sticker_star: { name: '星星贴纸', icon: '⭐' },
  sticker_clover: { name: '幸运草贴纸', icon: '🍀' },
  sticker_fox: { name: '狐狸贴纸', icon: '🦊' },
  // 河堤码头区收集品
  popcorn: { name: '午夜场爆米花', icon: '🍿' },
  ticket: { name: '电影票根', icon: '🎫' },
  lantern: { name: '莲花河灯', icon: '🏮' },
  vinyl: { name: '旧黑胶唱片', icon: '💿' },
  // 南延生活区收集品
  book: { name: '雨夜诗集', icon: '📖' },
  bandaid: { name: '创可贴', icon: '🩹' },
  buspass: { name: 'N24 月票卡', icon: '💳' },
  sausage: { name: '夜市烤肠', icon: '🌭' },
  chestnut: { name: '糖炒栗子', icon: '🌰' },
  bread: { name: '雨夜面包', icon: '🥖' },
  // 南站铁道老仓区收集品
  train_ticket: { name: '夜班慢车票', icon: '🎟️' },
  ramen: { name: '深夜拉面', icon: '🍜' },
  tea: { name: '热麦茶', icon: '🍵' },
  nightpass: { name: '通宵上网券', icon: '🎮' },
  croissant: { name: '黄油可颂', icon: '🥐' },
  platform_ticket: { name: '南站站台票', icon: '🎫' },
  room_key: { name: '旅社钥匙牌', icon: '🔑' },
  postcard: { name: '铁道明信片', icon: '💌' },
  // 南岸新区（河堤夜市 / 卡拉OK / 南岸天台 / 地铁站）收集品
  takoyaki: { name: '章鱼小丸子', icon: '🐙' },
  squid: { name: '铁板鱿鱼', icon: '🦑' },
  lengmian: { name: '烤冷面', icon: '🥡' },
  tofu: { name: '炸豆腐', icon: '🧆' },
  tongsui: { name: '桂花糖水', icon: '🍧' },
  chaofen: { name: '豉油皇炒粉', icon: '🍝' },
  juice: { name: '鲜榨橙汁', icon: '🍊' },
  sweetpotato: { name: '烤红薯', icon: '🍠' },
  corn: { name: '炭烤玉米', icon: '🌽' },
  karaoke_coupon: { name: 'K 歌券', icon: '🎤' },
  nightsky_card: { name: '天台夜景明信片', icon: '🌃' },
  metro_token: { name: '地铁纪念票', icon: '🚇' },
  // 雨夜汤屋（南岸温泉小屋）收集品
  bath_towel: { name: '汤屋毛巾', icon: '🧖' },
  bath_egg: { name: '温泉蛋', icon: '🥚' },
  bath_sake: { name: '温热米酒', icon: '🍶' },
  bath_lantern: { name: '汤屋河灯', icon: '🏮' },
  bath_stamp: { name: '汤屋纪念印章', icon: '🪭' },
  // 扩建五景：图书馆 / 花房 / 旧仓库密室 / 钟楼 / 水族馆
  lib_book: { name: '借阅的小说', icon: '📕' },
  lib_poem: { name: '夹着书签的诗集', icon: '📖' },
  lib_card: { name: '图书馆借阅证', icon: '🪪' },
  flower_bouquet: { name: '雨夜花束', icon: '💐' },
  flower_seed: { name: '一包花种', icon: '🌱' },
  flower_carnation: { name: '康乃馨', icon: '🌸' },
  warehouse_key: { name: '旧仓库钥匙', icon: '🗝️' },
  warehouse_clue: { name: '泛黄的线索卡', icon: '🗺️' },
  warehouse_relic: { name: '旧唱片机零件', icon: '⚙️' },
  tower_ticket: { name: '钟楼观景票', icon: '🎟️' },
  tower_photo: { name: '全镇俯瞰照', icon: '🖼️' },
  tower_bell: { name: '钟楼风铃', icon: '🔔' },
  aqua_ticket: { name: '水族馆门票', icon: '🎫' },
  aqua_shell: { name: '海螺贝壳', icon: '🐚' },
  aqua_jelly: { name: '水母夜灯', icon: '🪼' },
  // 钓鱼与宠物
  fish_carp: { name: '雨夜锦鲤', icon: '🐟' },
  fish_boot: { name: '旧雨靴（钓上来的）', icon: '🥾' },
  fish_moon: { name: '月光水母', icon: '🌙' },
  pet_cat: { name: '黑猫伙伴', icon: '🐈‍⬛' },
  pet_dog: { name: '柴犬伙伴', icon: '🐕' },
  // 交通全线 + 新三景收集品
  buspass12: { name: 'N12 北岸车票', icon: '🎫' },
  buspass36: { name: 'N36 南岸车票', icon: '🎫' },
  trainpass2: { name: 'Y02 老仓车票', icon: '🎟️' },
  game_token: { name: '电玩城游戏币', icon: '🪙' },
  plush: { name: '抓到的玩偶', icon: '🧸' },
  arcade_sticker: { name: '街机高分贴纸', icon: '⭐' },
  tea_cup: { name: '南岸热茶', icon: '🍵' },
  tea_leaf: { name: '雨夜茶叶包', icon: '🍃' },
  tea_cookie: { name: '茶屋手工饼干', icon: '🍪' },
  wrench: { name: '小号扳手', icon: '🔧' },
  tire: { name: '备用轮胎', icon: '🛞' },
  garage_card: { name: '修车铺会员卡', icon: '💳' },
});
export const ITEM_KEYS = Object.freeze(Object.keys(ITEMS));
export const MAX_ITEMS = 16;

// kind -> 可能开出的物品（可以重复表示权重）
export const ITEM_POOLS = Object.freeze({
  vend: ['cola', 'soda', 'lemon_tea', 'can_coffee', 'energy', 'mineral', 'cocoa'],
  crate: ['cola', 'soda', 'mineral', 'chips', 'candy'],
  fridge: ['milk', 'soda', 'lemon_tea', 'cola', 'mineral', 'cocoa'],
  ice: ['ice', 'ice2', 'soda'],
  hot: ['oden', 'bun', 'onigiri', 'oden', 'bun'],
  bento: ['bento', 'onigiri', 'bento', 'noodle'],
  coffee: ['coffee', 'coffee', 'cocoa'],
  snack: ['chips', 'cookie', 'chocolate', 'candy', 'chips'],
  noodle: ['noodle', 'noodle', 'bento'],
  gacha: ['sticker_cat', 'sticker_moon', 'sticker_star', 'sticker_clover', 'sticker_fox'],
  // 河堤码头区
  cinema: ['popcorn', 'popcorn', 'ticket'],
  records: ['vinyl', 'vinyl', 'vinyl'],
  lantern: ['lantern', 'lantern', 'lantern'],
  // 南延生活区
  library: ['book', 'book', 'book'],
  clinic: ['bandaid', 'bandaid', 'bandaid'],
  busstation: ['buspass', 'buspass', 'buspass'],
  nightmarket: ['sausage', 'sausage', 'chestnut', 'chestnut'],
  bakery: ['bread', 'bread', 'bread'],
  station: ['train_ticket', 'train_ticket', 'train_ticket'],
  oldmarket: ['postcard', 'postcard', 'postcard'],
  // 可进入的小场景
  dinerRoom: ['ramen', 'ramen', 'tea'],
  netcafeRoom: ['nightpass', 'nightpass', 'can_coffee'],
  bakeryRoom: ['croissant', 'croissant', 'bread'],
  stationRoom: ['platform_ticket', 'platform_ticket', 'bento'],
  innRoom: ['room_key', 'room_key', 'cocoa'],
  // 南岸新区：河堤夜市摊位 / 卡拉OK / 天台 / 地铁站
  takoyaki: ['takoyaki', 'takoyaki', 'takoyaki'],
  squid: ['squid', 'squid', 'squid'],
  lengmian: ['lengmian', 'lengmian', 'lengmian'],
  tofu: ['tofu', 'tofu', 'tofu'],
  tongsui: ['tongsui', 'tongsui', 'tongsui'],
  chaofen: ['chaofen', 'chaofen', 'chaofen'],
  juice: ['juice', 'juice', 'juice'],
  sweetpotato: ['sweetpotato', 'sweetpotato', 'sweetpotato'],
  oden: ['oden', 'oden', 'bun'],
  corn: ['corn', 'corn', 'corn'],
  karaokeRoom: ['karaoke_coupon', 'karaoke_coupon', 'cola'],
  rooftopRoom: ['nightsky_card', 'nightsky_card', 'cocoa'],
  metroRoom: ['metro_token', 'metro_token', 'can_coffee'],
  // 雨夜汤屋
  bathDesk: ['bath_towel', 'bath_towel', 'bath_sake'],
  bathPool: ['bath_egg', 'bath_egg', 'bath_lantern'],
  bathShop: ['bath_stamp', 'bath_towel', 'bath_sake'],
  // 扩建五景
  libDesk: ['lib_book', 'lib_poem', 'lib_book'],
  libShelf: ['lib_poem', 'lib_book', 'lib_card'],
  libCard: ['lib_card', 'lib_card', 'lib_poem'],
  flowerShop: ['flower_bouquet', 'flower_carnation', 'flower_seed'],
  flowerBench: ['flower_seed', 'flower_carnation', 'flower_bouquet'],
  warehouseCrate: ['warehouse_clue', 'warehouse_key', 'warehouse_clue'],
  warehouseDesk: ['warehouse_relic', 'warehouse_clue', 'warehouse_key'],
  towerDesk: ['tower_ticket', 'tower_bell', 'tower_ticket'],
  towerView: ['tower_photo', 'tower_photo', 'tower_bell'],
  aquaTicket: ['aqua_ticket', 'aqua_shell', 'aqua_ticket'],
  aquaTank: ['aqua_shell', 'aqua_jelly', 'aqua_shell'],
  aquaShop: ['aqua_jelly', 'aqua_ticket', 'aqua_shell'],
  fishing: ['fish_carp', 'fish_moon', 'fish_boot'],
  // 新线路 / 新三景
  arcadeCabinet: ['game_token', 'arcade_sticker', 'game_token'],
  arcadeClaw: ['plush', 'arcade_sticker', 'plush'],
  teaCounter: ['tea_cup', 'tea_leaf', 'tea_cookie'],
  teaShelf: ['tea_leaf', 'tea_cookie', 'tea_cup'],
  garageTool: ['wrench', 'garage_card', 'wrench'],
  garageLift: ['tire', 'garage_card', 'wrench'],
});

// 互动点：x/y 为可站立交互的位置；r 为可交互半径
export const INTERACTABLES = Object.freeze([
  // ---------------- 街区 ----------------
  { id: 'bench', zone: 'street', x: 10.72, y: 19.78, r: 1.35, icon: '🪑', label: '长椅', verb: '坐下歇会儿', kind: 'sit' },
  { id: 'vending-a', zone: 'street', x: 16.98, y: 10.55, r: 1.05, icon: '🥤', label: '红色售货机', verb: '投币买罐饮料', kind: 'vend' },
  { id: 'vending-b', zone: 'street', x: 17.98, y: 10.55, r: 1.05, icon: '🧊', label: '蓝色售货机', verb: '买瓶冰饮', kind: 'vend' },
  { id: 'traffic', zone: 'street', x: 4.2, y: 13.72, r: 1.1, icon: '🚦', label: '行人按钮', verb: '按一下过街灯', kind: 'traffic' },
  { id: 'hydrant', zone: 'street', x: 9.41, y: 13.72, r: 1.1, icon: '🚰', label: '消防栓', verb: '拧开阀门', kind: 'hydrant' },
  { id: 'scooter', zone: 'street', x: 12.39, y: 11.62, r: 1.15, icon: '🛵', label: '外卖摩托', verb: '按一下喇叭', kind: 'scooter' },
  { id: 'busstop', zone: 'street', x: 15.8, y: 19.58, r: 1.2, icon: '🚌', label: '公交站牌', verb: '看看末班车', kind: 'bus' },
  { id: 'tree-left', zone: 'street', x: 2.1, y: 19.55, r: 1.35, icon: '🌳', label: '行道树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-right', zone: 'street', x: 21.6, y: 19.55, r: 1.35, icon: '🌳', label: '行道树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'pubdoor', zone: 'street', x: 18.55, y: 10.12, r: 1.15, icon: '🏮', label: '深夜酒馆', verb: '敲敲门', kind: 'knock' },
  { id: 'crates', zone: 'street', x: 17.1, y: 4.45, r: 1.05, icon: '📦', label: '后巷货箱', verb: '翻一翻', kind: 'crate' },
  // ---------------- 便利店内（世界坐标 = STORE_ORIGIN + 室内局部坐标） ----------------
  { id: 'fridge', zone: 'store', x: STORE_ORIGIN.x + 2.7, y: STORE_ORIGIN.z + 1.55, r: 1.15, icon: '🥛', label: '冷柜', verb: '拿一瓶饮料', kind: 'fridge' },
  { id: 'hotcase', zone: 'store', x: STORE_ORIGIN.x + 6.3, y: STORE_ORIGIN.z + 1.5, r: 1.15, icon: '🍢', label: '热食柜', verb: '夹一份关东煮', kind: 'hot' },
  { id: 'coffee', zone: 'store', x: STORE_ORIGIN.x + 8.2, y: STORE_ORIGIN.z + 1.45, r: 1.05, icon: '☕', label: '咖啡机', verb: '接一杯热咖啡', kind: 'coffee' },
  { id: 'microwave', zone: 'store', x: STORE_ORIGIN.x + 9.15, y: STORE_ORIGIN.z + 1.45, r: 1.0, icon: '🍱', label: '微波炉', verb: '叮一份便当', kind: 'bento' },
  { id: 'freezer', zone: 'store', x: STORE_ORIGIN.x + 10.65, y: STORE_ORIGIN.z + 2.15, r: 1.1, icon: '🍦', label: '冰淇淋柜', verb: '挑一支雪糕', kind: 'ice' },
  { id: 'shelf-a', zone: 'store', x: STORE_ORIGIN.x + 3.2, y: STORE_ORIGIN.z + 3.55, r: 1.15, icon: '🍿', label: '零食货架', verb: '挑一包零食', kind: 'snack' },
  { id: 'shelf-b', zone: 'store', x: STORE_ORIGIN.x + 3.2, y: STORE_ORIGIN.z + 5.4, r: 1.15, icon: '🍜', label: '速食货架', verb: '拿一桶泡面', kind: 'noodle' },
  { id: 'counter', zone: 'store', x: STORE_ORIGIN.x + 9.8, y: STORE_ORIGIN.z + 5.85, r: 1.15, icon: '🧾', label: '收银台', verb: '结账带走一份便当', kind: 'bento' },
  { id: 'gacha', zone: 'store', x: STORE_ORIGIN.x + 10.5, y: STORE_ORIGIN.z + 6.7, r: 1.05, icon: '🎰', label: '扭蛋机', verb: '扭一个雨夜贴纸', kind: 'gacha' },
  { id: 'jukebox', zone: 'store', x: STORE_ORIGIN.x + 3.8, y: STORE_ORIGIN.z + 6.25, r: 1.0, icon: '🎵', label: '点歌机', verb: '点一首雨夜小调', kind: 'jukebox' },
  { id: 'magazine', zone: 'store', x: STORE_ORIGIN.x + 1.8, y: STORE_ORIGIN.z + 6.25, r: 1.1, icon: '📖', label: '杂志架', verb: '翻两页杂志', kind: 'read' },
  { id: 'umbrella', zone: 'store', x: STORE_ORIGIN.x + 7.05, y: STORE_ORIGIN.z + 6.7, r: 0.95, icon: '☂', label: '伞架', verb: '在门口蹭蹭鞋底', kind: 'umbrella' },
  { id: 'clerk', zone: 'store', x: STORE_ORIGIN.x + 8.0, y: STORE_ORIGIN.z + 4.05, r: 1.15, icon: '🙂', label: '店员小满', verb: '聊两句', kind: 'clerk' },
  // ---------------- 小镇扩建区：广场 / 商铺 / 公园 / 地铁口 ----------------
  { id: 'diner', zone: 'street', x: 25.1, y: 9.85, r: 1.25, icon: '🍜', label: '深夜食堂', verb: '在窗口点一碗热拉面', kind: 'diner' },
  { id: 'apartment', zone: 'street', x: 41.4, y: 10.15, r: 1.35, icon: '🏢', label: '雨夜公寓', verb: '按一下门禁对讲', kind: 'intercom' },
  { id: 'netcafe', zone: 'street', x: 41.55, y: 13.5, r: 1.2, icon: '🎮', label: '夜猫网咖', verb: '问问还有没有空机位', kind: 'netcafe' },
  { id: 'flowershop', zone: 'street', x: 41.55, y: 23.9, r: 1.4, icon: '💐', label: '雨夜花店', verb: '挑一枝夜来香', kind: 'flower' },
  { id: 'stall', zone: 'street', x: 27.2, y: 15.05, r: 1.25, icon: '🍢', label: '夜市小摊', verb: '来一串热关东煮', kind: 'stall' },
  { id: 'notice', zone: 'street', x: 35.5, y: 12.9, r: 1.25, icon: '📋', label: '小镇公告栏', verb: '看看今晚的小镇公告', kind: 'notice' },
  { id: 'fountain', zone: 'street', x: 31.4, y: 20.05, r: 1.35, icon: '⛲', label: '广场喷泉', verb: '往池里丢一枚硬币许愿', kind: 'wish' },
  { id: 'pond', zone: 'street', x: 24.75, y: 31.25, r: 1.35, icon: '🦆', label: '公园池塘', verb: '在池塘边发会儿呆', kind: 'pond' },
  { id: 'subway', zone: 'street', x: 46.4, y: 29.95, r: 1.3, icon: '🚇', label: '地铁站灯箱', verb: '看看末班地铁时刻', kind: 'subway' },
  { id: 'postbox', zone: 'street', x: 48.6, y: 31.8, r: 1.2, icon: '📮', label: '绿色邮筒', verb: '寄一张雨夜明信片', kind: 'postbox' },
  { id: 'cat', zone: 'street', x: 7.0, y: 30.9, r: 1.15, icon: '🐱', label: '街角小猫', verb: '蹲下来摸摸猫', kind: 'cat' },
  { id: 'bench-plaza-a', zone: 'street', x: 25.4, y: 22.38, r: 1.25, icon: '🪑', label: '广场长椅', verb: '坐下看看喷泉', kind: 'sit' },
  { id: 'bench-plaza-b', zone: 'street', x: 37.4, y: 22.38, r: 1.25, icon: '🪑', label: '广场长椅', verb: '坐下歇会儿', kind: 'sit' },
  { id: 'bench-park-a', zone: 'street', x: 13.2, y: 33.88, r: 1.25, icon: '🪑', label: '公园长椅', verb: '坐下听雨', kind: 'sit' },
  { id: 'bench-park-b', zone: 'street', x: 32.8, y: 33.18, r: 1.25, icon: '🪑', label: '公园长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'tree-plaza-1', zone: 'street', x: 23.8, y: 12.2, r: 1.35, icon: '🌳', label: '广场香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-plaza-2', zone: 'street', x: 39.0, y: 12.2, r: 1.35, icon: '🌳', label: '广场香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-plaza-3', zone: 'street', x: 23.8, y: 24.6, r: 1.35, icon: '🌳', label: '广场香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-plaza-4', zone: 'street', x: 39.0, y: 24.6, r: 1.35, icon: '🌳', label: '广场香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-1', zone: 'street', x: 4.6, y: 30.8, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-2', zone: 'street', x: 17.4, y: 30.9, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-3', zone: 'street', x: 18.6, y: 36.3, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-4', zone: 'street', x: 31.2, y: 30.8, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-5', zone: 'street', x: 38.0, y: 32.2, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-park-6', zone: 'street', x: 4.8, y: 36.5, r: 1.3, icon: '🌳', label: '公园老树', verb: '摇一摇树枝', kind: 'tree' },
  // ---------------- 河堤码头区：影院 / 洗衣房 / 唱片行 / 河堤步道 / 码头栈桥 / 渡轮 / 河灯摊 ----------------
  { id: 'cinema', zone: 'street', x: 57.5, y: 11.05, r: 1.5, icon: '🎬', label: '雨夜影院', verb: '买一张午夜场电影票', kind: 'cinema' },
  { id: 'laundry', zone: 'street', x: 55.45, y: 19.4, r: 1.4, icon: '🧺', label: '雨夜洗衣房', verb: '把外套丢进烘干机', kind: 'laundry' },
  { id: 'records', zone: 'street', x: 62.8, y: 19.4, r: 1.4, icon: '💿', label: '雨夜唱片行', verb: '翻一张黑胶唱片', kind: 'records' },
  { id: 'telescope', zone: 'street', x: 68.75, y: 18.95, r: 1.25, icon: '🔭', label: '河堤望远镜', verb: '看看河对岸的灯', kind: 'telescope' },
  { id: 'pier', zone: 'street', x: 69.8, y: 27.8, r: 1.35, icon: '⚓', label: '雨夜码头', verb: '看看今晚的船班', kind: 'pier' },
  { id: 'ferry', zone: 'street', x: 74.6, y: 28.55, r: 1.8, icon: '⛴', label: '末班渡轮', verb: '朝渡轮挥挥手', kind: 'ferry' },
  { id: 'lantern', zone: 'street', x: 69.15, y: 30.45, r: 1.35, icon: '🏮', label: '河灯小摊', verb: '放一盏河灯许愿', kind: 'lantern' },
  { id: 'bench-river-a', zone: 'street', x: 69.3, y: 8.38, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下听河水流过', kind: 'sit' },
  { id: 'bench-river-b', zone: 'street', x: 69.3, y: 15.78, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下看看对岸', kind: 'sit' },
  { id: 'bench-river-c', zone: 'street', x: 69.3, y: 34.58, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'bench-river-plaza-a', zone: 'street', x: 57.0, y: 23.38, r: 1.25, icon: '🪑', label: '河畔长椅', verb: '坐下听听雨', kind: 'sit' },
  { id: 'bench-river-plaza-b', zone: 'street', x: 61.4, y: 23.38, r: 1.25, icon: '🪑', label: '河畔长椅', verb: '坐下歇会儿', kind: 'sit' },
  { id: 'bench-river-park', zone: 'street', x: 61.8, y: 32.78, r: 1.25, icon: '🪑', label: '河畔长椅', verb: '坐下听河风', kind: 'sit' },
  { id: 'tree-river-1', zone: 'street', x: 67.65, y: 5.05, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-river-2', zone: 'street', x: 67.65, y: 12.85, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-river-3', zone: 'street', x: 67.65, y: 20.25, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-river-4', zone: 'street', x: 67.65, y: 35.05, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-river-park-1', zone: 'street', x: 54.7, y: 32.25, r: 1.3, icon: '🌳', label: '河畔老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-river-park-2', zone: 'street', x: 65.0, y: 32.75, r: 1.3, icon: '🌳', label: '河畔老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-river-park-3', zone: 'street', x: 60.1, y: 36.45, r: 1.3, icon: '🌳', label: '河畔老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-river-plaza-1', zone: 'street', x: 54.6, y: 22.75, r: 1.35, icon: '🌳', label: '河畔香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-river-plaza-2', zone: 'street', x: 64.9, y: 22.75, r: 1.35, icon: '🌳', label: '河畔香樟', verb: '摇一摇树枝', kind: 'tree' },
  // ---------------- 南延生活区：镇政府 / 图书馆 / 诊所 / 小学 / 公交总站 / 夜市 / 加油站 / 面包房 / 理发店 / 河畔住宅 ----------------
  { id: 'townhall', zone: 'street', x: 10.6, y: 47.35, r: 1.55, icon: '🏛', label: '雨夜镇公所', verb: '看看镇公所公告', kind: 'townhall' },
  { id: 'library', zone: 'street', x: 22.9, y: 47.55, r: 1.55, icon: '📚', label: '雨夜图书馆', verb: '进深夜阅览室借本书', kind: 'library' },
  { id: 'clinic', zone: 'street', x: 32.9, y: 47.45, r: 1.55, icon: '🏥', label: '雨夜诊所', verb: '找值班护士要片创可贴', kind: 'clinic' },
  { id: 'school', zone: 'street', x: 42.5, y: 47.35, r: 1.55, icon: '🏫', label: '雨夜小学', verb: '看看雨里的操场', kind: 'school' },
  { id: 'busstation', zone: 'street', x: 13.0, y: 52.6, r: 1.5, icon: '🚌', label: '雨夜公交总站', verb: '在售票机买张月票', kind: 'busstation' },
  { id: 'nightmarket', zone: 'street', x: 25.6, y: 54.15, r: 1.5, icon: '🌭', label: '夜市烤肠摊', verb: '来一根现烤烤肠', kind: 'nightmarket' },
  { id: 'gas', zone: 'street', x: 39.9, y: 54.95, r: 1.55, icon: '⛽', label: '雨夜加油站', verb: '看看今晚油价', kind: 'gas' },
  { id: 'bakery', zone: 'street', x: 55.05, y: 47.55, r: 1.2, icon: '🥐', label: '雨夜面包房', verb: '买一只刚出炉的面包', kind: 'bakery' },
  { id: 'barber', zone: 'street', x: 63.5, y: 47.35, r: 1.5, icon: '💈', label: '雨夜理发店', verb: '看看理发转灯', kind: 'barber' },
  // N24 夜班环线公交站（kind 沿用 bus，next/arrive 用于乘车传送到下一站）
  { id: 'bus-plaza-e', zone: 'street', x: 35.6, y: 25.25, r: 1.55, icon: '🚌', label: '雨夜广场（东）', verb: '等 N24 上车', kind: 'bus', next: 'bus-plaza-w', arrive: [35.6, 25.3] },
  { id: 'bus-plaza-w', zone: 'street', x: 26.4, y: 25.25, r: 1.55, icon: '🚌', label: '雨夜广场（西）', verb: '等 N24 上车', kind: 'bus', next: 'bus-park-w', arrive: [26.4, 25.3] },
  { id: 'bus-park-w', zone: 'street', x: 4.85, y: 33.8, r: 1.55, icon: '🚌', label: '公园西路', verb: '等 N24 上车', kind: 'bus', next: 'bus-terminal', arrive: [4.85, 33.8] },
  { id: 'bus-terminal', zone: 'street', x: 18.6, y: 51.6, r: 1.55, icon: '🚌', label: '雨夜公交总站', verb: '等 N24 上车', kind: 'bus', next: 'bus-market', arrive: [18.6, 51.7] },
  { id: 'bus-market', zone: 'street', x: 25.6, y: 51.6, r: 1.55, icon: '🚌', label: '南街夜市', verb: '等 N24 上车', kind: 'bus', next: 'bus-east', arrive: [25.6, 51.7] },
  { id: 'bus-east', zone: 'street', x: 51.25, y: 41.7, r: 1.55, icon: '🚌', label: '河畔南站', verb: '等 N24 上车', kind: 'bus', next: 'bus-plaza-e', arrive: [51.25, 41.7] },
  // N12 北岸环线（覆盖便利店 / 食堂 / 广场 / 影院 / 河堤 / 码头 / 公园）
  { id: 'n12-store', zone: 'street', x: 14.0, y: 12.45, r: 1.5, icon: '🚏', label: '便利店前', verb: '等 N12 上车', kind: 'bus', next: 'n12-diner', arrive: [14.0, 12.45] },
  { id: 'n12-diner', zone: 'street', x: 26.5, y: 12.2, r: 1.5, icon: '🚏', label: '食堂路口', verb: '等 N12 上车', kind: 'bus', next: 'n12-plaza', arrive: [26.5, 12.2] },
  { id: 'n12-plaza', zone: 'street', x: 39.5, y: 28.2, r: 1.5, icon: '🚏', label: '广场南口', verb: '等 N12 上车', kind: 'bus', next: 'n12-cinema', arrive: [39.5, 28.2] },
  { id: 'n12-cinema', zone: 'street', x: 56.5, y: 11.8, r: 1.5, icon: '🚏', label: '影院门前', verb: '等 N12 上车', kind: 'bus', next: 'n12-river', arrive: [56.5, 11.8] },
  { id: 'n12-river', zone: 'street', x: 68.6, y: 20.5, r: 1.5, icon: '🚏', label: '河堤步道', verb: '等 N12 上车', kind: 'bus', next: 'n12-pier', arrive: [68.6, 20.5] },
  { id: 'n12-pier', zone: 'street', x: 68.6, y: 27.5, r: 1.5, icon: '🚏', label: '雨夜码头', verb: '等 N12 上车', kind: 'bus', next: 'n12-park', arrive: [68.6, 27.5] },
  { id: 'n12-park', zone: 'street', x: 4.5, y: 28.5, r: 1.5, icon: '🚏', label: '公园西门', verb: '等 N12 上车', kind: 'bus', next: 'n12-store', arrive: [4.5, 28.5] },
  // N36 南岸环线（南站 / 汤屋 / 夜市 / 水族馆 / 钟楼 / 河堤）
  { id: 'n36-gate', zone: 'street', x: 64.5, y: 87.0, r: 1.5, icon: '🚏', label: '南岸牌坊', verb: '等 N36 上车', kind: 'bus', next: 'n36-bath', arrive: [64.5, 87.0] },
  { id: 'n36-bath', zone: 'street', x: 14.5, y: 87.0, r: 1.5, icon: '🚏', label: '汤屋路口', verb: '等 N36 上车', kind: 'bus', next: 'n36-green', arrive: [14.5, 87.0] },
  { id: 'n36-green', zone: 'street', x: 5.5, y: 96.7, r: 1.5, icon: '🚏', label: '南岸绿地', verb: '等 N36 上车', kind: 'bus', next: 'n36-karaoke', arrive: [5.5, 96.7] },
  { id: 'n36-karaoke', zone: 'street', x: 15.0, y: 105.0, r: 1.5, icon: '🚏', label: '茶屋路口', verb: '等 N36 上车', kind: 'bus', next: 'n36-market', arrive: [15.0, 105.0] },
  { id: 'n36-market', zone: 'street', x: 64.5, y: 96.5, r: 1.5, icon: '🚏', label: '雨夜食集', verb: '等 N36 上车', kind: 'bus', next: 'n36-river', arrive: [64.5, 96.5] },
  { id: 'n36-river', zone: 'street', x: 65.8, y: 113.5, r: 1.5, icon: '🚏', label: '南岸河堤', verb: '等 N36 上车', kind: 'bus', next: 'n36-aqua', arrive: [65.8, 113.5] },
  { id: 'n36-aqua', zone: 'street', x: 34.0, y: 118.5, r: 1.5, icon: '🚏', label: '水族馆南', verb: '等 N36 上车', kind: 'bus', next: 'n36-tower', arrive: [34.0, 118.5] },
  { id: 'n36-tower', zone: 'street', x: 44.0, y: 118.5, r: 1.5, icon: '🚏', label: '钟楼南口', verb: '等 N36 上车', kind: 'bus', next: 'n36-gate', arrive: [44.0, 118.5] },
  // Y02 老仓支线站台
  { id: 'train-east', zone: 'street', x: 56.0, y: 79.15, r: 1.75, icon: '🚆', label: '老仓乘降所', verb: '等 Y02 老仓支线上车', kind: 'train2', next: 'train-station-y2', arrive: [56.0, 79.15] },
  { id: 'train-station-y2', zone: 'street', x: 30.2, y: 79.15, r: 1.7, icon: '🚆', label: '南站 2 站台', verb: '等 Y02 老仓支线上车', kind: 'train2', next: 'train-east', arrive: [30.2, 79.15] },
  // 南街与河堤南段的长椅 / 树
  { id: 'bench-market', zone: 'street', x: 29.0, y: 57.58, r: 1.25, icon: '🪑', label: '夜市长椅', verb: '坐下吃口热乎的', kind: 'sit' },
  { id: 'bench-river-d', zone: 'street', x: 69.3, y: 44.58, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下听南边的河水', kind: 'sit' },
  { id: 'bench-river-e', zone: 'street', x: 69.3, y: 55.58, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'tree-south-1', zone: 'street', x: 8.5, y: 39.7, r: 1.3, icon: '🌳', label: '后巷老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-south-2', zone: 'street', x: 25.0, y: 39.65, r: 1.3, icon: '🌳', label: '后巷老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-south-3', zone: 'street', x: 43.7, y: 39.7, r: 1.3, icon: '🌳', label: '后巷老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-plaza-s1', zone: 'street', x: 24.1, y: 58.05, r: 1.3, icon: '🌳', label: '夜市香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-plaza-s2', zone: 'street', x: 33.3, y: 58.55, r: 1.3, icon: '🌳', label: '夜市香樟', verb: '摇一摇树枝', kind: 'tree' },
  // ---------------- 南延二期：雨夜南站 · 铁道与老仓区 ----------------
  { id: 'station', zone: 'street', x: 22.5, y: 71.75, r: 1.55, icon: '🎫', label: '南站自动打票机', verb: '打一张慢车票', kind: 'station' },
  { id: 'oldwarehouse', zone: 'street', x: 12.4, y: 72.0, r: 1.55, icon: '🧱', label: '雨夜老仓', verb: '看看老仓的木门', kind: 'oldwarehouse' },
  { id: 'inn', zone: 'street', x: 36.1, y: 72.0, r: 1.1, icon: '🏨', label: '雨夜旅社', verb: '按一下前台铃', kind: 'inn' },
  { id: 'oldmarket', zone: 'street', x: 48.6, y: 72.0, r: 1.55, icon: '💌', label: '老仓市集旧物摊', verb: '挑一张铁道明信片', kind: 'oldmarket' },
  { id: 'firestation', zone: 'street', x: 60.7, y: 72.0, r: 1.55, icon: '🚒', label: '镇南消防站', verb: '看看车库里的消防车', kind: 'firestation' },
  { id: 'train-station', zone: 'street', x: 27.3, y: 79.15, r: 1.75, icon: '🚆', label: '雨夜南站站台', verb: '等 Y01 夜班慢车上车', kind: 'train', next: 'train-west', arrive: [27.3, 78.95] },
  { id: 'train-west', zone: 'street', x: 5.8, y: 79.05, r: 1.65, icon: '🚆', label: '西道口乘降所', verb: '等 Y01 夜班慢车上车', kind: 'train', next: 'train-station', arrive: [5.8, 79.15] },
  { id: 'bench-pocket', zone: 'street', x: 14.4, y: 64.53, r: 1.25, icon: '🪑', label: '绿地长椅', verb: '坐下听会儿雨', kind: 'sit' },
  { id: 'bench-play', zone: 'street', x: 44.8, y: 64.53, r: 1.25, icon: '🪑', label: '游乐角长椅', verb: '坐下看雨里的秋千', kind: 'sit' },
  { id: 'bench-river-f', zone: 'street', x: 69.3, y: 65.58, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下听南边的河水', kind: 'sit' },
  { id: 'bench-river-g', zone: 'street', x: 69.3, y: 74.98, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'tree-river-5', zone: 'street', x: 67.65, y: 64.65, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-river-6', zone: 'street', x: 67.65, y: 73.05, r: 1.3, icon: '🌳', label: '河堤垂柳', verb: '拨开垂下来的柳条', kind: 'tree' },
  { id: 'tree-pocket-1', zone: 'street', x: 7.2, y: 61.0, r: 1.3, icon: '🌳', label: '绿地香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-pocket-2', zone: 'street', x: 16.6, y: 61.2, r: 1.3, icon: '🌳', label: '绿地香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-pocket-3', zone: 'street', x: 17.4, y: 64.8, r: 1.3, icon: '🌳', label: '绿地香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-play-1', zone: 'street', x: 45.2, y: 60.8, r: 1.3, icon: '🌳', label: '游乐角老树', verb: '摇一摇树枝', kind: 'tree' },
  // ---------------- 可进入的室内场景：室内互动点（世界坐标） ----------------
  { id: 'diner-bowl', zone: 'diner', x: 25.0, y: 7.4, r: 1.25, icon: '🍜', label: '吧台上的拉面', verb: '端一碗豚骨拉面', kind: 'dinerRoom' },
  { id: 'diner-tea', zone: 'diner', x: 26.4, y: 7.4, r: 1.2, icon: '🍵', label: '麦茶壶', verb: '倒一杯热麦茶', kind: 'coffee' },
  { id: 'diner-menu', zone: 'diner', x: 28.4, y: 4.6, r: 1.15, icon: '📖', label: '手写菜单', verb: '翻两页手写菜单', kind: 'read' },
  { id: 'diner-tv', zone: 'diner', x: 24.3, y: 7.9, r: 1.2, icon: '📺', label: '墙角小电视', verb: '把电视调大声点', kind: 'jukebox' },
  { id: 'diner-stool', zone: 'diner', x: 24.65, y: 7.45, r: 1.2, icon: '🪑', label: '吧台圆凳', verb: '在吧台坐下', kind: 'sit' },
  { id: 'netcafe-pc', zone: 'netcafe', x: 44.8, y: 15.75, r: 1.3, icon: '🎮', label: '3 号机位', verb: '开一台通宵机位', kind: 'netcafeRoom' },
  { id: 'netcafe-vend', zone: 'netcafe', x: 47.3, y: 14.0, r: 1.2, icon: '🥤', label: '网咖饮料柜', verb: '买一罐冰咖啡', kind: 'vend' },
  { id: 'netcafe-counter', zone: 'netcafe', x: 44.6, y: 18.0, r: 1.2, icon: '☕', label: '前台咖啡机', verb: '接一杯热咖啡', kind: 'coffee' },
  { id: 'netcafe-sofa', zone: 'netcafe', x: 47.8, y: 16.4, r: 1.25, icon: '🛋', label: '网咖沙发', verb: '窝进沙发里', kind: 'sit' },
  { id: 'netcafe-screen', zone: 'netcafe', x: 43.6, y: 17.2, r: 1.2, icon: '🖥', label: '通宵套餐海报', verb: '看看通宵套餐', kind: 'netcafehall' },
  { id: 'bakery-bread', zone: 'bakery', x: 55.2, y: 44.8, r: 1.25, icon: '🥖', label: '玻璃面包柜', verb: '挑一只刚出炉的面包', kind: 'bakery' },
  { id: 'bakery-croissant', zone: 'bakery', x: 56.3, y: 44.9, r: 1.2, icon: '🥐', label: '可颂托盘', verb: '拿一只黄油可颂', kind: 'bakeryRoom' },
  { id: 'bakery-coffee', zone: 'bakery', x: 57.9, y: 43.4, r: 1.2, icon: '☕', label: '角落咖啡壶', verb: '倒一杯热咖啡', kind: 'coffee' },
  { id: 'bakery-table', zone: 'bakery', x: 54.75, y: 44.7, r: 1.2, icon: '🪑', label: '靠窗小桌', verb: '在小桌边坐下', kind: 'sit' },
  { id: 'bakery-oven', zone: 'bakery', x: 58.6, y: 43.6, r: 1.2, icon: '🔥', label: '老式烤箱', verb: '看看烤箱里的余温', kind: 'bakeryhall' },
  { id: 'hall-ticket', zone: 'stationhall', x: 24.0, y: 75.65, r: 1.3, icon: '🎫', label: '售票窗口', verb: '买一张站台票', kind: 'stationRoom' },
  { id: 'hall-board', zone: 'stationhall', x: 30.0, y: 75.95, r: 1.3, icon: '🚉', label: '发车信息屏', verb: '看看今晚的慢车时刻', kind: 'stationhall' },
  { id: 'hall-bench', zone: 'stationhall', x: 24.1, y: 73.55, r: 1.3, icon: '🪑', label: '候车长椅', verb: '在候车椅上坐下', kind: 'sit' },
  { id: 'hall-kiosk', zone: 'stationhall', x: 30.7, y: 73.35, r: 1.2, icon: '🍱', label: '站台小卖亭', verb: '买一份车站便当', kind: 'bento' },
  { id: 'inn-key', zone: 'innlobby', x: 37.2, y: 75.35, r: 1.3, icon: '🔑', label: '钥匙牌架', verb: '取一把 302 的钥匙', kind: 'innRoom' },
  { id: 'inn-bell', zone: 'innlobby', x: 38.45, y: 75.3, r: 1.2, icon: '🔔', label: '前台铜铃', verb: '按一下前台铃', kind: 'innhall' },
  { id: 'inn-sofa', zone: 'innlobby', x: 40.1, y: 74.45, r: 1.25, icon: '🛋', label: '大堂沙发', verb: '在沙发上坐一会儿', kind: 'sit' },
  { id: 'inn-tea', zone: 'innlobby', x: 37.2, y: 74.35, r: 1.2, icon: '🍵', label: '大堂热茶', verb: '倒一杯热茶', kind: 'coffee' },
  // ---- 雨夜小游戏（3 处，玩完奖励小镇币） ----
  { id: 'mg-scan', zone: 'store', x: 14.35, y: 5.4, r: 1.15, icon: '🛒', label: '自助扫码机', verb: '挑战「闪电扫码」小游戏', kind: 'minigame', game: 'mg-scan' },
  { id: 'mg-diner', zone: 'diner', x: 29.6, y: 7.0, r: 1.25, icon: '🍜', label: '后厨出餐口', verb: '挑战「深夜出餐」小游戏', kind: 'minigame', game: 'mg-diner' },
  { id: 'mg-bakery', zone: 'bakery', x: 57.4, y: 46.2, r: 1.2, icon: '🥐', label: '拉花操作台', verb: '挑战「黄油拉花」小游戏', kind: 'minigame', game: 'mg-bakery' },
  // ---------------- 南岸新区：河堤夜市（两排摊位 / 长椅 / 望远镜 / 许愿树 / 绿地池塘） ----------------
  { id: 'nm-takoyaki', zone: 'street', x: 49.6, y: 92.95, r: 1.45, icon: '🐙', label: '章鱼小丸子摊', verb: '来一份章鱼小丸子', kind: 'takoyaki' },
  { id: 'nm-squid', zone: 'street', x: 53.4, y: 92.95, r: 1.45, icon: '🦑', label: '铁板鱿鱼摊', verb: '来一串铁板鱿鱼', kind: 'squid' },
  { id: 'nm-lengmian', zone: 'street', x: 57.2, y: 92.95, r: 1.45, icon: '🥡', label: '烤冷面摊', verb: '来一份烤冷面', kind: 'lengmian' },
  { id: 'nm-tofu', zone: 'street', x: 61.0, y: 92.95, r: 1.45, icon: '🧆', label: '炸豆腐摊', verb: '来一份炸豆腐', kind: 'tofu' },
  { id: 'nm-tongsui', zone: 'street', x: 64.5, y: 92.95, r: 1.45, icon: '🍧', label: '桂花糖水摊', verb: '喝一碗桂花糖水', kind: 'tongsui' },
  { id: 'nm-chaofen', zone: 'street', x: 49.6, y: 99.75, r: 1.45, icon: '🍝', label: '炒粉摊', verb: '来一份豉油皇炒粉', kind: 'chaofen' },
  { id: 'nm-juice', zone: 'street', x: 53.4, y: 99.75, r: 1.45, icon: '🍊', label: '鲜榨橙汁摊', verb: '来一杯鲜榨橙汁', kind: 'juice' },
  { id: 'nm-sweetpotato', zone: 'street', x: 57.2, y: 99.75, r: 1.45, icon: '🍠', label: '烤红薯摊', verb: '挑一个烤红薯', kind: 'sweetpotato' },
  { id: 'nm-oden', zone: 'street', x: 61.0, y: 99.75, r: 1.45, icon: '🍢', label: '关东煮摊', verb: '来一串关东煮', kind: 'oden' },
  { id: 'nm-corn', zone: 'street', x: 64.5, y: 99.75, r: 1.45, icon: '🌽', label: '烤玉米摊', verb: '来一根炭烤玉米', kind: 'corn' },
  { id: 'nm-busker', zone: 'street', x: 54.6, y: 107.55, r: 1.55, icon: '🎸', label: '河堤街头艺人', verb: '听一首雨夜民谣', kind: 'busker' },
  { id: 'nm-wish', zone: 'street', x: 56.0, y: 117.75, r: 1.6, icon: '🌳', label: '夜市许愿树', verb: '在许愿树下许个愿', kind: 'wish' },
  { id: 'nm-lantern', zone: 'street', x: 68.8, y: 119.8, r: 1.45, icon: '🏮', label: '夜市河灯摊', verb: '放一盏河灯许愿', kind: 'lantern' },
  { id: 'nm-telescope', zone: 'street', x: 67.5, y: 105.0, r: 1.3, icon: '🔭', label: '河堤望远镜', verb: '看看河对岸的灯火', kind: 'telescope' },
  { id: 'nm-pond', zone: 'street', x: 11.2, y: 113.0, r: 1.55, icon: '🦆', label: '南岸小池塘', verb: '在池塘边发会儿呆', kind: 'pond' },
  { id: 'bench-nm-a', zone: 'street', x: 67.6, y: 96.92, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下听听南边的河水', kind: 'sit' },
  { id: 'bench-nm-b', zone: 'street', x: 67.6, y: 112.92, r: 1.25, icon: '🪑', label: '河堤长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'bench-nm-plaza-a', zone: 'street', x: 49.3, y: 104.12, r: 1.25, icon: '🪑', label: '夜市长椅', verb: '坐下吃口热乎的', kind: 'sit' },
  { id: 'bench-nm-plaza-b', zone: 'street', x: 62.7, y: 104.12, r: 1.25, icon: '🪑', label: '夜市长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'bench-nm-wish-a', zone: 'street', x: 50.2, y: 112.92, r: 1.25, icon: '🪑', label: '许愿树下的长椅', verb: '坐着看满树灯火', kind: 'sit' },
  { id: 'bench-nm-wish-b', zone: 'street', x: 61.8, y: 112.92, r: 1.25, icon: '🪑', label: '许愿树下的长椅', verb: '坐着看满树灯火', kind: 'sit' },
  { id: 'bench-nm-p1', zone: 'street', x: 22.6, y: 93.12, r: 1.25, icon: '🪑', label: '绿地长椅', verb: '坐下听会儿雨', kind: 'sit' },
  { id: 'bench-nm-p2', zone: 'street', x: 6.6, y: 99.32, r: 1.25, icon: '🪑', label: '绿地长椅', verb: '坐下听会儿雨', kind: 'sit' },
  { id: 'bench-nm-p3', zone: 'street', x: 27.4, y: 99.32, r: 1.25, icon: '🪑', label: '绿地长椅', verb: '坐下听会儿雨', kind: 'sit' },
  { id: 'bench-nm-p4', zone: 'street', x: 23.0, y: 112.52, r: 1.25, icon: '🪑', label: '池塘边长椅', verb: '坐着看池塘涟漪', kind: 'sit' },
  { id: 'tree-nm-p1', zone: 'street', x: 5.4, y: 90.2, r: 1.3, icon: '🌳', label: '南岸老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-nm-p3', zone: 'street', x: 14.6, y: 90.4, r: 1.3, icon: '🌳', label: '南岸老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-nm-p4', zone: 'street', x: 28.6, y: 88.0, r: 1.3, icon: '🌳', label: '南岸老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-nm-p6', zone: 'street', x: 24.0, y: 110.6, r: 1.3, icon: '🌳', label: '南岸老树', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-nm-plaza-1', zone: 'street', x: 58.2, y: 108.8, r: 1.3, icon: '🌳', label: '夜市香樟', verb: '摇一摇树枝', kind: 'tree' },
  { id: 'tree-nm-plaza-2', zone: 'street', x: 63.8, y: 108.8, r: 1.3, icon: '🌳', label: '夜市香樟', verb: '摇一摇树枝', kind: 'tree' },
  // ---------------- 南岸新区室内：雨夜卡拉OK / 南岸天台 / 地铁雨夜镇站 ----------------
  { id: 'mg-karaoke', zone: 'karaoke', x: 38.8, y: 92.6, r: 1.3, icon: '🎤', label: '霓虹点唱台', verb: '挑战「雨夜点唱」小游戏', kind: 'minigame', game: 'mg-karaoke' },
  { id: 'karaoke-sofa', zone: 'karaoke', x: 43.5, y: 90.15, r: 1.2, icon: '🪑', label: '卡座沙发', verb: '窝进沙发听歌', kind: 'sit' },
  { id: 'karaoke-bar', zone: 'karaoke', x: 42.3, y: 94.6, r: 1.3, icon: '🥤', label: '水吧', verb: '在吧台点一杯特调', kind: 'karaokeRoom' },
  { id: 'rooftop-tank', zone: 'rooftop', x: 37.7, y: 102.85, r: 1.4, icon: '🛢', label: '屋顶水塔', verb: '拍拍水塔听回声', kind: 'rooftopTank' },
  { id: 'rooftop-bench-a', zone: 'rooftop', x: 42.0, y: 101.94, r: 1.25, icon: '🪑', label: '天台长椅', verb: '坐下吹吹夜风', kind: 'sit' },
  { id: 'rooftop-bench-b', zone: 'rooftop', x: 38.0, y: 104.34, r: 1.25, icon: '🪑', label: '天台长椅', verb: '看会儿楼下的夜市', kind: 'sit' },
  { id: 'rooftop-photo', zone: 'rooftop', x: 43.8, y: 101.55, r: 1.25, icon: '🌃', label: '天台花箱', verb: '在花箱边拍一张夜景', kind: 'rooftopRoom' },
  { id: 'rooftop-view', zone: 'rooftop', x: 43.85, y: 105.15, r: 1.35, icon: '🔭', label: '天台望远镜', verb: '看看夜市和河堤的灯火', kind: 'rooftopView' },
  { id: 'metro-ticket', zone: 'metro', x: 40.95, y: 31.72, r: 1.25, icon: '🎫', label: '自动售票机', verb: '买一张地铁纪念票', kind: 'metroRoom' },
  { id: 'metro-gate', zone: 'metro', x: 43.5, y: 33.15, r: 1.35, icon: '🚇', label: '进站闸机', verb: '刷票过闸机', kind: 'metroGate' },
  { id: 'metro-board', zone: 'metro', x: 43.7, y: 35.0, r: 1.35, icon: '🗺', label: '地铁线路图', verb: '看看雨夜镇的地铁线路', kind: 'metroBoard' },
  { id: 'metro-bench-a', zone: 'metro', x: 41.4, y: 35.0, r: 1.2, icon: '🪑', label: '站厅长椅', verb: '坐下等一班地铁', kind: 'sit' },
  { id: 'metro-bench-b', zone: 'metro', x: 45.8, y: 35.0, r: 1.2, icon: '🪑', label: '站厅长椅', verb: '坐下等一班地铁', kind: 'sit' },
  { id: 'metro-kiosk', zone: 'metro', x: 41.35, y: 32.45, r: 1.2, icon: '🥤', label: '站内售货机', verb: '买一罐热饮', kind: 'vend' },
  // ---------------- 南岸绿地室内：雨夜汤屋 ----------------
  { id: 'bath-sign', zone: 'street', x: 9.4, y: 99.15, r: 1.35, icon: '♨️', label: '雨夜汤屋暖帘', verb: '掀帘进屋泡个澡', kind: 'bathhouse' },
  { id: 'bath-desk', zone: 'bathhouse', x: 6.9, y: 103.4, r: 1.3, icon: '🧖', label: '汤屋前台', verb: '领一条浴巾', kind: 'bathDesk' },
  { id: 'bath-pool', zone: 'bathhouse', x: 10.9, y: 104.7, r: 1.5, icon: '♨️', label: '露天汤池', verb: '泡一泡，拾一枚温泉蛋', kind: 'bathPool' },
  { id: 'mg-bath', zone: 'bathhouse', x: 8.9, y: 103.9, r: 1.35, icon: '🥄', label: '舀水木台', verb: '挑战「汤屋舀水」小游戏', kind: 'minigame', game: 'mg-bath' },
  { id: 'bath-bench-a', zone: 'bathhouse', x: 7.3, y: 104.6, r: 1.25, icon: '🪑', label: '汤屋休息长椅', verb: '坐下歇一会儿', kind: 'sit' },
  { id: 'bath-bench-b', zone: 'bathhouse', x: 10.9, y: 104.6, r: 1.25, icon: '🪑', label: '汤屋休息长椅', verb: '坐着吹吹晚风', kind: 'sit' },
  { id: 'bath-drinks', zone: 'bathhouse', x: 12.0, y: 104.9, r: 1.2, icon: '🍶', label: '汤屋小卖柜', verb: '买一瓶温热米酒', kind: 'bathShop' },
  // ---------------- 扩建五景：门牌（街面） ----------------
  { id: 'library-sign', zone: 'street', x: 19, y: 20.55, r: 1.35, icon: '📚', label: '雨夜图书馆门牌', verb: '推门进去借本书', kind: 'librarySign' },
  { id: 'flower-sign', zone: 'street', x: 28, y: 59.55, r: 1.35, icon: '🌷', label: '雨夜花房门牌', verb: '推门进去看看花', kind: 'flowerSign' },
  { id: 'warehouse-sign', zone: 'street', x: 53, y: 64.45, r: 1.35, icon: '🔎', label: '旧仓库铁门', verb: '推开铁门探一探', kind: 'warehouseSign' },
  { id: 'tower-sign', zone: 'street', x: 44, y: 109.55, r: 1.35, icon: '🕰️', label: '钟楼入口', verb: '登上钟楼看夜景', kind: 'towerSign' },
  { id: 'aqua-sign', zone: 'street', x: 34.5, y: 107.55, r: 1.35, icon: '🐠', label: '水族馆门牌', verb: '买票进去看海', kind: 'aquaSign' },
  // ---------------- 扩建五景：室内 ----------------
  { id: 'lib-desk', zone: 'library', x: 19.8, y: 21.6, r: 1.25, icon: '📖', label: '借阅台', verb: '借一本雨夜小说', kind: 'libDesk' },
  { id: 'lib-card', zone: 'library', x: 20.5, y: 22.3, r: 1.25, icon: '🪪', label: '办证窗口', verb: '办一张借阅证', kind: 'libCard' },
  { id: 'lib-shelf', zone: 'library', x: 20.5, y: 23.0, r: 1.25, icon: '📚', label: '诗集书架', verb: '抽一本诗集翻翻', kind: 'libShelf' },
  { id: 'lib-bench-a', zone: 'library', x: 19.6, y: 24.4, r: 1.2, icon: '🪑', label: '阅览长椅', verb: '坐下读一会儿', kind: 'sit' },
  { id: 'lib-bench-b', zone: 'library', x: 22.1, y: 24.4, r: 1.2, icon: '🪑', label: '阅览长椅', verb: '坐下翻两页', kind: 'sit' },
  { id: 'flower-counter', zone: 'flower', x: 28.5, y: 62.0, r: 1.25, icon: '💐', label: '花店柜台', verb: '包一束雨夜花束', kind: 'flowerShop' },
  { id: 'flower-plant', zone: 'flower', x: 27.4, y: 62.0, r: 1.25, icon: '🌱', label: '花苗架', verb: '领一包花种', kind: 'flowerShop' },
  { id: 'flower-bench', zone: 'flower', x: 27.0, y: 64.25, r: 1.2, icon: '🪑', label: '花房长椅', verb: '坐下闻闻花香', kind: 'sit' },
  { id: 'flower-table', zone: 'flower', x: 28.5, y: 63.4, r: 1.25, icon: '🌸', label: '包花台', verb: '扎一朵康乃馨', kind: 'flowerShop' },
  { id: 'wh-crate', zone: 'warehouse', x: 51.0, y: 60.7, r: 1.25, icon: '📦', label: '旧木箱', verb: '翻出一张线索卡', kind: 'warehouseCrate' },
  { id: 'wh-desk', zone: 'warehouse', x: 50.3, y: 60.7, r: 1.25, icon: '🗝️', label: '旧写字台', verb: '找到一把旧钥匙', kind: 'warehouseDesk' },
  { id: 'wh-board', zone: 'warehouse', x: 54.6, y: 60.0, r: 1.25, icon: '🗺️', label: '线索板', verb: '拼起泛黄的线索', kind: 'warehouseCrate' },
  { id: 'wh-screen', zone: 'warehouse', x: 54.6, y: 61.4, r: 1.25, icon: '⚙️', label: '旧唱片机', verb: '拆下一枚零件', kind: 'warehouseDesk' },
  { id: 'tower-desk', zone: 'tower', x: 45.2, y: 110.6, r: 1.25, icon: '🎟️', label: '钟楼售票台', verb: '买一张观景票', kind: 'towerDesk' },
  { id: 'tower-scope', zone: 'tower', x: 45.2, y: 111.3, r: 1.25, icon: '🔭', label: '观景望远镜', verb: '俯瞰整座雨夜镇', kind: 'towerView' },
  { id: 'mg-bell', zone: 'tower', x: 43.1, y: 112.0, r: 1.35, icon: '🕰️', label: '报时铜钟', verb: '挑战「钟楼报时」小游戏', kind: 'minigame', game: 'mg-bell' },
  { id: 'tower-bench-a', zone: 'tower', x: 42.3, y: 114.2, r: 1.2, icon: '🪑', label: '观景长椅', verb: '坐看雨夜灯火', kind: 'sit' },
  { id: 'tower-bench-b', zone: 'tower', x: 45.3, y: 114.2, r: 1.2, icon: '🪑', label: '观景长椅', verb: '坐下歇歇脚', kind: 'sit' },
  { id: 'aqua-counter', zone: 'aquarium', x: 32.7, y: 109.3, r: 1.25, icon: '🎫', label: '水族馆售票台', verb: '买一张门票', kind: 'aquaTicket' },
  { id: 'aqua-tank', zone: 'aquarium', x: 35.5, y: 110.7, r: 1.3, icon: '🐚', label: '深海观赏缸', verb: '捡一枚海螺', kind: 'aquaTank' },
  { id: 'mg-fish', zone: 'aquarium', x: 32.7, y: 111.4, r: 1.35, icon: '🐠', label: '喂食台', verb: '挑战「水族馆喂鱼」小游戏', kind: 'minigame', game: 'mg-fish' },
  { id: 'aqua-bench', zone: 'aquarium', x: 32.3, y: 112.1, r: 1.2, icon: '🪑', label: '观鱼长椅', verb: '坐着看看鱼', kind: 'sit' },
  { id: 'aqua-shop', zone: 'aquarium', x: 37.6, y: 110.7, r: 1.25, icon: '🪼', label: '海洋纪念品柜', verb: '挑一盏水母夜灯', kind: 'aquaShop' },
  // ---------------- 交通新三景：门牌（街面） ----------------
  { id: 'arcade-sign', zone: 'street', x: 5.5, y: 20.05, r: 1.35, icon: '🕹', label: '电玩城门口', verb: '推门进去投两枚币', kind: 'arcadeSign' },
  { id: 'teahouse-sign', zone: 'street', x: 18, y: 106.05, r: 1.35, icon: '🍵', label: '南岸茶屋门口', verb: '进去喝杯热茶', kind: 'teahouseSign' },
  { id: 'garage-sign', zone: 'street', x: 38, y: 47.55, r: 1.35, icon: '🔧', label: '修车铺卷帘门', verb: '找师傅补个胎', kind: 'garageSign' },
  // ---------------- 交通新三景：室内 ----------------
  { id: 'arcade-counter', zone: 'arcade', x: 6.2, y: 21.1, r: 1.25, icon: '🪙', label: '兑币台', verb: '换一把游戏币', kind: 'arcadeCabinet' },
  { id: 'arcade-machine', zone: 'arcade', x: 6.8, y: 22.9, r: 1.25, icon: '🕹', label: '街机', verb: '打一局深夜街机', kind: 'arcadeCabinet' },
  { id: 'arcade-claw', zone: 'arcade', x: 8.0, y: 23.5, r: 1.25, icon: '🧸', label: '抓娃娃机', verb: '抓一只雨夜玩偶', kind: 'arcadeClaw' },
  { id: 'mg-arcade', zone: 'arcade', x: 4.4, y: 23.5, r: 1.3, icon: '🎯', label: '射击游戏机', verb: '挑战「街机高手」小游戏', kind: 'minigame', game: 'mg-arcade' },
  { id: 'arcade-bench', zone: 'arcade', x: 5.0, y: 25.7, r: 1.2, icon: '🪑', label: '电玩城长椅', verb: '坐着看别人通关', kind: 'sit' },
  { id: 'teahouse-counter', zone: 'teahouse', x: 17.4, y: 107.7, r: 1.25, icon: '🍵', label: '茶屋柜台', verb: '点一壶雨夜热茶', kind: 'teaCounter' },
  { id: 'teahouse-shelf', zone: 'teahouse', x: 19.8, y: 107.7, r: 1.2, icon: '🍃', label: '茶叶架', verb: '挑一包雨夜茶', kind: 'teaShelf' },
  { id: 'mg-teahouse', zone: 'teahouse', x: 20.4, y: 108.9, r: 1.3, icon: '🫖', label: '泡茶台', verb: '挑战「雨夜点茶」小游戏', kind: 'minigame', game: 'mg-teahouse' },
  { id: 'teahouse-bench-a', zone: 'teahouse', x: 16.2, y: 109.5, r: 1.2, icon: '🪑', label: '茶屋长椅', verb: '坐下慢慢喝茶', kind: 'sit' },
  { id: 'teahouse-bench-b', zone: 'teahouse', x: 18.6, y: 109.5, r: 1.2, icon: '🪑', label: '茶屋长椅', verb: '坐着听雨', kind: 'sit' },
  { id: 'garage-counter', zone: 'garage', x: 38.0, y: 48.6, r: 1.25, icon: '🔧', label: '修车铺柜台', verb: '借一把小扳手', kind: 'garageTool' },
  { id: 'garage-lift', zone: 'garage', x: 40.4, y: 50.4, r: 1.25, icon: '🛞', label: '修车台', verb: '检查备用轮胎', kind: 'garageLift' },
  { id: 'garage-bench', zone: 'garage', x: 36.8, y: 51.6, r: 1.2, icon: '🪑', label: '修车铺长凳', verb: '坐下来歇口气', kind: 'sit' },
  // ---------------- 钓鱼与宠物 ----------------
  { id: 'fish-pier', zone: 'street', x: 68.4, y: 18, r: 1.3, icon: '🎣', label: '河堤钓位', verb: '甩竿钓一会儿鱼', kind: 'fishing' },
  { id: 'fish-river', zone: 'street', x: 68.4, y: 26, r: 1.3, icon: '🎣', label: '码头钓位', verb: '在码头边垂钓', kind: 'fishing' },
  { id: 'mg-angle', zone: 'street', x: 66, y: 22, r: 1.3, icon: '🎣', label: '雨夜垂钓台', verb: '挑战「雨夜垂钓」小游戏', kind: 'minigame', game: 'mg-angle' },
]);

// ---------------------------------------------------------------------------
// 天气循环：暴雨 → 中雨 → 小雨 → 雨歇（毛毛雨），按服务器时钟确定性变化（所有人看到同一场雨）
// ---------------------------------------------------------------------------
export const WEATHER_CYCLE = 120000;
const WEATHER_PHASES = Object.freeze([
  Object.freeze({ id: 'storm', label: '暴雨', icon: '⛈', from: 0, to: 44000, intensity: 1.0 }),
  Object.freeze({ id: 'rain', label: '中雨', icon: '🌧', from: 44000, to: 76000, intensity: 0.62 }),
  Object.freeze({ id: 'drizzle', label: '小雨', icon: '🌦', from: 76000, to: 101000, intensity: 0.3 }),
  Object.freeze({ id: 'lull', label: '雨歇', icon: '☁', from: 101000, to: 120000, intensity: 0.14 }),
]);
export function weatherAt(nowMs = Date.now()) {
  const t = ((nowMs % WEATHER_CYCLE) + WEATHER_CYCLE) % WEATHER_CYCLE;
  let i = 0;
  while (i < WEATHER_PHASES.length - 1 && t >= WEATHER_PHASES[i].to) i++;
  const cur = WEATHER_PHASES[i];
  const next = WEATHER_PHASES[(i + 1) % WEATHER_PHASES.length];
  const nextAt = nowMs - t + (i === WEATHER_PHASES.length - 1 ? WEATHER_CYCLE : cur.to);
  return {
    id: cur.id, label: cur.label, icon: cur.icon, intensity: cur.intensity,
    nextAt, nextLabel: next.label, leftMs: Math.max(0, nextAt - nowMs),
  };
}

/** 闪电：暴雨 / 中雨时每个 5.2 秒时间格按下标做确定性伪随机（约 45% 打一道） */
export function lightningAt(nowMs = Date.now()) {
  const w = weatherAt(nowMs);
  if (w.intensity < 0.55) return { flash: 0, hit: false, slot: -1 };
  const slotMs = 5200;
  const k = Math.floor(nowMs / slotMs);
  const off = nowMs - k * slotMs;
  const h = Math.abs(Math.sin(k * 127.1 + 311.7) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(k * 269.5 + 183.3) * 24634.6345) % 1;
  if (h > 0.55 || off > 700) return { flash: 0, hit: false, slot: k };
  const age = off / 1000;
  const flicker = 0.72 + 0.28 * Math.sin(age * 58 + h2 * 6);
  const flash = Math.max(0, Math.min(1, (1 - age / 0.7) * (0.62 + h2 * 0.38) * flicker));
  return { flash, hit: off < 260, slot: k, x: 0.2 + h2 * 0.6 };
}

// ---------------------------------------------------------------------------
// 小镇周期事件：夜市开摊 / 雨夜烟花 / 街区跳闸（3 分钟一轮，所有人同步）
// ---------------------------------------------------------------------------
/** 事件可参与配置：每个事件的全服目标次数与参与奖励 */
export const EVENT_TASKS = Object.freeze({
  market: Object.freeze({ icon: '🏮', title: '帮忙摆摊', goal: 8, reward: 4, verb: '帮忙支起夜市摊' }),
  fireworks: Object.freeze({ icon: '🎆', title: '点亮烟花', goal: 6, reward: 5, verb: '点燃河堤烟花' }),
  blackout: Object.freeze({ icon: '🔌', title: '抢修电路', goal: 6, reward: 6, verb: '合上街区电闸' }),
});
export const EVENT_COOLDOWN = 4000;
export const TOWN_EVENT_CYCLE = 150000;
const TOWN_EVENTS = Object.freeze([
  Object.freeze({ kind: 'market', label: '夜市开摊', icon: '🏮', sub: '夜市小摊与烤肠摊多送 2 枚小镇币', from: 0, to: 22000 }),
  Object.freeze({ kind: 'fireworks', label: '雨夜烟花', icon: '🎆', sub: '河堤上空正在放烟花，抬头看看', from: 46000, to: 68000 }),
  Object.freeze({ kind: 'blackout', label: '街区跳闸', icon: '🔌', sub: '灯串闪了几下——马上就来电', from: 100000, to: 111000 }),
]);
export function townEventAt(nowMs = Date.now()) {
  const t = ((nowMs % TOWN_EVENT_CYCLE) + TOWN_EVENT_CYCLE) % TOWN_EVENT_CYCLE;
  const cur = TOWN_EVENTS.find((e) => t >= e.from && t < e.to) || null;
  const nextE = TOWN_EVENTS.find((e) => e.from > t) || TOWN_EVENTS[0];
  const nextAt = nowMs - t + (nextE.from > t ? nextE.from : TOWN_EVENT_CYCLE + nextE.from);
  return {
    kind: cur ? cur.kind : null,
    label: cur ? cur.label : '', icon: cur ? cur.icon : '', sub: cur ? cur.sub : '',
    leftMs: cur ? cur.to - t : 0,
    nextKind: nextE.kind, nextLabel: nextE.label, nextInMs: Math.max(0, nextAt - nowMs),
  };
}

// ---------------------------------------------------------------------------
// 雨夜集章册 / 小镇币 / 小游戏配置
// ---------------------------------------------------------------------------
export const STAMP_SPOTS = Object.freeze([
  Object.freeze({ id: 'store', label: '雨夜便利店', icon: '🏪' }),
  Object.freeze({ id: 'diner', label: '深夜食堂', icon: '🍜' }),
  Object.freeze({ id: 'netcafe', label: '夜猫网咖', icon: '🎮' }),
  Object.freeze({ id: 'bakery', label: '雨夜面包房', icon: '🥐' }),
  Object.freeze({ id: 'stationhall', label: '南站候车大厅', icon: '🚉' }),
  Object.freeze({ id: 'innlobby', label: '雨夜旅社大堂', icon: '🏨' }),
  Object.freeze({ id: 'karaoke', label: '雨夜卡拉OK', icon: '🎤' }),
  Object.freeze({ id: 'rooftop', label: '南岸天台', icon: '🌃' }),
  Object.freeze({ id: 'metro', label: '地铁雨夜镇站', icon: '🚇' }),
  Object.freeze({ id: 'bathhouse', label: '雨夜汤屋', icon: '♨️' }),
  Object.freeze({ id: 'library', label: '雨夜图书馆', icon: '📚' }),
  Object.freeze({ id: 'flower', label: '雨夜花房', icon: '🌷' }),
  Object.freeze({ id: 'warehouse', label: '旧仓库密室', icon: '🔎' }),
  Object.freeze({ id: 'tower', label: '雨夜钟楼', icon: '🕰️' }),
  Object.freeze({ id: 'aquarium', label: '南岸水族馆', icon: '🐠' }),
  Object.freeze({ id: 'arcade', label: '雨夜电玩城', icon: '🕹' }),
  Object.freeze({ id: 'teahouse', label: '南岸茶屋', icon: '🍵' }),
  Object.freeze({ id: 'garage', label: '街角修车铺', icon: '🔧' }),
]);

export const COIN_REWARDS = Object.freeze({
  stamp: 5, allStamps: 30, minigamePerHit: 4, light: 2, marketBonus: 2,
});
/**
 * 今夜委托：每天（北京时间 00:00）刷新的小目标，服务端记录进度并发小镇币。
 * 只做「今夜」的轻量循环，不追求复杂成就系统：人人今晚都能从头开始。
 */
export const QUESTS = Object.freeze([
  Object.freeze({ id: 'q-taste', icon: '🧺', title: '夜市尝鲜', sub: '在摊位 / 商店互动，领取 3 件小东西', goal: 3, reward: 8 }),
  Object.freeze({ id: 'q-stamp', icon: '📍', title: '盖章学徒', sub: '走进小屋互动，盖 2 枚章', goal: 2, reward: 10 }),
  Object.freeze({ id: 'q-play', icon: '🎮', title: '霓虹快手', sub: '完成任意小游戏 1 次（至少命中 2）', goal: 1, reward: 12 }),
  Object.freeze({ id: 'q-ride', icon: '🚌', title: '夜行车票', sub: '坐一次夜班公交或 Y01 慢车', goal: 1, reward: 10 }),
  Object.freeze({ id: 'q-note', icon: '📋', title: '留一句话', sub: '在小镇公告栏写 1 张便签', goal: 1, reward: 6 }),
]);
export const QUEST_IDS = Object.freeze(QUESTS.map((q) => q.id));

/** 公告栏便签与口袋送礼的限制 */
export const BOARD_TEXT_MAX = 40;
export const BOARD_MAX_ENTRIES = 24;
export const GIFT_RANGE = 7;

/** 北京时间（UTC+8）的日期键，用于「今夜委托」跨天刷新 */
export function questDateKey(ts = Date.now()) {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export const ALL_STAMP_TITLE = '雨夜常客';

/** 小镇币兑换商店：让委托/集章/小游戏产出的币有去处，形成经济闭环 */
export const SHOP_ITEMS = Object.freeze({
  skin_umbrella_md: Object.freeze({ id: 'skin_umbrella_md', icon: '☂️', name: '朱红伞面', sub: '换一把暖色雨伞', cost: 20, kind: 'skin' }),
  skin_umbrella_blue: Object.freeze({ id: 'skin_umbrella_blue', icon: '🌂', name: '深海蓝伞', sub: '像水族馆的夜光', cost: 30, kind: 'skin' }),
  honor_nightrider: Object.freeze({ id: 'honor_nightrider', icon: '🚌', name: '称号·夜行客', sub: '挂上专属称号', cost: 40, kind: 'title', title: '夜行客' }),
  honor_bookworm: Object.freeze({ id: 'honor_bookworm', icon: '📚', name: '称号·书虫', sub: '爱读书的人', cost: 40, kind: 'title', title: '书虫' }),
  honor_fishfriend: Object.freeze({ id: 'honor_fishfriend', icon: '🐠', name: '称号·海友', sub: '水族馆之友', cost: 45, kind: 'title', title: '海友' }),
  honor_commuter: Object.freeze({ id: 'honor_commuter', icon: '🚌', name: '称号·通宵通勤', sub: '坐遍全镇三条夜班线', cost: 50, kind: 'title', title: '通宵通勤' }),
  gift_bouquet: Object.freeze({ id: 'gift_bouquet', icon: '💐', name: '花束礼盒', sub: '拆开是一束雨夜花', cost: 12, kind: 'item', item: 'flower_bouquet' }),
  gift_jelly: Object.freeze({ id: 'gift_jelly', icon: '🪼', name: '水母灯礼盒', sub: '送给朋友的小夜灯', cost: 14, kind: 'item', item: 'aqua_jelly' }),
  gift_sake: Object.freeze({ id: 'gift_sake', icon: '🍶', name: '温酒礼盒', sub: '汤屋同款米酒', cost: 10, kind: 'item', item: 'bath_sake' }),
  pet_cat_item: Object.freeze({ id: 'pet_cat_item', icon: '🐈‍⬛', name: '黑猫伙伴', sub: '一只跟着你的雨夜黑猫', cost: 35, kind: 'pet', pet: 'cat' }),
  pet_dog_item: Object.freeze({ id: 'pet_dog_item', icon: '🐕', name: '柴犬伙伴', sub: '一只跟着你的柴犬', cost: 40, kind: 'pet', pet: 'dog' }),
});

/** 称号库：集齐章 / 兑换 / 成就都会挂称号 */
export const HONOR_TITLES = Object.freeze({
  'honor_nightrider': '夜行客',
  'honor_bookworm': '书虫',
  'honor_fishfriend': '海友',
  'honor_commuter': '通宵通勤',
  'all_stamps': ALL_STAMP_TITLE,
});

/** 成就：全部基于已有行为自动判定，不新增玩法 */
export const ACHIEVEMENTS = Object.freeze({
  'first_step': Object.freeze({ icon: '👣', title: '初来乍到', sub: '走进雨夜镇' }),
  'stamp5': Object.freeze({ icon: '📍', title: '盖章学徒', sub: '集齐 5 枚章' }),
  'all_stamps': Object.freeze({ icon: '🏅', title: '雨夜常客', sub: '集齐全部章' }),
  'games_all': Object.freeze({ icon: '🎮', title: '游乐达人', sub: '玩遍所有小游戏' }),
  'zones_all': Object.freeze({ icon: '🗺️', title: '走遍小镇', sub: '踏遍所有区域' }),
  'friend': Object.freeze({ icon: '💬', title: '知己', sub: '和镇民成为知心好友' }),
  'rich': Object.freeze({ icon: '🪙', title: '小富一方', sub: '累计持有 100 小镇币' }),
  'collector': Object.freeze({ icon: '🎒', title: '收藏家', sub: '口袋集齐 10 种物品' }),
  'commuter': Object.freeze({ icon: '🚌', title: '通宵通勤', sub: '坐遍 N24 / N12 / N36 三条夜班线' }),
  'railfan': Object.freeze({ icon: '🚆', title: '铁道迷', sub: '搭过 Y01 与 Y02 两班慢车' }),
});

/** 每日签到奖励：按连续天数递增（最后一项封顶） */
export const DAILY_REWARDS = Object.freeze([6, 8, 10, 12, 15, 18, 20]);

/** 拍照可登记的明信片场景 */
export const PHOTO_SPOTS = Object.freeze(['street', 'store', 'diner', 'karaoke', 'rooftop', 'bathhouse', 'tower', 'aquarium', 'arcade', 'teahouse', 'garage']);

export const MINIGAMES = Object.freeze({
  'mg-scan': Object.freeze({ id: 'mg-scan', icon: '🛒', title: '闪电扫码', sub: '光标扫到绿色区域时停下，连扫 3 件商品', rounds: 3, span: 1500, speed: 1.0, zoneW: 0.2, action: '扫码' }),
  'mg-diner': Object.freeze({ id: 'mg-diner', icon: '🍜', title: '深夜出餐', sub: '火候正好时捞面，连出 3 碗', rounds: 3, span: 1450, speed: 1.1, zoneW: 0.17, action: '捞面' }),
  'mg-bakery': Object.freeze({ id: 'mg-bakery', icon: '🥐', title: '黄油拉花', sub: '奶泡落到金圈里时拉花，连做 3 杯', rounds: 3, span: 1400, speed: 1.16, zoneW: 0.15, action: '拉花' }),
  'mg-karaoke': Object.freeze({ id: 'mg-karaoke', icon: '🎤', title: '雨夜点唱', sub: '光标扫到高音区时按下，连唱 3 句', rounds: 3, span: 1400, speed: 1.18, zoneW: 0.17, action: '开唱' }),
  'mg-bath': Object.freeze({ id: 'mg-bath', icon: '♨️', title: '汤屋舀水', sub: '光标扫到刚好温热时舀水，连舀 3 瓢', rounds: 3, span: 1500, speed: 0.94, zoneW: 0.19, action: '舀水' }),
  'mg-bell': Object.freeze({ id: 'mg-bell', icon: '🕰️', title: '钟楼报时', sub: '钟摆扫到正中央时敲钟，连敲 3 下', rounds: 3, span: 1350, speed: 1.22, zoneW: 0.16, action: '敲钟' }),
  'mg-fish': Object.freeze({ id: 'mg-fish', icon: '🐠', title: '水族馆喂鱼', sub: '鱼群游到光圈里时撒食，连喂 3 次', rounds: 3, span: 1420, speed: 1.05, zoneW: 0.18, action: '撒食' }),
  'mg-angle': Object.freeze({ id: 'mg-angle', icon: '🎣', title: '雨夜垂钓', sub: '浮标沉下去的瞬间提竿，连钓 3 条', rounds: 3, span: 1380, speed: 0.98, zoneW: 0.17, action: '提竿' }),
  'mg-arcade': Object.freeze({ id: 'mg-arcade', icon: '🎯', title: '街机高手', sub: '准星扫到红心时开火，连中 3 发', rounds: 3, span: 1300, speed: 1.25, zoneW: 0.16, action: '开火' }),
  'mg-teahouse': Object.freeze({ id: 'mg-teahouse', icon: '🫖', title: '雨夜点茶', sub: '水注落到茶心时停手，连点 3 杯', rounds: 3, span: 1420, speed: 1.1, zoneW: 0.17, action: '点茶' }),
});

// 店员闲聊台词
export const CLERK_LINES = Object.freeze([
  '欢迎光临，外面雨大，慢慢逛。',
  '关东煮刚煮好，萝卜最入味。',
  '热咖啡机今天很给力，续杯半价哦。',
  '你听，雨声像不像电台里的白噪音？',
  '墙角有伞架，出门记得带伞。',
  '拾光啊？那是雨夜里攒下来的小运气。',
  '凌晨两点半还有一班夜班车，别错过。',
]);

// 杂志 / 伞架 / 酒馆的闲聊文案
export const FLAVOR_LINES = Object.freeze({
  read: [
    '杂志上写着：今年冬天，雨会下得很温柔。',
    '《雨夜周刊》封面：便利店的灯，是城市的句号。',
    '你翻到星座页：今晚适合早点回家，或者多逛一会儿。',
  ],
  umbrella: ['你在门口蹭了蹭鞋底，把伞收得整整齐齐。', '伞架上的雨伞滴着水，像一小排安静的音符。'],
  knock: ['门锁着，里面只亮着一盏暖黄的灯。', '你敲了敲门，里面的唱片正好换了一面。'],
  diner: [
    '🍜 窗口递出一碗热腾腾的豚骨拉面，汤面浮着葱花和两片叉烧。',
    '食堂大叔说：这么晚还没吃饭啊，先喝口热汤再走。',
    '玻璃上蒙着白雾，里面有人用筷子敲着碗边哼歌。',
  ],
  intercom: [
    '🏢 对讲机响了两声，一个困困的声音说：门禁坏了，自己晃一晃再上来吧。',
    '🏢 门禁屏幕滚动着一行字：雨夜公寓，今晚 302 的灯还亮着。',
  ],
  netcafe: [
    '🎮 网咖里键盘声噼里啪啦，老板说还有 3 号机空着。',
    '🎮 玻璃门上贴着通宵套餐海报，里面的屏幕光蓝蓝地映出来。',
  ],
  flower: [
    '💐 花店门口摆满沾着雨珠的小雏菊，店主递来一枝夜来香：拿好，别淋着。',
    '💐 花桶里插着绣球、洋桔梗和一小束满天星，香气混着雨味。',
  ],
  wish: [
    '⛲ 硬币落进水里，荡开一圈小小的光，像是雨夜替你记下了一个愿望。',
    '⛲ 你闭上眼睛许了个愿，喷泉的水珠轻轻溅到手背上。',
    '🌳 你把红丝带系上许愿树，灯笼在雨里轻轻晃了一下。',
    '🌳 树下的灯笼亮着暖光，你合掌许了个愿，雨声像在轻轻答应。',
  ],
  pond: [
    '🦆 池塘边有只躲雨的小鸭子，漂在水面上睡得正香。',
    '🦆 雨点落进池塘，一圈一圈地画着不规则的圆。',
  ],
  subway: [
    '🚇 末班地铁 00:40，站台提示音在雨声里有点失真。',
    '🚇 地铁口的指示灯一闪一闪，往下的台阶飘上来一阵暖风。',
  ],
  postbox: [
    '📮 你把明信片投进邮筒：今晚雨很大，但灯很暖。',
    '📮 绿色邮筒的投信口有点生锈，里面静静躺着几张没写完的明信片。',
  ],
  cat: [
    '🐱 小猫蹭了蹭你的裤脚，发出呼噜呼噜的声音，尾巴尖是湿的。',
    '🐱 小猫抬头看你一眼，慢悠悠地喵了一声，像是在说：今晚也辛苦了。',
  ],
  notice: [
    '📋 公告栏写着：雨夜小镇迎新，广场喷泉每晚亮灯，公园长椅请勿过夜。',
    '📋 一张手写小纸条：捡到暖光的人，记得把运气分一点给别人。',
    '📋 公告：近期夜里有雨，地铁末班 00:40，食堂通宵营业，网咖通宵开黑。',
  ],
  // ---------------- 河堤码头区 ----------------
  cinema: [
    '🎬 售票窗口递出一张票根：午夜场《雨夜慢车》，03 号厅，靠窗的位置。',
    '🎬 影院大厅飘着焦糖爆米花的甜味，银幕上的雨比外面还大一点。',
    '🎬 检票员撕了半张票：片子有点长，散场时雨应该刚好停。',
  ],
  laundry: [
    '🧺 烘干机嗡嗡转着，玻璃门上蒙了一层暖烘烘的白雾。',
    '🧺 洗衣房里飘着柑橘味柔顺剂的味道，你差点想把外套直接穿走。',
    '🧺 你把硬币投进烘干机，滚筒慢慢转起来，像一小段循环的雨声。',
  ],
  records: [
    '💿 唱片行老板从柜子里抽出一张黑胶：这张适合下雨天听，B 面第三首。',
    '💿 试听机的唱针落下去，沙沙的底噪里飘出一段很旧很慢的爵士。',
    '💿 墙上贴着「雨夜唱片榜」，第一名是一张封面只有一盏路灯的专辑。',
  ],
  ferry: [
    '⛴ 渡轮上的船员朝你摆了摆手：末班船还有一会儿，慢慢来。',
    '⛴ 船舱里亮着暖黄的灯，甲板上的锚被雨洗得发亮。',
    '⛴ 渡轮的汽笛低低地响了一声，河面荡开一圈圈暖色的灯影。',
  ],
  pier: [
    '⚓ 码头牌子上写着：雨夜渡轮 · 每 20 分钟一班 · 末班 00:40 · 对岸是雾灯镇。',
    '⚓ 木板栈桥被雨泡得发亮，蹲下来能听见河水一下一下拍着桥桩。',
    '⚓ 船班表被雨气洇开了一角，只看得清一句：今夜有雨，照常开船。',
  ],
  lantern: [
    '🏮 摊主递给你一盏纸折的莲花河灯，火柴一划，暖光就亮了。',
    '🏮 你蹲在堤边把河灯轻轻推进水里，它晃了两下，顺着雨漂向河口。',
    '🏮 小摊上挂满红的粉的河灯，每一盏里面都写着别人没说完的愿望。',
  ],
  telescope: [
    '🔭 镜头里，河对岸的雾灯镇只剩下几粒昏黄的灯，像没写完的省略号。',
    '🔭 你凑近望远镜，看见一艘晚归的小船正慢慢把河面划开。',
    '🔭 镜片上落了一滴雨，对岸的灯火一下子晕成了好几圈。',
  ],
  // ---------------- 南延生活区 ----------------
  townhall: [
    '🏛 镇公所门口的公告栏写着：今夜有雨，N24 夜班环线照常运行，末班 02:30。',
    '🏛 大厅里还亮着一盏值班灯，玻璃门上映着雨，像一张没写完的地图。',
    '🏛 镇公所的挂钟比你的表慢了两分钟，滴答声和雨声刚好合拍。',
  ],
  school: [
    '🏫 小学校门锁着，操场上的秋千在雨里轻轻地晃，像刚有人玩过。',
    '🏫 教学楼还亮着一间教室的灯，黑板上写着：今晚的作文题——《雨夜的小镇》。',
    '🏫 传达室的大爷摆摆手：这么晚啦，明天早点来，操场借你跑两圈。',
  ],
  gas: [
    '⛽ 油价牌亮着：92# 7.85 · 95# 8.32 · 0# 7.56，雨点打在数字上噼啪响。',
    '⛽ 加油站顶棚下的灯把雨丝照成一道道金线，值班员说今晚洗车半价。',
    '⛽ 加油机轻轻嘀了一声，像是提醒你：夜还很深，油还够。',
  ],
  barber: [
    '💈 理发店的红白蓝转灯一圈圈转着，玻璃上写着：洗剪吹 25 元，夜里不打烊。',
    '💈 店里收音机放着老歌，理发椅上空无一人，只有一条白毛巾搭在扶手上。',
    '💈 你朝转灯挥了挥手，它转了半圈，像在雨里跟你点头。',
  ],
  // ---------------- 南站铁道老仓区 ----------------
  oldwarehouse: [
    '🧱 老仓的砖墙上还留着褪色的标语：一九五八 · 雨夜粮仓。',
    '🧱 铁皮门半掩着，里面堆着旧木箱、旧钟表和一台不响的收音机。',
    '🧱 卸货月台边的铁钩在风里轻轻碰了一下，发出很旧的一声响。',
  ],
  inn: [
    '🏨 旅社前台的铜铃叮了一声，登记簿上今晚只剩 302 还空着。',
    '🏨 招牌的霓虹映在湿漉漉的台阶上：过夜 88，钟点 30，热水 24 小时。',
    '🏨 门厅里飘出热茶味，墙上挂钟指着零点，钥匙牌排得整整齐齐。',
  ],
  firestation: [
    '🚒 消防站卷帘门半开着，红色消防车的水带还晾在架子上没干。',
    '🚒 值班室亮着灯，黑板上写着：今夜有雨，注意路滑，119 随时待命。',
    '🚒 车顶的警灯映着雨珠，你说了一声辛苦了，里面有人应了一句：应该的。',
  ],
  // ---------------- 可进入的小场景 ----------------
  netcafehall: [
    '🖥 墙上贴着通宵套餐：22:00 到次日 08:00，含一杯自助咖啡。',
    '🖥 屏幕蓝光映在玻璃上，键盘声和雨声刚好错开半拍。',
  ],
  bakeryhall: [
    '🔥 烤箱还有余温，铁盘上留着一圈可颂掉下来的酥皮。',
    '🔥 后厨写着：今日最后出炉 23:40，明天见。',
  ],
  stationhall: [
    '🚉 发车屏滚着一行字：Y01 夜班慢车 · 1 站台 · 约 12 分钟后到站。',
    '🚉 候车厅的挂钟比站台钟慢了半分钟，广播里只有很轻的电流声。',
    '🚉 长椅扶手上刻着一行小字：今夜有雨，照常开船，照常开车。',
  ],
  innhall: [
    '🔔 铜铃叮了一声，值班阿姨从里屋探出头：302 还空着，热水 24 小时。',
    '🔔 登记簿上今晚只有三个名字，最后一个写着「听雨的猫」。',
  ],
  // ---------------- 南岸新区：河堤夜市 / 卡拉OK / 天台 / 地铁站 ----------------
  busker: [
    '🎸 河堤边的街头艺人拨了两下吉他，唱起一首关于雨和末班车的歌。',
    '🎸 音箱里飘出慢悠悠的民谣，雨点刚好落在节拍上。',
    '🎸 你往琴盒里投了一枚硬币，他朝你点点头，换了一首更暖的歌。',
  ],
  rooftopTank: [
    '🛢 水塔被雨敲得咚咚响，回声在空荡荡的屋顶上转了一圈。',
    '🛢 你拍了拍水塔，铁皮嗡嗡地响，像在跟雨声合奏。',
  ],
  rooftopView: [
    '🔭 从屋顶望远镜望下去，河堤夜市的灯串像一条发光的河，一直流到南岸。',
    '🔭 镜头里，夜市的摊位冒着白气，撑伞的人慢慢走过斑马线。',
    '🔭 你调了调焦距，看见河对岸的雾灯镇也在下雨。',
  ],
  metroGate: [
    '🚇 你把纪念票在闸机上轻轻一贴，滴的一声，绿灯亮了。',
    '🚇 闸机轻轻合上又打开，像在说：慢点走，末班车还等你。',
    '🚇 站厅里广播响起：开往雾灯镇的 1 号线，末班车 00:40。',
  ],
  metroBoard: [
    '🗺 线路图上亮着 6 个小站：雨夜镇 → 老码头 → 唱片行 → 雾灯镇……',
    '🗺 换乘提示写着：1 号线末班 00:40，雨天请留意站台广播。',
    '🗺 图上雨夜镇站被红笔圈了一下，旁边写着：从这里开始。',
  ],
  // ---------------- 南岸绿地：雨夜汤屋 ----------------
  bathhouse: [
    '♨️ 暖帘被风掀起一角，白茫茫的蒸汽裹着米酒香扑面而来。',
    '♨️ 门牌上写着：雨夜汤屋 · 泡走一身雨，进来先领条毛巾。',
    '♨️ 檐下红灯笼在雨里轻轻晃，柜台后的老伯朝你抬了抬下巴。',
  ],
  // ---------------- 扩建五景门牌 ----------------
  librarySign: [
    '📚 玻璃门上贴着：通宵阅览，安静，借书免费。',
    '📚 图书馆的灯亮到天明，像雨夜里一座不灭的灯塔。',
  ],
  flowerSign: [
    '🌷 门口的招牌被雨水洗得发亮：雨夜花房 · 带一束花回家。',
    '🌷 玻璃房里暖黄的光透过雨幕，各色的花挤在一起。',
  ],
  warehouseSign: [
    '🔎 生锈的铁门半掩着，里面传来旧木头和灰尘的味道。',
    '🔎 门上钉着一块牌子：南站旧仓 · 闲人免进——但门没锁。',
  ],
  towerSign: [
    '🕰️ 钟楼的旋转楼梯通向夜空，钟摆声在雨里沉稳地响着。',
    '🕰️ 入口立牌写着：登顶俯瞰，全镇灯火尽收眼底。',
  ],
  aquaSign: [
    '🐠 门牌是一只会发光的小丑鱼：南岸水族馆 · 雨夜也能看海。',
    '🐠 玻璃门后是幽蓝的深海光影，水母在墙上游来游去。',
  ],
  // ---------------- 交通新三景 ----------------
  arcadeSign: [
    '🕹 霓虹招牌一闪一闪：雨夜电玩城 · 通宵投币，输赢都别太认真。',
    '🕹 门缝里飘出街机的电子音，混着雨声像另一座城市。',
  ],
  teahouseSign: [
    '🍵 暖帘上写着「南岸茶屋」，帘子后面飘出热茶的香气。',
    '🍵 木牌上刻着：雨大就进来坐坐，茶是热的。',
  ],
  garageSign: [
    '🔧 卷帘门半开着，里面一盏吊灯照着扳手和备用轮胎。',
    '🔧 门口的牌子写着：补胎、换链子、顺手聊两句。',
  ],
});

/** 无名氏生成：雨夜路人_xxx */
export function randomGuestName() {
  const words = ['撑伞的', '听雨的', '晚归的', '躲雨的', '散步的', '路过的', '等雨的', '失眠的'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}猫${Math.floor(Math.random() * 90 + 10)}`;
}

// ---------------------------------------------------------------------------
// 会走动的镇民（NPC）
// 纯客户端按服务器时钟确定性插值，和公交时刻表同理：所有人看到同一批人在同一处走动。
// 服务端不参与、零带宽。路径是一串世界坐标 waypoint，NPC 沿它往返巡逻。
// ---------------------------------------------------------------------------
export const NPCS = Object.freeze([
  Object.freeze({ id: 'npc-commuter', name: '赶路的阿远', color: 'teal', zone: 'street',
    path: [[11, 15.6], [16.5, 15.6], [16.5, 19.6], [11, 19.6]], period: 26, phase: 0,
    lines: ['这么晚还在街上？末班车快没了。', '便利店还亮着，去那儿躲躲雨吧。'] }),
  Object.freeze({ id: 'npc-student', name: '夜读的小满', color: 'coral', zone: 'street',
    path: [[26, 16.5], [31, 16.5], [31, 21.5], [26, 21.5]], period: 31, phase: 8,
    lines: ['广场的灯最适合看书了。', '你也在等雨停吗？我等了快一小时啦。'] }),
  Object.freeze({ id: 'npc-jogger', name: '夜跑的大哥', color: 'sky', zone: 'street',
    path: [[14, 31.5], [20, 31.5], [20, 35.5], [14, 35.5]], period: 19, phase: 5,
    lines: ['呼——跑步比撑伞暖和！', '公园这段路今晚人少，跑起来痛快。'] }),
  Object.freeze({ id: 'npc-couple', name: '看河的小虹', color: 'violet', zone: 'street',
    path: [[68.4, 10.5], [68.4, 16.5], [68.4, 22.5]], period: 38, phase: 14,
    lines: ['河对岸的灯亮起来咯，你看。', '雨落在河面上，一圈一圈的。'] }),
  Object.freeze({ id: 'npc-foodie', name: '觅食的老周', color: 'mustard', zone: 'street',
    path: [[50, 95.8], [56, 95.8], [62, 95.8], [56, 95.8]], period: 28, phase: 11,
    lines: ['夜市的烤肠香飘三条街。', '吃饱了，这雨也不算什么了。'] }),
  Object.freeze({ id: 'npc-bather', name: '泡汤的铃姐', color: 'cream', zone: 'street',
    path: [[9.4, 99.1], [13.5, 99.1], [13.5, 96.5], [9.4, 96.5]], period: 24, phase: 3,
    lines: ['汤屋的温泉蛋一定要尝尝。', '泡完澡，一身雨都冲干净啦。'] }),
]);

/** 按服务器时钟（毫秒）计算某个 NPC 此刻的位置与朝向（确定性，供客户端插值） */
export function npcPose(npc, nowMs) {
  const path = npc.path;
  const segCount = path.length - 1;
  const t = ((nowMs / 1000 + npc.phase) % npc.period) / npc.period; // 0..1
  // 往返：0..0.5 正向走完 path，0.5..1 反向走回
  const fwd = t < 0.5;
  const u = fwd ? t * 2 : (t - 0.5) * 2;
  const scaled = u * segCount;
  const i = Math.min(segCount - 1, Math.floor(scaled));
  const local = scaled - i;
  const a = path[i], b = path[i + 1];
  const x = a[0] + (b[0] - a[0]) * local;
  const y = a[1] + (b[1] - a[1]) * local;
  const dx = (b[0] - a[0]) * (fwd ? 1 : -1);
  const dy = (b[1] - a[1]) * (fwd ? 1 : -1);
  // dir 索引：0 上 1 右 2 下 3 左（与 FACING 对应，y 增大为下）
  let dir = 2;
  if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 1 : 3;
  else dir = dy > 0 ? 2 : 0;
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, dir, moving: true };
}

/** 玩家互动动作：击掌 / 共舞 / 跟随（靠近目标才能触发） */
export const PLAYER_ACTS = Object.freeze({
  highfive: Object.freeze({ id: 'highfive', icon: '🙌', name: '击掌', sub: '和身边的人击个掌', fx: 'highfive' }),
  dance: Object.freeze({ id: 'dance', icon: '💃', name: '共舞', sub: '邀请附近的人跳支舞', fx: 'dance' }),
  follow: Object.freeze({ id: 'follow', icon: '👥', name: '跟随', sub: '跟着身边的人走', fx: 'follow' }),
});
export const ACT_IDS = Object.freeze(Object.keys(PLAYER_ACTS));
export const ACT_RANGE = 4;

/** NPC 对话与好感度：走近按 F 深聊，送礼提升好感，分阶段解锁专属台词 */
export const NPC_GIFT_RANGE = 4.5;
export const NPC_AFF_STAGES = Object.freeze([
  Object.freeze({ min: 0, name: '点头之交' }),
  Object.freeze({ min: 5, name: '面熟' }),
  Object.freeze({ min: 12, name: '老朋友' }),
  Object.freeze({ min: 22, name: '知心好友' }),
]);
export function npcStage(aff) {
  let s = NPC_AFF_STAGES[0];
  for (const stage of NPC_AFF_STAGES) if (aff >= stage.min) s = stage;
  return s;
}
export const NPC_CHAT = Object.freeze({
  'npc-commuter': Object.freeze({
    likes: ['buspass', 'cocoa', 'can_coffee'],
    lines: ['末班车？你也在赶夜路啊。', '我每天这个点下班，雨夜反而清醒。', 'N24 那趟车我坐了三年，从没误过。'],
    close: ['你来了，今天累不累？', '认识你之后，这段夜路好像没那么长了。'],
  }),
  'npc-student': Object.freeze({
    likes: ['book', 'lib_book', 'lib_poem', 'cocoa'],
    lines: ['我在背单词，声音太大了吗？', '图书馆 tonight 也开到天亮，真好。', '你说雨声算不算白噪音？我觉得挺催眠的。'],
    close: ['我考完试就请你喝热可可！', '你上次推荐那本诗集，我读完了，喜欢。'],
  }),
  'npc-jogger': Object.freeze({
    likes: ['mineral', 'energy', 'cola'],
    lines: ['呼——你也来锻炼？', '下雨也挡不住我，跑起来就热了。', '这条沿河路我跑了半年，今晚最舒服。'],
    close: ['认识你之后我有了跑步搭子！', '下次一起跑啊，我带你看个好地方。'],
  }),
  'npc-couple': Object.freeze({
    likes: ['flower_bouquet', 'flower_carnation', 'lantern'],
    lines: ['你看河对岸那排灯，像不像星星掉下来。', '这种雨夜，最适合和喜欢的人散步。', '我在等一个人，他总说下雨天来接我。'],
    close: ['他今天终于来了，谢谢你陪我等。', '这朵花送你，如雨夜一样温柔。'],
  }),
  'npc-foodie': Object.freeze({
    likes: ['takoyaki', 'sausage', 'corn', 'bento'],
    lines: ['你也闻到烤肠香了吧？', '夜市这排摊子，我一家家吃过来。', '老板跟我熟了，每次都多给一串。'],
    close: ['这家我请客，算是谢你陪我吃。', '找到新摊子一定第一个叫你！'],
  }),
  'npc-bather': Object.freeze({
    likes: ['bath_egg', 'bath_sake', 'bath_towel'],
    lines: ['泡汤吧，泡完一身都轻松。', '这家的温泉蛋，我一次能吃俩。', '雨夜配热汤，人生足矣。'],
    close: ['我帮你占好位置了，快来！', '下次泡完一起喝米酒呀。'],
  }),
});
export function npcChatLines(npcId, aff) {
  const c = NPC_CHAT[npcId];
  if (!c) return [];
  return aff >= 12 ? [...c.lines, ...c.close] : c.lines.slice();
}

/** 生成某一时刻全部 NPC 的伪玩家对象（客户端直接并入渲染 state.players） */
export function npcActors(nowMs) {
  return NPCS.map((npc) => {
    const pose = npcPose(npc, nowMs);
    return {
      id: npc.id, name: npc.name, color: npc.color,
      x: pose.x, y: pose.y, dir: pose.dir,
      zone: npc.zone, moving: pose.moving, umbrella: true,
      sit: false, ride: null, isSelf: false, npc: true,
      phase: (npc.phase % 1) + npc.id.length * 0.13,
      bubble: null,
      _lines: npc.lines,
    };
  });
}
