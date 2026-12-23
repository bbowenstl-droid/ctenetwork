/* CTE Network — shared story helpers (Dec 2026).
 * Who a story is about, lead art built from owner avatars, bylines and relative dates.
 * Used by the homepage, newsroom and story pages. Pure presentation.
 */
(function (root) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const owners = () => (root.CTE_LEAGUE_DATA||root.window?.CTE_LEAGUE_DATA)?.owners || {};
  const active = id => owners()[id]?.status === 'active';
  const name = id => owners()[id]?.name || id;
  const Teams = () => root.CTE_Teams;
  const avatar = (id, size) => Teams() ? Teams().avatar(id, size ? { size } : {}) : '';
  const color = id => Teams() ? Teams().color(id) : '#e6b84a';
  const href = s => s.id === '2026-state-of-the-union' ? 'state-of-union.html' : 'article.html?id=' + encodeURIComponent(s.id);
  /* Older headlines were typed in capitals. Show them in title case, like every newer story. */
  const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with', 'vs']);
  const KEEP = new Set(['CTE', 'TNF', 'NFL', 'II', 'III', 'QB', 'RB', 'WR', 'TE']);
  function headlineCase(t) {
    const letters = t.replace(/[^A-Za-z]/g, '');
    if (letters.length < 6 || letters.replace(/[^A-Z]/g, '').length / letters.length < .7) return t;
    let first = true;
    return t.split(/(\s+)/).map(w => {
      if (/^\s*$/.test(w)) return w;
      const bare = w.replace(/[^A-Za-z]/g, ''), low = w.toLowerCase(), start = first;
      first = /[:.!?—]$/.test(w);
      if (KEEP.has(bare)) return w;
      if (!start && SMALL.has(bare.toLowerCase())) return low;
      return low.replace(/(^|[-–(“"'‘])([a-z])/g, (m, a, b) => a === "'" && !/^'/.test(low) ? m : a + b.toUpperCase());
    }).join('');
  }
  const clean = t => headlineCase(String(t || '').replace(/^ANITA ON THE SIDELINE:\s*/i, '').replace(/^CARL'S RECEIPTS:\s*/i, '').replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, ''));
  const sorted = () => [...(root.CTE_NEWS || [])].sort((a, b) => b.date.localeCompare(a.date));

  function when(d) {
    const day = new Date(d + 'T12:00:00'), now = new Date(); now.setHours(12, 0, 0, 0);
    const diff = Math.round((now - day) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff < 7) return diff + 'd ago';
    return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  /* Who a story is about comes from the story text itself — hand-entered featuredOwners
   * lists proved unreliable. A first name only counts when it is the owner, not an NFL
   * player: "Mike" counts, "Mike Evans" and "Jalen Carter" do not. */
  const STOP = new Set(['The', 'A', 'An', 'And', 'But', 'Or', 'So', 'If', 'When', 'Then', 'Now', 'Even', 'Only', 'Meanwhile', 'Yes', 'No', 'Week', 'Dad', 'Mom', 'Grandpa', 'Brother', 'Uncle', 'Son', 'CTE', 'Carl', 'Anita', 'Sorry', 'Congrats', 'Ask', 'Meet', 'Tell', 'Thanks', 'Somehow', 'Still', 'Also', 'While', 'After', 'Before', 'Until', 'Because', 'Sure', 'Look', 'Welcome', 'Poor', 'Hey', 'Oh', 'Well', 'Why', 'How', 'What', 'Who', 'Where', 'Not', 'For', 'With', 'Against', 'Versus', 'From', 'To', 'At', 'On', 'In', 'Of', 'By', 'As', 'That', 'This']);
  const plain = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
  const cache = new Map();
  function counts(text) {
    const out = {};
    for (const [id, o] of Object.entries(owners())) {
      if (!active(id) || !o.name) continue;
      const re = new RegExp('(?:([A-Z][a-zA-Z.\'’-]*)\\s+)?\\b' + o.name + '\\b(?![\\s\\u00a0]+[A-Z][a-z])', 'g');
      let n = 0, m;
      while ((m = re.exec(text))) { if (m[1] && !STOP.has(m[1]) && !/[.!?:]$/.test(m[1])) continue; n++; }
      if (n) out[id] = n;
    }
    return out;
  }
  /** Every active owner the story actually talks about, most central first. */
  function ownersIn(s) {
    if (cache.has(s.id)) return cache.get(s.id);
    // The news index carries the cast worked out from the full story, so lists never need the story itself.
    if (s.cast) { const c = { all: s.cast.all, headline: s.cast.lead, mentions: s.cast.n || {} }; cache.set(s.id, c); return c; }
    const head = [s.title, s.subtitle, s.excerpt].join(' ');
    const body = counts(plain(s.body)), top = counts(head.replace(/\b([A-Z]{2,})\b/g, w => w[0] + w.slice(1).toLowerCase()));
    const firstAt = id => { const i = head.toLowerCase().search(new RegExp('\\b' + name(id).toLowerCase() + '\\b')); return top[id] ? i : Infinity; };
    const ids = [...new Set([...Object.keys(top), ...Object.keys(body)])];
    const list = ids.sort((a, b) => firstAt(a) - firstAt(b) || (body[b] || 0) - (body[a] || 0));
    const out = { all: list, headline: list.filter(id => top[id]), mentions: body };
    cache.set(s.id, out);
    return out;
  }
  const castOf = s => ownersIn(s).all;
  /** Is the story about this owner: named in the headline/dek, or one of the three most-mentioned owners. */
  const isAbout = (s, id) => leadCast(s).includes(id) || castOf(s).slice().sort((a, b) => mentions(s, b) - mentions(s, a)).slice(0, 3).includes(id);
  /** How many times the story body names this owner. */
  const mentions = (s, id) => ownersIn(s).mentions[id] || 0;
  /** The 1–4 owners to picture for a story: those in the headline/dek, else the most-mentioned. */
  const leadCast = s => { const o = ownersIn(s); return (o.headline.length ? o.headline : o.all).slice(0, 4); };
  const talent = s => /anita|holly/i.test((s.author || '') + ' ' + s.title) ? 'anita' : /carl|scaries/i.test((s.author || '') + ' ' + s.title) ? 'carl' : null;
  const talentImg = { carl: 'concussion-carl.webp', anita: 'anita-headcheck.webp' };

  function leadArt(s) {
    const t = talent(s), cast = leadCast(s);
    if (t) return `<div class="fp-art fp-art--talent is-${t}"><img src="${talentImg[t]}" alt="" fetchpriority="high"></div>`;
    if (cast.length >= 2) {
      const pair = cast.length < 4 ? cast.slice(0, 2) : cast;
      return `<div class="fp-art fp-art--owners n-${pair.length}" style="--a:${color(pair[0])};--b:${color(pair[1])}">${pair.map(id => `<figure>${avatar(id, 'xl')}<figcaption>${esc(name(id))}</figcaption></figure>`).join(pair.length === 2 ? '<span class="fp-vs">vs</span>' : '')}</div>`;
    }
    if (cast.length === 1) return `<div class="fp-art fp-art--owners n-1" style="--a:${color(cast[0])};--b:#0c0e11"><figure>${avatar(cast[0], 'xl')}<figcaption>${esc(name(cast[0]))}</figcaption></figure></div>`;
    return '<div class="fp-art fp-art--crest"><img src="cte-league-logo.webp" alt="" fetchpriority="high"></div>';
  }
  function byline(s) {
    const t = talent(s);
    return `<span class="fp-byline"><span class="fp-byline-face"><img src="${t ? talentImg[t] : 'cte-mark.webp'}" alt=""></span><span><strong>${esc(s.author || 'CTE Network')}</strong><small>${esc(when(s.date))}</small></span></span>`;
  }
  /** Lead story card. level: 'h1' on the homepage, 'h2' elsewhere. */
  function lead(s, level = 'h2', headingId = '') {
    return `<a class="fp-lead-link" href="${href(s)}">${leadArt(s)}<div class="fp-lead-copy"><span class="fp-kicker">${esc(s.category)}</span><${level}${headingId ? ` id="${headingId}"` : ''}>${esc(clean(s.title))}</${level}><p>${esc(s.subtitle || s.excerpt)}</p>${byline(s)}</div></a>`;
  }
  const faces = (s, n = 4) => `<span class="sk-faces">${leadCast(s).slice(0, n).map(id => avatar(id, 'sm')).join('')}</span>`;

  root.CTE_StoryKit = { esc, href, clean, when, ownersIn: castOf, leadCast, mentions, isAbout, leadArt, byline, lead, faces, sorted, name, avatar, talent, talentImg };

})(window);
