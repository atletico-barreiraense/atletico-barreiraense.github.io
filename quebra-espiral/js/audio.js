/* Som sintetizado na hora: sem arquivos. */
(function () {
  let ctx, out, music, on = true, timer, step = 0, nextT = 0, root = 57, intense = 0;
  const PENTA = [0, 2, 4, 7, 9];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = on ? 0.9 : 0; out.connect(comp);
    music = ctx.createGain(); music.gain.value = 0.32; music.connect(out);
    nextT = ctx.currentTime + 0.1; timer = setInterval(tick, 60);
  }
  function tone(f, t, dur, vol, type, dest, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + dur + 0.02);
  }
  let buf;
  function hiss(t, dur, vol, f, q, dest) {
    if (!buf) { buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(dest || out); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  const BASS = [0, 0, 7, 5], LEAD = [0, -1, 2, -1, 4, 3, -1, 2, 0, -1, 3, -1, 4, -1, 2, 1];
  function tick() {
    if (!ctx || ctx.state !== 'running' || !on) { if (ctx) nextT = ctx.currentTime + 0.1; return; }
    if (nextT < ctx.currentTime - 0.3) nextT = ctx.currentTime + 0.05;
    const s16 = 60 / 122 / 4;
    while (nextT < ctx.currentTime + 0.2) {
      const bar = (step >> 4) & 3, b = root + BASS[bar], s = step & 15;
      if (s % 4 === 0) tone(130, nextT, 0.16, 0.5, 'sine', music, 44);
      if (s % 4 === 2) hiss(nextT, 0.05, 0.16 + intense * 0.15, 8200, 1.2, music);
      if (s % 8 === 4) hiss(nextT, 0.13, 0.2, 1900, 0.8, music);
      if (s % 4 !== 0) tone(hz(b - 24), nextT, 0.13, 0.3, 'triangle', music);
      const l = LEAD[(s + bar * 5) & 15];
      if (l >= 0 && (step >> 6) % 2 | intense) tone(hz(b + PENTA[l] + 12), nextT, 0.2, 0.13, 'square', music);
      else if (l >= 0 && s % 2 === 0) tone(hz(b + PENTA[l]), nextT, 0.3, 0.2, 'triangle', music);
      nextT += s16; step++;
    }
  }
  const go = f => (...a) => { if (ctx && on && ctx.state === 'running') f(ctx.currentTime, ...a); };
  window.Sound = {
    init,
    set(v) { on = v; if (ctx) { out.gain.value = v ? 0.9 : 0; } },
    key(k) { root = 55 + k; }, fire(v) { intense = v ? 1 : 0; },
    bounce: go(t => { tone(210, t, 0.12, 0.28, 'sine', out, 120); hiss(t, 0.04, 0.08, 1400); }),
    smash: go((t, n) => { const k = Math.min(n, 34); tone(hz(root + 12 + PENTA[k % 5] + 12 * Math.floor(k / 10)), t, 0.14, 0.2, 'triangle'); hiss(t, 0.09, 0.3, 900 + k * 70, 0.9); tone(120, t, 0.07, 0.22, 'sine', out, 60); }),
    coin: go(t => { tone(1320, t, 0.09, 0.14, 'square'); tone(1980, t + 0.07, 0.2, 0.12, 'square'); }),
    ignite: go(t => { hiss(t, 0.7, 0.4, 600, 0.6); [0, 7, 12, 19].forEach((n, i) => tone(hz(root + 12 + n), t + i * 0.05, 0.3, 0.16, 'sawtooth')); }),
    die: go(t => { hiss(t, 0.5, 0.6, 500, 0.5); tone(320, t, 0.7, 0.35, 'sawtooth', out, 45); tone(90, t, 0.4, 0.5, 'sine', out, 38); }),
    win: go(t => { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { tone(hz(root + 12 + n), t + i * 0.085, 0.45, 0.2, 'triangle'); tone(hz(root + n), t + i * 0.085, 0.3, 0.07, 'square'); }); }),
    tap: go(t => tone(620, t, 0.07, 0.14, 'triangle', out, 880)),
    buy: go(t => [0, 7, 12].forEach((n, i) => tone(hz(root + 24 + n), t + i * 0.07, 0.25, 0.16, 'triangle'))),
  };
})();
