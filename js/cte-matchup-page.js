/* Matchup page: gets the real game from Sleeper, puts the settled board up, then runs the open once per game per phone. */
(async () => {
  'use strict';
  const M = window.CTE_OpenModel, C = window.CTE_Crests, S = window.CTE_Sleeper, LE = window.CTE_LeagueEngine, UI = window.CTE_UI, LD = window.CTE_LEAGUE_DATA;
  const $ = id => document.getElementById(id), esc = UI.esc, q = new URLSearchParams(location.search), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = p => location.pathname + '?' + new URLSearchParams(p);
  const name = id => UI.owner(id).name;
  const { games, owner, when } = window.CTE_Postseason, load = () => window.CTE_Postseason.load({ season: q.get('season'), week: q.get('week') });
  let ctx = null, stage = null, current = null, timer = 0;

  function view(c, g, met, sample) {
    const rows = g.rows, scores = rows.map(M.points), state = sample ? 'live' : M.status(g.week, c.done, rows.filter(Boolean)), post = g.week >= c.start, ids = g.owners;
    const sides = g.rosters.map((r, i) => {
      const st = c.snap.rosters.find(x => x.roster_id === r).settings, rec = `${st.wins}–${st.losses}${st.ties ? '–' + st.ties : ''}`, seed = post && c.seeds[r] ? `No. ${c.seeds[r]} seed` : '';
      const team = c.season === LD.league.currentSeason ? (c.lookup[r].sleeperTeamName || '').trim() : '';
      return { id: ids[i], name: name(ids[i]), team, seed, record: rec, score: state === 'upcoming' ? null : scores[i] ?? 0, tones: C.tones(window.CTE_Teams.franchiseOf(ids[i])), plate: seed ? `${seed}, ${rec}` : `${rec}`, road: post ? M.road(r, g.week, c.start, c.winners, c.rowsByWeek, x => name(owner(c, x, g.week - 1))) : null };
    });
    const s = M.series(met || [], ...ids); s.met = s.met.filter(x => x.season < c.season || (x.season === c.season && (x.week < g.week || (state === 'final' && x.week === g.week))));
    s.w = s.met.filter(x => x.a > x.b).length; s.l = s.met.filter(x => x.a < x.b).length;
    const last = s.met[0] && { ...s.met[0], season: s.met[0].season === c.season ? null : s.met[0].season };
    return { key: `${c.season}-${g.week}-${ids.join('-')}`, season: c.season, week: g.week, label: g.label, knockout: g.knockout, sides, state, sample: !!sample, series: s, met: !!met,
      angle: M.kin(...ids) || (met && s.met.length ? M.seriesLine(s, name(ids[0]), name(ids[1])) : null), when: when(c, g.week), share: M.territory(sides[0].score, sides[1].score, state),
      receipt: M.receipt({ state, a: sides[0].score, b: sides[1].score, nameA: name(ids[0]), nameB: name(ids[1]), last }) };
  }
  function below(c, g, v) {
    const [a, b] = v.sides, ta = a.tones[0], tb = b.tones[0];
    $('moSeries').innerHTML = !v.met ? '<h2>Past meetings</h2><p class="mo-note">Loading every meeting.</p>' : `<h2>${esc(v.series.met.length ? M.seriesLine(v.series, a.name, b.name) : 'First meeting')}</h2><ol class="mo-meet">${v.series.met.map(m => `<li><div class="row"><b class="${m.a > m.b ? 'w' : ''}">${esc(a.name)} ${M.fmt(m.a)}</b><span>Week ${m.week}, ${m.season}</span><b class="${m.b > m.a ? 'w' : ''}">${M.fmt(m.b)} ${esc(b.name)}</b></div><div class="mo-cut" style="--a:${ta};--b:${tb};--cut:${(M.territory(m.a, m.b, 'final') * 100).toFixed(1)}%" aria-hidden="true"><i></i></div></li>`).join('')}</ol>`;
    const link = (x, cut) => { const [m, n] = x.sides; return `<a class="mo-game" style="--a:${m.tones[0]};--b:${n.tones[0]};--cut:${(cut * 100).toFixed(1)}%" href="${esc(page({ season: c.season, week: x.week, owners: x.sides.map(s => s.id).join('-') }))}" aria-label="${esc(`${m.name} vs. ${n.name}, week ${x.week} ${x.label}`)}">${C.svg(m.id)}${C.svg(n.id)}<span><b>${esc(m.name)}${m.score == null ? '' : ' ' + M.fmt(m.score)}</b><b>${n.score == null ? '' : M.fmt(n.score) + ' '}${esc(n.name)}</b></span></a>`; };
    const weeks = [...new Set([c.now, c.now - 1, g.week])].filter(w => w >= c.start && c.rowsByWeek[w]);
    $('moGames').innerHTML = weeks.map(w => { const list = games(c, w).filter(x => !(w === g.week && x.owners.join() === g.owners.join() && !v.sample) && x.label !== 'Consolation').map(x => view(c, x, null)); return list.length ? `<section><h2>Week ${w} playoff games</h2><div class="mo-games">${list.map(x => link(x, x.share)).join('')}</div></section>` : ''; }).join('');
  }
  let live = null, lastLead = null;
  const short = p => { const n = (p.name || names[p.id] || '').split(' '); return n.length > 1 && p.pos !== 'DEF' ? `${n[0][0]}. ${n.slice(1).join(' ')}` : n.join(' ') || 'one starter'; };
  let names = {}, asked = null, turn = 0;
  /** Win odds, the "needs" line and any lead change since this phone last looked. Hidden when a feed is down or the game is final. */
  function desk(c, g, v) {
    const host = $('moDesk'), [a, b] = v.sides, o = live && v.state !== 'final' && g.rows.every(r => r?.starters?.length) ? window.CTE_Live.outlook(...g.rows, live) : null;
    v.outlook = o; if (!o) { host.innerHTML = ''; host.hidden = true; return; }
    const pa = Math.round(o.pA * 100), line = window.CTE_Live.need(o, a.name, b.name, p => p.name || names[p.id] || 'one starter'); v.need = line;
    let flip = ''; const lead = o.a.points === o.b.points ? null : o.a.points > o.b.points ? a.id : b.id, key = 'cte_lead_' + v.key;
    if (lead && !v.sample) { try { lastLead = lastLead || localStorage.getItem(key); localStorage.setItem(key, lead); } catch (_) {} if (lastLead && lastLead !== lead) { const s = lead === a.id ? a : b; flip = `<p class="mo-flip"><b>Lead change</b> ${esc(s.name)} is up ${M.fmt(Math.abs(o.a.points - o.b.points))}</p>`; setTimeout(() => { lastLead = lead; }, 9e4); } else lastLead = lead; }
    host.innerHTML = `${flip}<h2>Win odds</h2><div class="mo-odds"><b>${pa}%</b><div class="mo-cut" style="--a:${a.tones[0]};--b:${b.tones[0]};--cut:${pa}%" role="img" aria-label="${esc(`${a.name} ${pa} percent, ${b.name} ${100 - pa} percent`)}"><i></i></div><b>${100 - pa}%</b></div><div class="mo-exp"><span>${esc(a.name)}<small>${o.started ? 'on pace for' : 'projected'} ${M.fmt(o.a.projected)}</small></span><span>${esc(b.name)}<small>${o.started ? 'on pace for' : 'projected'} ${M.fmt(o.b.projected)}</small></span></div>${line ? `<p class="mo-need">${esc(line)}</p>` : ''}<p class="mo-note">Channel 67 estimate from Sleeper’s weekly projections, our scoring and the game clock.</p>`;
    host.hidden = false;
  }
  async function starters(c, g, v) {
    const rows = g.rows, host = $('moLines'); if (!rows.every(r => r?.starters?.length)) { host.innerHTML = ''; return; }
    const me = ++turn; await (asked ||= fetch('data/cte-player-labels.json').then(r => r.json()).then(x => { names = { ...x, ...names }; }).catch(() => {})); if (me !== turn) return;
    const ids = rows.flatMap(r => r.starters), draw = () => {
      const o = v.outlook, cell = (r, i, k) => { const p = r.starters[i]; if (!p || p === '0') return '<em class="mo-empty">Empty slot</em>'; const x = o?.[k].players[i], when = x ? window.CTE_Live.status(x) : '', open = x && x.left > 0;
        const pts = r.starters_points?.[i] ?? r.players_points?.[p] ?? 0;
        return `${esc(names[p] || x?.name || 'Player ' + p)}${v.state === 'upcoming' && !(x && x.state !== 'pre') ? (x ? `<small>${esc([when, x.proj ? `projected ${x.proj.toFixed(1)}` : ''].filter(Boolean).join(', '))}</small>` : '') : `<b class="${x && x.state === 'pre' ? 'is-pre' : ''}">${M.fmt(pts)}</b>${x ? `<small class="${x.state === 'in' ? 'is-on' : ''}">${esc(when)}${open && x.proj ? `, pace ${x.exp.toFixed(1)}` : ''}</small>` : ''}`}`; };
      host.innerHTML = `<h2>${v.state === 'upcoming' ? 'Lineups right now' : 'Starters'}</h2><table class="mo-lines"><thead><tr>${v.sides.map(s => `<th scope="col" style="--team:${s.tones[0]}">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${rows[0].starters.map((_, i) => `<tr><td>${cell(rows[0], i, 'a')}</td><td>${cell(rows[1], i, 'b')}</td></tr>`).join('')}</tbody></table>`; };
    draw(); if (ids.some(p => p !== '0' && !names[p] && !live?.players[p]?.name)) try { const all = await S.getNFLPlayers(); for (const p of ids) if (!names[p] && all[p]) names[p] = all[p].full_name || [all[p].first_name, all[p].last_name].join(' '); if (me === turn) draw(); } catch (_) {}
  }
  /** Names for a set of player ids, for the share pictures. */
  async function nameAll(ids) { if (ids.every(p => names[p] || live?.players[p]?.name)) return names; try { const all = await S.getNFLPlayers(); for (const p of ids) if (!names[p] && all[p]) names[p] = all[p].full_name || [all[p].first_name, all[p].last_name].join(' '); } catch (_) {} return names; }
  const refreshLive = async () => { if (window.CTE_Live && !(current && ctx && current.week <= ctx.done)) live = await window.CTE_Live.load(ctx.snap.league, current.week) || live; };
  const seen = { get: k => { try { return localStorage.getItem('cte_open_' + k); } catch (_) { return null; } }, set: k => { try { localStorage.setItem('cte_open_' + k, '1'); } catch (_) {} } };
  /** The link that carries this game's own picture into a text or a post. */
  const cardPath = v => `share/m-${v.season}-${v.week}-${v.sides.map(s => s.id).sort().join('-')}.html`;
  function shareable(v) {
    if (v.sample) return; const link = document.querySelector('link[rel=canonical]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical' })), has = v.season === LD.league.currentSeason; link.href = has ? new URL(cardPath(v), location.href).href : location.href;
    window.CTE_Receipts?.mount($('moShare'), { game: v, rows: current.rows, slots: ctx.snap.league.roster_positions || [], url: link.href, names: nameAll });
  }
  const speak = v => { $('moTitle').textContent = `${v.sides[0].name} vs. ${v.sides[1].name}, week ${v.week} ${v.label.toLowerCase()}`; document.title = `${v.sides[0].name} vs. ${v.sides[1].name} · Channel 67 Sports`; $('moStatus').textContent = v.state === 'upcoming' ? 'Not started.' : `${v.state === 'final' ? 'Final' : 'Live'}: ${v.sides.map(s => `${s.name} ${M.fmt(s.score)}`).join(', ')}.`; };

  try {
    ctx = await load();
    const list = games(ctx, ctx.week), want = (q.get('owners') || '').split('-').sort().join(), mine = (() => { try { return localStorage.getItem('cte_my_team'); } catch (_) { return null; } })();
    const mid = q.get('matchup');
    current = list.find(g => [...g.owners].sort().join() === want) || (mid && list.find(g => g.rows.some(r => r && String(r.matchup_id) === mid))) || (!want && !mid && list.find(g => g.owners.includes(mine))) || (!want && !mid && list[0]);
    if (!current) throw new Error(list.length || want || mid ? 'That matchup is not on the schedule for this week.' : 'This week’s matchups have not been posted yet.');
    const demo = window.CTE_OPEN_SAMPLE && q.get('sample') === 'live' ? window.CTE_OPEN_SAMPLE : null; if (demo) current = demo.apply(current);
    let met = null; const first = view(ctx, current, null, demo); speak(first); $('moWait').hidden = true;
    const host = $('stage'); await Promise.race([document.fonts.load('italic 800 40px Barlow67').catch(() => {}), new Promise(r => setTimeout(r, 900))]);
    const put = v => { stage?.destroy(); stage = window.__stage = new window.CTE_MatchupStage(host, v, { reduced, onEnd: () => seen.set(v.key) }); };
    put(first); stage.finish = stage.finish.bind(stage); stage.el.classList.add('is-set'); stage.draw(1e9); below(ctx, current, first); starters(ctx, current, first);
    const talk = () => window.CTE_Talk?.mount($('moTalk'), { thread: `matchup-${first.season}-${first.week}-${first.sides.map(s => s.id).sort().join('-')}`, title: 'Trash talk', empty: 'Nobody has said anything yet. That seems unlikely to last.' });
    if (!demo) { if (window.CTE_Talk) talk(); else addEventListener('load', talk, { once: true }); }
    const liveReady = demo ? Promise.resolve() : refreshLive();
    // Past meetings feed the receipt. Give them a moment, never more: the open runs without them if Sleeper is slow.
    const history = Promise.all([window.CTE_StatsEngine.loadAllSeasons()]).then(([all]) => { met = all.flatMap(a => a.games); }).catch(() => {});
    await Promise.race([history, new Promise(r => setTimeout(r, 1800))]);
    let v = view(ctx, current, met, demo); put(v); below(ctx, current, v); desk(ctx, current, v); shareable(v);
    liveReady.then(() => { desk(ctx, current, v); starters(ctx, current, v); });
    history.then(() => { if (!v.met && met) { v = view(ctx, current, met, demo); below(ctx, current, v); desk(ctx, current, v); shareable(v); } });
    if (!reduced && (q.get('open') === '1' || !seen.get(v.key)) && q.get('open') !== '0') stage.play(); else { stage.el.classList.add('is-set'); stage.draw(1e9); }
    document.documentElement.dataset.open = 'ready';
    const apply = () => { v = view(ctx, current, met, demo); speak(v); stage.update(v); desk(ctx, current, v); starters(ctx, current, v); shareable(v); };
    if (demo) timer = setInterval(() => { if (stage.t == null && !document.hidden) { current = demo.tick(current); apply(); } }, 3600);
    else if (v.state !== 'final') {
      const poll = async () => { if (document.hidden || stage.t != null) return; try { const [league, rows] = await Promise.all([S.getLeague(ctx.id, { fresh: true }), S.getMatchups(ctx.id, current.week, { fresh: true })]); ctx.snap.league = league; ctx.done = LE.completedWeek(league); ctx.rowsByWeek[current.week] = rows; current = { ...current, rows: current.rosters.map(r => rows.find(x => x.roster_id === r)) }; await refreshLive(); if (stage.t == null) apply(); } catch (_) { /* keep the last good score up */ } };
      timer = setInterval(poll, 60000); document.addEventListener('visibilitychange', poll);
    }
  } catch (e) { $('moWait').hidden = false; $('moWait').textContent = /Sleeper|fetch|network/i.test(e.message) ? 'Sleeper isn’t answering. Pull down to try again.' : e.message; $('moTitle').textContent = 'Matchup'; }
})();
