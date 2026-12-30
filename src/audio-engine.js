/**
 * 画中历 · 纯 Web Audio 传统器物拟音与节气声景引擎
 * 零外部音频依赖，克制温润，贴近宣纸、竹木、石印、风雪雨雷的自然质感
 */
window.AlmanacAudio = (function () {
  'use strict';

  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let output = null, level = .75;
  let lastTearTick = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      output = ctx.createGain();
      output.gain.value = level;
      output.connect(ctx.destination);
      // 生成 2 秒白噪缓冲复用
      const sr = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, sr * 2, sr);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setMuted(v) { muted = !!v; }
  function isMuted() { return muted; }

  // 柔和宣纸翻动沙沙声
  function playPaperRustle(strength = 0.6) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(900, now + 0.18);
    bp.Q.value = 1.4;
    const gain = c.createGain();
    const peak = 0.08 * strength;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(bp).connect(gain).connect(output);
    src.start(now, Math.random() * 0.8, 0.25);
  }

  // 沿锯齿打孔逐格绷断的清脆纤维声
  function playTearStep(progress = 0.5) {
    const c = ensure();
    if (!c) return;
    const nowMs = performance.now();
    if (nowMs - lastTearTick < 32) return;
    lastTearTick = nowMs;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2200 + progress * 1600 + (Math.random() - 0.5) * 400, now);
    hp.Q.value = 2.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    src.connect(hp).connect(g).connect(output);
    src.start(now, Math.random() * 1.4, 0.06);
  }

  // 完整撕下“嘶——啦”清脆尾音
  function playTearComplete() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
    bp.Q.value = 1.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.04);
    g.gain.linearRampToValueAtTime(0.16, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    src.connect(bp).connect(g).connect(output);
    src.start(now, Math.random() * 0.5, 0.36);
  }

  // 石印落纸“咚”一声沉实手感
  function playStampThud() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g).connect(output);
    osc.start(now);
    osc.stop(now + 0.16);

    // 纸面轻拍噪点
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.08, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    src.connect(lp).connect(ng).connect(output);
    src.start(now, 0.1, 0.06);
  }

  // 竹签/木齿轮微拨“咔哒”声（用于时辰尺、罗盘、翻日）
  function playBambooTick(pitch = 1.0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(320 * pitch, now + 0.032);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(g).connect(output);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // 忌日轻木“笃”一声劝止
  function playWoodenDeny() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.09);
    const g = c.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g).connect(output);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // 五声音阶古琴/编钟泛音（宫商角徵羽）
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  function playChime(noteIdx = 0, vol = 0.08) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const freq = PENTA[((noteIdx % PENTA.length) + PENTA.length) % PENTA.length];
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g = c.createGain();
    const g2 = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(vol * 0.25, now + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(g).connect(output);
    osc2.connect(g2).connect(output);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.9);
    osc2.stop(now + 0.4);
  }

  // 惊蛰远雷
  function playThunder() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(85, now + 1.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.11, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    src.connect(lp).connect(g).connect(output);
    src.start(now, 0, 1.3);
  }

  // 立春薄冰脆裂
  function playIceCrack() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.025;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200 + Math.random() * 1400, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.04);
      const g = c.createGain();
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(g).connect(output);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  // 水滴/荷露清响
  function playRainDrop(pitch = 1.0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(1180 * pitch, now + 0.065);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g).connect(output);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // 小暑檐下铜风铃
  function playWindChime() {
    const idx = Math.floor(Math.random() * PENTA.length);
    playChime(idx, 0.045);
  }

  // 扫雪簌簌声
  function playSnowBrush() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(hp).connect(g).connect(output);
    src.start(now, Math.random(), 0.15);
  }

  // 除夕/春节爆竹清脆连响
  function playFirecracker() {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const bursts = [0, 0.09, 0.17, 0.28, 0.36, 0.45];
    bursts.forEach((dt, i) => {
      const t = now + dt;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300 + (i % 3) * 500;
      bp.Q.value = 1.1;
      const g = c.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      src.connect(bp).connect(g).connect(output);
      src.start(t, Math.random(), 0.09);
    });
  }

  return {
    setMuted,
    volume: () => level,
    setVolume(v) { level = Math.min(1, Math.max(0, v)); if (output) output.gain.value = level; },
    isMuted,
    playPaperRustle,
    playTearStep,
    playTearComplete,
    playStampThud,
    playBambooTick,
    playWoodenDeny,
    playChime,
    playThunder,
    playIceCrack,
    playRainDrop,
    playWindChime,
    playSnowBrush,
    playFirecracker
  };
})();
