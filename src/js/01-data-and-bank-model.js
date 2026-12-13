// DATA AND BANK MODEL
// Categories, question model, bank normalising
/* Which names here are global on purpose, and why.
   The hidden-copy export in 11-bank-check-and-final-export.js finds its data by searching this file's
   own source text for the exact declaration text of the SAMPLE array, the TYS table and the PRE blob
   (see the indexOf calls there). Renaming any of them, changing how they are declared, or even writing
   that declaration text inside a comment earlier in this file, silently breaks the export. Nobody would
   notice until someone exported a hidden copy at the family game. So SAMPLE, SRCB, TYS and PRE keep
   their exact declaration text and stay global. Names the export does not read are namespaced on FQ
   instead (FQ.mkQ, FQ.normQ, FQ.DCFG, FQ.CF). The rest of this file is still global because the
   generated html reaches it from inline onclick/onchange handlers, which cannot see inside an IIFE. */

const DISPLAY = location.hash === '#display';
if (DISPLAY) document.documentElement.classList.add('display');
const HUE = [150, 195, 32, 120, 350, 48, 18, 205, 12, 92, 215, 58, 172, 38, 5, 165, 285, 240, 300, 185, 100];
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
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 5h13l-3 4 3 4H5"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M12 3l9 6H3z"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><path d="M12 15v5M9.5 17.5h5"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><ellipse cx="12" cy="12" rx="9.6" ry="3.6" transform="rotate(-24 12 12)"/><path d="M18.6 3.6l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v18H6.5A2.5 2.5 0 014 18.5z"/><path d="M8 7.5h7M8 11h7M8 14.5h4"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 016.5 3h11A2.5 2.5 0 0120 5.5v7a2.5 2.5 0 01-2.5 2.5H12l-5 4v-4H6.5A2.5 2.5 0 014 12.5z"/><path d="M9 11l3-6 3 6M10.2 9h3.6"/></svg>',
  '<svg class="csv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-7.5-9.6A4.4 4.4 0 0112 8.2a4.4 4.4 0 017.5 2.7c0 5-7.5 9.6-7.5 9.6z"/><path d="M4.8 12.4h4l1.4-2.6 2 4.6 1.6-3h5.2"/></svg>',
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
    'أعلام',
    'معالم حول العالم',
    'صور وكلمة',
    'فلك',
    'لغة عربية',
    'لغة إنجليزية',
    'طب',
  ],
  WHO = 6,
  NRMAX = 7;
// A category is a name in CATS and nothing else: the colour and the drawing are looked up by position and fall
// back by position, so a name added on its own renders with a borrowed colour and icon instead of printing
// undefined into the board, the card and the picker.
const hueOf = (c) => (HUE[c] != null ? HUE[c] : HUE[((c % HUE.length) + HUE.length) % HUE.length]);
const iconOf = (c) => ICON[c] || ICON[((c % ICON.length) + ICON.length) % ICON.length];
const BASE = [10, 20, 30, 40, 50, 60, 70],
  WP = BASE.map((b) => [b, Math.round(b / 2), Math.round(b * 0.27)]),
  DN3 = ['سهل', 'وسط', 'صعب'];
const ptl = (v) => v + (v === 10 ? ' نقاط' : ' نقطة');
FQ.DCFG = { cats: [0, 1, 2, 3, 4, 5, 6], rows: 3 };
const normCfg = (c) => {
  c = c || {};
  let a = Array.isArray(c.cats)
    ? [
        ...new Set(
          c.cats.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < CATS.length),
        ),
      ].sort((p, q) => p - q)
    : [];
  if (!a.length) a = FQ.DCFG.cats.slice();
  let r = Math.round(+c.rows);
  if (!(r >= 1 && r <= NRMAX)) r = 3;
  return { cats: a, rows: r };
};
FQ.CF = () => (S && S.cfg ? S.cfg : FQ.DCFG);
const ACT = () => FQ.CF().cats,
  NR = () => FQ.CF().rows,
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
FQ.mkQ = (a) => ({
  q: a[0] || '',
  a: a[1] || '',
  ch: (a[2] || '').split('|').filter(Boolean),
  hint: a[3] || '',
  clues: [0, 1, 2].map((i) => (a[4] || [])[i] || ''),
});
FQ.normQ = (o, top = 1) => {
  o = o || {};
  return {
    // 9.54: the bank's own id travels with the question, so the seen store can key on it instead of on text.
    id: String(o.id || ''),
    alt:
      top && o.alt && !Array.isArray(o.alt) && (String(o.alt.q || '').trim() || String(o.alt.a || '').trim())
        ? FQ.normQ(o.alt, 0)
        : null,
    q: String(o.q || ''),
    a: String(o.a || ''),
    ex: String(o.fix || o.why || o.ex || ''),
    ty: tyOf(o.ty),
    it: Array.isArray(o.it) ? o.it.map(String).filter(Boolean) : [],
    ch: tych({ ty: tyOf(o.ty), ch: o.ch, it: o.it }),
    hint: String(o.hint || ''),
    imgs: Array.isArray(o.imgs) ? o.imgs.map(String).filter(Boolean).slice(0, 5) : [],
    ialt: Array.isArray(o.alt) ? o.alt.map(String) : Array.isArray(o.ialt) ? o.ialt.map(String) : [],
    ops: Array.isArray(o.ops) ? o.ops.map(String).slice(0, 4) : [],
    clues: [0, 1, 2].map((i) => String((o.clues || [])[i] || '')),
  };
};
const normBank = (b) =>
  [0, 1].map((t) =>
    CATS.map((_, c) =>
      Array.from({ length: NRMAX }, (_, d) => d).map((d) =>
        FQ.normQ(b && b[t] && b[t][c] && b[t][c][d]),
      ),
    ),
  );
const PRE=null;
const SRCB='';
