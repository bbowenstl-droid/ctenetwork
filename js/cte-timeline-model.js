/* Dynasty timeline: turns two seasons of Sleeper results and trades into an ordered list of moments. Pure and tested. */
(function (root) {
  'use strict';
  const cents = v => Math.round(v * 100), ord = n => ({ 1: '1st', 2: '2nd', 3: '3rd' }[n] || n + 'th'), fmt = v => (cents(v) / 100).toFixed(2), list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  /** Head-to-head plus the league-median game, exactly how the league counts a record. */
  function apply(table, games, median) {
    const sides = games.flatMap(g => [[g.rosterA, g.scoreA, g.scoreB], [g.rosterB, g.scoreB, g.scoreA]]), sorted = sides.map(s => s[1]).sort((a, b) => a - b), mid = sorted.length / 2, line = (cents(sorted[mid - 1]) + cents(sorted[mid])) / 2;
    for (const [r, pf, pa] of sides) { const t = table[r]; t.pf += cents(pf); if (cents(pf) > cents(pa)) t.w++; else if (cents(pf) < cents(pa)) t.l++; else t.t++; if (median) { if (cents(pf) > line) t.w++; else if (cents(pf) < line) t.l++; else t.t++; } }
  }
  const rank = table => Object.values(table).sort((a, b) => b.w + b.t / 2 - a.w - a.t / 2 || b.pf - a.pf || a.id - b.id).map(t => t.id);
  /**
   * @param seasons [{season, start, median, rosters:[ids], games, trades:[raw Sleeper trades], complete, done}]
   * @param nameAt  (rosterId, season, week) -> the person running that team then
   * @param player  id -> name
   */
  function build(seasons, nameAt, player) {
    const steps = []; let trade = 0;
    for (const s of seasons) {
      const table = Object.fromEntries(s.rosters.map(id => [id, { id, w: 0, l: 0, t: 0, pf: 0 }])), out = new Set(); let order = [...s.rosters].sort((a, b) => a - b), prev = steps.at(-1)?.order; if (prev) order = [...prev];
      const names = w => Object.fromEntries(s.rosters.map(r => [r, nameAt(r, s.season, w)])), snap = (x, w) => steps.push({ season: s.season, week: w, order: [...order], table: Object.fromEntries(Object.entries(table).map(([k, v]) => [k, { ...v }])), out: [...out], names: names(Math.max(1, w)), ...x });
      const deals = s.trades.map(t => ({ ...t, at: Number(t.status_updated || t.created) })).sort((a, b) => a.at - b.at), put = w => { while (deals.length && Number(deals[0].leg) <= w) deal(deals.shift(), w); };
      function deal(t, w) {
        const items = []; for (const [p, to] of Object.entries(t.adds || {})) { const from = t.drops?.[p]; if (from != null) items.push({ text: player(p), from: Number(from), to: Number(to) }); }
        for (const p of t.draft_picks || []) items.push({ text: `${p.season} ${ord(p.round)}` + (Number(p.roster_id) !== Number(p.previous_owner_id) ? ` (${nameAt(p.roster_id, s.season, w)}’s)` : ''), pick: true, from: Number(p.previous_owner_id), to: Number(p.owner_id) });
        for (const b of t.waiver_budget || []) items.push({ text: `$${b.amount} FAAB`, pick: true, from: Number(b.sender), to: Number(b.receiver) });
        if (!items.length) return; const teams = [...new Set(t.roster_ids.map(Number))]; snap({ kind: 'trade', trade: ++trade, at: t.at, teams: order.filter(r => teams.includes(r)), items, title: list(order.filter(r => teams.includes(r)).map(r => nameAt(r, s.season, w))), text: teams.length > 2 ? `${teams.length}-team trade` : '' }, w);
      }
      const takeovers = prev ? s.rosters.filter(r => steps.at(-1).names[r] !== nameAt(r, s.season, 1)) : []; snap({ kind: 'open', title: `${s.season} season`, text: takeovers.length ? takeovers.map(r => `${nameAt(r, s.season, 1)} takes over ${steps.at(-1).names[r]}’s team`).join('. ') + '.' : `${s.rosters.length} teams, nobody has won anything.` }, 0);
      let leader = null;
      for (let w = 1; w <= Math.min(s.done, s.start - 1); w++) {
        put(w); const g = s.games.filter(x => x.week === w && x.type === 'regular'); if (g.length * 2 !== s.rosters.length) throw new Error(`Incomplete week ${s.season}/${w}`);
        const before = [...order]; apply(table, g, s.median); order = rank(table); const high = g.flatMap(x => [[x.rosterA, x.scoreA], [x.rosterB, x.scoreB]]).sort((a, b) => b[1] - a[1])[0], n = r => nameAt(r, s.season, w), jump = w > 1 ? order.map(r => [r, before.indexOf(r) - order.indexOf(r)]).sort((a, b) => b[1] - a[1])[0] : [0, 0];
        const swap = s.rosters.filter(r => w > 1 && nameAt(r, s.season, w) !== nameAt(r, s.season, w - 1)), title = swap.length ? `${n(swap[0])} takes over ${nameAt(swap[0], s.season, w - 1)}’s team` : order[0] !== leader ? `${n(order[0])} ${leader == null ? 'starts on top' : 'takes first place'}` : jump[1] >= 3 ? `${n(jump[0])} jumps ${jump[1]} spots` : `${n(high[0])} scores ${fmt(high[1])}`;
        leader = order[0]; snap({ kind: 'week', title, text: (title.includes(' scores ') ? 'Best of the week. ' : `Week high: ${n(high[0])}, ${fmt(high[1])}. `) + `${n(order[0])} leads at ${table[order[0]].w}–${table[order[0]].l}.` }, w);
      }
      put(s.start - 1);
      for (let w = s.start; w <= s.done; w++) {
        put(w); const g = s.games.filter(x => x.week === w && x.type === 'championship'); if (!g.length) continue; const field = s.field || [];
        if (w === s.start) for (const r of s.rosters) if (field.length && !field.includes(r)) out.add(r);
        const res = g.map(x => cents(x.scoreA) >= cents(x.scoreB) ? [x.rosterA, x.rosterB, x.scoreA, x.scoreB] : [x.rosterB, x.rosterA, x.scoreB, x.scoreA]), final = w === s.start + 2; for (const r of res) out.add(r[1]);
        if (final) order = [res[0][0], res[0][1], ...order.filter(r => r !== res[0][0] && r !== res[0][1])]; const n = r => nameAt(r, s.season, w);
        snap({ kind: final ? 'title' : 'playoff', champion: final ? res[0][0] : null, title: final ? `${n(res[0][0])} wins the ${s.season} title` : `${list(res.map(r => n(r[0])))} ${res.length > 1 ? 'move' : 'moves'} on`, text: res.map(r => `${n(r[0])} ${fmt(r[2])}, ${n(r[1])} ${fmt(r[3])}`).join('. ') + '.' }, w);
      }
      put(99);
    }
    return steps;
  }
  const api = { build, apply, rank };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CTE_TimelineModel = api;
})(typeof window === 'undefined' ? globalThis : window);
