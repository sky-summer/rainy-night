// 雨夜电台：全部由 WebAudio 现场合成的 5 个可切换频道，不依赖任何音频文件，也不涉及版权素材。
// 频道：慢慢听（Lo-fi 雨夜）/ 深夜爵士 / 旧唱片圆舞曲 / 像素心跳（8-bit）/ 星河漫游（深空氛围）
// 切台时旧频道 0.4s 淡出并回收节点，新频道 0.45s 淡入，雨声/混响/延迟按频道各自的配比变化。

const CHORDS = [
  // Dmaj9
  { bass: 73.42, notes: [146.83, 220.0, 277.18, 329.63, 369.99] },
  // Bm9
  { bass: 61.74, notes: [123.47, 185.0, 220.0, 277.18, 293.66] },
  // Gmaj7
  { bass: 49.0, notes: [98.0, 146.83, 185.0, 246.94, 293.66] },
  // A6/9
  { bass: 55.0, notes: [110.0, 164.81, 185.0, 246.94, 277.18] },
  // F#m9
  { bass: 46.25, notes: [92.5, 138.59, 164.81, 220.0, 277.18] },
  // Em9
  { bass: 41.2, notes: [82.41, 123.47, 146.83, 185.0, 196.0] },
];
const CHORD_LEN = 5.2; // 秒
const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];

// ---- 深夜爵士：Gm7 | C7 | Fmaj7 | Dm7，84 BPM 摇摆 ----
const JAZZ_BEAT = 60 / 84;
const JAZZ_BARS = [
  { bass: [98.0, 116.54, 146.83, 174.61], chord: [196.0, 233.08, 293.66, 349.23] }, // Gm7
  { bass: [65.41, 82.41, 98.0, 123.47], chord: [130.81, 164.81, 196.0, 233.08] }, // C7
  { bass: [87.31, 110.0, 130.81, 164.81], chord: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
  { bass: [73.42, 87.31, 110.0, 130.81], chord: [146.83, 174.61, 220.0, 261.63] }, // Dm7
];
const JAZZ_SCALE = [349.23, 392.0, 440.0, 466.16, 523.25, 587.33, 698.46, 783.99];
// [音阶下标, 起始拍, 时值拍]
const JAZZ_MOTIFS = [
  [[2, 0.5, 0.45], [4, 1.0, 0.45], [3, 1.5, 0.5], [2, 2.25, 1.15]],
  [[4, 0.5, 0.5], [5, 1.25, 0.45], [4, 1.75, 0.45], [3, 2.5, 1.05]],
  [[1, 1.0, 0.45], [3, 1.5, 0.45], [2, 2.0, 0.5], [0, 2.75, 0.95]],
  [[3, 0.5, 0.5], [2, 1.25, 0.5], [4, 2.0, 0.5], [5, 2.75, 1.05]],
];

// ---- 旧唱片：Am | F | C | G，92 BPM 圆舞曲（3/4）----
const VINYL_BEAT = 60 / 92;
const VINYL_BARS = [
  { bass: 110.0, chord: [220.0, 261.63, 329.63], melody: [440.0, 523.25, 659.25, 523.25] }, // Am
  { bass: 87.31, chord: [174.61, 220.0, 261.63], melody: [440.0, 523.25, 698.46, 523.25] }, // F
  { bass: 130.81, chord: [196.0, 261.63, 329.63], melody: [523.25, 659.25, 783.99, 659.25] }, // C
  { bass: 98.0, chord: [196.0, 246.94, 293.66], melody: [493.88, 587.33, 739.99, 587.33] }, // G
];

// ---- 像素心跳：Am | F | C | G，120 BPM 8-bit ----
const CHIP_BEAT = 0.5;
const CHIP_BARS = [
  { bass: 110.0, tones: [440.0, 523.25, 659.25, 880.0] }, // Am
  { bass: 87.31, tones: [349.23, 440.0, 523.25, 698.46] }, // F
  { bass: 130.81, tones: [523.25, 659.25, 783.99, 1046.5] }, // C
  { bass: 98.0, tones: [392.0, 493.88, 587.33, 783.99] }, // G
];
const CHIP_ARP = [0, 1, 2, 3, 2, 1, 0, 2, 0, 1, 2, 3, 2, 1, 3, 2];
const CHIP_MELODY = [
  [[2, 0, 0.5], [3, 0.5, 0.5], [2, 1, 0.5], [1, 1.5, 0.5], [2, 2, 0.75], [3, 2.75, 0.25], [3, 3, 0.75]],
  [[2, 0, 0.5], [3, 0.5, 0.5], [2, 1, 0.5], [1, 1.5, 0.5], [0, 2, 0.5], [1, 2.5, 0.5], [2, 3, 0.75]],
  [[3, 0, 0.5], [2, 0.5, 0.5], [3, 1, 0.5], [2, 1.5, 0.5], [1, 2, 0.75], [2, 2.75, 0.25], [3, 3, 0.75]],
  [[2, 0, 0.5], [3, 0.5, 0.5], [2, 1, 0.5], [0, 1.5, 0.5], [1, 2, 0.5], [2, 2.5, 0.5], [1, 3, 0.75]],
];

// ---- 星河漫游：8.4 秒一换的深空和弦 ----
const SPACE_LEN = 8.4;
const SPACE_CHORDS = [
  { bass: 65.41, notes: [196.0, 246.94, 293.66, 369.99, 440.0] }, // Cmaj9#11
  { bass: 55.0, notes: [164.81, 196.0, 246.94, 293.66, 329.63] }, // Am9
  { bass: 73.42, notes: [174.61, 220.0, 261.63, 329.63, 392.0] }, // Fmaj9
  { bass: 98.0, notes: [196.0, 246.94, 293.66, 349.23, 440.0] }, // G6/9
];

export const STATIONS = [
  {
    id: 'lofi',
    name: '慢慢听',
    fm: '98.7',
    sub: 'FM 98.7 · LO-FI RAIN',
    rain: 1,
    reverb: 0.36,
    delay: 0.3,
    reset(r) {
      const lp = r.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      lp.Q.value = 0.4;
      const g = r.ctx.createGain();
      g.gain.value = 0.115;
      lp.connect(g);
      g.connect(r.bus);
      return { padLp: lp, chord: 0 };
    },
    tick(r, s, t) {
      const chord = CHORDS[s.chord % CHORDS.length];
      // 低音根音
      r._sustain({
        type: 'sine', freq: chord.bass, t, dur: CHORD_LEN + 1.6, vol: 0.085,
        attack: 1.1, hold: t + CHORD_LEN - 0.4, dest: r.bus,
      });
      // 缓慢铺底和弦（正弦 + 微失谐三角）
      chord.notes.forEach((f, idx) => {
        const vol = 0.024 - idx * 0.002;
        r._sustain({
          type: 'sine', freq: f, t, dur: CHORD_LEN + 1.6, vol,
          attack: 1.9, hold: t + CHORD_LEN - 0.2, dest: s.padLp,
        });
        r._sustain({
          type: 'triangle', freq: f * 1.003, t, dur: CHORD_LEN + 1.6, vol: vol * 0.35,
          attack: 1.9, hold: t + CHORD_LEN - 0.2, dest: s.padLp,
        });
      });
      // 稀疏拨弦
      const steps = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < steps; i++) {
        if (Math.random() < 0.28) continue;
        const pool = Math.random() < 0.7
          ? chord.notes.map((n) => n * 2).filter((n) => n > 250 && n < 1000)
          : PENTATONIC;
        const freq = pool[Math.floor(Math.random() * pool.length)];
        const at = t + 0.5 + (i + Math.random() * 0.7) * (CHORD_LEN / steps) * 0.9;
        r.pluck(freq, at, 0.036, 1.7, r.bus);
      }
      s.chord += 1;
      s.nextTime = t + CHORD_LEN;
    },
  },
  {
    id: 'jazz',
    name: '深夜爵士',
    fm: '103.2',
    sub: 'FM 103.2 · MIDNIGHT JAZZ',
    rain: 0.22,
    reverb: 0.26,
    delay: 0.14,
    reset() {
      return { bar: 0 };
    },
    tick(r, s, t) {
      const beat = JAZZ_BEAT;
      const b = JAZZ_BARS[s.bar % JAZZ_BARS.length];
      const swing = beat * 0.667;
      // 低音提琴 walking bass（每拍一个音）
      b.bass.forEach((f, i) => r._bass(f, t + i * beat, beat * 1.18, i === 0 ? 0.085 : 0.068));
      // 鼓刷：摇摆 ride + 二四拍 brush + 轻踩底鼓
      for (let i = 0; i < 4; i++) {
        r._noise({ t: t + i * beat, dur: 0.06, vol: 0.026, filter: 'highpass', freq: 6800, q: 0.8 });
        r._noise({ t: t + i * beat + swing, dur: 0.05, vol: 0.017, filter: 'highpass', freq: 7200, q: 0.8 });
      }
      r._noise({ t: t + beat, dur: 0.22, vol: 0.034, filter: 'bandpass', freq: 1500, q: 0.75, attack: 0.05 });
      r._noise({ t: t + beat * 3, dur: 0.22, vol: 0.034, filter: 'bandpass', freq: 1500, q: 0.75, attack: 0.05 });
      r._kick(t, 0.085, 76, 46, 0.2);
      r._kick(t + beat * 2, 0.07, 76, 46, 0.2);
      // 电钢琴切分和弦
      const comps = s.bar % 2 === 0 ? [0.5, 1.5] : [0, 2.0];
      for (const c of comps) {
        const ct = t + c * beat + (c === 0.5 ? 0.03 : 0);
        b.chord.forEach((f, i) => r._ep(f, ct + i * 0.012, 0.03 - i * 0.0025, 0.95));
      }
      // 萨克斯小乐句（隔小节出现，留白）
      if (s.bar % 2 === 1) {
        const motif = JAZZ_MOTIFS[(s.bar >> 1) % JAZZ_MOTIFS.length];
        for (const [idx, b0, bl] of motif) {
          r._sustain({
            type: 'sawtooth', freq: JAZZ_SCALE[idx], t: t + b0 * beat,
            dur: bl * beat * 1.05, vol: 0.026, attack: 0.07, release: 0.16, lpf: 1300,
            vibrato: { rate: 5.2, depth: 5.5, delay: 0.1 },
          });
        }
      }
      s.bar += 1;
      s.nextTime = t + beat * 4;
    },
  },
  {
    id: 'vinyl',
    name: '旧唱片',
    fm: '90.4',
    sub: 'FM 90.4 · VINYL WALTZ',
    rain: 0.32,
    reverb: 0.34,
    delay: 0.18,
    reset(r) {
      const ctx = r.ctx;
      // 唱针底噪：循环高频噪声
      const src = ctx.createBufferSource();
      src.buffer = r.noiseBuf;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1700;
      hp.Q.value = 0.5;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6200;
      const g = ctx.createGain();
      g.gain.value = 0.02;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(r.bus);
      src.start(0, 1.3);
      r._reg(src, Infinity);
      return { bar: 0 };
    },
    tick(r, s, t) {
      const beat = VINYL_BEAT;
      const b = VINYL_BARS[s.bar % VINYL_BARS.length];
      // 圆舞曲低音根音（第一拍重音）
      r._sustain({ type: 'triangle', freq: b.bass, t, dur: beat * 2.4, vol: 0.075, attack: 0.02, release: beat * 1.1, lpf: 520 });
      r._sustain({ type: 'sine', freq: b.bass, t, dur: beat * 2.4, vol: 0.05, attack: 0.02, release: beat * 1.1 });
      // 八音盒分解和弦（每半拍一个音，带轻微走音）
      const seq = [b.chord[0] * 2, b.chord[1] * 2, b.chord[2] * 2, b.chord[1] * 2, b.melody[0], b.melody[2]];
      seq.forEach((f, i) => {
        const wobble = (Math.random() - 0.5) * 0.006;
        r._bell(f * (1 + wobble), t + i * beat * 0.5, i % 3 === 0 ? 0.032 : 0.021, 1.35);
      });
      r._bell(b.melody[3], t + beat * 2.5, 0.017, 1.1);
      // 偶发炒豆爆音
      if (Math.random() < 0.75) {
        r._noise({ t: t + Math.random() * beat * 2.6, dur: 0.018, vol: 0.045, filter: 'highpass', freq: 2800 });
      }
      s.bar += 1;
      s.nextTime = t + beat * 3;
    },
  },
  {
    id: 'chip',
    name: '像素心跳',
    fm: '106.8',
    sub: 'FM 106.8 · 8-BIT POP',
    rain: 0.12,
    reverb: 0.14,
    delay: 0.16,
    reset() {
      return { bar: 0 };
    },
    tick(r, s, t) {
      const beat = CHIP_BEAT;
      const bar = s.bar % CHIP_BARS.length;
      const b = CHIP_BARS[bar];
      // 三角波贝斯八分音符
      const bassMul = [1, 1, 2, 1, 1, 1.498, 2, 1.498];
      for (let i = 0; i < 8; i++) {
        r._tone({
          type: 'triangle', freq: b.bass * bassMul[i], t: t + i * beat * 0.5,
          dur: beat * 0.46, vol: 0.095, attack: 0.006,
        });
      }
      // 方波 16 分琶音
      for (let i = 0; i < 16; i++) {
        r._tone({
          type: 'square', freq: b.tones[CHIP_ARP[i]], t: t + i * 0.125,
          dur: 0.112, vol: 0.019, attack: 0.004, lpf: 3000,
        });
      }
      // 主旋律方波
      for (const [idx, b0, bl] of CHIP_MELODY[bar]) {
        r._sustain({
          type: 'square', freq: b.tones[idx], t: t + b0 * beat, dur: bl * beat * 0.94,
          vol: 0.032, attack: 0.008, release: 0.05, lpf: 2600,
          vibrato: bl >= 0.75 ? { rate: 6.5, depth: 3, delay: 0.16 } : null,
        });
      }
      // 鼓组：kick / snare / hat
      r._kick(t, 0.23, 128, 42, 0.2);
      r._kick(t + beat * 2, 0.2, 128, 42, 0.2);
      r._kick(t + beat * 2.5, 0.14, 120, 42, 0.16);
      for (const bt of [1, 3]) {
        r._noise({ t: t + bt * beat, dur: 0.13, vol: 0.058, filter: 'bandpass', freq: 1900, q: 1.0 });
        r._tone({ type: 'triangle', freq: 190, t: t + bt * beat, dur: 0.09, vol: 0.032, attack: 0.004 });
      }
      for (let i = 0; i < 8; i++) {
        r._noise({
          t: t + i * beat * 0.5, dur: 0.035, vol: i % 2 ? 0.018 : 0.03,
          filter: 'highpass', freq: 7600,
        });
      }
      s.bar += 1;
      s.nextTime = t + beat * 4;
    },
  },
  {
    id: 'space',
    name: '星河漫游',
    fm: '101.5',
    sub: 'FM 101.5 · DEEP SPACE',
    rain: 0.45,
    reverb: 0.55,
    delay: 0.26,
    reset(r) {
      const ctx = r.ctx;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 780;
      lp.Q.value = 0.5;
      lp.connect(r.bus);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.07;
      const lg = ctx.createGain();
      lg.gain.value = 220;
      lfo.connect(lg);
      lg.connect(lp.frequency);
      lfo.start();
      r._reg(lfo, Infinity);
      return { lp, chord: 0 };
    },
    tick(r, s, t) {
      const c = SPACE_CHORDS[s.chord % SPACE_CHORDS.length];
      // 深空低音
      r._sustain({
        type: 'sine', freq: c.bass, t, dur: SPACE_LEN + 1.4, vol: 0.085,
        attack: 1.8, release: 3.0, dest: r.bus,
      });
      // 缓慢展开的失谐 pad
      c.notes.forEach((f, i) => {
        const v = 0.032 - i * 0.002;
        r._sustain({
          type: 'triangle', freq: f, t: t + i * 0.14, dur: SPACE_LEN + 1.2, vol: v,
          attack: 2.6, release: 3.2, dest: s.lp,
        });
        r._sustain({
          type: 'sawtooth', freq: f * 1.004, t: t + i * 0.2, dur: SPACE_LEN + 1.2, vol: v * 0.3,
          attack: 3.0, release: 3.4, dest: s.lp,
        });
      });
      // 零星玻璃风铃
      for (let i = 0; i < 3; i++) {
        const f = c.notes[Math.floor(Math.random() * c.notes.length)] * (Math.random() < 0.5 ? 2 : 4);
        r._bell(f, t + 0.5 + Math.random() * (SPACE_LEN - 1.2), 0.012, 3.4);
      }
      s.chord += 1;
      s.nextTime = t + SPACE_LEN;
    },
  },
];

export class RainRadio {
  constructor(stationId = STATIONS[0].id) {
    const idx = STATIONS.findIndex((s) => s.id === stationId);
    this._index = idx >= 0 ? idx : 0;
    this.stationId = STATIONS[this._index].id;
    this._station = STATIONS[this._index];
    this.ctx = null;
    this.started = false;
    this.enabled = true;
    this.master = null;
    this.reverb = null;
    this.delayIn = null;
    this.delay = null;
    this.ambience = null;
    this.noiseBuf = null;
    this.bus = null;
    this._live = [];
    this.sched = null;
    this.timer = null;
    this.onToggle = null;
  }

  get supported() {
    return Boolean(window.AudioContext || window.webkitAudioContext);
  }

  get station() {
    return STATIONS[this._index];
  }

  get stationCount() {
    return STATIONS.length;
  }

  async init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch { /* noop */ }
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 24;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.35;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // 混响：程序生成的脉冲响应
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.8, 2.4);
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.36;
    this.reverb.connect(reverbGain);
    reverbGain.connect(this.master);

    // 延迟总线：各频道用自己的 send 决定送多少
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.34;
    this.delayIn = ctx.createGain();
    this.delayIn.gain.value = 1;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.3;
    this.delayIn.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(this.master);
    this.delay = delay;

    // 环境声总线（雨声 / 风声）：各频道按自己的 rain 配比打开
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 0.0001;
    this.ambience.connect(this.master);

    this.noiseBuf = this.makeNoiseBuffer(5);
    this.buildRain();
    this.buildWind();

    this.started = true;
    this._switchStation(this._index, 0);
    this.applyEnabled(this.enabled, 0.2);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 280);
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.55 + white * 0.45;
        data[i] = last * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  makeNoiseBuffer(seconds = 4) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // 简易粉噪滤波
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
      }
    }
    return buf;
  }

  buildRain() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    // 远处连绵的雨幕
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    lp.Q.value = 0.25;
    const g1 = ctx.createGain();
    g1.gain.value = 0.34;
    src.connect(lp); lp.connect(g1); g1.connect(this.ambience);

    // 头顶细碎的雨点
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 4200;
    bp.Q.value = 0.55;
    const g2 = ctx.createGain();
    g2.gain.value = 0.075;
    src.connect(bp); bp.connect(g2); g2.connect(this.ambience);

    // 缓慢起伏的雨势
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.065;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(g1.gain);
    lfo.start();

    src.start();
  }

  buildWind() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 320;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.1;
    src.connect(bp); bp.connect(g); g.connect(this.ambience);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    const lg = ctx.createGain();
    lg.gain.value = 0.05;
    lfo.connect(lg); lg.connect(g.gain);
    const lfoF = ctx.createOscillator();
    lfoF.frequency.value = 0.03;
    const lgF = ctx.createGain();
    lgF.gain.value = 110;
    lfoF.connect(lgF); lgF.connect(bp.frequency);
    lfo.start(); lfoF.start();
    src.start();
  }

  // -------------------------------------------------------------------------
  // 节点登记 & 频道切换
  // -------------------------------------------------------------------------

  _reg(node, endAt = Infinity) {
    this._live.push({ node, endAt });
    return node;
  }

  _prune() {
    if (this._live.length < 180) return;
    const now = this.ctx.currentTime;
    this._live = this._live.filter((e) => e.endAt === Infinity || e.endAt > now + 0.3);
  }

  _retireBus(bus, live) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    } catch { /* noop */ }
    setTimeout(() => {
      for (const e of live) {
        try { e.node.stop(); } catch { /* noop */ }
        try { e.node.disconnect(); } catch { /* noop */ }
      }
      try { bus.disconnect(); } catch { /* noop */ }
    }, 520);
  }

  _switchStation(idx, fade = 0.4) {
    const ctx = this.ctx;
    const st = STATIONS[idx];
    const now = ctx.currentTime;
    if (this.bus) this._retireBus(this.bus, this._live);

    const bus = ctx.createGain();
    if (fade > 0) {
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.exponentialRampToValueAtTime(1, now + fade);
    } else {
      bus.gain.setValueAtTime(1, now);
    }
    bus.connect(this.master);

    // 每个频道的混响 / 延迟 send 独立设置，切台时随总线一起淡出
    const rev = ctx.createGain();
    rev.gain.value = st.reverb ?? 0.25;
    bus.connect(rev);
    rev.connect(this.reverb);
    const dly = ctx.createGain();
    dly.gain.value = st.delay ?? 0.15;
    bus.connect(dly);
    dly.connect(this.delayIn);

    this.bus = bus;
    this._live = [];
    this._station = st;
    this._index = idx;
    this.stationId = st.id;

    const amb = this.ambience.gain;
    amb.cancelScheduledValues(now);
    amb.setValueAtTime(Math.max(0.0001, amb.value), now);
    amb.linearRampToValueAtTime(st.rain ?? 0.4, now + Math.max(0.2, fade));

    this.sched = { nextTime: now + 0.15 + (fade > 0 ? 0.08 : 0), ...(st.reset ? st.reset(this) : {}) };
  }

  async cycleStation(step = 1) {
    if (!this.supported) return null;
    const n = STATIONS.length;
    const idx = ((this._index + step) % n + n) % n;
    this.enabled = true;
    if (!this.started) {
      this._index = idx;
      this.stationId = STATIONS[idx].id;
      this._station = STATIONS[idx];
      await this.init();
      return STATIONS[idx];
    }
    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch { /* noop */ }
    }
    this._switchStation(idx, 0.45);
    this.applyEnabled(true, 0.3);
    this.schedule();
    return STATIONS[idx];
  }

  // -------------------------------------------------------------------------
  // 调度
  // -------------------------------------------------------------------------

  schedule() {
    if (!this.ctx || !this.enabled || !this._station || !this.sched) return;
    const ctx = this.ctx;
    const s = this.sched;
    // 切换标签页后定时器可能被节流，避免回到页面时多个音符一起炸开
    if (s.nextTime < ctx.currentTime - 0.5) s.nextTime = ctx.currentTime + 0.12;
    const horizon = ctx.currentTime + 2.6;
    let guard = 0;
    while (s.nextTime < horizon && guard++ < 16) {
      const t = s.nextTime;
      this._station.tick(this, s, t);
      if (!(s.nextTime > t + 0.02)) s.nextTime = t + 0.5;
    }
    this._prune();
  }

  // -------------------------------------------------------------------------
  // 合成器小工具（全部现场合成）
  // -------------------------------------------------------------------------

  /** 短促打击/拨奏包络：快速起音 + 指数衰减 */
  _tone({ type = 'sine', freq, t, dur, vol = 0.05, attack = 0.008, lpf = 0, dest = null }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    const a = Math.max(0.003, Math.min(attack, dur * 0.5));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let src = osc;
    if (lpf) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(lpf, t);
      osc.connect(f);
      src = f;
    }
    src.connect(g);
    g.connect(dest || this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    this._reg(osc, t + dur + 0.1);
    return osc;
  }

  /** 起音-保持-衰减的持续音（pad / 贝斯 / 萨克斯 / 主旋律） */
  _sustain({
    type = 'sine', freq, t, dur, vol = 0.04, attack = 0.05, release = 0.4,
    hold = null, lpf = 0, dest = null, vibrato = null,
  }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    let src = osc;
    if (lpf) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(lpf, t);
      osc.connect(f);
      src = f;
    }
    const g = ctx.createGain();
    const a = Math.max(0.004, Math.min(attack, dur * 0.45));
    const rel = Math.max(0.05, Math.min(release, dur * 0.6));
    const h = hold == null ? t + dur - rel : Math.min(hold, t + dur - 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (h > t + a) g.gain.setValueAtTime(vol, h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(g);
    g.connect(dest || this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.08);
    this._reg(osc, t + dur + 0.12);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(vibrato.rate || 5, t);
      const lg = ctx.createGain();
      const delay = vibrato.delay ?? 0.12;
      lg.gain.setValueAtTime(0.0001, t);
      lg.gain.linearRampToValueAtTime(vibrato.depth || 5, t + Math.min(delay + 0.18, dur * 0.5));
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.08);
      this._reg(lfo, t + dur + 0.12);
    }
    return { osc, g };
  }

  /** 噪声打击 / 鼓刷 / 底噪爆音 */
  _noise({
    t, dur, vol = 0.04, filter = 'highpass', freq = 6000, q = 0.8,
    attack = 0.002, dest = null, offset = null,
  }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    f.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    const a = Math.max(0.002, Math.min(attack, dur * 0.4));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.bus);
    const off = offset == null ? Math.random() * 4.5 : offset;
    src.start(t, off);
    src.stop(t + dur + 0.05);
    this._reg(src, t + dur + 0.1);
  }

  /** 底鼓：正弦扫频 */
  _kick(t, vol = 0.2, f0 = 130, f1 = 44, dur = 0.22) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + Math.min(0.14, dur * 0.6));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.04);
    this._reg(osc, t + dur + 0.08);
  }

  /** 八音盒 / 玻璃风铃：基频 + 两个高次泛音 */
  _bell(freq, t, vol = 0.03, dur = 1.5) {
    const parts = [[1, 1, 1], [2.01, 0.32, 0.62], [4.02, 0.13, 0.38]];
    for (const [mult, amp, len] of parts) {
      this._tone({ type: 'sine', freq: freq * mult, t, dur: dur * len, vol: vol * amp, attack: 0.003 });
    }
  }

  /** 电钢琴（FM 调制 + 高次泛音"琴钉"声） */
  _ep(freq, t, vol = 0.026, dur = 0.9) {
    const ctx = this.ctx;
    const bus = this.bus;
    const car = ctx.createOscillator();
    car.type = 'sine';
    car.frequency.setValueAtTime(freq, t);
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, t);
    const modG = ctx.createGain();
    modG.gain.setValueAtTime(freq * 1.5, t);
    modG.gain.exponentialRampToValueAtTime(freq * 0.08, t + dur * 0.55);
    mod.connect(modG);
    modG.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.connect(g);
    g.connect(bus);
    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 4.0, t);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.linearRampToValueAtTime(vol * 0.18, t + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.35);
    tine.connect(tg);
    tg.connect(bus);
    car.start(t); mod.start(t); tine.start(t);
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05); tine.stop(t + dur + 0.05);
    this._reg(car, t + dur + 0.1);
    this._reg(mod, t + dur + 0.1);
    this._reg(tine, t + dur + 0.1);
  }

  /** 低音提琴（三角波 + 正弦，低通压暗） */
  _bass(freq, t, dur, vol = 0.075) {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq, t);
    const g2 = ctx.createGain();
    g2.gain.value = 0.55;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(430, t);
    f.Q.value = 0.5;
    const g = ctx.createGain();
    const a = Math.min(0.02, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(f);
    o2.connect(g2);
    g2.connect(f);
    f.connect(g);
    g.connect(this.bus);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    this._reg(o1, t + dur + 0.1);
    this._reg(o2, t + dur + 0.1);
  }

  /** 拨弦（慢慢听频道的旋律音；dest = master 时给拾光提示音用） */
  pluck(freq, t, vol = 0.04, dur = 1.6, dest = this.bus) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2.002;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.16;
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(dest);
    if (dest !== this.bus) g.connect(this.delayIn); // 音效直接走延迟总线；频道音由频道总线的 send 负责
    osc.start(t);
    osc.stop(t + dur + 0.05);
    osc2.start(t);
    osc2.stop(t + dur + 0.05);
    if (dest === this.bus) {
      this._reg(osc, t + dur + 0.1);
      this._reg(osc2, t + dur + 0.1);
    }
  }

  /** 通用小音效（到站铃 / 雷声 / 小镇币 / 集章 / 烟花），走主总线，不受切台影响 */
  sfx(name) {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.015;
    const M = this.master;
    if (name === 'bell') {
      this._tone({ freq: 783.99, t, dur: 1.1, vol: 0.05, attack: 0.004, dest: M });
      this._tone({ freq: 783.99 * 2.02, t, dur: 0.6, vol: 0.018, attack: 0.003, dest: M });
      this._tone({ freq: 659.25, t: t + 0.26, dur: 1.4, vol: 0.05, attack: 0.004, dest: M });
      this._tone({ freq: 659.25 * 2.02, t: t + 0.26, dur: 0.7, vol: 0.016, attack: 0.003, dest: M });
    } else if (name === 'thunder') {
      this._noise({ t, dur: 2.4, vol: 0.15, filter: 'lowpass', freq: 240, q: 0.6, attack: 0.18, dest: M });
      this._noise({ t: t + 0.12, dur: 1.4, vol: 0.075, filter: 'lowpass', freq: 520, q: 0.7, attack: 0.08, dest: M });
    } else if (name === 'coin') {
      this._tone({ type: 'triangle', freq: 1318.5, t, dur: 0.12, vol: 0.045, attack: 0.002, dest: M });
      this._tone({ type: 'triangle', freq: 1760, t: t + 0.07, dur: 0.22, vol: 0.05, attack: 0.002, dest: M });
    } else if (name === 'stamp') {
      this._tone({ type: 'sine', freq: 523.25, t, dur: 0.16, vol: 0.055, attack: 0.003, dest: M });
      this._tone({ type: 'sine', freq: 783.99, t: t + 0.08, dur: 0.28, vol: 0.05, attack: 0.003, dest: M });
    } else if (name === 'firework') {
      this._noise({ t, dur: 0.8, vol: 0.05, filter: 'highpass', freq: 1800, q: 0.6, attack: 0.01, dest: M });
      this._noise({ t: t + 0.12, dur: 0.34, vol: 0.045, filter: 'bandpass', freq: 380, q: 1.1, attack: 0.005, dest: M });
    }
  }

  /** 拾到暖光时的一声轻响（不受切台影响） */
  chime(step = 0) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    const seq = [587.33, 739.99, 880.0, 1174.66];
    const base = seq[step % seq.length];
    this.pluck(base, t, 0.055, 2.2, this.master);
    this.pluck(base * 1.5, t + 0.11, 0.035, 2.0, this.master);
  }

  // -------------------------------------------------------------------------
  // 开关 & 音量
  // -------------------------------------------------------------------------

  applyEnabled(on, ramp = 0.4) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
    this.master.gain.linearRampToValueAtTime(on ? 0.72 : 0.0001, t + ramp);
  }

  async setEnabled(on) {
    this.enabled = Boolean(on);
    if (on) {
      if (!this.started) {
        await this.init();
      } else {
        if (this.ctx && this.ctx.state === 'suspended') {
          try { await this.ctx.resume(); } catch { /* noop */ }
        }
        if (this.sched && this.sched.nextTime < this.ctx.currentTime - 0.4) {
          this.sched.nextTime = this.ctx.currentTime + 0.12;
        }
        this.schedule();
      }
    }
    this.applyEnabled(this.enabled);
  }

  async toggle() {
    await this.setEnabled(!this.enabled);
    return this.enabled;
  }
}
