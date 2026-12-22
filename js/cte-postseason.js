/* One loader for the matchup page, the bracket and the champion reveal: real games, seeds and scores for a season's week. */
(function (root) {
  'use strict';
  const M = root.CTE_OpenModel, S = root.CTE_Sleeper, LE = root.CTE_LeagueEngine, UI = root.CTE_UI, LD = root.CTE_LEAGUE_DATA;
  async function load(want = {}, O = { fresh: true }) {
    const season = LD.league.seasons[want.season] ? Number(want.season) : LD.league.currentSeason, id = LD.league.seasons[season].sleeperLeagueId;
    const [snap, winners, losers] = await Promise.all([S.getLeagueSnapshot(id, O), S.getWinnersBracket(id, O), S.getLosersBracket(id, O).catch(() => [])]);
    const start = Number(snap.league.settings?.playoff_week_start || 15), done = LE.completedWeek(snap.league), now = M.currentWeek(snap.league, done), asked = Number(want.week), week = Number.isInteger(asked) && asked >= 1 && asked <= start + 2 ? asked : now;
    const need = [...new Set([week, now, ...[start, start + 1, start + 2].filter(w => w <= Math.max(week, now))])], rowsByWeek = Object.fromEntries(await Promise.all(need.map(async w => [w, await S.getMatchups(id, w, O)])));
    const lookup = UI.mapForSeason(season, snap.users, snap.rosters);
    return { season, id, snap, start, done, now, week, rowsByWeek, lookup, losers, winners: M.resolveBracket(winners, rowsByWeek, start, done), seeds: seeds(snap.rosters, lookup) };
  }
  /** Four division winners by record then points, then the two best of the rest: the league's own rule. */
  function seeds(rosters, lookup) {
    try { return Object.fromEntries(window.CTE2Playoffs.field(rosters.map(r => ({ id: String(r.roster_id), division: r.settings.division, w: r.settings.wins, l: r.settings.losses, t: r.settings.ties || 0, pf: r.settings.fpts + (r.settings.fpts_decimal || 0) / 100 }))).map((r, i) => [r.id, i + 1])); } catch (_) { return {}; }
  }
  const owner = (c, r, w) => LE.ownerForHistoricalWeek(c.lookup[String(r)]?.ownerId, c.season, w);
  function games(c, week) {
    return M.weekGames({ week, start: c.start, rows: c.rowsByWeek[week], winners: c.winners, losers: c.losers }).map(g => {
      let o = [0, 1]; const s = g.rosters.map(r => c.seeds[r] || 99); if (s[1] < s[0]) o = [1, 0];
      return { ...g, rosters: o.map(i => g.rosters[i]), rows: o.map(i => g.rows[i]), owners: o.map(i => owner(c, g.rosters[i], week)), week };
    }).filter(g => g.owners.every(Boolean));
  }
  function when(c, week) {
    const base = window.CTE_CALENDAR?.seasons?.[c.season]?.week1Sunday; if (!base) return '';
    const sun = new Date(base + 'T12:00:00Z'); sun.setUTCDate(sun.getUTCDate() + 7 * (week - 1)); const f = n => { const d = new Date(sun); d.setUTCDate(d.getUTCDate() + n); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
    return `${f(-3)} to ${f(1)}`;
  }
  root.CTE_Postseason = { load, seeds, owner, games, when };
})(window);
