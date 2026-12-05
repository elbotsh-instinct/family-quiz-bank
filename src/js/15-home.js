// ===== 5.4 HOME SCREEN (warm living room), history, settings, pages
const HK = 'fqehist';
let HIST = [];
try {
  HIST = JSON.parse(localStorage.getItem(HK) || '[]');
} catch (e) { diag('15-home.js:6', e); }
const hSave = () => {
  try {
    localStorage.setItem(HK, JSON.stringify(HIST.slice(0, 50)));
  } catch (e) { diag('15-home.js:10', e); }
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
const hShort = (n) => {
  n = String(n || '').replace(/^فريق\s+/, '');
  return n.length > 9 ? n.slice(0, 8) + '…' : n;
};
function hHome() {
  const l = hLive();
  const T = [
    ['hist', 'السابقة', 'hist'],
    ['how', 'إزاي تلعب', 'how'],
    ['set', 'الإعدادات', 'set'],
    ['about', 'عن اللعبة', 'about'],
    ['news', 'إيه الجديد', 'news'],
    ['quick', 'سريعة', 'quick'],
  ];
  return `<div class="hmenu"><div class="hbrand">${HLOGO}<div><h1>${APP_NAME}</h1><p>سهرة حلوة وإحنا مع بعض</p></div></div>
 ${typeof APK !== 'undefined' && APK.st === 'new' ? `<button type="button" class="hbig sec" onclick="hGo('set')">${hIc('quick')}<span>تحديث التطبيق متاح <small>${E(APK.info.versionName)}</small></span></button>` : ''}
 ${l ? `<button type="button" class="hbig hero" onclick="hGo('cont')">${hIc('cont')}<span>كمّل المسابقة <small>${E(hShort(S.names[0]))} <b>${S.score[0]}</b> - <b>${S.score[1]}</b> ${E(hShort(S.names[1]))}</small></span></button><button type="button" class="hbig sec" onclick="hGo('new')">${hIc('new')}<span>لعبة جديدة</span></button>` : `<button type="button" class="hbig" onclick="hGo('new')">${hIc('new')}<span>لعبة جديدة</span></button>`}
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
    const bak = JSON.stringify(HIST);
    HIST = [];
    hSave();
    hShow(HP === 'set' ? 'set' : 'hist');
    utoast('اتمسح سجل الألعاب', () => {
      HIST = JSON.parse(bak);
      hSave();
      if (document.getElementById('home')) hShow(HP);
    });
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
  } catch (e) { diag('15-home.js:142', e); }
}
function hHow() {
  return `<div class="hdoc"><h3>اللعبة في دقيقة</h3><ul><li>فريقين، وكل فريق بيجاوب أسئلة الفريق التاني.</li><li>اختاروا كاتيجوري ومستوى، والمستوى الأعلى بنقط أكتر.</li><li>عندكم 60 ثانية للسؤال، والمنظم يدوس صح أو غلط.</li><li>الغلط بصفر ومفيش سرقة. لو التحدي شغال، الفريق التاني يقدر يجاوب بنص النقط.</li></ul><h3>الوسائل المساعدة</h3><ul><li><b>اختيارات:</b> بتظهر الاختيارات والنقط بتقل.</li><li><b>تلميح:</b> بينزل من النقط.</li><li><b>غيّر السؤال:</b> سؤال بديل في نفس الخانة.</li></ul><h3>ألعاب سريعة</h3><ul><li>دويلو بين لاعبين، وألعاب للفرق زي مين أنا؟ وأتوبيس كومبليت.</li><li>الفايز يقدر ياخد +10 في نقط المسابقة (من الإعدادات).</li></ul><h3>نصايح</h3><ul><li>حطوا التابلت في النص وكل واحد يمسكه بدوره.</li><li>زر "تراجع" فوق بيرجّع آخر خطوة.</li></ul></div>`;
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
    const bak = JSON.stringify(SEEN);
    SEEN = {};
    try {
      localStorage.removeItem(SEENK);
    } catch (e) { diag('15-home.js:175', e); }
    utoast('اتصفّر سجل الأسئلة', () => {
      SEEN = JSON.parse(bak);
      try {
        localStorage.setItem(SEENK, bak);
      } catch (e) { diag('15-home.js:180', e); }
    });
  });
}
function hAbout() {
  return `<div class="hdoc c"><div class="habout">${HLOGO}</div><h3>${APP_NAME}</h3><p id="verLine" role="button" tabindex="0" onclick="diagTap()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();diagTap()}">الإصدار ${VER} (نسخة التحرير)</p><p>لعبة أسئلة للعيلة على تابلت واحد. بتشتغل من غير إنترنت، وكل حاجة (الأسئلة والنقط والسجل) محفوظة على الجهاز ده بس.</p><p><button type="button" class="hcredb" onclick="hShow('credits')">الشكر والمصادر</button></p><p>فريقين، كاتيجوريز، وسائل مساعدة، تحدي، وألعاب سريعة بين الجولات.</p></div>`;
}
const CRED_PHOTOS = [["Marcin Konsek", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:2016_Kuala_Lumpur,_Petronas_Towers_(21).jpg"], ["Jebulon", "CC0", "https://commons.wikimedia.org/wiki/File:Acropolis_Parthenon_Athens_Greece.jpg"], ["Konevi", "CC0", "https://commons.wikimedia.org/wiki/File:Al-Masjid_An-Nabawi_(Bird%27s_Eye_View).jpg"], ["Ahmedsalahemam", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Alexandria_library_(1).jpg"], ["Ricardo Liberato", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:All_Gizah_Pyramids.jpg"], ["Satdeep Gill", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Angkor_Wat_with_its_reflection_(cropped).jpg"], ["Wilfredo Rodríguez (Wilfredor)", "CC0", "https://commons.wikimedia.org/wiki/File:Arc_de_Triomphe_de_l%27%C3%89toile_at_night_vertical_fix.jpg"], ["CEphoto, Uwe Aranas", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Badaling_China_Great-Wall-of-China-01.jpg"], ["Thomas Wolf, www.foto-tw.de", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Brandenburger_Tor_morgens.jpg"], ["Laika ac", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:Burj_Khalifa_(16260269606).jpg"], ["BavKraft", "CC0", "https://commons.wikimedia.org/wiki/File:Cairo_Tower_in_2025.jpg"], ["Daniel Schwen", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Chichen_Itza_3.jpg"], ["Arne Müseler", "CC BY-SA 3.0 de", "https://commons.wikimedia.org/wiki/File:Christ_the_Redeemer_-_Cristo_Redentor.jpg"], ["Argenberg", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Citadel_of_Qaitbay,_Alexandria,_Egypt.jpg"], ["لا روسا", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Citadel_of_Qaitbay_014.JPG"], ["Diliff", "CC BY 3.0", "https://commons.wikimedia.org/wiki/File:Clock_Tower_-_Palace_of_Westminster,_London_-_September_2006-2.jpg"], ["Diliff", "CC BY-SA 2.5", "https://commons.wikimedia.org/wiki/File:Colosseum_in_Rome-April_2007-1-_copie_2B.jpg"], ["Jebulon", "CC0", "https://commons.wikimedia.org/wiki/File:Dawn_Charles_V_Palace_Alhambra_Granada_Andalusia_Spain.jpg"], ["Axel Tschentscher", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Empire_State_Building_From_Rooftop_2019-10-05_19-11.jpg"], ["Moonik", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Exterior_of_Sultan_Ahmed_I_Mosque_in_Istanbul,_Turkey_002.jpg"], ["PaestumPaestum", "CC BY 4.0", "https://commons.wikimedia.org/wiki/File:Exterior_of_the_Leaning_Tower_(Pisa)_in_April_2024.jpg"], ["Ahmed Al.Badawy from Cairo, Egypt", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:Flickr_-_HuTect_ShOts_-_Citadel_of_Salah_El.Din_and_Masjid_Muhammad_Ali_%D9%82%D9%84%D8%B9%D8%A9_%D8%B5%D9%84%D8%A7%D8%AD_%D8%A7%D9%84%D8%AF%D9%8A%D9%86_%D8%A7%D9%84%D8%A3%D9%8A%D9%88%D8%A8%D9%8A_%D9%88%D9%85%D8%B3%D8%AC%D8%AF_%D9%85%D8%AD%D9%85%D8%AF_%D8%B9%D9%84%D9%8A_-_Cairo_-_Egypt_-_17_04_2010_(4).jpg"], ["Cary Bass", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_Yang_Ming_Line.jpg"], ["Petar Milošević", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Great_Sphinx_of_Giza_(%D8%A3%D8%A8%D9%88_%D8%A7%D9%84%D9%87%D9%88%D9%84).jpg"], ["Arild Vågen", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Mars_2013.jpg"], ["Daniel Case", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Hall_of_Supreme_Harmony,_Forbidden_City,_Beijing,_with_tourists.jpg"], ["Godot13", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Jerusalem-2013-Al-Aqsa_Mosque_04.jpg"], ["Godot13", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Jerusalem-2013-Temple_Mount-Dome_of_the_Rock_%26_Chain_02.jpg"], ["Benh LIEU SONG (Flickr)", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg"], ["Юрий Д.К.", "CC BY 4.0", "https://commons.wikimedia.org/wiki/File:Moscow_-_2025_-_Daytime_view_of_St._Basil%27s_Cathedral_from_Vasilyevsky_Spusk.jpg"], ["Romain Guy from San Francisco, USA", "CC0", "https://commons.wikimedia.org/wiki/File:Mount_Fuji_at_sunset,_March_2025.jpg"], ["kallerna", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Muhammad_Ali_Mosque_1.jpg"], ["Wilfredo Rodríguez (Wilfredor)", "CC0", "https://commons.wikimedia.org/wiki/File:Neuschwanstein_Castle_2024-02.jpg"], ["Allard Schmidt (The Netherlands)", "Public domain", "https://commons.wikimedia.org/wiki/File:Peru_Machu_Picchu_Sunrise.jpg"], ["Bernard Gagnon", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Sagrada_Familia_03.jpg"], ["William Warby", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:Statue_of_Liberty,_NY.jpg"], ["Diego Delso", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Stonehenge,_Condado_de_Wiltshire,_Inglaterra,_2014-08-12,_DD_18.JPG"], ["Mfield, Matthew Field, http://www.photography.mattfield.com", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Sydney_opera_house_side_view.jpg"], ["Dhirad, picture edited by J. A. Knudsen", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Taj_Mahal_in_March_2004.jpg"], ["Diego Delso", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Templo_de_Karnak,_Luxor,_Egipto,_2022-04-03,_DD_144.jpg"], ["Diego Delso", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Templo_de_Rams%C3%A9s_II,_Abu_Simbel,_Egipto,_2022-04-02,_DD_03.jpg"], ["Adli Wahid Minor modifications made by Basile Morin, from the original version.", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:The_Kaaba_during_Hajj_-_edited.jpg"], ["Diego Delso", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:The_Treasury,_Petra,_Jordan5.jpg"], ["Wladyslaw", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Toronto_-_ON_-_Toronto_Harbourfront7.jpg"], ["Benh LIEU SONG", "Public domain", "https://commons.wikimedia.org/wiki/File:Tour_Eiffel_Wikimedia_Commons.jpg"], ["Bernard Gagnon", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Victoria_Falls,_Zimbabwe_01.jpg"]];
function hCredits() {
  const L = CRED_PHOTOS.map(
    (r, i) =>
      `<li><span>صورة ${i + 1}</span> <bdi dir="ltr">${E(r[0])}</bdi> · <bdi dir="ltr">${E(r[1])}</bdi><a href="${E(r[2])}" target="_blank" rel="noopener noreferrer" dir="ltr">Wikimedia Commons</a></li>`
  ).join('');
  return `<div class="hdoc"><h3>الشكر والمصادر</h3><p>صور الأماكن في أسئلة الصور من Wikimedia Commons، وكل صورة تحت رخصتها وصاحبها مذكور تحت. الصور اتصغّرت فقط ومفيش تعديل غيره.</p><ul class="hcred">${L}</ul><h3>صور الكلمات المرسومة</h3><p>معظمها من Twemoji (حقوق Twitter, Inc والمساهمين، رخصة CC BY 4.0، <a href="https://github.com/jdecked/twemoji" target="_blank" rel="noopener noreferrer" dir="ltr">github.com/jdecked/twemoji</a>). باقي الأشكال رسم أصلي.</p><h3>تراخيص</h3><p dir="ltr" style="text-align:left">${E([...new Set(CRED_PHOTOS.map((r) => r[1]).concat(["CC BY 4.0"]))].sort().join(", "))} (creativecommons.org)</p></div>`;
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
  credits: ['الشكر والمصادر', hCredits],
  news: ['إيه الجديد', hNews],
};
function hShow(p) {
  HP = p;
  const h = document.getElementById('home');
  if (!h) return;
  const m = h.querySelector('.hside');
  if (!m) return;
  h.classList.toggle('sub', p !== 'main');
  h.classList.toggle('setx', p === 'set');
  const keep = p === 'set' && m.querySelector('.sxbody') ? m.querySelector('.sxbody').scrollTop : 0;
  const keepN = p === 'set' && m.querySelector('.sxnav') ? m.scrollTop : 0;
  if (p === 'set') {
    m.innerHTML = sxPage();
    const b = m.querySelector('.sxbody');
    if (b) b.scrollTop = keep;
    m.scrollTop = keepN;
    return;
  }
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
  } else {
    if (a === 'set') SXC = null;
    hShow(a);
  }
}
function closeHome() {
  const h = document.getElementById('home');
  if (h) h.remove();
}
function openHome() {
  if (DISPLAY || PRE !== null || document.getElementById('home')) return;
  try {
    closeModal();
  } catch (e) { diag('15-home.js:284', e); }
  const h = document.createElement('div');
  h.id = 'home';
  h.className = 'home';
  h.innerHTML = `<div class="hside"></div><div class="hsc">${FQ.hScene()}</div>`;
  document.body.appendChild(h);
  if (typeof roomApply === 'function') roomApply(h);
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
    } catch (e) { diag('15-home.js:303', e); }
  };
})();
// History must match the final result: undo from the result screen removes the entry (it is written again when the game ends again),
// and a tie-break win updates it.
function histSync() {
  try {
    if (!S.hsv) return;
    if (S.view !== 'over') {
      HIST.shift();
      hSave();
      S.hsv = 0;
      save();
    } else if (HIST[0]) {
      HIST[0].s = S.score.slice();
      HIST[0].w = S.score[0] === S.score[1] ? -1 : S.score[0] > S.score[1] ? 0 : 1;
      hSave();
    }
  } catch (e) { diag('15-home.js:321', e); }
}
(() => {
  const u = undo,
    t = tieWin;
  undo = function () {
    const r = u.apply(this, arguments);
    histSync();
    return r;
  };
  tieWin = function () {
    const r = t.apply(this, arguments);
    histSync();
    return r;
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
