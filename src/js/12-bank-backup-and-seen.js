// BANK BACKUP AND SEEN
// Bank backup file, seen-question memory

const BB = { snap: null, msg: '', ok: true, src: '', log: [], count: null };
// 1114: THE SCREEN READS ONE THING, AND IT IS NOT BB.stuck. BB.stuck means "an attempt failed", and 1105 needs that the
// moment it happens (a window with no bank and no failure let a game start on an empty board). But a bank that failed
// once and is being retried is not a stuck player: measured on a cold profile with two failures then success, the card
// said «مفيش أسئلة على الجهاز» for 3.2 s to a phone that then played perfectly. So the surfaces ask this instead: stuck
// AND nothing on its way. Refusals conclude at once (a wrong version answers the same way three times), so the card
// still appears immediately when the page is genuinely stuck.
function bankDown() {
  return !!(typeof BB !== 'undefined' && BB && BB.stuck && !BB.retrying);
}
function bbFile(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(String(r.result || ''));
      if (!j || !Array.isArray(j.cats)) throw 0;
      BB.snap = j;
      BB.src = 'manual';
      // 1116: no separate field for the declared version. BB.snap IS the file, so BB.snap.version is what the status line
      // shows; a second copy written in two places and read nowhere is a fact that can drift from the one on screen.
      try {
        localStorage.setItem('fqebank', String(r.result || ''));
        localStorage.setItem(
          'fqebankmeta',
          JSON.stringify({ at: Date.now(), v: j.version || '', src: 'manual' }),
        );
      } catch (e) { diag('12-bank-backup-and-seen.js:20', e); }
      // 1116: THE COUNT, ONCE. It is what the player is told in the settings card and in the toast, and two counts from
      // two places drift.
      const nQ = (j.cats || []).reduce(
        (a, c) => a + ['easy', 'medium', 'hard'].reduce((b, t) => b + ((c && c[t]) || []).length, 0),
        0,
      );
      BB.msg = STR('backup.bank_loaded', {
        version: String(j.version || ''),
        // 1114: THE IMPORT NEVER WORKED, AND THIS IS WHY. This read `n: None` - `None` is not defined anywhere in the
        // app, so the ReferenceError jumped straight to the catch below, which sets BB.snap = null and says the file is
        // bad. Every import of a perfectly good bank ended on «ملف البنك مش سليم» with nothing played; measured on the
        // built page: after bbFile with a v999 bank, BB.src was 'manual', BB.importV 'v999' and BB.snap null. Found by
        // the S5 check written for Main's import-door ruling, not by reading.
        n: nQ,
        cats: j.cats.length,
      });
      BB.ok = true;
      // the file pickers in the bank box and in settings both come through here, so the confirmation lives here
      // 1116: «اتحمّل الملف» told the player a file had loaded and nothing about which bank it was, which is the one
      // sentence an import produces on the screen where it happens. It now names the version the file declares and how
      // many questions came with it - the same two facts the settings card carries, so the two cannot disagree.
      try { toast(STR('settings.toast.bank_loaded', { v: String(j.version || ''), n: nQ })); } catch (e) { diag('12-bank-backup-and-seen.js:26', e); }
    } catch (e) {
      BB.snap = null;
      BB.msg = STR('backup.bad_bank');
      BB.ok = false;
    }
    render();
  };
  r.readAsText(f);
}
const SEENK = 'fqeseen';
const SEENK2 = 'fqeseen2';
let SEEN = {};
let SEEN2 = {};
try {
  SEEN = JSON.parse(localStorage.getItem(SEENK) || '{}');
} catch (e) { diag('12-bank-backup-and-seen.js:46', e); }
try {
  SEEN2 = JSON.parse(localStorage.getItem(SEENK2) || '{}') || {};
} catch (e) { diag('12-bank-backup-and-seen.js:47', e); }
// 9.54: history is keyed by the bank's own id, and it is never wiped in bulk. The old text key stays as the
// fallback for an item that carries no id, so an edited bank still behaves.
const seenTextKey = (c, q) =>
  c + '|' + ((c === WHO ? q.clues && q.clues[0] : q.q) || '').trim().slice(0, 80) + (q.imgs && q.imgs.length ? '#' + q.imgs.join(',') : '');
const seenKey = (c, q) => (q && q.id ? 'id:' + q.id : seenTextKey(c, q));
// { id: [lastTs, count, missed] }
const seenMark = (c, q, ok) => {
  try {
    const k = seenKey(c, q);
    const r = SEEN2[k] || [0, 0, 0];
    SEEN2[k] = [Date.now(), (+r[1] || 0) + 1, (+r[2] || 0) + (ok ? 0 : 1)];
    localStorage.setItem(SEENK2, JSON.stringify(SEEN2));
  } catch (e) { diag('12-bank-backup-and-seen.js:mark2', e); }
};
// The order a pool is served in: never-seen first, then the one served longest ago, and between two served at
// about the same time, the one that has been missed more. Stable sort, so the shuffle inside each group stays.
const seenOrder = (c, pool) =>
  pool.sort((a, b) => {
    const A = SEEN2[seenKey(c, a)],
      B = SEEN2[seenKey(c, b)];
    if (!A && !B) return 0;
    if (!A) return -1;
    if (!B) return 1;
    if (+A[0] !== +B[0]) return +A[0] - +B[0];
    return (+B[2] || 0) - (+A[2] || 0);
  });
function seenClear() {
  SEEN = {};
  try {
    MSEEN = {};
    localStorage.removeItem(MSEENK);
  } catch (e) { diag('12-bank-backup-and-seen.js:60', e); }
  try {
    localStorage.removeItem(SEENK);
  } catch (e) { diag('12-bank-backup-and-seen.js:63', e); }
  BB.msg = STR('backup.seen_cleared');
  BB.ok = true;
  render();
}
// THE ANSWER KEY FOR DE-DUPLICATION (9.52). Two questions with the same answer should not sit on one
// board: 211 same-answer groups cover 503 of the live bank's items, and a pair inside one topic and tier
// lands together in a few boards out of a hundred. Comparison is normalised, or the obvious pairs are
// missed: alef forms unified, ta marbuta and alef maqsura folded, diacritics and tatweel dropped, Arabic
// Indic digits folded to ASCII so "\u0661\u0669\u0665\u0662" and "1952" compare equal, a leading alef-lam stripped, spaces collapsed.
// Numbers are never normalised away: a number is part of the answer.
function bbAnsKey(s) {
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, (d) => String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)))
    .replace(/[\u06F0-\u06F9]/g, (d) => String('\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\u0627\u0644/, '');
}
// 9.54 migration: the old store was keyed by category plus the first 80 characters of the question text. On
// the first run after the update each of those keys is matched to the question it names in the current bank
// and written as its id, dated now. Anything that does not match was edited before the update and will simply
// come round again. The old store is left untouched as a backup.
const seenMigrate = () => {
  try {
    if (localStorage.getItem('fqeseenmig')) return;
    const keys = Object.keys(SEEN || {});
    if (!keys.length) {
      localStorage.setItem('fqeseenmig', '1');
      return;
    }
    const now = Date.now();
    let hit = 0;
    for (const t of [0, 1]) {
      const b = S.bank && S.bank[t];
      if (!b) continue;
      for (const c of Object.keys(b))
        for (const d of Object.keys(b[c] || {})) {
          const q0 = b[c][d];
          if (!q0) continue;
          for (const q of [q0, q0.alt].filter(Boolean))
            if (q.id && SEEN[seenTextKey(c, q)] && !SEEN2['id:' + q.id]) {
              SEEN2['id:' + q.id] = [now, 1, 0];
              hit++;
            }
        }
    }
    localStorage.setItem(SEENK2, JSON.stringify(SEEN2));
    localStorage.setItem('fqeseenmig', '1');
    diag('12-bank-backup-and-seen.js seen migrate: ' + hit + ' ids mapped from ' + keys.length + ' old keys');
  } catch (e) { diag('12-bank-backup-and-seen.js:seenMigrate', e); }
};
// 9.54 prune: an id that has not been in the bank for 60 days goes, so the store cannot grow forever.
// combine two id-keyed stores: newest lastTs, higher count, higher missed (used by import and by the merge button)
const seenMerge = (a, b) => {
  const out = {};
  const put = (k, v) => {
    if (!Array.isArray(v)) return;
    const cur = out[k];
    if (!cur) { out[k] = [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0]; return; }
    out[k] = [Math.max(cur[0], Number(v[0]) || 0), Math.max(cur[1], Number(v[1]) || 0), Math.max(cur[2], Number(v[2]) || 0)];
  };
  [a, b].forEach((m) => {
    if (!m) return;
    Object.keys(m).forEach((k) => put(k, m[k]));
  });
  return out;
};
const seenPrune = () => {
  try {
    if (Date.now() - (+localStorage.getItem('fqeseenprune') || 0) < 86400e3) return;
    const ids = {};
    let n = 0;
    for (const t of [0, 1]) {
      const b = S.bank && S.bank[t];
      if (!b) continue;
      for (const c of Object.keys(b))
        for (const d of Object.keys(b[c] || {})) {
          const q0 = b[c][d];
          if (!q0) continue;
          if (q0.id) { ids[q0.id] = 1; n++; }
          if (q0.alt && q0.alt.id) { ids[q0.alt.id] = 1; n++; }
        }
    }
    if (!n) return;
    const cut = Date.now() - 60 * 86400e3;
    let gone = 0;
    for (const k of Object.keys(SEEN2))
      if (k.indexOf('id:') === 0 && !ids[k.slice(3)] && (+SEEN2[k][0] || 0) < cut) {
        delete SEEN2[k];
        gone++;
      }
    if (gone) localStorage.setItem(SEENK2, JSON.stringify(SEEN2));
    localStorage.setItem('fqeseenprune', String(Date.now()));
  } catch (e) { diag('12-bank-backup-and-seen.js:seenPrune', e); }
};
function bbApply() {
  seenMigrate();
  seenPrune();
  if (prog()) return;
  const sn = BB.snap;
  if (!sn) {
    BB.msg = STR('backup.pick_bank_first');
    BB.ok = false;
    render();
    return;
  }
  const idx = {};
  sn.cats.forEach((c) => {
    const i = CAL(c.name);
    if (i >= 0) idx[i] = c;
  });
  const shuf = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const TN = ['easy', 'medium', 'hard'],
    TA = [STR('level.easy'), STR('level.medium'), STR('level.hard')],
    tierOf = (d) => Math.min(2, Math.floor((d * 3) / NR()));
  const valid = (q, c) =>
    c === WHO
      ? q.clues.filter((x) => x.trim()).length >= 3 && q.a.trim()
      : q.q.trim() && q.a.trim();
  // 9.70: the spread is planned before a single question is placed. Every active category and level gets one
  // pool up front, built from the file the same way it always was (valid, picture ready, one entry per
  // question text plus pictures, served least recently seen first). A cell is then served from its own pool,
  // and only when that pool cannot serve it does the search widen: the same level with a repeated answer,
  // then the same level with a repeated picture, then another level of the same category (nearest first),
  // then another category at the same level. Each widening writes one line to BB.log, which is diagnostics
  // only and never reaches the screen. Nothing is written to the board until every cell is known to fill:
  // if one cell stays empty the old board is left exactly as it is and the message names the category, the
  // level, what was needed and what was available.
  const pools = {},
    cats = [],
    miss = [];
  ACT().forEach((c) => {
    const sc = idx[c];
    if (!sc) {
      miss.push(STR('backup.category_missing', {cat: CATS[c]}));
      return;
    }
    cats.push(c);
    pools[c] = [];
    for (let tr = 0; tr < 3; tr++) {
      const seen = {};
      const pool = shuf(
        (sc[TN[tr]] || [])
          .map((x) => FQ.normQ(x))
          .filter((q) => {
            if (!valid(q, c)) return false;
            if (!picReady(q)) return false;
            const k = (c === WHO ? q.clues[0] : q.q) + (q.imgs.length ? '#' + q.imgs.join(',') : '');
            if (seen[k]) return false;
            seen[k] = 1;
            return true;
          }),
      );
      seenOrder(c, pool);
      pools[c][tr] = pool;
    }
  });
  const nb = [0, 1].map((t) => S.bank[t].map((a) => a.slice())),
    boardA = {},
    boardI = {};
  const imgFree = (q) => !(q.imgs || []).some((i) => boardI[i]);
  const imgTake = (q) => (q.imgs || []).forEach((i) => (boardI[i] = 1));
  const log = [];
  BB.log = log;
  BB.count = null;
  try { window.__bbLog = log; } catch (e) { diag('12-bank-backup-and-seen.js:log', e); }
  const say = (cell, step, relaxed, used, reason) =>
    log.push({cell: cell, step: step, relaxed: relaxed, used: used, reason: reason});
  // serve one item from one pool. relaxAnswer lets an answer already on the board repeat, relaxPicture lets a
  // picture already on the board repeat. The lighter relaxation is always tried before the heavier one.
  const serve = (c, tr, relaxAnswer, relaxPicture) => {
    const p = pools[c] && pools[c][tr];
    if (!p || !p.length) return null;
    for (let i = 0; i < p.length; i++) {
      const q = p[i];
      if (!relaxAnswer && boardA[bbAnsKey(q.a)]) continue;
      if (!relaxPicture && !imgFree(q)) continue;
      return p.splice(i, 1)[0];
    }
    return null;
  };
  const nearer = (tr) =>
    [0, 1, 2].filter((x) => x !== tr).sort((a, b) => Math.abs(a - tr) - Math.abs(b - tr) || a - b);
  const cellName = (c, tr, t, d) => CATS[c] + ' / ' + TA[tr] + ' / ' + (t ? '2' : '1') + ' / ' + (d + 1);
  // allowPic is true for a main cell and false for an alternate: an alternate is optional, so it is never
  // served a picture already on the board, and it simply goes without rather than break that rule.
  const fillCell = (c, tr, t, d, allowPic) => {
    const cell = cellName(c, tr, t, d);
    let q = serve(c, tr, false, false);
    if (q) return q;
    q = serve(c, tr, true, false);
    if (q) {
      say(cell, 'b', 'answer', CATS[c] + ' / ' + TA[tr], 'the answer is already on the board');
      return q;
    }
    if (allowPic) {
      q = serve(c, tr, false, true);
      if (q) {
        say(cell, 'c', 'picture', CATS[c] + ' / ' + TA[tr], 'the picture is already on the board');
        return q;
      }
    }
    const near = nearer(tr);
    for (let k = 0; k < near.length; k++) {
      const tr2 = near[k];
      q = serve(c, tr2, true, false);
      if (q) {
        say(cell, 'd', 'answer', CATS[c] + ' / ' + TA[tr2], 'borrowed from another level, the answer repeats');
        return q;
      }
      if (allowPic) {
        q = serve(c, tr2, true, true);
        if (q) {
          say(cell, 'd', 'answer+picture', CATS[c] + ' / ' + TA[tr2], 'borrowed from another level, the answer and the picture repeat');
          return q;
        }
      }
    }
    const others = shuf(cats.filter((x) => x !== c));
    for (let k = 0; k < others.length; k++) {
      const c2 = others[k];
      q = serve(c2, tr, true, false);
      if (q) {
        say(cell, 'e', 'answer', CATS[c2] + ' / ' + TA[tr], 'borrowed from another category, the answer repeats');
        return q;
      }
      if (allowPic) {
        q = serve(c2, tr, true, true);
        if (q) {
          say(cell, 'e', 'answer+picture', CATS[c2] + ' / ' + TA[tr], 'borrowed from another category, the answer and the picture repeat');
          return q;
        }
      }
    }
    return null;
  };
  const cellsOf = (c) => {
    const out = [];
    for (let d = 0; d < NR(); d++) for (const t of [0, 1]) out.push([t, d, tierOf(d)]);
    return out;
  };
  // mains first, then the alternates, so an alternate never takes an item a main cell needed
  let needed = 0,
    filled = 0,
    altsNeeded = 0,
    alts = 0;
  const short = {},
    order = {};
  cats.forEach((c) => {
    order[c] = shuf(cellsOf(c));
    needed += order[c].length;
    order[c].forEach(([t, d, tr]) => {
      const q = fillCell(c, tr, t, d, true);
      const k = c + ':' + tr;
      if (!q) {
        short[k] = short[k] || {c: c, tr: tr, need: 0};
        short[k].need++;
        return;
      }
      nb[t][c][d] = Object.assign({}, q, {alt: null});
      boardA[bbAnsKey(q.a)] = 1;
      imgTake(q);
      filled++;
    });
  });
  BB.count = {cellsNeeded: needed, cellsFilled: filled, altNeeded: 0, altFilled: 0, relaxed: log.length};
  if (Object.keys(short).length) {
    const lines = miss.slice();
    Object.keys(short).forEach((k) => {
      const s = short[k];
      const left = (pools[s.c] && pools[s.c][s.tr]) || [];
      lines.push(STR('backup.pool_line', {cat: CATS[s.c], level: TA[s.tr], have: left.length, need: s.need}));
    });
    BB.ok = false;
    BB.msg = STR('backup.spread_refused', {list: lines.join(' | ')});
    render();
    return;
  }
  cats.forEach((c) => {
    order[c].forEach(([t, d, tr]) => {
      if (!nb[t][c][d]) return;
      altsNeeded++;
      const q = fillCell(c, tr, t, d, false);
      if (!q) return;
      nb[t][c][d].alt = Object.assign({}, q, {alt: null});
      boardA[bbAnsKey(q.a)] = 1;
      imgTake(q);
      alts++;
    });
  });
  BB.count.altNeeded = altsNeeded;
  BB.count.altFilled = alts;
  BB.count.relaxed = log.length;
  S.bank = nb;
  save();
  if (typeof picWarmBoard === 'function') picWarmBoard();
  BB.ok = true;
  BB.msg =
    STR('backup.spread_done', {filled: filled, alts: alts}) +
    (miss.length ? STR('backup.missing', {list: miss.join(' | ')}) : '');
  render();
}
function bbBox() {
  return `<div class="card" style="margin-top:14px"><b>${STR('backup.card_title')}</b><div class="hintx">${STR('backup.card_hint')}</div><div class="btns"><button type="button" onclick="document.getElementById('bbf').click()">${STR('backup.pick_bank_button')}</button><input type="file" id="bbf" hidden accept=".json,application/json" onchange="bbFile(this.files[0])"><button type="button" class="ok" ${BB.snap ? '' : 'disabled'} onclick="bbApply()">${STR('backup.spread_button')}</button><button type="button" onclick="seenClear()">${STR('backup.clear_seen_button')}</button></div>${BB.msg ? `<div class="${BB.ok ? 'okw' : 'dupw'}">${E(BB.msg)}</div>` : ''}</div>`;
}
