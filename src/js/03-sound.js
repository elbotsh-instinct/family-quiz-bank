// SOUND
// Sound effects (WebAudio)

// ---------- audio
let AC = null;
function ac() {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  } catch (e) {
    return null;
  }
}
['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
  document.addEventListener(ev, () => ac(), { passive: true }),
);
function beep(f, d, type, gain) {
  if (DISPLAY || CFG.mute || CFG.vol <= 0) return;
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = type === 'sawtooth' || type === 'square' ? 'triangle' : type || 'sine';
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    o.connect(lp);
    lp.connect(g);
    g.connect(c.destination);
    const v = Math.max(0.0001, 0.26 * CFG.vol * (gain || 1));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch (e) { diag('03-sound.js:40', e); }
}
function jingle(ok) {
  if (ok) {
    [
      [660, 0],
      [880, 110],
      [1180, 220],
    ].forEach(([f, w]) => setTimeout(() => beep(f, 0.22, 'triangle'), w));
  } else {
    beep(170, 0.55, 'sawtooth', 0.8);
    setTimeout(() => beep(130, 0.5, 'sawtooth', 0.8), 180);
  }
}
