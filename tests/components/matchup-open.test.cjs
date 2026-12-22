const test = require('node:test'), assert = require('node:assert/strict'), M = require('../../js/cte-open-model.js'), C = require('../../js/cte-crests.js');
const wb = [{ m: 1, r: 1, l: null, w: null, t1: 7, t2: 5 }, { m: 2, r: 1, l: null, w: null, t1: 3, t2: 1 }, { m: 3, r: 2, l: null, w: null, t1: 2, t2: null, t2_from: { w: 1 } }, { m: 4, r: 2, l: null, w: null, t1: 9, t2: null, t2_from: { w: 2 } }, { p: 5, m: 5, r: 2, l: null, w: null, t1: null, t2: null, t2_from: { l: 2 }, t1_from: { l: 1 } }, { p: 1, m: 6, r: 3, l: null, w: null, t1: null, t2: null, t2_from: { w: 4 }, t1_from: { w: 3 } }];
const r = (roster_id, points, matchup_id = null) => ({ roster_id, points, matchup_id });
const w15 = [r(5, 126.7, 1), r(7, 91.64, 1), r(1, 120.78, 2), r(3, 159.1, 2), r(2, 167.24), r(9, 149.84)];
test('semifinals come from final scores when Sleeper has not advanced the bracket', () => {
  const b = M.resolveBracket(wb, { 15: w15 }, 15, 15), g = M.weekGames({ week: 16, start: 15, rows: [], winners: b, losers: [] });
  assert.deepEqual(g.map(x => [x.label, ...x.rosters]), [['Semifinal', 2, 5], ['Semifinal', 9, 3], ['Fifth place', 7, 1]]);
  assert.equal(b.find(m => m.p === 1).t1, null);
});
test('nobody advances from an unfinished week or a tie', () => {
  assert.equal(M.resolveBracket(wb, { 15: w15 }, 15, 14).find(m => m.m === 3).t2, null);
  assert.equal(M.resolveBracket(wb, { 15: [r(5, 100), r(7, 100)] }, 15, 15).find(m => m.m === 3).t2, null);
});
test('Sleeper has the last word once it marks a winner', () => {
  const s = wb.map(m => m.m === 1 ? { ...m, w: 7, l: 5 } : m);
  assert.equal(M.resolveBracket(s, { 15: w15 }, 15, 15).find(m => m.m === 3).t2, 7);
});
test('regular-season weeks pair by matchup id', () => assert.deepEqual(M.weekGames({ week: 3, start: 15, rows: w15 }).map(g => g.rosters), [[5, 7], [1, 3]]));
test('territory favours the leader, is symmetric and stays readable', () => {
  assert.equal(M.territory(0, 0, 'upcoming'), .5); assert.equal(M.territory(100, 100, 'live'), .5);
  assert.ok(M.territory(110, 100, 'live') > .5); assert.ok(Math.abs(M.territory(159.1, 120.78, 'final') + M.territory(120.78, 159.1, 'final') - 1) < 1e-9);
  assert.ok(M.territory(250, 0, 'final') <= .69 && M.territory(0, 250, 'final') >= .31);
});
test('receipts and road lines use exact cents', () => {
  assert.equal(M.receipt({ state: 'upcoming', nameA: 'Jacob', nameB: 'Carter', last: { week: 14, a: 130.94, b: 133.32 } }).text, 'Carter by 2.38');
  assert.equal(M.receipt({ state: 'upcoming', nameA: 'A', nameB: 'B', last: null }), null);
  const b = M.resolveBracket(wb, { 15: w15 }, 15, 15), n = id => ({ 1: 'Brendan', 3: 'Brett' }[id]);
  assert.equal(M.road(3, 16, 15, b, { 15: w15 }, n), 'Beat Brendan 159.10–120.78'); assert.equal(M.road(1, 16, 15, b, { 15: w15 }, n), 'Lost to Brett 159.10–120.78'); assert.equal(M.road(2, 16, 15, b, { 15: w15 }, n), 'First-round bye');
});
test('featured week moves on as soon as a week is scored', () => { assert.equal(M.currentWeek({ settings: { leg: 15, playoff_week_start: 15 } }, 15), 16); assert.equal(M.currentWeek({ settings: { leg: 17, playoff_week_start: 15 } }, 17), 17); });
test('all twelve franchises have a finished mark with no photo, text or outside asset', () => {
  for (const id of ['jacob', 'carter', 'jerry', 'brett', 'brendan', 'isaiah', 'elijah', 'cotton', 'dan', 'troy', 'mike', 'jesse']) { const s = C.svg(id); assert.ok(s.length > 1500, id); assert.ok(!/<image|<text|href=|undefined|NaN/.test(s), id); }
});
