// TOPBAR TEAMS SPLIT
// Score bar, team cards, random team split

const LFI = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M14 17h6M17 14v6" /></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c.8.800 1 1.500 1 2.500h6c0-1 .2-1.700 1-2.500A6 6 0 0012 3z"/></svg>',
  ],
  LFN = [STR('lf.choice'), STR('lf.change_question'), STR('lf.hint')];
function LFC(k, n, mx) {
  let p = '';
  for (let i = 0; i < mx; i++) p += '<u class="' + (i < n ? 'f' : '') + '"></u>';
  return `<div class="lfc${n < 1 ? ' used' : ''}"><i>${LFI[k]}</i><b>${LFN[k]}</b><span class="pips">${p}</span>${n < 1 ? '<em>' + STR('lf.used') + '</em>' : ''}<button type="button" class="lfq" aria-label="${STR('lf.explain')} ${LFN[k]}" onclick="lfInfo(${k})">!</button></div>`;
}
const LFT = [
  [
    STR('lf.choice'),
    STR('lf.choice_desc'),
  ],
  [STR('lf.change_question'), STR('lf.change_desc')],
  [
    STR('lf.hint'),
    STR('lf.hint_desc'),
  ],
];
function bigScore() {
  closeModal();
  const m = document.createElement('div');
  m.id = 'md';
  m.className = 'md bigsc';
  m.innerHTML =
    '<div class="bsx">' +
    [0, 1]
      .map(
        (t) =>
          `<div class="bs t${t}"><div class="bn">${bn(t)}</div><div class="bv">${S.score[t]}</div></div>`,
      )
      .join('') +
    '<div class="bh">' + STR('board.tap_to_go_back') + '</div></div>';
  m.addEventListener('pointerdown', closeModal);
  document.body.appendChild(m);
}
function lfInfo(k) {
  modal(
    `<h3>${LFT[k][0]}</h3><div style="text-align:right;line-height:1.9;font-size:clamp(16px,2.4vw,22px)">${LFT[k][1]}</div><div class="btns"><button class="ok" onclick="closeModal()">${STR('settings.button.ok')}</button></div>`,
  );
}
function topbarSlim() {
  return (
    '<div class="sbar">' +
    [0, 1]
      .map(
        (t) =>
          `<div class="sb t${t} ${S.turn === t ? 'on' : ''}"><i class="sd"></i><span class="sn">${bn(t)}</span><b class="sc" id="sc${t}" onclick="bigScore()">${shown[t]}</b></div>`,
      )
      .join('') +
    '</div>'
  );
}
function topbar() {
  return (
    '<div class="top">' +
    [0, 1]
      .map((t) => {
        const l = S.lf[t];
        const z = (n) => (n < 1 ? ' z' : '');
        return `<div class="team t${t} ${S.turn === t && S.view !== 'over' ? 'on' : ''}"><div class="head"><div class="nm">${bn(t)}${S.turn === t && S.view !== 'over' ? '<span class="yt">' + STR('teams.your_turn') + '</span>' : ''}${streak(t) >= 3 ? `<span class="stk">${ico('flame')} ${STR('teams.on_fire')} ${streak(t)} ${STR('teams.in_a_row')}</span>` : ''}</div><div class="sc" id="sc${t}" onclick="bigScore()" style="cursor:pointer">${shown[t]}</div></div>${S.view === 'over' ? `<div class="info"><div class="pl">${STR('teams.answered')} ${done(t)}/${TOT()}</div></div>` : `<div class="info"><div class="pl">${STR('teams.current_player')} <b>${E(player(t))}</b> · ${STR('teams.answered')} ${done(t)}/${TOT()}</div><div class="ll">${LFC(0, l.ch, 2)}${LFC(1, l.chg, 1)}${LFC(2, l.hint, 1)}</div></div>`}<div class="prog"><i style="width:${(done(t) / TOT()) * 100}%"></i></div></div>`;
      })
      .join('') +
    '</div>' +
    race()
  );
}
function setupEditorView() {
  const t = S.tab;
  const live = S.used && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  let h = `<div class="setup"><h1>${APP_NAME}${STR('setup.title_suffix')} <small style="font-size:14px;opacity:.7">${STR('setup.editor_copy')}</small></h1><div class="rules">${STR('setup.rules')}</div>${(S.names[0] || '').trim() && (S.names[0] || '').trim() === (S.names[1] || '').trim() ? '<div class="dupw">' + STR('setup.dup_names') + '</div>' : ''}${live ? `<div class="btns"><button class="ok resume" onclick="resume()">${STR('setup.resume', {a: S.score[0], b: S.score[1]})}</button></div>` : ''}${themeRow()}${chalBox()}${cfgBox()}${bbBox()}${splitBox()}${teamCards()}${pasteBox()}
<div class="card" style="margin-top:14px"><div class="tabs"><button class="${t == 0 ? 'on' : ''}" onclick="S.tab=0;render()">${STR('setup.tab', {team: bn(0), other: bn(1)})}</button><button class="${t == 1 ? 'on' : ''}" onclick="S.tab=1;render()">${STR('setup.tab', {team: bn(1), other: bn(0)})}</button></div>`;
  ACT().forEach((c) => {
    const cn = CATS[c];
    h += `<h3>${cn}</h3>`;
    Array.from({ length: NR() }, (_, d) => d).forEach((d) => {
      const q = S.bank[t][c][d];
      h += `<div class="qrow"><b>${dnl(d)}<br>${ptl(BASE[d])}</b>`;
      if (c === WHO) {
        h += `<div><label>${STR('editor.field.answer')}</label><input value="${E(q.a)}" onchange="setF(${t},${c},${d},'a',this.value)"><label>${STR('editor.field.note')}</label><input value="${E(q.q)}" onchange="setF(${t},${c},${d},'q',this.value)"></div><div>${[0, 1, 2].map((i) => `<label>${STR('editor.clue', {n: i + 1})} ${i == 0 ? STR('editor.clue.hardest') : i == 1 ? STR('editor.clue.half') : STR('editor.clue.easiest')}</label><input value="${E(q.clues[i] || '')}" onchange="setF(${t},${c},${d},'clue',this.value,${i})">`).join('')}</div></div>`;
      } else
        h += `<div><label>${STR('editor.field.type')}</label><select onchange="setF(${t},${c},${d},'ty',this.value);render()"><option value="">${STR('editor.type.normal')}</option>${TYS.map((k) => `<option value="${k}" ${q.ty === k ? 'selected' : ''}>${TYL[k]}</option>`).join('')}</select>${q.ty === 'ord' || q.ty === 'odd' ? `<label>${STR('editor.type.elements')}</label><input value="${E((q.it || []).join('|'))}" onchange="setF(${t},${c},${d},'it',this.value)">` : ''}<label>${STR('editor.field.question')}</label><textarea rows="2" onchange="setF(${t},${c},${d},'q',this.value)">${E(q.q)}</textarea></div><div><label>${STR('editor.field.answer_short')}</label><input value="${E(q.a)}" onchange="setF(${t},${c},${d},'a',this.value)"><label>${STR('editor.field.choices')}</label><input value="${E(q.ch.join('|'))}" onchange="setF(${t},${c},${d},'ch',this.value)"><label>${STR('editor.field.hint')}</label><input value="${E(q.hint)}" onchange="setF(${t},${c},${d},'hint',this.value)"></div></div>`;
    });
  });
  h += `</div><div class="foot"><button class="lf" onclick="sample()">${STR('editor.button.sample')}</button><button onclick="exp()">${STR('editor.button.save_questions')}</button><button onclick="document.getElementById('f').click()">${STR('editor.button.open_questions')}</button><input type="file" id="f" hidden accept=".json" onchange="imp(this.files[0])"><button onclick="newAll()">${STR('editor.button.clear_all')}</button><button type="button" onclick="exportFinal()">${STR('editor.button.export_final')}</button><button type="button" onclick="miniOpen()">${STR('editor.button.mini')}</button><button class="ok" onclick="start()">${STR('editor.button.start')}</button></div><div id="exr"></div></div>`;
  return h;
}
// ===== EDITOR BUILD: players, team split, paste import, final export
const NP = (t) => Math.max(1, (S.pl[t] || []).length);
function addPl(t) {
  if (S.pl[t].length >= 12) return;
  S.pl[t].push('');
  save();
  render();
}
function rmPl(t, i) {
  if (S.pl[t].length <= 1) return;
  S.pl[t].splice(i, 1);
  save();
  render();
}
function teamCards() {
  return (
    '<div class="grid">' +
    [0, 1]
      .map(
        (x) =>
          `<div class="card"><b>${STR('teams.team', {n: x + 1})}</b> <small style="opacity:.7">${STR('teams.players_count', {n: S.pl[x].length})}</small><input maxlength="24" value="${E(S.names[x])}" onchange="S.names[${x}]=this.value;save();render()">` +
          S.pl[x]
            .map(
              (p, i) =>
                `<div class="prow"><input maxlength="24" value="${E(p)}" placeholder="${STR('teams.player_placeholder', {n: i + 1})}" onchange="S.pl[${x}][${i}]=this.value;save()"><button type="button" class="x" aria-label="${STR('teams.remove_player')}" onclick="rmPl(${x},${i})" ${S.pl[x].length <= 1 ? 'disabled' : ''}>✕</button></div>`,
            )
            .join('') +
          `<button type="button" class="sm addp" onclick="addPl(${x})" ${S.pl[x].length >= 12 ? 'disabled' : ''}>${STR('teams.add_player')}</button></div>`,
      )
      .join('') +
    '</div>'
  );
}
// ---- team split
let SPLIT = { txt: '', res: null, lock: {}, anim: null, msg: '', shuf: false };
const splNames = () => {
  const seen = new Set(),
    o = [];
  (SPLIT.txt || '').split(/[\n,\u060C;\u061B]+/).forEach((x) => {
    x = x.trim();
    if (x && !seen.has(x)) {
      seen.add(x);
      o.push(x);
    }
  });
  return o;
};
const shufA = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function splitCalc(names) {
  const n = names.length,
    L = [[], []],
    free = [];
  names.forEach((x) => {
    const k = SPLIT.lock[x];
    if (k === 0 || k === 1) L[k].push(x);
    else free.push(x);
  });
  let t0 = Math.ceil(n / 2),
    t1 = n - t0;
  if (Math.random() < 0.5) {
    const z = t0;
    t0 = t1;
    t1 = z;
  }
  t0 = Math.max(t0, L[0].length);
  t1 = Math.max(t1, L[1].length);
  const f = shufA(free),
    R = [L[0].slice(), L[1].slice()];
  while (f.length) {
    const a = t0 - R[0].length,
      b = t1 - R[1].length;
    let k;
    if (a > 0 && b > 0) k = a >= b ? 0 : 1;
    else if (a > 0) k = 0;
    else if (b > 0) k = 1;
    else k = R[0].length <= R[1].length ? 0 : 1;
    R[k].push(f.pop());
  }
  return R;
}
function spRender() {
  const el = document.getElementById('spl');
  if (el) el.innerHTML = splInner();
}
function doSplit() {
  const names = splNames();
  if (names.length < 2) {
    SPLIT.msg = STR('editor.toast.need_two_names');
    SPLIT.res = null;
    spRender();
    return;
  }
  SPLIT.msg = '';
  if (SPLIT.anim) {
    clearInterval(SPLIT.anim);
    SPLIT.anim = null;
  }
  const fin = () => {
    SPLIT.res = splitCalc(names);
    SPLIT.shuf = false;
    spRender();
  };
  if (rmOn()) {
    fin();
    return;
  }
  let k = 0;
  SPLIT.shuf = true;
  SPLIT.anim = setInterval(() => {
    SPLIT.res = splitCalc(names);
    k++;
    spRender();
    if (k >= 12) {
      clearInterval(SPLIT.anim);
      SPLIT.anim = null;
      fin();
    }
  }, 95);
}
function spLock(k, i) {
  const n = SPLIT.res && SPLIT.res[k][i];
  if (n == null) return;
  if (SPLIT.lock[n] === k) delete SPLIT.lock[n];
  else SPLIT.lock[n] = k;
  spRender();
}
function spMove(k, i) {
  if (!SPLIT.res) return;
  const n = SPLIT.res[k][i];
  if (n == null) return;
  SPLIT.res[k].splice(i, 1);
  SPLIT.res[1 - k].push(n);
  SPLIT.lock[n] = 1 - k;
  spRender();
}
function spApply() {
  const R = SPLIT.res;
  if (!R || !R[0].length || !R[1].length) {
    SPLIT.msg = STR('editor.toast.need_one_player');
    spRender();
    return;
  }
  S.pl = [R[0].slice(0, 12), R[1].slice(0, 12)];
  save();
  SPLIT.msg = '';
  render();
}
function splInner() {
  let h = '';
  if (SPLIT.msg) h += `<div class="dupw">${E(SPLIT.msg)}</div>`;
  const R = SPLIT.res;
  if (!R) return h;
  h +=
    `<div class="spcols ${SPLIT.shuf ? 'shuf' : ''}">` +
    [0, 1]
      .map(
        (k) =>
          `<div class="spcol t${k}"><div class="spn">${E(bn(k))} <small>(${R[k].length})</small></div>` +
          R[k]
            .map(
              (n, i) =>
                `<div class="chp ${SPLIT.lock[n] === k ? 'lk' : ''}"><span>${E(n)}</span>${SPLIT.shuf ? '' : `<button type="button" onclick="spLock(${k},${i})" title="${STR('split.lock_title')}">${SPLIT.lock[n] === k ? STR('split.locked') : STR('split.lock')}</button><button type="button" onclick="spMove(${k},${i})" title="${STR('split.move_title')}">${STR('split.move')} ${ico('swap')}</button>`}</div>`,
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '</div>';
  if (!SPLIT.shuf)
    h += `<div class="btns"><button type="button" class="lf" onclick="doSplit()">${STR('split.again')}</button><button type="button" class="ok" onclick="spApply()">${STR('split.apply')}</button></div>`;
  return h;
}
function splitBox() {
  return `<div class="card" id="splc" style="margin-top:14px"><b>${STR('split.title')}</b><div class="hintx">${STR('split.hint')}</div><textarea rows="3" placeholder="${STR('split.placeholder')}" oninput="SPLIT.txt=this.value">${E(SPLIT.txt)}</textarea><div class="btns"><button type="button" class="ok" onclick="doSplit()">${STR('split.random')}</button></div><div id="spl">${splInner()}</div></div>`;
}
