'use strict';
/*
 * Loads dist/firefox into a real Firefox (WebDriver BiDi, through
 * puppeteer-core) and checks that posts are hidden there too.
 *
 * Run: npm run build:firefox && npm run test:firefox
 * Firefox: set FIREFOX_PATH, otherwise /usr/bin/firefox. A snap Firefox cannot
 * read folders outside your home, so the test copies the extension to
 * ~/snap/firefox/common when that folder exists.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { cpSync, existsSync, mkdtempSync, rmSync } = require('node:fs');
const { homedir, tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const puppeteer = require('puppeteer-core');

const BUILD = resolve(__dirname, '../../dist/firefox');
const SNAP_FIREFOX = '/snap/firefox/current/usr/lib/firefox/firefox';
const AI = 'I asked ChatGPT to write my wedding speech';
const PAGES = {
  'https://x.com/home': `<div data-testid="cellInnerDiv" id="ai"><article data-testid="tweet"><div>${AI}</div></article></div>
    <div data-testid="cellInnerDiv" id="ok"><article data-testid="tweet"><div>Claude Monet painted water lilies</div></article></div>`,
  'https://x.com/dark': `<style>body{background:#000}</style><div data-testid="cellInnerDiv" id="ai"><article data-testid="tweet"><div>${AI}</div></article></div>`,
  'https://news.ycombinator.com/': `<table><tbody><tr class="athing submission" id="hn"><td><a>Show HN: An LLM that writes SQL</a></td></tr><tr id="hn-sub"><td>1 point</td></tr></tbody></table>`,
  'https://www.reddit.com/': `<article id="r"><shreddit-post post-title="DeepSeek-R1 is out"><a slot="title">DeepSeek-R1 is out</a></shreddit-post></article>`,
};

function firefoxPath() {
  if (process.env.FIREFOX_PATH) return process.env.FIREFOX_PATH;
  if (existsSync(SNAP_FIREFOX)) return SNAP_FIREFOX;
  return '/usr/bin/firefox';
}

let browser;
let extDir;

test.before(async () => {
  assert.ok(existsSync(join(BUILD, 'manifest.json')), 'run "npm run build:firefox" first');
  const snapHome = join(homedir(), 'snap/firefox/common');
  const base = existsSync(snapHome) ? snapHome : tmpdir();
  extDir = mkdtempSync(join(base, 'soai-ext-'));
  cpSync(BUILD, extDir, { recursive: true });
  browser = await puppeteer.launch({ browser: 'firefox', executablePath: firefoxPath(), headless: true, timeout: 60000 });
  assert.equal(await browser.installExtension(extDir), 'got-sick-of-ai@runio.dev');
});

test.after(async () => {
  if (browser) await browser.close();
  if (extDir) rmSync(extDir, { recursive: true, force: true });
});

async function open(url) {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const body = PAGES[r.url()];
    if (body) r.respond({ status: 200, contentType: 'text/html', body: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${body}</body></html>` });
    else r.respond({ status: 404, body: '' });
  });
  await page.goto(url);
  await page.waitForSelector('[data-soai]', { timeout: 10000 });
  return page;
}

const attr = (page, sel, name = 'data-soai') => page.$eval(sel, (e, n) => e.getAttribute(n), name);

test('Firefox: an AI post collapses, a normal one stays', async () => {
  const page = await open('https://x.com/home');
  assert.equal(await attr(page, '#ai'), 'collapse');
  assert.equal(await attr(page, '#ok'), null);
  assert.match(await page.$eval('#ai .soai-bar', (e) => e.innerText), /Hidden: post about AI[\s\S]*ChatGPT/);
  await page.close();
});

test('Firefox: "Show" brings the post back', async () => {
  const page = await open('https://x.com/home');
  await page.click('#ai .soai-show');
  await page.waitForFunction(() => !document.querySelector('#ai').hasAttribute('data-soai'));
  await page.close();
});

test('Firefox: Hacker News rows and Reddit posts', async () => {
  const hn = await open('https://news.ycombinator.com/');
  assert.equal(await attr(hn, '#hn'), 'collapse');
  assert.equal(await hn.$eval('#hn-sub', (e) => getComputedStyle(e).display), 'none');
  await hn.close();
  const r = await open('https://www.reddit.com/');
  assert.equal(await attr(r, '#r'), 'collapse');
  await r.close();
});

test('Firefox: the bar is dark on a dark site', async () => {
  const page = await open('https://x.com/dark');
  assert.equal(await attr(page, '#ai .soai-bar', 'data-soai-theme'), 'dark');
  await page.close();
});
