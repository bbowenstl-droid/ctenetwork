const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../../js/sportsbook-engine.js');
const vm = require('node:vm');
const fs = require('node:fs');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('data/sportsbook-data.js','utf8'), context);
const book = context.window.CTE_SPORTSBOOK;
for (const [week,count] of [[13,3],[15,2]]) {
  test('Week '+week+' keeps its card and parlay limits', () => {
    const markets = engine.weekMarkets(book,week);
    const picks = markets.slice(0,count).flatMap(m => ['ats','ml'].map(type => engine.selectionId(m.id,type,m.sides[0])));
    assert.equal(engine.validateCard(picks,book,week).valid,true);
    assert.equal(engine.validateCard(picks.slice(1),book,week).valid,false);
    const legs = markets.map(m => engine.selectionId(m.id,'ml',m.sides[0]));
    assert.equal(engine.validateParlay(legs,book,week).valid,true);
    assert.equal(engine.validateParlay([...legs,legs[0]],book,week).valid,false);
  });
}
