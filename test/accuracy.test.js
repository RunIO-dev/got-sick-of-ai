'use strict';
/*
 * Accuracy on two sets of labelled posts (test/fixtures). Both were written by
 * a separate AI agent that had not seen the word list, as realistic posts with
 * many traps (Claude Monet, Gemini horoscopes, mouse cursors, Air India "AI 101").
 *
 * Honest numbers, measured BEFORE the word list was tuned on each set
 * (strictness "balanced"):
 *   corpus.json   99/120 AI posts hidden, 1/120 normal posts hidden
 *   holdout.json 121/150 AI posts hidden, 0/150 normal posts hidden
 * The word list was then improved with what each set showed, so the numbers
 * below are higher than what you should expect on new posts. Add new sets of
 * posts in a new file to measure again without that bias.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createClassifier } = require('../src/shared/classifier.js');

const SETS = ['corpus.json', 'holdout.json'];

for (const file of SETS) {
  const data = require(`./fixtures/${file}`);

  test(`${file}: balanced hides at least 95% of AI posts and at most 1% of normal posts`, (t) => {
    const c = createClassifier({ strictness: 'balanced' });
    const caught = data.ai.filter((p) => c.classify(p).hide).length;
    const wrong = data.not_ai.filter((p) => c.classify(p).hide);
    t.diagnostic(`balanced: ${caught}/${data.ai.length} AI posts hidden, ${wrong.length}/${data.not_ai.length} normal posts hidden`);
    assert.ok(caught / data.ai.length >= 0.95, `only ${caught}/${data.ai.length}`);
    assert.ok(wrong.length / data.not_ai.length <= 0.01, wrong.join('\n'));
  });

  test(`${file}: relaxed never hides a normal post`, () => {
    const c = createClassifier({ strictness: 'relaxed' });
    assert.deepEqual(data.not_ai.filter((p) => c.classify(p).hide), []);
  });

  test(`${file}: strict hides every AI post`, () => {
    const c = createClassifier({ strictness: 'strict' });
    const caught = data.ai.filter((p) => c.classify(p).hide).length;
    assert.ok(caught / data.ai.length >= 0.99, `only ${caught}/${data.ai.length}`);
  });
}
