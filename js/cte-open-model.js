/* Matchup open: facts. Pure functions, no page access, covered by tests/model.test.cjs.
 * Anything that cannot be proven from Sleeper or the league's own files comes back null and is left off the graphic. */
(function (root) {
  'use strict';
  // Relationships as recorded on the league's rivalries page, in the order that page lists the owners.
  const KIN = [['jacob', 'carter', 'Father vs. son', 'Son vs. father'], ['brendan', 'isaiah', 'Father vs. son', 'Son vs. father'], ['jesse', 'troy', 'Brother vs. brother', 'Brother vs. brother'], ['jerry', 'elijah', 'Grandpa vs. grandson', 'Grandson vs. grandpa']];
  const kin = (a, b) => { for (const [x, y, ab, ba] of KIN) { if (a === x && b === y) return ab; if (a === y && b === x) return ba; } return null; };
  const points = r => { const v = r?.custom_points ?? r?.points; return v == null || !Number.isFinite(Number(v)) ? null : Number(v); };
  const cents = v => Math.round(v * 100);
  const fmt = v => (cents(v) / 100).toFixed(2);

  /** The week to feature: the first unscored week, or the last one once the season is done. */
  function currentWeek(league, completed) {
    const last = Number(league?.settings?.playoff_week_start || 15) + 2;
    return Math.max(1, Math.min(last, Math.max(Number(league?.settings?.leg || 1), Number(completed || 0) + 1)));
  }
  /** Fill in who advanced. Sleeper can lag a day behind its own final scores, so a finished week's scores decide
   *  a winners-bracket game Sleeper has not marked yet. A tie is left open: the tiebreaker is Sleeper's to call. */
  function resolveBracket(bracket, rowsByWeek, start, completed) {
    const out = (bracket || []).map(m => ({ ...m })).sort((a, b) => a.r - b.r || a.m - b.m), byId = new Map(out.map(m => [Number(m.m), m]));
    const from = f => { if (!f) return null; const [k, id] = f.w != null ? ['w', f.w] : ['l', f.l]; return byId.get(Number(id))?.[k] ?? null; };
    for (const m of out) {
      m.t1 = m.t1 ?? from(m.t1_from); m.t2 = m.t2 ?? from(m.t2_from);
      const week = Number(start) + Number(m.r) - 1;
      if (m.w == null && m.t1 != null && m.t2 != null && week <= completed) {
        const a = points((rowsByWeek[week] || []).find(r => Number(r.roster_id) === Number(m.t1))), b = points((rowsByWeek[week] || []).find(r => Number(r.roster_id) === Number(m.t2)));
        if (a != null && b != null && cents(a) !== cents(b)) { m.w = a > b ? m.t1 : m.t2; m.l = a > b ? m.t2 : m.t1; }
      }
    }
    return out;
  }
  function label(m, consolation) {
    if (!m) return null;
    if (consolation) return 'Consolation';
    if (Number(m.p) === 1) return 'Championship';
    if (Number(m.p) === 3) return 'Third place';
    if (Number(m.p) === 5) return 'Fifth place';
    return Number(m.r) === 1 ? 'First round' : 'Semifinal';
  }
  /** Every real head-to-head game in a week. Playoff pairings come from the bracket, scores from the weekly rows. */
  function weekGames({ week, start, rows, winners, losers }) {
    const row = id => (rows || []).find(r => Number(r.roster_id) === Number(id)) || null, games = [], used = new Set();
    const add = (a, b, name, m, cons) => { if (a == null || b == null || used.has(Number(a)) || used.has(Number(b))) return; used.add(Number(a)); used.add(Number(b)); games.push({ rosters: [Number(a), Number(b)], rows: [row(a), row(b)], label: name, knockout: !!m && !cons && m.p == null, title: !!m && !cons && Number(m.p) === 1 }); };
    if (week >= start) for (const [set, cons] of [[winners, false], [losers, true]]) for (const m of (set || []).filter(x => Number(x.r) === week - start + 1).sort((x, y) => (x.p || 0) - (y.p || 0) || x.m - y.m)) add(m.t1, m.t2, label(m, cons), m, cons);
    else { const g = {}; for (const r of rows || []) if (r.matchup_id != null) (g[r.matchup_id] ||= []).push(r); for (const p of Object.values(g)) if (p.length === 2) add(p[0].roster_id, p[1].roster_id, 'Regular season', null, false); }
    return games;
  }
  function status(week, completed, rows) { return week <= completed ? 'final' : rows.some(r => points(r) > 0) ? 'live' : 'upcoming'; }
  /** How much of the screen the first team holds. 0.5 is level; a 60-point lead is as far as it goes. */
  function territory(a, b, state) {
    if (state === 'upcoming' || a == null || b == null || a === b) return 0.5;
    const lead = Math.max(-60, Math.min(60, a - b)), side = Math.sign(lead);
    return 0.5 + side * (0.025 + 0.155 * Math.pow(Math.abs(lead) / 60, 0.7));
  }
  /** Completed meetings between two people, newest first, with the series count from the first one's side. */
  function series(games, a, b) {
    const met = (games || []).filter(g => (g.ownerA === a && g.ownerB === b) || (g.ownerA === b && g.ownerB === a)).map(g => ({ season: g.season, week: g.week, type: g.type, a: g.ownerA === a ? g.scoreA : g.scoreB, b: g.ownerA === a ? g.scoreB : g.scoreA })).sort((x, y) => y.season - x.season || y.week - x.week);
    let w = 0, l = 0; for (const g of met) { if (cents(g.a) > cents(g.b)) w++; else if (cents(g.a) < cents(g.b)) l++; }
    return { met, w, l };
  }
  function seriesLine(s, nameA, nameB) {
    if (!s.met.length) return 'First meeting';
    if (s.w === s.l) return `Series tied ${s.w}–${s.l}`;
    return s.w > s.l ? `${nameA} leads ${s.w}–${s.l}` : `${nameB} leads ${s.l}–${s.w}`;
  }
  /** The one fact stamped across the collision. */
  function receipt({ state, a, b, nameA, nameB, last }) {
    if (state !== 'upcoming' && a != null && b != null) {
      const gap = cents(a) - cents(b), lead = gap > 0 ? nameA : nameB;
      if (!gap) return { over: state === 'final' ? 'Final' : 'Right now', text: state === 'final' ? 'Tied' : 'All square' };
      return { over: state === 'final' ? 'Final' : 'Right now', text: `${lead} by ${fmt(Math.abs(gap) / 100)}` };
    }
    if (!last) return null;
    const gap = cents(last.a) - cents(last.b);
    return { over: `Last time, Week ${last.week}${last.season ? ' ' + last.season : ''}`, text: gap ? `${gap > 0 ? nameA : nameB} by ${fmt(Math.abs(gap) / 100)}` : 'Tied' };
  }
  /** How this team got here: its previous bracket game, or the bye. */
  function road(roster, week, start, winners, rowsByWeek, nameOf) {
    if (week <= start) return null;
    const prev = (winners || []).find(m => Number(m.r) === week - start && [Number(m.t1), Number(m.t2)].includes(Number(roster)));
    if (!prev) return week === start + 1 && (winners || []).some(m => Number(m.r) === 2 && [Number(m.t1), Number(m.t2)].includes(Number(roster))) ? 'First-round bye' : null;
    if (prev.w == null) return null;
    const other = Number(prev.t1) === Number(roster) ? prev.t2 : prev.t1, rows = rowsByWeek[week - 1] || [], me = points(rows.find(r => Number(r.roster_id) === Number(roster))), them = points(rows.find(r => Number(r.roster_id) === Number(other)));
    if (me == null || them == null || !nameOf(other)) return null;
    return Number(prev.w) === Number(roster) ? `Beat ${nameOf(other)} ${fmt(me)}–${fmt(them)}` : `Lost to ${nameOf(other)} ${fmt(them)}–${fmt(me)}`;
  }
  const api = { kin, points, fmt, currentWeek, resolveBracket, label, weekGames, status, territory, series, seriesLine, receipt, road };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CTE_OpenModel = api;
})(typeof window === 'undefined' ? globalThis : window);
