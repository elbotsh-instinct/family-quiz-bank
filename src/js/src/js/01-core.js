const DISPLAY = location.hash === '#display';
if (DISPLAY) document.documentElement.classList.add('display');
const HUE = [150, 195, 32, 120, 350, 48, 18, 205, 12, 92, 215, 58, 172];
const ICON = [
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1.5 2.2 4 3.200 4 6a4 4 0 01-8 0c0-2.800 2.500-3.800 4-6zM5 21V12h14v9M9 21v-5a3 3 0 016 0v5"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-5 9 5M5 9v9M9 9v9M15 9v9M19 9v9M3 21h18M3 9h18"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8l4 3-1.500 4.500h-5L8 11zM12 3v5M16 11l5-1.500M14.500 15.500L17 20M9.500 15.500L7 20M8 11L3 9.500"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h4v4a2 2 0 104 0h4v4h-4a2 2 0 100 4h4v6h-6v-4a2 2 0 10-4 0v4H3v-6h4a2 2 0 100-4H3V7h6z" transform="translate(0 -1) scale(1)"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c.8.800 1 1.500 1 2.500h6c0-1 .2-1.700 1-2.500A6 6 0 0012 3z"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/><path d="M11 8.500v.01M13.500 8.500v.01" stroke-width="2.500"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h5M15 12h5M11 8v8"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="7" cy="12" r="3"/><circle cx="17" cy="12" r="3"/><path d="M12 4v4M12 16v4"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5v.01M15 9.5v.01"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L12 4l7 15M8 14h8"/></svg>',
];
const CATS = [
    'دين',
    'جغرافيا',
    'تاريخ',
    'كورة قدم',
    'ألغاز',
    'معلومات عامة',
    'من أنا',
    'ترتيب',
    'صح أم خطأ',
    'أكمل المثل',
    'الدخيل',
    'إيموجي',
    'رتب الحروف',
    'أمثال شعبية مصرية',
  ],
  WHO = 6,
  NRMAX = 7,
  TIME = 60;
const BASE = [10, 20, 30, 40, 50, 60, 70],
  WP = BASE.map((b) => [b, Math.round(b / 2), Math.round(b * 0.27)]),
  DN3 = ['سهل', 'وسط', 'صعب'];
const DCFG = { cats: [0, 1, 2, 3, 4, 5, 6], rows: 3 };
const normCfg = (c) => {
  c = c || {};
  let a = Array.isArray(c.cats)
    ? [
        ...new Set(
          c.cats.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < CATS.length),
        ),
      ].sort((p, q) => p - q)
    : [];
  if (!a.length) a = DCFG.cats.slice();
  let r = Math.round(+c.rows);
  if (!(r >= 1 && r <= NRMAX)) r = 3;
  return { cats: a, rows: r };
};
const CF = () => (S && S.cfg ? S.cfg : DCFG),
  ACT = () => CF().cats,
  NR = () => CF().rows,
  TOT = () => ACT().length * NR(),
  dnl = (d) => (NR() === 3 ? DN3[d] : 'مستوى ' + (d + 1));
const SAMPLE=[
  // أسئلة بيجاوبها الفريق 1 (مجهزة من الفريق 2)
  [
    [
      ['كم عدد أركان الإسلام؟', '5', '3|4|5|6'],
      [
        'ما أول مسجد بُني في الإسلام؟',
        'مسجد قباء',
        'المسجد النبوي|مسجد قباء|المسجد الأقصى|المسجد الحرام',
      ],
      ['ما السورة التي لا تبدأ بالبسملة؟', 'التوبة', 'الأنفال|التوبة|يونس|هود'],
    ],
    [
      ['ما عاصمة فرنسا؟', 'باريس', 'لندن|مدريد|باريس|روما'],
      ['ما أطول نهر في أوروبا؟', 'الفولجا', 'الدانوب|الراين|الفولجا|السين'],
      ['ما عاصمة أستراليا؟', 'كانبرا', 'سيدني|كانبرا|ملبورن|بيرث'],
    ],
    [
      ['من بنى الهرم الأكبر؟', 'خوفو', 'خوفو|خفرع|منكاورع|زوسر'],
      ['في أي عام قامت ثورة يوليو في مصر؟', '1952', '1948|1952|1956|1967'],
      ['من القائد الذي هزم التتار في عين جالوت؟', 'سيف الدين قطز', 'قطز|بيبرس|صلاح الدين|محمد علي'],
    ],
    [
      ['كم لاعبًا في فريق كرة القدم داخل الملعب؟', '11', '9|10|11|12'],
      [
        'من الهداف التاريخي لكأس العالم؟',
        'ميروسلاف كلوزه (16 هدف)',
        'رونالدو البرازيلي|كلوزه|ميسي|مولر',
      ],
      ['أي دولة استضافت كأس العالم 1990؟', 'إيطاليا', 'إسبانيا|ألمانيا|إيطاليا|فرنسا'],
    ],
    [
      ['ما الشيء الذي يكتب ولا يقرأ؟', 'القلم', '', 'يستخدمه الطالب'],
      ['له أسنان ولا يعض، ما هو؟', 'المشط'],
      ['ما الشيء الذي كلما زاد نقص؟', 'العمر'],
    ],
    [
      ['كم لونًا في قوس قزح؟', '7'],
      ['ما أكبر كوكب في المجموعة الشمسية؟', 'المشتري', 'زحل|المشتري|نبتون|الأرض'],
      ['ما الرمز الكيميائي للذهب؟', 'Au', 'Ag|Au|Gd|Go'],
    ],
    [
      [
        'لاعب كرة مصري',
        'محمد صلاح',
        '',
        '',
        ['وُلدت في قرية نجريج بالغربية', 'لعبت في بازل وتشيلسي وروما', 'ألعب في ليفربول ورقمي 11'],
      ],
      [
        'لاعب كرة برتغالي',
        'كريستيانو رونالدو',
        '',
        '',
        ['وُلدت في جزيرة ماديرا', 'لعبت في مان يونايتد وريال مدريد ويوفنتوس', 'لقبي CR7'],
      ],
      [
        'عالم',
        'ألبرت أينشتاين',
        '',
        '',
        [
          'وُلدت في ألمانيا وعشت في أمريكا',
          'حصلت على نوبل في الفيزياء 1921',
          'اشتهرت بنظرية النسبية E=mc²',
        ],
      ],
    ],
  ],
  [
    [
      ['كم عدد الصلوات المفروضة في اليوم؟', '5', '3|4|5|6'],
      ['من النبي الملقب بخليل الله؟', 'إبراهيم عليه السلام', 'موسى|عيسى|إبراهيم|نوح'],
      ['ما أقصر سورة في القرآن؟', 'الكوثر', 'الإخلاص|الكوثر|العصر|النصر'],
    ],
    [
      ['ما عاصمة مصر؟', 'القاهرة'],
      ['ما عاصمة تركيا؟', 'أنقرة', 'إسطنبول|أنقرة|إزمير|بورصة'],
      ['ما أصغر دولة في العالم مساحة؟', 'الفاتيكان', 'موناكو|الفاتيكان|مالطا|سان مارينو'],
    ],
    [
      ['من أول رئيس لمصر؟', 'محمد نجيب', 'نجيب|عبد الناصر|السادات|مبارك'],
      ['من فتح مصر في الإسلام؟', 'عمرو بن العاص', 'عمرو بن العاص|خالد بن الوليد|عمر بن الخطاب|قطز'],
      ['في أي عام فُتحت القسطنطينية؟', '1453', '1389|1453|1517|1299'],
    ],
    [
      ['من فاز بكأس العالم 2022؟', 'الأرجنتين', 'فرنسا|الأرجنتين|البرازيل|كرواتيا'],
      ['من الهداف التاريخي لمنتخب مصر؟', 'حسام حسن', 'محمد صلاح|حسام حسن|أبو تريكة|حازم إمام'],
      ['من فاز بالكرة الذهبية 2007؟', 'كاكا', 'ميسي|رونالدو|كاكا|هنري'],
    ],
    [
      ['ما الشيء الذي يمشي بلا أرجل؟', 'الساعة / الوقت'],
      ['بيت ليس فيه أبواب ولا نوافذ؟', 'البيضة'],
      ['يسمع بلا أذن ويتكلم بلا لسان، ما هو؟', 'الصدى'],
    ],
    [
      ['كم عدد قارات العالم؟', '7'],
      ['ما أسرع حيوان بري؟', 'الفهد', 'الأسد|الفهد|الحصان|الغزال'],
      ['كم عدد عظام جسم الإنسان البالغ؟', '206', '106|206|306|256'],
    ],
    [
      [
        'شخصية فرعونية',
        'توت عنخ آمون',
        '',
        '',
        ['حكمت مصر وأنا طفل', 'اكتُشفت مقبرتي سنة 1922', 'قناعي الذهبي مشهور عالميًا'],
      ],
      [
        'قائد مسلم',
        'صلاح الدين الأيوبي',
        '',
        '',
        ['وُلدت في تكريت', 'وحّدت مصر والشام', 'حررت القدس في حطين'],
      ],
      [
        'عالم عربي',
        'ابن الهيثم',
        '',
        '',
        ['وُلدت في البصرة', 'عشت في مصر وألفت كتاب المناظر', 'أُلقّب بأبي علم البصريات'],
      ],
    ],
  ],
];

const TYS=['ord', 'tf', 'fill', 'odd'],
  TYL = { ord: 'ترتيب', tf: 'صح أو غلط', fill: 'كمّل', odd: 'الدخيل' };
const tyOf = (v) => {
  v = String(v || '')
    .replace(/[\u064B-\u0652\s]/g, '')
    .replace(/[أإآ]/g, 'ا');
  if (TYS.includes(v)) return v;
  return (
    {
      ترتيب: 'ord',
      صحاوغلط: 'tf',
      صحاوغلط: 'tf',
      'صح/غلط': 'tf',
      صحغلط: 'tf',
      كمل: 'fill',
      اكمل: 'fill',
      كملالجملة: 'fill',
      كملالمثل: 'fill',
      الدخيل: 'odd',
      دخيل: 'odd',
    }[v] || ''
  );
};
const tych = (o) => {
  let c = Array.isArray(o.ch) ? o.ch.map(String).filter(Boolean) : [];
  if (!c.length) {
    if (o.ty === 'tf') c = ['صح', 'غلط'];
    else if (o.ty === 'odd' && Array.isArray(o.it)) c = o.it.map(String).filter(Boolean);
  }
  return c;
};
const mkQ = (a) => ({
  q: a[0] || '',
  a: a[1] || '',
  ch: (a[2] || '').split('|').filter(Boolean),
  hint: a[3] || '',
  clues: [0, 1, 2].map((i) => (a[4] || [])[i] || ''),
});
const normQ = (o, top = 1) => {
  o = o || {};
  return {
    alt:
      top && o.alt && (String(o.alt.q || '').trim() || String(o.alt.a || '').trim())
        ? normQ(o.alt, 0)
        : null,
    q: String(o.q || ''),
    a: String(o.a || ''),
    ex: String(o.fix || o.why || o.ex || ''),
    ty: tyOf(o.ty),
    it: Array.isArray(o.it) ? o.it.map(String).filter(Boolean) : [],
    ch: tych({ ty: tyOf(o.ty), ch: o.ch, it: o.it }),
    hint: String(o.hint || ''),
    clues: [0, 1, 2].map((i) => String((o.clues || [])[i] || '')),
  };
};
const normBank = (b) =>
  [0, 1].map((t) =>
    CATS.map((_, c) =>
      Array.from({ length: NRMAX }, (_, d) => d).map((d) =>
        normQ(b && b[t] && b[t][c] && b[t][c][d]),
      ),
    ),
  );
const PRE=null;
const SRCB='';
const SK = 'fqe' + (PRE && PRE.v ? PRE.v : '');
const fresh = () => ({
  view: 'setup',
  names: PRE && PRE.names ? PRE.names.slice(0, 2).map(String) : ['الفريق 1', 'الفريق 2'],
  pl:
    PRE && PRE.pl
      ? PRE.pl.slice(0, 2).map((a) => a.map(String))
      : [
          ['لاعب 1', 'لاعب 2', 'لاعب 3'],
          ['لاعب 1', 'لاعب 2', 'لاعب 3'],
        ],
  chal: PRE ? PRE.chal !== false : true,
  cfg: normCfg(PRE && PRE.cfg),
  bank: normBank(PRE ? PRE.bank : null),
  tab: 0,
  hist: [],
  log: [],
});
function loadState() {
  let x = null;
  try {
    x = JSON.parse(localStorage.getItem(SK) || 'null');
  } catch (e) {}
  try {
    if (!x || !Array.isArray(x.names) || !Array.isArray(x.pl) || !x.bank) return fresh();
    const f = fresh();
    x.names = [0, 1].map((i) => String(x.names[i] ?? f.names[i]));
    x.pl = [0, 1].map((t) => {
      let a = Array.isArray(x.pl[t]) ? x.pl[t].slice(0, 12).map(String) : [];
      return a.length ? a : f.pl[t];
    });
    x.bank = PRE ? normBank(PRE.bank) : normBank(x.bank);
    x.cfg = normCfg(PRE ? PRE.cfg : x.cfg);
    if (typeof x.chal !== 'boolean') x.chal = PRE ? PRE.chal !== false : true;
    x.hist = Array.isArray(x.hist) ? x.hist : [];
    x.log = Array.isArray(x.log) ? x.log : [];
    x.tab = x.tab === 1 ? 1 : 0;
    if (x.view !== 'setup') {
      const ok =
        Array.isArray(x.score) &&
        Array.isArray(x.used) &&
        x.used.length === 2 &&
        x.used.every((a) => a.length === CATS.length && a.every((r) => r.length === NRMAX)) &&
        Array.isArray(x.lf) &&
        x.lf.length === 2 &&
        (x.turn === 0 || x.turn === 1);
      if (!ok) {
        x.view = 'setup';
        delete x.used;
        delete x.score;
        x.cur = null;
      } else if (
        x.view === 'q' &&
        (!x.cur || x.cur.team === undefined || x.cur.cat === undefined)
      ) {
        x.view = 'board';
        x.cur = null;
        x.changing = false;
      } else if (x.view !== 'q' && x.view !== 'board' && x.view !== 'over') {
        x.view = 'board';
      }
    }
    return x;
  } catch (e) {
    return fresh();
  }
}
let S = loadState();
let CFG = { mute: false, vol: 0.6, ts: 1 };
try {
  Object.assign(CFG, JSON.parse(localStorage.getItem('fqecfg') || '{}'));
} catch (e) {}
if (CFG.thv !== 3) {
  CFG.thv = 3;
  CFG.theme = 'warm';
}
if (PRE && PRE.names && CFG.nmv !== PRE.v) {
  CFG.nmv = PRE.v;
  try {
    S.names = PRE.names.slice(0, 2).map(String);
    localStorage.setItem('fqecfg', JSON.stringify(CFG));
    localStorage.setItem(SK, JSON.stringify(S));
  } catch (e) {}
}
const saveCfg = () => {
  try {
    localStorage.setItem('fqecfg', JSON.stringify(CFG));
  } catch (e) {}
};
let CFGTH = 1;
let storageOk = true;
const save = () => {
  if (DISPLAY) return;
  try {
    localStorage.setItem(SK, JSON.stringify(S));
    storageOk = true;
  } catch (e) {
    storageOk = false;
  }
};
const E = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const nm = (t) => {
  let a = (S.names[t] || '').trim() || 'الفريق ' + (t + 1);
  const o = (S.names[1 - t] || '').trim() || 'الفريق ' + (2 - t);
  return a === o ? a + ' (' + (t + 1) + ')' : a;
};
const bn = (t) => '<bdi>' + E(nm(t)) + '</bdi>';
const pn = (t, i) => (S.pl[t][i] || '').trim() || 'لاعب ' + (i + 1);
// ---------- audio
let AC = null;
function ac() {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  } catch (e) {
    return null;
  }
}
['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
  document.addEventListener(ev, () => ac(), { passive: true }),
);
function beep(f, d, type, gain) {
  if (DISPLAY || CFG.mute || CFG.vol <= 0) return;
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = type === 'sawtooth' || type === 'square' ? 'triangle' : type || 'sine';
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    o.connect(lp);
    lp.connect(g);
    g.connect(c.destination);
    const v = Math.max(0.0001, 0.26 * CFG.vol * (gain || 1));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch (e) {}
}
function jingle(ok) {
  if (ok) {
    [
      [660, 0],
      [880, 110],
      [1180, 220],
    ].forEach(([f, w]) => setTimeout(() => beep(f, 0.22, 'triangle'), w));
  } else {
    beep(170, 0.55, 'sawtooth', 0.8);
    setTimeout(() => beep(130, 0.5, 'sawtooth', 0.8), 180);
  }
}
// ---------- timer
let tmr = { t: null, left: TIME, run: false, end: 0 };
function tStart() {
  tStop();
  tmr.left = TIME;
  tmr.end = Date.now() + TIME * 1000;
  tmr.run = true;
  tmr.t = setInterval(tick, 250);
  keepLeft();
}
function tStop() {
  clearInterval(tmr.t);
  tmr.run = false;
}
const curLeft = () => (tmr.run ? Math.max(0, Math.ceil((tmr.end - Date.now()) / 1000)) : tmr.left);
function keepLeft() {
  if (S.cur) {
    S.cur.left = tmr.left;
    save();
  }
}
function tick() {
  const l = Math.max(0, Math.ceil((tmr.end - Date.now()) / 1000));
  if (l !== tmr.left) {
    tmr.left = l;
    if (l <= 5 && l > 0) beep(1150, 0.11, 'square', 0.55);
    else if (l <= 10 && l > 0) beep(800, 0.06, 'triangle', 0.35);
    if (l === 0) {
      beep(300, 0.9, 'sawtooth');
      buzz(300);
      tStop();
    }
    keepLeft();
    paintTimer();
  }
}
function tResume() {
  if (tmr.left > 0) {
    tmr.end = Date.now() + tmr.left * 1000;
    tmr.run = true;
    clearInterval(tmr.t);
    tmr.t = setInterval(tick, 250);
  }
}
function lfTime() {
  if (S.view !== 'q' || !S.cur) return;
  if (!tmr.run && tmr.left > 0) {
    tmr.left = TIME;
    keepLeft();
  } else tStart();
  paintTimer();
}
function tToggle() {
  if (S.view !== 'q' || SPL) return;
  if (tmr.run) {
    tmr.left = curLeft();
    tStop();
    keepLeft();
  } else tResume();
  paintTimer();
}
let BRK = false;
function breakUI() {
  if (SPL) return;
  if (S.view !== 'q') {
    toast('الاستراحة وقت السؤال');
    return;
  }
  BRK = tmr.run;
  if (tmr.run) {
    tmr.left = curLeft();
    tStop();
    keepLeft();
  }
  pauseOv(true);
  paintTimer();
}
function pauseOv(on) {
  let o = document.getElementById('pz');
  if (!on) {
    if (o) o.remove();
    return;
  }
  if (o) return;
  o = document.createElement('div');
  o.id = 'pz';
  o.className = 'pz';
  o.innerHTML =
    '<div><div class="pi">⏸</div><div class="pt">استراحة</div><div class="ph">الوقت واقف · دوس في أي مكان للمتابعة</div></div>';
  o.addEventListener('pointerdown', () => {
    pauseOv(false);
    if (BRK && S.view === 'q' && !tmr.run) tResume();
    BRK = false;
    paintTimer();
  });
  document.body.appendChild(o);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && tmr.run) tick();
});
function paintTimer() {
  if (S.view !== 'q') pauseOv(false);
  if (!DISPLAY) pub({ type: 't', left: tmr.left, run: tmr.run });
  document.documentElement.classList.toggle(
    'urgent',
    S.view === 'q' && !!S.cur && tmr.run && tmr.left > 0 && tmr.left <= 10,
  );
  const t = document.getElementById('tm');
  if (!t) return;
  t.textContent = String(tmr.left);
  const w = document.getElementById('tw');
  if (w)
    w.className =
      'ring' + (tmr.left === 0 ? ' zero' : tmr.left <= 10 ? ' low' : tmr.left <= 20 ? ' mid' : '');
  const br = document.getElementById('bar');
  if (br) br.style.strokeDashoffset = String(339.3 * (1 - tmr.left / TIME));
  const z = document.getElementById('tz');
  if (z) z.style.display = tmr.left === 0 ? 'block' : 'none';
  const b = document.getElementById('tg');
  if (b) {
    b.innerHTML = tmr.run ? IPAU : IPLY;
    b.setAttribute('aria-label', tmr.run ? 'إيقاف الوقت' : 'تشغيل الوقت');
    b.title = tmr.run ? 'إيقاف الوقت' : 'تشغيل الوقت';
  }
}
// ---------- game logic
const rem = (t) => {
  let n = 0;
  for (const c of ACT()) for (let d = 0; d < NR(); d++) if (!S.used[t][c][d]) n++;
  return n;
};
const done = (t) => TOT() - rem(t);
const pts = () => {
  const c = S.cur;
  if (c.cat === WHO) return WP[c.d][c.stage];
  let v = c.halved ? Math.floor(BASE[c.d] / 2) : BASE[c.d];
  return c.hint ? Math.max(0, v - 5) : v;
};
const player = (t) => pn(t, done(t) % Math.max(1, S.pl[t].length));
let SPL = 0;
const inQ = () => S.view === 'q' && S.cur && !S.changing && !SPL;
const snap = () => {
  S.hist.push(
    JSON.stringify({
      score: S.score,
      used: S.used,
      lf: S.lf,
      turn: S.turn,
      view: S.view,
      cur: S.cur,
      changing: S.changing,
      log: S.log,
      left: curLeft(),
      tb: S.tiebreak,
    }),
  );
  if (S.hist.length > 40) S.hist.shift();
};
function doStart() {
  S.score = [0, 0];
  S.used = [0, 1].map(() => CATS.map(() => Array(NRMAX).fill(false)));
  S.lf = [0, 1].map(() => ({ ch: 2, chg: 1, hint: 1 }));
  S.turn = 0;
  S.cur = null;
  S.changing = false;
  S.log = [];
  S.hist = [];
  S.w3 = 0;
  S.tiebreak = null;
  S.view = 'board';
  shown = [0, 0];
  enter = true;
  tStop();
  save();
  render();
  splash();
}
function start() {
  const miss = [];
  for (let t = 0; t < 2; t++)
    for (const c of ACT())
      for (let d = 0; d < NR(); d++) {
        const q = S.bank[t][c][d];
        if ((!q.q.trim() && !(c === WHO && q.clues.some((x) => x.trim()))) || !q.a.trim())
          miss.push(`${nm(t)} / ${CATS[c]} / ${dnl(d)}`);
      }
  const inprog =
    S.used && S.view === 'setup' && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  const go = () => doStart();
  if (inprog)
    ask('في مسابقة شغالة. تبدأ مسابقة جديدة وتمسح النقط الحالية؟', 'ابدأ من الأول', () =>
      miss.length
        ? ask(
            'ناقص ' +
              miss.length +
              ' سؤال/إجابة (مثلاً: ' +
              miss.slice(0, 3).join('، ') +
              '). تبدأ برضه؟',
            'ابدأ برضه',
            go,
          )
        : go(),
    );
  else if (miss.length)
    ask(
      'ناقص ' + miss.length + ' سؤال/إجابة (مثلاً: ' + miss.slice(0, 3).join('، ') + '). تبدأ برضه؟',
      'ابدأ برضه',
      go,
    );
  else go();
}
function resume() {
  S.view = S.cur && !S.changing ? 'q' : 'board';
  if (rem(0) + rem(1) === 0) S.view = 'over';
  if (S.view === 'q') {
    tmr.left = S.cur.left ?? TIME;
    tStop();
  }
  enter = true;
  save();
  render();
}
function pick(c, d) {
  if (S.view !== 'board' || S.used[S.turn][c][d]) return;
  if (S.changing) {
    const o = S.cur;
    if (c !== o.cat || (c === o.cat && d === o.d)) return;
    S.lf[o.team].chg--;
    S.changing = false;
  }
  S.cur = {
    team: S.turn,
    cat: c,
    d,
    stage: 0,
    halved: false,
    hint: false,
    ans: false,
    who: player(S.turn),
    left: TIME,
  };
  beep(640, 0.06, 'triangle', 0.5);
  S.view = 'q';
  save();
  const sp =
    !window.__skipCount && !DISPLAY && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (sp) {
    tStop();
    tmr.left = TIME;
    render();
    const cu = S.cur;
    SPL = 1;
    catSplash(c, d, () => {
      SPL = 0;
      if (S.view === 'q' && S.cur === cu) {
        tStart();
        render();
      }
    });
  } else {
    tStart();
    render();
  }
}
function catSplash(c, d, cb) {
  try {
    const o = document.createElement('div');
    o.className = 'csp';
    o.style.setProperty('--h', HUE[c]);
    o.innerHTML =
      '<div class="ci">' +
      ICON[c] +
      '</div><div class="cn">' +
      CATS[c] +
      '</div><div class="cd">' +
      dnl(d) +
      ' · ' +
      BASE[d] +
      ' نقطة</div>';
    document.body.appendChild(o);
    setTimeout(() => {
      o.classList.add('out');
      setTimeout(() => {
        o.remove();
        cb();
      }, 220);
    }, 800);
  } catch (e) {
    SPL = 0;
    cb();
  }
}
function finish(ok, p, x) {
  const c = S.cur;
  try {
    const q0 = S.bank[c.team][c.cat][c.d],
      qq = c.alt && q0.alt ? q0.alt : q0;
    window.__lastA = qq.a || '';
    seenMark(c.cat, qq);
  } catch (e) {}
  S.log.push({
    t: c.team,
    p: c.who,
    c: c.cat,
    d: c.d,
    ok: !!ok,
    pts: p || 0,
    x: x || null,
    s: Math.max(0, TIME - (tmr.left == null ? TIME : tmr.left)),
  });
  S.used[c.team][c.cat][c.d] = true;
  const o = 1 - c.team;
  S.turn = rem(o) > 0 ? o : c.team;
  S.cur = null;
  S.changing = false;
  tStop();
  {
    const m = Math.min(rem(0), rem(1));
    if (m === 3 && !S.w3) {
      S.w3 = 1;
      setTimeout(() => toast('آخر 3 أسئلة!'), 1300);
    }
  }
  if (rem(0) + rem(1) === 0) S.view = 'over';
  else S.view = 'board';
  if (S.view === 'board') enter = false;
  save();
  render();
}
function award() {
  if (!inQ() || S.cur.chal) return;
  snap();
  const t = S.cur.team,
    p = pts();
  S.score[t] += p;
  finish(true, p);
  fx(true, p, undefined, t);
  buzz(40);
}
function wrong() {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur;
  snap();
  if (c.cat === WHO && c.stage < 2) {
    c.stage++;
    jingle(0);
    tStart();
    save();
    render();
    fx(false, 0, 'معلومة تالية');
  } else if (S.chal && !c.ans && pts() > 0) {
    c.cp = Math.max(1, Math.ceil(pts() / 2));
    c.chal = 1;
    tStop();
    c.left = tmr.left;
    jingle(0);
    save();
    render();
    fx(false, 0, 'غلط');
  } else {
    finish(false, 0);
    jingle(0);
    fx(false, 0);
  }
}
function startChal() {
  if (!inQ() || S.cur.chal !== 1) return;
  snap();
  S.cur.chal = 2;
  tStart();
  save();
  render();
}
function skipChal() {
  if (!inQ() || S.cur.chal !== 1) return;
  snap();
  finish(false, 0);
  jingle(0);
  fx(false, 0);
}
function chalRight() {
  if (!inQ() || S.cur.chal !== 2) return;
  snap();
  const c = S.cur,
    o = 1 - c.team,
    p = c.cp;
  S.score[o] += p;
  finish(false, 0, { t: o, pts: p });
  fx(true, p, undefined, o);
  buzz(40);
}
function chalWrong() {
  if (!inQ() || S.cur.chal !== 2) return;
  snap();
  finish(false, 0);
  jingle(0);
  fx(false, 0);
}
const VER='7.2';
function openSplash() {
  if (DISPLAY || document.getElementById('osp')) return;
  const o = document.createElement('div');
  o.id = 'osp';
  o.className = 'osp';
  o.innerHTML =
    '<div class="oc"><svg class="olg" viewBox="0 0 120 120" width="120" height="120"><defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fb28a"/><stop offset="1" stop-color="#0b6b52"/></linearGradient><linearGradient id="og2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#e0a21b"/></linearGradient></defs><rect x="6" y="6" width="108" height="108" rx="30" fill="url(#og)" stroke="#ffe08a" stroke-width="3"/><path d="M92 22l3.5 8.500 8.500 3.500-8.500 3.500L92 46l-3.500-8.500L80 34l8.500-3.500z" fill="#fff6cf" opacity=".95"/><text x="56" y="92" text-anchor="middle" font-size="84" font-weight="900" fill="url(#og2)" font-family="CairoQ,Cairo,sans-serif">؟</text></svg><div class="on">مسابقة العيلة</div><div class="ov">الإصدار ' +
    VER +
    '</div><div class="oh">دوس للتخطي</div></div>';
  const kill = () => {
    o.classList.add('out');
    setTimeout(() => o.remove(), 350);
  };
  o.addEventListener('pointerdown', kill);
  document.body.appendChild(o);
  setTimeout(kill, 2000);
}
function askLf(k) {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (c.cat === WHO) return;
  const b = pts();
  let a, ttl, msg;
  if (k === 0) {
    if (!(S.lf[t].ch > 0 && !c.halved)) return;
    a = Math.max(0, Math.floor(BASE[c.d] / 2) - (c.hint ? 5 : 0));
    ttl = 'استخدام الاختيارات';
    msg = 'الاختيارات هتظهر، والنقط بتقل للنص.';
  } else {
    if (!(S.lf[t].hint > 0 && !c.hint)) return;
    a = Math.max(0, b - 5);
    ttl = 'استخدام التلميح';
    msg = 'التلميح هيظهر، وبيتخصم 5 نقط.';
  }
  modal(
    `<h3>${ttl}</h3><div style="text-align:right;line-height:1.9;font-size:clamp(16px,2.4vw,22px)">${msg}</div><div class="cfm"><span class="c1">${b}</span><span class="ca">←</span><span class="c2">${a}</span><small>نقطة</small></div><div class="btns"><button class="ok" onclick="closeModal();${k === 0 ? 'useCh()' : 'useHint()'}">تمام، استخدمها</button><button class="sm" style="min-height:48px;padding:8px 24px;font-size:18px" onclick="closeModal()">إلغاء</button></div>`,
  );
}
function useCh() {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (S.lf[t].ch > 0 && !c.halved && c.cat !== WHO) {
    snap();
    S.lf[t].ch--;
    c.halved = true;
    lfTime();
    save();
    render();
    toast('الاختيارات اتفتحت (النقط ×½) · الوقت رجع 60');
  }
}
function useHint() {
  if (!inQ() || S.cur.chal) return;
  const c = S.cur,
    t = c.team;
  if (S.lf[t].hint > 0 && !c.hint && c.cat !== WHO) {
    snap();
    S.lf[t].hint--;
    c.hint = true;
    lfTime();
    save();
    render();
    toast('التلميح اتفتح (-5 نقط) · الوقت رجع 60');
  }
}
const hasAlt = () => {
  const c = S.cur;
  return !!(c && !c.alt && S.bank[c.team][c.cat][c.d].alt);
};
const canChange = () => {
  const c = S.cur;
  if (!c || S.lf[c.team].chg < 1) return false;
  if (hasAlt()) return true;
  for (let d = 0; d < NR(); d++) if (d !== c.d && !S.used[c.team][c.cat][d]) return true;
  return false;
};
function change() {
  if (!inQ() || S.cur.chal || !canChange()) return;
  if (hasAlt()) {
    snap();
    const c = S.cur;
    S.lf[c.team].chg--;
    c.alt = true;
    c.halved = false;
    c.hint = false;
    c.stage = 0;
    c.ans = false;
    c.left = TIME;
    lfTime();
    save();
    render();
    toast('اتغير السؤال · الوقت رجع 60');
    return;
  }
  S.cur.left = curLeft();
  tStop();
  S.changing = true;
  S.view = 'board';
  enter = false;
  save();
  render();
}
function cancelChange() {
  if (!S.changing) return;
  S.changing = false;
  S.view = 'q';
  tmr.left = S.cur.left ?? TIME;
  tResume();
  save();
  render();
}
function toggleAns() {
  if (!inQ() || S.cur.chal) return;
  if (S.cur.ans) {
    S.cur.ans = false;
    save();
    render();
    return;
  }
  if (window.__beat) return;
  window.__beat = 1;
  const d = document.createElement('div');
  d.className = 'beat';
  document.body.appendChild(d);
  let n = 3;
  const step = () => {
    if (n > 0) {
      d.innerHTML = '<b>' + n + '</b>';
      beep(420 + (3 - n) * 120, 0.12, 'sine', 0.7);
      n--;
      setTimeout(step, 420);
    } else {
      d.remove();
      window.__beat = 0;
      if (inQ()) {
        S.cur.ans = true;
        S.cur.rev = 1;
        save();
        render();
        beep(880, 0.18, 'triangle', 0.8);
        setTimeout(() => beep(1175, 0.3, 'triangle', 0.8), 150);
        burst(24);
      }
    }
  };
  step();
}
function tieWin(t) {
  if (S.view !== 'over' || S.score[0] !== S.score[1]) return;
  snap();
  S.score[t] += 1;
  S.tiebreak = t;
  save();
  render();
}
function undo() {
  if (S.view === 'setup' || SPL) return;
  const x = S.hist.pop();
  if (!x) {
    toast('مفيش حاجة للتراجع');
    return;
  }
  const o = JSON.parse(x);
  S.score = o.score;
  S.used = o.used;
  S.lf = o.lf;
  S.turn = o.turn;
  S.view = o.view;
  S.cur = o.cur;
  S.changing = o.changing;
  S.log = o.log;
  S.tiebreak = o.tb;
  tStop();
  if (S.view === 'q') {
    tmr.left = o.left;
  }
  enter = false;
  save();
  render();
  toast('تم التراجع');
}
function adj(t, n) {
  snap();
  S.score[t] = Math.max(0, S.score[t] + n);
  save();
  render();
  adjUI();
}
function toHome() {
  const g = () => {
    tStop();
    S.view = 'setup';
    save();
    render();
  };
  if (S.view === 'setup') return;
  ask('ترجع لشاشة التجهيز؟ النقط والدور محفوظين وتقدر تكمل بعدين.', 'رجوع', g);
}
function newAll() {
  ask('تمسح كل حاجة (الأسماء والأسئلة والنقط)؟', 'امسح الكل', () => {
    S = fresh();
    tStop();
    save();
    render();
  });
}
function sample() {
  S.bank = normBank(SAMPLE.map((t) => t.map((c) => c.map(mkQ))));
  save();
  render();
}
function fs() {
  const d = document.documentElement;
  try {
    document.fullscreenElement
      ? document.exitFullscreen()
      : d.requestFullscreen && d.requestFullscreen();
  } catch (e) {}
}
function exp() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ names: S.names, pl: S.pl, bank: S.bank })], {
      type: 'application/json',
    }),
  );
  a.download = 'quiz-questions.json';
  a.click();
}
function imp(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result);
      if (!j || !j.bank || !Array.isArray(j.bank) || j.bank.length !== 2) throw 0;
      S.names = [0, 1].map((i) => String((j.names || [])[i] || S.names[i]));
      S.pl = [0, 1].map((t) => {
        const a = ((j.pl || [])[t] || []).slice(0, 12).map(String);
        return a.length ? a : S.pl[t];
      });
      S.bank = normBank(j.bank);
      save();
      render();
    } catch (e) {
      toast('الملف ده مش ملف أسئلة صح');
    }
  };
  r.readAsText(f);
}
function setF(t, c, d, k, v, i) {
  const q = S.bank[t][c][d];
  if (k === 'ch' || k === 'it') {
    q[k] = v
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (k === 'it' && !q.ch.length) q.ch = tych(q);
  } else if (k === 'ty') {
    q.ty = tyOf(v);
    if (!q.ch.length) q.ch = tych(q);
  } else if (k === 'clue') q.clues[i] = v;
  else q[k] = v;
  save();
}
// ---------- UI helpers
let shown = [0, 0],
  enter = false,
  cfShown = false;
function islandMsg(m) {
  const t = document.getElementById('ist');
  if (!t) return;
  t.textContent = m;
  t.parentNode.classList.add('flash');
  clearTimeout(window.__ist);
  window.__ist = setTimeout(() => {
    const u = document.getElementById('ist');
    if (u) {
      u.textContent = 'القائمة';
      u.parentNode.classList.remove('flash');
    }
  }, 1800);
}
function toast(m) {
  islandMsg(m);
  const d = document.createElement('div');
  d.className = 'fx';
  d.style.fontSize = 'clamp(26px,5vw,48px)';
  d.style.color = '#fde68a';
  d.style.top = '20%';
  d.textContent = m;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}
const CHG = [
    'عاش يا بطل',
    'تمام كده',
    'ماشاء الله عليك',
    'إنت فاهم',
    'برافو عليك',
    'يا سلام عليك',
    'جامد جداً',
  ],
  CHB = ['أسطورة!', 'ضربة معلم!', 'إيه الجمال ده!'],
  CHW = ['معلش، الجاية أحسن', 'حظ أوفر المرة دي', 'قريب والله', 'ولا يهمك'];
let __ch = -1;
function cheerLine(ok, p) {
  const a = ok ? (p >= 20 ? CHB.concat(CHG) : CHG) : CHW;
  let i;
  do {
    i = Math.floor(Math.random() * a.length);
  } while (i === __ch && a.length > 1);
  __ch = i;
  return a[i];
}
function fx(ok, p, msg, tm) {
  const LA = window.__lastA || '';
  if (!DISPLAY) {
    pub({ type: 'fx', ok, p, msg, tm, ans: msg ? '' : window.__lastA || '' });
    window.__lastA = '';
  }
  if (ok && p > 0) setTimeout(() => flyPts(p, tm), 50);
  if (!ok) buzz([60, 40, 60]);
  const d = document.createElement('div');
  d.className = 'fx ' + (ok ? 'good' : 'bad') + (ok && p >= 30 ? ' big' : '');
  d.innerHTML =
    (ok ? (p > 0 ? '+' + p : '0') : msg || 'غلط') +
    ((ok && p > 0) || (!ok && !msg) ? '<div class="cheer">' + cheerLine(ok, p) + '</div>' : '');
  document.body.appendChild(d);
  let life = 1200;
  if (!ok && !msg && LA) {
    const r = document.createElement('div');
    r.className = 'ansrev';
    const l = document.createElement('small');
    l.textContent = 'الإجابة الصحيحة';
    const v = document.createElement('b');
    v.textContent = LA;
    r.append(l, v);
    d.appendChild(r);
    life = 2800;
    d.classList.add('long');
    for (let i = 0; i < 7; i++)
      setTimeout(() => beep(200 + i * 18, 0.05, 'triangle', 0.45), i * 85);
    setTimeout(() => beep(520, 0.3, 'triangle', 0.7), 700);
  }
  setTimeout(() => d.remove(), life);
  if (ok) {
    jingle(1);
    if (p > 0) burst(p >= 30 ? 90 : 36);
    if (p >= 30) {
      setTimeout(() => burst(60), 300);
      buzz([50, 30, 50, 30, 90]);
    }
  }
}
function closeModal() {
  const m = document.getElementById('md');
  if (m) m.remove();
}
function modal(h) {
  closeModal();
  const m = document.createElement('div');
  m.id = 'md';
  m.className = 'md';
  m.innerHTML = '<div class="bx">' + h + '</div>';
  m.addEventListener('pointerdown', (e) => {
    if (e.target === m) closeModal();
  });
  document.body.appendChild(m);
}
function ask(msg, okl, cb) {
  window.__cb = cb;
  modal(
    `<h3>${E(msg)}</h3><div class="btns"><button class="ok" style="font-size:18px;padding:10px 26px" onclick="closeModal();window.__cb()">${E(okl || 'تمام')}</button><button onclick="closeModal()">إلغاء</button></div>`,
  );
}
function adjUI() {
  modal(
    `<h3>تعديل النقط (للمنظم)</h3>` +
      [0, 1]
        .map(
          (t) =>
            `<div class="adj"><div class="n tn${t}">${bn(t)}</div><div class="v">${S.score[t]}</div><div class="k">${[-10, -5, -1, 1, 5, 10].map((n) => `<button onclick="adj(${t},${n})">${n > 0 ? '+' + n : n}</button>`).join('')}</div></div>`,
        )
        .join('') +
      `<div class="btns"><button onclick="closeModal()">تمام</button></div>`,
  );
}
function soundUI() {
  modal(
    `<h3>الصوت</h3><div class="adj"><div class="n">مستوى الصوت</div><input type="range" min="0" max="100" value="${Math.round(CFG.vol * 100)}" oninput="CFG.vol=this.value/100;saveCfg()" onchange="beep(880,.2,'triangle')"><div class="k"><button onclick="toggleMute();soundUI()">${CFG.mute ? 'تشغيل الصوت' : 'كتم الصوت'}</button></div></div><div class="btns"><button onclick="closeModal()">تمام</button></div>`,
  );
}
function applyTs() {
  document.documentElement.style.setProperty('--ts', CFG.ts || 1);
}
function tsz(k) {
  CFG.ts = Math.min(1.2, Math.max(0.9, Math.round(((CFG.ts || 1) + k * 0.1) * 10) / 10));
  saveCfg();
  applyTs();
}
applyTs();
function toggleMute() {
  CFG.mute = !CFG.mute;
  saveCfg();
  if (!CFG.mute) beep(880, 0.15, 'triangle');
  render();
}
function keysUI() {
  modal(
    `<h3>اختصارات الكيبورد</h3><div class="keys"><kbd>Enter</kbd><span>صح</span><kbd>Backspace / X</kbd><span>غلط</span><kbd>Space</kbd><span>إيقاف / تشغيل الوقت</span><kbd>A</kbd><span>إظهار الإجابة</span><kbd>C</kbd><span>اختيارات</span><kbd>H</kbd><span>تلميح</span><kbd>G</kbd><span>غيّر السؤال</span><kbd>Z</kbd><span>تراجع</span><kbd>M</kbd><span>كتم / تشغيل الصوت</span><kbd>F</kbd><span>ملء الشاشة</span><kbd>Esc</kbd><span>إغلاق / إلغاء تغيير السؤال</span></div><div class="btns"><button onclick="closeModal()">تمام</button></div>`,
  );
}
document.addEventListener('keydown', (e) => {
  if (DISPLAY) return;
  const tg = e.target && e.target.tagName;
  if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey)
    return;
  const k = e.key;
  if (document.getElementById('md')) {
    if (k === 'Escape') closeModal();
    return;
  }
  if (S.view === 'setup') return;
  const kk = k.length === 1 ? k.toLowerCase() : k;
  const m = {
    Enter: award,
    Backspace: wrong,
    x: wrong,
    ء: 0,
    ' ': tToggle,
    a: toggleAns,
    c: useCh,
    h: useHint,
    g: change,
    z: undo,
    m: toggleMute,
    f: fs,
    Escape: cancelChange,
    ش: toggleAns,
    ؤ: 0,
  };
  const fn = m[kk];
  if (typeof fn === 'function') {
    e.preventDefault();
    if (e.repeat && kk !== 'z') return;
    fn();
  }
});
function confetti(n) {
  n = n || 60;
  const cs = ['#fbbf24', '#22d3ee', '#fb923c', '#a78bfa', '#34d399', '#f43f5e'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'cf';
    e.style.left = Math.random() * 100 + 'vw';
    e.style.background = cs[i % 6];
    e.style.animationDuration = 2.5 + Math.random() * 3 + 's';
    e.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 7500);
  }
}
function burst(n) {
  const cs = ['#fbbf24', '#22d3ee', '#fb923c', '#a78bfa', '#34d399'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'cf';
    e.style.left = 30 + Math.random() * 40 + 'vw';
    e.style.background = cs[i % 5];
    e.style.animationDuration = 1.2 + Math.random() * 1.4 + 's';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 3000);
  }
}
function splash() {
  const d = document.createElement('div');
  d.className = 'splash';
  d.innerHTML = `<div class="sp"><div class="spt t0n">${bn(0)}</div><div class="vs">VS</div><div class="spt t1n">${bn(1)}</div></div>`;
  document.body.appendChild(d);
  beep(520, 0.15, 'triangle');
  setTimeout(() => beep(780, 0.3, 'triangle'), 180);
  setTimeout(() => d.remove(), 2300);
  if (!window.__skipCount) setTimeout(startCount, 2300);
}
function startCount() {
  if (window.__beat) return;
  window.__beat = 1;
  const d = document.createElement('div');
  d.className = 'beat';
  document.body.appendChild(d);
  const seq = ['3', '2', '1', 'يلا!'];
  let i = 0;
  const st = () => {
    if (i >= seq.length) {
      d.remove();
      window.__beat = 0;
      return;
    }
    d.innerHTML =
      '<b' + (i === 3 ? ' style="font-size:clamp(70px,20vh,180px)"' : '') + '>' + seq[i] + '</b>';
    beep(i === 3 ? 880 : 440 + i * 90, 0.2, 'triangle');
    i++;
    setTimeout(st, i === 4 ? 600 : 800);
  };
  st();
}
// ---------- views
const SVG = {
  snd: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 8a5 5 0 010 8M18.5 5.5a9 9 0 010 13" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
  mut: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
};
const THEMES = [
  ['warm', 'دافي'],
  ['tiles', 'بلاط'],
  ['lantern', 'فانوس'],
  ['matte', 'طبيعي'],
  ['emerald', 'زمرد'],
  ['majlis', 'عنّابي'],
  ['neon', 'نيون'],
];
const THSW = {
  warm: 'linear-gradient(90deg,#e08a6a 33%,#e3a857 33% 66%,#79b7ab 66%)',
  tiles: 'linear-gradient(90deg,#ee7e66 33%,#f0a45a 33% 66%,#6cc3c0 66%)',
  lantern: 'linear-gradient(90deg,#f08a73 33%,#f2c14e 33% 66%,#7fd0c0 66%)',
  matte: 'linear-gradient(90deg,#e0675f 33%,#d4b57a 33% 66%,#6aa6e0 66%)',
  emerald: 'linear-gradient(90deg,#ffd05a 33%,#ffe08a 33% 66%,#ff7f96 66%)',
  majlis: 'linear-gradient(90deg,#2fd9c3 33%,#ffcf6e 33% 66%,#ff8a5c 66%)',
  neon: 'linear-gradient(90deg,#22e6ff 33%,#ffe14d 33% 66%,#ffb21f 66%)',
};
function applyTheme() {
  const k = THEMES.find((x) => x[0] === CFG.theme) ? CFG.theme : THEMES[0][0];
  document.documentElement.setAttribute('data-theme', k);
  const m = document.querySelector('meta[name=theme-color]');
  if (m)
    m.content = {
      warm: '#1f1b18',
      tiles: '#161c2b',
      lantern: '#1c1626',
      matte: '#17191d',
      emerald: '#05120e',
      majlis: '#120810',
      neon: '#0b0220',
    }[k];
  document.querySelectorAll('.thb').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
  const f = document.getElementById('thfab');
  if (f) f.textContent = 'الألوان: ' + THEMES.find((x) => x[0] === k)[1];
}
function setTheme(k) {
  CFG.theme = k;
  saveCfg();
  applyTheme();
}
function cycleTheme() {
  const i = THEMES.findIndex((x) => x[0] === CFG.theme);
  setTheme(THEMES[(i + 1) % THEMES.length][0]);
}
function themeRow() {
  return `<div class="throw"><span>الألوان</span>${DISPLAY ? '' : `<button class="thb" onclick="rulesUI()">طريقة اللعب</button><button class="thb" onclick="openDisplay()">شاشة العرض (للتلفزيون)</button>`}${THEMES.map((x) => `<button class="thb" data-t="${x[0]}" onclick="setTheme('${x[0]}')"><i style="background:${THSW[x[0]]}"></i>${x[1]}</button>`).join('')}</div>`;
}
document.addEventListener('DOMContentLoaded', applyTheme);
applyTheme();

let __qk = '',
  __qs = -1,
  __sc = [null, null];
function postRender() {
  try {
    const a = document.getElementById('app');
    if (!a) return;
    a.classList.toggle('inq', S.view === 'q');
    if (S.view === 'q' && S.cur) {
      const k = [S.cur.team, S.cur.cat, S.cur.d, S.cur.alt ? 1 : 0].join('.');
      const same = k === __qk;
      a.classList.toggle('noanim', same);
      const cl = [...document.querySelectorAll('.clue')];
      cl.forEach((e, i) => {
        e.style.animation =
          i === cl.length - 1 && (!same || S.cur.stage !== __qs) && S.cur.stage > 0
            ? 'flip .7s both'
            : 'none';
      });
      __qk = k;
      __qs = S.cur.stage;
    } else {
      __qk = '';
      __qs = -1;
      a.classList.remove('noanim');
    }
    [0, 1].forEach((t) => {
      const e = document.querySelector('.team.t' + t + ' .sc');
      if (!e) return;
      const to = parseInt(e.textContent, 10);
      const from = __sc[t];
      __sc[t] = to;
      if (from !== null && !isNaN(from) && !isNaN(to) && from !== to && !window.__noRoll) {
        const t0 = performance.now(),
          D = 700;
        const st = () => {
          const p = Math.min(1, (performance.now() - t0) / D);
          e.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(st);
        };
        e.textContent = String(from);
        requestAnimationFrame(st);
      }
    });
  } catch (e) {}
}
function flyPts(p, t) {
  try {
    if (t == null) return;
    const dst = document.querySelector('.team.t' + t + ' .sc');
    if (!dst || !dst.animate) return;
    const r = dst.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = 'fly';
    d.textContent = '+' + p;
    document.body.appendChild(d);
    const x = innerWidth / 2,
      y = innerHeight / 2;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    const dx = r.left + r.width / 2 - x,
      dy = r.top + r.height / 2 - y;
    const an = d.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 1, offset: 0.25 },
        {
          transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.7)`,
          opacity: 0.9,
        },
      ],
      { duration: 1100, easing: 'cubic-bezier(.5,0,.3,1)' },
    );
    an.onfinish = () => d.remove();
    setTimeout(() => d.remove(), 1500);
  } catch (e) {}
}
const buzz = (n) => {
  try {
    navigator.vibrate && navigator.vibrate(n);
  } catch (e) {}
};
let __wl = null;
async function wake() {
  try {
    if ('wakeLock' in navigator && !__wl) {
      __wl = await navigator.wakeLock.request('screen');
      __wl.addEventListener('release', () => {
        __wl = null;
      });
    }
  } catch (e) {
    __wl = null;
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') wake();
});
['pointerdown', 'keydown'].forEach((ev) =>
  document.addEventListener(ev, () => wake(), { passive: true }),
);

let DW = null,
  __mid = 0;
const __seen = new Set();
const CH = 'BroadcastChannel' in window ? new BroadcastChannel('fq-display') : null;
function pub(m) {
  if (DISPLAY) return;
  m.id = Date.now() + '.' + ++__mid + Math.random();
  try {
    if (DW && !DW.closed) DW.postMessage(m, '*');
  } catch (e) {}
  try {
    CH && CH.postMessage(m);
  } catch (e) {}
}
function pubState() {
  try {
    const st = (q) =>
      q
        ? Object.assign({}, q, { a: '', alt: q.alt ? Object.assign({}, q.alt, { a: '' }) : q.alt })
        : q;
    const bank = S.bank.map((t) => t.map((c) => c.map(st)));
    pub({ type: 'state', S: Object.assign({}, S, { bank, hist: [] }), theme: CFG.theme });
  } catch (e) {}
}
function openDisplay() {
  try {
    DW = window.open(location.href.split('#')[0] + '#display', 'fq_display');
    setTimeout(() => {
      pubState();
      pub({ type: 't', left: tmr.left, run: tmr.run });
    }, 1200);
  } catch (e) {}
}
function showRev(a) {
  if (!a) return;
  const d = document.createElement('div');
  d.className = 'revb';
  d.textContent = 'الإجابة: ' + a;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 5500);
}
function onMsg(m) {
  try {
    if (!m || typeof m !== 'object' || !m.type) return;
    if (!DISPLAY) {
      if (m.type === 'ready') {
        pubState();
        pub({ type: 't', left: tmr.left, run: tmr.run });
      }
      return;
    }
    if (m.id) {
      if (__seen.has(m.id)) return;
      __seen.add(m.id);
      if (__seen.size > 400) __seen.clear();
    }
    if (m.type === 'state') {
      S = m.S;
      if (m.theme) {
        CFG.theme = m.theme;
        applyTheme();
      }
      render();
    } else if (m.type === 't') {
      tmr.left = m.left;
      tmr.run = m.run;
      paintTimer();
    } else if (m.type === 'fx') {
      fx(m.ok, m.p, m.msg, m.tm);
      if (m.ok !== undefined && !m.msg) showRev(m.ans);
    }
  } catch (e) {}
}
window.addEventListener('message', (e) => onMsg(e.data));
if (CH) CH.onmessage = (e) => onMsg(e.data);
if (DISPLAY) {
  document.addEventListener('DOMContentLoaded', () => {
    const o = window.parent !== window ? window.parent : window.opener;
    try {
      o && o.postMessage({ type: 'ready' }, '*');
    } catch (e) {}
    try {
      CH && CH.postMessage({ type: 'ready' });
    } catch (e) {}
  });
}
let TBOPEN = false;
function toggleTb(e) {
  if (e) e.stopPropagation();
  TBOPEN = !TBOPEN;
  document.querySelectorAll('.tb').forEach((x) => x.classList.toggle('open', TBOPEN));
}
document.addEventListener('click', (e) => {
  if (TBOPEN && !(e.target.closest && e.target.closest('.tbp'))) {
    TBOPEN = false;
    document.querySelectorAll('.tb').forEach((x) => x.classList.remove('open'));
  }
});
function rulesUI() {
  modal(
    `<h3>طريقة اللعب</h3><div style="text-align:right;line-height:1.9;font-size:clamp(15px,2.2vw,20px)">• كل فريق بيجاوب أسئلة الفريق التاني.<br>• الكاتيجوريز وعدد المستويات حسب الإعداد، والنقط بتزيد 10 لكل مستوى. كل فريق عليه نفس العدد من الأسئلة.<br>• الوقت 60 ثانية للسؤال.<br>• الإجابة الغلط = صفر ومفيش سرقة.<br>• اختيارات (مرتين للفريق): بتظهر الاختيارات والنقط تتقسم على اتنين.<br>• غيّر السؤال (مرة): سؤال بديل في نفس الخانة.<br>• تلميح (مرة): بينزل 5 نقط.<br>• من أنا: 3 معلومات، النقط بتقل مع كل معلومة (كاملة / نص / ربع).<br>• لو التعادل: سؤال فاصل.</div><div class="btns"><button class="ok" onclick="closeModal()">تمام</button></div>`,
  );
}
function toolbar() {
  return `<div class="tb ${TBOPEN ? 'open' : ''}"><div class="tbm"><button onclick="undo()" ${S.hist.length ? '' : 'disabled'}>↶ تراجع</button><button class="tbt" onclick="toggleTb(event)"><span class="idot"></span><span id="ist">القائمة</span></button></div><div class="tbp"><button onclick="adjUI()">± تعديل النقط</button><button onclick="miniOpen()">ألعاب سريعة</button><button onclick="closeModal();openHome()">الرئيسية</button><button onclick="soundUI()">${CFG.mute ? SVG.mut : SVG.snd}${CFG.mute ? 'مكتوم' : 'الصوت'}</button><button onclick="fs()">⛶ ملء الشاشة</button><button onclick="keysUI()">⌨ اختصارات</button><button onclick="rulesUI()">الشرح</button><div class="ver">مسابقة العيلة · الإصدار ${VER}</div><div class="tsz"><button onclick="tsz(-1)">A−</button><span>حجم الخط</span><button onclick="tsz(1)">A+</button></div><button onclick="breakUI()">⏸ استراحة</button><button onclick="cycleTheme()">الألوان</button><button onclick="openDisplay()">شاشة العرض</button><button onclick="toHome()">⌂ التجهيز</button></div></div>${storageOk ? '' : '<div class="err" style="text-align:center">تنبيه: المتصفح مش بيحفظ التقدم (التخزين مقفول). متقفلش الصفحة.</div>'}`;
}
function streak(t) {
  let n = 0;
  for (let i = S.log.length - 1; i >= 0; i--) {
    const e = S.log[i];
    if (e.t !== t) continue;
    if (e.ok) n++;
    else break;
  }
  return n;
}
function race() {
  const a = S.score[0],
    b = S.score[1],
    p = a + b > 0 ? Math.min(94, Math.max(6, Math.round((a / (a + b)) * 100))) : 50;
  return `<div class="race"><i class="r0" style="width:${p}%"></i><i class="r1"></i><span class="vs2" style="right:${p}%">VS</span></div>`;
}
const LFI = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M14 17h6M17 14v6" /></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c.8.800 1 1.500 1 2.500h6c0-1 .2-1.700 1-2.500A6 6 0 0012 3z"/></svg>',
  ],
  LFN = ['اختيارات', 'غيّر السؤال', 'تلميح'];
function LFC(k, n, mx) {
  let p = '';
  for (let i = 0; i < mx; i++) p += '<u class="' + (i < n ? 'f' : '') + '"></u>';
  return `<div class="lfc${n < 1 ? ' used' : ''}"><i>${LFI[k]}</i><b>${LFN[k]}</b><span class="pips">${p}</span>${n < 1 ? '<em>خلصت</em>' : ''}<button type="button" class="lfq" aria-label="شرح ${LFN[k]}" onclick="lfInfo(${k})">!</button></div>`;
}
const LFT = [
  [
    'اختيارات',
    'بتظهر 4 اختيارات للسؤال، بس النقط بتتنصّف (النص). كل فريق معاه مرتين. مش شغالة في "من أنا".',
  ],
  ['غيّر السؤال', 'بيتبدل السؤال الحالي بسؤال بديل. كل فريق معاه مرة واحدة.'],
  [
    'تلميح',
    'بيظهر تلميح للسؤال وبيتخصم 5 نقط من نقطه. كل فريق معاه مرة واحدة. مش شغال في "من أنا".',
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
    '<div class="bh">دوس في أي مكان للرجوع</div></div>';
  m.addEventListener('pointerdown', closeModal);
  document.body.appendChild(m);
}
function lfInfo(k) {
  modal(
    `<h3>${LFT[k][0]}</h3><div style="text-align:right;line-height:1.9;font-size:clamp(16px,2.4vw,22px)">${LFT[k][1]}</div><div class="btns"><button class="ok" onclick="closeModal()">تمام</button></div>`,
  );
}
function topbar() {
  return (
    '<div class="top">' +
    [0, 1]
      .map((t) => {
        const l = S.lf[t];
        const z = (n) => (n < 1 ? ' z' : '');
        return `<div class="team t${t} ${S.turn === t && S.view !== 'over' ? 'on' : ''}"><div class="head"><div class="nm">${bn(t)}${S.turn === t && S.view !== 'over' ? '<span class="yt">دورك</span>' : ''}${streak(t) >= 3 ? `<span class="stk">🔥 على نار! ${streak(t)} ورا بعض</span>` : ''}</div><div class="sc" id="sc${t}" onclick="bigScore()" style="cursor:pointer">${shown[t]}</div></div>${S.view === 'over' ? `<div class="info"><div class="pl">أجاب ${done(t)}/${TOT()}</div></div>` : `<div class="info"><div class="pl">اللاعب الحالي: <b>${E(player(t))}</b> · أجاب ${done(t)}/${TOT()}</div><div class="ll">${LFC(0, l.ch, 2)}${LFC(1, l.chg, 1)}${LFC(2, l.hint, 1)}</div></div>`}<div class="prog"><i style="width:${(done(t) / TOT()) * 100}%"></i></div></div>`;
      })
      .join('') +
    '</div>' +
    race()
  );
}
function setupEditorView() {
  const t = S.tab;
  const live = S.used && S.score && rem(0) + rem(1) > 0 && rem(0) + rem(1) < 2 * TOT();
  let h = `<div class="setup"><h1>مسابقة العيلة: التجهيز <small style="font-size:14px;opacity:.7">(نسخة التحرير)</small></h1><div class="rules">كل فريق بيجاوب أسئلة الفريق التاني · 60 ثانية للسؤال · غلط = صفر ومفيش سرقة · مساعدات: اختيارات (نص النقط)، تغيير سؤال، تلميح (-5)</div>${(S.names[0] || '').trim() && (S.names[0] || '').trim() === (S.names[1] || '').trim() ? '<div class="dupw">اسم الفريقين متشابه، غيّر واحد منهم عشان متتلخبطوش</div>' : ''}${live ? `<div class="btns"><button class="ok resume" onclick="resume()">كمّل المسابقة (${S.score[0]} - ${S.score[1]})</button></div>` : ''}${themeRow()}${chalBox()}${cfgBox()}${bbBox()}${splitBox()}${teamCards()}${pasteBox()}
<div class="card" style="margin-top:14px"><div class="tabs"><button class="${t == 0 ? 'on' : ''}" onclick="S.tab=0;render()">أسئلة هيجاوبها ${bn(0)} (من تجهيز ${bn(1)})</button><button class="${t == 1 ? 'on' : ''}" onclick="S.tab=1;render()">أسئلة هيجاوبها ${bn(1)} (من تجهيز ${bn(0)})</button></div>`;
  ACT().forEach((c) => {
    const cn = CATS[c];
    h += `<h3>${cn}</h3>`;
    Array.from({ length: NR() }, (_, d) => d).forEach((d) => {
      const q = S.bank[t][c][d];
      h += `<div class="qrow"><b>${dnl(d)}<br>${BASE[d]} نقطة</b>`;
      if (c === WHO) {
        h += `<div><label>الشخصية (الإجابة)</label><input value="${E(q.a)}" onchange="setF(${t},${c},${d},'a',this.value)"><label>نوع/وصف قصير (اختياري)</label><input value="${E(q.q)}" onchange="setF(${t},${c},${d},'q',this.value)"></div><div>${[0, 1, 2].map((i) => `<label>معلومة ${i + 1} ${i == 0 ? '(الأصعب، نقط كاملة)' : i == 1 ? '(نص النقط)' : '(الأسهل، ربع)'}</label><input value="${E(q.clues[i] || '')}" onchange="setF(${t},${c},${d},'clue',this.value,${i})">`).join('')}</div></div>`;
      } else
        h += `<div><label>نوع السؤال</label><select onchange="setF(${t},${c},${d},'ty',this.value);render()"><option value="">عادي</option>${TYS.map((k) => `<option value="${k}" ${q.ty === k ? 'selected' : ''}>${TYL[k]}</option>`).join('')}</select>${q.ty === 'ord' || q.ty === 'odd' ? `<label>العناصر (افصل بـ | )</label><input value="${E((q.it || []).join('|'))}" onchange="setF(${t},${c},${d},'it',this.value)">` : ''}<label>السؤال</label><textarea rows="2" onchange="setF(${t},${c},${d},'q',this.value)">${E(q.q)}</textarea></div><div><label>الإجابة</label><input value="${E(q.a)}" onchange="setF(${t},${c},${d},'a',this.value)"><label>اختيارات (افصل بـ | ) اختياري</label><input value="${E(q.ch.join('|'))}" onchange="setF(${t},${c},${d},'ch',this.value)"><label>تلميح (اختياري)</label><input value="${E(q.hint)}" onchange="setF(${t},${c},${d},'hint',this.value)"></div></div>`;
    });
  });
  h += `</div><div class="foot"><button class="lf" onclick="sample()">تحميل أسئلة تجريبية</button><button onclick="exp()">حفظ الأسئلة (ملف)</button><button onclick="document.getElementById('f').click()">فتح ملف أسئلة</button><input type="file" id="f" hidden accept=".json" onchange="imp(this.files[0])"><button onclick="newAll()">مسح الكل</button><button type="button" onclick="exportFinal()">حفظ نسخة نهائية (أسئلة مخفية)</button><button type="button" onclick="miniOpen()">ألعاب سريعة (دويلو)</button><button class="ok" onclick="start()">ابدأ المسابقة</button></div><div id="exr"></div></div>`;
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
          `<div class="card"><b>الفريق ${x + 1}</b> <small style="opacity:.7">(${S.pl[x].length} لاعبين)</small><input maxlength="24" value="${E(S.names[x])}" onchange="S.names[${x}]=this.value;save();render()">` +
          S.pl[x]
            .map(
              (p, i) =>
                `<div class="prow"><input maxlength="24" value="${E(p)}" placeholder="لاعب ${i + 1}" onchange="S.pl[${x}][${i}]=this.value;save()"><button type="button" class="x" aria-label="شيل اللاعب" onclick="rmPl(${x},${i})" ${S.pl[x].length <= 1 ? 'disabled' : ''}>✕</button></div>`,
            )
            .join('') +
          `<button type="button" class="sm addp" onclick="addPl(${x})" ${S.pl[x].length >= 12 ? 'disabled' : ''}>+ لاعب</button></div>`,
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
  (SPLIT.txt || '').split(/[\n,،;؛]+/).forEach((x) => {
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
    SPLIT.msg = 'اكتب اسمين على الأقل (كل اسم في سطر)';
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
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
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
    SPLIT.msg = 'لازم لاعب واحد على الأقل في كل فريق';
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
                `<div class="chp ${SPLIT.lock[n] === k ? 'lk' : ''}"><span>${E(n)}</span>${SPLIT.shuf ? '' : `<button type="button" onclick="spLock(${k},${i})" title="ثبّت اللاعب في الفريق">${SPLIT.lock[n] === k ? 'مثبّت' : 'ثبّت'}</button><button type="button" onclick="spMove(${k},${i})" title="انقل للفريق التاني">نقل ⇄</button>`}</div>`,
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '</div>';
  if (!SPLIT.shuf)
    h += `<div class="btns"><button type="button" class="lf" onclick="doSplit()">قسّم تاني (غير المثبّتين)</button><button type="button" class="ok" onclick="spApply()">اعتمد التقسيم</button></div>`;
  return h;
}
function splitBox() {
  return `<div class="card" id="splc" style="margin-top:14px"><b>تقسيم اللاعبين على فريقين</b><div class="hintx">اكتب أسماء اللاعبين (اسم في كل سطر أو افصل بفاصلة). أي عدد، والفريقين بيتوزعوا متساوي. تقدر تثبّت لاعب أو تنقله بإيدك.</div><textarea rows="3" placeholder="مثال: أحمد، منى، علي..." oninput="SPLIT.txt=this.value">${E(SPLIT.txt)}</textarea><div class="btns"><button type="button" class="ok" onclick="doSplit()">قسّم عشوائي</button></div><div id="spl">${splInner()}</div></div>`;
}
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
  let bank = null,
    errs = [];
  if (t[0] === '{' || t[0] === '[') {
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
  } else {
    const p = parseText(t);
    bank = normBank([p.bank, p.bank])[0];
    errs = p.errs;
  }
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
            return `<i class="${s.s}">${s.s === 'x' ? '✗' : s.s === 'w' ? '⚠' : '✓'}${s.alt ? ' +بديل' : ''}${PST.show && q && q.a ? `<small>${E(q.a)}</small>` : ''}</i>`;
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
          .map((x) => `<div>⚠ ${E(x)}</div>`)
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
  return `<div class="setup"><h1>مسابقة العيلة</h1>${dup ? '<div class="dupw">اسم الفريقين متشابه، غيّر واحد منهم عشان متتلخبطوش</div>' : ''}<div class="rules">كل فريق بيجاوب أسئلة الفريق التاني · 60 ثانية للسؤال · غلط = صفر ومفيش سرقة · مساعدات: اختيارات (نص النقط)، تغيير سؤال، تلميح (-5)</div>${live ? `<div class="btns"><button class="ok resume" onclick="resume()">كمّل المسابقة (${S.score[0]} - ${S.score[1]})</button></div>` : ''}${themeRow()}${chalBox()}${hidCfg()}${splitBox()}${teamCards()}<div class="foot"><button type="button" onclick="miniOpen()">ألعاب سريعة (دويلو)</button><button class="ok" onclick="start()">ابدأ المسابقة</button></div></div>`;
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
  S.cfg = normCfg(DCFG);
  save();
  render();
}
function cfgBox() {
  const A = ACT(),
    lk = prog();
  return `<div class="card" style="margin-top:14px"><b>الكاتيجوريز وعدد الأسئلة</b><div class="hintx">اختار الكاتيجوريز اللي هتلعبوها وعدد الصفوف (الأسئلة في كل كاتيجوري). النقط بتزيد 10 لكل صف: <b>${Array.from({ length: NR() }, (_, d) => BASE[d]).join(' / ')}</b>. كل فريق هيجاوب <b>${TOT()}</b> سؤال (${A.length} كاتيجوري × ${NR()}) والفريقين بنفس العدد بالظبط. الصفوف غير 3 بتتسمى مستوى 1، مستوى 2... وفي الاستيراد اكتب رقم المستوى (## دين | 4).</div>${lk ? '<div class="dupw">في مسابقة شغالة. خلّصها أو ابدأ من جديد الأول عشان تغيّر الإعداد.</div>' : ''}<div class="cats">${CATS.map((n, c) => `<label class="cp ${A.includes(c) ? 'on' : ''}"><input type="checkbox" ${A.includes(c) ? 'checked' : ''} ${lk ? 'disabled' : ''} onchange="togCat(${c},this.checked)"> ${E(n)}</label>`).join('')}</div><div class="btns"><span>عدد الصفوف:</span><button type="button" ${lk ? 'disabled' : ''} onclick="setRows(${NR() - 1})">−</button><b style="min-width:28px;text-align:center">${NR()}</b><button type="button" ${lk ? 'disabled' : ''} onclick="setRows(${NR() + 1})">+</button><button type="button" ${lk ? 'disabled' : ''} onclick="presetCfg()">الأساسي (7 × 3)</button></div></div>`;
}
function hidCfg() {
  return `<div class="card hintx" style="margin-top:14px">${ACT().length} كاتيجوري × ${NR()} صفوف: ${ACT()
    .map((c) => E(CATS[c]))
    .join('، ')}. كل فريق عليه ${TOT()} سؤال.</div>`;
}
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
      } catch (e) {}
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
} catch (e) {}
const seenKey = (c, q) =>
  c + '|' + ((c === WHO ? q.clues && q.clues[0] : q.q) || '').trim().slice(0, 80);
const seenMark = (c, q) => {
  try {
    SEEN[seenKey(c, q)] = 1;
    localStorage.setItem(SEENK, JSON.stringify(SEEN));
  } catch (e) {}
};
function seenClear() {
  SEEN = {};
  try {
    localStorage.removeItem(SEENK);
  } catch (e) {}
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
          .map((x) => normQ(x))
          .filter((q) => {
            if (!valid(q, c)) return false;
            const k = c === WHO ? q.clues[0] : q.q;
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
          } catch (e) {}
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
    `اتوزع ${filled} سؤال أساسي و${alts} بديل للتغيير، من غير تكرار، والفريقين متساويين.` +
    (miss.length ? ` ناقص: ${miss.join(' | ')}` : '');
  render();
}
function bbBox() {
  return `<div class="card" style="margin-top:14px"><b>بنك أسئلة كبير (اختياري)</b><div class="hintx">اختار ملف بنك أسئلة (JSON فيه cats بـ easy / medium / hard). اللعبة بتختار عشوائي لكل خانة من غير تكرار وبتجهز سؤال بديل لزرار "غيّر السؤال". لو الصفوف أكتر من 3 بتتوزع المستويات على الصفوف بالترتيب. تقدر تدوس وزّع تاني لتوزيع جديد.</div><div class="btns"><button type="button" onclick="document.getElementById('bbf').click()">اختار ملف البنك</button><input type="file" id="bbf" hidden accept=".json,application/json" onchange="bbFile(this.files[0])"><button type="button" class="ok" ${BB.snap ? '' : 'disabled'} onclick="bbApply()">وزّع عشوائي</button><button type="button" onclick="seenClear()">صفّر سجل الأسئلة اللي اتسألت</button></div>${BB.msg ? `<div class="${BB.ok ? 'okw' : 'dupw'}">${E(BB.msg)}</div>` : ''}</div>`;
}
