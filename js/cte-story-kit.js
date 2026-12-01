/* CTE Network — shared story helpers (Dec 2026).
 * Who a story is about, lead art built from owner avatars, bylines and relative dates.
 * Used by the homepage, newsroom and story pages. Pure presentation.
 */
(function (root) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const owners = () => root.CTE_LEAGUE_DATA?.owners || {};
  const active = id => owners()[id]?.status === 'active';
  const name = id => owners()[id]?.name || id;
  const Teams = () => root.CTE_Teams;
  const avatar = (id, size) => Teams() ? Teams().avatar(id, size ? { size } : {}) : '';
  const color = id => Teams() ? Teams().color(id) : '#e6b84a';
  const href = s => s.id === '2026-state-of-the-union' ? 'state-of-union.html' : 'article.html?id=' + encodeURIComponent(s.id);
  const clean = t => String(t || '').replace(/^ANITA ON THE SIDELINE:\s*/i, '').replace(/^CARL'S RECEIPTS:\s*/i, '');
  const sorted = () => [...(root.CTE_NEWS || [])].sort((a, b) => b.date.localeCompare(a.date));

  function when(d) {
    const day = new Date(d + 'T12:00:00'), now = new Date(); now.setHours(12, 0, 0, 0);
    const diff = Math.round((now - day) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff < 7) return diff + 'd ago';
    return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  /** Owners a story is about: explicit featuredOwners, else active owners named in its headline/dek, in order of mention. */
  function ownersIn(s) {
    if (Array.isArray(s.featuredOwners) && s.featuredOwners.length) return s.featuredOwners.filter(active);
    const text = [s.title, s.subtitle, s.excerpt].join(' '), found = [];
    for (const [id, o] of Object.entries(owners())) {
      if (!active(id) || !o.name) continue;
      const at = text.search(new RegExp('\\b' + o.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'));
      if (at >= 0) found.push([at, id]);
    }
    return found.sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  const talent = s => /anita|holly/i.test((s.author || '') + ' ' + s.title) ? 'anita' : /carl|scaries/i.test((s.author || '') + ' ' + s.title) ? 'carl' : null;
  const talentImg = { carl: 'concussion-carl.webp', anita: 'anita-headcheck.webp' };

  function leadArt(s) {
    const t = talent(s), cast = ownersIn(s).slice(0, 4);
    if (t) return `<div class="fp-art fp-art--talent is-${t}"><img src="${talentImg[t]}" alt="" fetchpriority="high"></div>`;
    if (cast.length >= 2) {
      const pair = cast.length < 4 ? cast.slice(0, 2) : cast;
      return `<div class="fp-art fp-art--owners n-${pair.length}" style="--a:${color(pair[0])};--b:${color(pair[1])}">${pair.map(id => `<figure>${avatar(id, 'xl')}<figcaption>${esc(name(id))}</figcaption></figure>`).join(pair.length === 2 ? '<span class="fp-vs">vs</span>' : '')}</div>`;
    }
    if (cast.length === 1) return `<div class="fp-art fp-art--owners n-1" style="--a:${color(cast[0])};--b:#0c0e11"><figure>${avatar(cast[0], 'xl')}<figcaption>${esc(name(cast[0]))}</figcaption></figure></div>`;
    return '<div class="fp-art fp-art--crest"><img src="cte-league-logo.webp" alt="" fetchpriority="high"></div>';
  }
  function byline(s) {
    const t = talent(s);
    return `<span class="fp-byline"><span class="fp-byline-face"><img src="${t ? talentImg[t] : 'cte-mark.webp'}" alt=""></span><span><strong>${esc(s.author || 'CTE Network')}</strong><small>${esc(when(s.date))}</small></span></span>`;
  }
  /** Lead story card. level: 'h1' on the homepage, 'h2' elsewhere. */
  function lead(s, level = 'h2', headingId = '') {
    return `<a class="fp-lead-link" href="${href(s)}">${leadArt(s)}<div class="fp-lead-copy"><span class="fp-kicker">${esc(s.category)}</span><${level}${headingId ? ` id="${headingId}"` : ''}>${esc(clean(s.title))}</${level}><p>${esc(s.subtitle || s.excerpt)}</p>${byline(s)}</div></a>`;
  }
  const faces = (s, n = 4) => `<span class="sk-faces">${ownersIn(s).slice(0, n).map(id => avatar(id, 'sm')).join('')}</span>`;

  root.CTE_StoryKit = { esc, href, clean, when, ownersIn, leadArt, byline, lead, faces, sorted, name, avatar };

  // Newsroom: lead card in the same style, and owner faces on archive cards.
  if (root.document?.body?.dataset.view === 'news' && !root.document.body.dataset.author) {
    const run = () => {
      const s = sorted()[0], host = document.getElementById('newsLead');
      if (s && host) { host.classList.add('fp-lead'); host.classList.remove('n-cover'); host.innerHTML = lead(s, 'h2'); }
      const grid = document.getElementById('newsGrid'); if (!grid) return;
      const byId = Object.fromEntries(sorted().map(x => [x.id, x]));
      const decorate = () => {
        for (const card of grid.querySelectorAll('a.n-news-card:not([data-faces])')) {
          card.dataset.faces = '1';
          const id = new URL(card.getAttribute('href'), location.href).searchParams.get('id'), st = byId[id];
          const foot = card.querySelector('.n-news-card-bottom');
          if (st && foot && ownersIn(st).length) foot.insertAdjacentHTML('afterbegin', faces(st));
        }
      };
      decorate(); new MutationObserver(decorate).observe(grid, { childList: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
})(window);
