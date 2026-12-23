# Changelog

## Unreleased

- Firefox manifest: Android minimum version 142 again, which fixes the AMO warning about `data_collection_permissions`. The add-on is still offered for desktop only (a checkbox on AMO).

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
