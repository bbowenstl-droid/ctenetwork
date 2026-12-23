/* CTE Network — League Talk: comments and reactions (Dec 2026).
 *
 * Identity is the Sportsbook league code (js/sportsbook-cloud.js): a device that is
 * linked to an owner for the Sportsbook can comment and react as that owner, with no
 * new passwords. Database rules (database.rules.json, book/<season>/talk and /reacts)
 * only accept a message whose `owner` matches a linked device, and only let the author
 * or the commissioner (owner `brendan`) delete it.
 *
 * Data:
 *   book/<season>/talk/<thread>/<pushId> = { owner, text (1–400 chars), at: server time }
 *   book/<season>/reacts/<thread>/<owner> = 'fire' | 'laugh' | 'skull' | 'cap' | 'trash'
 * <thread> is an article id, 'lounge', or 'matchup-<season>-<week>-<owner>-<owner>' for a game.
 *
 * If the database refuses reads (rules not deployed yet) or is unreachable, every
 * Talk section on the page stays hidden — nothing broken is ever shown.
 */
(function (root) {
  'use strict';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  const REACTS = [['fire', '🔥', 'Fire'], ['laugh', '😂', 'Funny'], ['skull', '💀', 'Dead'], ['cap', '🧢', 'Cap'], ['trash', '🗑️', 'Trash']];
  const MAX = 400;
  const THREAD_RE = /^[a-z0-9-]{1,80}$/;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LD = () => root.CTE_LEAGUE_DATA;
  const season = () => (root.CTE_SPORTSBOOK && root.CTE_SPORTSBOOK.season) || LD()?.league?.currentSeason || new Date().getFullYear();
  const ownerName = id => LD()?.owners?.[id]?.name || id;
  const activeOwners = () => Object.entries(LD()?.owners || {}).filter(([, o]) => o.status === 'active').map(([id, o]) => [id, o.name]).sort((a, b) => a[1].localeCompare(b[1]));
  const avatar = id => root.CTE_Teams ? root.CTE_Teams.avatar(id, { size: 'sm' }) : '<span class="tk-initial" aria-hidden="true">' + esc(ownerName(id).slice(0, 1)) + '</span>';
  const linked = () => root.CTE_BookCloud ? root.CTE_BookCloud.linkedOwner(season()) : null;

  function ago(ms) {
    const s = Math.max(0, (Date.now() - Number(ms || 0)) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    if (s < 604800) return Math.floor(s / 86400) + 'd';
    return new Date(Number(ms)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  /* ---------- Database ----------
   * Backend interface (tests inject window.CTE_TALK_BACKEND):
   *   watch(path, onValue, onError) -> unsubscribe, get(path), push(path, value), set(path, value), remove(path), now()
   * push() values use { at: backend.now() } for a server timestamp. */
  let bePromise = null;
  function firebaseBackend() {
    const cfg = root.CTE_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || !cfg.databaseURL) return Promise.reject(new Error('not configured'));
    return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]).then(async ([appMod, authMod, m]) => {
      // Same default app as the Sportsbook, so the same anonymous device id (and its link) is used.
      const app = appMod.getApps().find(a => a.name === '[DEFAULT]') || appMod.initializeApp(cfg);
      const auth = authMod.getAuth(app);
      if (!auth.currentUser) await authMod.signInAnonymously(auth);
      const d = m.getDatabase(app), r = p => m.ref(d, p);
      return {
        watch: (p, cb, err) => m.onValue(r(p), snap => cb(snap.val()), err),
        get: async p => (await m.get(r(p))).val(),
        push: (p, v) => m.push(r(p), v),
        set: (p, v) => m.set(r(p), v),
        remove: p => m.remove(r(p)),
        now: () => m.serverTimestamp()
      };
    });
  }
  function db() {
    if (!bePromise) {
      bePromise = root.CTE_TALK_BACKEND ? Promise.resolve(root.CTE_TALK_BACKEND) : firebaseBackend();
      bePromise.catch(() => { bePromise = null; });
    }
    return bePromise;
  }
  const path = (kind, thread, rest) => `book/${season()}/${kind}/${thread}${rest ? '/' + rest : ''}`;

  const Talk = {
    REACTS, MAX, THREAD_RE, ago,
    validThread: t => THREAD_RE.test(String(t || '')),
    /** Live messages for a thread, oldest first. Returns an unsubscribe function. */
    async watch(thread, onData, onError) {
      const b = await db();
      return b.watch(path('talk', thread), v => onData(Object.entries(v || {}).map(([key, x]) => ({ key, ...x })).filter(x => x && x.owner && x.text).sort((a, c) => (a.at || 0) - (c.at || 0))), onError);
    },
    async watchReacts(thread, onData, onError) { const b = await db(); return b.watch(path('reacts', thread), v => onData(v || {}), onError); },
    async post(thread, owner, text) {
      const t = String(text || '').trim().slice(0, MAX);
      if (!t) throw new Error('Write something first.');
      const b = await db();
      await b.push(path('talk', thread), { owner, text: t, at: b.now() });
    },
    async remove(thread, key) { const b = await db(); await b.remove(path('talk', thread, key)); },
    async react(thread, owner, value) { const b = await db(); await b.set(path('reacts', thread, owner), value || null); },
    /** Newest messages across every thread (for the homepage). */
    async recent(limit = 6) {
      const b = await db();
      const all = (await b.get(`book/${season()}/talk`)) || {};
      const out = [];
      for (const [thread, msgs] of Object.entries(all)) for (const [key, x] of Object.entries(msgs || {})) if (x && x.owner && x.text) out.push({ thread, key, ...x });
      return out.sort((a, c) => (c.at || 0) - (a.at || 0)).slice(0, limit);
    }
  };

  /* ---------- UI ---------- */
  function linkForm(onLinked) {
    const wrap = document.createElement('form');
    wrap.className = 'tk-link';
    wrap.innerHTML = '<p><strong>Join the conversation.</strong> Pick your name and enter your league code (the same one as the Sportsbook). You only do this once on this phone.</p>' +
      '<div class="tk-link-row"><label class="tk-sr" for="tkOwner">Owner</label><select id="tkOwner" required><option value="">Who are you?</option>' +
      activeOwners().map(([id, n]) => '<option value="' + esc(id) + '">' + esc(n) + '</option>').join('') + '</select>' +
      '<label class="tk-sr" for="tkCode">League code</label><input id="tkCode" autocomplete="off" autocapitalize="characters" placeholder="Code, e.g. ABC-123" maxlength="9" required>' +
      '<button type="submit">Join</button></div><p class="tk-note" role="status"></p>';
    wrap.onsubmit = async e => {
      e.preventDefault();
      const note = wrap.querySelector('.tk-note'), owner = wrap.querySelector('#tkOwner').value, code = wrap.querySelector('#tkCode').value;
      if (!owner || !code) return;
      if (!root.CTE_BookCloud) { note.textContent = 'Linking is unavailable right now.'; return; }
      note.textContent = 'Checking…';
      try {
        const ok = await root.CTE_BookCloud.link(season(), owner, code);
        if (!ok) { note.textContent = 'That code doesn’t match. Ask the commissioner for yours.'; return; }
        onLinked(owner);
      } catch (_) { note.textContent = 'Couldn’t reach the league database. Try again.'; }
    };
    return wrap;
  }

  /** Comments + reactions for one thread. Hidden until the database answers. */
  function mount(host, opts) {
    const thread = opts.thread;
    if (!host || !Talk.validThread(thread)) return;
    host.hidden = true;
    host.classList.add('tk');
    const board = opts.layout === 'board';
    if (board) host.classList.add('tk--board');
    const head = '<div class="tk-head"><h2>' + esc(opts.title || 'Comments') + ' <span class="tk-count"></span></h2>' + (opts.sub ? '<p>' + esc(opts.sub) + '</p>' : '') + '</div>';
    // Board (League Lounge): post box first, newest posts first, no page-level reactions.
    host.innerHTML = board ? head + '<div class="tk-compose"></div><ol class="tk-list"></ol><div class="tk-reacts" hidden></div>'
      : head + '<div class="tk-reacts" role="group" aria-label="Reactions"></div><ol class="tk-list"></ol><div class="tk-compose"></div>';
    const list = host.querySelector('.tk-list'), count = host.querySelector('.tk-count'), reactsEl = host.querySelector('.tk-reacts'), compose = host.querySelector('.tk-compose');
    let me = linked(), msgs = [], reacts = {};

    function drawReacts() {
      if (board) return;
      const tally = {}; for (const v of Object.values(reacts)) tally[v] = (tally[v] || 0) + 1;
      reactsEl.innerHTML = REACTS.map(([k, e, label]) => '<button type="button" data-react="' + k + '" aria-pressed="' + (me && reacts[me] === k) + '" aria-label="' + label + ' (' + (tally[k] || 0) + ')"' + (me ? '' : ' disabled') + '><span aria-hidden="true">' + e + '</span><b>' + (tally[k] || '') + '</b></button>').join('') +
        (me ? '' : '<span class="tk-react-hint">Link your team to react</span>');
    }
    function drawList() {
      count.textContent = msgs.length ? String(msgs.length) : '';
      list.innerHTML = msgs.length ? (board ? [...msgs].reverse() : msgs).map(x => '<li class="tk-msg">' + avatar(x.owner) + '<div><p class="tk-meta"><strong>' + esc(ownerName(x.owner)) + '</strong><span>' + esc(ago(x.at)) + '</span>' +
        (me && (me === x.owner || me === 'brendan') ? '<button type="button" class="tk-del" data-del="' + esc(x.key) + '">Delete</button>' : '') + '</p><p class="tk-text">' + esc(x.text) + '</p></div></li>').join('')
        : '<li class="tk-empty">' + esc(opts.empty || 'No comments yet. Get the first word in.') + '</li>';
    }
    function drawCompose() {
      compose.replaceChildren();
      if (!me) { compose.append(linkForm(id => { me = id; drawCompose(); drawReacts(); drawList(); })); return; }
      const f = document.createElement('form');
      f.className = 'tk-form';
      f.innerHTML = '<label class="tk-sr" for="tkText-' + esc(thread) + '">Your comment</label><textarea id="tkText-' + esc(thread) + '" rows="2" maxlength="' + MAX + '" placeholder="' + (board ? 'Talk your talk, ' : 'Say it with your chest, ') + esc(ownerName(me)) + '…"></textarea>' +
        '<div class="tk-form-row"><span class="tk-as">Posting as ' + esc(ownerName(me)) + ' · <button type="button" class="tk-unlink">Not you?</button></span><span class="tk-left"></span><button type="submit">Post</button></div><p class="tk-note" role="status"></p>';
      const ta = f.querySelector('textarea'), left = f.querySelector('.tk-left'), note = f.querySelector('.tk-note');
      ta.oninput = () => { left.textContent = ta.value.length > MAX - 60 ? (MAX - ta.value.length) + ' left' : ''; };
      f.querySelector('.tk-unlink').onclick = () => { root.CTE_BookCloud?.unlink(); me = null; drawCompose(); drawReacts(); drawList(); };
      f.onsubmit = async e => {
        e.preventDefault();
        const btn = f.querySelector('button[type=submit]'); btn.disabled = true; note.textContent = '';
        try { await Talk.post(thread, me, ta.value); ta.value = ''; left.textContent = ''; }
        catch (err) { note.textContent = /permission/i.test(String(err && (err.code || err.message))) ? 'Your team link has expired. Tap “Not you?” and enter your code again.' : (err.message || 'Couldn’t post. Try again.'); }
        finally { btn.disabled = false; }
      };
      compose.append(f);
    }
    host.addEventListener('click', async e => {
      const r = e.target.closest('[data-react]'), del = e.target.closest('[data-del]');
      if (r && me) { const v = r.dataset.react; try { await Talk.react(thread, me, reacts[me] === v ? null : v); } catch (_) {} }
      if (del && me) { try { await Talk.remove(thread, del.dataset.del); } catch (_) {} }
    });

    Talk.watch(thread, data => { msgs = data; drawList(); host.hidden = false; }, () => { host.hidden = true; }).catch(() => { host.hidden = true; });
    if (!board) Talk.watchReacts(thread, data => { reacts = data; drawReacts(); }, () => {}).catch(() => {});
    drawReacts(); drawCompose();
    setInterval(drawList, 60000); // keep "5m ago" fresh
  }

  /** Homepage: newest comments across the site. Hidden when unavailable. */
  async function mountFeed(host, opts = {}) {
    if (!host) return;
    const section = host.closest('section') || host;
    section.hidden = true;
    try {
      const items = await Talk.recent(opts.limit || 5);
      const stories = root.CTE_NEWS || [];
      const game = t => /^matchup-(\d{4})-(\d{1,2})-([a-z]+)-([a-z]+)$/.exec(t);
      const titleOf = t => game(t) ? ownerName(game(t)[3]) + ' vs. ' + ownerName(game(t)[4]) : t === 'lounge' ? 'League Lounge' : (stories.find(s => s.id === t)?.title || 'a story');
      const hrefOf = t => game(t) ? 'matchup.html?season=' + game(t)[1] + '&week=' + game(t)[2] + '&owners=' + game(t)[3] + '-' + game(t)[4] + '#moTalk' : t === 'lounge' ? 'league-lounge.html#talk' : 'article.html?id=' + encodeURIComponent(t) + '#talk';
      host.innerHTML = items.length ? items.map(x => '<li><a href="' + hrefOf(x.thread) + '">' + avatar(x.owner) + '<span><span class="tk-feed-meta"><strong>' + esc(ownerName(x.owner)) + '</strong> on ' + esc(titleOf(x.thread)) + ' · ' + esc(ago(x.at)) + '</span><span class="tk-feed-text">' + esc(x.text) + '</span></span></a></li>').join('')
        : '<li class="tk-empty"><a href="league-lounge.html#talk">Nobody’s talking yet. Start something in the League Lounge.</a></li>';
      section.hidden = false;
    } catch (_) { section.hidden = true; }
  }

  root.CTE_Talk = Object.assign(Talk, { mount, mountFeed });

  // Auto-mount: any element with data-talk-thread (or the article page's #talk).
  function auto() {
    for (const el of document.querySelectorAll('[data-talk-thread]')) mount(el, { thread: el.dataset.talkThread, title: el.dataset.talkTitle, sub: el.dataset.talkSub, empty: el.dataset.talkEmpty, layout: el.dataset.talkLayout });
    const art = document.getElementById('talk');
    if (art && !art.dataset.talkThread) {
      const id = new URLSearchParams(location.search).get('id');
      if (id && Talk.validThread(id)) mount(art, { thread: id, title: 'Comments' });
    }
    const feed = document.getElementById('talkFeed'); if (feed) mountFeed(feed);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
