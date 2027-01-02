// Which of a card's own choices its hint names, matched whole-word so that a choice "1" does not match the "1" in
// "10". Used by the card render below to draw the choices a hint rules out while the choices themselves are hidden.
// 10.0 (1057): A HINT THAT NAMES A CHOICE BY ONE OF ITS WORDS. Whole-string matching only saw a choice when the hint wrote
// it out exactly, so «بلاش ميسي» struck nothing against «ليونيل ميسي» and 1,152 of the 2,649 hinted rows drew a chip while
// 248 more should have (1,400 - the figure moved from 1,388 when numeric tokens stopped being refused, which is the last
// thing that changed in this rule; if you change the rule, change this number with it). The rule, settled with the bank auditor against v612, has five clauses and the numbers below were
// counted over the served bank rather than quoted: normalise; drop closed-class words and clitics; require the word to be
// rare across the whole bank; require it to belong to one choice of this row; and never strike the answer.
var HINT_DF = null;  // word -> how many bank rows carry it in a choice; built once from the embedded bank
// 1086: the table is built by the first hint render today, and on a cold board that render happens while the pictures
// are still downloading. hintDfWarm() builds it early, on the picture preload's completion, so the render finds it ready
// and the CPU work never sits in front of the board's pictures. The row is synthetic: the build is the point, not the
// answer, and hintExcluded returns [] for it.
function hintDfWarm() {
  try { hintExcluded({ hint: 'x', ch: ['x'], a: 'y' }, true); } catch (e) { diag('19-board-and-turns.js:hintdfwarm', e); }
}
function hintExcluded(q, noGuard) {
  const h = ((q && q.hint) || '').trim();
  if (!h || !q || !q.ch || !q.ch.length) return [];
  // (i) NORMALISE. Harakat and tatweel off, alef variants to alef, alef maqsura to ya, ta marbuta to ha. Without this
  // «نصب» matched inside «نصبِهِ» - a diacritic is not a letter to a boundary test - and struck the right answer.
  const norm = (s) =>
    String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .toLowerCase();
  // (ii) CLITICS: و, ف and ال come off the front when two letters or more are left. Both sides of every comparison.
  const bare = (w) => {
    let x = w;
    if (x.length >= 3 && /^[\u0648\u0641]/.test(x)) x = x.slice(1);
    if (x.length >= 4 && x.slice(0, 2) === '\u0627\u0644') x = x.slice(2);
    return x;
  };
  const toks = (s) => norm(s).split(/[^0-9a-z\u0621-\u064A\u0660-\u0669]+/).filter(Boolean).map(bare);
  // (ii) CLOSED CLASS. Prepositions, conjunctions, pronouns and particles. A finite list, unlike the content words, and
  // the reason c08-0143 («ولا») and c08-0069 («على») are not strikes. Written as escapes because t552 forbids Arabic
  // outside a comment in this file and a character class is not an exemption.
  const STOP = {
    '\u0639\u0644\u0649': 1, '\u0648\u0644\u0627': 1, '\u0645\u0646': 1, '\u0641\u064A': 1, '\u0644\u0627': 1,
    '\u0645\u0627': 1, '\u0627\u0644\u0644\u064A': 1, '\u0627\u0644\u062A\u064A': 1, '\u0647\u0648': 1,
    '\u0647\u064A': 1, '\u0639\u0646': 1, '\u0627\u0644\u0649': 1, '\u0645\u0639': 1, '\u0628\u064A\u0646': 1,
    '\u0628\u0639\u062F': 1, '\u0642\u0628\u0644': 1, '\u0639\u0646\u062F': 1, '\u0643\u0627\u0646': 1,
    '\u0643\u0644': 1, '\u063A\u064A\u0631': 1, '\u062B\u0645': 1, '\u0627\u0648': 1, '\u0627\u0646': 1,
    '\u0642\u062F': 1, '\u0647\u0630\u0627': 1, '\u0647\u0630\u0647': 1, '\u0630\u0644\u0643': 1,
    '\u062A\u0644\u0643': 1, '\u0627\u0644\u0630\u064A': 1, '\u0645\u0634': 1, '\u0645\u0641\u064A\u0634': 1,
  };
  // (iii) DISTINCTIVENESS BY DOCUMENT FREQUENCY OVER ROWS OF THE WHOLE BANK. At T = 17 the bank splits 8,062 words at or
  // below against 177 above, and the ones above are exactly what this is for: خطأ 364 rows, صح 362, بن 312, بحر 111,
  // مصر 90, جبل 40, أفريقيا 35. ميسي is 15 and نوح is 12, so a name still names.
  const T = 17;
  let df = typeof HINT_DF !== 'undefined' && HINT_DF ? HINT_DF : null;
  if (!df && typeof document !== 'undefined') {
    df = Object.create(null);
    HINT_DF = df;
    try {
      // the bank the app has ALREADY parsed, not a second parse of the embedded text: re-parsing ~10 MB of JSON inside a
      // render is what delayed the first board's picture preload on 1057 and turned t551 red (dup 8: the default board's
      // pictures arrived after the recorder was installed). BB.snap is that parsed bank.
      let b = typeof BB !== 'undefined' && BB && BB.snap ? BB.snap : null;
      if (!b) {
        // 1099: this fallback is inert by design now. The page carries a version stamp, not the bank, so this parse
        // succeeds and yields an object with no cats, the loop below skips, and the hint counts stay empty - which only
        // happens when BB.snap is missing, i.e. when there is no bank at all and therefore no board to hint on. Kept as
        // a guard rather than deleted, because a page from before the extraction may still be in a device's cache.
        const el = document.getElementById('bbemb');
        b = el ? JSON.parse(el.textContent) : null;
      }
      if (b && b.cats)
        for (const c of b.cats)
          for (const lvl of ['easy', 'medium', 'hard'])
            for (const it of c[lvl] || []) {
              if (!it || !it.ch) continue;
              const seen = {};
              for (const ch of it.ch) for (const w of toks(ch)) seen[w] = 1;
              for (const w in seen) df[w] = (df[w] || 0) + 1;
            }
    } catch (e) { diag('19-board-and-turns.js:hintdf', e); }
  }
  if (!df) df = {};
  const isWord = (ch) => /[0-9A-Za-z\u0621-\u064A\u0660-\u0669]/.test(ch || '');
  // One bounded-word test, used for a whole choice and for a single word of one. Arabic glues its conjunctions on: «6 و7»
  // is two choices with a و in front of the second, and a plain word-boundary test reads that و as part of a word and
  // drops the choice. A و or ف is a boundary here when what precedes IT is a boundary too.
  const has = (text, t) => {
    const H = norm(text);
    const w = norm(t);
    let i = H.indexOf(w);
    while (i >= 0) {
      const before = i > 0 ? H[i - 1] : '';
      const after = H[i + w.length] || '';
      const conj = /[\u0648\u0641]/.test(before) && !isWord(i > 1 ? H[i - 2] : '');
      if (!isWord(after) && (!isWord(before) || conj)) return true;
      i = H.indexOf(w, i + 1);
    }
    return false;
  };
  const key = (q.a || '').trim();
  const out = [];
  const keep = (t) => {
    if (!t || out.indexOf(t) >= 0) return;
    // (v) THE KEY GUARD. The other four clauses make a wrong strike unlikely; this one makes it impossible. It is a mask,
    // not a substitute - t583 measures the invariant with the mask off, so a bank row that names its own answer still
    // shows up there instead of being quietly hidden here.
    if (!noGuard && key && t === key) return;
    out.push(t);
  };
  for (const raw of q.ch) if (has(h, (raw || '').trim())) keep((raw || '').trim());
  const row = q.ch.map((raw) => toks(raw || ''));
  const hintWords = {};
  for (const w of toks(h)) hintWords[w] = 1;
  for (let k = 0; k < q.ch.length; k++) {
    const t = (q.ch[k] || '').trim();
    if (!t || out.indexOf(t) >= 0) continue;
    const mine = row[k];
    for (const w of mine) {
      // a number is a name too: «60 مش صح» names the 60-degree choice, and the frequency test already keeps the
      // common ones out (60 sits in 26 rows, 180 in 8). Only single characters are refused.
      if (w.length < 2) continue;
      if (STOP[w]) continue;
      if ((df[w] || 0) > T) continue;
      // (iv) ROW UNIQUENESS: a word two choices of this row share names neither. This is what saves c19-0111, and it is
      // independent of the threshold.
      let shared = false;
      for (let j = 0; j < row.length && !shared; j++) if (j !== k && row[j].indexOf(w) >= 0) shared = true;
      if (shared) continue;
      if (hintWords[w] || has(h, w)) { keep(t); break; }
    }
  }
  return out;
}
function setupView() {
  return PRE === null ? flowView() : hiddenSetup();
}
function boardView() {
  // 1106: A BOARD WITH NO QUESTIONS IS NOT A BOARD. pick() reads S.used[S.turn][c][d] and topbar() reads S.lf[0], so a game
  // that starts before any bank is in hand does not render an empty grid - it throws, twice, and takes the screen with it.
  // That is exactly what happened on 1104: the boot retry held BB.fail back for 2.8 s, a game started in the window, and
  // eighteen test groups died on an undefined entry. The retry timing is fixed, but the crash was never the retry's fault:
  // any empty bank - a bad pack, a schema change, a future path that starts a game early - lands here. So the board refuses
  // to draw without one and sends the player to the card that says why, instead of throwing.
  if (typeof BB !== 'undefined' && BB && !BB.snap) {
    try { if (typeof flowGo === 'function') flowGo('topics'); } catch (e) { diag('19-board-and-turns.js:no-bank', e); }
    return `<div class="fcard1"><b>${STR('flow.first_time_title')}</b><span>${STR('flow.first_time_note')}</span>` +
      `<button type="button" class="fpri" data-fq-retry="1">${STR('flow.retry')}</button></div>`;
  }
  // The board is the last moment before a picture question can be dealt, so the round's pictures are fetched here.
  setTimeout(() => { if (typeof picWarm === 'function') picWarm(); }, 0);
  const t = S.turn,
    ch = S.changing;
  let h = toolbar() + topbar();
  h += ch
    ? `<div class="turn banner">${STR('board.pick_alt', {cat: CATS[S.cur.cat]})} <button onclick="cancelChange()" class="sm">${STR('settings.button.cancel')}</button></div>`
    : `<div class="turn">${STR('board.turn_on')} <b class="tn${t}">${bn(t)}</b> — ${E(player(t))} ${STR('board.picks')}</div>`;
  h += `<div class="fq-board-frame"><div class="board fq-board ${enter ? 'enter' : ''} ${ACT().length > 8 ? 'wide' : ''} ${NR() > 3 ? 'dense' : ''}" style="--nc:${ACT().length};--nr:${NR()}">`;
  ACT().forEach((c) => {
    const cn = CATS[c];
    const dis = ch && c !== S.cur.cat;
    h +=
      `<div class="col ${dis ? 'dim' : ''}"><div class="cat ${c === WHO ? 'who' : ''}" style="--i:${c};--h:${hueOf(c)}"><span class="ic">${iconOf(c)}</span><span>${cn}</span><i class="rm${S.used[S.turn][c].slice(0, NR()).filter((x) => !x).length ? '' : ' z'}" title="${STR('board.remaining')}">${S.used[S.turn][c].slice(0, NR()).filter((x) => !x).length}</i></div>` +
      Array.from({ length: NR() }, (_, d) => d)
        .map((d) => {
          const u = S.used[S.turn][c][d] || (ch && c === S.cur.cat && d === S.cur.d);
          const lg = u && S.log.find((x) => x.t === S.turn && x.c === c && x.d === d);
          const mk = lg
            ? lg.ok
              ? '<span class="mk okm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.500l5 5L20 6.500"/></svg></span>'
              : '<span class="mk nom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></span>'
            : '';
          return `<button class="tile d${d} ${u ? 'used' : ''}${lg ? (lg.ok ? ' won' : ' lost') : ''}" style="--i:${ACT().indexOf(c) + d * 3 + 2}" ${u || dis ? 'disabled' : ''} onclick="tileTap(${c},${d})">${u ? mk + (lg && lg.p != null ? '<small class="pn">' + E(String(lg.p)) + '</small>' : '') : BASE[d]}</button>`;
        })
        .join('') +
      '</div>';
  });
  enter = false;
  // 1110: the board's overflow cue. It is a sibling AFTER the board so the band it takes is below the grid, never over
  // a tile; fqBoardCue() (18b-mode-board.js) sets .fq-board-x on the board from the measured overflow and the CSS shows
  // this element only then.
  return h + '</div></div><div class="fq-board-cue" aria-hidden="true"></div>';
}
const IPAU =
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  IPLY =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  IRST =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg>';
// THE OPTION ORDER (9.52). The bank is skewed: of the 1793 items that carry four options with the answer
// among them, 598 put the correct answer in the first slot, and the 24 newest items are all in the first
// slot. A fixed order therefore shows the right answer first about a third of the time whenever the choices
// lifeline is used. So the four options are drawn in a fresh order for every question, once, and kept on the
// question itself: a re-render, the timer, the answer reveal or an undo must never move them under the
// players' eyes. The correct answer is still matched by its text, never by its position.
function optPerm(n) {
  const a = [];
  for (let i = 0; i < n; i++) a.push(i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const x = a[i];
    a[i] = a[j];
    a[j] = x;
  }
  return a;
}
function optOrder(c, q) {
  const ch = (q && q.ch) || [];
  const k = ch.length + '|' + ch.join('\u0001');
  if (!c.ord || c.ord.k !== k) c.ord = { k: k, v: optPerm(ch.length) };
  return c.ord.v;
}
// 10.0 (1039): DENSE INK GETS ITS OWN LEADING. A stem carrying Arabic combining marks (the tashkeel range), the
// superscript alef or the ﷺ mark stacks glyph ink far above and below a 20 px em, so at the bank-wide 1.6 leading those
// rows still closed their line gap - measured whole-bank at 320x568, eight rows stayed negative, worst -3.8 px, six of
// them history stems carrying «أُعدم / أُغتيل / أُطيح» and two vocalised grammar stems. Length already has its classes
// (tl1 above 90 characters, tl2 above 140); this is density, and it is chosen from the stem's own characters at render
// time, not measured. A host's own questions get the same treatment, which is the point: a medical stem carries tashkeel
// exactly where the ink is tallest.
const denseStem = (s) => /[\u064B-\u065F\u0670\u06D6-\u06ED\uFDFA]/.test(String(s || ''));
function qView() {
  const c = S.cur,
    q0 = S.bank[c.team][c.cat][c.d],
    q = c.alt && q0.alt ? q0.alt : q0,
    at = c.team,
    who = c.cat === WHO,
    l = S.lf[c.team];
  const ch = c.chal;
  // 10.3 (1068): TWO OPTIONS OR FEWER ARE THE QUESTION, NOT A LIFELINE'S PRIZE. A «صح أم خطأ» row carries its two
  // options in its own stem («عاصمة مصر هي القاهرة») and a «من أنا» row carries none, so the choices lifeline on those
  // rows sold the player back what the card already said and halved the card for it: measured on the served 1067 at
  // 320x568, c10-0001 drew a live choices tile, took 10 points to 5, and «revealed» «أ) صح  ب) خطأ» under a question that
  // had just read «صح أم خطأ؟». 682 of the bank's 5,698 rows are two options or fewer (357 with two, 325 with none), so
  // this is a fifth of the game. On those rows the options are now drawn free with the question and the choices tile is
  // not drawn at all - absent, not greyed, the way «من أنا» already omits it, because the bar is where a team reads its
  // budget and a dead tile there buys an argument at the table. The row keeps its other two tiles, so the bar still
  // holds its shape and the hint's «مش متاح» on the same row still says what it said.
  const freeCh = !who && Array.isArray(q.ch) && q.ch.length > 0 && q.ch.length <= 2;
  let h = toolbar() + topbarSlim();
  const dots = Array.from({ length: NR() }, (_, i) => `<i class="${i <= c.d ? 'on' : ''}"></i>`).join('');
  const whoTxt =
    ch === 2
      ? `<span class="chb">${STR('board.challenge_badge')}</span> ${STR('board.answers')} <b>${bn(1 - at)}</b>`
      : ch === 1
        ? `${STR('board.answer_of')} <b>${bn(at)}</b> ${STR('board.wrong')}`
        : `${STR('board.answers')} <b>${bn(at)}</b> <span class="pn2">(${E(c.who || player(at))})</span>`;
  // 9.61: the chip that opens a picture is a child of the card, not of the who line, so the header grid can give
  // it a cell of its own. Laid over the header it cost nothing in height but another element owned the point at
  // its centre, and a tap there never reached it.
  // 9.78: a card drawn a second time (the category splash draws it again about a second after the first) used to
  // put the chip back with no src and wait for a timer to copy it in, so one frame showed the waiting state with
  // the thumbnail already known. When the picture's url is already there the thumbnail is drawn with it.
  const chipSrc = q.imgs && q.imgs.length && typeof PIC !== 'undefined' && PIC.urls && PIC.urls[q.imgs[0]] ? ` src="${PIC.urls[q.imgs[0]]}"` : '';
  const chip = q.imgs && q.imgs.length
    ? `<button type="button" class="pictap" data-pid="${E(q.imgs[0])}" aria-label="${STR('pictures.tap')}" title="${STR('pictures.tap')}"><img class="pthmb" alt="" aria-hidden="true"${chipSrc}><span class="ptx">${STR('pictures.chip')}</span><span class="pty">${STR('pictures.tap')}</span></button>`
    : '';
  h += `<div class="q q2${c.hint ? ' qhint' : ''} t${ch === 2 ? 1 - c.team : c.team}"><div class="qtop"><div class="qm"><span class="cb">${CATS[c.cat]}</span><span class="dd" role="img" aria-label="${dnl(c.d)}">${dots}</span><span class="wh">${whoTxt}</span></div><div class="qside"><div class="pts">${ptl(ch ? c.cp : pts())}${c.halved || c.hint ? `<small>${c.halved ? STR('board.choices_suffix') : ''}${c.halved && c.hint ? ' +' : ''}${c.hint ? STR('board.hint_suffix') : ''}</small>` : ''}</div><div class="tw2"><div class="ring" id="tw"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle id="bar" class="fg" cx="60" cy="60" r="54"/></svg><div id="tm" class="num"></div></div><div class="tctl"><button id="tg" type="button" class="ib" onclick="tToggle()"></button><button type="button" class="ib" aria-label="${STR('board.restart_timer')}" title="${STR('board.restart_timer')}" onclick="tStart();paintTimer()">${IRST}</button></div></div></div></div>${chip}<div class="qn2">${STR('flow.progress', {i: Math.min(2 * TOT(), S.log.length + 1), n: 2 * TOT()})}</div><div id="tz" class="tz">${STR('board.time_up')}</div>`;
  if (who) {
    h += `<div class="text qtext">${STR('board.who_prefix')} ${E(q.q)}</div>`;
    for (let i = 0; i <= c.stage; i++)
      h += `<div class="clue"><small>${STR('flow.clue_label', {n: i + 1})}</small>${E(q.clues[i] || '—')}</div>`;
    h += `<div style="color:#94a3b8">${STR('board.points_if_now')} ${WP[c.d][c.stage]}</div>`;
  } else {
    h +=
      (q.ty ? `<div class="tyb">${TYL[q.ty]}</div>` : '') +
      `<div class="text qtext tl${q.q.length > 140 ? 2 : q.q.length > 90 ? 1 : 0}${denseStem(q.q) ? ' tld' : ''}">${q.q.trim() ? E(q.q) : ''}</div>` +
      (typeof qPics === 'function' ? qPics(q) : '') +
      (q.it && q.it.length
        ? `<div class="its">${q.it.map((x, i) => `<span>${q.ty === 'ord' ? '' : ''}${E(x)}</span>`).join('')}</div>`
        : '');
    if (c.halved || freeCh)
      h += q.ch.length
        ? `<div class="ch">${optOrder(c, q).map((j, i) => `<div style="--k:${i}">${STR('board.alphabet')[i] || ''}) ${E(q.ch[j])}</div>`).join('')}</div><div class="chcnt"></div>`
        : '<div class="box">' + STR('board.read_choices') + '</div>';
    if (c.hint && !c.hintShut) {
      // 10.0: A HINT THAT NAMES CHOICES MUST LET THE PLAYER SEE THEM. The choices are not drawn until the choices
      // lifeline is bought, so a hint reading «بلاش X وبلاش Y» named two things that were not on the screen. Over the
      // served bank (v612, 5,763 rows) 2,649 rows carry a hint, 1,152 of them name at least one of their own choices
      // and 1,033 name two - counted by running this file's own hintExcluded over bank.json, which is the same figure
      // an independent matcher reached on the served page. An earlier version of this comment said 1,176: that was a
      // number from before the conjunction fix, never re-counted, and a stale figure in a comment becomes a fact the
      // next time somebody quotes it. The ones a hint names are now drawn inside the hint box, struck through, and only
      // while the choices are still hidden - the choices lifeline keeps buying the other two, so nothing is given away.
      // THE BANK INVARIANT THIS RESTS ON: no hint names its own row's answer, so the strike-through can never draw a
      // line through the right one. t583 asserts it over the bank on every run.
      const hx = c.halved || freeCh ? [] : hintExcluded(q);
      h += `<div class="box hintbox flow" tabindex="0"><i class="hintfade htop" aria-hidden="true"></i><span class="hinttx">${E(q.hint || STR('board.give_hint'))}</span>${hx.length ? `<span class="hintx">${hx.map((x) => `<s>${E(x)}</s>`).join('')}</span>` : ''}<i class="hintfade" aria-hidden="true"></i></div>`;
    }
  }
  h += ch
    ? ''
    : `<div class="btns ansrow">${c.ans ? `<div class="box answer rev" style="margin:0">${STR('display.answer_prefix')}${E(q.a || '—')}${q.ex ? `<div class="exn">${E(q.ex)}</div>` : ''}</div>` : `<button class="ans2" onclick="toggleAns()">${ico('lock')} ${STR('board.reveal_answer')}</button>`}</div>`;
  if (ch);
  else {
    const LK = (dis, fn, ic, nm, sub, left, st) =>
      `<button type="button" class="lfk ${st}" ${dis ? 'disabled' : ''} onclick="${fn}"><i>${ic}</i><b>${nm}</b><small>${sub}</small><em>${st === 'on' ? (left > 1 ? '×' + left : '') : st === 'act' ? STR('board.lf.running') : st === 'na' ? STR('board.lf.na') : STR('board.lf.used')}</em></button>`;
    const I1 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
      I2 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
      I3 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';
    h +=
      // 9.83: a spacer between the scrolling content and the footer. The footer's drawn band is 132 px but the card
      // gave the content only 126 px of scroll, so the last choice kept 6 px of itself under the answer row at
      // 320x568 at full scroll. A margin on a sticky row does not move the scroll extent (Chrome reports a sticky
      // child at its painted place), so the room has to be a real element in the flow. Zero height unless the card
      // scrolls; see 64-stage-960.css.
      '<div class="qspacer"></div><div class="lfp"><div class="lfrow">' +
      (who || !(Array.isArray(q.ch) && q.ch.length > 2)
        ? ''
        : LK(
            // 1024: off when the question has no options to reveal, the way the hint tile is off when it has no text.
            l.ch < 1 || c.halved || !hasChoices(),
            'askLf(0)',
            I1,
            STR('lf.choice'),
            STR('board.lf.choices_sub'),
            l.ch,
            // 10.0 (1035): the three states the hint tile got in 1034, in the same order and for the same reason. 'off'
            // is a lifeline this team spent and is honest about it; 'na' is a row with nothing to sell, which used to
            // claim «اتستخدم» on a player who had never had it. Spent is checked before unsellable on purpose: when
            // both are true the corner describes what happened to the team, not what the row could offer.
            c.halved ? 'act' : l.ch < 1 ? 'off' : !hasChoices() ? 'na' : 'on',
          )) +
      (who || !!q.ty
        ? ''
        : LK(
            // 9.87: once the hint is bought the button stops being a lifeline and becomes a toggle for text the player
            // has already paid for. The points stay deducted and the counter stays at 0; only the panel's visibility
            // changes, so the player can look at the four options and the hint in turn.
            // 9.90: a question with no hint text cannot sell one. The chip used to stay live and answer the tap with a
            // toast («مفيش تلميح على السؤال ده»), which spent a tap to say nothing on 72.9% of the bank. It now reads
            // as off, the way a spent lifeline already reads, and askLf(1) keeps its own guard for the keyboard path.
            c.hint ? false : l.hint < 1 || !hasHint() || noHintCat(c),
            c.hint ? 'hintToggle()' : 'askLf(1)',
            I2,
            STR('lf.hint'),
            STR('board.lf.hint_sub'),
            l.hint,
            // 10.0 (1034): THREE STATES, NOT TWO. 'off' means the player spent this lifeline and is honest; 'na' means
            // this row has nothing to sell and says «مش متاح» rather than «اتستخدم». The tile keeps its slot, its size
            // and its position - the row is muscle memory by now - and only the word in the corner changes.
            c.hint
              ? c.hintShut
                ? 'on'
                : 'act'
              : l.hint < 1
                ? 'off'
                : !hasHint() || noHintCat(c)
                  ? 'na'
                  : 'on',
          )) +
      LK(
        !canChange(),
        'change()',
        I3,
        STR('lf.change_question'),
        STR('board.lf.change_sub'),
        canChange() ? 1 : 0,
        canChange() ? 'on' : 'off',
      ) +
      '</div></div>';
  }
  h +=
    ch === 1
      ? `<div class="box" style="margin:0">${STR('board.challenge_note', {n: c.cp})}</div><div class="btns act"><button class="ok" onclick="startChal()">${STR('board.challenge_team', {team: bn(1 - at)})}</button><button class="no" onclick="skipChal()">${STR('board.no_challenge')}</button></div></div>`
      : ch === 2
        ? `<div class="btns act"><button class="ok" onclick="chalRight()">${STR('board.right_points', {n: c.cp})}</button><button class="no" onclick="chalWrong()">${STR('mini.answer.wrong')}</button></div></div>`
        : `<div class="btns act"><button class="ok" onclick="award()"${countLocked() ? ' disabled' : ''}>${STR('board.right_points', {n: pts()})}</button><button class="no" onclick="wrong()"${countLocked() ? ' disabled' : ''}>${STR('mini.answer.wrong')}${who && c.stage < 2 ? STR('board.next_clue') : ''}</button></div></div>`;
  return h;
}
function statsHTML(w) {
  return (
    '<div class="stats">' +
    [0, 1]
      .map((t) => {
        const L = S.log.filter((x) => x.t === t),
          cat = ACT().map((c) => ({
            n: CATS[c],
            c,
            p: L.filter((x) => x.c === c).reduce((a, x) => a + x.pts, 0),
            ok: L.filter((x) => x.c === c && x.ok).length,
          }));
        const best = cat.slice().sort((a, b) => b.p - a.p || b.ok - a.ok)[0],
          mx = Math.max(1, ...cat.map((x) => x.p));
        const pl = S.pl[t].map((_, i) => {
          const P = L.filter((x) => x.p === pn(t, i));
          return {
            n: pn(t, i),
            p: P.reduce((a, x) => a + x.pts, 0),
            ok: P.filter((x) => x.ok).length,
            tot: P.length,
          };
        });
        const top = Math.max(1, ...pl.map((x) => x.p));
        return `<div class="st t${t}"><h4><b class="rk" aria-hidden="true">${t === w ? 1 : 2}</b> <bdi>${bn(t)}</bdi>: ${S.score[t]}</h4><div class="stb">${best && best.p > 0 ? `<div class="best">${STR('board.best_category', {name: best.n, points: ptl(best.p)})}</div>` : ''}<table>${pl.map((x) => `<tr><td>${E(x.n)}<div class="bar2"><i style="width:${(x.p / top) * 100}%"></i></div></td><td>${x.ok}/${x.tot}</td><td>${x.p}</td></tr>`).join('')}</table><div class="chips">${cat.map((x) => `<span>${x.n} <b>${x.p}</b></span>`).join('')}</div></div></div>`;
      })
      .join('') +
    '</div>'
  );
}
function hlHTML() {
  try {
    const m = {};
    S.log.forEach((x) => {
      const k = x.t + '|' + x.p;
      m[k] = (m[k] || 0) + x.pts;
    });
    const e = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    let h = '';
    if (e && e[1] > 0) {
      const [t, nm0] = e[0].split('|');
      h += `<div><small>${STR('board.best_player')}</small><b>${E(nm0)}</b><em>${bn(+t)} · ${ptl(e[1])}</em></div>`;
    }
    const f = S.log.filter((x) => x.ok && x.s > 0).sort((a, b) => a.s - b.s)[0];
    if (f)
      h += `<div><small>${STR('board.fastest_answer')}</small><b>${E(f.p)}</b><em>${Math.round(f.s)} ${STR('board.seconds')} · ${CATS[f.c]}</em></div>`;
    return h ? '<div class="hl">' + h + '</div>' : '';
  } catch (e) {
    return '';
  }
}
// Winner screen art: drawn trophy with soft light rays, and a small crown
function trophySVG() {
  return `<svg class="trsvg" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="tgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#f2b73a"/><stop offset="1" stop-color="#b9780f"/></linearGradient><linearGradient id="tgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4a2b"/><stop offset="1" stop-color="#3c2814"/></linearGradient><radialGradient id="tgR" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd35e" stop-opacity=".55"/><stop offset="1" stop-color="#ffd35e" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="58" r="58" fill="url(#tgR)"/><g class="rays" fill="#ffd35e" opacity=".16"><path d="M60 58L52 0h16zM60 58L104 12l8 10zM60 58L120 52v14zM60 58L104 104l-8 10zM60 58L68 120H52zM60 58L16 104l-8-10zM60 58L0 66V52zM60 58L16 12l8-10z"/></g><path d="M28 24c-14 0-18 14-12 24s16 12 22 12M92 24c14 0 18 14 12 24s-16 12-22 12" fill="none" stroke="url(#tgG)" stroke-width="7" stroke-linecap="round"/><path d="M30 18h60c0 30-4 50-18 58-4 2-6 4-6 8H54c0-4-2-6-6-8C34 68 30 48 30 18z" fill="url(#tgG)"/><path d="M40 24c0 22 4 36 12 44" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/><path d="M60 32l5 10 11 1.6-8 7.8 1.9 11L60 57l-9.900 5.200 1.900-11-8-7.800 11-1.600z" fill="#fff6cf" opacity=".9"/><rect x="54" y="84" width="12" height="12" fill="url(#tgG)"/><rect x="38" y="96" width="44" height="12" rx="4" fill="url(#tgB)"/><rect x="38" y="96" width="44" height="3" rx="1.500" fill="#fff" opacity=".2"/><rect x="46" y="100" width="28" height="4" rx="2" fill="#ffd35e" opacity=".8"/><g fill="#fff"><circle class="trsp" cx="22" cy="20" r="2.600" style="--d:0s"/><circle class="trsp" cx="100" cy="30" r="2.200" style="--d:-1.100s"/><circle class="trsp" cx="14" cy="70" r="1.800" style="--d:-2.200s"/><circle class="trsp" cx="108" cy="78" r="2.400" style="--d:-.6s"/><circle class="trsp" cx="76" cy="8" r="1.800" style="--d:-1.700s"/></g></svg>`;
}
const crownSVG = () =>
  `<svg class="crsvg" viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true"><path d="M3 18l-1-11 5.500 4L12 4l4.500 7L22 7l-1 11z" fill="#ffd35e" stroke="#7a5200" stroke-width="1.200" stroke-linejoin="round"/><rect x="3" y="19" width="18" height="2.400" rx="1" fill="#b8860b"/></svg>`;
function overView() {
  const s = S.score;
  let w = s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1;
  if (w === null)
    return (
      toolbar() +
      topbar() +
      `<div class="over"><div class="trophy">${ico('scale')}</div><div class="big">${STR('board.tie')}</div><div class="tie"><span class="tfull">${STR('board.tie_note')}</span><span class="tshort">${STR('board.tie_short')}</span></div><div class="btns"><button class="ok tieb t0" onclick="tieWin(0)">${bn(0)}</button><button class="ok tieb t1" onclick="tieWin(1)">${bn(1)}</button></div></div>`
    );
  return (
    toolbar() +
    topbar() +
    `<div class="over res"><div class="trophy">${trophySVG()}</div><div class="wlab">${STR('board.winner')}</div><div class="big">${bn(w)}</div><div class="resline"><span class="rl t0">${bn(0)}</span><b>${s[0]}</b><span class="rlsep">—</span><b>${s[1]}</b><span class="rl t1">${bn(1)}</span></div><div class="podium"><div class="pd p2"><span>${bn(1 - w)}</span><b data-n="${s[1 - w]}">${s[1 - w]}</b><em>2</em></div><div class="pd p1"><span>${crownSVG()} ${bn(w)}</span><b data-n="${s[w]}">${s[w]}</b><em>1</em></div></div>${hlHTML()}<button type="button" class="detbtn" aria-expanded="false" aria-controls="detbody" >${STR('board.details')}</button><div class="detbody" id="detbody"><button type="button" class="detclose" aria-label="${STR('board.details_close')}" title="${STR('board.details_close')}" >✕</button><div class="final">${S.tiebreak != null ? STR('board.after_tiebreak') : ''}${S.pl[w].map((_, i) => E(pn(w, i))).join(' · ')}</div>${statsHTML(w)}</div><div class="foot"><button onclick="confetti()" class="sm">${ico('party')} ${STR('board.confetti')}</button><button onclick="playAgain()" class="sm">${ico('replay')} ${STR('board.play_again')}</button><button onclick="toHome()" class="sm">${STR('board.back_to_setup')}</button>${CFG.wh ? '<button onclick="wheelOpen()" class="sm fq-wh-btn">' + STR('settings.wheel.title') + '</button>' : ''}</div></div>`
  );
}
// 9.67: the winner screen's detail (the per-player rows, the category chips and the best category) is folded behind
// one row, closed by default. The screen is a result sheet the family reads for a few seconds, and at phone sizes the
// detail alone was taller than the screen: at 320x568 the page was 1221 px for a 568 px screen, and the sticky footer
// sat on top of the bottom team card. The panel is drawn over the screen instead of pushing it, so opening the detail
// never grows the page and never hides a row behind the buttons; the detail scrolls inside the panel, and the panel
// closes with its own button.
function detToggle(force) {
  try {
    const o = document.querySelector('.over.res');
    if (!o) return;
    const on = typeof force === 'boolean' ? force : !o.classList.contains('detopen');
    o.classList.toggle('detopen', on);
    // 9.67: the app root is .wrap with position relative and z-index 1, so nothing inside it can paint over the
    // confetti layer, which is fixed at z-index 50 as a sibling of .wrap. Raising the panel's own z-index was a no-op
    // for exactly that reason. While the details are open the root goes to 60 and the squares fall behind the sheet.
    document.body.classList.toggle('detopen', on);
    const btn = o.querySelector('.detbtn');
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    const body = o.querySelector('.detbody');
    if (body && on) body.scrollTop = 0;
  } catch (e) { diag('19-board-and-turns.js:detToggle', e); }
}
// 9.67: the sheet's two controls are wired by one delegated listener, not by inline handlers. The winner template is a
// string that re-renders on every render(), so binding the two elements would either double-bind or need re-binding;
// a listener on the document cannot do either, and it adds nothing to the inline handler list (t520). detToggle stays
// the one function that owns the sheet.
document.addEventListener('click', (e) => {
  try {
    const el = e.target && e.target.closest ? e.target.closest('.over.res .detbtn, .over.res .detclose') : null;
    if (!el) return;
    detToggle(el.classList.contains('detclose') ? false : undefined);
  } catch (err) { diag('19-board-and-turns.js:detClick', err); }
});
function playAgain() {  ask(STR('board.new_round_confirm'), STR('board.new_round_yes'), () => {
    tStop();
    for (const k of [
      'used',
      'score',
      'lf',
      'turn',
      'cur',
      'log',
      'hist',
      'tiebreak',
      'w3',
      'changing',
      'nxt',
    ])
      delete S[k];
    S.log = [];
    S.hist = [];
    S.view = 'setup';
    save();
    start();
  });
}
// The question card scrolls inside itself when it is taller than the room between the header and the action bar.
// When something is below the fold the card says so (a fade and an arrow), so a hidden button is never a surprise.
function qScrollCue() {
  const q = document.querySelector('html[data-view="q"] .q.q2');
  if (!q) return;
  // 9.63: measured with qOver, the honest overflow. scrollHeight - clientHeight reports 8 px on a card that fits,
  // because the sticky action row inflates scrollHeight, and this cue is what tells a player to scroll: an arrow
  // with nothing below it is a wrong instruction.
  const upd = () => q.classList.toggle('qmore', qOver(q) - q.scrollTop > 0);
  if (!q.__cue) {
    q.__cue = 1;
    q.addEventListener('scroll', upd, { passive: true });
  }
  upd();
  requestAnimationFrame(upd);
  setTimeout(upd, 600);
}
// 9.87: THE BOTTOM STACK OF THE CARD IS ORDERED. fitCard() measures the card, and two things can still end up
// under the three pinned footer rows after it has finished:
//   1. the revealed answer sheet. 9.86 reserves its height with --ansreserve, and the shared css applies that to the
//      picture row, which sits ABOVE the hint: the reserve pushes the hint down into the footer and leaves nothing
//      reserved under the hint, so the sheet then lands on the hint itself (45 px of it at 320x568). The zone is
//      placed here at the END of the content instead, which is where the sheet actually paints.
//   2. the hint box. Its cap is written in px by the ladder in 18-flow.js, but .hintbox is content-box on purpose,
//      so the cap counts the content and the box still draws its 14 px of padding below it: at 320x568 the box
//      ended 9 px under the reveal button, at 360 and 390 it ended 27 px under it. This pass shrinks the box until
//      its bottom edge is above the footer band, never below one line.
// 9.87: the open hint is a fixed panel above the footer band (41-board-question.css), the same kind of object as the
// answer sheet. All this pass does is measure the band the panel has to clear and hand it to CSS as --hintb; the
// panel is out of the card's flow, so nothing about the card's overflow can carry it out of the band.
// 9.87: the hint panel stays for the whole question - the lifeline is one shot and the button disables - and while it
// is open it covers the option plates at every size (at 320x568 the panel runs 310-417 over a plate at 373-427, and
// elementFromPoint at the plate's centre returns the panel, so the plate cannot be tapped). A hint you cannot dismiss
// would leave the player unable to answer, which is worse than a hint they cannot see. The panel therefore carries a
// close button; closing it keeps c.hint (the points are already spent and the suffix already shows) and only stops
// the panel being drawn, and the next question starts with a fresh cur, so it comes back when the hint is bought again.
function hintShut() {
  if (!S.cur) return;
  S.cur.hintShut = 1;
  render();
}
function hintToggle() {
  if (!S.cur || !S.cur.hint) return;
  if (S.cur.hintShut) {
    delete S.cur.hintShut;
    // 9.95: ONE AT A TIME. Opening the hint closes a revealed answer, because at 320x568 and 360x640 the two do not fit
    // together (with both on screen the panel covers the sheet by 65 px and the lifeline row by 23) and the player's last
    // action is the one that should win. The reveal button brings the answer back, so nothing is lost but a tap.
    // The cost, measured: at 820x1180 the two WOULD fit (both on screen, zero overlap on every element), so this rule is
    // stricter than it needs to be there. A measurement-based version was tried and could not be trusted: taken in the
    // dock it read a box before the panel's top had been applied, and taken in a deferred timer it still closed the
    // answer at 820x1180. One honest rule everywhere beats a size-dependent one that misfires.
    if (S.cur.ans) {
      S.cur.ans = false;
      delete S.cur.rev;
    }
  } else S.cur.hintShut = 1;
  save();
  render();
}
function hintDock() {
  const q = document.querySelector('html[data-view="q"] .q.q2');
  if (!q) return;
  const hb = q.querySelector('.box.hintbox');
  // 10.1: A FLOW PANEL IS NOT PLACED, AND NOTHING IS RESERVED FOR IT. It is a row of the card between the question and
  // the answer row, so the browser does the arithmetic: the rows below it move down, the card grows to its ceiling and
  // scrolls past it. Every number this function used to write was an attempt to predict that, and the three placements
  // tried this morning each produced a different answer because the panel was also part of the layout it measured.
  if (hb && hb.classList.contains('flow')) {
    q.style.removeProperty('--hinttop');
    if (q.__fqTail) { q.__fqTail.style.marginBottom = q.__fqTailPrev || ''; q.__fqTail = null; }
    // AND THE CARD IS NOT SCROLLED TO IT. A first version scrolled the row clear of the sticky answer row, and that
    // was worse than the overlap: on a card already at its ceiling the scroll needed 51px, so the question's first
    // line was clipped under the header and the panel's own first line sat under the card's top fade - the row was
    // made visible by hiding the thing it was scrolling to. Main's ruling: while the panel is open the footer stops
    // being a footer (64-stage-960.css makes the three pinned rows static), so there is nothing to scroll away from.
    return;
  }
  if (!hb || !hb.offsetHeight) {
    q.style.removeProperty('--hinttop');
    return;
  }
  // LAYOUT SPACE, NOT DRAWN GEOMETRY. getBoundingClientRect reports the drawn box, so an in-flight transform moves it:
  // the rows ride the card's rise animation and sat 29 px low at fit time, which put the panel 29 px low with them and
  // cut the tops off «اظهر الإجابة» while every clearance number said it cleared. offsetTop and offsetHeight are layout
  // values and a transform never changes either, and the panel is now an absolutely positioned child of the same card,
  // so the panel and the rows are in one coordinate system and the card's rise carries both together. A separation is
  // then not something to fix; it cannot happen.
  // The band is read with getBoundingClientRect, and the only thing that makes that safe is WHEN this runs: the fit
  // calls it early, the card's own animationend and transitionend call it again once nothing is moving, and the late
  // timers cover a band that settles without an event. Each route alone has one flaw - the rect is only valid at
  // settle, an offsetTop sum is only valid if the containing-block assumption holds - and together the event supplies
  // the moment and the rect supplies the coordinate.
  let top = Infinity;
  // 9.95: THE CHOICES ROW IS PART OF THE BAND. The panel docks above the first footer row it can find, and the choices
  // were not in this scan, so the panel went over them: at 820x1180 with a hint open the picture row collapses to its
  // 8 px chip, the panel lands at 653-717 and the four answer plates are in that band, which is the defect the
  // playtester saw in pixels. With .ch in the scan the panel sits between the question and the choices - over the
  // picture when there is one, which is what a hint may cover - and never over the answers. When the choices are not
  // on screen the scan falls back to the answer sheet exactly as before.
  ['.ch', 'button.ans2', '.btns.ansrow', '.lfp', '.btns.act', '.lfk'].forEach(function (sel) {
    Array.prototype.forEach.call(q.querySelectorAll(sel), function (el) {
      if (!el.offsetHeight) return;
      const t = el.getBoundingClientRect().top;
      if (t < top) top = t;
    });
  });
  const sh = q.querySelector('.box.answer.rev');
  if (sh && sh.offsetHeight) {
    const ansb = parseFloat(getComputedStyle(q).getPropertyValue('--ansb')) || 0;
    top = Math.min(top, window.innerHeight - ansb - sh.offsetHeight);
  }
  if (top === Infinity) {
    q.style.removeProperty('--hinttop');
    return;
  }
  // 9.95: THE PANEL FITS BETWEEN THE QUESTION AND THE FOOTER, OR IT GETS SHORTER. With the choices row in the band the
  // panel docks above the answers, but in the no-picture + answer-revealed phone states there is not enough room between
  // the question text and the sheet, so the panel covered the question by up to 54 px - trading one overlap for another.
  // The panel already scrolls inside a line cap, so the honest answer is fewer lines: the cap drops to the whole number
  // of lines that fit in the room between the question's bottom and the footer band, never below one line, and then the
  // top is written from the panel's real height. Where not even one line fits, the old behaviour stands and the caller
  // keeps the numbers to report.
  const qt = q.querySelector('.text.qtext');
  const qtB = qt && qt.offsetHeight ? qt.getBoundingClientRect().bottom : 0;
  // 9.95: AND WHEN THERE IS NO ROOM ABOVE THE ANSWER SHEET, THE PANEL GOES BELOW IT. The frame at 320x568 with the answer
  // revealed showed the panel over «الإجابة: أبو سمبل» and clipping the lifeline row: the room between the question's
  // bottom (310) and the sheet's top (338) is 28 px and one line plus the panel's padding needs 46. Below the sheet
  // there is 86 px of free card (403 to 489), which holds a one-line panel with nothing covered. The sheet's top is
  // still part of the band, so this only fires when the band is already tighter than the panel.
  let belowSheet = false;
  const lhEarly = parseFloat(getComputedStyle(hb).lineHeight) || 20;
  const chrome = 26; // 12 + 12 of padding and 2 of border: the box is content-box, so lines are all that is capped
  const shRev = q.querySelector('.box.answer.rev');
  if (shRev && shRev.offsetHeight) {
    const sr = shRev.getBoundingClientRect();
    // one line is the least this panel can be, so one line is what has to fit for the fallback to be worth taking
    const needMin = chrome + lhEarly;
    if (sr.top - qtB < needMin) {
      let bandTop = window.innerHeight;
      ['.lfp', '.btns.act'].forEach(function (sel) {
        const el = q.querySelector(sel);
        if (!el || !el.offsetHeight) return;
        const t2 = el.getBoundingClientRect().top;
        if (t2 < bandTop) bandTop = t2;
      });
      if (bandTop - sr.bottom >= needMin) {
        top = bandTop;
        belowSheet = true;
        const roomB = bandTop - 8 - (sr.bottom + 4);
        const fitB = Math.max(1, Math.floor((roomB - chrome) / lhEarly));
        if (fitB * lhEarly + chrome <= roomB) hb.style.maxHeight = Math.round(fitB * lhEarly) + 'px';
      }
    }
  }
  const room = Math.round(top - 12 - (qtB + 8));
  if (room > 0 && hb.offsetHeight > room) {
    const fitLines = Math.max(1, Math.floor((room - chrome) / lhEarly));
    if (fitLines * lhEarly + chrome <= room) hb.style.maxHeight = Math.round(fitLines * lhEarly) + 'px';
  }
  // 9.95: and the top is never above the question's own bottom edge. The cap above is what makes room; this is the
  // promise. Where even one line cannot fit, the panel sits at the question's edge and the caller's numbers say so.
  q.style.setProperty('--hinttop', Math.round(belowSheet ? top - hb.offsetHeight - 8 : Math.max(qtB, top - hb.offsetHeight - 12)) + 'px');
  hb.style.padding = '12px 16px';
  hb.style.paddingInlineEnd = '40px';
  hb.style.maxWidth = 'calc(min(92vw, 760px) - 56px)';
  // A WHOLE NUMBER OF LINES. The cap is 3lh or 4lh in 64-stage-960.css, but the visible height then depends on the
  // padding and on where a line box happens to land, and a scrolled hint ended with half a line of glyphs at the
  // panel's edge, which reads as broken. The cap is snapped to the nearest whole line below it, so the cut always
  // falls in the gap between two lines; a hint that still overflows keeps the fade cue at the bottom edge.
  // 9.95: THE CAP IS DECIDED ONCE PER OPEN, NOT ONCE PER PASS. getComputedStyle(hb).maxHeight returns the value this
  // function wrote last time, so snapping it to whole lines on every pass re-snapped its own output: one open ran the
  // dock from the fit, from animationend, and from five timers (250/800/1500/2500/4000 ms), and the panel walked
  // 114 -> 76 -> 38 px while --hinttop walked 773 -> 811 -> 887. Each pass therefore measured a panel the previous pass
  // had resized - the feedback loop the guard saw as three different card heights. The cap is now taken from the
  // STYLESHEET's cap (the same 3lh/4lh the design sets) on the first dock for this panel, and every later pass writes
  // that one value back, so a pass can only measure what the fit chose.
  if (!hb.__fqCap) {
    const lh0 = parseFloat(getComputedStyle(hb).lineHeight) || 20;
    const cap0 = parseFloat(getComputedStyle(hb).maxHeight);
    if (isFinite(cap0) && cap0 > 0 && lh0 > 0) {
      const lines0 = Math.max(1, Math.floor(cap0 / lh0));
      hb.__fqCap = Math.round(lines0 * lh0) + 'px';
    }
  }
  if (hb.__fqCap) hb.style.maxHeight = hb.__fqCap;
  // THE RESERVE is the panel's real height, written as a margin at the end of the card's content - the same mechanism
  // the answer sheet uses. A padding-bottom reserve was tried first and is wrong for a different reason: it lifts the
  // action row's natural position above its sticky pin, so the footer band stops being pinned and the row sits in the
  // flow (measured at 412x915: the act row at 637-682 in a card ending at 891, pinned at 53 px from the bottom). The
  // margin keeps the rows pinned and costs nothing the shipped page did not already cost.
  const rowsSel = '.btns.ansrow,.lfp,.btns.act';
  const kids = Array.prototype.slice.call(q.children).filter(function (e) {
    return e.offsetHeight && !e.matches(rowsSel) && e !== hb;
  });
  const tail = kids[kids.length - 1];
  if (q.__fqTail && q.__fqTail !== tail) {
    q.__fqTail.style.marginBottom = q.__fqTailPrev || '';
    q.__fqTail = null;
  }
  if (tail) {
    if (q.__fqTail !== tail) {
      q.__fqTail = tail;
      q.__fqTailPrev = tail.style.marginBottom || '';
    }
    tail.style.marginBottom = Math.round(hb.offsetHeight) + 'px';
  }
}
// 1121: THE ANSWER IS A ROW OF THE CARD, SO THE REVEAL HAS TO BRING IT INTO VIEW. The sheet used to be a fixed box over
// the card, so it was always on screen and nothing had to scroll to it. As a row of the flow it can land below the fold
// on a card that overflows, and a player who just tapped «اظهر الإجابة» would see the button vanish and nothing arrive.
// The window here is the card's own box less the pinned action bar, which is the band a row can actually be read in.
function ansReveal() {
  const q = document.querySelector('html[data-view="q"] .q.q2');
  if (!q) return;
  const sh = q.querySelector('.box.answer.rev');
  if (!sh) return;
  // 1122: A SCROLL THAT LANDS MID-LINE READS AS A BROKEN RENDER. The reveal's scroll was arithmetic: bring the sheet's
  // bottom above the action bar and stop wherever that lands. On a tall question it left the topmost visible line cut
  // horizontally through the glyphs. Visible by the numbers and broken to the eye are both true, so after the scroll
  // the position is snapped to a line boundary: if a text line straddles the top edge - the pinned header's bottom
  // edge when there is one, the card's own top edge otherwise - the scroll moves by the smallest amount that leaves
  // that line whole, preferring to push it under the header (which reveals more) and falling back to pulling it clear
  // when there is no room to push.
  const edgeOf = function () {
    const head = q.querySelector('.qtop');
    if (head && getComputedStyle(head).position === 'sticky') return head.getBoundingClientRect().bottom;
    return q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
  };
  // 1123: THE ROW MUST BE READABLE, AND THE TOP EDGE MUST NOT SHOW A SLIVER. 1122's snap() made a line whole at the
  // top and never re-checked the bottom: on c05-0276 at 320x568 the arithmetic scroll put the answer row at
  // 413.6..458.6, clear of the action bar at 518, and the snap then pulled the card back 37 px to make a line whole,
  // which dropped the last 20.8 px of the row under the bar. That is the worse of the two faults - a cut edge reads as
  // scrolling, a row under the bar reads as nothing having arrived - so the bottom promise is now absolute and the top
  // edge is held to the thing that actually looks broken: a line showing only a few pixels of its glyph tops.
  //
  // WHY "NO LINE CUT AT ALL" IS NOT AVAILABLE HERE: the card's lines overlap. Measured on c05-0276 at 320x568, the
  // question's line bands are 220.6..257.6, 252.6..289.6, 284.6..321.6 - 37 px bands on a 32 px line box, so
  // consecutive bands share 5 px and the text block is continuous. Scanning every scroll position from 0 to the
  // card's 84 px maximum, there is no position where the top edge falls in a gap: the edge is inside some band at all
  // of them. What is avoidable is a sliver, so the rule is: clear the bar, then if the line at the edge shows less
  // than 40% of its height, scroll forward just enough to hide it - forward only, because forward never costs the row.
  const run = function () {
    const qb = q.getBoundingClientRect(),
      sb = sh.getBoundingClientRect(),
      act = q.querySelector('.btns.act');
    const ab = act ? act.getBoundingClientRect() : null;
    const bot = ab && ab.height && ab.top > qb.top + 40 ? ab.top - 6 : qb.bottom - 6;
    const max = Math.max(0, q.scrollHeight - q.clientHeight);
    let p = q.scrollTop;
    if (sb.bottom > bot) p += Math.round(sb.bottom - bot);
    else if (sb.top < qb.top + 4) p -= Math.round(qb.top + 4 - sb.top);
    q.scrollTop = Math.max(0, Math.min(max, p));
    // 1125: THE PROMISES ARE KEPT IN ONE PLACE. Everything above is this path's own arithmetic - get the row into the
    // window - and the two promises are then held by the shared solver, which is also what the hint insertion, the
    // skip and any other mover calls. Before this, each mover that scrolled the card had to remember the rule, and the
    // hint insertion did not: buying a hint grew the content by about 46px, the card scrolled by that amount, and the
    // question's first line was left cut through its glyphs with nothing re-running the rule.
    if (typeof window.fqSettleCard === 'function') window.fqSettleCard(q, sh);
  };
  run();
  setTimeout(run, 60);
  setTimeout(run, 240);
}
// 1125: ONE PLACE MOVES THE CARD, SO ONE PLACE HOLDS THE PROMISES. Every path that scrolls the question card - the
// reveal, the hint insertion, skipping a question, anything that adds or removes height above the fold - ends here.
// The promises, from 1123 and 1124: the row being read is whole above the action bar, and no line at the top edge shows
// less than 40% of its height. The card's line bands overlap (37px bands on a 32px line box), so a clean gap does not
// exist at every scroll; the solver looks for a clean position first and settles for the floor second, nearest position
// first in both directions, and never takes a position that breaks the bottom promise.
window.fqSettleCard = function (q, keepEl, depth) {
  try {
    if (!q) return;
    const head = q.querySelector('.qtop');
    const edge = head && getComputedStyle(head).position === 'sticky'
      ? head.getBoundingClientRect().bottom
      : q.getBoundingClientRect().top + (parseFloat(getComputedStyle(q).borderTopWidth) || 0);
    const act = q.querySelector('.btns.act');
    const qb = q.getBoundingClientRect(),
      ab = act ? act.getBoundingClientRect() : null;
    const barTop = ab && ab.height && ab.top > qb.top + 40 ? ab.top : qb.bottom;
    const max = Math.max(0, q.scrollHeight - q.clientHeight);
    const st = q.scrollTop;
    const els = [q.querySelector('.text.qtext, .text'), ...q.querySelectorAll('.ch > div')].filter(Boolean);
    const bands = [];
    for (const el of els) {
      const r = document.createRange();
      r.selectNodeContents(el);
      for (const b of r.getClientRects()) {
        if (b.height < 6) continue;
        bands.push({ top: b.top + st, bot: b.bottom + st, h: b.height });
      }
    }
    if (!bands.length) return;
    const keepBottom = keepEl ? keepEl.getBoundingClientRect().bottom + st : null;
    // 1127: THE HINT MAY NOT BE BOUGHT WITH THE QUESTION. Until now the only thing the solver protected was the row it
    // was handed, so on a short card the cheapest way to get the hint panel above the action bar was to scroll the
    // question off the top - measured on the served 1125 build at 320x480, where the question's first line sat 119 px
    // above the sticky edge and the player read a hint with no question above it. A hint you cannot connect to a
    // question you cannot see is not a hint, so the hint move carries one more constraint: the question's own first
    // line stays whole below the edge. If the card cannot hold both, the panel gives way and not the question - it is
    // capped to the whole number of lines that fit above the bar and scrolls inside itself, which the panel already
    // supports (drag, whole-line snap, the bottom cue).
    const hintEl = keepEl && keepEl.classList && keepEl.classList.contains('hintbox') ? keepEl : null;
    const qEl = q.querySelector('.text.qtext, .text');
    let qFirst = null;
    if (hintEl && qEl) {
      const rq = document.createRange();
      rq.selectNodeContents(qEl);
      for (const b of rq.getClientRects()) {
        if (b.height < 6) continue;
        qFirst = { top: b.top + st, h: b.height };
        break;
      }
    }
    const inRange = function (pos) { return pos >= -0.5 && pos <= max + 0.5; };
    const okFloor = function (pos) {
      if (!inRange(pos)) return false;
      const e = edge + pos;
      for (const b of bands) {
        if (b.top < e - 0.5 && b.bot > e + 0.5) return b.bot - e >= b.h * 0.4;
      }
      return true;
    };
    const okKeep = function (pos) { return keepBottom === null || keepBottom - pos <= barTop + 0.5; };
    const okQ = function (pos) { return !qFirst || qFirst.top - pos >= edge - 0.5; };
    // 1127: A LIFELINE HAS TO BE TAPPABLE IN EVERY STATE THE CARD CAN BE IN, NOT ONLY BEFORE A REVEAL. The auditor's
    // report on the served 1125 found one row where, with the choices bought and the answer revealed at 320x568, the
    // lifeline row sat under the answer sheet: the card settled at scrollTop 148 of 184, elementFromPoint at each chip's
    // centre returned the sheet, and the chips only became reachable at the end of the range. The promise is about the
    // state, not about that row, so it lives here with the other two: at the position the card is left in, the answer
    // sheet's bottom must not be past the top of the lifeline row.
    const lfpEl = q.querySelector('.lfp');
    const ansBox = q.querySelector('.box.answer');
    const lfpTop = lfpEl ? lfpEl.getBoundingClientRect().top : null;
    // The sheet is measured to the LOWEST thing it paints, not to its own border box: the explanation inside it (.exn)
    // is drawn past the box's bottom edge - measured at 360x640 on c05-0162, elementFromPoint at the chips' centres
    // returned .exn while the box's own bottom was still above them, which is why a box-only measure said the lifeline
    // was clear and the player found it covered.
    let ansBottom = null;
    if (ansBox) {
      ansBottom = ansBox.getBoundingClientRect().bottom + st;
      for (const el of ansBox.querySelectorAll('*')) {
        const b = el.getBoundingClientRect();
        if (b.height > 1 && b.bottom + st > ansBottom) ansBottom = b.bottom + st;
      }
    }
    // THE MEASURE IS THE TAP, NOT THE RECT. A chip whose top few pixels sit under the sheet is still tappable - the tap
    // lands on its centre - so the promise is that the chip's centre is clear, not that its whole box is. Measured at
    // 360x640 on c05-0162, a box-clear rule refuses scrollTop 90 where elementFromPoint at the chip's centre returns the
    // chip, and then has nowhere to go: the positions that clear the box (105 and beyond) all show a line under 40% at
    // the top edge, so the rule would have reported an impossible trade that does not exist.
    const chip = q.querySelector('.lfp .lfk');
    const chipMid = chip ? chip.getBoundingClientRect().top + chip.getBoundingClientRect().height / 2 : null;
    const okT = function (pos) {
      if (chipMid === null || ansBottom === null) return true;
      return ansBottom - pos <= chipMid + 0.5;
    };
    const ok = function (pos) { return okFloor(pos) && okKeep(pos) && okQ(pos) && okT(pos); };
    // 1125: THE ANSWER HAS TO SURVIVE THE NEXT FRAME. The ladder writes the card's content height and the panel's cap
    // after the passes that scroll it, so a position that satisfies both promises can be stale a frame later - measured
    // on c17-0542 at 320x568 with four options, where the question's first line ended up showing 5.8 of 37px after the
    // solver had accepted the position. So the solver re-checks itself twice, and only twice: a card that keeps moving
    // its own layout forever is a different defect, and a loop here would hide it.
    // 1132: THE DEPTH TRAVELS WITH THE CALL. Until now the retry counter lived on the
    // question element and the timer zeroed it one line before calling back in, so every
    // pass started again at one and "n > 2" could never be true: the solver re-fired every
    // 280ms for the life of the screen, fighting the player's own drag. Measured on c15-0021
    // at 320x480, 29 calls in 3.7s alternating scrollTop 14 and 15. Now the depth is an
    // argument, the timer passes n forward and never resets it, so an outside settle does
    // three passes and stops, which is what the comment above has always claimed.
    const again = function () {
      const n = (depth || 0) + 1;
      if (n > 2) return;
      setTimeout(() => {
        window.fqSettleCard(q, keepEl, n);
      }, 280);
    };
    if (ok(st)) {
      again();
      return;
    }
    // Forwards first and to the end of the range, because forwards never costs the row that is being read - it only
    // raises it. Backwards is the fallback for a card whose last line is already at the bottom of its range.
    for (let pos = st + 1; pos <= max; pos++) {
      if (ok(pos)) {
        q.scrollTop = pos;
        again();
        return;
      }
    }
    for (let pos = st - 1; pos >= 0; pos--) {
      if (ok(pos)) {
        q.scrollTop = pos;
        again();
        return;
      }
    }
    // 1127: AND IF THE THREE CANNOT ALL HOLD, THE LIFELINE ROW IS THE ONE THAT MAY NOT BE TRADED. A covered lifeline is
    // a thing the player cannot do; the mover's own row being a little further down is a scroll away. So the second
    // pass holds the floor, the question and the lifeline, and lets the mover's row give way.
    if (lfpTop !== null && ansBottom !== null) {
      let p3 = null;
      for (let pos = st + 1; pos <= max; pos++) { if (okFloor(pos) && okQ(pos) && okT(pos)) { p3 = pos; break; } }
      if (p3 === null) for (let pos = st - 1; pos >= 0; pos--) { if (okFloor(pos) && okQ(pos) && okT(pos)) { p3 = pos; break; } }
      if (p3 !== null && p3 !== st) {
        q.scrollTop = p3;
        again();
        return;
      }
    }
    if (hintEl && qFirst) {
      let p2 = null;
      for (let pos = st + 1; pos <= max; pos++) { if (okFloor(pos) && okQ(pos)) { p2 = pos; break; } }
      if (p2 === null) for (let pos = st - 1; pos >= 0; pos--) { if (okFloor(pos) && okQ(pos)) { p2 = pos; break; } }
      if (p2 !== null && p2 !== st) {
        q.scrollTop = p2;
        again();
        return;
      }
    }
    // 1127: NO POSITION HOLDS ALL THREE, AND THE PANEL IS NOT CAPPED FOR IT. Since 10.2 (1067) the panel is a flow row
    // that is never capped: capHintPanel computes the room and writes nothing on purpose, because a capped panel cut the
    // hint's own last line on hundreds of rows and told nobody (the chip said "more" and the row sat inside a card that
    // already scrolls). So the reserve cannot be bought by capping the panel again - that would reopen 1067. The
    // question is held and the panel runs past the bar, and the card's own scroll is what reaches it: measured at
    // 320x480 on c15-0021, the panel's bottom sits 46 px below the bar with 168 px of the card's range still ahead of
    // the position, so the hint is reachable by the same scroll the player already uses.
  } catch (e) {}
};
(function () {
  if (typeof fitCard !== 'function' || fitCard.__fqCueWrapped) return;
  const fit = fitCard;
  window.__fqFit0 = fit;
  fitCard = function () {
    // 9.89: THE RESERVE IS WRITTEN BEFORE THE FIT. hintDock() puts the panel's real height at the end of the card's
    // content, and it ran only after the fit - so the first fit of every open measured a card with no panel in it and
    // every later fit measured one with 150 px of it. Same content, same viewport, a different question, and the
    // ladder answered it differently: at 412x915 the first open settled in one layout and the re-open in another.
    // Docking first is safe in this direction because the reserve is the panel's own offsetHeight and the whole-line
    // cap it is derived from does not depend on the rows the fit moves; --hinttop does, and it is re-docked after the
    // fit and again on five timers below. This is the only line in this file that 9.89 changes.
    try {
      hintDock();
    } catch (e) {}
    const r = fit.apply(this, arguments);
    try {
      hintDock();
      // THE TWO OPENS MUST SETTLE INTO THE SAME LAYOUT, and they did not: the first open's card carried the ladder's
      // rung classes qc, picthumb and cardscroll, and every render after it carried none of them - the choices row is
      // in the DOM in both (four plates), so the missing thing was the ladder's own classes, not the row. With qc the
      // reveal button is 35.4 px tall and the band is 101; without it the button is 52 and the band is 124, which is
      // the whole 135 px gap between the first open and the re-open at 390x844. A rung class is added when the card
      // needs it and never taken off, so a later render inherits the first render's decision. The settle below starts
      // from a clean slate - the three rung classes cleared, the ladder asked again - so both opens are fitted from
      // the same state and can only agree.
      const hbSnap = document.querySelector('html[data-view="q"] .q.q2 .box.hintbox');
      if (hbSnap && !hbSnap.__fqSnap) {
        // the box scrolls in whole lines, so a stop never leaves half a line of glyphs against either edge
        hbSnap.__fqSnap = 1;
        // 9.95: THE BOX TAKES A FINGER ITSELF. Measured at 320x568 with the bank's 83-character hint: a real touch drag
        // inside the panel (touch emulation on, start plus eight moves plus end) delivered seven touch events to the
        // panel and left scrollTop at 0, while the same box moved to its 31 px maximum when scrollTop was set from
        // script and moved under a wheel. So the box can scroll; the finger's gesture never reaches its scroller,
        // because the panel is fixed over a card that is itself a scroll container and the gesture is claimed by the
        // card. The drag is therefore driven here - the finger's travel is added to scrollTop and the move is claimed
        // with preventDefault so the card behind cannot take the gesture - and everything downstream of a scroll still
        // runs, because setting scrollTop fires a real scroll event: the whole-line snap below, the top-edge cue, and
        // hintMore()'s document listener, which drops hmore so the bottom cue lifts once the last line is in view.
        if (!hbSnap.__fqDrag) {
          hbSnap.__fqDrag = 1;
          let dragY = null, dragS0 = 0;
          hbSnap.addEventListener('touchstart', function (e) {
            if (e.touches.length !== 1) { dragY = null; return; }
            dragY = e.touches[0].clientY; dragS0 = hbSnap.scrollTop;
          }, { passive: true });
          hbSnap.addEventListener('touchmove', function (e) {
            if (dragY === null || e.touches.length !== 1) return;
            const dy = dragY - e.touches[0].clientY;
            if (Math.abs(dy) < 3) return;
            e.preventDefault();
            hbSnap.scrollTop = dragS0 + dy;
          }, { passive: false });
          const endDrag = function () { dragY = null; };
          hbSnap.addEventListener('touchend', endDrag, { passive: true });
          hbSnap.addEventListener('touchcancel', endDrag, { passive: true });
        }
        hbSnap.addEventListener('scroll', function () {
          const lh = parseFloat(getComputedStyle(hbSnap).lineHeight) || 20;
          // 9.95: THE SNAP STOPS AT THE END. At 320x568 the box's maximum scroll was 43 px and one line is 31, so the
          // snap rounded the last stop back to 31 and left 12 px of the last line below the edge - and because the box
          // was then never at its end, hintMore() never dropped hmore and the bottom cue never lifted. At the end the
          // box stays where it is.
          const atEnd = hbSnap.scrollTop + hbSnap.clientHeight >= hbSnap.scrollHeight - 2;
          const s2 = atEnd ? hbSnap.scrollTop : Math.round(hbSnap.scrollTop / lh) * lh;
          if (Math.abs(s2 - hbSnap.scrollTop) > 0.5) hbSnap.scrollTop = s2;
          // the top edge fades only when there is text above it, so the box reads as scrollable both ways
          hbSnap.classList.toggle('hscroll', hbSnap.scrollTop > 1);
        }, { passive: true });
      }
      const qS = document.querySelector('html[data-view="q"] .q.q2');
      const hbS = qS && qS.querySelector('.box.hintbox');
      if (qS && hbS && !hbS.__fqSettle) {
        hbS.__fqSettle = 1;
        const settle = function () {
          try {
            qS.classList.remove('qc', 'picthumb', 'cardscroll');
            if (typeof window.__fqFit0 === 'function') window.__fqFit0();
          } catch (e) { diag('19-board-and-turns.js:refit', e); }
          try { hintDock(); } catch (e) {}
        };
        requestAnimationFrame(function () { requestAnimationFrame(settle); });
        setTimeout(settle, 120);
        setTimeout(settle, 600);
      }
      // The fit converges after this pass: the ladder's band air is written again on a later frame, and at 320x568 the
      // reveal button moved 24 px between the number the dock measured and the pixels 900 ms later. A dock computed
      // once per fit is therefore computed against a layout that no longer exists by the time the player sees it, which
      // is how the panel ended up over the top of «اظهر الإجابة» while its own numbers said it cleared it. The cue in
      // this same file already re-checks itself on a timer for the same reason.
      requestAnimationFrame(hintDock);
      setTimeout(hintDock, 250);
      setTimeout(hintDock, 800);
      setTimeout(hintDock, 1500);
      // At 320x568 the band is still moving at 1.5 s: the reveal row sat at 428.9 until between 1.5 and 2.2 s and then
      // moved to 399.9, which is a late re-fit, not the card's entrance animation. The event handlers cover the
      // animation; these two cover the late pass.
      setTimeout(hintDock, 2500);
      setTimeout(hintDock, 4000);
      // The card itself rises into place (0.5 s, 0.12 s delay, fill both), so its drawn top at fit time is not where it
      // settles: at 320x568 the reveal row's settled top is 399.9 against 428.9 while the rise runs, and a panel placed
      // from the earlier position ended 20 px inside the row. The end of that animation is an event, not a guess, so the
      // dock runs when it ends and again when any transition on the card ends.
      const q2 = document.querySelector('html[data-view="q"] .q.q2');
      if (q2 && !q2.__fqDockEv) {
        q2.__fqDockEv = 1;
        q2.addEventListener('animationend', function () { try { hintDock(); } catch (e) {} });
        q2.addEventListener('transitionend', function () { try { hintDock(); } catch (e) {} });
      }
    } catch (e) { diag('19-board-and-turns.js:hintDock', e); }
    try {
      qScrollCue();
    } catch (e) { diag('19-board-and-turns.js:fitCue', e); }
  };
  fitCard.__fqCueWrapped = 1;
})();
let flowKeep = null;
function render() {
  const a = document.getElementById('app');
  const fk = S.view === 'setup' && !DISPLAY && typeof W !== 'undefined' ? W.step + ':' + (W.nav || 0) : '';
  const fw0 = fk ? a.querySelector('.flow .fwrap') : null;
  const keepTop = fw0 && flowKeep === fk ? fw0.scrollTop : 0;
  a.innerHTML = FQ.modes.render();
  flowKeep = fk;
  if (keepTop) {
    const fw1 = a.querySelector('.flow .fwrap');
    if (fw1) fw1.scrollTop = keepTop;
  }
  paintTimer();
  document.documentElement.setAttribute('data-view', S.view);
  document.documentElement.setAttribute('data-turn', S.view === 'q' && S.cur ? S.cur.team : S.turn);
  postRender();
  qScrollCue();
  if (!DISPLAY) pubState();
  FQ.modes.afterRender();
}
if (S.view === 'q' && S.cur) {
  tmr.left = S.cur.left ?? TIME;
  tStop();
}
if (S.score) shown = [S.score[0], S.score[1]];
render();
// 9.68: the first screen opens after the whole page is parsed. This used to run while this file was still being
// parsed, before 21-room-scene.js had assigned FQ.hScene, so openHome() threw on every load; the catch below filed
// the throw in DIAG (nothing reads DIAG in a normal run) and the app stayed on the setup screen with no #home at
// all. It was never a first-open-only path: PRE is the build-time constant in this build, so it is null on every
// load. The boot now waits for DOMContentLoaded, which is after the last inline script, and a failure prints.
function bootFirstScreen() {
  try {
    // 9.72: the harness flag that used to switch this screen off is gone. It lived in product code: the test
    // run, so all 65 browser tests started with the first screen closed, and the first screen was broken in every
    // build since 5 December without a single test seeing it. A test that needs the game started starts it with a
    // real click on «لعبة جديدة»; nothing may switch this screen off again.
    if (PRE === null && !DISPLAY) openHome();
    else openSplash();
  } catch (e) {
    diag('19-board-and-turns.js:boot', e);
    if (window.console && console.error) console.error('[boot] the first screen did not open:', (e && e.message) || e);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFirstScreen, { once: true });
else bootFirstScreen();
window.addEventListener('beforeunload', (e) => {
  if (FQ.modes.busy()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
