// ===== MINI GAMES (standalone duels, no effect on the main score)
let M = null,
  MTM = null;
const mR = (a) => a[Math.floor(Math.random() * a.length)];
// Remember which quick-game prompts this device already showed, so families do not see repeats night after night.
// Saved under its own key (fqemseen). A pool resets by itself when every item has been shown.
const MSEENK = 'fqemseen';
let MSEEN = {};
try {
  MSEEN = JSON.parse(localStorage.getItem(MSEENK) || '{}') || {};
} catch (e) {
  MSEEN = {};
}
const mSeenSave = () => {
  try {
    localStorage.setItem(MSEENK, JSON.stringify(MSEEN));
  } catch (e) { diag('13-mini-games.js:277', e); }
};
// Pick n indexes of pool `name` (length len) that were not shown yet; marks them shown.
function mFresh(name, len, n) {
  const key = name + ':' + len;
  let used = Array.isArray(MSEEN[key]) ? MSEEN[key].filter((i) => i < len) : [];
  let free = [];
  for (let i = 0; i < len; i++) if (!used.includes(i)) free.push(i);
  if (free.length < n) {
    used = []; // everything was shown: start the pool again
    free = Array.from({ length: len }, (_, i) => i);
  }
  const out = free.sort(() => Math.random() - 0.5).slice(0, n);
  MSEEN[key] = used.concat(out);
  mSeenSave();
  return out;
}
// Order of a long pool: not-yet-shown first, then the rest. Words are marked as shown one by one with mMark.
function mOrder(name, len) {
  const used = Array.isArray(MSEEN[name + ':' + len]) ? MSEEN[name + ':' + len] : [];
  const all = Array.from({ length: len }, (_, i) => i).sort(() => Math.random() - 0.5);
  return all.filter((i) => !used.includes(i)).concat(all.filter((i) => used.includes(i)));
}
function mMark(name, len, i) {
  const key = name + ':' + len;
  let used = Array.isArray(MSEEN[key]) ? MSEEN[key] : [];
  if (!used.includes(i)) used.push(i);
  if (used.length >= len) used = [];
  MSEEN[key] = used;
  mSeenSave();
}
const mPick = (name, arr) => arr[mFresh(name, arr.length, 1)[0]];
// "name: 3 · name: 1" with each name isolated, so a number inside a name never runs into the score
const mScore = (a, b) => '\u2068' + nm(0) + '\u2069: ' + a + '  ·  \u2068' + nm(1) + '\u2069: ' + b;
// The content lists (topics, prompts, words, letters) live in 13a-mini-content.js.
// 9.86: two players whose names come out the same are told apart by their team instead. The default player name is
// the same on both teams («لاعب 1»), so every duel printed «لاعب 1» over both sides and both score chips, and the
// family could not tell who was who. nm() already adds a number when two team names are equal, so the label is
// distinct whatever the setup is.
const mnm = (p) => {
  const a = (M.names[0] || '').trim(),
    b = (M.names[1] || '').trim();
  if (a && b && a === b) return nm(p);
  return (M.names[p] || '').trim() || STR('mini.player_default_name', {n: p + 1});
};
function mStop() {
  if (MTM) {
    clearInterval(MTM);
    MTM = null;
  }
  if (M && M.to) {
    clearTimeout(M.to);
    M.to = null;
  }
}
function mTimer(sec, onEnd) {
  mStop();
  const end = Date.now() + sec * 1000;
  const paint = () => {
    const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const e = document.getElementById('mtm');
    if (e) {
      e.textContent = l;
      e.classList.toggle('urg', l <= 3);
    }
    return l;
  };
  paint();
  MTM = setInterval(() => {
    const l = paint();
    if (l <= 0) {
      clearInterval(MTM);
      MTM = null;
      onEnd && onEnd();
    }
  }, 200);
}
function miniOpen() {
  if (document.getElementById('mini')) return;
  const pl = [0, 1].map((t) => (S.pl && S.pl[t]) || []);
  M = { g: 'menu', sc: [0, 0], names: [pl[0][0] || '', pl[1][0] || ''], pl, flip: false, st: null, t: null };
  const d = document.createElement('div');
  d.id = 'mini';
  d.className = 'mn';
  document.body.appendChild(d);
  mRender();
}
function miniClose() {
  mStop();
  const d = document.getElementById('mini');
  if (d) d.remove();
  M = null;
}
function mGo(g) {
  mStop();
  M.g = g;
  M.t = null;
  if (g === 'bid') mBidNew();
  else if (g === 'mara' || g === 'chain') mTurnNew(g);
  else if (g === 'buzz') mBuzzNew();
  else if (g === 'tf') mTfNew();
  else if (g === 'who') {
    mWhoNew();
    M.t.tm = 1;
  } else if (g === 'bus') {
    mBusNew();
    M.t.tm = 1;
  }
  mRender();
}
function MA(e, fn, a, b) {
  if (e && e.preventDefault) e.preventDefault();
  if (!M) return;
  try {
    MF[fn](a, b);
  } catch (x) {}
}
function mWin(w, msg) {
  mStop();
  M.t.phase = 'end';
  M.t.w = w;
  M.t.msg = msg || '';
  M.t.rw = null;
  if (w === 0 || w === 1) {
    M.sc[w]++;
    jingle(1);
    burst(40);
  } else beep(300, 0.2, 'triangle', 0.5);
  mRender();
}
function mHead() {
  // 9.86: who/bus are scored per team and their scores are on the screen; the two player chips always read 0
  // there, so they showed numbers that meant nothing. A team game gets no player chips.
  const teamGame = M.g === 'who' || M.g === 'bus';
  const T = {
    menu: STR('mini.name.quick_games'),
    bid: STR('mini.name.bid'),
    mara: STR('mini.name.mara'),
    buzz: STR('mini.name.buzz'),
    tf: STR('mini.name.tf'),
    chain: STR('mini.name.chain'),
    who: STR('mini.name.who'),
    bus: STR('mini.name.bus'),
    road: STR('mini.name.road'),
  }[M.g];
  return `<div class="mt"><button type="button" class="mx" aria-label="${STR('mini.header.close')}" onpointerdown="MA(event,'close')">✕</button>${M.g !== 'menu' ? '<button type="button" class="mx" onpointerdown="MA(event,\'menu\')">' + STR('mini.header.menu') + '</button>' : ''}<b class="mtt">${T}</b>${teamGame ? '' : `<span class="mscore"><i class="c0">${E(mnm(0))} ${M.sc[0]}</i><i class="c1">${E(mnm(1))} ${M.sc[1]}</i></span>`}${M.g === 'road' ? '' : `<button type="button" class="mx ${M.flip ? 'on' : ''}" onpointerdown="MA(event,'flip')" title="${STR('mini.header.flip_title')}">⟲ <span class="mfl">${STR('mini.header.flip')}</span></button>`}</div>`;
}
function mSide(p, inner, act) {
  // 1072: the panel's own turn state is `ms-turn`, not `act`. `.act` is the question screen's action bar
  // (11-base.css:649: position sticky, z-index 5, padding 8px 0 4px, margin 6px 0 0, a gradient) and the panel was taking
  // all of it, which is where the 6 px that moved with the turn came from. The lifeline button had the same collision
  // (22-question-fixes.css:92). Not `on` either: `.on` is already the generic state of seven other elements.
  return `<div class="ms s${p} ${p === 1 && M.flip ? 'flip' : ''} ${act ? 'ms-turn' : ''}"><div class="mn2">${E(mnm(p))}</div>${inner}</div>`;
}
function mRwOn() {
  return (
    CFG.mrw !== false &&
    typeof S !== 'undefined' &&
    S.view &&
    S.view !== 'setup' &&
    S.view !== 'over' &&
    // 9.86: a game has to have a score to add to. S.score is created by start(), so a state that says board with
    // no score yet would have thrown inside scoreAdd when the +10 was applied.
    Array.isArray(S.score)
  );
}
function mRwBox(w) {
  if (!(w === 0 || w === 1) || !mRwOn()) return '';
  const t = M.t;
  if (t.rw === 'y') return `<div class="mrw done">${STR('mini.reward.added', {team: bn(w)})}</div>`;
  if (t.rw === 'n') return '';
  return `<div class="mrw"><div>${STR('mini.reward.ask', {team: bn(w)})}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'rwy',${w})">${STR('mini.reward.apply')}</button><button type="button" class="mbtn" onpointerdown="MA(event,'rwn')">${STR('mini.reward.decline')}</button></div></div>`;
}
function mEnd() {
  const t = M.t;
  const w = t.w;
  return `<div class="mp">${w === 0 || w === 1 ? STR('mini.result.winner') : STR('mini.result.score')}</div><div class="bign win c${w}">${w === 0 || w === 1 ? (M.t.tm ? bn(w) : E(mnm(w))) : STR('mini.result.draw')}</div><div class="ml">${E(t.msg)}</div>${mRwBox(w)}<div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'go','${M.g}')">${STR('mini.button.play_again')}</button><button type="button" class="mbtn" onpointerdown="MA(event,'menu')">${STR('mini.header.menu')}</button></div>`;
}
function mGrids(L) {
  const card = (x) =>
    `<button type="button" class="mcard" data-g="${x[0]}" onpointerdown="MA(event,'go','${x[0]}')"><b>${x[1]}</b><small>${x[2]}</small></button>`;
  const du = L.filter((x) => !['who', 'bus'].includes(x[0])),
    tm = L.filter((x) => ['who', 'bus'].includes(x[0]));
  return `<div class="mgt">${STR('mini.menu.group_duel')}</div><div class="mgrid">${du.map(card).join('')}</div><div class="mgt">${STR('mini.menu.group_teams')}</div><div class="mgrid">${tm.map(card).join('')}</div>`;
}
function mRender() {
  const d = document.getElementById('mini');
  if (!d || !M) return;
  let h = mHead();
  if (M.g === 'menu') {
    const opt = (t, sel) =>
      (M.pl[t].length ? M.pl[t] : [STR('mini.player_default_name', {n: t + 1})])
        .map((n) => `<option ${n === sel ? 'selected' : ''}>${E(n)}</option>`)
        .join('');
    h += `<div class="mmenu"><div class="mnote">${STR('mini.menu.note')}</div>${S.view && S.view !== 'setup' ? `<label class="chk mrwt"><input type="checkbox" ${CFG.mrw !== false ? 'checked' : ''} onchange="CFG.mrw=this.checked;saveCfg();mRender()"><span>${STR('mini.menu.reward_toggle')}</span></label>` : ''}<div class="mpick"><label>${STR('mini.menu.player_one')} <select onchange="M.names[0]=this.value;mRender()">${opt(0, M.names[0])}</select></label><label>${STR('mini.menu.player_two')} <select onchange="M.names[1]=this.value;mRender()">${opt(1, M.names[1])}</select></label></div>${mGrids(
      [
        ['bid', STR('mini.name.bid'), STR('mini.desc.bid')],
        ['mara', STR('mini.name.mara'), STR('mini.desc.mara')],
        ['buzz', STR('mini.name.buzz'), STR('mini.desc.buzz')],
        ['tf', STR('mini.name.tf'), STR('mini.desc.tf')],
        ['chain', STR('mini.name.chain'), STR('mini.desc.chain')],
        ['who', STR('mini.name.who'), STR('mini.desc.who')],
        ['bus', STR('mini.name.bus'), STR('mini.desc.bus')],
        ['road', STR('mini.name.road'), STR('mini.desc.road')],
      ],
    )}</div>`;
  } else if (M.g === 'bid') h += mBidView();
  else if (M.g === 'mara' || M.g === 'chain') h += mTurnView();
  else if (M.g === 'buzz') h += mBuzzView();
  else if (M.g === 'tf') h += mTfView();
  else if (M.g === 'who') h += mWhoView();
  else if (M.g === 'bus') h += mBusView();
  // the road builds its own screen inside the panel, so it is handed a host and left to run
  else if (M.g === 'road') h += mRoadView();
  // 9.95 build 1070: THE SHELL SAYS WHICH GAME IT IS. Seven games shared one template and one fixed look, which is
  // his complaint («الواجهة الضعيفة ... الثيم الثابت»). The identity is an attribute on the shell, so a game's look is
  // decided in CSS by which game it is and not by which file happens to draw it. The entry motion is one-shot: it
  // belongs to opening a game, and mRender runs on every answer, so a class left on would replay it constantly.
  const g = M.g || 'menu';
  const changed = d.getAttribute('data-g') !== g;
  d.setAttribute('data-g', g);
  d.innerHTML = h;
  if (changed) {
    d.classList.remove('mgin');
    void d.offsetWidth; // restart the same animation when the class comes back on the same element
    d.classList.add('mgin');
    clearTimeout(M.ginT);
    M.ginT = setTimeout(() => { const e = document.getElementById('mini'); if (e) e.classList.remove('mgin'); }, 600);
  }
  if (M.g === 'road') mRoadMount();
  if (M.g === 'who') whoFit();
  if (M.g === 'bus') {
    busFit();
    busFitTable();
  }
}
const MF = {
  rwy: (w) => {
    if (!M.t || M.t.rw || !mRwOn()) return;
    M.t.rw = 'y';
    FQ.modes.bonus(w, 10, 'mini');
    save();
    render();
    jingle(1);
    mRender();
  },
  rwn: () => {
    if (M.t) M.t.rw = 'n';
    mRender();
  },
  close: () => miniClose(),
  menu: () => {
    mStop();
    M.g = 'menu';
    mRender();
  },
  go: (g) => mGo(g),
  flip: () => {
    M.flip = !M.flip;
    mRender();
  },
};
// ---- 1 bid
function mBidNew() {
  M.t = { topic: mPick('bid', BIDT), bid: 0, turn: Math.random() < 0.5 ? 0 : 1, phase: 'bid', bidder: null };
}
function mBidView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'bid')
    c = `<div class="mp">${STR('mini.bid.setup_question', {topic: '<b>' + E(t.topic) + '</b>'})}</div><div class="bign">${t.bid}</div><div class="ml">${STR('mini.bid.turn_hint', {player: E(mnm(t.turn))})}</div><div class="mbs"><button type="button" class="mbtn sm" onpointerdown="MA(event,'bidnew')">${STR('mini.bid.change_topic')}</button></div>`;
  else
    c = `<div class="mp">${STR('mini.bid.play_line', {bidder: E(mnm(t.bidder)), count: '<b>' + t.bid + '</b>', topic: E(t.topic)})}</div><div class="bign" id="mtm">60</div><div class="ml">${STR('mini.bid.judge_hint')}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bidres',1)">${STR('mini.bid.success')}</button><button type="button" class="mbtn no" onpointerdown="MA(event,'bidres',0)">${STR('mini.bid.fail')}</button></div>`;
  const side = (p) => {
    if (t.phase !== 'bid') return mSide(p, '', false);
    const a = t.turn === p;
    return mSide(
      p,
      `<div class="mbs v"><button type="button" class="mbtn" aria-label="${STR('mini.bid.up1_aria')}" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},1)">${STR('mini.bid.up1')}</button><button type="button" class="mbtn" aria-label="${STR('mini.bid.up2_aria')}" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},2)">${STR('mini.bid.up2')}</button><button type="button" class="mbtn" aria-label="${STR('mini.bid.up5_aria')}" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},5)">${STR('mini.bid.up5')}</button><button type="button" class="mbtn no" ${a && t.bid > 0 ? '' : 'disabled'} onpointerdown="MA(event,'bidpass',${p})">${STR('mini.bid.stop')}</button></div>`,
      a,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.bidnew = () => {
  if (M.t.phase !== 'bid') return;
  M.t.topic = mPick('bid', BIDT);
  M.t.bid = 0;
  mRender();
};
MF.bidup = (p, n) => {
  const t = M.t;
  if (t.phase !== 'bid' || t.turn !== p) return;
  t.bid += n;
  t.turn = 1 - p;
  beep(520 + Math.min(t.bid, 30) * 12, 0.07, 'triangle', 0.5);
  mRender();
};
MF.bidpass = (p) => {
  const t = M.t;
  if (t.phase !== 'bid' || t.turn !== p || t.bid < 1) return;
  t.bidder = 1 - p;
  t.phase = 'name';
  beep(330, 0.15, 'triangle', 0.5);
  mRender();
  mTimer(60, () => {
    beep(220, 0.4, 'triangle', 0.6);
  });
};
MF.bidres = (ok) => {
  const t = M.t;
  if (t.phase !== 'name') return;
  const b = t.bidder;
  mWin(
    ok ? b : 1 - b,
    ok ? `${STR('mini.bid.result_win', {player: mnm(b), count: t.bid})}` : `${STR('mini.bid.result_lose', {player: mnm(b), count: t.bid, other: mnm(1 - b)})}`,
  );
};
// ---- 2 and 5 turn games
function mTurnNew(k) {
  // 9.63: the starter alternates between rounds. It was a fresh coin toss every round, so the same player could start
  // two rounds in a row (a family notices that out loud). The first round of a session is a coin toss; after that it
  // alternates, and the session's turn order starts over when the mini-game menu is reopened.
  M.st = M.st == null ? (Math.random() < 0.5 ? 0 : 1) : 1 - M.st;
  M.t = {
    kind: k,
    topic: k === 'mara' ? mPick('mara', MARAT) : '',
    letter: k === 'chain' ? mR(CHL) : '',
    turn: M.st,
    count: 0,
    phase: 'ready',
  };
}
function mTurnView() {
  const t = M.t,
    ch = t.kind === 'chain';
  let c;
  // 1079a: the bad-answer button is written once and used by both branches. Splitting the chain markup from the turn
  // markup duplicated this handler in the file, and t520 counts every inline handler in src/js against a baseline list,
  // so a duplicate reads as a new handler and reds the gate.
  const badBtn = `<div class="mbs"><button type="button" class="mbtn no" onpointerdown="MA(event,'tbad')">${STR('mini.chain.bad')}</button></div>`;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">${ch ? STR('mini.desc.chain') : '<b>' + E(t.topic) + '</b>'}</div>${ch ? `<div class="bign">${E(t.letter)}</div><div class="ml">${STR('mini.chain.letter_first')}</div>` : ''}<div class="ml">${STR('mini.chain.turn_hint', {player: E(mnm(t.turn))})}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'tstart')">${STR('mini.button.start')}</button><button type="button" class="mbtn sm" onpointerdown="MA(event,'tnew')">${ch ? STR('mini.chain.new_letter') : STR('mini.chain.new_topic')}</button></div>`;
  else
    // 1079: THE COUNTDOWN GETS ITS OWN PLACE. In chain the letter and the countdown were two stacked glyphs in the same
    // column - «م» over «10» - and a player reads that as one phrase, «م 10», not as a letter and a clock. The clock is a
    // badge in a head row now, with the turn line beside it, and the letter stands alone on its own plate below. The id,
    // the number and the .urg class the timer writes are unchanged: same clock, same seconds, its own place.
    c = ch
      ? `<div class="fq-chain-head"><span class="fq-chain-turn ml">${STR('mini.chain.turn_state', {player: E(mnm(t.turn)), count: t.count})}</span><span class="fq-chain-clock" id="mtm">10</span></div><div class="fq-chain-plate"><span class="ml">${STR('mini.chain.letter_required')}</span><div class="bign fq-chain-letter">${E(t.letter)}</div></div><input id="mw" class="mw" placeholder="${STR('mini.chain.input_placeholder')}" onchange="MF.tword(this.value)">${badBtn}`
      : `<div class="mp"><b>${E(t.topic)}</b></div><div class="bign sm2" id="mtm">10</div><div class="ml">${STR('mini.chain.turn_state', {player: E(mnm(t.turn)), count: t.count})}</div>${badBtn}`;
  const side = (p) => {
    if (t.phase !== 'play') return mSide(p, '', false);
    const a = t.turn === p;
    return mSide(
      p,
      `<div class="mbs v"><button type="button" class="mbtn big ${a ? 'ok' : ''}" ${a ? '' : 'disabled'} onpointerdown="MA(event,'tsay',${p})">${STR('mini.chain.say')}</button></div>`,
      a,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
const mLast = (w) => {
  w = String(w).replace(/[\u064B-\u0652\u0640\s]/g, '');
  let l = w.slice(-1);
  if (l === '\u0629') return STR('mini.chain.letter_ta');
  if (l === '\u0649') return STR('mini.chain.letter_ya');
  if ('\u0621\u0626\u0624'.includes(l)) return STR('mini.chain.letter_hamza');
  return l;
};
MF.tword = (v) => {
  if (!M.t || M.t.kind !== 'chain' || !String(v).trim()) return;
  M.t.letter = mLast(v);
  const el = document.querySelector('.bign');
  if (el) el.textContent = M.t.letter;
};
MF.tnew = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  if (t.kind === 'chain') t.letter = mR(CHL);
  else t.topic = mPick('mara', MARAT);
  mRender();
};
function mTurnTimer() {
  mTimer(10, () => {
    const t = M.t;
    if (t && t.phase === 'play') mWin(1 - t.turn, `${STR('mini.chain.timeout', {player: mnm(t.turn)})}`);
  });
}
MF.tstart = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  t.phase = 'play';
  beep(660, 0.1, 'triangle', 0.5);
  mRender();
  mTurnTimer();
};
MF.tsay = (p) => {
  const t = M.t;
  if (t.phase !== 'play' || t.turn !== p) return;
  t.count++;
  t.turn = 1 - p;
  beep(500 + (t.count % 12) * 30, 0.07, 'triangle', 0.5);
  mRender();
  mTurnTimer();
};
MF.tbad = () => {
  const t = M.t;
  if (t.phase !== 'play') return;
  mWin(1 - t.turn, `${STR('mini.chain.repeat_lose', {player: mnm(t.turn), count: t.count})}`);
};
// ---- 3 buzzer
function mBuzzNew() {
  M.t = {
    r: [0, 0],
    used: [],
    phase: 'ready',
    q: null,
    locked: [false, false],
    buzzer: null,
    rev: false,
    second: false,
  };
}
function mBuzzQ() {
  const t = M.t;
  t.q = MQS[mFresh('buzz', MQS.length, 1)[0]];
}
function mBuzzView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">${STR('mini.buzz.rules')}</div><div class="ml">${STR('mini.buzz.rules_hint')}</div><div class="bign">${t.r[0]} : ${t.r[1]}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bnext')">${STR('mini.buzz.next')}</button></div>`;
  else if (t.phase === 'count')
    c = `<div class="mp">${STR('mini.buzz.get_ready')}</div><div class="bign" id="bc">${t.cd || 3}</div>`;
  else if (t.phase === 'armed')
    c = `<div class="mp q">${E(t.q[0])}</div><div class="ml">${STR('mini.buzz.tap_fast')}</div>`;
  else
    c = `<div class="mp q">${E(t.q[0])}</div><div class="ml">${STR('mini.buzz.answering', {player: E(mnm(t.buzzer))})}${t.second ? STR('mini.buzz.second_chance') : ''}</div><div class="bign sm2" id="mtm">10</div>${t.rev ? `<div class="ans">${E(t.q[1])}</div>` : `<button type="button" class="mbtn sm" onpointerdown="MA(event,'brev')">${STR('mini.buzz.reveal')}</button>`}<div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bres',1)">${STR('mini.answer.correct')}</button><button type="button" class="mbtn no" onpointerdown="MA(event,'bres',0)">${STR('mini.answer.wrong')}</button></div>`;
  const side = (p) => {
    const lk = t.locked[p];
    const can = (t.phase === 'count' || t.phase === 'armed') && !lk;
    return mSide(
      p,
      `<div class="ml sc">${t.r[p]}</div><div class="mbs v"><button type="button" class="mbtn big ${t.phase === 'armed' && !lk ? 'ok' : ''}" ${t.phase === 'count' || t.phase === 'armed' ? '' : 'disabled'} onpointerdown="MA(event,'bbuzz',${p})">${lk ? STR('mini.buzz.locked') : STR('mini.buzz.tap')}</button></div>`,
      can,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.bnext = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  mBuzzQ();
  t.locked = [false, false];
  t.buzzer = null;
  t.rev = false;
  t.second = false;
  t.phase = 'count';
  t.cd = 3;
  mRender();
  const step = () => {
    if (!M || M.t !== t || t.phase !== 'count') return;
    if (t.cd > 1) {
      t.cd--;
      beep(440, 0.08, 'sine', 0.5);
      const e = document.getElementById('bc');
      if (e) e.textContent = t.cd;
      M.to = setTimeout(step, 700);
    } else {
      M.to = setTimeout(
        () => {
          if (!M || M.t !== t || t.phase !== 'count') return;
          t.phase = 'armed';
          beep(880, 0.15, 'triangle', 0.7);
          mRender();
        },
        300 + Math.random() * 900,
      );
    }
  };
  beep(440, 0.08, 'sine', 0.5);
  M.to = setTimeout(step, 700);
};
// 9.86: the answer countdown used to reach 0 and do nothing at all, so the round waited for the judge for ever.
// A run-out is a wrong answer now, the same rule the turn games use: the other player gets the steal, and the round
// always ends.
function mBuzzClock() {
  if (M && M.t && M.t.phase === 'answer') MF.bres(0);
}
MF.bbuzz = (p) => {
  const t = M.t;
  if (t.locked[p]) return;
  if (t.phase === 'count') {
    t.locked[p] = true;
    beep(180, 0.2, 'triangle', 0.5);
    if (t.locked[0] && t.locked[1]) {
      mStop();
      t.phase = 'ready';
      mRender();
      toast(STR('mini.buzz.both_early'));
    } else mRender();
    return;
  }
  if (t.phase !== 'armed') return;
  t.buzzer = p;
  t.phase = 'answer';
  beep(700, 0.12, 'triangle', 0.7);
  mRender();
  mTimer(10, mBuzzClock);
};
MF.brev = () => {
  M.t.rev = true;
  mRender();
  mTimer(1, () => {});
};
MF.bres = (ok) => {
  const t = M.t;
  if (t.phase !== 'answer') return;
  mStop();
  const p = t.buzzer;
  if (ok) {
    t.r[p]++;
    jingle(1);
    if (t.r[p] >= 3) {
      mWin(p, `${STR('mini.buzz.result', {a: t.r[0], b: t.r[1]})}`);
      return;
    }
    t.phase = 'ready';
    mRender();
  } else if (!t.second) {
    t.second = true;
    t.buzzer = 1 - p;
    t.rev = false;
    beep(200, 0.2, 'triangle', 0.5);
    mRender();
    mTimer(10, mBuzzClock);
  } else {
    t.phase = 'ready';
    beep(200, 0.2, 'triangle', 0.5);
    mRender();
  }
};
// ---- 4 true/false speed
function mTfNew() {
  const idx = mFresh('tf', TFS.length, 10);
  M.t = { idx, i: 0, s: [0, 0], phase: 'ready', locked: [false, false], res: '' };
}
function mTfView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">${STR('mini.tf.rules')}</div><div class="bign">${t.s[0]} : ${t.s[1]}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'fstart')">${STR('mini.button.start')}</button></div>`;
  else
    c = `<div class="ml">${STR('mini.tf.sentence_counter', {n: t.i + 1})}</div><div class="mp q">${E(TFS[t.idx[t.i]][0])}</div>${t.phase === 'show' ? `<div class="ans">${E(t.res)}</div>` : ''}`;
  const side = (p) => {
    const on = t.phase === 'play' && !t.locked[p];
    return mSide(
      p,
      `<div class="ml sc">${t.s[p]}</div><div class="mbs v"><button type="button" class="mbtn big ok" ${on ? '' : 'disabled'} onpointerdown="MA(event,'fans',${p},1)">${STR('mini.tf.correct_tap')}</button><button type="button" class="mbtn big no" ${on ? '' : 'disabled'} onpointerdown="MA(event,'fans',${p},0)">${STR('mini.tf.wrong_tap')}</button></div>`,
      on,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.fstart = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  t.phase = 'play';
  t.locked = [false, false];
  mRender();
};
function mTfNext() {
  const t = M.t;
  if (!M || M.t !== t) return;
  t.i++;
  if (t.i >= 10) {
    const w = t.s[0] === t.s[1] ? -1 : t.s[0] > t.s[1] ? 0 : 1;
    mWin(w, `${STR('mini.buzz.result', {a: t.s[0], b: t.s[1]})}`);
    return;
  }
  t.phase = 'play';
  t.locked = [false, false];
  t.res = '';
  mRender();
}
MF.fans = (p, a) => {
  const t = M.t;
  if (t.phase !== 'play' || t.locked[p]) return;
  const ok = TFS[t.idx[t.i]][1] === a;
  if (ok) {
    t.s[p]++;
    t.phase = 'show';
    t.res = `${STR('mini.tf.answer_line', {player: mnm(p), answer: a ? STR('mini.answer.correct') : STR('mini.answer.wrong')})}`;
    jingle(1);
    mRender();
    M.to = setTimeout(mTfNext, 1500);
  } else {
    // 9.95 build 1022: a wrong answer costs a point where the team has one, and the running total floors at zero.
    // The playtester ended a round on «النتيجة 6 : -2»: a team already at zero kept losing points it did not have, and
    // a negative total is not a score anyone reads as a score. The winner rule is unchanged and now means what it
    // says: when both teams floor at zero the round is a draw, so nobody wins by being less bad. Measured before the
    // change on a real round: three wrong answers for team 0 left -3, and both teams three wrong left -3 : -3.
    t.s[p] = Math.max(0, t.s[p] - 1);
    t.locked[p] = true;
    beep(180, 0.25, 'triangle', 0.6);
    if (t.locked[0] && t.locked[1]) {
      t.phase = 'show';
      t.res = `${STR('mini.tf.both_wrong', {answer: TFS[t.idx[t.i]][1] ? STR('mini.answer.correct') : STR('mini.answer.wrong')})}`;
      mRender();
      M.to = setTimeout(mTfNext, 1500);
    } else mRender();
  }
};

// ===== QUIET TEAM GAMES: who (heads up) + bus (letters game). Team based, honor system.
function mWhoNew() {
  const first = Math.random() < 0.5 ? 0 : 1;
  M.t = {
    phase: 'ready',
    team: first,
    order: [first, 1 - first],
    ri: 0,
    got: [0, 0],
    words: mOrder('who', WHOW.length).map((i) => WHOW[i]),
    wi: 0,
    cur: '',
    last: '', // 1073: what the player did to the last word - the next one arrives differently for each
    sk: 0,
    secs: 60,
    rg: [],
  };
}
function mWhoView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') return mSolo(mEnd());
  const tm = t.order[t.ri];
  if (t.phase === 'ready')
    c = `<div class="mp">${STR('mini.who.turn', {team: teamRef(tm)})}</div><div class="ml">${STR('mini.who.rules', {secs: t.secs})}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whostart')">${STR('mini.button.start')}</button></div><div class="ml">${STR('mini.who.score_line', {team: bn(t.order[0]), score: t.got[t.order[0]]})}${t.ri ? ` · ${bn(t.order[1])} ${t.got[t.order[1]]}` : ''}</div>`;
  else if (t.phase === 'play')
    c = `<div class="ml">${STR('mini.who.playing', {team: teamRef(tm), score: t.got[tm]})}</div><div class="bign sm2" id="mtm">${t.secs}</div><div class="mp who2 fq-who-card" data-act="${t.last || 'open'}"><span class="fq-who-word">${E(t.cur)}</span></div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whook')">${STR('mini.who.got_it')}</button><button type="button" class="mbtn" onpointerdown="MA(event,'whoskip')">${STR('mini.who.skip')}</button></div>`;
  else
    c = `<div class="mp">${STR('mini.who.time_up', {team: teamRef(tm)})}</div><div class="bign fq-who-land">${t.got[tm]}</div><div class="ml">${STR('mini.who.one_word')}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whonext')">${t.ri === 0 ? STR('mini.who.next_team') : STR('mini.result.score')}</button></div>`;
  // 1073: the play screen takes the room rather than sitting centred in it - the card grows into the space and the
  // two actions sit at the foot where a thumb is. The ready and sum screens keep the centred shape.
  return mSolo(c, t.phase === 'play' ? 'fq-who-play' : '');
}
// 1073: THE WORD SCALES TO ITS CARD. The card is the only thing on this screen a player is looking at, and it exists
// to hold the word, so the word's size comes from the card's own inner box instead of the viewport: the largest size
// whose painted box still fits inside it, capped so a four-letter word does not become a poster and floored so a long
// one stays legible and wraps. One rule at every width, so 320 and 390 are the same behaviour rather than two.
const WHO_FS_FLOOR = 22,
  WHO_FS_CAP = 240;
let whoFitCv = null,
  whoHPrev = 0,
  whoSizePrev = 0;
function whoFit() {
  try {
    const card = document.querySelector("#mini[data-g='who'] .fq-who-card");
    if (!card) return;
    const mc = card.parentElement;
    const text = (card.textContent || '').trim();
    if (!mc || !text) return;
    // THE FIT READS LAYOUT BOXES, NOT RECTS. A rect is the box after every transform on the way to the screen, so a fit
    // that reads rects measures whatever moment an animation happened to be at: on 1075 the card's rect was 287.12 wide
    // inside a 296 layout box while the entry animation ran, and the ceiling came out 3% low. offsetWidth/offsetHeight
    // are the layout boxes and do not move with an animation.
    const crW = card.offsetWidth,
      crH = card.offsetHeight;
    if (!(crW > 0 && crH > 0)) return;
    const mcs = getComputedStyle(mc);
    const rowGap = parseFloat(mcs.rowGap) || 0;
    // THE ROOM THE CARD HAS: the band, less the round line, the clock and the two actions, less the gaps between them.
    // Everything the card does not use is space the band gives back, so the card is sized from this number and never
    // from the band itself.
    let used = parseFloat(mcs.paddingTop) + parseFloat(mcs.paddingBottom) + rowGap * Math.max(0, mc.children.length - 1);
    for (const e of mc.children) if (e !== card) used += e.offsetHeight;
    // THE BAND IS DERIVED, NOT READ OFF THE PANEL. At the moment this runs the shell has not been laid out: measured on
    // 1076 the panel's clientHeight here is about 250 where it settles at 515, so the band came out 110 instead of 365 and
    // the word was capped about 15% small. The screen and the header above the panel are stable at that moment (the
    // viewport's height and a header whose height does not depend on the card), so the band is the screen less the
    // header less the panel's own padding less what the card's siblings take - and nothing here is a box that is
    // mid-layout.
    const screen = document.getElementById('mini');
    const head = screen && screen.querySelector('.mt');
    const mbEl = card.closest('.mb') || mc;
    const mbPad = parseFloat(getComputedStyle(mbEl).paddingTop) || 0;
    const panelOuter = screen && head ? Math.max(0, screen.clientHeight - head.offsetHeight) : mc.clientHeight;
    const bandH = panelOuter - 2 * mbPad - used;
    if (!(bandH > 60)) return;
    // 8 percent of the card on each side becomes its horizontal padding, so the browser wraps inside that box and the
    // painted glyphs cannot reach the ring.
    // THE WIDTH IS THE PANEL'S, NOT THE CARD'S. Measured on 1076: «البطيخ» settles at 69 px with an ink width of 204.7,
    // so the fit's ceiling was a card about 244 px wide while the settled card is 296 - the card and the column it sits
    // in have not taken their final width when the fit runs, and since that width is what caps the size, the word comes
    // out about 15% small. The panel is sized by the shell rather than by the card, so its content box is the width the
    // column ends up with; the fit reads that and never a box that is mid-layout.
    // THE WIDTH IS DERIVED FROM THE VIEWPORT AND THE PADDINGS, NOT READ OFF A BOX. The card stretches to its column, and
    // at the moment the fit runs neither the card nor the column has its final width (measured on 1076: the column read
    // 244 where it settles at 296). The viewport and the two paddings are constants: the screen's, which the card's
    // column inherits, and the column's own. Settled widths at 320 / 360 / 390 are 296 / 336 / 366, which is the
    // viewport less 24 in every case.
    const panelEl = card.closest('.mb') || mc;
    const panelPad = parseFloat(getComputedStyle(panelEl).paddingLeft) || 0;
    const colPad = parseFloat(mcs.paddingLeft) || 0;
    const vw = document.documentElement.clientWidth || innerWidth;
    const fitW = vw - 2 * (panelPad + colPad);
    // ceil, not round: at 366 the round gave 29, which is 7.92% of the card - just under the 8% the rule asks for.
    const padX = Math.max(16, Math.ceil(fitW * 0.08));
    card.style.padding = '0px ' + padX + 'px';
    const cs = getComputedStyle(card);
    const maxW = fitW - 2 * padX;
    // The size is measured with canvas text metrics rather than a DOM range: the box a range reports is the font's
    // line box, about 1.9 of the size here, and Arabic's final forms sideways and the dots under the line downwards
    // sit outside the advance width. Canvas reports the painted glyphs, which is what the eye and the picture measure.
    if (!whoFitCv) whoFitCv = document.createElement('canvas').getContext('2d');
    const cv = whoFitCv;
    const fam = cs.fontFamily || 'sans-serif',
      wt = cs.fontWeight || '700',
      stl = cs.fontStyle || 'normal';
    const lhRatio = parseFloat(cs.lineHeight) / parseFloat(cs.fontSize) || 1.3;
    const meas = (t, px) => {
      cv.font = stl + ' ' + wt + ' ' + px + 'px ' + fam;
      return cv.measureText(t);
    };
    const words = text.split(/\s+/);
    // the box the glyphs paint at a size: wrapped at spaces inside the width, stacked at the card's line height
    const box = (px) => {
      const lines = [];
      let cur = '';
      for (const w of words) {
        const t = cur ? cur + ' ' + w : w;
        if (cur && meas(t, px).width > maxW) {
          lines.push(cur);
          cur = w;
        } else cur = t;
      }
      if (cur) lines.push(cur);
      let wmax = 0,
        asc = 0,
        desc = 0;
      for (const l of lines) {
        const k = meas(l, px);
        if (k.width > wmax) wmax = k.width;
        const a = typeof k.actualBoundingBoxAscent === 'number' ? k.actualBoundingBoxAscent : px * 0.8;
        const d = typeof k.actualBoundingBoxDescent === 'number' ? k.actualBoundingBoxDescent : px * 0.25;
        if (a > asc) asc = a;
        if (d > desc) desc = d;
      }
      return { w: wmax, h: (lines.length - 1) * px * lhRatio + asc + desc, n: lines.length };
    };
    const set = (px) => card.style.setProperty('font-size', px + 'px');
    const cap = Math.min(WHO_FS_CAP, Math.max(WHO_FS_FLOOR, Math.round(bandH)));
    // Whether a size fits is not monotone: a phrase that fits on one line at 48 px wraps to three at 60 and can fit
    // again at 78. A bisection on that predicate answers 48, so the search scans down from the ceiling.
    const fits = (px) => {
      const k = box(px);
      return k.w <= maxW && k.h + 0.25 * px * lhRatio <= bandH;
    };
    const prevWrap = card.style.overflowWrap;
    card.style.overflowWrap = 'normal'; // break at spaces only, so a word is never cut in half to make it bigger
    let size = WHO_FS_FLOOR;
    for (let px = cap; px > WHO_FS_FLOOR; px--) {
      if (fits(px)) {
        size = px;
        break;
      }
    }
    set(size);
    if (box(size).w > maxW + 0.5 && size <= WHO_FS_FLOOR) {
      card.style.overflowWrap = 'anywhere'; // the valve: a word too long for one line wraps rather than running out
      for (let px = cap; px > WHO_FS_FLOOR; px--) {
        if (fits(px)) {
          size = px;
          break;
        }
      }
      set(size);
    }
    card.style.overflowWrap = prevWrap;
    // THE CARD HUGS THE WORD: its height is the painted ink plus half of it again, split above and below, with a floor
    // so a three-letter word does not produce a strip and the band as the ceiling. While the ceiling is what binds, the
    // size steps down until the ink still has 8 percent of the card above and below it.
    const floorH = Math.max(150, Math.round(bandH * 0.34));
    const cardH = () => Math.min(bandH, Math.max(floorH, Math.round(box(size).h * 1.5)));
    // NO SEARCH OVER A MEASUREMENT. This used to decrement the size in 1px steps until a margin test passed, which is a
    // search over the card's own box: when that box moved between runs the answer moved with it, and the same word
    // settled at 69px in one session and 71 in another. The margin rule is arithmetic, so it is solved instead of
    // searched. The card is min(band, max(floorH, 1.5 * inkH)); when the band is what caps it the rule (c - h) / 2 >=
    // 0.08 c becomes h <= 0.84 * band; when 1.5 * inkH is what caps it the rule holds for every size; the floor only
    // ever makes the margin share larger. So one bound, from values known before the card is laid out: the canvas ink
    // height per pixel is a constant for a face, measured once at 100 px, so the largest size the band allows is
    // 0.84 * band / that constant.
    const inkPerPx = Math.max(0.2, box(100).h / 100);
    const sizeByBand = Math.floor((0.84 * bandH) / inkPerPx);
    try { (window.__fits = window.__fits || []).push({fitW: fitW, maxW: Math.round(maxW*10)/10, bandH: Math.round(bandH*10)/10, scan: size, bound: sizeByBand, inkPerPx: Math.round(inkPerPx*1000)/1000, padX: padX}); } catch (e) {}
    if (sizeByBand < size) {
      size = Math.max(WHO_FS_FLOOR, sizeByBand);
      set(size);
    }
    // The panel is rebuilt on every render, so a fresh card node has no previous height to animate from. Handing it the
    // last height for one frame gives the transition somewhere to come from; with reduced motion there is no
    // transition rule at all, so the card takes the new size immediately.
    {
      const target = cardH();
      const word = card.querySelector('.fq-who-word');
      if (whoHPrev && Math.abs(whoHPrev - target) > 1) {
        card.style.height = whoHPrev + 'px';
        // THE WORD AND THE CARD MOVE TOGETHER. The card's height animates over 0.18 s but the font size is set at once,
        // so without this the new word is drawn at its new size inside a card that is still the old one and the ring
        // clips it for the first frames. The glyph starts at the size it had (the old size over the new one, as a
        // scale) and eases to 1 on the same curve and the same 0.18 s, so the ratio between the ink and the card is the
        // same at every moment of the transition. The card is never clipped to hide it.
        if (word) {
          // the ratio is the CARD's, not the font's: scaling the new word by the old size over the new one grows a
          // three-line phrase by 1.9 and it is 588 px tall inside a 217 px card. The card's own ratio is what keeps the
          // ink and the card at the same proportion for every frame of the transition.
          word.style.transition = 'none';
          word.style.transform = 'scale(' + (whoHPrev / target).toFixed(4) + ')';
          void word.offsetHeight;
          word.style.transition = '';
          word.style.transform = '';
        }
        void card.offsetHeight;
      }
      card.style.height = target + 'px';
      whoHPrev = target;
      whoSizePrev = size;
    }
    // The painted ink does not sit in the middle of the font box: an Arabic face reserves ascent the glyphs never use,
    // so a card centred on the line box leaves the word low in it - measured, «جدو» had 83 px of card above the ink and
    // 7 below. The gap the face leaves above the ink and below it is measured here and taken out with padding, so the
    // ink is what is centred.
    {
      const lines = text.split(/\s+/);
      const first = meas(lines[0], size),
        last = meas(lines[lines.length - 1], size);
      const fA = typeof first.fontBoundingBoxAscent === 'number' ? first.fontBoundingBoxAscent : first.actualBoundingBoxAscent || 0;
      const fD = typeof last.fontBoundingBoxDescent === 'number' ? last.fontBoundingBoxDescent : last.actualBoundingBoxDescent || 0;
      const pA = typeof first.actualBoundingBoxAscent === 'number' ? first.actualBoundingBoxAscent : fA;
      const pD = typeof last.actualBoundingBoxDescent === 'number' ? last.actualBoundingBoxDescent : fD;
      const delta = (fA - pA - (fD - pD)) / 2;
      const padTop = Math.max(0, Math.round(-2 * delta)),
        padBottom = Math.max(0, Math.round(2 * delta));
      card.style.padding = padTop + 'px ' + padX + 'px ' + padBottom + 'px';
    }
    // ONE VERIFICATION, AND IT REPORTS RATHER THAN CORRECTS. This used to step the size down by 2 px while the DOM broke
    // into more lines than the model predicted - a second search over a measurement, and on 1076 it was what turned a
    // 90 px fit into 78. If the model and the DOM ever disagree now, the size stands and the disagreement is printed,
    // because a fit that corrects itself is a loop again and a disagreement is a fact worth seeing.
    const rng = document.createRange();
    rng.selectNodeContents(card);
    const domLines = [...rng.getClientRects()].filter((q) => q.width || q.height).length;
    if (domLines > box(size).n) {
      diag('13-mini-games.js:whoFit', 'the DOM wrapped into ' + domLines + ' lines where the model predicted ' + box(size).n + ' at ' + size + 'px - the size stands, the disagreement is reported');
    }
  } catch (e) {
    diag('13-mini-games.js:whoFit', e);
  }
}
if (typeof document !== 'undefined' && document.fonts && document.fonts.ready)
  document.fonts.ready.then(() => whoFit());
// 1074: «الحروف»'s letter is the round: it is sized to the card it sits in, measured with the same canvas metrics whoFit
// uses, so the same letter is as large as its card allows on a 320 phone and on a 390 one rather than a viewport clamp.
// 1076: THE RESULTS TABLE FITS THE ROOM IT IS GIVEN. On 1075 the scoring table in «الحروف»'s results state needed 408 px
// inside a panel that had 401 at 320x568, so the panel could be dragged by 7 px - the one state of that game that
// scrolled, and the state t615's list did not open. The rows are scaled to the room once, from the panel's own height
// and the heights the rows already have, and the result is verified: if the panel still scrolls, that is a real
// disagreement and it goes to the diag rather than being decremented away.
function busFitTable() {
  try {
    const g = document.querySelector("#mini[data-g='bus'] .busg");
    const mb = document.querySelector("#mini[data-g='bus'] .mb");
    if (!g || !mb) return;
    g.style.gridTemplateRows = '';
    const gcs = getComputedStyle(g);
    const gap = parseFloat(gcs.rowGap) || 0;
    const rows = gcs.gridTemplateRows.split(' ').map(parseFloat).filter((v) => v > 0);
    if (rows.length < 2) return;
    const mc = g.parentElement;
    const mbcs = getComputedStyle(mb),
      mccs = getComputedStyle(mc);
    let used = parseFloat(mbcs.paddingTop) + parseFloat(mbcs.paddingBottom) + parseFloat(mccs.paddingTop) + parseFloat(mccs.paddingBottom);
    const mcGap = parseFloat(mccs.rowGap) || 0;
    used += mcGap * Math.max(0, mc.children.length - 1);
    for (const e of mc.children) if (e !== g) used += e.offsetHeight;
    const room = mb.clientHeight - used - gap * (rows.length - 1);
    const need = rows.reduce((a, b) => a + b, 0);
    if (!(room > 0) || need <= room + 0.5) return;
    const k = room / need;
    g.style.gridTemplateRows = rows.map((h) => Math.max(24, Math.floor(h * k)) + 'px').join(' ');
    const over = mb.scrollHeight - mb.clientHeight;
    if (over > 0) diag('13-mini-games.js:busFitTable', 'the panel still scrolls by ' + over + ' px after scaling the table to the room');
  } catch (e) {
    diag('13-mini-games.js:busFitTable', e);
  }
}
function busFit() {
  try {
    const card = document.querySelector("#mini[data-g='bus'] .fq-bus-card");
    const letter = card && card.querySelector('.fq-bus-letter');
    if (!letter) return;
    const cats = card.querySelector('.fq-bus-cats');
    const txt = (letter.textContent || '').trim();
    if (!txt) return;
    const cs = getComputedStyle(letter),
      ccs = getComputedStyle(card);
    // THE LETTER SITS IN A SQUARE, and the card is built around that square: a square of the card's own width means the
    // card is the same size for every letter of the twenty-two, however wide or tall the glyph is, and the card's height
    // is then the square plus the chips plus its own padding, with the band's leftover air left outside it.
    // The width comes from the panel, not from the card: the card is a flex item whose min-content width is the glyph
    // itself, so reading the card's own width here fed the last letter's size back into the next one and the square
    // grew on every render (measured: a 461 px square inside a 366 px card).
    // ...and it comes from the panel itself, because the card and its container both grow to their content's min-content
    // width: a glyph wider than the panel pushed the container out and the next fit read the pushed width back.
    const mcEl = card.parentElement,
      mcs2 = getComputedStyle(mcEl),
      miniEl = document.getElementById('mini'),
      mns = miniEl ? getComputedStyle(miniEl) : null;
    const innerW =
      Math.min(miniEl ? miniEl.clientWidth : 1e9, window.innerWidth || 1e9) -
      (mns ? parseFloat(mns.paddingLeft) + parseFloat(mns.paddingRight) : 0) -
      parseFloat(mcs2.paddingLeft) -
      parseFloat(mcs2.paddingRight) -
      parseFloat(ccs.paddingLeft) -
      parseFloat(ccs.paddingRight);
    const side = Math.round(innerW * 0.92);
    const budget = side * 0.96;
    if (!(side > 0 && budget > 0)) return;
    if (!whoFitCv) whoFitCv = document.createElement('canvas').getContext('2d');
    const cv = whoFitCv;
    const m = (px) => {
      cv.font = (cs.fontStyle || 'normal') + ' ' + (cs.fontWeight || '700') + ' ' + px + 'px ' + (cs.fontFamily || 'sans-serif');
      return cv.measureText(txt);
    };
    const fits = (px) => {
      const k = m(px);
      const h = (typeof k.actualBoundingBoxAscent === 'number' ? k.actualBoundingBoxAscent : px * 0.8) + (typeof k.actualBoundingBoxDescent === 'number' ? k.actualBoundingBoxDescent : px * 0.2);
      return k.width <= budget && h <= budget;
    };
    let lo = 40,
      hi = Math.max(lo, Math.round(budget * 2));
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid;
      else hi = mid - 1;
    }
    letter.style.fontSize = lo + 'px';
    // The glyph paints outside the line box it sits in - an Arabic letter's tail and dots run below the em box - so a
    // letter left at line-height 1 keeps a box as tall as its size and paints over the chips under it. The box is set
    // to the painted ink instead, and the ink is centred in it: the face reserves ascent the glyphs never use, so a
    // box centred on the line box leaves the letter low. Measured at 320: the tail sat on the chips before this.
    const k = m(lo);
    const pA = typeof k.actualBoundingBoxAscent === 'number' ? k.actualBoundingBoxAscent : lo * 0.8;
    const pD = typeof k.actualBoundingBoxDescent === 'number' ? k.actualBoundingBoxDescent : lo * 0.2;
    const fA = typeof k.fontBoundingBoxAscent === 'number' ? k.fontBoundingBoxAscent : pA;
    const fD = typeof k.fontBoundingBoxDescent === 'number' ? k.fontBoundingBoxDescent : pD;
    const delta = (fA - pA - (fD - pD)) / 2;
    letter.style.boxSizing = 'border-box';
    // line-height 0, not 1: the line box a font allocates is 1.87 of the size for this face (391 + 171 at 300 px), so a
    // letter at 599 px carried an 1120 px line box inside a 322 px box, and although only the glyph paints, the panel
    // counted that box and could be dragged by 58 px. With the line box at zero the only thing the panel sees is the
    // square, and the glyph paints inside it.
    letter.style.lineHeight = '0';
    letter.style.display = 'flex';
    letter.style.alignItems = 'center';
    letter.style.justifyContent = 'center';
    letter.style.width = side + 'px';
    letter.style.height = side + 'px';
    letter.style.paddingTop = Math.max(0, Math.round(-2 * delta)) + 'px';
    letter.style.paddingBottom = Math.max(0, Math.round(2 * delta)) + 'px';
  } catch (e) {
    diag('13-mini-games.js:busFit', e);
  }
}
let whoFitT = 0;
addEventListener('resize', () => {
  clearTimeout(whoFitT);
  whoFitT = setTimeout(() => {
    whoFit();
    busFit();
  }, 150);
});
function mWhoWord() {
  const t = M.t;
  t.cur = t.words[t.wi++ % t.words.length];
  mMark('who', WHOW.length, WHOW.indexOf(t.cur));
}
const MF2 = {
  whostart: () => {
    const t = M.t;
    whoHPrev = 0; // a new round starts at its own size rather than animating in from the last round's card
    whoSizePrev = 0;
    t.phase = 'play';
    mWhoWord();
    mRender();
    mTimer(t.secs, () => {
      t.phase = 'sum';
      beep(300, 0.4, 'sawtooth', 0.6);
      mRender();
    });
  },
  whook: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    t.last = 'kept'; // 1073: the next word rises, because this one was kept
    t.got[t.order[t.ri]]++;
    beep(880, 0.12, 'triangle');
    mWhoWord();
    mRender();
  },
  whoskip: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    t.last = 'skipped'; // 1073: the next word slides in from the reading side, because this one was passed over
    mWhoWord();
    mRender();
  },
  whonext: () => {
    const t = M.t;
    if (t.ri === 0) {
      t.ri = 1;
      t.phase = 'ready';
      mRender();
    } else {
      const a = t.got[0],
        b = t.got[1];
      mWin(a > b ? 0 : b > a ? 1 : -1, mScore(a, b));
    }
  },
  busstart: () => {
    const t = M.t;
    t.phase = 'play';
    t.letter = mR(BUSL);
    if (t.timed)
      mTimer(t.secs, () => {
        if (M.t === t && t.phase === 'play') MF2.busstop();
      });
    mRender();
  },
  busstop: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    mStop();
    t.phase = 'score';
    t.sc = BUSC.map(() => [0, 0]);
    beep(300, 0.3, 'triangle', 0.6);
    mRender();
  },
  bustimed: (v) => {
    M.t.timed = !!v;
    mRender();
  },
  bussc: (i, tm) => {
    const t = M.t;
    const v = t.sc[i][tm];
    t.sc[i][tm] = v === 0 ? 10 : v === 10 ? 5 : 0;
    mRender();
  },
  busdone: () => {
    const t = M.t;
    const a = t.sc.reduce((x, r) => x + r[0], 0),
      b = t.sc.reduce((x, r) => x + r[1], 0);
    mWin(a > b ? 0 : b > a ? 1 : -1, mScore(a, b));
  },
};
Object.assign(MF, MF2);
function mBusNew() {
  M.t = { phase: 'ready', timed: false, secs: 120, letter: '', sc: null };
}
function mBusView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') return mSolo(mEnd());
  if (t.phase === 'ready')
    c = `<div class="mp">${STR('mini.bus.title')}</div><div class="ml">${STR('mini.bus.rules', {items: BUSC.join('\u060C ')})}</div><label class="chk mrwt"><input type="checkbox" ${t.timed ? 'checked' : ''} onchange="MA(event,'bustimed',this.checked)"><span>${STR('mini.bus.timer_toggle', {secs: t.secs})}</span></label><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busstart')">${STR('mini.bus.reveal')}</button></div>`;
  else if (t.phase === 'play')
    // 1074: the letter is the round, so it gets a card of its own that fills the band, the seven categories sit inside
    // that card under it as chips rather than as one line of type, and the stop button keeps the foot. The letter
    // stamps in when the round opens and the chips follow it, in that order, because that is the order the round
    // happens in: the letter is revealed, then the list is what you have to fill.
    c = `<div class="ml">${STR('mini.bus.letter_label')}</div>${t.timed ? '<div class="bign sm2" id="mtm">' + t.secs + '</div>' : ''}<div class="mp fq-bus-card"><div class="bign bus fq-bus-letter">${E(t.letter)}</div><div class="fq-bus-cats">${BUSC.map((n) => `<span class="fq-bus-cat">${E(n)}</span>`).join('')}</div></div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busstop')">${STR('mini.bus.stop')}</button></div>`;
  else {
    const tot = [0, 1].map((k) => t.sc.reduce((x, r) => x + r[k], 0));
    c = `<div class="ml">${STR('mini.bus.score_hint', {letter: E(t.letter)})}</div><div class="busg"><div class="bh"></div><div class="bh c0">${bn(0)}</div><div class="bh c1">${bn(1)}</div>${BUSC.map((n, i) => `<div class="bc">${n}</div>` + [0, 1].map((k) => `<button type="button" class="bs v${t.sc[i][k]}" onpointerdown="MA(event,'bussc',${i},${k})">${t.sc[i][k]}</button>`).join('')).join('')}<div class="bc"><b>${STR('mini.bus.total')}</b></div><div class="bt">${tot[0]}</div><div class="bt">${tot[1]}</div></div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busdone')">${STR('mini.bus.done')}</button></div>`;
  }
  return mSolo(c, t.phase === 'play' ? 'fq-bus-play' : '');
}
const mSolo = (c, cls) => `<div class="mb solo${cls ? ' ' + cls : ''}"><div class="mc">${c}</div></div>`;
