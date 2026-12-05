// ROOM LAYERS
// Alternative room style: the SVG room (21-room-scene.js) is the default and the fallback.
// If a pack of element images exists (room/pack.json), each layer image replaces its SVG group.
// Pack format: { "v":1, "layers": { "cat": { "src":"room/cat.png" or data URI, "x":..,"y":..,"w":..,"h":.. }, ... } }
// x, y, w, h are in the room's 800x700 space. If left out, ROOMLAY below is used.
// key: "green" (default) or "magenta". trim:false keeps the whole picture canvas (use it with full-canvas layer images).
// Images are drawn on solid green (#00ff00 style). The green is keyed out here, once, and cached.
// The pack and its pictures are kept in the browser's Cache API (picFetch in 23-pictures.js) for offline use.
const ROOMLAY = {
  wall: [0, 0, 800, 700],
  window: [104, 98, 228, 230],
  curtains: [88, 88, 260, 262],
  art: [352, 100, 150, 100],
  clock: [562, 102, 96, 96],
  shelf: [630,186,150,110],
  lamp: [583, 292, 114, 320],
  armchair: [24,440,160,150],
  sofa: [196,370,400,190],
  cushions: [236,370,300,80],
  throw: [530, 390, 76, 140],
  rug: [104, 588, 692, 112],
  table: [262, 540, 280, 72],
  tea: [326, 500, 44, 48],
  bowl: [420, 505, 70, 45],
  cat: [510, 580, 132, 81],
  plant: [650, 418, 161, 190],
};
const ROOM = { ok: false, loading: false, pack: null, urls: {}, tried: false };
// Make a key-colour picture transparent. key: "green" (#00FF00, default) or "magenta" (#FF00FF).
// Soft edge, key colour spill removed from edge pixels, then the picture is cropped to what is left (unless trim is false).
function roomKey(img, key, trim) {
  if (key === 'none') return img.src;
  const K = key === 'magenta' ? [255, 0, 255] : [0, 255, 0];
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  let x0 = c.width,
    y0 = c.height,
    x1 = 0,
    y1 = 0;
  for (let i = 0; i < p.length; i += 4) {
    const dr = p[i] - K[0],
      dg = p[i + 1] - K[1],
      db = p[i + 2] - K[2];
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    let a = 255;
    if (dist < 95) a = 0;
    else if (dist < 150) {
      a = Math.round((255 * (dist - 95)) / 55);
      // edge pixel: pull the key colour out of it
      if (K[1]) p[i + 1] = Math.min(p[i + 1], Math.max(p[i], p[i + 2]) + 10);
      else {
        p[i] = Math.min(p[i], p[i + 1] + 10);
        p[i + 2] = Math.min(p[i + 2], p[i + 1] + 10);
      }
    }
    p[i + 3] = a;
    if (a > 40) {
      const px = (i / 4) % c.width,
        py = ((i / 4) / c.width) | 0;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
  }
  x.putImageData(d, 0, 0);
  if (trim === false || x1 <= x0 || y1 <= y0) return c.toDataURL('image/png');
  const o = document.createElement('canvas');
  o.width = x1 - x0 + 1;
  o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
function roomLoadImg(src) {
  return new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });
}
async function roomLoad(retry) {
  if (ROOM.ok) return true;
  if (ROOM.tried && !retry) return ROOM.ok;
  ROOM.tried = true;
  ROOM.loading = true;
  if (typeof sxRoomRefresh === 'function') sxRoomRefresh();
  try {
    const pk = await picFetch('room/pack.json', true);
    if (!pk || !pk.layers) throw new Error('room pack has no layers');
    ROOM.pack = pk;
    for (const id of Object.keys(pk.layers)) {
      if (!ROOMLAY[id]) continue;
      try {
        const sc = pk.layers[id].src;
        const u = /^data:/.test(sc) ? sc : URL.createObjectURL(await picFetch(sc));
        ROOM.urls[id] = roomKey(await roomLoadImg(u), pk.layers[id].key, pk.layers[id].trim);
      } catch (e) { diag('22-room-layers.js:100 ' + id, e); }
    }
    ROOM.ok = Object.keys(ROOM.urls).length > 0;
    ROOM.loading = false;
    if (typeof sxRoomRefresh === 'function') sxRoomRefresh();
  } catch (e) {
    ROOM.loading = false;
    if (typeof sxRoomRefresh === 'function') sxRoomRefresh();
    diag('22-room-layers.js:103', e);
    // one more try a moment later: the first load can fail while the network is still waking up,
    // and without it the room stays drawn for the rest of the session
    if (!retry) {
      setTimeout(() => {
        roomLoad(1).then((ok) => {
          if (typeof sxRoomRefresh === 'function') sxRoomRefresh();
          if (ok && CFG.room === 'img') {
            const h = document.getElementById('home');
            if (h) roomApply(h);
          }
        });
      }, 2500);
    }
  }
  return ROOM.ok;
}
// Replace SVG groups with pictures. Groups without a picture stay as drawn.
function roomApply(root) {
  const svg = (root || document).querySelector('.hscene');
  if (!svg || CFG.room !== 'img' || !ROOM.ok) return;
  for (const id of Object.keys(ROOM.urls)) {
    const g = svg.querySelector('#room-' + id);
    if (!g) continue;
    if (id === 'wall') {
      // the empty room picture replaces the wall, baseboard and floor; the frieze strip stays on top
      const NS0 = 'http://www.w3.org/2000/svg';
      const keepF = [...g.querySelectorAll('rect')].filter((q) => +q.getAttribute('y') >= 260 && +q.getAttribute('y') <= 290);
      while (g.firstChild) g.removeChild(g.firstChild);
      const bi = document.createElementNS(NS0, 'image');
      bi.setAttribute('href', ROOM.urls.wall);
      ['x', 'y'].forEach((a) => bi.setAttribute(a, 0));
      bi.setAttribute('width', 800);
      bi.setAttribute('height', 700);
      bi.setAttribute('preserveAspectRatio', 'xMidYMax slice');
      g.appendChild(bi);
      if (ROOM.pack.layers.wall.frieze !== false) keepF.forEach((q) => g.appendChild(q));
      const fl = svg.querySelector('#room-floor');
      if (fl) while (fl.firstChild) fl.removeChild(fl.firstChild);
      continue;
    }
    const L = ROOM.pack.layers[id];
    const r = [L.x, L.y, L.w, L.h].every((v) => typeof v === 'number') ? [L.x, L.y, L.w, L.h] : ROOMLAY[id];
    const keep = [...g.querySelectorAll('.glow,.steam,.zz,.hand')];
    while (g.firstChild) g.removeChild(g.firstChild);
    const NS = 'http://www.w3.org/2000/svg';
    const im = document.createElementNS(NS, 'image');
    im.setAttribute('href', ROOM.urls[id]);
    im.setAttribute('x', r[0]);
    im.setAttribute('y', r[1]);
    im.setAttribute('width', r[2]);
    im.setAttribute('height', r[3]);
    im.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (id === 'cat') {
      const w = document.createElementNS(NS, 'g');
      w.setAttribute('class', 'cat');
      w.appendChild(im);
      g.appendChild(w);
    } else g.appendChild(im);
    keep.forEach((k) => g.appendChild(k));
  }
  roomGrade(svg);
}
// Evening grade: one warm colour pass over the whole scene, contact shadows, lamp light and a soft vignette.
// Drawn once per scene on top of the pictures. Static (no animation). Only used with the image room.
const ROOMSH = {
  sofa: [394, 566, 215, 13, 0.34],
  armchair: [104, 592, 82, 9, 0.32],
  table: [402, 610, 140, 9, 0.3],
  rug: [450, 696, 300, 12, 0.18],
  cat: [576, 658, 70, 8, 0.3],
  plant: [730, 604, 72, 9, 0.32],
  lamp: [640, 608, 52, 8, 0.32],
};
function roomGrade(svg) {
  if (svg.querySelector('#room-amb') || !ROOM.urls.wall) return;
  const NS = 'http://www.w3.org/2000/svg';
  // contact shadows go under each picture, inside its own group so layer order stays right
  for (const id of Object.keys(ROOMSH)) {
    const g = svg.querySelector('#room-' + id);
    if (!g || !ROOM.urls[id]) continue;
    const [cx, cy, rx, ry, o] = ROOMSH[id];
    const e = document.createElementNS(NS, 'ellipse');
    e.setAttribute('class', 'rsh');
    e.setAttribute('cx', cx);
    e.setAttribute('cy', cy);
    e.setAttribute('rx', rx);
    e.setAttribute('ry', ry);
    e.setAttribute('fill', '#1d0f05');
    e.setAttribute('opacity', o);
    e.setAttribute('filter', 'url(#rsblur)');
    g.insertBefore(e, g.firstChild);
  }
  // the wall and floor picture is cream: pull it into evening tones
  const wi = svg.querySelector('#room-wall image');
  if (wi) wi.setAttribute('style', 'filter:brightness(.5) sepia(.6) saturate(1.35) hue-rotate(-8deg) contrast(1.08)');
  svg.querySelectorAll('image').forEach((im) => {
    if (im !== wi) im.setAttribute('style', 'filter:brightness(.9) saturate(.96) sepia(.1)');
  });
  const a = document.createElementNS(NS, 'g');
  a.setAttribute('id', 'room-amb');
  a.setAttribute('pointer-events', 'none');
  a.innerHTML =
    '<defs><filter id="rcone" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter><filter id="rsblur" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="6"/></filter>' +
    '<radialGradient id="ramg" cx="640" cy="360" r="330" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd48a" stop-opacity=".62"/><stop offset=".45" stop-color="#ffb04d" stop-opacity=".2"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ramc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0a0" stop-opacity=".5"/><stop offset=".6" stop-color="#ffc060" stop-opacity=".16"/><stop offset="1" stop-color="#ffb04d" stop-opacity="0"/></linearGradient>' +
    '<radialGradient id="ramf" cx="640" cy="620" r="190" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffcf80" stop-opacity=".45"/><stop offset="1" stop-color="#ffb04d" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ramv" cx="400" cy="380" r="520" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#1a0c04" stop-opacity="0"/><stop offset="1" stop-color="#1a0c04" stop-opacity=".5"/></radialGradient></defs>' +
    '<rect width="800" height="700" fill="#e08a3a" opacity=".3" style="mix-blend-mode:multiply"/>' +
    '<g style="mix-blend-mode:screen"><rect width="800" height="700" fill="url(#ramg)"/>' +
    '<path d="M594 395L470 620h340L686 395z" fill="url(#ramc)" opacity=".6" filter="url(#rcone)"/>' +
    '<circle cx="640" cy="620" r="190" fill="url(#ramf)"/></g>' +
    '<rect width="800" height="700" fill="url(#ramv)"/>';
  svg.appendChild(a);
}
function setRoomStyle(k) {
  CFG.room = k === 'img' ? 'img' : 'svg';
  saveCfg();
  const h = document.getElementById('home');
  if (h) {
    const sc = h.querySelector('.hsc');
    if (sc) {
      sc.innerHTML = FQ.hScene();
      roomApply(h);
    }
  }
}
roomLoad().then((ok) => {
  if (ok && CFG.room === 'img') {
    const h = document.getElementById('home');
    if (h) roomApply(h);
  }
});
