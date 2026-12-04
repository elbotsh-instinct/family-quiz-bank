// ===== 5.5 NEW GAME FLOW: mode -> topics -> (wizard) -> teams -> start
const W = {
  step: 'mode',
  mode: 'ready',
  i: 0,
  paste: false,
  pmsg: '',
  anim: true,
  plOpen: false,
  err: '',
};
function flowGo(s) {
  W.nav = (W.nav || 0) + 1;
  W.step = s;
  W.anim = true;
  W.err = '';
  render();
  try {
    window.scrollTo(0, 0);
  } catch (e) { diag('18-flow.js:20', e); }
}
function cells() {
  const o = [];
  ACT().forEach((c) => {
    for (let d = 0; d < NR(); d++) o.push([c, d]);
  });
  return o;
}
const cellOk = (c, d) => {
  const q = S.bank[0][c][d];
  return c === WHO
    ? q.a.trim() && q.clues.filter((x) => x.trim()).length >= 1
    : q.q.trim() && q.a.trim();
};
function wset(f, v, i) {
  const k = cells()[W.i];
  if (!k) return;
  const [c, d] = k;
  [0, 1].forEach((t) => {
    const q = S.bank[t][c][d];
    if (f === 'clue') q.clues[i] = v;
    else if (f === 'ch')
      q.ch = String(v)
        .split(/[|،,]/)
        .map((x) => x.trim())
        .filter(Boolean);
    else q[f] = v;
  });
  save();
  const b = document.getElementById('fnext');
  if (b) b.classList.toggle('dim', !cellOk(c, d));
}
function fHead(title, back) {
  return `<div class="fhead"><button type="button" class="fback" onclick="${back}">رجوع ›</button><h2>${title}</h2></div>`;
}
function fMode() {
  const live = hLive();
  return {
    h: fHead('نلعب إزاي؟', 'fHome()'),
    b: `${live ? '<p class="fnote">فيه مسابقة شغالة. لو بدأتوا لعبة جديدة النقط الحالية هتتمسح.</p>' : ''}<div class="fcards"><button type="button" class="fcard" onclick="fPick('ready')"><svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg><b>أسئلة جاهزة</b><span>اختاروا المواضيع وابدأوا على طول. الأسئلة متجهزة.</span></button><button type="button" class="fcard" onclick="fPick('own')"><svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 7l3 3"/></svg><b>أسئلة من عندنا</b><span>اكتبوا أسئلتكم واحد واحد، أو الصقوها كلها مرة واحدة.</span></button></div>`,
    f: '',
  };
}
function fHome() {
  W.step = 'mode';
  render();
  openHome();
}
function fPick(m) {
  W.mode = m;
  if (m === 'ready' && Date.now() - (BB.at || 0) > 600000) bankSync(false);
  if (m === 'own') {
    S.bank = normBank(null);
  }
  W.i = 0;
  flowGo('topics');
}
function bankHas(c) {
  return !!(BB.snap && BB.snap.cats.some((x) => CAL(x.name) === c));
}
function fTog(c) {
  const on = ACT().includes(c);
  let a = ACT().slice();
  if (on) a = a.filter((x) => x !== c);
  else a.push(c);
  if (!a.length) {
    toast('لازم موضوع واحد على الأقل');
    return;
  }
  S.cfg = normCfg({ cats: a, rows: NR() });
  save();
  render();
}
function fAll() {
  S.cfg = normCfg({
    cats: CATS.map((_, i) => i).filter((i) => W.mode === 'own' || !BB.snap || bankHas(i)),
    rows: NR(),
  });
  save();
  render();
}
function bankCount() {
  return BB.snap
    ? BB.snap.cats.reduce(
        (a, c) => a + ['easy', 'medium', 'hard'].reduce((b, t) => b + (c[t] || []).length, 0),
        0,
      )
    : 0;
}
function catCount(c) {
  if (!BB.snap) return 0;
  const x = BB.snap.cats.find((k) => CAL(k.name) === c);
  return x ? ['easy', 'medium', 'hard'].reduce((n, t) => n + (x[t] || []).length, 0) : 0;
}
function fTopics() {
  const A = ACT(),
    ready = W.mode === 'ready';
  const need = ready && !BB.snap;
  const cards = CATS.map((n, c) => {
    const dis = ready && BB.snap && !bankHas(c);
    const on = A.includes(c) && !dis;
    const cnt = ready ? (dis ? 'غير متاح' : catCount(c) + ' سؤال') : NR() * 1 + ' سؤال لكل فريق';
    return `<button type="button" class="ftc ${on ? 'on' : ''}" style="--h:${HUE[c % HUE.length]}" aria-pressed="${on}" ${dis || need ? 'disabled' : ''} onclick="fTog(${c})"><u>${on ? '✓' : ''}</u><span class="ic">${ICON[c] || ''}</span><b>${E(n)}</b><small>${cnt}</small></button>`;
  }).join('');
  return {
    h: fHead(ready ? 'اختاروا المواضيع' : 'مواضيع أسئلتكم', "flowGo('mode')"),
    b:
      (need
        ? `<div class="fcard1"><b>أول مرة؟</b><span>مفيش أسئلة على الجهاز. جرّب تفتح اللعبة وهي متصلة بالنت مرة واحدة.</span>${BB.msg && !BB.ok ? `<p class="ferr">${E(BB.msg)}</p>` : ''}</div>`
        : '') +
      `<div class="ftall"><button type="button" class="flink" onclick="fAll()">اختار الكل</button></div><div class="ftgrid">${cards}</div>`,
    f: `<span class="fsel"><b>${A.length}</b> ${A.length === 1 ? 'موضوع' : 'مواضيع'} مختارة<small>${TOT()} سؤال لكل فريق</small></span><button type="button" class="fpri" ${need ? 'disabled' : ''} onclick="${ready ? "flowGo('teams')" : "W.i=0;flowGo('wiz')"}">التالي</button>`,
  };
}
// ---- smart paste
function smartParse(txt) {
  const L = String(txt || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((x) => x.trim().replace(/^[\s\-•*·●▪]+/, ''))
    .filter(Boolean);
  const out = [];
  let bad = 0;
  const LAB =
    /^(سؤال|السؤال|س|جواب|الجواب|إجابة|الإجابة|اجابة|الاجابة|ج|تلميح|ت)\s*(?:\d+|[٠-٩]+)?\s*[:：\-]\s*(.*)$/;
  const kind = (w) => (/^(س|سؤال|السؤال)$/.test(w) ? 'q' : /^(ت|تلميح)$/.test(w) ? 'h' : 'a');
  if (
    L.some((x) => {
      const m = x.match(LAB);
      return m && kind(m[1]) === 'q';
    })
  ) {
    let cur = null;
    const fl = () => {
      if (cur && cur.q && cur.a) out.push(cur);
      else if (cur && (cur.q || cur.a)) bad++;
      cur = null;
    };
    L.forEach((x) => {
      const m = x.match(LAB);
      if (!m) return;
      const k = kind(m[1]);
      if (k === 'q') {
        fl();
        cur = { q: m[2], a: '' };
      } else if (cur) {
        if (k === 'a') cur.a = m[2];
        else cur.hint = m[2];
      }
    });
    fl();
    return { out, bad };
  }
  for (let i = 0; i < L.length; i++) {
    let x = L[i];
    if (/^#/.test(x)) continue;
    x = x.replace(/^(\d+|[٠-٩]+)\s*[\).\-–:،]\s*/, '');
    let q = '',
      a = '';
    const m = x.match(/^(.*?\s?[؟?])\s*(.*)$/);
    if (m && m[2]) {
      q = m[1];
      a = m[2].replace(/^[\s:\-–—|=]+/, '');
    } else if (m && !m[2]) {
      const nx = L[i + 1];
      if (nx && !/[؟?]/.test(nx)) {
        q = m[1];
        a = nx.replace(/^(\d+|[٠-٩]+)\s*[\).\-–:،]\s*/, '');
        i++;
      }
    } else {
      const r = x.match(/^(.*?)\s*(?:\||\t|\s=\s|\s[-–—]\s|:)\s*(.+)$/);
      if (r) {
        q = r[1];
        a = r[2];
      }
    }
    q = q.trim();
    a = a.trim();
    if (q && a) out.push({ q, a });
    else bad++;
  }
  return { out, bad };
}
function fPaste() {
  const el = document.getElementById('fpt');
  const R = smartParse(el ? el.value : '');
  const cs = cells();
  let k = cs.findIndex(([c, d]) => c !== WHO && !cellOk(c, d));
  let n = 0;
  if (k < 0) k = 0;
  for (const x of R.out) {
    while (k < cs.length && cs[k][0] === WHO) k++;
    if (k >= cs.length) break;
    const [c, d] = cs[k];
    [0, 1].forEach((t) => {
      const q = S.bank[t][c][d];
      q.q = x.q;
      q.a = x.a;
      if (x.hint) q.hint = x.hint;
    });
    n++;
    k++;
  }
  save();
  const extra = R.out.length - n;
  W.pmsg = n
    ? `اتحط ${n} سؤال.` +
      (R.bad
        ? ` ${R.bad} سطر مش مفهوم، اكتبوا فيه السؤال وبعده علامة استفهام وبعدها الإجابة.`
        : '') +
      (extra > 0 ? ` ${extra} زيادة عن المطلوب.` : '')
    : 'مفيش سطر مفهوم. اكتبوا في كل سطر: السؤال؟ الإجابة';
  if (n) {
    const f = cs.findIndex(([c, d]) => !cellOk(c, d));
    W.i = f < 0 ? 0 : f;
    W.paste = false;
  }
  W.anim = false;
  render();
}
function fWiz() {
  const cs = cells(),
    N = cs.length;
  if (W.i >= N) W.i = N - 1;
  if (W.i < 0) W.i = 0;
  const [c, d] = cs[W.i],
    q = S.bank[0][c][d],
    who = c === WHO;
  const last = W.i === N - 1;
  const done = cs.filter(([a, b]) => cellOk(a, b)).length;
  const body =
    `<div class="fprog"><span>سؤال <b>${W.i + 1}</b> من <b>${N}</b></span><div class="fbarp"><i style="width:${((W.i + 1) / N) * 100}%"></i></div></div><div class="ftag">${E(CATS[c])} · ${dnl(d)} · ${BASE[d]} نقطة</div>` +
    (who
      ? `<label class="flab">الشخصية (الإجابة)</label><input class="fin" id="fa" value="${E(q.a)}" oninput="wset('a',this.value)" placeholder="مثال: اسم الشخصية">` +
        [0, 1, 2]
          .map(
            (i) =>
              `<label class="flab">معلومة ${i + 1} ${i == 0 ? '(الأصعب)' : i == 1 ? '(أسهل)' : '(الأسهل)'}</label><input class="fin" value="${E(q.clues[i] || '')}" oninput="wset('clue',this.value,${i})">`,
          )
          .join('')
      : `<label class="flab">السؤال</label><textarea class="fin fq" id="fq" rows="3" oninput="wset('q',this.value);fGrow(this)" onfocus="fGrow(this)" placeholder="اكتب السؤال هنا">${E(q.q)}</textarea><label class="flab">الإجابة</label><input class="fin" id="fa" value="${E(q.a)}" oninput="wset('a',this.value)" placeholder="الإجابة الصح">` +
        `<details class="fmore"><summary>خيارات إضافية</summary><label class="flab">تلميح (اختياري)</label><input class="fin" value="${E(q.hint)}" oninput="wset('hint',this.value)"><label class="flab">اختيارات (اختياري، افصل بينهم بفاصلة)</label><input class="fin" value="${E(q.ch.join('، '))}" oninput="wset('ch',this.value)" placeholder="مثال: القاهرة، الجيزة، أسوان، الأقصر"></details>`) +
    `<div class="fpastebox"><button type="button" class="flink" onclick="W.paste=!W.paste;W.anim=false;render()">${W.paste ? 'إغلاق' : 'عندكم الأسئلة جاهزة؟ الصقوها كلها مرة واحدة'}</button>${W.paste ? `<textarea class="fin" id="fpt" rows="6" placeholder="كل سطر سؤال وإجابته، مثلاً:&#10;عاصمة فرنسا؟ باريس&#10;أكبر كوكب؟ المشتري"></textarea><button type="button" class="fsec" onclick="fPaste()">وزّع الأسئلة</button>` : ''}${W.pmsg ? `<p class="${/اتحط/.test(W.pmsg) ? 'fok' : 'ferr'}">${E(W.pmsg)}</p>` : ''}${done ? `<p class="fnote">جهزتم ${done} من ${N}</p>` : ''}</div>`;
  return {
    h: fHead('أسئلتكم', W.i > 0 ? 'fPrev()' : "flowGo('topics')"),
    b: body,
    f: `${W.i > 0 ? '<button type="button" class="fsec" onclick="fPrev()">السابق</button>' : ''}<button type="button" id="fnext" class="fpri ${cellOk(c, d) ? '' : 'dim'}" onclick="fNext()">${last ? 'خلصنا، كمّل للفرق' : 'التالي'}</button>`,
  };
}
function fPrev() {
  if (W.i > 0) {
    W.i--;
    W.pmsg = '';
    W.anim = true;
    render();
  }
}
function fNext() {
  const cs = cells();
  const [c, d] = cs[W.i];
  if (!cellOk(c, d)) {
    toast(c === WHO ? 'اكتب الشخصية ومعلومة واحدة على الأقل' : 'اكتب السؤال والإجابة الأول');
    return;
  }
  if (W.i < cs.length - 1) {
    W.i++;
    W.pmsg = '';
    W.anim = true;
    render();
    return;
  }
  const m = cs.findIndex(([a, b]) => !cellOk(a, b));
  if (m >= 0) {
    W.i = m;
    toast('سؤال رقم ' + (m + 1) + ' لسه ناقص');
    render();
    return;
  }
  flowGo('teams');
}
function fTeams() {
  const nmI = (t) =>
    `<div class="fteam t${t}"><label class="flab">اسم الفريق ${t + 1}</label><input class="fin" maxlength="24" value="${E(S.names[t])}" oninput="S.names[${t}]=this.value;save()"></div>`;
  const pl = [0, 1]
    .map(
      (t) =>
        `<div class="fplc t${t}"><b>${bn(t)}</b>` +
        S.pl[t]
          .map(
            (p, i) =>
              `<div class="prow"><input class="fin" maxlength="24" value="${E(p)}" placeholder="لاعب ${i + 1}" onchange="S.pl[${t}][${i}]=this.value;save()"><button type="button" class="x" aria-label="شيل اللاعب" onclick="W.plOpen=true;rmPl(${t},${i})" ${S.pl[t].length <= 1 ? 'disabled' : ''}>✕</button></div>`,
          )
          .join('') +
        `<button type="button" class="fsec sm" onclick="W.plOpen=true;addPl(${t})" ${S.pl[t].length >= 12 ? 'disabled' : ''}>+ لاعب</button></div>`,
    )
    .join('');
  return {
    h: fHead(
      'الفريقين',
      W.mode === 'ready' ? "flowGo('topics')" : "W.i=cells().length-1;flowGo('wiz')",
    ),
    b: `<div class="fteams">${nmI(0)}${nmI(1)}</div>${W.err ? `<p class="ferr">${E(W.err)}</p>` : ''}<details class="fmore" ${W.plOpen ? 'open' : ''} ontoggle="W.plOpen=this.open"><summary>أسماء اللاعبين (اختياري)</summary><div class="fpls">${pl}</div></details><details class="fmore"><summary>قسّموا اللاعبين عشوائي</summary>${splitBox()}</details>`,
    f: `<button type="button" class="fpri go" onclick="fStart()">ابدأ المسابقة</button>`,
  };
}
function fStart() {
  const a = (S.names[0] || '').trim(),
    b = (S.names[1] || '').trim();
  if (a && a === b) {
    W.err = 'اسم الفريقين متشابه، غيّروا واحد منهم';
    render();
    return;
  }
  if (W.mode === 'ready') {
    if (!BB.snap) {
      W.err = 'لازم تختاروا ملف الأسئلة الأول';
      render();
      return;
    }
    bbApply();
    if (!BB.ok) {
      W.err = BB.msg;
      render();
      return;
    }
    start();
  } else {
    const m = cells().findIndex(([c, d]) => !cellOk(c, d));
    if (m >= 0) {
      W.i = m;
      W.step = 'wiz';
      toast('سؤال رقم ' + (m + 1) + ' لسه ناقص');
      render();
      return;
    }
    start();
  }
}
function flowView() {
  let r;
  if (W.step === 'topics') r = fTopics();
  else if (W.step === 'wiz') r = fWiz();
  else if (W.step === 'teams') r = fTeams();
  else r = fMode();
  const an = W.anim;
  W.anim = false;
  return `<div class="flow"><div class="fwrap">${r.h}<div class="fbody ${an ? 'fan' : ''}">${r.b}</div></div>${r.f ? `<div class="fbar">${r.f}</div>` : ''}</div>`;
}

function fGrow(e) {
  try {
    e.style.height = 'auto';
    e.style.height = Math.min(e.scrollHeight + 4, Math.round(innerHeight * 0.4)) + 'px';
  } catch (x) {}
}
try {
  new MutationObserver(() => {
    const e = document.getElementById('fq');
    if (e && !e.__g) {
      e.__g = 1;
      fGrow(e);
    }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
} catch (x) {}

const _apOrig = applyTheme;
applyTheme = function () {
  _apOrig();
  try {
    const t = document.documentElement.getAttribute('data-theme');
    document.documentElement.toggleAttribute(
      'data-light',
      !!CFG.light && (t === 'warm' || t === 'tiles' || t === 'lantern'),
    );
    const m = document.querySelector('meta[name=theme-color]');
    if (m && document.documentElement.hasAttribute('data-light')) m.content = '#f6efe4';
  } catch (e) { diag('18-flow.js:398', e); }
};
// ---- 6.1 ambience layer
(function () {
  const mk = () => {
    if (document.getElementById('amb') || !document.body) return;
    const d = document.createElement('div');
    d.id = 'amb';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML =
      '<i class="a-room"></i><i class="a-cone"></i><i class="a-win"></i><i class="a-sofa"></i><i class="a-vig"></i><i class="a-grain"></i>' +
      Array.from(
        { length: 14 },
        (_, i) =>
          `<b class="a-dust" style="--x:${(i * 71) % 100}%;--y:${(i * 37) % 100}%;--d:${9 + (i % 6) * 2}s;--s:${2 + (i % 3)}px;--o:${0.25 + (i % 4) * 0.1};animation-delay:-${i * 1.3}s"></b>`,
      ).join('');
    document.body.insertBefore(d, document.body.firstChild);
  };
  if (document.body) mk();
  else document.addEventListener('DOMContentLoaded', mk);
})();
// ---- 6.1 motion: view transitions between screens, flying points
const RM = () => {
  try {
    return rmOn();
  } catch (e) {
    return false;
  }
};
(function () {
  if (typeof render !== 'function') return;
  const _r = render;
  let last = null;
  const key = () => {
    try {
      return (
        (S.view || '') +
        '|' +
        (S.view === 'board' && S.cur ? 'q' : '') +
        '|' +
        (S.view === 'setup' ? W.step : '') +
        '|' +
        (document.getElementById('home') ? 'h' : '')
      );
    } catch (e) {
      return '';
    }
  };
  render = function () {
    const k = key();
    const go = () => _r.apply(this, arguments);
    if (last !== null && k !== last && document.startViewTransition && !RM()) {
      last = k;
      try {
        document.startViewTransition(go);
      } catch (e) {
        go();
      }
      return;
    }
    last = k;
    return go();
  };
})();
function flyPts(txt, from, t) {
  if (RM()) return;
  try {
    const el = document.getElementById('sc' + t);
    if (!el || !from) return;
    const to = el.getBoundingClientRect(),
      d = document.createElement('div');
    d.className = 'fly';
    d.textContent = txt;
    d.style.cssText = `position:fixed;z-index:3000;left:${from.left + from.width / 2}px;top:${from.top}px;font-weight:900;font-size:clamp(28px,6vmin,64px);color:#f6d58f;text-shadow:0 2px 10px #000a;pointer-events:none;transition:transform .6s cubic-bezier(.23,1,.32,1),opacity .6s;direction:ltr`;
    document.body.appendChild(d);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        d.style.transform = `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px,${to.top - from.top}px) scale(.6)`;
        d.style.opacity = '.1';
      }),
    );
    setTimeout(() => d.remove(), 750);
  } catch (e) { diag('18-flow.js:480', e); }
}
(function () {
  if (typeof award !== 'function') return;
  const _a = award;
  award = function () {
    let r = null,
      t = 0,
      tx = '';
    try {
      const p = document.querySelector('.q .pts');
      if (p && inQ() && !S.cur.chal) {
        r = p.getBoundingClientRect();
        t = S.cur.team;
        tx = '+' + (parseInt(p.textContent) || '');
      }
    } catch (e) { diag('18-flow.js:496', e); }
    const x = _a.apply(this, arguments);
    if (r) setTimeout(() => flyPts(tx, r, t), 30);
    return x;
  };
})();
