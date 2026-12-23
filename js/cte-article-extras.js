/* CTE Network — story page extras (Dec 2026).
 * - "In this story": avatar chips for the owners a story is about, linking to their pages.
 * - Recap headings written as "Brendan 139.70, Isaiah 138.82 | Headline" become a score strip.
 * - Comments sit right under the story; "More from Channel 67" follows, favouring stories
 *   about the same owners.
 * Owners come from the story text (CTE_StoryKit), not hand-entered lists.
 * Pure presentation: no data is fetched and no numbers are changed.
 */
Promise.resolve(window.CTE_STORY_READY).then(function () {
  'use strict';
  const article = document.getElementById('article');
  const id = new URLSearchParams(location.search).get('id');
  const stories = [...(window.CTE_NEWS || [])].sort((a, b) => b.date.localeCompare(a.date));
  const story = stories.find(s => s.id === id);
  if (!article || !story) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const owners = window.CTE_LEAGUE_DATA?.owners || {};
  const active = oid => owners[oid]?.status === 'active';
  const byName = Object.fromEntries(Object.entries(owners).filter(([oid]) => active(oid)).map(([oid, o]) => [o.name.toLowerCase(), oid]));
  const avatar = (oid, size) => window.CTE_Teams ? CTE_Teams.avatar(oid, size ? { size } : {}) : '';
  const profile = oid => 'team.html?owner=' + encodeURIComponent(oid);

  const ownersIn = s => window.CTE_StoryKit ? CTE_StoryKit.ownersIn(s) : [];
  const leadCast = s => window.CTE_StoryKit ? CTE_StoryKit.leadCast(s) : [];

  // 1. Owners in this story
  const cast = ownersIn(story);
  const header = article.querySelector('.article-header');
  if (header && cast.length) {
    const row = document.createElement('nav');
    row.className = 'ax-cast'; row.setAttribute('aria-label', 'Owners in this story');
    const chip = oid => '<a href="' + profile(oid) + '">' + avatar(oid, 'sm') + esc(owners[oid].name) + '</a>';
    const SHOW = 6, more = cast.length - SHOW;
    row.innerHTML = '<span>In this story</span>' + cast.slice(0, SHOW).map(chip).join('') +
      (more > 0 ? '<span class="ax-more" hidden>' + cast.slice(SHOW).map(chip).join('') + '</span><button type="button" class="ax-more-btn" aria-expanded="false">+' + more + ' more</button>' : '');
    row.querySelector('.ax-more-btn')?.addEventListener('click', e => { row.querySelector('.ax-more').hidden = false; e.currentTarget.remove(); });
    header.append(row);
  }

  // 2. Score-strip headings
  const SCORE = /^\s*([A-Za-z]+)\s+(\d+(?:\.\d+)?)\s*,\s*([A-Za-z]+)\s+(\d+(?:\.\d+)?)\s*\|\s*(.+)$/;
  for (const h of article.querySelectorAll('.article-body h2, .article-body h3')) {
    const m = h.textContent.match(SCORE); if (!m) continue;
    const a = byName[m[1].toLowerCase()], b = byName[m[3].toLowerCase()]; if (!a || !b) continue;
    const pa = Number(m[2]), pb = Number(m[4]);
    const side = (oid, p, win) => '<a class="ax-side' + (win ? ' is-win' : '') + '" href="' + profile(oid) + '">' + avatar(oid) + '<span class="ax-name">' + esc(owners[oid].name) + '</span><b>' + esc(p.toFixed(2)) + '</b></a>';
    h.classList.add('ax-score');
    h.innerHTML = '<span class="ax-sides">' + side(a, pa, pa > pb) + side(b, pb, pb > pa) + '</span><span class="ax-head">' + esc(m[5].trim()) + '</span>';
  }

  // 3. Comments right under the story, then more stories.
  const talk = document.getElementById('talk');
  if (talk) article.after(talk);
  const rel = document.querySelector('.n-related');
  if (rel) {
    const set = new Set(leadCast(story));
    const pick = stories.filter(s => s.id !== story.id)
      .map(s => ({ s, shared: leadCast(s).filter(o => set.has(o)).length }))
      .sort((x, y) => y.shared - x.shared || y.s.date.localeCompare(x.s.date)).slice(0, 4).map(x => x.s);
    const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    rel.innerHTML = '<div class="n-section-head"><h2 id="relatedHeading">More from Channel 67</h2><a href="news.html">All stories</a></div><div class="n-related-grid ax-related">' +
      pick.map(s => '<a href="article.html?id=' + encodeURIComponent(s.id) + '"><span class="ax-rel-meta">' + esc(s.category) + ' · ' + esc(date(s.date)) + '</span><strong>' + esc(window.CTE_StoryKit ? CTE_StoryKit.clean(s.title) : s.title) + '</strong><span class="ax-rel-faces">' + leadCast(s).map(o => avatar(o, 'sm')).join('') + '</span></a>').join('') + '</div>';
    (talk || article).after(rel);
  }
});
