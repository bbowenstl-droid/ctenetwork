/* The second regular-season meeting is the official rivalry trophy game. */
window.CTE_RivalrySeason = (() => {
  'use strict';
  const firstTrophySeason = 2026;

  async function load() {
    const season = Number(CTE_LEAGUE_DATA.league.currentSeason);
    const cfg = CTE_LEAGUE_DATA.league.seasons[season];
    const snap = await CTE_Sleeper.getLeagueSnapshot(cfg.sleeperLeagueId);
    const lookup = CTE_UI.mapForSeason(season, snap.users, snap.rosters);
    const regularWeeks = Number(snap.league.settings?.playoff_week_start || 15) - 1;
    const completedWeek = CTE_LeagueEngine.completedWeek(snap.league);
    const weeks = await Promise.all(Array.from({ length: regularWeeks }, (_, i) =>
      CTE_Sleeper.getMatchups(cfg.sleeperLeagueId, i + 1).then(rows => {
        if (rows.length !== snap.rosters.length) throw new Error('Incomplete rivalry schedule');
        return CTE_LeagueEngine.resolveGames(rows, lookup, season, i + 1);
      })
    ));
    return { games: weeks.flat(), completedWeek };
  }

  function forPair({ games, completedWeek }, a, b) {
    const [first, trophy] = games.filter(game =>
      (game.ownerA === a && game.ownerB === b) || (game.ownerA === b && game.ownerB === a)
    );
    return {
      first: first?.week <= completedWeek ? first : null,
      trophy,
      final: trophy?.week <= completedWeek
    };
  }

  function trophyRecord(archives, a, b) {
    const finals = [];
    for (const archive of archives) {
      if (archive.season < firstTrophySeason) continue;
      const games = archive.games.filter(g => g.week < archive.playoffStartWeek)
        .sort((left, right) => left.week - right.week);
      const edition = forPair({ games, completedWeek: archive.completedWeek }, a, b);
      if (edition.final) finals.push(edition.trophy);
    }
    const wins = finals.filter(g => g.winnerOwnerId === a).length;
    const losses = finals.filter(g => g.winnerOwnerId === b).length;
    const ties = finals.length - wins - losses;
    return { finals, wins, losses, ties };
  }

  function recordLabel(record, name) {
    return name + ' ' + record.wins + '–' + record.losses + (record.ties ? '–' + record.ties : '');
  }

  function scoreline(game) {
    const [a, b] = [
      { name: CTE_UI.owner(game.ownerA).name, score: game.scoreA },
      { name: CTE_UI.owner(game.ownerB).name, score: game.scoreB }
    ].sort((left, right) => right.score - left.score);
    return a.name + ' ' + a.score.toFixed(2) + ' – ' + b.name + ' ' + b.score.toFixed(2);
  }

  function summary({ first, trophy, final }) {
    if (final) {
      const result = trophy.winnerOwnerId ? CTE_UI.owner(trophy.winnerOwnerId).name + ' wins' : 'Tied';
      return 'Week ' + trophy.week + ' final · ' + result + ' · ' + scoreline(trophy);
    }
    if (trophy) {
      return 'Week ' + trophy.week + ' trophy game' + (first ? ' · Week ' + first.week + ' first meeting · ' + scoreline(first) : '');
    }
    return 'Trophy game schedule pending';
  }

  return { load, forPair, summary, trophyRecord, recordLabel };
})();
