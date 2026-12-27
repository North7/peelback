// 全部用 WebAudio 即時合成，沒有音檔、沒有版權問題。第一次點擊後才建立 AudioContext（瀏覽器規定）。
export function createSound() {
  let ctx = null;
  let master = null;
  let eng = null;
  const S = {on: true};

  const unlock = () => {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  };
  const ok = () => ctx && S.on;
  const tone = (freq, t0, dur, {type = 'sine', vol = 0.25, to = null} = {}) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  };
  const noise = (t0, dur, {vol = 0.15, f0 = 2000, f1 = 600, q = 0.8} = {}) => {
    const n = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(master);
    src.start(t0);
  };

  return {
    get on() {
      return S.on;
    },
    set on(v) {
      S.on = v;
      if (master) master.gain.value = v ? 0.5 : 0;
    },
    unlock,
    pop(f = 600) {
      if (!ok()) return;
      tone(f, ctx.currentTime, 0.12, {to: f * 1.5, vol: 0.18});
    },
    chime() {
      if (!ok()) return;
      const t = ctx.currentTime;
      [784, 988, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.5, {vol: 0.2}));
    },
    /** 企鵝的腳步：很輕的一聲 */
    step(f = 900) {
      if (!ok()) return;
      noise(ctx.currentTime, 0.07, {f0: f, f1: f * 0.55, vol: 0.05, q: 0.7});
    },
    /** 恐龍的腳步：低低悶悶的一聲；k 多重（1＝很重） */
    thud(k = 1) {
      if (!ok()) return;
      const t = ctx.currentTime;
      tone(95 + 60 * (1 - k), t, 0.16 + 0.12 * k, {to: 42, vol: 0.05 + 0.20 * k});
      noise(t, 0.12 + 0.1 * k, {f0: 420, f1: 130, vol: 0.03 + 0.07 * k, q: 0.6});
    },
    /** 咬東西、嚼葉子 */
    crunch(big = 0) {
      if (!ok()) return;
      const t = ctx.currentTime;
      if (big) tone(150, t, 0.16, {to: 60, vol: 0.28});
      for (let i = 0; i < 4; i++) noise(t + i * 0.028, 0.05, {f0: 2600 - i * 300, f1: 900, vol: big ? 0.12 : 0.06, q: 0.7});
    },
    /** 恐龍的低鳴：閉著嘴、從脖子發出來的悶聲（科學家的推測，參考鱷魚和鴕鳥）；k 音高 */
    roar(k = 1) {
      if (!ok()) return;
      const t = ctx.currentTime + 0.05, D = 3.0, lp = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(190 * k, t);
      lp.frequency.linearRampToValueAtTime(430 * k, t + 0.9);
      lp.frequency.linearRampToValueAtTime(170 * k, t + D);
      lp.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55, t + 0.55);
      g.gain.setValueAtTime(0.55, t + 1.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + D);
      am.gain.value = 0.7;
      lfo.frequency.setValueAtTime(17, t);
      lfo.frequency.linearRampToValueAtTime(24, t + 1.2);
      lfo.frequency.linearRampToValueAtTime(11, t + D);
      lg.gain.value = 0.3;
      lfo.connect(lg).connect(am.gain);
      for (const [f, v, ty] of [[52, 0.5, 'sawtooth'], [78.5, 0.35, 'sawtooth'], [104.6, 0.3, 'triangle'], [157, 0.16, 'triangle']]) {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.type = ty;
        o.frequency.setValueAtTime(f * k * 0.86, t);
        o.frequency.linearRampToValueAtTime(f * k * 1.08, t + 0.8);
        o.frequency.linearRampToValueAtTime(f * k * 0.74, t + D);
        og.gain.value = v;
        o.connect(og).connect(lp);
        o.start(t);
        o.stop(t + D + 0.1);
      }
      lp.connect(am).connect(g).connect(master);
      lfo.start(t);
      lfo.stop(t + D + 0.1);
      noise(t + 0.1, D - 0.4, {f0: 260 * k, f1: 120 * k, vol: 0.10, q: 0.9});
    },
    /** 動物的叫聲：北極熊低吼、水豚像小鳥一樣嗶嗶、大象吹喇叭、黑猩猩呼呼呼（全部即時合成，只是模仿） */
    animal(kind) {
      if (!ok()) return;
      const t = ctx.currentTime + 0.05;
      const voice = (t0, d, fs, {vol = 0.2, type = 'sawtooth', lp = [900, 900], q = 1, rough = 0} = {}) => {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = type; f.type = 'lowpass'; f.Q.value = q;
        fs.forEach((v, i) => (i ? o.frequency.linearRampToValueAtTime(v, t0 + (d * i) / (fs.length - 1)) : o.frequency.setValueAtTime(v, t0)));
        f.frequency.setValueAtTime(lp[0], t0); f.frequency.linearRampToValueAtTime(lp[1], t0 + d);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.12, d * 0.3)); g.gain.setValueAtTime(vol, t0 + d * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        if (rough) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rough; lg.gain.value = fs[0] * 0.12; l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + d + 0.05); }
        o.connect(f).connect(g).connect(master); o.start(t0); o.stop(t0 + d + 0.05);
      };
      if (kind === 'bear') { voice(t, 1.9, [82, 104, 92, 70], {vol: 0.42, lp: [420, 260], q: 3, rough: 27}); voice(t + 0.02, 1.8, [164, 205, 180, 140], {vol: 0.14, lp: [800, 420], q: 2, rough: 31}); noise(t, 1.8, {f0: 520, f1: 240, vol: 0.10, q: 0.8}); }
      else if (kind === 'capy') for (let i = 0; i < 5; i++) { voice(t + 0.3 + i * 0.32, 0.13, [1500 + 90 * i, 2150 + 60 * i, 1750], {vol: 0.09, type: 'sine', lp: [5000, 5000]}); noise(t + 0.3 + i * 0.32, 0.05, {f0: 3000, f1: 1800, vol: 0.03}); }
      else if (kind === 'eleph') { voice(t + 0.25, 1.5, [340, 520, 610, 580, 400], {vol: 0.16, lp: [1400, 2600], q: 4, rough: 38}); voice(t + 0.25, 1.5, [512, 780, 915, 870, 600], {vol: 0.07, type: 'square', lp: [2400, 3000], q: 3, rough: 44}); noise(t + 0.25, 1.4, {f0: 1500, f1: 1100, vol: 0.05, q: 2}); voice(t, 2.4, [30, 34, 28], {vol: 0.3, type: 'triangle', lp: [160, 120]}); }
      else { let q = t + 0.2; for (let i = 0; i < 8; i++) { const d = 0.30 - i * 0.018; voice(q, d, [260 + i * 26, 330 + i * 34, 280 + i * 30], {vol: 0.12 + i * 0.016, type: 'triangle', lp: [700, 900], q: 3}); noise(q + d, 0.10, {f0: 900, f1: 1300, vol: 0.03, q: 1.5}); q += d + 0.12; } for (let i = 0; i < 2; i++) voice(q + i * 0.42, 0.36, [620, 980, 760], {vol: 0.15, lp: [1800, 2400], q: 3, rough: 50}); }
    },
    /** 噴水、踩水 */
    splash(k = 1) {
      if (!ok()) return;
      const t = ctx.currentTime;
      noise(t, 0.5 + 0.9 * k, {f0: 2600, f1: 700, vol: 0.10 + 0.05 * k, q: 0.5});
      for (let i = 0; i < 5; i++) tone(500 + 700 * Math.random(), t + 0.12 + i * 0.09 * k, 0.07, {to: 1300, vol: 0.035});
    },
    /** 敲樹根：空空的木頭聲 */
    knock(k = 1) {
      if (!ok()) return;
      const t = ctx.currentTime;
      tone(128 * k, t, 0.24, {to: 88, vol: 0.34}); tone(251 * k, t, 0.12, {to: 190, vol: 0.14, type: 'triangle'}); noise(t, 0.05, {f0: 1300, f1: 500, vol: 0.10});
    },
    boop() {
      if (!ok()) return;
      tone(330, ctx.currentTime, 0.22, {to: 260, vol: 0.16, type: 'triangle'});
    },
    dingdong() {
      if (!ok()) return;
      const t = ctx.currentTime + 0.05;
      tone(659, t, 0.9, {vol: 0.22});
      tone(523, t + 0.45, 1.1, {vol: 0.22});
    },
    /** 黑腳企鵝的叫聲，像驢子：吸氣的「咿」和吐氣的「啊」來回三次，最後拉長 */
    bray() {
      if (!ok()) return;
      let t = ctx.currentTime + 0.02;
      for (const [i, d] of [0.34, 0.36, 0.95].entries()) {
        tone(520 + i * 20, t, 0.17, {type: 'sawtooth', vol: 0.05, to: 640});
        noise(t, 0.17, {f0: 1500, f1: 2300, vol: 0.05, q: 1.5});
        tone(250, t + 0.2, d, {type: 'sawtooth', vol: 0.15, to: 165});
        tone(377, t + 0.2, d, {type: 'square', vol: 0.035, to: 250});
        noise(t + 0.2, d, {f0: 900, f1: 500, vol: 0.05, q: 1.2});
        t += 0.26 + d;
      }
    },
    whoosh(out) {
      if (!ok()) return;
      noise(ctx.currentTime, 0.5, out ? {f0: 500, f1: 2500, vol: 0.12} : {f0: 2500, f1: 500, vol: 0.12});
    },
    hiss() {
      if (!ok()) return;
      noise(ctx.currentTime, 0.7, {f0: 5000, f1: 3000, vol: 0.08, q: 0.5});
    },
    // 柴油：低沉的鋸齒波；電動：細細的、隨速度升高的嗡聲
    engine(onState, mode = 'diesel') {
      if (!ctx) return;
      if (eng && eng.mode !== mode) {
        eng.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
        const old = eng;
        setTimeout(() => (old.o.stop(), old.o2.stop()), 300);
        eng = null;
      }
      if (onState && !eng && mode === 'jet') {
        // 噴射引擎：低沉的風聲（濾過的雜訊）加上一個隨轉速升高的嗡嗡聲
        const n = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 300;
        const o = ctx.createOscillator();
        o.type = 'sine';
        const og = ctx.createGain();
        og.gain.value = 0.25;
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(lp).connect(g);
        o.connect(og).connect(g);
        g.connect(master);
        src.start();
        o.start();
        eng = {o, o2: src, g, lp, mode};
        return;
      }
      if (onState && !eng) {
        const o = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = mode === 'ev' ? 'sine' : 'sawtooth';
        o2.type = mode === 'ev' ? 'sine' : 'square';
        lp.type = 'lowpass';
        lp.frequency.value = mode === 'ev' ? 4000 : 260;
        g.gain.value = 0.0001;
        o.connect(lp);
        o2.connect(lp);
        lp.connect(g).connect(master);
        o.start();
        o2.start();
        eng = {o, o2, g, lp, mode};
      }
    },
    // 離開這台車：引擎聲停掉、音訊環境關掉（不然每進一次車就多一個一直在跑的音訊環境）
    dispose() {
      try {
        eng?.o.stop();
        eng?.o2.stop();
      } catch {
        /* 已經停了 */
      }
      eng = null;
      ctx?.close?.();
      ctx = null;
    },
    // 切到別的分頁：整個聲音先停（畫面不會更新，引擎聲就不會一直響）
    suspend() {
      if (ctx && ctx.state === 'running') ctx.suspend();
    },
    resume() {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setSpeed(v) {
      if (!eng) return;
      const t = ctx.currentTime;
      if (eng.mode === 'jet') {
        // v 是引擎轉速 0–100
        eng.lp.frequency.setTargetAtTime(250 + v * 22, t, 0.2);
        eng.o.frequency.setTargetAtTime(220 + v * 9, t, 0.2);
        eng.g.gain.setTargetAtTime(S.on ? Math.min(0.09, v * 0.0011) : 0.0001, t, 0.25);
        return;
      }
      if (eng.mode === 'ev') {
        const f = 180 + v * 22;
        eng.o.frequency.setTargetAtTime(f, t, 0.1);
        eng.o2.frequency.setTargetAtTime(f * 1.5, t, 0.1);
        eng.g.gain.setTargetAtTime(S.on ? Math.min(0.022, v * 0.0012) : 0.0001, t, 0.15);
        return;
      }
      const f = 38 + v * 1.6;
      eng.o.frequency.setTargetAtTime(f, t, 0.1);
      eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.1);
      eng.lp.frequency.setTargetAtTime(220 + v * 12, t, 0.1);
      eng.g.gain.setTargetAtTime(S.on ? Math.min(0.06, v * 0.003) : 0.0001, t, 0.15);
    },
  };
}
