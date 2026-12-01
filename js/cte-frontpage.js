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
  const K = window.CTE_StoryKit;
  const stories = K ? K.sorted() : [];
  const pts = n => Number(n || 0).toFixed(2);
  const name = id => UI ? UI.owner(id).name : id;
  const avatar = (id, size) => Teams ? Teams.avatar(id, size ? { size } : {}) : '<span class="g-avatar" aria-hidden="true"></span>';

  function renderFront() {
    const lead = $('homeLead'), list = $('homeStories');
    if (!K || !lead || !stories.length) return;
    lead.innerHTML = K.lead(stories[0], 'h1', 'cteHomeTitle');
    if (list) list.innerHTML = stories.slice(1, 7).map(x => `<li><a href="${K.href(x)}"><span class="fp-hl-meta">${esc(x.category)} · ${esc(K.when(x.date))}</span><strong>${esc(K.clean(x.title))}</strong></a></li>`).join('');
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
