/* Share pictures. Draws a 1080 x 1350 card on a canvas from the real game and hands it to the phone's share sheet.
 * facts() decides which pictures a game has earned and is pure (tests/components/receipts.test.cjs). Every number comes from Sleeper. */
(function (root) {
  'use strict';
  const fmt = v => (Math.round(Number(v || 0) * 100) / 100).toFixed(2), FLEX = { FLEX: ['RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['RB', 'WR'] };
  const starters = slots => slots.filter(s => !['BN', 'IR', 'TAXI'].includes(s)), fits = (slot, pos) => (FLEX[slot] || [slot]).includes(pos);
  /** The single swap that hurt most: a bench player who fit the slot and outscored the man in it. */
  function blunder(row, slots, posOf) {
    let best = null; const used = new Set(row?.starters || []), pts = row?.players_points || {}, S = starters(slots);
    for (const id of row?.players || []) { if (used.has(id)) continue; const pos = posOf(id), got = Number(pts[id] || 0); if (!pos) continue;
      (row.starters || []).forEach((s, i) => { if (!fits(S[i], pos)) return; const had = Number(row.starters_points?.[i] ?? pts[s] ?? 0), gain = Math.round((got - had) * 100) / 100; if (gain > 0 && (!best || gain > best.gain)) best = { bench: id, got, start: s, had, gain }; }); }
    return best;
  }
  const star = row => (row?.starters || []).map((id, i) => ({ id, points: Number(row.starters_points?.[i] ?? 0) })).filter(x => x.id !== '0').sort((a, b) => b.points - a.points)[0] || null;
  /** g is the matchup view. Returns [{key,label,kind,...}] in the order they are offered. */
  function facts(g, rows, slots, posOf) {
    const [a, b] = g.sides, out = [], margin = Math.round(Math.abs((a.score || 0) - (b.score || 0)) * 100) / 100, wi = (a.score || 0) >= (b.score || 0) ? 0 : 1, w = g.sides[wi], l = g.sides[1 - wi];
    if (g.state === 'upcoming') { out.push({ key: 'poster', label: 'The matchup', kind: 'game', line: g.angle || '' }); return out; }
    if (g.state === 'live') { out.push({ key: 'live', label: 'Score now', kind: 'game', line: g.need || (margin ? `${w.name} by ${fmt(margin)}` : 'Tied') }); }
    if (g.state === 'final') out.push({ key: 'final', label: 'Final score', kind: 'game', line: !margin ? 'A tie. Nobody is happy.' : g.knockout ? `${l.name}’s season is over` : margin < 5 ? `${l.name} lost by ${fmt(margin)}` : `${w.name} by ${fmt(margin)}` });
    if (g.state === 'final' && margin >= 30) out.push({ key: 'beat', label: 'The beatdown', kind: 'solo', side: wi, big: '+' + fmt(margin), top: 'Won by', line: `${w.name} ${fmt(w.score)}, ${l.name} ${fmt(l.score)}` });
    if (g.state === 'final') for (const i of [1 - wi, wi]) { const s = g.sides[i], x = blunder(rows[i], slots, posOf); if (!x || x.gain < 5) continue; const cost = i !== wi && x.gain > margin && margin > 0;
      out.push({ key: 'bench' + i, label: `${s.name}’s bench`, kind: 'solo', side: i, big: fmt(x.got), top: 'Left on the bench', ids: [x.bench, x.start], swap: x, cost, line: null }); }
    for (const i of [wi, 1 - wi]) { const s = star(rows[i]); if (s && s.points >= 20) out.push({ key: 'star' + i, label: `${g.sides[i].name}’s best`, kind: 'solo', side: i, big: fmt(s.points), top: g.state === 'live' ? 'So far' : 'Best starter', ids: [s.id], line: null }); }
    return out;
  }
  const words = (f, g, name) => f.line ?? (f.swap ? `${name(f.swap.bench)} sat. ${name(f.swap.start)} started and scored ${fmt(f.swap.had)}.${f.cost ? ` That swap wins the game.` : ''}` : `${name(f.ids[0])} for ${g.sides[f.side].name}`);
  const api = { facts, blunder, star, words, fmt };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  /* ---- drawing ---- */
  const W = 1080, H = 1350, INK = '#0b0d12', BONE = '#fbf4e2', ROYAL = '#173cac', LEAN = Math.tan(8 * Math.PI / 180), HEAD = (px, it = 'italic ') => `${it}800 ${px}px Barlow67, "Arial Narrow", Arial, sans-serif`, UI = (px, w = 650) => `${w} ${px}px Geist, -apple-system, "Segoe UI", Arial, sans-serif`;
  const seeded = seed => { let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const pics = new Map(), crest = id => { if (!pics.has(id)) pics.set(id, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(root.CTE_Crests.svg(id, { size: 900 })); })); return pics.get(id); };
  const fran = id => root.CTE_Teams.franchiseOf(id), tones = id => root.CTE_Crests.tones(fran(id));
  function slab(g, s, dim, path) { const [base, dark] = tones(s.id); g.save(); path(); g.clip(); g.fillStyle = dim ? '#171b23' : base; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = dim ? base : dark; g.globalAlpha = dim ? .09 : .2; const P = root.CTE_MatchupStage?.PATTERN || {}; g.save(); g.scale(1.6, 1.6); (P[fran(s.id)] || P.plain || (() => {}))(g, W / 1.6, H / 1.6, seeded(fran(s.id))); g.restore(); g.restore(); }
  function type(g, text, x, y, px, { max = 1e4, align = 'left', fill = BONE, edge = INK, ew = .16 } = {}) { g.font = HEAD(px); const w = g.measureText(text).width; if (w > max) { px = px * max / w; g.font = HEAD(px); } g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (edge) { g.strokeStyle = edge; g.lineWidth = px * ew; g.strokeText(text, x, y); } g.fillStyle = fill; g.fillText(text, x, y); return px; }
  function wrap(g, text, max) { const out = []; let cur = ''; for (const w of String(text).split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && g.measureText(t).width > max) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
  function chrome(g, label, line) {
    g.fillStyle = ROYAL; g.fillRect(0, 0, W, 104); g.save(); g.transform(1, 0, -LEAN, 1, 54, 22); g.fillStyle = '#fff'; g.fillRect(0, 0, 86, 60); g.restore(); g.font = HEAD(58); g.fillStyle = ROYAL; g.textAlign = 'center'; g.fillText('67', 90, 72);
    g.font = HEAD(42, ''); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('Channel 67 Sports', 156, 67); g.font = UI(27); g.textAlign = 'right'; g.fillText(label, W - 40, 62);
    g.font = HEAD(62, ''); let px = 62, rows = wrap(g, line, W - 96); while (rows.length > 2 && px > 38) { px -= 4; g.font = HEAD(px, ''); rows = wrap(g, line, W - 96); }
    rows = rows.slice(0, 3); const h = rows.length * px * 1.06 + 66; g.fillStyle = INK; g.fillRect(0, H - h, W, h); g.fillStyle = '#fff'; g.textAlign = 'left'; rows.forEach((r, i) => g.fillText(r, 48, H - h + 30 + px * (.84 + i * 1.06))); return h;
  }
  const label = g => `Week ${g.week}${g.label && g.label !== 'Regular season' ? ', ' + g.label.toLowerCase() : ''}`;
  async function drawGame(c, f, g, line) {
    const x = c.getContext('2d'), [A, B] = g.sides, fin = g.state === 'final', up = g.state === 'upcoming', loseA = fin && A.score < B.score, loseB = fin && B.score < A.score, top = 104, bot = H - 150, mid = top + (bot - top) * (up ? .5 : g.share ?? .5), d = W * LEAN / 2;
    slab(x, A, loseA, () => { x.beginPath(); x.moveTo(0, top); x.lineTo(W, top); x.lineTo(W, mid - d); x.lineTo(0, mid + d); x.closePath(); }); slab(x, B, loseB, () => { x.beginPath(); x.moveTo(0, mid + d); x.lineTo(W, mid - d); x.lineTo(W, H); x.lineTo(0, H); x.closePath(); });
    x.beginPath(); x.moveTo(-20, mid + d + 3); x.lineTo(W + 20, mid - d - 3); x.lineWidth = 20; x.strokeStyle = INK; x.stroke();
    const [ia, ib] = await Promise.all([crest(fran(A.id)), crest(fran(B.id))]), put = (im, cx, cy, s, dim) => { x.save(); if (dim) x.globalAlpha = .38; x.drawImage(im, cx - s / 2, cy - s / 2, s, s); x.restore(); };
    const ha = mid - top, hb = bot - mid, sa = Math.min(500, ha * .86), sb = Math.min(500, hb * .86); put(ia, W - sa * .5 + 6, top + ha * .43, sa, loseA); put(ib, sb * .5 - 6, mid + hb * .6, sb, loseB);
    const text = (s, h, y0, right, dim) => { const k = Math.min(1, h / 480), ex = right ? W - 48 : 48, al = right ? 'right' : 'left', big = up ? s.record : fmt(s.score), cy = y0; type(x, s.name.toUpperCase(), ex, cy, 150 * k, { max: 560, align: al, fill: dim ? tones(s.id)[0] : BONE }); type(x, big, ex, cy + 140 * k, 150 * k, { max: 560, align: al, fill: dim ? '#c9ced7' : INK, edge: dim ? INK : null }); x.font = UI(28 * Math.max(.86, k), 700); x.fillStyle = dim ? '#c9ced7' : INK; x.textAlign = al; x.fillText([up ? s.team : s.record, s.seed].filter(Boolean).join(', ').slice(0, 34), ex, cy + 190 * k); };
    text(A, ha, top + ha * .36, false, loseA); text(B, hb, mid + hb * .46, true, loseB);
    if (g.outlook && !fin) { const p = Math.round(g.outlook.pA * 100), y = mid; x.save(); x.translate(W / 2, y); x.rotate(-8 * Math.PI / 180); const t = `${p}%  WIN ODDS  ${100 - p}%`; x.font = HEAD(44); const w = x.measureText(t).width + 56; x.fillStyle = INK; x.fillRect(-w / 2, -36, w, 72); x.fillStyle = BONE; x.textAlign = 'center'; x.fillText(t, 0, 16); x.restore(); }
    chrome(x, label(g), line);
  }
  async function drawSolo(c, f, g, line) {
    const x = c.getContext('2d'), s = g.sides[f.side], dark = !!f.swap; slab(x, s, dark, () => { x.beginPath(); x.rect(0, 104, W, H - 104); }); const im = await crest(fran(s.id)); x.save(); if (dark) x.globalAlpha = .5; x.drawImage(im, W - 800, 130, 780, 780); x.restore();
    type(x, s.name.toUpperCase(), 48, 300, 190, { max: 760 }); x.save(); x.translate(48, 812); x.rotate(-8 * Math.PI / 180); x.font = HEAD(58); const t = f.top.toUpperCase(), w = x.measureText(t).width + 48; x.fillStyle = BONE; x.fillRect(-10, -58, w, 80); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(t, 14, 3); x.restore();
    type(x, f.big, 40, 1090, 330, { max: W - 90, ew: .11 }); chrome(x, label(g), line);
  }
  async function draw(f, g, name = id => id) { await Promise.all([document.fonts.load('italic 800 60px Barlow67'), document.fonts.load('800 60px Barlow67'), document.fonts.load('650 28px Geist').catch(() => {})]).catch(() => {}); const c = document.createElement('canvas'); c.width = W; c.height = H; await (f.kind === 'game' ? drawGame : drawSolo)(c, f, g, words(f, g, name) || label(g)); return c; }

  /* ---- the sheet ---- */
  const state = {}, copy = async (url, say) => { try { await navigator.clipboard.writeText(url); say('Link copied.'); } catch (_) { say(url); } };
  function mount(host, input) {
    Object.assign(state, input); if (!host || host.childElementCount) return;
    host.innerHTML = '<button type="button" class="rc-btn is-main">Make a picture</button><button type="button" class="rc-btn">Share link</button><span role="status" class="rc-say" style="align-self:center;margin:0"></span>';
    const [pic, link] = host.querySelectorAll('button'), say = t => { host.querySelector('.rc-say').textContent = t; };
    link.onclick = async () => { const title = document.title; try { if (navigator.share) { await navigator.share({ title, url: state.url }); return; } } catch (e) { if (e?.name === 'AbortError') return; } copy(state.url, say); };
    pic.onclick = () => open();
  }
  async function open() {
    let d = document.getElementById('rcSheet'); if (!d) { d = document.createElement('dialog'); d.id = 'rcSheet'; d.className = 'rc'; d.setAttribute('aria-labelledby', 'rcTitle'); document.body.append(d); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
    d.innerHTML = '<div class="rc-head"><h2 id="rcTitle">Pick your picture</h2><button type="button" aria-label="Close">×</button></div><div class="rc-pick" role="group" aria-label="Pictures"></div><img class="rc-img" alt=""><div class="rc-do"><button type="button" class="rc-btn is-main" disabled>Share</button><button type="button" class="rc-btn" data-save disabled>Save picture</button><button type="button" class="rc-btn" data-link>Copy link</button></div><p class="rc-say" role="status">Drawing it.</p>';
    const $ = s => d.querySelector(s), say = t => { $('.rc-do+.rc-say').textContent = t; }; $('.rc-head button').onclick = () => d.close(); d.showModal();
    let all = null; const { game: g, rows, slots } = state; if (g.state === 'final') try { all = await root.CTE_Sleeper.getNFLPlayers(); } catch (_) {}
    const list = facts(g, rows, slots, id => all?.[id]?.position), names = await state.names(list.flatMap(f => f.ids || [])), name = id => names[id] || (all?.[id] ? [all[id].first_name, all[id].last_name].join(' ') : 'A starter');
    let file = null, url = null, turn = 0;
    const show = async f => { const me = ++turn; for (const b of $('.rc-pick').children) b.setAttribute('aria-pressed', b.dataset.k === f.key); $('.rc-do .is-main').disabled = $('[data-save]').disabled = true; say('Drawing it.');
      try { const c = await draw(f, g, name), blob = await new Promise(r => c.toBlob(r, 'image/png')); if (me !== turn) return; file = new File([blob], `channel67-week${g.week}-${f.key}.png`, { type: 'image/png' }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); const im = $('.rc-img'); im.src = url; im.alt = `${label(g)}. ${g.sides.map(s => s.name + (s.score == null ? '' : ' ' + fmt(s.score))).join(', ')}. ${words(f, g, name) || ''}`; $('.rc-do .is-main').disabled = $('[data-save]').disabled = false; say(''); } catch (_) { say('The picture didn’t draw. Try another one.'); } };
    $('.rc-pick').innerHTML = list.map(f => `<button type="button" data-k="${f.key}">${f.label.replace(/[&<>]/g, '')}</button>`).join(''); if (list.length < 2) $('.rc-pick').hidden = true;
    $('.rc-pick').onclick = e => { const f = list.find(x => x.key === e.target.dataset.k); if (f) show(f); };
    const save = () => { const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); say('Saved. On iPhone you can also press and hold the picture.'); };
    $('.rc-do .is-main').onclick = async () => { try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e?.name === 'AbortError') return; } save(); };
    $('[data-save]').onclick = save; $('[data-link]').onclick = () => copy(state.url, say);
    d.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); url = null; }, { once: true });
    show(list[0]);
  }
  root.CTE_Receipts = { ...api, mount, open, draw };
})(typeof window === 'undefined' ? globalThis : window);
