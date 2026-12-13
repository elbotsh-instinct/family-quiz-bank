// Millionaire solo playtest: the question board and the four phases (ask, pick, lock, reveal).
// A provider returns a normalized question from get(level): {id, prompt, choices, correctIndex, hint?}.
// The mode has no demo bank fallback and accepts no currency or payout rules from the bank.
(() => {
  const FQ = window.FQ;
  const id = 'ml';
  const numbers = new Intl.NumberFormat('en-US');
  const levels = new Intl.NumberFormat('ar-EG', { useGrouping: false });
  const format = (n) => numbers.format(n);
  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const valid = (text) => typeof text === 'string' && text.trim().length > 0;
  const state = () => preview?.state || FQ.modes.state(id);
  const settings = () => FQ.millionaireContent;
  const levelLabel = (level, total) => STR('ml.rung', { n: levels.format(level), total: levels.format(total) });
  let bank = null;
  let preview = null;
  let studio = null;
  const studioParts = ['audience', 'desks', 'host', 'contestant'];
  function studioLayers() {
    return studio ? '<div class="fq-ml-camera" aria-hidden="true"></div>' : '';
  }

  function placeStudio(root, previous = null, frames = []) {
    const placeholder = root?.querySelector('.fq-ml-camera');
    if (!placeholder || !studio) return;
    const phase = placeholder.closest('.fq-ml-stage')?.dataset.phase;
    const shot = phase === 'lock' ? 'contestant' : phase === 'reveal' ? 'wide' : 'host';
    if (previous) placeholder.replaceWith(previous);
    const camera = previous || placeholder;
    if (!previous) {
      camera.append(...studioParts.map((part) => {
        const layer = document.createElement('img');
        layer.className = 'fq-ml-camera-layer';
        layer.dataset.part = part;
        layer.alt = '';
        layer.decoding = 'async';
        layer.src = studio[part];
        return layer;
      }));
    }
    const changed = camera.dataset.shot !== shot;
    camera.dataset.shot = shot;
    if (previous && changed && !reduceMotion()) {
      const ms = shot === 'host' ? 480 : shot === 'contestant' ? 360 : 300;
      [...camera.children].forEach((layer, i) => {
        layer.getAnimations().forEach((a) => a.cancel());
        if (frames[i]) layer.animate([{ transform: frames[i] }, { transform: getComputedStyle(layer).transform }], { duration: ms, easing: 'cubic-bezier(.18,.62,.22,1)' });
      });
    }
  }

  const reduceMotion = () => document.documentElement.dataset.rm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playing = () => !!preview || (FQ.modes.cur()?.id === id && S.view === id);

  function ready() { return !!bank; }

  function openPreview() {
    if (!ready() || DISPLAY || preview || !document.getElementById('home') ||
        (typeof PRE !== 'undefined' && PRE !== null) || (typeof hLive === 'function' && hLive()) ||
        (typeof DW !== 'undefined' && DW && !DW.closed)) return false;
    const root = document.createElement('dialog');
    root.className = 'fq-ml-preview';
    root.setAttribute('aria-label', FQ.modeName(id));
    preview = { root, state: {} };
    root.addEventListener('close', () => {
      if (preview?.root === root) preview = null;
      root.remove();
    }, { once: true });
    document.body.append(root);
    try {
      root.showModal();
      FQ.millionaire.mode.start();
      return true;
    } catch (e) {
      preview = null;
      root.remove();
      diag('18c-millionaire.js: openPreview', e);
      return false;
    }
  }

  function questionAt(level) {
    const q = bank?.get(level);
    if (!q || !valid(q.id) || !valid(q.prompt) || !Array.isArray(q.choices) || q.choices.length !== 4 ||
        ![...q.choices].every(valid) || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) return null;
    return { id: q.id, prompt: q.prompt, choices: q.choices.slice(), correctIndex: q.correctIndex, ...(valid(q.hint) ? { hint: q.hint } : {}) };
  }

  function rungList(level) {
    const { amounts, milestones } = settings();
    return `<ol class="fq-ml-rungs" reversed>${amounts.map((amount, i) => {
      const n = i + 1;
      return `<li class="fq-ml-rung"${n === level ? ' aria-current="step"' : ''}${milestones.includes(n) ? ' data-milestone' : ''}><span>${levels.format(n)}</span><bdi dir="ltr">${format(amount)}</bdi></li>`;
    }).reverse().join('')}</ol>`;
  }

  function answer(q, phase, pick, text, index) {
    const changeable = phase === 'ask' || phase === 'pick';
    const chosen = pick === index;
    const correct = phase === 'reveal' && q.correctIndex === index;
    const wrong = phase === 'reveal' && chosen && !correct;
    const look = correct ? 'correct' : wrong ? 'wrong' : chosen ? 'chosen' : 'base';
    const shape = correct ? 'M1 5l3 3 6-7' : wrong ? 'M2 2l7 7M9 2L2 9' : 'M5.5 1L10 5.5 5.5 10 1 5.5Z';
    return `<button type="button" class="fq-ml-plate fq-ml-answer" data-action="ml.pick" data-choice="${index}" data-look="${look}" aria-pressed="${chosen}"${changeable ? '' : ' aria-disabled="true"'}>
      <span class="fq-ml-number"><svg viewBox="0 0 11 11" aria-hidden="true"><path d="${shape}"/></svg><span>${levels.format(index + 1)}</span></span>
      <bdi class="fq-ml-answer-text" dir="auto">${esc(text)}</bdi>${correct ? `<span class="fq-ml-sr">${STR('ml.correct')}</span>` : wrong ? `<span class="fq-ml-sr">${STR('ml.wrong')}</span>` : ''}</button>`;
  }

  function stage(q, phase, pick, level, enter) {
    const { amounts } = settings();
    const wrong = phase === 'reveal' && q.correctIndex !== pick;
    const status = phase === 'reveal' ? (wrong ? STR('ml.wrong') : STR('ml.correct')) : phase === 'lock' ? STR('ml.locked') : phase === 'pick' ? STR('ml.pending') : STR('ml.pick');
    const action = phase === 'reveal' && (wrong || level === amounts.length) ? 'finish' : phase === 'reveal' ? 'next' : phase === 'lock' ? 'reveal' : 'lock';
    const label = action === 'finish' ? STR('ml.finish') : action === 'next' ? STR('ml.next') : action === 'reveal' ? STR('ml.reveal') : STR('ml.lock');
    const ladder = STR('ml.ladder');
    return `<section class="fq-ml-stage" dir="rtl" data-phase="${phase}" data-level="${level}"${enter ? ' data-enter' : ''} aria-label="${esc(FQ.modeName(id))}">
      <div class="fq-ml-atmosphere" aria-hidden="true"><div class="fq-ml-floor"></div></div>${studioLayers()}
      <div class="fq-ml-layout">
        <header class="fq-ml-header"><span class="fq-ml-wordmark">${esc(FQ.modeName(id))}</span>
          <button type="button" class="fq-ml-strip" data-action="ml.ladder" aria-haspopup="dialog" aria-label="${esc(ladder + ': ' + levelLabel(level, amounts.length) + '، ' + format(amounts[level - 1]))}">
            <span>${levelLabel(level, amounts.length)}</span><bdi dir="ltr">${format(amounts[level - 1])}</bdi><svg viewBox="0 0 14 14" aria-hidden="true"><path d="m3 8 4-4 4 4"/></svg>
          </button>
        </header>
        <aside class="fq-ml-rail" aria-label="${esc(ladder)}"><h2>${ladder}</h2>${rungList(level)}</aside>
        <main class="fq-ml-board">
          <h2 class="fq-ml-plate fq-ml-question" tabindex="-1" dir="auto">${esc(q.prompt)}</h2>
          <div class="fq-ml-answers">${q.choices.map((text, i) => answer(q, phase, pick, text, i)).join('')}</div>
          <div class="fq-ml-controls"><p class="fq-ml-status" role="status">${status}</p><button type="button" class="fq-ml-advance" data-action="ml.${action}"${phase === 'ask' ? ' disabled' : ''}>${label}</button></div>
        </main>
      </div>
      ${preview ? `<button type="button" class="fq-ml-preview-exit" data-action="ml.exit">${STR('ml.close')}</button>` : ''}
      <dialog class="fq-ml-sheet" aria-labelledby="fq-ml-sheet-title"><div class="fq-ml-sheet-header"><h2 id="fq-ml-sheet-title">${ladder}</h2><button type="button" class="fq-ml-close" data-action="ml.close" autofocus>${STR('ml.close')}</button></div>${rungList(level)}</dialog>
    </section>`;
  }

  function paper(label, exit = false) {
    return `<section class="fq-ml-paper" dir="rtl"><h2>${esc(FQ.modeName(id))}</h2><p>${label}</p>${exit ? `<button type="button" data-action="ml.exit">${STR('ml.exit')}</button>` : ''}</section>`;
  }

  function resultPaper(g) {
    const { amounts, milestones } = settings();
    const won = g.level === amounts.length && g.pick === g.question.correctIndex;
    const paidLevel = won ? g.level : [...milestones].reverse().find((safe) => safe < g.level) || 0;
    const total = paidLevel ? amounts[paidLevel - 1] : 0;
    const title = won ? STR('ml.result_win') : STR('ml.result_loss');
    const description = won ? '' : paidLevel ? STR('ml.result_safety') : STR('ml.result_zero');
    return `<section class="fq-ml-paper fq-ml-result" dir="rtl" aria-labelledby="fq-ml-result-title">
      <span class="fq-ml-result-mode">${esc(FQ.modeName(id))}</span><h2 id="fq-ml-result-title" tabindex="-1">${title}</h2>
      ${description ? `<p class="fq-ml-result-copy">${description}</p>` : ''}
      <p class="fq-ml-total"><span>${STR('ml.result_total')}</span><bdi dir="ltr">${format(total)}</bdi></p>
      <div class="fq-ml-result-actions"><button type="button" data-action="ml.replay">${STR('ml.play_again')}</button><button type="button" data-action="ml.exit">${STR('ml.exit')}</button></div>
    </section>`;
  }

  function show(focus) {
    const root = preview?.root;
    const scope = root || document;
    const camera = scope.querySelector('.fq-ml-camera');
    const frames = camera ? [...camera.children].map((layer) => getComputedStyle(layer).transform) : [];
    const level = scope.querySelector('.fq-ml-stage')?.dataset.level;
    const oldRung = scope.querySelector('.fq-ml-rail [aria-current="step"]')?.getBoundingClientRect();
    if (root) root.innerHTML = FQ.millionaire.mode.render();
    else render();
    placeStudio(scope, camera, frames);
    if (level && level !== scope.querySelector('.fq-ml-stage')?.dataset.level && !reduceMotion()) {
      const rail = scope.querySelector('.fq-ml-rail');
      const newRung = rail?.querySelector('[aria-current="step"]')?.getBoundingClientRect();
      if (oldRung?.height && newRung?.height) {
        const highlight = document.createElement('i');
        highlight.className = 'fq-ml-rung-travel';
        const frame = rail.getBoundingClientRect();
        Object.assign(highlight.style, { left: `${newRung.left - frame.left}px`, top: `${newRung.top - frame.top}px`, width: `${newRung.width}px`, height: `${newRung.height}px` });
        rail.append(highlight);
        highlight.animate([{ transform: `translateY(${oldRung.top - newRung.top}px)`, opacity: 0.8 }, { transform: 'none', opacity: 0 }], { duration: 240, easing: 'ease-out' }).onfinish = () => highlight.remove();
      } else {
        scope.querySelector('.fq-ml-strip bdi')?.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 140 });
      }
    }
    if (focus) (root || document).querySelector(focus)?.focus({ preventScroll: true });
  }

  function active() {
    return !DISPLAY && playing() && state().question;
  }

  function setQuestion(level, question = questionAt(level)) {
    const g = state();
    g.level = level;
    g.question = question;
    g.phase = 'ask';
    g.pick = null;
    g.enter = level === 1;
    return !!question;
  }

  FQ.act('ml.pick', (el) => {
    if (!active()) return;
    const g = state();
    const raw = el?.dataset.choice;
    if (!['0', '1', '2', '3'].includes(raw) || !['ask', 'pick'].includes(g.phase)) return;
    g.pick = Number(raw);
    g.phase = 'pick';
    show(`.fq-ml-answer[data-choice="${raw}"]`);
  });
  FQ.act('ml.lock', () => {
    if (!active() || state().phase !== 'pick') return;
    state().phase = 'lock';
    show('.fq-ml-advance');
  });
  FQ.act('ml.reveal', () => {
    if (!active() || state().phase !== 'lock') return;
    state().phase = 'reveal';
    show('.fq-ml-advance');
  });
  FQ.act('ml.next', () => {
    if (!active()) return;
    const g = state();
    if (g.phase !== 'reveal' || g.pick !== g.question.correctIndex || g.level >= settings().amounts.length) return;
    const next = questionAt(g.level + 1);
    if (next) {
      setQuestion(g.level + 1, next);
      show('.fq-ml-question');
    } else {
      g.phase = 'unavailable';
      show();
    }
  });
  FQ.act('ml.finish', () => {
    if (!active()) return;
    const g = state();
    if (g.phase !== 'reveal' || (g.pick === g.question.correctIndex && g.level !== settings().amounts.length)) return;
    g.phase = 'done';
    show('#fq-ml-result-title');
  });
  FQ.act('ml.replay', () => {
    if (!active() || state().phase !== 'done') return;
    FQ.millionaire.mode.start();
  });
  FQ.act('ml.exit', () => {
    if (preview) { preview.root.close(); return; }
    if (DISPLAY || FQ.modes.cur()?.id !== id) return;
    S.view = 'setup';
    S.fmt = 'board';
    render();
    openHome();
  });
  FQ.act('ml.ladder', () => document.querySelector('.fq-ml-sheet:not([open])')?.showModal());
  FQ.act('ml.close', () => document.querySelector('.fq-ml-sheet[open]')?.close());

  FQ.millionaire = Object.freeze({
    ready,
    openPreview,
    // Optional same-viewBox assets. Layers use shared framing; the game never writes or edits the supplied art.
    setStudioAssets(assets) {
      if (playing()) throw new Error('Cannot replace studio assets during a round');
      if (assets === null) { studio = null; return; }
      if (!assets || !studioParts.every((key) => valid(assets[key]))) throw new TypeError('Studio needs four registered image layers');
      studio = Object.fromEntries(studioParts.map((key) => [key, assets[key]]));
    },
    setBank(provider) {
      if (playing()) throw new Error('Cannot replace the Millionaire bank during a round');
      if (provider !== null && typeof provider?.get !== 'function') throw new TypeError('Millionaire bank must expose get(level)');
      bank = provider;
    },
    mode: {
      // No shared history, persisted scores, TV state or live door in this slice.
      icon: 'board', teams: [1], steps: [], history: false, order: 20,
      rules: () => '',
      start() { bank?.begin?.(); setQuestion(1); if (!preview) S.view = id; show('.fq-ml-question'); },
      render() {
        if (!playing() || DISPLAY) return paper(STR('ml.waiting'));
        const g = state();
        if (g.phase === 'done') return resultPaper(g);
        if (!g.question || g.phase === 'unavailable') return paper(STR('ml.waiting'), true);
        const enter = g.enter;
        g.enter = false;
        return stage(g.question, g.phase, g.pick, g.level, enter);
      },
      live: () => S.view === id && !!state().question && !['done', 'unavailable'].includes(state().phase),
      resume: () => show('.fq-ml-question'),
      liveSummary: () => levelLabel(state().level || 1, settings().amounts.length),
      idle: () => S.view !== id || !state().question || ['done', 'unavailable'].includes(state().phase),
    },
  });
})();
