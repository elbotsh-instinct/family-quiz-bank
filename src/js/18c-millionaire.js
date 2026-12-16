// Millionaire solo playtest: the question board and the four phases (ask, pick, lock, reveal).
// A provider returns a normalized question from get(level): {id, prompt, choices, correctIndex, category?, d?, hint?}.
// The mode has no demo bank fallback and accepts no currency or payout rules from the bank.
(() => {
  const FQ = window.FQ;
  const id = 'ml';
  const numbers = new Intl.NumberFormat('en-US');
  const levels = new Intl.NumberFormat('ar-EG', { useGrouping: false });
  const format = (n) => numbers.format(n);
  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const valid = (text) => typeof text === 'string' && text.trim().length > 0;
  const state = () => preview?.state || FQ.modes.state(id);
  const settings = () => FQ.millionaireContent;
  const levelLabel = (level, total) => STR('ml.rung', { n: levels.format(level), total: levels.format(total) });
  let bank = null;
  let preview = null;
  // How long the beat between two questions holds, and the one timer that owns it.
  const BETWEEN_MS = 520;
  let beatTimer = 0;
  // The cast is a flat list of asset ids. Swapping a placeholder for a 3D render is one line here.
  // Six family characters the player can pick, plus the one fixed host, who is not on the list.
  const roster = Object.freeze([
    { id: 'girl', label: 'ml.cast.girl' },
    { id: 'young_man', label: 'ml.cast.young_man' },
    { id: 'woman', label: 'ml.cast.woman' },
    { id: 'man', label: 'ml.cast.man' },
    { id: 'hijab', label: 'ml.cast.hijab' },
    { id: 'glasses', label: 'ml.cast.glasses' },
  ]);
  // «أنت» in one of three colours. The colour is part of the id, which is the shape the character screen writes, so
  // there is one spelling of a player and no map between two of them: player_rust is a cast id like any other.
  const PLAYER_TINTS = Object.freeze([
    { id: 'player_ivory', label: 'ml.cast.you_ivory' },
    { id: 'player_rust', label: 'ml.cast.you_rust' },
    { id: 'player_slate', label: 'ml.cast.you_slate' },
  ]);
  const castIds = ['host', 'backdrop'].concat(roster.map((m) => m.id)).concat(PLAYER_TINTS.map((t) => t.id));
  // Everything the player can be. The host and the backdrop are cast art, not people the player can choose.
  const playerIds = roster.map((m) => m.id).concat(PLAYER_TINTS.map((t) => t.id));
  // The girl's top measures 2.34:1 against her jeans on the rendered atlas, under the 2.7 this lane holds for a
  // shirt, so her waist reads from the shading seam rather than the colour. Accepted art, measured and left alone:
  // do not recolour a delivered atlas to fix a number.
  const DEFAULT_PLAYER = roster[0].id;
  // One named slot per beat. The stage asks for a beat, never for a file, so adding a character is data.
  const castBeats = ['neutral', 'waiting', 'tension', 'win', 'hype', 'loss'];
  // Not every character is a contestant. The host has no both-arms-up cell, because a host does not celebrate: his
  // six cells are a man standing, listening, pressing, presenting, standing and laughing. So the order of the cells
  // is data that travels with the atlas, and a beat a character does not have falls back to the nearest one it does.
  const BEAT_FALLBACK = {
    neutral: ['neutral'],
    waiting: ['waiting', 'neutral'],
    tension: ['tension', 'waiting', 'neutral'],
    hype: ['hype', 'win', 'tension', 'neutral'],
    win: ['win', 'hype', 'tension', 'neutral'],
    loss: ['loss', 'tension', 'neutral'],
  };
  const beatsOf = (castId) => {
    const art = castArt[castId];
    const own = art && typeof art === 'object' && Array.isArray(art.beats) ? art.beats : null;
    return own && own.length === castBeats.length ? own : castBeats;
  };
  function cellOf(castId, beat) {
    const order = beatsOf(castId);
    const chain = BEAT_FALLBACK[beat] || [beat];
    for (let n = 0; n < chain.length; n += 1) {
      const i = order.indexOf(chain[n]);
      if (i >= 0) return i;
    }
    return 0;
  }
  // Hype is earned: a milestone rung, which the player has just won their way onto, and the moment before the
  // final answer. Everything else that is not a win, a loss or a held breath is waiting. Nobody celebrates
  // before the game has started.
  const beatFor = (g) => {
    if (g.phase === 'reveal') return g.question && g.pick === g.question.correctIndex ? 'win' : 'loss';
    if (g.phase === 'pick') return 'tension';
    if (g.phase === 'lock') return g.level === (settings().amounts || []).length ? 'hype' : 'tension';
    if (g.phase === 'ask') return (settings().milestones || []).indexOf(g.level) >= 0 ? 'hype' : 'waiting';
    // The beat between questions: the answer landed, so the room reacts for a moment before the next one is asked.
    if (g.phase === 'between') return 'hype';
    // The cheque: the contestant has won, and the host is presenting it.
    if (g.phase === 'cheque') return 'win';
    return 'neutral';
  };
  // The shipping pipeline is one atlas per character: 3 columns by 2 rows, cells 384x768, beats in the order
  // above, feet on the bottom edge. A single URL per beat is still accepted for a one-off.
  const CAST_GRID = { cols: 3, rows: 2 };
  const atlasOf = (id) => {
    const art = castArt[id];
    return art && typeof art === 'object' && valid(art.atlas) ? art.atlas : '';
  };
  const artFor = (id, beat) => {
    const art = castArt[id];
    if (typeof art === 'string') return valid(art) ? art : '';
    return art && valid(art[beat]) ? art[beat] : (art && valid(art.neutral) ? art.neutral : '');
  };
  let castArt = {};
  let voice = null;
  // The appearance editor is Flutter's. If a host registers a creator here, the create-your-own card
  // asks it for {name, look} instead of showing the typed-name form; the page never draws a body.
  let creator = null;
  const NAME_MAX = 24;
  const T = (key, vars) => { const text = STR(key, vars); return valid(text) ? text : ''; };

  // A typed name is only ever text: control characters and line breaks go, runs of space collapse,
  // the cap counts characters (not UTF-16 units), and an empty result falls back to a neutral label.
  function cleanName(raw) {
    return [...String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  }
  const playerName = () => cleanName(state().player?.name) || T('ml.picker.neutral');
  const isTint = (id) => PLAYER_TINTS.some((t) => t.id === id);

  // THE SEAT. One shape, written by the character screen and read here, from seats.json in the app support
  // directory: one entry per seat, keyed by seat number as text. docs/characters.md on the Flutter side is the
  // source of truth for both lanes and this comment cites it rather than restating a second contract.
  //   family member     {"id":"girl"}                        - no name key at all
  //   «أنت» named       {"id":"player_rust","name":"سارة"}
  //   «أنت» unnamed     {"id":"player_ivory"}
  // Nine wires and no more: girl, young_man, woman, man, hijab, glasses, player_ivory, player_rust, player_slate.
  // No custom, no look, no second field, and no map between two spellings, because a map is where two lanes drift.
  // The host is not a contestant and never writes a seat.
  function seat(raw) {
    const id = raw?.id;
    if (playerIds.indexOf(id) < 0) throw new TypeError('Unknown seat id: ' + String(id));
    // A name on a family member is a format error, not something to tidy up: the character screen cannot write it
    // and neither can this lane, so a seat that carries one is rejected instead of quietly repaired.
    if (!isTint(id) && raw?.name != null) throw new TypeError('A family seat carries no name: ' + id);
    const name = isTint(id) ? cleanName(raw?.name) : '';
    return name ? { id, name } : { id };
  }
  // The read side. A seat that cannot be read is reported and the slot falls back to the default, because a lit
  // stage with nobody on it looks like a bug, and a round should not stop over a bad file.
  function seatOr(raw) {
    if (raw == null) return { id: DEFAULT_PLAYER };
    try { return seat(raw); } catch (e) { diag('18c-millionaire.js: seat', e); return { id: DEFAULT_PLAYER }; }
  }
  // Who is standing in the contestant slot, read through this one accessor so the answer is the same everywhere.
  // The player is {id, name?} with the colour in the id, and nothing here keeps a second copy of it. With no seat
  // set the slot shows the first family character, girl, rather than an empty place.
  function meOf(g) {
    return seatOr(g.player).id;
  }

  function setPlayer(id, name) {
    const g = state();
    // Only «أنت» takes a name. A family character is written as {id} and the host calls them the neutral word.
    const next = seat(isTint(id) ? { id, name } : { id });
    g.player = next;
    g.custom = false;
    g.draft = '';
    g.pickTint = '';
    // The chosen seat rides the game's saved state, so a reload brings it back for editing.
    try { if (typeof save === 'function') save(); } catch (e) { diag('18c-millionaire.js: save', e); }
  }

  // The doorway. The frame is measured once, from the plates the player is already looking at, and drawn in
  // this lane's own layer: nothing in the shared board is read again per frame and nothing shared is edited.
  function drawDoor(scope) {
    const stage = scope.querySelector('.fq-ml-stage');
    const plates = stage ? [...stage.querySelectorAll('.fq-ml-question, .fq-ml-answer')] : [];
    if (!plates.length) return null;
    const frame = stage.getBoundingClientRect();
    const rects = plates.map((el) => el.getBoundingClientRect());
    const pad = 10;
    const left = Math.min(...rects.map((r) => r.left)) - frame.left - pad;
    const top = Math.min(...rects.map((r) => r.top)) - frame.top - pad;
    const right = Math.max(...rects.map((r) => r.right)) - frame.left + pad;
    const bottom = Math.max(...rects.map((r) => r.bottom)) - frame.top + pad;
    const door = document.createElement('div');
    door.className = 'fq-ml-door';
    Object.assign(door.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    stage.append(door);
    return { left, top, width: right - left, height: bottom - top };
  }

  // The push. Frame zero is the still: the first keyframe is the identity transform on the measured rect, so
  // entry cannot jump. Transform and opacity only, both compositor properties, and nothing is measured again.
  //
  // LANE NOTE, for whoever picks this up next. A real camera dolly, where the room itself moves toward the
  // player while the door passes the camera, is the better version of this and it was measured before it was
  // dropped. Scaling the room layer at the same time cost p95 116ms to 283ms per frame at 390x844 with the CPU
  // throttled 6x, with seven or eight frames over 50ms in a 900ms window: a full-screen gradient layer has to be
  // re-rasterised at each new scale, which a weak phone cannot afford. The door-only push in its place measures
  // p95 33ms, max 67ms, two frames over 50ms on the same throttle. If the dolly is ever wanted, it needs a
  // technique that does not re-rasterise the room: a pre-scaled backdrop with a fixed raster, a CSS transform on
  // a composited texture, or a canvas the room is drawn into once. Do not simply re-enable a scale animation on
  // the room and hope the device is fast enough.
  function pushDoor(scope, rect) {
    const door = scope.querySelector('.fq-ml-door');
    const stage = scope.querySelector('.fq-ml-stage');
    if (!door || !stage || reduceMotion() || typeof door.animate !== 'function') return null;
    const view = stage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const k = Math.max(view.width / rect.width, view.height / rect.height) * 1.06;
    const dx = view.width / 2 - cx;
    const dy = view.height / 2 - cy;
    const ms = 760;
    const ease = 'cubic-bezier(.22,.61,.36,1)';
    // The light's loops cost nothing at rest but about half the frames under a door scaling past the camera.
    // Its own pause freezes them where they are, which is invisible for 760ms and cheaper than running.
    light.pause();
    const anim = door.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0 },
    ], { duration: ms, easing: ease, fill: 'forwards' });
    anim.onfinish = () => {
      door.remove();
      light.run();
    };
    return ms;
  }

  function beginRound() {
    const g = state();
    g.custom = false;
    g.hostUsed = {};
    g.door = true;
    g.pickTint = '';
    bank?.begin?.();
    setQuestion(1);
    advanceHost('ask');
    show('.fq-ml-question');
  }

  // Host lines are composed here, never in markup: the typed name is escaped before it reaches the
  // template, so a name with spaces, Arabic, Latin or punctuation is just text the host says.
  const HOST_VARIANTS = 3;
  function hostLine(phase) {
    const g = state();
    const name = { name: playerName() };
    const used = (g.hostUsed && g.hostUsed[phase]) || [];
    for (let i = 1; i <= HOST_VARIANTS; i += 1) {
      if (used.indexOf(i) >= 0) continue;
      const text = T(`ml.host.${phase}.${i}`, name);
      if (text) {
        g.hostUsed = g.hostUsed || {};
        g.hostUsed[phase] = used.concat(i);
        g.hostKey = `ml.host.${phase}.${i}`;
        return text;
      }
    }
    if (g.hostUsed && g.hostUsed[phase]) delete g.hostUsed[phase];
    const first = T(`ml.host.${phase}.1`, name);
    if (first) { g.hostUsed = g.hostUsed || {}; g.hostUsed[phase] = [1]; return first; }
    return T(`ml.host.${phase}`, name);
  }

  // Device voice. Availability varies by device, so every path is a no-op that cannot throw or block:
  // no speech engine, no Arabic voice, a refused utterance, all end in silence and the game plays on.
  const speech = (() => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    let picked = false;
    let arVoice = null;
    const pick = () => {
      picked = true;
      try {
        const list = synth && synth.getVoices ? synth.getVoices() : [];
        arVoice = list.find((v) => /^ar[-_]?eg/i.test(v.lang)) || list.find((v) => /^ar/i.test(v.lang)) || null;
      } catch (e) { arVoice = null; }
    };
    try { if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', pick); } catch (e) {}
    return {
      // append=true queues behind whatever is speaking instead of cutting it off. The question is read straight
      // after the host's line that introduces it, and cancelling first turned that into a race: whichever of the
      // two went second killed the other.
      speak(text, append) {
        if (!synth || !valid(text)) return false;
        try {
          if (typeof CFG !== 'undefined' && CFG.mute) return false;
          if (typeof DISPLAY !== 'undefined' && DISPLAY) return false;
          if (!picked) pick();
          const u = new SpeechSynthesisUtterance(String(text));
          u.lang = 'ar-EG';
          u.rate = 0.95;
          u.pitch = 1;
          if (arVoice) u.voice = arVoice;
          if (!append) synth.cancel();
          synth.speak(u);
          return true;
        } catch (e) { return false; }
      },
      stop() { try { if (synth) synth.cancel(); } catch (e) {} },
    };
  })();

  // The mode's own cues. Every one is synthesised on the audio context the app already owns (03-sound.js `ac()`),
  // so there is no asset to ship and nothing to license: the show's music is never touched. Mute and volume are
  // the app's own settings, read at the moment a cue fires. Everything after the first note is scheduled on the
  // audio clock, not on timers, so the reveal drum lands on the same delays the plates do.
  const sound = (() => {
    const voices = [];
    const buffers = new WeakMap();
    const audible = () => {
      try {
        if (typeof DISPLAY !== 'undefined' && DISPLAY) return 0;
        // A host without the app's settings (the standalone preview) still hears the cues, at the app's default.
        if (typeof CFG === 'undefined') return 0.6;
        if (CFG.mute || CFG.vol <= 0) return 0;
        return Math.max(0.0001, CFG.vol);
      } catch (e) { return 0; }
    };
    let own = null;
    const contextOf = (given) => {
      if (given) return given;
      try {
        // The app owns the audio context (03-sound.js). Where it is absent, as in the standalone preview, the
        // lane makes and resumes its own rather than going silent.
        if (typeof ac === 'function') return ac();
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        if (!own) own = new Ctor();
        if (own.state === 'suspended') own.resume();
        return own;
      } catch (e) { return null; }
    };
    // One voice: oscillator, lowpass, gain envelope. A pitch target turns it into a drop or a rise.
    function tone(c, at, { f = 440, to = 0, dur = 0.2, type = 'sine', gain = 0.2, attack = 0.008, lp = 2400 }) {
      try {
        const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
        o.type = type;
        o.frequency.setValueAtTime(f, at);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
        fl.type = 'lowpass';
        fl.frequency.value = lp;
        o.connect(fl); fl.connect(g); g.connect(c.destination);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(gain, at + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.start(at); o.stop(at + dur + 0.02);
        voices.push(o);
      } catch (e) { diag('18c-millionaire.js: tone', e); }
    }
    function hiss(c, at, dur, gain, freq) {
      try {
        let buf = buffers.get(c);
        if (!buf) {
          buf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.4), c.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
          buffers.set(c, buf);
        }
        const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
        src.buffer = buf;
        bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.7;
        src.connect(bp); bp.connect(g); g.connect(c.destination);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(gain, at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        src.start(at); src.stop(at + dur + 0.02);
        voices.push(src);
      } catch (e) { diag('18c-millionaire.js: hiss', e); }
    }
    // The same gesture rule the app uses: a context created before the first tap is suspended until one arrives.
    // This only resumes a context that already exists, it never creates one on a stray tap.
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
      document.addEventListener(ev, () => {
        try {
          const c = own || (typeof AC !== 'undefined' ? AC : null);
          if (c && c.state === 'suspended') c.resume();
        } catch (e) {}
      }, { passive: true }));
    const cues = {
      // a plate being chosen: a soft tick, not a click
      pick(c, at, v) { tone(c, at, { f: 880, to: 660, dur: 0.09, type: 'triangle', gain: 0.13 * v, lp: 3200 }); },
      // the lock: the sound of the answer being set, low and short
      lock(c, at, v) {
        tone(c, at, { f: 150, to: 52, dur: 0.34, type: 'sine', gain: 0.4 * v, lp: 900 });
        hiss(c, at, 0.08, 0.14 * v, 700);
      },
      // moving up a rung
      rise(c, at, v) { [392, 523, 659].forEach((f, i) => tone(c, at + i * 0.085, { f, dur: 0.17, type: 'triangle', gain: 0.12 * v })); },
      // one heartbeat of the reveal drum, heavier on the answer itself
      beat(c, at, v, heavy) {
        tone(c, at, { f: heavy ? 76 : 62, to: 40, dur: heavy ? 0.44 : 0.3, type: 'sine', gain: (heavy ? 0.46 : 0.3) * v, lp: 700 });
        hiss(c, at, 0.05, 0.09 * v, 900);
      },
      // the answer: a major chord when it went their way, a minor one when it did not. Neither is a scold.
      chord(c, at, v, ok) {
        (ok ? [523, 659, 784] : [392, 466, 587]).forEach((f, i) => tone(c, at + i * 0.018, { f, dur: 0.9, type: 'triangle', gain: 0.13 * v, attack: 0.02, lp: 2600 }));
      },
    };
    const play = (name, c, at, v, extra) => { try { cues[name](c, at, v, extra); } catch (e) { diag('18c-millionaire.js: cue ' + name, e); } };
    return {
      cue(name, opts = {}) {
        const v = audible();
        if (!v || !cues[name]) return null;
        const c = contextOf(opts.ctx);
        if (!c) return null;
        play(name, c, opts.at != null ? opts.at : c.currentTime + 0.01, v);
        return c;
      },
      // The drum is the staging, heard: a beat as each plate goes out, then the answer on its own delay.
      reveal(plan, ok, opts = {}) {
        const v = audible();
        if (!v || !plan) return null;
        const c = contextOf(opts.ctx);
        if (!c) return null;
        const t0 = opts.at != null ? opts.at : c.currentTime + 0.02;
        try {
          if (reduceMotion()) {
            // Nothing plays for two seconds over a still board: one chord says what happened.
            play('chord', c, t0, v, ok);
            return c;
          }
          Object.keys(plan.map).forEach((key) => {
            const step = plan.map[key];
            const at = t0 + step.delay / 1000;
            if (step.look === 'correct') { play('beat', c, at, v, true); play('chord', c, at + 0.02, v, ok); }
            else play('beat', c, at, v, false);
          });
        } catch (e) { diag('18c-millionaire.js: reveal sound', e); }
        return c;
      },
      stop() {
        while (voices.length) {
          const node = voices.pop();
          try { node.stop(); } catch (e) {}
        }
      },
    };
  })();

  function say(text, append) {
    if (!valid(text)) return;
    try { if (voice) voice(text); else speech.speak(text, append); } catch (e) { diag('18c-millionaire.js: voice', e); }
  }

  // THE HOST'S RECORDED LINES. The device voice is only as good as the phone it runs on: the browser this lane
  // tests in reports nineteen voices and not one of them Arabic, so on a phone without an Arabic voice the host is
  // mute. The fifteen colour lines are fixed text, so they ship as audio files keyed by their own string key and
  // the device voice is left with the one thing that cannot be recorded - the question. A line with no file falls
  // back to the device voice, so the mode still works with no clips wired at all.
  //
  //     setHostVoice({ 'ml.host.ask.1': 'audio/host.ask.1.m4a', ... })
  //
  // Each file is fetched once and the same element is replayed, so a round does not re-download a line it has
  // already heard; the elements are preloaded when the map is set rather than when a line is first needed.
  let voiceFiles = {};
  const clips = new Map();
  let speakingClip = null;
  function clipFor(url) {
    let el = clips.get(url);
    if (!el) { el = new Audio(url); el.preload = 'auto'; clips.set(url, el); }
    return el;
  }
  function stopClips() {
    if (speakingClip) { try { speakingClip.pause(); speakingClip.currentTime = 0; } catch (e) {} speakingClip = null; }
  }
  // Plays the clip for a key and calls `after` when it ends - that is what keeps the question from talking over the
  // line that introduces it. No clip, a refused play or a load error all fall through to `after` immediately, so the
  // question is never lost to a missing file.
  function sayKey(key, text, after) {
    const done = typeof after === 'function' ? after : () => {};
    if (muted()) { done(); return false; }
    const url = voiceFiles[key];
    if (!url || typeof Audio === 'undefined') { say(text); done(); return false; }
    let el;
    try { el = clipFor(url); } catch (e) { say(text); done(); return false; }
    stopClips();
    speakingClip = el;
    let settled = false;
    const finish = () => { if (settled) return; settled = true; if (speakingClip === el) speakingClip = null; done(); };
    el.addEventListener('ended', finish, { once: true });
    el.addEventListener('error', () => { if (settled) return; settled = true; say(text); done(); }, { once: true });
    try { el.currentTime = 0; } catch (e) {}
    const played = el.play();
    if (played && typeof played.catch === 'function') played.catch(() => { if (settled) return; settled = true; say(text); done(); });
    return true;
  }

  // THE CROWD. The show's third voice is the room: a murmur while the question is read, a clap when the player
  // locks an answer, and a cheer or a groan when the truth lands. None of it exists yet, and it cannot be
  // synthesised honestly - a fake murmur sounds worse than silence - so the mode calls four hooks and does nothing
  // when nobody has wired them. A provider is one function, set through setCrowd():
  //
  //     setCrowd((kind, band, detail) => { ... })
  //
  // kind is 'murmur' on the ask, 'clap' on the lock and 'judge' on the reveal; band is 'soft', 'mid' or 'loud' -
  // the last five rungs are 'loud', the middle five 'mid', the first five 'soft', which is the same shape the
  // ladder's difficulty ramp already has; detail is { right } on a judge, so a cheer and a groan are one call.
  // Clips for it belong to todo-01M9C0RZ53XN4CC7XY3AB2FTJT. Mute silences it with everything else.
  //
  // DEC 13 2026: that warning was written when no set existed. A generated set now does, and the owner accepted it
  // on trial, so what changed is the measurement and not the taste - the clips are not static (envelope variation
  // 0.84 against 0.04 for white noise; 41-60% of the murmur's envelope energy in the 2-8 Hz syllable band, where
  // noise puts 77% in 15-60 Hz). Both halves stand: the warning is why this stayed inert until a set could be
  // measured, and the trial is why it is wired. setCrowd(null) silences it and stops whatever is playing.
  let crowd = null;

  // One provider over the generated clip set. Reversible: nothing here runs unless somebody calls useCrowdClips.
  function makeCrowdClips(base) {
    const root = String(base || '');
    const made = {};
    const stop = () => Object.keys(made).forEach((key) => {
      try { made[key].pause(); made[key].currentTime = 0; } catch (e) { /* a stopped clip is not a fault */ }
    });
    const clipUrl = (kind, band, detail) => {
      const b = band === 'mid' || band === 'loud' ? band : 'soft';
      if (kind === 'judge') return root + 'crowd.judge.' + (detail && detail.right ? 'right' : 'wrong') + '.' + b + '.m4a';
      const k = kind === 'clap' || kind === 'walkaway' ? kind : 'murmur';
      return root + 'crowd.' + k + '.' + b + '.m4a';
    };
    const provider = (kind, band, detail) => {
      stop();
      const src = clipUrl(kind, band, detail);
      let el = made[src];
      if (!el) {
        try { el = new Audio(src); el.preload = 'auto'; } catch (e) { diag('18c-millionaire.js: crowd clip', e); return; }
        made[src] = el;
      }
      try {
        el.currentTime = 0;
        const started = el.play();
        if (started && started.catch) started.catch(() => {});
      } catch (e) { diag('18c-millionaire.js: crowd play', e); }
    };
    provider.stop = stop;
    provider.clipUrl = clipUrl;
    return provider;
  }

  function setCrowdProvider(provider) {
    if (provider !== null && typeof provider !== 'function') throw new TypeError('Millionaire crowd must be a function');
    if (crowd && crowd !== provider && typeof crowd.stop === 'function') {
      try { crowd.stop(); } catch (e) { diag('18c-millionaire.js: crowd stop', e); }
    }
    crowd = provider;
  }
  const crowdBand = (level) => (level >= 11 ? 'loud' : level >= 6 ? 'mid' : 'soft');
  function crowdSay(kind, detail) {
    if (!crowd || muted()) return;
    try { crowd(kind, crowdBand(state().level), detail || null); } catch (e) { diag('18c-millionaire.js: crowd', e); }
  }

  // A line is drawn from the phase pool without repeating until the pool is used up, and the drawn line is
  // stored in state so a re-render shows the same sentence instead of advancing the pool.
  // The key of the line just drawn, so the recorded clip and the caption cannot drift apart: the pool draws a key,
  // and the caption is the same key rendered with the player's name.
  function hostKey() {
    const key = state().hostKey;
    return valid(key) ? key : '';
  }

  function advanceHost(phase) {
    const text = hostLine(phase);
    const g = state();
    g.hostText = text;
    // THE HOST ASKS THE QUESTION. He asked for the host's voice asking the question, not only colour lines around
    // it: the line introduces it and the question follows. With a recorded line the question waits for the clip's
    // end event, because a clip and a synth utterance do not queue against each other the way two synth utterances
    // do; with no clip the line is synth and the question queues behind it. The caption keeps the line alone - the
    // question is already on the plate, and reading it twice on screen is noise. Only the ask phase speaks the
    // prompt: on the lock and the reveal the question is settled and repeating it would talk over the moment.
    const asks = phase === 'ask' && valid(g.question?.prompt);
    if (asks) crowdSay('murmur');
    sayKey(asks ? hostKey() : '', text, asks ? () => say(g.question.prompt) : null);
    return text;
  }

  function studioLayer() {
    return `<div class="fq-ml-studio" data-shot="wide" aria-hidden="true">
      <div class="fq-ml-set"></div>
      <div class="fq-ml-light"></div>
      <div class="fq-ml-cast"><span class="fq-ml-actor" data-slot="host" data-filled="0"></span><span class="fq-ml-actor" data-slot="contestant" data-filled="0"></span></div>
    </div>`;
  }

  // Art is painted onto the existing structure, never rebuilt: the light and the camera keep running
  // across a phase change because the studio node itself is carried over.
  function paintStudio(el) {
    if (!el) return;
    const g = state();
    const set = el.querySelector('.fq-ml-set');
    if (set) set.style.backgroundImage = valid(castArt.backdrop) ? `url("${castArt.backdrop}")` : '';
    const beat = beatFor(g);
    const me = meOf(g);
    // A whole figure on a short window is a doll at the edge of the frame: at about 120px of drawn height it stops
    // reading as a person at all. Under that the slot shows a bust instead, which is the same slot height cropped
    // to head and shoulders, so the head is several times the size it was.
    const crop = bustNow(el) ? 'bust' : 'full';
    el.dataset.crop = crop;
    for (const slot of ['host', 'contestant']) {
      const actor = el.querySelector(`.fq-ml-actor[data-slot="${slot}"]`);
      if (!actor) continue;
      paintActor(actor, slot === 'host' ? 'host' : me, beat, crop === 'bust');
    }
  }

  // The drawn figure sits about 13% inside its cell (the cell carries a margin under the feet), so the slot's box
  // height is not the height a viewer reads. BUST_BELOW is on the drawn height, not the box.
  const CAST_INK = 0.87;
  const BUST_BELOW = 120;
  function bustNow(el) {
    const actor = el.querySelector('.fq-ml-actor');
    const h = actor ? actor.getBoundingClientRect().height : 0;
    return h > 0 && h * CAST_INK < BUST_BELOW;
  }

  // The moving light is another lane's layer (studio-light.css/js) and it is INTERIM: when the studio becomes a
  // Blender render the light belongs inside that render. Everything this lane knows about it lives in this one
  // object plus the .fq-ml-light box in studioLayer() and its rule in 25-millionaire.css. Delete those three and
  // the mode is back to a still backdrop with no other change.
  //
  // Measured at 390x844 with the CPU throttled 6x: running costs nothing at rest (150 frames in 2.5s, p95 16.7ms,
  // zero frames over 50, same as no light at all). It only costs frames under the doorway push, which is why the
  // push pauses it: 29 frames and p50 16.7ms paused, against 22 frames and p50 33.3ms running, against 46 frames
  // with no layer at all. Fading it to zero for the push (FQSL.amp(0)) measured 25 frames, no better than the
  // pause: the cost is the composited layers existing, not their brightness, so do not bother with brightness.
  const light = {
    mount(room) {
      room.dataset.fqSl = 'run';
      room.style.setProperty('--fq-sl-h', '45%');
      if (valid(castArt.backdrop)) room.style.setProperty('--fq-sl-img', `url("${castArt.backdrop}")`);
      try {
        const layer = window.FQSL?.mount?.(room);
        if (layer && layer.setAttribute) layer.setAttribute('data-fq-sl', 'run');
      } catch (e) { diag('18c-millionaire.js: studio light', e); }
    },
    pause() { try { window.FQSL?.pause?.(); } catch (e) { diag('18c-millionaire.js: light pause', e); } },
    run() { try { window.FQSL?.run?.(); } catch (e) { diag('18c-millionaire.js: light run', e); } },
  };

  function mountLight(studio) {
    const room = studio?.querySelector('.fq-ml-light');
    if (room) light.mount(room);
  }

  // One cell of the atlas per beat, read by position rather than by file, so a character is one image and the
  // beat is an index.
  // With background-size 300% auto one cell is exactly the slot's own width, so the image is four slot-widths tall
  // and the second row starts two widths down. The offset that brings that row's head to the top of a bust box is
  // the row offset divided by what is left to scroll; BUST_ASPECT matches the aspect-ratio in the stylesheet.
  const BUST_ASPECT = 0.62;
  // ONE window for every beat, sized to hold the tallest thing the crop has to: an arms-up cell, where the hands
  // start at the very top of the cell and the shoulders sit about a fifth of the figure lower. Every beat uses the
  // same window height, so the character is drawn at the same scale from ask through pick, lock and hype to the
  // win. A character who shrinks at the moment she wins reads as a bug, and the win is the frame where she should
  // be most present. The cost is that a neutral cell shows a little more chest than it used to, which is the right
  // trade: constant scale beats a per-cell optimum.
  const BUST_SPAN = 0.47;
  // The slot's own shape holds this much of a cell at one to one. The drawing is scaled by the ratio between the
  // two, so the slot keeps its size and the pair keeps its spacing whatever the window holds.
  const SLOT_SPAN = BUST_ASPECT / 2;
  // Where the window starts inside the cell is per cell, and only the arms-up cells differ: they start a little
  // above the hands, so the fingertips are inside the frame rather than sitting on its edge, which is where a
  // measured ink top puts them. A neutral cell starts at its own head.
  const ARMS_UP_BEATS = ['win', 'hype'];
  const ARMS_UP_LIFT = 0.035;
  const BUST_FADE = 0.74;
  const BUST_FADE_UP = 0.8;
  // The head does not start at the same height in every atlas: measured, it sits between 5% and 22% of the cell
  // down, because a child is drawn shorter than an adult in the same box. A crop that starts at the cell's top edge
  // therefore floats one character's head in empty space and cuts another's, so each atlas carries where its own
  // heads start, one number per row, and the crop reads from there.
  const topOf = (id) => {
    const art = castArt[id];
    return art && Array.isArray(art.top) && art.top.length === CAST_GRID.rows ? art.top : [0, 0];
  };
  // The window for one cell: where it starts in the cell and how tall it is. Only the arms-up cells differ.
  function bustWindow(id, row, beat) {
    const top = topOf(id)[row] || 0;
    const start = ARMS_UP_BEATS.indexOf(beat) >= 0 ? Math.max(0, top - ARMS_UP_LIFT) : top;
    return { top: start, span: BUST_SPAN };
  }
  // The crop is placed in pixels measured from the slot, not in percentages. A background percentage is a share of
  // what is left to scroll, which is only the slot's own width when the image is exactly three slots wide, and it
  // is read from the other edge in a right-to-left box: measured here, the same crop landed half a cell off and
  // showed the character beside it. Pixels have neither problem. The cell is a third of the image across and a
  // half of it down, and the slot shows a window from `top` to `top + span` of that cell.
  function bustArt(actor, col, row, win) {
    const width = actor.getBoundingClientRect().width;
    if (!(width > 0)) return null;
    const cell = (width * SLOT_SPAN) / win.span;
    return {
      size: `${CAST_GRID.cols * cell}px ${CAST_GRID.rows * 2 * cell}px`,
      x: -(col * cell) + (width - cell) / 2,
      y: -(row + win.top) * 2 * cell,
      edge: (width - cell) / 2,
    };
  }
  function paintActor(actor, id, beat, bust = false) {
    actor.dataset.beat = beat;
    const atlas = atlasOf(id);
    if (valid(atlas)) {
      const i = cellOf(id, beat);
      actor.dataset.cell = String(i);
      const col = i % CAST_GRID.cols;
      const row = Math.floor(i / CAST_GRID.cols);
      actor.dataset.atlas = '1';
      actor.style.backgroundImage = `url("${atlas}")`;
      const art = bust ? bustArt(actor, col, row, bustWindow(id, row, beat)) : null;
      if (bust && !art) {
        // The slot has no width yet, so there is nothing to measure the crop against. Leave it to the repaint that
        // follows the next layout rather than guessing a size.
        actor.style.backgroundSize = '';
        actor.style.backgroundPosition = '';
        actor.style.clipPath = '';
      } else if (art) {
        actor.style.backgroundSize = art.size;
        actor.style.backgroundPosition = `${art.x}px ${art.y}px`;
        actor.style.setProperty('--fq-ml-fade', `${(ARMS_UP_BEATS.indexOf(beat) >= 0 ? BUST_FADE_UP : BUST_FADE) * 100}%`);
        // A window taller than the default draws the cell narrower than the slot, so the cell beside it would show
        // as a second figure. Clip to the cell's own edges: the line falls in the empty margin between two cells,
        // so it is invisible, and it is the cell bound rather than a second crop.
        actor.style.clipPath = art.edge > 0.5 ? `inset(0 ${art.edge}px 0 ${art.edge}px)` : '';
      } else {
        actor.style.backgroundSize = '';
        actor.style.backgroundPosition = `${(col * 100) / (CAST_GRID.cols - 1)}% ${(row * 100) / (CAST_GRID.rows - 1)}%`;
        actor.style.setProperty('--fq-ml-fade', `${BUST_FADE * 100}%`);
        actor.style.clipPath = '';
      }
      actor.dataset.filled = '1';
      return;
    }
    const url = artFor(id, beat);
    actor.dataset.atlas = '0';
    actor.style.backgroundImage = valid(url) ? `url("${url}")` : '';
    actor.style.backgroundSize = '';
    actor.style.backgroundPosition = '';
    actor.style.clipPath = '';
    actor.dataset.filled = valid(url) ? '1' : '0';
  }

  // THE FEET LINE IS MEASURED FROM THE BOARD, NOT ASSUMED. The cast stands on a percentage of the stage height, and
  // the board does not begin at the same fraction of the stage on every screen. With the line at 44% from the bottom
  // the figures stood inside the question plate on every size measured - 36px at 390x844, 41px at 320x700, 87px at
  // 1600x813 - with the legs cut by the plate. The line is placed just above the plate instead, and written on the
  // cast because that is the element the rule reads it from. Nothing else moves: the figures keep their height.
  function setFeetLine(studio) {
    const stage = studio.closest('.fq-ml-stage');
    const cast = studio.querySelector('.fq-ml-cast');
    const plate = stage?.querySelector('.fq-ml-question');
    if (!stage || !cast || !plate) return;
    const sb = stage.getBoundingClientRect();
    const pb = plate.getBoundingClientRect();
    if (!(sb.height > 0) || !(pb.height > 0)) return;
    const air = 8; // px of room between the feet and the plate's hairline
    const floor = Math.max(0, Math.min(70, ((sb.bottom - pb.top + air) / sb.height) * 100));
    cast.style.setProperty('--fq-ml-floor', floor.toFixed(2) + '%');
  }

  // The crop follows the slot's rendered height, and a window resize changes that height without a re-render, so
  // the studio repaints once per resize frame. It repaints from state, so nothing else has to know.
  let cropFrame = 0;
  addEventListener('resize', () => {
    if (cropFrame) return;
    cropFrame = requestAnimationFrame(() => {
      cropFrame = 0;
      const studio = document.querySelector('.fq-ml-studio');
      if (studio) { paintStudio(studio); setFeetLine(studio); }
    });
  });

  function placeStudio(root, previous = null) {
    const placeholder = root?.querySelector('.fq-ml-studio');
    if (!placeholder) return null;
    if (previous && previous !== placeholder) placeholder.replaceWith(previous);
    const studio = previous || placeholder;
    if (!previous) mountLight(studio);
    const phase = studio.closest('.fq-ml-stage')?.dataset.phase;
    // The camera is on whoever the moment belongs to: the host while he asks, the contestant while she
    // commits to a plate and while the lock holds, and the whole room when the answer lands.
    studio.dataset.shot = phase === 'lock' || phase === 'pick' ? 'contestant'
      : phase === 'reveal' ? 'wide' : 'host';
    paintStudio(studio);
    setFeetLine(studio);
    return studio;
  }

  const reduceMotion = () => document.documentElement.dataset.rm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playing = () => !!preview || (FQ.modes.cur()?.id === id && S.view === id);

  function ready() { return !!bank; }

  function openPreview() {
    if (!ready() || DISPLAY || preview || !document.getElementById('home') ||
        (typeof PRE !== 'undefined' && PRE !== null) || (typeof hLive === 'function' && hLive()) ||
        (typeof DW !== 'undefined' && DW && !DW.closed)) return false;
    const root = document.createElement('dialog');
    root.className = 'fq-ml-preview';
    root.setAttribute('aria-label', FQ.modeName(id));
    preview = { root, state: {} };
    root.addEventListener('close', () => {
      if (preview?.root === root) preview = null;
      root.remove();
    }, { once: true });
    document.body.append(root);
    try {
      root.showModal();
      FQ.millionaire.mode.start();
      return true;
    } catch (e) {
      preview = null;
      root.remove();
      diag('18c-millionaire.js: openPreview', e);
      return false;
    }
  }

  function questionAt(level) {
    const q = bank?.get(level);
    if (!q || !valid(q.id) || !valid(q.prompt) || !Array.isArray(q.choices) || q.choices.length !== 4 ||
        ![...q.choices].every(valid) || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) return null;
    return { id: q.id, prompt: q.prompt, choices: q.choices.slice(), correctIndex: q.correctIndex, ...(valid(q.category) ? { category: q.category } : {}), ...(Number.isInteger(q.d) && q.d >= 1 && q.d <= 5 ? { d: q.d } : {}), ...(valid(q.hint) ? { hint: q.hint } : {}) };
  }

  function rungList(level) {
    const { amounts, milestones } = settings();
    return `<ol class="fq-ml-rungs" reversed>${amounts.map((amount, i) => {
      const n = i + 1;
      return `<li class="fq-ml-rung"${n === level ? ' aria-current="step"' : ''}${milestones.includes(n) ? ' data-milestone' : ''}><span>${levels.format(n)}</span><bdi dir="ltr">${format(amount)}</bdi></li>`;
    }).reverse().join('')}</ol>`;
  }

  // The reveal is the moment the mode exists for, so it is staged instead of flipped: the wrong plates go out one
  // at a time with a beat between them, the last one holds longer, and only then does the right one light. When the
  // player is wrong the right plate lights first and their own dies after it, which is how the show does it and it
  // stings more. Every plate carries its own transition delay, so the order is the browser's job and there is no
  // timer per plate to drift on a slow device.
  const REVEAL_BEAT = 620;
  const REVEAL_HOLD = 520;
  const REVEAL_LIT = 380;
  function revealPlan(q, pick, collapse = true) {
    const right = q.correctIndex;
    const wrongs = q.choices.map((_, i) => i).filter((i) => i !== right);
    const map = {};
    let total = 0;
    if (pick === right) {
      wrongs.forEach((i, k) => {
        const last = k === wrongs.length - 1;
        map[i] = { look: 'out', delay: k * REVEAL_BEAT + (last ? REVEAL_HOLD : 0) };
      });
      total = Math.max(0, wrongs.length - 1) * REVEAL_BEAT + REVEAL_HOLD + REVEAL_LIT;
      map[right] = { look: 'correct', delay: total };
    } else {
      map[right] = { look: 'correct', delay: 0 };
      map[pick] = { look: 'wrong', delay: REVEAL_BEAT };
      wrongs.filter((i) => i !== pick).forEach((i, k) => { map[i] = { look: 'out', delay: REVEAL_BEAT * 2 + k * REVEAL_BEAT }; });
      total = REVEAL_BEAT * 2 + Math.max(0, wrongs.length - 2) * REVEAL_BEAT;
    }
    // Reduced motion keeps the order and drops the waiting: every plate lands at once and the status follows.
    if (collapse && reduceMotion()) { Object.keys(map).forEach((k) => { map[k].delay = 0; }); total = 0; }
    return { map, total: total + 260 };
  }
  // The status line and the buttons wait for the last plate: saying «إجابة صح» while the plates are still going
  // out would give the whole thing away.
  const revealReady = () => !document.querySelector('.fq-ml-stage[data-reveal-pending]');
  let revealTimer = 0;
  function startReveal(scope) {
    const stage = scope && scope.querySelector ? scope.querySelector('.fq-ml-stage[data-reveal-pending]:not([data-reveal-started])') : null;
    if (!stage) return null;
    const total = +stage.dataset.revealPending || 0;
    stage.setAttribute('data-reveal-started', '');
    clearTimeout(revealTimer);
    const flip = () => {
      if (!stage.isConnected) return;
      stage.setAttribute('data-reveal', '');
      try {
        const g = state();
        if (g.question) sound.reveal(revealPlan(g.question, g.pick, false), g.pick === g.question.correctIndex);
        crowdSay('judge', { right: !!(g.question && g.pick === g.question.correctIndex) });
      } catch (e) { diag('18c-millionaire.js: reveal sound', e); }
      stage.querySelectorAll('.fq-ml-answer[data-look-to]').forEach((el) => {
        const to = el.dataset.lookTo;
        el.dataset.look = to;
        delete el.dataset.lookTo;
        if (to === 'correct' || to === 'wrong') {
          const sr = document.createElement('span');
          sr.className = 'fq-ml-sr';
          sr.textContent = STR(to === 'correct' ? 'ml.correct' : 'ml.wrong');
          el.append(sr);
        }
      });
      revealTimer = setTimeout(() => {
        if (!stage.isConnected) return;
        stage.removeAttribute('data-reveal-pending');
        state().revealDone = true;
        const status = stage.querySelector('.fq-ml-status');
        if (status && status.dataset.text) status.textContent = status.dataset.text;
        stage.querySelectorAll('.fq-ml-controls button[disabled]').forEach((b) => { b.disabled = false; });
        const advance = stage.querySelector('.fq-ml-advance');
        const question = stage.querySelector('.fq-ml-question');
        if (advance && question && document.activeElement === question) advance.focus({ preventScroll: true });
      }, total);
    };
    requestAnimationFrame(() => requestAnimationFrame(flip));
    return total;
  }

  function answer(q, phase, pick, text, index, plan) {
    const changeable = phase === 'ask' || phase === 'pick';
    const chosen = pick === index;
    const correct = phase === 'reveal' && q.correctIndex === index;
    const wrong = phase === 'reveal' && chosen && !correct;
    const staged = phase === 'reveal' && plan && plan.map[index] ? plan.map[index] : null;
    // A staged plate is drawn in the look it had while the player was choosing; its final look and its mark land
    // on its own delay, so nothing on screen gives the answer away before its turn.
    const look = staged ? (chosen ? 'chosen' : 'base') : correct ? 'correct' : chosen ? 'wrong' : phase === 'reveal' ? 'out' : 'base';
    const timing = staged ? ` style="--fq-ml-d:${staged.delay}ms" data-look-to="${staged.look}"` : '';
    return `<button type="button" class="fq-ml-plate fq-ml-answer" data-action="ml.pick" data-choice="${index}" data-look="${look}"${timing} aria-pressed="${chosen}"${changeable ? '' : ' aria-disabled="true"'}>
      <span class="fq-ml-number"><svg viewBox="0 0 11 11" aria-hidden="true"><path class="fq-ml-mark-diamond" d="M5.5 1L10 5.5 5.5 10 1 5.5Z"/><path class="fq-ml-mark-check" d="M1 5l3 3 6-7"/><path class="fq-ml-mark-cross" d="M2 2l7 7M9 2L2 9"/></svg><span>${levels.format(index + 1)}</span></span>
      <bdi class="fq-ml-answer-text" dir="auto">${esc(text)}</bdi>${!staged && correct ? `<span class="fq-ml-sr">${STR('ml.correct')}</span>` : !staged && wrong ? `<span class="fq-ml-sr">${STR('ml.wrong')}</span>` : ''}</button>`;
  }

  // Nine cards: the six family characters and «أنت» in each of the three colours. The player-made avatar is still
  // out of scope, but a colour of the shipped figure is not a made avatar and it is a path the family walks, so it
  // is a card here. A family card starts the round on its own, because a family seat has no name. «أنت» is chosen
  // first and then named, because that is the one seat that carries a name, and the round starts from the button
  // beside the field.
  function picker(g) {
    const tint = isTint(g.pickTint) ? g.pickTint : '';
    const cards = roster.concat(PLAYER_TINTS).map((m) => {
      const atlas = atlasOf(m.id);
      const art = artFor(m.id, 'neutral');
      const chosen = tint ? m.id === tint : g.player?.id === m.id;
      // A tile is head and shoulders: the atlas is blown up so one cell is taller than the tile, and the crop
      // lands on the top third of it.
      const tile = valid(atlas) ? '--fq-ml-art:none' : valid(art) ? `--fq-ml-art:url(&quot;${esc(art)}&quot;)` : '';
      return `<button type="button" class="fq-ml-castcard" data-action="ml.choose" data-cast="${m.id}" aria-pressed="${chosen}">
        <span class="fq-ml-castcard-art"${tile ? ` style="${tile}"` : ''} aria-hidden="true">${valid(atlas) ? `<img class="fq-ml-castcard-img" src="${esc(atlas)}" alt="" decoding="async">` : ''}</span>
        <span class="fq-ml-castcard-name">${esc(T(m.label))}</span></button>`;
    }).join('');
    return `<section class="fq-ml-picker" dir="rtl" aria-labelledby="fq-ml-picker-title">
      <div class="fq-ml-picker-card">
        <div class="fq-ml-picker-top">
          <button type="button" class="fq-ml-picker-exit" data-action="ml.exit" aria-label="${esc(STR('ml.exit'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          <h2 id="fq-ml-picker-title" tabindex="-1">${esc(T('ml.picker.title'))}</h2>
        </div>
      <button type="button" class="fq-ml-picker-rules" data-action="ml.rules">${esc(STR('ml.rules.open'))}</button>
      <p class="fq-ml-picker-hint">${esc(T('ml.picker.hint'))}</p>
      <div class="fq-ml-roster" role="group" aria-label="${esc(T('ml.picker.title'))}">${cards}</div>
      ${tint ? `<div class="fq-ml-name">
        <label class="fq-ml-name-label" for="fq-ml-name-input">${esc(T('ml.picker.name_label'))}</label>
        <input class="fq-ml-name-input" id="fq-ml-name-input" type="text" maxlength="${NAME_MAX}" autocomplete="off" dir="auto" placeholder="${esc(T('ml.picker.name_placeholder'))}" value="${esc(g.draft || '')}">
        <p class="fq-ml-name-hint">${esc(T('ml.picker.name_hint'))}</p>
        <button type="button" class="fq-ml-name-start" data-action="ml.start">${esc(T('ml.picker.start'))}</button>
      </div>` : ''}
      </div>${rulesSheet()}
    </section>`;
  }

  // THE CHEQUE. He asked for an ending for the character with the million cheque - or the money actually won -
  // together with the host, and on Dec 12 at 7:17 PM he dropped the coins that had briefly been part of the same
  // idea. So the money stops here: it is the number on the cheque, presented in the studio, and the paper result
  // card follows it. One string for the label, one for the payee line, one for the button.
  function chequePlate(amount, name) {
    return `<div class="fq-ml-cheque" role="group" aria-label="${esc(T('ml.cheque.label'))}">
      <span class="fq-ml-cheque-label">${esc(T('ml.cheque.label'))}</span>
      <bdi class="fq-ml-cheque-amount" dir="ltr">${format(amount)}</bdi>
      <span class="fq-ml-cheque-pay">${esc(T('ml.cheque.pay', { name }))}</span>
      <button type="button" class="fq-ml-cheque-go" data-action="ml.cheque">${esc(T('ml.cheque.continue'))}</button>
    </div>`;
  }

  // 9.94m: THE MODE'S RULES, WHICH NO PLAYER COULD REACH BEFORE. The mode declared rules: () => STR('ml.rules') and
  // nothing rendered it: the app's only rules sheet is the board's, behind the toolbar this mode does not draw, so the
  // text was guarded by an assertion and read by nobody. One sheet, opened from the picker before a seat is chosen and
  // from a «؟» in the studio for a player mid-run, both showing the same string.
  // THE HEADING IS COMPOSED, NOT WRITTEN: the mode's name comes from FQ.names through FQ.modeName(), because the gate
  // holds every mode name to one place (check.sh:143) and a name typed into the strings layer is exactly what that rule
  // is for. The sheet's own word is the prefix.
  const rulesTitle = () => STR('ml.rules.title') + ' ' + FQ.modeName(id);
  const rulesSheet = () => `<dialog class="fq-ml-sheet fq-ml-rules" aria-labelledby="fq-ml-rules-title"><div class="fq-ml-sheet-header"><h2 id="fq-ml-rules-title">${esc(rulesTitle())}</h2><button type="button" class="fq-ml-close" data-action="ml.close" autofocus>${STR('ml.close')}</button></div><p class="fq-ml-rules-body">${esc(STR('ml.rules'))}</p></dialog>`;

  function stage(q, phase, pick, level, enter) {
    const { amounts, milestones } = settings();
    const wrong = phase === 'reveal' && q.correctIndex !== pick;
    const status = phase === 'between' ? '' : phase === 'reveal' ? (wrong ? STR('ml.wrong') : STR('ml.correct')) : phase === 'lock' ? STR('ml.locked') : phase === 'pick' ? STR('ml.pending') : STR('ml.pick');
    const action = phase === 'between' ? 'none' : phase === 'reveal' && (wrong || level === amounts.length) ? 'finish' : phase === 'reveal' ? 'next' : phase === 'lock' ? 'reveal' : 'lock';
    const label = action === 'none' ? '' : action === 'finish' ? STR('ml.finish') : action === 'next' ? STR('ml.next') : action === 'reveal' ? STR('ml.reveal') : STR('ml.lock');
    const ladder = STR('ml.ladder');
    // The cheque is offered only where the show offers it: on the rungs that are already banked, after the answer
    // that got you there, and never on the last one. Taking it ends the round as a win with that amount kept.
    const walkable = phase === 'reveal' && pick === q.correctIndex && milestones.indexOf(level) >= 0 && level < amounts.length;
    const walkAmount = walkable ? format(amounts[level - 1]) : '';
    const walkLabel = walkable ? (T('ml.walk.take', { amount: walkAmount }) || ('اقبض ' + walkAmount)) : '';
    const plan = phase === 'reveal' && !state().revealDone ? revealPlan(q, pick) : null;
    return `<section class="fq-ml-stage" dir="rtl" data-phase="${phase}" data-level="${level}"${enter ? ' data-enter' : ''}${plan ? ` data-reveal-pending="${plan.total}"` : ''} aria-label="${esc(FQ.modeName(id))}">
      <div class="fq-ml-atmosphere" aria-hidden="true"><div class="fq-ml-floor"></div></div>${studioLayer()}
      <div class="fq-ml-layout">
        <header class="fq-ml-header"><span class="fq-ml-wordmark">${esc(FQ.modeName(id))}</span>
          <button type="button" class="fq-ml-strip" data-action="ml.ladder" aria-haspopup="dialog" aria-label="${esc(ladder + ': ' + levelLabel(level, amounts.length) + '، ' + format(amounts[level - 1]))}">
            <span>${levelLabel(level, amounts.length)}</span><bdi dir="ltr">${format(amounts[level - 1])}</bdi><svg viewBox="0 0 14 14" aria-hidden="true"><path d="m3 8 4-4 4 4"/></svg>
          </button>
        </header>
        <aside class="fq-ml-rail" aria-label="${esc(ladder)}"><h2>${ladder}</h2>${rungList(level)}</aside>
        <main class="fq-ml-board">
          ${state().hostText ? `<p class="fq-ml-host" aria-hidden="true">${esc(state().hostText)}</p>` : ''}
          ${phase === 'cheque' ? chequePlate(state().cheque || 0, playerName()) : `<h2 class="fq-ml-plate fq-ml-question" tabindex="-1" dir="auto">${valid(q.category) ? `<span class="fq-ml-cat">${esc(q.category)}</span>` : ''}<span class="fq-ml-prompt">${esc(q.prompt)}</span></h2>
          <div class="fq-ml-answers">${q.choices.map((text, i) => answer(q, phase, pick, text, i, plan)).join('')}</div>
          ${phase === 'cheque' ? '' : `<div class="fq-ml-lifelines" aria-hidden="true" data-reserved="lifelines"><span></span><span></span><span></span></div>`}`}
          ${phase === 'cheque' ? '' : `<div class="fq-ml-controls"><p class="fq-ml-status" role="status"${plan ? ` data-text="${esc(status)}"` : ''}>${plan ? '' : status}</p><span class="fq-ml-actions">${walkable ? `<button type="button" class="fq-ml-walk" data-action="ml.walk"${plan ? ' disabled' : ''}>${esc(walkLabel)}</button>` : ''}${action === 'none' ? '' : `<button type="button" class="fq-ml-advance" data-action="ml.${action}"${phase === 'ask' || plan ? ' disabled' : ''}>${label}</button>`}</span></div>`}
        </main>
      </div>
      <button type="button" class="fq-ml-mute" data-action="ml.mute" aria-pressed="${muted()}" aria-label="${esc(muted() ? STR('sound.unmute') : STR('sound.mute'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3l4-4v14l-4-4H4z"/><path d="${muted() ? 'M16 9l5 6M21 9l-5 6' : 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12'}"/></svg></button>
      <button type="button" class="fq-ml-help" data-action="ml.rules" aria-label="${esc(rulesTitle())}">${esc(STR('ml.rules.help'))}</button>
      ${preview ? `<button type="button" class="fq-ml-preview-exit" data-action="ml.exit">${STR('ml.close')}</button>` : ''}
      <dialog class="fq-ml-sheet" aria-labelledby="fq-ml-sheet-title"><div class="fq-ml-sheet-header"><h2 id="fq-ml-sheet-title">${ladder}</h2><button type="button" class="fq-ml-close" data-action="ml.close" autofocus>${STR('ml.close')}</button></div>${rungList(level)}</dialog>${rulesSheet()}
    </section>`;
  }

  function paper(label, exit = false) {
    return `<section class="fq-ml-paper" dir="rtl"><h2>${esc(FQ.modeName(id))}</h2><p>${label}</p>${exit ? `<button type="button" data-action="ml.exit">${STR('ml.exit')}</button>` : ''}</section>`;
  }

  function resultPaper(g) {
    const { amounts, milestones } = settings();
    const walked = g.walked || 0;
    const won = !walked && g.level === amounts.length && g.pick === g.question.correctIndex;
    const paidLevel = won ? g.level : [...milestones].reverse().find((safe) => safe < g.level) || 0;
    const total = walked || (paidLevel ? amounts[paidLevel - 1] : 0);
    const title = walked ? (T('ml.result_walk') || 'وقفت بالفلوس') : won ? STR('ml.result_win') : STR('ml.result_loss');
    const description = won || walked ? '' : paidLevel ? STR('ml.result_safety') : STR('ml.result_zero');
    return `<section class="fq-ml-paper fq-ml-result" dir="rtl" aria-labelledby="fq-ml-result-title">
      <span class="fq-ml-result-mode">${esc(FQ.modeName(id))}</span><h2 id="fq-ml-result-title" tabindex="-1">${title}</h2>
      ${description ? `<p class="fq-ml-result-copy">${description}</p>` : ''}
      <p class="fq-ml-total"><span>${STR('ml.result_total')}</span><bdi dir="ltr">${format(total)}</bdi></p>
      <div class="fq-ml-result-actions"><button type="button" data-action="ml.replay">${STR('ml.play_again')}</button><button type="button" data-action="ml.recast">${STR('ml.picker.change')}</button><button type="button" data-action="ml.exit">${STR('ml.exit')}</button></div>
    </section>`;
  }

  function show(focus) {
    const root = preview?.root;
    const scope = root || document;
    const studio = scope.querySelector('.fq-ml-studio');
    const level = scope.querySelector('.fq-ml-stage')?.dataset.level;
    const oldRung = scope.querySelector('.fq-ml-rail [aria-current="step"]')?.getBoundingClientRect();
    if (root) root.innerHTML = FQ.millionaire.mode.render();
    else render();
    placeStudio(scope, studio);
    if (level && level !== scope.querySelector('.fq-ml-stage')?.dataset.level && !reduceMotion()) {
      const rail = scope.querySelector('.fq-ml-rail');
      const newRung = rail?.querySelector('[aria-current="step"]')?.getBoundingClientRect();
      if (oldRung?.height && newRung?.height) {
        const highlight = document.createElement('i');
        highlight.className = 'fq-ml-rung-travel';
        const frame = rail.getBoundingClientRect();
        Object.assign(highlight.style, { left: `${newRung.left - frame.left}px`, top: `${newRung.top - frame.top}px`, width: `${newRung.width}px`, height: `${newRung.height}px` });
        rail.append(highlight);
        highlight.animate([{ transform: `translateY(${oldRung.top - newRung.top}px)`, opacity: 0.8 }, { transform: 'none', opacity: 0 }], { duration: 240, easing: 'ease-out' }).onfinish = () => highlight.remove();
      } else {
        // THE COLLAPSED LADDER STILL HAS TO MOVE. Below the width where the rail is drawn, the ladder is a strip in
        // the header, and a rung landing used to be a 140ms blink of the amount - the one moment the whole mode is
        // about, reduced to a fade. The new amount now rolls up into place with the rung label, so the strip says
        // "you moved" in the same beat the plates do. Same 240ms as the rail's travel, so the two sizes feel alike.
        const strip = scope.querySelector('.fq-ml-strip');
        const amount = strip?.querySelector('bdi');
        const label = strip?.querySelector('span');
        if (amount) {
          amount.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.7,.25,1)' });
          strip.animate([{ backgroundColor: 'rgb(246 132 10 / 0.26)' }, { backgroundColor: 'rgb(246 132 10 / 0)' }], { duration: 420, easing: 'ease-out' });
        }
        if (label) label.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
      }
    }
    startReveal(scope);
    const g = state();
    if (g.door) {
      g.door = false;
      const rect = drawDoor(scope);
      // With reduced motion there is no push, so the door is taken off the stage here: left in place it would
      // sit over the plates for the rest of the round.
      if (!rect || pushDoor(scope, rect) === null) scope.querySelector('.fq-ml-door')?.remove();
    }
    if (focus) (root || document).querySelector(focus)?.focus({ preventScroll: true });
  }

  const muted = () => { try { return typeof CFG !== 'undefined' && !!CFG.mute; } catch (e) { return false; } };

  function active() {
    return !DISPLAY && playing() && state().question;
  }

  function setQuestion(level, question = questionAt(level)) {
    const g = state();
    g.level = level;
    g.question = question;
    g.phase = 'ask';
    g.pick = null;
    g.walked = 0;
    g.revealDone = false;
    g.enter = level === 1;
    return !!question;
  }

  FQ.act('ml.choose', (el) => {
    const g = state();
    if (g.question && g.phase !== 'done') return;
    const chosenId = el?.dataset.cast;
    if (playerIds.indexOf(chosenId) < 0) return;
    if (isTint(chosenId)) {
      // «أنت» is the one seat with a name, so the colour is chosen first and the round starts from the button.
      const field = el.closest('.fq-ml-picker')?.querySelector('.fq-ml-name-input');
      g.draft = field ? field.value : (g.draft || '');
      g.pickTint = chosenId;
      render();
      document.querySelector('.fq-ml-name-input')?.focus();
      return;
    }
    setPlayer(chosenId);
    beginRound();
  });
  FQ.act('ml.start', () => {
    const g = state();
    if (!isTint(g.pickTint)) return;
    const tint = g.pickTint;
    const field = document.querySelector('.fq-ml-name-input');
    setPlayer(tint, field ? field.value : '');
    beginRound();
  });
  FQ.act('ml.recast', () => {
    clearTimeout(beatTimer); beatTimer = 0;
    const g = state();
    g.player = null;
    g.question = null;
    g.phase = 'ask';
    g.custom = false;
    g.pickTint = '';
    g.hostText = '';
    g.hostUsed = {};
    speech.stop(); stopClips();
    show('#fq-ml-picker-title');
  });
  FQ.act('ml.pick', (el) => {
    if (!active()) return;
    sound.cue('pick');
    const g = state();
    const raw = el?.dataset.choice;
    if (!['0', '1', '2', '3'].includes(raw) || !['ask', 'pick'].includes(g.phase)) return;
    g.pick = Number(raw);
    g.phase = 'pick';
    advanceHost('pick');
    show(`.fq-ml-answer[data-choice="${raw}"]`);
  });
  FQ.act('ml.lock', () => {
    if (!active() || state().phase !== 'pick') return;
    sound.cue('lock');
    crowdSay('clap');
    state().phase = 'lock';
    advanceHost('lock');
    show('.fq-ml-advance');
  });
  FQ.act('ml.reveal', () => {
    if (!active() || state().phase !== 'lock') return;
    state().phase = 'reveal';
    state().revealDone = false;
    advanceHost('reveal');
    // Focus goes to the question while the plates are going out, and moves to the button when the staging ends.
    show('.fq-ml-question');
  });
  FQ.act('ml.walk', () => {
    if (!active() || !revealReady()) return;
    const g = state();
    const { amounts, milestones } = settings();
    if (g.phase !== 'reveal' || g.pick !== g.question.correctIndex) return;
    if (milestones.indexOf(g.level) < 0 || g.level >= amounts.length) return;
    g.walked = amounts[g.level - 1];
    g.cheque = g.walked;
    g.phase = 'cheque';
    speech.stop();
    advanceHost('cheque');
    show('.fq-ml-cheque-go');
  });
  FQ.act('ml.mute', () => {
    try {
      if (typeof hTog === 'function') hTog('mute');
      else { CFG.mute = !CFG.mute; if (typeof saveCfg === 'function') saveCfg(); }
    } catch (e) { diag('18c-millionaire.js: mute', e); }
    if (muted()) { speech.stop(); stopClips(); sound.stop(); }
    show('.fq-ml-mute');
  });
  // THE BEAT BETWEEN QUESTIONS. The rung changes, and the studio used to change nothing: the next question simply
  // appeared as if the last answer had never happened. Now the rung lands first - the strip and the ladder take the
  // new amount, the rail's highlight travels to it, the room reacts - the host says the answer landed, and only then
  // does the next question come up. Half a second of consequence, not an animation: the plates go out, the player
  // sees the rung they earned, and the next question arrives on a cleared stage.
  function afterBeat(next) {
    clearTimeout(beatTimer);
    beatTimer = setTimeout(() => {
      beatTimer = 0;
      const g = state();
      if (g.phase !== 'between' || !playing()) return;
      setQuestion(g.level, next);
      advanceHost('ask');
      // No render() before show(): show() renders, and it compares the level in the DOM before and after that
      // render to decide whether the ladder moved. Rendering first made both readings the same number, so the
      // rung never animated on the one path a player actually takes - the beat between questions.
      show('.fq-ml-question');
    }, reduceMotion() ? 0 : BETWEEN_MS);
  }
  FQ.act('ml.next', () => {
    if (!active() || !revealReady()) return;
    const g = state();
    if (g.phase !== 'reveal' || g.pick !== g.question.correctIndex || g.level >= settings().amounts.length) return;
    const next = questionAt(g.level + 1);
    if (!next) { g.phase = 'unavailable'; show(); return; }
    sound.cue('rise');
    g.level += 1;
    g.phase = 'between';
    g.pick = null;
    g.revealDone = false;
    g.walked = 0;
    advanceHost('land');
    // show() renders, and it reads the rung out of the DOM before and after that render to decide whether the
    // ladder moved. A render() first made both readings the same number, so the rung never animated on the path a
    // player takes every question. The beat that follows re-renders into the next question, by which time the level
    // is already the new one, so the ladder moves exactly once.
    show('.fq-ml-question');
    afterBeat(next);
  });
  FQ.act('ml.finish', () => {
    if (!active() || !revealReady()) return;
    const g = state();
    if (g.phase !== 'reveal' || (g.pick === g.question.correctIndex && g.level !== settings().amounts.length)) return;
    // A win gets the cheque in the studio first; a loss has nothing to present and goes straight to the card.
    if (g.pick === g.question.correctIndex) {
      g.cheque = settings().amounts[g.level - 1];
      g.phase = 'cheque';
      advanceHost('cheque');
      show('.fq-ml-cheque-go');
      return;
    }
    g.phase = 'done';
    show('#fq-ml-result-title');
  });
  // The cheque is presented, then the round is over: the paper card carries the number and the three ways out.
  FQ.act('ml.cheque', () => {
    const g = state();
    if (g.phase !== 'cheque') return;
    g.phase = 'done';
    show('#fq-ml-result-title');
  });
  FQ.act('ml.replay', () => {
    clearTimeout(beatTimer); beatTimer = 0;
    if (!active() || state().phase !== 'done') return;
    sound.stop();
    FQ.millionaire.mode.start();
  });
  FQ.act('ml.exit', () => {
    clearTimeout(beatTimer); beatTimer = 0;
    sound.stop();
    if (preview) { preview.root.close(); return; }
    if (DISPLAY || FQ.modes.cur()?.id !== id) return;
    S.view = 'setup';
    S.fmt = 'board';
    render();
    openHome();
  });
  FQ.act('ml.ladder', () => document.querySelector('.fq-ml-sheet:not([open])')?.showModal());
  FQ.act('ml.rules', () => document.querySelector('.fq-ml-rules:not([open])')?.showModal());
  FQ.act('ml.close', () => document.querySelector('.fq-ml-sheet[open]')?.close());

  FQ.millionaire = Object.freeze({
    ready,
    openPreview,
    // The cues, for a native host that wants to play the same ones. Nothing in the page needs this.
    sound,
    // The cast is a flat id list: one line swaps a placeholder for a 3D render, and nothing in the
    // layout knows how the art was made. Ids are the six roster ids, the three player colours, 'host' and 'backdrop'.
    setCastArt(assets) {
      if (playing()) throw new Error('Cannot replace cast art during a round');
      if (assets === null) { castArt = {}; paintStudio(document.querySelector('.fq-ml-studio')); return; }
      if (!assets || typeof assets !== 'object') throw new TypeError('Cast art must be an object of id to URL');
      const keys = Object.keys(assets);
      keys.forEach((key) => {
        if (castIds.indexOf(key) < 0) throw new TypeError('Unknown cast id: ' + key);
        const value = assets[key];
        if (typeof value === 'string') { if (!valid(value)) throw new TypeError('Cast art for ' + key + ' must be a URL'); return; }
        if (!value || typeof value !== 'object') throw new TypeError('Cast art for ' + key + ' must be a URL or a beat map');
        Object.keys(value).forEach((beat) => {
          if (beat === 'beats') {
            // The cell order for this character: one beat name per cell, in the order the atlas was drawn.
            if (!Array.isArray(value.beats) || value.beats.length !== castBeats.length) throw new TypeError('Cast beats for ' + key + ' must be one name per cell');
            value.beats.forEach((name) => { if (castBeats.indexOf(name) < 0) throw new TypeError('Unknown beat for ' + key + ': ' + name); });
            return;
          }
          if (beat === 'top') {
            // Where this character's heads start inside their cells, one number per atlas row, for the bust crop.
            if (!Array.isArray(value.top) || value.top.length !== CAST_GRID.rows) throw new TypeError('Cast top for ' + key + ' must be one number per row');
            value.top.forEach((n) => { if (!(n >= 0 && n <= 0.5)) throw new TypeError('Cast top for ' + key + ' must be a fraction of the cell'); });
            return;
          }
          if (beat !== 'atlas' && castBeats.indexOf(beat) < 0) throw new TypeError('Unknown beat for ' + key + ': ' + beat);
          if (!valid(value[beat])) throw new TypeError('Cast art ' + key + '.' + beat + ' must be a URL');
        });
      });
      castArt = Object.assign({}, castArt, assets);
      paintStudio(document.querySelector('.fq-ml-studio'));
    },
    // The seat seam. Until the Flutter side's seats.json exists, the mode's own picker is the only source: it calls
    // setSeat with the chosen seat, and with nothing chosen the slot reads as the default, girl. When seats.json
    // arrives it becomes a SECOND source and the page's picker still wins inside the page, so a player who changes
    // character here is not overruled by a file written on another screen. Both directions go through the same
    // validator the picker writes, so a family seat carrying a name is rejected either way.
    seat: () => seatOr(state().player),
    setSeat(raw) {
      const next = seat(raw);
      const g = state();
      g.player = next;
      g.custom = false;
      g.draft = '';
      g.pickTint = '';
      try { if (typeof save === 'function') save(); } catch (e) { diag('18c-millionaire.js: save', e); }
      return next;
    },
    // Flutter owns the appearance editor. Register it here and the create-your-own card hands the
    // player to it; it returns {name, look} or null to fall back to the typed name.
    setCreator(fn) { creator = typeof fn === 'function' ? fn : null; },
    // The host's device voice is a seam too: register a speaker and every host line goes through it.
    setVoice(fn) { voice = typeof fn === 'function' ? fn : null; },
    hostLine,
    // The recorded host lines, keyed by their own string keys. Not setVoice(): that seam takes a function and is
    // how a host takes over the whole device voice, and two keys of the same name in this object would have
    // silently replaced one with the other.
    setHostVoice(map) {
      if (map === null) { stopClips(); voiceFiles = {}; clips.clear(); return; }
      if (typeof map !== 'object') throw new TypeError('Millionaire voice map must be an object of key -> url');
      const next = {};
      Object.keys(map).forEach((key) => { if (valid(key) && valid(map[key])) next[key] = String(map[key]); });
      voiceFiles = next;
      Object.keys(next).forEach((key) => { try { clipFor(next[key]); } catch (e) { diag('18c-millionaire.js: voice clip', e); } });
    },
    // Inert until clips exist: see the CROWD block above for the contract.
    setCrowd(provider) {
      setCrowdProvider(provider);
    },
    // The generated set, by base URL (ending in a slash). useCrowdClips wires it; crowdClips returns the provider
    // without wiring it, for a caller that wants to hand it to setCrowd itself.
    crowdClips(base) { return makeCrowdClips(base); },
    useCrowdClips(base) { setCrowdProvider(makeCrowdClips(base)); },
    setBank(provider) {
      if (playing()) throw new Error('Cannot replace the Millionaire bank during a round');
      if (provider !== null && typeof provider?.get !== 'function') throw new TypeError('Millionaire bank must expose get(level)');
      bank = provider;
    },
    mode: {
      // SOLO, by the owner's decision (recorded here on purpose, not left as an accident of the slice): one
      // contestant, the host, and a personal score that becomes coins. Two-team play was an earlier idea for
      // isolating the playing team in the light; it does not fit the cheque-and-coins ending, so teams stays [1].
      // No shared history, persisted scores, TV state or live door in this slice either.
      icon: 'board', teams: [1], steps: [], history: false, order: 20,
      // 9.94: THE RULES ARE READ BY A PLAYER, NOT BY A TEST. This returned an empty string - a placeholder from the
      // slice - and the mode contract's "rules text is a string" assertion wants more than twenty characters, so it
      // failed for the one reason a rule can fail: there was nothing in it. The text below says what the mode asks of
      // the player in the app's own voice, in the same register as the board's how-to-play line, and it is a function
      // because the shell requires one (define() rejects a string in this field).
      rules: () => STR('ml.rules'),
      start() {
        const g = state();
        if (!preview) S.view = id;
        if (!g.player) { g.custom = false; show('#fq-ml-picker-title'); return; }
        g.hostUsed = {};
        g.door = true;
        bank?.begin?.();
        setQuestion(1);
        advanceHost('ask');
        show('.fq-ml-question');
      },
      render() {
        // Reached when the shell paints this mode while it is not the one playing - the waiting paper is a dead end
        // without its exit control, and a dead end is exactly what a stale S.fmt produced on the new-game route.
        if (!playing() || DISPLAY) return paper(STR('ml.waiting'), true);
        const g = state();
        if (!g.player) return picker(g);
        if (g.phase === 'done') return resultPaper(g);
        if (!g.question || g.phase === 'unavailable') return paper(STR('ml.waiting'), true);
        const enter = g.enter;
        g.enter = false;
        return stage(g.question, g.phase, g.pick, g.level, enter);
      },
      live: () => S.view === id && !!state().question && !['done', 'unavailable'].includes(state().phase),
      // Any render path repaints the cast, not only the ones that go through show(), so a re-render from the
      // shell cannot leave the studio with empty character slots.
      afterRender() {
        const studio = document.querySelector('.fq-ml-studio');
        if (studio) placeStudio(document, studio);
        startReveal(document);
      },
      resume: () => show('.fq-ml-question'),
      liveSummary: () => levelLabel(state().level || 1, settings().amounts.length),
      idle: () => S.view !== id || !state().question || ['done', 'unavailable'].includes(state().phase),
    },
  });
})();
