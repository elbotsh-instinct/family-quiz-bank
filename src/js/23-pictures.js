// PICTURE QUESTIONS
// A question can carry imgs: ["fl/eg", ...] (picture ids), ialt: ["description", ...] and ops: ["+", "-"].
// Pictures are normal files in img/ next to index.html. img/index.json maps each id to its file:
//   {"fl/eg":"fl/eg.svg","lm/eiffel":"lm/eiffel.webp","rb/leaf_0":"rb/leaf_0.webp"}
// The game keeps each file in the browser's Cache API ("fq-img") so pictures work offline after the first load.
// A missing picture shows its description in a box, so nothing breaks.
const PIC = { idx: null, urls: {}, busy: {}, tried: false, at: 0, cache: 'fq-img' };
async function picFetch(url, asJson) {
  let c = null;
  try {
    c = await caches.open(PIC.cache);
  } catch (e) {}
  let r = null;
  try {
    r = await fetch(url);
    if (r && r.ok) {
      if (c) c.put(url, r.clone()).catch(() => {});
    } else r = null;
  } catch (e) {
    r = null;
  }
  if (!r && c) r = await c.match(url);
  if (!r) throw 0;
  return asJson ? r.json() : r.blob();
}
async function picIndex() {
  if (PIC.idx) return PIC.idx;
  if (PIC.tried && Date.now() - PIC.at < 20000) return null; // after a failed try, ask again later
  PIC.tried = true;
  PIC.at = Date.now();
  try {
    PIC.idx = await picFetch('img/index.json', true);
  } catch (e) {
    PIC.idx = null;
  }
  return PIC.idx;
}
// A question with pictures is only dealt when every picture is listed in img/index.json (so none shows "unavailable").
function picReady(q) {
  if (!q || !q.imgs || !q.imgs.length) return true;
  const ix = PIC.idx;
  return !!ix && q.imgs.every((id) => !!ix[id]);
}
async function picGet(id) {
  if (PIC.urls[id]) return PIC.urls[id];
  if (PIC.busy[id]) return PIC.busy[id];
  PIC.busy[id] = (async () => {
    const ix = await picIndex();
    if (!ix || !ix[id]) throw 0;
    const b = await picFetch('img/' + ix[id]);
    return (PIC.urls[id] = URL.createObjectURL(b));
  })();
  try {
    return await PIC.busy[id];
  } catch (e) {
    delete PIC.busy[id];
    throw e;
  }
}
// Portrait pictures (a tall tower) get a taller box; decided from the loaded image size, not from the file name.
function picFit(el) {
  try {
    el.classList.toggle('tall', el.naturalHeight > el.naturalWidth * 1.2);
  } catch (e) {}
}
function picErr(el) {
  const d = document.createElement('div');
  d.className = 'pic nopic';
  d.textContent = 'صورة غير متاحة'; // never show the description: it can hold the answer
  d.setAttribute('role', 'img');
  el.replaceWith(d);
}
function picNeed(ids) {
  ids.forEach((id) =>
    picGet(id).then(
      (u) =>
        document.querySelectorAll('img[data-pid="' + id + '"]').forEach((e) => {
          e.src = u;
        }),
      () =>
        document.querySelectorAll('img[data-pid="' + id + '"]').forEach((e) => picErr(e)),
    ),
  );
}
// HTML for the pictures of one question. Fills in the pictures a moment later if they are not ready.
function qPics(q) {
  if (!q || !q.imgs || !q.imgs.length) return '';
  const need = [];
  const one = q.imgs.length === 1;
  const parts = q.imgs.map((id, i) => {
    const alt = E((q.ialt && q.ialt[i]) || '');
    const u = PIC.urls[id];
    if (!u) need.push(id);
    const op = i > 0 ? `<span class="pop" aria-hidden="true">${E((q.ops && q.ops[i - 1]) || (q.ops && q.ops.length ? '' : '+'))}</span>` : '';
    return `${op}<img class="pic" data-pid="${E(id)}" alt="${alt}" ${u ? `src="${u}"` : ''} draggable="false" onload="picFit(this)" onerror="picErr(this)">`;
  });
  setTimeout(() => picNeed(need), 0);
  return `<div class="pics ${one ? 'one' : 'multi'} n${q.imgs.length}">${parts.join('')}</div>`;
}
// Keep every picture of the loaded bank on the device (quietly, a few at a time, only when online).
async function picKeepAll() {
  if (!navigator.onLine) return;
  const ix = await picIndex();
  if (!ix) return;
  const ids = Object.keys(ix).filter((k) => !PIC.urls[k]);
  let i = 0;
  const w = async () => {
    while (i < ids.length) {
      const id = ids[i++];
      try {
        await picGet(id);
      } catch (e) {}
    }
  };
  await Promise.all([w(), w(), w()]);
}
window.addEventListener('online', () => {
  PIC.tried = false;
  picIndex().then((ix) => {
    if (ix) picKeepAll();
  });
});
picIndex();
setTimeout(() => {
  picIndex().then((ix) => {
    if (ix) picKeepAll();
  });
}, 4000);
