// THE ACTION REGISTRY. New screens put data-action="screen.verb" on a control and register the handler in
// the file that owns the screen; one listener on the document runs it. Old screens keep their inline
// onclick attributes and the ratchet (t520) stops that number from growing. Nothing here rewrites the old
// handlers: it exists so new work has one clean place to go, with a name that cannot be registered twice.
(() => {
  const FQ = window.FQ || (window.FQ = {});
  const acts = new Map();
  // Click is the default. data-event names another one, and only these are listened for on the document.
  const EVENTS = ['click', 'change', 'input', 'submit'];

  function act(name, fn) {
    if (typeof name !== 'string' || !name.trim())
      throw new Error('FQ.act: an action name must be a non-empty string');
    if (typeof fn !== 'function') throw new Error('FQ.act: action "' + name + '" needs a function');
    if (acts.has(name)) throw new Error('FQ.act: duplicate action "' + name + '"');
    acts.set(name, fn);
    return name;
  }
  act.has = (name) => acts.has(name);
  act.names = () => [...acts.keys()].sort();
  act.run = (name, el, ev) => {
    const fn = acts.get(name);
    if (!fn) return false;
    fn(el || null, ev || null);
    return true;
  };
  FQ.act = act;

  function fire(ev) {
    const t = ev.target;
    const el = t && t.closest ? t.closest('[data-action]') : null;
    if (!el) return;
    if ((el.getAttribute('data-event') || 'click') !== ev.type) return;
    if (ev.type === 'click' && (el.disabled || el.getAttribute('aria-disabled') === 'true')) return;
    const name = el.getAttribute('data-action');
    if (!name) return;
    if (!acts.has(name)) {
      try {
        diag('00b-actions.js: no action named ' + name);
      } catch (e) {
        /* diag is optional at load time */
      }
      return;
    }
    act.run(name, el, ev);
  }
  EVENTS.forEach((t) => document.addEventListener(t, fire, false));
})();
