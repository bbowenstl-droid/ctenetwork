'use strict';
// Navigation is defined once, in app-v29.js (CTE_SITE).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {site,pages}=require('../../js/cte-navigation.js');
const shell=fs.readFileSync('app-v29.js','utf8'),css=fs.readFileSync('css/c67.css','utf8');
assert.deepEqual(site.main.map(x=>x[2]),['News','Scores','Sportsbook','CTE League'],'four main links');
assert.ok(site.league.length<=8,'league tabs stay short');
assert.ok(site.league.every(g=>g.pages.length>=1&&g.pages.length<=4),'no crowded tab');
const tabbed=site.league.flatMap(g=>g.pages.map(p=>p[0]));assert.equal(tabbed.length,new Set(tabbed).size,'duplicate destinations');
for(const href of [...pages,...site.news,...Object.keys(site.alias)]){assert.match(href,/^[a-z-]+\.html$/);assert.ok(fs.existsSync(href),'destination exists: '+href)}
for(const href of ['league.html','standings.html','teams.html','transactions.html','draft-capital.html','records.html','rules.html','sportsbook.html'])assert.ok(pages.includes(href),href+' reachable');
for(const to of Object.values(site.alias))assert.ok(pages.includes(to),'alias target is in the menu: '+to);
for(const page of pages){const html=fs.readFileSync(page,'utf8');assert.equal((html.match(/css\/c67\.css/g)||[]).length,1,page+' loads the shell stylesheet once');assert.match(html,/app-v29\.js/,page+' loads the shell')}
assert.match(shell,/aria-current="page"/);
assert.match(css,/\.c7-nav a\[aria-current\]/);
assert.match(css,/max-width:820px/);
assert.match(css,/min-height:44px/);
console.log('Navigation source checks passed');
