// Preview ladder values are intentionally independent from the question bank and have no currency.
// The player's final choice of amounts/currency is still open. Levels are counted from 1.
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
        return { id: item.id, prompt: item.q, choices: Object.freeze(item.ch.slice()), correctIndex: item.ai, ...(text(item.hint) ? { hint: item.hint } : {}) };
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
    const seen = new Set();
    let round = [];
    return Object.freeze({
      begin() {
        round = queues.flatMap((q) => {
          let fresh = q.filter((x) => !seen.has(x.id));
          if (fresh.length < 5) { q.forEach((x) => seen.delete(x.id)); fresh = q; }
          return shuffled(fresh).slice(0, 5);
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
