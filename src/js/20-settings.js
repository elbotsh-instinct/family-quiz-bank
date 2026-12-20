// SETTINGS
// Round 4: category list (phone) / two panes (TV). Every control writes the same CFG / S values as before.

let SXC = null; // open category on phone (TV always shows one)
let SXK = ''; // key of the row that just changed (gets a small tick)
const SXCATS = [
  ['snd', STR('settings.cat.sound'), 'vol'],
  ['app', STR('settings.cat.look'), 'palette'],
  ['rules', STR('settings.cat.rules'), 'sliders'],
  ['data', STR('settings.cat.data'), 'db'],
  ['about', STR('settings.cat.about'), 'info'],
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
  d.innerHTML = `<span>${E(msg)}</span><button type="button">${STR('settings.undo.button')}</button>`;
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
  // three states, not two: loaded, still coming, and not available. Saying "coming soon" while the pack is
  // simply still loading told the user it was never coming.
  const lab = ROOM.ok ? STR('settings.room.pictures') : ROOM.loading ? STR('settings.room.pictures_loading') : STR('settings.room.pictures_soon');
  const b = (k, t, off) =>
    `<button type="button" class="${k === cur ? 'on' : ''}" ${off ? 'disabled' : ''} aria-pressed="${k === cur}" onclick="sxDo('room',()=>setRoomStyle('${k}'))">${t}</button>`;
  return `<div class="sxrp"><span class="sxseg" role="group">${b('svg', STR('settings.room.drawn'))}${b('img', lab, !ROOM.ok)}</span></div>`;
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
    toast(STR('settings.toast.backup_saved'));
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
      .share({ files: [f], title: STR('settings.backup.version_prefix') + APP_NAME })
      .then(() => toast(STR('settings.toast.backup_shared')))
      .catch((e) => {
        if (e && e.name === 'AbortError') return;
        toast(STR('settings.toast.share_failed'));
      });
  } catch (e) {
    toast(STR('settings.toast.share_failed'));
  }
}
function bkCopy() {
  const t = bkBuild().text;
  const done = () => toast(STR('settings.toast.backup_copied'));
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
      ok ? done() : toast(STR('settings.toast.copy_failed'));
    } catch (e) {
      toast(STR('settings.toast.copy_failed'));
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
      navigator.share({ title: STR('settings.seen.title'), text: txt });
      return;
    } catch (e) { diag('20-settings.js:seenShare', e); }
  }
  try {
    navigator.clipboard.writeText(txt);
    toast(STR('settings.toast.seen_copied'));
  } catch (e) {
    const box = '<h3>' + STR('settings.seen.title') + '</h3><textarea class="sxin" readonly rows="6">' + E(txt) + '</textarea><div class="btns"><button data-action="modal.close">' + STR('settings.button.ok') + '</button></div>';
    modal(box);
    const ta = document.querySelector('.sxin');
    if (ta) ta.addEventListener('focus', () => { try { ta.select(); } catch (e) {} });
  }
}
function seenImportAsk() {
  modal('<h3>' + STR('settings.seen.merge_title') + '</h3><p class="sxnote">' + STR('settings.seen.merge_note') + '</p><textarea id="seenin" class="sxin" rows="6" placeholder="' + STR('settings.seen.merge_placeholder') + '"></textarea><div class="btns"><button class="ok" data-action="seen.merge">' + STR('settings.button.merge') + '</button><button data-action="modal.close">' + STR('settings.button.cancel') + '</button></div>');
  const el = document.getElementById('seenin');
  if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
}
function seenImportGo() {
  const el = document.getElementById('seenin');
  let j = null;
  try { j = JSON.parse(((el && el.value) || '').trim()); } catch (e) { j = null; }
  if (!j || !j.ids || typeof j.ids !== 'object') {
    toast(STR('settings.seen.bad_log'));
    return;
  }
  const mg = seenMerge(SEEN2, j.ids);
  SEEN2 = mg;
  try { localStorage.setItem(SEENK2, JSON.stringify(mg)); } catch (e) { diag('20-settings.js:seenImportGo', e); }
  closeModal();
  toast(STR('settings.seen.merged_prefix') + Object.keys(mg).length + STR('settings.seen.merged_suffix'));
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
    toast(STR('settings.toast.no_room_for_safety'));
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
    toast(STR('settings.toast.rollback_failed'));
    return false;
  }
  window.__noSave = true;
  toast(quiet || STR('settings.toast.backup_restored'));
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
  ask(STR('settings.confirm.rollback'), STR('settings.confirm.rollback_yes'), () => {
    bkApply(j, STR('settings.toast.rolled_back'));
  });
}
function bkImport(f) {
  if (!f) return;
  const r = new FileReader();
  r.onerror = () => toast(STR('settings.toast.file_not_opened'));
  r.onload = () => {
    let j = null;
    try {
      j = JSON.parse(String(r.result || ''));
      if (!j || j.app !== 'fq-backup' || !j.keys || typeof j.keys !== 'object') throw 0;
      const st = JSON.parse(j.keys[SK] || 'null');
      if (!st || typeof st !== 'object') throw 0;
    } catch (e) {
      toast(STR('settings.toast.not_a_backup'));
      return;
    }
    const sv = +(j.schemaVersion || j.v || 1);
    if (!(sv <= BK_SCHEMA)) {
      toast(STR('settings.toast.backup_too_new'));
      return;
    }
    window.__bk = j;
    ask(STR('settings.confirm.restore'), STR('settings.confirm.restore_yes'), () => {
      bkApply(window.__bk);
    });
  };
  r.readAsText(f);
}
function sxClearAll() {
  ask(STR('settings.confirm.wipe'), STR('settings.confirm.wipe_yes'), () => {
    const bak = JSON.stringify(S);
    S = fresh();
    tStop();
    save();
    try {
      render();
    } catch (e) { diag('20-settings.js:271', e); }
    utoast(STR('settings.toast.wiped'), () => {
      S = JSON.parse(bak);
      save();
      try {
        render();
      } catch (e) { diag('20-settings.js:277', e); }
    });
  });
}
// 9.95 build 1013: the bank is a second thing that can differ between two phones on the same build - three
// content publishes on Dec 17 rebuilt the page without touching version.json - so the row that names the build
// names the bank too. BB.snap is the bank this page is actually playing with: the embedded one, or a newer one
// it fetched, which is what a family is looking at.
function sxBankVer() {
  try {
    const v = BB && BB.snap && BB.snap.version;
    return v ? String(v) : '';
  } catch (e) {
    return '';
  }
}
function sxBankSuffix() {
  const v = sxBankVer();
  return v ? STR('settings.status.build_sep') + STR('settings.status.bank_label') + E(v) : '';
}
// The one way two phones on the same build can be playing different banks: the page fetches a newer bank and
// plays that one, while its own copy stays behind. The pane says both numbers when they differ and says nothing
// extra when they agree, so a page with nothing stale reads exactly as it did before this line existed. Only the
// version token is read out of the embedded bank, not the bank: the whole blob is a megabyte and this runs when
// the settings pane opens.
function sxBankEmbedded() {
  try {
    const el = document.getElementById('bbemb');
    if (!el) return '';
    const m = /"version"\s*:\s*"([^"]*)"/.exec(String(el.textContent).slice(0, 400));
    return m ? m[1] : '';
  } catch (e) {
    return '';
  }
}
function sxBankStaleSuffix() {
  const v = sxBankVer(),
    e = sxBankEmbedded();
  if (!v || !e || e === v) return '';
  return STR('settings.status.build_sep') + STR('settings.status.bank_embedded') + E(e);
}
function sxCurrent(k) {
  if (k === 'snd') return CFG.mute ? STR('settings.status.muted') : STR('settings.status.on') + Math.round(CFG.vol * 100) + '%';
  if (k === 'app') {
    const t = THEMES.find((x) => x[0] === CFG.theme) || THEMES[0];
    return t[1] + STR('settings.status.font_sep') + { 0.9: STR('settings.size.small'), 1: STR('settings.size.normal'), 1.2: STR('settings.size.large') }[sxSizeNow()];
  }
  if (k === 'rules') return NR() + STR('settings.status.rows_sep') + TIME + STR('settings.status.seconds');
  if (k === 'data') return bankWhen().replace(STR('settings.status.questions_label'), '');
  // 9.95 build 1009: this is the line the owner actually reads - the subtitle of the last row on the settings list - so the
  // build number goes here, not only in the pane behind it. Same source as the pane and as sw.js: APP_BUILD.
  // At 320 the subtitle has 170 px and the three-fact line measures 224, so the version is not repeated here: the
  // pane behind this row carries all three, and the version does not move between builds while the build and the
  // bank both do. Measured: "بناء 1012 · بنك v547" is 134 px, 36 px of room at the smallest phone.
  return STR('settings.status.build_label') + APP_BUILD + sxBankSuffix();
}
function sxPane(k) {
  const live = hLive();
  if (k === 'snd')
    return (
      sxSw('mute', !CFG.mute, "CFG.mute=!CFG.mute;saveCfg();if(!CFG.mute)beep(880,.15,'triangle')", STR('settings.sound.title'), STR('settings.sound.desc')) +
      sxRow(
        'vol',
        STR('settings.sound.volume'),
        STR('settings.sound.volume_hint'),
        `<input type="range" min="0" max="100" value="${Math.round(CFG.vol * 100)}" aria-label="${STR('settings.sound.volume')}" oninput="sxVolLive(this)" onchange="sxVolEnd()"><b class="sxv">${Math.round(CFG.vol * 100)}%</b>`,
        'sxvol sxcol',
      ) +
      sxSw('hap', CFG.hap !== false, 'CFG.hap=CFG.hap===false;saveCfg();if(CFG.hap!==false)buzz(30)', STR('settings.haptics.title'), STR('settings.haptics.desc'))
    );
  if (k === 'app')
    return (
      `<div class="sxsec">${STR('settings.section.themes')}</div><div class="sxthg">${THEMES.map(sxThemeCard).join('')}</div>` +
      `<div class="sxsec">${STR('settings.section.room')}</div>${sxRoomPick()}` +
      sxSw('light', !!CFG.light, "CFG.light=!CFG.light;saveCfg();applyTheme()", STR('settings.theme.light_title'), STR('settings.theme.light_desc'), STR('settings.badge.experimental')) +
      sxRow(
        'ts',
        STR('settings.font.title'),
        STR('settings.font.desc'),
        sxSeg('ts', [[0.9, STR('settings.size.small')], [1, STR('settings.size.normal')], [1.2, STR('settings.size.large')]], sxSizeNow(), 'sxSetTs'),
        'sxcol',
      ) +
      `<div class="sxprev" aria-hidden="true">${STR('settings.font.preview')}</div>` +
      sxSw('rm', rmOn(), "CFG.rm=!rmOn();saveCfg();applyRm()", STR('settings.motion.title'), STR('settings.motion.desc')) +
      sxRow('perf', STR('settings.speed.title'), STR('settings.speed.desc'), sxSeg('perf', [[0, STR('settings.speed.auto')], [1, STR('settings.speed.light')], [2, STR('settings.speed.full')]], FQ.perf.mode(), 'sxSetPerf'), 'sxcol') +
      sxSw('wk', CFG.wk !== false, "CFG.wk=CFG.wk===false;saveCfg();if(CFG.wk===false){try{__wl&&__wl.release()}catch(e){}}else wake()", STR('settings.wakelock.title'), STR('settings.wakelock.desc')) +
      sxSw('wh', !!CFG.wh, "CFG.wh=!CFG.wh;saveCfg()", STR('settings.wheel.title'), STR('settings.wheel.desc')) +
      (CFG.wh ? sxRow('whe', STR('settings.wheel.items_title'), STR('settings.wheel.items_desc'), sxBtn('wheelEdit()', STR('settings.button.edit'))) : '') +
      `<div class="sxsec">${STR('settings.section.screen')}</div>` +
      sxRow('fs', STR('settings.fullscreen.title'), STR('settings.fullscreen.desc'), sxBtn('fs()', STR('settings.fullscreen.button'))) +
      sxRow('disp', STR('settings.tv.title'), STR('settings.tv.desc'), sxBtn('openDisplay()', STR('settings.tv.button')))
    );
  if (k === 'rules')
    return (
      sxRow(
        'rows',
        STR('settings.rows.title'),
        live ? STR('settings.rows.locked') : STR('settings.rows.desc'),
        `<span class="sxstep"><button type="button" aria-label="${STR('settings.rows.less')}" ${live || NR() <= 1 ? 'disabled' : ''} onclick="sxDo('rows',()=>hRows0(-1))">−</button><b>${NR()}</b><button type="button" aria-label="${STR('settings.rows.more')}" ${live || NR() >= NRMAX ? 'disabled' : ''} onclick="sxDo('rows',()=>hRows0(1))">+</button></span>`,
      ) +
      sxSw('chal', !!S.chal, 'S.chal=!S.chal;save()', STR('settings.challenge.title'), STR('settings.challenge.desc')) +
      sxRow(
        'st',
        STR('settings.challenge.time_title'),
        S.chal ? STR('settings.challenge.time_desc') : STR('settings.challenge.time_note'),
        sxSeg('st', [[0, STR('settings.challenge.off')], [10, STR('settings.challenge.10s')], [15, STR('settings.challenge.15s')]], CFG.st || 0, 'sxSetSt'),
        'sxcol',
      ) +
      sxSw('mrw', CFG.mrw !== false, "CFG.mrw=CFG.mrw===false;saveCfg()", STR('settings.quick10.title'), STR('settings.quick10.desc')) +
      sxRow(
        'tl',
        STR('settings.qtime.title'),
        STR('settings.qtime.desc'),
        sxSeg('tl', [[30, '30'], [45, '45'], [60, '60'], [90, '90']], TIME, 'sxSetTl'),
        'sxcol',
      )
    );
  if (k === 'data')
    return (
      `<div class="sxsec">${STR('settings.section.questions')}</div>` +
      sxRow('bank', STR('settings.questions.ready_title'), STR('settings.questions.ready_desc'), bankStatusHTML('fsync2'), 'sxcol') +
      sxRow('exp', STR('settings.questions.save_title'), STR('settings.questions.save_desc'), sxBtn('exp()', STR('settings.button.save_file'))) +
      sxRow('imp', STR('settings.questions.open_title'), STR('settings.questions.open_desc'), sxBtn("document.getElementById('f').click()", STR('settings.button.pick_file')) + `<input type="file" id="f" hidden accept=".json" onchange="imp(this.files[0])">`) +
      `<div class="sxsec">${STR('settings.section.backup')}</div>` +
      sxRow('bke', STR('settings.backup.save_title'), STR('settings.backup.save_desc'), sxBtn('bkExport()', STR('settings.button.save_file'))) +
      (bkCanShare() ? sxRow('bks', STR('settings.backup.share_title'), STR('settings.backup.share_desc'), sxBtn('bkShare()', STR('settings.button.share'))) : '') +
      sxRow('bkc', STR('settings.backup.copy_title'), STR('settings.backup.copy_desc'), sxBtn('bkCopy()', STR('settings.button.copy'))) +
      sxRow('shs', STR('settings.seen.share_title'), STR('settings.seen.share_desc'), '<button type="button" class="sxb" data-action="seen.share">' + STR('settings.button.share') + '</button>') +
      sxRow('shm', STR('settings.seen.merge_title'), STR('settings.seen.merge_desc'), '<button type="button" class="sxb" data-action="seen.ask">' + STR('settings.seen.merge_button') + '</button>') +
      sxRow('bki', STR('settings.backup.restore_title'), STR('settings.backup.restore_desc'), sxBtn("document.getElementById('bkf').click()", STR('settings.button.pick_file')) + `<input type="file" id="bkf" hidden accept=".json,application/json" onchange="bkImport(this.files[0]);this.value=''">`) +
      (bkPrevInfo() ? sxRow('bku', STR('settings.rollback.title'), STR('settings.rollback.safety_note') + ' (<bdi dir="ltr">' + E(String(bkPrevInfo().at || '').slice(0, 10)) + '</bdi>)', sxBtn('bkUndoImport()', STR('settings.button.rollback'))) : '') +
      `<div class="sxsec dng">${STR('settings.section.clear')}</div>` +
      sxRow('hist', STR('settings.clear.games_title'), STR('settings.clear.games_desc'), sxBtn('hClear()', `${ico('trash')} ${STR('settings.button.clear')}`, 'dng'), 'dng') +
      sxRow('seen', STR('settings.clear.seen_title'), STR('settings.clear.seen_desc'), sxBtn('hSeen()', `${ico('trash')} ${STR('settings.button.reset')}`, 'dng'), 'dng') +
      sxRow('all', STR('settings.clear.all_title'), STR('settings.clear.all_desc'), sxBtn('sxClearAll()', `${ico('trash')} ${STR('settings.button.clear_all')}`, 'dng'), 'dng')
    );
  return (
    sxRow(
      'ver',
      APP_NAME,
      STR('settings.status.version_label') +
        E(VER) +
        STR('settings.status.build_sep') +
        STR('settings.status.build_label') +
        E(String(APP_BUILD)) +
        sxBankSuffix() +
        sxBankStaleSuffix() +
        STR('settings.status.editor_copy'),
      ''
    ) +
    sxRow('upd', STR('settings.update.title'), STR('settings.update.desc'), appStatusHTML() + apkHTML(), 'sxcol') +
    sxRow('news', STR('settings.about.whats_new'), '', sxBtn("hShow('news')", STR('settings.button.read'))) +
    sxRow('how', STR('settings.about.how_to_play'), STR('settings.about.how_to_play_desc'), sxBtn("hShow('how')", STR('settings.button.read'))) +
    sxRow('about', STR('settings.about.about_game'), '', sxBtn("hShow('about')", STR('settings.button.read'))) +
    sxRow('cred', STR('settings.about.credits'), STR('settings.about.credits_desc'), sxBtn("hShow('credits')", STR('settings.button.read'))) +
    `<details class="sxadv"><summary>${STR('settings.advanced.title')}</summary><div class="hbtns2"><button type="button" onclick="sample()">${STR('settings.advanced.sample')}</button><button type="button" onclick="document.getElementById('bbf3').click()">${STR('settings.advanced.pick_ready')}</button><input type="file" id="bbf3" hidden accept=".json,application/json" onchange="bbFile(this.files[0])"><button type="button" onclick="exportFinal()">${STR('settings.advanced.export_final')}</button></div><div id="exr"></div></details>`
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
  const title = !tv && cat ? sxName(cat) : STR('settings.title');
  return `<div class="hpage sxp ${cat ? 'open' : ''}"><div class="hphead"><button type="button" class="hback" onclick="sxBack()">${STR('settings.button.back')}</button><h2>${title}</h2></div><div class="sxwrap"><div class="sxnav">${nav}</div>${cat ? `<div class="sxbody" data-cat="${cat}">${tv ? `<h3 class="sxh">${sxName(cat)}</h3>` : ''}${sxPane(cat)}</div>` : ''}</div></div>`;
}
function hSet() {
  return sxPage();
}
