// The ladder is fifteen rungs to a top of 1,000,000, and the amounts carry no currency symbol: bare numbers, the way
// a ladder reads on screen. That is the owner's decision and it is settled, so do not add a symbol, a currency code
// or a decimal separator to these numbers; if a currency is ever wanted it is a one-line change and his call then.
// The values are independent of the question bank. Levels are counted from 1.
(() => {
  const tiers = ['easy', 'medium', 'hard'];
  const text = (x) => typeof x === 'string' && !!x.trim();

  function bankFrom(raw, random = Math.random) {
    if (!text(raw?.version) || !Array.isArray(raw.cats) || !raw.cats.length) throw new TypeError('Invalid Millionaire bank');
    const usedIds = new Set();
    const queues = tiers.map((tier) => raw.cats.flatMap((cat) => {
      if (!text(cat?.name) || !Array.isArray(cat[tier])) throw new TypeError('Invalid Millionaire category: ' + tier);
      return cat[tier].map((item) => {
        if (!item || !/^m\d{2}-\d{4}$/.test(item.id ?? '') || usedIds.has(item.id) || !text(item.q) ||
            !Array.isArray(item.ch) || item.ch.length !== 4 || ![...item.ch].every(text) ||
            new Set(item.ch.map((x) => x.trim())).size !== 4 || !Number.isInteger(item.ai) || item.ai < 0 || item.ai > 3 ||
            item.ch[item.ai] !== item.a) throw new TypeError('Invalid Millionaire question');
        usedIds.add(item.id);
        // The category is the group the question sits in, so the loader is the only place that has to keep it: one
        // string, one field, and the plate renders it once. Dropped here, a player never learns what the question is
        // about, which is half of what a quiz question tells them.
        // d is the bank's difficulty inside the tier, 1 to 5, and it is the only thing that lets the ladder be a ramp
        // instead of a draw: an item without it is still a valid question, so a missing or out-of-range d is dropped
        // rather than thrown, and the ladder falls back to the whole tier for that rung.
        return { id: item.id, prompt: item.q, choices: Object.freeze(item.ch.slice()), correctIndex: item.ai, category: cat.name, ...(Number.isInteger(item.d) && item.d >= 1 && item.d <= 5 ? { d: item.d } : {}), ...(text(item.hint) ? { hint: item.hint } : {}) };
      });
    }).map(Object.freeze));
    if (queues.some((q) => q.length < 5)) throw new TypeError('A Millionaire tier needs five questions');

    function shuffled(values) {
      const out = values.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
    // One per band, then the repeat from the hardest bands. Returns null when the tier carries no rating at all,
    // so the caller falls back to the plain draw.
    function banded(fresh) {
      const bandOf = (x) => (Number.isInteger(x.d) ? x.d : null);
      if (!fresh.some((x) => bandOf(x) !== null)) return null;
      const bands = [...new Set(fresh.map((x) => bandOf(x) ?? 1))].sort((a, b) => a - b);
      const pool = new Map(bands.map((b) => [b, shuffled(fresh.filter((x) => (bandOf(x) ?? 1) === b))]));
      const picked = [];
      bands.forEach((b) => { const p = pool.get(b); if (p.length) picked.push(p.shift()); });
      const hardest = bands.slice().reverse();
      for (let guard = 0; picked.length < 5 && guard < 50; guard++) {
        const b = hardest[guard % hardest.length];
        const p = pool.get(b);
        if (p && p.length) picked.push(p.shift());
        else if (!hardest.some((x) => pool.get(x) && pool.get(x).length)) break;
      }
      if (picked.length < 5) return null;
      return picked.sort((a, b) => (bandOf(a) ?? 1) - (bandOf(b) ?? 1));
    }

    const seen = new Set();
    let round = [];
    return Object.freeze({
      begin() {
        round = queues.flatMap((q) => {
          let fresh = q.filter((x) => !seen.has(x.id));
          if (fresh.length < 5) { q.forEach((x) => seen.delete(x.id)); fresh = q; }
          // THE RAMP. A rated tier is dealt one question per difficulty band, plus a fifth from its hardest two
          // bands, then sorted easiest first: that gives a step at every rung instead of a flat stretch and a
          // lurch, and it keeps the ceiling on the top rung, which is where a player looks for it. Which question
          // fills each band is still a draw, so a round stays unpredictable. An unrated tier - easy and medium,
          // which the bank does not rate - is dealt exactly as before, and a player feels the tier there rather
          // than a climb, which is what the show does too.
          return banded(fresh) || shuffled(fresh).slice(0, 5).sort((a, b) => (a.d ?? 1) - (b.d ?? 1));
        });
      },
      get(level) {
        if (!Number.isInteger(level) || level < 1 || level > 15) return null;
        const q = round[level - 1];
        if (q) seen.add(q.id);
        return q || null;
      },
    });
  }

  window.FQ.millionaireContent = Object.freeze({
    bankFrom,
    amounts: Object.freeze([100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000]),
    milestones: Object.freeze([5, 10, 15]),
  });
})();
