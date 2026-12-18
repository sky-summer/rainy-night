// 雨夜便利店 · 三渲二（cel-shading）材质工具 + 后期管线
// 风格参考：4 阶 toon 渐变 + 法线/深度屏幕描边 + 泛光（Bloom）+ 冷调调色
// 仅依赖 three 核心，后期全部手写（不引入 addons）。

import * as THREE from '/vendor/three.module.js';

export const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// toon 材质工具：缓存 + 贴图管理
// ---------------------------------------------------------------------------

export function createKit(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texCache = new WeakMap();

  // 4 阶卡通渐变（暗 / 中暗 / 中亮 / 亮）
  const gradient = (() => {
    const data = new Uint8Array([0, 30, 150, 255]);
    const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    t.minFilter = THREE.NearestFilter;
    t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  })();

  const matCache = new Map();

  function tex(canvas) {
    let t = texCache.get(canvas);
    if (t) return t;
    t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    texCache.set(canvas, t);
    return t;
  }

  // 受光卡通材质（纯色）
  function toon(color, opts) {
    const key = `T${color}${opts ? JSON.stringify(opts) : ''}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: gradient }, opts || {}));
      m.userData.shared = true;
      matCache.set(key, m);
    }
    return m;
  }

  // 受光卡通材质（带贴图）
  function toonMap(canvas, opts) {
    const map = canvas.isTexture ? canvas : tex(canvas);
    const key = `TM${map.uuid}${opts ? JSON.stringify(opts) : ''}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial(Object.assign({ map, gradientMap: gradient }, opts || {}));
      m.userData.shared = true;
      matCache.set(key, m);
    }
    return m;
  }

  // 自发光纯色（mul > 1 时进入 HDR，会触发 Bloom）
  function glow(color, mul = 1, opts) {
    const key = `G${color}_${mul}${opts ? JSON.stringify(opts) : ''}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial(Object.assign({
        color: new THREE.Color(color).multiplyScalar(mul),
      }, opts || {}));
      m.userData.shared = true;
      matCache.set(key, m);
    }
    return m;
  }

  // 自发光贴图（招牌 / 橱窗 / 屏幕）
  function glowMap(canvas, mul = 1, opts) {
    const map = canvas.isTexture ? canvas : tex(canvas);
    const key = `GM${map.uuid}_${mul}${opts ? JSON.stringify(opts) : ''}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial(Object.assign({
        map, color: new THREE.Color(mul, mul, mul),
      }, opts || {}));
      m.userData.shared = true;
      matCache.set(key, m);
    }
    return m;
  }

  // 透明基本材质（玻璃 / 光晕 / 贴花）
  function basic(color, opts) {
    const key = `B${color}${opts ? JSON.stringify(opts) : ''}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}));
      m.userData.shared = true;
      matCache.set(key, m);
    }
    return m;
  }

  let _bg = null;
  function bgTexture() {
    if (_bg) return _bg;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(256, 215, 0, 256, 256, 369);
    rad.addColorStop(0, '#1c2654');
    rad.addColorStop(0.55, '#0e1430');
    rad.addColorStop(1, '#04060d');
    g.fillStyle = rad;
    g.fillRect(0, 0, 512, 512);
    _bg = tex(c);
    return _bg;
  }

  return { gradient, tex, toon, toonMap, glow, glowMap, basic, bgTexture, maxAniso };
}

// ---------------------------------------------------------------------------
// 后期管线：场景 → 法线/深度 → 描边+调色 → 两级泛光 → 曝光/色调映射
// ---------------------------------------------------------------------------

const QUAD_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const OUTLINE_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform sampler2D tNormal;
#ifdef GL_FRAGMENT_PRECISION_HIGH
  uniform highp sampler2D tDepth;
#else
  uniform sampler2D tDepth;
#endif
uniform vec2 uRes;
uniform float uThick, cameraNear, cameraFar, uStrength;
uniform vec3 uLine;
varying vec2 vUv;

// 1 / view depth: affine across planes in screen space, so its Laplacian only fires at real steps
float invZ(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return (cameraFar + cameraNear - z * (cameraFar - cameraNear)) / (2.0 * cameraNear * cameraFar);
}
vec3 nrm(vec2 uv) { return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }

void main() {
  vec2 px = uThick / uRes;
  vec2 dx = vec2(px.x, 0.0), dy = vec2(0.0, px.y);
  float i0 = invZ(vUv);
  float lap = (abs(invZ(vUv - dx) + invZ(vUv + dx) - 2.0 * i0)
             + abs(invZ(vUv - dy) + invZ(vUv + dy) - 2.0 * i0)) / max(i0, 1e-5);
  float dEdge = smoothstep(0.02, 0.07, lap);

  vec3 n0 = nrm(vUv);
  float nE = 4.0 - dot(n0, nrm(vUv - dx)) - dot(n0, nrm(vUv + dx))
                 - dot(n0, nrm(vUv - dy)) - dot(n0, nrm(vUv + dy));
  float nEdge = smoothstep(0.35, 0.8, nE);
  float e = max(dEdge, nEdge);

  vec4 c = texture2D(tDiffuse, vUv);
  if (any(notEqual(c.rgb, c.rgb)) || any(greaterThan(abs(c.rgb), vec3(1e5)))) c = vec4(0.0, 0.0, 0.0, 1.0);
  c.rgb = clamp(c.rgb, 0.0, 24.0);

  vec3 ink = mix(uLine, c.rgb * 0.3, 0.35);
  vec3 col = mix(c.rgb, ink, clamp(e * uStrength, 0.0, 1.0));

  // 调色：提高一点饱和度，暗部往靛蓝抬一点
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.16), 0.0);
  col += vec3(0.006, 0.008, 0.022) * (1.0 - smoothstep(0.0, 0.2, lum));
  gl_FragColor = vec4(col, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(0.5, -0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(-0.5, 0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c = clamp(c * 0.25, 0.0, 24.0);
  float br = max(c.r, max(c.g, c.b));
  float w = max(br - uThreshold, 0.0) / max(br, 1e-4);
  gl_FragColor = vec4(c * w, 1.0);
}`;

const COPY_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(0.5, -0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(-0.5, 0.5)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

const BLUR_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
  c += (texture2D(tDiffuse, vUv + uDir).rgb + texture2D(tDiffuse, vUv - uDir).rgb) * 0.316216;
  c += (texture2D(tDiffuse, vUv + uDir * 2.5).rgb + texture2D(tDiffuse, vUv - uDir * 2.5).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform sampler2D tBloom0;
uniform sampler2D tBloom1;
uniform float uExposure;
uniform float uBloom;
uniform float uGrain;
varying vec2 vUv;
vec3 shoulder(vec3 c) {
  const float k = 0.72;
  return min(c, vec3(k)) + (1.0 - k) * (1.0 - exp(-max(c - k, 0.0) / (1.0 - k)));
}
vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
void main() {
  vec3 base = texture2D(tDiffuse, vUv).rgb;
  vec3 bloom = texture2D(tBloom0, vUv).rgb * 0.62 + texture2D(tBloom1, vUv).rgb * 0.55;
  vec3 c = max(base + bloom * uBloom, 0.0) * uExposure;
  c = shoulder(c);
  // 轻微暗角
  vec2 q = vUv - 0.5;
  float vig = 1.0 - dot(q, q) * 0.55;
  c *= clamp(vig, 0.0, 1.0);
  gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
}`;

export class ToonPost {
  constructor(renderer, options = {}) {
    this.renderer = renderer;
    this.samples = options.samples == null ? 4 : options.samples;
    this.threshold = options.threshold == null ? 1.05 : options.threshold;
    this.exposure = options.exposure == null ? 1.0 : options.exposure;
    this.bloomStrength = options.bloom == null ? 0.72 : options.bloom;

    this.w = 4; this.h = 4;
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    this.clearNormal = new THREE.Color(0.5, 0.5, 1.0);

    const rtOpts = {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    };
    this.rtMain = new THREE.WebGLRenderTarget(4, 4, Object.assign({}, rtOpts, { depthBuffer: true, samples: this.samples }));
    this.rtNormal = new THREE.WebGLRenderTarget(4, 4, Object.assign({}, rtOpts, { depthBuffer: true }));
    this.rtNormal.depthTexture = new THREE.DepthTexture(4, 4);
    this.rtOutline = new THREE.WebGLRenderTarget(4, 4, rtOpts);
    this.rtHalfA = new THREE.WebGLRenderTarget(4, 4, rtOpts);
    this.rtHalfB = new THREE.WebGLRenderTarget(4, 4, rtOpts);
    this.rtHalfC = new THREE.WebGLRenderTarget(4, 4, rtOpts);
    this.rtQuarterA = new THREE.WebGLRenderTarget(4, 4, rtOpts);
    this.rtQuarterB = new THREE.WebGLRenderTarget(4, 4, rtOpts);

    const mkMat = (frag, uniforms) => new THREE.ShaderMaterial({
      uniforms, vertexShader: QUAD_VERT, fragmentShader: frag, depthTest: false, depthWrite: false,
    });

    this.outlineMat = mkMat(OUTLINE_FRAG, {
      tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null },
      uRes: { value: new THREE.Vector2(4, 4) }, uThick: { value: 1 },
      cameraNear: { value: 0.5 }, cameraFar: { value: 200 },
      uLine: { value: new THREE.Color(0x0a0c18) }, uStrength: { value: 0.95 },
    });
    this.brightMat = mkMat(BRIGHT_FRAG, {
      tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: this.threshold },
    });
    this.copyMat = mkMat(COPY_FRAG, { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.blurMat = mkMat(BLUR_FRAG, { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.finalMat = mkMat(FINAL_FRAG, {
      tDiffuse: { value: null }, tBloom0: { value: null }, tBloom1: { value: null },
      uExposure: { value: this.exposure }, uBloom: { value: this.bloomStrength }, uGrain: { value: 0 },
    });
  }

  resize(cssW, cssH, pixelRatio) {
    const w = Math.max(4, Math.round(cssW * pixelRatio));
    const h = Math.max(4, Math.round(cssH * pixelRatio));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.halfW = Math.max(2, Math.round(w / 2)); this.halfH = Math.max(2, Math.round(h / 2));
    this.quarterW = Math.max(2, Math.round(w / 4)); this.quarterH = Math.max(2, Math.round(h / 4));
    this.rtMain.setSize(w, h);
    this.rtNormal.setSize(w, h);
    this.rtOutline.setSize(w, h);
    this.rtHalfA.setSize(this.halfW, this.halfH);
    this.rtHalfB.setSize(this.halfW, this.halfH);
    this.rtHalfC.setSize(this.halfW, this.halfH);
    this.rtQuarterA.setSize(this.quarterW, this.quarterH);
    this.rtQuarterB.setSize(this.quarterW, this.quarterH);
    this.outlineMat.uniforms.uRes.value.set(w, h);
    this.outlineMat.uniforms.uThick.value = Math.max(1.05, pixelRatio * 1.1);
  }

  blit(material, target) {
    const r = this.renderer;
    this.quad.material = material;
    r.setRenderTarget(target || null);
    r.render(this.quadScene, this.quadCam);
  }

  blur(src, dst, w, h, dx, dy, radius) {
    const u = this.blurMat.uniforms;
    u.tDiffuse.value = src.texture;
    u.uDir.value.set((dx * radius) / w, (dy * radius) / h);
    this.blit(this.blurMat, dst);
  }

  render(scene, camera) {
    const r = this.renderer;

    // 1) 主颜色 Pass（HDR 线性）
    r.setRenderTarget(this.rtMain);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    r.render(scene, camera);

    // 2) 法线 + 深度 Pass（只渲染 layer 0；背景清成中性法线与最远深度）
    const bg = scene.background;
    const mask = camera.layers.mask;
    scene.background = null;
    scene.overrideMaterial = this.normalMat;
    camera.layers.set(0);
    r.setRenderTarget(this.rtNormal);
    r.setClearColor(this.clearNormal, 1);
    r.clear(true, true, true);
    r.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    camera.layers.mask = mask;

    // 3) 描边 + 调色
    const ou = this.outlineMat.uniforms;
    ou.tDiffuse.value = this.rtMain.texture;
    ou.tNormal.value = this.rtNormal.texture;
    ou.tDepth.value = this.rtNormal.depthTexture;
    ou.cameraNear.value = camera.near;
    ou.cameraFar.value = camera.far;
    this.blit(this.outlineMat, this.rtOutline);

    // 4) 泛光提取 → 1/2 模糊
    const bu = this.brightMat.uniforms;
    bu.tDiffuse.value = this.rtOutline.texture;
    bu.uTexel.value.set(1 / this.w, 1 / this.h);
    bu.uThreshold.value = this.threshold;
    this.blit(this.brightMat, this.rtHalfA);
    this.blur(this.rtHalfA, this.rtHalfB, this.halfW, this.halfH, 1, 0, 1.0);
    this.blur(this.rtHalfB, this.rtHalfC, this.halfW, this.halfH, 0, 1, 1.0);

    // 5) 降采样到 1/4 再模糊（大范围柔光）
    this.copyMat.uniforms.tDiffuse.value = this.rtHalfC.texture;
    this.copyMat.uniforms.uTexel.value.set(1 / this.halfW, 1 / this.halfH);
    this.blit(this.copyMat, this.rtQuarterA);
    this.blur(this.rtQuarterA, this.rtQuarterB, this.quarterW, this.quarterH, 1, 0, 1.3);
    this.blur(this.rtQuarterB, this.rtQuarterA, this.quarterW, this.quarterH, 0, 1, 1.3);

    // 6) 合成到屏幕：base + bloom → 曝光 → shoulder → sRGB
    const fu = this.finalMat.uniforms;
    fu.tDiffuse.value = this.rtOutline.texture;
    fu.tBloom0.value = this.rtHalfC.texture;
    fu.tBloom1.value = this.rtQuarterA.texture;
    fu.uExposure.value = this.exposure;
    fu.uBloom.value = this.bloomStrength;
    this.blit(this.finalMat, null);
  }
}
