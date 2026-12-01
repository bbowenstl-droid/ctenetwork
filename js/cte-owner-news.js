/* CTE Network — "In the news" on owner pages (Dec 2026).
 * Lists the stories that are about this owner (named in the headline, or among the three
 * most-mentioned owners), newest first, and counts the other stories that mention them. The story list is read from news.html at runtime, so a new story
 * shows up here as soon as it is added to the Newsroom — no second list to maintain.
 */
(function () {
  'use strict';
  const owner = new URLSearchParams(location.search).get('owner');
  const LD = window.CTE_LEAGUE_DATA;
  if (!owner || !LD?.owners?.[owner]) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = src => new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = res; document.head.append(s); });

  async function stories() {
    if (window.CTE_NEWS?.length) return;
    const html = await (await fetch('news.html', { cache: 'no-cache' })).text();
    const srcs = [...html.matchAll(/<script[^>]+src="((?:data\/)?news[^"]*\.js[^"]*)"/g)].map(m => m[1]);
    for (const src of srcs) await load(src); // in order: later files append to CTE_NEWS
  }
  function anchor() {
    return new Promise(res => {
      const find = () => document.getElementById('profileActivity')?.closest('section');
      if (find()) return res(find());
      const mo = new MutationObserver(() => { const el = find(); if (el) { mo.disconnect(); res(el); } });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => { mo.disconnect(); res(find() || null); }, 20000);
    });
  }
  (async () => {
    try {
      const [, where] = await Promise.all([stories(), anchor()]);
      const K = window.CTE_StoryKit; if (!K || !where) return;
      const all = K.sorted(), mine = all.filter(s => K.isAbout(s, owner)), others = all.filter(s => !K.isAbout(s, owner) && K.ownersIn(s).includes(owner)).length;
      if (!mine.length) return;
      const name = LD.owners[owner].name;
      const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const row = s => {
        return `<a class="on-item" href="${K.href(s)}"><span class="on-meta">${esc(s.category)} · ${esc(date(s.date))}</span><strong>${esc(K.clean(s.title))}</strong></a>`; };
      const SHOW = 6;
      const sec = document.createElement('section');
      sec.className = 'profile-news';
      sec.innerHTML = `<article class="league-card"><div class="section-head compact"><div><div class="eyebrow">CTE Network</div><h2>In the News</h2></div><a class="mini-link" href="news.html">Newsroom →</a></div>` +
        `<div class="on-list">${mine.slice(0, SHOW).map(row).join('')}</div>` +
        (mine.length > SHOW ? `<div class="on-more" hidden>${mine.slice(SHOW).map(row).join('')}</div><button type="button" class="on-more-btn">Show all ${mine.length}</button>` : '') + (others ? `<p class="on-note">${esc(name)} also shows up in ${others} other ${others === 1 ? 'story' : 'stories'}.</p>` : '') + '</article>';
      sec.querySelector('.on-more-btn')?.addEventListener('click', e => { sec.querySelector('.on-more').hidden = false; e.currentTarget.remove(); });
      where.before(sec);
    } catch (_) { /* news is optional on this page */ }
  })();
})();
