// 9.95 build 1015: the board's category chip is sized to the row it lands in. The row height is the board's own
// height divided by the number of topics and only the browser knows it, so it is measured once per layout change
// and published as --row-h (41-board-question.css sizes the chip's type and icon from it). The chip is also wide
// when the row gives it room, and .catwide is what lets the name run on one line instead of two tiny ones.
let fqRowKey = '';
function fqRow() {
  const b = document.querySelector('#app .board');
  if (!b) return;
  const col = b.querySelector('.col');
  if (!col) return;
  const chip = col.querySelector('.cat') || col;
  // offsetWidth/offsetHeight, not getBoundingClientRect: the board arrives with an enter animation, and a rect
  // measured mid-animation reports the scaled box (74 px for a 181 px chip), which is how the first version of
  // this measured the phone size on a tablet.
  const h = col.offsetHeight;
  const w = chip.offsetWidth;
  if (!h || !w) return;
  const key = h + '/' + w;
  if (key === fqRowKey) return;
  fqRowKey = key;
  b.style.setProperty('--row-h', h + 'px');
  b.classList.toggle('catwide', w >= 130);
  // 9.95 build 1017: with one or two topics the board's rows share the whole height, so a single row of tiles was 361 px
  // tall at 360x640. Few rows means the row stops growing at twice the 46 px cell.
  b.classList.toggle('fewcats', ACT().length <= 4);
}
// The first measurement can land before the board has its final width (the screen settles a frame or two after the
// render), and a stale 86 px chip would leave the type at the phone size on a tablet. So the board is measured again
// on the next frames, on resize, and whenever its own box changes.
// 1110: THE BOARD'S OVERFLOW CUE IS DRIVEN BY THE MEASUREMENT. When «اختار الكل» deals all 21 categories the board is
// 1,986 px wide inside a 1,246 px box at 1280x800 (21 x 86 + 20 gaps x 8 + 20 padding) and nothing on the screen said
// so: no scrollbar renders and the only hint was an 18 px sliver of a cut column. The class is set from scrollWidth
// against clientWidth, so it is true exactly when the board really overflows - never from a breakpoint or a count -
// and the cue is hidden again the moment the board fits. The scroll itself is left alone: it already reaches both
// ends in RTL (scrollLeft 0 to -(scrollWidth-clientWidth)).
function fqBoardCue() {
  const b = document.querySelector('#app .board');
  if (!b) return;
  const max = b.scrollWidth - b.clientWidth;
  const over = max > 1;
  // 1110: THE CUE IS POSITION-AWARE, NOT PRESENCE-AWARE. In RTL the content runs leftward: scrollLeft sits at 0 at the
  // first category and reaches -(scrollWidth - clientWidth) at the last, so Math.abs() is how far along the board the
  // player is. The cue shows only while there is still content in the direction it points - at the far end it hides,
  // and it comes back when the player scrolls back. A cue that stays after the end is reached is telling a player there
  // is more when there is not. The band itself stays reserved while the board overflows (that is .fq-board-x), so the
  // grid does not reflow by 20 px every time the pill appears and disappears mid-swipe; only the pill is hidden.
  b.classList.toggle('fq-board-x', over);
  b.classList.toggle('fq-board-end', over && max - Math.abs(b.scrollLeft) <= 2);
  // 1112: the cue is a sibling of the board's frame, not of the board, because the frame is what carries the non-scrolling
  // inset the cut column is clipped at. The same two classes are mirrored onto the frame so the cue's CSS needs no :has()
  // (an old Android WebView without it would simply never show the cue), and the measurement above is untouched: it still
  // reads the scroller itself, so the overflow threshold is the same one 1110 shipped.
  const fr = b.closest('.fq-board-frame');
  if (fr) {
    fr.classList.toggle('fq-board-x', over);
    fr.classList.toggle('fq-board-end', over && max - Math.abs(b.scrollLeft) <= 2);
  }
}
function fqRowWatch() {
  const b = document.querySelector('#app .board');
  if (!b) return;
  fqRow();
  fqBoardCue();
  requestAnimationFrame(() => {
    fqRowKey = '';
    fqRow();
    fqBoardCue();
    requestAnimationFrame(() => { fqRow(); fqBoardCue(); });
  });
  if (window.ResizeObserver && b.__fqRO !== true) {
    b.__fqRO = true;
    new ResizeObserver(() => fqRow()).observe(b);
    // the cue is about where the player is, so it is re-read as they move
    b.addEventListener('scroll', fqBoardCue, { passive: true });
  }
}
// MODE: the question board. Nothing is moved here: every function below already existed and is registered as
// it is, so the diff on the board is a wrapper and not a rewrite. The board keeps its flat state in S (S.score,
// S.used, S.bank, S.cur) because the family has saved games from before the shell and they must keep working.
if (!window.__fqRowResize) {
  window.__fqRowResize = 1;
  addEventListener('resize', () => {
    fqRowKey = '';
    fqRow();
    fqBoardCue();
  });
}
FQ.modes.define('board', {
  icon: 'board',
  teams: [2],
  steps: ['source', 'topics', 'teams'],
  // every top-level key of S the board's TV screen reads; anything else in S is never sent
  keys: ['names', 'pl', 'chal', 'cfg', 'bank', 'tab', 'hist', 'log', 'score', 'used', 'lf', 'turn', 'cur', 'changing', 'tiebreak', 'w3', 'nxt'],
  bonus: (t, n, why) => scoreAdd(t, n, why),
  rules: () => hHow(),
  start: () => start(),
  render: () =>
    S.view === 'setup'
      ? DISPLAY
        ? '<div class="setup"><h1>' + APP_NAME + '</h1><div class="rules">' + STR('board.waiting') + '</div></div>'
        : setupView()
      : S.view === 'board'
        ? boardView()
        : S.view === 'q'
          ? qView()
          : overView(),
  afterRender: () => {
    fqRowWatch();
    [0, 1].forEach((t) => {
      const el = document.getElementById('sc' + t);
      if (!el || S.score == null) return;
      const from = shown[t],
        to = S.score[t];
      if (from === to) {
        el.textContent = to;
        return;
      }
      shown[t] = to;
      const t0 = performance.now();
      el.classList.add('flash');
      const step = (n) => {
        const k = Math.min(1, (n - t0) / 600);
        el.textContent = Math.round(from + (to - from) * k);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (S.view === 'over' && !cfShown) {
      cfShown = true;
      document.querySelectorAll('.podium b[data-n]').forEach((el, i) => {
        const to = +el.dataset.n;
        const t0 = performance.now() + 350 + i * 250;
        el.textContent = 0;
        const step = (n) => {
          const k = Math.max(0, Math.min(1, (n - t0) / 900));
          el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      setTimeout(() => {
        if (S.view === 'over' && S.score[0] !== S.score[1]) confetti();
      }, 250);
    }
    if (S.view !== 'over') cfShown = false;
  },
  live: () => hLive(),
  resume: () => resume(),
  liveSummary: () => hShort(S.names[0]) + ' ' + S.score[0] + ' - ' + S.score[1] + ' ' + hShort(S.names[1]),
  result: () => {
    const L = S.log;
    const pl = [];
    [0, 1].forEach((t) =>
      S.pl[t].forEach((_, i) => {
        const P = L.filter((x) => x.t === t && x.p === pn(t, i));
        pl.push({
          t,
          n: pn(t, i),
          p: P.reduce((a, x) => a + x.pts, 0),
          ok: P.filter((x) => x.ok).length,
          tot: P.length,
        });
      }),
    );
    return {
      n: [nm(0), nm(1)],
      s: S.score.slice(),
      w: S.score[0] === S.score[1] ? -1 : S.score[0] > S.score[1] ? 0 : 1,
      pl,
    };
  },
  finished: () => S.view === 'over',
  norm: () => {
    const cats = ACT().length;
    let max = 0;
    for (let d = 0; d < NR(); d++) max += BASE[d];
    max = max * cats;
    const frac = [0, 1].map((t) => (max > 0 ? Math.max(0, Math.min(1, S.score[t] / max)) : 0));
    return { frac, raw: [S.score[0], S.score[1]], max };
  },
  idle: () => !S.view || S.view === 'setup' || S.view === 'home',
  busy: () => S.view === 'board' || S.view === 'q',
  undo: () => undo(),
  extras: ['wheel'],
  chrome: 'own',
});
