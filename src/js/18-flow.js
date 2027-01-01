// ===== 5.5 NEW GAME FLOW: mode -> topics -> (wizard) -> teams -> start
const W = {
  step: 'mode',
  mode: 'ready',
  i: 0,
  paste: false,
  pmsg: '',
  anim: true,
  plOpen: false,
  err: '',
};
function flowGo(s) {
  W.nav = (W.nav || 0) + 1;
  W.step = s;
  W.anim = true;
  W.err = '';
  render();
  try {
    window.scrollTo(0, 0);
  } catch (e) { diag('18-flow.js:20', e); }
}
function cells() {
  const o = [];
  ACT().forEach((c) => {
    for (let d = 0; d < NR(); d++) o.push([c, d]);
  });
  return o;
}
const cellOk = (c, d) => {
  const q = S.bank[0][c][d];
  return c === WHO
    ? q.a.trim() && q.clues.filter((x) => x.trim()).length >= 1
    : q.q.trim() && q.a.trim();
};
function wset(f, v, i) {
  const k = cells()[W.i];
  if (!k) return;
  const [c, d] = k;
  [0, 1].forEach((t) => {
    const q = S.bank[t][c][d];
    if (f === 'clue') q.clues[i] = v;
    else if (f === 'ch')
      q.ch = String(v)
        .split(/[|\u060C,]/)
        .map((x) => x.trim())
        .filter(Boolean);
    else q[f] = v;
  });
  save();
  const b = document.getElementById('fnext');
  if (b) b.classList.toggle('dim', !cellOk(c, d));
}
function fHead(title, back) {
  return `<div class="fhead"><button type="button" class="fback" onclick="${back}">${STR('settings.button.back')}</button><h2>${title}</h2></div>`;
}
function fMode() {
  const live = hLive();
  return {
    h: fHead(STR('flow.pick_title'), 'fHome()'),
    b: `${live ? '<p class="fnote">' + STR('flow.live_note') + '</p>' : ''}<div class="fcards"><button type="button" class="fcard" onclick="fPick('ready')"><svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg><b>${STR('flow.card.ready_title')}</b><span>${STR('flow.card.ready_note')}</span></button><button type="button" class="fcard" onclick="fPick('own')"><svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 7l3 3"/></svg><b>${STR('flow.card.own_title')}</b><span>${STR('flow.card.own_note')}</span></button></div>`,
    f: '',
  };
}
function fHome() {
  W.step = 'mode';
  render();
  openHome();
}
function fPick(m) {
  W.source = m;
  if (m === 'ready' && Date.now() - (BB.at || 0) > 600000) bankSync(false);
  if (m === 'own') {
    S.bank = normBank(null);
  }
  W.i = 0;
  flowGo('topics');
}
function bankHas(c) {
  return !!(BB.snap && BB.snap.cats.some((x) => CAL(x.name) === c));
}
function fTog(c) {
  const on = ACT().includes(c);
  let a = ACT().slice();
  if (on) a = a.filter((x) => x !== c);
  else a.push(c);
  if (!a.length) {
    toast(STR('flow.need_topic'));
    return;
  }
  S.cfg = normCfg({ cats: a, rows: NR() });
  save();
  render();
}
function fAll() {
  S.cfg = normCfg({
    cats: CATS.map((_, i) => i).filter((i) => W.source === 'own' || !BB.snap || bankHas(i)),
    rows: NR(),
  });
  save();
  render();
}
function bankCount() {
  return BB.snap
    ? BB.snap.cats.reduce(
        (a, c) => a + ['easy', 'medium', 'hard'].reduce((b, t) => b + (c[t] || []).length, 0),
        0,
      )
    : 0;
}
function catCount(c) {
  if (!BB.snap) return 0;
  const x = BB.snap.cats.find((k) => CAL(k.name) === c);
  return x ? ['easy', 'medium', 'hard'].reduce((n, t) => n + (x[t] || []).length, 0) : 0;
}
function fTopics() {
  const A = ACT(),
    ready = W.source === 'ready';
  // 1114: with no acceptable bank the card must render even before the flow knows where its topics come from - that is
  // the state a player is actually in, and the state in which the card used to not exist at all.
  const down = bankDown();
  const need = !BB.snap && (ready || down);
  // 1114: and while a bank is still on its way the step says so instead of drawing a wall of dead tiles.
  const loading = !BB.snap && !down;
  const cards = CATS.map((n, c) => {
    const dis = ready && BB.snap && !bankHas(c);
    const on = A.includes(c) && !dis;
    const cnt = ready ? (dis ? STR('flow.unavailable') : catCount(c) + STR('flow.questions_suffix')) : NR() * 1 + STR('flow.per_team_suffix');
    return `<button type="button" class="ftc ${on ? 'on' : ''}" style="--h:${hueOf(c)}" aria-pressed="${on}" ${dis || need ? 'disabled' : ''} onclick="fTog(${c})"><u>${on ? '✓' : ''}</u><span class="ic">${iconOf(c)}</span><b>${E(n)}</b><small>${cnt}</small></button>`;
  }).join('');
  return {
    // 1114: and no step title either, for the same reason: the card's own title is the heading of this screen.
    h: (need || loading) ? '' : fHead(ready ? STR('flow.pick_topics') : STR('flow.your_topics'), "flowGo('mode')"),
    // 1099: with no bank yet the topics are not known, so the step says so instead of drawing a wall of dead tiles. This
    // is the same rule as the loading line, one screen deeper: waiting looks like waiting, not like an empty list. When
    // the file lands, the arrival re-renders this same step (16-bank-sync.js) and the real list appears in place.
    // 1116: ONE FAILURE SURFACE, AND IT BELONGS TO THE SCREEN ON TOP. Home is a full-screen layer over the flow, so when
    // home is open it is what the player is looking at and its card is the one that counts; drawing this one as well left
    // two [data-fq-retry] in the DOM - measured: with home opened over the topics step, two cards, one of them reachable
    // by anything that queries instead of pointing (the pixel auditor's finding). When home is not open the flow owns the
    // card, which is the case the card was built for.
    b: loading
      ? bankStatusHTML('fsync')
      : need && !document.getElementById('home')
        ? bankFailCard()
        : `<div class="ftall"><button type="button" class="flink" onclick="fAll()">${STR('flow.select_all')}</button></div><div class="ftgrid">${cards}</div>`,
    // 1114: WHILE STUCK THE STEP HAS NOTHING TO OFFER, so none of its chrome belongs on the screen. It used to keep the
    // step title, the per-round count and its own next button - and the card was stacked on top of them, with a second
    // retry appended after the card as well: two headings over each other and two retries, the step's one at full width
    // (1230x430 at 1280x800). Exactly one heading and exactly one retry, both the card's.
    f: (need || loading)
      ? ''
      : `<span class="fsel"><b>${A.length}</b> ${A.length === 1 ? STR('flow.topic_one') : STR('flow.topic_many')} ${STR('flow.selected')}<small>${STR('flow.questions_per_team', {n: TOT()})}</small></span><button type="button" class="fpri" ${need ? 'disabled' : ''} onclick="${ready ? "flowGo('teams')" : "W.i=0;flowGo('wiz')"}">${STR('flow.next')}</button>`,
  };
}
// ---- smart paste
function smartParse(txt) {
  const L = String(txt || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((x) => x.trim().replace(/^[\s\-•*·●▪]+/, ''))
    .filter(Boolean);
  const out = [];
  let bad = 0;
  const LAB =
    /^(\u0633\u0624\u0627\u0644|\u0627\u0644\u0633\u0624\u0627\u0644|\u0633|\u062c\u0648\u0627\u0628|\u0627\u0644\u062c\u0648\u0627\u0628|\u0625\u062c\u0627\u0628\u0629|\u0627\u0644\u0625\u062c\u0627\u0628\u0629|\u0627\u062c\u0627\u0628\u0629|\u0627\u0644\u0627\u062c\u0627\u0628\u0629|\u062c|\u062a\u0644\u0645\u064a\u062d|\u062a)\s*(?:\d+|[\u0660-\u0669]+)?\s*[:\uFF1A\-]\s*(.*)$/;
  const kind = (w) => (/^(\u0633|\u0633\u0624\u0627\u0644|\u0627\u0644\u0633\u0624\u0627\u0644)$/.test(w) ? 'q' : /^(\u062a|\u062a\u0644\u0645\u064a\u062d)$/.test(w) ? 'h' : 'a');
  if (
    L.some((x) => {
      const m = x.match(LAB);
      return m && kind(m[1]) === 'q';
    })
  ) {
    let cur = null;
    const fl = () => {
      if (cur && cur.q && cur.a) out.push(cur);
      else if (cur && (cur.q || cur.a)) bad++;
      cur = null;
    };
    L.forEach((x) => {
      const m = x.match(LAB);
      if (!m) return;
      const k = kind(m[1]);
      if (k === 'q') {
        fl();
        cur = { q: m[2], a: '' };
      } else if (cur) {
        if (k === 'a') cur.a = m[2];
        else cur.hint = m[2];
      }
    });
    fl();
    return { out, bad };
  }
  for (let i = 0; i < L.length; i++) {
    let x = L[i];
    if (/^#/.test(x)) continue;
    x = x.replace(/^(\d+|[\u0660-\u0669]+)\s*[\).\-–:\u060C]\s*/, '');
    let q = '',
      a = '';
    const m = x.match(/^(.*?\s?[\u061F?])\s*(.*)$/);
    if (m && m[2]) {
      q = m[1];
      a = m[2].replace(/^[\s:\-–—|=]+/, '');
    } else if (m && !m[2]) {
      const nx = L[i + 1];
      if (nx && !/[\u061F?]/.test(nx)) {
        q = m[1];
        a = nx.replace(/^(\d+|[\u0660-\u0669]+)\s*[\).\-–:\u060C]\s*/, '');
        i++;
      }
    } else {
      const r = x.match(/^(.*?)\s*(?:\||\t|\s=\s|\s[-–—]\s|:)\s*(.+)$/);
      if (r) {
        q = r[1];
        a = r[2];
      }
    }
    q = q.trim();
    a = a.trim();
    if (q && a) out.push({ q, a });
    else bad++;
  }
  return { out, bad };
}
function fPaste() {
  const el = document.getElementById('fpt');
  const R = smartParse(el ? el.value : '');
  const cs = cells();
  let k = cs.findIndex(([c, d]) => c !== WHO && !cellOk(c, d));
  let n = 0;
  if (k < 0) k = 0;
  for (const x of R.out) {
    while (k < cs.length && cs[k][0] === WHO) k++;
    if (k >= cs.length) break;
    const [c, d] = cs[k];
    [0, 1].forEach((t) => {
      const q = S.bank[t][c][d];
      q.q = x.q;
      q.a = x.a;
      if (x.hint) q.hint = x.hint;
    });
    n++;
    k++;
  }
  save();
  const extra = R.out.length - n;
  W.pok = !!n;
  W.pmsg = n
    ? STR('flow.paste.added', {n: n}) +
      (R.bad
        ? STR('flow.paste.bad_lines', {n: R.bad})
        : '') +
      (extra > 0 ? STR('flow.paste.extra', {n: extra}) : '')
    : STR('flow.paste.nothing');
  if (n) {
    const f = cs.findIndex(([c, d]) => !cellOk(c, d));
    W.i = f < 0 ? 0 : f;
    W.paste = false;
  }
  W.anim = false;
  render();
}
function fWiz() {
  const cs = cells(),
    N = cs.length;
  if (W.i >= N) W.i = N - 1;
  if (W.i < 0) W.i = 0;
  const [c, d] = cs[W.i],
    q = S.bank[0][c][d],
    who = c === WHO;
  const last = W.i === N - 1;
  const done = cs.filter(([a, b]) => cellOk(a, b)).length;
  const body =
    `<div class="fprog"><span>${STR('flow.progress', {i: W.i + 1, n: N})}</span><div class="fbarp"><i style="width:${((W.i + 1) / N) * 100}%"></i></div></div><div class="ftag">${E(CATS[c])} · ${dnl(d)} · ${ptl(BASE[d])}</div>` +
    (who
      ? `<label class="flab">${STR('editor.field.answer')}</label><input class="fin" id="fa" value="${E(q.a)}" oninput="wset('a',this.value)" placeholder="${STR('flow.ph.character')}">` +
        [0, 1, 2]
          .map(
            (i) =>
              `<label class="flab">${STR('flow.clue_label', {n: i + 1})} ${i == 0 ? STR('flow.clue.hardest') : i == 1 ? STR('flow.clue.easier') : STR('flow.clue.easiest')}</label><input class="fin" value="${E(q.clues[i] || '')}" oninput="wset('clue',this.value,${i})">`,
          )
          .join('')
      : `<label class="flab">${STR('editor.field.question')}</label><textarea class="fin fq" id="fq" rows="3" oninput="wset('q',this.value);fGrow(this)" onfocus="fGrow(this)" placeholder="${STR('flow.ph.question')}">${E(q.q)}</textarea><label class="flab">${STR('editor.field.answer_short')}</label><input class="fin" id="fa" value="${E(q.a)}" oninput="wset('a',this.value)" placeholder="${STR('flow.ph.answer')}">` +
        `<details class="fmore"><summary>${STR('flow.more_options')}</summary><label class="flab">${STR('editor.field.hint')}</label><input class="fin" value="${E(q.hint)}" oninput="wset('hint',this.value)"><label class="flab">${STR('flow.field.choices')}</label><input class="fin" value="${E(q.ch.join('\u060C '))}" oninput="wset('ch',this.value)" placeholder="${STR('flow.ph.choices')}"></details>`) +
    `<div class="fpastebox"><button type="button" class="flink" onclick="W.paste=!W.paste;W.anim=false;render()">${W.paste ? STR('flow.paste.close') : STR('flow.paste.open')}</button>${W.paste ? `<textarea class="fin" id="fpt" rows="6" placeholder="${STR('flow.paste.placeholder')}"></textarea><button type="button" class="fsec" onclick="fPaste()">${STR('flow.paste.apply')}</button>` : ''}${W.pmsg ? `<p class="${W.pok ? 'fok' : 'ferr'}">${E(W.pmsg)}</p>` : ''}${done ? `<p class="fnote">${STR('flow.prepared', {done: done, n: N})}</p>` : ''}</div>`;
  return {
    h: fHead(STR('flow.your_questions'), W.i > 0 ? 'fPrev()' : "flowGo('topics')"),
    b: body,
    f: `${W.i > 0 ? '<button type="button" class="fsec" onclick="fPrev()">' + STR('flow.previous') + '</button>' : ''}<button type="button" id="fnext" class="fpri ${cellOk(c, d) ? '' : 'dim'}" onclick="fNext()">${last ? STR('flow.finish_to_teams') : STR('flow.next')}</button>`,
  };
}
function fPrev() {
  if (W.i > 0) {
    W.i--;
    W.pmsg = '';
    W.anim = true;
    render();
  }
}
function fNext() {
  const cs = cells();
  const [c, d] = cs[W.i];
  if (!cellOk(c, d)) {
    toast(c === WHO ? STR('flow.toast.need_character') : STR('flow.toast.need_question'));
    return;
  }
  if (W.i < cs.length - 1) {
    W.i++;
    W.pmsg = '';
    W.anim = true;
    render();
    return;
  }
  const m = cs.findIndex(([a, b]) => !cellOk(a, b));
  if (m >= 0) {
    W.i = m;
    toast(STR('flow.toast.question_number') + (m + 1) + STR('flow.toast.still_missing'));
    render();
    return;
  }
  flowGo('teams');
}
function fTeams() {
  const nmI = (t) =>
    `<div class="fteam t${t}"><label class="flab">${STR('flow.team_name_label', {n: t + 1})}</label><input class="fin" maxlength="24" value="${E(S.names[t])}" oninput="S.names[${t}]=this.value;save()"></div>`;
  const pl = [0, 1]
    .map(
      (t) =>
        `<div class="fplc t${t}"><b>${bn(t)}</b>` +
        S.pl[t]
          .map(
            (p, i) =>
              `<div class="prow"><input class="fin" maxlength="24" value="${E(p)}" placeholder="${STR('teams.player_placeholder', {n: i + 1})}" onchange="S.pl[${t}][${i}]=this.value;save()"><button type="button" class="x" aria-label="${STR('teams.remove_player')}" onclick="W.plOpen=true;rmPl(${t},${i})" ${S.pl[t].length <= 1 ? 'disabled' : ''}>✕</button></div>`,
          )
          .join('') +
        `<button type="button" class="fsec sm" onclick="W.plOpen=true;addPl(${t})" ${S.pl[t].length >= 12 ? 'disabled' : ''}>${STR('teams.add_player')}</button></div>`,
    )
    .join('');
  return {
    h: fHead(
      STR('flow.two_teams'),
      W.source === 'ready' ? "flowGo('topics')" : "W.i=cells().length-1;flowGo('wiz')",
    ),
    b: `<div class="fteams">${nmI(0)}${nmI(1)}</div>${W.err ? `<p class="ferr">${E(W.err)}</p>` : ''}<details class="fmore" ${W.plOpen ? 'open' : ''} ontoggle="W.plOpen=this.open"><summary>${STR('flow.player_names')}</summary><div class="fpls">${pl}</div></details><details class="fmore"><summary>${STR('flow.split_random')}</summary>${splitBox()}</details>`,
    f: `<button type="button" class="fpri go" onclick="fStart()">${STR('editor.button.start')}</button>`,
  };
}
function fStart() {
  const a = (S.names[0] || '').trim(),
    b = (S.names[1] || '').trim();
  if (a && a === b) {
    W.err = STR('flow.dup_names');
    render();
    return;
  }
  if (W.source === 'ready') {
    if (!BB.snap) {
      W.err = STR('flow.need_bank');
      render();
      return;
    }
    bbApply();
    if (!BB.ok) {
      W.err = BB.msg;
      render();
      return;
    }
    start();
  } else {
    const m = cells().findIndex(([c, d]) => !cellOk(c, d));
    if (m >= 0) {
      W.i = m;
      W.step = 'wiz';
      toast(STR('flow.toast.question_number') + (m + 1) + STR('flow.toast.still_missing'));
      render();
      return;
    }
    start();
  }
}
function flowView() {
  let r;
  if (W.step === 'topics') r = fTopics();
  else if (W.step === 'wiz') r = fWiz();
  else if (W.step === 'teams') r = fTeams();
  else r = fMode();
  const an = W.anim;
  W.anim = false;
  return `<div class="flow"><div class="fwrap">${r.h}<div class="fbody ${an ? 'fan' : ''}">${r.b}</div></div>${r.f ? `<div class="fbar">${r.f}</div>` : ''}</div>`;
}

function fGrow(e) {
  try {
    e.style.height = 'auto';
    e.style.height = Math.min(e.scrollHeight + 4, Math.round(innerHeight * 0.4)) + 'px';
  } catch (x) {}
}
try {
  new MutationObserver(() => {
    const e = document.getElementById('fq');
    if (e && !e.__g) {
      e.__g = 1;
      fGrow(e);
    }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
} catch (x) {}

const _apOrig = applyTheme;
applyTheme = function () {
  _apOrig();
  try {
    const t = document.documentElement.getAttribute('data-theme');
    document.documentElement.toggleAttribute(
      'data-light',
      !!CFG.light && (t === 'warm' || t === 'tiles' || t === 'lantern'),
    );
    const m = document.querySelector('meta[name=theme-color]');
    if (m && document.documentElement.hasAttribute('data-light')) m.content = '#f6efe4';
  } catch (e) { diag('18-flow.js:398', e); }
};
// ---- 6.1 ambience layer
(function () {
  const mk = () => {
    if (document.getElementById('amb') || !document.body) return;
    const d = document.createElement('div');
    d.id = 'amb';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML =
      '<i class="a-room"></i><i class="a-cone"></i><i class="a-win"></i><i class="a-sofa"></i><i class="a-vig"></i><i class="a-grain"></i>' +
      Array.from(
        { length: 14 },
        (_, i) =>
          `<b class="a-dust" style="--x:${(i * 71) % 100}%;--y:${(i * 37) % 100}%;--d:${9 + (i % 6) * 2}s;--s:${2 + (i % 3)}px;--o:${0.25 + (i % 4) * 0.1};animation-delay:-${i * 1.3}s"></b>`,
      ).join('');
    document.body.insertBefore(d, document.body.firstChild);
  };
  if (document.body) mk();
  else document.addEventListener('DOMContentLoaded', mk);
})();
// ---- 6.1 motion: view transitions between screens, flying points
const RM = () => {
  try {
    return rmOn();
  } catch (e) {
    return false;
  }
};
(function () {
  if (typeof render !== 'function') return;
  const _r = render;
  let last = null;
  const key = () => {
    try {
      return (
        (S.view || '') +
        '|' +
        (S.view === 'board' && S.cur ? 'q' : '') +
        '|' +
        (S.view === 'setup' ? W.step : '') +
        '|' +
        (document.getElementById('home') ? 'h' : '')
      );
    } catch (e) {
      return '';
    }
  };
  render = function () {
    const k = key();
    const go = () => {
      const r = _r.apply(this, arguments);
      try {
        fitCard();
        fitEnd();
      } catch (e) {}
      // once more on the next frame: the first pass can run before the card has a height or before a picture
      // has loaded, and a decision taken then would stick for the whole question
      if (typeof requestAnimationFrame === 'function')
        requestAnimationFrame(() => {
          try {
            fitCard();
            fitEnd();
          } catch (e) {}
        });
      return r;
    };
    if (last !== null && k !== last && document.startViewTransition && !RM()) {
      last = k;
      try {
        // 1104: A TRANSITION THAT IS SKIPPED REJECTS, AND A try/catch CANNOT SEE IT. When a second transition starts
        // before the first finishes, the browser rejects the first one's ready/finished promises with "Transition was
        // skipped. New ViewTransition started". Nothing caught those, so every slow round raised an unhandled rejection
        // on the served page - measured by the playtester on 1102, three rounds, every slow one. The update callback has
        // already run by then, so swallowing the skip is right: the screen is where it should be, only the animation was
        // dropped. The catch below still covers the synchronous throw.
        const vt = document.startViewTransition(go);
        if (vt) {
          if (vt.ready && vt.ready.catch) vt.ready.catch(() => {});
          if (vt.updateCallbackDone && vt.updateCallbackDone.catch) vt.updateCallbackDone.catch(() => {});
          if (vt.finished && vt.finished.catch) vt.finished.catch(() => {});
        }
      } catch (e) {
        go();
      }
      return;
    }
    last = k;
    return go();
  };
  addEventListener('resize', () => {
    try {
      fitCard();
      fitEnd();
    } catch (e) {}
  });
})();
// 9.60: the fit of the question card, and the one decision that depends on it.
// fitCard() takes the rungs in order: the number line goes compact, then the question text and the choices shrink
// (to 16 px, never below), then the picture leaves and the chip opens it, then the card scrolls inside itself.
// It also centers the card in the band under the team bar when the card is not over.
// 9.68: this used to say the card was capped to the distance to the action bar through --fq-cardmax. Nothing sets
// that variable and 64-stage-960.css:20 sets max-height: none on the card, so the cap was dead; the three dead
// declarations are deleted from 42-question-r4.css and this comment no longer claims a measurement it does not make.
// The second job is the picture: the card is laid out with the real picture first, and only if that overflows
// does this question get the thumbnail. That is why a short question at 360 keeps its picture and a long one
// does not: the room is what decides, not the screen size.
// 9.62: the two end screens. The tie screen is terminal: its two team buttons are the only thing a family can do on
// it, and on 9.61 they sat at 642..712 in a 412px viewport at 915x412, so a landscape phone could not pick a winner
// without scrolling a screen that looks like a poster. The block shrinks to fit instead of running long. On the
// winner screen the title stays on one line: its type shrinks until the text fits, and below a 30px floor the CSS
// ellipsis takes over, so a 24 character team name never wraps a lone word onto a second line.
function fitEnd() {
  try {
    const o = document.querySelector('.over');
    if (!o) return;
    const big = o.querySelector('.big');
    if (big) {
      big.style.fontSize = '';
      let fs = parseFloat(getComputedStyle(big).fontSize) || 32;
      // scrollWidth is the laid-out width of the text, and unlike a range rect it ignores the pop animation's
      // transform: measuring during the animation made every title look like it already fitted
      const tw = () => big.scrollWidth;
      // the box the title has to fit is its parent's content width: the title is as wide as its text when the screen
      // has not been laid out yet, so comparing against its own width can stop the shrink before it starts
      const box = () => {
        const pa = big.parentElement;
        if (!pa) return 0;
        const cs = getComputedStyle(pa);
        return pa.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      };
      big.classList.remove('w2');
      let guard = 0;
      // 9.63b: the floor is 20 px, not 36. At 36 a 24 character name needed 397 px in a 274 px box at 320x568 and the
      // CSS ellipsis cut it, so the title read «أبطال المسابقة الكبرى لل…»: a winner title that cuts the name has
      // failed at its only job. Shrink first, and if it still does not fit at the floor, wrap to a second line. The
      // ellipsis is gone for this line entirely.
      while (box() > 0 && tw() > box() && fs > 20 && guard++ < 80) {
        fs -= 1;
        big.style.fontSize = fs + 'px';
      }
      if (box() > 0 && tw() > box() + 1) big.classList.add('w2');
    }
    o.style.transform = '';
    o.style.transformOrigin = '';
    o.style.marginBottom = '';
    // 9.62: this used to scale the whole end block when it ran past the screen, and that scale is what drew the
    // winner title at 17 px on a 320 phone. The title was not transformed, its parent was, so the fit looked right
    // while the text was unreadable: scaling a block to fit is not a fit, it is a smaller screen. The tie screen is
    // laid out to fit at full size (the short-height rules in 64-stage-960.css) and the winner screen is allowed to
    // scroll because it is a report you read. t565 fails if either end screen is scaled again.
  } catch (e) {}
}
// 9.80: the hint box is capped at 4 lines (3 below 640 px of height) and scrolls inside itself when the hint is longer,
// so the card's height does not depend on how long the hint is. A box that has more to read says so: its last line
// fades while there is more below it, and the fade goes when the reader reaches the end.
function hintMore(e) {
  try {
    if (e) {
      const more = e.scrollHeight > e.clientHeight + 2 && e.scrollTop + e.clientHeight < e.scrollHeight - 2;
      e.classList.toggle('hmore', more);
      // 1129: the overlay's cue is a sibling of the panel and follows the same test, so the two cannot disagree
      const q = e.closest('.q.q2');
      const cue = q && q.querySelector('.hintcue');
      if (cue) cue.style.display = more && e.classList.contains('ov') ? 'block' : 'none';
    }
  } catch (x) {}
}
document.addEventListener('scroll', (e) => { if (e.target && e.target.classList && e.target.classList.contains('hintbox')) hintMore(e.target); }, true);
function revealHint() {
  // 9.81: the tap on تلميح has to have a visible result. On this card structure the card itself is the scroller
  // (cardscroll), so the box that moves is the card: the smallest scroll that brings the hint box inside it, and
  // nothing at all when the card has no overflow. The fit pass runs again on the frame after a render and clamps a
  // scroll written before it, so the same measurement is taken again on the next two frames and the second answer
  // is the one the player sees (measured on the withdrawn tree: the first attempt reached 69 of the 98 px needed).
  const go = () => {
    try {
      const q = document.querySelector("html[data-view='q'] .q.q2");
      const hb = q && q.querySelector('.hintbox');
      // 10.5 (1129): AN OVERLAY IS NOT SCROLLED TO, IT IS ALREADY IN PLACE. When the panel does not fit the band it is
      // taken out of the card's flow and pinned to that band with its own inner scroll, so the card has nothing to
      // scroll for it: moving the card would carry the panel out of the window it was just pinned to, and the question
      // under it is the thing the overlay chose to cover. The card is left at its top so the panel's band is the band.
      if (hb && hb.classList.contains('ov')) {
        if (q.scrollTop) q.scrollTop = 0;
        return;
      }
      if (!q || !hb || q.scrollHeight <= q.clientHeight + 1) return;
      const b = q.getBoundingClientRect(),
        h = hb.getBoundingClientRect();
      const head = q.querySelector('.qtop');
      const headBot = head ? Math.max(b.top, head.getBoundingClientRect().bottom) : b.top;
      // 10.0 (1044): A HINT TALLER THAN THE CARD IS READ FROM ITS FIRST LINE. With the panel uncapped (1042) a long
      // hint is taller than the card window - 678 px in a 443 px card on c05-0276 at 320x568 - and this function was
      // still doing what it was written for when the panel was capped at four lines: bring its BOTTOM inside, which
      // scrolls the card to its end and lands the host on the hint's LAST line with the first one 278 px above the
      // window. The smallest-scroll rule is right only for a panel that fits; a panel that cannot fit is scrolled to
      // its top, under the pinned header row, and the host reads down through it like any other long text.
      // 10.0 (1046): READING STARTS AT THE TOP, AND A TALL PANEL IS THE CASE THAT SAYS SO. One rule: the panel is
      // scrolled until its top sits just under the header. A panel that fits needs that only when it opens above the
      // header, and otherwise the smallest scroll that brings its bottom inside is enough; a panel TALLER than the
      // window is always top-aligned, because its bottom can never be inside at the same time and aligning the bottom
      // is what made a host read a hint from its second line. The earlier version of this fix dropped the tall case and
      // let a later pass fall through to the bottom branch: at 320x568 c09-0200 opened at -122.4 instead of 211.6,
      // 334 px out, because the pass after the scroll saw the top already aligned and scrolled to the bottom instead.
      // Each branch is idempotent once its target is met, so a second pass computes zero and leaves the scroll alone.
      // 10.0 (1047): THE WINDOW ENDS AT THE FOOTER, NOT AT THE CARD'S EDGE. While the hint panel is open the answer
      // row and the lifeline row are rows of the card's flow (1029) and the action bar keeps its pin (1043), so the
      // bar's 52 px band sits over the last 52 px of the card's own content. The reveal was still bringing the panel's
      // bottom to the card's bottom, which parked the lifeline row 520.3-564.3 behind the bar at 518-562 on 183 of the
      // bank's 1,152 hinted rows at 320x568: a tap on تلميح landed on «صح» and the row read as gone. The panel's
      // window now ends where the footer begins, measured as the room from the answer row's top to the end of the
      // card's content, so the smallest scroll that brings the panel's bottom inside also brings the whole footer
      // inside, above the bar. Nothing is pinned that was not pinned before: the footer is still a row of the flow and
      // the panel can still never be covered by it. A panel taller than this window is still read from its first line;
      // the branch below is unchanged.
      const ansEl = q.querySelector('.btns.ansrow');
      let footBand = 0;
      if (ansEl) {
        // the answer row's own pinned offset (fitCard writes it as the bar plus air plus the lifeline row) plus the
        // row's height is exactly the stack the footer takes above the card's bottom edge. Read, never guessed.
        const anspin = parseFloat(getComputedStyle(q).getPropertyValue('--anspin'));
        if (anspin > 0) footBand = Math.round(anspin + ansEl.getBoundingClientRect().height);
      }
      capHintPanel(q);
      const winTop = headBot,
        winBot = footBand > 0 && footBand < b.height - 60 ? b.bottom - footBand : b.bottom,
        // a capped panel is read from its first line, so it is treated as not fitting: the reveal top-aligns it under
        // the header, which is where the band the cap was computed from begins
        fits = !hb.style.maxHeight && h.height <= winBot - winTop - 0.5;
      if (!fits) q.scrollTop += h.top - winTop - 6;
      else if (h.top < winTop - 0.5) q.scrollTop += h.top - winTop - 6;
      else if (h.bottom > winBot + 0.5) q.scrollTop += h.bottom - winBot + 6;
      // 10.0 (1047): AND THE FOOTER RESTS ABOVE THE BAR. The band arithmetic above is a target computed from offsets the
      // fit pass rewrites on the next frame, and it landed the row 2.4-8.4 px inside the bar's band on 51 of 576 rows.
      // This is the guarantee instead of the target: when the panel and the footer both fit the window, the last thing
      // the reveal does is put the lifeline row's bottom 8 px above the drawn bar's top, by however much it is out.
      // Idempotent - a second pass measures zero - and it never runs for a panel that cannot fit, because there the
      // footer is below the fold by design and scrolling to it would push the panel's first line under the header.
      // 10.0 (1051): THE HINT'S OWN TEXT IS NOT READ THROUGH THE PINNED ANSWER ROW. A capped panel is top-aligned, and
      // the scroll that top-aligns it is whatever the card's range allows: at content 252 with the cap at 192 the card
      // stopped at 59 of its 151 and the panel's lower 66 px sat behind the pinned answer row, so a host who paid 5
      // points for a hint saw a green sliver and the cue. Measured on the served 1050 and reachable from the bank
      // (category 17 فلك, content 543 in a 443 window: 26 px of the panel visible at rest). The panel is not
      // mis-positioned - its document-space top is right - the card simply under-scrolls. The rule now: while a cap is
      // written and the panel fits the band, its bottom sits above the answer row's top by the same 14 px clearance the
      // scroll end achieves, by whatever scroll that takes, clamped to the card's own range. A panel taller than the
      // band is still read from its first line, and this clamp does not run for it. The playtester's row shows the
      // same failure with an UNCAPPED 100 px panel (outer box 392-492 against an answer row at 418), so the clamp is
      // not conditional on a cap being written: it applies to any panel that fits the band and whose box ends below
      // the answer row's top, capped or not.
      if (ansEl) {
        const ansTop2 = ansEl.getBoundingClientRect().top;
        if (h.height <= ansTop2 - winTop - 0.5) {
          const over2 = h.bottom - (ansTop2 - 14);
          if (over2 > 0.5) q.scrollTop = Math.min(q.scrollTop + over2, q.scrollHeight - q.clientHeight);
        }
      }
      if (fits) {
        const act2 = q.querySelector('.btns.act'),
          lf2 = q.querySelector('.lfp');
        if (act2 && lf2) {
          // 16 px, not 8: the fit ladder's last rung rewrites the card's content height on the frame after this scroll
          // and takes 8 px of range back with it (measured: the card rests exactly 8 px short of its own scroll end on
          // every affected row), so the request has to be twice the air the row needs.
          const over = lf2.getBoundingClientRect().bottom - (act2.getBoundingClientRect().top - 16);
          if (over > 0.5) q.scrollTop += over;
        }
      }
      // 1125: THE HINT IS A MOVE LIKE ANY OTHER, SO IT ENDS IN THE ONE SOLVER. Inserting the panel grows the content
      // above the fold by about 46px and every branch above scrolls by whatever that arithmetic needs - which is how a
      // host who paid 5 points for a hint ended up reading the question through a line cut across its glyphs. The
      // panel is passed as the row that must stay above the bar, so the solver cannot buy the top edge with the hint.
      if (typeof window.fqSettleCard === 'function') window.fqSettleCard(q, q.querySelector('.box.hintbox.flow') || q.querySelector('.box.hintbox'));
    } catch (e) {}
  };
  go();
  try {
    requestAnimationFrame(() => {
      go();
      requestAnimationFrame(go);
    });
    // 10.0 (1047): AND ONCE AFTER THE FIT PASS. The ladder rewrites the card's content on the frame after the scroll
    // above - it took 8 px of range back on every row that had a hint open at 320x568 - and the three passes here
    // finish before that, so the last drift was invisible to them and the lifeline row rested 4.4 px inside the bar's
    // band on 25 of 576 rows. This pass measures the page as the player gets it and applies the same footer clamp.
    setTimeout(go, 60);
    setTimeout(go, 180);
    setTimeout(go, 360);
    // 1125: AND ONCE AFTER EVERYTHING HAS SETTLED. The panel's own cap and the ladder's last rung both land inside the
    // passes above, and the solver's answer depends on where the lines ended up - so the last word is a settle on the
    // layout the player actually gets, not on an intermediate one.
    const settleLast = () => {
      if (typeof window.fqSettleCard === 'function') window.fqSettleCard(q, q.querySelector('.box.hintbox.flow') || q.querySelector('.box.hintbox'));
    };
    setTimeout(settleLast, 520);
    setTimeout(settleLast, 900);
  } catch (e) {}
}

// 10.6 (1130): THE OPTIONS STRIP OPENS ABOVE THE ANSWER BUTTON, NOT UNDER IT. The strip the choices lifeline inserts is a
// row of the card's flow, and on a short card the row it lands under is the pinned answer row: measured on the served
// v647 at 320x568 through the real chip, the last option row's bottom sat 26.56 px below button.ans2's top, and the hit
// tests at y=427 and y=439 returned button.ans2 - the row was there and the tap went to the button. The card can hold it:
// the same row has 40 px of scroll range, so the smallest scroll that puts the last row's bottom 12 px above ans2's top
// is 38.56 px and the range pays for it. This is the hint's reveal in the same shape - the card is the scroller, the
// measurement is repeated on the next two frames because the fit pass rewrites the content height on the frame after the
// render, and the pass is idempotent so a second measurement asks for nothing. Nothing is re-laid out and nothing is
// overlaid: the strip stays a row of the flow and the card moves under it.
// A row whose last option cannot clear ans2 by 12 px even at full scroll is a content problem, not a scroll problem, and
// this function does not invent room it does not have: it takes the range there is and stops.
function revealChoices() {
  // 12 is the target; the request is 14 because the card's own fit pass takes a pixel or two back on the frame after
  // the scroll and the smallest request that lands at 12 measured 14 (11.94 clear at a 12 request, 13.94 at 14).
  const CLEAR = 14;
  const go = () => {
    try {
      const q = document.querySelector("html[data-view='q'] .q.q2");
      const ch = q && q.querySelector('.ch');
      if (!ch) return;
      const rows = ch.querySelectorAll(':scope > div');
      if (!rows.length) return;
      const last = rows[rows.length - 1].getBoundingClientRect();
      const btn = q.querySelector('button.ans2') || q.querySelector('.btns.ansrow');
      if (!btn) return;
      const over = last.bottom - (btn.getBoundingClientRect().top - CLEAR);
      if (over <= 0.5) return;
      const max = Math.max(0, q.scrollHeight - q.clientHeight);
      const want = Math.min(q.scrollTop + over, max);
      if (want > q.scrollTop + 0.5) q.scrollTop = want;
      // the strip is a row that must stay above the bar as well, so it goes through the one solver like any other move
      // NO SETTLE CALL HERE, ON PURPOSE. fqSettleCard is the solver for a row that must stay above the bar, and it
      // pulled this scroll back by about 3 px on every measured row (clear 11.94 with it out of the way, 8.94 with it
      // in the same row's path), because the row it protects is the question and the strip is below it. The strip's own
      // rule is above: the last option row clears the answer button, and the card's range is what pays for it.
    } catch (e) {}
  };
  go();
  try {
    requestAnimationFrame(() => {
      go();
      requestAnimationFrame(go);
    });
  } catch (e) {}
}

// 9.89: THE LADDER RUNS TO A FIXED POINT. A pass writes three things that change what the next pass measures - the
// air above the card, the card's min-height, and the hint box's cap - and they used to be cleared at three different
// points inside the pass, so a second fit measured a box the first one had built and took a different rung. At
// 412x915 the same card settled 774.8 px tall with qc on one open and 760.2 without it on the other, with the same
// --anspin read from two different row heights, and the whole footer and the hint panel followed the card. Each pass
// now starts from the card's own box (fitCardPass clears the air before its first measurement) and the ladder is
// asked again until the class set and the band both stop changing, three passes at most. A card that still hides
// content behind its own edge is not settled however its classes read, and the last resort is the scroll rung the
// ladder already owns.
// 10.0 (1048): THE PANEL NEVER PUSHES A CONTROL OFF THE CARD. 1047 ends the reveal at the footer, which is right for
// every panel that fits the window; c19-0115's panel is 248.6 px in a 212.2 px window, so 1046's top-align rule left
// the lifeline row below the card's edge and inside the action bar's band at rest - a tap at y=550 across that row
// returns «صح» and scores the question. The cap is the window itself: room is what is left between the header's bottom
// plus 6 and the bar's drawn top minus 8, after the footer's own stack and the panel-to-answer gap are taken out. It
// engages only when the panel's content is taller than that room, so a panel that fits is never clipped (1042's
// complaint about the old fixed 3-4 line cap), and it is derived from the drawn boxes, never from the panel's own
// capped position - the cap is removed before the gap is measured, or the pass would compute a bigger room on its
// second run and remove the cap it had just written.
function capHintPanel(q) {
  try {
    const hbEl = q.querySelector('.box.hintbox.flow');
    if (!hbEl) return;
    hbEl.style.removeProperty('max-height');
    const actEl = q.querySelector('.btns.act'),
      ansEl = q.querySelector('.btns.ansrow'),
      lfpEl = q.querySelector('.lfp');
    if (!actEl) return;
    const barTop = actEl.getBoundingClientRect().top;
    const ansTop = ansEl ? ansEl.getBoundingClientRect().top : barTop;
    const lfBot = lfpEl ? lfpEl.getBoundingClientRect().bottom : ansTop;
    const headEl = q.querySelector('.qtop');
    const headBot = headEl ? headEl.getBoundingClientRect().bottom : q.getBoundingClientRect().top;
    // 10.0 (1049): THE ROOM COMES FROM THE PINNED FOOTER, NOT FROM WHERE THE PANEL HAPPENS TO BE. With the footer pinned
    // (1049) the answer row's top is a fixed edge, so the room is that edge minus the panel-to-answer gap minus the
    // header band. Measuring the gap from the panel's own current bottom is what made the cap too generous when the
    // panel was already overlapping the row: the gap read 0 and the cap kept a panel 52 px too tall.
    const stack = lfBot - ansTop;
    // the room is the drawn distance from where the panel starts to the edge it must not cross: the answer row's top
    // minus the 14 px gap. The panel's own top does not depend on its height, so this is stable across passes.
    // THE ROOM IS THE BAND, NOT THE DISTANCE FROM WHERE THE PANEL HAPPENS TO SIT. The band is what the panel has once
    // the reveal scrolls its top under the header: from the header's bottom plus 6 to the answer row's top minus the
    // 14 px gap. Measuring from the panel's drawn top instead under-allocated by the question text above it and capped
    // 865 of the 1,152 rows by a few px each, cutting the hint's own last line on hundreds of them.
    const room = Math.round(ansTop - 14 - (headBot + 6));
    void stack;
    const content = hbEl.scrollHeight;
    // 10.2 (1067): NO CAP IS WRITTEN, SO NO HINT IS EVER CUT. The room above is the band between the header and the
    // answer row's edge, and on a row whose hint needs more than that it used to be written as a max-height: the panel
    // then stood on its cap with 18-20px of its own text scrolled out of sight and a chip below its content box, a state
    // no player discovers because the cue says "more" and the row is inside a card that already scrolls. Measured on the
    // served 1066 at 320x568 through render, fitCard and revealHint: c08-0146 and c18-0117 at 181px against a 171px
    // room, c08-0191 at 191px, each failing the gate's rest assertions. With no cap the panel draws its full height, the
    // rows below it move down and the card scrolls, which is what a flow row is for. The room is kept and unused on
    // purpose: it is the number a future regression report will want, and the guard below reads the absence of a cap.
    // 10.5 (1129): THE PANEL OVERLAYS THE CARD WHEN THE CARD CANNOT HOLD IT. Up to 1067 the panel was a flow row and
    // nothing else, which is right while the band can hold it: the rows below move down, the card scrolls, and a row
    // that cannot be overlapped cannot be placed wrongly. What it cannot do is hold both promises at once on a short
    // card with a long hint - the question stays where it is and the panel's tail goes under the pinned footer, 70.6 px
    // below the action bar's top at 320x568 and 230.4 px at 320x480 with a 193-character hint, so the hint is read by
    // scrolling the card and the chips move with it. The one thing that must never lose is the chip: a lifeline the
    // player cannot tap is a dead control.
    // So the panel changes kind when it does not fit. It leaves the flow entirely (position:absolute against the card,
    // which is position:relative - 64-stage-960.css), is pinned to the band between the header's bottom and the answer
    // row's top, and scrolls INSIDE itself for the rest of its text. Being out of the flow is what makes it placeable:
    // the old fixed panel was in the layout it was placed against, and no arithmetic on that can be right. The footer
    // keeps its place and its pin, so the chips are where they were and still take a tap; the question is covered, which
    // is the trade this version chooses, because the question is still readable by scrolling the panel off it.
    const fits = content <= room;
    if (!fits && room > 80) {
      hbEl.classList.add('ov');
      // THE OVERLAY TAKES THE GAP TOO. `room` stops 14 px short of the answer row because in the flow that gap is the
      // panel's own breathing space; an overlay that stopped there left the question's last line showing between the
      // panel's bottom edge and the answer row - text peeking out from under a box, which reads as a broken layout
      // rather than as a panel over a card. The band an overlay wants is the whole distance to the row it must not
      // cover, so it gets room + 14 and its own bottom edge meets the answer row's top.
      hbEl.style.maxHeight = (room + 14) + 'px';
      // layout values, not drawn geometry: the header's offsetTop and offsetHeight do not move when the card animates
      const hbTop = headEl ? headEl.offsetTop + headEl.offsetHeight + 6 : 6;
      hbEl.style.setProperty('--hintovtop', hbTop + 'px');
      // the cue is a sibling, positioned on the panel's own bottom edge, because a sticky child inside the scroller does
      // not paint here (see 22-question-fixes.css). Its top is the panel's top plus its height minus the cue's own 20 px.
      let cue = q.querySelector('.hintcue');
      if (!cue) { cue = document.createElement('i'); cue.className = 'hintcue'; q.appendChild(cue); }
      cue.style.top = (hbTop + room + 14 - 20) + 'px';
      cue.setAttribute('aria-hidden', 'true');
    } else {
      hbEl.classList.remove('ov');
      hbEl.style.removeProperty('--hintovtop');
      const c0 = q.querySelector('.hintcue');
      if (c0) c0.remove();
    }
    void stack;
    if (typeof hintMore === 'function') hintMore(hbEl);
  } catch (e) {}
}
function fitCard() {
  const q = document.querySelector("html[data-view='q'] .q.q2");
  if (!q) return;
  const sig = () =>
    q.className +
    '|' + q.style.getPropertyValue('--lfpin') +
    '|' + q.style.getPropertyValue('--anspin') +
    '|' + q.style.getPropertyValue('--cueb');
  // condition: a card with content past its own edge and no scroll rung is not a settled card, whatever its classes
  // say. It is reachable by one path - a pass that measures no overflow before the footer block and a real one after
  // it - and the player it hurts is the one who cannot reach the last answer.
  const hides = () => {
    try {
      return qOver(q) > 1 && !q.classList.contains('cardscroll');
    } catch (e) {
      return false;
    }
  };
  let prev = sig();
  for (let pass = 0; pass < 3; pass++) {
    fitCardPass(q);
    const next = sig();
    if (next === prev && !hides()) return;
    prev = next;
  }
  // three passes and the card is still moving: one line, so a size that never settles is visible instead of being
  // decided by whichever timer happened to fire last.
  if (hides()) q.classList.add('cardscroll');
  diag('18-flow.js:fitCard', 'no fixed point in 3 passes at ' + innerWidth + 'x' + innerHeight + ': ' + sig());
}
function fitCardPass(q) {
  try {
    q.classList.remove('picthumb', 'cardscroll');
    // 9.80: the card's own height is measured from nothing on every pass. The 1 px growth set at the end of a pass
    // (see the end of this function) stayed on the card when the viewport changed and no draw followed: a card
    // drawn at 390x844 kept its 716 px of min-height at 360x640, with the act row 63 px under the screen.
    q.style.minHeight = '';
    // 9.89: the air the centering block leaves above the card is cleared here, before the first measurement, not only
    // in the block that writes it. It was cleared there and nowhere else, so every pass measured a card that was
    // already shrunk by the previous pass's air, took a rung the content did not ask for, and left a different box for
    // the pass after it: at 412x915 the same card settled 15 px apart between two opens and the ladder never came to
    // rest. A pass now starts from the card's own box, so asking the ladder twice about the same content answers the
    // same thing twice. The line that cleared it late is gone with this one.
    q.style.removeProperty('margin-block-start');
    // 9.89: and the choices row's growth, for the same reason. --chgmin and chgrow were cleared only in the centering
    // block, which runs after every rung decision, so a pass measured a row the previous pass had grown. That is what
    // made the question text shrink on one open and not on the other: the same content, measured against a grown row
    // on one pass and its own row on the next, is over on one and fits on the other, so shrinkText stops at 37 px on
    // the first open and never shrinks at all on the re-open. The type is the one thing on this card a player reads;
    // it may not depend on which pass ran last.
    q.style.removeProperty('--chgmin');
    {
      const chTop = q.querySelector('.ch');
      if (chTop) chTop.classList.remove('chgrow');
    }
    // 9.89: and qshort, which is the same fault a third time. qshort makes the card take its content's height, so a
    // pass that inherited it measured a card that cannot overflow, took no rung, and then cleared the class in the
    // centering block - leaving the next pass to measure the stretched card and shrink the type. Cleared here, every
    // rung decision in a pass is taken against the same box: the card as the stage lays it out.
    q.classList.remove('qshort');
    q.classList.remove('qc');
    // 9.97: the air a scrolling card keeps above its footer is written here, on the last content block, and cleared
    // at the top of every pass with the other pass-local state. Why here and not in the stylesheet: the last block of
    // a card is not always the choices row (some cards end in .chcnt), and a rule keyed on one block left those cards
    // with 1.25 px of air while the rest got 12. A reserve written from the drawn children covers every shape, once.
    {
      const foot = ['.btns.ansrow', '.lfp', '.btns.act', '.qspacer'];
      for (const el of q.children) if (!foot.some((s) => el.matches(s))) el.style.removeProperty('margin-block-end');
    }
    hintMore(q.querySelector('.hintbox'));
    const qn = q.querySelector('.qn2');
    if (qn) {
      if (!qn.dataset.full) qn.dataset.full = qn.textContent;
      qn.textContent = qn.dataset.full;
    }
    const overPx = () => qOver(q);
    const over = () => overPx() > 1;
    // the ladder, in the one order that is allowed: the gaps and the type already gave way in CSS, so what is
    // left is the number line going compact, then the text, then the picture, and only then a scroll.
    // 9.80: the compact form (see 64-stage-960.css) comes from need: first thing, before the number line and the text
    // give way, because it only spends padding and gaps and the lifeline row's inside.
    if (over()) q.classList.add('qc');
    if (qn && over()) qn.textContent = compactNum(qn.dataset.full);
    // 9.63: the text gives way before the card does. A 151 character question, or four long choices, used to end in
    // a card that scrolls, so the last choice sat below the fold on a phone. The text shrinks instead, down to 20 px
    // (see the 9.73 note below; it was 16 here and the doc said 20) and no further: a family reads this on a shared tablet and the reader may be a grandparent, so a choice at
    // 12 px is not a choice, it is a squint. Only the text moves. The card, the header, the timer and the bars keep
    // their size, because scaling a block to fit is what drew the winner title at 17 px in 9.62. Whatever still
    // does not fit at 16 px takes the next rung of the ladder.
    const qtx = q.querySelector('.qtext'),
      chEl = q.querySelector('.ch'),
      chBoxes = chEl ? Array.prototype.slice.call(chEl.children) : [],
      chCnt = q.querySelector('.chcnt');
    if (qtx) qtx.style.removeProperty('font-size');
    chBoxes.forEach((b) => b.style.removeProperty('font-size'));
    if (chEl) {
      chEl.classList.remove('chscroll');
      chEl.style.removeProperty('max-height');
    }
    if (chCnt) chCnt.textContent = '';
    // a card that has not been laid out yet reports no overflow at all (or a fake one), and a size chosen then would
    // stick for the whole question. The rAF pass and the picture pass both call back here once there is a layout.
    const laid = q.clientHeight > 40;
    // the picture gives way before the type does: 9.60 made the media row the one elastic row, so the answers and the
    // question keep their size and the picture leaves. Taking the text first shrank a picture question's question to
    // 18 px at 360x640 to keep a picture that was about to leave anyway (t559 caught it).
    // 9.95 build 1007: READ THIS BEFORE TOUCHING THE FIT LADDER. Two notes from a night of chasing this class.
    // (1) THE picthumb STATE ABOVE 480 PX IS THE FIRST THING TO RE-TEST AFTER ANY CHANGE TO THESE RULES. It is the state
    //     where the card could not hold its picture, and it has broken twice by looking fine on a fresh deal.
    // (2) THE TRIGGER IS .pics.one ON PURPOSE, AND THE HIDING RULE IS SCOPED THE SAME WAY. The stylesheet hides an escaped
    //     picture only under .pics.one (64-stage-960.css, 9.91 and the 1006 block), so a multi-picture card never receives
    //     this class and never needs that hiding. If the trigger is ever widened to .pics.multi, the hiding rule has to be
    //     widened with it the same day: a card marked picthumb with its pictures still drawn pushes its own صح/غلط bar off
    //     the screen, and the page does not scroll to reach it.
    if (over() && q.querySelector('.pics.one')) q.classList.add('picthumb');
    // 9.73: the floor is 20 px, and it is the only floor. 9.63 wrote 16 here and argued for it; the header of
    // 64-stage-960.css and t559's own assertion both said 20, and the three lived together for days with nothing
    // forcing them to meet. 20 wins on who reads it: this is played with family, including older people, on phones,
    // and the text is the one thing on this screen that cannot be traded for fit. A card that scrolls is an
    // annoyance; 16 px Arabic is a reason to stop playing. The ladder still ends in a scroll, which is the right trade.
    if (laid && over()) shrinkText(qtx ? [qtx] : [], overPx, 20);
    if (laid && over()) shrinkText(chBoxes, overPx, 20);
    if (over()) chScroll(chEl, chBoxes, chCnt, overPx);
    if (over()) q.classList.add('cardscroll');
    // 9.97: a card that scrolls keeps 12 px of air between its last line and the answer row, so the last thing a
    // player reads is not touching the row it is about to press. Measured before this: 1.25-1.94 px, systematically,
    // because the footer rows are sticky and keep their own flow place. The reserve is written on whichever block is
    // last and drawn, so it does not depend on the card's shape, and it is scoped to cards that already scroll, so a
    // card that fits neither grows nor starts scrolling.
    // the test is the measured overflow, not the class: a card can take the scroll rung later in the ladder (or on a
    // later pass), and a reserve keyed on the class alone left those cards at 4 px of air while the rest got 13.
    if (q.scrollHeight - q.clientHeight > 6) {
      const foot2 = ['.btns.ansrow', '.lfp', '.btns.act', '.qspacer'];
      let lastEl = null;
      for (const el of q.children) {
        if (foot2.some((s) => el.matches(s))) continue;
        if (!el.offsetHeight) continue;
        lastEl = el;
      }
      if (lastEl) lastEl.style.marginBlockEnd = '12px';
    }
    // 9.82: a scrolling card pins the lifeline row above the act row and moves the overflow cue to the row's top
    // edge (see 64-stage-960.css and 42-question-r4.css). Both offsets are read from the drawn boxes, not guessed:
    // --lfpin is the bar's height plus 8 px of air, --cueb is that plus the row's own height. The card's padding
    // below the bar is in the measurement, so the pin holds at every size and in the row layout.
    {
      const actEl = q.querySelector('.btns.act'),
        lfpEl = q.querySelector('.lfp'),
        ansEl = q.querySelector('.btns.ansrow');
      if (actEl) {
        // 9.83: the footer is three rows, so every offset comes from the rows' own drawn heights. 9.82 measured
        // the bar's offset from the card's bottom edge, and that number stops being the bar's height the moment
        // the bar is already pinned from the previous pass: on the second question of a sweep it read 184 px for a
        // 44 px bar. Heights do not depend on where the row is drawn, so they are what gets measured here.
        const actH = Math.round(actEl.getBoundingClientRect().height);
        const lfpH = lfpEl ? Math.round(lfpEl.getBoundingClientRect().height) : 0;
        const ansH = ansEl ? Math.round(ansEl.getBoundingClientRect().height) : 0;
        // 9.85: the band's air is a variable now, because one rung of the ladder needs it. The gaps are 8 px
        // everywhere and always, except in the single case where a card with a hint open has overflowed every other
        // rung: there the band tightens to 0 and the 16 px it gives back is what lets the hint clear the footer
        // without cutting it below two lines. Closing the hint or fitting the card recomputes this on the next pass,
        // so the air comes straight back.
        const setBand = (gap) => {
          const band = actH + gap;
          q.style.setProperty('--lfpin', band + 'px');
          q.style.setProperty('--anspin', band + lfpH + gap + 'px');
          q.style.setProperty('--cueb', band + lfpH + gap + ansH + 'px');
        };
        setBand(8);
        q.style.removeProperty('--footpad');
        // 10.0 (1048): THE PANEL NEVER PUSHES A CONTROL OFF THE CARD. 1047 ends the reveal at the footer, which is right
        // for every panel that fits the window; c19-0115's panel is 248.6 px in a 212.2 px window, so 1046's top-align
        // rule left the lifeline row below the card's edge and inside the action bar's band at rest - a tap at y=550
        // across that row returns «صح» and scores the question. The cap is the window itself: room is what is left
        // between the header's bottom plus 6 and the bar's drawn top minus 8, after the footer's own stack and the
        // panel-to-answer gap are taken out. It engages only when the panel's content is taller than that room, so a
        // panel that fits is never clipped (1042's complaint about the old fixed 3-4 line cap), and it is derived from
        // the drawn boxes, never from the panel's own capped position - the cap is removed before the gap is measured,
        // or the pass would compute a bigger room on its second run and remove the cap it had just written.
        // 9.84: the revealed answer is a fixed bottom sheet with a fixed 96 px reserve, but the act row it has to clear
        // rides at the bottom of the card and moves with the card's height. On a picture question at 393x867 the sheet
        // was drawn 96 to 161 px above the screen bottom while the act row sat at 143 to 212, so صح and غلط were
        // painted over the answer and only a sliver of it showed between them. The offset now comes from the act row's
        // own drawn top, so the sheet sits above it at every size. The lifeline row is above the act row, so the offset
        // is taken from whichever of the two is highest: the sheet must clear the whole footer band, not just صح/غلط.
        const shEl = q.querySelector('.box.answer.rev');
        const bandTopEl = lfpEl || actEl;
        if (shEl)
          q.style.setProperty('--ansb', Math.round(window.innerHeight - bandTopEl.getBoundingClientRect().top + 8) + 'px');
        else q.style.removeProperty('--ansb');
        // 9.86: the sheet is fixed above the footer band and reserves nothing, so on a card that does not scroll it is
        // painted over what sits above the band. On a picture question that was the picture row: at 360x640 the sheet
        // ran 435 to 500 over a row at 393 to 489, so 54 of the row's 96 px were behind the answer. The content now
        // reserves the sheet's own height, and the room comes from the stem, which steps down on a picture card.
        if (shEl) q.style.setProperty('--ansreserve', Math.round(shEl.getBoundingClientRect().height) + 'px');
        else q.style.removeProperty('--ansreserve');
        // 9.86: the band's air comes back the moment the card fits, whatever the rung above did on this pass.
        if (q.scrollHeight - q.clientHeight <= 1) setBand(8);
        // 9.85: a long hint at rest was drawn under the footer. The hint box is capped at four lines and scrolls
        // inside itself, but on a card that still overflows the cap is too tall for the room above the band, so its
        // last lines sat behind «اظهر الإجابة»: 31.1 px at 320x568 and 32.0 at 915x412, measured at rest, and the
        // card's own scroll brought it only just clear. The cap now gives back exactly the card's overflow, so the
        // box stays above the band at rest and every line is still reachable by the box's own scroll.
        const hb = q.querySelector('.hintbox');
        if (hb) {
          // 10.0 (1041): THE PANEL KEEPS ITS WHOLE CONTENT AND THE CARD SCROLLS INSTEAD. The ladder below used to shrink
          // the panel by the card's own overflow, on a card where the panel was a fixed object painted over the footer:
          // measured then, a long hint's last lines sat behind «اظهر الإجابة» by 31.1 px at 320x568. Since 10.1 the
          // panel is a FLOW row of the card - the browser does the arithmetic and the card scrolls past it - so the
          // shrink no longer protects anything, and it clips the panel's own content: measured on the served 1038 with
          // the hint open at 320x568, the panel's client height was 63 px against 307 px of content, and on the bank's
          // worst row both struck chips sat entirely below its bottom edge, invisible until someone scrolled inside a
          // 63 px box that nothing tells them scrolls. Any inline cap left from an earlier pass is removed here so the
          // panel always draws at its natural height; the band's air still gives back what it gave before.
          hb.style.removeProperty('max-height');
          if (q.scrollHeight - q.clientHeight > 1) setBand(6);
        }
        // 1048's cap goes LAST, after 1041's line above has removed any inline cap: the window is measured from the
        // rows as they are drawn on this pass, so the cap and the band agree on the same frame.
        capHintPanel(q);
      }
    }
    // 9.61: when the stage is taller than the card, the leftover goes into the four choice boxes first, up to a
    // third of their natural height (past that the choices look like banners and the question loses its weight),
    // and whatever is still left is split above and below by centering the card. A single band at the bottom of a
    // phone reads as a page that failed to finish loading.
    q.style.removeProperty('--chgmin');
    q.classList.remove('qshort');
    // 9.77: the air above the card is measured from zero on every pass (9.89: cleared at the top of the pass now). A pass that leaves the margin from an earlier
    // one measures a card that has already been shrunk by it, finds an overflow, skips the centering block and keeps
    // the air that caused the overflow: at 320x440 and 360x440 that was 53 px of empty space above the card with the
    // lifeline row drawn under صح/غلط. Cleared here, the overflow this pass measures is the card's own, and the
    // centering below is then allowed to spend only the air that is left over.
    const ch = q.querySelector('.ch');
    if (ch) ch.classList.remove('chgrow');
    const wrap = q.parentElement;
    if (wrap && !over()) {
      const wcs = getComputedStyle(wrap);
      // 9.62: the free space starts under the teams bar, not at the top of the stage. The stage is the whole screen
      // and the bar is drawn over it, so centering against the stage put the card on top of the bar at 320x568 and
      // 915x412. Every measurement below uses this band, so nothing can be drawn over the bar.
      const sbEl = document.querySelector('.sbar');
      const wrapR = wrap.getBoundingClientRect();
      const topBound = Math.max(wrapR.top + (parseFloat(wcs.paddingTop) || 0), sbEl ? sbEl.getBoundingClientRect().bottom : 0);
      const botBound = wrapR.bottom; // the visible gap is measured to the screen's bottom edge, so the band ends there
      const avail = Math.max(0, botBound - topBound);
      const left = avail - q.getBoundingClientRect().height;
      if (left > 8 && ch) {
        const boxes = Array.prototype.slice.call(ch.children);
        if (boxes.length) {
          const nat = boxes[0].getBoundingClientRect().height;
          const grow = Math.min(left / boxes.length, nat * 0.35);
          if (grow > 1) {
            q.style.setProperty('--chgmin', nat + grow + 'px');
            ch.classList.add('chgrow');
            // growing the boxes is only allowed if the card still fits afterwards: the measurement above was taken
            // before the growth, and a grown row is exactly what puts the card back into a scroll
            if (q.scrollHeight > q.clientHeight + 1) {
              q.style.removeProperty('--chgmin');
              ch.classList.remove('chgrow');
            }
          }
        }
      }
      // the card is a stretched flex item, so it is as tall as the stage whether or not its content needs it. When
      // there is still room after the boxes have grown (or when there are no boxes to grow), the card takes its
      // content's height and centers: the bands above and below are then equal, and the bar is the card's last row.
      // If the card fills the stage on its own, the class comes straight back off.
      // a live picture row is the row that takes the stage's leftover (it is the card's elastic row), so a card
      // holding one keeps its full height: shrinking it to its content would shrink the picture with it, and the
      // picture is the thing the room is for.
      // 9.92: the box must reach its content's real bottom edge, and that edge is fractional. qOver() answers in
      // whole pixels (offsetTop and offsetHeight are integers), so a card whose last row ended 1.25 px under its own
      // box kept a box 1.25 px short and clipped the row: the playtester's 320x568 card with the choices open read
      // box 119.39-562.00, action row 513.25-563.25, min-height 0, and the same card reproduces here at 562.00 and
      // 563.25. Growing the box is allowed only into room the stage already has below the card; where there is none
      // the cardscroll cue is the answer and the row stays where the stage puts it.
      const growToContent = () => {
        const cb = q.getBoundingClientRect().bottom;
        let low = 0;
        for (const el of q.children) {
          if (!el.offsetHeight) continue;
          const b = el.getBoundingClientRect().bottom;
          if (b > low) low = b;
        }
        const frac = low - cb;
        // 9.93: THIS RETURN IS WHY THE GROWTH PATH CANNOT ANSWER A CARD THAT IS ALREADY ON ITS BAND'S BOTTOM EDGE, and
        // the next person will try the growth path first, so it is written down here rather than learned twice. When
        // there is no room below the card (botBound - cb < frac) the box cannot grow at all, and minHeight is cleared
        // at the top of every pass anyway, so a growth written by an earlier pass is discarded before the fit settles.
        // The core lane's `Math.max(qOver(q), q.scrollHeight - q.clientHeight)` here changed nothing for exactly this
        // reason. On the css-scope card at 412x915 (784.6 px box, 786 px min-height, the scroller reporting 8 px of
        // content hidden under the pinned action row) the growth had nowhere to go: the remedy there is the ladder's
        // own rung, and a rung only fires if the measurement sees those 8 px, which is the 9.93 note in qOver.
        if (frac <= 0.02 || botBound - cb < frac) return;
        q.style.minHeight = Math.ceil(q.getBoundingClientRect().height + frac) + 'px';
      };
      // 9.95 build 1002: any picture row, not only the single one. A question with two pictures (صور وكلمة) skipped
      // this branch, took qshort, and the card shrank to its content: the media row, which flexes from a basis of 0,
      // fell to its 96 px floor while the two pictures kept the 250 px their own max-height gives them, so they were
      // drawn over the question text above and the reveal pill and help row below (1280x720 and 360x640).
      const picsRow = q.querySelector('.pics');
      const picsLive = !!picsRow && picsRow.getBoundingClientRect().height > 40;
      if (picsLive) {
        q.style.removeProperty('margin-block-start');
        // 9.66: the picture row is the card's elastic row, but it carries a cap (46vh), and a row sitting on its cap
        // has stopped being elastic. The card is a stretched flex item, so its height comes from the stage and not
        // from its content: at 820x1180 with a picture question the row was on the cap at 543 px and the action bar
        // ended 95 px above the card's bottom edge, which is a band of empty card under the buttons. The cap moves
        // up by exactly the leftover, so the picture takes the slack. Nothing else about the card changes, and the
        // row only ever grows into space the card already had.
        const cap = parseFloat(getComputedStyle(picsRow).maxHeight);
        const capH = picsRow.getBoundingClientRect().height;
        const barEl = q.querySelector('.btns.act');
        if (cap > 0 && capH >= cap - 1 && barEl) {
          const slack = Math.round(q.getBoundingClientRect().bottom - barEl.getBoundingClientRect().bottom);
          if (slack > 1) picsRow.style.maxHeight = Math.ceil(cap + slack) + 'px';
        }
        growToContent();
        return;
      }
      q.classList.add('qshort');
      q.style.marginBlockStart = '0px';
      const h2 = q.getBoundingClientRect().height;
      const natTop = q.getBoundingClientRect().top;
      const left2 = avail - h2;
      if (left2 > 1) { // even 6px of slack is split evenly: a card that stops 6px short at the bottom and 0 at the top is the same hole, mirrored
        // the card is centered inside the band under the bar, and the margin is never negative: the card's top
        // clamps to the band's top, so it cannot reach the bar even when the arithmetic would put it there
        const desired = topBound + left2 / 2;
        // 9.77: the band above the card is air, and air may only be spent when the card's own content fits without it.
        // Centering put 53 px of empty space above the card at 320x440 and 360x440 while the card's rows were 44 px
        // taller than the room above the pinned act row: the lifeline row was drawn under صح/غلط, unreadable and
        // untouchable, and the scroll that reached it had the answer buttons on top of it. Measured with the margin at
        // 0 first, the air is capped at what is left after the card's own overflow, so a card that fits centers
        // exactly as before (its overflow is 0 and nothing moves) and a card that does not fit keeps its room instead.
        // 9.77: the band above the card is air, and air may only be spent while the card's own rows still fit above
        // the pinned act row. Centering put 53 px of empty space above the card at 320x440 and 360x440 while the
        // card's rows were 44 px taller than the room above صح/غلط: the lifeline row was drawn under the answer
        // buttons, unreadable and untouchable. The air is measured, then taken back by exactly as much as it pushed
        // the rows under the bar, so a card that fits keeps the centering it had (nothing under the bar, nothing
        // moves) and a card that does not fit keeps its room instead of its air.
        const underAct = () => {
          const bar = q.querySelector('.btns.act');
          if (!bar) return 0;
          const at = bar.getBoundingClientRect().top;
          let need = 0;
          for (const el of q.children) {
            if (el === bar || !el.offsetHeight) continue;
            const b = el.getBoundingClientRect().bottom - at;
            if (b > need) need = b;
          }
          return Math.max(0, Math.round(need));
        };
        const air = Math.max(0, Math.round(desired - natTop));
        q.style.marginBlockStart = air + 'px';
        const pushed = underAct();
        if (pushed > 0) q.style.marginBlockStart = Math.max(0, air - pushed) + 'px';
        // a rounded margin can leave the card's own box a pixel shorter than the rows inside it, which shows up as a
        // one pixel scroll on the card (t559 caught exactly that at 320x568 halved). The card grows to its content
        // instead: growing the box is not the same as shaving a gap, nothing outside the card moves.
        q.style.minHeight = '';
        const over = qOver(q);
        if (over > 0) q.style.minHeight = Math.ceil(q.getBoundingClientRect().height + over) + 'px';
      } else q.classList.remove('qshort');
      growToContent();
    }
  } catch (e) {}
}
// 9.63: how far the card's content reaches below the visible card, in pixels. Not scrollHeight - clientHeight: the
// action row is position:sticky, and inside a scroll container a sticky row inflates scrollHeight, so that
// subtraction reports 8 px of overflow on a card with room to spare, and once the cardscroll class is on it reports
// it forever. The flow position of the lowest child is the honest number. offsetTop is layout, not paint, so a
// sticky row that is currently stuck still reports where it would sit unscrolled, and the card is the offsetParent
// (it is position:relative), so no other box can shift the arithmetic.
function qOver(q) {
  let b = 0;
  const kids = q.children || [];
  for (let i = 0; i < kids.length; i++) {
    const el = kids[i];
    if (!el.offsetHeight) continue;
    // 9.92: AN ELEMENT THAT IS OUT OF THE FLOW HAS NO PLACE IN A FLOW MEASUREMENT. The open hint is position:fixed, and
    // offsetTop for a fixed element is its distance from its containing block, not a position in the card's column - so
    // its own box was being summed in as content. Measured at 820x1180 with the panel uncapped: the panel's term was
    // offsetTop 887 + height 178 = 1065 against a card whose clientHeight and scrollHeight are both 1059, so the card
    // read 6 px of overflow it did not have, took qc, picthumb and the scroll rung, and set the question at 20 px where
    // 46 fits. With the panel capped the same term read 883 and the card measured 0, which is why the number moved with
    // the panel's height instead of with the card's content. A fixed or absolutely positioned child contributes nothing
    // to the card's flow, so it is skipped here.
    // AND THIS IS WHY A SETTLED MEASUREMENT WILL NEVER REPRODUCE IT: by the time a settled read is taken the panel is
    // capped, its term sits below the tallest row, and qOver reads 0 in both the broken and the fixed card. The defect
    // exists only in the decision taken during the pass, when the panel was still uncapped. Measure the pass, not the
    // resting page.
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'absolute') continue;
    const x = el.offsetTop + el.offsetHeight;
    if (x > b) b = x;
  }
  b += parseFloat(getComputedStyle(q).paddingBottom) || 0;
  // 9.82: on a card that scrolls, the lifeline row is pinned above the act row, and this Chrome reports a sticky
  // child's offsetTop at its painted place (measured: the act row 442 rather than its flow 510 on a card that
  // scrolls 72 px), so the sum above read 0 px of overflow on a card with 72 px still hidden under the pinned row
  // and the "more below" cue never lit. On a scrolling card the scrollable distance is the honest number, and the
  // same distance is what the player can still bring into view. It is only used here: before the cardscroll class
  // goes on, which is when the fit ladder measures, the sum above is unchanged.
  if (q.classList.contains('cardscroll')) b = Math.max(b, q.scrollHeight);
  return Math.max(0, Math.round(b - q.clientHeight));
}// 9.63 (cause 2): four ~100 character ordering choices are a list, and no text size makes a list of four fit a phone
// card. The choices column becomes its own scroll area instead of the card scrolling: the question, the timer and the
// bars stay exactly where they are, the last box is left peeking so the count is visible, and a line under the column
// says how many there are. Only a column with more than two boxes takes this rung, and only when at least two taps
// fit, because a scroll window smaller than two choices is not a list, it is a sliver.
function chScroll(chEl, boxes, cnt, overPx) {
  if (!chEl || boxes.length < 3) return;
  const hNow = chEl.getBoundingClientRect().height;
  if (!(hNow > 0)) return;
  const ar = String(boxes.length).replace(/[0-9]/g, (c) => String.fromCharCode(0x660 + +c));
  if (cnt) cnt.textContent = STR('board.choices_more', { n: ar });
  const cntH = cnt ? Math.ceil(cnt.getBoundingClientRect().height) + 4 : 0;
  const room = Math.round(hNow - overPx() - cntH);
  if (room < 96) {
    if (cnt) cnt.textContent = '';
    return;
  }
  chEl.style.setProperty('max-height', room + 'px', 'important');
  chEl.classList.add('chscroll');
}
// 9.63: shrink a set of text blocks until the card stops overflowing, but never below `floor`. The blocks in a set
// share one size, because four choices at four different sizes is not a fit, it is a mistake. The height of a block
// is a whole number of lines and a line is proportional to the font size, so the estimate below lands within a line
// or two and the loop only has to settle the last few pixels.
function shrinkText(els, overPx, floor) {
  const list = (els || []).filter(Boolean);
  if (!list.length || overPx() <= 1) return;
  const fs0 = parseFloat(getComputedStyle(list[0]).fontSize) || 0;
  if (!(fs0 > floor)) return;
  const set = (fs) => list.forEach((el) => el.style.setProperty('font-size', fs + 'px', 'important'));
  // the floor is tried first: if the text cannot fit even at 16 px the caller takes the next rung, and nothing else is
  // measured. If it does fit, a bounded search finds the largest size that does.
  set(floor);
  // 9.94j: THE FLOOR IS KEPT WHEN IT DOES NOT FIX THE CARD, and this deliberately reverses 9.92 on the owner's word
  // after the measurement below. 9.92 gave the floor back when the card still overflowed at 20 px, so a question too
  // long to fit read at display size and the card scrolled anyway. That made the ladder NON-MONOTONIC: a question too
  // long to fit at the floor ended up with a BIGGER type size than a shorter one that had fitted at 22 px. Measured at
  // 820x1180, hint open, this test's own 95-character sentence repeated (page aeb3e45b, 9.94i, and the same probe after):
  //
  //   repeats   chars   9.92 rule (floor given back)   9.94j (floor kept)
  //   1         95      50.8 px   scroll 0            50.8 px   scroll 0
  //   2         190     50.8 px   scroll 0            50.8 px   scroll 0
  //   5         475     32 px     scroll 0            32 px     scroll 0
  //   10        950     22 px     scroll 0            22 px     scroll 0
  //   20        1900    50.8 px   scroll 5,038        20 px     scroll 204
  //   40        3800    50.8 px   scroll 10,605       20 px     scroll 1,014
  //
  // So the size is non-increasing and the scroll at 40 repeats falls by a factor of ten: a card that cannot fit even at
  // the floor is better off small and short to scroll than display-size and ten thousand pixels long. The card 9.92 was
  // written for is unaffected - a normal question with four long choices and a four-line hint reads the same at
  // 820x1180 and 360x640 - and the first hint open no longer leaves 120 px more card than a re-open does. t599 holds the
  // monotonicity table and t600 the realistic card, so a later fit cannot trade one of them away for the other.
  if (overPx() > 1) return;
  // 9.63: at most four steps, because every step is a layout. The first version walked one pixel at a time in both
  // directions, up to eighty reflows per call on a card that is re-fitted on every render, and t559 started timing out
  // inside the gate on a loaded machine: a fit that costs eighty layouts is not a fit, it is a stall.
  let lo = floor,
    hi = fs0,
    best = floor;
  for (let i = 0; i < 4 && hi - lo > 1; i++) {
    const mid = Math.round((lo + hi) / 2);
    set(mid);
    if (overPx() > 1) hi = mid;
    else {
      best = mid;
      lo = mid;
    }
  }
  set(best);
}
// «سؤال 5 من 42» becomes «٥/٤٢» when the room is tight: the player still knows where they are, in one short line.
function compactNum(txt) {
  const d = String(txt || '').match(/[0-9]+/g);
  if (!d || d.length < 2) return txt;
  // the Arabic-Indic digits come from their code points, not from a literal in the source: the strings gate keeps
  // every Arabic literal in the table, and a numeral table is not wording, so it is built here instead.
  const ar = (s) => String(s).replace(/[0-9]/g, (c) => String.fromCharCode(0x660 + +c));
  return ar(d[0]) + '/' + ar(d[1]);
}
function flyPts(txt, from, t) {
  if (RM()) return;
  try {
    const el = document.getElementById('sc' + t);
    if (!el || !from) return;
    const to = el.getBoundingClientRect(),
      d = document.createElement('div');
    d.className = 'fly';
    d.textContent = txt;
    d.style.cssText = `position:fixed;z-index:3000;left:${from.left + from.width / 2}px;top:${from.top}px;font-weight:900;font-size:clamp(28px,6vmin,64px);color:#f6d58f;text-shadow:0 2px 10px #000a;pointer-events:none;transition:transform .6s cubic-bezier(.23,1,.32,1),opacity .6s;direction:ltr`;
    document.body.appendChild(d);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        d.style.transform = `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px,${to.top - from.top}px) scale(.6)`;
        d.style.opacity = '.1';
      }),
    );
    setTimeout(() => d.remove(), 750);
  } catch (e) { diag('18-flow.js:480', e); }
}
