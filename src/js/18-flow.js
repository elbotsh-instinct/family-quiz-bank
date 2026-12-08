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
    h: fHead(STR('flow.how_title'), 'fHome()'),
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
  const need = ready && !BB.snap;
  const cards = CATS.map((n, c) => {
    const dis = ready && BB.snap && !bankHas(c);
    const on = A.includes(c) && !dis;
    const cnt = ready ? (dis ? STR('flow.unavailable') : catCount(c) + STR('flow.questions_suffix')) : NR() * 1 + STR('flow.per_team_suffix');
    return `<button type="button" class="ftc ${on ? 'on' : ''}" style="--h:${HUE[c % HUE.length]}" aria-pressed="${on}" ${dis || need ? 'disabled' : ''} onclick="fTog(${c})"><u>${on ? '✓' : ''}</u><span class="ic">${ICON[c] || ''}</span><b>${E(n)}</b><small>${cnt}</small></button>`;
  }).join('');
  return {
    h: fHead(ready ? STR('flow.pick_topics') : STR('flow.your_topics'), "flowGo('mode')"),
    b:
      (need
        ? `<div class="fcard1"><b>${STR('flow.first_time_title')}</b><span>${STR('flow.first_time_note')}</span>${BB.msg && !BB.ok ? `<p class="ferr">${E(BB.msg)}</p>` : ''}</div>`
        : '') +
      `<div class="ftall"><button type="button" class="flink" onclick="fAll()">${STR('flow.select_all')}</button></div><div class="ftgrid">${cards}</div>`,
    f: `<span class="fsel"><b>${A.length}</b> ${A.length === 1 ? STR('flow.topic_one') : STR('flow.topic_many')} ${STR('flow.selected')}<small>${STR('flow.questions_per_team', {n: TOT()})}</small></span><button type="button" class="fpri" ${need ? 'disabled' : ''} onclick="${ready ? "flowGo('teams')" : "W.i=0;flowGo('wiz')"}">${STR('flow.next')}</button>`,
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
        document.startViewTransition(go);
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
function fitCard() {
  try {
    const q = document.querySelector("html[data-view='q'] .q.q2");
    if (!q) return;
    q.classList.remove('picthumb', 'cardscroll');
    const qn = q.querySelector('.qn2');
    if (qn) {
      if (!qn.dataset.full) qn.dataset.full = qn.textContent;
      qn.textContent = qn.dataset.full;
    }
    const overPx = () => qOver(q);
    const over = () => overPx() > 1;
    // the ladder, in the one order that is allowed: the gaps and the type already gave way in CSS, so what is
    // left is the number line going compact, then the text, then the picture, and only then a scroll.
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
    // 9.61: when the stage is taller than the card, the leftover goes into the four choice boxes first, up to a
    // third of their natural height (past that the choices look like banners and the question loses its weight),
    // and whatever is still left is split above and below by centering the card. A single band at the bottom of a
    // phone reads as a page that failed to finish loading.
    q.style.removeProperty('--chgmin');
    q.classList.remove('qshort');
    // 9.77: the air above the card is measured from zero on every pass. A pass that leaves the margin from an earlier
    // one measures a card that has already been shrunk by it, finds an overflow, skips the centering block and keeps
    // the air that caused the overflow: at 320x440 and 360x440 that was 53 px of empty space above the card with the
    // lifeline row drawn under صح/غلط. Cleared here, the overflow this pass measures is the card's own, and the
    // centering below is then allowed to spend only the air that is left over.
    q.style.removeProperty('margin-block-start');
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
      const picsRow = q.querySelector('.pics.one');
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
    const x = el.offsetTop + el.offsetHeight;
    if (x > b) b = x;
  }
  b += parseFloat(getComputedStyle(q).paddingBottom) || 0;
  return Math.max(0, Math.round(b - q.clientHeight));
}
// 9.63 (cause 2): four ~100 character ordering choices are a list, and no text size makes a list of four fit a phone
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
