/* Channel 67 Sports: front page, story archive and columnist pages.
 * Reads the stories already on the page (window.CTE_NEWS). Scores and standings come from
 * Sleeper and are left out when Sleeper does not answer. Nothing here is estimated. */
(() => {
  'use strict';
  const K = window.CTE_StoryKit, $ = id => document.getElementById(id), view = document.body.dataset.view;
  if (!K) return;
  const { esc, href, clean } = K, stories = K.sorted(), T = window.CTE_Teams, UI = window.CTE_UI;
  const cat = s => (s.category || '').toLowerCase();
  /** One section per story, so nothing is filed twice. */
  const section = s => {
    const c = cat(s);
    if (/sportsbook|receipts|scaries|sideline/.test(c)) return 'columns';
    if (/recap|by the numbers/.test(c)) return 'recaps';
    if (/power rank/.test(c)) return 'rankings';
    if (/trade|draft/.test(c)) return 'moves';
    if (/preview|picture|watch|madness|spotlight/.test(c)) return 'previews';
    return '';
  };
  const TITLES = { recaps: 'Recaps', previews: 'Previews', rankings: 'Power rankings', moves: 'Trades and draft', columns: 'Columns' };
  const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const when = s => K.when(s.date);
  const author = s => (/^CTE (Network|Bot)/.test(s.author || 'CTE Bot') ? 'Channel 67 staff' : s.author);

  /** A recap's final score, only when the story states it as "A over B" beside the numbers, winner first. */
  function finalScore(s, who) {
    if (section(s) !== 'recaps' || who.length < 2) return null;
    if (s.src) return s.final || null;
    const text = String(s.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), [a, b] = who.map(K.name);
    for (const [w, l] of [[a, b], [b, a]]) {
      const m = text.match(new RegExp('\\b' + w + ' (?:over|beat|def\\.) (?:No\\. \\d+ )?' + l + '\\s*[|:]?\\s*(\\d{2,3}\\.\\d{2})\\s*[–-]\\s*(\\d{2,3}\\.\\d{2})'));
      if (m && Number(m[1]) > Number(m[2])) return w === a ? [m[1], m[2]] : [m[2], m[1]];
    }
    return null;
  }
  /** Story picture: the owners the story is about, in their team colors. Sleeper's stock robots are skipped. */
  const STOCK = /avatar_default|b3338675f635c2c1f42b469621d38ec6|578c6b253dd7b4bab45382e1af102204|e7af4deab0289b4f5505646424895246/;
  const photo = id => { const mark = T?.franchiseOf(id); if (window.CTE_Crests?.has(mark)) return window.CTE_Crests.use(mark); const src = T?.avatarSrc(id); return src && !STOCK.test(src) ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : ''; };
  function art(s, size = '') {
    const who = K.leadCast(s).slice(0, 2);
    if (!who.length) return `<span class="c7-art ${size} is-plain" aria-hidden="true"><i>67</i></span>`;
    const score = finalScore(s, who);
    return `<span class="c7-art ${size} n-${who.length}" data-story="${esc(s.id)}" aria-hidden="true">${who.map((id, i) => `<span style="--team:${T ? T.color(id) : '#4275ec'}">${photo(id)}<b>${esc(K.name(id))}</b>${score ? `<em>${score[i]}</em>` : ''}</span>`).join('')}</span>`;
  }
  /** Owner photos arrive with the first Sleeper answer; redraw the pictures already on the page once. */
  function refreshArt() {
    for (const el of document.querySelectorAll('.c7-art[data-story]')) {
      const s = stories.find(x => x.id === el.dataset.story);
      if (s) el.outerHTML = art(s, el.classList.contains('is-lead') ? 'is-lead' : '');
    }
  }
  const meta = s => `<span class="c7-meta"><b>${esc(s.category)}</b><time datetime="${esc(s.date)}">${esc(when(s))}</time></span>`;
  const card = s => `<a class="c7-card" href="${href(s)}">${art(s)}${meta(s)}<h3>${esc(clean(s.title))}</h3></a>`;
  const line = s => `<li><a href="${href(s)}"><strong>${esc(clean(s.title))}</strong><time datetime="${esc(s.date)}">${esc(when(s))}</time></a></li>`;

  /* ---------- Front page ---------- */
  function front() {
    // The automatic numbers story never pushes a written one off the top unless the written one is several days old.
    const auto = s => /by the numbers/.test(cat(s)), written = stories.find(s => !auto(s)), first = stories[0]; if (!first) return;
    const lead = auto(first) && written && Date.parse(first.date) - Date.parse(written.date) <= 4 * 864e5 ? written : first, rest = stories.filter(s => s !== lead);
    $('c7Lead').innerHTML = `<a href="${href(lead)}">${art(lead, 'is-lead')}${meta(lead)}<h1>${esc(clean(lead.title))}</h1><p>${esc(lead.subtitle || lead.excerpt)}</p><span class="c7-by">By ${esc(author(lead))}</span></a>`;
    $('c7Top').innerHTML = rest.slice(0, 3).map(card).join('');
    $('c7Latest').innerHTML = rest.slice(3, 9).map(line).join('');
    const used = new Set([lead, ...rest.slice(0, 9)].map(s => s.id));
    for (const box of document.querySelectorAll('[data-section]')) {
      const list = stories.filter(s => section(s) === box.dataset.section && !used.has(s.id)).slice(0, 3);
      box.querySelector('ol').innerHTML = list.map(line).join(''); box.hidden = !list.length;
    }
  }
  function ticker(snap, week, rows, paired) {
    const LE = window.CTE_LeagueEngine, season = window.CTE_LEAGUE_DATA.league.currentSeason, track = $('c7Scores');
    let status = LE.gameStatus(snap.league, week);
    if (status === 'live' && !rows.some(r => LE.score(r))) status = 'upcoming';
    const games = paired || LE.groupMatchups(rows).filter(p => p.length === 2);
    if (!games.length) return;
    $('c7Week').innerHTML = `<strong>Week ${week}</strong><span>${status === 'final' ? 'Final' : status === 'live' ? 'Live' : 'Upcoming'}</span>`;
    track.innerHTML = games.map(([a, b]) => {
      const pa = Number(LE.score(a) ?? 0), pb = Number(LE.score(b) ?? 0);
      const row = (r, p, ahead) => { const id = snap.lookup[String(r.roster_id)]?.ownerId; return `<span class="${ahead ? 'is-ahead' : ''}"><b>${esc(UI.owner(id).name)}</b><em>${status === 'upcoming' ? '' : p.toFixed(2)}</em></span>`; };
      return `<a href="matchup.html?season=${esc(season)}&week=${week}&${a.matchup_id ? 'matchup=' + encodeURIComponent(a.matchup_id) : 'owners=' + [a, b].map(r => snap.lookup[String(r.roster_id)]?.ownerId).join('-')}">${row(a, pa, pa > pb)}${row(b, pb, pb > pa)}</a>`;
    }).join('');
    $('c7Strip').hidden = false;
  }
  function table(rows) {
    $('c7Table').innerHTML = rows.slice(0, 6).map((r, i) => `<li><a href="${UI.profileHref(r.ownerId)}"><i>${i + 1}</i>${K.avatar(r.ownerId)}<strong>${esc(r.name)}</strong><span>${r.wins}–${r.losses}${r.ties ? '–' + r.ties : ''}</span></a></li>`).join('');
  }

  /* ---------- Archive and columnist pages ---------- */
  const PEOPLE = {
    carl: { name: 'Concussion Carl', role: 'Columnist', img: 'concussion-carl.webp', bio: 'Carl joined in September 2026 after coming in to look for a bathroom and accidentally finishing the onboarding process. He covers recaps, lines and other people’s mistakes.', mine: s => /carl/i.test(s.author || '') || /scaries/i.test(s.title) },
    anita: { name: 'Anita Headcheck', role: 'Sideline reporter', img: 'anita-headcheck.webp', bio: 'Anita brought the receipts. She covers the sideline, checks Carl’s picks and keeps the better bankroll.', mine: s => /anita|holly/i.test((s.author || '') + ' ' + s.title) || /headcheck/i.test(s.title) }
  };
  const PAGE = 12;
  function archive() {
    const q = new URLSearchParams(location.search), who = PEOPLE[q.get('by')], key = TITLES[q.get('section')] ? q.get('section') : '';
    const pool = stories.filter(s => who ? who.mine(s) : !key || section(s) === key);
    const title = who ? who.name : key ? TITLES[key] : 'Latest news';
    document.title = title + ' · Channel 67 Sports';
    $('newsHead').innerHTML = who ? `<div class="c7-person"><img src="${who.img}" alt="" width="150" height="150"><div><p>${who.role}</p><h1>${who.name}</h1><p>${who.bio}</p><a href="sportsbook.html#carl-vs-holly">Carl vs. Anita: picks and bankroll</a></div></div>` : `<h1>${title}</h1>`;
    const input = $('newsSearch'); input.value = q.get('q') || '';
    let shown = PAGE;
    const row = s => `<a class="c7-row" href="${href(s)}">${art(s)}<span>${meta(s)}<h2>${esc(clean(s.title))}</h2><p>${esc(s.excerpt || s.subtitle)}</p><span class="c7-by">${esc(author(s))}</span></span></a>`;
    const draw = () => {
      const words = input.value.trim().toLowerCase();
      const list = (words ? stories : pool).filter(s => !words || [s.title, s.subtitle, s.excerpt, s.author, s.category, K.ownersIn(s).join(' ')].join(' ').toLowerCase().includes(words));
      $('newsGrid').innerHTML = list.length ? list.slice(0, shown).map(row).join('') : '<p class="c7-none">No stories match. Try an owner’s name.</p>';
      $('newsCount').textContent = words ? list.length + (list.length === 1 ? ' story' : ' stories') + ' for “' + input.value.trim() + '”' : '';
      $('newsMore').hidden = list.length <= shown;
    };
    input.oninput = () => { shown = PAGE; draw(); };
    $('newsMore').onclick = () => { const first = shown; shown += PAGE; draw(); $('newsGrid').children[first]?.focus(); };
    draw();
  }

  async function live() {
    const LD = window.CTE_LEAGUE_DATA, S = window.CTE_Sleeper; if (!S || !UI || !LD) return;
    try {
      const season = LD.league.currentSeason, id = LD.league.seasons[season].sleeperLeagueId, snap = await S.getLeagueSnapshot(id);
      snap.lookup = UI.mapForSeason(season, snap.users, snap.rosters);
      T?.learn(snap.users, snap.rosters, snap.lookup); refreshArt();
      if (view !== 'front') return;
      table(UI.standingsRows(snap.rosters, snap.lookup)); $('c7League').classList.add('is-ready');
      const LE = window.CTE_LeagueEngine, start = Number(snap.league?.settings?.playoff_week_start || 15), week = Math.max(1, Number(snap.league?.settings?.leg || 1)), done = LE.completedWeek(snap.league);
      // Once a playoff round is final, the strip moves on to the next one. Pairings come from Sleeper's bracket.
      if (week >= start && done >= week && week < start + 2 && window.CTE_Postseason) try {
        const c = await window.CTE_Postseason.load({ season, week: week + 1 }), next = window.CTE_Postseason.games(c, week + 1).filter(g => g.label !== 'Consolation' && g.rows.every(Boolean));
        if (next.length) return ticker(snap, week + 1, c.rowsByWeek[week + 1], next.map(g => g.rows));
      } catch (_) { /* fall through to the finished week */ }
      ticker(snap, week, await S.getMatchups(id, week));
    } catch (_) { /* Stories stand on their own when Sleeper is unavailable. */ }
  }
  if (view === 'front') front(); else if (view === 'news') archive();
  live();
})();
