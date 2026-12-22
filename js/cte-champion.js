/* Champion reveal. The title game's two slabs meet one last time, the winner's paint takes the whole screen, and the
 * board that is left is built to be screenshotted. Runs once per phone, the first visit after the title game is final. */
(function (root) {
  'use strict';
  const M = root.CTE_OpenModel, C = root.CTE_Crests, T = root.CTE_Teams, UI = root.CTE_UI, doc = root.document, INK = '#0b0d12';
  const clamp = v => Math.min(1, Math.max(0, v)), seg = (t, a, d) => clamp((t - a) / d), out = k => 1 - Math.pow(1 - k, 4), inn = k => k * k * k, mix = (a, b, k) => a + (b - a) * k;
  const esc = v => UI.esc(v), B = { sweep: 1560, crest: 1960, year: 2240, word: 2400, name: 2640, score: 2900, road: 3060, end: 7000 };
  let live = null;
  /** The finished title game, or null. Nothing here can fire on an unfinished week. */
  function result(c) {
    const f = c.winners.find(x => Number(x.p) === 1), week = c.start + Number(f?.r || 3) - 1; if (!f || f.w == null || week > c.done) return null;
    const pts = r => M.points((c.rowsByWeek[week] || []).find(x => Number(x.roster_id) === Number(r))), P = root.CTE_Postseason, id = r => P.owner(c, r, week), nm = r => UI.owner(id(r)).name;
    const recorded = (root.CTE_LEAGUE_DATA.championships || []).find(x => x.season === c.season)?.championOwnerId; if (recorded && recorded !== id(f.w)) return null; // the commissioner's record wins
    const beat = []; for (let w = week; w >= c.start; w--) { const g = c.winners.find(x => x.p !== 3 && x.p !== 5 && Number(x.r) === w - c.start + 1 && Number(x.w) === Number(f.w)); if (!g) continue; const s = r => M.points((c.rowsByWeek[w] || []).find(x => Number(x.roster_id) === Number(r))); beat.push(`Beat ${nm(g.l)} ${M.fmt(s(g.w))}–${M.fmt(s(g.l))}`); }
    const st = c.snap.rosters.find(r => Number(r.roster_id) === Number(f.w)).settings, side = r => ({ id: id(r), name: nm(r), team: '', seed: '', record: '', score: pts(r), tones: C.tones(T.franchiseOf(id(r))), plate: '', road: null });
    return { season: c.season, week, win: f.w, lose: f.l, champ: side(f.w), sides: [side(f.t1), side(f.t2)], beat, seed: c.seeds[f.w], record: `${st.wins}–${st.losses}` };
  }
  function show(c, opts = {}) {
    const r = result(c); if (!r || live) return null; const reduced = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const box = doc.createElement('dialog'); box.className = 'ch'; box.setAttribute('aria-label', `${r.champ.name} is the ${r.season} CTE champion`);
    box.innerHTML = `<div class="mo"></div><div class="ch-board" style="--team:${r.champ.tones[0]}"><canvas class="ch-paint"></canvas><p class="ch-year">${r.season}</p><div class="ch-crest">${C.svg(r.champ.id)}</div><canvas class="ch-fall"></canvas><p class="ch-word">Champion</p><p class="ch-name">${esc(r.champ.name)}</p><p class="ch-score">${esc(r.beat[0] || '')}</p><p class="ch-road">${[`No. ${r.seed} seed, ${r.record}`, ...r.beat.slice(1)].map(esc).join('<br>')}</p></div>
      ${opts.sample ? '<div class="bk-tape">SAMPLE DATA. Not a real result.</div>' : ''}<button class="ch-again" type="button"${reduced ? ' hidden' : ''}>Replay</button><button class="ch-x" type="button">Close</button>`;
    doc.body.append(box); box.showModal(); box.querySelector('.ch-x').focus(); const n = s => box.querySelector(s), els = { paint: n('.ch-paint'), fall: n('.ch-fall'), year: n('.ch-year'), crest: n('.ch-crest'), word: n('.ch-word'), name: n('.ch-name'), score: n('.ch-score'), road: n('.ch-road'), board: n('.ch-board') };
    const top = r.sides[0].id === r.champ.id, gap = Math.abs(r.sides[0].score - r.sides[1].score);
    const stage = new root.CTE_MatchupStage(n('.mo'), { key: `${r.season}-title-${r.sides.map(s => s.id).join('-')}`, season: r.season, week: r.week, label: '', knockout: false, sides: r.sides, state: 'live', share: .5, when: '', angle: null, sample: false, receipt: { over: `${r.season}\nFinal`, text: `${r.champ.name} by ${M.fmt(gap)}` } }, {});
    const T0 = root.CTE_MatchupStage.T; let W, H, tall, bits = [], raf = 0, t = 0, run = false;
    const fit = (el, max, px) => { el.style.fontSize = '100px'; const s = Math.min(px, max / el.offsetWidth * 100); el.style.fontSize = s + 'px'; return s; }, set = (el, o) => Object.assign(el.style, { left: '', right: '', top: '', bottom: '', width: '', height: '', textAlign: '' }, o);
    function layout() {
      W = box.clientWidth; H = box.clientHeight; tall = W / H < 1.05; const d = Math.min(2, root.devicePixelRatio || 1);
      for (const c2 of [els.paint, els.fall]) { c2.width = W * d; c2.height = H * d; }
      const g = els.paint.getContext('2d'), [base, dark] = r.champ.tones; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = base; g.fillRect(0, 0, W, H); g.globalAlpha = .2; g.fillStyle = g.strokeStyle = dark; let s = 7; const rnd = () => (s = Math.imul(s, 48271) % 2147483647, (s >>> 0) % 1e6 / 1e6); (root.CTE_MatchupStage.PATTERN[r.champ.id] || root.CTE_MatchupStage.PATTERN.plain)(g, W, H, rnd); g.globalAlpha = 1;
      const pad = tall ? 18 : W * .045, safe = 58;
      if (tall) {
        const M0 = W - pad * 2, ys = fit(els.year, M0 * .98, H * .3); set(els.year, { left: pad + 'px', top: safe + 6 + 'px' });
        const ns = fit(els.name, M0, H * .2), ws = fit(els.word, M0 * .99, H * .15), ss = Math.min(23, W * .056); els.score.style.fontSize = ss + 'px';
        const roadH = els.road.offsetHeight, yRoad = H - 62 - roadH, yScore = yRoad - ss * 1.95, yName = yScore - ns * .8 - 24, yWord = yName - ws * 1.06 - ns * .14; set(els.road, { left: pad + 'px', top: yRoad + 'px' }); set(els.score, { left: pad + 'px', top: yScore + 'px' }); set(els.name, { left: pad + 'px', top: yName + 'px' }); set(els.word, { left: pad + 'px', top: yWord + 'px' });
        const cs = Math.min(W * 1.02, yWord - safe + ws * .55); set(els.crest, { width: cs + 'px', height: cs + 'px', left: (W - cs) / 2 + W * .04 + 'px', top: yWord - cs + ws * .42 + 'px' });
      } else {
        const col = W * .5 - pad, cs = Math.min(H * .94, W * .5); set(els.crest, { width: cs + 'px', height: cs + 'px', left: pad * .5 + 'px', top: (H - cs) / 2 + 'px' });
        const ys = fit(els.year, col, H * .36), ws = fit(els.word, col * .96, H * .2), ns = fit(els.name, col, H * .3), ss = Math.min(36, W * .026); els.score.style.fontSize = ss + 'px'; const total = ys * .74 + ws * 1.06 + 16 + ns * .8 + 40 + ss * 1.6 + 14 + els.road.offsetHeight + 24; let y = (H - total) / 2, x = W * .5 + 'px';
        set(els.year, { left: x, top: y + 'px' }); y += ys * .74 + 18; set(els.word, { left: x, top: y + 'px' }); y += ws * 1.06 + 18; set(els.name, { left: x, top: y + 'px' }); y += ns * .8 + 30; set(els.score, { left: x, top: y + 'px' }); y += ss * 1.6 + 14; set(els.road, { left: x, top: y + 'px' });
      }
      let q = 99; const R = () => (q = Math.imul(q, 48271) % 2147483647, (q >>> 0) % 1e6 / 1e6), cols = [r.champ.tones[1], r.champ.tones[2], '#fbf4e2', '#e6b84a', INK, C.tones(r.sides[top ? 1 : 0].id)[0]];
      bits = Array.from({ length: tall ? 64 : 110 }, () => { const s2 = (6 + R() * R() * 24) * Math.min(1.5, Math.min(W, H) / 390), k = 3 + Math.floor(R() * 3), a0 = R() * 6.28; return { x: R() * W, d: R() * 2100, v: .34 + R() * .4, sw: (R() - .5) * 60, sp: (R() - .5) * 5, tl: 2 + R() * 5, col: cols[Math.floor(R() * cols.length)], p: Array.from({ length: k }, (_, i) => { const a = a0 + (i + R() * .5) / k * 6.28, z = s2 * (.55 + R() * .6); return [Math.cos(a) * z, Math.sin(a) * z]; }) }; });
    }
    /** Pieces of the runner-up's slab come down, and are gone before the board is read. */
    function fall(ms) {
      const g = els.fall.getContext('2d'), d = Math.min(2, root.devicePixelRatio || 1); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (ms <= 0) return; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 4;
      for (const b of bits) { const a = (ms - b.d) / 1000; if (a < 0) continue; const y = -50 + a * b.v * H * .9 + a * a * 60; if (y > H + 60) continue; g.save(); g.translate(b.x + Math.sin(a * 2.4) * b.sw, y); g.rotate(a * b.sp); const c2 = Math.cos(a * b.tl); g.scale(1, Math.abs(c2) < .14 ? .14 : c2); g.beginPath(); b.p.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); g.fillStyle = b.col; g.fill(); g.restore(); }
    }
    function draw(now) {
      const slam = (el, a, from, rot = 0) => { const k = seg(now, a, 150); el.style.opacity = now < a ? 0 : 1; el.style.transform = `rotate(${(rot * (1 - k)).toFixed(1)}deg) scale(${(k < 1 ? mix(from, .96, inn(k)) : mix(.96, 1, out(seg(now, a + 150, 120)))).toFixed(4)})`; }, wipe = (el, a) => { const k = out(seg(now, a, 220)); el.style.opacity = now < a ? 0 : 1; el.style.transform = `translateX(${((1 - k) * -W * .8).toFixed(1)}px)`; };
      if (now < B.crest) { // the hit, the margin, then the line keeps going until there is nobody else on it
        stage.seek(Math.min(T0.wind + now, T0.settle - 1)); if (now > B.sweep) { const k = seg(now, B.sweep, 330), p = mix(.5, top ? 1.25 : -.25, inn(k)); stage.setLine(p); stage.n.strip.classList.toggle('on', k < .25); const l = stage.n[top ? 'bcrest' : 'acrest']; l.style.opacity = 1 - seg(k, .1, .5); l.style.transform = `rotate(${k * 40}deg) translateY(${k * 90}px)`; }
      }
      els.board.style.visibility = now < B.crest - 40 ? 'hidden' : ''; if (now >= B.crest - 40) {
        slam(els.crest, B.crest, 2.8, -10); slam(els.year, B.year, 1.7); wipe(els.word, B.word); slam(els.name, B.name, 2.2); wipe(els.score, B.score); wipe(els.road, B.road);
        let x = 0; for (const [a, amp] of [[B.crest + 150, 22], [B.year + 150, 8], [B.name + 150, 15]]) if (now > a) x += Math.sin((now - a) / 16) * amp * Math.exp(-(now - a) / 100); els.board.style.transform = Math.abs(x) > .2 ? `translate(${(x * .4).toFixed(1)}px,${x.toFixed(1)}px)` : '';
        fall(now >= B.end ? 0 : now - B.crest - 120);
      }
    }
    function done() { cancelAnimationFrame(raf); run = false; t = B.end; draw(B.end); }
    function play() { cancelAnimationFrame(raf); run = true; let s = null, last = 0; draw(0); const step = now => { if (s == null) s = last = now; if (now - last > 120) s += now - last - 16; last = now; t = now - s; if (t >= B.end) return done(); draw(t); raf = root.requestAnimationFrame(step); }; raf = root.requestAnimationFrame(step); }
    function close() { cancelAnimationFrame(raf); root.removeEventListener('resize', size); stage.destroy(); box.close(); box.remove(); live = null; opts.onClose?.(); }
    const size = () => { stage.layout(); layout(); draw(run ? t : B.end); };
    layout(); root.addEventListener('resize', size); n('.ch-x').onclick = close; n('.ch-again').onclick = play; box.addEventListener('cancel', e => { e.preventDefault(); close(); }); box.addEventListener('click', e => { if (!e.target.closest('button') && run) done(); });
    live = { box, close, seek: ms => { cancelAnimationFrame(raf); run = false; t = ms; draw(ms); }, end: B.end }; root.__champ = live;
    reduced ? done() : play(); return live;
  }
  /** Only the real, final title game, only once. */
  function once(c) { const r = result(c); if (!r) return false; const key = 'cte_champion_' + r.season; try { if (root.localStorage.getItem(key)) return false; root.localStorage.setItem(key, '1'); } catch (_) { return false; } return !!show(c); }
  root.CTE_Champion = { result, show, once };
})(window);
