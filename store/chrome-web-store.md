# Chrome Web Store: what to enter

Package: `dist/got-sick-of-ai-chrome-0.1.1.zip` (run `node scripts/build.mjs` first).

## Store listing tab

**Description** (paste as is). It names no sites or products on purpose: a list of names was rejected as "keyword spam" (violation "Yellow Argon", 23 Dec 2026).

```
Tired of your feed being full of AI hype? Got Sick of AI hides posts about artificial intelligence on social media, so your feed is about people again.

HOW IT WORKS
• Collapse a post to a thin bar, blur it, remove it, or only mark it to check the filter.
• Every bar says why the post was hidden. One click on "Show" brings it back.
• Three levels: Relaxed, Balanced (recommended) or Strict.
• Switch word groups on or off: AI tools and companies, model names, general AI terms, hype and engagement bait, AI images.
• Understands context, so a painter or a star sign with the same name as an AI tool stays visible.
• Works in several languages.
• Add your own "always hide" and "never hide" words, also as regular expressions.
• Hides comments and replies too.
• Matches the dark or light theme of each site.
• Switch it off per site, pause for an hour, and see how many posts were hidden.

Works on the major social networks, video and news sites. The full list is on the project page.

PRIVATE
Everything happens in your browser. No account, no server, no tracking, no ads. The only permission is to store your settings.

OPEN SOURCE
Free and MIT licensed, by RunIO. Found a post it missed, or one it should not have hidden? Report it on the project page.
```

**Category:** choose one that fits from the list the dashboard offers (for example "Social & Communication", or "Functionality & UI" under "Make Chrome Yours"). **Language:** English.

**Images** (folder `store/images`):
- Store icon 128×128: `src/icons/icon-128.png`
- Screenshots 1280×800: `screenshot-1-feed-light.png`, `screenshot-2-feed-dark.png`, `screenshot-3-settings.png`, `screenshot-4-popup.png`
- Small promo tile 440×280: `promo-small-440x280.png`

**Homepage URL:** https://github.com/RunIO-dev/got-sick-of-ai
**Support URL:** https://github.com/RunIO-dev/got-sick-of-ai/issues

## Privacy practices tab

**Single purpose:**
```
Hides posts about artificial intelligence (AI) on social media sites, based on the words in the post and the user's own settings.
```

**Permission justification, storage:**
```
Stores the user's settings (how posts are hidden, strictness, own words, theme) and the counters of hidden posts, locally in the browser.
```

**Host permission justification** (the content script runs on the listed social sites):
```
The extension must read the text of posts on these social media sites to decide whether a post is about AI, and hide it on the page. It runs only on these sites, reads the text locally and sends nothing anywhere.
```

(The dashboard no longer asks about remote code for Manifest V3 extensions; this extension loads none.)

**Data usage:** tick nothing. The extension reads post text on the page but does not collect it: nothing leaves the browser. Then tick the three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://github.com/RunIO-dev/got-sick-of-ai/blob/main/PRIVACY.md

## Distribution tab

Free, Public, all regions.

## Notes for the review

- Do not list sites, products or brands in the description or the summary: the automated check rejects that as "keyword spam". Screenshots and the extension itself may show them.
- The first review can take a few days. Turn on the email notification "Item review completed".
