/* Living playoff bracket. Real bracket and scores in, one clock-driven drawing out.
 * Winners ride their own line up the board, losers go dark, and tapping a team lights what is left of its road. */
(async () => {
  'use strict';
  const P = window.CTE_Postseason, M = window.CTE_OpenModel, C = window.CTE_Crests, T = window.CTE_Teams, UI = window.CTE_UI, host = document.getElementById('bracket'), road = document.getElementById('bracketPath');
  if (!host || !P) return;
  const esc = UI.esc, q = new URLSearchParams(location.search), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = v => Math.min(1, Math.max(0, v)), seg = (t, a, d) => clamp((t - a) / d), out = k => 1 - Math.pow(1 - k, 4), inn = k => k * k * k, io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, mix = (a, b, k) => a + (b - a) * k;
  let c, W, H, w, tiles, games, slots, t = null, raf = 0, end = 0, events = [], pick = null;
  try { c = await P.load(); } catch (_) { return; }
  const demo = q.get('sample') === 'champion' && window.CTE_OPEN_SAMPLE?.bracket ? window.CTE_OPEN_SAMPLE : null; if (demo) c = demo.bracket(c, q.get('winner'));
  if (c.done < c.start - 1 || !c.winners.length) return; // the board opens when the field is set
  host.hidden = false; road.hidden = false;
  const who = r => P.owner(c, r, 17), name = r => UI.owner(who(r)).name, m = id => c.winners.find(x => Number(x.m) === id), score = (r, week) => M.points((c.rowsByWeek[week] || []).find(x => Number(x.roster_id) === Number(r)));
  const final = c.winners.find(x => Number(x.p) === 1), semis = [final.t1_from?.w, final.t2_from?.w].map(m), firsts = semis.map(s => m(s.t2_from?.w ?? s.t1_from?.w));
  const field = x => x == null ? [] : typeof x === 'object' ? (x.w != null ? [x.w] : [x.t1, x.t2].filter(v => v != null).length === 2 ? [x.t1, x.t2] : [x.t1 != null ? x.t1 : null, x.t2 != null ? x.t2 : null, ...field(m(x.t1_from?.w)), ...field(m(x.t2_from?.w))].filter(v => v != null)) : [x];
  const week = r => c.start + r - 1, day = r => P.when(c, week(r)), sunday = () => { const b = new Date(window.CTE_CALENDAR.seasons[c.season].week1Sunday + 'T12:00:00Z'); b.setUTCDate(b.getUTCDate() + 7 * (week(3) - 1)); return b.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };

  function build() {
    W = host.clientWidth; const wide = W >= 760; w = wide ? Math.min(132, W * .118) : Math.min(104, W * .222); const h = w * 1.08, gap = w * (wide ? .3 : .09), rise = w * (wide ? .74 : .72), topH = wide ? 170 : w * 1.42;
    const y3 = topH, y2 = y3 + h + rise, y1 = y2 + h + rise; H = y1 + h + w * .4 + 12; host.style.height = H + 'px';
    const half = [W * (wide ? .27 : .25), W * (wide ? .73 : .75)], pair = cx => [cx - w / 2 - gap / 2, cx + w / 2 + gap / 2];
    slots = {}; games = [];
    const place = (g, cx, y, r) => { const [xa, xb] = pair(cx); slots[g.m + 'a'] = { x: xa, y }; slots[g.m + 'b'] = { x: xb, y }; games.push({ g, cx, y, r }); };
    place(final, W / 2, y3, 3); semis.forEach((s, i) => { place(s, half[i], y2, 2); place(firsts[i], half[i], y1, 1); }); slots.cup = { x: W / 2, y: 10 };
    // where a winner goes next
    const next = {}; for (const { g } of games) for (const [k, f] of [['a', g.t1_from], ['b', g.t2_from]]) if (f?.w) next[f.w] = g.m + k; next[final.m] = 'cup';
    tiles = []; const lines = [];
    const route = (a, to) => { const A = slots[a], B = to === 'cup' ? { x: W / 2, y: y3 - 26 } : { x: slots[to].x, y: slots[to].y + h + 3 }, y0 = A.y - 7; return to === 'cup' ? `M${A.x} ${y0}L${A.x} ${y0 - 8}L${B.x} ${B.y + 4}L${B.x} ${B.y - 12}` : `M${A.x} ${y0}L${A.x} ${y0 - rise * .12}L${B.x} ${B.y + rise * .1}L${B.x} ${B.y - 2}`; };
    for (const { g, r } of games) for (const k of ['a', 'b']) {
      const team = k === 'a' ? g.t1 : g.t2, slot = g.m + k, from = k === 'a' ? g.t1_from : g.t2_from, done = g.w != null, s = team != null && (done || week(r) <= c.done || (score(team, week(r)) || 0) > 0) ? score(team, week(r)) : null;
      const L = { slot, to: next[g.m], d: route(slot, next[g.m]), team, won: done && Number(g.w) === Number(team), g, r }; lines.push(L);
      tiles.push({ slot, team, r, k, g, from: from?.w ? m(from.w) : null, s, won: L.won, lost: done && !L.won, line: L });
    }
    const crest = r => C.use(T.franchiseOf(who(r))), tile = x => { const p = slots[x.slot], seed = c.seeds[x.team]; if (x.team == null) { const f = field(x.from).slice(0, 2); return `<div class="bk-t bk-open" data-slot="${x.slot}" style="--w:${w}px;width:${w}px;height:${h}px;left:${p.x - w / 2}px;top:${p.y}px;--a:${f[0] ? T.color(who(f[0])) : '#333'};--b:${f[1] ? T.color(who(f[1])) : '#333'};cursor:default"><i></i>${f.map(crest).join('')}<b>${f.map(name).map(esc).join(' or ')}</b></div>`; }
      return `<button type="button" class="bk-t" data-slot="${x.slot}" data-team="${x.team}" style="--team:${T.color(who(x.team))};--w:${w}px;width:${w}px;height:${h}px;left:${p.x - w / 2}px;top:${p.y}px" aria-label="${esc(`${name(x.team)}, No. ${seed} seed${x.s != null ? ', ' + M.fmt(x.s) : ''}${x.lost ? ', eliminated' : ''}. Show road to the title`)}"><i></i>${crest(x.team)}<b>${esc(name(x.team))}</b>${seed && x.r < 3 ? `<em>${seed}</em>` : ''}${x.s != null ? `<u>${M.fmt(x.s)}</u>` : ''}${x.lost && x.r < 3 ? '<s>OUT</s>' : ''}</button>`; };
    const champ = final.w != null, stripes = Array.from({ length: Math.ceil(W / 46) + 14 }, (_, i) => `<path d="M${i * 46 - 60} ${H}L${i * 46 - 60 + H * .1405} 0h15L${i * 46 - 45} ${H}Z" fill="#d9a632"/>`).join('');
    host.innerHTML = `<svg class="bk-ground" aria-hidden="true">${stripes}</svg><svg class="bk-lines" width="${W}" height="${H}" aria-hidden="true">${lines.map((l, i) => `<path d="${l.d}" stroke="#0b0d12" stroke-width="${w * .1}"/><path class="lit" data-i="${i}" d="${l.d}" stroke="#fbf4e2" stroke-width="${w * .05}" style="opacity:0"/>`).join('')}${lines.map((l, i) => `<path class="run" data-u="${i}" d="${l.d}" stroke="#0b0d12" stroke-width="${w * .25}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/><path class="run" data-i="${i}" d="${l.d}" stroke="${l.team != null ? T.color(who(l.team)) : '#fff'}" stroke-width="${w * .15}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}</svg>
      <div class="bk-cup" style="left:${W / 2 - (y3 - 46) / 2}px;top:4px;width:${y3 - 40}px;height:${y3 - 40}px">${C.svg('trophy')}</div>
      ${champ ? `<button type="button" class="bk-t bk-champ" data-slot="cup" data-team="${final.w}" aria-label="Replay the champion reveal" style="--team:${T.color(who(final.w))};--w:${(y3 - 56) / 1.08}px;width:${(y3 - 56) / 1.08}px;height:${y3 - 56}px;left:${W / 2 - (y3 - 56) / 2.16}px;top:10px"><i></i>${crest(final.w)}<b>${esc(name(final.w))}</b></button>` : ''}
      ${tiles.map(tile).join('')}
      <p class="bk-lab big" style="margin:0;left:${W / 2}px;top:${y3 - 20}px">${champ ? c.season + ' champion' : 'Championship, ' + sunday()}</p>
      ${[[y2, 'Semifinals', semis], [y1, 'First round', firsts]].map(([y, l]) => `<p class="bk-lab" style="margin:0;left:${W / 2}px;top:${y - (wide ? 24 : 15)}px;font-size:${wide ? 17 : 12.5}px">${l}</p>`).join('')}
      <button class="bk-re" type="button" aria-label="Replay the bracket"${reduced ? ' hidden' : ''}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 4v6h6M4.500 10a8.500 8.500 0 1 1-1 5"/></svg></button>${demo ? '<div class="bk-tape">SAMPLE DATA. Not a real result.</div>' : ''}`;
    // the show: field drops in, then every decided round plays in order
    events = []; let at = 560; for (const r of [1, 2, 3]) { const set = games.filter(x => x.r === r && x.g.w != null).sort((a, b) => a.cx - b.cx); if (!set.length) continue; set.forEach((x, i) => events.push({ g: x.g, r, at: at + i * 950 })); at += (set.length - 1) * 950 + 1750; } end = at;
    const el = s => host.querySelector(`[data-slot="${s}"]`);
    for (const x of tiles) { x.el = el(x.slot); x.ev = events.find(e => e.g === x.g); x.born = x.from?.w != null ? events.find(e => e.g === x.from) : null; }
    for (const e of events) { e.win = tiles.find(x => x.g === e.g && x.won); e.dest = next[e.g.m]; e.runs = host.querySelector(`.run[data-i="${lines.indexOf(e.win.line)}"]`); e.edge = host.querySelector(`.run[data-u="${lines.indexOf(e.win.line)}"]`); e.destEl = e.dest === 'cup' ? host.querySelector('.bk-champ') : el(e.dest); e.path = e.runs; e.len = e.path.getTotalLength(); }
    host.querySelector('.bk-re').onclick = play;
    for (const b of host.querySelectorAll('.bk-t[data-team]')) b.onclick = e => { e.stopPropagation(); if (t != null) return finish(); if (b.classList.contains('bk-champ')) return window.CTE_Champion?.show(c, { sample: !!demo }); choose(Number(b.dataset.team)); };
  }
  function draw(now) {
    const TR = 620;
    tiles.forEach((x, i) => {
      if (!x.el) return; const e = x.ev, st = x.el.querySelector('s'), u = x.el.querySelector('u'); let dx = 0, dy = 0, s = 1, rot = 0, op = 1;
      if (x.born) { // carried here along its own line
        const a = x.born.at + 760, k = io(seg(now, a, TR)); op = now < a ? 0 : 1; if (op && k < 1) { const p = x.born.path.getPointAtLength(x.born.len * k), d = slots[x.slot], hh = x.el.offsetHeight; dx = p.x - d.x; dy = (p.y - (d.y + hh + w * .32)) + (1 - k) * (hh + w * .32 + 7); s = 1 + .16 * Math.sin(Math.PI * k); } else if (op) { const z = now - a - TR; s = 1 + .12 * Math.exp(-z / 70) * Math.cos(z / 34); }
      } else if (x.team != null) { const a = i * 45, k = seg(now, a, 150); op = now < a ? 0 : 1; s = k < 1 ? mix(1.9, .95, inn(k)) : mix(.95, 1, out(seg(now, a + 150, 110))); } else op = seg(now, 420, 160);
      if (u) { const a = e ? e.at : x.born ? x.born.at + 1500 : 480, k = seg(now, a, 130); u.style.opacity = now < a ? 0 : 1; u.style.transform = `translateX(-50%) skewX(-8deg) scale(${k < 1 ? mix(2.2, 1, inn(k)) : 1})`; }
      if (x.lost) { const a = e.at + 420, z = now - a, gone = z >= 0; x.el.classList.toggle('is-out', gone); if (gone) { rot = (x.k === 'a' ? -1 : 1) * 5 * out(clamp(z / 260)); dy += 7 * out(clamp(z / 260)); dx += Math.sin(z / 18) * 9 * Math.exp(-z / 80); } if (st) { const k = seg(now, a + 60, 130); st.style.opacity = now < a + 60 ? 0 : 1; st.style.transform = `translate(-50%,-50%) rotate(-8deg) scale(${k < 1 ? mix(2.8, 1, inn(k)) : 1})`; } }
      else if (x.won && e) { const z = now - e.at - 420; if (z > 0) s *= 1 + .09 * Math.exp(-z / 90) * Math.cos(z / 40); }
      x.el.style.opacity = op; x.el.style.zIndex = x.born && now < x.born.at + 1500 ? 6 : 2; x.el.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    });
    for (const e of events) { const k = io(seg(now, e.at + 760, TR)); for (const r of [e.runs, e.edge]) { r.setAttribute('stroke-dashoffset', (1 - k).toFixed(4)); r.style.opacity = k ? 1 : 0; } if (e.dest === 'cup' && e.destEl) { const a = e.at + 760, z = now - a - TR; e.destEl.style.opacity = now < a + 380 ? 0 : 1; e.destEl.style.transform = `translateY(${((1 - io(seg(now, a + 380, 240))) * 60).toFixed(1)}px) scale(${z > 0 ? (1 + .2 * Math.exp(-z / 90) * Math.cos(z / 40)).toFixed(3) : 1})`; host.querySelector('.bk-cup').style.opacity = z > 0 ? 0 : 1; } }
    let kick = 0; for (const e of events) for (const [a, amp] of [[e.at + 420, 8], [e.at + 1380, 6]]) if (now > a) kick += Math.sin((now - a) / 16) * amp * Math.exp(-(now - a) / 80);
    host.style.transform = Math.abs(kick) > .15 ? `translateY(${kick.toFixed(1)}px)` : '';
  }
  function lit(team) { for (const p of host.querySelectorAll('.lit')) p.style.opacity = 0; if (team == null) return; let slot = [...tiles].filter(x => Number(x.team) === team).sort((a, b) => b.r - a.r)[0]; if (!slot || slot.lost) return; while (slot) { const l = slot.line; host.querySelector(`.lit[data-i="${tiles.indexOf(slot)}"]`).style.opacity = 1; slot = l.to === 'cup' ? null : tiles.find(x => x.slot === l.to); } }
  function choose(team) {
    pick = team; for (const b of host.querySelectorAll('.bk-t')) b.classList.toggle('is-pick', Number(b.dataset.team) === team); lit(team);
    const mine = tiles.filter(x => Number(x.team) === team).sort((a, b) => b.r - a.r)[0], n = name(team), or = a => a.map(name).join(' or '); if (!mine) return;
    road.style.setProperty('--team', T.color(who(team))); let text;
    if (mine.lost) { const f = Number(mine.g.w), a = score(team, week(mine.r)), b = score(f, week(mine.r)); text = `${n} is out. ${name(f)} did it, ${M.fmt(b)}–${M.fmt(a)}.`; }
    else if (final.w != null) text = `${n} won it all.`;
    else { const foes = []; let x = mine; while (x) { const o = tiles.find(y => y.g === x.g && y !== x); foes.push(o.team != null ? [o.team] : field(o.from)); x = x.line.to === 'cup' ? null : tiles.find(y => y.slot === x.line.to); } text = foes.length === 1 ? `${n} is one win from the title. ${or(foes[0])} is in the way.` : `${n} needs ${['', 'one win', 'two wins', 'three wins'][foes.length]}: ${foes.map(or).join(', then ')}.`; }
    const opp = tiles.find(y => y.g === mine.g && y !== mine)?.team, url = opp != null ? `matchup.html?season=${c.season}&week=${week(mine.r)}&owners=${who(team)}-${who(opp)}${demo ? '' : ''}` : null;
    road.innerHTML = `<p>${esc(text)}</p>${url && !demo ? `<a href="${esc(url)}">Open ${esc(n)} vs. ${esc(name(opp))}</a>` : ''}`;
  }
  const key = 'cte_bracket_' + c.season + '_' + c.winners.filter(x => x.w != null).length;
  function finish() { cancelAnimationFrame(raf); t = null; draw(1e7); try { if (!demo) localStorage.setItem(key, '1'); } catch (_) {} let mine = null; try { mine = localStorage.getItem('cte_my_team'); } catch (_) {} const alive = tiles.filter(x => x.team != null && !x.lost && !x.won); choose(pick ?? Number((alive.find(x => who(x.team) === mine) || alive.sort((a, b) => c.seeds[a.team] - c.seeds[b.team])[0] || { team: final.w }).team)); document.documentElement.dataset.bracket = 'ready'; }
  function play() { cancelAnimationFrame(raf); lit(null); pick = null; let s = null, last = 0; t = 0; const step = now => { if (s == null) s = last = now; if (now - last > 120) s += now - last - 16; last = now; t = now - s; if (t >= end) { finish(); if (final.w != null) demo ? window.CTE_Champion?.show(c, { sample: true }) : window.CTE_Champion?.once(c); return; } draw(t); raf = requestAnimationFrame(step); }; draw(0); raf = requestAnimationFrame(step); }
  host.addEventListener('click', () => { if (t != null) finish(); });
  await Promise.race([document.fonts.load('italic 800 20px Barlow67').catch(() => {}), new Promise(r => setTimeout(r, 900))]);
  build(); let seen = false; try { seen = !!localStorage.getItem(key); } catch (_) {}
  if (q.get('open') === '1' || demo) seen = false; if (q.get('open') === '0') seen = true;
  let width = W; new ResizeObserver(() => { if (host.clientWidth !== width) { width = host.clientWidth; build(); t == null ? finish() : draw(t); } }).observe(host);
  window.__bracket = { seek: n => { cancelAnimationFrame(raf); t = n; lit(null); draw(n); }, finish, get end() { return end; } };
  if (reduced || seen) finish(); else play();
})();
