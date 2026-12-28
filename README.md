# Got Sick of AI

[![CI](https://github.com/RunIO-dev/got-sick-of-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/RunIO-dev/got-sick-of-ai/actions/workflows/ci.yml)

A browser extension for **Chrome and Firefox** that hides posts about AI on social media: "I asked ChatGPT to…", "Claude Opus 4.5 changes everything 🧵", "you are falling behind", "comment PROMPT below".

It runs only in your browser: no server, no account, no tracking, and the only permission it asks for is to store its settings.

> This is an early version. Social sites change their HTML often, and they test new layouts on some users first, so a site can stop working until the extension is updated. See [When a site stops working](#when-a-site-stops-working).

### Which sites are checked

| Site | Checked on the real site | Only checked on a copy of its HTML |
|---|---|---|
| LinkedIn | feed posts | comments |
| X | | timeline, replies |
| Reddit | subreddit feed | search results, comments |
| YouTube | search results | home page, comments |
| Threads | profile | post pages |
| Hacker News | front page | comments |
| Facebook | feed, profile pages | comments |
| Instagram | | feed |
| Bluesky | | feed |

"Only checked on a copy" means it may not work on the real site. If it doesn't, please [tell us](#when-a-site-stops-working).

## What it does

- **Four ways to hide a post:** collapse it to a thin bar with a *Show* button (the default), blur it, remove it completely, or only mark it, so you can check what the filter would hide.
- **It says why.** Each bar names what matched: `Hidden: post about AI (ChatGPT, "changes everything")`.
- **Three levels of strictness.** *Relaxed* hides only clear cases, *Balanced* is the default, *Strict* catches the most.
- **Five groups of words** you can switch on and off: AI companies and products, **AI model names** (GPT-4o, o3, Claude Sonnet 4.5, Gemini 2.5, Llama 4, Qwen3, DeepSeek-R1, Phi-4, Kimi K2, Veo, FLUX, Suno …), general AI words, hype and engagement bait, and AI images and video.
- **Other languages:** German (KI), French and Spanish (IA), Portuguese, Turkish (yapay zeka) and Arabic (الذكاء الاصطناعي، شات جي بي تي).
- **Your own words:** "always hide" and "never hide" lists, with plain words or regular expressions.
- **Per site:** switch the filter off for one site, or show everything on the current page.
- **Comments and replies** too, on Reddit, YouTube, LinkedIn and Hacker News (can be switched off).
- **Dark and light mode:** the bar takes the colors of the site, because it reads the background behind each post. It is dark on X in dark mode even when your system is light, and it follows when you switch the site's theme. You can also force light or dark; the popup and the settings page follow your browser or the same setting.
- **Pause for one hour**, counters (today, total, per site), and settings export and import.
- **Try it:** paste a post on the settings page to see the score and what matched.

## How accurate is it?

No word filter is 100% accurate. "Claude" can be Claude Monet, "Gemini" can be a horoscope, "Copilot" can sit in a cockpit. The extension handles this with weights and context:

- Clear words (*ChatGPT*, *LLM*, *OpenAI*, *Sonnet 4.5*) are enough on their own.
- Ambiguous names (*Claude*, *Gemini*, *Copilot*, *Grok*, *Sora*) count only half, unless a clear AI word or AI usage ("asked Claude to …", "Copilot reviewed my PR") is in the same post.
- Words like *Opus*, *Phi* or *Flux* count only with a version number ("Opus 4.5", "Phi-4", "FLUX.1").
- "AI" counts only in capitals, so "said", "Kai" and "MAIL" never match. Air India flight codes ("flight AI 101") are left alone.

We measured it on two sets of realistic posts that a separate AI agent wrote without seeing the word list. Each set has many traps: Claude Monet, Gemini horoscopes, mouse cursors, music by opus number, llamas, Portuguese "ai".

| Set, strictness *Balanced* | AI posts hidden | Normal posts hidden |
|---|---|---|
| First set, before tuning | 99 of 120 (83%) | 1 of 120 |
| Second set, before tuning | 121 of 150 (81%) | 0 of 150 |
| Both sets, after tuning | 269 of 270 | 0 of 270 |

The "before tuning" rows are the honest numbers for posts the filter has never seen. The word list was then improved with what each set showed, which is why the last row is better than what you should expect on new posts. *Strict* hides every AI post in both sets, but also about 1 normal post in 10.

When the filter is wrong, the bar shows why: add a word to "never hide" or "always hide", or [report the post](https://github.com/RunIO-dev/got-sick-of-ai/issues/new?template=missed-post.yml).

## Install

From the stores:

- **Chrome, Edge, Brave:** [Chrome Web Store](https://chromewebstore.google.com/detail/got-sick-of-ai/pgcmochckahbidbcegioagacnonabefo)
- **Firefox:** [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/got-sick-of-ai/)

From source:

```bash
git clone https://github.com/RunIO-dev/got-sick-of-ai.git
cd got-sick-of-ai
node scripts/build.mjs
```

- **Chrome, Edge, Brave:** open `chrome://extensions`, switch on *Developer mode*, click *Load unpacked* and choose `dist/chrome`.
- **Firefox (140 or newer, desktop):** open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on* and choose `dist/firefox/manifest.json`. A temporary add-on is gone after a restart; the signed version from addons.mozilla.org stays.

Pages that were open before the install need a reload.

## Development

It is plain JavaScript with no build step and no runtime dependencies. Node 20 or newer runs the tests.

```bash
npm install            # only Playwright, for the browser tests
npm test               # word list, classifier, accuracy sets, manifest
npm run build          # dist/chrome, dist/firefox and a .zip of each
npm run test:e2e       # loads dist/chrome in Chromium and checks every site
npm run test:firefox   # loads dist/firefox in a real Firefox (set FIREFOX_PATH if needed)
```

The browser tests need Playwright's Chromium (`npx playwright-core install chromium`), or set `CHROMIUM_PATH`. Add `HEADED=1` to watch them.

| File | What it does |
|---|---|
| `src/shared/terms.js` | The word list: every term with its weight, category and context rules |
| `src/shared/classifier.js` | Scores a text and decides whether to hide it |
| `src/shared/settings.js` | Settings and counters in `storage.local` |
| `src/content/sites.js` | Where the posts are on each site (CSS selectors) |
| `src/content/content.js` | Watches the page, hides posts, draws the bar |
| `src/ui/` | The popup and the settings page |
| `scripts/build.mjs` | Writes the manifest for each browser and packs the zips |

### When a site stops working

Sites rename their HTML from time to time. Then nothing is hidden there any more and the popup says "0 hidden on this page".

1. Open the site, right-click a post and choose *Inspect*.
2. Find the element that wraps one whole post and a stable attribute on it (`data-testid`, a tag name like `shreddit-post`, an `aria` attribute). Avoid generated class names like `x1lliihq`.
3. Add the selector to `items` of the site in `src/content/sites.js`, and a page with that HTML to `test/e2e/extension.e2e.js`.

### Adding words

Add a term to `src/shared/terms.js` and a post that it must catch to `test/classifier.test.js`. Also add a normal post that uses the same word in a different sense, and check that it is still not hidden. Run `npm test`: the accuracy sets show at once if the new word hides normal posts.

## Privacy

The extension reads the text of posts on the supported sites, in your browser, to decide whether to hide them. It stores your settings and the counters in your browser. It sends nothing anywhere, loads no remote code, and has no analytics.

## License

MIT, by [RunIO](https://runio.dev).
