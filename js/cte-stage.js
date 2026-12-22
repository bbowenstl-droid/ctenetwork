/* Matchup open: the stage. No library. Every frame is drawn from a clock (draw(t)), so the open can be skipped,
 * replayed or stopped on any frame, and the settled board exists before the open starts.
 * Two painted fields meet on one line. The line leans like the 67 logo, breaks differently for every pairing,
 * and stops where the score says it should. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, LEAN = Math.tan(8 * Math.PI / 180), INK = '#0b0d12', BONE = '#fbf4e2';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const out = k => 1 - Math.pow(1 - k, 4), inn = k => k * k * k, io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const back = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rng = seed => { let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // Beats, in milliseconds.
  const T = { slate: 0, soloA: 980, soloB: 2060, wind: 3180, hit: 3440, strip: 3680, settle: 4860, end: 5720 };

  /* ---- surface patterns: one per franchise, printed tone on tone ---- */
  const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const PATTERN = {
    jacob(g, w, h, r) { const s = 74; for (let y = -s, j = 0; y < h + s; y += s * .62, j++) for (let x = -s + (j % 2) * s / 2; x < w + s; x += s) { const k = 9; for (const [dx, dy] of [[0, -k], [-k, k * .6], [k, k * .6]]) { g.beginPath(); g.arc(x + dx, y + dy, k, 0, TAU); g.fill(); } poly(g, [[x, y], [x + 8, y + 24], [x - 8, y + 24]]); } },
    carter(g, w, h, r) { let x = -h * LEAN - 40; while (x < w + 60) { const b = [5, 9, 16, 28, 7, 40][Math.floor(r() * 6)]; poly(g, [[x + h * LEAN, 0], [x + b + h * LEAN, 0], [x + b, h], [x, h]]); x += b + [9, 14, 24, 12][Math.floor(r() * 4)]; } },
    jerry(g, w, h, r) { for (let i = 0; i < (w * h) / 26000; i++) { const x = r() * w, y = r() * h, L = 120 + r() * 200, t = 7 + r() * 13; for (let k = 0; k < 3; k++) { const dx = k * 34; poly(g, [[x + dx, y], [x + dx - L * .22, y + L * .5], [x + dx - L * .38, y + L], [x + dx - L * .3 + t, y + L * .5]]); } } },
    brett(g, w, h, r) { for (let x = -10; x < w + 40;) { const b = 16 + r() * 34, L = h * (.12 + r() * .78); g.beginPath(); g.moveTo(x, -10); g.lineTo(x, L); g.arc(x + b / 2, L, b / 2, Math.PI, 0, true); g.lineTo(x + b, -10); g.fill(); x += b + 14 + r() * 26; } },
    brendan(g, w, h, r) { const s = 112; for (let y = 0, j = 0; y < h + s; y += s * .7, j++) for (let x = (j % 2) * s / 2 - 10; x < w + s; x += s) { const a0 = r() * TAU; for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(a0 + i * TAU / 6); g.beginPath(); g.ellipse(0, -20, 8, 15, 0, 0, TAU); g.fill(); g.restore(); } } },
    isaiah(g, w, h, r) { g.lineWidth = 9; g.lineJoin = 'miter'; for (let y = -40; y < h + 60; y += 78) { g.beginPath(); let yy = y; g.moveTo(-10, y); for (let x = 0; x < w + 60; x += 26 + r() * 30) { yy = y + (r() - .5) * 60; g.lineTo(x, yy); } g.stroke(); } },
    elijah(g, w, h) { g.lineWidth = 11; for (let y = 0, j = 0; y < h + 60; y += 66, j++) for (let x = (j % 2) * 34; x < w + 40; x += 68) { g.beginPath(); g.ellipse(x, y, 13, 21, .14, 0, TAU); g.stroke(); } },
    cotton(g, w, h, r) { g.lineWidth = 9; for (let y = 10, j = 0; y < h + 80; y += 84, j++) for (let x = (j % 2) * 48; x < w + 60; x += 96) { g.beginPath(); g.arc(x, y, 33, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill(); } },
    dan(g, w, h) { g.lineWidth = 13; g.lineJoin = 'miter'; for (let y = -30; y < h + 60; y += 70) { g.beginPath(); for (let x = -20, i = 0; x < w + 60; x += 34, i++) g.lineTo(x, y + (i % 2) * 44); g.stroke(); } },
    troy(g, w, h, r) { g.lineWidth = 9; g.lineCap = 'round'; for (let y = 20; y < h + 40; y += 74) for (let x = 10; x < w + 40; x += 62) { const a = (r() - .5) * .5, k = 13; g.beginPath(); g.moveTo(x - k, y - k + a * 20); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k + a * 20); g.stroke(); } },
    mike(g, w, h, r) { g.lineWidth = 10; for (let i = 0; i < w * h / 30000; i++) { const R = 40 + r() * 34, a = r() * TAU; g.beginPath(); g.arc(r() * w, r() * h, R, a, a + 4.6 + r()); g.stroke(); } },
    jesse(g, w, h, r) { g.lineWidth = 24; g.lineCap = g.lineJoin = 'round'; for (let y = 10; y < h + 60; y += 96) { g.beginPath(); for (let x = -20; x < w + 90; x += 74) g.lineTo(x, y + (r() - .5) * 58); g.stroke(); } },
    plain(g, w, h) { for (let x = -h * LEAN - 60; x < w + 60; x += 62) poly(g, [[x + h * LEAN, 0], [x + 26 + h * LEAN, 0], [x + 26, h], [x, h]]); }
  };

  class Stage {
    constructor(el, game, opts = {}) {
      this.el = el; this.g = game; this.reduced = !!opts.reduced; this.onEnd = opts.onEnd || (() => {}); this.t = null; this.raf = 0; this.p = game.share;
      this.build(); this.layout();
      let w = el.clientWidth, h = el.clientHeight, q = 0;
      this.ro = new ResizeObserver(() => { if (el.clientWidth === w && el.clientHeight === h) return; w = el.clientWidth; h = el.clientHeight; clearTimeout(q); q = setTimeout(() => { this.layout(); this.draw(this.t ?? T.end); }, 80); });
      this.ro.observe(el);
    }
    side(k) { return this.g.sides[k]; }
    build() {
      const g = this.g, C = root.CTE_Crests, [A, B] = g.sides;
      const side = (s, k) => `<div class="mo-side ${k}" style="--team:${s.tones[0]}"><div class="mo-crest">${C.svg(s.id)}</div><p class="mo-name">${esc(s.name)}</p><p class="mo-big"></p><p class="mo-cap"></p></div>`;
      const solo = (s, k) => `<div class="mo-layer mo-solo ${k}"><div class="mo-crest">${C.svg(s.id)}</div><p class="mo-plate">${esc(s.plate)}</p><p class="mo-name">${esc(s.name)}</p>${s.road ? `<p class="mo-plate alt">${esc(s.road)}</p>` : ''}</div>`;
      this.el.innerHTML = `<div class="mo-arena" aria-hidden="true"><div class="mo-world">
        <canvas class="mo-field a"></canvas>${solo(A, 'a')}<canvas class="mo-field b"></canvas>${solo(B, 'b')}
        ${side(A, 'a')}${side(B, 'b')}<canvas class="mo-fx"></canvas><p class="mo-tag">${esc(g.label)}</p>
        <div class="mo-strip"><div>${g.receipt ? `<small>${esc(g.receipt.over).replace(', ', '\n')}</small><span>${esc(g.receipt.text)}</span>` : ''}</div></div></div>
        <div class="mo-layer mo-slate"><div class="mo-slab two"></div><div class="mo-slab"></div><span class="mo-num">67</span><h2 class="wk">Week ${g.week}</h2><h2 class="rd">${esc(g.label)}</h2>${g.angle ? `<p>${esc(g.angle)}</p>` : ''}</div>
        ${g.sample ? '<div class="mo-sample">SAMPLE DATA. Not a real score.</div>' : ''}</div>
        <div class="mo-bug"><div class="mo-67" aria-hidden="true"><span>67</span></div><div class="mo-bug-scores" aria-hidden="true">${[A, B].map(s => `<div style="--team:${s.tones[0]}"><strong>${esc(s.name)}</strong><b></b></div>`).join('')}</div>
        <div class="mo-bug-state"><div><strong>${esc(g.label === 'Regular season' ? 'Week ' + g.week : 'Week ' + g.week + ' ' + g.label.toLowerCase())}</strong><span class="mo-when"></span></div><b class="mo-state"></b></div>
        <button class="mo-replay" type="button" aria-label="Replay the open"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 4v6h6M4.500 10a8.500 8.500 0 1 1-1 5"/></svg><span>Replay</span></button></div>
        <button class="mo-skip" type="button">Skip</button>`;
      const $ = s => this.el.querySelector(s);
      this.n = { arena: $('.mo-arena'), world: $('.mo-world'), fa: $('.mo-field.a'), fb: $('.mo-field.b'), fx: $('.mo-fx'), a: $('.mo-side.a'), b: $('.mo-side.b'), sa: $('.mo-solo.a'), sb: $('.mo-solo.b'), slate: $('.mo-slate'), strip: $('.mo-strip'), tag: $('.mo-tag') };
      for (const k of ['a', 'b']) for (const x of ['crest', 'name', 'big', 'cap']) this.n[k + x] = this.n[k].querySelector('.mo-' + x);
      this.paintFacts();
      $('.mo-skip').onclick = e => { e.stopPropagation(); this.finish(); };
      this.n.arena.addEventListener('click', () => { if (this.t != null) this.finish(); });
      $('.mo-replay').onclick = () => this.play();
      this.key = e => { if (this.t != null && (e.key === 'Escape')) this.finish(); };
      document.addEventListener('keydown', this.key);
    }
    /** Scores, records and status. Runs on load and again on every update. */
    paintFacts() {
      const g = this.g, up = g.state === 'upcoming';
      ['a', 'b'].forEach((k, i) => {
        const s = g.sides[i], other = g.sides[1 - i], lost = g.state === 'final' && s.score < other.score, big = this.n[k + 'big'], text = up ? s.record : root.CTE_OpenModel.fmt(s.score);
        this.n[k].classList.toggle('is-out', lost);
        if (up || this.reduced) { if (big.textContent !== text || big.firstElementChild) big.textContent = text; } else this.roll(big, text);
        this.n[k + 'cap'].innerHTML = (up ? [s.seed, s.team] : [s.record, s.seed]).filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
        this.el.querySelectorAll('.mo-bug-scores b')[i].textContent = s.score == null ? '0.00' : root.CTE_OpenModel.fmt(s.score);
        this.n[k].querySelector('.mo-out')?.remove();
        if (lost && g.knockout) this.n[k].insertAdjacentHTML('beforeend', '<p class="mo-out">Eliminated</p>');
      });
      const st = this.el.querySelector('.mo-state'); st.textContent = { final: 'Final', live: 'Live', upcoming: 'Not started' }[g.state]; st.className = 'mo-state ' + g.state;
      this.el.querySelector('.mo-when').textContent = g.when || '';
    }
    roll(el, text) {
      const shape = text.replace(/\d/g, '0');
      if (el.dataset.shape !== shape) { el.dataset.shape = shape; el.innerHTML = '<span class="mo-roll">' + [...text].map(c => /\d/.test(c) ? `<span><i>${'0123456789'.split('').map(d => `<u>${d}</u>`).join('')}</i></span>` : `<span><u style="text-decoration:none">${c}</u></span>`).join('') + '</span>'; }
      const d = text.replace(/\D/g, ''); el.querySelectorAll('i').forEach((i, n) => i.style.setProperty('--n', d[n]));
    }

    /* ---- geometry: v runs across the line (down on a phone, right on a wide screen), u runs along it ---- */
    layout() {
      const el = this.n.arena, W = this.W = el.clientWidth, H = this.H = el.clientHeight; if (!W || !H) return;
      this.tall = W / H < 1.05; this.V = this.tall ? H : W; this.U = this.tall ? W : H; this.m = this.U * LEAN / 2 + 70; this.X = 110; this.dpr = Math.min(2, root.devicePixelRatio || 1);
      const r = rng(this.g.key), unit = this.U / (this.tall ? 13 : 19); this.edge = []; let u = -40, j = (r() - .5) * 20, up = r() < .5 ? 1 : -1;
      // long flat runs, short bites and the odd deep gouge: broken stone, not a zigzag
      while (u < this.U + 60) { this.edge.push([u, j]); const k = r(); if (k < .3) { u += unit * (1.1 + r() * 1.5); j += (r() - .5) * 7; } else if (k < .82) { u += unit * (.18 + r() * .5); up = -up; j = up * (3 + r() * 15); } else { u += unit * (.3 + r() * .4); up = -up; j = up * (22 + r() * 14); } }
      this.edge.push([u, j]);
      this.field('a'); this.field('b'); this.prepFx(); this.place(this.p); this.placeIntro();
    }
    lean(u) { return -LEAN * (u - this.U / 2); }
    xy(u, v) { return this.tall ? [u, v] : [v, u]; }
    field(k) {
      const s = this.g.sides[k === 'a' ? 0 : 1], other = this.g.sides[k === 'a' ? 1 : 0], lost = this.g.state === 'final' && s.score < other.score && !this.fresh, c = k === 'a' ? this.n.fa : this.n.fb;
      const X = this.X, L = this.V + 2 * this.m + X, w = this.tall ? this.W : L, h = this.tall ? L : this.H, d = this.dpr;
      c.style.width = w + 'px'; c.style.height = h + 'px'; const key = [k, lost, w, h].join();
      // Both paint jobs are kept, so going dark mid-animation is a copy and not a repaint.
      const show = o => { if (c.width !== o.width || c.height !== o.height) { c.width = o.width; c.height = o.height; } const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(o, 0, 0); };
      this.paint ||= new Map(); if (this.paint.has(key)) return show(this.paint.get(key)); if (this.paint.size > 4) this.paint.clear();
      const o = document.createElement('canvas'); o.width = Math.round(w * d); o.height = Math.round(h * d); const g = o.getContext('2d'); g.scale(d, d);
      const v0 = k === 'a' ? this.V + this.m + X : this.m, far = k === 'a' ? -20 : L + 20, [base, dark, light] = s.tones, dir = k === 'a' ? 1 : -1;
      const line = off => this.edge.map(([u, j]) => this.xy(u, v0 + this.lean(u) + j + off));
      const shape = off => { const e = line(off), a = this.xy(this.U + 60, far), b = this.xy(-60, far); g.beginPath(); e.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineTo(...a); g.lineTo(...b); g.closePath(); };
      // the slab's broken face, then the painted top
      shape(0); g.fillStyle = INK; g.fill(); shape(-dir * 5); g.fillStyle = lost ? '#2a2f3a' : dark; g.fill();
      shape(-dir * 17); g.save(); g.clip(); g.fillStyle = lost ? '#171b23' : base; g.fillRect(0, 0, w, h);
      g.fillStyle = g.strokeStyle = lost ? base : dark; g.globalAlpha = lost ? .09 : .2; (PATTERN[s.id] || PATTERN.plain)(g, w, h, rng(s.id)); g.globalAlpha = 1;
      // halftone weight gathering at the line
      const step = 11; g.fillStyle = lost ? '#0b0d12' : dark; g.globalAlpha = lost ? .8 : .62;
      for (let a = 0, i = 0; a < 190; a += step * .5, i++) for (let u = (i % 2) * step / 2 - 40; u < this.U + 40; u += step) { const rad = 5.2 * (1 - a / 190); if (rad < .6) continue; const [x, y] = this.xy(u, v0 + this.lean(u) - dir * (a + 10)); g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); }
      g.globalAlpha = 1; g.restore();
      g.beginPath(); line(-dir * 17).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = 5; g.lineJoin = 'miter'; g.strokeStyle = lost ? '#4a5262' : light; g.stroke();
      this.paint.set(key, o); show(o);
    }
    /** Broken pieces: thrown at the hit, a few stay hanging on the line for good. */
    prepFx() {
      const c = this.n.fx, d = this.dpr, r = rng(this.g.key + 'fx'); this.fxm = this.tall ? 0 : 0; c.width = this.W * d; c.height = this.H * d; c.style.width = this.W + 'px'; c.style.height = this.H + 'px';
      const [A, B] = this.g.sides, cols = [A.tones[0], B.tones[0], A.tones[1], B.tones[1], BONE], size = Math.min(this.W, this.H) / 390; this.bits = [];
      for (let i = 0; i < (this.tall ? 74 : 96); i++) {
        const stay = i < 13, n = 3 + Math.floor(r() * 3), R = (stay ? 5 + r() * 9 : 6 + Math.pow(r(), 2.4) * 62) * size, a0 = r() * TAU, pts = [];
        for (let j = 0; j < n; j++) { const a = a0 + (j + r() * .5) / n * TAU, q = R * (.5 + r() * .6); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
        const dir = r() < .5 ? -1 : 1, u = r() * this.U;
        this.bits.push({ pts, stay, u, dir, vu: (u / this.U - .5) * 1.5 + (r() - .5) * .9, vv: dir * (.35 + r() * 1.5), spin: (r() - .5) * 16, tilt: 4 + r() * 9, rest: dir * (16 + r() * 34), col: cols[Math.floor(r() * cols.length)] });
      }
    }
    fx(age) {
      const g = this.n.fx.getContext('2d'), d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); if (age == null) return;
      const s = Math.min(age, 1600) / 1000, still = age >= 1600, reach = Math.min(this.W, this.H) * 1.15, travel = (1 - Math.exp(-3.4 * s)) / 3.4 * 2.6, mid = this.V / 2;
      g.lineJoin = 'round'; g.strokeStyle = INK;
      for (const b of this.bits) {
        if (still && !b.stay) continue;
        let u = b.u, v = mid + this.lean(b.u), a = b.spin * travel, sq = Math.cos(b.tilt * travel), k = 1;
        if (b.stay) { const e = out(clamp(s / .7)); v += b.rest * e; sq = 1; k = back(clamp(s / .25)); } else { u += b.vu * reach * travel; v += b.vv * reach * travel; if (this.tall) v += s * s * 210; k = 1 - Math.pow(s / 1.6, 3); }
        const [x, y] = this.xy(u, v), yy = this.tall ? y : y + (b.stay ? 0 : s * s * 330); if (k <= 0) continue;
        g.save(); g.translate(x, yy); g.rotate(a); g.scale(k, k * (Math.abs(sq) < .12 ? .12 : sq)); g.beginPath(); b.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.lineWidth = 5; g.stroke(); g.fillStyle = b.col; g.fill(); g.restore();
      }
    }
    /** Move the line to a share of the screen (gap opens the two slabs apart). */
    setLine(p, gap = 0) {
      const v = p * this.V, put = (n, q) => { n.style.transform = this.tall ? `translate3d(0,${q.toFixed(2)}px,0)` : `translate3d(${q.toFixed(2)}px,0,0)`; };
      put(this.n.fa, v - gap - 3 - (this.V + this.m + this.X)); put(this.n.fb, v + gap + 3 - this.m); put(this.n.fx, v - this.V / 2);
      const [x, y] = this.xy(this.U / 2, v); this.n.tag.style.transform = `translate(${(x - this.W / 2).toFixed(1)}px,${(y - this.H / 2).toFixed(1)}px) translate(-50%,-50%) rotate(${this.tall ? -8 : 0}deg)`;
      this.n.strip.style.transform = `translate(${(x - this.W / 2).toFixed(1)}px,${(y - this.H / 2).toFixed(1)}px) rotate(-8deg)`;
    }
    fit(el, max, px) { el.style.fontSize = '100px'; const w = el.scrollWidth || el.offsetWidth || 1; const s = Math.min(px, max / w * 100); el.style.fontSize = s.toFixed(1) + 'px'; return s; }
    /** Settled board. Text sits where each territory is deepest, so the lean works for it. */
    place(p) {
      const { W, H, n, g } = this, set = (el, o) => Object.assign(el.style, { left: '', right: '', top: '', bottom: '', width: '', height: '' }, o), up = g.state === 'upcoming';
      ['a', 'b'].forEach((k, i) => {
        const share = i ? 1 - p : p, el = n[k], out = el.querySelector('.mo-out');
        if (this.tall) {
          const h = H * share, half = W * LEAN / 2, s = clamp(h / 300, .62, 1.28), pad = 16;
          set(el, i ? { top: H - h + 'px', height: h + 'px', left: '0', right: '0' } : { top: '0', height: h + 'px', left: '0', right: '0' }); el.style.fontSize = 14.500 * clamp(s, .84, 1.12) + 'px';
          const cs = clamp((h - 26) * .86, 112, W * .57), text = W * (h < 250 ? .56 : .57);
          const ns = this.fit(n[k + 'name'], text, 112 * s), bs = this.fit(n[k + 'big'], up ? W * .46 : W * .54, (up ? 90 : 96) * s), cap = 14.500 * clamp(s, .84, 1.12) * 1.25 * n[k + 'cap'].childElementCount, stack = ns * .8 + 13 * s + bs * .8 + 10 + cap;
          // A: left column, lifted clear of the line. B: right column.
          const free = h - half * .25 - 34, top = Math.max(i ? 34 : 18, (free - stack) / 2 + (i ? 46 : 14)), e = i ? 'right' : 'left', o = i ? 'left' : 'right';
          set(n[k + 'crest'], { [o]: -cs * .09 + 'px', top: (i ? Math.max(half * .5, Math.min(h - cs - 4, half * .9 + 34)) : Math.max(4, Math.min(12, h - cs - half - 10))) + 'px', width: cs + 'px', height: cs + 'px' });
          set(n[k + 'name'], { [e]: pad + (i ? 6 : 0) + 'px', top: top + 'px' }); set(n[k + 'big'], { [e]: pad + (i ? 4 : 0) + 'px', top: top + ns * .8 + 13 * s + 'px' }); set(n[k + 'cap'], { [e]: pad + 'px', top: top + ns * .8 + 13 * s + bs * .8 + 10 + 'px' });
          if (out) set(out, { [o]: pad + 4 + 'px', top: (i ? h - 64 : h * .44) + 'px' });
        } else {
          const w = W * share, s = clamp(w / 683, .66, 1.3) * clamp(H / 720, .72, 1.1), pad = Math.max(28, W * .035), half = H * LEAN / 2;
          set(el, i ? { left: W - w + 'px', width: w + 'px', right: '', top: '0', bottom: '0' } : { left: '0', width: w + 'px', right: '', top: '0', bottom: '0' }); el.style.fontSize = 20 * clamp(s, .8, 1.1) + 'px';
          const cs = Math.min(H * .6, w * .74), room = w - pad - half - 24, ns = this.fit(n[k + 'name'], room, 176 * s), bs = this.fit(n[k + 'big'], room, 118 * s), e = i ? 'right' : 'left', cap = 20 * clamp(s, .8, 1.1) * 1.25, stack = ns * .8 + 20 * s + bs * .8 + 16 + cap, top = H - stack - H * .06;
          set(n[k + 'crest'], { [e]: Math.max(pad * .6, (w - cs) / 2 - (i ? half * .2 : half * .2)) + 'px', top: Math.max(8, top - cs * .86) + 'px', width: cs + 'px', height: cs + 'px' });
          set(n[k + 'name'], { [e]: pad + 'px', top: top + 'px' }); set(n[k + 'big'], { [e]: pad + 'px', top: top + ns * .8 + 20 * s + 'px' }); set(n[k + 'cap'], { [e]: pad + 'px', top: top + ns * .8 + 20 * s + bs * .8 + 16 + 'px' });
          if (out) { const c = n[k + 'crest']; set(out, { [e]: parseFloat(c.style[e]) + cs * .16 + 'px', top: parseFloat(c.style.top) + cs * .4 + 'px' }); }
        }
      });
      this.setLine(p);
    }
    placeIntro() {
      const { W, H, tall } = this, q = (r, s) => r.querySelector(s), set = (el, o) => Object.assign(el.style, o);
      for (const [el, i] of [[this.n.sa, 0], [this.n.sb, 1]]) {
        const crest = q(el, '.mo-crest'), name = q(el, '.mo-name'), plate = q(el, '.mo-plate'), alt = q(el, '.alt');
        const cs = tall ? Math.min(W * 1.12, H * .7) : H * .98, room = tall ? W - 34 : W * .52, ns = this.fit(name, room, tall ? H * .27 : H * .36), ps = tall ? W * .072 : Math.min(44, W * .031);
        plate.style.fontSize = ps + 'px'; if (alt) { this.fit(alt, room - 10, ps * .86); }
        const base = tall ? H * .955 : H * .74, altH = alt ? ps * 1.5 : 0, side = i ? 'right' : 'left', other = i ? 'left' : 'right', edge = tall ? 16 : W * .05;
        set(crest, { width: cs + 'px', height: cs + 'px', left: (tall ? (W - cs) / 2 + (i ? -1 : 1) * W * .07 : i ? W * .02 : W - cs - W * .02) + 'px', top: (tall ? Math.max(-H * .02, H * .33 - cs / 2) : (H - cs) / 2) + 'px' });
        set(name, { [side]: edge + 'px', [other]: 'auto', top: base - altH - ns * .8 + 'px' }); set(plate, { [side]: edge + 'px', [other]: 'auto', top: base - altH - ns * .8 - ps * 1.75 + 'px' }); if (alt) set(alt, { [side]: edge + 'px', [other]: 'auto', top: base - altH + ps * .42 + 'px' });
        el._ = { crest, name, plate, alt, cs };
      }
      const s = this.n.slate, wk = q(s, '.wk'), h2 = q(s, '.rd'), pp = q(s, 'p'), num = q(s, '.mo-num'), M = tall ? W * .86 : Math.min(W * .62, H * 1.1), x0 = tall ? W * .07 : W * .07;
      const a = this.fit(wk, M, H * .4), b = this.fit(h2, M, H * .34), c = pp ? this.fit(pp, M, H * .2) : 0, g1 = b * .12, stackH = a * .74 + g1 + b * .74 + (pp ? g1 * 1.3 + c * 1.36 : 0), y0 = (H - stackH) / 2;
      num.style.fontSize = (tall ? H * .8 : H * 1.35) + 'px'; set(num, { left: (tall ? -W * .1 : W * .42) + 'px', top: (tall ? H * .06 : H * .01) + 'px' });
      set(wk, { left: x0 + 'px', top: y0 + 'px' }); set(h2, { left: x0 + 'px', top: y0 + a * .74 + g1 + 'px' }); if (pp) set(pp, { left: x0 + 'px', top: y0 + a * .74 + g1 * 2.3 + b * .74 + 'px' });
      s._ = { wk, h2, pp, num, slabs: s.querySelectorAll('.mo-slab') };
      this.fit(this.n.strip.firstElementChild, 1e6, tall ? W * .115 : Math.min(92, W * .064)); const d = this.n.strip.firstElementChild; d.style.padding = '.2em 0 .17em';
    }

    /* ---- the clock ---- */
    draw(t) {
      const n = this.n, { W, H, V } = this, done = t >= T.end; if (!W) return;
      const slam = (el, a, from = 2.1, dur = 150, extra = '') => { const k = seg(t, a, a + dur); el.style.opacity = t < a ? 0 : 1; const z = k < 1 ? mix(from, .96, inn(k)) : mix(.96, 1, out(seg(t, a + dur, a + dur + 110))); el.style.transform = `${extra} scale(${z.toFixed(4)})`; };
      const wipe = (el, a, dir = 1) => { const k = out(seg(t, a, a + 190)); el.style.opacity = t < a ? 0 : 1; el.style.transform = `translate3d(${(dir * -(1 - k) * W * .7).toFixed(1)}px,0,0)`; };
      if (done) { for (const el of this.el.querySelectorAll('.mo-side .mo-crest,.mo-side .mo-name,.mo-side .mo-big,.mo-side .mo-cap')) { el.style.opacity = ''; el.style.transform = ''; } n.world.style.transform = ''; n.tag.style.opacity = ''; for (const o of this.el.querySelectorAll('.mo-out')) { o.style.opacity = ''; o.style.transform = ''; } this.setLine(this.p); this.fx(1e6); return; }
      // slate: network colours slap down, then the first team pushes them off
      const on = (el, v) => el.classList.toggle('on', v); on(n.slate, t < T.soloA + 260); n.slate.style.zIndex = t < T.soloA ? 50 : 0;
      const L = n.slate._, s0 = out(seg(t, 0, 230)), s1 = out(seg(t, 70, 330));
      n.slate.style.background = t < 330 ? 'transparent' : ''; L.slabs[0].style.transform = `skewX(-8deg) translate3d(${((1 - s0) * -160).toFixed(1)}%,0,0)`; L.slabs[1].style.transform = `skewX(-8deg) translate3d(${((1 - s1) * -160).toFixed(1)}%,0,0)`;
      L.num.style.opacity = t < 200 ? 0 : 1; L.num.style.transform = `translate3d(${(mix(W * .12, 0, out(seg(t, 200, 520))) - seg(t, 520, 1200) * W * .025).toFixed(1)}px,0,0)`;
      slam(L.wk, 190, 2.2, 130); slam(L.h2, 300, 2.2, 130); if (L.pp) wipe(L.pp, 440);
      // solos: each team owns the whole screen once
      const m = this.m + 30, inA = seg(t, T.soloA, T.soloA + 230), inB = seg(t, T.soloB, T.soloB + 230), put = (el, q) => { el.style.transform = this.tall ? `translate3d(0,${q.toFixed(1)}px,0)` : `translate3d(${q.toFixed(1)}px,0,0)`; };
      const solo = (el, a, i) => { const o = el._, until = T.wind + 240; on(el, t >= a + 60 && t < (i ? until : T.soloB + 230) || (t >= T.wind && t < until)); if (t < a) return;
        const k = seg(t, a + 110, a + 270), drift = seg(t, a + 270, T.wind), w = io(seg(t, T.wind, T.wind + 200)); let z = k < 1 ? mix(1.9, .95, inn(k)) : mix(.95, 1, out(seg(t, a + 270, a + 400))) + drift * .035, x = 0, y = 0; const rot = (i ? 1 : -1) * (1 - k) * 9;
        if (t >= T.wind) { const c = n[(i ? 'b' : 'a') + 'crest'], box = n[i ? 'b' : 'a'], tx = box.offsetLeft + c.offsetLeft + c.offsetWidth / 2, ty = box.offsetTop + c.offsetTop + c.offsetHeight / 2; x = (tx - o.crest.offsetLeft - o.cs / 2) * w; y = (ty - o.crest.offsetTop - o.cs / 2) * w; z = mix(1.035, c.offsetWidth / o.cs, w); }
        o.crest.style.opacity = t < a + 110 ? 0 : 1; o.crest.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${z.toFixed(4)})`;
        const gone = t >= T.wind; slam(o.name, a + 290, 1.8, 130); wipe(o.plate, a + 430, i ? -1 : 1); if (o.alt) wipe(o.alt, a + 500, i ? -1 : 1); if (gone) for (const e of [o.name, o.plate, o.alt]) if (e) e.style.opacity = 0; };
      solo(n.sa, T.soloA, 0); solo(n.sb, T.soloB, 1);
      // line
      const p = this.p;
      if (t < T.wind) { put(n.fa, mix(-m, V + m, out(inA)) - (V + this.m + this.X)); put(n.fb, mix(V + m, -m, out(inB)) - this.m); }
      else { // wind up, hit, grind, then the score decides
        const w = out(seg(t, T.wind, T.wind + 130)), h = inn(seg(t, T.wind + 130, T.hit)), age = t - T.hit;
        const gap = t < T.hit ? mix(0, V * .3, w) * (1 - h) : 0; let q = .5;
        if (age > 0) q += Math.sin(age / 62) * .022 * Math.exp(-age / 210) + Math.sin(age / 340) * .006 * (1 - seg(t, T.settle - 200, T.settle));
        if (t > T.settle) { const k = seg(t, T.settle, T.settle + 300); q = mix(q, p, k < 1 ? inn(k) : 1) + (t > T.settle + 300 ? Math.sign(p - .5) * -.012 * Math.sin((t - T.settle - 300) / 45) * Math.exp(-(t - T.settle - 300) / 90) : 0); }
        if (t < T.wind + 130) { const bq = mix(-m, V * .8, w), aq = V * .2; const z = v => v; put(n.fa, z(aq) - (V + this.m + this.X)); put(n.fb, z(bq) - this.m); if (w < .02) put(n.fa, V + m - (V + this.m + this.X)); } else this.setLine(q, gap);
      }
      // hit: the room moves
      const kick = (age, amp, dec) => age < 0 ? 0 : Math.sin(age / 17) * amp * Math.exp(-age / dec), a = t - T.hit, big = this.tall ? 17 : 24;
      const kx = kick(a, big * .6, 120) + kick(t - T.soloA - 270, 6, 60) - kick(t - T.soloB - 270, 6, 60), ky = kick(a - 6, big, 130) + kick(t - T.soloA - 420, 7, 60) + kick(t - T.soloB - 420, 7, 60) + kick(t - T.settle - 300, 9, 80);
      n.world.style.transform = t < T.end - 60 ? `translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0) scale(${(1 + .03 * Math.exp(-Math.max(0, a) / 160) * (a >= 0)).toFixed(4)})` : '';
      n.fx.style.visibility = a >= 0 ? '' : 'hidden'; if (a >= 0) this.fx(a);
      // receipt across the seam, then the board
      const strip = n.strip.firstElementChild, st = this.g.receipt && t >= T.strip && t < T.settle + 160; on(n.strip, !!st);
      if (st) { const i = out(seg(t, T.strip, T.strip + 210)), o = inn(seg(t, T.settle - 60, T.settle + 160)); strip.style.transform = `translate3d(${((1 - i) * -110 + o * 110).toFixed(1)}%,-50%,0)`; }
      n.tag.style.opacity = t >= T.settle + 330 ? 1 : 0;
      for (const [k, d] of [['a', 0], ['b', 90]]) {
        n[k + 'crest'].style.opacity = a >= 0 ? 1 : 0; const punch = a >= 0 ? 1 + .13 * Math.exp(-a / 90) * Math.cos(a / 40) : 1; n[k + 'crest'].style.transform = `scale(${punch.toFixed(4)})`;
        slam(n[k + 'name'], T.settle + 120 + d, 1.9, 130); slam(n[k + 'big'], T.settle + 260 + d, 1.9, 130); wipe(n[k + 'cap'], T.settle + 420 + d, k === 'a' ? 1 : -1);
        const o = n[k].querySelector('.mo-out'); if (o) slam(o, T.settle + 560, 2.6, 130, 'rotate(-8deg)');
      }
      // a loser's paint goes dark at the instant the line drives into them
      const fresh = t < T.settle + 300; if (this.g.state === 'final' && fresh !== !!this.fresh) { this.fresh = fresh; const l = this.g.sides[0].score < this.g.sides[1].score ? 'a' : 'b'; this.field(l); n[l].classList.toggle('is-out', !fresh); }
    }
    seek(t) { this.t = t; this.el.classList.add('is-playing'); this.el.classList.remove('is-set'); this.draw(t); }
    play() {
      if (this.reduced) return this.finish(); cancelAnimationFrame(this.raf); this.el.classList.add('is-playing'); this.el.classList.remove('is-set'); let start = null, last = 0;
      const step = now => { if (start == null) { start = now; last = now; } if (now - last > 120) start += now - last - 16; last = now; this.t = now - start; if (this.t >= T.end) return this.finish(); this.draw(this.t); this.raf = requestAnimationFrame(step); };
      this.t = 0; this.raf = requestAnimationFrame(step);
    }
    /** Land on the settled board, from anywhere. */
    finish() {
      cancelAnimationFrame(this.raf); this.t = null; if (this.fresh) { this.fresh = false; this.field('a'); this.field('b'); this.paintFacts(); this.place(this.p); }
      this.n.fx.style.visibility = ''; this.el.classList.remove('is-playing'); this.el.classList.add('is-set'); this.draw(T.end); this.onEnd();
    }
    /** New score: digits roll and the leader shoves the line. Same move everywhere a score changes. */
    update(game) {
      const from = this.p, was = this.g.state; this.g = game; this.p = game.share; if (this.t != null) return void this.finish();
      this.paintFacts(); if (was !== game.state) { this.field('a'); this.field('b'); }
      if (this.reduced || Math.abs(from - this.p) < .0005) return void this.place(this.p);
      const t0 = performance.now(), step = now => { const k = clamp((now - t0) / 620), q = mix(from, this.p, k < .45 ? inn(k / .45) * 1.12 : mix(1.12, 1, out((k - .45) / .55))); this.place(clamp(q, .28, .72)); if (k < 1) this.raf = requestAnimationFrame(step); else this.place(this.p); };
      cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(step);
    }
    destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); document.removeEventListener('keydown', this.key); }
  }
  root.CTE_MatchupStage = Stage; Stage.T = T; Stage.PATTERN = PATTERN;
})(window);
