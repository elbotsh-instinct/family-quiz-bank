// PUNISHMENT WHEEL (optional, off by default). Settings > الشكل والشاشة > "عجلة العقاب".
// On the result screen it adds a button. The wheel spins with transform only, and just jumps to the result when reduce-motion is on.
const WHEEL_DEF = [
  'يقلّد صوت حيوان 10 ثواني',
  'يرقص 15 ثانية',
  'يحكي نكتة',
  'يغني مقطع من أغنية',
  'يعمل شاي أو عصير للكل',
  'يقول 3 حاجات بيحبها في الفريق التاني',
  'يقلّد حد من العيلة والكل يخمّن مين',
  'يمشي زي القطة لحد الكنبة',
  'يعد من 20 لـ 1 بسرعة من غير غلطة',
  'يقول حكمة بصوت المذيع',
];
const wheelList = () => {
  const l = Array.isArray(CFG.whl) ? CFG.whl.map((x) => String(x).trim()).filter(Boolean) : [];
  return l.length >= 2 ? l.slice(0, 12) : WHEEL_DEF;
};
const WHEEL_COL = ['#e08a6a', '#e3a857', '#79b7ab', '#b98a62', '#6aa0b5', '#c9785f'];
function wheelSVG(n) {
  const R = 150,
    a = (2 * Math.PI) / n;
  let h = '';
  for (let i = 0; i < n; i++) {
    const x1 = R * Math.sin(i * a),
      y1 = -R * Math.cos(i * a),
      x2 = R * Math.sin((i + 1) * a),
      y2 = -R * Math.cos((i + 1) * a);
    h += `<path d="M0 0L${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z" fill="${WHEEL_COL[i % WHEEL_COL.length]}" stroke="#2a211b" stroke-width="3"/>`;
  }
  return `<svg viewBox="-160 -160 320 320" class="fq-wh-svg" aria-hidden="true"><g id="whg">${h}</g><circle r="20" fill="#2a211b"/><circle r="9" fill="#e3a857"/></svg>`;
}
let WHS = { spin: false, i: -1, rot: 0 };
function wheelRender() {
  const s = S.score,
    w = s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1;
  const who = w === null ? '' : `<div class="fq-wh-who">العقاب على: ${bn(1 - w)}</div>`;
  WHS = { spin: false, i: -1, rot: 0 };
  modal(
    `<h3>عجلة العقاب</h3>${who}<div class="fq-wh-box"><div class="fq-wh-ptr" aria-hidden="true"></div>${wheelSVG(wheelList().length)}</div><div class="fq-wh-res" id="whres" aria-live="polite">دوس لفّ</div><div class="btns"><button class="ok" id="whgo" data-action="wheel.spin">لفّ</button><button data-action="wheel.close">تمام</button></div>`,
  );
}
function wheelSpin() {
  if (WHS.spin) return;
  const L = wheelList(),
    n = L.length,
    seg = 360 / n;
  WHS.spin = true;
  WHS.i = Math.floor(Math.random() * n);
  const g = document.getElementById('whg'),
    res = document.getElementById('whres'),
    go = document.getElementById('whgo');
  if (go) go.disabled = true;
  if (res) res.textContent = '...';
  // segment i is centred at (i+.5)*seg clockwise from the top; bring it under the pointer (top)
  const jitter = (Math.random() - 0.5) * seg * 0.6;
  WHS.rot += 360 * 5 + ((360 - ((WHS.i + 0.5) * seg + jitter)) % 360) - (WHS.rot % 360);
  const done = () => {
    WHS.spin = false;
    if (res) res.textContent = L[WHS.i];
    if (go) {
      go.disabled = false;
      go.textContent = 'لفّة تانية';
    }
    try {
      jingle(1);
    } catch (e) { diag('24-wheel.js:67', e); }
  };
  if (!g) return;
  if (rmOn()) {
    g.style.transform = `rotate(${WHS.rot}deg)`;
    done();
    return;
  }
  g.style.transition = 'transform 4.2s cubic-bezier(.12,.7,.1,1)';
  g.style.transform = `rotate(${WHS.rot}deg)`;
  let fired = false;
  const fin = () => {
    if (fired) return;
    fired = true;
    done();
  };
  g.addEventListener('transitionend', fin, { once: true });
  setTimeout(fin, 4600);
}
function wheelEdit() {
  modal(
    `<h3>عقوبات العجلة</h3><div class="hintx">كل سطر عقوبة (من 2 لـ 12). سيبها فاضية للعقوبات الجاهزة.</div><textarea id="whta" class="fq-wh-ta" rows="9" maxlength="900" aria-label="عقوبات العجلة">${E((Array.isArray(CFG.whl) ? CFG.whl : []).join('\n'))}</textarea><div class="btns"><button class="ok" data-action="wheel.save">احفظ</button><button data-action="modal.close">إلغاء</button></div>`,
  );
}
function wheelSave() {
  const t = document.getElementById('whta');
  const l = (t ? t.value : '')
    .split('\n')
    .map((x) => x.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);
  if (l.length === 1) {
    toast('اكتب عقوبتين على الأقل');
    return;
  }
  CFG.whl = l;
  saveCfg();
  closeModal();
  toast(l.length ? 'اتحفظت العقوبات' : 'رجعت العقوبات الجاهزة');
}

// The wheel is a mode (00c-extras.js): a flow mode, exclusive, and it changes nothing in the game, so undo
// has nothing to take back. It opens and closes through the registry, never by building its own dialog.
FQ.extras.define('wheel', {
  kind: 'flow',
  changes: 'none',
  open: () => wheelRender(),
  close: () => {
    const m = document.getElementById('md');
    if (m && m.querySelector('.fq-wh-box')) m.remove();
  },
});
function wheelOpen() {
  FQ.extras.open('wheel');
}
// The wheel's own buttons, through the action registry (00b-actions.js). The names are registered once, in
// the file that owns the screen, and a second registration throws instead of silently replacing this one.
FQ.act('wheel.spin', () => wheelSpin());
FQ.act('wheel.save', () => wheelSave());
FQ.act('wheel.close', () => FQ.extras.close('wheel'));
