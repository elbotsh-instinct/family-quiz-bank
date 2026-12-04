(() => {
  const w = (n, f) => {
    const o = window[n];
    if (typeof o !== 'function') return;
    window[n] = function () {
      const r = o.apply(this, arguments);
      try {
        f();
      } catch (e) { diag('14-sound-hooks.js:9', e); }
      return r;
    };
  };
  w('useCh', () => {
    beep(700, 0.09, 'triangle', 0.4);
    setTimeout(() => beep(930, 0.12, 'triangle', 0.4), 90);
  });
  w('useHint', () => {
    beep(700, 0.09, 'triangle', 0.4);
    setTimeout(() => beep(930, 0.12, 'triangle', 0.4), 90);
  });
  w('change', () => {
    beep(520, 0.07, 'triangle', 0.35);
    setTimeout(() => beep(640, 0.09, 'triangle', 0.35), 80);
  });
  w('undo', () => {
    beep(420, 0.08, 'triangle', 0.3);
    setTimeout(() => beep(320, 0.1, 'triangle', 0.3), 80);
  });
})();
