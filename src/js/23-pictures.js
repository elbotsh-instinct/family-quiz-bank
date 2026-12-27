// PICTURE QUESTIONS
// A question can carry imgs: ["fl/eg", ...] (picture ids), ialt: ["description", ...] (kept in the bank, never shown) and ops: ["+", "-"].
// Pictures are normal files in img/ next to index.html. img/index.json maps each id to its file:
//   {"fl/eg":"fl/eg.svg","lm/eiffel":"lm/eiffel.webp","rb/leaf_0":"rb/leaf_0.webp"}
// The game keeps each file in the browser's Cache API ("fq-img") so pictures work offline after the first load.
// A missing picture shows its description in a box, so nothing breaks.
async function picFetch(url, asJson) {
  let c = null;
  try {
    c = await caches.open(PIC.cache);
  } catch (e) { diag('23-pictures.js:12', e); }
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
  if (!r) throw new Error('no response: ' + url);
  return asJson ? r.json() : r.blob();
}
// 9.57: one load at a time, and everybody waits for that same load. Two callers ask at once on a picture screen
// (the render and the warm-up, or two pictures of one question), and before this the second one was handed null
// while the first was still fetching, threw, and the picture became a permanent "unavailable" box. That is exactly
// what a reload in the middle of a picture question showed.
async function picIndex() {
  if (PIC.idx) return PIC.idx;
  if (PIC.idxP) return PIC.idxP;                              // a load is in flight: wait for it, never null
  if (PIC.tried && Date.now() - PIC.at < 20000) return null;  // after a failed try, ask again later
  PIC.tried = true;
  PIC.at = Date.now();
  PIC.idxP = (async () => {
    try {
      PIC.idx = await picFetch('img/index.json', true);
    } catch (e) {
      PIC.idx = null;
    } finally {
      PIC.idxP = null;
    }
    return PIC.idx;
  })();
  return PIC.idxP;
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
// 9.57: picFitRetry was called from picFit and from qPics but had never been written, so every picture load threw a
// ReferenceError (one inside a try, one inside a bare setTimeout). Nothing is shrunk any more since 9.55, so the retry
// has one job: give the tall class to pictures whose size arrived after they were drawn.
function picFitRetry() {
  try {
    document.querySelectorAll('.pics img.pic').forEach((el) => {
      if (el.complete && el.naturalWidth) el.classList.toggle('tall', el.naturalHeight > el.naturalWidth * 1.2);
    });
  } catch (e) { diag('23-pictures.js:picFitRetry', e); }
}
// 1105: THE CARD SIZES A PICTURE FROM THE PICTURE, SO THE PICTURE HAS TO BE IN HAND BEFORE THE CARD IS PAINTED.
// fitRoad() reads the picture box's rendered height and compares it with the room the card has; that comparison is only
// worth anything if the box already holds the real picture. qPics() paints the markup synchronously, so the picture is
// decoded here first, from the blob URL the preload already fetched - the same shape as the flip sprite's preload. A row
// whose bytes are in memory then paints at its natural size in the first layout pass, and the fit's first number is the
// final one. PIC.nat keeps the size so a later pass (and the reservation on a late arrival) can use it without asking
// the DOM again.
function picPrime(ids) {
  try {
    (ids || []).forEach((id) => {
      const u = PIC.urls[id];
      if (!u) return;
      const im = new Image();
      const done = () => { if (im.naturalWidth && im.naturalHeight) PIC.nat[id] = { w: im.naturalWidth, h: im.naturalHeight }; };
      im.onload = done;
      im.src = u;
      if (im.complete) done();
      if (im.decode) im.decode().then(done, () => {});
    });
  } catch (e) { diag('23-pictures.js:picPrime', e); }
}
// Portrait pictures (a tall tower) get a taller box; decided from the loaded image size, not from the file name.
function picFit(el) {
  try {
    if (el.naturalWidth && el.naturalHeight && el.dataset && el.dataset.pid) PIC.nat[el.dataset.pid] = { w: el.naturalWidth, h: el.naturalHeight };
    el.classList.toggle('tall', el.naturalHeight > el.naturalWidth * 1.2);
    picFitRetry();
    chipHeal(el);
    // 9.60: a picture that arrives after the card was laid out changes the room the card has, so the card's
    // decision about that picture is taken again here, not only at render time.
    if (typeof fitCard === 'function') fitCard();
    // 1105: A PICTURE THAT LANDS AFTER THE ROAD'S RE-MEASURE LOOP HAS STOPPED STILL HAS TO BE SIZED. The loop runs twelve
    // passes in the first 1.5 s; a slow picture can land after that, and until now nothing re-fitted the road, so the card
    // grew and scrolled with the cue never re-drawn. The road publishes its own re-fit for exactly this case.
    // The immediate call is the one that usually lands: by onload the image has its natural size and the layout is one
    // pass behind. The timer covers the pass that has not happened yet - measured on 1105 at 320x568, the immediate refit
    // read the box before the picture had taken its space and decided there was nothing to give back, so the row stayed
    // uncapped and 39 px past the port.
    if (typeof window !== 'undefined' && typeof window.FQROAD_REFIT === 'function' && el.closest && el.closest('.fq-road')) {
      try { window.FQROAD_REFIT(); } catch (e) { diag('23-pictures.js:road-refit', e); }
      setTimeout(() => { try { window.FQROAD_REFIT(); } catch (e) { diag('23-pictures.js:road-refit', e); } }, 80);
    }
    setTimeout(picReach, 400);
  } catch (e) { diag('23-pictures.js:65', e); }
}
// 9.55: the card scrolls inside itself and stops above the action bar (see 42-question-r4.css), so a picture no longer
// has to be shrunk to 120 px to keep the help buttons clear of the bar. What is left here: the side-by-side layout on wide
// screens, and clearing any size an older run set on the picture, text or help row.
function picFitView() {
  try {
    const ps = document.querySelectorAll('.pics .pic');
    const qEl = document.querySelector('.q');
    // 9.95 build 1002+: picside is the 9.24 layout (card as a wrapping row, picture beside the text). The 9.60 stage
    // makes the card a column whose last row is the action bar, and in a column the old row layout turned the bar into
    // a 224 px column on the left that sat under the card's own clip (x 29 against a card edge of 90 at 1280, x -48 at
    // 1600), so «غلط» could not be tapped. The class was only ever set from this resize handler, never at first layout,
    // so a fresh load was fine and any later resize (a window drag, fullscreen, a rotation) latched it on. With the
    // stage active the class stays off, which is the layout every first draw already has.
    if (qEl) qEl.classList.toggle('picside', ps.length > 0 && window.innerWidth >= 1100 && !document.documentElement.classList.contains('fq-lay'));
    ps.forEach((e) => (e.style.maxHeight = ''));
    const qt = document.querySelector('.q .qtext');
    // 9.63: the question text's size belongs to fitCard now, because a long question shrinks its own text before the
    // card is allowed to scroll. This used to clear that size, and it runs 150 and 450 ms after every resize, so it
    // put the text back at its natural size with the card already overflowing and nothing re-fitted it afterwards.
    if (qt) qt.style.removeProperty('min-height');
    const row = document.querySelector('.q .lfrow');
    if (row) row.style.marginTop = '';
    // the picture changed the room the card has, so the card's own decision is taken again on the settled layout
    if (typeof fitCard === 'function') fitCard();
    if (typeof qScrollCue === 'function') qScrollCue();
  } catch (e) { diag('23-pictures.js:122', e); }
}
// 9.95 build 1007: THE ASSERTION BEHIND THE picthumb RULE, REWRITTEN SO IT CAN FAIL.
// The first version returned true whenever it could not find a row, and it asked only whether the row was tall or the chip
// was big - so a row that was tall but drew nothing passed, and so did a question it could not find at all. Tried in the
// state it exists to catch it reported green, which is worse than having no guard. This version asks the two questions the
// player's eye asks: is the picture actually drawn on the card, or is there a chip big enough to tap? Both are checked on
// the elements themselves (display, and their own rect), not on their parent's height. It returns false and writes one
// diagnostic line naming the sizes when neither is true.
function picReach() {
  try {
    const q = document.querySelector("html[data-view='q'] .q.q2");
    if (!q) return true; // no question on screen: nothing to reach
    const row = q.querySelector('.pics');
    if (!row) return true; // this question carries no picture
    const pic = row.querySelector('.pic');
    const tap = q.querySelector('.pictap');
    const shown = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
      const b = el.getBoundingClientRect();
      return { w: b.width, h: b.height, rh: row.getBoundingClientRect().height };
    };
    const p = shown(pic);
    const t = shown(tap);
    // the picture is drawn: the row it sits in is tall enough to be a picture row and the picture itself has a size
    const picOk = !!p && p.rh >= 40 && p.w >= 8 && p.h >= 8;
    // or the chip is the way in, at the 44 px touch floor in both directions
    const chipOk = !!t && t.w >= 44 && t.h >= 44;
    if (picOk || chipOk) return true;
    diag(
      '23-pictures.js:picReach',
      'picture unreachable at ' + innerWidth + 'x' + innerHeight +
        ': row ' + Math.round((p || t || { rh: row.getBoundingClientRect().height }).rh) +
        ' px, picture ' + (p ? Math.round(p.w) + 'x' + Math.round(p.h) : 'absent') +
        ', chip ' + (t ? Math.round(t.w) + 'x' + Math.round(t.h) : 'absent') +
        ', class "' + q.className + '"'
    );
    return false;
  } catch (e) {
    diag('23-pictures.js:picReach', e);
    return true;
  }
}
window.addEventListener('resize', () => { setTimeout(picFitView, 150); setTimeout(picFitView, 450); setTimeout(picReach, 700); });
function picErr(el) {
  const d = document.createElement('div');
  d.className = 'pic nopic';
  d.textContent = STR('pictures.unavailable'); // never show the description: it can hold the answer
  d.setAttribute('role', 'img');
  // 9.57: remember which picture the box stands for, so a picture that arrives later replaces the box instead of
  // leaving a dead placeholder on the screen for the rest of the question.
  if (el.dataset && el.dataset.pid) d.dataset.pid = el.dataset.pid;
  el.replaceWith(d);
}
function picNeed(ids) {
  ids.forEach((id) =>
    picGet(id).then(
      (u) => {
        document.querySelectorAll('img[data-pid="' + id + '"]').forEach((e) => {
          e.src = u;
        });
        // a placeholder drawn before the picture arrived gives way to the picture
        document.querySelectorAll('.nopic[data-pid="' + id + '"]').forEach((d) => {
          const im = document.createElement('img');
          im.className = 'pic';
          im.dataset.pid = id;
          im.alt = STR('pictures.label');
          im.src = u;
          im.draggable = false;
          im.onload = () => picFit(im);
          im.onerror = () => picErr(im);
          d.replaceWith(im);
        });
      },
      () => {
        document.querySelectorAll('img[data-pid="' + id + '"]').forEach((e) => picErr(e));
        document.querySelectorAll('.nopic.loading[data-pid="' + id + '"]').forEach((d) => {
          d.classList.remove('loading');
          d.textContent = STR('pictures.unavailable');
        });
      },
    ),
  );
}
// HTML for the pictures of one question. Fills in the pictures a moment later if they are not ready.
// 9.69: the chip's thumbnail. The chip is drawn before the picture is loaded, so it starts with no src and is hidden
// by css until there is one; this copies the url from the picture the row loaded. Nothing else about the chip moves.
function chipThumb() {
  try {
    const t = document.querySelector('.q.q2 .pictap .pthmb');
    if (!t || t.getAttribute('src')) return false;
    // 9.86: only when the row is showing a thumbnail instead of the picture. With the row drawn full the chip would
    // carry a second copy of the same url, and the board asked for 9 pictures twice: 186 requests for 24 pictures,
    // which is a player's data. In the picthumb state the row's copy is the small one and the chip's is the way in.
    const qq = document.querySelector('.q.q2');
    const rowImg = qq ? qq.querySelector('img.pic') : null;
    const rowShowsIt = !!rowImg && !qq.classList.contains('picthumb') && rowImg.getBoundingClientRect().width > 1;
    if (rowShowsIt) return false;
    const p = document.querySelector('.q.q2 img.pic');
    if (p && p.src) { t.setAttribute('src', p.src); return true; }
  } catch (e) { diag('23-pictures.js:chipThumb', e); }
  return false;
}
// 9.73: a picture that lands after the card was drawn still upgrades the chip. chipThumb used to be called once, in the
// setTimeout right after the draw, so a slow picture left the chip with no thumbnail for the rest of the question.
// Two guards, because this runs inside a load event and fitCard can lay the page out again: once per picture, and the
// re-fit only when the chip actually changed state (chipThumb returns true only when it set a src).
function chipHeal(el) {
  try {
    if (!el || el.dataset.chiphealed) return;
    el.dataset.chiphealed = '1';
    if (chipThumb() && typeof fitCard === 'function') fitCard();
  } catch (e) { diag('23-pictures.js:chipHeal', e); }
}
// THE ROUND'S PICTURES ARE FETCHED WHEN THE BOARD OPENS, not when a picture question is dealt. A cold device used to
// start the download at the moment the question appeared, with the clock already running, and a 60-second question
// could be lost to a picture that had not arrived. The ids come from the bank the game is already holding and the
// categories the round was set up with, so finding them costs nothing.
// 1086: the board's own preload as a promise, so every other picture path can wait for it instead of racing it.
function boardWarmDone() {
  const p = typeof PIC !== 'undefined' && PIC ? PIC.boardWarm : null;
  return p && typeof p.then === 'function' ? p : Promise.resolve();
}
function picWarm() {
  try {
    if (typeof BB === 'undefined' || !BB.snap || !BB.snap.cats) return;
    const cats = (typeof S !== 'undefined' && S.cfg && S.cfg.cats) || [];
    if (!cats.length) return;
    const names = cats.map((i) => (typeof CATS !== 'undefined' ? CATS[i] : null)).filter(Boolean);
    if (!names.length) return;
    const ids = new Set();
    BB.snap.cats.forEach((cat) => {
      const nm = typeof CAL === 'function' ? CAL(cat.name) : cat.name;
      if (names.indexOf(nm) < 0) return;
      ['easy', 'medium', 'hard'].forEach((t) => (cat[t] || []).forEach((q) => (q.imgs || []).forEach((id) => ids.add(String(id)))));
    });
    if (!ids.size) return;
    // once per set of pictures: the board draws again after every pick, and each draw used to start another two-at-a-time
    // loop over the same list, so the queue multiplied itself (three flags started at the same instant on a cold device)
    const key = [...ids].sort().join(',');
    if (PIC.warmKey === key) return;
    PIC.warmKey = key;
    picIndex().then(async (ix) => {
      if (!ix) { PIC.warmKey = null; return; } // no index yet: the next draw tries again
      // 1086: the round's warm-up covers every picture of the configured categories, which is a superset of the board's.
      // Starting it beside the board's preload asked for the same pictures twice and put non-board ones in front of the
      // board's, so it waits for the board's preload now.
      await boardWarmDone();
      const list = [...ids].filter((id) => ix[id] && !PIC.urls[id]);
      if (!list.length) return;
      // Two at a time, and none at all while a dealt question is still waiting for its own pictures. The browser
      // allows about six connections to one host; four warm downloads plus the question's two used to queue the
      // question behind flags it did not need (5 to 33 s each on a slow link).
      let i = 0;
      const next = () => {
        if (i >= list.length) return;
        if (PIC.urgent > 0) return void setTimeout(next, 300);
        const id = list[i++];
        picGet(id).then(next, next);
      };
      for (let k = 0; k < 2; k++) next();
    });
  } catch (e) { diag('23-pictures.js:picWarm', e); }
}
function qPics(q) {
  if (!q || !q.imgs || !q.imgs.length) return '';
  const need = [];
  const one = q.imgs.length === 1;
  const parts = q.imgs.map((id, i) => {
    // never the bank's ialt: for flags, places and word pictures it is the answer itself
    const alt = one ? STR('pictures.question_label') : STR('pictures.prefix') + (i + 1);
    const u = PIC.urls[id];
    if (!u) need.push(id);
    const op = i > 0 ? `<span class="pop" aria-hidden="true">${E((q.ops && q.ops[i - 1]) || (q.ops && q.ops.length ? '' : '+'))}</span>` : '';
    // NO SRC, NO <img>: an image element without a source is a broken-image icon and its alt text, which reads as a
    // damaged game. Until the picture is in hand the cell is the same box with nothing in it, and picNeed swaps the
    // picture in when it lands - or turns the box into the unavailable one if it never does.
    if (!u) return `${op}<div class="pic nopic loading" data-pid="${E(id)}" role="img" aria-label="${E(alt)}"></div>`;
    return `${op}<img class="pic" data-pid="${E(id)}" alt="${alt}" src="${u}" draggable="false" onload="picFit(this)" onerror="picErr(this)">`;
  });
  setTimeout(() => {
    // the question on screen comes first: the warm-up stands still until its pictures are in hand
    if (need.length) {
      PIC.urgent = (PIC.urgent || 0) + 1;
      Promise.allSettled(need.map((id) => picGet(id))).then(() => { PIC.urgent = Math.max(0, (PIC.urgent || 1) - 1); });
    }
    picNeed(need);
    picFitRetry();
    chipThumb();
  }, 0);
  return `<div class="pics ${one ? 'one' : 'multi'} n${q.imgs.length}">${parts.join('')}</div>`;
}
// 9.60: the chip's tap. The picture opens over the page at full size, and a tap anywhere closes it. Nothing in
// the game state is touched, so the question is exactly as it was underneath.
function picZoom(btn) {
  try {
    const pid = btn && btn.dataset ? btn.dataset.pid : '';
    // 9.91: every picture the page painted, not only the ones on the main question card. The road paints its pictures
    // through qPics() into .fq-road-pics, so the markup is the same img.pic but it is not inside .q.q2, and this
    // selector found nothing there: the tap was received and the overlay never opened. Widened, nothing else changes.
    const pics = Array.prototype.slice.call(document.querySelectorAll('.q.q2 img.pic, .fq-road img.pic'));
    const srcs = pics.map((i) => i.src).filter(Boolean);
    if (!srcs.length) return;
    // 9.60: a question can carry more than one picture, and at a short stage they all leave the card behind one
    // chip, so the overlay shows every one of them: the tapped picture first, the rest under it, and the overlay
    // scrolls. With one picture this is exactly what it was.
    const first = Math.max(0, pics.findIndex((i) => i.dataset && i.dataset.pid === pid));
    if (first > 0) srcs.unshift(srcs.splice(first, 1)[0]);
    document.querySelectorAll('.picoz').forEach((e) => e.remove());
    const oz = document.createElement('div');
    oz.className = 'picoz';
    oz.setAttribute('role', 'dialog');
    oz.setAttribute('aria-label', STR('pictures.question_label'));
    srcs.forEach((src, k) => {
      const im = document.createElement('img');
      im.src = src;
      im.alt = k === 0 ? (pics[first] && pics[first].alt) || '' : '';
      oz.appendChild(im);
    });
    oz.onclick = () => oz.remove();
    // 9.69: an explicit close. A tap anywhere closed the overlay already, but the only way to know that is to guess
    // it: a grandparent holding the tablet sees a picture and no way out. The button is 48x48 with a 44 px minimum,
    // sits in the overlay's corner, and its tap stops at the button so it closes the same way a backdrop tap does.
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'picozx';
    x.setAttribute('aria-label', STR('mini.header.close'));
    x.title = STR('mini.header.close');
    x.textContent = '✕';
    x.onclick = (ev) => {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      oz.remove();
    };
    oz.appendChild(x);
    document.body.appendChild(oz);
  } catch (e) {}
}
// 9.60: the chip is wired once, here, and not with an inline handler on the button: the gate's baseline treats
// a new inline handler as a new handler. The listener sits on the document, so a re-rendered board needs no
// rewiring and a tap on the chip opens the picture exactly as the inline call did.
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('.pictap') || e.target.closest('.q.q2 .pics.one img.pic, .fq-road .pics img.pic') : null;
  if (!b) return;
  e.preventDefault();
  picZoom(b);
}, true);
// 9.55: fetch the pictures of the board that was just dealt, now, while the players are still on the setup
// screens, instead of when the question opens (a question used to open on a broken-image icon for 3 s).
// Main questions first, then alternates; four at a time; only when online. Nothing waits for it.
function picWarmBoard() {
  try {
    if (!navigator.onLine || !S.bank) return;
    const ids = [],
      seen = {};
    const add = (q) => ((q && q.imgs) || []).forEach((id) => { if (!seen[id] && !PIC.urls[id]) { seen[id] = 1; ids.push(id); } });
    for (const pass of [0, 1])
      for (let t = 0; t < 2; t++)
        for (const c of ACT())
          for (let d = 0; d < NR(); d++) {
            const q = S.bank[t] && S.bank[t][c] && S.bank[t][c][d];
            add(pass ? q && q.alt : q);
          }
    let i = 0;
    const w = async () => {
      while (i < ids.length) {
        try {
          await picGet(ids[i++]);
        } catch (e) { diag('23-pictures.js:warm', e); }
      }
    };
    const warm = Promise.all([w(), w(), w(), w()]);
    PIC.boardWarm = warm;
    // 1086: the bank-wide hint table is CPU work over every row of the bank. It used to be built inside the first hint
    // render, which on a cold board lands while the pictures are still downloading, and it is the second thing this
    // file's own comment records as having delayed the preload (1057). It runs on the preload's completion instead.
    warm.then(() => {
      try { if (typeof hintDfWarm === 'function') hintDfWarm(); } catch (e) { diag('23-pictures.js:warmdf', e); }
    });
    return warm;
  } catch (e) { diag('23-pictures.js:warm0', e); }
}
// Keep every picture of the loaded bank on the device (quietly, a few at a time, only when online).
async function picKeepAll() {
  if (!navigator.onLine) return;
  // 1086: this pass covers every picture in the bank and used to start on its own 4 s timer with three workers, so on a
  // cold board it raced the board's four: the board's own pictures arrived interleaved with pictures no question on
  // that board uses. That is extra network on the phones the family plays on, and the board's pictures are the ones a
  // question needs first, so this pass waits for the board's preload now.
  await boardWarmDone();
  const ix = await picIndex();
  if (!ix) return;
  const ids = Object.keys(ix).filter((k) => !PIC.urls[k]);
  let i = 0;
  const w = async () => {
    while (i < ids.length) {
      const id = ids[i++];
      try {
        await picGet(id);
      } catch (e) { diag('23-pictures.js:174 ' + id, e); }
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
