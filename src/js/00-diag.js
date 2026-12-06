// Stage 7: a small hidden log of the errors the app catches and carries on from.
// Nothing here shows during a game. Five quick taps on the version line in the About pane opens it.
var DIAG = { list: [], max: 60, taps: 0, tapT: 0 };
function diag(where, e) {
  try {
    var m = (e && (e.message || e)) || 'unknown';
    DIAG.list.push({ t: Date.now(), w: String(where || ''), m: String(m).slice(0, 180) });
    if (DIAG.list.length > DIAG.max) DIAG.list.splice(0, DIAG.list.length - DIAG.max);
  } catch (_) {}
}
function diagClock(t) {
  var d = new Date(t);
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
}
function diagText() {
  if (!DIAG.list.length) return STR('diag.empty');
  return DIAG.list
    .map(function (x) {
      return diagClock(x.t) + ' · ' + x.w + ' · ' + x.m;
    })
    .join('\n');
}
function diagTap() {
  var now = Date.now();
  DIAG.taps = now - DIAG.tapT < 1200 ? DIAG.taps + 1 : 1;
  DIAG.tapT = now;
  if (DIAG.taps >= 5) {
    DIAG.taps = 0;
    diagOpen();
  }
}
function diagOpen() {
  var rows = DIAG.list.length
    ? DIAG.list
        .slice()
        .reverse()
        .map(function (x) {
          return (
            '<div style="font-size:14px;line-height:1.6;text-align:left;direction:ltr;word-break:break-word">' +
            E(diagClock(x.t) + ' · ' + x.w + ' · ' + x.m) +
            '</div>'
          );
        })
        .join('')
    : '<p>' + STR('diag.empty') + '</p>';
  modal(
    '<h3>' + STR('diag.title') + '</h3><div style="max-height:52vh;overflow:auto;text-align:right">' +
      rows +
      '</div><div class="btns"><button class="ok" onclick="diagCopy()">' + STR('diag.copy') + '</button><button onclick="closeModal()">' + STR('settings.button.ok') + '</button></div>',
  );
}
function diagCopy() {
  try {
    navigator.clipboard.writeText(diagText());
  } catch (e) {
    diag('00-diag.js:diagCopy', e);
  }
}
