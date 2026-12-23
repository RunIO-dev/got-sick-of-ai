/*
 * The built-in word list.
 *
 * Each term has a weight. A post is hidden when the weights of the terms it
 * contains add up to the threshold of the chosen strictness (see classifier.js).
 *   STRONG (2): on its own it means the post is about AI ("ChatGPT", "LLM").
 *   MEDIUM (1): often AI, but also a normal word or name ("Claude", "Gemini").
 *   WEAK (0.5): only counts together with other terms ("game changer", "prompt").
 *
 * Fields:
 *   id      unique id, shown in the "why was this hidden" label
 *   label   human-readable name of what matched
 *   cat     category, can be switched off in the options
 *   src     RegExp source
 *   cs      true = case-sensitive (used for short words like "AI", "LLM", "KI")
 *   bound   false = no word boundary around the term (Arabic prefixes such as "بال")
 *   group   terms in one group count once, with the highest weight that matched
 */
(function (root) {
  'use strict';

  const STRONG = 2;
  const MEDIUM = 1;
  const WEAK = 0.5;

  const CATEGORIES = {
    products: {
      label: 'AI companies and products',
      description: 'ChatGPT, Claude, Gemini, Copilot, OpenAI, Anthropic, Midjourney, DeepSeek and more.',
    },
    models: {
      label: 'AI model names',
      description: 'GPT-4o, o3, Claude Opus / Sonnet / Haiku, Gemini 2.5, Gemma, Llama 4, Phi-4, DeepSeek-R1, Qwen3, Kimi K2, Veo, Flux, Suno and more. Ambiguous names ("Opus", "Phi", "Flux") only count with a version number or AI context.',
    },
    general: {
      label: 'General AI words',
      description: 'AI, LLM, machine learning, AGI, vibe coding, prompt engineering, also in German, French, Spanish, Portuguese, Turkish and Arabic.',
    },
    hype: {
      label: 'Hype and engagement bait',
      description: '"This changes everything", "you are falling behind", "comment PROMPT below". Weak on its own: only adds to other matches.',
    },
    art: {
      label: 'AI images and video',
      description: 'Midjourney parameters, "prompt:" captions, AI art hashtags.',
    },
  };

  const TERMS = [
    // ---- products ----------------------------------------------------------
    { id: 'chatgpt', label: 'ChatGPT', cat: 'products', w: STRONG, src: 'chat\\s?gpt' },
    { id: 'openai', label: 'OpenAI', cat: 'products', w: STRONG, src: 'open\\s?ai' },
    { id: 'anthropic', label: 'Anthropic', cat: 'products', w: STRONG, src: 'anthropic' },
    { id: 'gpt', label: 'GPT', group: 'gpt', cat: 'products', w: STRONG, src: 'GPT(?:s|-?\\d(?:\\.\\d)?(?:o|-?mini|-?turbo)?)?' },
    { id: 'claude-ctx', label: 'Claude (AI)', cat: 'products', w: STRONG, group: 'claude', src: 'claude(?:\\s+(?:code|opus|sonnet|haiku|ai|desktop|pro|max|\\d(?:\\.\\d)?))|claude\\.ai' },
    { ambiguous: true, id: 'claude', label: 'Claude', cat: 'products', w: MEDIUM, group: 'claude', cs: true, src: 'Claude' },
    { id: 'gemini-ctx', label: 'Gemini (AI)', cat: 'products', w: STRONG, group: 'gemini', src: 'google\\s+gemini|gemini\\s+(?:\\d(?:\\.\\d)?|pro|ultra|nano|flash|advanced|ai|app|live)' },
    { ambiguous: true, id: 'gemini', label: 'Gemini', cat: 'products', w: MEDIUM, group: 'gemini', cs: true, src: 'Gemini' },
    { id: 'copilot-ctx', label: 'Copilot (AI)', cat: 'products', w: STRONG, group: 'copilot', src: '(?:github|microsoft|m365)\\s+copilot|copilot\\+?\\s*pcs?' },
    { ambiguous: true, id: 'copilot', label: 'Copilot', cat: 'products', w: MEDIUM, group: 'copilot', src: 'copilot' },
    { id: 'apple-intelligence', label: 'Apple Intelligence', cat: 'products', w: STRONG, src: 'apple\\s+intelligence' },
    { id: 'cursor-vs', label: 'Cursor (AI editor)', cat: 'products', w: STRONG, src: '(?:vs\\s?code|windsurf|copilot)\\s+(?:to|vs\\.?|or|and)\\s+cursor|cursor\\s+(?:vs\\.?|or|and)\\s+(?:vs\\s?code|windsurf|copilot|claude)' },
    { id: 'llama', label: 'Llama', group: 'llama', cat: 'products', w: STRONG, src: 'llama\\s?\\d(?:\\.\\d)?|meta\\s+ai' },
    { id: 'llama-cs', label: 'LLaMA', group: 'llama', cat: 'products', w: STRONG, cs: true, src: 'LLaMA' },
    { id: 'mistral', label: 'Mistral', group: 'mistral', cat: 'products', w: STRONG, src: 'mistral\\s+(?:ai|large|medium|small|\\d)|mixtral|le\\s+chat' },
    { id: 'deepseek', label: 'DeepSeek', group: 'deepseek', cat: 'products', w: STRONG, src: 'deep\\s?seek' },
    { id: 'perplexity-ctx', label: 'Perplexity (AI)', cat: 'products', w: STRONG, group: 'perplexity', src: 'perplexity\\s+(?:ai|pro|comet)' },
    { ambiguous: true, id: 'perplexity', label: 'Perplexity', cat: 'products', w: MEDIUM, group: 'perplexity', cs: true, src: 'Perplexity' },
    { ambiguous: true, id: 'grok', label: 'Grok', group: 'grok', cat: 'products', w: MEDIUM, cs: true, src: 'Grok(?:\\s?\\d)?' },
    { id: 'xai', label: 'xAI', cat: 'products', w: STRONG, cs: true, src: 'xAI' },
    { id: 'midjourney', label: 'Midjourney', cat: 'products', w: STRONG, src: 'mid\\s?journey' },
    { id: 'dalle', label: 'DALL-E', cat: 'products', w: STRONG, src: 'dall[-·\\s]?e(?:\\s?\\d)?' },
    { id: 'stable-diffusion', label: 'Stable Diffusion', cat: 'products', w: STRONG, src: 'stable\\s+diffusion|sdxl' },
    { ambiguous: true, id: 'sora', label: 'Sora', cat: 'products', w: MEDIUM, cs: true, src: 'Sora(?:\\s?2)?' },
    { id: 'huggingface', label: 'Hugging Face', cat: 'products', w: STRONG, src: 'hugging\\s?face' },
    { id: 'notebooklm', label: 'NotebookLM', cat: 'products', w: STRONG, src: 'notebook\\s?lm' },
    { id: 'cursor-ctx', label: 'Cursor (AI editor)', cat: 'products', w: STRONG, src: 'cursor\\s+(?:ai|ide|editor|agent)' },
    { id: 'bard', label: 'Bard', cat: 'products', w: MEDIUM, cs: true, src: 'Google Bard' },
    { id: 'character-ai', label: 'Character.AI', cat: 'products', w: STRONG, src: 'character\\.ai' },
    { id: 'elevenlabs', label: 'ElevenLabs', cat: 'products', w: STRONG, src: 'eleven\\s?labs' },
    { id: 'qwen', label: 'Qwen', group: 'qwen', cat: 'products', w: STRONG, src: 'qwen\\d*' },
    { id: 'ollama', label: 'Ollama', cat: 'products', w: STRONG, src: 'ollama' },
    { id: 'langchain', label: 'LangChain', cat: 'products', w: STRONG, src: 'lang\\s?(?:chain|graph)' },
    { ambiguous: true, id: 'codex', label: 'Codex', cat: 'products', w: MEDIUM, cs: true, src: 'Codex' },
    { id: 'mcp', label: 'MCP', group: 'mcp', cat: 'products', w: MEDIUM, cs: true, src: 'MCP' },
    { id: 'mcp-server', label: 'MCP server', group: 'mcp', cat: 'products', w: STRONG, src: 'mcp\\s+servers?|model\\s+context\\s+protocol' },

    // ---- models ------------------------------------------------------------
    // Version-number rules: a bare "Opus", "Phi" or "Flux" is a normal word, so
    // these only match with a version, a size ("70B") or the maker's name.
    { id: 'm-openai-o', label: 'OpenAI o-series (o1, o3, o4-mini)', cat: 'models', w: STRONG, cs: true, src: 'o[134](?:-(?:mini|pro|preview|high))+|o[134]\\s+(?:mini|pro|preview|model)|OpenAI\\s+o\\d' },
    { id: 'm-gpt-oss', label: 'gpt-oss', group: 'gpt', cat: 'models', w: STRONG, src: 'gpt-?oss(?:-\\d+b)?' },
    { id: 'm-claude-family', label: 'Claude model (Opus / Sonnet / Haiku)', group: 'claude', cat: 'models', w: STRONG, src: '(?:opus|sonnet|haiku)\\s+\\d(?:\\.\\d)?|claude[-\\s]\\d(?:[.-]\\d)?[-\\s](?:opus|sonnet|haiku)|claude-(?:opus|sonnet|haiku)(?:-\\d[\\w.-]*)?' },
    { id: 'm-gemini-version', label: 'Gemini model', group: 'gemini', cat: 'models', w: STRONG, src: 'gemini[-\\s]\\d(?:\\.\\d)?(?:[-\\s](?:pro|flash|ultra|nano|lite))?' },
    { id: 'm-gemma', label: 'Gemma', cat: 'models', w: STRONG, src: 'gemma\\s?\\d(?:n)?|gemma-\\w+' },
    { id: 'm-nano-banana', label: 'Nano Banana', cat: 'models', w: STRONG, src: 'nano\\s+banana' },
    { id: 'm-imagen-veo', label: 'Imagen / Veo', cat: 'models', w: STRONG, src: '(?:imagen|veo)\\s?\\d(?:\\.\\d)?|google\\s+(?:imagen|veo)' },
    { id: 'm-llama-version', label: 'Llama model', group: 'llama', cat: 'models', w: STRONG, src: 'llama[-\\s]?\\d(?:\\.\\d)?(?:[-\\s](?:\\d+b|scout|maverick|behemoth|instruct))?|code\\s?llama' },
    { id: 'm-phi', label: 'Phi (Microsoft)', cat: 'models', w: STRONG, src: 'phi-\\d(?:\\.\\d)?(?:-(?:mini|medium|small|vision|reasoning))?' },
    { id: 'm-deepseek-version', label: 'DeepSeek model', group: 'deepseek', cat: 'models', w: STRONG, src: 'deepseek[-\\s]?(?:r\\d|v\\d(?:\\.\\d)?|coder)|R1-Zero' },
    { id: 'm-qwen-version', label: 'Qwen model', group: 'qwen', cat: 'models', w: STRONG, src: 'qwen\\s?\\d(?:\\.\\d)?(?:-\\w+)?|qwq' },
    { id: 'm-kimi', label: 'Kimi', cat: 'models', w: STRONG, src: 'kimi[-\\s]k\\d|kimi\\s+ai|moonshot\\s+ai' },
    { id: 'm-glm', label: 'GLM', cat: 'models', w: STRONG, cs: true, src: 'GLM-\\d(?:\\.\\d)?\\w*|Zhipu' },
    { id: 'm-minimax', label: 'MiniMax', cat: 'models', w: STRONG, src: 'minimax[-\\s]?(?:m\\d|ai|\\d)' },
    { id: 'm-mistral-models', label: 'Mistral model', group: 'mistral', cat: 'models', w: STRONG, src: '(?:codestral|devstral|magistral|ministral|pixtral)(?:\\s?\\d+)?' },
    { id: 'm-grok-version', label: 'Grok model', group: 'grok', cat: 'models', w: STRONG, src: 'grok[-\\s]\\d(?:\\.\\d)?(?:[-\\s](?:heavy|mini|fast))?|grok\\s+imagine' },
    { id: 'm-cohere', label: 'Cohere Command', cat: 'models', w: STRONG, src: 'command[-\\s]r\\+?|command\\s+a\\b|cohere\\s+(?:ai|command|aya)' },
    { id: 'm-nemotron', label: 'Nemotron', cat: 'models', w: STRONG, src: 'nemotron' },
    { id: 'm-flux', label: 'FLUX (image model)', cat: 'models', w: STRONG, src: 'flux\\.\\d|flux\\s+(?:\\.1|1(?:\\.1)?|kontext|pro|dev|schnell)|black\\s+forest\\s+labs' },
    { id: 'm-video', label: 'AI video model', cat: 'models', w: STRONG, src: '(?:runway\\s+gen-?\\d|kling\\s?(?:ai|\\d)|pika\\s+(?:labs|\\d)|hailuo|seedance|hunyuan|wan\\s?2\\.\\d|luma\\s+(?:ai|dream\\s?machine|ray\\s?\\d))' },
    { id: 'm-music', label: 'AI music model', cat: 'models', w: STRONG, src: 'suno\\s+(?:ai|v\\d(?:\\.\\d)?)|udio(?:\\s+ai)?' },
    { id: 'm-whisper', label: 'Whisper (OpenAI)', cat: 'models', w: STRONG, src: '(?:openai\\s+)?whisper(?:\\s+(?:large|v\\d|model)|-large)' },
    { id: 'm-labs', label: 'AI lab', cat: 'models', w: STRONG, src: '(?:google\\s+)?deepmind|meta\\s+(?:fair|superintelligence)|safe\\s+superintelligence' },
    // Generic shape of a model id: "something-70B", "-instruct", "8x7B"
    { id: 'm-size', label: 'model size (7B, 70B …)', cat: 'models', w: STRONG, src: '\\d+(?:\\.\\d+)?b[-\\s](?:instruct|chat|base|params|parameters|model)|\\d+x\\d+b|\\d{1,4}b\\s+(?:parameter|param)s?' },
    { id: 'm-benchmark', label: 'AI benchmark', cat: 'models', w: MEDIUM, src: 'swe-bench|mmlu|humaneval|arc-agi|lmarena|chatbot\\s+arena|humanity(?:\'|’)s\\s+last\\s+exam' },

    // ---- general -----------------------------------------------------------
    { id: 'ai', label: 'AI', group: 'ai', cat: 'general', w: STRONG, cs: true, src: '(?<!(?:flight|Flight|FLIGHT)\\s)AIs?(?!\\s?\\d{3,4}(?![\\p{L}\\p{N}]))|A\\.I\\.|(?:Gen|gen)AI' },
    // flight codes such as "AI 101" (Air India) are left alone,
    // lowercase "ai" is a word in Italian and Portuguese, so only with English around it
    { id: 'ai-lower', label: 'AI', group: 'ai', cat: 'general', w: STRONG, src: '(?:the|an|no|new|more|gen|generative|open|using|use|with|of)\\s+ai(?=\\s|$|[.,!?:;)])|ai\\s+(?:is|will|can|bros?|tools?|posts?|agents?|models?|art|slop|generated|hype|bubble|companies|startups?|features?|chat|assistants?|apps?)' },
    { id: 'ai-hashtag-cs', label: '#AI…', cat: 'general', w: STRONG, cs: true, bound: false, src: '#(?:AI|GenAI|KI|IA)(?:\\p{Lu}\\p{L}*)?(?![\\p{L}\\p{N}_])' },
    // "asked Claude to …", "Copilot reviewed my …": the name is used as an AI tool
    { id: 'ai-usage', label: 'used as an AI tool', cat: 'general', w: STRONG, src: '(?:asked|ask|asking|told|let|prompted|using|used|demandé\\s+à|pregunté\\s+a|gefragt)\\s+(?:an?\\s+|the\\s+|une?\\s+|einer?\\s+)?(?:chatbot|ai|ki|ia|llm)(?![\\p{L}\\p{N}_])|(?:the\\s+)?chatbot\\s+(?:just\\s+|then\\s+|also\\s+)?(?:wrote|generated|made|created|told|said|answered|hallucinated|suggested|refused)' },
    { id: 'product-usage', label: 'AI product used as a tool', cat: 'products', w: STRONG, src: '(?:asked|ask|asking|told|let|prompted|using|demandé\\s+à|pregunté\\s+a|gefragt)\\s+(?:claude|gemini|copilot|perplexity|grok|sora|chatgpt|gpt|suno|codex)(?![\\p{L}\\p{N}_])|(?:claude|gemini|copilot|perplexity|grok|sora|chatgpt|suno|codex)\\s+(?:just\\s+|then\\s+|also\\s+)?(?:wrote|writes|generated|generates|made|makes|created|told|tells|answered|reviewed|summari[sz]ed|summari[sz]es|hallucinated|suggested|fixed|keeps\\s+(?:saying|telling|giving|making)|refused|is\\s+replacing|is\\s+(?:surprisingly\\s+)?good\\s+at|refactored|refactors|autocompleted|debugged|coded|explained|called\\s+me)|(?:agents?|bots?|apps?|tools?|workflows?)\\s+(?:with|on|using)\\s+(?:claude|gemini|copilot|grok|codex)(?![\\p{L}\\p{N}_])' },
    { id: 'model-kinds', label: 'AI model types', cat: 'general', w: STRONG, src: '(?:language|reasoning|frontier|foundation|diffusion|text-to-(?:image|video|speech|music)|image\\s+generation|video\\s+generation|open[-\\s]weights?)\\s+models?|test[-\\s]time\\s+compute|scaling\\s+laws|sprachmodell(?:e|en)?' },
    { id: 'the-model', label: '"the model keeps …"', cat: 'general', w: STRONG, src: '(?:the|this|my|our)\\s+(?:model|assistant|algorithm)\\s+(?:just\\s+|still\\s+|now\\s+)?(?:keeps\\s+(?:apologi[sz]ing|hallucinating|forgetting|making\\s+(?:things|stuff)\\s+up|refusing)|hallucinated|hallucinates|forgets|forgot|refused|refuses|apologi[sz]ed|got\\s+(?:a\\s+)?(?:lil|little)\\s+lazy|writing\\s+my|wrote\\s+my|writes\\s+my)' },
    { id: 'deepfake', label: 'deepfake', cat: 'general', w: STRONG, src: 'deep[-\\s]?fake[sd]?|deepfaked' },
    { id: 'ml-jargon', label: 'AI research words', cat: 'general', w: STRONG, src: 'rlhf|retrieval[-\\s]augmented|rag\\s+(?:pipeline|system|app|chatbot)s?|transformer\\s+architecture|attention\\s+is\\s+all\\s+you\\s+need|embeddings?\\s+models?|vector\\s+(?:database|db|store)s?' },
    { id: 'ai-people', label: 'AI leader', cat: 'products', w: STRONG, src: 'sam\\s+altman|dario\\s+amodei|demis\\s+hassabis|yann\\s+le\\s?cun|andrej\\s+karpathy|ilya\\s+sutskever|mustafa\\s+suleyman|geoffrey\\s+hinton|fei-fei\\s+li' },
    { id: 'deepmind-models', label: 'AlphaFold / AlphaGo', cat: 'models', w: STRONG, src: 'alpha(?:fold|go|zero|evolve|proof|code)(?:\\s?\\d)?' },
    { id: 'firefly', label: 'Adobe Firefly', cat: 'products', w: STRONG, src: 'adobe\\s+firefly|firefly\\s+(?:image|video)\\s+model' },
    { id: 'yapay-zeka', label: 'yapay zeka (Turkish)', cat: 'general', w: STRONG, src: 'yapay\\s+zek[aâ]\\p{L}*' },
    { id: 'ia-context', label: 'IA (French/Spanish/Portuguese)', cat: 'general', w: STRONG, src: "intelig[eê]ncia\\s+artificial|agents?\\s+IA|l['’]IA|IA\\s+g[ée]n[ée]rativ[ea]|(?:la|una|con|de)\\s+IA" },
    { id: 'model-of-brand', label: 'model of an AI brand', cat: 'products', w: STRONG, bound: false, src: '(?:modèle|modelo|modell|نموذج)\\s+(?:de\\s+|von\\s+)?(?:mistral|claude|gemini|gpt|chatgpt|llama|openai|anthropic|IA|KI)(?![\\p{L}\\p{N}_])' },
    { id: 'ai-hashtag', label: '#ai', cat: 'general', w: STRONG, bound: false, src: '#(?:ai|genai|gpt|chatgpt|llms?|openai|claude|gemini|artificialintelligence|machinelearning|aitools|aiart|promptengineering|vibecoding|agi)(?![\\p{L}\\p{N}_])' },
    { id: 'artificial-intelligence', label: 'artificial intelligence', cat: 'general', w: STRONG, src: 'artificial\\s+(?:general\\s+|super\\s?)?intelligence|superintelligence|superintelligent' },
    { id: 'machine-learning', label: 'machine learning', cat: 'general', w: STRONG, src: 'machine\\s+learning|deep\\s+learning' },
    { id: 'neural-network', label: 'neural network', cat: 'general', w: STRONG, src: 'neural\\s+net(?:work)?s?' },
    { id: 'llm', label: 'LLM', cat: 'general', w: STRONG, src: 'llms?' },
    { id: 'language-model', label: 'language model', cat: 'general', w: STRONG, src: '(?:large|small)\\s+language\\s+models?|foundation\\s+models?|frontier\\s+models?' },
    { id: 'agi', label: 'AGI', cat: 'general', w: STRONG, cs: true, src: 'AGI|ASI' },
    { id: 'vibe-coding', label: 'vibe coding', cat: 'general', w: STRONG, src: 'vibe[-\\s]?cod(?:e|es|ed|er|ers|ing)' },
    { id: 'prompt-engineering', label: 'prompt engineering', cat: 'general', w: STRONG, src: 'prompt\\s+engineer(?:s|ing)?|system\\s+prompts?' },
    { id: 'agentic', label: 'agentic', cat: 'general', w: MEDIUM, src: 'agentic|multi[-\\s]agent' },
    { id: 'chatbot', label: 'chatbot', cat: 'general', w: STRONG, src: 'chat\\s?bots?' },
    { id: 'prompt', label: 'prompt', cat: 'general', w: WEAK, src: 'prompts?|prompting' },
    { id: 'fine-tune', label: 'fine-tuning', cat: 'general', w: WEAK, src: 'fine[-\\s]?tun(?:e|ed|ing)' },
    { id: 'hallucination', label: 'hallucination', cat: 'general', w: MEDIUM, src: 'hallucinat(?:e|es|ed|ing|ion|ions)|alucinaci(?:ón|ones|on)|halluzination(?:en)?' },
    { id: 'tokens', label: 'tokens / context window', cat: 'general', w: MEDIUM, src: 'context\\s+windows?|tokens?\\s+per\\s+second' },
    // other languages
    { id: 'ki', label: 'KI (German)', cat: 'general', w: STRONG, cs: true, src: 'KI(?:-\\p{L}+)?' },
    { id: 'kuenstliche-intelligenz', label: 'künstliche Intelligenz', cat: 'general', w: STRONG, src: 'künstliche[nr]?\\s+intelligenz' },
    { id: 'ia', label: 'IA (French/Spanish)', cat: 'general', w: MEDIUM, cs: true, src: 'IA' },
    { id: 'intelligence-artificielle', label: 'intelligence artificielle', cat: 'general', w: STRONG, src: 'intelligence\\s+artificielle|inteligencia\\s+artificial' },
    { id: 'arabic-ai', label: 'الذكاء الاصطناعي', cat: 'general', w: STRONG, bound: false, src: 'ذكاء\\s*(?:ال)?اصطناعي|الذكاء\\s*الاصطناعي' },
    { id: 'arabic-chatgpt', label: 'شات جي بي تي', cat: 'products', w: STRONG, bound: false, src: 'ت?شات\\s*جي\\s*بي\\s*تي' },
    { ambiguous: true, id: 'arabic-claude', label: 'كلود', cat: 'products', w: MEDIUM, src: 'كلود' },
    { ambiguous: true, id: 'arabic-gemini', label: 'جيميني', cat: 'products', w: MEDIUM, src: 'جيم[يى]?ني' },

    // ---- hype --------------------------------------------------------------
    { id: 'hype-changes-everything', label: '"changes everything"', cat: 'hype', w: MEDIUM, src: '(?:this|it)\\s+changes\\s+everything' },
    { id: 'hype-falling-behind', label: '"falling behind"', cat: 'hype', w: MEDIUM, src: "(?:you(?:'|’)re|you\\s+are)\\s+(?:falling|being\\s+left|already)\\s+behind|left\\s+behind" },
    { id: 'hype-replace', label: '"will replace"', cat: 'hype', w: MEDIUM, src: '(?:replace|replacing|replaced)\\s+(?:developers|programmers|engineers|designers|writers|jobs|humans)' },
    { id: 'hype-built-in', label: '"I built … in minutes"', cat: 'hype', w: MEDIUM, src: '(?:i|we)\\s+built\\s+.{0,60}?\\s+in\\s+(?:\\d+\\s+)?(?:seconds|minutes|hours|a\\s+weekend|one\\s+day)' },
    { id: 'hype-comment-bait', label: 'comment bait', cat: 'hype', w: MEDIUM, src: '(?:comment|reply)\\s+["“\']?[\\p{Lu}]{2,}["”\']?\\s+(?:below|and\\s+i)' },
    { id: 'hype-comment-ai-word', label: '"comment PROMPT below"', cat: 'hype', w: STRONG, src: '(?:comment|reply|type|dm\\s+me)\\s+["“\']?(?:prompt|prompts|ai|gpt|agent|agents|claude|chatgpt|automation|llm)["”\']?' },
    { id: 'hype-game-changer', label: '"game changer"', cat: 'hype', w: WEAK, src: 'game[-\\s]?chang(?:er|ing)' },
    { id: 'hype-10x', label: '"10x"', cat: 'hype', w: WEAK, src: '10x(?:\\s+(?:your|faster|developer|engineer))?' },
    { id: 'hype-dead', label: '"is dead"', cat: 'hype', w: WEAK, src: '(?:is|are)\\s+(?:dead|cooked|over)' },
    { id: 'hype-thread', label: 'thread emoji', cat: 'hype', w: WEAK, bound: false, src: '🧵' },
    { id: 'hype-bookmark', label: '"bookmark this"', cat: 'hype', w: WEAK, src: 'bookmark\\s+this|save\\s+this\\s+(?:post|thread)' },
    { id: 'hype-no-code', label: '"no code"', cat: 'hype', w: WEAK, src: 'no[-\\s]?code|without\\s+(?:writing\\s+)?(?:a\\s+single\\s+line\\s+of\\s+)?code' },

    // ---- art ---------------------------------------------------------------
    { id: 'art-mj-params', label: 'Midjourney parameters', cat: 'art', w: STRONG, bound: false, src: '--(?:ar\\s+\\d+:\\d+|v\\s+\\d|stylize\\s+\\d|niji)' },
    { id: 'art-prompt-caption', label: '"prompt:" caption', cat: 'art', w: MEDIUM, bound: false, src: '(?:^|\\s)prompt\\s*:' },
    { id: 'art-generated', label: '"generated with"', cat: 'art', w: WEAK, src: '(?:generated|created|made)\\s+(?:with|by|using)' },
  ];

  const WEIGHTS = { STRONG, MEDIUM, WEAK };
  const api = { TERMS, CATEGORIES, WEIGHTS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SOAI = Object.assign(root.SOAI || {}, api);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
