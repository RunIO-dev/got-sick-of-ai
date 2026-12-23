'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createClassifier, parseUserTerms, TERMS, CATEGORIES } = require('../src/shared/classifier.js');

const balanced = createClassifier({ strictness: 'balanced' });

// Posts that are about AI: hidden with the default ("balanced") settings.
const AI_POSTS = [
  'I asked ChatGPT to plan my week and honestly it did better than me.',
  'Claude Code just refactored my whole repo in 10 minutes. Wild.',
  'OpenAI announced a new model today, here is what you need to know 🧵',
  'Anthropic released Claude Opus 4.5 and the benchmarks are insane',
  'Gemini 2.5 Pro vs GPT-5: which one should you use for coding?',
  'AI will replace developers in 2 years. Change my mind.',
  'Stop using Google. Use Perplexity AI instead.',
  'We fine-tuned Llama 3 70B on our support tickets.',
  'Running Qwen3 locally with Ollama on my laptop',
  'DeepSeek-R1 is open source and beats o1 on math',
  'o3-mini is now available for free users',
  'Sonnet 4.5 is my daily driver now',
  'Is vibe coding the future or a fad?',
  '5 prompt engineering tricks nobody tells you about',
  'Made this with Midjourney --ar 16:9 --v 6',
  'Comment "PROMPT" below and I\'ll send you the whole list',
  'GitHub Copilot wrote 40% of my code this year',
  'LLMs hallucinate. Here is how to stop it.',
  'Die KI-Revolution ist da: was künstliche Intelligenz für deinen Job bedeutet',
  'كيف يغير الذكاء الاصطناعي سوق العمل في 2026',
  'جربت شات جي بي تي في كتابة السيرة الذاتية',
  'L\'intelligence artificielle va changer l\'école',
  'New #genai tools I tested this week',
  'Phi-4 is surprisingly good for a small model',
  'Generated the whole music video with Veo 3 and Suno v4',
  'FLUX.1 Kontext is out and it edits images from text',
  'Kimi K2 tops SWE-bench among open models',
  'Mistral AI launched Le Chat Pro',
  'Google DeepMind just solved another protein problem',
  'Nano Banana is the best image editor I have used',
  'Microsoft Copilot+ PCs ship with an NPU',
  'The A.I. bubble is about to pop',
  'Hugging Face now hosts more than 2 million models',
  'I built a SaaS in a weekend with Cursor AI and no code at all',
];

// Posts that are not about AI: never hidden with the default settings.
const NORMAL_POSTS = [
  'Claude Monet painted the water lilies over thirty years.',
  'Gemini horoscope for today: be patient with your family.',
  'Move the cursor to the top left corner and click save.',
  'She said the main issue was the train delay again.',
  'Air India flight AI 101 was delayed by three hours.',
  'The mistral wind blew all night in Provence.',
  'Beethoven\'s Opus 131 is my favourite string quartet.',
  'The golden ratio phi is about 1.618.',
  'This flux capacitor is what makes time travel possible.',
  'Our team shipped the new checkout page today 🎉',
  'Grandma\'s apple pie recipe: 6 apples, butter, sugar, cinnamon.',
  'Paris in December is cold but beautiful.',
  'Llamas and alpacas are not the same animal.',
  'I love the Sora restaurant in town, best sushi.',
  'Mailchimp sent our newsletter to 3,000 subscribers.',
  'Kimi Räikkönen won in Melbourne.',
  'Our model railway club meets on Tuesday.',
  'The judge will prompt the jury to decide by Friday.',
  'Iowa (IA) caucus results are in.',
  'Reading Tolkien again this winter.',
  'Codex Sinaiticus is one of the oldest Bibles.',
  'Phi Beta Kappa invited her to join.',
  'Whisper softly, the baby is asleep.',
  'Kling Klang is the studio of Kraftwerk.',
  'In Arabic, كلمة "كلود" can be a name.',
];

test('hides every AI post with the default settings', () => {
  const missed = AI_POSTS.filter((p) => !balanced.classify(p).hide);
  assert.deepEqual(missed, []);
});

test('keeps every normal post with the default settings', () => {
  const wrong = NORMAL_POSTS
    .map((p) => ({ p, r: balanced.classify(p) }))
    .filter(({ r }) => r.hide)
    .map(({ p, r }) => `${p}  →  ${r.matches.map((m) => m.label).join(', ')}`);
  assert.deepEqual(wrong, []);
});

test('relaxed keeps a single weak mention, strict hides it', () => {
  const text = 'Gemini is my zodiac sign and Claude is my cat.';
  assert.equal(createClassifier({ strictness: 'relaxed' }).classify(text).hide, false);
  assert.equal(createClassifier({ strictness: 'strict' }).classify(text).hide, true);
});

test('relaxed still hides a post full of AI words', () => {
  const r = createClassifier({ strictness: 'relaxed' }).classify('ChatGPT vs Claude vs Gemini: which AI is best?');
  assert.equal(r.hide, true);
});

test('"AI" is case-sensitive and a whole word', () => {
  assert.equal(balanced.classify('AI is everywhere').hide, true);
  assert.equal(balanced.classify('AI-powered toaster').hide, true);
  assert.equal(balanced.classify('I said hi to Kai').hide, false);
  assert.equal(balanced.classify('MAIL and TRAIN').hide, false);
});

test('terms of one group count once', () => {
  const r = balanced.classify('Claude Code');
  assert.equal(r.matches.filter((m) => m.label.startsWith('Claude')).length, 1);
  assert.equal(r.score, 2);
});

test('zero-width characters do not dodge the filter', () => {
  assert.equal(balanced.classify('Chat\u200BGPT is great').hide, true);
});

test('switching a category off removes its terms', () => {
  const c = createClassifier({ categories: { products: false } });
  assert.equal(c.classify('I asked ChatGPT').hide, false);
  assert.equal(c.classify('I asked an AI').hide, true);
});

test('the model category can be switched off on its own', () => {
  const c = createClassifier({ categories: { models: false } });
  assert.equal(c.classify('Sonnet 4.5 is my daily driver').hide, false);
});

test('user "never hide" words win over everything', () => {
  const c = createClassifier({ allowTerms: ['Claude Monet'] });
  const r = c.classify('Claude Monet as AI art with ChatGPT');
  assert.equal(r.hide, false);
  assert.equal(r.reason, 'allowed');
});

test('user "always hide" words hide at once, even when relaxed', () => {
  const c = createClassifier({ strictness: 'relaxed', blockTerms: ['automation agency'] });
  const r = c.classify('We are an Automation Agency for dentists');
  assert.equal(r.hide, true);
  assert.equal(r.reason, 'blocked');
});

test('user words are whole words', () => {
  const c = createClassifier({ blockTerms: ['bot'] });
  assert.equal(c.classify('the robot cleaned the floor').hide, false);
  assert.equal(c.classify('this bot is annoying').hide, true);
});

test('user regular expressions work and broken ones are reported', () => {
  const { terms, errors } = parseUserTerms(['/n8n|zapier/i', '/([/', '# a note', '', 'plain words']);
  assert.equal(terms.length, 2);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, '/([/');
  assert.equal(createClassifier({ blockTerms: ['/n8n|zapier/i'] }).classify('My N8N workflow').hide, true);
});

test('user regex with the g flag still matches every post', () => {
  const c = createClassifier({ blockTerms: ['/foo/g'] });
  assert.equal(c.classify('foo one').hide, true);
  assert.equal(c.classify('foo two').hide, true);
});

test('empty text is never hidden', () => {
  assert.equal(balanced.classify('').hide, false);
  assert.equal(balanced.classify(null).hide, false);
});

test('every term compiles, has a known category and a unique id', () => {
  const ids = new Set();
  for (const t of TERMS) {
    assert.ok(CATEGORIES[t.cat], `${t.id}: unknown category ${t.cat}`);
    assert.ok(!ids.has(t.id), `duplicate id ${t.id}`);
    ids.add(t.id);
    assert.doesNotThrow(() => new RegExp(t.src, 'u'), t.id);
  }
});

test('a long post is judged quickly', () => {
  const text = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(200);
  const start = process.hrtime.bigint();
  for (let i = 0; i < 100; i++) balanced.classify(text);
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / 100;
  assert.ok(ms < 20, `took ${ms.toFixed(2)} ms per post`);
});

test('dangerous user regexes are refused instead of freezing the tab', () => {
  for (const bad of ['/(a+)+$/', '/(a|aa)*b/', '/((ab)*)+/', '/(x{2,})*$/']) {
    const { terms, errors } = parseUserTerms([bad]);
    assert.equal(terms.length, 0, bad);
    assert.match(errors[0].message, /freeze/, bad);
  }
  const start = Date.now();
  createClassifier({ blockTerms: ['/(a+)+$/'] }).classify(`${'a'.repeat(5000)}b`);
  assert.ok(Date.now() - start < 1000);
});

test('normal user regexes are still allowed', () => {
  for (const good of ['/n8n|zapier/i', '/(?:auto)?gpt\\d+/i', '/\\b(ai|ml) tools?\\b/i', '/[a-z]+bot/']) {
    assert.equal(parseUserTerms([good]).errors.length, 0, good);
  }
});

test('a user regex that matches empty text is refused', () => {
  const { errors } = parseUserTerms(['/a*/']);
  assert.match(errors[0].message, /every post/);
});

test('"/r/artificial" is a word, not a broken regex', () => {
  const { terms, errors } = parseUserTerms(['/r/artificial']);
  assert.equal(errors.length, 0);
  assert.equal(createClassifier({ blockTerms: ['/r/artificial'] }).classify('posted in /r/artificial').hide, true);
});
