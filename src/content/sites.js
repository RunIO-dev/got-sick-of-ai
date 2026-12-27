/*
 * Where the posts are on each site.
 *
 * Social sites change their HTML often. When a site stops working, this is the
 * only file to fix: find the new selector of a post in the browser's inspector
 * and add it to `items`. Old selectors can stay, an unknown selector costs nothing.
 *
 * Item fields:
 *   sel        CSS selector of one post (or comment)
 *   kind       'post' or 'comment' (comments can be switched off)
 *   target(el) the element to hide; default: the element itself
 *   text(el)   the text to judge; default: target's innerText
 *   extra(el)  more elements to hide with it (Hacker News rows)
 *   placement  'inner': the bar goes inside the target and the target's children
 *              are hidden (safe in virtual lists such as X's timeline).
 *              'sibling': the bar goes before the target and the target is hidden.
 *   barTag     tag of the bar element ('td' inside table rows)
 */
(function (root) {
  'use strict';

  /** The outermost ancestor (or el itself) that matches sel. */
  function outermost(el, sel) {
    let found = el;
    let cur = el.parentElement;
    while (cur) {
      if (cur.matches(sel)) found = cur;
      cur = cur.parentElement;
    }
    return found;
  }

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG']);

  /**
   * The text of a post: its text nodes joined with spaces, plus the alt text of
   * images (X draws emoji as images). Unlike innerText this is the same whether
   * the post is visible or hidden, and it never contains our own bar.
   */
  function postText(root) {
    const parts = [];
    let size = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1) {
          if (node.classList.contains('soai-bar') || SKIP_TAGS.has(node.tagName.toUpperCase())) return NodeFilter.FILTER_REJECT;
          return node.tagName === 'IMG' ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    for (let node = walker.nextNode(); node && size < 8000; node = walker.nextNode()) {
      if (node.nodeType === 3) {
        const v = node.nodeValue;
        if (v && v.trim()) { parts.push(v); size += v.length; }
      } else if (node.tagName === 'IMG' && node.alt) {
        parts.push(node.alt);
        size += node.alt.length;
      }
    }
    return parts.join(' ');
  }

  function textOf(el) {
    return el ? postText(el) : '';
  }

  const SITES = [
    {
      id: 'x',
      name: 'X (Twitter)',
      hosts: ['x.com', 'twitter.com', 'mobile.x.com', 'mobile.twitter.com'],
      items: [
        {
          // Timeline since late 2026: no data-testid any more; a post is a div with role=article
          // and a link to the post in data-href. A quoted post inside stays part of the outer one.
          sel: 'div[role="article"][data-href*="/status/"]',
          kind: 'post',
          target: (el) => outermost(el, 'div[role="article"][data-href*="/status/"]'),
        },
        {
          sel: 'article[data-testid="tweet"]',
          kind: 'post',
          target: (el) => el.closest('[data-testid="cellInnerDiv"]') || el,
          text: (el) => textOf(el),
        },
      ],
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      hosts: ['www.linkedin.com', 'linkedin.com'],
      items: [
        {
          // Feed since late 2026: generated class names; the card is a listitem with a componentkey,
          // and the post text (also the part behind "…more") is in expandable-text-box.
          sel: '[role="listitem"][componentkey^="update-card-focus"]',
          kind: 'post',
          text: (el) => {
            const boxes = el.querySelectorAll('[data-testid="expandable-text-box"]');
            return boxes.length ? [...boxes].map(textOf).join('\n') : textOf(el);
          },
        },
        {
          sel: 'div.feed-shared-update-v2, div[data-urn^="urn:li:activity"], div[data-id^="urn:li:activity"], div[data-urn^="urn:li:aggregate"]',
          kind: 'post',
          target: (el) => outermost(el, 'div.feed-shared-update-v2, div[data-urn^="urn:li:activity"], div[data-id^="urn:li:activity"], div[data-urn^="urn:li:aggregate"]'),
        },
        {
          sel: 'article.comments-comment-entity, article.comments-comment-item',
          kind: 'comment',
          target: (el) => el.querySelector('.comments-comment-item__main-content, .comments-comment-entity__content') || el,
          placement: 'sibling',
        },
      ],
    },
    {
      id: 'reddit',
      name: 'Reddit',
      hosts: ['www.reddit.com', 'reddit.com', 'new.reddit.com', 'sh.reddit.com', 'old.reddit.com'],
      items: [
        {
          sel: 'shreddit-post',
          kind: 'post',
          target: (el) => el.closest('article') || el,
          text: (el) => `${el.getAttribute('post-title') || ''}\n${el.getAttribute('subreddit-prefixed-name') || ''}\n${textOf(el)}`,
        },
        {
          // search results: one row per post with title, community and snippet
          sel: '[data-testid="search-post-with-content-preview"]',
          kind: 'post',
        },
        {
          // old.reddit.com
          sel: 'div.thing.link',
          kind: 'post',
          text: (el) => textOf(el.querySelector('.entry') || el),
        },
        {
          sel: 'shreddit-comment',
          kind: 'comment',
          target: (el) => el.querySelector(':scope > [slot="comment"]') || el,
          placement: 'sibling',
        },
        {
          sel: 'div.thing.comment',
          kind: 'comment',
          target: (el) => el.querySelector(':scope > .entry .usertext-body') || el,
          placement: 'sibling',
        },
      ],
    },
    {
      id: 'facebook',
      name: 'Facebook',
      hosts: ['www.facebook.com', 'facebook.com', 'web.facebook.com', 'm.facebook.com'],
      items: [
        {
          sel: 'div[aria-posinset], div[data-pagelet^="FeedUnit"]',
          kind: 'post',
          target: (el) => outermost(el, 'div[aria-posinset], div[data-pagelet^="FeedUnit"]'),
        },
      ],
    },
    {
      id: 'youtube',
      name: 'YouTube',
      hosts: ['www.youtube.com', 'youtube.com', 'm.youtube.com'],
      items: [
        {
          sel: [
            'ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-compact-video-renderer',
            'ytd-grid-video-renderer', 'ytd-reel-item-renderer', 'ytd-playlist-renderer',
            'ytd-radio-renderer', 'yt-lockup-view-model', 'ytm-shorts-lockup-view-model',
            'ytd-post-renderer', 'ytd-backstage-post-thread-renderer',
            'ytm-video-with-context-renderer', 'ytm-compact-video-renderer',
          ].join(', '),
          kind: 'post',
          target: (el) => el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-reel-item-renderer') || el,
        },
        {
          sel: 'ytd-comment-view-model, ytd-comment-renderer',
          kind: 'comment',
          target: (el) => el.querySelector('#content-text') || el,
          placement: 'sibling',
        },
      ],
    },
    {
      id: 'instagram',
      name: 'Instagram',
      hosts: ['www.instagram.com', 'instagram.com'],
      items: [{ sel: 'article', kind: 'post', target: (el) => outermost(el, 'article') }],
    },
    {
      id: 'threads',
      name: 'Threads',
      hosts: ['www.threads.net', 'threads.net', 'www.threads.com', 'threads.com'],
      items: [
        {
          sel: 'div[data-pressable-container="true"]',
          kind: 'post',
          target: (el) => outermost(el, 'div[data-pressable-container="true"]'),
        },
      ],
    },
    {
      id: 'bluesky',
      name: 'Bluesky',
      hosts: ['bsky.app'],
      items: [
        {
          sel: '[data-testid^="feedItem-by-"], [data-testid^="postThreadItem-by-"]',
          kind: 'post',
        },
      ],
    },
    {
      id: 'hackernews',
      name: 'Hacker News',
      hosts: ['news.ycombinator.com'],
      items: [
        {
          sel: 'tr.athing:not(.comtr)',
          kind: 'post',
          placement: 'inner',
          barTag: 'td',
          extra: (el) => {
            const rows = [];
            const sub = el.nextElementSibling;
            if (sub && !sub.classList.contains('athing')) {
              rows.push(sub);
              const spacer = sub.nextElementSibling;
              if (spacer && spacer.classList.contains('spacer')) rows.push(spacer);
            }
            return rows;
          },
        },
        {
          sel: 'tr.athing.comtr',
          kind: 'comment',
          target: (el) => el.querySelector('.commtext') || el,
          placement: 'sibling',
        },
      ],
    },
  ];

  /** @param {string} hostname */
  function siteFor(hostname) {
    const host = String(hostname || '').toLowerCase();
    return SITES.find((s) => s.hosts.includes(host)) || null;
  }

  const api = { SITES, siteFor, outermost, postText };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SOAI = Object.assign(root.SOAI || {}, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
