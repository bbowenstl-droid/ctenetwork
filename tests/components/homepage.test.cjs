'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('league.html','utf8');
const js=fs.readFileSync('network-v29.js','utf8');
const css=fs.readFileSync('css/cte-homepage.css','utf8');
for(const id of ['homeScores','homeStandings','cteHomeNext','lgTeamGrid','talkFeed'])assert.match(html,new RegExp('id="'+id+'"'),id+' missing');
for(const dest of ['game-day.html','teams.html','standings.html','rules.html'])assert.ok(html.includes('href="'+dest+'"'),dest+' missing');
assert.ok(html.indexOf('css/cte-homepage.css')>html.indexOf('css/cte-legacy-bridge.css'),'stylesheet ordering');
assert.match(js,/renderHomePlayoffs\(\)/);
assert.match(js,/renderHomePulse\(\)/);
assert.match(js,/CTE_Quality\.playoffField\(snapshot\.standings\)/);
assert.match(js,/CTE_LeagueEngine\.completedWeek\(snapshot\.league\)/);
assert.match(js,/Live data unavailable/);
assert.match(css,/body\[data-view="index"\]/);
assert.match(css,/@media\(max-width:640px\)/);
assert.match(css,/prefers-reduced-motion/);
assert.doesNotMatch(html,/Week 1[012345678]/,'league home cannot hardcode current week');
console.log('PASS Step 10 homepage structure and integration checks');

assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,'league home has one primary heading');

// Channel 67 front page
const front=fs.readFileSync('index.html','utf8'),news=fs.readFileSync('js/c67-news.js','utf8');
for(const id of ['c7Lead','c7Latest','c7Top','c7Scores','c7Table'])assert.match(front,new RegExp('id="'+id+'"'),id+' missing');
assert.equal((front.match(/<h1(?:\s|>)/g)||[]).length,1,'front page has one primary heading');
assert.doesNotMatch(front,/Week 1[012345678]</,'front page cannot hardcode current week');
const tags=h=>[...h.matchAll(/src="(news-[^"?]+)/g)].map(m=>m[1]).sort();
assert.deepEqual(tags(front),tags(fs.readFileSync('news.html','utf8')),'front page and archive load the same stories');
for(const t of tags(front))assert.ok(fs.readFileSync('article.html','utf8').includes(t),'article page can open '+t);
assert.match(news,/Number\(m\[1\]\) > Number\(m\[2\]\)/,'a score only shows when the winner is certain');
console.log('PASS Channel 67 front page checks');
