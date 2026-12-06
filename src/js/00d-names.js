// MODE NAMES: the one place a mode's name, subtitle and one-line description are written. Everything that
// shows a mode (home card, gate, rules, history, errors) reads them with FQ.modeName(id) and friends.
// Rule: no digit in a blurb. A number that is needed elsewhere is counted from the data, not typed here.
(() => {
  const FQ = window.FQ || (window.FQ = {});
  FQ.names = Object.freeze({
    modes: Object.freeze({
      board: Object.freeze({ name: 'الطاولة', sub: 'أسئلة عامة', blurb: 'لكل العيلة' }),
      ml: Object.freeze({ name: 'المليونير', sub: 'من سيربح المليون', blurb: 'من السهل للمستحيل' }),
      mini: Object.freeze({ name: 'مينيجيمز', sub: 'ألعاب سريعة', blurb: 'ألعاب صغيرة' }),
    }),
    reserved: Object.freeze(['المراهنة', 'الكنز', 'العدّاد']),
    terms: Object.freeze({ mode: 'طور', modes: 'أطوار' }),
  });
  const one = (id) => FQ.names.modes[String(id)] || null;
  FQ.modeName = (id) => (one(id) ? one(id).name : '');
  FQ.modeSub = (id) => (one(id) ? one(id).sub : '');
  FQ.modeBlurb = (id) => (one(id) ? one(id).blurb : '');
  FQ.term = (k) => FQ.names.terms[k] || '';
})();
