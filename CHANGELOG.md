# Changelog

## 0.1.2

Social sites changed their HTML, so the extension had stopped finding posts on some of them.

- LinkedIn: posts are found again in the new feed (late 2026), including the text behind "…more".
- X: posts are found again in the new timeline layout.
- Reddit: posts in search results are hidden too.
- Blur works on LinkedIn and Facebook again. Both wrap posts in `display: contents` elements, where a blur draws nothing; the extension now blurs what is inside them, and looks again when the site's CSS loads late.
- README: a table of which sites were checked on the real site and which only on a copy of their HTML.
- Firefox: desktop only. `gecko_android` makes AMO list the add-on for Android without a way to untick it, so it stays out until Android is tested. AMO shows a harmless warning about `data_collection_permissions` on Android 140.

## 0.1.1

- Shorter store summary without product or site names (the Chrome Web Store flags lists of names as keyword spam).
- Popup: the site controls are hidden on pages that are not supported sites.
- The bar shows "AI" once when both spellings match.

## 0.1.0 (unreleased)

First version.

- Hides posts about AI on X, LinkedIn, Reddit, Facebook, YouTube, Instagram, Threads, Bluesky and Hacker News, in Chrome and Firefox.
- Modes: collapse, blur, remove, only mark. Strictness: relaxed, balanced, strict.
- Word groups: AI products, AI model names, general AI words (also German, French, Spanish, Portuguese, Turkish, Arabic), hype, AI images.
- Own "always hide" and "never hide" words, with regular expressions.
- Dark and light mode: the bar matches the colors of the site (also when the site switches), or is forced light or dark. Popup and settings page follow the browser or the same setting.
- Comments and replies, per-site switches, pause for one hour, counters, export and import, "Try it" box.
