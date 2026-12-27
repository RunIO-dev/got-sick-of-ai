'use strict';
/*
 * Loads the built Chrome extension in Chromium and serves small pages with the
 * HTML structure of each site at the real addresses (https://x.com/ …), so the
 * content script runs exactly as it would there.
 *
 * These pages copy the structure that sites.js expects. They prove the hiding
 * engine works; they cannot prove that a site has not changed its HTML since.
 *
 * Run: npm run build:chrome && npm run test:e2e
 * Chromium: set CHROMIUM_PATH, or Playwright's own (npx playwright install chromium).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { existsSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright-core');

const EXT = resolve(__dirname, '../../dist/chrome');
const AI = 'I asked ChatGPT to write my wedding speech';
const NORMAL = 'Claude Monet painted the water lilies';

const PAGES = {
  'https://x.com/home': `
    <div data-testid="cellInnerDiv" id="x-ai"><article data-testid="tweet"><div data-testid="tweetText">${AI}</div><span class="likes">12</span></article></div>
    <div data-testid="cellInnerDiv" id="x-ok"><article data-testid="tweet"><div data-testid="tweetText">${NORMAL}</div></article></div>`,
  // The X timeline since late 2026 (XDS layout): the post is a div with role=article and a data-href,
  // utility class names only. Structure taken from the live page, shortened.
  'https://x.com/home/xds': `
    <div id="x2-ai" role="article" tabindex="0" data-href="/someone/status/1" aria-labelledby="a-author a-text" class="relative isolate px-horizontal">
      <a aria-hidden="true" class="absolute inset-0" href="/someone/status/1" tabindex="-1"></a>
      <article class="flex flex-col gap-1" role="none"><div class="flex gap-2"><div class="flex min-w-0 flex-1 flex-col gap-3">
        <div id="a-author"><a href="/someone"><div dir="auto">Leo</div></a><span dir="ltr">@someone</span><a href="/someone/status/1">15h</a></div>
        <div class="text-body whitespace-pre-wrap" dir="auto" lang="en"><span id="a-text"><span>I asked Opus 5.6 to build me a AAA desert sniper game

7 hours of work</span></span></div>
        <div role="group" aria-label="324 replies, 466 reposts"><button aria-label="Reply"><span>324</span></button></div>
      </div></div></article>
    </div>
    <div id="x2-ok" role="article" tabindex="0" data-href="/other/status/2" class="relative isolate px-horizontal">
      <article class="flex flex-col gap-1" role="none"><div lang="en"><span id="b-text"><span>${NORMAL}</span></span></div></article>
    </div>`,
  // Facebook feed (structure from the live page, shortened). The post's first wrapper uses an atomic
  // class; here its display: contents rule arrives after the post was hidden, like late-loading CSS.
  'https://www.facebook.com/': `
    <div role="feed">
      <div aria-posinset="6" class="x1a2a7pz" id="fb-ai"><div class="xjp7ctv"><div class="x78zum5 xdt5ytf" data-virtualized="false">
        <div data-ad-rendering-role="profile_name"><h4><a href="/someone"><b><span>Someone</span></b></a></h4></div>
        <div data-ad-rendering-role="story_message"><div dir="auto"><span>افتح ChatGPT واكتب «أنشئ مجسماً مصغراً ثلاثي الأبعاد لعالمي الخاص». ضع النتيجة في التعليقات</span></div></div>
        <div aria-label="Comment on the post, 341 comments" role="button"><span>341</span></div>
      </div></div></div>
      <div aria-posinset="7" class="x1a2a7pz" id="fb-ok"><div class="xjp7ctv"><div data-ad-rendering-role="story_message"><span>${NORMAL}</span></div></div></div>
    </div>`,
  'https://www.reddit.com/': `
    <article id="r-ai"><shreddit-post post-title="${AI}"><a slot="title">${AI}</a></shreddit-post></article>
    <article id="r-ok"><shreddit-post post-title="${NORMAL}"><a slot="title">${NORMAL}</a></shreddit-post></article>
    <shreddit-comment id="rc-parent"><div slot="comment" id="rc-parent-body"><p>${NORMAL}</p></div>
      <shreddit-comment id="rc-child"><div slot="comment" id="rc-child-body"><p>LLMs wrote this reply</p></div></shreddit-comment>
    </shreddit-comment>`,
  'https://news.ycombinator.com/': `
    <table><tbody>
      <tr class="athing submission" id="hn-ai"><td class="title"><span class="titleline"><a>Show HN: An LLM that writes SQL</a></span></td></tr>
      <tr id="hn-ai-sub"><td class="subtext">120 points by someone</td></tr>
      <tr class="spacer" id="hn-ai-spacer" style="height:5px"></tr>
      <tr class="athing submission" id="hn-ok"><td class="title"><span class="titleline"><a>A history of the Paris metro</a></span></td></tr>
      <tr id="hn-ok-sub"><td class="subtext">80 points by someone</td></tr>
    </tbody></table>`,
  'https://www.youtube.com/': `
    <div id="grid">
      <ytd-rich-item-renderer id="yt-ai"><div id="content"><a id="video-title">Gemini 2.5 Pro vs GPT-5 coding test</a></div></ytd-rich-item-renderer>
      <ytd-rich-item-renderer id="yt-ok"><div id="content"><a id="video-title">Grandma's apple pie</a></div></ytd-rich-item-renderer>
      <ytd-rich-item-renderer id="yt-nested"><div id="content"><yt-lockup-view-model><a>Sora 2 made this whole video, AI is wild</a></yt-lockup-view-model></div></ytd-rich-item-renderer>
    </div>`,
  'https://www.linkedin.com/feed/': `
    <div class="feed-shared-update-v2" data-urn="urn:li:activity:1" id="li-ai"><div><span>${AI}. This changes everything.</span></div></div>
    <div class="feed-shared-update-v2" data-urn="urn:li:activity:2" id="li-ok"><div><span>${NORMAL}</span></div></div>`,
  // The LinkedIn feed since late 2026: generated class names, server-driven UI. Structure taken from the
  // live page (tags and attributes only), class names shortened.
  'https://www.linkedin.com/feed/sdui': `<style>[data-display-contents="true"] { display: contents }</style>
    <div data-sdui-screen="com.linkedin.sdui.flagshipnav.feed.MainFeed"><main id="workspace"><section>
      <div class="g1zkf6" role="list" data-testid="mainFeed" data-component-type="LazyColumn" componentkey="container-update-list_mainFeed-lazy-container">
        <div data-lazy-mount-id="a1"><div class="g1zay3" data-display-contents="true"><div class="g1za2n">
          <div class="g1zjs2" id="expandedK1FeedType_MAIN_FEED_RELEVANCE" componentkey="expandedK1FeedType_MAIN_FEED_RELEVANCE">
            <div class="g1zkf6" role="listitem" componentkey="update-card-focusK1FeedType_MAIN_FEED_R" id="li2-ai">
              <div class="g1zay3" data-display-contents="true"><a>CodeWithRamesh.ai</a> <button>Folgen</button></div>
              <div class="g1zay3" data-display-contents="true"><div componentkey="K1"><p componentkey="p1">
                <span class="g1zkc5" tabindex="-1" data-testid="expandable-text-box">Google Gemini vs Anthropic Claude: Same Prompt, Different Results. Gemini 4 Flash and Claude Opus 5.5 go head-to-head in a creative AI challenge.</span>
              </p></div></div>
              <div role="list"><div role="listitem">Gemini Hydrogen</div><div role="listitem">Opus 5.5 high</div></div>
            </div>
          </div>
        </div></div></div>
        <div data-lazy-mount-id="a2"><div class="g1zay3" data-display-contents="true"><div class="g1za2n">
          <div class="g1zjs2" id="expandedK2FeedType_MAIN_FEED_RELEVANCE">
            <div class="g1zkf6" role="listitem" componentkey="update-card-focusK2FeedType_MAIN_FEED_R" id="li2-ok">
              <p><span data-testid="expandable-text-box">${NORMAL}</span></p>
            </div>
          </div>
        </div></div></div>
      </div>
    </section></main></div>`,
  // Reddit search results (structure from the live page, shortened)
  'https://www.reddit.com/search/?q=ai': `
    <search-telemetry-tracker view-events="search/view/post"><div class="flex" data-testid="search-post-with-content-preview" id="rs-ai">
      <search-telemetry-tracker><h2><a data-testid="post-title" href="/r/aivideos/comments/1/"><faceplate-screen-reader-content>I am so done with AI for a.while</faceplate-screen-reader-content></a></h2></search-telemetry-tracker>
      <div data-testid="sdui-post-unit"><a data-testid="post-title-text">I am so done with <span data-testid="post-title-query">AI</span> for a.while</a>
        <search-telemetry-tracker><a>Especially with all the fearmongering: AI! GMOs! Bioweapons!</a></search-telemetry-tracker></div>
    </div></search-telemetry-tracker>
    <search-telemetry-tracker view-events="search/view/post"><div class="flex" data-testid="search-post-with-content-preview" id="rs-ok">
      <div data-testid="sdui-post-unit"><a data-testid="post-title-text">${NORMAL}</a></div>
    </div></search-telemetry-tracker>`,
  'https://bsky.app/': `
    <div data-testid="feedItem-by-a" id="bs-ai"><p>vibe coding all weekend</p></div>
    <div data-testid="feedItem-by-b" id="bs-ok"><p>${NORMAL}</p></div>`,
  'https://example.com/': `<p id="other">${AI}</p>`,
  'https://x.com/dark': `<style>body { background: rgb(0, 0, 0); color: #e7e9ea }</style>
    <div data-testid="cellInnerDiv" id="xd-ai"><article data-testid="tweet"><div>${AI}</div></article></div>`,
};

/** Chrome's id for an unpacked extension: sha256 of its path, hex mapped to a-p. */
function extensionId(path) {
  const hex = createHash('sha256').update(path).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  return undefined; // playwright-core finds its own download
}

let context;
let profile;
const id = extensionId(EXT);

test.before(async () => {
  assert.ok(existsSync(join(EXT, 'manifest.json')), 'run "npm run build:chrome" first');
  profile = mkdtempSync(join(tmpdir(), 'soai-e2e-'));
  context = await chromium.launchPersistentContext(profile, {
    executablePath: chromiumPath(),
    // the default headless shell cannot run extensions; "chromium" is the full browser in new headless mode
    channel: 'chromium',
    headless: !process.env.HEADED,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  context.setDefaultTimeout(6000);
  await context.route(/^https:\/\/(x\.com|www\.reddit\.com|news\.ycombinator\.com|www\.youtube\.com|www\.linkedin\.com|www\.facebook\.com|bsky\.app|example\.com)\//, (route) => {
    const url = route.request().url();
    const body = PAGES[url];
    if (!body) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: `<!DOCTYPE html><html><body>${body}</body></html>` });
  });
});

test.after(async () => {
  if (context) await context.close();
  if (profile) rmSync(profile, { recursive: true, force: true });
});

async function open(url) {
  const page = await context.newPage();
  await page.goto(url);
  return page;
}

const state = (page, sel) => page.locator(sel).getAttribute('data-soai');

async function setSettings(patch) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html`);
  await page.evaluate((p) => globalThis.SOAI.settings.update(p), patch);
  await page.close();
}

test('X: an AI post collapses to a bar, a normal one stays', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai[data-soai="collapse"]');
  assert.equal(await state(page, '#x-ok'), null);
  assert.equal(await page.locator('#x-ai article').isVisible(), false);
  assert.match(await page.locator('#x-ai .soai-bar').innerText(), /Hidden: post about AI.*ChatGPT/s);
  await page.close();
});

test('X: "Show" brings the post back, and it stays back', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai .soai-show');
  await page.click('#x-ai .soai-show');
  assert.equal(await state(page, '#x-ai'), null);
  assert.equal(await page.locator('#x-ai article').isVisible(), true);
  await page.evaluate(() => document.body.append(document.createElement('div')));
  await page.waitForTimeout(400);
  assert.equal(await state(page, '#x-ai'), null);
  await page.close();
});

test('X: posts added while scrolling are hidden too', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai[data-soai]');
  await page.evaluate(() => {
    const cell = document.createElement('div');
    cell.dataset.testid = 'cellInnerDiv';
    cell.id = 'x-new';
    cell.innerHTML = '<article data-testid="tweet"><div>Anthropic just shipped Claude Opus 5</div></article>';
    document.body.append(cell);
  });
  await page.waitForSelector('#x-new[data-soai="collapse"]');
  await page.close();
});

test('X: a post whose text loads later is judged again', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ok');
  await page.waitForTimeout(300);
  assert.equal(await state(page, '#x-ok'), null);
  await page.evaluate(() => {
    document.querySelector('#x-ok [data-testid="tweetText"]').append(' ... and then I asked an AI to explain it');
  });
  await page.waitForSelector('#x-ok[data-soai="collapse"]');
  await page.close();
});

test('X timeline with role=article posts (late 2026)', async () => {
  const page = await open('https://x.com/home/xds');
  await page.waitForSelector('#x2-ai[data-soai="collapse"]');
  assert.equal(await state(page, '#x2-ok'), null);
  assert.equal(await page.locator('.soai-bar').count(), 1);
  await page.close();
});

test('Reddit: posts, and a reply without its parent comment', async () => {
  const page = await open('https://www.reddit.com/');
  await page.waitForSelector('#r-ai[data-soai="collapse"]');
  assert.equal(await state(page, '#r-ok'), null);
  await page.waitForSelector('#rc-child-body[data-soai="collapse"]', { state: 'attached' });
  assert.equal(await page.locator('#rc-child-body').isVisible(), false);
  assert.equal(await page.locator('#rc-child .soai-bar').isVisible(), true);
  assert.equal(await state(page, '#rc-parent-body'), null);
  assert.equal(await page.locator('#rc-parent-body').isVisible(), true);
  await page.close();
});

test('Hacker News: title row and its subtext row', async () => {
  const page = await open('https://news.ycombinator.com/');
  await page.waitForSelector('#hn-ai[data-soai="collapse"]');
  assert.equal(await page.locator('#hn-ai-sub').isVisible(), false);
  assert.equal(await state(page, '#hn-ok'), null);
  assert.equal(await page.locator('#hn-ok-sub').isVisible(), true);
  assert.equal(await page.locator('#hn-ai td.soai-bar').count(), 1);
  await page.close();
});

test('YouTube, LinkedIn and Bluesky', async () => {
  for (const [url, ai, ok] of [
    ['https://www.youtube.com/', '#yt-ai', '#yt-ok'],
    ['https://www.linkedin.com/feed/', '#li-ai', '#li-ok'],
    ['https://bsky.app/', '#bs-ai', '#bs-ok'],
  ]) {
    const page = await open(url);
    await page.waitForSelector(`${ai}[data-soai="collapse"]`);
    assert.equal(await state(page, ok), null, url);
    await page.close();
  }
});

test('LinkedIn feed with generated class names (late 2026)', async () => {
  const page = await open('https://www.linkedin.com/feed/sdui');
  await page.waitForSelector('#li2-ai[data-soai="collapse"]');
  assert.equal(await state(page, '#li2-ok'), null);
  assert.equal(await page.locator('.soai-bar').count(), 1, 'one bar per post, none for the image list inside it');
  await page.close();
});

// Text inside a post that is not under a drawn blur filter (the bar excepted).
function unblurredIn(page, sel) {
  return page.evaluate((sel) => {
    const card = document.querySelector(sel);
    const isBlurred = (el) => {
      // a filter on a display: contents element is reported but never drawn
      for (let n = el; n && n !== card; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display !== 'contents' && cs.filter.includes('blur')) return true;
      }
      return false;
    };
    return [...card.querySelectorAll('span, a, button, [role="listitem"], [role="button"]')]
      .filter((el) => !el.closest('.soai-bar') && !isBlurred(el)).map((el) => el.textContent.trim().slice(0, 30));
  }, sel);
}

test('Facebook: blur still works when a wrapper turns into display: contents later', async () => {
  await setSettings({ mode: 'blur' });
  const page = await open('https://www.facebook.com/');
  await page.waitForSelector('#fb-ai[data-soai="blur"] .soai-bar');
  assert.equal(await state(page, '#fb-ok'), null);
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = '.xjp7ctv { display: contents }';
    document.head.append(style);
  });
  await page.waitForTimeout(1500);
  const unblurred = await unblurredIn(page, '#fb-ai');
  await setSettings({ mode: 'collapse' });
  assert.deepEqual(unblurred, []);
  await page.close();
});

test('blur also blurs content inside display: contents wrappers (LinkedIn)', async () => {
  await setSettings({ mode: 'blur' });
  const page = await open('https://www.linkedin.com/feed/sdui');
  await page.waitForSelector('#li2-ai[data-soai="blur"] .soai-bar');
  // every visible box of the post, except the bar, must sit under a blur filter
  const unblurred = await page.evaluate(() => {
    const card = document.querySelector('#li2-ai');
    const isBlurred = (el) => {
      // a filter on a display: contents element is reported but never drawn
      for (let n = el; n && n !== card; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display !== 'contents' && cs.filter.includes('blur')) return true;
      }
      return false;
    };
    return [...card.querySelectorAll('span, a, button, [role="listitem"]')]
      .filter((el) => !el.closest('.soai-bar') && !isBlurred(el)).map((el) => el.textContent.trim().slice(0, 30));
  });
  await setSettings({ mode: 'collapse' });
  assert.deepEqual(unblurred, []);
  await page.close();
});

test('Reddit search results', async () => {
  const page = await open('https://www.reddit.com/search/?q=ai');
  await page.waitForSelector('#rs-ai[data-soai="collapse"]');
  assert.equal(await state(page, '#rs-ok'), null);
  assert.equal(await page.locator('.soai-bar').count(), 1);
  await page.close();
});

test('other sites are not touched', async () => {
  const page = await open('https://example.com/');
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => typeof globalThis.SOAI), 'undefined');
  assert.equal(await page.locator('.soai-bar').count(), 0);
  await page.close();
});

test('a new mode applies to open tabs at once', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai[data-soai="collapse"]');
  await setSettings({ mode: 'hide' });
  await page.waitForSelector('#x-ai[data-soai="hide"]', { state: 'attached' });
  assert.equal(await page.locator('#x-ai').isVisible(), false);
  assert.equal(await page.locator('#x-ai .soai-bar').count(), 0);
  await setSettings({ mode: 'blur' });
  await page.waitForSelector('#x-ai[data-soai="blur"]');
  await setSettings({ mode: 'collapse' });
  await page.close();
});

test('switching a site off shows everything there again', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai[data-soai]');
  await setSettings({ sites: { x: false } });
  await page.waitForFunction(() => !document.querySelector('[data-soai]'));
  await setSettings({ sites: { x: true } });
  await page.waitForSelector('#x-ai[data-soai]');
  await page.close();
});

test('"never hide" words from the options apply', async () => {
  await setSettings({ allowTerms: ['wedding speech'] });
  const page = await open('https://x.com/home');
  await page.waitForTimeout(600);
  assert.equal(await state(page, '#x-ai'), null);
  await setSettings({ allowTerms: [] });
  await page.waitForSelector('#x-ai[data-soai]');
  await page.close();
});

// waitForFunction evals a string while it polls, which the CSP of extension pages refuses.
// evaluate() is not affected, so extension pages are polled with it.
async function until(page, fn, timeout = 5000) {
  const end = Date.now() + timeout;
  while (!(await page.evaluate(fn))) {
    if (Date.now() > end) throw new Error(`timed out after ${timeout}ms: ${fn}`);
    await page.waitForTimeout(100);
  }
}

// Counts are saved 3 seconds after a post is hidden. A page left sooner loses them: the
// read-then-write to storage does not finish while the page unloads.
test('hidden posts are counted', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html`);
  await page.evaluate(() => globalThis.SOAI.settings.resetStats());
  const feed = await open('https://x.com/home');
  await feed.waitForSelector('#x-ai[data-soai]');
  await until(page, async () => (await globalThis.SOAI.settings.loadStats()).total > 0, 8000);
  await page.close();
  await feed.close();
});

test('the options page "Try it" box explains a verdict', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html`);
  await page.fill('#try', 'Sonnet 4.5 is my daily driver');
  assert.match(await page.locator('#try-result').innerText(), /Hidden[\s\S]*Claude model/);
  await page.fill('#try', 'Beethoven Opus 131');
  assert.match(await page.locator('#try-result').innerText(), /Not hidden/);
  await page.close();
});

test('the popup opens without errors', async () => {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/ui/popup.html`);
  await page.waitForSelector('input[name="mode"][value="collapse"]:checked');
  assert.deepEqual(errors, []);
  await page.close();
});

test('X: "Show" survives a changing like count', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai .soai-show');
  await page.click('#x-ai .soai-show');
  await page.evaluate(() => {
    const likes = document.querySelector('#x-ai .likes');
    likes.replaceChildren(document.createTextNode('13'));
  });
  await page.waitForTimeout(500);
  assert.equal(await state(page, '#x-ai'), null);
  await page.close();
});

test('LinkedIn: a hidden post is judged by its text, never by the bar', async () => {
  const page = await open('https://www.linkedin.com/feed/');
  await page.waitForSelector('#li-ai[data-soai="collapse"]');
  // the site replaces the post with a normal one: it must come back
  await page.evaluate(() => {
    const span = document.querySelector('#li-ai > div:not(.soai-bar) span');
    span.replaceChildren(document.createTextNode('Our bakery opens a second shop in Lyon next week.'));
  });
  await page.waitForFunction(() => !document.querySelector('#li-ai').hasAttribute('data-soai'));
  assert.equal(await page.locator('#li-ai .soai-bar').count(), 0);
  await page.close();
});

test('YouTube: a nested item gets one bar that stays', async () => {
  const page = await open('https://www.youtube.com/');
  await page.waitForSelector('#yt-nested[data-soai="collapse"]');
  const bar = await page.locator('#yt-nested .soai-bar').elementHandle();
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => document.body.append(document.createElement('div')));
    await page.waitForTimeout(300);
  }
  assert.equal(await page.locator('.soai-bar').count(), 2);
  assert.equal(await bar.evaluate((b) => b.isConnected), true);
  await page.close();
});

const barColors = (page, sel) => page.locator(`${sel} .soai-bar`).evaluate((b) => ({
  theme: b.getAttribute('data-soai-theme'),
  bg: getComputedStyle(b).backgroundColor,
  fg: getComputedStyle(b).color,
}));

test('colors: the bar is light on a light site and dark on a dark site', async () => {
  const light = await open('https://x.com/home');
  await light.waitForSelector('#x-ai .soai-bar');
  const l = await barColors(light, '#x-ai');
  assert.equal(l.theme, 'light');
  assert.equal(l.bg, 'rgb(242, 243, 245)');
  await light.close();

  const dark = await open('https://x.com/dark');
  await dark.waitForSelector('#xd-ai .soai-bar');
  const d = await barColors(dark, '#xd-ai');
  assert.equal(d.theme, 'dark');
  assert.equal(d.bg, 'rgb(30, 34, 39)');
  assert.equal(d.fg, 'rgb(230, 232, 235)');
  await dark.close();
});

test('colors: the bar follows when the site switches to dark mode', async () => {
  const page = await open('https://x.com/home');
  await page.waitForSelector('#x-ai .soai-bar[data-soai-theme="light"]');
  await page.evaluate(() => { document.body.style.background = 'rgb(21, 32, 43)'; });
  await page.waitForSelector('#x-ai .soai-bar[data-soai-theme="dark"]');
  await page.close();
});

test('colors: the setting forces light or dark', async () => {
  await setSettings({ theme: 'light' });
  const page = await open('https://x.com/dark');
  await page.waitForSelector('#xd-ai .soai-bar[data-soai-theme="light"]');
  await setSettings({ theme: 'dark' });
  await page.waitForSelector('#xd-ai .soai-bar[data-soai-theme="dark"]');
  await page.close();

  const options = await context.newPage();
  await options.goto(`chrome-extension://${id}/ui/options.html`);
  await until(options, () => document.documentElement.dataset.theme === 'dark');
  assert.equal(await options.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(21, 23, 27)');
  await options.click('input[name="theme"][value="auto"]', { force: true });
  await until(options, () => !document.documentElement.dataset.theme);
  await options.close();
});

test('the popup hides the site controls on a page that is not a supported site', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/ui/popup.html`);
  await page.waitForSelector('input[name="mode"][value="collapse"]:checked');
  assert.equal(await page.locator('#site-switch').isVisible(), false);
  assert.equal(await page.locator('#page-row').isVisible(), false);
  await page.close();
});
