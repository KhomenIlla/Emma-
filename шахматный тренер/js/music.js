/* Тихая атмосферная музыка: генеративный пад на WebAudio, без внешних файлов и запросов.
   Медленная последовательность тёплых аккордов с кроссфейдом — фон, который не отвлекает. */
window.Music = (function () {
  'use strict';

  let ctx = null, master = null, timer = null, step = 0;

  // Спокойная прогрессия: C — Am — F — G (низкие октавы, мягкие обертоны)
  const CHORDS = [
    [130.81, 196.00, 261.63, 329.63],
    [110.00, 164.81, 261.63, 329.63],
    [87.31, 174.61, 220.00, 261.63],
    [98.00, 196.00, 246.94, 293.66],
  ];
  const CHORD_LEN = 9000;   // мс на аккорд
  const FADE = 3000;        // мс на появление/затухание
  let VOL = 0.045;        // очень тихо — это фон, а не концерт

  function playChord(freqs) {
    const t = ctx.currentTime;
    freqs.forEach((f) => {
      [
        { type: 'sine', det: 0, g: 1 },
        { type: 'triangle', det: 3, g: 0.4 },
      ].forEach((v) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = v.type; o.frequency.value = f; o.detune.value = v.det;
        const peak = (VOL * v.g) / freqs.length;
        const len = (CHORD_LEN + FADE) / 1000;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + FADE / 1000);
        g.gain.setValueAtTime(peak, t + (CHORD_LEN - FADE) / 1000);
        g.gain.linearRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + len + 0.1);
      });
    });
  }

  function loop() {
    if (!ctx) return;
    playChord(CHORDS[step % CHORDS.length]);
    step++;
  }

  function setVolume(v) {
    VOL = 0.045 * Math.max(0, Math.min(1.5, v));
  }
  function start() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 1;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 750; // только мягкий низ и середина
    master.connect(lp); lp.connect(ctx.destination);
    if (ctx.state === 'suspended') ctx.resume();
    loop();
    timer = setInterval(loop, CHORD_LEN);
  }

  function stop() {
    if (!ctx) return;
    clearInterval(timer); timer = null;
    const t = ctx.currentTime;
    try {
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0.0001, t + 1.2);
    } catch (e) {}
    const closing = ctx;
    setTimeout(() => { try { closing.close(); } catch (e) {} }, 1500);
    ctx = null; master = null;
  }

  return { start, stop, setVolume, get playing() { return !!ctx; } };
})();
