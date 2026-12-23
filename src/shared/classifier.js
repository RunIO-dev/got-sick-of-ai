/*
 * Decides whether a piece of text is about AI.
 *
 * score = sum over matched terms of: weight + 25% of the weight for each extra
 * occurrence (at most two extra). Terms of one group count once.
 * The post is hidden when score >= threshold of the strictness.
 * "Always hide" terms of the user hide the post at once; "never hide" terms
 * win over everything.
 */
(function (root) {
  'use strict';

  const SOAI = typeof module !== 'undefined' && module.exports
    ? require('./terms.js')
    : root.SOAI;

  const THRESHOLDS = { strict: 1, balanced: 2, relaxed: 3 };
  const MAX_TEXT = 6000;
  const AMBIGUOUS_IN_CONTEXT = 2;
  const BEFORE = '(?<![\\p{L}\\p{N}_])';
  const AFTER = '(?![\\p{L}\\p{N}_])';

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function compileTerm(t) {
    const body = t.bound === false ? `(?:${t.src})` : `${BEFORE}(?:${t.src})${AFTER}`;
    return new RegExp(body, t.cs ? 'gu' : 'giu');
  }

  /**
   * A quantified group that itself contains a quantifier or "|", such as
   * (a+)+ or (a|ab)*, can take minutes on one post (catastrophic backtracking)
   * and freeze the tab. Such patterns are refused. Conservative on purpose.
   * @param {string} source
   * @returns {string|null} why it is refused, or null
   */
  function unsafeRegex(source) {
    const stack = [];
    for (let i = 0; i < source.length; i++) {
      const c = source[i];
      if (c === '\\') { i++; continue; }
      if (c === '[') {
        // skip a character class
        for (i++; i < source.length && source[i] !== ']'; i++) if (source[i] === '\\') i++;
        continue;
      }
      if (c === '(') { stack.push({ risky: false }); continue; }
      if (c === ')') {
        const group = stack.pop() || { risky: false };
        const next = source[i + 1];
        const quantified = next === '+' || next === '*' || next === '{';
        if (quantified && group.risky) return 'a repeated group contains a repetition or "|" (this can freeze the browser); simplify it';
        if (stack.length && (group.risky || quantified)) stack[stack.length - 1].risky = true;
        continue;
      }
      if ((c === '+' || c === '*' || c === '{' || c === '|') && stack.length) stack[stack.length - 1].risky = true;
    }
    return null;
  }

  /**
   * Parses the user's own lines. A line "/pattern/flags" is a regular
   * expression, any other line is a word or phrase (case-insensitive, whole words).
   * Empty lines and lines starting with "#" are ignored.
   * @param {string[]|string} lines
   * @returns {{terms: {label: string, re: RegExp}[], errors: {line: string, message: string}[]}}
   */
  function parseUserTerms(lines) {
    const list = Array.isArray(lines) ? lines : String(lines || '').split('\n');
    const terms = [];
    const errors = [];
    for (const raw of list) {
      const line = String(raw).trim();
      if (!line || line.startsWith('#')) continue;
      // "/r/artificial" has letters after the last slash that are no flags: a plain word
      const m = line.match(/^\/(.+)\/([gimsuy]*)$/);
      try {
        if (m) {
          const problem = unsafeRegex(m[1]);
          if (problem) throw new Error(problem);
          // g and y would make test() remember where it stopped: drop them
          const flags = new Set(m[2].replace(/[gy]/g, '').split(''));
          flags.add('u');
          const re = new RegExp(m[1], [...flags].join(''));
          if (re.test('')) throw new Error('it matches empty text, so it would hide every post');
          terms.push({ label: line, re });
        } else {
          terms.push({ label: line, re: new RegExp(`${BEFORE}${escapeRegExp(line)}${AFTER}`, 'iu') });
        }
      } catch (e) {
        errors.push({ line, message: e instanceof Error ? e.message : String(e) });
      }
    }
    return { terms, errors };
  }

  function normalize(text) {
    return String(text || '')
      .slice(0, MAX_TEXT)
      .normalize('NFKC')
      // zero-width characters are used to dodge filters
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/\s+/g, ' ');
  }

  /**
   * @param {{strictness?: string, categories?: Record<string, boolean>, blockTerms?: string[], allowTerms?: string[], threshold?: number}} options
   */
  function createClassifier(options = {}) {
    const categories = options.categories || {};
    const threshold = typeof options.threshold === 'number'
      ? options.threshold
      : (THRESHOLDS[options.strictness] || THRESHOLDS.balanced);

    const terms = SOAI.TERMS
      .filter((t) => categories[t.cat] !== false)
      .map((t) => ({ ...t, re: compileTerm(t) }));
    const block = parseUserTerms(options.blockTerms || []).terms;
    const allow = parseUserTerms(options.allowTerms || []).terms;

    /**
     * @param {string} input
     * @returns {{hide: boolean, score: number, threshold: number, reason: 'allowed'|'blocked'|'score'|null, matches: {id: string, label: string, weight: number, count: number}[]}}
     */
    function classify(input) {
      const text = normalize(input);
      const result = { hide: false, score: 0, threshold, reason: null, matches: [] };
      if (!text.trim()) return result;

      const allowed = allow.find((a) => a.re.test(text));
      if (allowed) {
        result.reason = 'allowed';
        result.matches.push({ id: 'allow', label: allowed.label, weight: 0, count: 1 });
        return result;
      }

      const blocked = block.find((b) => b.re.test(text));
      if (blocked) {
        result.hide = true;
        result.reason = 'blocked';
        result.score = Infinity;
        result.matches.push({ id: 'block', label: blocked.label, weight: Infinity, count: 1 });
        return result;
      }

      const byGroup = new Map();
      for (const t of terms) {
        t.re.lastIndex = 0;
        let count = 0;
        while (count < 3 && t.re.exec(text)) count++;
        if (!count) continue;
        const weight = t.w + t.w * 0.25 * (count - 1);
        const key = t.group || t.id;
        const prev = byGroup.get(key);
        if (!prev || weight > prev.weight) {
          byGroup.set(key, { id: t.id, label: t.label, weight, count, ambiguous: !!t.ambiguous });
        }
      }

      // An ambiguous name ("Claude", "Gemini") next to a clear AI term is
      // the AI product, not the painter or the zodiac sign: count it in full.
      if ([...byGroup.values()].some((m) => !m.ambiguous)) {
        for (const m of byGroup.values()) {
          if (m.ambiguous) m.weight = Math.max(m.weight, AMBIGUOUS_IN_CONTEXT);
        }
      }

      result.matches = [...byGroup.values()]
        .sort((a, b) => b.weight - a.weight)
        .map(({ ambiguous, ...m }) => m);
      result.score = Math.round(result.matches.reduce((s, m) => s + m.weight, 0) * 100) / 100;
      if (result.score >= threshold) {
        result.hide = true;
        result.reason = 'score';
      }
      return result;
    }

    return { classify, threshold };
  }

  const api = { createClassifier, parseUserTerms, unsafeRegex, normalize, THRESHOLDS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ...api, ...SOAI };
  } else {
    root.SOAI = Object.assign(root.SOAI || {}, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
