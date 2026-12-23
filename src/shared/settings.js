/*
 * Settings and statistics, kept in storage.local of the browser.
 * Nothing leaves the device.
 */
(function (root) {
  'use strict';

  const ext = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);

  const DEFAULTS = Object.freeze({
    enabled: true,
    // hide: gone completely | collapse: a thin bar with a "Show" button
    // blur: blurred with a bar on top | highlight: only outlined, to check the filter
    mode: 'collapse',
    strictness: 'balanced',
    categories: { products: true, models: true, general: true, hype: true, art: true },
    sites: {
      x: true, linkedin: true, reddit: true, facebook: true, youtube: true,
      instagram: true, threads: true, bluesky: true, hackernews: true,
    },
    comments: true,
    showReason: true,
    // auto: the bar follows the colors of the site, the popup follows the browser
    theme: 'auto',
    blockTerms: [],
    allowTerms: [],
    pausedUntil: 0,
  });

  const MODES = ['hide', 'collapse', 'blur', 'highlight'];
  const STRICTNESS = ['strict', 'balanced', 'relaxed'];
  const THEMES = ['auto', 'light', 'dark'];

  /** Fills missing keys with defaults and drops values of the wrong type. */
  function sanitize(input) {
    const s = input && typeof input === 'object' ? input : {};
    const out = structuredClone(DEFAULTS);
    if (typeof s.enabled === 'boolean') out.enabled = s.enabled;
    if (MODES.includes(s.mode)) out.mode = s.mode;
    if (STRICTNESS.includes(s.strictness)) out.strictness = s.strictness;
    for (const group of ['categories', 'sites']) {
      if (s[group] && typeof s[group] === 'object') {
        for (const key of Object.keys(out[group])) {
          if (typeof s[group][key] === 'boolean') out[group][key] = s[group][key];
        }
      }
    }
    if (typeof s.comments === 'boolean') out.comments = s.comments;
    if (typeof s.showReason === 'boolean') out.showReason = s.showReason;
    if (THEMES.includes(s.theme)) out.theme = s.theme;
    for (const key of ['blockTerms', 'allowTerms']) {
      if (Array.isArray(s[key])) {
        out[key] = s[key].filter((v) => typeof v === 'string').map((v) => v.slice(0, 300)).slice(0, 1000);
      }
    }
    if (Number.isFinite(s.pausedUntil)) out.pausedUntil = s.pausedUntil;
    return out;
  }

  async function load() {
    const data = await ext.storage.local.get('settings');
    return sanitize(data.settings);
  }

  async function save(settings) {
    const clean = sanitize(settings);
    await ext.storage.local.set({ settings: clean });
    return clean;
  }

  async function update(patch) {
    const current = await load();
    return save({ ...current, ...patch });
  }

  /** Popup and settings page: "auto" follows the browser, light/dark force it. */
  function applyUiTheme(settings) {
    if (typeof document === 'undefined') return;
    if (settings.theme === 'light' || settings.theme === 'dark') document.documentElement.dataset.theme = settings.theme;
    else delete document.documentElement.dataset.theme;
  }

  function isActive(settings, now = Date.now()) {
    return settings.enabled && !(settings.pausedUntil > now);
  }

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function loadStats() {
    const data = await ext.storage.local.get('stats');
    const s = data.stats && typeof data.stats === 'object' ? data.stats : {};
    return {
      total: Number(s.total) || 0,
      bySite: s.bySite && typeof s.bySite === 'object' ? s.bySite : {},
      byDay: s.byDay && typeof s.byDay === 'object' ? s.byDay : {},
    };
  }

  async function addStats(site, count) {
    if (!count) return;
    const stats = await loadStats();
    const day = today();
    stats.total += count;
    stats.bySite[site] = (stats.bySite[site] || 0) + count;
    stats.byDay[day] = (stats.byDay[day] || 0) + count;
    // keep 60 days
    const days = Object.keys(stats.byDay).sort();
    for (const d of days.slice(0, Math.max(0, days.length - 60))) delete stats.byDay[d];
    await ext.storage.local.set({ stats });
  }

  async function resetStats() {
    await ext.storage.local.set({ stats: { total: 0, bySite: {}, byDay: {} } });
  }

  const api = { ext, DEFAULTS, MODES, STRICTNESS, THEMES, sanitize, load, save, update, applyUiTheme, isActive, today, loadStats, addStats, resetStats };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SOAI = Object.assign(root.SOAI || {}, { settings: api });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
