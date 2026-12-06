// BANK CHECK AND FINAL EXPORT
// Question validation, paste import, final-file export, category settings

// ---- question validation + paste import
// DAL (the difficulty words the parser accepts) lives in 11a-bank-content.js.
const TIERD = (v) => {
  v = String(v)
    .trim()
    .replace(/[\u0660-\u0669]/g, (x) => '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(x));
  if (DAL[v] != null) return DAL[v];
  const m = v.match(/(\d)$/);
  return m && +m[1] >= 1 && +m[1] <= NRMAX ? +m[1] - 1 : undefined;
};
const CAL = (c) => {
  c = String(c || '').trim();
  let i = CATS.indexOf(c);
  if (i >= 0) return i;
  const m = CALIAS;
  return m[c] != null ? m[c] : -1;
};
const place = (c, d) => `(${CATS[c]} - ${dnl(d)})`;
function chkQ(q, c, d, alt) {
  const e = [],
    w = [],
    p = place(c, d) + (alt ? STR('check.alt_suffix') : '');
  if (!q) return { e: [STR('check.missing_question', {place: p})], w };
  const who = c === WHO;
  const ty = tyOf(q.ty);
  if (q.ty && !ty) e.push(STR('check.unknown_type', {place: p}));
  if ((ty === 'ord' || ty === 'odd') && (q.it || []).length < 3)
    e.push(STR('check.needs_three', {place: p, type: TYL[ty]}));
  if (
    ty === 'odd' &&
    q.a &&
    (q.it || []).length &&
    !(q.it || []).map((x) => String(x).trim()).includes(String(q.a).trim())
  )
    e.push(STR('check.odd_one_out', {place: p}));
  if (ty === 'tf' && q.a && !/^(\u0635\u062d|\u063a\u0644\u0637|\u062e\u0637\u0623|\u062e\u0637\u0627)/.test(String(q.a).trim()))
    e.push(STR('check.tf_answer', {place: p}));
  if (ty === 'fill' && q.q && !/(\.\.\.|…|_{2,})/.test(q.q))
    w.push(STR('check.fill_dots', {place: p}));
  if (who) {
    const cl = (q.clues || []).filter((x) => String(x).trim());
    if (cl.length < 3) e.push(STR('check.needs_three_clues', {place: p}));
  } else if (!String(q.q || '').trim()) e.push(STR('check.empty_question', {place: p}));
  if (!String(q.a || '').trim()) e.push(STR('check.no_answer', {place: p}));
  const ch = (q.ch || []).map((x) => String(x).trim()).filter(Boolean);
  if (ch.length) {
    if (ch.length !== 4 && ty !== 'tf') w.push(STR('check.choices_count', {place: p, n: ch.length}));
    if (q.a && ty !== 'tf' && !ch.includes(String(q.a).trim()))
      w.push(STR('check.answer_not_in_choices', {place: p}));
    if (new Set(ch).size !== ch.length) e.push(STR('check.duplicate_choices', {place: p}));
  } else if (!who && ty !== 'tf' && ty !== 'odd')
    w.push(STR('check.no_choices', {place: p}));
  if (!who && ty !== 'tf' && !String(q.hint || '').trim()) w.push(STR('check.no_hint', {place: p}));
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
          e.push(STR('check.duplicate_question', {place: place(c, d)}));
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
            e.push(STR('check.duplicate_question_alt', {place: place(c, d)}));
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
      errs.push(STR('check.no_category_line'));
      return;
    }
    let ty = '';
    if (b.n) {
      ty = tyOf(b.n);
      if (!ty) errs.push(STR('check.unknown_type_line', {type: b.n}));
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
    if (/^[1-4\u0661-\u0664]$/.test(a) && o.ch.length) {
      const n = +String(a).replace(/[\u0661-\u0664]/g, (x) => '\u0661\u0662\u0663\u0664'.indexOf(x) + 1);
      a = o.ch[n - 1] || a;
    }
    o.a = a;
    const cell = bank[cc][dd];
    if (altNext || b.alt) {
      if (cell.alt) errs.push(STR('check.two_alts', {place: place(cc, dd)}));
      else cell.alt = o;
    } else if (cell.q !== undefined || (cell.a !== undefined && cell.a !== '')) {
      errs.push(STR('check.two_main', {place: place(cc, dd)}));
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
    if ((m = ln.match(/^#+\s*(.+?)\s*[|\u060C\-–:]\s*(.+)$/))) {
      commit();
      const c = CAL(m[1]),
        d = TIERD(m[2]);
      if (c < 0) errs.push(STR('check.unknown_category', {name: m[1]}));
      if (d == null) errs.push(STR('check.unknown_level', {name: m[2]}));
      cc = c;
      dd = d == null ? -1 : d;
      continue;
    }
    if (/^(\u0628\u062f\u064a\u0644|\u0627\u0644\u0628\u062f\u064a\u0644)\s*:?\s*$/.test(ln)) {
      commit();
      altNext = true;
      continue;
    }
    m = ln.match(/^(\u0633|\u062e|\u062c|\u062a|\u0646|\u0639|\u06451|\u06452|\u06453)\s*[:：]\s*(.*)$/);
    if (!m) {
      errs.push(STR('check.unreadable_line', {line: raw.slice(0, 30)}));
      continue;
    }
    const k = m[1],
      v = m[2].trim();
    if (
      (k === '\u0633' || k === '\u06451') &&
      blk &&
      ((k === '\u0633' && blk.q !== undefined) || (k === '\u06451' && blk.m1 !== undefined))
    )
      commit();
    if (!blk) blk = {};
    if (k === '\u0633') blk.q = v;
    else if (k === '\u062e')
      blk.ch = v
        .split(/\s*\|\s*/)
        .map((x) => x.trim())
        .filter(Boolean);
    else if (k === '\u0646') blk.n = v;
    else if (k === '\u0639')
      blk.it = v
        .split(/\s*\|\s*/)
        .map((x) => x.trim())
        .filter(Boolean);
    else if (k === '\u062c') blk.j = v;
    else if (k === '\u062a') blk.t = v;
    else blk[k] = v;
  }
  commit();
  return { bank, errs };
}
// PTEMPLATE (the example block the paste box shows) lives in 11a-bank-content.js.
let PST = { txt: '', rep: null, show: false, msg: '' };
function pstCheck() {
  const t = (PST.txt || '').trim();
  PST.rep = null;
  PST.msg = '';
  if (!t) {
    PST.msg = STR('check.paste_first');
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
      PST.msg = STR('check.big_bank_file');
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
    PST.msg = STR('check.bad_json');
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
    PST.ok = true; PST.msg = STR('check.applied_both');
    render();
    return;
  }
  const r = R.r[0];
  if (r.e.length) return;
  S.bank[S.tab] = normBank([PST.bank, PST.bank])[0];
  save();
  PST.rep = null;
  PST.txt = '';
  PST.ok = true; PST.msg = STR('check.applied_team', {team: nm(S.tab)});
  render();
}
function pstRender() {
  const el = document.getElementById('pstr');
  if (el) el.innerHTML = pstInner();
}
function pstInner() {
  let h = '';
  if (PST.msg) h += `<div class="${PST.ok ? 'okw' : 'dupw'}">${E(PST.msg)}</div>`;
  const R = PST.rep;
  if (!R) return h;
  R.r.forEach((r, bi) => {
    if (R.both) h += STR('check.questions_of_team', {team: E(nm(bi))});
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
            return `<i class="${s.s}">${s.s === 'x' ? '✗' : s.s === 'w' ? ico('warn') : '✓'}${s.alt ? ' ' + STR('check.alt_badge') : ''}${PST.show && q && q.a ? `<small>${E(q.a)}</small>` : ''}</i>`;
          })
          .join('');
    });
    h += '</div>';
    if (r.e.length)
      h +=
        `<div class="errl"><b>${STR('check.must_fix', {n: r.e.length})}</b>` +
        r.e
          .slice(0, 40)
          .map((x) => `<div>✗ ${E(x)}</div>`)
          .join('') +
        (r.e.length > 40 ? `<div>${STR('check.and_more', {n: r.e.length - 40})}</div>` : '') +
        '</div>';
    if (r.w.length)
      h +=
        `<div class="warl"><b>${STR('check.warnings', {n: r.w.length})}</b>` +
        r.w
          .slice(0, 12)
          .map((x) => `<div>${ico('warn')} ${E(x)}</div>`)
          .join('') +
        (r.w.length > 12 ? `<div>${STR('check.and_more', {n: r.w.length - 12})}</div>` : '') +
        '</div>';
  });
  const bad = R.r.some((r) => r.e.length);
  h += `<div class="btns"><label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" style="width:auto" ${PST.show ? 'checked' : ''} onchange="PST.show=this.checked;pstRender()"> ${STR('check.show_answers')}</label><button type="button" class="ok" ${bad ? 'disabled' : ''} onclick="pstApply()">${R.both ? STR('check.apply_file') : STR('check.apply_on', {team: E(nm(S.tab))})}</button></div>`;
  return h;
}
function pasteBox() {
  return `<div class="card" style="margin-top:14px"><b>${STR('check.import_title')}</b><div class="hintx">${STR('check.import_hint', {v1: E(nm(S.tab))})}</div><textarea rows="6" id="pst" placeholder="${STR('check.import_placeholder')}" oninput="PST.txt=this.value">${E(PST.txt)}</textarea><div class="btns"><button type="button" onclick="PST.txt=PTEMPLATE;render()">${STR('check.import_sample')}</button><button type="button" onclick="document.getElementById('pf').click()">${STR('check.import_pick_file')}</button><input type="file" id="pf" hidden accept=".txt,.json,text/plain,application/json" onchange="pstFile(this.files[0])"><button type="button" class="ok" onclick="pstCheck()">${STR('check.import_check')}</button></div><div id="pstr">${pstInner()}</div></div>`;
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
      `<div class="errl"><b>${STR('check.cannot_export', {n: e.length})}</b>` +
      e
        .slice(0, 40)
        .map((x) => `<div>✗ ${E(x)}</div>`)
        .join('') +
      '</div>';
    return;
  }
  if (!SRCB) {
    out.innerHTML = '<div class="dupw">' + STR('check.no_export_code') + '</div>';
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
      '<div class="okw">' + STR('check.final_saved') + '</div>';
  } catch (x) {
    out.innerHTML = '<div class="dupw">' + STR('check.export_failed') + '</div>';
  }
}
function hiddenSetup() {
  const live = S.used && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  const dup = (S.names[0] || '').trim() && (S.names[0] || '').trim() === (S.names[1] || '').trim();
  return `<div class="setup"><h1>${APP_NAME}</h1>${dup ? '<div class="dupw">' + STR('setup.dup_names') + '</div>' : ''}<div class="rules">${STR('setup.rules')}</div>${live ? `<div class="btns"><button class="ok resume" onclick="resume()">${STR('setup.resume', {a: S.score[0], b: S.score[1]})}</button></div>` : ''}${themeRow()}${chalBox()}${hidCfg()}${splitBox()}${teamCards()}<div class="foot"><button type="button" onclick="miniOpen()">${STR('editor.button.mini')}</button><button class="ok" onclick="start()">${STR('editor.button.start')}</button></div></div>`;
}

function chalBox() {
  return `<div class="card" style="margin-top:14px"><label class="chk"><input type="checkbox" ${S.chal ? 'checked' : ''} onchange="S.chal=this.checked;save();render()"><span><b>${STR('settings.challenge.title')}</b><div class="hintx">${STR('check.challenge_hint', {v1: S.chal ? STR('check.challenge_on') : STR('check.challenge_off')})}</div></span></label></div>`;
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
    toast(STR('check.need_category'));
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
  return `<div class="card" style="margin-top:14px"><b>${STR('check.cats_title')}</b><div class="hintx">${STR('check.cats_hint', {v1: Array.from({ length: NR() }, (_, d) => BASE[d]).join(' / '), v2: TOT(), v3: A.length, v4: NR()})}</div>${lk ? STR('check.locked_note') : ''}<div class="cats">${CATS.map((n, c) => `<label class="cp ${A.includes(c) ? 'on' : ''}"><input type="checkbox" ${A.includes(c) ? 'checked' : ''} ${lk ? 'disabled' : ''} onchange="togCat(${c},this.checked)"> ${E(n)}</label>`).join('')}</div><div class="btns"><span>${STR('check.rows_label')}</span><button type="button" aria-label="${STR('settings.rows.less')}" ${lk ? 'disabled' : ''} onclick="setRows(${NR() - 1})">−</button><b style="min-width:28px;text-align:center">${NR()}</b><button type="button" aria-label="${STR('settings.rows.more')}" ${lk ? 'disabled' : ''} onclick="setRows(${NR() + 1})">+</button><button type="button" ${lk ? 'disabled' : ''} onclick="presetCfg()">${STR('check.preset_default')}</button></div></div>`;
}
function hidCfg() {
  return `<div class="card hintx" style="margin-top:14px">${STR('check.cats_summary', {n: ACT().length, rows: NR()})}${ACT()
    .map((c) => E(CATS[c]))
    .join('\u060C ')}. ${STR('check.cats_total', {total: TOT()})}</div>`;
}
