/* Rulebook page: filter sections, mark the current rule in the contents, fold the contents on phones. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), all = (s, r = document) => [...r.querySelectorAll(s)];
  const input = $('#rbFind'), count = $('#rbCount'), rules = all('.rb-rule'), links = all('.rb-toc a');
  const linkFor = id => links.find(a => a.hash === '#' + id);
  if (matchMedia('(max-width:1000px)').matches) $('.rb-toc details').open = false;
  const text = new Map(rules.flatMap(r => all('.rb-sec', r).map(s => [s, (r.querySelector('h2').textContent + ' ' + s.textContent).toLocaleLowerCase()])));
  function filter() {
    const words = input.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const rule of rules) {
      let any = false;
      for (const s of all('.rb-sec', rule)) { const hit = words.every(w => text.get(s).includes(w)); s.hidden = !hit; if (hit) { any = true; shown++; } }
      rule.hidden = !any; linkFor(rule.id).parentElement.hidden = !any;
    }
    count.textContent = !words.length ? '' : shown ? shown + (shown === 1 ? ' rule found' : ' rules found') : 'No rules match. Try a shorter word.';
  }
  input.addEventListener('input', filter);
  // A link to a filtered-out rule clears the search so the jump lands.
  addEventListener('click', e => { const a = e.target.closest('.rb a[href^="#rule-"]'); if (a && input.value) { const t = document.getElementById(a.hash.slice(1)); if (t && (t.hidden || t.closest('[hidden]'))) { input.value = ''; filter(); } } }, true);
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { links.forEach(a => a.removeAttribute('aria-current')); linkFor(e.target.id)?.setAttribute('aria-current', 'true'); } }, { rootMargin: '-15% 0px -75% 0px' });
    rules.forEach(r => seen.observe(r));
  }
})();
