// ===== MINI GAMES (standalone duels, no effect on the main score)
const BIDT = [
  'دول عربية',
  'لاعيبة كورة مصريين',
  'حيوانات بتعيش في الغابة',
  'أكلات مصرية',
  'فواكه',
  'خضار',
  'ألوان',
  'مدن في مصر',
  'محافظات مصر',
  'أنبياء',
  'سور في القرآن',
  'أفلام مصرية',
  'مسلسلات مصرية',
  'ممثلين مصريين',
  'مطربين',
  'أنواع مواصلات',
  'أجزاء من الجسم',
  'مهن',
  'حاجات في المطبخ',
  'حاجات في الفصل',
  'دول أوروبية',
  'عواصم في العالم',
  'أنواع رياضة',
  'أندية كورة',
  'حيوانات أليفة',
  'طيور',
  'حيوانات بحرية',
  'حاجات في أوضة النوم',
  'ماركات عربيات',
  'تطبيقات على الموبايل',
  'حلويات',
  'مشروبات',
  'أسماء بنات',
  'أسماء ولاد',
  'حاجات في السوبرماركت',
  'شخصيات كرتون',
  'ألعاب شعبية',
  'حاجات بتتلبس',
  'أنهار وبحار',
  'معالم سياحية في مصر',
  'مدن مصرية',
  'حيوانات بتتربى في البيت',
  'مسلسلات وأفلام كرتون',
  'وسائل مواصلات',
  'حاجات في العيد',
  'أكلات في رمضان',
  'ألعاب أطفال',
];
const MARAT = [
  'حاجات باللون الأحمر',
  'حاجات باللون الأخضر',
  'حاجات صفرا',
  'حاجات زرقا',
  'حاجات بيضا',
  'حاجات سودا',
  'حاجات بتتاكل في الفطار',
  'حاجات في المطبخ',
  'حاجات في الحمام',
  'حاجات في الشنطة',
  'حاجات في الجامع',
  'حاجات في الشارع',
  'حاجات في المدرسة',
  'حاجات في الملعب',
  'حاجات بتطير',
  'حاجات بتعوم',
  'حاجات ليها عجل',
  'حاجات بتتشرب',
  'حاجات حلوة',
  'حاجات حامضة',
  'حاجات سخنة',
  'حاجات ساقعة',
  'حاجات بتتقري',
  'حاجات بتتسمع',
  'حاجات بتتلبس في الشتا',
  'حاجات بتتلبس في الصيف',
  'حاجات في العيد',
  'حاجات في رمضان',
  'حاجات في الفرح',
  'حاجات في المستشفى',
  'حاجات في السوق',
  'حاجات في البحر',
  'حاجات في الصحرا',
  'حاجات بتتزرع',
  'حاجات متصنعة من الخشب',
  'حاجات متصنعة من الحديد',
  'حاجات في شنطة السفر',
  'حاجات في العربية',
  'حاجات في الجنينة',
  'حاجات ليها أزرار',
  'حاجات في الفصل',
  'حاجات في الصيدلية',
  'حاجات في السوبر ماركت',
  'حاجات في غرفة النوم',
  'حاجات برتقالي',
  'حاجات بنفسجي',
  'حاجات بنّي',
  'حاجات بتتاكل في الغدا',
  'حاجات بتتاكل في العشا',
];
const MQS = [
  ['عاصمة مصر؟', 'القاهرة'],
  ['كام يوم في الأسبوع؟', '7'],
  ['أكبر كوكب في المجموعة الشمسية؟', 'المشتري'],
  ['عاصمة السعودية؟', 'الرياض'],
  ['5 × 6 = ؟', '30'],
  ['أطول نهر في أفريقيا؟', 'النيل'],
  ['لون نادي الأهلي؟', 'الأحمر'],
  ['كام ركعة في صلاة العشا؟', '4'],
  ['أول شهر في التقويم الهجري؟', 'محرم'],
  ['كام لاعب في فريق الكورة داخل الملعب؟', '11'],
  ['عاصمة فرنسا؟', 'باريس'],
  ['كام سورة في القرآن؟', '114'],
  ['الحيوان الملقب بملك الغابة؟', 'الأسد'],
  ['100 - 37 = ؟', '63'],
  ['كام شهر في السنة؟', '12'],
  ['عاصمة إيطاليا؟', 'روما'],
  ['أسرع حيوان بري؟', 'الفهد'],
  ['عدد قارات العالم؟', '7'],
  ['عاصمة تركيا؟', 'أنقرة'],
  ['كام ضلع في المربع؟', '4'],
  ['الكوكب الأحمر؟', 'المريخ'],
  ['أعلى جبل في العالم؟', 'إيفرست'],
  ['عاصمة الأردن؟', 'عمّان'],
  ['كام ثانية في الدقيقة؟', '60'],
  ['عاصمة المغرب؟', 'الرباط'],
  ['8 × 7 = ؟', '56'],
  ['كام ساعة في اليوم؟', '24'],
  ['أكبر محيط في العالم؟', 'المحيط الهادي'],
  ['عملة اليابان؟', 'الين'],
  ['أول الخلفاء الراشدين؟', 'أبو بكر الصديق'],
  ['عاصمة الإمارات؟', 'أبوظبي'],
  ['عاصمة اليابان؟', 'طوكيو'],
  ['كام لون في قوس قزح؟', '7'],
  ['10 × 10 = ؟', '100'],
  ['مين النبي اللي بنى الكعبة مع ابنه إسماعيل؟', 'إبراهيم'],
  ['كام ركن في الإسلام؟', '5'],
  ['أكبر حيوان في العالم؟', 'الحوت الأزرق'],
  ['عاصمة العراق؟', 'بغداد'],
  ['العملة المصرية؟', 'الجنيه'],
  ['كام ضلع في المثلث؟', '3'],
  ['12 ÷ 3 = ؟', '4'],
  ['أقرب كوكب للشمس؟', 'عطارد'],
  ['عاصمة قطر؟', 'الدوحة'],
  ['كام حرف في الأبجدية العربية؟', '28'],
  ['أول شهر في السنة الهجرية؟', 'محرم'],
  ['عاصمة إسبانيا؟', 'مدريد'],
  ['مين بيعمل العسل؟', 'النحل'],
];
const TFS = [
  ['القاهرة عاصمة مصر', 1],
  ['نهر النيل بيمر في مصر', 1],
  ['الأهرامات في محافظة الجيزة', 1],
  ['الأسبوع فيه 8 أيام', 0],
  ['الشمس بتشرق من الغرب', 0],
  ['السنة الميلادية فيها 12 شهر', 1],
  ['كأس العالم بيتلعب كل 4 سنين', 1],
  ['أكبر قارة في العالم هي أفريقيا', 0],
  ['الأسد من آكلي الأعشاب', 0],
  ['الزرافة من أطول الحيوانات', 1],
  ['صلاة الفجر ركعتين', 1],
  ['صلاة المغرب 4 ركعات', 0],
  ['رمضان هو الشهر التاسع في التقويم الهجري', 1],
  ['الحج بيكون في مكة المكرمة', 1],
  ['أول الخلفاء الراشدين هو عمر بن الخطاب', 0],
  ['القرآن فيه 114 سورة', 1],
  ['سورة الفاتحة هي أول سورة في المصحف', 1],
  ['المثلث له 4 أضلاع', 0],
  ['7 + 8 = 15', 1],
  ['9 × 9 = 81', 1],
  ['100 ÷ 4 = 20', 0],
  ['الماء بيغلي عند 100 درجة مئوية', 1],
  ['القمر بيدور حوالين الأرض', 1],
  ['الأرض هي أقرب كوكب للشمس', 0],
  ['المريخ بيتسمى الكوكب الأحمر', 1],
  ['قوس قزح فيه 7 ألوان', 1],
  ['النحلة بتعمل العسل', 1],
  ['الفراشة بتطلع من الشرنقة', 1],
  ['أبو الهول موجود في الجيزة', 1],
  ['الإسكندرية على البحر المتوسط', 1],
  ['أسوان في شمال مصر', 0],
  ['قناة السويس بتربط البحر الأحمر بالمتوسط', 1],
  ['العلم المصري فيه نسر', 1],
  ['عاصمة السعودية هي الرياض', 1],
  ['عاصمة الإمارات هي دبي', 0],
  ['عاصمة المغرب هي الرباط', 1],
  ['عاصمة فرنسا هي لندن', 0],
  ['برج إيفل في باريس', 1],
  ['ماتش الكورة بيتلعب 90 دقيقة', 1],
  ['اللاعبين بيلعبوا الكورة بإيديهم (غير الحارس)', 0],
  ['الخيل ليه 4 أرجل', 1],
  ['العنكبوت حشرة', 0],
  ['الدلفين من الثدييات', 1],
  ['البطريق بيطير', 0],
  ['النعامة أكبر طائر', 1],
  ['الفيل أكبر حيوان بري', 1],
  ['القلب بيضخ الدم', 1],
  ['الإنسان البالغ عنده 32 سن', 1],
  ['البرتقال فيه فيتامين سي', 1],
  ['اللبن بييجي من البقرة', 1],
  ['أول من مشى على القمر هو أرمسترونج', 1],
  ['اليوم فيه 24 ساعة', 1],
  ['الدقيقة فيها 100 ثانية', 0],
  ['الكعبة في المدينة المنورة', 0],
  ['الأزهر الشريف في القاهرة', 1],
  ['السمك بيتنفس بالخياشيم', 1],
  ['الجبن بيتعمل من اللبن', 1],
  ['الثلج بيسيح في الحر', 1],
  ['اللون الأخضر والأصفر مع بعض بيطلعوا الأحمر', 0],
  ['السيارة ليها 4 عجلات عادةً', 1],
  ['الأرنب بياكل الجزر', 1],
  ['الحوت سمكة', 0],
  ['الشمس نجم', 1],
  ['الخفاش طائر', 0],
  ['أبو الهول في الجيزة', 1],
  ['الثلج بيسخن لما بنحطه في الفريزر', 0],
  ['القاهرة على نهر النيل', 1],
  ['اللبن بيجي من البقرة', 1],
  ['اليوم فيه 20 ساعة', 0],
  ['الدلفين من الأسماك', 0],
  ['الدجاجة بتبيض', 1],
  ['الذئب من الحيوانات الأليفة', 0],
  ['النعامة بتطير', 0],
  ['القطة بتنبح', 0],
  ['الفراشة بتبدأ حياتها دودة', 1],
  ['السنة الكبيسة فيها 366 يوم', 1],
  ['الجزر لونه أزرق', 0],
  ['الليمون طعمه حلو', 0],
  ['مصر في قارة أفريقيا', 1],
  ['مصر في قارة أوروبا', 0],
  ['الصين في آسيا', 1],
  ['البرازيل في أفريقيا', 0],
  ['كأس العالم كل 4 سنين', 1],
  ['فريق الكورة فيه 11 لاعب', 1],
  ['الأسد من آكلات الأعشاب', 0],
  ['المحيط الهادي أكبر المحيطات', 1],
  ['الكعبة في مكة المكرمة', 1],
  ['الصلوات المفروضة 5 في اليوم', 1],
  ['الجمل بيعيش في الصحراء', 1],
];
const CHL = [
  'ا',
  'ب',
  'ت',
  'ج',
  'ح',
  'د',
  'ر',
  'س',
  'ش',
  'ع',
  'ف',
  'ك',
  'ل',
  'م',
  'ن',
  'ه',
  'و',
  'ي',
];
let M = null,
  MTM = null;
const mR = (a) => a[Math.floor(Math.random() * a.length)];
// Remember which quick-game prompts this device already showed, so families do not see repeats night after night.
// Saved under its own key (fqemseen). A pool resets by itself when every item has been shown.
const MSEENK = 'fqemseen';
let MSEEN = {};
try {
  MSEEN = JSON.parse(localStorage.getItem(MSEENK) || '{}') || {};
} catch (e) {
  MSEEN = {};
}
const mSeenSave = () => {
  try {
    localStorage.setItem(MSEENK, JSON.stringify(MSEEN));
  } catch (e) { diag('13-mini-games.js:277', e); }
};
// Pick n indexes of pool `name` (length len) that were not shown yet; marks them shown.
function mFresh(name, len, n) {
  const key = name + ':' + len;
  let used = Array.isArray(MSEEN[key]) ? MSEEN[key].filter((i) => i < len) : [];
  let free = [];
  for (let i = 0; i < len; i++) if (!used.includes(i)) free.push(i);
  if (free.length < n) {
    used = []; // everything was shown: start the pool again
    free = Array.from({ length: len }, (_, i) => i);
  }
  const out = free.sort(() => Math.random() - 0.5).slice(0, n);
  MSEEN[key] = used.concat(out);
  mSeenSave();
  return out;
}
// Order of a long pool: not-yet-shown first, then the rest. Words are marked as shown one by one with mMark.
function mOrder(name, len) {
  const used = Array.isArray(MSEEN[name + ':' + len]) ? MSEEN[name + ':' + len] : [];
  const all = Array.from({ length: len }, (_, i) => i).sort(() => Math.random() - 0.5);
  return all.filter((i) => !used.includes(i)).concat(all.filter((i) => used.includes(i)));
}
function mMark(name, len, i) {
  const key = name + ':' + len;
  let used = Array.isArray(MSEEN[key]) ? MSEEN[key] : [];
  if (!used.includes(i)) used.push(i);
  if (used.length >= len) used = [];
  MSEEN[key] = used;
  mSeenSave();
}
const mPick = (name, arr) => arr[mFresh(name, arr.length, 1)[0]];
// "name: 3 · name: 1" with each name isolated, so a number inside a name never runs into the score
const mScore = (a, b) => '\u2068' + nm(0) + '\u2069: ' + a + '  ·  \u2068' + nm(1) + '\u2069: ' + b;
const mnm = (p) => (M.names[p] || '').trim() || 'لاعب ' + (p + 1);
function mStop() {
  if (MTM) {
    clearInterval(MTM);
    MTM = null;
  }
  if (M && M.to) {
    clearTimeout(M.to);
    M.to = null;
  }
}
function mTimer(sec, onEnd) {
  mStop();
  const end = Date.now() + sec * 1000;
  const paint = () => {
    const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const e = document.getElementById('mtm');
    if (e) {
      e.textContent = l;
      e.classList.toggle('urg', l <= 3);
    }
    return l;
  };
  paint();
  MTM = setInterval(() => {
    const l = paint();
    if (l <= 0) {
      clearInterval(MTM);
      MTM = null;
      onEnd && onEnd();
    }
  }, 200);
}
function miniOpen() {
  if (document.getElementById('mini')) return;
  const pl = [0, 1].map((t) => (S.pl && S.pl[t]) || []);
  M = { g: 'menu', sc: [0, 0], names: [pl[0][0] || '', pl[1][0] || ''], pl, flip: false, t: null };
  const d = document.createElement('div');
  d.id = 'mini';
  d.className = 'mn';
  document.body.appendChild(d);
  mRender();
}
function miniClose() {
  mStop();
  const d = document.getElementById('mini');
  if (d) d.remove();
  M = null;
}
function mGo(g) {
  mStop();
  M.g = g;
  M.t = null;
  if (g === 'bid') mBidNew();
  else if (g === 'mara' || g === 'chain') mTurnNew(g);
  else if (g === 'buzz') mBuzzNew();
  else if (g === 'tf') mTfNew();
  else if (g === 'who') {
    mWhoNew();
    M.t.tm = 1;
  } else if (g === 'bus') {
    mBusNew();
    M.t.tm = 1;
  }
  mRender();
}
function MA(e, fn, a, b) {
  if (e && e.preventDefault) e.preventDefault();
  if (!M) return;
  try {
    MF[fn](a, b);
  } catch (x) {}
}
function mWin(w, msg) {
  mStop();
  M.t.phase = 'end';
  M.t.w = w;
  M.t.msg = msg || '';
  M.t.rw = null;
  if (w === 0 || w === 1) {
    M.sc[w]++;
    jingle(1);
    burst(40);
  } else beep(300, 0.2, 'triangle', 0.5);
  mRender();
}
function mHead() {
  const T = {
    menu: 'ألعاب سريعة',
    bid: 'المزايدة',
    mara: 'الذكر بالدور',
    buzz: 'سؤال السرعة',
    tf: 'صح أو غلط بالسرعة',
    chain: 'أطول سلسلة',
    who: 'مين أنا؟',
    bus: 'أتوبيس كومبليت',
  }[M.g];
  return `<div class="mt"><button type="button" class="mx" aria-label="إغلاق" onpointerdown="MA(event,'close')">✕</button>${M.g !== 'menu' ? '<button type="button" class="mx" onpointerdown="MA(event,\'menu\')">القائمة</button>' : ''}<b class="mtt">${T}</b><span class="mscore"><i class="c0">${E(mnm(0))} ${M.sc[0]}</i><i class="c1">${E(mnm(1))} ${M.sc[1]}</i></span><button type="button" class="mx ${M.flip ? 'on' : ''}" onpointerdown="MA(event,'flip')" title="قلب نص الشاشة التاني (للاعبين قدام بعض)">⟲ قدام بعض</button></div>`;
}
function mSide(p, inner, act) {
  return `<div class="ms s${p} ${p === 1 && M.flip ? 'flip' : ''} ${act ? 'act' : ''}"><div class="mn2">${E(mnm(p))}</div>${inner}</div>`;
}
function mRwOn() {
  return (
    CFG.mrw !== false &&
    typeof S !== 'undefined' &&
    S.view &&
    S.view !== 'setup' &&
    S.view !== 'over'
  );
}
function mRwBox(w) {
  if (!(w === 0 || w === 1) || !mRwOn()) return '';
  const t = M.t;
  if (t.rw === 'y') return `<div class="mrw done">اتضاف +10 لـ ${bn(w)} في المسابقة</div>`;
  if (t.rw === 'n') return '';
  return `<div class="mrw"><div>${bn(w)} يستاهل +10 في نقط المسابقة؟</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'rwy',${w})">طبّق +10</button><button type="button" class="mbtn" onpointerdown="MA(event,'rwn')">لأ، شكراً</button></div></div>`;
}
function mEnd() {
  const t = M.t;
  const w = t.w;
  return `<div class="mp">${w === 0 || w === 1 ? 'الفائز' : 'النتيجة'}</div><div class="bign win c${w}">${w === 0 || w === 1 ? (M.t.tm ? bn(w) : E(mnm(w))) : 'تعادل'}</div><div class="ml">${E(t.msg)}</div>${mRwBox(w)}<div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'go','${M.g}')">جولة تانية</button><button type="button" class="mbtn" onpointerdown="MA(event,'menu')">القائمة</button></div>`;
}
function mGrids(L) {
  const card = (x) =>
    `<button type="button" class="mcard" onpointerdown="MA(event,'go','${x[0]}')"><b>${x[1]}</b><small>${x[2]}</small></button>`;
  const du = L.filter((x) => !['who', 'bus'].includes(x[0])),
    tm = L.filter((x) => ['who', 'bus'].includes(x[0]));
  return `<div class="mgt">ألعاب بين لاعبين (دويلو)</div><div class="mgrid">${du.map(card).join('')}</div><div class="mgt">ألعاب الفرق</div><div class="mgrid">${tm.map(card).join('')}</div>`;
}
function mRender() {
  const d = document.getElementById('mini');
  if (!d || !M) return;
  let h = mHead();
  if (M.g === 'menu') {
    const opt = (t, sel) =>
      (M.pl[t].length ? M.pl[t] : ['لاعب ' + (t + 1)])
        .map((n) => `<option ${n === sel ? 'selected' : ''}>${E(n)}</option>`)
        .join('');
    h += `<div class="mmenu"><div class="mnote">ألعاب سريعة بين الفريقين على نفس التابلت. مفيش تأثير على نقط المسابقة، ولو حبيتم الفايز ياخد +10 (من الإعداد اللي تحت).</div>${S.view && S.view !== 'setup' ? `<label class="chk mrwt"><input type="checkbox" ${CFG.mrw !== false ? 'checked' : ''} onchange="CFG.mrw=this.checked;saveCfg();mRender()"><span>بعد كل لعبة اسأل لو الفايز ياخد +10 في نقط المسابقة</span></label>` : ''}<div class="mpick"><label>اللاعب الأول <select onchange="M.names[0]=this.value;mRender()">${opt(0, M.names[0])}</select></label><label>اللاعب التاني <select onchange="M.names[1]=this.value;mRender()">${opt(1, M.names[1])}</select></label></div>${mGrids(
      [
        ['bid', 'المزايدة', 'اذكر كام ... ؟ زايدوا على بعض ومين يقدر ينفذ'],
        ['mara', 'الذكر بالدور', 'حاجة حاجة بالدور، اللي يكرر أو يتأخر يخسر'],
        ['buzz', 'سؤال السرعة', 'أول واحد يدوس يجاوب الأول'],
        ['tf', 'صح أو غلط بالسرعة', '10 جمل، أول إجابة صح تكسب، الغلط يخصم'],
        ['chain', 'أطول سلسلة', 'كلمة تبدأ بآخر حرف من الكلمة اللي قبلها'],
        ['who', 'مين أنا؟', 'فريق يشرح الكلمة من غير ما ينطقها، 60 ثانية'],
        ['bus', 'أتوبيس كومبليت', 'حرف عشوائي و7 خانات، أول فريق يخلّص يوقّف'],
      ],
    )}</div>`;
  } else if (M.g === 'bid') h += mBidView();
  else if (M.g === 'mara' || M.g === 'chain') h += mTurnView();
  else if (M.g === 'buzz') h += mBuzzView();
  else if (M.g === 'tf') h += mTfView();
  else if (M.g === 'who') h += mWhoView();
  else if (M.g === 'bus') h += mBusView();
  d.innerHTML = h;
}
const MF = {
  rwy: (w) => {
    if (!M.t || M.t.rw || !mRwOn()) return;
    M.t.rw = 'y';
    FQ.modes.bonus(w, 10, 'mini');
    save();
    render();
    jingle(1);
    mRender();
  },
  rwn: () => {
    if (M.t) M.t.rw = 'n';
    mRender();
  },
  close: () => miniClose(),
  menu: () => {
    mStop();
    M.g = 'menu';
    mRender();
  },
  go: (g) => mGo(g),
  flip: () => {
    M.flip = !M.flip;
    mRender();
  },
};
// ---- 1 bid
function mBidNew() {
  M.t = { topic: mPick('bid', BIDT), bid: 0, turn: Math.random() < 0.5 ? 0 : 1, phase: 'bid', bidder: null };
}
function mBidView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'bid')
    c = `<div class="mp">اذكر كام <b>${E(t.topic)}</b> في 60 ثانية؟</div><div class="bign">${t.bid}</div><div class="ml">دور ${E(mnm(t.turn))} يزود أو يوقف</div><div class="mbs"><button type="button" class="mbtn sm" onpointerdown="MA(event,'bidnew')">غيّر الموضوع</button></div>`;
  else
    c = `<div class="mp">${E(mnm(t.bidder))} يذكر <b>${t.bid}</b> ${E(t.topic)}</div><div class="bign" id="mtm">60</div><div class="ml">الحكم يسمع ويعدّ</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bidres',1)">نجح</button><button type="button" class="mbtn no" onpointerdown="MA(event,'bidres',0)">فشل</button></div>`;
  const side = (p) => {
    if (t.phase !== 'bid') return mSide(p, '', false);
    const a = t.turn === p;
    return mSide(
      p,
      `<div class="mbs v"><button type="button" class="mbtn" aria-label="زوّد 1" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},1)">+1</button><button type="button" class="mbtn" aria-label="زوّد 2" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},2)">+2</button><button type="button" class="mbtn" aria-label="زوّد 5" ${a ? '' : 'disabled'} onpointerdown="MA(event,'bidup',${p},5)">+5</button><button type="button" class="mbtn no" ${a && t.bid > 0 ? '' : 'disabled'} onpointerdown="MA(event,'bidpass',${p})">أوقف</button></div>`,
      a,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.bidnew = () => {
  if (M.t.phase !== 'bid') return;
  M.t.topic = mPick('bid', BIDT);
  M.t.bid = 0;
  mRender();
};
MF.bidup = (p, n) => {
  const t = M.t;
  if (t.phase !== 'bid' || t.turn !== p) return;
  t.bid += n;
  t.turn = 1 - p;
  beep(520 + Math.min(t.bid, 30) * 12, 0.07, 'triangle', 0.5);
  mRender();
};
MF.bidpass = (p) => {
  const t = M.t;
  if (t.phase !== 'bid' || t.turn !== p || t.bid < 1) return;
  t.bidder = 1 - p;
  t.phase = 'name';
  beep(330, 0.15, 'triangle', 0.5);
  mRender();
  mTimer(60, () => {
    beep(220, 0.4, 'triangle', 0.6);
  });
};
MF.bidres = (ok) => {
  const t = M.t;
  if (t.phase !== 'name') return;
  const b = t.bidder;
  mWin(
    ok ? b : 1 - b,
    ok ? `${mnm(b)} ذكر ${t.bid} وكسب` : `${mnm(b)} معرفش يذكر ${t.bid}، النقطة لـ ${mnm(1 - b)}`,
  );
};
// ---- 2 and 5 turn games
function mTurnNew(k) {
  M.t = {
    kind: k,
    topic: k === 'mara' ? mPick('mara', MARAT) : '',
    letter: k === 'chain' ? mR(CHL) : '',
    turn: Math.random() < 0.5 ? 0 : 1,
    count: 0,
    phase: 'ready',
  };
}
function mTurnView() {
  const t = M.t,
    ch = t.kind === 'chain';
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">${ch ? 'كلمة تبدأ بآخر حرف من الكلمة اللي قبلها' : '<b>' + E(t.topic) + '</b>'}</div>${ch ? `<div class="bign">${E(t.letter)}</div><div class="ml">الحرف الأول</div>` : ''}<div class="ml">${E(mnm(t.turn))} يبدأ. كل دور 10 ثواني.</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'tstart')">ابدأ</button><button type="button" class="mbtn sm" onpointerdown="MA(event,'tnew')">${ch ? 'حرف تاني' : 'موضوع تاني'}</button></div>`;
  else
    c = `<div class="mp">${ch ? '' : '<b>' + E(t.topic) + '</b>'}</div>${ch ? `<div class="ml">الحرف المطلوب</div><div class="bign">${E(t.letter)}</div>` : ''}<div class="bign sm2" id="mtm">10</div><div class="ml">${E(mnm(t.turn))} دوره · اتقال ${t.count}</div>${ch ? '<input id="mw" class="mw" placeholder="اكتب الكلمة (اختياري) عشان الحرف يتحدد" onchange="MF.tword(this.value)">' : ''}<div class="mbs"><button type="button" class="mbtn no" onpointerdown="MA(event,'tbad')">كرّر / غلط</button></div>`;
  const side = (p) => {
    if (t.phase !== 'play') return mSide(p, '', false);
    const a = t.turn === p;
    return mSide(
      p,
      `<div class="mbs v"><button type="button" class="mbtn big ${a ? 'ok' : ''}" ${a ? '' : 'disabled'} onpointerdown="MA(event,'tsay',${p})">قلت ✓</button></div>`,
      a,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
const mLast = (w) => {
  w = String(w).replace(/[\u064B-\u0652\u0640\s]/g, '');
  let l = w.slice(-1);
  if (l === 'ة') return 'ت أو ه';
  if (l === 'ى') return 'ي';
  if ('ءئؤ'.includes(l)) return 'ء';
  return l;
};
MF.tword = (v) => {
  if (!M.t || M.t.kind !== 'chain' || !String(v).trim()) return;
  M.t.letter = mLast(v);
  const el = document.querySelector('.bign');
  if (el) el.textContent = M.t.letter;
};
MF.tnew = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  if (t.kind === 'chain') t.letter = mR(CHL);
  else t.topic = mPick('mara', MARAT);
  mRender();
};
function mTurnTimer() {
  mTimer(10, () => {
    const t = M.t;
    if (t && t.phase === 'play') mWin(1 - t.turn, `${mnm(t.turn)} خلّص وقته`);
  });
}
MF.tstart = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  t.phase = 'play';
  beep(660, 0.1, 'triangle', 0.5);
  mRender();
  mTurnTimer();
};
MF.tsay = (p) => {
  const t = M.t;
  if (t.phase !== 'play' || t.turn !== p) return;
  t.count++;
  t.turn = 1 - p;
  beep(500 + (t.count % 12) * 30, 0.07, 'triangle', 0.5);
  mRender();
  mTurnTimer();
};
MF.tbad = () => {
  const t = M.t;
  if (t.phase !== 'play') return;
  mWin(1 - t.turn, `${mnm(t.turn)} كرّر أو غلط بعد ${t.count} إجابة`);
};
// ---- 3 buzzer
function mBuzzNew() {
  M.t = {
    r: [0, 0],
    used: [],
    phase: 'ready',
    q: null,
    locked: [false, false],
    buzzer: null,
    rev: false,
    second: false,
  };
}
function mBuzzQ() {
  const t = M.t;
  t.q = MQS[mFresh('buzz', MQS.length, 1)[0]];
}
function mBuzzView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">الأول لـ 3 نقاط</div><div class="ml">لما يظهر السؤال، دوس على زرارك بسرعة. لو دست قبل ما يظهر بتتحبس الجولة دي.</div><div class="bign">${t.r[0]} : ${t.r[1]}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bnext')">سؤال</button></div>`;
  else if (t.phase === 'count')
    c = `<div class="mp">استعدوا</div><div class="bign" id="bc">${t.cd || 3}</div>`;
  else if (t.phase === 'armed')
    c = `<div class="mp q">${E(t.q[0])}</div><div class="ml">دوس بسرعة!</div>`;
  else
    c = `<div class="mp q">${E(t.q[0])}</div><div class="ml">${E(mnm(t.buzzer))} بيجاوب${t.second ? ' (فرصة تانية)' : ''}</div><div class="bign sm2" id="mtm">10</div>${t.rev ? `<div class="ans">${E(t.q[1])}</div>` : `<button type="button" class="mbtn sm" onpointerdown="MA(event,'brev')">اظهر الإجابة</button>`}<div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'bres',1)">صح</button><button type="button" class="mbtn no" onpointerdown="MA(event,'bres',0)">غلط</button></div>`;
  const side = (p) => {
    const lk = t.locked[p];
    const can = (t.phase === 'count' || t.phase === 'armed') && !lk;
    return mSide(
      p,
      `<div class="ml sc">${t.r[p]}</div><div class="mbs v"><button type="button" class="mbtn big ${t.phase === 'armed' && !lk ? 'ok' : ''}" ${t.phase === 'count' || t.phase === 'armed' ? '' : 'disabled'} onpointerdown="MA(event,'bbuzz',${p})">${lk ? 'اتحبست' : 'دوس!'}</button></div>`,
      can,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.bnext = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  mBuzzQ();
  t.locked = [false, false];
  t.buzzer = null;
  t.rev = false;
  t.second = false;
  t.phase = 'count';
  t.cd = 3;
  mRender();
  const step = () => {
    if (!M || M.t !== t || t.phase !== 'count') return;
    if (t.cd > 1) {
      t.cd--;
      beep(440, 0.08, 'sine', 0.5);
      const e = document.getElementById('bc');
      if (e) e.textContent = t.cd;
      M.to = setTimeout(step, 700);
    } else {
      M.to = setTimeout(
        () => {
          if (!M || M.t !== t || t.phase !== 'count') return;
          t.phase = 'armed';
          beep(880, 0.15, 'triangle', 0.7);
          mRender();
        },
        300 + Math.random() * 900,
      );
    }
  };
  beep(440, 0.08, 'sine', 0.5);
  M.to = setTimeout(step, 700);
};
MF.bbuzz = (p) => {
  const t = M.t;
  if (t.locked[p]) return;
  if (t.phase === 'count') {
    t.locked[p] = true;
    beep(180, 0.2, 'triangle', 0.5);
    if (t.locked[0] && t.locked[1]) {
      mStop();
      t.phase = 'ready';
      mRender();
      toast('الاتنين اتسرعوا، سؤال جديد');
    } else mRender();
    return;
  }
  if (t.phase !== 'armed') return;
  t.buzzer = p;
  t.phase = 'answer';
  beep(700, 0.12, 'triangle', 0.7);
  mRender();
  mTimer(10, () => {});
};
MF.brev = () => {
  M.t.rev = true;
  mRender();
  mTimer(1, () => {});
};
MF.bres = (ok) => {
  const t = M.t;
  if (t.phase !== 'answer') return;
  mStop();
  const p = t.buzzer;
  if (ok) {
    t.r[p]++;
    jingle(1);
    if (t.r[p] >= 3) {
      mWin(p, `النتيجة ${t.r[0]} : ${t.r[1]}`);
      return;
    }
    t.phase = 'ready';
    mRender();
  } else if (!t.second) {
    t.second = true;
    t.buzzer = 1 - p;
    t.rev = false;
    beep(200, 0.2, 'triangle', 0.5);
    mRender();
    mTimer(10, () => {});
  } else {
    t.phase = 'ready';
    beep(200, 0.2, 'triangle', 0.5);
    mRender();
  }
};
// ---- 4 true/false speed
function mTfNew() {
  const idx = mFresh('tf', TFS.length, 10);
  M.t = { idx, i: 0, s: [0, 0], phase: 'ready', locked: [false, false], res: '' };
}
function mTfView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') c = mEnd();
  else if (t.phase === 'ready')
    c = `<div class="mp">10 جمل. أول إجابة صح = +1. إجابة غلط = -1 وبتتحبس الجولة.</div><div class="bign">${t.s[0]} : ${t.s[1]}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'fstart')">ابدأ</button></div>`;
  else
    c = `<div class="ml">جملة ${t.i + 1} من 10</div><div class="mp q">${E(TFS[t.idx[t.i]][0])}</div>${t.phase === 'show' ? `<div class="ans">${E(t.res)}</div>` : ''}`;
  const side = (p) => {
    const on = t.phase === 'play' && !t.locked[p];
    return mSide(
      p,
      `<div class="ml sc">${t.s[p]}</div><div class="mbs v"><button type="button" class="mbtn big ok" ${on ? '' : 'disabled'} onpointerdown="MA(event,'fans',${p},1)">صح ✓</button><button type="button" class="mbtn big no" ${on ? '' : 'disabled'} onpointerdown="MA(event,'fans',${p},0)">غلط ✗</button></div>`,
      on,
    );
  };
  return `<div class="mb">${side(0)}<div class="mc">${c}</div>${side(1)}</div>`;
}
MF.fstart = () => {
  const t = M.t;
  if (t.phase !== 'ready') return;
  t.phase = 'play';
  t.locked = [false, false];
  mRender();
};
function mTfNext() {
  const t = M.t;
  if (!M || M.t !== t) return;
  t.i++;
  if (t.i >= 10) {
    const w = t.s[0] === t.s[1] ? -1 : t.s[0] > t.s[1] ? 0 : 1;
    mWin(w, `النتيجة ${t.s[0]} : ${t.s[1]}`);
    return;
  }
  t.phase = 'play';
  t.locked = [false, false];
  t.res = '';
  mRender();
}
MF.fans = (p, a) => {
  const t = M.t;
  if (t.phase !== 'play' || t.locked[p]) return;
  const ok = TFS[t.idx[t.i]][1] === a;
  if (ok) {
    t.s[p]++;
    t.phase = 'show';
    t.res = `${mnm(p)} جاوب صح · الإجابة: ${a ? 'صح' : 'غلط'}`;
    jingle(1);
    mRender();
    M.to = setTimeout(mTfNext, 1500);
  } else {
    t.s[p]--;
    t.locked[p] = true;
    beep(180, 0.25, 'triangle', 0.6);
    if (t.locked[0] && t.locked[1]) {
      t.phase = 'show';
      t.res = `الاتنين غلط · الإجابة: ${TFS[t.idx[t.i]][1] ? 'صح' : 'غلط'}`;
      mRender();
      M.to = setTimeout(mTfNext, 1500);
    } else mRender();
  }
};

// ===== QUIET TEAM GAMES: who (heads up) + bus (letters game). Team based, honor system.
const WHOW = [
  'سبونج بوب',
  'توم وجيري',
  'ميكي ماوس',
  'سوبرمان',
  'باتمان',
  'سنو وايت',
  'علاء الدين',
  'بينوكيو',
  'شريك',
  'فريزة',
  'بوبا',
  'زورو',
  'دورا',
  'سندريلا',
  'ماشا',
  'الأسد',
  'الفيل',
  'الزرافة',
  'القرد',
  'الحصان',
  'الجمل',
  'الدلفين',
  'البطريق',
  'الببغاء',
  'التمساح',
  'الحمار',
  'الدجاجة',
  'النحلة',
  'الفراشة',
  'الحلزونة',
  'الدكتور',
  'المهندس',
  'المدرس',
  'الطيار',
  'الشرطي',
  'الطباخ',
  'الحلاق',
  'النجار',
  'السواق',
  'الفلاح',
  'الصحفي',
  'رجل الإطفاء',
  'ماما',
  'بابا',
  'جدو',
  'تيتا',
  'العمة',
  'الخال',
  'العريس',
  'الواد الشقي',
  'أخويا الصغير',
  'محمد صلاح',
  'أبو تريكة',
  'عادل إمام',
  'أم كلثوم',
  'عبد الحليم',
  'كابتن ماجد',
  'الأهرامات',
  'برج القاهرة',
  'مترو الأنفاق',
  'التوك توك',
  'الكشري',
  'الفول',
  'الطعمية',
  'الفسيخ',
  'الكنافة',
  'البطيخ',
  'الشاي بالنعناع',
  'الجبنة الرومي',
  'مصباح علاء الدين',
  'الفانوس',
  'المسحراتي',
  'الحصان الطروادي',
  'أسد',
  'فيل',
  'زرافة',
  'قرد',
  'بطريق',
  'تمساح',
  'حصان',
  'جمل',
  'أرنب',
  'دولفين',
  'طيارة',
  'سيارة',
  'قطر',
  'موبايل',
  'تلفزيون',
  'ثلاجة',
  'كرسي',
  'مفتاح',
  'ساعة',
  'نضارة',
  'شنطة',
  'كوباية',
  'ملعقة',
  'مروحة',
  'دكتور',
  'مدرس',
  'شرطي',
  'طباخ',
  'نجار',
  'طيار',
  'لاعب كورة',
  'مغني',
  'كشري',
  'فول',
  'طعمية',
  'بيتزا',
  'شاورما',
  'آيس كريم',
  'مهلبية',
  'كنافة',
  'بطيخ',
  'موز',
  'المطار',
  'المدرسة',
  'الشاطئ',
  'السينما',
  'عروسة',
  'دبدوب',
  'كورة',
];
const BUSC = ['ولد', 'بنت', 'بلد', 'حيوان', 'نبات', 'جماد', 'أكلة'];
const BUSL = [
  'ا',
  'ب',
  'ت',
  'ج',
  'ح',
  'خ',
  'د',
  'ر',
  'س',
  'ش',
  'ص',
  'ط',
  'ع',
  'ف',
  'ق',
  'ك',
  'ل',
  'م',
  'ن',
  'ه',
  'و',
  'ي',
];
function mWhoNew() {
  const first = Math.random() < 0.5 ? 0 : 1;
  M.t = {
    phase: 'ready',
    team: first,
    order: [first, 1 - first],
    ri: 0,
    got: [0, 0],
    words: mOrder('who', WHOW.length).map((i) => WHOW[i]),
    wi: 0,
    cur: '',
    sk: 0,
    secs: 60,
    rg: [],
  };
}
function mWhoView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') return mSolo(mEnd());
  const tm = t.order[t.ri];
  if (t.phase === 'ready')
    c = `<div class="mp">دور فريق ${bn(tm)}</div><div class="ml">واحد منكم يمسك التابلت ويبصّ للشاشة بس، والباقي يشرحوا بالكلام أو بالتمثيل من غير ما ينطقوا الكلمة. ${t.secs} ثانية.</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whostart')">ابدأ</button></div><div class="ml">النتيجة: ${bn(t.order[0])} ${t.got[t.order[0]]}${t.ri ? ` · ${bn(t.order[1])} ${t.got[t.order[1]]}` : ''}</div>`;
  else if (t.phase === 'play')
    c = `<div class="ml">فريق ${bn(tm)} · جاب ${t.got[tm]}</div><div class="bign sm2" id="mtm">${t.secs}</div><div class="mp who2">${E(t.cur)}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whook')">جابها ✓</button><button type="button" class="mbtn" onpointerdown="MA(event,'whoskip')">عدّي</button></div>`;
  else
    c = `<div class="mp">خلص وقت فريق ${bn(tm)}</div><div class="bign">${t.got[tm]}</div><div class="ml">كلمة صح</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'whonext')">${t.ri === 0 ? 'دور الفريق التاني' : 'النتيجة'}</button></div>`;
  return mSolo(c);
}
function mWhoWord() {
  const t = M.t;
  t.cur = t.words[t.wi++ % t.words.length];
  mMark('who', WHOW.length, WHOW.indexOf(t.cur));
}
const MF2 = {
  whostart: () => {
    const t = M.t;
    t.phase = 'play';
    mWhoWord();
    mRender();
    mTimer(t.secs, () => {
      t.phase = 'sum';
      beep(300, 0.4, 'sawtooth', 0.6);
      mRender();
    });
  },
  whook: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    t.got[t.order[t.ri]]++;
    beep(880, 0.12, 'triangle');
    mWhoWord();
    mRender();
  },
  whoskip: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    mWhoWord();
    mRender();
  },
  whonext: () => {
    const t = M.t;
    if (t.ri === 0) {
      t.ri = 1;
      t.phase = 'ready';
      mRender();
    } else {
      const a = t.got[0],
        b = t.got[1];
      mWin(a > b ? 0 : b > a ? 1 : -1, mScore(a, b));
    }
  },
  busstart: () => {
    const t = M.t;
    t.phase = 'play';
    t.letter = mR(BUSL);
    if (t.timed)
      mTimer(t.secs, () => {
        if (M.t === t && t.phase === 'play') MF2.busstop();
      });
    mRender();
  },
  busstop: () => {
    const t = M.t;
    if (t.phase !== 'play') return;
    mStop();
    t.phase = 'score';
    t.sc = BUSC.map(() => [0, 0]);
    beep(300, 0.3, 'triangle', 0.6);
    mRender();
  },
  bustimed: (v) => {
    M.t.timed = !!v;
    mRender();
  },
  bussc: (i, tm) => {
    const t = M.t;
    const v = t.sc[i][tm];
    t.sc[i][tm] = v === 0 ? 10 : v === 10 ? 5 : 0;
    mRender();
  },
  busdone: () => {
    const t = M.t;
    const a = t.sc.reduce((x, r) => x + r[0], 0),
      b = t.sc.reduce((x, r) => x + r[1], 0);
    mWin(a > b ? 0 : b > a ? 1 : -1, mScore(a, b));
  },
};
Object.assign(MF, MF2);
function mBusNew() {
  M.t = { phase: 'ready', timed: false, secs: 120, letter: '', sc: null };
}
function mBusView() {
  const t = M.t;
  let c;
  if (t.phase === 'end') return mSolo(mEnd());
  if (t.phase === 'ready')
    c = `<div class="mp">أتوبيس كومبليت</div><div class="ml">هيظهر حرف. كل فريق يكتب على ورقة: ${BUSC.join('، ')} بالحرف ده. أول فريق يخلّص يدوس وقّف. بعدها الفريقين يحكموا: 10 للإجابة اللي معاكم لوحدكم، 5 للمتشابهة.</div><label class="chk mrwt"><input type="checkbox" ${t.timed ? 'checked' : ''} onchange="MA(event,'bustimed',this.checked)"><span>عدّاد ${t.secs} ثانية (اختياري)</span></label><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busstart')">اطلع الحرف</button></div>`;
  else if (t.phase === 'play')
    c = `<div class="ml">الحرف</div><div class="bign bus">${E(t.letter)}</div>${t.timed ? '<div class="bign sm2" id="mtm">' + t.secs + '</div>' : ''}<div class="ml">${BUSC.join(' · ')}</div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busstop')">وقّف!</button></div>`;
  else {
    const tot = [0, 1].map((k) => t.sc.reduce((x, r) => x + r[k], 0));
    c = `<div class="ml">الحرف ${E(t.letter)} · دوسوا على الخانة: 10 ثم 5 ثم 0</div><div class="busg"><div class="bh"></div><div class="bh c0">${bn(0)}</div><div class="bh c1">${bn(1)}</div>${BUSC.map((n, i) => `<div class="bc">${n}</div>` + [0, 1].map((k) => `<button type="button" class="bs v${t.sc[i][k]}" onpointerdown="MA(event,'bussc',${i},${k})">${t.sc[i][k]}</button>`).join('')).join('')}<div class="bc"><b>المجموع</b></div><div class="bt">${tot[0]}</div><div class="bt">${tot[1]}</div></div><div class="mbs"><button type="button" class="mbtn ok" onpointerdown="MA(event,'busdone')">خلصنا</button></div>`;
  }
  return mSolo(c);
}
const mSolo = (c) => `<div class="mb solo"><div class="mc">${c}</div></div>`;
