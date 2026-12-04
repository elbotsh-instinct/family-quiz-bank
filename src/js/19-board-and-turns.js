function setupView() {
  return PRE === null ? flowView() : hiddenSetup();
}
function boardView() {
  const t = S.turn,
    ch = S.changing;
  let h = toolbar() + topbar();
  h += ch
    ? `<div class="turn banner">اختار سؤال بديل من نفس الكاتيجوري (${CATS[S.cur.cat]}) <button onclick="cancelChange()" class="sm">إلغاء</button></div>`
    : `<div class="turn">الدور على <b class="tn${t}">${bn(t)}</b> — ${E(player(t))} يختار سؤال</div>`;
  h += `<div class="board ${enter ? 'enter' : ''} ${ACT().length > 8 ? 'wide' : ''} ${NR() > 3 ? 'dense' : ''}" style="--nc:${ACT().length};--nr:${NR()}">`;
  ACT().forEach((c) => {
    const cn = CATS[c];
    const dis = ch && c !== S.cur.cat;
    h +=
      `<div class="col ${dis ? 'dim' : ''}"><div class="cat ${c === WHO ? 'who' : ''}" style="--i:${c};--h:${HUE[c]}"><span class="ic">${ICON[c]}</span><span>${cn}</span><i class="rm${S.used[S.turn][c].slice(0, NR()).filter((x) => !x).length ? '' : ' z'}" title="متبقي">${S.used[S.turn][c].slice(0, NR()).filter((x) => !x).length}</i></div>` +
      Array.from({ length: NR() }, (_, d) => d)
        .map((d) => {
          const u = S.used[S.turn][c][d] || (ch && c === S.cur.cat && d === S.cur.d);
          const lg = u && S.log.find((x) => x.t === S.turn && x.c === c && x.d === d);
          const mk = lg
            ? lg.ok
              ? '<span class="mk okm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.500l5 5L20 6.500"/></svg></span>'
              : '<span class="mk nom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></span>'
            : '';
          return `<button class="tile d${d} ${u ? 'used' : ''}" style="--i:${ACT().indexOf(c) + d * 3 + 2}" ${u || dis ? 'disabled' : ''} onclick="pick(${c},${d})">${u ? mk + (lg && lg.p != null ? '<small class="pn">' + E(String(lg.p)) + '</small>' : '') : BASE[d]}</button>`;
        })
        .join('') +
      '</div>';
  });
  enter = false;
  return h + '</div>';
}
const IPAU =
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  IPLY =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  IRST =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg>';
function qView() {
  const c = S.cur,
    q0 = S.bank[c.team][c.cat][c.d],
    q = c.alt && q0.alt ? q0.alt : q0,
    at = c.team,
    who = c.cat === WHO,
    l = S.lf[c.team];
  const ch = c.chal;
  let h = toolbar() + topbar();
  h += `<div class="q t${ch === 2 ? 1 - c.team : c.team}"><div class="qhead"><div class="qsp"></div><div class="qmid"><div class="meta"><span class="qn">سؤال ${Math.min(2 * TOT(), S.log.length + 1)} من ${2 * TOT()}</span> · ${CATS[c.cat]} · ${dnl(c.d)} · ${ch === 2 ? `<span class="chb">تحدي</span> يجاوب: <b>${bn(1 - at)}</b>` : ch === 1 ? `إجابة <b>${bn(at)}</b> غلط` : `يجاوب: <b>${bn(at)}</b> (${E(c.who || player(at))})`}</div><div class="pts">${ch ? c.cp : pts()} نقطة${c.halved || c.hint ? `<small>${c.halved ? ' اختيارات' : ''}${c.halved && c.hint ? ' +' : ''}${c.hint ? ' تلميح -5' : ''}</small>` : ''}</div>
</div><div class="tw2"><div class="ring" id="tw"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle id="bar" class="fg" cx="60" cy="60" r="54"/></svg><div id="tm" class="num"></div></div><div class="tctl"><button id="tg" type="button" class="ib" onclick="tToggle()"></button><button type="button" class="ib" aria-label="إعادة الوقت" title="إعادة الوقت" onclick="tStart();paintTimer()">${IRST}</button></div></div></div><div id="tz" class="tz">خلص الوقت!</div>`;
  if (who) {
    h += `<div class="text">من أنا؟ ${E(q.q)}</div>`;
    for (let i = 0; i <= c.stage; i++)
      h += `<div class="clue"><small>معلومة ${i + 1}</small>${E(q.clues[i] || '—')}</div>`;
    h += `<div style="color:#94a3b8">النقط لو جاوب دلوقتي: ${WP[c.d][c.stage]}</div>`;
  } else {
    h +=
      (q.ty ? `<div class="tyb">${TYL[q.ty]}</div>` : '') +
      `<div class="text tl${q.q.length > 140 ? 2 : q.q.length > 90 ? 1 : 0}">${q.q.trim() ? E(q.q) : '(سؤال فاضي)'}</div>` +
      (q.it && q.it.length
        ? `<div class="its">${q.it.map((x, i) => `<span>${q.ty === 'ord' ? '' : ''}${E(x)}</span>`).join('')}</div>`
        : '');
    if (c.halved)
      h += q.ch.length
        ? `<div class="ch">${q.ch.map((x, i) => `<div style="--k:${i}">${'أبجد'[i] || ''}) ${E(x)}</div>`).join('')}</div>`
        : '<div class="box">اقرأ الاختيارات للفريق</div>';
    if (c.hint) h += `<div class="box">${E(q.hint || 'ادّي تلميح شفهي')}</div>`;
  }
  h += ch
    ? ''
    : `<div class="btns ansrow">${c.ans ? `<div class="box answer rev" style="margin:0">الإجابة: ${E(q.a || '—')}${q.ex ? `<div class="exn">${E(q.ex)}</div>` : ''}</div>` : `<button class="ans2" onclick="toggleAns()">اظهر الإجابة (للمُجهّز)</button>`}</div>`;
  if (ch);
  else {
    const LK = (dis, fn, ic, nm, sub, left, st) =>
      `<button type="button" class="lfk ${st}" ${dis ? 'disabled' : ''} onclick="${fn}"><i>${ic}</i><b>${nm}</b><small>${sub}</small><em>${st === 'on' ? 'متاح' + (left > 1 ? ' ×' + left : '') : st === 'act' ? 'شغال دلوقتي' : 'اتستخدم'}</em></button>`;
    const I1 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
      I2 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
      I3 =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';
    h +=
      '<div class="lfp"><div class="lft">الوسائل المساعدة</div><div class="lfrow">' +
      (who
        ? ''
        : LK(
            l.ch < 1 || c.halved,
            'askLf(0)',
            I1,
            'اختيارات',
            'النقط تنزل للنص',
            l.ch,
            c.halved ? 'act' : l.ch < 1 ? 'off' : 'on',
          ) +
          LK(
            l.hint < 1 || c.hint,
            'askLf(1)',
            I2,
            'تلميح',
            '-5 نقط',
            l.hint,
            c.hint ? 'act' : l.hint < 1 ? 'off' : 'on',
          )) +
      LK(
        !canChange(),
        'change()',
        I3,
        'غيّر السؤال',
        'سؤال بديل',
        canChange() ? 1 : 0,
        canChange() ? 'on' : 'off',
      ) +
      '</div></div>';
  }
  h +=
    ch === 1
      ? `<div class="box" style="margin:0">الفريق التاني ممكن يجاوب نفس السؤال ويكسب نص النقط (${c.cp}). لو غلط مش بيخسر حاجة. الإجابة لسه مخفية.</div><div class="btns act"><button class="ok" onclick="startChal()">تحدي ${bn(1 - at)} (نص النقط: ${c.cp})</button><button class="no" onclick="skipChal()">كمّل من غير تحدي</button></div></div>`
      : ch === 2
        ? `<div class="btns act"><button class="ok" onclick="chalRight()">صح +${c.cp} لـ ${bn(1 - at)}</button><button class="no" onclick="chalWrong()">غلط</button></div></div>`
        : `<div class="btns act"><button class="ok" onclick="award()">صح +${pts()}</button><button class="no" onclick="wrong()">غلط${who && c.stage < 2 ? ' (معلومة تالية)' : ''}</button></div></div>`;
  return h;
}
function statsHTML() {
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
        return `<div class="st t${t}"><h4>${bn(t)}: ${S.score[t]}</h4>${best && best.p > 0 ? `<div class="best">أقوى كاتيجوري: <b>${best.n}</b> (${best.p} نقطة)</div>` : ''}<table>${pl.map((x) => `<tr><td>${E(x.n)}<div class="bar2"><i style="width:${(x.p / top) * 100}%"></i></div></td><td>${x.ok}/${x.tot}</td><td>${x.p}</td></tr>`).join('')}</table><div class="chips">${cat.map((x) => `<span>${x.n} <b>${x.p}</b></span>`).join('')}</div></div>`;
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
      h += `<div><small>أفضل لاعب</small><b>${E(nm0)}</b><em>${bn(+t)} · ${e[1]} نقطة</em></div>`;
    }
    const f = S.log.filter((x) => x.ok && x.s > 0).sort((a, b) => a.s - b.s)[0];
    if (f)
      h += `<div><small>أسرع إجابة</small><b>${E(f.p)}</b><em>${Math.round(f.s)} ثانية · ${CATS[f.c]}</em></div>`;
    return h ? '<div class="hl">' + h + '</div>' : '';
  } catch (e) {
    return '';
  }
}
function overView() {
  const s = S.score;
  let w = s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1;
  if (w === null)
    return (
      toolbar() +
      topbar() +
      `<div class="over"><div class="trophy">⚖️</div><div class="big">تعادل!</div><div class="tie">سؤال فاصل: اسأل سؤال واحد للفريقين، وأسرع فريق يجاوب صح يكسب.<br>اضغط على الفريق اللي جاوب صح أولاً:</div><div class="btns"><button class="ok" style="background:linear-gradient(135deg,#0891b2,#164e63)" onclick="tieWin(0)">${bn(0)}</button><button class="ok" style="background:linear-gradient(135deg,#ea580c,#7c2d12)" onclick="tieWin(1)">${bn(1)}</button></div></div>`
    );
  return (
    toolbar() +
    topbar() +
    `<div class="over res"><div class="trophy">🏆</div><div class="big">الفايز: ${bn(w)}</div><div class="podium"><div class="pd p2"><span>${bn(1 - w)}</span><b>${s[1 - w]}</b><em>2</em></div><div class="pd p1"><span>👑 ${bn(w)}</span><b>${s[w]}</b><em>1</em></div></div>${hlHTML()}<div class="final">${S.tiebreak != null ? '(بعد السؤال الفاصل) ' : ''}${S.pl[w].map((_, i) => E(pn(w, i))).join(' · ')}</div>${statsHTML()}<div class="foot"><button onclick="confetti()" class="sm">🎉 احتفال</button><button onclick="playAgain()" class="sm">🔁 العب تاني</button><button onclick="toHome()" class="sm">رجوع للتجهيز</button></div></div>`
  );
}
function playAgain() {
  ask('تبدأ جولة جديدة بنفس الأسئلة والفرق؟ النتيجة الحالية هتتمسح.', 'ابدأ من جديد', () => {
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
function render() {
  const a = document.getElementById('app');
  a.innerHTML =
    S.view === 'setup'
      ? DISPLAY
        ? '<div class="setup"><h1>مسابقة العيلة</h1><div class="rules">في انتظار البدء...</div></div>'
        : setupView()
      : S.view === 'board'
        ? boardView()
        : S.view === 'q'
          ? qView()
          : overView();
  paintTimer();
  document.documentElement.setAttribute('data-view', S.view);
  document.documentElement.setAttribute('data-turn', S.view === 'q' && S.cur ? S.cur.team : S.turn);
  postRender();
  if (!DISPLAY) pubState();
  [0, 1].forEach((t) => {
    const el = document.getElementById('sc' + t);
    if (!el || S.score == null) return;
    const from = shown[t],
      to = S.score[t];
    if (from === to) {
      el.textContent = to;
      return;
    }
    shown[t] = to;
    const t0 = performance.now();
    el.classList.add('flash');
    const step = (n) => {
      const k = Math.min(1, (n - t0) / 600);
      el.textContent = Math.round(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if (S.view === 'over' && !cfShown) {
    cfShown = true;
    setTimeout(() => {
      if (S.view === 'over' && S.score[0] !== S.score[1]) confetti();
    }, 250);
  }
  if (S.view !== 'over') cfShown = false;
}
if (S.view === 'q' && S.cur) {
  tmr.left = S.cur.left ?? TIME;
  tStop();
}
if (S.score) shown = [S.score[0], S.score[1]];
render();
try {
  if (PRE === null && !DISPLAY && !window.__noHome) openHome();
  else openSplash();
} catch (e) {}
window.addEventListener('beforeunload', (e) => {
  if (S.view === 'board' || S.view === 'q') {
    e.preventDefault();
    e.returnValue = '';
  }
});
