// THEMES AND EFFECTS
// Themes, post-render hooks, flying points

// ---------- views
const SVG = {
  snd: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 8a5 5 0 010 8M18.5 5.5a9 9 0 010 13" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
  mut: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
};
const THEMES = [
  ['warm', 'دافي'],
  ['tiles', 'بلاط'],
  ['lantern', 'فانوس'],
  ['matte', 'طبيعي'],
  ['emerald', 'زمرد'],
  ['majlis', 'عنّابي'],
  ['neon', 'نيون'],
];
const THSW = {
  warm: 'linear-gradient(90deg,#e08a6a 33%,#e3a857 33% 66%,#79b7ab 66%)',
  tiles: 'linear-gradient(90deg,#ee7e66 33%,#f0a45a 33% 66%,#6cc3c0 66%)',
  lantern: 'linear-gradient(90deg,#f08a73 33%,#f2c14e 33% 66%,#7fd0c0 66%)',
  matte: 'linear-gradient(90deg,#e0675f 33%,#d4b57a 33% 66%,#6aa6e0 66%)',
  emerald: 'linear-gradient(90deg,#ffd05a 33%,#ffe08a 33% 66%,#ff7f96 66%)',
  majlis: 'linear-gradient(90deg,#2fd9c3 33%,#ffcf6e 33% 66%,#ff8a5c 66%)',
  neon: 'linear-gradient(90deg,#22e6ff 33%,#ffe14d 33% 66%,#ffb21f 66%)',
};
function applyTheme() {
  const k = THEMES.find((x) => x[0] === CFG.theme) ? CFG.theme : THEMES[0][0];
  document.documentElement.setAttribute('data-theme', k);
  const m = document.querySelector('meta[name=theme-color]');
  if (m)
    m.content = {
      warm: '#1f1b18',
      tiles: '#161c2b',
      lantern: '#1c1626',
      matte: '#17191d',
      emerald: '#05120e',
      majlis: '#120810',
      neon: '#0b0220',
    }[k];
  document.querySelectorAll('.thb').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
  const f = document.getElementById('thfab');
  if (f) f.textContent = 'الألوان: ' + THEMES.find((x) => x[0] === k)[1];
}
function setTheme(k) {
  CFG.theme = k;
  saveCfg();
  applyTheme();
}
function cycleTheme() {
  const i = THEMES.findIndex((x) => x[0] === CFG.theme);
  setTheme(THEMES[(i + 1) % THEMES.length][0]);
}
function themeRow() {
  return `<div class="throw"><span>الألوان</span>${DISPLAY ? '' : `<button class="thb" onclick="rulesUI()">طريقة اللعب</button><button class="thb" onclick="openDisplay()">شاشة العرض (للتلفزيون)</button>`}${THEMES.map((x) => `<button class="thb" data-t="${x[0]}" onclick="setTheme('${x[0]}')"><i style="background:${THSW[x[0]]}"></i>${x[1]}</button>`).join('')}</div>`;
}
document.addEventListener('DOMContentLoaded', applyTheme);
applyTheme();

let __qk = '',
  __qs = -1,
  __sc = [null, null];
function postRender() {
  try {
    const a = document.getElementById('app');
    if (!a) return;
    a.classList.toggle('inq', S.view === 'q');
    if (S.view === 'q' && S.cur) {
      const k = [S.cur.team, S.cur.cat, S.cur.d, S.cur.alt ? 1 : 0].join('.');
      const same = k === __qk;
      a.classList.toggle('noanim', same);
      const cl = [...document.querySelectorAll('.clue')];
      cl.forEach((e, i) => {
        e.style.animation =
          i === cl.length - 1 && (!same || S.cur.stage !== __qs) && S.cur.stage > 0
            ? 'flip .7s both'
            : 'none';
      });
      __qk = k;
      __qs = S.cur.stage;
    } else {
      __qk = '';
      __qs = -1;
      a.classList.remove('noanim');
    }
    [0, 1].forEach((t) => {
      const e = document.querySelector('.team.t' + t + ' .sc, .sb.t' + t + ' .sc');
      if (!e) return;
      const to = parseInt(e.textContent, 10);
      const from = __sc[t];
      __sc[t] = to;
      if (from !== null && !isNaN(from) && !isNaN(to) && from !== to && !window.__noRoll) {
        const t0 = performance.now(),
          D = 700;
        const st = () => {
          const p = Math.min(1, (performance.now() - t0) / D);
          e.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(st);
        };
        e.textContent = String(from);
        requestAnimationFrame(st);
      }
    });
  } catch (e) { diag('08-themes-and-effects.js:104', e); }
}
function flyPts(p, t) {
  try {
    if (t == null) return;
    const dst = document.querySelector('.team.t' + t + ' .sc, .sb.t' + t + ' .sc');
    if (!dst || !dst.animate) return;
    const r = dst.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = 'fly';
    d.textContent = '+' + p;
    document.body.appendChild(d);
    const x = innerWidth / 2,
      y = innerHeight / 2;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    const dx = r.left + r.width / 2 - x,
      dy = r.top + r.height / 2 - y;
    const an = d.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 1, offset: 0.25 },
        {
          transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.7)`,
          opacity: 0.9,
        },
      ],
      { duration: 1100, easing: 'cubic-bezier(.5,0,.3,1)' },
    );
    an.onfinish = () => d.remove();
    setTimeout(() => d.remove(), 1500);
  } catch (e) { diag('08-themes-and-effects.js:135', e); }
}
const buzz = (n) => {
  try {
    CFG.hap !== false && navigator.vibrate && navigator.vibrate(n);
  } catch (e) { diag('08-themes-and-effects.js:140', e); }
};
