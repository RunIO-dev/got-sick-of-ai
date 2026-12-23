(async function () {
  'use strict';

  const store = globalThis.SOAI.settings;
  const ext = store.ext;
  const $ = (id) => document.getElementById(id);

  const STRICTNESS_NOTES = {
    relaxed: 'Hides only posts that are clearly about AI. Fewest mistakes, lets more through.',
    balanced: 'One clear AI word ("ChatGPT", "LLM") or two weaker ones. Recommended.',
    strict: 'Any AI word, even a weak one. Catches the most, also some posts that are not about AI.',
  };

  let settings = await store.load();
  let tab = null;
  let status = null;

  async function currentTab() {
    const [t] = await ext.tabs.query({ active: true, currentWindow: true });
    return t || null;
  }

  async function askTab(message) {
    if (!tab || tab.id == null) return null;
    try {
      return await ext.tabs.sendMessage(tab.id, message);
    } catch (e) {
      return null; // not a supported site, or the page was open before the extension was installed
    }
  }

  function renderSettings() {
    store.applyUiTheme(settings);
    $('enabled').checked = settings.enabled;
    document.querySelectorAll('input[name="mode"]').forEach((r) => { r.checked = r.value === settings.mode; });
    document.querySelectorAll('input[name="strictness"]').forEach((r) => { r.checked = r.value === settings.strictness; });
    $('strictness-note').textContent = STRICTNESS_NOTES[settings.strictness];

    const paused = settings.pausedUntil > Date.now();
    $('paused').hidden = !paused || !settings.enabled;
    if (paused) $('paused').textContent = `Paused until ${new Date(settings.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    $('pause').textContent = paused ? 'Resume now' : 'Pause 1 hour';
  }

  function renderStatus() {
    if (!status) {
      $('site-name').textContent = 'This page';
      $('site-note').hidden = false;
      $('site-switch').hidden = true;
      $('page-row').hidden = true;
      $('recent').hidden = true;
      return;
    }
    $('site-name').textContent = status.siteName;
    $('site-note').hidden = true;
    $('site-switch').hidden = false;
    $('site-enabled').checked = settings.sites[status.site] !== false;
    $('page-row').hidden = false;
    $('page-count').textContent = String(status.hidden);
    $('reveal').textContent = status.revealAll ? 'Hide them again' : 'Show all here';

    const list = $('recent');
    list.replaceChildren(...status.recent.map((r) => {
      const li = document.createElement('li');
      li.textContent = `${r.kind}: ${r.why}`;
      return li;
    }));
    list.hidden = status.recent.length === 0;
  }

  async function renderStats() {
    const stats = await store.loadStats();
    $('today').textContent = String(stats.byDay[store.today()] || 0);
    $('total').textContent = String(stats.total);
  }

  async function refreshStatus() {
    status = await askTab({ type: 'soai:status' });
    renderStatus();
  }

  async function change(patch) {
    settings = await store.update(patch);
    renderSettings();
    setTimeout(refreshStatus, 400);
  }

  $('enabled').addEventListener('change', (e) => change({ enabled: e.target.checked, pausedUntil: 0 }));
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', () => change({ mode: r.value })));
  document.querySelectorAll('input[name="strictness"]').forEach((r) => r.addEventListener('change', () => change({ strictness: r.value })));
  $('site-enabled').addEventListener('change', (e) => {
    if (!status) return;
    change({ sites: { ...settings.sites, [status.site]: e.target.checked } });
  });
  $('pause').addEventListener('click', () => {
    const paused = settings.pausedUntil > Date.now();
    change({ pausedUntil: paused ? 0 : Date.now() + 60 * 60 * 1000, enabled: true });
  });
  $('reveal').addEventListener('click', async () => {
    if (!status) return;
    await askTab({ type: 'soai:revealAll', value: !status.revealAll });
    setTimeout(refreshStatus, 250);
  });
  $('options').addEventListener('click', () => {
    ext.runtime.openOptionsPage();
    window.close();
  });

  renderSettings();
  renderStats();
  tab = await currentTab();
  await refreshStatus();
  setInterval(() => { refreshStatus(); renderStats(); }, 2000);
})();
