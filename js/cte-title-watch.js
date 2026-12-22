/* Front pages only: once the title week is scored, fetch the reveal and run it a single time. Costs nothing before then. */
(async () => {
  'use strict';
  const S = window.CTE_Sleeper, LD = window.CTE_LEAGUE_DATA, LE = window.CTE_LeagueEngine; if (!S || !LD || !LE) return;
  const season = LD.league.currentSeason, key = 'cte_champion_' + season; try { if (localStorage.getItem(key)) return; } catch (_) { return; }
  try {
    const league = await S.getLeague(LD.league.seasons[season].sleeperLeagueId); if (LE.completedWeek(league) < Number(league.settings?.playoff_week_start || 15) + 2) return;
    for (const h of ['css/cte-stage.css?v=1', 'css/cte-bracket.css?v=1']) if (!document.querySelector(`link[href^="${h.split('?')[0]}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; document.head.append(l); }
    for (const [g, src] of [['CTE_Crests', 'js/cte-crests.js?v=1'], ['CTE_CALENDAR', 'data/cte-calendar.js?v=1'], ['CTE2Playoffs', 'js/cte-playoffs.js'], ['CTE_OpenModel', 'js/cte-open-model.js?v=1'], ['CTE_Postseason', 'js/cte-postseason.js?v=1'], ['CTE_MatchupStage', 'js/cte-stage.js?v=1'], ['CTE_Champion', 'js/cte-champion.js?v=1']]) if (!window[g]) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
    await document.fonts.load('italic 800 40px Barlow67').catch(() => {}); window.CTE_Champion.once(await window.CTE_Postseason.load());
  } catch (_) { /* The scores on the page stand on their own. */ }
})();
