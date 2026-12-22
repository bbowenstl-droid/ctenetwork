/* Dynasty timeline page. Scrolling picks the moment; the board plays the change. Every frame comes from a clock, so scrubbing never breaks it. */
(async () => {
  'use strict';
  const $ = id => document.getElementById(id), T = window.CTE_Teams, C = window.CTE_Crests, UI = window.CTE_UI, LE = window.CTE_LeagueEngine, S = window.CTE_Sleeper, LD = window.CTE_LEAGUE_DATA, esc = UI.esc, host = $('timeline'), wait = $('tlWait');
  const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k, out = k => 1 - Math.pow(1 - k, 4), inn = k => k * k * k, io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let steps;
  try {
    const [arch, labels] = await Promise.all([window.CTE_StatsEngine.loadAllSeasons(), fetch('data/cte-player-labels.json').then(r => r.json()).catch(() => ({}))]), who = (r, y, w) => LE.ownerForHistoricalWeek(LD.league.seasons[y].rosterOwnerMap[r], y, w);
    const seasons = await Promise.all(arch.map(async a => {
      const id = a.cfg.sleeperLeagueId, [wb, ...tx] = await Promise.all([S.getWinnersBracket(id), ...Array.from({ length: 18 }, (_, i) => S.getTransactions(id, i + 1))]);
      return { season: a.season, start: a.playoffStartWeek, median: Number(a.snapshot.league.settings.league_average_match) === 1, rosters: a.snapshot.rosters.map(r => r.roster_id), games: a.games, trades: tx.flat().filter(t => t.type === 'trade' && t.status === 'complete'), done: Math.min(a.completedWeek, a.playoffStartWeek + 2), field: [...new Set(wb.filter(m => m.r <= 2).flatMap(m => [m.t1, m.t2]).filter(v => v != null).map(Number))] };
    }));
    const need = [...new Set(seasons.flatMap(s => s.trades.flatMap(t => Object.keys(t.adds || {}))))].filter(p => !labels[p]); let all = {}; if (need.length) all = await S.getNFLPlayers().catch(() => ({}));
    steps = window.CTE_TimelineModel.build(seasons, (r, y, w) => UI.owner(who(r, y, w)).name, p => labels[p] || all[p]?.full_name || 'Player ' + p); steps.ids = Object.fromEntries(seasons.at(-1).rosters.map(r => [r, T.franchiseOf(who(r, seasons.at(-1).season, 99))]));
  } catch (e) { wait.textContent = 'Sleeper isn’t answering, so the history can’t be checked right now. Try again in a minute.'; return; }
  wait.hidden = true; host.hidden = false;
  const n = steps.length, trades = steps.filter(s => s.kind === 'trade').length, ids = steps.ids, most = Math.max(...steps.flatMap(s => Object.values(s.table).map(t => t.w)));
  host.innerHTML = `<div class="tl-pin"><div class="tl-top" aria-live="polite"><p class="tl-when"><span></span><span></span></p><h2></h2><p class="tl-sub"></p></div><div class="tl-board" aria-hidden="true">${steps[0].order.map(r => `<div class="tl-row" data-r="${r}" style="--team:${T.color(ids[r])}"><div class="tl-slab"></div>${C.use(ids[r])}<b></b><em></em></div>`).join('')}</div>
    <div class="tl-bar"><button type="button">Play</button><div class="tl-ticks">${steps.map((s, i) => `<i class="${s.kind}" style="left:${i / (n - 1) * 100}%"></i>`).join('')}<i class="now"></i><input type="range" min="0" max="${n - 1}" value="0" step="1" aria-label="Moment in league history"></div></div></div>`;
  const q = s => host.querySelector(s), pin = q('.tl-pin'), board = q('.tl-board'), rows = Object.fromEntries([...host.querySelectorAll('.tl-row')].map(el => [el.dataset.r, { el, slab: el.children[0], svg: el.children[1], name: el.querySelector('b'), rec: el.querySelector('em') }])), range = q('input'), btn = q('.tl-bar button'), PX = 150;
  let W, H, cur = -1, t0 = 0, raf = 0, from = {}, to = {}, chips = [], auto = 0, now = {}, holdScroll = false;
  /** Where every row sits for a moment. A trade opens up the teams in it and flattens everyone else. */
  function place(s) {
    const deal = s.kind === 'trade', got = r => deal ? s.items.filter(x => x.to === r) : [], thin = Math.max(17, Math.min(26, H * .044)), open = deal ? s.teams : [], free = H - thin * (12 - open.length), wide = W > 700, perLine = wide ? 4 : 1, lines = r => Math.max(1, Math.ceil(got(r).length / perLine)), tot = open.reduce((a, r) => a + 1.6 + lines(r), 0), unit = deal ? Math.min(wide ? 46 : 34, free / tot) : 0, out2 = {}; let y = deal ? Math.max(0, (H - thin * (12 - open.length) - tot * unit) / 2) : 0; const h = H / 12;
    s.order.forEach(r => { const big = open.includes(r), hh = deal ? big ? (1.6 + lines(r)) * unit : thin : h; out2[r] = { y, h: hh, big, w: s.kind === 'open' ? .5 : .34 + .66 * s.table[r].w / most, unit, crest: deal ? big ? Math.min(unit * 2.3, hh * .94) : thin * 1.1 : h * 1.06, size: deal ? big ? unit * 1.02 : thin * .68 : Math.min(h * .56, 34) }; y += hh; }); return out2;
  }
  function chipsFor(s, L) {
    chips.forEach(c => c.el.remove()); chips = []; if (s.kind !== 'trade') return; const wide = W > 700, seen = {};
    for (const x of s.items) { const el = document.createElement('span'); el.className = 'tl-chip' + (x.pick ? ' pick' : ''); el.textContent = x.text; const P = L[x.to], F = L[x.from], u = P.unit; el.style.fontSize = Math.min(24, u * .62) + 'px'; board.append(el); const k = seen[x.to] = (seen[x.to] ?? -1) + 1, left = P.crest + (wide ? 60 : 26), colW = (W - left - 20) / (wide ? 4 : 1), maxW = colW - 8; if (el.offsetWidth > maxW) el.style.fontSize = parseFloat(el.style.fontSize) * maxW / el.offsetWidth + 'px';
      chips.push({ el, x1: left + (wide ? (k % 4) * colW : 0), y1: P.y + u * 1.42 + Math.floor(k / (wide ? 4 : 1)) * u, x0: W * .56, y0: F.y + F.h * .5, d: 240 + chips.length * 75 }); }
  }
  function draw(t) {
    const k = still ? 1 : io(clamp(t / 420)); let shake = 0;
    for (const r in rows) { const a = from[r] || to[r], b = to[r], R = rows[r], y = mix(a.y, b.y, k), h = mix(a.h, b.h, k), cs = mix(a.crest, b.crest, k), fs = mix(a.size, b.size, k), big = b.big, line = big ? Math.min(h, b.unit * 1.42) : h, w = big ? 1 : mix(a.w, b.w, k); now[r] = { y, h, w, crest: cs, size: fs }; R.el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; R.el.style.height = h.toFixed(1) + 'px'; R.el.style.zIndex = big ? 3 : a.y > b.y + 2 ? 2 : 1; const px = w * W; R.slab.style.clipPath = `polygon(0 0,${px.toFixed(1)}px 0,${(px - h * .1405).toFixed(1)}px 100%,0 100%)`; R.svg.style.cssText = `width:${cs.toFixed(1)}px;height:${cs.toFixed(1)}px;left:${W > 700 ? 24 : 12}px;top:${((big ? Math.min(h, cs * 1.1) : h) / 2 - cs / 2).toFixed(1)}px`; for (const e of [R.name, R.rec]) { e.style.fontSize = fs.toFixed(1) + 'px'; e.style.top = (line / 2 - fs * .5).toFixed(1) + 'px'; } R.name.style.left = cs + (W > 700 ? 44 : 24) + 'px'; }
    for (const c of chips) { const z = still ? 1 : clamp((t - c.d) / 430), e = io(z), l = t - c.d - 430; c.el.style.opacity = t < c.d && !still ? 0 : 1; const pop = l > 0 && !still ? 1 + .18 * Math.exp(-l / 60) * Math.cos(l / 30) : 1; if (l > 0 && !still) shake += Math.sin(l / 15) * 3 * Math.exp(-l / 60); c.el.style.transform = `translate3d(${mix(c.x0, c.x1, e).toFixed(1)}px,${mix(c.y0, c.y1, e).toFixed(1)}px,0) rotate(${(Math.sin(e * Math.PI) * -7).toFixed(1)}deg) scale(${pop.toFixed(3)})`; }
    board.style.transform = Math.abs(shake) > .2 ? `translateY(${shake.toFixed(1)}px)` : '';
  }
  const LEN = 1700; function loop(ts) { raf = 0; const t = ts - t0; draw(t); if (t < LEN) raf = requestAnimationFrame(loop); }
  function go(i, jump) {
    if (i === cur && !jump) return; const s = steps[i], far = Math.abs(i - cur) > 4 || jump; cur = i; from = far ? {} : { ...now }; to = place(s); chipsFor(s, to);
    const d = s.kind === 'trade' ? new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' }) : s.kind === 'open' ? '' : `Week ${s.week}, ${s.season}`; const lead = s.kind === 'trade' ? s.teams[0] : s.champion ?? s.order[0];
    q('.tl-when').children[0].textContent = s.kind === 'trade' ? d : d || String(s.season); q('.tl-when').children[1].textContent = s.kind === 'trade' ? `Trade ${s.trade} of ${trades}` : s.kind === 'title' ? 'Championship' : s.kind === 'playoff' ? 'Playoffs' : ''; q('.tl-top h2').textContent = s.kind === 'trade' ? `${s.title} make a deal` : s.title; { const h = q('.tl-top h2'); h.style.fontSize = ''; const room = W - 36; if (h.offsetWidth > room) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * room / h.offsetWidth + 'px'; } q('.tl-sub').textContent = s.kind === 'trade' ? s.text || 'Players on white, picks on black.' : s.text; q('.tl-top').style.setProperty('--hue', s.kind === 'open' ? '#e6b84a' : T.color(ids[lead]));
    for (const r in rows) { const t = s.table[r], R = rows[r]; R.name.textContent = s.names[r]; R.rec.textContent = s.kind === 'open' ? '' : `${t.w}–${t.l}${t.t ? '–' + t.t : ''}`; R.el.classList.toggle('is-out', s.kind !== 'trade' && s.out.includes(Number(r))); R.el.classList.toggle('is-dim', s.kind === 'trade' && !s.teams.includes(Number(r))); }
    range.value = i; range.setAttribute('aria-valuetext', [d || s.season, s.title].join(', ')); q('.now').style.left = i / (n - 1) * 100 + '%'; t0 = performance.now(); if (window.__tlHold) return; if (!raf) raf = requestAnimationFrame(loop);
  }
  const size = () => { W = board.clientWidth; H = board.clientHeight; host.style.height = pin.offsetHeight + (n - 1) * PX + 'px'; from = {}; if (cur >= 0) go(cur, true); }, top = () => host.getBoundingClientRect().top + scrollY - pin.getBoundingClientRect().top * 0 - parseFloat(getComputedStyle(pin).top), at = () => Math.min(n - 1, Math.max(0, Math.round((scrollY - top()) / PX)));
  const seek = i => scrollTo({ top: top() + i * PX, behavior: 'instant' });
  addEventListener('scroll', () => go(at()), { passive: true }); range.oninput = () => { stop(); seek(Number(range.value)); };
  function stop() { clearTimeout(auto); auto = 0; btn.textContent = 'Play'; } const tick = () => { if (cur >= n - 1) return stop(); seek(cur + 1); auto = setTimeout(tick, steps[Math.min(n - 1, cur + 1)].kind === 'trade' ? 2900 : 1150); };
  btn.onclick = () => { if (auto) return stop(); if (cur >= n - 1) seek(0); btn.textContent = 'Stop'; auto = setTimeout(tick, 300); }; for (const e of ['wheel', 'touchmove']) addEventListener(e, () => auto && stop(), { passive: true });
  await Promise.race([document.fonts.load('italic 800 20px Barlow67').catch(() => {}), new Promise(r => setTimeout(r, 900))]); size(); new ResizeObserver(() => { if (board.clientWidth !== W || board.clientHeight !== H) size(); }).observe(board);
  const deep = new URLSearchParams(location.search).get('trade'); if (deep) { const i = steps.findIndex(s => s.trade === Number(deep)); if (i >= 0) seek(i); } go(at(), true);
  window.__tl = { steps, seek, go: (i, t) => { cancelAnimationFrame(raf); raf = 0; window.__tlHold = true; if (i !== cur) { if (i > 0 && cur !== i - 1) { go(i - 1); draw(LEN); } go(i); } draw(t); } };
  document.documentElement.dataset.timeline = 'ready';
})();
