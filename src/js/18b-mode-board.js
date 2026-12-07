// MODE: the question board. Nothing is moved here: every function below already existed and is registered as
// it is, so the diff on the board is a wrapper and not a rewrite. The board keeps its flat state in S (S.score,
// S.used, S.bank, S.cur) because the family has saved games from before the shell and they must keep working.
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
