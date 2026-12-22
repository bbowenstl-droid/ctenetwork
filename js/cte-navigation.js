/* Navigation lives in app-v29.js (CTE_SITE). This module exposes it to the Node checks. */
'use strict';
const site=require('../app-v29.js');
module.exports={site,pages:[...new Set([...site.main.map(x=>x[0]),...site.league.flatMap(g=>g.pages.map(p=>p[0]))])]};
