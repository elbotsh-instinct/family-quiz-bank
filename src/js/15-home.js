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
  return `<svg class="hscene" viewBox="0 0 800 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<radialGradient id="hgl" cx="50%" cy="50%" r="50%"><stop offset="0" style="stop-color:var(--sc-lamp)" stop-opacity=".62"/><stop offset=".45" style="stop-color:var(--sc-lamp)" stop-opacity=".22"/><stop offset="1" style="stop-color:var(--sc-lamp)" stop-opacity="0"/></radialGradient>
<linearGradient id="hbm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sc-lamp)" stop-opacity=".34"/><stop offset="1" style="stop-color:var(--sc-lamp)" stop-opacity="0"/></linearGradient>
<linearGradient id="hwl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<linearGradient id="hsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sc-sky)"/><stop offset="1" style="stop-color:var(--sc-sky)" stop-opacity=".7"/></linearGradient>
<linearGradient id="hcu" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--sc-cur)"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".4" style="stop-color:var(--sc-cur)"/><stop offset=".62" style="stop-color:var(--sc-cur)"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" style="stop-color:var(--sc-cur)"/></linearGradient>
<linearGradient id="hcs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".08"/><stop offset=".75" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".05"/></linearGradient>
<linearGradient id="hsf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<linearGradient id="hfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<linearGradient id="hct" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b878"/><stop offset="1" stop-color="#c98a52"/></linearGradient>
<radialGradient id="hvg" cx="50%" cy="55%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<pattern id="hpp" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="2" height="40" fill="#fff" opacity=".035"/></pattern>
</defs>
<rect width="800" height="700" style="fill:var(--sc-wall)"/>
<rect width="800" height="520" fill="url(#hpp)"/>
<rect width="800" height="520" fill="url(#hwl)"/>
<g class="dA" opacity=".16" stroke="#000" stroke-width="2"><path d="M0 90h800M0 180h800M0 270h800M0 360h800M0 450h800"/></g>
<g class="dD"><g style="fill:var(--gold)" opacity=".85"><path d="M700 70l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z"/><path d="M560 120l5 10 11 1-8 8 2 11-10-6-10 6 2-11-8-8 11-1z"/><path d="M420 60l4 8 9 1-6 6 2 9-9-5-9 5 2-9-6-6 9-1z"/></g><g class="lant"><rect x="520" y="0" width="3" height="120" style="fill:var(--gold)"/><path d="M500 120h44l-5 56h-34z" style="fill:var(--gold)"/><rect x="498" y="114" width="48" height="9" rx="4" style="fill:var(--gold);opacity:.7"/></g></g>
<g class="dB"><g opacity=".4" style="stroke:var(--txt)" stroke-opacity=".5" fill="none"><path d="M0 520h800M0 560h800M0 600h800M0 640h800M0 680h800"/><path d="M80 520v180M160 520v180M240 520v180M320 520v180M400 520v180M480 520v180M560 520v180M640 520v180M720 520v180"/></g></g>
<g class="lites"><path d="M10 26C140 62 250 14 400 40S660 62 810 22" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2"/><g style="fill:var(--sc-lamp)"><circle class="bl" cx="70" cy="40" r="5" style="--d:0s"/><circle class="bl" cx="150" cy="48" r="5" style="--d:-1.2s"/><circle class="bl" cx="235" cy="36" r="5" style="--d:-2.4s"/><circle class="bl" cx="320" cy="34" r="5" style="--d:-.6s"/><circle class="bl" cx="405" cy="42" r="5" style="--d:-1.8s"/><circle class="bl" cx="490" cy="53" r="5" style="--d:-3s"/><circle class="bl" cx="575" cy="55" r="5" style="--d:-.3s"/><circle class="bl" cx="660" cy="50" r="5" style="--d:-2.1s"/><circle class="bl" cx="740" cy="36" r="5" style="--d:-1.5s"/></g></g>
<g><rect x="62" y="72" width="226" height="286" rx="16" fill="#000" opacity=".35"/><rect x="70" y="80" width="210" height="270" rx="12" fill="url(#hsk)"/><path d="M70 330c30-24 52-30 80-18s44-8 70-14 40 8 60 4v48H70z" fill="#000" opacity=".28"/><g class="stars"><circle class="tw" cx="110" cy="120" r="3" style="fill:var(--txt);--d:0s"/><circle class="tw" cx="220" cy="150" r="2.5" style="fill:var(--txt);--d:-1.4s"/><circle class="tw" cx="160" cy="250" r="2" style="fill:var(--txt);--d:-2.6s"/><circle class="tw" cx="240" cy="280" r="3" style="fill:var(--txt);--d:-.8s"/><circle class="tw" cx="130" cy="190" r="1.8" style="fill:var(--txt);--d:-3.2s"/><circle cx="205" cy="124" r="30" style="fill:var(--gold)" opacity=".14"/><path d="M200 110a22 22 0 1 0 22 26a17 17 0 1 1-22-26z" style="fill:var(--gold)" opacity=".92"/></g><path d="M70 215h210M175 80v270" stroke="#000" stroke-opacity=".5" stroke-width="6"/><path d="M70 215h210M175 80v270" stroke="#fff" stroke-opacity=".08" stroke-width="1.5"/><rect x="70" y="80" width="210" height="270" rx="12" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="5"/><g class="curt"><rect x="46" y="62" width="62" height="312" rx="14" style="fill:var(--sc-cur)"/><rect x="46" y="62" width="62" height="312" rx="14" fill="url(#hcs)"/><rect x="242" y="62" width="62" height="312" rx="14" style="fill:var(--sc-cur)"/><rect x="242" y="62" width="62" height="312" rx="14" fill="url(#hcs)"/></g><rect x="36" y="52" width="278" height="9" rx="4.5" style="fill:var(--gold)" opacity=".8"/><rect x="52" y="350" width="246" height="14" rx="7" style="fill:var(--sc-cur)"/><rect x="52" y="350" width="246" height="14" rx="7" fill="#fff" opacity=".1"/></g>
<g class="clock"><circle cx="612" cy="131" r="40" fill="#000" opacity=".25"/><circle cx="610" cy="128" r="38" style="fill:var(--card2);stroke:var(--gold);stroke-width:5"/><circle cx="610" cy="128" r="30" fill="none" style="stroke:var(--txt)" stroke-opacity=".15" stroke-width="1"/><path d="M610 102v5M610 149v5M584 128h5M631 128h5" style="stroke:var(--txt)" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/><path d="M610 128V108" stroke-width="4" stroke-linecap="round" style="stroke:var(--txt)"/><path class="hand" d="M610 128V98" stroke-width="3" stroke-linecap="round" style="stroke:var(--t0)"/><circle cx="610" cy="128" r="4" style="fill:var(--gold)"/></g>
<g><rect x="346" y="108" width="95" height="75" rx="8" fill="#000" opacity=".3"/><rect x="340" y="100" width="95" height="75" rx="8" style="fill:var(--card2);stroke:var(--gold);stroke-width="4"/><rect x="350" y="110" width="75" height="55" rx="3" style="fill:var(--sc-sky)" opacity=".6"/><path d="M350 165l22-24 16 14 14-16 23 26z" style="fill:var(--t1)" opacity=".75"/><circle cx="388" cy="132" r="11" style="fill:var(--t0)"/><rect x="461" y="133" width="60" height="60" rx="8" fill="#000" opacity=".3"/><rect x="455" y="125" width="60" height="60" rx="8" style="fill:var(--card2);stroke:var(--gold);stroke-width:4"/><circle cx="485" cy="155" r="17" style="fill:var(--t1)" opacity=".85"/><circle cx="485" cy="155" r="8" style="fill:var(--t0)"/></g>
<rect x="0" y="508" width="800" height="14" fill="#000" opacity=".2"/><rect x="0" y="504" width="800" height="5" fill="#fff" opacity=".06"/>
<rect x="0" y="520" width="800" height="180" style="fill:var(--sc-rug)"/><g stroke="#000" stroke-opacity=".22" stroke-width="2"><path d="M0 560h800M0 604h800M0 652h800"/></g><rect x="0" y="520" width="800" height="180" fill="url(#hfl)"/>
<ellipse cx="380" cy="628" rx="330" ry="52" fill="#000" opacity=".16"/><ellipse cx="380" cy="624" rx="318" ry="46" style="fill:var(--sc-sofa2)" opacity=".5"/><ellipse cx="380" cy="624" rx="290" ry="38" fill="none" style="stroke:var(--gold)" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/><ellipse cx="380" cy="624" rx="250" ry="30" fill="none" style="stroke:var(--sc-cur)" stroke-opacity=".4" stroke-width="2"/>
<ellipse cx="672" cy="566" rx="150" ry="26" style="fill:var(--sc-lamp)" opacity=".16"/>
<path d="M672 332L545 540h254z" fill="url(#hbm)"/>
<circle class="glow" cx="672" cy="330" r="250" fill="url(#hgl)"/>
<ellipse cx="372" cy="548" rx="260" ry="14" fill="#000" opacity=".3"/>
<rect x="150" y="410" width="440" height="125" rx="30" style="fill:var(--sc-sofa)"/><rect x="150" y="410" width="440" height="125" rx="30" fill="url(#hsf)"/>
<rect x="170" y="336" width="400" height="108" rx="32" style="fill:var(--sc-sofa2)"/><rect x="170" y="336" width="400" height="108" rx="32" fill="url(#hsf)"/>
<path d="M186 352h368" stroke="#fff" stroke-opacity=".1" stroke-width="3" stroke-linecap="round"/>
<path d="M370 420v112" stroke="#000" stroke-opacity=".3" stroke-width="3"/><path d="M162 472h416" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
<rect x="120" y="396" width="66" height="154" rx="28" style="fill:var(--sc-sofa2)"/><rect x="120" y="396" width="66" height="154" rx="28" fill="url(#hsf)"/><rect x="554" y="396" width="66" height="154" rx="28" style="fill:var(--sc-sofa2)"/><rect x="554" y="396" width="66" height="154" rx="28" fill="url(#hsf)"/>
<path d="M128 410c14-6 36-6 50 0" stroke="#fff" stroke-opacity=".14" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M562 410c14-6 36-6 50 0" stroke="#fff" stroke-opacity=".14" stroke-width="3" fill="none" stroke-linecap="round"/>
<rect x="178" y="535" width="14" height="24" rx="5" fill="#000" opacity=".6"/><rect x="548" y="535" width="14" height="24" rx="5" fill="#000" opacity=".6"/>
<g transform="rotate(-10 215 410)"><rect x="188" y="372" width="66" height="62" rx="16" style="fill:var(--t0)"/><rect x="188" y="372" width="66" height="62" rx="16" fill="url(#hsf)"/><path d="M200 384c14 6 38 6 42 0" stroke="#fff" stroke-opacity=".2" stroke-width="2" fill="none"/></g>
<g transform="rotate(9 525 410)"><rect x="494" y="374" width="62" height="60" rx="16" style="fill:var(--t1)"/><rect x="494" y="374" width="62" height="60" rx="16" fill="url(#hsf)"/><path d="M506 388h38M506 400h38" stroke="#fff" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"/></g>

<g class="plant" transform="translate(60,470)"><ellipse cx="14" cy="54" rx="30" ry="6" fill="#000" opacity=".28"/><path d="M0 -10c-30-40-26-80 6-96c4 44 2 70-6 96z" style="fill:var(--t1)" opacity=".9"/><path d="M2 -12c-4-30-2-60 4-86" stroke="#000" stroke-opacity=".25" stroke-width="2" fill="none"/><path d="M4 -10c20-36 40-56 62-50c-8 34-34 54-62 50z" style="fill:var(--t1)" opacity=".8"/><path d="M-4 -8c-26-14-44-34-46-58c28 8 44 28 46 58z" style="fill:var(--t1)" opacity=".72"/><path d="M-12 -4h38l-6 58H-6z" style="fill:var(--t0)"/><rect x="-14" y="-8" width="42" height="9" rx="4" fill="#fff" opacity=".16"/></g>
<g transform="translate(340,396) scale(1.25)"><ellipse cx="2" cy="40" rx="52" ry="8" fill="#000" opacity=".3"/><g class="cat"><ellipse cx="0" cy="22" rx="46" ry="24" fill="url(#hct)"/><path d="M-6 0c4 10 4 20 0 30M8 0c4 10 4 20 0 30M22 2c3 9 3 18 0 26" stroke="#9a5f34" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="-32" cy="2" r="22" fill="url(#hct)"/><path d="M-50 -14l6-18 11 11zM-24 -16l9-16 7 18z" fill="#e0a468"/><path d="M-46 -17l3-9 6 6zM-20 -19l5-9 4 10z" fill="#f0a8a0"/><ellipse cx="-32" cy="10" rx="11" ry="8" fill="#f6dcb8"/><g class="eyes"><ellipse cx="-40" cy="1" rx="3.2" ry="4.4" fill="#2a1a10"/><ellipse cx="-26" cy="1" rx="3.2" ry="4.4" fill="#2a1a10"/><circle cx="-39" cy="-.5" r="1.1" fill="#fff"/><circle cx="-25" cy="-.5" r="1.1" fill="#fff"/></g><path d="M-35 6l3 3 3-3z" fill="#d8837c"/><path d="M-32 9c-1 3-4 4-6 3M-32 9c1 3 4 4 6 3" stroke="#7a4a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M-48 8l-14-3M-48 11l-14 3M-16 8l14-3M-16 11l14 3" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="-20" cy="40" rx="10" ry="6" fill="#f6dcb8"/><ellipse cx="2" cy="42" rx="10" ry="6" fill="#f6dcb8"/><path class="tail" d="M42 30c34 4 44-28 22-42" fill="none" stroke="#c98a52" stroke-width="11" stroke-linecap="round"/></g></g>
<g class="motes"><circle class="mote" cx="610" cy="470" r="3" style="--d:0s;--t:13s"/><circle class="mote" cx="650" cy="440" r="2.5" style="--d:-3s;--t:16s"/><circle class="mote" cx="700" cy="480" r="3.5" style="--d:-6s;--t:12s"/><circle class="mote" cx="740" cy="430" r="2" style="--d:-9s;--t:18s"/><circle class="mote" cx="680" cy="400" r="2.5" style="--d:-2s;--t:15s"/><circle class="mote" cx="630" cy="380" r="2" style="--d:-11s;--t:17s"/><circle class="mote" cx="720" cy="360" r="3" style="--d:-5s;--t:14s"/><circle class="mote" cx="590" cy="430" r="2" style="--d:-7s;--t:19s"/></g>
<rect x="667" y="330" width="11" height="200" rx="3" style="fill:var(--mut)"/><rect x="667" y="330" width="4" height="200" fill="#fff" opacity=".18"/><ellipse cx="672" cy="528" rx="34" ry="7" style="fill:var(--mut)"/><path d="M628 334l22-66h44l22 66z" style="fill:var(--sc-lamp)"/><path d="M628 334l22-66h44l22 66z" fill="url(#hcs)"/><ellipse cx="672" cy="334" rx="44" ry="6" style="fill:var(--sc-lamp)"/><ellipse cx="672" cy="337" rx="34" ry="4" fill="#fff" opacity=".6"/>
<ellipse cx="615" cy="536" rx="46" ry="6" fill="#000" opacity=".28"/><rect x="584" y="478" width="62" height="9" rx="4.5" style="fill:var(--sc-cur)"/><rect x="584" y="478" width="62" height="3" rx="1.5" fill="#fff" opacity=".2"/><rect x="598" y="487" width="8" height="48" rx="2" style="fill:var(--sc-cur)"/><rect x="624" y="487" width="8" height="48" rx="2" style="fill:var(--sc-cur)"/>
<g transform="translate(603,450)"><rect width="26" height="28" rx="6" style="fill:var(--txt)"/><rect x="2" y="3" width="5" height="22" rx="2.5" fill="#fff" opacity=".35"/><path d="M26 7c10-1 10 15 0 14" fill="none" style="stroke:var(--txt)" stroke-width="3"/><rect y="4" width="26" height="6" rx="3" style="fill:var(--t0)" opacity=".45"/><path class="steam" d="M7 -4c-7-9 7-12 0-22M18 -4c-7-9 7-12 0-22" style="stroke:var(--txt)" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/></g>
<rect width="800" height="700" fill="url(#hvg)"/></svg>`;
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
