// ===== 5.4 HOME SCREEN (warm living room), history, settings, pages
const HK = 'fqehist';
let HIST = [];
try {
  HIST = JSON.parse(localStorage.getItem(HK) || '[]');
} catch (e) {}
const hSave = () => {
  try {
    localStorage.setItem(HK, JSON.stringify(HIST.slice(0, 50)));
  } catch (e) {}
};
let HP = 'main';
const hLive = () =>
  !!(S.used && S.score && S.view !== 'over' && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT());
const HLOGO =
  '<svg class="hlogo" viewBox="0 0 160 160" aria-hidden="true"><rect width="160" height="160" rx="42" style="fill:var(--gold)"/><circle cx="44" cy="38" r="12" style="fill:var(--t0)"/><circle cx="116" cy="38" r="12" style="fill:var(--t1)"/><g transform="translate(160,14) scale(-1,1)" fill="none" style="stroke:var(--bg)" stroke-width="16" stroke-linecap="round"><path d="M58 76C58 58 69 49 82 49C95 49 105 58 105 70C105 85 82 87 82 104"/></g><circle cx="78" cy="128" r="8" style="fill:var(--bg)"/></svg>';
const HIC = {
  new: 'M8 5v14l11-7z',
  hist: 'M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  how: 'M9 9a3 3 0 1 1 4 2.8c-1 .5-1 1.2-1 2.2M12 18h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  set: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  about: 'M12 11v6M12 7h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  news: 'M12 3l2.5 5.5 6 .7-4.4 4 1.2 6L12 16.5 6.7 19.2l1.2-6-4.4-4 6-.7z',
  quick: 'M13 3L5 14h6l-1 7 8-11h-6z',
  cont: 'M5 12h14M13 6l6 6-6 6',
};
const hIc = (k) =>
  `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${HIC[k]}"/></svg>`;
function hScene() {
  return `<svg class="hscene" viewBox="0 0 800 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="hgl" cx="50%" cy="50%" r="50%"><stop offset="0" style="stop-color:var(--sc-lamp)" stop-opacity=".6"/><stop offset="1" style="stop-color:var(--sc-lamp)" stop-opacity="0"/></radialGradient></defs>
<rect width="800" height="700" style="fill:var(--sc-wall)"/>
<g class="dA" opacity=".16" stroke="#000" stroke-width="2"><path d="M0 90h800M0 180h800M0 270h800M0 360h800M0 450h800"/></g>
<g class="dD"><g style="fill:var(--gold)" opacity=".85"><path d="M700 70l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z"/><path d="M560 120l5 10 11 1-8 8 2 11-10-6-10 6 2-11-8-8 11-1z"/><path d="M420 60l4 8 9 1-6 6 2 9-9-5-9 5 2-9-6-6 9-1z"/></g><g class="lant"><rect x="520" y="0" width="3" height="120" style="fill:var(--gold)"/><path d="M500 120h44l-5 56h-34z" style="fill:var(--gold)"/><rect x="498" y="114" width="48" height="9" rx="4" style="fill:var(--gold);opacity:.7"/></g></g>
<g class="dB"><g opacity=".4" style="stroke:var(--txt)" stroke-opacity=".5" fill="none"><path d="M0 520h800M0 560h800M0 600h800M0 640h800M0 680h800"/><path d="M80 520v180M160 520v180M240 520v180M320 520v180M400 520v180M480 520v180M560 520v180M640 520v180M720 520v180"/></g></g>
<g><rect x="70" y="80" width="210" height="270" rx="14" style="fill:var(--sc-sky)"/><path d="M70 215h210M175 80v270" stroke="#0004" stroke-width="5"/><g class="stars"><circle cx="110" cy="120" r="3" style="fill:var(--txt)"/><circle cx="220" cy="150" r="2.5" style="fill:var(--txt)"/><circle cx="160" cy="260" r="2" style="fill:var(--txt)"/><circle cx="240" cy="290" r="3" style="fill:var(--txt)"/><path d="M200 110a22 22 0 1 0 22 26a17 17 0 1 1-22-26z" style="fill:var(--gold)" opacity=".9"/></g><g class="curt"><rect x="46" y="64" width="62" height="310" rx="14" style="fill:var(--sc-cur)"/><rect x="242" y="64" width="62" height="310" rx="14" style="fill:var(--sc-cur)"/></g><rect x="56" y="350" width="240" height="14" rx="7" style="fill:var(--sc-cur);opacity:.8"/></g>
<g class="clock"><circle cx="610" cy="128" r="38" style="fill:var(--card2);stroke:var(--gold);stroke-width:5"/><path d="M610 128V104" stroke-width="4" stroke-linecap="round" style="stroke:var(--txt)"/><path class="hand" d="M610 128V98" stroke-width="3" stroke-linecap="round" style="stroke:var(--t0)"/><circle cx="610" cy="128" r="4" style="fill:var(--gold)"/></g><g><rect x="340" y="100" width="95" height="75" rx="8" style="fill:var(--card2);stroke:var(--gold);stroke-width:4"/><rect x="455" y="125" width="60" height="60" rx="8" style="fill:var(--card2);stroke:var(--gold);stroke-width:4"/><circle cx="388" cy="138" r="14" style="fill:var(--t0)"/><circle cx="485" cy="155" r="10" style="fill:var(--t1)"/></g>
<rect x="0" y="520" width="800" height="180" style="fill:var(--sc-rug)"/><rect x="0" y="516" width="800" height="8" fill="#0004"/>
<ellipse cx="350" cy="620" rx="310" ry="50" fill="#0003"/>
<circle class="glow" cx="672" cy="330" r="230" fill="url(#hgl)"/>
<rect x="667" y="330" width="11" height="200" style="fill:var(--mut)"/><path d="M628 332l44-62 44 62z" style="fill:var(--sc-lamp)"/><rect x="640" y="526" width="64" height="9" rx="4" style="fill:var(--mut)"/>
<rect x="150" y="410" width="440" height="125" rx="30" style="fill:var(--sc-sofa)"/><rect x="170" y="340" width="400" height="100" rx="30" style="fill:var(--sc-sofa2)"/><rect x="120" y="400" width="66" height="150" rx="28" style="fill:var(--sc-sofa2)"/><rect x="554" y="400" width="66" height="150" rx="28" style="fill:var(--sc-sofa2)"/><rect x="180" y="535" width="14" height="22" rx="5" fill="#0006"/><rect x="546" y="535" width="14" height="22" rx="5" fill="#0006"/>
<g class="plant" transform="translate(60,470)"><path d="M0 -10c-30-40-26-80 6-96c4 44 2 70-6 96zM4 -10c20-36 40-56 62-50c-8 34-34 54-62 50z" style="fill:var(--t1)" opacity=".85"/><path d="M-10 -4h34l-6 56h-22z" style="fill:var(--t0)"/></g><g class="motes"><circle class="mote" cx="610" cy="470" r="3" style="--d:0s;--t:13s"/><circle class="mote" cx="650" cy="440" r="2.5" style="--d:-3s;--t:16s"/><circle class="mote" cx="700" cy="480" r="3.5" style="--d:-6s;--t:12s"/><circle class="mote" cx="740" cy="430" r="2" style="--d:-9s;--t:18s"/><circle class="mote" cx="680" cy="400" r="2.5" style="--d:-2s;--t:15s"/><circle class="mote" cx="630" cy="380" r="2" style="--d:-11s;--t:17s"/><circle class="mote" cx="720" cy="360" r="3" style="--d:-5s;--t:14s"/><circle class="mote" cx="590" cy="430" r="2" style="--d:-7s;--t:19s"/></g><g transform="translate(340,396) scale(1.25)"><g class="cat"><ellipse cx="0" cy="22" rx="46" ry="24" fill="#d9a066"/><circle cx="-32" cy="2" r="22" fill="#d9a066"/><path d="M-50 -14l6-18 11 11zM-24 -16l9-16 7 18z" fill="#d9a066"/><g class="eyes"><ellipse cx="-40" cy="1" rx="3.2" ry="4.2" fill="#2a1a10"/><ellipse cx="-26" cy="1" rx="3.2" ry="4.2" fill="#2a1a10"/></g><path d="M-34 8l3 3 3-3" stroke="#7a4a2a" stroke-width="2" fill="none" stroke-linecap="round"/><path class="tail" d="M42 30c34 4 44-28 22-42" fill="none" stroke="#d9a066" stroke-width="11" stroke-linecap="round"/></g></g>
<rect x="586" y="480" width="58" height="8" rx="4" style="fill:var(--sc-cur)"/><rect x="598" y="488" width="8" height="40" style="fill:var(--sc-cur)"/><rect x="624" y="488" width="8" height="40" style="fill:var(--sc-cur)"/>
<g transform="translate(603,452)"><rect width="26" height="28" rx="6" style="fill:var(--txt)"/><path class="steam" d="M7 -4c-7-9 7-12 0-22M18 -4c-7-9 7-12 0-22" style="stroke:var(--txt)" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>`;
}
function hHome() {
  const l = hLive();
  const T = [
    ['hist', 'الألعاب السابقة', 'hist'],
    ['how', 'إزاي تلعب', 'how'],
    ['set', 'الإعدادات', 'set'],
    ['about', 'عن اللعبة', 'about'],
    ['news', 'إيه الجديد', 'news'],
    ['quick', 'ألعاب سريعة', 'quick'],
  ];
  return `<div class="hmenu"><div class="hbrand">${HLOGO}<div><h1>مسابقة العيلة</h1><p>سهرة حلوة وإحنا مع بعض</p></div></div>
 ${l ? `<button type="button" class="hbig" onclick="hGo('cont')">${hIc('cont')}<span>كمّل المسابقة <small>${S.score[0]} - ${S.score[1]}</small></span></button><button type="button" class="hbig sec" onclick="hGo('new')">${hIc('new')}<span>لعبة جديدة</span></button>` : `<button type="button" class="hbig" onclick="hGo('new')">${hIc('new')}<span>لعبة جديدة</span></button>`}
 ${hLastCard()}<div class="hgrid">${T.map((x) => `<button type="button" class="htile" onclick="hGo('${x[0]}')">${hIc(x[2])}<span>${x[1]}</span></button>`).join('')}</div></div>`;
}
function hLastCard() {
  const g = HIST[0];
  if (!g)
    return `<div class="hlast"><b>نصيحة</b><p>حطوا التابلت في النص وكل واحد يمسكه بدوره. لو الصوت عالي، قلّلوه من الإعدادات.</p></div>`;
  return `<div class="hlast"><b>آخر لعبة</b><div class="hlr"><span class="c0">${E(g.n[0])} <em>${g.s[0]}</em></span><span class="hv">ضد</span><span class="c1">${E(g.n[1])} <em>${g.s[1]}</em></span></div><p>${g.w < 0 ? 'انتهت بالتعادل' : 'فاز ' + E(g.n[g.w])}</p></div>`;
}
function hDate(t) {
  try {
    return (
      new Date(t).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) +
      ' · ' +
      new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })
    );
  } catch (e) {
    return '';
  }
}
function hHist() {
  if (!HIST.length)
    return `<p class="hnote">لسه مفيش ألعاب خلصت. لما تخلّصوا لعبة، نتيجتها وأحسن لاعب هيظهروا هنا.</p>`;
  const tot = {};
  HIST.forEach((g) =>
    g.pl.forEach((p) => {
      const k = p.n;
      tot[k] = tot[k] || { p: 0, ok: 0, g: 0 };
      tot[k].p += p.p;
      tot[k].ok += p.ok;
      tot[k].g++;
    }),
  );
  const best = Object.entries(tot).sort((a, b) => b[1].p - a[1].p)[0];
  const w = [0, 0];
  HIST.forEach((g) => {
    if (g.w >= 0) w[g.w]++;
  });
  return (
    `<div class="hstats"><div><b>${HIST.length}</b><span>لعبة</span></div><div><b>${best ? E(best[0]) : '-'}</b><span>أكتر لاعب نقط (${best ? best[1].p : 0})</span></div><div><b>${w[0]} / ${w[1]}</b><span>مرات فوز الفريقين</span></div></div>` +
    HIST.map(
      (g) =>
        `<details class="hgame"><summary><span class="hd">${hDate(g.t)}</span><span class="hr"><b class="c0">${E(g.n[0])} ${g.s[0]}</b> : <b class="c1">${g.s[1]} ${E(g.n[1])}</b></span><span class="hw">${g.w < 0 ? 'تعادل' : 'فاز ' + E(g.n[g.w])}</span></summary><div class="hpl">${[
          0, 1,
        ]
          .map(
            (t) =>
              `<div><h4 class="c${t}">${E(g.n[t])}</h4>${g.pl
                .filter((p) => p.t === t)
                .map(
                  (p) =>
                    `<div class="hrow"><span>${E(p.n)}</span><span>${p.ok}/${p.tot}</span><b>${p.p}</b></div>`,
                )
                .join('')}</div>`,
          )
          .join('')}</div></details>`,
    ).join('') +
    `<div class="hbtns"><button type="button" onclick="hClear()">مسح سجل الألعاب</button></div>`
  );
}
function hClear() {
  ask('تمسح سجل كل الألعاب السابقة؟', 'امسح', () => {
    HIST = [];
    hSave();
    hShow('hist');
  });
}
function pushHist() {
  try {
    const L = S.log;
    const pl = [];
    [0, 1].forEach((t) =>
      S.pl[t].forEach((_, i) => {
        const P = L.filter((x) => x.t === t && x.p === pn(t, i));
        pl.push({
          t,
          n: pn(t, i),
          p: P.reduce((a, x) => a + x.pts, 0),
          ok: P.filter((x) => x.ok).length,
          tot: P.length,
        });
      }),
    );
    HIST.unshift({
      t: Date.now(),
      n: [nm(0), nm(1)],
      s: S.score.slice(),
      w: S.score[0] === S.score[1] ? -1 : S.score[0] > S.score[1] ? 0 : 1,
      pl,
    });
    hSave();
  } catch (e) {}
}
function hHow() {
  return `<div class="hdoc"><h3>اللعبة في دقيقة</h3><ul><li>فريقين، وكل فريق بيجاوب أسئلة الفريق التاني.</li><li>اختاروا كاتيجوري ومستوى، والمستوى الأعلى بنقط أكتر.</li><li>عندكم 60 ثانية للسؤال، والمنظم يدوس صح أو غلط.</li><li>الغلط بصفر ومفيش سرقة. لو التحدي شغال، الفريق التاني يقدر يجاوب بنص النقط.</li></ul><h3>الوسائل المساعدة</h3><ul><li><b>اختيارات:</b> بتظهر الاختيارات والنقط بتقل.</li><li><b>تلميح:</b> بينزل من النقط.</li><li><b>غيّر السؤال:</b> سؤال بديل في نفس الخانة.</li></ul><h3>ألعاب سريعة</h3><ul><li>دويلو بين لاعبين، وألعاب للفرق زي مين أنا؟ وأتوبيس كومبليت.</li><li>الفايز يقدر ياخد +10 في نقط المسابقة (من الإعدادات).</li></ul><h3>نصايح</h3><ul><li>حطوا التابلت في النص وكل واحد يمسكه بدوره.</li><li>زر "تراجع" فوق بيرجّع آخر خطوة.</li></ul></div>`;
}
function hSet() {
  const sw = (on, fn, t, d) =>
    `<button type="button" class="hset" role="switch" aria-checked="${on}" onclick="${fn}"><span><b>${t}</b><small>${d}</small></span><i class="sw ${on ? 'on' : ''}"><u></u></i></button>`;
  const cur = THEMES.find((x) => x[0] === CFG.theme) ? CFG.theme : THEMES[0][0];
  return `<div class="hlist">${sw(!CFG.mute, "hTog('mute')", 'الصوت', 'أصوات الوقت والإجابات والألعاب')}
 <div class="hset"><span><b>مستوى الصوت</b></span><input type="range" min="0" max="100" value="${Math.round(CFG.vol * 100)}" oninput="CFG.vol=this.value/100;saveCfg()" onchange="beep(880,.15,'triangle')"></div>
 <div class="hset"><span><b>حجم الخط</b></span><span class="hbs"><button type="button" onclick="tsz(-1)">A−</button><button type="button" onclick="tsz(1)">A+</button></span></div>
 ${sw(!!CFG.light, "hTog('light')", 'الوضع الفاتح (تجريبي)', 'خلفية فاتحة للنهار، الألوان الدافية بس')}
 <div class="hset col"><span><b>الألوان</b><small>اختار شكل اللعبة</small></span><span class="hth">${THEMES.map((x) => `<button type="button" class="thb ${cur === x[0] ? 'on' : ''}" onclick="setTheme('${x[0]}');hShow('set')"><i style="background:${THSW[x[0]]}"></i>${x[1]}</button>`).join('')}</span></div>
 ${sw(CFG.mrw !== false, "hTog('mrw')", '+10 للفايز في الألعاب السريعة', 'بعد اللعبة السريعة نسألكم لو الفايز ياخد +10 في المسابقة')}
 ${sw(!!S.chal, "hTog('chal')", 'تحدي الفريق التاني', 'الفريق التاني يجاوب بنص النقط لو الإجابة غلط')}
 <div class="hset"><span><b>عدد الأسئلة في كل موضوع</b><small>${hLive() ? 'غير متاح وفي مسابقة شغالة' : 'النقط بتزيد 10 لكل صف'}</small></span><span class="hbs"><button type="button" ${hLive() ? 'disabled' : ''} onclick="hRows(-1)">−</button><b class="hnum">${NR()}</b><button type="button" ${hLive() ? 'disabled' : ''} onclick="hRows(1)">+</button></span></div>
 <div class="hset"><span><b>شاشة العرض (للتلفزيون)</b><small>تفتح نافذة تانية بالنتيجة والسؤال</small></span><button type="button" onclick="openDisplay()">افتح</button></div>
 <div class="hset"><span><b>طريقة اللعب والقواعد</b></span><button type="button" onclick="hShow('how')">اقرأ</button></div>
 <div class="hset"><span><b>ملء الشاشة</b></span><button type="button" onclick="fs()">شغّل / وقّف</button></div>
 <div class="hset"><span><b>الأسئلة اللي اتسألت قبل كده</b><small>مش هتتكرر لحد ما الكاتيجوري تخلص</small></span><button type="button" onclick="hSeen()">صفّر السجل</button></div>
 <div class="hset col2"><span><b>الأسئلة الجاهزة</b><small>بتتحدّث من الإنترنت وبتتحفظ على الجهاز</small></span>${bankStatusHTML('fsync2')}</div>
 <div class="hset col2"><span><b>تحديث اللعبة</b><small>بيجيب الإصدار الجديد من الإنترنت من غير ما تستلم ملف. السجل والإعدادات والأسئلة بتفضل زي ما هي</small></span>${appStatusHTML()}</div>
 <details class="hset hdet"><summary>أدوات متقدمة</summary><div class="hbtns2"><button type="button" onclick="sample()">أسئلة تجريبية</button><button type="button" onclick="document.getElementById('bbf3').click()">اختار ملف بنك الأسئلة</button><input type="file" id="bbf3" hidden accept=".json,application/json" onchange="bbFile(this.files[0]);toast('اتحمّل الملف')"><button type="button" onclick="exp()">حفظ الأسئلة (ملف)</button><button type="button" onclick="document.getElementById('f').click()">فتح ملف أسئلة</button><input type="file" id="f" hidden accept=".json" onchange="imp(this.files[0])"><button type="button" onclick="exportFinal()">حفظ نسخة نهائية (أسئلة مخفية)</button><button type="button" onclick="newAll()">مسح كل حاجة</button></div><div id="exr"></div></details></div>`;
}
function hRows(d) {
  setRows(NR() + d);
  hShow('set');
}
function hTog(k) {
  if (k === 'light') {
    CFG.light = !CFG.light;
    saveCfg();
    applyTheme();
  } else if (k === 'mute') {
    CFG.mute = !CFG.mute;
    saveCfg();
    if (!CFG.mute) beep(880, 0.15, 'triangle');
  } else if (k === 'mrw') {
    CFG.mrw = CFG.mrw === false;
    saveCfg();
  } else if (k === 'chal') {
    S.chal = !S.chal;
    save();
  }
  hShow('set');
}
function hSeen() {
  ask('تصفّر سجل الأسئلة اللي اتسألت؟', 'صفّر', () => {
    SEEN = {};
    try {
      localStorage.removeItem(SEENK);
    } catch (e) {}
    toast('اتصفّر السجل');
  });
}
function hAbout() {
  return `<div class="hdoc c"><div class="habout">${HLOGO}</div><h3>مسابقة العيلة</h3><p>الإصدار ${VER} (نسخة التحرير)</p><p>لعبة أسئلة للعيلة على تابلت واحد. بتشتغل من غير إنترنت، وكل حاجة (الأسئلة والنقط والسجل) محفوظة على الجهاز ده بس.</p><p>فريقين، كاتيجوريز، وسائل مساعدة، تحدي، وألعاب سريعة بين الجولات.</p></div>`;
}
function hNews() {
  const N = [
    [
      '5.5',
      'تدفق جديد للعبة الجديدة: اختيار نوع الأسئلة، المواضيع، سؤال في كل شاشة لو كتبتوا أسئلتكم، لصق الأسئلة كلها مرة واحدة، وشاشة للفريقين. وصالة أغنى فيها حركة.',
    ],
    [
      '5.4',
      'شاشة رئيسية جديدة بصالة العيلة، سجل الألعاب السابقة، إعدادات، شرح، ومعلومات عن اللعبة.',
    ],
    [
      '5.3',
      'وسائل مساعدة أكبر وأوضح، "اظهر الإجابة" بعيد عنها، +10 للفايز في الألعاب السريعة، لعبتين للفرق (مين أنا؟ وأتوبيس كومبليت)، وفئة أمثال شعبية مصرية.',
    ],
    [
      '5.3',
      'الأسئلة مش بتتكرر بين الألعاب، أصوات للوسائل والتراجع، ونص السؤال الطويل بيصغر علشان يتشاف كله.',
    ],
    ['5.2', 'ألعاب سريعة بين لاعبين، تحدي الفريق التاني، تقسيم الفرق، واختيار الكاتيجوريز.'],
  ];
  return `<div class="hdoc">${N.map((n) => `<div class="hnews"><b>${n[0]}</b><p>${n[1]}</p></div>`).join('')}</div>`;
}
const HT = {
  hist: ['الألعاب السابقة', hHist],
  how: ['إزاي تلعب', hHow],
  set: ['الإعدادات', hSet],
  about: ['عن اللعبة', hAbout],
  news: ['إيه الجديد', hNews],
};
function hShow(p) {
  HP = p;
  const h = document.getElementById('home');
  if (!h) return;
  const m = h.querySelector('.hside');
  if (!m) return;
  h.classList.toggle('sub', p !== 'main');
  m.innerHTML =
    p === 'main'
      ? hHome()
      : `<div class="hpage"><div class="hphead"><button type="button" class="hback" onclick="hShow('main')">رجوع ›</button><h2>${HT[p][0]}</h2></div><div class="hpbody">${HT[p][1]()}</div></div>`;
  m.scrollTop = 0;
}
function hGo(a) {
  if (a === 'new') {
    closeHome();
    const go = () => {
      delete S.used;
      delete S.score;
      delete S.cur;
      S.log = [];
      S.view = 'setup';
      W.step = 'mode';
      W.anim = true;
      save();
      render();
    };
    if (hLive())
      ask('في مسابقة شغالة. تبدأ مسابقة جديدة وتمسح النقط الحالية؟', 'ابدأ من الأول', go);
    else go();
  } else if (a === 'cont') {
    closeHome();
    resume();
  } else if (a === 'quick') {
    closeHome();
    miniOpen();
  } else hShow(a);
}
function closeHome() {
  const h = document.getElementById('home');
  if (h) h.remove();
}
function openHome() {
  if (DISPLAY || PRE !== null || document.getElementById('home')) return;
  try {
    closeModal();
  } catch (e) {}
  const h = document.createElement('div');
  h.id = 'home';
  h.className = 'home';
  h.innerHTML = `<div class="hside"></div><div class="hsc">${hScene()}</div>`;
  document.body.appendChild(h);
  hShow('main');
}
(() => {
  const o = render;
  render = function () {
    o.apply(this, arguments);
    try {
      if (S.view === 'over' && !S.hsv) {
        S.hsv = 1;
        save();
        pushHist();
      }
    } catch (e) {}
  };
})();
(() => {
  const o = start;
  start = function () {
    S.hsv = 0;
    closeHome();
    return o.apply(this, arguments);
  };
})();
(() => {
  const o = exportFinal;
  exportFinal = function () {
    if (!document.getElementById('exr')) {
      const d = document.createElement('div');
      d.id = 'exr';
      document.body.appendChild(d);
    }
    return o.apply(this, arguments);
  };
})();
