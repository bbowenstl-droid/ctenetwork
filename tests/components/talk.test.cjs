'use strict';
// League Talk wiring: pages load it, rules exist, and nothing renders before the database answers.
const assert=require('node:assert/strict');const fs=require('node:fs');
const js=fs.readFileSync('js/cte-talk.js','utf8'),rules=JSON.parse(fs.readFileSync('database.rules.json','utf8'));
for(const page of ['league.html','article.html','league-lounge.html']){const h=fs.readFileSync(page,'utf8');assert.ok(h.includes('js/cte-talk.js'),page+' loads talk');assert.ok(h.includes('css/cte-talk.css'),page+' loads talk css');assert.ok(h.includes('js/sportsbook-cloud.js'),page+' loads league-code identity');}
assert.match(fs.readFileSync('article.html','utf8'),/<section id="talk"[^>]*hidden/);
assert.match(fs.readFileSync('league.html','utf8'),/<section class="fp-talk"[^>]*hidden/);
const book=rules.rules.book.$season;assert.ok(book.talk&&book.reacts,'talk/reacts rules present');
assert.match(book.talk.$thread.$msg['.validate'],/=== now/,'server timestamps');
assert.equal(book.talk.$thread.$msg.$other['.validate'],false,'no extra fields');
assert.equal((js.match(/esc\(x\.text\)/g)||[]).length,2,'message text is escaped in thread and feed');assert.ok(!/\+ x\.text|\$\{x\.text\}/.test(js),'no raw message text');
const ctx={window:{},document:{readyState:'loading',addEventListener(){}},location:{search:''}};ctx.window.document=ctx.document;
new Function('window','document','location',js)(ctx.window,ctx.document,ctx.location);
const T=ctx.window.CTE_Talk;assert.ok(T.validThread('2026-12-01-week-12-recap')&&T.validThread('lounge'));
assert.ok(!T.validThread('Bad Thread!')&&!T.validThread('')&&!T.validThread('a'.repeat(81)));
console.log('PASS League Talk wiring and safety checks');
