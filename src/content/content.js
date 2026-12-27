/*
 * Runs on the supported sites. Finds posts, asks the classifier, hides them.
 * Loaded after terms.js, classifier.js, settings.js and sites.js (see manifest).
 */
(function () {
  'use strict';

  const S = globalThis.SOAI;
  if (!S || S.contentLoaded) return;
  S.contentLoaded = true;

  const store = S.settings;
  const ext = store.ext;
  const site = S.siteFor(location.hostname);
  if (!site || !ext) return;

  const BAR_CLASS = 'soai-bar';
  /** @type {WeakMap<Element, {len: number, gen: number, key: string, hidden: boolean, revealedKey: string|null, counted: boolean, bar: Element|null, extras: Element[], result: any}>} */
  const state = new WeakMap();
  const hiddenTargets = new Set();
  const recent = [];

  let settings = store.sanitize(null);
  let classifier = null;
  let active = false;
  let gen = 0;
  let revealAll = false;
  let pendingStats = 0;
  let statsTimer = 0;
  let scanTimer = 0;
  let pauseTimer = 0;

  function siteEnabled() {
    return active && settings.sites[site.id] !== false;
  }

  const postText = S.postText;

  /** Everything but digits and spaces: stays the same when a like count or "3m ago" changes. */
  function stableKey(text) {
    return text.replace(/[\d\s.,:·]+/g, '').slice(0, 400);
  }

  function reasonText(result) {
    if (result.reason === 'blocked') return `your word "${result.matches[0].label}"`;
    return result.matches.slice(0, 3).map((m) => m.label).join(', ');
  }

  /** "rgb(1, 2, 3)" or "rgba(1, 2, 3, 0.5)" → [r, g, b, a], anything else → null */
  function parseColor(value) {
    const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(value || '');
    if (!m) return null;
    let a = m[4] === undefined ? 1 : parseFloat(m[4]);
    if (m[4] && m[4].endsWith('%')) a /= 100;
    return [Number(m[1]), Number(m[2]), Number(m[3]), a];
  }

  /**
   * Is the page dark behind this element? The first ancestor with a solid
   * background decides; the site's own theme matters, not the system's.
   * @returns {'dark'|'light'}
   */
  function backgroundTheme(el) {
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null) {
      const c = parseColor(getComputedStyle(cur).backgroundColor);
      if (c && c[3] >= 0.5) {
        const luminance = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
        return luminance < 0.5 ? 'dark' : 'light';
      }
    }
    const scheme = getComputedStyle(document.documentElement).colorScheme || '';
    if (/dark/.test(scheme) && !/light/.test(scheme)) return 'dark';
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function themeFor(target) {
    if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
    return backgroundTheme(target.parentElement || target);
  }

  /** The site switched between dark and light: recolor every bar. */
  function recolorBars() {
    for (const t of hiddenTargets) {
      const st = state.get(t);
      if (st && st.bar) st.bar.setAttribute('data-soai-theme', themeFor(t));
    }
  }

  function makeBar(target, item, result) {
    const tag = item.barTag || 'div';
    const bar = document.createElement(tag);
    bar.className = BAR_CLASS;
    if (tag === 'td') bar.colSpan = 99;
    bar.setAttribute('data-soai-mode', settings.mode);
    bar.setAttribute('data-soai-theme', themeFor(target));

    const label = document.createElement('span');
    label.className = 'soai-label';
    const what = item.kind === 'comment' ? 'comment' : 'post';
    label.textContent = settings.mode === 'highlight'
      ? `Would hide this ${what} about AI`
      : `Hidden: ${what} about AI`;
    bar.append(label);

    if (settings.showReason) {
      const why = document.createElement('span');
      why.className = 'soai-why';
      why.textContent = `(${reasonText(result)})`;
      why.title = `Score ${result.score} of ${result.threshold} needed. Matched: ${result.matches.map((m) => `${m.label} ×${m.count}`).join(', ')}`;
      bar.append(why);
    }

    if (settings.mode !== 'highlight') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'soai-show';
      btn.textContent = 'Show';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const st = state.get(target);
        if (st) st.revealedKey = st.key;
        unhide(target);
      }, true);
      bar.append(btn);
    }

    // Clicks on the bar must not open the post underneath.
    bar.addEventListener('click', (ev) => ev.stopPropagation());
    return bar;
  }

  function placeBar(target, item, bar) {
    if ((item.placement || 'inner') === 'sibling') target.before(bar);
    else target.prepend(bar);
  }

  function hide(target, item, el, st, result) {
    const mode = settings.mode;
    const place = item.placement || 'inner';
    target.setAttribute('data-soai', mode);
    target.setAttribute('data-soai-place', place);

    st.extras = item.extra ? item.extra(el) : [];
    for (const x of st.extras) {
      x.setAttribute('data-soai', mode);
      x.setAttribute('data-soai-place', 'extra');
    }

    if (st.bar) st.bar.remove();
    st.bar = null;
    if (mode !== 'hide') {
      st.bar = makeBar(target, item, result);
      placeBar(target, item, st.bar);
    }

    st.blurred = [];
    if (mode === 'blur' && place === 'inner') {
      refreshBlur(target, st);
      // The site's CSS can turn a wrapper into display: contents after this (Facebook loads
      // its CSS late), so look again a little later.
      for (const ms of [500, 2000, 5000]) setTimeout(() => { if (st.hidden) refreshBlur(target, st); }, ms);
    }

    st.hidden = true;
    hiddenTargets.add(target);
    if (mode !== 'highlight' && !st.counted) {
      st.counted = true;
      pendingStats++;
      scheduleStats();
      recent.unshift({ kind: item.kind, why: reasonText(result), at: Date.now() });
      recent.length = Math.min(recent.length, 20);
    }
  }

  // A filter on a display: contents element draws nothing (LinkedIn wraps whole posts in them),
  // so blur the children of such wrappers instead.
  function markBlur(target) {
    const marked = [];
    const walk = (parent) => {
      for (const child of parent.children) {
        if (child.classList.contains(BAR_CLASS)) continue;
        if (getComputedStyle(child).display === 'contents') walk(child);
        else if (parent !== target) {
          child.setAttribute('data-soai-blur', '');
          marked.push(child);
        }
      }
    };
    walk(target);
    return marked;
  }

  function refreshBlur(target, st) {
    if (settings.mode !== 'blur') return;
    for (const x of st.blurred) x.removeAttribute('data-soai-blur');
    st.blurred = markBlur(target);
  }

  function unhide(target) {
    const st = state.get(target);
    target.removeAttribute('data-soai');
    target.removeAttribute('data-soai-place');
    if (st) {
      for (const x of st.blurred || []) x.removeAttribute('data-soai-blur');
      st.blurred = [];
      for (const x of st.extras) {
        x.removeAttribute('data-soai');
        x.removeAttribute('data-soai-place');
      }
      st.extras = [];
      if (st.bar) st.bar.remove();
      st.bar = null;
      st.hidden = false;
    }
    hiddenTargets.delete(target);
  }

  function process(item, el, seen) {
    if (el.closest(`.${BAR_CLASS}`)) return;
    const target = item.target ? item.target(el) : el;
    if (!target || !target.isConnected) return;
    // Two selectors can lead to one post (YouTube): the first one in the page wins.
    if (seen.has(target)) return;
    seen.add(target);
    const source = item.text ? el : ((item.placement === 'sibling') ? target : el);

    let st = state.get(target);
    const text = item.text ? item.text(el) : postText(source);
    const len = text.length;
    if (st && st.len === len && st.gen === gen) {
      // Same content: only repair a bar the site's own code threw away.
      if (st.hidden && st.bar && !st.bar.isConnected) placeBar(target, item, st.bar);
      if (st.hidden && (item.placement || 'inner') === 'inner') refreshBlur(target, st);
      return;
    }
    if (!st) {
      st = { len, gen, key: '', hidden: false, revealedKey: null, counted: false, bar: null, extras: [], result: null };
      state.set(target, st);
    }

    st.len = len;
    st.gen = gen;
    st.key = stableKey(text);
    const result = classifier.classify(text);
    st.result = result;

    const revealed = revealAll || (st.revealedKey !== null && st.revealedKey === st.key);
    if (result.hide && !revealed) hide(target, item, el, st, result);
    else if (st.hidden) unhide(target);
  }

  function scan() {
    scanTimer = 0;
    if (!contextAlive()) return;
    for (const t of hiddenTargets) if (!t.isConnected) hiddenTargets.delete(t);
    if (!siteEnabled() || !classifier) return;
    const seen = new Set();
    for (const item of site.items) {
      if (item.kind === 'comment' && !settings.comments) continue;
      for (const el of document.querySelectorAll(item.sel)) {
        try {
          process(item, el, seen);
        } catch (e) {
          // One odd post must not stop the rest of the page.
        }
      }
    }
  }

  /** After the extension is updated or removed, this old copy must stop. */
  function contextAlive() {
    try {
      if (ext.runtime && ext.runtime.id) return true;
    } catch (e) { /* context gone */ }
    observer.disconnect();
    themeObserver.disconnect();
    return false;
  }

  function scheduleScan(delay = 200) {
    if (scanTimer) return;
    scanTimer = setTimeout(scan, delay);
  }

  function unhideAll() {
    for (const t of [...hiddenTargets]) unhide(t);
  }

  function scheduleStats() {
    if (statsTimer) return;
    statsTimer = setTimeout(async () => {
      statsTimer = 0;
      const n = pendingStats;
      pendingStats = 0;
      try {
        await store.addStats(site.id, n);
      } catch (e) {
        pendingStats += n;
      }
    }, 3000);
  }

  function applySettings(next) {
    settings = next;
    active = store.isActive(settings);
    classifier = S.createClassifier(settings);
    gen++;
    clearTimeout(pauseTimer);
    if (settings.enabled && settings.pausedUntil > Date.now()) {
      pauseTimer = setTimeout(() => applySettings(settings), Math.min(settings.pausedUntil - Date.now() + 50, 2 ** 31 - 1));
    }
    // A new mode or new words: start again from a clean page.
    unhideAll();
    if (siteEnabled()) scheduleScan(0);
  }

  let recolorTimer = 0;
  function scheduleRecolor() {
    clearTimeout(recolorTimer);
    // after the site's own CSS transition
    recolorTimer = setTimeout(recolorBars, 300);
  }
  const themeObserver = new MutationObserver(scheduleRecolor);

  const observer = new MutationObserver((mutations) => {
    if (!siteEnabled()) return;
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && !n.classList.contains(BAR_CLASS)) {
          scheduleScan();
          return;
        }
        if (n.nodeType === 3) {
          scheduleScan();
          return;
        }
      }
    }
  });

  ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;
    if (msg.type === 'soai:status') {
      let hidden = 0;
      for (const t of hiddenTargets) if (t.isConnected && t.getAttribute('data-soai') !== 'highlight') hidden++;
      sendResponse({ site: site.id, siteName: site.name, active: siteEnabled(), hidden, revealAll, recent: recent.slice(0, 10) });
    } else if (msg.type === 'soai:revealAll') {
      revealAll = !!msg.value;
      gen++;
      if (revealAll) unhideAll();
      scheduleScan(0);
      sendResponse({ ok: true });
    }
    return false;
  });

  ext.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) applySettings(store.sanitize(changes.settings.newValue));
  });

  store.load().then((loaded) => {
    applySettings(loaded);
    // childList only: like counts and "3m ago" change text in place and do not matter
    observer.observe(document.documentElement, { childList: true, subtree: true });
    // Sites switch dark mode with a class or style on <html> or <body>.
    const themeWatch = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'dark', 'theme'] };
    themeObserver.observe(document.documentElement, themeWatch);
    if (document.body) themeObserver.observe(document.body, themeWatch);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', scheduleRecolor);
  }).catch(() => { /* no storage: leave the page as it is */ });
})();
