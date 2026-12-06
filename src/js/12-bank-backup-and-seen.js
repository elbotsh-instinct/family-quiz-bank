// BANK BACKUP AND SEEN
// Bank backup file, seen-question memory

const BB = { snap: null, msg: '', ok: true, src: '' };
function bbFile(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(String(r.result || ''));
      if (!j || !Array.isArray(j.cats)) throw 0;
      BB.snap = j;
      BB.src = 'manual';
      try {
        localStorage.setItem('fqebank', String(r.result || ''));
        localStorage.setItem(
          'fqebankmeta',
          JSON.stringify({ at: Date.now(), v: j.version || '', src: 'manual' }),
        );
      } catch (e) { diag('12-bank-backup-and-seen.js:20', e); }
      BB.msg =
        'اتحمّل ملف البنك (' +
        String(j.version || '') +
        '): ' +
        j.cats.reduce(
          (a, c) => a + ['easy', 'medium', 'hard'].reduce((b, t) => b + (c[t] || []).length, 0),
          0,
        ) +
        ' سؤال في ' +
        j.cats.length +
        ' كاتيجوري. دوس وزّع عشوائي.';
      BB.ok = true;
    } catch (e) {
      BB.snap = null;
      BB.msg = 'الملف مش بنك أسئلة صالح';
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
  BB.msg = 'اتصفّر سجل الأسئلة اللي اتسألت قبل كده';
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
    BB.msg = 'اختار ملف البنك الأول';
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
    TA = ['سهل', 'وسط', 'صعب'],
    tierOf = (d) => Math.min(2, Math.floor((d * 3) / NR()));
  const nb = [0, 1].map((t) => S.bank[t].map((a) => a.slice())),
    miss = [];
  let filled = 0,
    alts = 0;
  const valid = (q, c) =>
    c === WHO
      ? q.clues.filter((x) => x.trim()).length >= 3 && q.a.trim()
      : q.q.trim() && q.a.trim();
  // 9.52: one answer per board. Pairs that matter cross topics and tiers (two questions answering
  // الإسماعيلية, two answering القاهرة), so a pool-level rule cannot see them. Every placement,
  // main or alternate, skips an answer already on this board, including the other team's copy. The
  // preference is greedy and falls back to a repeat only when the board cannot otherwise fill, which is
  // what keeps a verdict topic (two distinct answers) from emptying a cell.
  // 9.55: one picture per board, a hard rule. The same flag or landmark photo sits under several questions
  // (86 flags carry 175 questions), so two questions on one board could show the same picture. A question whose
  // picture is already on the board (any of its pictures, main or alternate, either team) is never placed; a cell
  // that cannot be filled without one stays empty and is reported as missing instead.
  const boardA = {};
  const boardI = {};
  const imgFree = (q) => !(q.imgs || []).some((i) => boardI[i]);
  const imgTake = (q) => (q.imgs || []).forEach((i) => (boardI[i] = 1));
  ACT().forEach((c) => {
    const sc = idx[c];
    if (!sc) {
      miss.push(CATS[c] + ': مش موجودة في الملف');
      return;
    }
    for (let tr = 0; tr < 3; tr++) {
      const rows = [];
      for (let d = 0; d < NR(); d++) if (tierOf(d) === tr) rows.push(d);
      if (!rows.length) continue;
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
      const need = 2 * rows.length;
      // 9.54: order the pool instead of clearing it. A starved pool serves the least recently seen items
      // first rather than wiping the history, which is what the family noticed as repeats.
      seenOrder(c, pool);
      if (pool.length < need) {
        miss.push(`${CATS[c]} (${TA[tr]}): المتاح ${pool.length} والمطلوب ${need}`);
        continue;
      }
      const cells = [];
      [0, 1].forEach((t) => rows.forEach((d) => cells.push([t, d])));
      const take = () => {
        for (let i = 0; i < pool.length; i++)
          if (imgFree(pool[i]) && !boardA[bbAnsKey(pool[i].a)]) return pool.splice(i, 1)[0];
        for (let i = 0; i < pool.length; i++) if (imgFree(pool[i])) return pool.splice(i, 1)[0];
        return null;
      };
      shuf(cells).forEach(([t, d]) => {
        const q = take();
        if (!q) return;
        nb[t][c][d] = Object.assign({}, q, { alt: null });
        boardA[bbAnsKey(q.a)] = 1;
        imgTake(q);
        filled++;
      });
      shuf(cells).forEach(([t, d]) => {
        if (!nb[t][c][d]) return;
        const q = take();
        if (!q) return;
        nb[t][c][d].alt = Object.assign({}, q, { alt: null });
        boardA[bbAnsKey(q.a)] = 1;
        imgTake(q);
        alts++;
      });
    }
  });
  S.bank = nb;
  save();
  if (typeof picWarmBoard === 'function') picWarmBoard();
  BB.ok = !miss.length;
  BB.msg =
    `اتوزع أسئلة أساسية: ${filled}، وبدائل للتغيير: ${alts}، من غير تكرار، والفريقين متساويين.` +
    (miss.length ? ` ناقص: ${miss.join(' | ')}` : '');
  render();
}
function bbBox() {
  return `<div class="card" style="margin-top:14px"><b>بنك أسئلة كبير (اختياري)</b><div class="hintx">اختار ملف بنك أسئلة (JSON فيه cats بـ easy / medium / hard). اللعبة بتختار عشوائي لكل خانة من غير تكرار وبتجهز سؤال بديل لزرار "غيّر السؤال". لو الصفوف أكتر من 3 بتتوزع المستويات على الصفوف بالترتيب. تقدر تدوس وزّع تاني لتوزيع جديد.</div><div class="btns"><button type="button" onclick="document.getElementById('bbf').click()">اختار ملف البنك</button><input type="file" id="bbf" hidden accept=".json,application/json" onchange="bbFile(this.files[0])"><button type="button" class="ok" ${BB.snap ? '' : 'disabled'} onclick="bbApply()">وزّع عشوائي</button><button type="button" onclick="seenClear()">صفّر سجل الأسئلة اللي اتسألت</button></div>${BB.msg ? `<div class="${BB.ok ? 'okw' : 'dupw'}">${E(BB.msg)}</div>` : ''}</div>`;
}
