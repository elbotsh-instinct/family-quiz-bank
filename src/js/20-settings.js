// SETTINGS
// Round 4: category list (phone) / two panes (TV). Every control writes the same CFG / S values as before.

let SXC = null; // open category on phone (TV always shows one)
let SXK = ''; // key of the row that just changed (gets a small tick)
const SXCATS = [
  ['snd', 'الصوت والاهتزاز', 'vol'],
  ['app', 'الشكل والشاشة', 'palette'],
  ['rules', 'قواعد اللعب', 'sliders'],
  ['data', 'الأسئلة والبيانات', 'db'],
  ['about', 'عن اللعبة والتحديث', 'info'],
];
const sxTV = () => {
  try {
    return matchMedia('(min-width: 901px) and (orientation: landscape)').matches;
  } catch (e) {
    return false;
  }
};
const sxTick = (k) =>
  SXK === k
    ? `<svg class="sxtk" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO.tick}"/></svg>`
    : '';
function sxDo(k, f) {
  f();
  SXK = k;
  hShow('set');
  clearTimeout(sxDo.t);
  sxDo.t = setTimeout(() => {
    SXK = '';
    document.querySelectorAll('.sxtk').forEach((e) => e.remove());
  }, 1600);
}
function utoast(msg, undo) {
  document.querySelectorAll('.utoast').forEach((e) => e.remove());
  const d = document.createElement('div');
  d.className = 'utoast';
  d.setAttribute('role', 'status');
  d.innerHTML = `<span>${E(msg)}</span><button type="button">تراجع</button>`;
  d.querySelector('button').onclick = () => {
    clearTimeout(d.t);
    d.remove();
    try {
      undo();
    } catch (e) { diag('20-settings.js:45', e); }
  };
  document.body.appendChild(d);
  d.t = setTimeout(() => d.remove(), 7000);
}
const sxName = (k) => (SXCATS.find((c) => c[0] === k) || [])[1] || '';
const sxRow = (k, t, d, ctl, extra) =>
  `<div class="sxr ${extra || ''}" data-k="${k}"><span class="sxt"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><span class="sxc">${ctl}${sxTick(k)}</span></div>`;
const sxSw = (k, on, fn, t, d, badge) =>
  `<button type="button" class="sxr sxs" data-k="${k}" role="switch" aria-checked="${on}" onclick="sxDo('${k}',()=>{${fn}})"><span class="sxt"><b>${t}${badge ? `<em class="sxbd">${badge}</em>` : ''}</b>${d ? `<small>${d}</small>` : ''}</span><span class="sxc"><i class="sw ${on ? 'on' : ''}"><u></u></i>${sxTick(k)}</span></button>`;
const sxBtn = (fn, t, cls) => `<button type="button" class="sxb ${cls || ''}" onclick="${fn}">${t}</button>`;
const sxSeg = (k, opts, cur, fn) =>
  `<span class="sxseg" role="group">${opts.map((o) => `<button type="button" class="${o[0] === cur ? 'on' : ''}" aria-pressed="${o[0] === cur}" onclick="sxDo('${k}',()=>{${fn}(${o[0]})})">${o[1]}</button>`).join('')}</span>`;

function sxThemeCard(x) {
  const cols = (THSW[x[0]] || '').match(/#[0-9a-f]{6}/gi) || ['#e08a6a', '#e3a857', '#79b7ab'];
  const on = (CFG.theme || 'warm') === x[0];
  const tiles = [0, 1, 2, 1, 2, 0]
    .map((c) => `<i style="background:${cols[c]}"></i>`)
    .join('');
  return `<button type="button" class="sxth ${on ? 'on' : ''}" aria-pressed="${on}" onclick="sxDo('theme',()=>setTheme('${x[0]}'))"><span class="sxmb" data-t="${x[0]}"><s style="background:${cols[0]}"></s><span>${tiles}</span></span><b>${x[1]}</b></button>`;
}
function sxRoomPick() {
  const cur = CFG.room === 'img' && ROOM.ok ? 'img' : 'svg';
  // three states, not two: loaded, still coming, and not available. Saying "قريباً" while the pack is
  // simply still loading told the user it was never coming.
  const lab = ROOM.ok ? 'غرفة بالصور' : ROOM.loading ? 'غرفة بالصور (بيتحمّل...)' : 'غرفة بالصور (قريباً)';
  const b = (k, t, off) =>
    `<button type="button" class="${k === cur ? 'on' : ''}" ${off ? 'disabled' : ''} aria-pressed="${k === cur}" onclick="sxDo('room',()=>setRoomStyle('${k}'))">${t}</button>`;
  return `<div class="sxrp"><span class="sxseg" role="group">${b('svg', 'غرفة مرسومة')}${b('img', lab, !ROOM.ok)}</span></div>`;
}
// Called when the room pack changes state. If the settings panel is open on that row, it redraws in place
// instead of waiting for the user to close and reopen the panel.
function sxRoomRefresh() {
  const el = document.querySelector('.sxrp');
  if (el) el.outerHTML = sxRoomPick();
}
function sxSizeNow() {
  const v = CFG.ts || 1;
  return v < 0.95 ? 0.9 : v > 1.05 ? 1.2 : 1;
}
function sxSetTs(v) {
  CFG.ts = v;
  saveCfg();
  applyTs();
}
function sxSetSt(v) {
  CFG.st = v;
  saveCfg();
}
function sxSetTl(v) {
  CFG.tl = v;
  TIME = v;
  saveCfg();
}
function sxVolLive(el) {
  CFG.vol = el.value / 100;
  const o = el.parentNode.querySelector('.sxv');
  if (o) o.textContent = el.value + '%';
}
function sxVolEnd() {
  saveCfg();
  if (!CFG.mute) beep(880, 0.15, 'triangle');
  SXK = 'vol';
  const r = document.querySelector('[data-k="vol"] .sxc');
  if (r && !r.querySelector('.sxtk')) r.insertAdjacentHTML('beforeend', sxTick('vol'));
  clearTimeout(sxDo.t);
  sxDo.t = setTimeout(() => {
    SXK = '';
    document.querySelectorAll('.sxtk').forEach((e) => e.remove());
  }, 1600);
}
// ===== Full backup: one file with everything saved on this device (game, settings, history, seen questions)
const BKKEYS = () => [SK, 'fqecfg', HK, SEENK, SEENK2, MSEENK];
const BK_SCHEMA = 1;
const BKPREV = 'fqebkprev';
function bkBuild() {
  const keys = {};
  BKKEYS().forEach((k) => {
    try {
      const v = localStorage.getItem(k);
      if (v != null) keys[k] = v;
    } catch (e) { diag('20-settings.js:118', e); }
  });
  const d = new Date(),
    p2 = (n) => String(n).padStart(2, '0');
  const stamp = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  return {
    text: JSON.stringify({ app: 'fq-backup', v: 1, schemaVersion: BK_SCHEMA, ver: VER, at: d.toISOString(), sk: SK, keys }),
    name: 'family-quiz-backup-' + stamp + '.json',
  };
}
// primary path on every browser: a normal file download
function bkExport() {
  const o = bkBuild();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([o.text], { type: 'application/json' }));
  a.download = o.name;
  a.click();
  try {
    toast('اتحفظت نسخة احتياطية');
  } catch (e) { diag('20-settings.js:137', e); }
}
// secondary path: the system share sheet, only where the browser can share files (feature detection)
function bkCanShare() {
  try {
    if (!navigator.share || !navigator.canShare || typeof File !== 'function') return false;
    if (!(window.matchMedia && matchMedia('(pointer:coarse)').matches)) return false;
    return navigator.canShare({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] });
  } catch (e) {
    return false;
  }
}
function bkShare() {
  const o = bkBuild();
  let f;
  try {
    f = new File([o.text], o.name, { type: 'application/json' });
    navigator
      .share({ files: [f], title: 'نسخة ' + APP_NAME })
      .then(() => toast('اتبعتت النسخة'))
      .catch((e) => {
        if (e && e.name === 'AbortError') return;
        toast('المشاركة ماتمتش، استخدم حفظ ملف');
      });
  } catch (e) {
    toast('المشاركة ماتمتش، استخدم حفظ ملف');
  }
}
function bkCopy() {
  const t = bkBuild().text;
  const done = () => toast('اتنسخت النسخة كنص');
  const fb = () => {
    try {
      const x = document.createElement('textarea');
      x.value = t;
      x.setAttribute('readonly', '');
      x.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.appendChild(x);
      x.select();
      const ok = document.execCommand('copy');
      x.remove();
      ok ? done() : toast('النسخ ماتمش، استخدم حفظ ملف');
    } catch (e) {
      toast('النسخ ماتمش، استخدم حفظ ملف');
    }
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb);
    else fb();
  } catch (e) {
    fb();
  }
}

// the question history travels between two devices as text: small, copyable, and it never leaves the device on its own
const seenPack = () => JSON.stringify({ app: 'fq-seen', v: 1, ver: VER, at: new Date().toISOString(), ids: SEEN2 });
function seenShare() {
  const txt = seenPack();
  if (bkCanShare()) {
    try {
      navigator.share({ title: 'سجل الأسئلة', text: txt });
      return;
    } catch (e) { diag('20-settings.js:seenShare', e); }
  }
  try {
    navigator.clipboard.writeText(txt);
    toast('اتنسخ السجل، ابعته لجهاز تاني');
  } catch (e) {
    const box = '<h3>سجل الأسئلة</h3><textarea class="sxin" readonly rows="6">' + E(txt) + '</textarea><div class="btns"><button data-action="modal.close">تمام</button></div>';
    modal(box);
    const ta = document.querySelector('.sxin');
    if (ta) ta.addEventListener('focus', () => { try { ta.select(); } catch (e) {} });
  }
}
function seenImportAsk() {
  modal('<h3>ادمج سجل جهاز تاني</h3><p class="sxnote">الصق السجل اللي جالك من الجهاز التاني. اللي عندك مش هيضيع.</p><textarea id="seenin" class="sxin" rows="6" placeholder="الصق هنا"></textarea><div class="btns"><button class="ok" data-action="seen.merge">ادمج</button><button data-action="modal.close">إلغاء</button></div>');
  const el = document.getElementById('seenin');
  if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
}
function seenImportGo() {
  const el = document.getElementById('seenin');
  let j = null;
  try { j = JSON.parse(((el && el.value) || '').trim()); } catch (e) { j = null; }
  if (!j || !j.ids || typeof j.ids !== 'object') {
    toast('ده مش سجل أسئلة');
    return;
  }
  const mg = seenMerge(SEEN2, j.ids);
  SEEN2 = mg;
  try { localStorage.setItem(SEENK2, JSON.stringify(mg)); } catch (e) { diag('20-settings.js:seenImportGo', e); }
  closeModal();
  toast('اتدمج السجل: ' + Object.keys(mg).length + ' سؤال');
}
FQ.act('seen.share', () => seenShare());
FQ.act('seen.ask', () => seenImportAsk());
FQ.act('seen.merge', () => seenImportGo());
// write a set of keys over the device data; the old data is first saved as a safety snapshot
function bkApply(b, quiet) {
  const old = {};
  BKKEYS().forEach((k) => {
    const v = localStorage.getItem(k);
    if (v != null) old[k] = v;
  });
  try {
    localStorage.setItem(BKPREV, JSON.stringify({ at: new Date().toISOString(), ver: VER, keys: old }));
  } catch (e) {
    toast('مفيش مكان لنسخة أمان قبل الاستيراد، مفيش حاجة اتغيرت');
    return false;
  }
  try {
    BKKEYS().forEach((k) => {
      if (typeof b.keys[k] !== 'string') { localStorage.removeItem(k); return; }
      if (k !== SEENK2) { localStorage.setItem(k, b.keys[k]); return; }
      // the id-keyed history is combined, never replaced: a device's own record survives an import
      let inc = {};
      try { inc = JSON.parse(b.keys[k]) || {}; } catch (e) { inc = {}; }
      const mg = seenMerge(SEEN2, inc);
      localStorage.setItem(k, JSON.stringify(mg));
      SEEN2 = mg;
    });
  } catch (e) {
    try {
      BKKEYS().forEach((k) => localStorage.removeItem(k));
      Object.keys(old).forEach((k) => localStorage.setItem(k, old[k]));
    } catch (e2) {}
    toast('الرجوع ماتمش، مفيش حاجة اتغيرت');
    return false;
  }
  window.__noSave = true;
  toast(quiet || 'اترجّعت النسخة');
  setTimeout(() => location.reload(), 500);
  return true;
}
function bkPrevInfo() {
  try {
    const j = JSON.parse(localStorage.getItem(BKPREV) || 'null');
    return j && j.keys && typeof j.keys === 'object' ? j : null;
  } catch (e) {
    return null;
  }
}
function bkUndoImport() {
  const j = bkPrevInfo();
  if (!j) return;
  ask('ترجّع اللي كان على الجهاز قبل آخر استيراد؟ اللي عليه دلوقتي هيتحفظ كنسخة أمان بدالها.', 'رجّع اللي قبل', () => {
    bkApply(j, 'اترجّع اللي كان قبل الاستيراد');
  });
}
function bkImport(f) {
  if (!f) return;
  const r = new FileReader();
  r.onerror = () => toast('الملف مااتفتحش');
  r.onload = () => {
    let j = null;
    try {
      j = JSON.parse(String(r.result || ''));
      if (!j || j.app !== 'fq-backup' || !j.keys || typeof j.keys !== 'object') throw 0;
      const st = JSON.parse(j.keys[SK] || 'null');
      if (!st || typeof st !== 'object') throw 0;
    } catch (e) {
      toast('ده مش ملف نسخة احتياطية بتاعة اللعبة');
      return;
    }
    const sv = +(j.schemaVersion || j.v || 1);
    if (!(sv <= BK_SCHEMA)) {
      toast('النسخة دي من إصدار أحدث من اللعبة. حدّث اللعبة الأول وبعدين رجّعها');
      return;
    }
    window.__bk = j;
    ask('ترجّع النسخة الاحتياطية؟ اللي على الجهاز دلوقتي (الأسماء والنقط والأسئلة والسجل) هيتبدل بيها. هنحتفظ بنسخة أمان من اللي عندك الأول.', 'رجّع النسخة', () => {
      bkApply(window.__bk);
    });
  };
  r.readAsText(f);
}
function sxClearAll() {
  ask('تمسح كل حاجة (الأسماء والأسئلة والنقط)؟ الأحسن تحفظ نسخة احتياطية الأول.', 'امسح الكل', () => {
    const bak = JSON.stringify(S);
    S = fresh();
    tStop();
    save();
    try {
      render();
    } catch (e) { diag('20-settings.js:271', e); }
    utoast('اتمسح كل حاجة', () => {
      S = JSON.parse(bak);
      save();
      try {
        render();
      } catch (e) { diag('20-settings.js:277', e); }
    });
  });
}
function sxCurrent(k) {
  if (k === 'snd') return CFG.mute ? 'مكتوم' : 'شغّال · ' + Math.round(CFG.vol * 100) + '%';
  if (k === 'app') {
    const t = THEMES.find((x) => x[0] === CFG.theme) || THEMES[0];
    return t[1] + ' · خط ' + { 0.9: 'صغير', 1: 'عادي', 1.2: 'كبير' }[sxSizeNow()];
  }
  if (k === 'rules') return NR() + ' صفوف · ' + TIME + ' ثانية';
  if (k === 'data') return bankWhen().replace('الأسئلة ', '');
  return 'الإصدار ' + VER;
}
function sxPane(k) {
  const live = hLive();
  if (k === 'snd')
    return (
      sxSw('mute', !CFG.mute, "CFG.mute=!CFG.mute;saveCfg();if(!CFG.mute)beep(880,.15,'triangle')", 'الصوت', 'أصوات الوقت والإجابات والألعاب') +
      sxRow(
        'vol',
        'مستوى الصوت',
        'اسمعوا صوت تجريبي لما تسيبوا الشريط',
        `<input type="range" min="0" max="100" value="${Math.round(CFG.vol * 100)}" aria-label="مستوى الصوت" oninput="sxVolLive(this)" onchange="sxVolEnd()"><b class="sxv">${Math.round(CFG.vol * 100)}%</b>`,
        'sxvol sxcol',
      ) +
      sxSw('hap', CFG.hap !== false, 'CFG.hap=CFG.hap===false;saveCfg();if(CFG.hap!==false)buzz(30)', 'الاهتزاز', 'اهتزاز خفيف مع الإجابة الصح والغلط (على التابلت)')
    );
  if (k === 'app')
    return (
      `<div class="sxsec">شكل اللعبة</div><div class="sxthg">${THEMES.map(sxThemeCard).join('')}</div>` +
      `<div class="sxsec">شكل الغرفة</div>${sxRoomPick()}` +
      sxSw('light', !!CFG.light, "CFG.light=!CFG.light;saveCfg();applyTheme()", 'الوضع الفاتح', 'خلفية فاتحة للنهار، بالألوان الدافية بس', 'تجريبي') +
      sxRow(
        'ts',
        'حجم الخط',
        'اللعبة كلها بتكبر أو تصغر',
        sxSeg('ts', [[0.9, 'صغير'], [1, 'عادي'], [1.2, 'كبير']], sxSizeNow(), 'sxSetTs'),
        'sxcol',
      ) +
      `<div class="sxprev" aria-hidden="true">مين بنى أول مسجد في الإسلام؟</div>` +
      sxSw('rm', rmOn(), "CFG.rm=!rmOn();saveCfg();applyRm()", 'تقليل الحركة', 'يوقّف الحركات والتأثيرات. لو ما لمستوش بيمشي حسب إعدادات الجهاز') +
      sxRow('perf', 'سرعة الجهاز', 'خفيف بيشيل التغبيش والضلال التقيلة لو التابلت بطيء. تلقائي بيختبر الجهاز', sxSeg('perf', [[0, 'تلقائي'], [1, 'خفيف'], [2, 'كامل']], FQ.perf.mode(), 'sxSetPerf'), 'sxcol') +
      sxSw('wk', CFG.wk !== false, "CFG.wk=CFG.wk===false;saveCfg();if(CFG.wk===false){try{__wl&&__wl.release()}catch(e){}}else wake()", 'خلّي الشاشة منوّرة', 'الشاشة متطفيش وانتوا بتلعبوا') +
      sxSw('wh', !!CFG.wh, "CFG.wh=!CFG.wh;saveCfg()", 'عجلة العقاب', 'زرار في شاشة النتيجة يلفّ عقوبة للفريق الخسران') +
      (CFG.wh ? sxRow('whe', 'عقوبات العجلة', 'اكتبوا عقوباتكم أو سيبوها الجاهزة', sxBtn('wheelEdit()', 'عدّل')) : '') +
      `<div class="sxsec">الشاشة</div>` +
      sxRow('fs', 'ملء الشاشة', 'يخفي أشرطة الجهاز', sxBtn('fs()', 'شغّل / وقّف')) +
      sxRow('disp', 'شاشة العرض (للتلفزيون)', 'تفتح نافذة تانية بالنتيجة والسؤال', sxBtn('openDisplay()', 'افتح'))
    );
  if (k === 'rules')
    return (
      sxRow(
        'rows',
        'عدد الأسئلة في كل موضوع',
        live ? 'غير متاح وفي مسابقة شغالة' : 'كل صف أصعب من اللي قبله، والنقط بتزيد 10',
        `<span class="sxstep"><button type="button" aria-label="أقل" ${live || NR() <= 1 ? 'disabled' : ''} onclick="sxDo('rows',()=>hRows0(-1))">−</button><b>${NR()}</b><button type="button" aria-label="أكتر" ${live || NR() >= NRMAX ? 'disabled' : ''} onclick="sxDo('rows',()=>hRows0(1))">+</button></span>`,
      ) +
      sxSw('chal', !!S.chal, 'S.chal=!S.chal;save()', 'تحدي الفريق التاني', 'لو الإجابة غلط، الفريق التاني يجاوب بنص النقط') +
      sxRow(
        'st',
        'وقت التحدي (الفريق التاني)',
        S.chal ? 'لما الفريق التاني يجاوب بعد الغلط. مقفول يعني نفس وقت السؤال' : 'بيشتغل لما تشغّل "تحدي الفريق التاني"',
        sxSeg('st', [[0, 'مقفول'], [10, '10 ثواني'], [15, '15 ثانية']], CFG.st || 0, 'sxSetSt'),
        'sxcol',
      ) +
      sxSw('mrw', CFG.mrw !== false, "CFG.mrw=CFG.mrw===false;saveCfg()", '+10 للفايز في الألعاب السريعة', 'بعد اللعبة السريعة نسألكم لو الفايز ياخد +10') +
      sxRow(
        'tl',
        'وقت السؤال',
        'بالثواني. يبدأ من السؤال الجاي',
        sxSeg('tl', [[30, '30'], [45, '45'], [60, '60'], [90, '90']], TIME, 'sxSetTl'),
        'sxcol',
      )
    );
  if (k === 'data')
    return (
      `<div class="sxsec">الأسئلة</div>` +
      sxRow('bank', 'الأسئلة الجاهزة', 'بتتحدّث من الإنترنت وبتتحفظ على الجهاز', bankStatusHTML('fsync2'), 'sxcol') +
      sxRow('exp', 'حفظ الأسئلة اللي كتبتوها', 'ملف تحفظوه وتفتحوه بعدين', sxBtn('exp()', 'حفظ ملف')) +
      sxRow('imp', 'فتح ملف أسئلة', 'يرجّع أسئلة كنتوا حفظتوها', sxBtn("document.getElementById('f').click()", 'اختار ملف') + `<input type="file" id="f" hidden accept=".json" onchange="imp(this.files[0])">`) +
      `<div class="sxsec">نسخة احتياطية</div>` +
      sxRow('bke', 'احفظ نسخة احتياطية', 'ملف واحد فيه كل حاجة: الأسماء والنقط والأسئلة والسجل والإعدادات', sxBtn('bkExport()', 'حفظ ملف')) +
      (bkCanShare() ? sxRow('bks', 'ابعت النسخة', 'واتساب أو أي تطبيق على الجهاز', sxBtn('bkShare()', 'مشاركة')) : '') +
      sxRow('bkc', 'انسخ النسخة كنص', 'تلزق النص في ملاحظة أو رسالة تحفظها', sxBtn('bkCopy()', 'نسخ')) +
      sxRow('shs', 'شارك سجل الأسئلة', 'سجل الأسئلة اللي على الجهاز، تنقله لجهاز تاني', '<button type="button" class="sxb" data-action="seen.share">مشاركة</button>') +
      sxRow('shm', 'ادمج سجل جهاز تاني', 'الصق سجل جهاز تاني وادمجه، من غير ما يضيع اللي عندك', '<button type="button" class="sxb" data-action="seen.ask">الصق السجل</button>') +
      sxRow('bki', 'رجّع نسخة احتياطية', 'بيبدّل اللي على الجهاز بالنسخة، وبيسألك الأول', sxBtn("document.getElementById('bkf').click()", 'اختار ملف') + `<input type="file" id="bkf" hidden accept=".json,application/json" onchange="bkImport(this.files[0]);this.value=''">`) +
      (bkPrevInfo() ? sxRow('bku', 'رجّع اللي قبل آخر استيراد', 'نسخة أمان اتحفظت لوحدها قبل الاستيراد (<bdi dir="ltr">' + E(String(bkPrevInfo().at || '').slice(0, 10)) + '</bdi>)', sxBtn('bkUndoImport()', 'رجّع')) : '') +
      `<div class="sxsec dng">مسح (ينفع ترجعوا في آخر لحظة)</div>` +
      sxRow('hist', 'سجل الألعاب السابقة', 'كل الألعاب اللي خلصت', sxBtn('hClear()', `${ico('trash')} امسح`, 'dng'), 'dng') +
      sxRow('seen', 'سجل الأسئلة اللي اتسألت', 'مش بتتكرر لحد ما الموضوع يخلص', sxBtn('hSeen()', `${ico('trash')} صفّر`, 'dng'), 'dng') +
      sxRow('all', 'مسح كل حاجة', 'الأسماء والأسئلة والنقط. احفظ نسخة احتياطية الأول', sxBtn('sxClearAll()', `${ico('trash')} امسح الكل`, 'dng'), 'dng')
    );
  return (
    sxRow('ver', APP_NAME, 'الإصدار ' + E(VER) + ' (نسخة التحرير)', '') +
    sxRow('upd', 'تحديث اللعبة', 'بيجيب الجديد من الإنترنت. السجل والإعدادات والأسئلة بتفضل زي ما هي', appStatusHTML() + apkHTML(), 'sxcol') +
    sxRow('news', 'إيه الجديد', '', sxBtn("hShow('news')", 'اقرأ')) +
    sxRow('how', 'إزاي تلعب', 'طريقة اللعب والقواعد', sxBtn("hShow('how')", 'اقرأ')) +
    sxRow('about', 'عن اللعبة', '', sxBtn("hShow('about')", 'اقرأ')) +
    sxRow('cred', 'الشكر والمصادر', 'أصحاب الصور والتراخيص', sxBtn("hShow('credits')", 'اقرأ')) +
    `<details class="sxadv"><summary>أدوات متقدمة</summary><div class="hbtns2"><button type="button" onclick="sample()">أسئلة تجريبية</button><button type="button" onclick="document.getElementById('bbf3').click()">اختار ملف أسئلة جاهزة</button><input type="file" id="bbf3" hidden accept=".json,application/json" onchange="bbFile(this.files[0]);toast('اتحمّل الملف')"><button type="button" onclick="exportFinal()">حفظ نسخة نهائية (أسئلة مخفية)</button></div><div id="exr"></div></details>`
  );
}
function hRows0(d) {
  setRows(NR() + d);
}
function sxOpen(k) {
  SXC = k;
  hShow('set');
}
function sxBack() {
  if (SXC && !sxTV()) {
    SXC = null;
    hShow('set');
  } else hShow('main');
}
function sxPage() {
  const tv = sxTV();
  const cat = SXC || (tv ? 'snd' : null);
  const nav = SXCATS.map(
    (c) =>
      `<button type="button" class="sxn ${cat === c[0] ? 'on' : ''}" onclick="sxOpen('${c[0]}')"><span class="sxi">${ico(c[2])}</span><span class="sxt"><b>${c[1]}</b><small>${sxCurrent(c[0])}</small></span><span class="sxch">${ico('chev')}</span></button>`,
  ).join('');
  const title = !tv && cat ? sxName(cat) : 'الإعدادات';
  return `<div class="hpage sxp ${cat ? 'open' : ''}"><div class="hphead"><button type="button" class="hback" onclick="sxBack()">رجوع ›</button><h2>${title}</h2></div><div class="sxwrap"><div class="sxnav">${nav}</div>${cat ? `<div class="sxbody" data-cat="${cat}">${tv ? `<h3 class="sxh">${sxName(cat)}</h3>` : ''}${sxPane(cat)}</div>` : ''}</div></div>`;
}
function hSet() {
  return sxPage();
}
