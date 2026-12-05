// ROOM SCENE
// Hand-built layered SVG of the family living room (Round 4). Layers are separate groups so Round 5 art can replace any of them.
// Slot: set --home-room-img on .home and data-room="img" to swap the whole scene for a picture.
// Animated parts use classes: glow, cat, zz, steam, tw, curt, hand, plant, mote, moon (transform and opacity only).
FQ.hScene = function hScene() {
  const kil = (id, a, b, c, d) =>
    `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${a}"/><path d="M13 2L24 13 13 24 2 13z" fill="${b}"/><path d="M13 8L18 13 13 18 8 13z" fill="${c}"/><circle cx="13" cy="13" r="1.8" fill="${d}"/></pattern>`;
  const books = (x, y, w, list) => {
    let cx = x;
    return list
      .map(([bw, bh, c]) => {
        const r = `<rect x="${cx}" y="${y - bh}" width="${bw}" height="${bh}" rx="1.5" fill="${c}"/><rect x="${cx + 1.5}" y="${y - bh + 5}" width="${bw - 3}" height="2" fill="#fff" opacity=".25"/>`;
        cx += bw + 1;
        return r;
      })
      .join('');
  };
  return `<svg class="hscene" viewBox="0 0 800 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="rwl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#77502f"/><stop offset=".7" stop-color="#6a4629"/><stop offset="1" stop-color="#52361f"/></linearGradient>
<linearGradient id="rfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a301e"/><stop offset="1" stop-color="#2b1b13"/></linearGradient>
<linearGradient id="rsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121839"/><stop offset="1" stop-color="#383a6b"/></linearGradient>
<linearGradient id="rsd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c27a"/><stop offset="1" stop-color="#c8793a"/></linearGradient>
<linearGradient id="rsf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<linearGradient id="rlt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a6"/><stop offset="1" stop-color="#f1a94b"/></linearGradient>
<linearGradient id="rwd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a3a"/><stop offset="1" stop-color="#6e4526"/></linearGradient>
<radialGradient id="rgl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffc15e" stop-opacity=".62"/><stop offset=".5" stop-color="#ffb04a" stop-opacity=".2"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
<radialGradient id="rvg" cx="50%" cy="55%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
${kil('rk1', '#e7d3a8', '#2f6a68', '#d9673f', '#e7d3a8')}${kil('rk2', '#2f6a68', '#e7d3a8', '#d9673f', '#2f6a68')}${kil('rk3', '#a4502e', '#e7d3a8', '#2f6a68', '#a4502e')}
<pattern id="rfr" width="44" height="24" patternUnits="userSpaceOnUse"><rect width="44" height="24" fill="#3b2a1e"/><path d="M0 12L11 3 22 12 11 21z" fill="#2f6a68"/><path d="M22 12L33 3 44 12 33 21z" fill="#d9673f"/><path d="M11 12l0 0M5 12L11 7 17 12 11 17z" fill="#e7d3a8"/><path d="M27 12L33 7 39 12 33 17z" fill="#e7d3a8"/></pattern>
<pattern id="rpl" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#2f6a68"/><path d="M9 1L17 9 9 17 1 9z" fill="#d9673f"/><circle cx="9" cy="9" r="2" fill="#e7d3a8"/></pattern>
</defs>
<g id="room-wall"><rect width="800" height="700" fill="url(#rwl)"/>
<rect y="262" width="800" height="26" fill="url(#rfr)"/><rect y="260" width="800" height="3" fill="#e0a85a" opacity=".8"/><rect y="288" width="800" height="3" fill="#e0a85a" opacity=".8"/>
<rect y="492" width="800" height="16" fill="#3c2616"/><rect y="492" width="800" height="3" fill="#fff" opacity=".1"/></g>
<g id="room-window"><rect x="140" y="104" width="152" height="186" rx="4" fill="#4a2f1b"/><rect x="148" y="112" width="136" height="170" fill="url(#rsk)"/>
<g class="moon"><circle cx="184" cy="152" r="17" fill="#f6e3a6"/><circle cx="191" cy="147" r="15" fill="#1b2147"/></g>
<g fill="#f6e3a6"><circle class="tw" style="--d:0s" cx="236" cy="134" r="1.6"/><circle class="tw" style="--d:-1.4s" cx="258" cy="156" r="1.4"/><circle class="tw" style="--d:-2.6s" cx="214" cy="126" r="1.2"/><circle class="tw" style="--d:-3.2s" cx="270" cy="128" r="1.5"/></g>
<path d="M148 282V246c6 0 8-6 14-6s7 6 12 6v-22h4v-8l3-8 3 8v8h4v22h8c0-16 8-26 18-26s18 10 18 26h6v-16h5v-14l3-9 3 9v14h5v16h26v36z" fill="#0f1230"/>
<g fill="#ffd774"><rect class="tw" style="--d:-.6s" x="168" y="262" width="3" height="4"/><rect class="tw" style="--d:-2s" x="206" y="256" width="3" height="4"/><rect class="tw" style="--d:-3.4s" x="226" y="268" width="3" height="4"/><rect class="tw" style="--d:-1.1s" x="248" y="258" width="3" height="4"/><rect class="tw" style="--d:-2.8s" x="268" y="270" width="3" height="4"/><rect class="tw" style="--d:-.2s" x="188" y="272" width="3" height="4"/></g>
<rect x="213" y="112" width="5" height="170" fill="#4a2f1b"/><rect x="148" y="190" width="136" height="5" fill="#4a2f1b"/>
<rect x="132" y="288" width="168" height="10" rx="3" fill="url(#rwd)"/></g>
<g id="room-curtains" class="curt"><rect x="104" y="98" width="228" height="7" rx="3.5" fill="#e0a85a"/>
<rect x="110" y="104" width="40" height="214" rx="8" fill="#2f6a68"/><rect x="288" y="104" width="40" height="214" rx="8" fill="#2f6a68"/>
<g fill="#fff" opacity=".12"><rect x="120" y="104" width="5" height="214"/><rect x="134" y="104" width="4" height="214"/><rect x="298" y="104" width="5" height="214"/><rect x="312" y="104" width="4" height="214"/></g>
<g fill="#000" opacity=".16"><rect x="126" y="104" width="4" height="214"/><rect x="304" y="104" width="4" height="214"/></g>
<rect x="110" y="236" width="40" height="9" rx="4" fill="#d9673f"/><rect x="288" y="236" width="40" height="9" rx="4" fill="#d9673f"/>
<rect x="110" y="288" width="40" height="22" fill="url(#rpl)" opacity=".85"/><rect x="288" y="288" width="40" height="22" fill="url(#rpl)" opacity=".85"/></g>
<g id="room-art"><rect x="342" y="106" width="136" height="104" rx="3" fill="#4a2f1b"/><rect x="350" y="114" width="120" height="88" fill="url(#rsd)"/>
<circle cx="440" cy="138" r="10" fill="#fff3c8" opacity=".9"/><path d="M350 186l34-44 34 44zM392 190l26-34 26 34zM350 202v-16h120v16z" fill="#c9843f"/><path d="M384 142l34 44h-34z" fill="#a8672f"/><path d="M418 156l26 34h-26z" fill="#a8672f"/>
<path d="M455 202v-34" stroke="#2a1b10" stroke-width="3"/><path d="M455 168c-12-3-16 1-20 6 8-2 14-2 20-1zM455 168c10-6 16-4 20 2-8-2-14-2-20-1zM455 168c-4-9-1-14 4-17-1 7-1 12-4 17z" fill="#2a1b10"/>
<rect x="494" y="122" width="58" height="84" rx="3" fill="#4a2f1b"/><rect x="501" y="129" width="44" height="70" fill="#e6b266"/><path d="M501 180h44v19h-44z" fill="#a8672f"/><path d="M523 199v-44" stroke="#2a1b10" stroke-width="3"/><path d="M523 155c-10-3-15 1-18 6 7-2 12-2 18-1zM523 155c9-6 14-4 17 2-7-2-12-2-17-1z" fill="#2a1b10"/><circle cx="534" cy="146" r="6" fill="#fff3c8"/></g>
<g id="room-clock"><circle cx="610" cy="150" r="48" fill="#7a4d2a"/><circle cx="610" cy="150" r="42" fill="#efdcb8"/><circle cx="610" cy="150" r="42" fill="none" stroke="#c8a56a" stroke-width="1.5"/>
<g stroke="#4a2f1b" stroke-width="3" stroke-linecap="round"><path d="M610 114v7M610 179v7M574 150h7M639 150h7"/></g><g stroke="#4a2f1b" stroke-width="1.6" stroke-linecap="round"><path d="M628 119l-3 5M646 137l-5 3M646 163l-5-3M628 181l-3-5M592 181l3-5M574 163l5-3M574 137l5 3M592 119l3 5"/></g>
<path d="M610 150l-18-14" stroke="#3a2518" stroke-width="4.5" stroke-linecap="round"/><path d="M610 150l10-30" stroke="#3a2518" stroke-width="3.5" stroke-linecap="round"/><path class="hand" d="M610 156V114" stroke="#d9673f" stroke-width="1.6" stroke-linecap="round"/><circle cx="610" cy="150" r="4" fill="#d9673f"/></g>
<g id="room-shelf"><rect x="740" y="60" width="70" height="440" fill="#4a2f1b"/><rect x="746" y="66" width="60" height="428" fill="#2a1a10"/>
<g fill="#6a4529"><rect x="746" y="150" width="60" height="5"/><rect x="746" y="250" width="60" height="5"/><rect x="746" y="350" width="60" height="5"/></g>
${books(750, 150, 52, [[7, 52, '#2f6a68'], [6, 62, '#d9673f'], [8, 48, '#e0a85a'], [6, 58, '#7a2f2a'], [9, 54, '#2f6a68']])}
${books(750, 250, 52, [[8, 56, '#e0a85a'], [6, 46, '#2f6a68'], [7, 62, '#d9673f'], [8, 50, '#e7d3a8'], [6, 56, '#7a2f2a']])}
<path d="M772 350c-12 0-16 10-14 20s4 14 4 18h20c0-4 4-8 4-18s-2-20-14-20z" fill="#c9843f"/><path d="M760 372h24" stroke="#2f6a68" stroke-width="3"/></g>
<ellipse class="glow" cx="640" cy="300" rx="330" ry="300" fill="url(#rgl)"/>
<g id="room-lamp"><rect x="636" y="324" width="8" height="282" fill="#1b1511"/><rect x="636" y="324" width="3" height="282" fill="#fff" opacity=".12"/><ellipse cx="640" cy="606" rx="34" ry="8" fill="#1b1511"/>
<path d="M596 326l16-92h56l16 92z" fill="url(#rlt)"/><path d="M596 326l16-92h20l-8 92z" fill="#fff" opacity=".18"/><path d="M668 234l16 92h-14z" fill="#b8651f" opacity=".3"/><ellipse cx="640" cy="234" rx="28" ry="5" fill="#ffe9b8"/><ellipse cx="640" cy="327" rx="44" ry="7" fill="#ffd27a"/><ellipse cx="640" cy="332" rx="30" ry="4" fill="#fff6dc" opacity=".8"/></g>
<g id="room-motes" fill="#ffe3a6"><circle class="mote" style="--d:0s;--t:13s" cx="590" cy="420" r="2.4"/><circle class="mote" style="--d:-4s;--t:16s" cx="620" cy="380" r="2"/><circle class="mote" style="--d:-8s;--t:12s" cx="560" cy="350" r="2.6"/><circle class="mote" style="--d:-2s;--t:18s" cx="670" cy="400" r="2"/><circle class="mote" style="--d:-10s;--t:15s" cx="530" cy="440" r="1.8"/></g>
<g id="room-armchair"><rect x="44" y="436" width="104" height="120" rx="22" fill="#6b4529"/><rect x="56" y="448" width="82" height="96" rx="14" fill="#2f6a68"/><rect x="40" y="500" width="40" height="64" rx="14" fill="#7d5231"/><rect x="40" y="538" width="150" height="38" rx="16" fill="#2f6a68"/><rect x="40" y="538" width="150" height="38" rx="16" fill="url(#rsf)"/><rect x="48" y="574" width="10" height="26" fill="#4a2f1b"/><rect x="170" y="574" width="10" height="26" fill="#4a2f1b"/>
<g transform="rotate(-8 90 530)"><rect x="62" y="496" width="50" height="52" rx="12" fill="#d9673f"/><rect x="62" y="496" width="50" height="52" rx="12" fill="url(#rsf)"/></g></g>
<g id="room-sofa"><rect x="152" y="392" width="62" height="156" rx="26" fill="#3b5d57"/><rect x="528" y="392" width="62" height="156" rx="26" fill="#3b5d57"/>
<rect x="176" y="346" width="392" height="140" rx="36" fill="#3f655e"/><rect x="176" y="346" width="392" height="140" rx="36" fill="url(#rsf)"/>
<rect x="160" y="438" width="424" height="104" rx="26" fill="#47706a"/><rect x="160" y="438" width="424" height="104" rx="26" fill="url(#rsf)"/><path d="M372 446v90" stroke="#000" stroke-opacity=".25" stroke-width="3"/><path d="M168 470h408" stroke="#fff" stroke-opacity=".1" stroke-width="2.5" stroke-dasharray="5 6"/>
<rect x="152" y="392" width="62" height="156" rx="26" fill="url(#rsf)"/><rect x="528" y="392" width="62" height="156" rx="26" fill="url(#rsf)"/>
<path d="M160 404c14-8 40-8 52 0M530 404c14-8 40-8 54 0" stroke="#fff" stroke-opacity=".16" stroke-width="3" fill="none" stroke-linecap="round"/>
<rect x="174" y="542" width="14" height="22" rx="3" fill="#2a1a10"/><rect x="556" y="542" width="14" height="22" rx="3" fill="#2a1a10"/></g>
<g id="room-cushions"><g transform="rotate(-9 238 414)"><rect x="208" y="378" width="62" height="68" rx="16" fill="#d9673f"/><rect x="208" y="378" width="62" height="68" rx="16" fill="url(#rsf)"/><path d="M220 392c14 6 34 6 38 0" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/></g>
<g transform="rotate(4 360 412)"><rect x="326" y="380" width="68" height="66" rx="14" fill="url(#rk1)"/><rect x="326" y="380" width="68" height="66" rx="14" fill="url(#rsf)"/><rect x="326" y="380" width="68" height="66" rx="14" fill="none" stroke="#2f6a68" stroke-width="3"/></g>
<g transform="rotate(8 496 412)"><rect x="464" y="376" width="64" height="70" rx="16" fill="#d9673f"/><rect x="464" y="376" width="64" height="70" rx="16" fill="url(#rsf)"/><path d="M476 392c14 6 34 6 38 0" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/></g></g>
<g id="room-throw"><path d="M534 394c20-8 46-4 58 10 8 14 14 70 12 120l-60 0z" fill="url(#rk3)"/><path d="M534 394c20-8 46-4 58 10 8 14 14 70 12 120l-60 0z" fill="url(#rsf)"/><g stroke="#e7d3a8" stroke-width="2" stroke-linecap="round"><path d="M548 524v10M556 524v10M564 524v10M572 524v10M580 524v10M588 524v10M596 524v10M604 524v10"/></g></g>
<g id="room-floor"><rect y="508" width="800" height="192" fill="url(#rfl)"/><g stroke="#000" stroke-opacity=".18" stroke-width="2"><path d="M0 560h800M0 626h800"/></g></g>
<g id="room-rug"><path d="M104 700l62-112h470l60 112z" fill="#8f4a2c"/><path d="M122 692l54-96h450l52 96z" fill="#2f6a68"/><path d="M146 684l44-80h420l42 80z" fill="#e7d3a8"/><path d="M168 676l38-66h388l36 66z" fill="#a4502e"/>
<g fill="#2f6a68"><path d="M210 640l16-18 16 18-16 18z"/><path d="M270 640l16-18 16 18-16 18z"/><path d="M330 640l16-18 16 18-16 18z"/><path d="M390 640l16-18 16 18-16 18z"/><path d="M450 640l16-18 16 18-16 18z"/><path d="M510 640l16-18 16 18-16 18z"/></g><g fill="#e7d3a8"><path d="M240 640l8-9 8 9-8 9z"/><path d="M300 640l8-9 8 9-8 9z"/><path d="M360 640l8-9 8 9-8 9z"/><path d="M420 640l8-9 8 9-8 9z"/><path d="M480 640l8-9 8 9-8 9z"/></g>
<path d="M104 700l62-112h470l60 112" fill="none" stroke="#e0a85a" stroke-width="2" opacity=".6"/></g>
<g id="room-table"><ellipse cx="402" cy="602" rx="150" ry="12" fill="#000" opacity=".28"/><path d="M290 568l-8 40h12l6-40zM514 568l8 40h-12l-6-40z" fill="#5b3a20"/><rect x="262" y="548" width="280" height="22" rx="5" fill="url(#rwd)"/><rect x="262" y="548" width="280" height="5" rx="2.5" fill="#fff" opacity=".22"/><rect x="274" y="568" width="256" height="8" fill="#5b3a20"/></g>
<g id="room-tea"><ellipse cx="350" cy="548" rx="26" ry="5" fill="#e9c27c"/><ellipse cx="350" cy="546" rx="18" ry="3.2" fill="#f4d79b"/>
<path d="M336 514c3 8 6 12 4 18l-2 12c8 5 16 5 24 0l-2-12c-2-6 1-10 4-18z" fill="#b8431a"/><path d="M336 514c3 8 6 12 4 18l-2 12c8 5 16 5 24 0l-2-12c-2-6 1-10 4-18z" fill="#fff" opacity=".12"/><ellipse cx="350" cy="515" rx="14" ry="3.2" fill="#e0792a"/><path d="M341 522c1 4 0 8-1 12" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>
<path class="steam" style="--d:0s" d="M344 506c-5-8 5-10 0-18" stroke="#fff" stroke-opacity=".55" stroke-width="2.6" fill="none" stroke-linecap="round"/><path class="steam" style="--d:-1.4s" d="M356 506c-5-8 5-10 0-18" stroke="#fff" stroke-opacity=".55" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
<g id="room-bowl"><ellipse cx="456" cy="546" rx="34" ry="5" fill="#000" opacity=".25"/><circle cx="440" cy="528" r="12" fill="#e8742a"/><circle cx="462" cy="524" r="12" fill="#f0852e"/><circle cx="476" cy="532" r="11" fill="#e8742a"/><circle cx="452" cy="518" r="11" fill="#f09a3c"/><g fill="#fff" opacity=".22"><circle cx="437" cy="524" r="3"/><circle cx="459" cy="520" r="3"/></g>
<path d="M420 530h72c0 14-14 22-36 22s-36-8-36-22z" fill="#2f6a68"/><path d="M424 538h64" stroke="#e7d3a8" stroke-width="4" stroke-dasharray="6 5"/><path d="M420 530h72" stroke="#fff" stroke-opacity=".2" stroke-width="3"/></g>
<g id="room-cat"><ellipse cx="578" cy="672" rx="52" ry="8" fill="#000" opacity=".3"/><g class="cat"><ellipse cx="578" cy="654" rx="40" ry="20" fill="#e08a3c"/><ellipse cx="578" cy="648" rx="34" ry="12" fill="#f0a455" opacity=".7"/><path d="M556 640c4 8 4 18 0 28M572 636c4 8 4 20 0 32M588 636c4 8 4 20 0 32M604 642c3 7 3 16 0 24" stroke="#a65b22" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle cx="538" cy="656" r="17" fill="#e8923f"/><path d="M524 644l-2-14 12 7zM548 640l6-13 6 14z" fill="#e8923f"/><path d="M526 642l-1-8 6 4zM551 638l3-7 3 8z" fill="#f2aeb0"/><ellipse cx="540" cy="663" rx="9" ry="6" fill="#f7d9b2"/><path d="M529 654q3 3 7 0M541 654q3 3 7 0" stroke="#3a1f10" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M538 660l2 2 2-2z" fill="#c9566a"/>
<path d="M616 662c10-2 14-12 6-18-6-4-14 0-12 8" stroke="#d27a30" stroke-width="9" fill="none" stroke-linecap="round"/></g>
<g fill="none" stroke="#ffe3a6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="zz" style="--d:0s" d="M520 628h8l-8 9h8"/><path class="zz" style="--d:-1.6s" d="M510 616h6l-6 7h6"/></g></g>
<g id="room-plant" class="plant"><path d="M732 580c-30-40-34-90-8-130 10 40 12 90 8 130z" fill="#35633f"/><path d="M736 582c8-50 30-90 62-104-4 46-28 90-62 104z" fill="#3f7a4a"/><path d="M730 582c-34-22-54-60-52-96 28 18 46 58 52 96z" fill="#2b5235"/><path d="M734 584c-6-60 2-110 24-146 10 50 4 100-24 146z" fill="#4a8a54"/><path d="M732 580c-2-40-14-60-28-72" stroke="#1d3a24" stroke-width="2" fill="none"/>
<path d="M702 574h72l-8 78H710z" fill="#c9843f"/><path d="M702 574h72l-2 12h-68z" fill="#e0a85a"/><path d="M706 596h64l-2 20h-60z" fill="url(#rpl)"/><path d="M702 574h72l-8 78H710z" fill="url(#rsf)"/><ellipse cx="738" cy="656" rx="40" ry="6" fill="#000" opacity=".28"/></g>
<rect width="800" height="700" fill="url(#rvg)"/></svg>`;
};
document.addEventListener('visibilitychange', () => {
  document.documentElement.toggleAttribute('data-hidden', document.hidden);
});
