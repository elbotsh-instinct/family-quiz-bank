// BANK CHECK AND FINAL EXPORT
// Question validation, paste import, final-file export, category settings

// ---- question validation + paste import
const DAL = { سهل: 0, متوسط: 1, وسط: 1, صعب: 2 };
const TIERD = (v) => {
  v = String(v)
    .trim()
    .replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x));
  if (DAL[v] != null) return DAL[v];
  const m = v.match(/(\d)$/);
  return m && +m[1] >= 1 && +m[1] <= NRMAX ? +m[1] - 1 : undefined;
};
const CAL = (c) => {
  c = String(c || '').trim();
  let i = CATS.indexOf(c);
  if (i >= 0) return i;
  const m = {
    كورة: 3,
    'كرة القدم': 3,
    'كرة قدم': 3,
    'كوره قدم': 3,
    معلومات: 5,
    'من انا': 6,
    'من أنا؟': 6,
    الدين: 0,
    ألغاز: 4,
    الغاز: 4,
    'الغاز ': 4,
    'صح او غلط': 8,
    'صح أو غلط': 8,
    'صح وغلط': 8,
    'صح/خطأ': 8,
    'كمل المثل': 9,
    'اكمل المثل': 9,
    أكمل: 9,
    رتب: 7,
    دخيل: 10,
    ايموجي: 11,
    'رتب حروف': 12,
    'ترتيب الحروف': 12,
    رتّب: 7,
  };
  return m[c] != null ? m[c] : -1;
};
const place = (c, d) => `(${CATS[c]} - ${dnl(d)})`;
function chkQ(q, c, d, alt) {
  const e = [],
    w = [],
    p = place(c, d) + (alt ? ' بديل' : '');
  if (!q) return { e: [`ناقص سؤال ${p}`], w };
  const who = c === WHO;
  const ty = tyOf(q.ty);
  if (q.ty && !ty) e.push(`${p}: نوع سؤال مش معروف (ترتيب / صح أو غلط / كمّل / الدخيل)`);
  if ((ty === 'ord' || ty === 'odd') && (q.it || []).length < 3)
    e.push(`${p}: ${TYL[ty]} محتاج 3 عناصر على الأقل (ع: عنصر | عنصر | ...)`);
  if (
    ty === 'odd' &&
    q.a &&
    (q.it || []).length &&
    !(q.it || []).map((x) => String(x).trim()).includes(String(q.a).trim())
  )
    e.push(`${p}: الدخيل لازم يبقى واحد من العناصر بالظبط`);
  if (ty === 'tf' && q.a && !/^(صح|غلط|خطأ|خطا)/.test(String(q.a).trim()))
    e.push(`${p}: إجابة صح أو غلط لازم تبدأ بكلمة صح أو غلط`);
  if (ty === 'fill' && q.q && !/(\.\.\.|…|_{2,})/.test(q.q))
    w.push(`${p}: سؤال كمّل من غير ... مكان الناقص`);
  if (who) {
    const cl = (q.clues || []).filter((x) => String(x).trim());
    if (cl.length < 3) e.push(`${p}: لازم 3 معلومات (الأصعب للأسهل)`);
  } else if (!String(q.q || '').trim()) e.push(`${p}: السؤال فاضي`);
  if (!String(q.a || '').trim()) e.push(`${p}: مفيش إجابة`);
  const ch = (q.ch || []).map((x) => String(x).trim()).filter(Boolean);
  if (ch.length) {
    if (ch.length !== 4 && ty !== 'tf') w.push(`${p}: الاختيارات ${ch.length} بدل 4`);
    if (q.a && ty !== 'tf' && !ch.includes(String(q.a).trim()))
      w.push(`${p}: الإجابة مش مكتوبة زي أحد الاختيارات بالظبط (مش مشكلة لو ده مقصود)`);
    if (new Set(ch).size !== ch.length) e.push(`${p}: اختيارات مكررة`);
  } else if (!who && ty !== 'tf' && ty !== 'odd')
    w.push(`${p}: مفيش اختيارات (مساعدة الاختيارات هتبان فاضية)`);
  if (!who && ty !== 'tf' && !String(q.hint || '').trim()) w.push(`${p}: مفيش تلميح`);
  return { e, w };
}
function chkBank(bank, onlyShape) {
  const e = [],
    w = [],
    st = {},
    seen = {};
  for (const c of ACT()) {
    st[c] = [];
    for (let d = 0; d < NR(); d++) {
      const cell = bank[c] && bank[c][d];
      const r = chkQ(
        cell && (cell.q || cell.a || (cell.clues || []).some((x) => x)) ? cell : null,
        c,
        d,
        false,
      );
      e.push(...r.e);
      w.push(...r.w);
      let s = r.e.length ? 'x' : r.w.length ? 'w' : 'ok';
      const keyOf = (x) => String(x.q || (x.clues || [])[0] || '').trim();
      if (cell && keyOf(cell)) {
        const k = keyOf(cell);
        if (seen[k]) {
          e.push(`سؤال مكرر ${place(c, d)}`);
          s = 'x';
        }
        seen[k] = 1;
      }
      let alt = false;
      if (cell && cell.alt && (cell.alt.q || cell.alt.a || (cell.alt.clues || []).some((x) => x))) {
        alt = true;
        const r2 = chkQ(cell.alt, c, d, true);
        e.push(...r2.e);
        w.push(...r2.w);
        const k2 = keyOf(cell.alt);
        if (k2) {
          if (seen[k2]) {
            e.push(`سؤال مكرر ${place(c, d)} بديل`);
          }
          seen[k2] = 1;
        }
        if (r2.e.length) s = 'x';
      }
      st[c].push({ s, alt });
    }
  }
  return { e, w, st };
}
function parseText(txt) {
  const errs = [],
    bank = CATS.map(() => Array.from({ length: NRMAX }, () => ({})));
  let cc = -1,
    dd = -1,
    blk = null,
    isAlt = false,
    altNext = false;
  const commit = () => {
    if (!blk) return;
    const b = blk;
    blk = null;
    if (cc < 0 || dd < 0) {
      errs.push('في سؤال قبل ما تحدد الفئة والمستوى (سطر ## الفئة | المستوى)');
      return;
    }
    let ty = '';
    if (b.n) {
      ty = tyOf(b.n);
      if (!ty) errs.push(`نوع سؤال مش معروف: ${b.n} (ترتيب / صح أو غلط / كمّل / الدخيل)`);
    }
    const o = {
      q: b.q || '',
      a: '',
      ch: b.ch || [],
      hint: b.t || '',
      ty,
      it: b.it || [],
      clues: [b.m1 || '', b.m2 || '', b.m3 || ''],
    };
    if (!o.ch.length) o.ch = tych(o);
    let a = (b.j || '').trim();
    if (/^[1-4١-٤]$/.test(a) && o.ch.length) {
      const n = +String(a).replace(/[١-٤]/g, (x) => '١٢٣٤'.indexOf(x) + 1);
      a = o.ch[n - 1] || a;
    }
    o.a = a;
    const cell = bank[cc][dd];
    if (altNext || b.alt) {
      if (cell.alt) errs.push(`أكتر من بديل في ${place(cc, dd)}`);
      else cell.alt = o;
    } else if (cell.q !== undefined || (cell.a !== undefined && cell.a !== '')) {
      errs.push(`أكتر من سؤال أساسي في ${place(cc, dd)} (اكتب كلمة بديل قبل الثاني)`);
    } else {
      const al = cell.alt;
      Object.assign(cell, o);
      if (al) cell.alt = al;
    }
    altNext = false;
  };
  const lines = String(txt || '')
    .replace(/\r/g, '')
    .split('\n');
  for (let ln of lines) {
    const raw = ln;
    ln = ln.trim();
    if (!ln) {
      commit();
      continue;
    }
    if (ln[0] === '(') continue;
    let m;
    if ((m = ln.match(/^#+\s*(.+?)\s*[|،\-–:]\s*(.+)$/))) {
      commit();
      const c = CAL(m[1]),
        d = TIERD(m[2]);
      if (c < 0) errs.push(`فئة مش معروفة: ${m[1]}`);
      if (d == null) errs.push(`مستوى مش معروف: ${m[2]} (سهل / متوسط / صعب)`);
      cc = c;
      dd = d == null ? -1 : d;
      continue;
    }
    if (/^(بديل|البديل)\s*:?\s*$/.test(ln)) {
      commit();
      altNext = true;
      continue;
    }
    m = ln.match(/^(س|خ|ج|ت|ن|ع|م1|م2|م3)\s*[:：]\s*(.*)$/);
    if (!m) {
      errs.push(`سطر مش مفهوم: ${raw.slice(0, 30)}`);
      continue;
    }
    const k = m[1],
      v = m[2].trim();
    if (
      (k === 'س' || k === 'م1') &&
      blk &&
      ((k === 'س' && blk.q !== undefined) || (k === 'م1' && blk.m1 !== undefined))
    )
      commit();
    if (!blk) blk = {};
    if (k === 'س') blk.q = v;
    else if (k === 'خ')
      blk.ch = v
        .split(/\s*\|\s*/)
        .map((x) => x.trim())
        .filter(Boolean);
    else if (k === 'ن') blk.n = v;
    else if (k === 'ع')
      blk.it = v
        .split(/\s*\|\s*/)
        .map((x) => x.trim())
        .filter(Boolean);
    else if (k === 'ج') blk.j = v;
    else if (k === 'ت') blk.t = v;
    else blk[k] = v;
  }
  commit();
  return { bank, errs };
}
const PTEMPLATE =
  '## دين | سهل\nس: سؤال تجريبي؟\nخ: الأول | الثاني | الثالث | الرابع\nج: الثاني\nت: تلميح قصير\n\nبديل\nس: سؤال بديل؟\nخ: أ | ب | ج | د\nج: ب\n\n## من أنا | سهل\nم1: المعلومة الأصعب\nم2: معلومة أسهل\nم3: المعلومة الأسهل\nج: الاسم\n\n## جغرافيا | سهل\nن: صح أو غلط\nس: القاهرة عاصمة مصر\nج: صح\n\n## جغرافيا | متوسط\nن: ترتيب\nس: رتّب من الشمال للجنوب\nع: الإسكندرية | القاهرة | الأقصر | أسوان\nج: الإسكندرية ثم القاهرة ثم الأقصر ثم أسوان\n\n## ألغاز | سهل\nن: كمّل\nس: الباب اللي يفتح ... \nخ: بمفتاح | بالدق | بالحظ | بالصبر\nج: بمفتاح\n\n## معلومات عامة | سهل\nن: الدخيل\nس: مين الدخيل؟\nع: تفاح | موز | جزر | برتقال\nج: جزر\n\n(كمّل باقي الفئات والمستويات بنفس الشكل: ## الفئة | المستوى)';
let PST = { txt: '', rep: null, show: false, msg: '' };
function pstCheck() {
  const t = (PST.txt || '').trim();
  PST.rep = null;
  PST.msg = '';
  if (!t) {
    PST.msg = 'الصق الأسئلة الأول';
    pstRender();
    return;
  }
  if (t[0] === '{' || t[0] === '[') return pstJson(t);
  return pstText(t);
}
// The JSON branch: either the big bank file (refused here), a whole two-team board, or one team's board.
function pstJson(t) {
  let bank = null;
  try {
    const j = JSON.parse(t);
    if (j && j.cats) {
      PST.msg = 'ده ملف البنك الكبير (cats). استخدمه من "اختيار البنك".';
      pstRender();
      return;
    }
    let b = j && j.bank ? j.bank : j;
    if (Array.isArray(b) && b.length === 2 && Array.isArray(b[0]) && Array.isArray(b[0][0])) {
      PST.both = normBank(b);
      PST.rep = { both: true, r: [chkBank(PST.both[0]), chkBank(PST.both[1])] };
      pstRender();
      return;
    }
    if (Array.isArray(b) && b.length >= 7 && b.length <= CATS.length) {
      bank = normBank([b, b])[0];
    } else throw 0;
  } catch (e) {
    PST.msg = 'ملف JSON مش مفهوم';
    pstRender();
    return;
  }
  pstResult(bank, []);
}
// The pasted-text branch: parse the template, normalise both team copies, hand over to pstResult.
function pstText(t) {
  const p = parseText(t);
  pstResult(normBank([p.bank, p.bank])[0], p.errs);
}
// The tail both branches share: keep the normalised bank, check it, add the parse errors, render.
function pstResult(bank, errs) {
  PST.bank = bank;
  const r = chkBank(bank);
  r.e = errs.concat(r.e);
  PST.rep = { r: [r] };
  pstRender();
}
function pstApply() {
  const R = PST.rep;
  if (!R) return;
  if (R.both) {
    if (R.r.some((r) => r.e.length)) {
      return;
    }
    S.bank = PST.both;
    save();
    PST.rep = null;
    PST.msg = 'اتطبق على الفريقين';
    render();
    return;
  }
  const r = R.r[0];
  if (r.e.length) return;
  S.bank[S.tab] = normBank([PST.bank, PST.bank])[0];
  save();
  PST.rep = null;
  PST.txt = '';
  PST.msg = `اتطبق على أسئلة ${nm(S.tab)} (اللي هيجاوبها)`;
  render();
}
function pstRender() {
  const el = document.getElementById('pstr');
  if (el) el.innerHTML = pstInner();
}
function pstInner() {
  let h = '';
  if (PST.msg) h += `<div class="${/اتطبق/.test(PST.msg) ? 'okw' : 'dupw'}">${E(PST.msg)}</div>`;
  const R = PST.rep;
  if (!R) return h;
  R.r.forEach((r, bi) => {
    if (R.both) h += `<b>أسئلة ${E(nm(bi))}</b>`;
    h +=
      `<div class="pgrid" style="grid-template-columns:110px repeat(${NR()},1fr)"><span></span>` +
      Array.from({ length: NR() }, (_, d) => `<i>${dnl(d)}</i>`).join('');
    ACT().forEach((c) => {
      const cn = CATS[c];
      h +=
        `<span>${cn}</span>` +
        Array.from({ length: NR() }, (_, d) => d)
          .map((d) => {
            const s = r.st[c][d];
            const bk = R.both ? PST.both[bi] : PST.bank;
            const q = bk[c][d];
            return `<i class="${s.s}">${s.s === 'x' ? '✗' : s.s === 'w' ? ico('warn') : '✓'}${s.alt ? ' +بديل' : ''}${PST.show && q && q.a ? `<small>${E(q.a)}</small>` : ''}</i>`;
          })
          .join('');
    });
    h += '</div>';
    if (r.e.length)
      h +=
        `<div class="errl"><b>لازم تتصلح (${r.e.length}):</b>` +
        r.e
          .slice(0, 40)
          .map((x) => `<div>✗ ${E(x)}</div>`)
          .join('') +
        (r.e.length > 40 ? `<div>… و${r.e.length - 40} كمان</div>` : '') +
        '</div>';
    if (r.w.length)
      h +=
        `<div class="warl"><b>تنبيهات (${r.w.length}):</b>` +
        r.w
          .slice(0, 12)
          .map((x) => `<div>${ico('warn')} ${E(x)}</div>`)
          .join('') +
        (r.w.length > 12 ? `<div>… و${r.w.length - 12} كمان</div>` : '') +
        '</div>';
  });
  const bad = R.r.some((r) => r.e.length);
  h += `<div class="btns"><label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" style="width:auto" ${PST.show ? 'checked' : ''} onchange="PST.show=this.checked;pstRender()"> إظهار الإجابات</label><button type="button" class="ok" ${bad ? 'disabled' : ''} onclick="pstApply()">${R.both ? 'طبّق الملف' : 'طبّق على ' + E(nm(S.tab))}</button></div>`;
  return h;
}
function pasteBox() {
  return `<div class="card" style="margin-top:14px"><b>استيراد أسئلة بالنص أو JSON</b><div class="hintx">الصق الأسئلة هنا (أو اختار ملف). الأسئلة بتتحط في تبويب: <b>${E(nm(S.tab))}</b> (اللي هيجاوبها). التنسيق: سطر <code>## الفئة | المستوى</code> وبعده <code>س:</code> السؤال و<code>خ:</code> أربع اختيارات بينهم | و<code>ج:</code> الإجابة (نص أو رقم 1-4) و<code>ت:</code> تلميح. نوع السؤال (اختياري): <code>ن: ترتيب</code> أو <code>صح أو غلط</code> أو <code>كمّل</code> أو <code>الدخيل</code>، والعناصر في <code>ع: أ | ب | ج | د</code>. للبديل اكتب سطر <code>بديل</code>. من أنا: <code>م1: م2: م3:</code> و<code>ج:</code>.</div><textarea rows="6" id="pst" placeholder="## دين | سهل&#10;س: ..." oninput="PST.txt=this.value">${E(PST.txt)}</textarea><div class="btns"><button type="button" onclick="PST.txt=PTEMPLATE;render()">حط نموذج</button><button type="button" onclick="document.getElementById('pf').click()">اختار ملف نص/JSON</button><input type="file" id="pf" hidden accept=".txt,.json,text/plain,application/json" onchange="pstFile(this.files[0])"><button type="button" class="ok" onclick="pstCheck()">افحص</button></div><div id="pstr">${pstInner()}</div></div>`;
}
function pstFile(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    PST.txt = String(r.result || '');
    render();
  };
  r.readAsText(f);
}
// ---- export final (hidden questions)
function b64u(s) {
  return btoa(unescape(encodeURIComponent(s)));
}
function exportFinal() {
  const out = document.getElementById('exr');
  const e = [];
  [0, 1].forEach((t) => {
    const r = chkBank(S.bank[t]);
    r.e.forEach((x) => e.push(`${nm(t)}: ${x}`));
  });
  if (e.length) {
    out.innerHTML =
      `<div class="errl"><b>مينفعش تحفظ نسخة نهائية قبل ما تتصلح (${e.length}):</b>` +
      e
        .slice(0, 40)
        .map((x) => `<div>✗ ${E(x)}</div>`)
        .join('') +
      '</div>';
    return;
  }
  if (!SRCB) {
    out.innerHTML = '<div class="dupw">النسخة دي مفيهاش الكود الأصلي للتصدير</div>';
    return;
  }
  try {
    let src = decodeURIComponent(escape(atob(SRCB)));
    const pre = { v: Date.now(), names: S.names, pl: S.pl, bank: S.bank, chal: S.chal, cfg: S.cfg };
    const a = 'const PRE=null;';
    if (!src.includes(a)) throw 0;
    src = src.replace(
      a,
      "const PRE=(()=>{try{return JSON.parse(decodeURIComponent(escape(atob('" +
        b64u(JSON.stringify(pre)) +
        "'))))}catch(e){return null}})();",
    );
    const i = src.indexOf('const SAMPLE=['),
      j = src.indexOf('const TYS=');
    if (i > 0 && j > i) src = src.slice(0, i) + 'const SAMPLE=[];\n' + src.slice(j);
    const blob = new Blob([src], { type: 'text/html' });
    const el = document.createElement('a');
    el.href = URL.createObjectURL(blob);
    el.download = 'family-quiz-final.html';
    el.click();
    out.innerHTML =
      '<div class="okw">اتحفظت النسخة النهائية (الأسئلة مخفية، مفيش محرر). جربها قبل اللعب.</div>';
  } catch (x) {
    out.innerHTML = '<div class="dupw">حصلت مشكلة في التصدير</div>';
  }
}
function hiddenSetup() {
  const live = S.used && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  const dup = (S.names[0] || '').trim() && (S.names[0] || '').trim() === (S.names[1] || '').trim();
  return `<div class="setup"><h1>${APP_NAME}</h1>${dup ? '<div class="dupw">اسم الفريقين متشابه، غيّر واحد منهم عشان متتلخبطوش</div>' : ''}<div class="rules">كل فريق بيجاوب أسئلة الفريق التاني · 60 ثانية للسؤال · غلط = صفر ومفيش سرقة · مساعدات: اختيارات (نص النقط)، تغيير سؤال، تلميح (-5)</div>${live ? `<div class="btns"><button class="ok resume" onclick="resume()">كمّل المسابقة (${S.score[0]} - ${S.score[1]})</button></div>` : ''}${themeRow()}${chalBox()}${hidCfg()}${splitBox()}${teamCards()}<div class="foot"><button type="button" onclick="miniOpen()">ألعاب سريعة (دويلو)</button><button class="ok" onclick="start()">ابدأ المسابقة</button></div></div>`;
}

function chalBox() {
  return `<div class="card" style="margin-top:14px"><label class="chk"><input type="checkbox" ${S.chal ? 'checked' : ''} onchange="S.chal=this.checked;save();render()"><span><b>تحدي الفريق التاني</b><div class="hintx">${S.chal ? 'شغّال: لو إجابة الفريق غلط (وإجابته لسه مخفية)، الفريق التاني يقدر يجاوب نفس السؤال ويكسب <b>نص النقط</b> (بيتقرّب لفوق، مثلا 5 نقط تبقى 3). لو غلط مش بيخسر حاجة، والفريق الأصلي ياخد صفر. المساعدات والمربع بتاع السؤال مش بيتأثروا.' : 'مقفول: الغلط = صفر وبس.'}</div></span></label></div>`;
}

const prog = () =>
  (S.used && S.score && S.view !== 'setup') ||
  (S.used && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT());
function togCat(c, on) {
  if (prog()) return;
  let a = ACT().slice();
  if (on && !a.includes(c)) a.push(c);
  if (!on) a = a.filter((x) => x !== c);
  if (!a.length) {
    toast('لازم كاتيجوري واحدة على الأقل');
    render();
    return;
  }
  S.cfg = normCfg({ cats: a, rows: NR() });
  save();
  render();
}
function setRows(r) {
  if (prog()) return;
  if (r < 1 || r > NRMAX) return;
  S.cfg = normCfg({ cats: ACT(), rows: r });
  save();
  render();
}
function presetCfg() {
  if (prog()) return;
  S.cfg = normCfg(FQ.DCFG);
  save();
  render();
}
function cfgBox() {
  const A = ACT(),
    lk = prog();
  return `<div class="card" style="margin-top:14px"><b>الكاتيجوريز وعدد الأسئلة</b><div class="hintx">اختار الكاتيجوريز اللي هتلعبوها وعدد الصفوف (الأسئلة في كل كاتيجوري). النقط بتزيد 10 لكل صف: <b>${Array.from({ length: NR() }, (_, d) => BASE[d]).join(' / ')}</b>. كل فريق هيجاوب <b>${TOT()}</b> سؤال (${A.length} كاتيجوري × ${NR()}) والفريقين بنفس العدد بالظبط. الصفوف غير 3 بتتسمى مستوى 1، مستوى 2... وفي الاستيراد اكتب رقم المستوى (## دين | 4).</div>${lk ? '<div class="dupw">في مسابقة شغالة. خلّصها أو ابدأ من جديد الأول عشان تغيّر الإعداد.</div>' : ''}<div class="cats">${CATS.map((n, c) => `<label class="cp ${A.includes(c) ? 'on' : ''}"><input type="checkbox" ${A.includes(c) ? 'checked' : ''} ${lk ? 'disabled' : ''} onchange="togCat(${c},this.checked)"> ${E(n)}</label>`).join('')}</div><div class="btns"><span>عدد الصفوف:</span><button type="button" aria-label="أقل" ${lk ? 'disabled' : ''} onclick="setRows(${NR() - 1})">−</button><b style="min-width:28px;text-align:center">${NR()}</b><button type="button" aria-label="أكتر" ${lk ? 'disabled' : ''} onclick="setRows(${NR() + 1})">+</button><button type="button" ${lk ? 'disabled' : ''} onclick="presetCfg()">الأساسي (7 × 3)</button></div></div>`;
}
function hidCfg() {
  return `<div class="card hintx" style="margin-top:14px">${ACT().length} كاتيجوري × ${NR()} صفوف: ${ACT()
    .map((c) => E(CATS[c]))
    .join('، ')}. كل فريق عليه ${TOT()} سؤال.</div>`;
}
