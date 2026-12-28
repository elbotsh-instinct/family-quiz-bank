/* «الطريق» — a race on one track. Prototype for the mini-games lane.
   One rule: a correct answer moves you as many steps as the difficulty you chose, and a wrong one moves you back
   what that difficulty costs (easy costs nothing, medium one step, hard two). First to the end of the road wins. */
(() => {
  'use strict';
  const FQROAD = (window.FQROAD = {});

  // steps per tier, straight from the points the game already pays: 10 / 20 / 30
  // The three buttons have to be a real choice, so the steps and the penalties are set from a simulation,
  // not from the points. With 2 steps and no penalty, medium won 73.5 % of mixed races and easy 2.4 %:
  // one button pretending to be three. These numbers (see sim.py) put the three within reach of each other
  // and make the best button depend on how good you actually are at that tier.
  const TIER = {
    easy:   { label: 'سهل',    steps: 1, points: 10, back: 0 },
    medium: { label: 'متوسط',  steps: 2, points: 20, back: 1 },
    hard:   { label: 'صعب',    steps: 4, points: 30, back: 2 },
  };
  const ORDER = ['easy', 'medium', 'hard'];

  // 1087: THE STRIP ASKS ABOUT AN ANSWER, NOT ABOUT THE CARD, AND ASKS BEFORE IT TAKES ITS OWN HEIGHT.
  // 1083 measured the CARD's bottom against the scrollport, and the card carries padding and a shadow that are allowed
  // to run past the edge. On the 131-character question and on every picture row that fired the strip with all four
  // answers on screen: the card ended 29 px past the port while the last answer's bottom sat 9 px inside it. The strip
  // then took 28 px off the port, which turned a 10 px overflow of the box into 38 px of scroll of the content - a strip
  // telling the player there were answers below when there were none, which is the same class as the emoji settle loop.
  // So: the last ANSWER against the port, and the port at its FULL height (the panel's content box), never against the
  // port the strip has already shrunk - or the decision changes the geometry it was made from.
  const STRIP_H = 28; // the strip's own height; paired with 27-road.css's calc(100% - 28px)
  // 1091: the box that actually scrolls - the root, or the box it sits in. fitRoad is defined outside mount(), so this
  // has to live out here too: a helper inside mount() was a ReferenceError the moment fitRoad called it, and the class
  // it feeds simply never went true. The pixels caught it; the fast check does not run this code.
  function roadScrollBox(root) {
    return root.scrollHeight > root.clientHeight + 1
      ? root
      : root.parentElement && root.parentElement.scrollHeight > root.parentElement.clientHeight + 1
        ? root.parentElement
        : null;
  }

  // 1091/1092: the cue's end state, at module level for the same reason roadScrollBox is: fitRoad is defined outside
  // mount() and calls this. It was a mount-local arrow, so every fitRoad call threw "cueUpdate is not defined" AFTER the
  // strip class was set - the strip still drew, which is why nothing looked wrong, but paintTurn() after it never ran and
  // the re-measure that 1092 adds never ran either. The error was found by a window.onerror hook, not by a test.
  function roadCueUpdate(root) {
    const sc = roadScrollBox(root);
    if (!sc) { root.classList.remove('fq-road-end'); return; }
    root.classList.toggle('fq-road-end', sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2);
  }

  // 1100: A SCREEN THAT FOLLOWS A SCROLLED CARD MUST NOT INHERIT ITS SCROLL STATE. The dial and the finish screen
  // draw into the same card, inside the same root, so a question the player scrolled to its end left the port at its
  // maximum scrollTop and the three scroll classes (over, scrolls, end) still set. The dial then drew the "there are
  // answers below" strip over a screen with no answers, and a scroll cue with nothing below it. Measured on the
  // served 1096 at 640x360: after a tap the dial rendered at scrollTop 40, that screen's own maximum, with all three
  // classes on. The classes describe the question, so a screen with no question drops them and goes to the top.
  // roadCueUpdate is deliberately NOT called here: it would re-add fq-road-end on a screen that does not scroll, and
  // the next deal's fitRoad sets the cue for the question that is actually on screen.
  function roadResetView(root) {
    const sc = roadScrollBox(root);
    if (sc) sc.scrollTop = 0;
    if (root.scrollTop) root.scrollTop = 0;
    root.classList.remove('fq-road-over', 'fq-road-scrolls', 'fq-road-end');
  }

  function fitRoad(root, card, resetScroll) {
    const port = root.parentElement || root;
    const panel = port.closest ? port.closest('.fq-road-panel') || port : port;
    const cs = getComputedStyle(panel);
    const fullBottom =
      panel.getBoundingClientRect().bottom - (parseFloat(cs.paddingBottom) || 0) - (parseFloat(cs.borderBottomWidth) || 0);
    const ans = card.querySelectorAll('.fq-road-opt');
    // 1095: MEASURE IN CONTENT COORDINATES, NOT SCREEN ONES. getBoundingClientRect is screen space and the answers live
    // inside the box that scrolls, so the player's own swipe lifted every answer by scrollTop before the next pass read
    // it. The pass then saw the card as entering, dropped the cue class and gave the port its 28 px back - mid-swipe, under
    // the player's finger - and the cue did not come back for that question. A player who did the right thing, scrolling
    // to read the rest, lost the only thing that told them there was a rest. Adding the scroller's scrollTop makes the
    // measurement invariant to where the player has scrolled. Only when the ROOT is the scroller: if the box that scrolls
    // is the root's parent, the panel scrolls with it and the two sides of the comparison move together already.
    const scroller = roadScrollBox(root);
    const scrolled = scroller && scroller === root ? scroller.scrollTop : 0;
    const lastOf = () =>
      (ans.length ? ans[ans.length - 1].getBoundingClientRect().bottom : card.getBoundingClientRect().bottom) + scrolled;
    const last = lastOf();
    // 1105: THE PICTURE IS SIZED FROM THE ROOM THE CARD HAS, NOT FROM A BOX AN EARLIER PASS ALREADY SHRANK.
    // Until now the cap was h - over, where h was the box's CURRENT height and over was how far the last answer sat past
    // the port. Both numbers came from the layout the previous pass had already capped, so every later pass computed a
    // new cap from its own earlier output: the cap could only ratchet down, it could never give height back, and a row
    // capped once at a bad moment kept a small picture for the rest of the session. Measured on 1104 at 1024x768 the pair
    // sat at 69 px in a 644 px card with 48 px of room going spare, and at 1280x800 at 101 px with 45 px spare; nothing
    // about either card at rest asked for a picture that small.
    // THE RULE NOW, and it is the auditor's: clear the cap and measure the picture at the size the CSS alone gives it;
    // take the overflow with no cap (need); the picture may give back at most its own height minus PICS_FLOOR (ceiling);
    // cap only when need is at most the ceiling, and then cap by exactly the need, so the card lands at zero overflow
    // rather than at the reduced-but-still-scrolling state 1103 shipped at 320x568 (41.8 px still past) and at tablet
    // (60.1 px past). Where the ceiling does not cover the need, no cap: the card was going to scroll whatever the picture
    // did, the strip already says so, and shrinking the picture buys nothing and costs the aid.
    const pics = card.querySelector('.fq-road-pics');
    if (pics) {
      const wasCapped = pics.dataset.cap === '1' || !!pics.style.maxHeight;
      if (wasCapped) {
        pics.removeAttribute('data-cap');
        pics.style.removeProperty('--fq-pics-cap');
        pics.style.maxHeight = '';
        pics.style.overflow = '';
      }
      const pr0 = pics.getBoundingClientRect();
      const ar0 = ans.length ? ans[0].getBoundingClientRect() : null;
      // 1100: A PICTURE BESIDE THE ANSWERS BUYS NOTHING BY SHRINKING. In the short-landscape layout the pictures and the
      // answers sit in two columns of one row, so the card's height is the answers' height and the picture's box sits level
      // with them. Measured at 915x412 with the old rule still shrinking blind: the picture went 109 -> 40 and the card
      // overflowed exactly as much as before. The test is whether the two boxes share a vertical band.
      const beside = !!ar0 && pr0.bottom > ar0.top + 1 && pr0.top < ar0.bottom - 1;
      const natural = pr0.height;
      // 1105: need IS THE CARD'S OVERFLOW ABOVE THE PANEL'S CONTENT EDGE, not the scroller's content overflow. The two are
      // different numbers: the scroller also carries the verdict row and the card's own padding and shadow. Measured at
      // 1024x768 on the same build, c16-0542 was 140.4 px past the edge as a card and 178 as scroller content, and using
      // the larger number made the ceiling look unable to cover the need, so nothing capped at tablet at all.
      // 1105: need is the card's overflow past the panel edge PLUS what the scroller still has below it. The two are not the
      // same question - the scroller also carries the verdict row and the card's bottom padding - and a card that lands
      // exactly on the edge still leaves a 7 px swipe at 320x568. Seven pixels is the same gesture as forty: the player
      // learns the card moves and swipes every time. Main's call, 01:32 EET, was to remove it while the picture stays at
      // or above 55, which at 320 takes the pictures from 68 and 104 to 61 and 97.
      const cardNeed = Math.max(0, Math.ceil(card.getBoundingClientRect().bottom + scrolled - fullBottom));
      // 1105: THE TAIL IS INSIDE THE SCROLLER OVERFLOW, NOT BESIDE IT. Adding the two double-counts: measured at 320x568 the
      // card was 0 over the edge and the scroller 7 over with the cap on, but with the cap cleared the scroller is 66 over -
      // the same 66 that has to come off to stop the swipe. So the quantity to give back is the scroller's own overflow
      // with no cap, and the card measure is kept only as the fallback when there is no scroller to ask. At 320 that is
      // exactly the 61 and 97 Main asked for; at 1024 and 1280 it is the number that refuses a cap below 55.
      const need = scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : cardNeed;
      // the picture cells carry 2 px of vertical margin each side, so the image is PICS_MARGIN shorter than its box
      // 1105: ONE RULE, AND IT IS ABOUT LEGIBILITY, NOT ARITHMETIC. A cap is only worth making if the picture it produces
      // is still readable: at least PIC_MIN on its smaller side. Below that the player gets a smudge that fits instead of a
      // picture that needs a swipe, which is the worse trade - measured at 1024x768, where c16-0542 and c15-0018 would have
      // capped to 42 and 43. The old 40 px floor is gone with it; there is nothing left to reconcile.
      // The extra pixel: rounding left 1 px of scroll on the pair at 320x568 (478 against 477) when the cap was the need
      // exactly, so the cap gives one more than the need and the card lands at zero or a pixel inside it.
      // 1108: THE PICTURE'S BUDGET IS COMPUTED ONCE, FROM THE THINGS THE PICTURE CANNOT MOVE.
      // The loop existed because need was measured as scroller overflow and the scroller contains the picture, so the
      // picture's height fed the number that decided the picture's height. That is circular, and no pass count fixes a
      // circle - a fixed count just picks a point on it, which is why one session settled at 81 and another at 73 on the
      // same row. But the picture changes nothing else in the card: the question sits above it and the answers below it,
      // and neither re-wraps because the picture got bigger. So measure everything that is not the picture, subtract it
      // from the port, and the remainder is the picture's budget. One pass, nothing to oscillate.
      // THE MISSING TERM WAS THE CARD'S OWN GAP. Instrumented at 1280x800 on c17-0542: card 540.3 = children 424.4 +
      // padding 44 + five 14 px gaps 70. Summing children, margins and padding and forgetting the gap understated the
      // budget by 70 px and the picture then overshot by that much plus rounding - the constant error that made every row
      // overflow by about the same amount.
      const rowImgs = [...pics.querySelectorAll('img')];
      const sizes = rowImgs.map((im) => {
        const id = im.dataset && im.dataset.pid;
        const sz = typeof PIC_SIZES !== 'undefined' && id ? PIC_SIZES[id] : null;
        return sz && sz[0] > 0 && sz[1] > 0 ? { im, w: sz[0], h: sz[1] } : null;
      });
      // nothing-then-once: an id the table does not know reserves nothing at all, and is never guessed at and corrected.
      const known = rowImgs.length > 0 && sizes.every(Boolean);
      if (!beside && known) {
        // 1108: RESET TO THE ROW'S OWN LAYOUT BEFORE MEASURING. The picture's size under the stylesheet alone - 24vh for a
        // single, 14vh for a pair, with the width caps beside them - IS today's picture, and it is what "never smaller
        // than 1106" means on a row the cap does not have to touch. Measuring it after a previous pass had written inline
        // sizes would ratchet, which is the failure this whole change exists to remove: so every pass clears its own
        // inline styles first, forces a layout, and measures from there. The clear is not visible - no paint happens
        // between these two statements.
        sizes.forEach((x) => {
          x.im.style.width = '';
          x.im.style.height = '';
          x.im.style.maxWidth = '';
          x.im.style.maxHeight = '';
        });
        delete pics.dataset.cap;
        pics.style.removeProperty('--fq-pics-cap');
        pics.style.maxHeight = 'none';
        pics.style.overflow = 'visible';
        void pics.offsetHeight;
        // THE PORT, WITHOUT MIXING COORDINATE SPACES: the scroller's client height is the height the card can occupy.
        const portH = scroller ? scroller.clientHeight : fullBottom - card.getBoundingClientRect().top;
        // 1108: THE BUDGET IS ONE SUBTRACTION, NOT A LIST OF TERMS TO REMEMBER. Everything in the scroller that is not
        // the picture is scrollHeight minus the pictures box, so the room for a picture is clientHeight minus that. The
        // sum above is kept only as the fallback when there is no scroller to ask. Instrumented at 1280x800 on c17-0542:
        // scrollHeight 932 with the picture at 224, so others 708, port 703 - and the card was 229 over, which is the
        // picture's 224 plus that 5. The sum had missed the rule strip (22.5), the answer lanes (160) and the scroller's
        // own 20 px of padding: 206.9 of constant error, which is the shape Main predicted a missing term would have.
        const picsBox = pics.getBoundingClientRect().height
          + (parseFloat(getComputedStyle(pics).marginTop) || 0) + (parseFloat(getComputedStyle(pics).marginBottom) || 0);
        // no scroller to ask: the card's own height minus the picture is the same quantity, one level down
        const othersMeasured = scroller ? scroller.scrollHeight - picsBox
          : Math.max(0, card.getBoundingClientRect().height - picsBox);
        const budget = portH - othersMeasured;
        const containerW = pics.getBoundingClientRect().width || pr0.width;
        let capped = false;
        sizes.forEach((x) => {
          const ratio = x.w / x.h;
          const minH = ratio >= 1 ? PIC_MIN : PIC_MIN / ratio;   // height that keeps the SMALLER side at PIC_MIN
          // THE ROW'S OWN HEIGHT FOR THIS PICTURE, from the stylesheet alone. The table's size is the fallback for a
          // picture that has not decoded yet and therefore lays out at nothing.
          const laid = x.im.getBoundingClientRect().height;
          const roomH = laid > 1 ? laid : Math.min(x.h, containerW / ratio);
          // 1108: A CAP THAT CANNOT REACH THE FLOOR IS NOT A CAP, IT IS A SHRINK. Main's criterion, 05:59 EET: the
          // picture must be at least as large as 1106 gives today AND at least PIC_MIN on its smaller side, both. When
          // the room cannot hold even the floor, shrinking buys a little scroll and pays for it with a much smaller
          // picture - measured at 1280x800 on c17-0542, where the room is -1: 1106 shows 288x192 and overflows 197,
          // and a floor-sized 83x55 still overflows 32. The 32 px of scroll is not worth a picture a third the size, so
          // below the floor the picture keeps its own size and the card scrolls exactly as it does today.
          // SO THE CAP APPLIES ONLY WHEN IT CAN LAND AT OR ABOVE THE FLOOR. If it can, the budget decides and the picture
          // still fits. If it cannot, the picture is left exactly as the stylesheet draws it - which is today's picture -
          // and the card scrolls as it does today. The one thing never done is trading a big picture for a small one to
          // buy back a little scroll: measured at 1280x800 on c17-0542 the room is -1 px, 1106 shows 288x192 and
          // overflows 197, and a floor-sized 83x55 would still overflow 32.
          // AND WHAT THE PICTURE IS TODAY. 1106 fits a row by shrinking the picture to the overflow, and refuses the cap
          // when the result would be under 40 px tall, leaving the picture at its own size. So today's height is the
          // fitting height when that clears 40, and roomH when it does not. It is written here only to compare against -
          // it is the build this one replaces, and the criterion is stated against it.
          const fitH = Math.min(roomH, budget);
          const todayH = budget >= 40 ? fitH : roomH;
          // THE FLOOR WINS ONLY WHERE IT BEATS TODAY. If the room holds the floor, the picture fits and stays at or above
          // it. If it does not, the floor is taken when it is BIGGER than today's picture - the row gains legibility and
          // pays in scroll, which is Main's rule for a width under 55 - and when the floor is SMALLER than today's
          // picture it is refused, because that trade is the one Main ruled out at 1024: 1106's 193x108 does not become
          // 55x55 to buy back 81 px of scroll.
          let h;
          if (budget >= minH) h = fitH;
          else if (minH > todayH) h = Math.min(roomH, minH);
          else h = roomH;
          if (h > roomH) h = roomH;                                // never upscale past the picture itself
          if (Math.round(h) >= Math.round(roomH)) return;           // nothing to take back: leave the stylesheet's picture alone
          x.im.style.width = Math.round(h * ratio) + 'px';
          x.im.style.height = Math.round(h) + 'px';
          x.im.style.maxWidth = 'none';
          x.im.style.maxHeight = 'none';
          capped = true;
        });
        if (capped) pics.dataset.cap = '1';
      }
    }
    const lastF = lastOf();
    // 1088: THE STRIP MAY NOT CREATE THE CONDITION IT REPORTS: it takes 28 px off the scroller (477 to 449), so on a row
    // 2.1 px past the port it pushed that answer to 30.4 px under. Fires only when the overflow beats its own footprint.
    // 1105: read AFTER the picture decision above, so the cue describes the card the player will actually see.
    // 1106: TWO CUES, AND THE SPLIT IS THE STRIP'S OWN HEIGHT - DO NOT TUNE IT BACK TO ZERO. The chevron carries a small
    // overflow and this strip carries a large one, because the strip costs 28 px of the port: fire it on a 19 px overflow
    // and the answer ends 47 px under instead of 19, which is a louder label on a worse screen. Measured at 915x412 on
    // c09-0104: the fourth answer 19.3 px past the edge, the chevron on screen at 30x18, the strip correctly silent. A
    // playtester reading the strip alone called that "no cue"; the chevron was there. If the chevron is judged too small to
    // be the only cue, the fix is the chevron's size and contrast, not this threshold.
    const strip = lastF > fullBottom + STRIP_H;
    root.classList.toggle('fq-road-over', strip);
    // 1091: MEASURE THE BOX THAT SCROLLS. 1088 asked the panel, overflow:hidden and 477/477 for ever, so the class never
    // went true. The cue is about a cut, not a scrollbar: gating on "the root scrolls" drew a chevron on 32 of the 46
    // scrolling rows at 320, 20 by <=5px of padding slack. Same predicate as the strip, one threshold lower.
    root.classList.toggle('fq-road-scrolls', !!roadScrollBox(root) && !strip && lastF > fullBottom + 1);
    // 1094: THE SCROLL RESET BELONGS TO THE DEAL, NOT TO EVERY MEASURE. The re-measure loop runs fitRoad up to twelve times
    // in the first second after a question appears, and every pass reset the port to the top, so a player's first swipe
    // was cancelled by the next pass: measured on the served 1092, scroll to 70 at 100ms, still 70 at 140ms, 0 at 200ms.
    // Only the initial deal resets now; a re-measure pass re-fits and leaves the player's position alone.
    if (resetScroll) root.scrollTop = 0;
    roadCueUpdate(root);
  }
  // 1081: the emoji stimulus is its own element, split out of the sentence and sized at runtime (96..40, the largest
  // that paints on one row inside the card). Keys on the category the tag prints. Notes: emoji-1081-notes.md.
  // read at deal time, not at load
  const emojiCat = () => STR('mini.cat.emoji');
  const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{25A0}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}\u{3030}\u{303D}\u{3297}\u{3299}\uFE0F\u200D]/gu;
  const STIM_MAX = 96, STIM_MIN = 40, STIM_STEP = 8;
  // 1099: the smallest a picture row may be squeezed to when a long question needs the room back.
  // 1105: the smallest picture a cap may produce on its smaller side. Below this the cap is not worth making.
  const PIC_MIN = 55;
  // 1105: the picture cells' own vertical margins (2 px each side), the difference between the image's height and its box.
  const PICS_MARGIN = 4;
  function stimSplit(q) {
    const s = String(q || '');
    const m = s.match(EMOJI_RE);
    if (!m || !m.length) return null;
    return { stim: m.join(''), label: s.replace(EMOJI_RE, '').replace(/\s+/g, ' ').trim() };
  }
  // 1084: the test is the scroll area's, not the window's, and it SETTLES: a size that creates a scrollbar narrows the
  // card, the answers get taller, and it scrolls again. On the 1081 line at 320 that left the panel 488 of 477; this
  // lands on 80 px with the panel 477 of 477.
  function fitStim(card, stim, port) {
    const area = port || card.parentElement || card;
    const scrolls = () => area.scrollHeight > area.clientHeight + 1;
    const oneRow = (px) => stim.getBoundingClientRect().height <= px * 1.2;
    let chosen = STIM_MIN;
    for (let px = STIM_MAX; px >= STIM_MIN; px -= STIM_STEP) {
      stim.style.fontSize = px + 'px';
      if (oneRow(px) && !scrolls()) { chosen = px; break; }
    }
    stim.style.fontSize = chosen + 'px';
    for (let i = 0; i < 8 && chosen > STIM_MIN && scrolls(); i++) {
      chosen -= STIM_STEP;
      stim.style.fontSize = chosen + 'px';
    }
    return chosen;
  }

  // Characters are mapped by id so the real art drops in by editing this one table.
  // No portrait file yet: a token falls back to the character's initial on their colour.
  // One derived sheet for the whole cast, cropped from the seven accepted atlases (head only, not the body).
  // Cell order is the atlas order: host, girl, young_man, woman, man, hijab, glasses.
  const SHEET = { src: 'cast-sheet.webp', cells: 7 };
  // Keyed by index so a name change is a data edit and nothing else moves.
  // tint is the character's own shirt colour, sampled from the torso of the atlas and lifted in saturation and
  // value so a 2 px ring still reads on a dark lane. Hue stays the shirt's hue: teal shirt, teal ring.
  const CHAR = {
    c1: { name: 'لاعب ١', cell: 1, tint: '#cc5b77' },
    c2: { name: 'لاعب ٢', cell: 2, tint: '#ccae5b' },
    c3: { name: 'لاعب ٣', cell: 3, tint: '#5bccc8' },
    c4: { name: 'لاعب ٤', cell: 4, tint: '#5b72cc' },
    c5: { name: 'لاعب ٥', cell: 5, tint: '#c25bcc' },
    c6: { name: 'لاعب ٦', cell: 6, tint: '#5bcc72' },
  };
  const HOST = { name: 'المقدّم', cell: 0 };
  FQROAD.CHAR = CHAR;
  FQROAD.SHEET = SHEET;
  FQROAD.HOST = HOST;

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Exact-landing spring: retargets from current velocity, stops at rest, lands on the mark.
  function springTo(el, from, to, onEnd) {
    if (reduced() || from === to) {
      el.style.transform = `translateX(${to}px)`;
      if (onEnd) onEnd();
      return;
    }
    let x = from, v = 0, last = performance.now(), raf = 0;
    const k = 0.16, damp = 0.72;
    const step = (now) => {
      const dt = Math.min(48, now - last) / 16.667;
      last = now;
      const a = (to - x) * k;
      v = (v + a) * Math.pow(damp, dt);
      x += v * dt;
      if (Math.abs(to - x) < 0.25 && Math.abs(v) < 0.25) {
        el.style.transform = `translateX(${to}px)`;
        if (onEnd) onEnd();
        return;
      }
      el.style.transform = `translateX(${x.toFixed(2)}px)`;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }

  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  FQROAD.mount = function (root, opts) {
    const bank = (opts && opts.bank) || window.FQROAD_BANK || {};
    const steps = (opts && opts.steps) || 12;
    const ids = (opts && opts.players) || ['c1', 'c2', 'c3'];

    // 9.91b: the root carries two classes. `fq-road` is the road's identity and is what other files target;
    // `fq-road-root` is the name this lane's own css file is allowed to select, because seam 3 (css_scope.py)
    // requires every selector in an owned file to carry a class from its owner prefix (fq-road-*).
    root.classList.add('fq-road', 'fq-road-root');
    root.dataset.players = String(ids.length);
    root.style.setProperty('--fq-road-steps', String(steps));
    root.textContent = '';

    // ---- state
    const players = ids.map((id) => ({ id, ...(CHAR[id] || { name: id, src: '', tint: '#e6c169' }), at: 0, px: 0, pts: 0, right: 0, wrong: 0 }));
    const seen = new Set();
    let turn = 0;
    let live = null;      // the question on the table
    let over = false;

    // ---- dom
    const rule = el('div', 'fq-road-rule');
    // 1078: ONE LINE, THE WIN CONDITION ONLY. The paragraph used to explain all three difficulties, which the three chips
    // under the board now say next to the choice itself - and it took the first glance from the race while repeating them.
    rule.innerHTML = '<b>أول واحد يوصل آخر الطريق يكسب</b>';

    const lanes = el('div', 'fq-road-lanes');
    const card = el('div', 'fq-road-card');
    // 1083: the strip that says there is more below. It is display:none until fitRoad() measures the card past the panel.
    const more = el('div', 'fq-road-more', STR('mini.road.more'));
    // 1091: the cue for a row that is cut but too small for the strip; a chevron says "below" and withdraws at the end.
    const cue = el('div', 'fq-road-cue');
    cue.setAttribute('aria-hidden', 'true');
    root.append(rule, lanes, card);
    (root.closest('.fq-road-panel') || root).append(more, cue);
    // the scroll can arrive on the root or on the box it sits in: bind both.
    const cueUpdate = () => roadCueUpdate(root);
    root.addEventListener('scroll', cueUpdate, true);
    if (root.parentElement) root.parentElement.addEventListener('scroll', cueUpdate, true);

    const laneNodes = players.map((p) => {
      const lane = el('div', 'fq-road-lane');
      const name = el('div', 'fq-road-name', p.name);
      const track = el('div', 'fq-road-track');
      for (let i = 0; i <= steps; i++) {
        const m = el('i', 'fq-road-mark');
        m.style.right = `${(i / steps) * 100}%`;
        if (i === steps) m.dataset.goal = '1';
        track.append(m);
      }
      // the distance already covered, drawn behind the token so the race reads at a glance
      const fill = el('i', 'fq-road-fill');
      track.append(fill);
      const tok = paintTok(el('div', 'fq-road-tok'), p);
      track.append(tok);
      const num = el('div', 'fq-road-num', '0');
      lane.append(name, track, num);
      lanes.append(lane);
      return { lane, track, tok, num, fill };
    });

    // One token painter for the lane and for the finish, so the winner's face is the same cell and no extra file is
    // requested. The whole cast is one sheet: the token shows its own cell and never loads an image of its own.
    function paintTok(node, p) {
      if (p.cell != null && SHEET.src) {
        p.sheet = SHEET.src; p.sheetCells = SHEET.cells;
      }
      if (p.sheet && p.cell != null) {
        node.style.backgroundImage = `url("${p.sheet}")`;
        node.style.backgroundSize = `${(p.sheetCells || 7) * 100}% 100%`;
        node.style.backgroundPosition = `${(p.cell / Math.max(1, (p.sheetCells || 7) - 1)) * 100}% 50%`;
        node.style.backgroundRepeat = 'no-repeat';
      } else if (p.src) {
        const im = document.createElement('img');
        im.src = p.src;
        im.alt = '';
        node.append(im);
      } else {
        node.textContent = p.name.replace(/^ال/, '').slice(0, 1) || p.name.slice(0, 1);
      }
      node.style.setProperty('--tok', p.tint);
      return node;
    }

    // Token position in px, measured from the track so a mark lands exactly on the mark.
    function place(p, animate) {
      const n = laneNodes[players.indexOf(p)];
      const w = n.track.clientWidth - 12; // the dashed line is inset 6px each side
      const target = -(p.at / steps) * w; // Arabic reads right to left: the road runs leftward
      const from = p.px;
      p.px = target;
      springTo(n.tok, from, target, null);
      n.fill.style.width = 'calc(' + ((p.at / steps) * 100).toFixed(2) + '% - 12px)';
      n.fill.style.setProperty('--tok', p.tint || '');
      n.num.textContent = String(p.at);
      n.num.dataset.near = p.at >= steps - 2 ? '1' : '';
      if (animate) {
        n.lane.animate?.(
          [{ backgroundColor: 'rgba(230,193,105,.22)' }, { backgroundColor: 'transparent' }],
          { duration: 520, easing: 'ease-out' }
        );
      }
    }

    function paintTurn() {
      players.forEach((p, i) => {
        laneNodes[i].lane.dataset.turn = !over && i === turn ? '1' : '';
      });
    }

    // ---- the dial, every question, for every player
    function showDial() {
      card.textContent = '';
      if (over) return;
      roadResetView(root);
      const p = players[turn];
      const who = el('div', 'fq-road-who');
      who.innerHTML = `دور <b>${p.name}</b>`;
      const dial = el('div', 'fq-road-dial');
      ORDER.forEach((t) => {
        const b = el('button', 'fq-road-tier');
        b.type = 'button';
        b.dataset.t = t;
        const left = el('span', null, TIER[t].label);
        const cost = el('span', 'fq-road-cost');
        const backTxt = TIER[t].back === 0 ? 'ولو غلطت مش بترجع'
          : `ولو غلطت ترجع ${TIER[t].back === 1 ? 'خطوة' : TIER[t].back === 2 ? 'خطوتين' : TIER[t].back + ' خطوات'}`;
        cost.innerHTML = `${TIER[t].steps} ${TIER[t].steps === 1 ? 'خطوة' : 'خطوات'} · ${TIER[t].points}` +
          `<i>${backTxt}</i>`;
        b.append(left, cost);
        b.addEventListener('click', () => deal(t));
        dial.append(b);
      });
      card.append(who, dial);
      paintTurn();
    }

    // ---- deal one question at the chosen tier
    function deal(tier) {
      const cats = Object.keys(bank);
      let pick = null, cat = null;
      for (let tries = 0; tries < 24 && !pick; tries++) {
        cat = cats[Math.floor(Math.random() * cats.length)];
        const pool = (bank[cat] && bank[cat][tier]) || [];
        const fresh = pool.filter((q) => !seen.has(q.q));
        const from = fresh.length ? fresh : pool;
        if (from.length) pick = from[Math.floor(Math.random() * from.length)];
      }
      if (!pick) return showDial();
      seen.add(pick.q);
      live = { tier, q: pick, done: false };
      FQROAD.lastAnswer = pick.a;

      card.textContent = '';
      const p = players[turn];
      const who = el('div', 'fq-road-who');
      who.innerHTML = `دور <b>${p.name}</b>`;
      const tag = el('span', 'fq-road-tag',
        `${TIER[tier].label} · ${TIER[tier].steps} ${TIER[tier].steps === 1 ? 'خطوة' : 'خطوات'} · ${cat}`);
      const q = el('p', 'fq-road-q', pick.q);
      // 1081: an emoji question paints its characters as a stimulus above the label, and the label keeps the words.
      const split = cat && cat.indexOf(emojiCat()) >= 0 ? stimSplit(pick.q) : null;
      const stim = split ? el('div', 'fq-road-stim', split.stim) : null;
      if (split) q.textContent = split.label;
      // PAGE EDIT (lane a): a picture question is painted, not dropped. The painter is the page's own qPics(),
      // so the ids, the loading, the fitting and the labels are the same ones the main card uses.
      const pics = el('div', 'fq-road-pics');
      if (pick.imgs && pick.imgs.length && typeof qPics === 'function') {
        // 1105: decode the row's pictures before the card is painted, so the fit's first measurement is of the real picture
        if (typeof picPrime === 'function') picPrime(pick.imgs);
        pics.innerHTML = qPics(pick);
      }
      const ans = el('div', 'fq-road-ans');
      const verdict = el('div', 'fq-road-verdict');
      const opts = shuffle(pick.ch).map((c) => {
        const b = el('button', 'fq-road-opt', c);
        b.type = 'button';
        b.dataset.r = '';
        b.addEventListener('click', () => answer(b, c === pick.a, opts, verdict, pick));
        return b;
      });
      opts.forEach((b) => ans.append(b));
      card.append(who, tag, ...(stim ? [stim] : []), q, ...(pics.innerHTML ? [pics] : []), ans, verdict);
      if (stim) fitStim(card, stim, root);
      fitRoad(root, card, true);
      // 1105: the road's own re-fit, for a picture that lands after the loop below has stopped (23-pictures.js:picFit)
      window.FQROAD_REFIT = () => { try { if (card.isConnected) fitRoad(root, card, false); } catch (e) { diag('19b-road.js:refit', e); } };
      // 1092: MEASURE AGAIN WHEN THE CARD SETTLES. A picture row's height arrives with its image, and a font or a wrap can
      // move the answers after the deal. Deciding once, at deal time, meant no cue was ever drawn on a picture row: c16-0695
      // at 390x844 measured its last answer 53 px inside the port at deal and 42.3 px PAST it three hundred milliseconds
      // later, so fq-road-over stayed false and nothing was on screen. A timer, not requestAnimationFrame or a
      // ResizeObserver, because neither of those fires in a hidden or background tab and a harness is a hidden tab.
      // It re-measures until the card's height has held still for two checks, at most twelve times.
      let passes = 0, prevH = -1, still = 0;
      const remeasure = () => {
        if (!card.isConnected || passes >= 6) return;
        passes++;
        const h = card.getBoundingClientRect().height;
        fitRoad(root, card, false);
        // 1105: A PICTURE STILL ON ITS WAY IS NOT A SETTLED CARD. The loop's own stability test could see the card hold
        // still for two checks while the row's picture had not arrived, stop, and never fit again - measured at 320x568
        // on c16-0542, where the picture landed at 136 px into a box that had been fitted as a placeholder and the card
        // sat 39 px past the port with no cap. While any picture in the row has no natural size, the loop keeps going.
        // 1108: THE LOOP STOPS ON A FIXED PASS COUNT, NOT ON THE CARD'S HEIGHT. The height is an OUTPUT of the cap, so
        // "stable for two checks" was the cap's own result deciding whether the cap ran again: when the two candidate
        // states differ by 7 px the test never holds twice, the loop runs to its twelve-pass ceiling and locks on whichever
        // pass happened to be number twelve. That is why one session settled at 81 px and another at 73 on the same row,
        // with the question re-wrapping under the player about a second and a half after the deal. Six passes at 120 ms
        // is a decision that cannot move with the thing it decides, and the fonts.ready and image-load refits below still
        // cover the arrivals that come later.
        if (still < 2) setTimeout(remeasure, 120);
      };
      setTimeout(remeasure, 60);
      // 1099: A FONT THAT ARRIVES AFTER THE DEAL MOVES THE ANSWERS TOO. The loop above stops once the card's height has
      // held still for two checks, which it can do before a slow webfont lands - and on the runner that left the long
      // question's card 83.8 px past the bottom of a 320x568 screen and the play column scrolling 569 against 477 (t617
      // on b67c093, twice). One more fit when the fonts are ready, the same way 13-mini-games re-fits its own question.
      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready)
        document.fonts.ready.then(() => { try { if (card.isConnected) fitRoad(root, card, false); } catch (e) { diag('19b-road.js:fonts-fit', e); } });
      paintTurn();
    }

    // ---- answer, move, hand over
    // the answer's option buttons are `btns`, not `opts`: the mount options (and their hooks) are `opts`, and a
    // parameter of the same name silently hides them - which is exactly how a declared hook never fires.
    function answer(btn, right, btns, verdict, q) {
      if (!live || live.done) return;
      live.done = true;
      const p = players[turn];
      const t = TIER[live.tier];
      btns.forEach((b) => {
        b.disabled = true;
        if (b.textContent === q.a) b.dataset.r = 'ok';
      });
      if (!right) btn.dataset.r = 'no';

      if (right) {
        p.at = Math.min(steps, p.at + t.steps);
        p.right++;
        p.pts += t.points;
        verdict.dataset.v = 'ok';
        // the dial promises the tier's points, so the verdict pays them: no button on screen can be a promise
        // the race never keeps
        verdict.textContent = `صح! +${t.steps} ${t.steps === 1 ? 'خطوة' : 'خطوات'} · +${t.points} نقطة`;
        if (opts && typeof opts.onPoints === 'function') opts.onPoints(p.id, t.points, live.tier);
      } else {
        p.at = Math.max(0, p.at - t.back);
        p.wrong++;
        verdict.dataset.v = 'no';
        verdict.textContent = t.back ? `غلط. رجعت خطوة. الإجابة: ${q.a}` : `غلط. الإجابة: ${q.a}`;
      }
      place(p, true);

      if (p.at >= steps) return win(p);
      setTimeout(() => {
        turn = (turn + 1) % players.length;
        live = null;
        showDial();
      }, right ? 900 : 1400);
    }

    // ---- the finish: who won, the full order, and the bill for the points the dial promised
    function win(p) {
      if (over) return;
      over = true;
      live = null;
      paintTurn();
      const order = [p].concat(
        players.filter((x) => x !== p).sort((a, b) => b.at - a.at || b.pts - a.pts)
      );
      const asked = players.reduce((s, x) => s + x.right + x.wrong, 0);

      card.textContent = '';
      roadResetView(root);
      const hero = el('div', 'fq-road-fin');
      const txt = el('div', 'fq-road-fin-txt');
      txt.innerHTML =
        `<b>${p.name} وصل الأول</b>` +
        `<i>${p.right} صح · ${p.wrong} غلط · ${p.pts} نقطة</i>`;
      hero.append(paintTok(el('div', 'fq-road-tok fq-road-fin-tok'), p), txt);

      const list = el('ol', 'fq-road-stand');
      order.forEach((x, i) => {
        const li = el('li');
        if (i === 0) li.dataset.win = '1';
        li.append(
          el('b', 'fq-road-rank', String(i + 1)),
          el('span', 'fq-road-sname', x.name),
          el('span', 'fq-road-ssteps', `${x.at}/${steps}`),
          el('span', 'fq-road-spts', `${x.pts}`)
        );
        list.append(li);
      });

      const btns = el('div', 'fq-road-fin-btns');
      const again = el('button', 'fq-road-tier', 'من الأول');
      again.type = 'button';
      again.addEventListener('click', () => FQROAD.mount(root, opts));
      btns.append(again);
      if (opts && typeof opts.onExit === 'function') {
        const ex = el('button', 'fq-road-tier', 'خروج');
        ex.type = 'button';
        ex.addEventListener('click', () => opts.onExit());
        btns.append(ex);
      }

      card.append(hero, list, el('div', 'fq-road-fin-note', `${asked} سؤال في السباق`), btns);

      FQROAD.lastFinish = {
        winner: p.id,
        order: order.map((x) => ({ id: x.id, at: x.at, points: x.pts, right: x.right, wrong: x.wrong })),
        asked,
      };
      if (opts && typeof opts.onFinish === 'function') opts.onFinish(FQROAD.lastFinish);
    }

    // ---- go
    requestAnimationFrame(() => {
      players.forEach((p) => place(p, false));
      showDial();
    });

    FQROAD.state = () => ({ players: players.map((p) => ({ id: p.id, at: p.at })), turn, over });
    return { showDial, deal, place };
  };
})();

/* ---- page wiring for the road (lane a). Everything above this line is the mini-games lane's file, byte for
   byte: road-1f4e9476.js, md5 98a8263eada995398aabd6cbc22c2adb. Everything below is what the page has to hand
   it: the cast sheet's real path, the bank, the two players, and a host that fills the panel. */
FQROAD.SHEET.src = './ml/cast/sheet.webp';

// The road asks for { cat: { easy: [...], medium: [...], hard: [...] } } and every item { q, a, ch }.
// The game's bank is { version, cats: [{ name, easy, medium, hard }] }. An item that cannot be asked with
// buttons is dropped here, not at the table: no question text, fewer than two choices, or the answer missing
// from the choices. Those exist in the bank (the check screen warns about them) and a race that shows a
// question with no right button on it is worse than a race that never asks it.
function roadBank() {
  const src = BB && BB.snap;
  const out = {};
  let kept = 0,
    dropped = 0;
  if (!src || !Array.isArray(src.cats)) return out;
  src.cats.forEach((c, ci) => {
    const o = { easy: [], medium: [], hard: [] };
    ['easy', 'medium', 'hard'].forEach((t) => {
      ((c && c[t]) || []).forEach((it) => {
        const ch = it && Array.isArray(it.ch) ? it.ch.map(String) : [];
        const a = it && it.a != null ? String(it.a) : '';
        const q = it && it.q != null ? String(it.q).trim() : '';
        // a picture question is only usable when its pictures are all in img/index.json: a flag question with no
        // flag on it asks about a flag that is not there. picReady() is the page's own rule, the same one the main
        // card deals by.
        const pics = it && Array.isArray(it.imgs) ? it.imgs.map(String) : [];
        const picsOk = !pics.length || (typeof picReady === 'function' && picReady(it));
        if (q && a && ch.length >= 2 && ch.indexOf(a) >= 0 && picsOk) {
          const row = { q: q, a: a, ch: ch };
          if (pics.length) {
            row.imgs = pics;
            if (Array.isArray(it.ops)) row.ops = it.ops.map(String);
          }
          o[t].push(row);
          kept++;
        } else dropped++;
      });
    });
    if (o.easy.length || o.medium.length || o.hard.length) out[(c && c.name) || '#' + ci] = o;
  });
  FQROAD.bankStats = { kept: kept, dropped: dropped, cats: Object.keys(out).length, version: (src.version || '') + '' };
  return out;
}

// Two tokens, wearing the two names the menu has chosen. mnm() already tells two equal names apart by team.
function roadPlayers() {
  FQROAD.CHAR.r1 = Object.assign({}, FQROAD.CHAR.c1, { name: mnm(0) });
  FQROAD.CHAR.r2 = Object.assign({}, FQROAD.CHAR.c2, { name: mnm(1) });
  return ['r1', 'r2'];
}

function mRoadView() {
  // 1083: the strip lives OUTSIDE the scroller - as a sticky child it lay over the bottom line of the answers at rest.
return '<div id="roadhost" class="fq-road-panel"><div class="fq-road-scroll"></div></div>';
}

// The winner is offered the same +10 every other quick game offers, through the same toggle and the same entry
// point the mode already uses (FQ.modes.bonus). mRwOn() is the mode's own rule: toggle on, and a game with a
// score in progress. With the toggle off the race pays nothing, and that is the mode behaving, not a gap.
function mRoadReward(winIdx) {
  const host = document.getElementById('roadhost');
  const panel = host && host.parentElement;
  if (!panel) return;
  panel.querySelectorAll('.mrw').forEach((x) => x.remove());
  if (typeof mRwOn !== 'function' || !mRwOn()) return;
  const d = document.createElement('div');
  d.className = 'mrw';
  d.innerHTML =
    `<div>${STR('mini.reward.ask', {team: bn(winIdx)})}</div><div class="mbs">` +
    `<button type="button" class="mbtn ok">${STR('mini.reward.apply')}</button>` +
    `<button type="button" class="mbtn">${STR('mini.reward.decline')}</button></div>`;
  const btns = d.querySelectorAll('button');
  btns[0].addEventListener('click', () => {
    FQ.modes.bonus(winIdx, 10, 'mini');
    save();
    render();
    d.className = 'mrw done';
    d.textContent = STR('mini.reward.added', {team: bn(winIdx)});
  });
  btns[1].addEventListener('click', () => d.remove());
  panel.appendChild(d);
}
function mRoadMount() {
  const host = document.getElementById('roadhost');
  if (!host || !window.FQROAD || typeof FQROAD.mount !== 'function') return;
  if (host.dataset.mounted === '1') return;
  host.dataset.mounted = '1';
  M.road = { pts: {}, finish: null };
  FQROAD.mount(host.querySelector('.fq-road-scroll') || host, {
    bank: roadBank(),
    players: roadPlayers(),
    steps: 12,
    onPoints: (id, points) => {
      if (!M || !M.road) return;
      M.road.pts[id] = (M.road.pts[id] || 0) + points;
    },
    onFinish: (fin) => {
      if (!M || !M.road) return;
      M.road.finish = fin;
      mRoadReward(fin && fin.winner === 'r2' ? 1 : 0);
    },
    onExit: () => {
      if (!M) return;
      M.g = 'menu';
      M.road = null;
      mRender();
    },
  });
}
