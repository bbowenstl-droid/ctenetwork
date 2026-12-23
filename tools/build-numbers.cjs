#!/usr/bin/env node
/* "By the numbers": once Sleeper has made a week final, writes one short factual story from the real scores.
 * Runs daily from .github/workflows/cte-auto-update.yml. It only states what the box scores show. It never predicts, never
 * jokes about people, never edits an existing story, and does nothing if that week already has one.
 *   node tools/build-numbers.cjs            write the newest final week if it is missing
 *   node tools/build-numbers.cjs --week=15 --print   show it without writing */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { execFileSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..'), M = require('../js/cte-open-model.js'), R = require('../js/cte-receipts.js');
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const get = async u => { try { const r = await fetch(u); if (r.ok) return await r.json(); throw new Error(r.status); } catch (_) { return JSON.parse(execFileSync('curl', ['-sfg', '-m', '60', u], { maxBuffer: 2e8 })); } };
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Pure: the story for one final week, or null when the week is not complete. */
function story({ season, week, start, games, rows, slots, posOf, nameOf, player, date }) {
  const real = games.filter(g => g.rows.every(r => M.points(r) != null) && g.owners.every(Boolean)); if (!real.length) return null;
  const f = M.fmt, res = real.map(g => { const p = g.rows.map(M.points), w = p[0] >= p[1] ? 0 : 1; return { g, w: nameOf(g.owners[w]), l: nameOf(g.owners[1 - w]), wp: p[w], lp: p[1 - w], by: Math.round((p[w] - p[1 - w]) * 100) / 100 }; });
  const alive = res.filter(x => x.g.label !== 'Consolation'), lead = alive.length ? alive : res, title = res.find(x => x.g.title), playing = new Set(real.flatMap(g => g.rosters));
  const all = rows.filter(r => playing.has(r.roster_id)).map(r => ({ r, name: nameOf(real.find(g => g.rosters.includes(r.roster_id)).owners[real.find(g => g.rosters.includes(r.roster_id)).rosters.indexOf(r.roster_id)]), p: M.points(r) })).sort((a, b) => b.p - a.p);
  const stars = all.map(x => ({ ...x, s: R.star(x.r) })).filter(x => x.s).sort((a, b) => b.s.points - a.s.points), bench = all.map(x => ({ ...x, b: R.blunder(x.r, slots, posOf) })).filter(x => x.b).sort((a, b) => b.b.gain - a.b.gain), close = [...res].sort((a, b) => a.by - b.by)[0], wide = [...res].sort((a, b) => b.by - a.by)[0];
  const li = x => `<li><strong>${esc(x.w)} ${f(x.wp)}, ${esc(x.l)} ${f(x.lp)}</strong>${x.g.label === 'Regular season' ? '' : ` (${esc(x.g.label.toLowerCase())})`}</li>`;
  const head = title ? `${title.w} wins the ${season} CTE title, ${f(title.wp)} to ${f(title.lp)}` : week >= start ? `Week ${week} by the numbers: ${lead.filter(x => x.g.knockout).map(x => x.w).join(' and ') || lead[0].w} move${lead.filter(x => x.g.knockout).length === 1 ? 's' : ''} on` : `Week ${week} by the numbers: ${all[0].name} puts up ${f(all[0].p)}`;
  const say = [`<p>Every score below is final in Sleeper.</p>`, `<h2>The scores</h2><ul>${lead.map(li).join('')}</ul>`, alive.length && res.length > alive.length ? `<h2>Consolation</h2><ul>${res.filter(x => x.g.label === 'Consolation').map(li).join('')}</ul>` : '',
    `<h2>High and low</h2><p>${esc(all[0].name)} had the best score at ${f(all[0].p)}. ${esc(all.at(-1).name)} had the lowest at ${f(all.at(-1).p)}.</p>`,
    res.length > 1 ? `<h2>Closest and widest</h2><p>${close.by ? `${esc(close.w)} got past ${esc(close.l)} by ${f(close.by)}.` : `${esc(close.w)} and ${esc(close.l)} tied.`} ${esc(wide.w)} beat ${esc(wide.l)} by ${f(wide.by)}.</p>` : '',
    stars.length ? `<h2>Best starters</h2><ul>${stars.slice(0, 5).map(x => `<li><strong>${esc(player(x.s.id))}</strong>, ${f(x.s.points)} for ${esc(x.name)}</li>`).join('')}</ul>` : '',
    bench.length && bench[0].b.gain >= 5 ? `<h2>Points left on the bench</h2><ul>${bench.filter(x => x.b.gain >= 5).slice(0, 3).map(x => `<li><strong>${esc(x.name)}</strong> sat ${esc(player(x.b.bench))} (${f(x.b.got)}) and started ${esc(player(x.b.start))} (${f(x.b.had)}).</li>`).join('')}</ul>` : ''];
  return { id: `${season}-week-${week}-by-the-numbers`, date, category: 'By the Numbers', kicker: `CHANNEL 67 SPORTS • WEEK ${week}`, author: 'CTE Bot', title: head, subtitle: `${lead.length === 1 ? 'The final score' : 'Every final score'}, the best starters and the points left on the bench.`, excerpt: lead.map(x => `${x.w} ${f(x.wp)}, ${x.l} ${f(x.lp)}`).slice(0, 3).join('. ') + '.', body: say.filter(Boolean).join('\n') };
}
async function main() {
  const w = { addEventListener() {} }, ctx = vm.createContext({ window: w }); for (const f of ['data/league-data.js', 'js/league-engine.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
  const LD = w.CTE_LEAGUE_DATA, LE = w.CTE_LeagueEngine, season = LD.league.currentSeason, cfg = LD.league.seasons[season], base = 'https://api.sleeper.app/v1/league/' + cfg.sleeperLeagueId;
  const [league, users, rosters, win, lose] = await Promise.all([get(base), get(base + '/users'), get(base + '/rosters'), get(base + '/winners_bracket'), get(base + '/losers_bracket')]);
  const start = Number(league.settings.playoff_week_start || 15), done = Math.min(LE.completedWeek(league), start + 2), week = Number(arg('week') || done), first = Number(process.env.NUMBERS_FROM || 16);
  if (!week || week > done) return console.log('No final week to write.');
  if (!arg('week') && season === 2026 && week < first) return console.log(`Week ${week} was covered by hand. Starts with week ${first}.`);
  const id = `${season}-week-${week}-by-the-numbers`; if (!process.argv.includes('--print') && fs.readdirSync(ROOT).some(f => f.startsWith('news-') && f.includes(id))) return console.log('Already written:', id);
  const rowsByWeek = {}; for (let k = start; k <= week; k++) rowsByWeek[k] = await get(`${base}/matchups/${k}`); rowsByWeek[week] ||= await get(`${base}/matchups/${week}`);
  const look = LE.buildRosterLookup(users, rosters, cfg.sleeperUserMap || {}, cfg.rosterOwnerMap || {}), W = M.resolveBracket(win, rowsByWeek, start, done), games = M.weekGames({ week, start, rows: rowsByWeek[week], winners: W, losers: lose }).map(g => ({ ...g, owners: g.rosters.map(r => look[String(r)]?.ownerId) }));
  const people = await get('https://api.sleeper.app/v1/players/nfl'), date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const s = story({ season, week, start, games, rows: rowsByWeek[week], slots: league.roster_positions, posOf: p => people[p]?.position, nameOf: o => LD.owners[o]?.name || o, player: p => people[p] ? [people[p].first_name, people[p].last_name].join(' ') : 'A starter', date });
  if (!s) return console.log('That week has no complete games.'); if (process.argv.includes('--print')) return console.log(JSON.stringify(s, null, 1));
  const file = `news-${date}-${id}.js`; fs.writeFileSync(path.join(ROOT, file), `/* Written by tools/build-numbers.cjs from final Sleeper scores. */\nwindow.CTE_NEWS = window.CTE_NEWS || [];\nwindow.CTE_NEWS.unshift(${JSON.stringify(s, null, 2).replace(/</g, '\\u003c')});\n`); console.log('Wrote', file);
}
module.exports = { story }; if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
