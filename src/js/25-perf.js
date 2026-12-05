// PERFORMANCE MODE. Setting CFG.perf: 0 = auto, 1 = light, 2 = full (full is the default, so nothing changes unless chosen).
// Light mode only removes blur and heavy shadows (CSS in 21-perf.css, switched by html[data-perf="light"]).
// Auto decides from the device itself: little memory (navigator.deviceMemory 2 or less), or a short frame test
// (20 frames, 1.5 s after the page opens; 4 or more slow frames means light). No device-name checks.
/* One IIFE: the only name this file puts on the global scope is sxSetPerf, because the settings
   screen reaches it from an inline onclick string and an inline handler cannot see inside an IIFE.
   Everything else is reachable as FQ.perf.* and is listed at the bottom of the file. */
(function () {
const PERF = { auto: false };
const perfMode = () => (CFG.perf === 0 || CFG.perf === 1 ? CFG.perf : 2);
const perfLowMem = () => {
  try {
    return typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
  } catch (e) {
    return false;
  }
};
const perfJudge = (gaps) => gaps.filter((g) => g > 34).length >= 4;
const applyPerf = () => {
  const m = perfMode();
  document.documentElement.setAttribute('data-perf', m === 1 || (m === 0 && PERF.auto) ? 'light' : 'full');
};
function perfProbe(done) {
  const gaps = [];
  let last = 0;
  const step = (t) => {
    if (document.visibilityState !== 'visible') return done(null);
    if (last) {
      const g = t - last;
      if (g > 500) return done(null); // the tab was in the background: not a real measurement
      gaps.push(g);
    }
    last = t;
    if (gaps.length >= 20) return done(gaps);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function perfAuto() {
  if (perfMode() !== 0) return;
  if (perfLowMem()) {
    PERF.auto = true;
    applyPerf();
    return;
  }
  setTimeout(() => {
    if (perfMode() !== 0 || document.visibilityState !== 'visible') return;
    perfProbe((g) => {
      if (g && perfJudge(g) && perfMode() === 0) {
        PERF.auto = true;
        applyPerf();
      }
    });
  }, 1500);
}
function sxSetPerfGlobal(v) {
  CFG.perf = v;
  saveCfg();
  PERF.auto = false;
  applyPerf();
  perfAuto();
}
applyPerf();
perfAuto();

  // reached from the inline handler the settings screen builds, so it has to stay a global
  window.sxSetPerf = sxSetPerfGlobal;
  FQ.perf = {
    state: PERF,
    mode: perfMode,
    lowMem: perfLowMem,
    judge: perfJudge,
    apply: applyPerf,
    probe: perfProbe,
    auto: perfAuto,
    set: sxSetPerfGlobal,
  };
})();
