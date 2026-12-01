/* CTE Network — front page (Dec 2026).
 * Sports-site homepage pieces: lead story + top headlines, a compact scoreboard
 * strip, and last week's top scores. Reads the stories already on the page
 * (window.CTE_NEWS) and Sleeper data already fetched by network-v29.js
 * (CTE_Sleeper keeps an in-memory cache, so nothing is requested twice).
 * Scores are never invented: tiles only show what Sleeper returns.
 */
(function () {
  'use strict';
  if (document.body.dataset.view !== 'index') return;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UI = window.CTE_UI, Teams = window.CTE_Teams, LD = window.CTE_LEAGUE_DATA;
  const stories = [...(window.CTE_NEWS || [])].sort((a, b) => b.date.localeCompare(a.date));
  const href = s => s.id === '2026-state-of-the-union' ? 'state-of-union.html' : 'article.html?id=' + encodeURIComponent(s.id);
  const clean = t => String(t || '').replace(/^ANITA ON THE SIDELINE:\s*/i, '').replace(/^CARL'S RECEIPTS:\s*/i, '');
  const pts = n => Number(n || 0).toFixed(2);
  const name = id => UI ? UI.owner(id).name : id;
  const avatar = (id, size) => Teams ? Teams.avatar(id, size ? { size } : {}) : '<span class="g-avatar" aria-hidden="true"></span>';
  const active = id => !UI?.isActiveOwner || UI.isActiveOwner(id);

  function when(d) {
    const day = new Date(d + 'T12:00:00'), now = new Date(); now.setHours(12, 0, 0, 0);
    const diff = Math.round((now - day) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff < 7) return diff + 'd ago';
    return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  /** Owners a story is about: explicit featuredOwners, else active owners named in its headline/dek, in order. */
  function ownersIn(s) {
    if (Array.isArray(s.featuredOwners) && s.featuredOwners.length) return s.featuredOwners.filter(active);
    const text = [s.title, s.subtitle, s.excerpt].join(' '), found = [];
    for (const [id, o] of Object.entries(LD?.owners || {})) {
      if (!active(id) || !o.name) continue;
      const at = text.search(new RegExp('\\b' + o.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'));
      if (at >= 0) found.push([at, id]);
    }
    return found.sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  const talent = s => /anita|holly/i.test((s.author || '') + ' ' + s.title) ? 'anita' : /carl|scaries/i.test((s.author || '') + ' ' + s.title) ? 'carl' : null;
  const talentImg = { carl: 'concussion-carl.webp', anita: 'anita-headcheck.webp' };

  function leadArt(s) {
    const t = talent(s), owners = ownersIn(s).slice(0, 4);
    if (t) return `<div class="fp-art fp-art--talent is-${t}"><img src="${talentImg[t]}" alt="" fetchpriority="high"></div>`;
    if (owners.length >= 2) {
      const color = id => Teams ? Teams.color(id) : '#f0b93a';
      const pair = owners.length === 2 || owners.length === 3 ? owners.slice(0, 2) : owners;
      return `<div class="fp-art fp-art--owners n-${pair.length}" style="--a:${color(pair[0])};--b:${color(pair[1])}">${pair.map(id => `<figure>${avatar(id, 'xl')}<figcaption>${esc(name(id))}</figcaption></figure>`).join(pair.length === 2 ? '<span class="fp-vs">vs</span>' : '')}</div>`;
    }
    if (owners.length === 1) return `<div class="fp-art fp-art--owners n-1" style="--a:${Teams ? Teams.color(owners[0]) : '#f0b93a'};--b:#0c0e11"><figure>${avatar(owners[0], 'xl')}<figcaption>${esc(name(owners[0]))}</figcaption></figure></div>`;
    return '<div class="fp-art fp-art--crest"><img src="cte-league-logo.webp" alt="" fetchpriority="high"></div>';
  }
  function byline(s) {
    const t = talent(s);
    const face = t ? `<img src="${talentImg[t]}" alt="">` : '<img src="cte-mark.webp" alt="">';
    return `<span class="fp-byline"><span class="fp-byline-face">${face}</span><span><strong>${esc(s.author || 'CTE Network')}</strong><small>${esc(when(s.date))}</small></span></span>`;
  }
  function renderFront() {
    const lead = $('homeLead'), list = $('homeStories');
    if (!lead || !stories.length) return;
    const s = stories[0];
    lead.innerHTML = `<a class="fp-lead-link" href="${href(s)}">${leadArt(s)}<div class="fp-lead-copy"><span class="fp-kicker">${esc(s.category)}</span><h1 id="cteHomeTitle">${esc(clean(s.title))}</h1><p>${esc(s.subtitle || s.excerpt)}</p>${byline(s)}</div></a>`;
    if (list) list.innerHTML = stories.slice(1, 7).map(x => `<li><a href="${href(x)}"><span class="fp-hl-meta">${esc(x.category)} · ${esc(when(x.date))}</span><strong>${esc(clean(x.title))}</strong></a></li>`).join('');
  }

  /* ---------- Sleeper-backed pieces ---------- */
  async function leagueData(season) {
    const cfg = LD.league.seasons[season], id = cfg.sleeperLeagueId, S = window.CTE_Sleeper;
    const [league, users, rosters] = await Promise.all([S.getLeague(id), S.getUsers(id), S.getRosters(id)]);
    return { id, league, users, rosters, lookup: UI.mapForSeason(season, users, rosters) };
  }
  const pairs = rows => window.CTE_LeagueEngine.groupMatchups(rows).filter(p => p.length === 2);
  const record = (rosters, rid) => { const r = rosters.find(x => String(x.roster_id) === String(rid))?.settings || {}; return (r.wins || 0) + '–' + (r.losses || 0) + (r.ties ? '–' + r.ties : ''); };

  function renderTicker(d, week, rows) {
    const track = $('cteTickerTrack'); if (!track) return;
    let status = window.CTE_LeagueEngine.gameStatus(d.league, week);
    if (status === 'live' && !rows.some(r => Number(r.points) > 0)) status = 'upcoming';
    const label = status === 'final' ? 'Final' : status === 'live' ? 'Live' : 'Upcoming';
    const games = pairs(rows);
    const pv = $('cteHomePulseValue'), pd = $('cteHomePulseDetail');
    if (pv) pv.textContent = 'Week ' + week;
    if (pd) pd.textContent = status === 'final' ? 'Final scores' : status === 'live' ? 'Games in progress' : 'Kickoff pending';
    if (!games.length) { track.innerHTML = '<p class="fp-tick-empty">Matchups post when Sleeper sets the week.</p>'; return; }
    track.innerHTML = games.map(([a, b]) => {
      const side = r => { const id = d.lookup[String(r.roster_id)]?.ownerId; return { id, r }; };
      const A = side(a), B = side(b), pa = Number(a.points || 0), pb = Number(b.points || 0), scored = status !== 'upcoming' && (pa || pb);
      const row = (x, lead) => `<span class="fp-tick-team ${scored && lead ? 'is-ahead' : ''}">${avatar(x.id, 'sm')}<b>${esc(name(x.id))}</b><em>${scored ? pts(x.r.points) : esc(record(d.rosters, x.r.roster_id))}</em></span>`;
      return `<a class="fp-tick" role="listitem" href="matchup.html?season=${esc(LD.league.currentSeason)}&week=${week}&matchup=${encodeURIComponent(a.matchup_id)}"><span class="fp-tick-status is-${status}">${label}</span>${row(A, pa > pb)}${row(B, pb > pa)}</a>`;
    }).join('');
  }
  function renderLeaders(d, week, rows) {
    const host = $('fpLeaders'), title = $('fpLeadersTitle'); if (!host) return;
    const scored = rows.filter(r => Number(r.points) > 0);
    if (!scored.length) { host.closest('section').hidden = true; return; }
    if (title) title.textContent = 'Week ' + week + ' top scores';
    const opp = new Map(); for (const [a, b] of pairs(rows)) { opp.set(a.roster_id, b); opp.set(b.roster_id, a); }
    host.innerHTML = [...scored].sort((a, b) => b.points - a.points).slice(0, 5).map((r, i) => {
      const id = d.lookup[String(r.roster_id)]?.ownerId, o = opp.get(r.roster_id), oid = o ? d.lookup[String(o.roster_id)]?.ownerId : null;
      const won = o && Number(r.points) > Number(o.points);
      return `<li><a href="${UI.profileHref(id)}"><span class="fp-rank">${i + 1}</span>${avatar(id)}<span class="fp-who"><strong>${esc(name(id))}</strong><small>${o ? (won ? 'Beat ' : 'Lost to ') + esc(name(oid)) + ' · ' + pts(o.points) : ''}</small></span><b>${pts(r.points)}</b></a></li>`;
    }).join('');
  }
  let busy = false;
  async function onScoreboard(e) {
    if (busy) return; busy = true;
    try {
      const season = e?.detail?.season || LD.league.currentSeason, week = Number(e?.detail?.week || 1);
      const d = await leagueData(season), S = window.CTE_Sleeper;
      const rows = await S.getMatchups(d.id, week);
      renderTicker(d, week, rows);
      const done = window.CTE_LeagueEngine.completedWeek(d.league), leadersWeek = Math.min(done, week);
      if (leadersWeek >= 1) renderLeaders(d, leadersWeek, leadersWeek === week ? rows : await S.getMatchups(d.id, leadersWeek));
      else { const sec = $('fpLeaders')?.closest('section'); if (sec) sec.hidden = true; }
      $('cteTicker')?.classList.add('is-ready');
    } catch (_) {
      const t = $('cteTickerTrack'); if (t) t.innerHTML = '<p class="fp-tick-empty">Scores will load when Sleeper reconnects.</p>';
      const sec = $('fpLeaders')?.closest('section'); if (sec) sec.hidden = true;
    } finally { busy = false; }
  }
  document.addEventListener('cte:scoreboard', onScoreboard);
  // network-v29.js marks the pulse when Sleeper fails; swap the skeleton for one quiet line.
  const pulse = $('cteHomePulseValue');
  if (pulse && 'MutationObserver' in window) new MutationObserver(() => {
    if (!/unavailable/i.test(pulse.textContent)) return;
    pulse.textContent = 'Scoreboard';
    const pd = $('cteHomePulseDetail'); if (pd) pd.textContent = 'Offline';
    const t = $('cteTickerTrack'); if (t) t.innerHTML = '<p class="fp-tick-empty">Scores will load when Sleeper reconnects.</p>';
    const sec = $('fpLeaders')?.closest('section'); if (sec) sec.hidden = true;
  }).observe(pulse, { childList: true, characterData: true, subtree: true });
  // If Sleeper never answers, say so once, quietly, instead of spinning forever.
  setTimeout(() => {
    if ($('cteTicker')?.classList.contains('is-ready')) return;
    const t = $('cteTickerTrack'); if (t && t.querySelector('.fp-tick-skeleton')) t.innerHTML = '<p class="fp-tick-empty">Scores will load when Sleeper reconnects.</p>';
    const sec = $('fpLeaders')?.closest('section'); if (sec && !$('fpLeaders').children.length) sec.hidden = true;
  }, 15000);
  renderFront();
})();
