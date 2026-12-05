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
let SEEN = {};
try {
  SEEN = JSON.parse(localStorage.getItem(SEENK) || '{}');
} catch (e) { diag('12-bank-backup-and-seen.js:46', e); }
const seenKey = (c, q) =>
  c + '|' + ((c === WHO ? q.clues && q.clues[0] : q.q) || '').trim().slice(0, 80) + (q.imgs && q.imgs.length ? '#' + q.imgs.join(',') : '');
const seenMark = (c, q) => {
  try {
    SEEN[seenKey(c, q)] = 1;
    localStorage.setItem(SEENK, JSON.stringify(SEEN));
  } catch (e) { diag('12-bank-backup-and-seen.js:53', e); }
};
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
function bbApply() {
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
      {
        const fresh = pool.filter((q) => !SEEN[seenKey(c, q)]);
        if (fresh.length >= need) {
          const old = pool.filter((q) => SEEN[seenKey(c, q)]);
          pool.length = 0;
          fresh.concat(old).forEach((q) => pool.push(q));
        } else {
          pool.forEach((q) => delete SEEN[seenKey(c, q)]);
          try {
            localStorage.setItem(SEENK, JSON.stringify(SEEN));
          } catch (e) { diag('12-bank-backup-and-seen.js:135', e); }
          BB.reset = (BB.reset || 0) + 1;
        }
      }
      if (pool.length < need) {
        miss.push(`${CATS[c]} (${TA[tr]}): المتاح ${pool.length} والمطلوب ${need}`);
        continue;
      }
      let k = 0;
      const cells = [];
      [0, 1].forEach((t) => rows.forEach((d) => cells.push([t, d])));
      shuf(cells).forEach(([t, d]) => {
        nb[t][c][d] = Object.assign({}, pool[k++], { alt: null });
        filled++;
      });
      shuf(cells).forEach(([t, d]) => {
        if (k < pool.length) {
          nb[t][c][d].alt = Object.assign({}, pool[k++], { alt: null });
          alts++;
        }
      });
    }
  });
  S.bank = nb;
  save();
  BB.ok = !miss.length;
  BB.msg =
    `اتوزع أسئلة أساسية: ${filled}، وبدائل للتغيير: ${alts}، من غير تكرار، والفريقين متساويين.` +
    (miss.length ? ` ناقص: ${miss.join(' | ')}` : '');
  render();
}
function bbBox() {
  return `<div class="card" style="margin-top:14px"><b>بنك أسئلة كبير (اختياري)</b><div class="hintx">اختار ملف بنك أسئلة (JSON فيه cats بـ easy / medium / hard). اللعبة بتختار عشوائي لكل خانة من غير تكرار وبتجهز سؤال بديل لزرار "غيّر السؤال". لو الصفوف أكتر من 3 بتتوزع المستويات على الصفوف بالترتيب. تقدر تدوس وزّع تاني لتوزيع جديد.</div><div class="btns"><button type="button" onclick="document.getElementById('bbf').click()">اختار ملف البنك</button><input type="file" id="bbf" hidden accept=".json,application/json" onchange="bbFile(this.files[0])"><button type="button" class="ok" ${BB.snap ? '' : 'disabled'} onclick="bbApply()">وزّع عشوائي</button><button type="button" onclick="seenClear()">صفّر سجل الأسئلة اللي اتسألت</button></div>${BB.msg ? `<div class="${BB.ok ? 'okw' : 'dupw'}">${E(BB.msg)}</div>` : ''}</div>`;
}
