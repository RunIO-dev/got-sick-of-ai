'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { SITES, siteFor } = require('../src/content/sites.js');
const settings = require('../src/shared/settings.js');

const root = join(__dirname, '..');
const manifest = JSON.parse(readFileSync(join(root, 'src/manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('manifest and package.json have the same version', () => {
  assert.equal(manifest.version, pkg.version);
});

test('the content script runs on exactly the hosts of sites.js', () => {
  const fromManifest = manifest.content_scripts[0].matches.map((m) => new URL(m.replace('/*', '/')).hostname).sort();
  const fromSites = SITES.flatMap((s) => s.hosts).sort();
  assert.deepEqual(fromManifest, fromSites);
});

test('every file the manifest names exists', () => {
  const files = [
    ...manifest.content_scripts.flatMap((c) => [...c.js, ...c.css]),
    ...Object.values(manifest.icons),
    manifest.action.default_popup,
    manifest.options_ui.page,
  ];
  for (const f of files) assert.ok(existsSync(join(root, 'src', f)), f);
});

test('the extension asks only for storage', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
});

test('siteFor finds sites by host name', () => {
  assert.equal(siteFor('x.com').id, 'x');
  assert.equal(siteFor('old.reddit.com').id, 'reddit');
  assert.equal(siteFor('WWW.LINKEDIN.COM').id, 'linkedin');
  assert.equal(siteFor('example.com'), null);
});

test('every site has a default setting', () => {
  for (const s of SITES) assert.equal(typeof settings.DEFAULTS.sites[s.id], 'boolean', s.id);
});

test('sanitize fills defaults and drops wrong values', () => {
  const s = settings.sanitize({ mode: 'explode', strictness: 'strict', sites: { x: false, evil: true }, blockTerms: ['a', 3, null] });
  assert.equal(s.mode, 'collapse');
  assert.equal(s.strictness, 'strict');
  assert.equal(s.sites.x, false);
  assert.equal(s.sites.evil, undefined);
  assert.deepEqual(s.blockTerms, ['a']);
  assert.equal(s.categories.models, true);
});

test('sanitize does not change the defaults', () => {
  const s = settings.sanitize({});
  s.sites.x = false;
  assert.equal(settings.DEFAULTS.sites.x, true);
});

test('isActive respects pause', () => {
  const s = settings.sanitize({ pausedUntil: 2000 });
  assert.equal(settings.isActive(s, 1000), false);
  assert.equal(settings.isActive(s, 3000), true);
});

test('theme setting: auto by default, wrong values dropped', () => {
  assert.equal(settings.sanitize({}).theme, 'auto');
  assert.equal(settings.sanitize({ theme: 'dark' }).theme, 'dark');
  assert.equal(settings.sanitize({ theme: 'purple' }).theme, 'auto');
});
