/* Channel 67 live desk: who is winning, who is left to play and what the other side needs.
 * Sleeper's weekly projections are scored with this league's own settings, then shrink with the game clock:
 *   expected finish = points so far + projection x share of the player's game still to play
 * The spread per position was measured on this league's 2026 starters (weeks 1 to 15, 1,776 starts): called 65 of 88 games
 * before kickoff, and 75% favourites won about as often as 75% says. Win odds are Channel 67 estimates, never Sleeper's.
 * Pure functions first (tested in tests/components/live.test.cjs), loaders after. */
(function (root) {
  'use strict';
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0), r2 = v => Math.round(v * 100) / 100;
  const SPREAD = { QB: () => 7.75, RB: p => 3 + .34 * p, WR: p => .7 + .56 * p, TE: p => 1.7 + .45 * p, K: () => 4.8, DEF: () => 5.5 };
  const spread = (pos, proj) => (SPREAD[pos] || (p => 2 + .45 * p))(proj);
  function phi(z) { const t = 1 / (1 + .3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-z * z / 2); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; }
  /** One stat line through the league's scoring. Projections lump long field goals together; the league pays them as 50+. */
  function score(stats, rules) {
    let t = 0; const s = { ...stats }; if (s.fgm_50p != null && s.fgm_50_59 == null) { s.fgm_50_59 = s.fgm_50p; delete s.fgm_60p; }
    for (const [k, v] of Object.entries(rules || {})) if (Number.isFinite(s[k])) t += s[k] * v;
    return t;
  }
  /** Share of a game still to play, from quarter and seconds on the clock. Overtime counts as nearly done. */
  const share = (period, clock) => period >= 5 ? .02 : Math.max(.01, Math.min(1, ((4 - Math.max(1, period)) * 900 + num(clock)) / 3600));
  /** pre | in | post for one player. No game this week counts as done. */
  function gameOf(info, pid) { const p = info.players[pid], g = p && p.team ? info.games[p.team] : null; return g || { state: p || info.complete ? 'post' : 'pre', left: 0, none: true }; }
  function side(row, info) {
    const list = (row?.starters || []).map((pid, i) => {
      if (!pid || pid === '0') return { id: '0', empty: true, points: 0, proj: 0, exp: 0, state: 'post', left: 0, sd: 0 };
      const p = info.players[pid] || {}, g = gameOf(info, pid), points = num(row.starters_points?.[i] ?? row.players_points?.[pid]), proj = Math.max(0, num(p.proj)), left = g.state === 'pre' ? (g.none ? 0 : 1) : g.state === 'in' ? g.left : 0;
      // A defence starts high and gives points back, so it slides from projection to score instead of adding.
      const exp = p.pos === 'DEF' ? points * (1 - left) + proj * left : points + proj * left;
      return { id: pid, name: p.name, pos: p.pos, team: p.team, points, proj: r2(proj), exp, left, state: g.state, clock: g.clock || '', kickoff: g.kickoff || null, sd: proj > 0 ? spread(p.pos, proj) * Math.sqrt(left) : 0 };
    });
    const points = num(row?.custom_points ?? row?.points), exp = points + list.reduce((t, x) => t + (x.exp - x.points), 0);
    return { points, projected: r2(exp), variance: list.reduce((t, x) => t + x.sd * x.sd, 0), players: list, left: list.filter(x => x.left > 0 && x.proj > 0), yet: list.filter(x => x.state === 'pre' && x.left > 0 && x.proj > 0).length };
  }
  function outlook(rowA, rowB, info) {
    const a = side(rowA, info), b = side(rowB, info), v = a.variance + b.variance, gap = a.projected - b.projected, open = a.left.length + b.left.length;
    let pA = v > 0 ? phi(gap / Math.sqrt(v)) : a.points === b.points ? .5 : a.points > b.points ? 1 : 0;
    pA = Math.min(.99, Math.max(.01, pA)); // stat corrections happen, so nothing is certain until Sleeper says final
    return { a, b, pA, open, started: [a, b].some(s => s.players.some(p => p.state !== 'pre' && !p.empty && p.team)) || a.points > 0 || b.points > 0 };
  }
  const list = (left, label) => { const n = left.map(p => label(p)); return n.length <= 2 ? n.join(' and ') : n.length + ' starters'; };
  /** The one line everyone asks for. label(player) returns a display name. */
  function need(o, nameA, nameB, label = p => p.name || 'one starter') {
    const gap = Math.round((o.a.points - o.b.points) * 100) / 100;
    if (!o.started) return null;
    const [up, down, u, d] = gap >= 0 ? [o.a, o.b, nameA, nameB] : [o.b, o.a, nameB, nameA], by = Math.abs(gap).toFixed(2);
    if (!o.open) return gap ? `Everyone has played. ${u} is up ${by}, pending Sleeper’s final.` : 'Everyone has played and it’s tied, pending Sleeper’s final.';
    if (!gap) return `Tied, with ${o.a.left.length} left for ${nameA} and ${o.b.left.length} left for ${nameB}.`;
    if (!down.left.length) return `${d} is out of players and trails by ${by}.`;
    if (!up.left.length) return `${d} needs more than ${by} from ${list(down.left, label)}.`;
    return `${d} trails by ${by}. Still to finish: ${list(down.left, label)} for ${d}, ${list(up.left, label)} for ${u}.`;
  }
  const kick = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }).replace(':00', ''); };
  /** Short game status under a player's name. */
  const status = p => p.empty ? '' : p.state === 'in' ? p.clock : p.state === 'pre' ? (p.left ? kick(p.kickoff) : 'No game') : 'Done';

  const api = { phi, score, share, side, outlook, need, status, spread };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  /* ---- loaders ---- */
  const get = async (u, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  const TEAM = { WSH: 'WAS', JAC: 'JAX', LA: 'LAR' }, held = {};
  async function projections(season, week, rules) {
    const key = `cte_live_proj_${season}_${week}`, ttl = 45 * 60e3;
    if (held[key] && Date.now() - held[key].at < ttl) return held[key].players;
    try { const s = JSON.parse(sessionStorage.getItem(key) || 'null'); if (s && Date.now() - s.at < ttl) { held[key] = s; return s.players; } } catch (_) {}
    const rows = await get(`https://api.sleeper.com/projections/nfl/${season}/${week}?season_type=regular&${['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(p => 'position[]=' + p).join('&')}`, 15000), players = {};
    for (const r of rows) { const p = r.player || {}, proj = r2(score(r.stats || {}, rules)); if (proj > 0 || r.team) players[r.player_id] = { name: p.position === 'DEF' ? `${p.first_name} ${p.last_name}`.trim() : [p.first_name, p.last_name].filter(Boolean).join(' '), pos: p.position, team: r.team || null, proj: proj > 0 ? proj : 0, hurt: p.injury_status || null }; }
    if (Object.keys(players).length < 100) throw new Error('projections missing');
    held[key] = { at: Date.now(), players }; try { sessionStorage.setItem(key, JSON.stringify(held[key])); } catch (_) {}
    return players;
  }
  let clockAt = 0, clockKey = '', games = null;
  async function clocks(season, week) {
    const key = season + '-' + week; if (games && clockKey === key && Date.now() - clockAt < 40e3) return games;
    const out = {};
    try {
      const d = await get(`https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`);
      if (Number(d.week?.number ?? week) !== Number(week) && d.week) throw new Error('other week');
      for (const e of d.events || []) { const c = e.competitions?.[0], s = c?.status || e.status; if (!c || !s) continue; const st = s.type?.state, g = { state: st === 'in' ? 'in' : st === 'post' && s.type?.completed !== false ? 'post' : 'pre', left: st === 'in' ? share(s.period, s.clock) : st === 'post' ? 0 : 1, clock: s.type?.name === 'STATUS_HALFTIME' ? 'Halftime' : `${s.period > 4 ? 'OT' : 'Q' + s.period} ${s.displayClock || ''}`.trim(), kickoff: e.date }; for (const t of c.competitors) { const ab = t.team?.abbreviation; out[TEAM[ab] || ab] = g; } }
      if (Object.keys(out).length < 8) throw new Error('no games');
    } catch (_) { // Sleeper's schedule knows before, during and after, only without a clock.
      const rows = await get(`https://api.sleeper.com/schedule/nfl/regular/${season}`);
      for (const x of rows) if (Number(x.week) === Number(week)) for (const t of [x.home, x.away]) out[t] = { state: x.status === 'complete' ? 'post' : /in_game|in_progress/.test(x.status) ? 'in' : 'pre', left: x.status === 'complete' ? 0 : /in_game|in_progress/.test(x.status) ? .5 : 1, clock: 'Playing now', kickoff: null };
      if (!Object.keys(out).length) throw new Error('no schedule');
    }
    games = out; clockAt = Date.now(); clockKey = key; return out;
  }
  /** Everything outlook() needs for a week, or null when a feed is down: callers then show scores alone. */
  async function load(league, week) {
    try { const season = Number(league.season), [players, g] = await Promise.all([projections(season, week, league.scoring_settings), clocks(season, week)]); return { players, games: g, complete: false }; } catch (_) { return null; }
  }
  root.CTE_Live = { ...api, load };
})(typeof window === 'undefined' ? globalThis : window);
