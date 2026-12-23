(async function () {
  'use strict';

  const S = globalThis.SOAI;
  const store = S.settings;
  const $ = (id) => document.getElementById(id);

  const STRICTNESS_NOTES = {
    relaxed: 'Hides only posts that are clearly about AI (score 3). Fewest mistakes, lets more through.',
    balanced: 'One clear AI word such as "ChatGPT" or "LLM", or two weaker ones (score 2). Recommended.',
    strict: 'Any AI word, even a weaker one such as "Claude" or "Gemini" (score 1). Catches the most, also some posts that are not about AI.',
  };

  let settings = await store.load();
  let savedTimer = 0;

  function flashSaved() {
    $('saved').textContent = 'Saved';
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { $('saved').textContent = ''; }, 1500);
  }

  async function change(patch) {
    settings = await store.update(patch);
    render();
    flashSaved();
  }

  function switchRow(labelText, description, checked, onChange) {
    const label = document.createElement('label');
    label.className = 'row cat';
    const text = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = labelText;
    text.append(strong);
    if (description) {
      const p = document.createElement('p');
      p.className = 'small muted';
      p.textContent = description;
      text.append(p);
    }
    const sw = document.createElement('span');
    sw.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    sw.append(input, document.createElement('span'));
    label.append(text, sw);
    return label;
  }

  function render() {
    $('enabled').checked = settings.enabled;
    $('comments').checked = settings.comments;
    $('showReason').checked = settings.showReason;
    document.querySelectorAll('input[name="mode"]').forEach((r) => { r.checked = r.value === settings.mode; });
    document.querySelectorAll('input[name="strictness"]').forEach((r) => { r.checked = r.value === settings.strictness; });
    document.querySelectorAll('input[name="theme"]').forEach((r) => { r.checked = r.value === settings.theme; });
    store.applyUiTheme(settings);
    $('strictness-note').textContent = STRICTNESS_NOTES[settings.strictness];

    $('categories').replaceChildren(...Object.entries(S.CATEGORIES).map(([id, c]) => {
      const count = S.TERMS.filter((t) => t.cat === id).length;
      return switchRow(`${c.label} (${count})`, c.description, settings.categories[id] !== false,
        (on) => change({ categories: { ...settings.categories, [id]: on } }));
    }));

    $('sites').replaceChildren(...S.SITES.map((s) => switchRow(s.name, '', settings.sites[s.id] !== false,
      (on) => change({ sites: { ...settings.sites, [s.id]: on } }))));

    for (const key of ['blockTerms', 'allowTerms']) {
      if (document.activeElement !== $(key)) $(key).value = settings[key].join('\n');
      const { errors } = S.parseUserTerms(settings[key]);
      $(`${key}-errors`).textContent = errors.map((e) => `Ignored "${e.line}": ${e.message}`).join(' · ');
    }
    runTry();
  }

  function chip(text, cls) {
    const c = document.createElement('span');
    c.className = `chip ${cls || ''}`;
    c.textContent = text;
    return c;
  }

  function runTry() {
    const out = $('try-result');
    const text = $('try').value;
    if (!text.trim()) { out.replaceChildren(); return; }
    const r = S.createClassifier(settings).classify(text);
    const verdict = document.createElement('p');
    verdict.style.margin = '6px 0';
    if (r.reason === 'allowed') verdict.append(chip('Not hidden', 'ok'), ` because of your "never hide" line "${r.matches[0].label}".`);
    else if (r.reason === 'blocked') verdict.append(chip('Hidden', 'hit'), ` because of your "always hide" line "${r.matches[0].label}".`);
    else verdict.append(chip(r.hide ? 'Hidden' : 'Not hidden', r.hide ? 'hit' : 'ok'), ` score ${r.score}, ${r.threshold} needed (${settings.strictness}).`);
    const list = document.createElement('p');
    if (r.reason === 'score' || r.reason === null) {
      if (r.matches.length) r.matches.forEach((m) => list.append(chip(`${m.label} +${m.weight}${m.count > 1 ? ` (×${m.count})` : ''}`)));
      else list.append('Nothing matched.');
    }
    out.replaceChildren(verdict, list);
  }

  async function renderStats() {
    const stats = await store.loadStats();
    const parts = [`${stats.total} hidden in total, ${stats.byDay[store.today()] || 0} today.`];
    const bySite = S.SITES.filter((s) => stats.bySite[s.id]).map((s) => `${s.name}: ${stats.bySite[s.id]}`);
    if (bySite.length) parts.push(bySite.join(', '));
    $('stats').textContent = parts.join(' ');
  }

  // events
  $('enabled').addEventListener('change', (e) => change({ enabled: e.target.checked, pausedUntil: 0 }));
  $('comments').addEventListener('change', (e) => change({ comments: e.target.checked }));
  $('showReason').addEventListener('change', (e) => change({ showReason: e.target.checked }));
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', () => change({ mode: r.value })));
  document.querySelectorAll('input[name="strictness"]').forEach((r) => r.addEventListener('change', () => change({ strictness: r.value })));
  document.querySelectorAll('input[name="theme"]').forEach((r) => r.addEventListener('change', () => change({ theme: r.value })));

  for (const key of ['blockTerms', 'allowTerms']) {
    let t = 0;
    $(key).addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => change({ [key]: $(key).value.split('\n').map((l) => l.trim()).filter(Boolean) }), 500);
    });
  }
  $('try').addEventListener('input', runTry);

  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'got-sick-of-ai', version: 1, settings }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'got-sick-of-ai-settings.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('import').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      settings = await store.save(data && data.settings ? data.settings : data);
      render();
      flashSaved();
    } catch (err) {
      $('saved').textContent = 'That file is not a settings export.';
    }
    e.target.value = '';
  });

  $('reset-stats').addEventListener('click', async () => {
    if (!confirm('Set all counters back to 0?')) return;
    await store.resetStats();
    renderStats();
  });

  $('reset').addEventListener('click', async () => {
    if (!confirm('Reset all settings, including your own words?')) return;
    settings = await store.save(store.DEFAULTS);
    render();
    flashSaved();
  });

  render();
  renderStats();
})();
