# addons.mozilla.org (AMO): what to enter

Package: `dist/got-sick-of-ai-firefox-0.1.1.zip` (run `node scripts/build.mjs` first).
Start at https://addons.mozilla.org/developers/ → "Submit a New Add-on".

## 1. How to distribute

**On this site** (listed on addons.mozilla.org, signed by Mozilla).

## 2. Upload

- Upload the zip. The automatic check should show no errors and no warnings (`npx web-ext lint` passes with 0/0/0).
- Platform: **Firefox** (desktop) only. The manifest has no `gecko_android` on purpose: with it, AMO ticks Firefox for Android and greys the box out.
- Expect 1 warning ("Manifest key not supported by the specified minimum Firefox for Android version", data_collection_permissions). It is harmless while the add-on is desktop only.

## 3. Source code

"Do you need to submit source code?" → **No**. The package is the source itself: plain JavaScript, not minified, not bundled, not transpiled. It is also public on GitHub.

## 4. Listing

- **Name:** Got Sick of AI
- **Add-on URL:** `got-sick-of-ai`
- **Summary** (max 250 characters):

```
Hides posts about AI on social media. Collapse, blur or remove them, with the reason shown and a Show button. Private: no account, no tracking, nothing leaves your browser. Free and open source.
```

- **Description:** the same text as for Chrome, in `store/chrome-web-store.md`. AMO allows a little formatting, but plain text is fine.
- **Categories:** Social & Communication (and, if a second one is offered, Feeds, News & Blogging).
- **Support email:** development@runio.dev
- **Support website:** https://github.com/RunIO-dev/got-sick-of-ai/issues
- **License:** MIT License
- **Privacy policy:** tick "This add-on has a privacy policy" and paste the text of `PRIVACY.md`.
- **This add-on is experimental:** leave it unticked. **Requires payment:** no.

## 5. Notes to reviewer

```
No login or account needed. The extension has only the "storage" permission and runs content scripts on the listed social sites. It reads post text locally to decide whether a post is about AI, and sends nothing anywhere (data_collection_permissions: none). All code is plain, unminified JavaScript; tests and source: https://github.com/RunIO-dev/got-sick-of-ai
To try it: open news.ycombinator.com or reddit.com; posts about AI collapse to a bar with a Show button. Settings → "Try it" shows how a text is judged.
```

## 6. After the submission

- AMO does **not** take the icon from the package. Upload both by hand: "Manage Listing" → "Edit Product Page" → Images → Edit.
  - Icon: "Custom icon", `src/icons/icon-128.png`.
  - Screenshots: `store/images/screenshot-1…4` (1280×800), with a short caption each.
- Mozilla usually signs and lists an add-on quickly after the automatic check; a human review can follow later.
