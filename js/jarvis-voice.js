/* Jarvis hub (ai-prep.html)
   1. Ask Jarvis: voice or text search across all of Techno, answers read aloud, follow-ups.
   2. Mock interview: hands-free and open-ended. Jarvis asks, listens until you pause, judges on MEANING with a small
      on-device model (MiniLM via transformers.js), follows up on what you missed, and keeps going until you say stop.
   3. Coding round (Java): CS fundamentals & DSA problems; Jarvis reviews your code's logic against Techno's solution.
   4. Voice conversation: full-screen voice agent.
   Speech-to-text: Moonshine (on-device), browser Web Speech, sherpa-onnx (on-device, local bundle).
   Voice: browser voices or Moonshine neural voices. Notes are saved in this browser. Nothing is uploaded. */
(function () {
  'use strict';
  var T = window.Techno; if (!T) return;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var esc = T.esc, ROOT = T.root;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var MOONSHINE_URL = 'https://cdn.jsdelivr.net/npm/@moonshine-ai/moonshine-wasm@0.1.6/dist/index.js';
  var TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';
  var SHERPA_BASE = ROOT + 'local-media/sherpa-onnx/asr/';
  if (location.protocol === 'file:') $('#jvFileWarn').hidden = false;

  var SAMPLE = {
    resume: 'Backend Engineer, 6 years\n\nPayments company (2021–now)\n- Built payment reconciliation microservices in Java 17 and Spring Boot\n- Moved settlement events to Kafka, cut batch time from 4h to 15m\n- Added Redis cache for merchant lookups, p95 latency 220ms → 40ms\n- Deployed on AWS EKS with Docker and Kubernetes\n\nProduct company (2019–2021)\n- PostgreSQL schema design and query tuning\n- Mentored 3 junior developers',
    jd: 'Senior Java Developer – Payments Platform (5–8 yrs)\n\nMust have:\n- Java 11+, Spring Boot, microservices\n- Kafka or another event streaming platform\n- SQL (PostgreSQL/Oracle), query optimisation\n- Docker, Kubernetes\n\nNice to have:\n- AWS, Redis\n- System design for high availability\n- Mentoring juniors, stakeholder communication'
  };
  /* Resume mock interviews open with "Tell me about yourself". MY_INTRO is the model answer it is judged against:
     terms = words Jarvis listens for (no digits: speech-to-text often writes numbers as words),
     ideas = the points judged on meaning, summary = the short version Jarvis reads back and puts in the notes. */
  var MY_INTRO = {
    full: 'Hi, I\'m Prashant Kumar Jha. I\'m a Senior Software Engineer at Lowe\'s India in Bengaluru, with over 8 years in Java backend: Java 17 and 21, Spring Boot, microservices, Redis, Elasticsearch, Kafka and Kubernetes.\n\n' +
      'At Lowe\'s I work on the Estate Management Platform, which serves 1,621 stores. I lead hands-on technical delivery for a team of 8 engineers. That covers design, implementation, code reviews and mentoring.\n\n' +
      'Two pieces of work I\'m proud of:\n\n' +
      'First, performance. Our store read APIs were calling Elasticsearch on every request, so they were slow under load. I designed a shared Redis Cluster cache-aside layer. It has a daily refresh, per-store incremental updates, and a fallback to Elasticsearch if Redis is unavailable. I wrote the k6 load tests myself. p99 went from an estimated 600 to 800 milliseconds to under 100 milliseconds in our stage environment.\n\n' +
      'Second, security remediation. Fixing Snyk vulnerabilities was taking a lot of the team\'s time every week. I built an internal platform from scratch. It pulls Snyk findings and suggests fixes, including an AI-assisted option using R-A-G over our coding standards. It validates every fix locally before the developer commits. Team capacity spent on this dropped from an estimated 20 percent to 5 percent.\n\n' +
      'Now I\'m looking for a senior engineering role where I can take more ownership of architecture and design decisions.',
    terms: ['Spring Boot', 'microservices', 'Redis', 'Elasticsearch', 'Kafka', 'Kubernetes', 'Estate Management', 'mentoring', 'Snyk', 'architecture'],
    ideas: [
      'I am a Senior Software Engineer at Lowe\'s India with over 8 years in Java backend development.',
      'I lead technical delivery for a team of 8 engineers on the Estate Management Platform that serves 1,621 stores.',
      'I designed a Redis cache-aside layer in front of Elasticsearch that cut p99 latency to under 100 milliseconds.',
      'I built an internal platform that suggests and validates Snyk vulnerability fixes, cutting the team time spent on it from 20 to 5 percent.',
      'I am looking for a senior role with more ownership of architecture and design decisions.'
    ],
    summary: 'Senior Software Engineer at Lowe\'s India, 8+ years in Java backend (Java 17/21, Spring Boot, microservices, Redis, Elasticsearch, Kafka, Kubernetes). ' +
      'Leads delivery for 8 engineers on the Estate Management Platform (1,621 stores). ' +
      'Proud of: a Redis Cluster cache-aside layer over Elasticsearch with daily refresh, per-store updates and fallback, p99 from about 600-800 ms to under 100 ms; ' +
      'and an internal Snyk remediation platform with RAG-assisted, locally validated fixes, team time on it from about 20% to 5%. ' +
      'Next: a senior role with more ownership of architecture and design.'
  };
  /* [label, finds the skill in your text, finds bank questions about it] */
  var SKILLS = [
    ['Java', /\bjava\b(?!script)/i, /\bjava\b(?!script)/i], ['Spring Boot', /spring/i, /spring/i], ['Hibernate / JPA', /hibernate|\bjpa\b/i, /hibernate|\bjpa\b/i],
    ['Multithreading', /concurren|multi-?thread/i, /thread|concurren|\block\b|deadlock/i], ['JVM & GC', /\bjvm\b|garbage|\bgc\b/i, /\bjvm\b|garbage collect|\bgc\b|heap/i],
    ['Kafka', /kafka/i, /kafka/i], ['RabbitMQ', /rabbit/i, /rabbit/i], ['Microservices', /micro-?services?/i, /microservice|saga|circuit breaker/i],
    ['REST APIs', /\brest\b|\bapis?\b/i, /\brest\b|idempot|api gateway/i], ['GraphQL', /graphql/i, /graphql/i],
    ['SQL', /\bsql\b|postgres|mysql|oracle/i, /\bsql\b|\bindex|\bjoin|isolation level/i], ['MongoDB', /mongo/i, /mongo/i], ['Redis', /redis/i, /redis|cache/i],
    ['Elasticsearch', /elastic/i, /elasticsearch/i], ['Docker', /docker|container/i, /docker|container/i], ['Kubernetes', /kubernetes|\bk8s\b|\beks\b|\baks\b|\bgke\b/i, /kubernetes|\bpods?\b|k8s/i],
    ['AWS', /\baws\b|amazon web/i, /\baws\b|lambda|\bs3\b|\bec2\b/i], ['Azure', /azure/i, /azure/i], ['CI/CD', /ci\/cd|jenkins|github actions|argo|pipeline/i, /ci\/cd|jenkins|pipeline|deployment strateg/i],
    ['System design', /system design|scalab|high availability|distributed/i, /design a|scal|high availability|distributed/i],
    ['Design patterns', /design pattern|\bsolid\b|\boop\b/i, /pattern|\bsolid\b|\boop\b/i], ['Security', /security|oauth|\bjwt\b|\bauth|snyk/i, /oauth|jwt|authenticat|secur/i],
    ['Testing', /junit|jacoco|\bbdd\b|test coverage|mockito/i, /junit|mockito|\btest/i],
    ['React', /react/i, /react/i], ['Angular', /angular/i, /angular/i], ['JavaScript', /javascript|typescript|\bnode/i, /javascript|typescript|closure|event loop/i],
    ['Python', /python/i, /python/i], ['GenAI / LLMs', /\bllm|\brag\b|genai|gen ai|langchain|\bmcp\b|machine learning/i, /\bllm|\brag\b|embedding|prompt|genai|\bmcp\b/i]
  ];
  var BEHAV = /mentor|\blead|stakeholder|team|communicat|ownership/i;
  var STOP = {}; ('all any its not but are was use get set new the and for with that this from what when where which into your have will does each about there their them they then than also more most such only like just very over used uses using make made many much some been were while how why who can could should would other these those between within without explain describe difference differences example work works').split(' ').forEach(function (w) { STOP[w] = 1; });
  var SITE = [['Resume prep', 'resume-prep.html', /resume|\bcv\b|claims?/i, 'Turn every resume claim into likely questions'], ['JD prep', 'jd-prep.html', /\bjd\b|job description|skill gap|study plan for/i, 'Skill-gap report and day plan from a job description'],
    ['Behavioural', 'behavioural.html', /behaviou?ral|\bstar\b|stories|tell me about a time/i, 'STAR stories you can reuse'], ['Study plans', 'plans.html', /\bplans?\b|schedule|weeks?|roadmap|day before/i, 'Day-before to 8-week study plans'],
    ['Interview experiences', 'experiences.html', /experiences?|rounds?|company|companies/i, 'Round-by-round interview reports'], ['All topics', 'topics.html', /topics?|tracks?|all questions|syllabus/i, '16 tracks and every cluster']];

  var bank = null, S = null, pinned = null, mode = 'resume', engine = null, ui = 'ask', xMode = 'interview';
  var params = new URLSearchParams(location.search);

  /* ================= bank helpers ================= */
  function trackOf(q) { return bank.clusters[q[1]][1]; }
  function trackId(q) { return bank.tracks[trackOf(q)][0]; }
  function trackName(q) { return bank.tracks[trackOf(q)][1]; }
  function lvl() { var b = $('#jvLvl .on'); return b ? b.dataset.l : ''; }
  function pickWhere(fn, n, used, level) {
    var lv = level === undefined ? lvl() : level, pool = [];
    bank.q.forEach(function (q, i) { if (!used[q[3]] && fn(q) && (!lv || q[2] === lv)) pool.push(i); });
    if (!pool.length && lv) bank.q.forEach(function (q, i) { if (!used[q[3]] && fn(q)) pool.push(i); });
    var out = [];
    while (pool.length && out.length < n) { var i = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; out.push(bank.q[i]); used[bank.q[i][3]] = 1; }
    return out;
  }
  var stem = function (w) { return w.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6); };
  function sig(term) { return (term.toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return (w.length > 2 || /\d/.test(w)) && !STOP[w]; }).map(stem); }
  function stems(text) { var st = {}; (text.toLowerCase().match(/[a-z0-9]+/g) || []).forEach(function (w) { st[stem(w)] = 1; }); return st; }
  function lexCovered(term, st, need) { var s = sig(term); if (!s.length) return false; var hit = s.filter(function (x) { return st[x]; }).length; return hit / s.length >= (need || (s.length > 2 ? 0.5 : 0.99)); }
  function sentences(t) { return (t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 25 && s.length < 260; }); }

  /* Read a Techno answer page: summary, ideas to judge against, key terms, deeper text, code blocks. */
  var LABEL = /^(in one line|story|version table|optional|example|why|how|what|key idea|tl;?dr|pros|cons|step \d+|bottom line|in short|rule of thumb)$/i;
  var answerCache = {};
  function readAnswer(slug) {
    if (answerCache[slug]) return answerCache[slug];
    var p = fetch(ROOT + 'q/' + slug + '.html').then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html'), art = doc.querySelector('article');
      if (!art) return null;
      art.querySelectorAll('.mermaid,.vpanel,.next,.crumbs,script,.dia-legend').forEach(function (e) { e.remove(); });
      var blocks = [].slice.call(art.querySelectorAll('.block'));
      var blockBy = function (re) { return blocks.find(function (b) { var e = b.querySelector('.eyebrow'); return e && re.test(e.textContent); }); };
      var pane = art.querySelector('.lvpane[data-l="j"]'), sug = blockBy(/Suggested answer/), ans = blockBy(/^\s*Answer\s*$/);
      var ansEl = pane || (sug && sug.querySelector('.say')) || (ans && ans.querySelector('.prose'));
      var clean = function (t) { return t.replace(/\s+/g, ' ').replace(/^[-–\s]+/, '').replace(/\$([^$]+)\$/g, '$1').trim(); };
      var okPara = function (t) { return t.length > 30 && (t.match(/\|/g) || []).length < 2; };
      var paras = ansEl ? [].slice.call(ansEl.querySelectorAll('p')).map(function (p) { return clean(p.textContent); }).filter(okPara) : [];
      var summary = paras.slice(0, 3).join(' ');
      var terms = [], kp = blockBy(/Key points/);
      if (kp) kp.querySelectorAll('li').forEach(function (li) {
        var b = li.querySelector('b'), rest = li.textContent.split('—')[1];
        if (rest) rest.split(',').forEach(function (x) { terms.push(x.trim()); }); else if (b) terms.push(b.textContent.trim());
      });
      if (terms.length < 4) [pane, art.querySelector('.lvpane[data-l="m"]'), ansEl].filter(Boolean).forEach(function (el) {
        el.querySelectorAll('strong,b,code:not(pre code)').forEach(function (e) {
          var raw = e.textContent.trim(), after = ((e.nextSibling && e.nextSibling.textContent) || '').trim(), t = raw.replace(/[:.]$/, '');
          if (/:$/.test(raw) || /^[:—–-]/.test(after) || LABEL.test(t)) return;
          if (t.length > 2 && t.length < 32 && !/^(result|note|tip|summary)$|interview|insight|answer/i.test(t)) terms.push(t);
        });
      });
      if (terms.length < 4) {
        var freq = {}; (paras.join(' ').toLowerCase().match(/[a-z][a-z0-9-]{4,}/g) || []).forEach(function (w) { if (!STOP[w]) freq[w] = (freq[w] || 0) + 1; });
        terms = terms.concat(Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 8));
      }
      var seen = {}; terms = terms.filter(function (t) { var k = t.toLowerCase(); if (seen[k] || !sig(t).length || /->|=>/.test(t) || t.split(/\s+/).length > 3 || /^no /i.test(t)) return false; seen[k] = 1; return true; }).slice(0, 8);
      var deepEl = art.querySelector('.lvpane[data-l="m"]') || art.querySelector('.lvpane[data-l="s"]');
      var deepP = deepEl ? [].slice.call(deepEl.querySelectorAll('p,li')).map(function (p) { return clean(p.textContent); }).filter(okPara) : paras.slice(3);
      var ideas = sentences(paras.join(' ')).filter(function (s) { return !/^(in one line|story)\s*:/i.test(s) || s.length > 60; }).map(function (s) { return s.replace(/^(in one line|story|how it works)\s*:\s*/i, ''); }).slice(0, 6);
      var codes = [].slice.call(art.querySelectorAll('pre > code')).map(function (c) { return { lang: ((c.className.match(/language-(\w+)/) || [])[1] || '').toLowerCase(), code: c.textContent.replace(/\n+$/, '') }; }).filter(function (c) { return c.code.split('\n').length >= 4; });
      var java = codes.filter(function (c) { return c.lang === 'java' || (!c.lang && /\b(class|public static|System\.out|int\[\])/.test(c.code)); }).sort(function (a, b) { return b.code.length - a.code.length; })[0];
      var first = codes[0];
      return { summary: summary, ideas: ideas, deep: deepP.slice(0, 4).join(' '), terms: terms, code: first ? first.code : '', lang: first ? first.lang : '', java: java ? java.code : '' };
    });
    answerCache[slug] = p; p.catch(function () { delete answerCache[slug]; });
    return p;
  }

  /* ================= on-device "brain": meaning, not just words ================= */
  var Brain = (function () {
    var ext = null, loading = null, cache = new Map();
    function load() {
      if (ext) return Promise.resolve(true);
      if (!loading) loading = import(TRANSFORMERS_URL).then(function (TF) {
        try { TF.env.allowLocalModels = false; TF.env.backends.onnx.wasm.numThreads = 1; TF.env.backends.onnx.wasm.proxy = false; } catch (e) {}   // threads would need a same-origin worker
        return TF.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' });
      }).then(function (p) { ext = p; return true; }).catch(function (e) { console.warn('Jarvis brain unavailable, using word matching', e); loading = null; return false; });
      return loading;
    }
    function embed(texts) {
      var need = texts.filter(function (t) { return !cache.has(t); });
      var go = need.length ? ext(need, { pooling: 'mean', normalize: true }).then(function (out) { out.tolist().forEach(function (v, i) { cache.set(need[i], v); }); }) : Promise.resolve();
      return go.then(function () { return texts.map(function (t) { return cache.get(t); }); });
    }
    function cos(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    function windows(text) {   // speech often has no punctuation: judge overlapping 12-word windows
      var w = text.split(/\s+/).filter(Boolean), out = [];
      if (w.length <= 14) return [text];
      for (var i = 0; i < w.length; i += 6) { out.push(w.slice(i, i + 12).join(' ')); if (i + 12 >= w.length) break; }
      return out;
    }
    /* Judge an answer against a Techno answer: returns coverage, relevance, what was right, what was missing. */
    function judge(text, info, title) {
      var terms = info.terms || [], ideas = info.ideas || [], st = stems(text), chunks = windows(text);
      var base = function () {
        var tHit = terms.map(function (t) { return lexCovered(t, st); });
        var iHit = ideas.map(function (s) { return lexCovered(s, st, 0.4); });
        return { tHit: tHit, iHit: iHit, iSim: ideas.map(function () { return 0; }), rel: null, praise: null, semantic: false };
      };
      var go = ext ? embed([text, info.summary || title || ''].concat(chunks, terms, ideas)).then(function (E) {
        var tE = E[0], sE = E[1], cE = E.slice(2, 2 + chunks.length), termE = E.slice(2 + chunks.length, 2 + chunks.length + terms.length), ideaE = E.slice(2 + chunks.length + terms.length);
        var best = function (v) { var m = -1, at = 0; cE.forEach(function (c, i) { var s = cos(v, c); if (s > m) { m = s; at = i; } }); return [m, at]; };
        var tHit = terms.map(function (t, i) { return lexCovered(t, st) || best(termE[i])[0] >= 0.52; });
        var iSim = ideaE.map(function (v) { return best(v)[0]; });
        var iHit = iSim.map(function (s) { return s >= 0.5; });
        var top = -1, praise = null;
        ideaE.forEach(function (v) { var b = best(v); if (b[0] > top) { top = b[0]; praise = chunks[b[1]]; } });
        return { tHit: tHit, iHit: iHit, iSim: iSim, rel: info.summary ? cos(tE, sE) : null, praise: top >= 0.45 ? praise : null, semantic: true };
      }).catch(base) : Promise.resolve(base());
      return go.then(function (r) {
        var words = text.split(/\s+/).filter(Boolean).length, fill = (text.match(/\b(um+|uh+|basically|actually|you know|kind of|sort of)\b/gi) || []).length;
        var tc = terms.length ? r.tHit.filter(Boolean).length / Math.min(terms.length, 5) : null;
        var ic = ideas.length ? r.iHit.filter(Boolean).length / Math.min(ideas.length, 4) : null;
        var cov = Math.min(1, tc === null ? (ic || 0) : ic === null ? tc : tc * 0.5 + ic * 0.5);
        var rel = r.rel === null ? cov : Math.max(0, Math.min(1, (r.rel - 0.1) / 0.55));
        var cover = Math.round(cov * 10), relevance = Math.round(rel * 10), depth = Math.min(10, Math.round(words / 10));
        var example = /\b(for example|for instance|in my|we had|i built|i used|in production|at my|\d+ ?(ms|%|x|gb|mb|k|m)\b)/i.test(text) ? 9 : 4;
        var clarity = Math.max(2, 10 - fill * 2 - (words > 250 ? 2 : 0));
        var missIdeas = ideas.map(function (s, i) { return [s, r.iSim[i], r.iHit[i]]; }).filter(function (x) { return !x[2]; }).sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
        return {
          hit: terms.filter(function (t, i) { return r.tHit[i]; }), miss: terms.filter(function (t, i) { return !r.tHit[i]; }),
          ideasHit: ideas.filter(function (s, i) { return r.iHit[i]; }), ideasMiss: missIdeas, praise: r.praise, semantic: r.semantic,
          offTopic: r.rel !== null && r.rel < 0.18 && words > 5 && cov < 0.2,
          words: words, fill: fill, cover: cover, relevance: relevance, depth: depth, example: example, clarity: clarity,
          total: Math.round((cover * 0.5 + relevance * 0.15 + depth * 0.15 + example * 0.1 + clarity * 0.1) * 10) / 10
        };
      });
    }
    function similar(a, b) { if (!ext) return Promise.resolve(null); return embed([a, b]).then(function (E) { return cos(E[0], E[1]); }).catch(function () { return null; }); }
    /* similarity of one query to many texts (for re-ranking search results by meaning) */
    function rank(query, texts) { if (!ext || !texts.length) return Promise.resolve(null); return embed([query].concat(texts)).then(function (E) { return E.slice(1).map(function (v) { return cos(E[0], v); }); }).catch(function () { return null; }); }
    return { load: load, judge: judge, similar: similar, rank: rank, get ready() { return !!ext; } };
  })();

  /* ================= Jarvis's voice ================= */
  var synth = window.speechSynthesis, sayToken = 0, NT = null, sayDone = null;
  /* Neural (Kokoro) voices run on this device. The full list comes from the Moonshine library the first time
     Voice settings is opened (cached after that); these four are the fallback. Best-sounding voices go first. */
  var NEURAL_TOP = ['am_michael', 'am_fenrir', 'bm_george', 'am_puck', 'bm_fable', 'bm_lewis', 'bm_daniel', 'af_heart', 'af_bella', 'bf_emma', 'af_nicole', 'bf_isabella', 'af_aoede', 'af_kore'];
  var NEURAL_FEEL = { am_michael: 'warm, calm', am_fenrir: 'deep, confident', bm_george: 'mature', am_puck: 'lively', bm_fable: 'soft storyteller', bm_lewis: 'low', bm_daniel: 'low' };
  var NEURAL = (T.store('jv-neural-list') || ['kokoro_am_michael', 'kokoro_am_fenrir', 'kokoro_bm_george', 'kokoro_am_puck', 'kokoro_bm_fable', 'kokoro_af_heart', 'kokoro_af_bella', 'kokoro_am_adam']);
  function neuralLabel(id) {
    var m = /^kokoro_([ab])([fm])_(\w+)$/.exec(id);
    if (!m) return id.replace(/^kokoro_/, '').replace(/_/g, ' ');
    var feel = NEURAL_FEEL[m[1] + m[2] + '_' + m[3]];
    return m[3].charAt(0).toUpperCase() + m[3].slice(1) + ' · ' + (m[1] === 'b' ? 'British' : 'American') + ' ' + (m[2] === 'f' ? 'woman' : 'man') + (feel ? ' · ' + feel : '');
  }
  function isMale(id) { return /^kokoro_[ab]m_/.test(id); }
  function sortNeural(list) {
    var rank = function (id) { var i = NEURAL_TOP.indexOf(id.replace(/^kokoro_/, '')); return i < 0 ? 99 : i; };
    return list.slice().sort(function (a, b) { return rank(a) - rank(b) || (a < b ? -1 : 1); });
  }
  var neuralListing = null;
  function refreshNeural() {   // ask the library for every English Kokoro voice, once
    if (neuralListing || !window.crossOriginIsolated) return neuralListing || Promise.resolve();
    neuralListing = import(MOONSHINE_URL).then(function (M) { return M.TextToSpeech.voices({ language: 'en_us' }); }).then(function (vs) {
      var ids = (vs || []).map(function (v) { return typeof v === 'string' ? v : v && (v.id || v.name || v.voice); })
        .filter(function (id) { return /^kokoro_[ab][fm]_\w+$/.test(id || ''); });
      if (ids.length) { NEURAL = ids; T.store('jv-neural-list', ids); loadVoices(); }
    }).catch(function (e) { console.warn('Could not list neural voices', e); });
    return neuralListing;
  }
  function loadVoices() {
    var v = synth ? synth.getVoices().filter(function (x) { return /^en/i.test(x.lang); }) : [], sel = $('#jvVoice'), cur = sel.value || (T.store('jv-voice') || '');
    var human = /natural|neural|online|premium|enhanced|google/i;   // cloud voices that sound like a person
    var nice = function (x) { return esc(x.name.replace(/Microsoft |Google | Online \(Natural\)| - English.*$/g, '').slice(0, 34)) + (x.lang ? ' · ' + esc(x.lang.replace(/^en-/, '')) : ''); };
    var opt = function (x) { return '<option value="' + esc(x.name) + '">' + nice(x) + '</option>'; };
    var nat = v.filter(function (x) { return human.test(x.name); }), basic = v.filter(function (x) { return !human.test(x.name); });
    var html = '';
    /* Always list the on-device voices. They only run on an isolated page (served over http://localhost or
       GitHub Pages, not file://), so elsewhere they show greyed out with a hint. */
    var iso = window.crossOriginIsolated, tail = iso ? ' · on your device (download once)' : ' · on your device (open over http://localhost to use)';
    var nopt = function (id) { return '<option value="mtts:' + esc(id) + '"' + (iso ? '' : ' disabled') + '>' + esc(neuralLabel(id)) + '</option>'; }, all = sortNeural(NEURAL);
    var men = all.filter(isMale), women = all.filter(function (id) { return !isMale(id); });
    if (men.length) html += '<optgroup label="Human-like men' + tail + '">' + men.map(nopt).join('') + '</optgroup>';
    if (women.length) html += '<optgroup label="Human-like women' + tail + '">' + women.map(nopt).join('') + '</optgroup>';
    if (nat.length) html += '<optgroup label="Human-like · browser (online)">' + nat.map(opt).join('') + '</optgroup>';
    if (basic.length) html += '<optgroup label="Basic · built into your computer">' + basic.map(opt).join('') + '</optgroup>';
    sel.innerHTML = html || '<option value="">Default</option>';
    var pref = nat.find(function (x) { return /Natural/i.test(x.name) && /en-IN/i.test(x.lang); }) || nat.find(function (x) { return /Natural/i.test(x.name); }) || nat[0];
    if (cur && [].some.call(sel.options, function (o) { return o.value === cur; })) sel.value = cur;
    else if (window.crossOriginIsolated) sel.value = 'mtts:' + sortNeural(NEURAL)[0];
    else if (pref) sel.value = pref.name;
    voiceNote();
  }
  function neural() { return /^mtts:/.test($('#jvVoice').value); }
  function voiceNote() {
    var robotic = !neural() && !/natural|neural|online|premium|enhanced|google/i.test($('#jvVoice').value);
    $('#jvVoiceNote').textContent = neural() ? 'Neural voice: runs on your device. It downloads once, and each reply starts a moment later.'
      : robotic ? 'This is your computer\'s basic voice, so it sounds robotic. Pick a voice under "Human-like" for a more natural sound. Microsoft Edge adds free natural voices such as Neerja and Prabhat (Indian English), Aria and Guy.'
      : 'Natural browser voice: sounds human, but needs an internet connection.';
    if (!window.crossOriginIsolated) $('#jvVoiceNote').textContent += ' The on-device men\'s voices (Michael, Fenrir, George…) need this page served over http, not opened as a file: run "python -m http.server 8765" in the Techno folder and open http://localhost:8765/ai-prep.html.';
  }
  function loadNeural() {
    if (!neural()) return Promise.resolve();
    var id = $('#jvVoice').value.slice(5);
    if (NT && NT.id === id) return Promise.resolve();
    status('Loading the neural voice…');
    return import(MOONSHINE_URL).then(function (M) {
      var t = new M.TextToSpeech().language('en_us').voice(id).onProgress(function (f) { status('Downloading the neural voice… ' + Math.round(f * 100) + '%'); });
      return t.load().then(function () { if (NT) try { NT.close(); } catch (e) {} NT = t; NT.id = id; });
    }).catch(function () { NT = null; $('#jvVoice').value = (synth && synth.getVoices()[0] || {}).name || ''; status('The neural voice could not load, so Jarvis will use a browser voice.'); return wait(1500); });
  }
  function caption(t) {
    if (ui === 'vm') { $('#jvCapJ').textContent = t; $('#jvCapMe').textContent = ''; }
    else if (ui === 'coding') { $('#jvCoachSay').textContent = t; $('#jvCoachHeard').textContent = ''; }
  }
  function say(text) {
    var token = ++sayToken; ears.pause(); setState('speaking'); caption(text);
    var guard = 4000 + text.split(/\s+/).length * 900;   // never wait forever if the engine drops its "ended" event
    return new Promise(function (resolve) {
      var settle = function (v) { if (sayDone === settle) sayDone = null; clearTimeout(timer); resolve(v); };
      var timer = setTimeout(function () { settle(token === sayToken); }, guard);
      sayDone = settle;
      if (NT && neural()) { NT.say(text).then(function () { settle(token === sayToken); }, function () { settle(false); }); return; }
      if (!synth) { clearTimeout(timer); timer = setTimeout(function () { settle(token === sayToken); }, Math.min(4000, 300 + text.length * 25)); return; }
      synth.cancel();
      var parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text], voice = synth.getVoices().find(function (x) { return x.name === $('#jvVoice').value; }), i = 0;
      (function next() {   // one sentence at a time: Chrome cuts off long utterances
        if (token !== sayToken) return settle(false);
        if (i >= parts.length) return settle(true);
        var u = new SpeechSynthesisUtterance(parts[i++].trim()); if (voice) u.voice = voice;
        u.rate = +$('#jvRate').value * (S ? S.rateMul : 1); u.onend = next; u.onerror = function () { settle(false); };
        synth.speak(u);
      })();
    }).then(function (v) { if (S && S.paused) setState('paused'); else if (!turn) setState('idle'); return v; });
  }
  function hush() { sayToken++; if (synth) synth.cancel(); if (NT) try { NT.stop(); } catch (e) {} if (sayDone) sayDone(false); }

  /* ================= Jarvis's ears: three interchangeable engines ================= */
  var Ear = { started: false, starting: null, muted: false, media: null };
  var MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
  var loadScript = function (u) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + u)); }; document.head.appendChild(s); }); };
  var onHeard = function () {};
  var ENG = {
    browser: (function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, on = false;
      return {
        label: 'browser',
        check: function () { return Promise.resolve(SR ? [true, 'Available'] : [false, 'Not in this browser']); },
        start: function () {
          rec = new SR(); rec.lang = 'en-IN'; rec.continuous = true; rec.interimResults = true;
          rec.onresult = function (e) { var interim = ''; for (var i = e.resultIndex; i < e.results.length; i++) { var t = e.results[i][0].transcript; if (e.results[i].isFinal) onHeard(t, true); else interim += t; } if (interim) onHeard(interim, false); };
          rec.onend = function () { if (on) try { rec.start(); } catch (e) {} };
          rec.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; micBlocked(); } };
          return Promise.resolve();
        },
        pause: function () { on = false; try { if (rec) rec.abort(); } catch (e) {} },
        resume: function () { on = true; try { rec.start(); } catch (e) {} },
        stop: function () { on = false; try { if (rec) rec.abort(); } catch (e) {} }
      };
    })(),
    moonshine: (function () {
      var mic = null, live = false;
      function setTerms(t) { try { if (mic && t && t.length) mic.setKeyterms(t.slice(0, 40)); } catch (e) {} }
      return {
        label: 'Moonshine',
        check: function () { return Promise.resolve(window.crossOriginIsolated ? [true, 'Ready'] : [false, window.isSecureContext ? 'Reload once' : 'Needs HTTPS']); },
        start: function () {
          return import(MOONSHINE_URL).then(function (M) {
            var arch = $('#jvSttModel').value === 'small' ? M.ModelArch.SmallStreaming : M.ModelArch.MediumStreaming;
            mic = new M.MicTranscriber().language('en').modelArch(arch)
              .audioConstraints(MIC)   // echo cancellation + noise suppression: Jarvis should not hear itself or the room
              .onProgress(function (f) { status('Downloading the speech model… ' + Math.round(f * 100) + '%'); })
              .onText(function (t) { if (live) onHeard(t, false); })
              .onLine(function (l) { if (live && l.text && l.text.trim()) onHeard(l.text, true); })
              .onError(function (e) { if (/permission|notallowed/i.test(String(e && (e.name || e.message)))) micBlocked(); });
            return mic.load();
          }).then(function () { return mic.start(); }).then(function () { mic.mute(true); });
        },
        pause: function () { live = false; if (mic) mic.mute(true); },
        resume: function () { live = true; if (mic) mic.mute(false); },
        stop: function () { live = false; if (mic) { mic.stop().catch(function () {}); try { mic.close(); } catch (e) {} mic = null; } },
        keyterms: setTerms
      };
    })(),
    sherpa: (function () {
      var rec = null, stream = null, ctx = null, src = null, proc = null, live = false, last = '', found = null;
      function down(buf, rate) { var r = rate / 16000, out = new Float32Array(Math.round(buf.length / r)); for (var i = 0; i < out.length; i++) { var s = 0, c = 0; for (var j = Math.round(i * r); j < Math.round((i + 1) * r) && j < buf.length; j++) { s += buf[j]; c++; } out[i] = c ? s / c : 0; } return out; }
      return {
        label: 'sherpa-onnx',
        check: function () {
          if (found !== null) return Promise.resolve(found ? [true, 'Bundle found'] : [false, 'Not on this site']);
          return fetch(SHERPA_BASE + 'sherpa-onnx-wasm-main-asr.wasm', { method: 'HEAD' }).then(function (r) { found = r.ok; }, function () { found = false; })
            .then(function () { return found ? [true, 'Bundle found'] : [false, 'Not on this site']; });
        },
        start: function () {
          var boot = rec ? Promise.resolve() : new Promise(function (res, rej) {
            window.Module = {
              locateFile: function (p) { return SHERPA_BASE + p; },
              setStatus: function (t) { var m = /\((\d+)\/(\d+)\)/.exec(t || ''); if (m) status('Loading the speech model… ' + Math.round(m[1] / m[2] * 100) + '%'); },
              onRuntimeInitialized: function () { try { rec = window.createOnlineRecognizer(window.Module); res(); } catch (e) { rej(e); } }
            };
            loadScript(SHERPA_BASE + 'sherpa-onnx-asr.js').then(function () { return loadScript(SHERPA_BASE + 'sherpa-onnx-wasm-main-asr.js'); }).catch(rej);
          });
          return boot.then(function () { return navigator.mediaDevices.getUserMedia({ audio: MIC }); }).then(function (media) {
            Ear.media = media; ctx = new AudioContext({ sampleRate: 16000 }); src = ctx.createMediaStreamSource(media);
            proc = ctx.createScriptProcessor(4096, 1, 1); stream = rec.createStream();
            proc.onaudioprocess = function (e) {
              if (!live) return;
              var x = new Float32Array(e.inputBuffer.getChannelData(0)); if (ctx.sampleRate !== 16000) x = down(x, ctx.sampleRate);
              stream.acceptWaveform(16000, x);
              while (rec.isReady(stream)) rec.decode(stream);
              var t = rec.getResult(stream).text.trim().toLowerCase();
              if (t && t !== last) { last = t; onHeard(t, false); }
              if (rec.isEndpoint(stream)) { if (t) onHeard(t, true); last = ''; rec.reset(stream); }
            };
            src.connect(proc); proc.connect(ctx.destination);
          });
        },
        pause: function () { live = false; if (rec && stream) rec.reset(stream); last = ''; },
        resume: function () { live = true; if (ctx) ctx.resume(); },
        stop: function () { live = false; try { src.disconnect(); proc.disconnect(); ctx.close(); } catch (e) {} if (Ear.media) Ear.media.getTracks().forEach(function (t) { t.stop(); }); Ear.media = null; }
      };
    })()
  };
  var ears = {
    ensure: function () {
      if (Ear.started) return Promise.resolve(true);
      if (!engine) return Promise.resolve(false);
      if (!Ear.starting) Ear.starting = ENG[engine].start().then(function () { Ear.started = true; return true; }, function (e) { console.warn(e); Ear.starting = null; micBlocked(); return false; });
      return Ear.starting;
    },
    pause: function () { if (Ear.started) ENG[engine].pause(); },
    resume: function () { if (Ear.started && !Ear.muted && !(S && S.paused)) ENG[engine].resume(); },
    stop: function () { if (Ear.started) try { ENG[engine].stop(); } catch (e) {} Ear.started = false; Ear.starting = null; }
  };
  function micBlocked() {
    Ear.started = false;
    if (ui === 'vm') { $('#jvTypeBar').hidden = false; caption('The microphone is blocked. Allow it in the address bar, or type your answers below.'); }
    else if (ui === 'coding') caption('The microphone is blocked. You can still type and use the buttons.');
    else { $('#jvAskIn').placeholder = 'Microphone blocked. Type your question instead.'; $('#jvAskMic').classList.remove('rec'); }
  }

  /* ================= turn-taking: listen until the speaker pauses ================= */
  /* How long a pause ends your answer. Too short and Jarvis cuts in while you think, so the default is 2.2 s. */
  var turn = null, WAIT = { short: 1200, normal: 2200, long: 3500 };
  function silenceMs() { return WAIT[$('#jvWait').value] || WAIT.normal; }
  function listen() {
    return new Promise(function (resolve) {
      turn = { finals: '', partial: '', timer: null, t0: Date.now(), done: resolve };
      setState((S && S.paused) || Ear.muted || !Ear.started ? 'paused' : 'listening');
      if (ui === 'vm') $('#jvCapMe').textContent = '';
      ears.resume();
    });
  }
  onHeard = function (text, final) {
    var t = turn; if (!t || (S && S.paused)) return;
    if (final) { t.finals += text.trim() + ' '; t.partial = ''; } else t.partial = text;
    var shown = (t.finals + t.partial).trim();
    if (ui === 'vm') $('#jvCapMe').textContent = shown; else if (ui === 'coding') $('#jvCoachHeard').textContent = shown; else $('#jvAskIn').value = shown;
    clearTimeout(t.timer);
    // a final line ends the turn after the pause; a long half-heard line does too, so a missing "final" never hangs
    if (t.finals.trim() || t.partial.split(/\s+/).length > 3) t.timer = setTimeout(function () { finishTurn((t.finals + t.partial).trim()); }, silenceMs() + (t.finals.trim() ? 0 : 1200));
  };
  function finishTurn(text) {
    var t = turn; if (!t || !text) return; turn = null; clearTimeout(t.timer); ears.pause();
    t.done({ text: text, secs: (Date.now() - t.t0) / 1000 });
  }
  function cancelTurn() { var t = turn; if (!t) return; turn = null; clearTimeout(t.timer); ears.pause(); t.done(null); }

  /* ================= UI state ================= */
  var barT = null;
  function setState(s) {
    if (S) S.state = s;
    if (ui === 'vm') {
      $('#jvOrb').className = 'jv-orb ' + s;
      $('#jvState').textContent = { speaking: 'Jarvis is speaking · tap to interrupt', listening: 'Listening · just talk', thinking: 'Thinking', loading: 'Loading', paused: S && S.paused ? 'Paused · press play to continue' : 'Mic off · type your answer', idle: '' }[s] || '';
      clearInterval(barT); var b = $$('#jvBars i');
      if (s === 'speaking' || s === 'listening') barT = setInterval(function () { b.forEach(function (i) { i.style.height = (6 + Math.random() * (s === 'listening' ? (turn && turn.partial ? 44 : 12) : 46)) + 'px'; }); }, 110);
      else b.forEach(function (i) { i.style.height = '6px'; });
    } else if (ui === 'coding') {
      $('#jvCoachOrb').className = 'jv-mini-orb sm' + (s === 'speaking' ? ' talk' : s === 'listening' ? ' hear' : '');
      $('#jvCoachState').textContent = { speaking: 'Jarvis is speaking', listening: 'Listening…', thinking: 'Reviewing…', loading: 'Loading…' }[s] || 'Jarvis';
      $('#jvCMic').classList.toggle('rec', s === 'listening');
    } else {
      $('#jvAskMic').classList.toggle('rec', s === 'listening');
    }
  }
  function status(t) { if (ui === 'ask') $('#jvAskIn').placeholder = t; else caption(t); }
  function log(who, html, cls) {
    var d = document.createElement('div'); d.className = 'jv-msg ' + (who === 'me' ? 'me ' : '') + (cls || '');
    d.innerHTML = '<div class="jv-who">' + (who === 'me' ? 'YOU' : 'JARVIS') + '</div>' + html;
    $('#jvDrawer').appendChild(d); $('#jvDrawer').scrollTop = 1e6;
  }
  function jsay(text) { if (ui === 'vm') log('j', esc(text)); return say(text); }
  function words(t) { return t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }

  /* ================= 1. Ask Jarvis: search all of Techno ================= */
  var speakAnswers = T.store('jv-speak') !== false, askCur = null;
  function paintSpk() { $('#jvAskSpk').classList.toggle('on', speakAnswers); $('#jvAskSpk').setAttribute('aria-pressed', speakAnswers); }
  function bubble(html, me) { var d = document.createElement('div'); d.className = 'jv-bub' + (me ? ' me' : ''); d.innerHTML = html; $('#jvStream').appendChild(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return d; }
  /* word search finds candidates, then the on-device model re-ranks them by meaning */
  function smartSearch(q, n) {
    var cand = T.search(bank, q, 40), seen = {};
    cand.forEach(function (i) { seen[i] = 1; });
    (q.toLowerCase().match(/[a-z0-9+#]{3,}/g) || []).filter(function (w) { return !STOP[w] && !/^(how|does|what|keep|work|make|from|into|when|why)$/.test(w); }).forEach(function (w) {
      T.search(bank, w, 15).forEach(function (i) { if (!seen[i]) { seen[i] = 1; cand.push(i); } });   // each word on its own, so rare words like "kafka" get candidates too
    });
    return Brain.load().then(function () { return Brain.rank(q, cand.map(function (i) { return bank.q[i][0]; })); }).then(function (sims) {
      if (!sims) return cand.slice(0, n);
      return cand.map(function (i, k) { return [sims[k] + (k < 40 ? (40 - k) * 0.002 : 0), i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, n).map(function (x) { return x[1]; });
    });
  }
  function repoSearch(q, qs) {
    var t = q.toLowerCase();
    var tracks = bank.tracks.filter(function (tr) { return t.indexOf(tr[1].toLowerCase().split(' ')[0]) >= 0 || tr[1].toLowerCase().indexOf(t.trim()) >= 0; }).slice(0, 2);
    var cl = bank.clusters.map(function (c, i) { return [c, i]; }).filter(function (x) { var n = x[0][0].toLowerCase(); return t.trim().length > 2 && (n.indexOf(t.trim()) >= 0 || sig(q).length && sig(q).every(function (w) { return n.indexOf(w) >= 0; })); }).slice(0, 3);
    var pages = SITE.filter(function (p) { return p[2].test(q); });
    return { qs: qs, tracks: tracks, clusters: cl, pages: pages };
  }
  function ask(q) {
    q = (q || '').trim(); if (!q || !bank) return;
    hush(); bubble(esc(q), true); $('#jvAskIn').value = '';
    var c = words(q), n = c.split(' ').length;
    if (askCur && n <= 6 && /\b(deeper|more detail|elaborate|tell me more)\b/.test(c)) return askDeeper();
    if (askCur && n <= 6 && /\b(quiz|test|interview)\b.*\bme\b/.test(c)) return startInterview({ pin: askCur.q });
    if (askCur && n <= 6 && /\b(code|snippet)\b/.test(c)) return askCode();
    var query = q.replace(/^(hey |ok )?(jarvis )?(can you |please )?(explain|tell me about|what is|what are|what s|how does|how do|teach me)\s+/i, '');
    var wait1 = bubble('<span class="muted">Searching Techno…</span>');
    smartSearch(query, 7).then(function (qs) { wait1.remove(); showResults(repoSearch(query, qs)); });
  }
  function showResults(r) {
    if (r.pages.length) bubble('Techno has a page for that:<div class="jv-more">' + r.pages.map(function (p) { return '<a href="' + ROOT + p[1] + '">' + esc(p[0]) + ' <small>' + esc(p[3]) + '</small></a>'; }).join('') + '</div>');
    if (!r.qs.length && !r.pages.length && !r.tracks.length) { var none = 'I couldn\'t find that in Techno. Try other words, like the name of a concept.'; bubble(esc(none)); if (speakAnswers) say(none); return; }
    var more = r.qs.slice(1).map(function (i) { var x = bank.q[i]; return '<a href="' + ROOT + 'q/' + x[3] + '.html">' + esc(x[0]) + ' <small>' + esc(trackName(x)) + '</small></a>'; })
      .concat(r.tracks.map(function (tr) { return '<a href="' + ROOT + 'topics.html#' + tr[0] + '">Track: ' + esc(tr[1]) + ' <small>all questions</small></a>'; }))
      .concat(r.clusters.map(function (x) { return '<a href="' + ROOT + 'topics.html#' + bank.tracks[x[0][1]][0] + '">Topic: ' + esc(x[0][0]) + ' <small>' + esc(bank.tracks[x[0][1]][1]) + '</small></a>'; }))
;
    if (!r.qs.length) { bubble('Here\'s where that lives in Techno:<div class="jv-more">' + more.join('') + '</div>'); if (speakAnswers) say('Here\'s where that lives in Techno.'); return; }
    var q0 = bank.q[r.qs[0]], b = bubble('<div class="jv-qt">' + esc(trackName(q0)) + '</div><h4>' + esc(q0[0]) + '</h4><div class="jv-body-t muted">Reading Techno\'s answer…</div>');
    readAnswer(q0[3]).catch(function () { return null; }).then(function (info) {
      askCur = { q: q0, info: info, bub: b };
      var text = info && info.summary ? info.summary.slice(0, 620) : 'Techno has this question but no written answer yet.';
      b.querySelector('.jv-body-t').className = 'jv-body-t'; b.querySelector('.jv-body-t').textContent = text;
      var cs = trackId(q0) === 'cs' && info && info.java;
      b.insertAdjacentHTML('beforeend', '<div class="acts"><button type="button" data-a="read">Read aloud</button>' + (info && info.deep ? '<button type="button" data-a="deep">Go deeper</button>' : '') +
        '<button type="button" data-a="quiz">Quiz me by voice</button>' + (info && info.code ? '<button type="button" data-a="code">Show code</button>' : '') + (cs ? '<button type="button" data-a="practise">Practise coding it</button>' : '') +
        '<a href="' + ROOT + 'q/' + q0[3] + '.html">Open full answer</a></div>' + (more.length ? '<div class="jv-more">' + more.join('') + '</div>' : ''));
      b.querySelector('.acts').addEventListener('click', function (e) {
        var a = e.target.closest('[data-a]'); if (!a) return; askCur = { q: q0, info: info, bub: b };
        ({ read: function () { say(text); }, deep: askDeeper, quiz: function () { startInterview({ pin: q0 }); }, code: askCode, practise: function () { startCoding(q0); } })[a.dataset.a]();
      });
      if (speakAnswers) say(text);
    });
  }
  function askDeeper() {
    if (!askCur || !askCur.info) return;
    var d = askCur.info.deep || 'That\'s everything Techno has on it. Open the full answer for diagrams and code.';
    bubble('<div class="jv-qt">Going deeper · ' + esc(askCur.q[0]) + '</div>' + esc(d.slice(0, 900)));
    if (speakAnswers) say(d.slice(0, 700));
  }
  function askCode() {
    if (!askCur || !askCur.info || !askCur.info.code) { bubble('This answer has no code example.'); return; }
    bubble('<div class="jv-qt">' + esc((askCur.info.lang || 'code').toUpperCase()) + ' · ' + esc(askCur.q[0]) + '</div><pre></pre>').querySelector('pre').textContent = askCur.info.code;
  }
  function askMic() {
    if (turn && ui === 'ask') { finishTurn($('#jvAskIn').value.trim()); return; }
    ui = 'ask'; hush();
    var ph = $('#jvAskIn').placeholder;
    ears.ensure().then(function (ok) {
      if (!ok) return;
      $('#jvAskIn').placeholder = 'Listening… just ask';
      return listen().then(function (a) { $('#jvAskIn').placeholder = ph; setState('idle'); if (a) ask(a.text); });
    });
  }

  /* ================= 2. Mock interview (open-ended) ================= */
  function detectSkills(text) { return SKILLS.filter(function (s) { return s[1].test(text); }); }
  function skippedMap(m) { return T.store('jv-skip-' + (m || mode)) || {}; }
  function activeSkills(text) { var sk = skippedMap(); return detectSkills(text).filter(function (s) { return !sk[s[0]]; }); }
  function showFound() {
    var all = detectSkills($('#jvSrc').value), sk = skippedMap();
    var active = all.filter(function (s) { return !sk[s[0]]; });
    var avoided = all.length - active.length;
    if (!all.length) { $('#jvFound').innerHTML = '<span class="muted jv-small">Paste text and Jarvis finds the skills to ask about.</span>'; return; }
    var html = active.length
      ? '<span class="muted jv-small" style="margin-right:4px">Jarvis will ask about:</span>' + active.map(function (s) {
          return '<span class="jv-chip ok">' + esc(s[0]) + '<button type="button" class="jv-chip-x" data-skip="' + esc(s[0]) + '" aria-label="Avoid ' + esc(s[0]) + '" title="Avoid ' + esc(s[0]) + '">&times;</button></span>';
        }).join('')
      : '<span class="muted jv-small" style="margin-right:4px">All detected topics avoided.</span>';
    if (avoided) html += '<button type="button" class="jv-link" id="jvRestoreSkills">Restore ' + avoided + ' avoided</button>';
    $('#jvFound').innerHTML = html;
  }
  function storyLine(text) {
    var lines = text.split('\n').map(function (l) { return l.replace(/^[-•*·\s]+/, '').trim(); }).filter(function (l) { return l.length > 25; });
    return lines.find(function (l) { return /\d/.test(l) && /(built|cut|reduc|improv|moved|added|led|migrat|design|raised|implement)/i.test(l) && !/·.*\d{4}/.test(l); }) || lines[1] || '';
  }
  function queryRe() {
    var w = ($('#jvQuery').value || '').trim().split(/\s+/).filter(function (x) { return x.length > 1; });
    return w.length ? new RegExp(w.map(function (x) { return '(?=.*' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')'; }).join(''), 'i') : null;
  }
  function topicFilter() {
    var tr = $('#jvTrack').value, qre = queryRe(), rv = $('#jvRev').checked && mode === 'topic';
    return function (q) { return (!tr || trackId(q) === tr) && (!qre || qre.test(q[0])) && (!rv || T.progress[q[3]] === 'review'); };
  }
  function countMatches() { if (bank && (mode === 'topic' || mode === 'code')) $('#jvMatch').textContent = bank.q.filter(topicFilter()).length.toLocaleString() + ' questions match'; }
  /* An endless question source: each call returns the next item, or null when nothing is left. */
  function makeQueue(pin) {
    var used = {}, count = 0, si = 0, text = $('#jvSrc').value, skills = activeSkills(text), storyDone = mode !== 'resume' || !!pin;
    var introDone = mode !== 'resume' || !!pin;   // resume rounds open with "Tell me about yourself"
    if (mode === 'jd') { var must = text.split(/nice to have/i)[0]; skills.sort(function (a, b) { return (b[1].test(must) ? 1 : 0) - (a[1].test(must) ? 1 : 0); }); }
    var behav = BEHAV.test(text);
    return function next() {
      count++;
      if (pin) {
        if (count === 1) { used[pin[3]] = 1; return Promise.resolve({ kind: $('#jvTeach').checked && mode === 'topic' ? 'teach' : 'bank', q: pin }); }
        var nx = pickWhere(function (q) { return q[1] === pin[1]; }, 1, used)[0] || pickWhere(function (q) { return trackOf(q) === trackOf(pin); }, 1, used)[0];
        return Promise.resolve(nx ? { kind: 'bank', q: nx } : null);
      }
      if (mode === 'resume' || mode === 'jd') {
        if (!introDone) {
          introDone = true;
          return Promise.resolve({ kind: 'story', title: 'Tell me about yourself', skill: 'Introduction',
            ask: 'Let\'s start with a quick introduction. Tell me about yourself: your current role, the work you are most proud of, and what you are looking for next.',
            info: { terms: MY_INTRO.terms.slice(), ideas: MY_INTRO.ideas.slice(), summary: MY_INTRO.summary, deep: '', code: '' } });
        }
        if (!storyDone) {
          storyDone = true; var line = storyLine(text);
          if (line) return Promise.resolve({ kind: 'story', title: 'From your resume: "' + line + '"', ask: 'Let\'s start with your resume. You wrote: ' + line + '. Walk me through it. What was the problem, what did you do, and how did you measure the result?',
            info: { terms: ['problem', 'because', 'trade-off', 'result', 'measured', 'I built'], ideas: ['I explained the problem we had and why it mattered.', 'I described what I personally built and the design choices I made.', 'I measured the result with a concrete number.'], summary: 'A strong project answer follows STAR: the situation and problem, what you personally did and why, the trade-offs you weighed, and a measured result.' } });
        }
        if (behav && count % 4 === 0) { var bq = pickWhere(function (q) { return trackId(q) === 'behavioural'; }, 1, used)[0]; if (bq) return Promise.resolve({ kind: 'bank', q: bq, skill: 'Behavioural' }); }
        for (var k = 0; k < skills.length; k++) {
          var s = skills[(si + k) % skills.length], got = pickWhere(function (q) { return s[2].test(q[0]) && trackId(q) !== 'behavioural'; }, 1, used)[0];
          if (got) { si = (si + k + 1) % skills.length; return Promise.resolve({ kind: 'bank', q: got, skill: s[0] }); }
        }
        var any = pickWhere(function (q) { return trackId(q) === 'behavioural'; }, 1, used)[0];
        return Promise.resolve(any ? { kind: 'bank', q: any, skill: 'Behavioural' } : null);
      }
      var filt = topicFilter();
      if (mode === 'topic') { var q1 = pickWhere(filt, 1, used)[0]; return Promise.resolve(q1 ? { kind: $('#jvTeach').checked ? 'teach' : 'bank', q: q1 } : null); }
      var tries = 0;   // code walkthrough: next question whose answer has a real snippet
      return (function find() {
        var c = pickWhere(filt, 1, used)[0]; if (!c || tries++ > 30) return Promise.resolve(null);
        return readAnswer(c[3]).then(function (info) { return info && info.code ? { kind: 'code', q: c, info: info } : find(); }, find);
      })();
    };
  }
  function band(v) { return v >= 7 ? 'ok' : v >= 4.5 ? 'warn' : 'bad'; }
  function getAnswer() {
    return listen().then(function (a) {
      if (!a || !S || S.ended) return null;
      log('me', esc(a.text));
      var c = words(a.text), short = c.split(' ').length <= 6;
      if (short && (/\b(end|stop|finish)\b.*\b(interview|session|it)\b/.test(c) || /^(end|stop|stop now|that s all|i m done)$/.test(c))) { S.ended = true; return null; }
      if (short && /\b(pause|hold on|wait)\b/.test(c)) { pauseToggle(true); return getAnswer(); }
      if (short && /\b(repeat|say (that|it) again|pardon)\b/.test(c)) return say(S.lastAsk).then(getAnswer);
      if (short && /\bhint\b/.test(c)) return hint().then(getAnswer);
      if (short && /\b(skip|next question|pass)\b/.test(c)) return { skip: true };
      if (short && /\bslower\b/.test(c)) { S.rateMul = 0.85; return jsay('Okay, slowing down.').then(getAnswer); }
      if (short && /\bfaster\b/.test(c)) { S.rateMul = 1.15; return jsay('Okay, speeding up.').then(getAnswer); }
      if (short && /\b(i don t know|no idea|not sure|i forgot|don t remember|tell me the answer|what s the answer)\b/.test(c)) return { dunno: true, text: a.text, secs: a.secs };
      return a;
    });
  }
  function hint() {
    var it = S.items[S.i]; if (!it || !it.info) return Promise.resolve();
    var said = (S.said || '').toLowerCase(), left = (it.info.terms || []).filter(function (t) { return said.indexOf(t.toLowerCase()) < 0; });
    return jsay(left.length ? 'Hint: think about ' + left.slice(0, 2).join(', and ') + '.' : 'Hint: ' + ((it.info.ideas || [])[0] || 'give a concrete example from your work') + '');
  }
  function short(s, n) { var w = s.split(/\s+/); return w.length > (n || 22) ? w.slice(0, n || 22).join(' ') + '…' : s; }
  function fbCard(j, it) {
    return '<b>' + (j.total >= 7 ? 'Strong' : j.total >= 4.5 ? 'Decent' : 'Needs work') + ' · ' + j.total + '/10</b>' + (j.semantic ? ' <span class="muted jv-small">judged on meaning</span>' : '') +
      '<div class="jv-scores"><div class="jv-sc"><b>' + j.cover + '</b><small>Key ideas</small></div><div class="jv-sc"><b>' + j.relevance + '</b><small>On topic</small></div><div class="jv-sc"><b>' + j.depth + '</b><small>Depth</small></div><div class="jv-sc"><b>' + j.example + '</b><small>Example</small></div></div>' +
      '<div class="jv-chips">' + j.hit.map(function (t) { return '<span class="jv-chip ok">✓ ' + esc(t) + '</span>'; }).join('') + j.miss.map(function (t) { return '<span class="jv-chip bad">✗ ' + esc(t) + '</span>'; }).join('') + '</div>' +
      (j.ideasMiss.length ? '<div class="jv-small" style="margin-top:6px"><b>Missed idea:</b> ' + esc(short(j.ideasMiss[0], 40)) + '</div>' : '') +
      (it.q ? '<div class="jv-small" style="margin-top:6px"><a href="' + ROOT + 'q/' + it.q[3] + '.html" target="_blank" rel="noopener">Open the full answer ↗</a></div>' : '');
  }
  function infoFor(it) {
    var prep = (it.kind === 'story' || it.info) ? Promise.resolve(it.info) : readAnswer(it.q[3]).catch(function () { return null; });
    return prep.then(function (info) {
      it.info = info && (info.terms.length || info.ideas.length) ? info : { terms: it.q[0].split(/\W+/).filter(function (w) { return w.length > 4 && !STOP[w.toLowerCase()]; }).slice(0, 5), ideas: [], summary: (info && info.summary) || '', deep: '', code: '' };
      if (it.q && trackId(it.q) === 'behavioural') { it.info.terms = ['situation', 'task', 'action', 'result', 'learned']; it.info.ideas = ['I described the situation and what was at stake.', 'I explained the specific actions I personally took.', 'I shared a measurable result and what I learned.']; }
      return it.info;
    });
  }
  function runItem(it) {
    return infoFor(it).then(function (info) {
      if (ENG[engine] && ENG[engine].keyterms) ENG[engine].keyterms((info.terms || []).concat(S.terms));
      var title = it.title || it.q[0];
      $('#jvCapQ').textContent = (mode === 'agent' ? 'Quiz' : 'Question ' + (S.i + 1)) + ' · ' + (it.skill || (it.q ? trackName(it.q) : 'Your resume'));
      $('#jvProg').textContent = S.res.length ? 'Average ' + avgScore() + '/10 · ' + S.res.length + ' answered' : '';
      $('#jvCodeP').hidden = it.kind !== 'code';
      if (it.kind === 'code') { $('#jvCodeH').textContent = (info.lang || 'code').toUpperCase() + ' · from "' + title.slice(0, 60) + '"'; $('#jvCode').textContent = info.code; }
      var intro = Promise.resolve(), ask;
      if (it.kind === 'teach' && info.summary) {
        intro = jsay('Let\'s learn: ' + title + '. ' + info.summary.slice(0, 600));
        ask = 'Now explain it back to me in your own words.';
      } else if (it.kind === 'code') ask = 'Here is a ' + (info.lang || '') + ' snippet from the answer to: ' + title + '. Walk me through what this code does, and which concept it shows.';
      else ask = it.ask || (/[?]$|^(what|why|how|when|which|who|explain|describe|design|compare|can|is|are|do|does|tell)\b/i.test(title) ? title : 'Tell me about: ' + title + '.');
      return intro.then(function () {
        if (S.ended) return;
        S.lastAsk = ask; S.said = ''; it.asked = ask;
        return jsay(ask).then(function () { return S.ended ? null : getAnswer(); }).then(function (a) { return converse(it, a, title); });
      });
    });
  }
  /* The conversational part: react to what was said, like a person would. */
  function converse(it, a, title) {
    if (!a || S.ended) return;
    var info = it.info;
    if (a.skip) { S.res.push({ it: it, title: title, s: { total: 0, hit: [], miss: info.terms, ideasMiss: info.ideas || [] } }); return jsay('No problem, moving on.'); }
    if (a.dunno) {
      it.taught = true;
      return jsay('That\'s okay. Here\'s the core idea. ' + (info.summary ? info.summary.slice(0, 420) : (info.ideas || []).slice(0, 2).join(' ')) + ' Now try saying it back in your own words.')
        .then(function () { return S.ended ? null : getAnswer(); }).then(function (b) { return converse(it, b && b.dunno ? { skip: true } : b, title); });
    }
    S.said = (S.said ? S.said + ' ' : '') + a.text; setState('thinking');
    return Brain.judge(S.said, info, title).then(function (j) {
      if (S.ended) return;
      if (j.offTopic && !it.redirected) {
        it.redirected = true;
        return jsay('Hmm, I don\'t think that answers it. The question is about ' + short(title, 14) + '. Want to try again? Or say "I don\'t know" and I\'ll explain.')
          .then(function () { return S.ended ? null : getAnswer(); }).then(function (b) { S.said = ''; return converse(it, b, title); });
      }
      if (!it.followed && j.cover < 7 && (j.miss.length || j.ideasMiss.length)) {
        it.followed = true;
        var praise = j.praise ? 'Good, you said "' + short(j.praise, 10) + '". ' : (j.hit.length ? 'Good, you covered ' + j.hit[0] + '. ' : 'Okay. ');
        var gap = j.miss.length ? 'What about ' + j.miss[0] + '? How does that fit in?' : 'One more thing: can you explain this part? ' + short(j.ideasMiss[0], 24);
        it.followQ = gap;
        return jsay(praise + gap).then(function () { return S.ended ? null : getAnswer(); }).then(function (b) {
          if (!b || S.ended) return record(it, title, j);
          if (b.skip || b.dunno) return record(it, title, j, b.dunno);
          S.said += ' ' + b.text;
          return Brain.judge(S.said, info, title).then(function (j2) { return record(it, title, j2); });
        });
      }
      return record(it, title, j);
    });
  }
  function record(it, title, j, explain) {
    it.answer = S.said; S.res.push({ it: it, title: title, s: j });
    log('j', fbCard(j, it), 'fb');
    if (S.ended) return;
    var verdict = j.total >= 7 ? 'Nice, that\'s a strong answer.' : j.total >= 4.5 ? 'Decent answer.' : 'That one needs more work.';
    var missing = j.ideasMiss.length && j.total < 8 ? ' The piece to add: ' + short(j.ideasMiss[0], 26) : (j.miss.length ? ' Also mention ' + j.miss.slice(0, 2).join(' and ') + '.' : '');
    var tip = j.example < 6 && j.total < 8 ? ' And give a real example from your work.' : '';
    if (explain || j.total < 5.5) {
      return jsay(verdict + missing + tip + ' Want me to explain the full answer, or move on?').then(function () { return S.ended ? null : getAnswer(); }).then(function (b) {
        if (b && !b.skip && /\b(yes|yeah|sure|explain|tell me|please|ok|okay|go ahead)\b/.test(words(b.text || '')) || (b && b.dunno)) {
          it.explained = true;
          return jsay((it.info.summary || '').slice(0, 520) + (it.info.deep ? ' ' + it.info.deep.slice(0, 260) : '') + ' Okay, next one.');
        }
      });
    }
    return jsay(verdict + missing + tip);
  }
  function avgScore() { var r = S.res; return r.length ? Math.round(r.reduce(function (a, x) { return a + x.s.total; }, 0) / r.length * 10) / 10 : 0; }

  /* ================= pause / stop ================= */
  function pauseToggle(force) {
    if (!S) return;
    S.paused = force === undefined ? !S.paused : force;
    $('#jvPause').classList.toggle('act', S.paused); $('#jvPauseL').textContent = S.paused ? 'Resume' : 'Pause';
    $('#jvPause').innerHTML = S.paused ? '<svg class="i" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>' : '<svg class="i jv-ic-pause" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>';
    if (S.paused) { hush(); ears.pause(); setState('paused'); }
    else if (turn) { setState('listening'); ears.resume(); }
  }

  /* ================= session lifecycle ================= */
  function openVm(title) {
    ui = 'vm'; document.body.classList.add('jv-open'); $('#jvVm').hidden = false; $('#jvDrawer').innerHTML = ''; $('#jvTypeBar').hidden = true; $('#jvCodeP').hidden = true;
    $('#jvTitle').textContent = title; $('#jvProg').textContent = ''; $('#jvCapQ').textContent = ''; pauseIcon();
  }
  function pauseIcon() { $('#jvPause').classList.remove('act'); $('#jvPauseL').textContent = 'Pause'; $('#jvPause').innerHTML = '<svg class="i jv-ic-pause" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'; }
  function newSession(m) {
    S = { kind: m, items: [], i: 0, res: [], rateMul: 1, state: 'loading', ended: false, paused: false, terms: activeSkills($('#jvSrc').value).map(function (s) { return s[0]; }), t0: Date.now() };
    T.store('jv-engine', engine); T.store('jv-voice', $('#jvVoice').value);
  }
  function warmUp() {
    setState('loading'); status('Getting ready…');
    return Promise.all([ears.ensure(), Brain.load(), loadNeural()]).then(function (r) {
      if (!r[0] && ui === 'vm') $('#jvTypeBar').hidden = false;
    });
  }
  function startInterview(opt) {
    if (!bank || S) return;
    opt = opt || {};
    var pin = opt.pin || pinned;
    if (pin && mode !== 'code') mode = 'topic';
    newSession('interview');
    openVm(pin ? 'Practising · ' + short(pin[0], 8) : { resume: 'Mock interview · resume', jd: 'Mock interview · job description', topic: 'Topic trainer', code: 'Code walkthrough' }[mode]);
    var next = makeQueue(pin);
    warmUp().then(function () {
      var intro = 'Hi, I\'m Jarvis. ' + (mode === 'topic' ? 'Let\'s go topic by topic.' : 'I\'ll be your interviewer.') + ' There\'s no fixed number of questions: say stop whenever you want to finish. Think out loud, and I\'ll listen until you pause.';
      return jsay(intro);
    }).then(function loop() {
      if (S.ended) return;
      return next().then(function (it) {
        if (!it) return jsay('That\'s every question that matches. Great work.').then(function () { S.ended = true; });
        S.items.push(it); S.i = S.items.length - 1;
        return runItem(it).then(loop);
      });
    }).catch(function (e) { console.error(e); }).then(finish);
  }
  function startTalk() {
    if (!bank || S) return;
    mode = 'agent'; newSession('agent'); openVm('Voice conversation');
    warmUp().then(runAgent).catch(function (e) { console.error(e); }).then(finish);
  }
  /* voice agent: free conversation over the bank */
  function runAgent() {
    var results = [], ri = 0, cur = null;
    $('#jvCapQ').textContent = 'Ask Jarvis';
    function heard() { return listen().then(function (a) { if (a && S && !S.ended) log('me', esc(a.text)); return S && !S.ended ? a : null; }); }
    function present(idx) {
      var q = bank.q[idx];
      cur = { kind: 'bank', q: q, discussed: true }; S.items.push(cur); S.i = S.items.length - 1;
      $('#jvCodeP').hidden = true;
      $('#jvCapQ').textContent = trackName(q) + (results.length > 1 ? ' · match ' + (ri + 1) + ' of ' + results.length : '');
      return infoFor(cur).then(function (info) {
        var body = info.summary ? info.summary.slice(0, 520) : 'Techno has this question, but no written answer yet.';
        S.lastAsk = 'From Techno: ' + q[0] + '. ' + body;
        return jsay(S.lastAsk + ' Say go deeper, quiz me' + (info.code ? ', show me the code' : '') + ', or ask something else.');
      });
    }
    function step() {
      if (!S || S.ended) return;
      return heard().then(function (a) {
        if (!a) return;
        var c = words(a.text), n = c.split(' ').length;
        if (n <= 5 && /\b(end|stop|finish|bye|goodbye|that s all)\b/.test(c)) { S.ended = true; return jsay('Okay. I\'ve saved your notes. Good luck!'); }
        if (n <= 4 && /\b(pause|hold on|wait)\b/.test(c)) { pauseToggle(true); return step(); }
        if (n <= 6 && /\b(repeat|say that again|pardon)\b/.test(c)) return say(S.lastAsk || 'Ask me about any topic.').then(step);
        if (cur && n <= 8 && /\b(deeper|more detail|details|elaborate|tell me more|advanced)\b/.test(c)) {
          var d = cur.info.deep || ''; cur.deepSaid = d;
          return jsay(d ? 'Going deeper. ' + d.slice(0, 700) : 'That\'s everything Techno has on it. Want me to quiz you?').then(step);
        }
        if (cur && n <= 8 && /\b(quiz|test|interview|grill|ask)\b.*\bme\b|\bme\b.*\bquiz\b/.test(c)) {
          var qi = { kind: 'bank', q: cur.q, info: cur.info }; S.items.push(qi); S.i = S.items.length - 1;
          return runItem(qi).then(function () { return S.ended ? null : jsay('What next? Ask another topic, or say stop.'); }).then(step);
        }
        if (cur && n <= 8 && /\b(code|snippet|example)\b/.test(c) && /\b(show|see|give|read)\b/.test(c)) {
          if (!cur.info.code) return jsay('This answer has no code example. Want me to go deeper instead?').then(step);
          $('#jvCodeP').hidden = false; $('#jvCodeH').textContent = (cur.info.lang || 'code').toUpperCase() + ' · from "' + cur.q[0].slice(0, 60) + '"'; $('#jvCode').textContent = cur.info.code; cur.codeShown = true;
          return jsay('The code is on screen. Take a look, and say quiz me if you want to walk me through it.').then(step);
        }
        if (results.length && n <= 5 && /\b(next|another|other one|different one)\b/.test(c)) {
          ri++;
          if (ri < results.length) return present(results[ri]).then(step);
          return jsay('That was the last match. Ask me something else.').then(step);
        }
        var query = c.replace(/^(hey |ok |okay )?(jarvis )?(can you |could you |please )?(explain|tell me about|tell me|what is|what are|what s|how does|how do|teach me|talk about)\s+/, '');
        setState('thinking');
        return smartSearch(query, 5).then(function (rs) {
          results = rs; ri = 0;
          if (!results.length) return jsay('I couldn\'t find that in Techno. Try saying it in other words.').then(step);
          return present(results[0]).then(step);
        });
      });
    }
    return jsay('Hi, I\'m Jarvis. Ask me about any interview topic, like Kafka ordering, deadlocks or RAG. I answer from Techno, and you can say go deeper, quiz me, show me the code, or stop.').then(step);
  }

  /* ================= 3. Coding round (Java) ================= */
  var CM = null, C = null;
  function csSets() {
    var cs = bank.tracks.findIndex(function (t) { return t[0] === 'cs'; }), counts = {};
    bank.q.forEach(function (q) { if (bank.clusters[q[1]][1] === cs) counts[q[1]] = (counts[q[1]] || 0) + 1; });
    var ids = Object.keys(counts).map(Number).sort(function (a, b) { return counts[b] - counts[a]; });
    $('#jvSets').innerHTML = '<button type="button" class="jv-chip on" data-c="">All CS &amp; DSA</button>' + ids.map(function (i) { return '<button type="button" class="jv-chip" data-c="' + i + '">' + esc(bank.clusters[i][0]) + ' · ' + counts[i] + '</button>'; }).join('');
  }
  function stripComments(c) { return c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)'/g, "''"); }
  function matchClose(c, i, open, close) {   // index just past the bracket that closes the one at c[i]
    for (var d = 0; i < c.length; i++) { if (c[i] === open) d++; else if (c[i] === close && --d === 0) return i + 1; }
    return c.length;
  }
  function loopDepth(c) {   // deepest nesting of for/while loops (loop headers skipped, so their ';' don't confuse it)
    var max = 0, depth = 0, stack = [], pending = false, i = 0, m;
    while (i < c.length) {
      var rest = c.slice(i);
      if ((m = /^\b(for|while)\s*\(/.exec(rest)) && (i === 0 || !/\w/.test(c[i - 1]))) { i = matchClose(c, i + m[0].length - 1, '(', ')'); pending = true; continue; }
      if ((m = /^\bdo\b/.exec(rest)) && (i === 0 || !/\w/.test(c[i - 1]))) { pending = true; i += 2; continue; }
      var ch = c[i];
      if (ch === '{') { stack.push(pending); if (pending) { depth++; max = Math.max(max, depth); } pending = false; }
      else if (ch === '}') { if (stack.pop()) depth--; }
      else if (ch === ';' && pending) { max = Math.max(max, depth + 1); pending = false; }
      i++;
    }
    return max;
  }
  function methods(c) {   // [{name, body}] for every method declaration
    var out = [], re = /\b[\w<>\[\],]+\s+(\w+)\s*\([^)]*\)\s*(?:throws [\w, ]+)?\s*\{/g, m;
    while ((m = re.exec(c))) {
      if (/^(if|for|while|switch|catch|synchronized|return|new|else)$/.test(m[1])) continue;
      var start = m.index + m[0].length - 1; out.push({ name: m[1], body: c.slice(start, matchClose(c, start, '{', '}')) });
    }
    return out;
  }
  function javaFeatures(code) {
    var c = stripComments(code || ''), ms = methods(c);
    var recursion = ms.some(function (mt) { return mt.name !== 'main' && new RegExp('\\b' + mt.name + '\\s*\\(').test(mt.body.slice(1)); });
    var main = ms.find(function (mt) { return mt.name === 'main'; });
    if (main && ms.length > 1) c = c.replace(main.body, '{}');   // judge the solution methods, not the demo main()
    var f = {
      map: /\b(HashMap|TreeMap|LinkedHashMap|Map\s*<)/.test(c), set: /\b(HashSet|TreeSet|LinkedHashSet|Set\s*<)/.test(c), stack: /\b(Stack|Deque|ArrayDeque)\b|\.push\(|\.pop\(/.test(c),
      queue: /\b(Queue\s*<|LinkedList)\b|\.offer\(|\.poll\(/.test(c), heap: /PriorityQueue/.test(c), sb: /StringBuilder|StringBuffer/.test(c),
      sort: /(Arrays|Collections)\.sort|\.sort\(|\.sorted\(/.test(c), recursion: recursion,
      twoPtr: /while\s*\(\s*\w+\s*<=?\s*\w+\s*\)/.test(c) && /\b(left|lo|low|start|i)\s*\+\+|\b(right|hi|high|end|j)\s*--/.test(c),
      binary: /\bmid\s*=|\/\s*2\b|>>>\s*1/.test(c) && /while|return/.test(c), dp: /\b(dp|memo|cache)\s*[\[=.]/.test(c),
      bit: /[^&|]&[^&=]|\^|<<|>>/.test(c.replace(/List<[^>]*>|Map<[^>]*>|Set<[^>]*>/g, '')), chars: /toCharArray|charAt/.test(c),
      nullChk: /==\s*null|!=\s*null|\.isEmpty\(\)|\.length\s*(==|<=|<)\s*[012]\b|\.size\(\)\s*(==|<=)\s*0|\b\w+\s*<=\s*1\b/.test(c),
      ret: /\breturn\b/.test(c), print: /System\.out/.test(c), loops: (c.match(/\b(for|while)\b/g) || []).length, depth: loopDepth(c), lines: c.split('\n').filter(function (l) { return l.trim(); }).length
    };
    var rank = f.depth >= 3 ? 4 : f.depth === 2 ? 3 : f.depth === 1 ? (f.sort ? 2.5 : 2) : f.binary ? 1 : 0;
    if (f.depth === 1 && f.sort) rank = 2.5; if (f.depth === 0 && f.sort) rank = 2.5;
    f.rank = rank; f.big = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n³)'][[0, 1, 2, 2.5, 3, 4].indexOf(rank)] || 'O(n)';
    if (f.recursion && !f.dp && f.depth === 0) f.big = 'recursive';
    return f;
  }
  function syntaxIssues(code) {
    var c = stripComments(code), out = [], pairs = { '(': ')', '[': ']', '{': '}' }, st = [];
    for (var i = 0; i < c.length; i++) { var ch = c[i]; if (pairs[ch]) st.push(pairs[ch]); else if (/[)\]}]/.test(ch)) { if (st.pop() !== ch) { out.push('Brackets don\'t match near character ' + i + '.'); break; } } }
    if (!out.length && st.length) out.push('A "' + st[st.length - 1] + '" is missing: some block or call is never closed.');
    c.split('\n').forEach(function (l, n) {
      var t = l.trim();
      if (!t || /[{};,:]$|^\s*[@}]|^(for|if|while|else|do|try|catch|finally|switch|case|default|class|public|private|protected|static|import|package)\b.*[{)]?$/.test(t) || /^\)|\($/.test(t) || /[&|+\-*/,(]$/.test(t)) return;
      if (/=|\w\s*\(.*\)$|\b(return|break|continue)\b/.test(t) && out.length < 3) out.push('Line ' + (n + 1) + ' may be missing a semicolon: "' + t.slice(0, 50) + '"');
    });
    var m = c.match(/(?:public|private|protected|static|\s)+(?!void\b)(int|long|boolean|String|double|char|int\[\]|List<[^>]+>|[A-Z]\w*(?:<[^>]+>)?(?:\[\])?)\s+\w+\s*\([^)]*\)\s*\{/);
    if (m && !/\breturn\b/.test(c)) out.push('Your method returns ' + m[1] + ' but there is no return statement.');
    return out;
  }
  var TECH = [
    ['map', 'a HashMap', 'gives O(1) lookups so you can remember what you have already seen'], ['set', 'a HashSet', 'tracks seen values in O(1)'],
    ['stack', 'a stack', 'handles last-in-first-out work like matching brackets or undo'], ['queue', 'a queue', 'processes items in order, as in BFS'],
    ['heap', 'a PriorityQueue', 'keeps the smallest or largest item ready in O(log n)'], ['sort', 'sorting first', 'makes the rest of the work simpler or enables two pointers'],
    ['recursion', 'recursion', 'breaks the problem into smaller copies of itself'], ['twoPtr', 'two pointers', 'walks from both ends to avoid a nested loop'],
    ['binary', 'binary search', 'halves the search space each step'], ['dp', 'dynamic programming', 'stores answers to sub-problems so they are not recomputed'],
    ['sb', 'a StringBuilder', 'builds strings in O(n) instead of repeated concatenation'], ['bit', 'bit manipulation', 'solves it with fast bitwise operations']
  ];
  function reviewJava(user, ref, approach) {
    var items = [], u = javaFeatures(user), r = javaFeatures(ref);
    var bodies = methods(stripComments(user)).map(function (m) { return m.body.replace(/[\s{}]/g, ''); }).join('');
    if (u.lines < 3 || bodies.length < 12) return { items: [['warn', 'Not enough code yet', 'Write your solution in the editor, then ask for a review.']], ok: false, say: 'Write a bit more code first, then ask me to review it.' };
    var syn = syntaxIssues(user);
    syn.forEach(function (s) { items.push(['bad', 'Syntax', s]); });
    if (!ref) {   // your own problem with no Techno solution: judge structure only
      items.push(['ok', 'Complexity ' + u.big, u.depth >= 2 ? 'Nested loops: ask yourself whether a HashMap, sorting or two pointers removes one.' : 'Looks efficient for a single pass.']);
      if (!u.nullChk) items.push(['warn', 'Edge cases', 'Handle empty or null input, and the smallest sizes.']);
      if (!u.ret && !u.print) items.push(['bad', 'No result', 'Your code never returns or prints the answer.']);
      var okNoRef = !items.some(function (x) { return x[0] === 'bad'; });
      if (approach) items.unshift(['ok', 'Your approach', '"' + short(approach, 30) + '"']);
      return { items: items, ok: okNoRef, say: (okNoRef ? 'The structure looks right and it runs in ' + u.big + '. ' : 'There are a few problems: ' + items.filter(function (x) { return x[0] === 'bad'; }).slice(0, 2).map(function (x) { return x[1]; }).join(', ') + '. ') + 'Techno has no reference solution for this one, so I can\'t check every detail of the logic.' };
    }
    var missing = [], matched = [];
    TECH.forEach(function (t) { if (r[t[0]] && !u[t[0]]) missing.push(t); else if (r[t[0]] && u[t[0]]) matched.push(t); });
    matched.forEach(function (t) { items.push(['ok', 'Good: ' + t[1], 'Techno\'s solution uses it too: it ' + t[2] + '.']); });
    missing.slice(0, 3).forEach(function (t) { items.push(['bad', 'Missing idea: ' + t[1], 'Techno\'s solution uses ' + t[1] + ', which ' + t[2] + '. Your code doesn\'t yet.']); });
    if (u.rank > r.rank && r.big !== 'recursive') items.push(['bad', 'Time complexity ' + u.big + ' vs ' + r.big, 'Your loops nest ' + u.depth + ' deep. Techno\'s solution runs in ' + r.big + '. Can you remove a loop?']);
    else items.push(['ok', 'Complexity ' + u.big, r.big && u.big !== r.big ? 'Techno\'s solution is ' + r.big + '.' : 'Same as Techno\'s solution.']);
    if (r.nullChk && !u.nullChk) items.push(['warn', 'Edge cases', 'Handle empty or null input, and the smallest sizes (0 or 1 element).']);
    if (r.ret && !u.ret && !u.print) items.push(['bad', 'No result', 'Your code never returns or prints the answer.']);
    var bad = items.filter(function (x) { return x[0] === 'bad'; }).length, ok = !bad;
    if (approach) items.unshift(['ok', 'Your approach', '"' + short(approach, 30) + '"']);
    var spoken = ok ? 'Your logic looks complete. It matches the ideas in Techno\'s solution' + (u.big !== 'recursive' ? ' and runs in ' + u.big : '') + '. ' + (r.nullChk && !u.nullChk ? 'Just add edge-case checks.' : 'Nice work.')
      : 'A few things. ' + items.filter(function (x) { return x[0] === 'bad'; }).slice(0, 2).map(function (x) { return x[1].replace(/^Missing idea: /, 'You might be missing ') + '.'; }).join(' ') + ' Want a hint?';
    return { items: items, ok: ok, say: spoken };
  }
  function hintsFor(ref, info) {
    var r = javaFeatures(ref), h = [];
    TECH.forEach(function (t) { if (r[t[0]]) h.push('Try ' + t[1] + ': it ' + t[2] + '.'); });
    if (r.nullChk) h.push('Don\'t forget edge cases: empty input, one element, or null.');
    if (info.ideas && info.ideas[0]) h.unshift('Think about the core idea: ' + short(info.ideas[0], 22));
    h.push('Still stuck? Say "show solution" to see Techno\'s answer.');
    return h;
  }
  function starterFor(ref, title) {
    var m = stripComments(ref).match(/((?:public|private|protected|static|\s)+[\w<>\[\],\s]+?\s+(?!main\b)\w+\s*\([^)]*\))\s*(?:throws [\w, ]+)?\s*\{/);
    var sig = m ? m[1].trim().replace(/\s+/g, ' ') : null;
    if (sig && /\bmain\s*\(/.test(sig)) sig = null;
    return 'import java.util.*;\n\n// ' + title + '\nclass Solution {\n\n    ' + (sig ? sig + ' {\n        // your code here\n        \n    }' : 'public static void main(String[] args) {\n        // your code here\n        \n    }') + '\n}\n';
  }
  function editorValue(v) { if (v === undefined) return CM ? CM.getValue() : $('#jvEd').value; if (CM) CM.setValue(v); else $('#jvEd').value = v; }
  function ensureEditor() {
    if (CM || !window.CodeMirror) return;
    CM = window.CodeMirror.fromTextArea($('#jvEd'), { mode: 'text/x-java', lineNumbers: true, indentUnit: 4, tabSize: 4, matchBrackets: true, autoCloseBrackets: true, extraKeys: { Tab: function (cm) { cm.replaceSelection('    '); } } });
  }
  function codingPool() {
    var cs = bank.tracks.findIndex(function (t) { return t[0] === 'cs'; }), set = ($('#jvSets .on') || {}).dataset, cl = set && set.c ? +set.c : null;
    var lv = ($('#jvCLvl .on') || {}).dataset; lv = lv ? lv.l : '';
    return function (used) { return pickWhere(function (q) { return bank.clusters[q[1]][1] === cs && (cl === null || q[1] === cl); }, 1, used, lv)[0]; };
  }
  function myList() { return $('#jvList').value.split('\n').map(function (l) { return l.replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim(); }).filter(function (l) { return l.length > 2; }); }
  function startCoding(pin) {
    if (!bank) return;
    if (S && S.kind !== 'coding') return;
    var list = !pin && ($('#jvSrcSeg .on') || {}).dataset && $('#jvSrcSeg .on').dataset.src === 'mine' ? myList() : null;
    if (list && !list.length) { $('#jvList').focus(); $('#jvListInfo').textContent = 'Add at least one problem, one per line.'; return; }
    showX('coding');
    if (!S) { newSession('coding'); mode = 'coding'; }
    ui = 'coding'; $('#jvCodeSetup').hidden = true; $('#jvIde').hidden = false; ensureEditor();
    C = { pool: codingPool(), used: {}, list: list, li: 0, hands: $('#jvHands').checked };
    $('#jvCoding').scrollIntoView({ behavior: 'smooth', block: 'start' });
    var ready = Promise.all([Brain.load(), loadNeural(), C.hands ? ears.ensure() : null]);
    if (list) ready.then(function () { nextProblem(); }); else nextProblem(pin);
  }
  /* hands-free coding: after Jarvis speaks, listen again for the next command or explanation */
  function coachSay(text) { return say(text).then(function (done) { if (C && C.hands && S && !S.done && ui === 'coding' && !turn && done !== false) codeMic(); return done; }); }
  var HINT_BY_WORD = [[/sum|pair|two numbers|complement|duplicate|anagram|frequen|count/i, 'a HashMap or HashSet to remember what you have seen'], [/sorted|binary|search|rotated/i, 'binary search, or two pointers on the sorted input'],
    [/substring|subarray|window|consecutive|longest/i, 'a sliding window with two pointers'], [/linked list|cycle|middle/i, 'slow and fast pointers'], [/tree|bst|depth|height|path/i, 'recursion on the left and right subtrees'],
    [/graph|island|grid|maze|shortest/i, 'BFS with a queue, or DFS with a visited set'], [/parenthes|bracket|stack|undo|next greater/i, 'a stack'], [/kth|top k|largest|smallest|median|merge k/i, 'a PriorityQueue (heap)'],
    [/ways|climb|coin|knapsack|max profit|rob|partition|edit distance|lcs/i, 'dynamic programming: store answers to smaller sub-problems'], [/reverse|palindrome|rotate/i, 'two pointers from both ends'], [/permutation|subset|combination|n queen/i, 'backtracking with recursion']];
  function customItem(line) {
    caption('Looking for "' + short(line, 10) + '" in Techno…');
    return smartSearch(line, 4).then(function (qs) {
      var cs = qs.map(function (i) { return bank.q[i]; });
      return Brain.rank(line, cs.map(function (q) { return q[0]; })).then(function (sims) {
        return cs.reduce(function (p, q, k) {
          return p.then(function (found) {
            if (found || (sims && sims[k] < 0.5)) return found;
            return readAnswer(q[3]).then(function (info) { return info && info.java ? { q: q, info: info } : null; }, function () { return null; });
          });
        }, Promise.resolve(null)).then(function (m) {
          var hint = HINT_BY_WORD.find(function (h) { return h[0].test(line); });
          var it = { kind: 'coding', title: line, custom: true, hi: 0, reviews: 0, closest: cs[0] || null };
          if (m) { it.q = m.q; it.info = m.info; it.hints = hintsFor(m.info.java, m.info); }
          else { it.info = { summary: '', ideas: [], java: '', terms: [] }; it.hints = (hint ? ['Think about ' + hint[1] + '.'] : []).concat(['Handle edge cases: empty input, one element, or null.', 'Say what the time complexity of your loops is, and whether you can drop one.']); }
          return it;
        });
      });
    });
  }
  function loadProblem(it) {
    S.items.push(it); S.i = S.items.length - 1; C.it = it;
    $('#jvProbT').textContent = it.title;
    $('#jvProbMeta').textContent = 'Problem ' + S.items.length + (C.list ? ' of ' + C.list.length + ' · your list' : '') + (it.q ? ' · ' + bank.clusters[it.q[1]][0] : '') + (it.custom ? (it.q ? ' · matched to Techno' : ' · no Techno solution') : ' · ' + T.LVN[it.q[2]][0]);
    editorValue(it.info.java ? starterFor(it.info.java, it.title) : 'import java.util.*;\n\n// ' + it.title + '\nclass Solution {\n\n    public static void main(String[] args) {\n        // your code here\n        \n    }\n}\n');
    if (CM) { CM.refresh(); CM.focus(); }
    coachSay((C.list ? 'Problem ' + S.items.length + ': ' : 'Here\'s your problem: ') + it.title + '. Talk me through your approach first if you like, then write it in Java.' + (C.hands ? ' I\'m listening.' : ' Ask for a hint or a review any time.'));
  }
  function nextProblem(pin) {
    caption('Finding a problem…'); $('#jvReview').innerHTML = '';
    if (C.list) {
      if (C.li >= C.list.length) { say('That\'s your whole list. Nice work.').then(finish); return; }
      customItem(C.list[C.li++]).then(loadProblem);
      return;
    }
    var tries = 0;
    (function find() {
      var q = pin && tries === 0 ? pin : C.pool(C.used); tries++;
      if (!q || tries > 40) { caption('No more problems with Java solutions in this set. Pick another set.'); return; }
      C.used[q[3]] = 1;
      readAnswer(q[3]).then(function (info) {
        if (!info || !info.java) return find();
        loadProblem({ kind: 'coding', q: q, info: info, title: q[0], hints: hintsFor(info.java, info), hi: 0, reviews: 0 });
      }, find);
    })();
  }
  function renderReview(rv) {
    $('#jvReview').innerHTML = rv.items.map(function (x) { return '<div class="it ' + x[0] + '"><b>' + (x[0] === 'ok' ? '✓' : x[0] === 'bad' ? '✗' : '!') + '</b><div><b>' + esc(x[1]) + '</b><div class="muted">' + esc(x[2]) + '</div></div></div>'; }).join('');
  }
  function codeReview() {
    var it = C && C.it; if (!it) return;
    setState('thinking'); it.reviews++;
    var rv = reviewJava(editorValue(), it.info.java, it.approach);
    it.code = editorValue(); it.review = rv; renderReview(rv);
    if (!it.scored || rv.ok) {
      it.scored = true;
      var good = rv.items.filter(function (x) { return x[0] === 'ok'; }).length, bad = rv.items.filter(function (x) { return x[0] === 'bad'; }).length;
      var sc = Math.max(1, Math.min(10, Math.round((rv.ok ? 8 : 6) + good * 0.5 - bad * 1.5 - it.hi * 0.5 - (it.solved ? 3 : 0))));
      var prev = S.res.find(function (x) { return x.it === it; }), s = { total: sc, hit: rv.items.filter(function (x) { return x[0] === 'ok'; }).map(function (x) { return x[1]; }), miss: rv.items.filter(function (x) { return x[0] !== 'ok'; }).map(function (x) { return x[1]; }), ideasMiss: [] };
      if (prev) prev.s = s; else S.res.push({ it: it, title: it.title, s: s });
    }
    coachSay(rv.say);
  }
  function codeHint() {
    var it = C && C.it; if (!it) return;
    var h = it.hints[Math.min(it.hi, it.hints.length - 1)]; it.hi++;
    $('#jvReview').insertAdjacentHTML('afterbegin', '<div class="it warn"><b>💡</b><div>' + esc(h) + '</div></div>');
    coachSay(h);
  }
  function codeSolution() {
    var it = C && C.it; if (!it) return;
    if (!it.info.java) {   // custom problem with no Techno solution
      var cl = it.closest;
      $('#jvReview').insertAdjacentHTML('afterbegin', '<div class="it warn"><b>!</b><div><b>No Techno solution for this exact problem</b><div class="muted">' + (cl ? 'Closest in Techno: <a href="' + ROOT + 'q/' + cl[3] + '.html" target="_blank" rel="noopener">' + esc(cl[0]) + '</a>' : 'Try rewording it.') + '</div></div></div>');
      return coachSay('Techno doesn\'t have a solution for this exact problem. ' + (cl ? 'The closest one is: ' + cl[0] + '. It\'s linked on screen.' : '') + ' Say next problem when you\'re ready.');
    }
    it.solved = true;
    $('#jvReview').innerHTML = '<div class="it ok"><b>✓</b><div><b>Techno\'s solution</b><div class="muted">' + esc(short(it.info.summary || '', 60)) + '</div></div></div><pre></pre><a class="jv-small" href="' + ROOT + 'q/' + it.q[3] + '.html" target="_blank" rel="noopener">Read the full explanation ↗</a>';
    $('#jvReview pre').textContent = it.info.java;
    if (!S.res.some(function (x) { return x.it === it; })) S.res.push({ it: it, title: it.title, s: { total: 2, hit: [], miss: ['Viewed the solution before solving'], ideasMiss: [] } });
    coachSay('Here\'s Techno\'s solution. ' + (it.info.summary ? short(it.info.summary, 45) : '') + ' Compare it with yours, then say next problem when you\'re ready.');
  }
  function codeMic() {
    if (turn && ui === 'coding') { finishTurn($('#jvCoachHeard').textContent.trim()); return; }
    ui = 'coding'; hush();
    ears.ensure().then(function (ok) {
      if (!ok) return;
      return listen().then(function (a) {
        setState('idle'); if (!a) return;
        var c = words(a.text), n = c.split(' ').length;
        if (n <= 5 && /\bhint\b/.test(c)) return codeHint();
        if (n <= 6 && /\b(review|check|judge|look at)\b/.test(c)) return codeReview();
        if (n <= 6 && /\b(solution|answer|show me)\b/.test(c)) return codeSolution();
        if (n <= 5 && /\b(next|another|skip)\b/.test(c)) return nextProblem();
        if (n <= 5 && /\b(repeat|again)\b/.test(c)) return coachSay(C.it ? C.it.title : '');
        if (n <= 5 && /\b(stop|end|finish)\b/.test(c)) { C.hands = false; return finish(); }
        if (n <= 4 && /\b(quiet|mute|stop listening)\b/.test(c)) { C.hands = false; return say('Okay, I\'ll stop listening. Tap the mic when you need me.'); }
        var it = C.it; if (!it) return;
        if (n <= 3 && !/\b(i|we|use|using|loop|map|sort)\b/.test(c)) return codeMic();   // stray noise: keep listening
        it.approach = a.text;   // treat anything else as the candidate explaining their approach
        Brain.similar(a.text, (it.info.ideas || []).join(' ') || it.info.summary || it.title).then(function (sim) {
          if (!it.info.java) return coachSay('Okay. ' + (it.hints[0] ? 'That could work; also consider ' + it.hints[0].replace(/^Think about /, '') : 'Sounds reasonable.') + ' Code it, then ask me to review.');
          var r = javaFeatures(it.info.java), named = TECH.filter(function (t) { return r[t[0]] && new RegExp(t[1].replace(/^a /, '').split(' ')[0], 'i').test(a.text); });
          var good = (sim !== null && sim > 0.42) || named.length;
          coachSay(good ? 'That approach makes sense' + (named.length ? ', and ' + named[0][1] + ' is exactly what Techno\'s solution uses' : '') + '. Go ahead and code it, then ask me to review.'
            : 'Hmm, I\'m not sure that will get there. ' + it.hints[0] + ' Want to rethink it?');
        });
      });
    });
  }

  /* ================= notes ================= */
  var MODE_NAME = { resume: 'Mock interview · resume', jd: 'Mock interview · job description', topic: 'Topic trainer', code: 'Code walkthrough', agent: 'Voice conversation', coding: 'Coding round · Java' };
  function qURL(slug) { return new URL(ROOT + 'q/' + slug + '.html', location.href).href; }
  function buildNotes(avg) {
    var L = ['# Jarvis interview notes', '', '**' + (MODE_NAME[mode] || 'Session') + '** · ' + new Date().toLocaleString() + (S.res.length ? ' · score ' + avg + '/10' : ''), ''];
    var k = 0, weak = {};
    S.items.forEach(function (it) {
      var r = S.res.find(function (x) { return x.it === it; });
      if (!r && !it.discussed && it.kind !== 'coding') return;
      var title = it.title || it.q[0];
      L.push('## ' + (++k) + '. ' + title + (r ? ' (' + r.s.total + '/10)' : ''));
      if (it.kind === 'coding') {
        if (it.approach) L.push('**Your approach:** ' + it.approach);
        if (it.code) L.push('**Your code:**', '```java', it.code.trim(), '```');
        if (it.review) it.review.items.forEach(function (x) { L.push('- ' + (x[0] === 'ok' ? '✓ ' : x[0] === 'bad' ? '✗ ' : '! ') + x[1] + ': ' + x[2]); });
        if (it.hi) L.push('**Hints used:** ' + it.hi);
        if (it.solved) L.push('**Viewed Techno\'s solution.**');
      } else if (r) {
        if (it.asked && it.asked !== title) L.push('**Asked:** ' + it.asked);
        L.push('**Your answer:** ' + (it.answer || '(skipped)'));
        if (it.followQ) L.push('**Follow-up:** ' + it.followQ);
        if (r.s.hit && r.s.hit.length) L.push('**Covered:** ' + r.s.hit.join(', '));
        var miss = (r.s.miss || []).concat((r.s.ideasMiss || []).slice(0, 2).map(function (s) { return short(s, 30); }));
        if (miss.length) L.push('**To work on:** ' + miss.join('; '));
      }
      if (r && r.s.total < 6 && it.q) weak[trackName(it.q)] = 1;
      if (it.kind !== 'coding' && it.info && it.info.summary) L.push((it.skill === 'Introduction' ? '**Your model answer:** ' : '**Techno answer, in short:** ') + it.info.summary.slice(0, 700));
      if (it.deepSaid) L.push('**Deeper:** ' + it.deepSaid.slice(0, 700));
      if (it.q) L.push('[Read the full answer](' + qURL(it.q[3]) + ')');
      L.push('');
    });
    if (!k) L.push('_Nothing was discussed in this session._', '');
    var w = Object.keys(weak);
    L.push('## Next steps', w.length ? '- Practise these again: ' + w.join(', ') : '- No weak areas this time. Try a harder level next.');
    if (S.res.some(function (x) { return x.s.total < 6 && x.it.q; })) L.push('- Add the weak questions to your Review list from the report.');
    return L.join('\n');
  }
  /* Notes markdown -> chat rounds (interviewer / you bubbles, covered and missed marks).
     Works from the markdown, so sessions saved before this layout render the same way. */
  function mdHtml(md) {
    var inline = function (s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/_([^_]+)_/g, '<i>$1</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'); };
    var AV = { j: '<span class="jvd-av"><svg class="i sm"><use href="#i-spark"/></svg></span>', me: '<span class="jvd-av me"><svg class="i sm"><use href="#i-user"/></svg></span>' };
    var out = [], code = null, round = null, plain = false;
    function msg(who, label, html, cls) {
      out.push('<div class="jvd-msg' + (who === 'me' ? ' me' : '') + (cls ? ' ' + cls : '') + '">' + AV[who === 'me' ? 'me' : 'j'] +
        '<div><div class="jvd-who">' + label + '</div><div class="jvd-bub">' + html + '</div></div></div>');
    }
    function marks() {
      if (!round || !round.marks.length) return;
      out.push('<div class="jv-marks jvd-marks">' + round.marks.map(function (m) { return '<span class="' + m[0] + '">' + (m[0] === 'ok' ? '✓ ' : m[0] === 'bad' ? '✕ ' : '! ') + inline(m[1]) + '</span>'; }).join('') + '</div>');
      round.marks = [];
    }
    function ask() { if (round && !round.asked) { round.asked = true; msg('j', 'Interviewer', inline(round.q)); } }
    function close() { if (round) { marks(); out.push('</div></div>'); round = null; } }
    function field(l, name) { var m = l.match(new RegExp('^\\*\\*' + name + ':?\\*\\*:?\\s*(.*)$')); return m ? m[1] : null; }
    md.split('\n').forEach(function (l) {
      if (/^```/.test(l)) {
        if (code) { marks(); out.push('<pre class="jvd-code">' + esc(code.join('\n')) + '</pre>'); code = null; } else code = [];
        return;
      }
      if (code) { code.push(l); return; }
      if (/^# /.test(l) || !l.trim()) return;
      var h = l.match(/^## (?:(\d+)\. )?(.*?)(?: \((\d+(?:\.\d+)?)\/10\))?$/);
      if (h) {
        close();
        if (!h[1]) { plain = true; out.push('<h4>' + inline(h[2]) + '</h4>'); return; }  // "Next steps"
        plain = false;
        round = { q: h[2], asked: false, marks: [] };
        out.push('<div class="jvd-round"><div class="jvd-rh"><span class="jvd-n">' + h[1] + '</span><b>' + inline(h[2]) + '</b><span style="flex:1"></span>' +
          (h[3] ? '<span class="jv-chip ' + band(+h[3]) + '">' + h[3] + '/10</span>' : '') + '</div><div class="jvd-chat">');
        return;
      }
      if (!round || plain) { out.push(/^- /.test(l) ? '<p>• ' + inline(l.slice(2)) + '</p>' : '<p class="jvd-meta">' + inline(l) + '</p>'); return; }
      var v;
      if ((v = field(l, 'Asked')) !== null) { round.asked = true; msg('j', 'Interviewer', inline(v)); }
      else if ((v = field(l, 'Your answer')) !== null) { ask(); msg('me', 'You', inline(v), v === '(skipped)' ? 'skip' : ''); }
      else if ((v = field(l, 'Your approach')) !== null) { ask(); msg('me', 'You · approach', inline(v)); }
      else if (field(l, 'Your code') !== null) { ask(); }
      else if ((v = field(l, 'Follow-up')) !== null) { marks(); msg('j', 'Interviewer · follow-up', inline(v)); }
      else if ((v = field(l, 'Covered')) !== null) v.split(/,\s*/).forEach(function (x) { if (x) round.marks.push(['ok', x]); });
      else if ((v = field(l, 'To work on')) !== null) v.split(/;\s*/).forEach(function (x) { if (x) round.marks.push(['bad', x]); });
      else if (/^- [✓✗!] /.test(l)) round.marks.push([l[2] === '✓' ? 'ok' : l[2] === '✗' ? 'bad' : 'warn', l.slice(4)]);
      else if ((v = field(l, 'Techno answer, in short')) !== null) { ask(); marks(); msg('j', 'Techno answer', inline(v), 'ref'); }
      else if ((v = field(l, 'Your model answer')) !== null) { ask(); marks(); msg('j', 'Your model answer', inline(v), 'ref'); }
      else if ((v = field(l, 'Deeper')) !== null) { ask(); marks(); msg('j', 'Jarvis · deeper', inline(v), 'ref'); }
      else { ask(); marks(); out.push('<p class="jvd-meta">' + inline(l) + '</p>'); }
    });
    close();
    return out.join('');
  }
  function sessions() { return T.store('jv-sessions') || []; }
  function saveSession(rec) { var list = sessions(); list.unshift(rec); T.store('jv-sessions', list.slice(0, 25)); paintHistory(); }
  function download(md, at) {
    var d = new Date(at || Date.now()), name = 'jarvis-notes-' + d.toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.md';
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function paintHistory() {
    var list = sessions(); $('#jvHist').hidden = !list.length;
    $('#jvHistList').innerHTML = list.map(function (s, i) {
      return '<div class="jv-hrow" data-i="' + i + '"><div class="t"><b>' + esc(MODE_NAME[s.mode] || s.mode) + '</b><small>' + esc(new Date(s.at).toLocaleString()) + ' · ' + s.n + (s.n === 1 ? ' item' : ' items') + (s.avg != null ? ' · ' + s.avg + '/10' : '') + '</small></div>' +
        '<button class="jv-link" type="button" data-act="view">View</button><button class="jv-link" type="button" data-act="dl">Download</button><button class="jv-link" type="button" data-act="del">Delete</button><div class="jv-notes" hidden style="flex-basis:100%"></div></div>';
    }).join('');
  }

  /* ================= finish + report ================= */
  function finish() {
    if (!S || S.done) return; S.done = S.ended = true; hush(); cancelTurn();
    ears.stop();
    document.body.classList.remove('jv-open'); $('#jvVm').hidden = true; $('#jvIde').hidden = true; $('#jvCodeSetup').hidden = false;
    var r = S.res, avg = avgScore();
    var talked = S.items.filter(function (it) { return it.discussed || it.kind === 'coding' && (it.code || it.solved) || r.some(function (x) { return x.it === it; }); });
    if (!talked.length) { reset(); return; }
    ui = 'ask';
    $('#jvReport').hidden = false;
    $('#jvAvg').textContent = r.length ? avg : '–';
    $('#jvVerdict').textContent = !r.length ? 'Conversation saved to your notes' : avg >= 7 ? 'Interview-ready on these questions' : avg >= 4.5 ? 'Getting there: a few gaps to close' : 'Keep practising: focus on the gaps below';
    var mins = Math.max(1, Math.round((Date.now() - S.t0) / 60000));
    $('#jvStats').textContent = r.length + ' answered · ' + mins + ' min · ' + (MODE_NAME[mode] || '');
    $('#jvTags').innerHTML = r.map(function (x) { return '<span class="jv-chip ' + band(x.s.total) + '">' + esc((x.it.skill || (x.it.q ? trackName(x.it.q) : 'Your resume')).slice(0, 24)) + ' ' + x.s.total + '</span>'; }).join('');
    $('#jvRows').innerHTML = r.map(function (x, i) {
      var todo = (x.s.miss || []).slice(0, 2).concat((x.s.ideasMiss || []).slice(0, 1).map(function (s) { return short(s, 12); }));
      return '<tr><td>' + (i + 1) + '</td><td>' + (x.it.q ? '<a href="' + ROOT + 'q/' + x.it.q[3] + '.html">' + esc(x.title) + '</a>' : esc(x.title)) + '</td><td><span class="jv-chip ' + band(x.s.total) + '">' + x.s.total + '</span></td><td class="muted">' + esc(todo.join('; ') || '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="muted">No scored answers.</td></tr>';
    $('#jvSaved').textContent = '';
    S.md = buildNotes(avg);
    $('#jvNotes').innerHTML = mdHtml(S.md);
    saveSession({ at: Date.now(), mode: mode, avg: r.length ? avg : null, n: talked.length, md: S.md });
    $('#jvReport').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (r.length && synth && !neural()) say('Session complete. Your average is ' + avg + ' out of 10. Your notes are saved.');
  }
  function reset() {
    S = null; C = null; ui = 'ask';
    $('#jvIde').hidden = true; $('#jvCodeSetup').hidden = false;
  }

  /* ================= wiring ================= */
  function showX(x) {
    xMode = x;
    $$('.jv-xcard').forEach(function (b) { b.classList.toggle('on', b.dataset.x === x); });
    $('#jvInterview').hidden = x !== 'interview'; $('#jvCoding').hidden = x !== 'coding'; $('#jvTalk').hidden = x !== 'talk';
  }
  function setMode(m) {
    mode = m; $$('#jvInterview .jv-seg [data-mode]').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === m); });
    var src = m === 'resume' || m === 'jd';
    $('#jvSrcBox').hidden = !src || !!pinned; $('#jvTopicBox').hidden = src || !!pinned;
    $('#jvTeachL').hidden = m === 'code'; $('#jvRevL').hidden = m === 'code';
    if (src && !pinned) {
      $('#jvSrc').placeholder = m === 'resume' ? 'Paste your resume' : 'Paste the job description';
      var saved = T.store('jv-saved-' + m);
      var draft = null; try { draft = JSON.parse(sessionStorage.getItem('jarvis-src') || 'null'); } catch (e) {}
      $('#jvSrc').value = draft && draft.mode === m && typeof draft.text === 'string' && draft.text.trim()
        ? draft.text
        : (typeof saved === 'string' && saved.trim() ? saved : SAMPLE[m]);
      syncSrcUi(m);
      showFound();
    }
    countMatches();
  }
  function seg(sel) { $(sel).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; $$(sel + ' button').forEach(function (x) { x.classList.toggle('on', x === b); }); countMatches(); }); }
  function paintEngines() {
    return Promise.all(['moonshine', 'browser', 'sherpa'].map(function (k) {
      return ENG[k].check().then(function (r) { var el = $('[data-st="' + k + '"]'); el.className = 'jv-st ' + (r[0] ? 'ok' : 'bad'); el.textContent = (r[0] ? '● ' : '○ ') + r[1]; $('[data-eng="' + k + '"]').disabled = !r[0]; return [k, r[0]]; });
    })).then(function (res) {
      var ok = {}; res.forEach(function (r) { ok[r[0]] = r[1]; });
      var want = T.store('jv-engine');
      pickEngine(ok[want] ? want : ok.moonshine ? 'moonshine' : ok.browser ? 'browser' : ok.sherpa ? 'sherpa' : null);
      if (!engine) { $('#jvAskMic').disabled = true; $('#jvAskMic').title = 'Voice input is not available in this browser'; }
    });
  }
  function pickEngine(k) { if (Ear.started && k !== engine) ears.stop(); engine = k; $$('.jv-eopt').forEach(function (o) { o.classList.toggle('on', o.dataset.eng === k); }); if (k) T.store('jv-engine', k); }

  $$('.jv-xcard').forEach(function (b) { b.onclick = function () { showX(b.dataset.x); }; });
  // showcase card button: open the mock interview studio and bring it into view
  $$('[data-start-mock]').forEach(function (b) {
    b.onclick = function () { showX('interview'); $('#jvInterview').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  });
  $$('#jvInterview .jv-seg [data-mode]').forEach(function (b) {
    b.onclick = function () { if (pinned) { pinned = null; $('#jvPicked').hidden = true; } setMode(b.dataset.mode); };
  });
  seg('#jvLvl'); seg('#jvCLvl'); seg('#jvSets'); seg('#jvSrcSeg');
  $('#jvSrcSeg').addEventListener('click', function () { var mine = $('#jvSrcSeg .on').dataset.src === 'mine'; $('#jvSets').hidden = mine; $('#jvListBox').hidden = !mine; $('#jvCLvl').hidden = mine; if (mine) $('#jvList').focus(); });
  $('#jvList').addEventListener('input', function () { var n = myList().length; $('#jvListInfo').textContent = n ? n + ' problem' + (n > 1 ? 's' : '') + '. Jarvis takes them one by one and matches each to a Techno solution when there is one.' : 'One problem per line.'; try { localStorage.setItem('jv-mylist', $('#jvList').value); } catch (e) {} });
  try { $('#jvList').value = localStorage.getItem('jv-mylist') || ''; } catch (e) {}
  $$('.jv-eopt').forEach(function (o) { o.onclick = function () { if (!o.disabled) pickEngine(o.dataset.eng); }; });
  $$('[data-gear]').forEach(function (g) { g.onclick = function () { $('#jvPop').hidden = false; refreshNeural(); }; });
  $('#jvVoiceTest').onclick = function () {
    var b = this; b.disabled = true;
    hush();
    loadNeural().then(function () { return say('Hi, I\'m Jarvis. Let\'s start with a quick introduction. Tell me about yourself.'); })
      .then(function () { b.disabled = false; }, function () { b.disabled = false; });
  };
  // listening options, remembered in this browser; a new accuracy model reloads the ears on the next turn
  if (T.store('jv-stt-model')) $('#jvSttModel').value = T.store('jv-stt-model');
  if (T.store('jv-wait')) $('#jvWait').value = T.store('jv-wait');
  $('#jvSttModel').onchange = function () { T.store('jv-stt-model', this.value); if (engine === 'moonshine') ears.stop(); };
  $('#jvWait').onchange = function () { T.store('jv-wait', this.value); };
  $('#jvPop').addEventListener('click', function (e) { if (e.target === $('#jvPop') || e.target.closest('[data-pop-close]')) $('#jvPop').hidden = true; });
  function syncSrcUi(m) {
    m = m || mode;
    if (m !== 'resume' && m !== 'jd') return;
    $('#jvSrcSaveL').textContent = m === 'resume' ? 'Save resume' : 'Save job description';
    var saved = T.store('jv-saved-' + m);
    var hasSaved = typeof saved === 'string' && !!saved.trim();
    $('#jvSrcReset').hidden = !hasSaved;
    if (!hasSaved) { $('#jvSrcStatus').textContent = ''; return; }
    $('#jvSrcStatus').textContent = $('#jvSrc').value === saved ? 'Saved in this browser' : 'Unsaved changes';
  }
  $('#jvSrcSave').onclick = function () {
    if (mode !== 'resume' && mode !== 'jd') return;
    var val = $('#jvSrc').value;
    if (!val.trim()) { $('#jvSrcStatus').textContent = mode === 'resume' ? 'Paste your resume first.' : 'Paste the job description first.'; return; }
    T.store('jv-saved-' + mode, val);
    try { sessionStorage.setItem('jarvis-src', JSON.stringify({ mode: mode, text: val })); } catch (e) {}
    syncSrcUi(mode);
  };
  $('#jvSrcReset').onclick = function () {
    if (mode !== 'resume' && mode !== 'jd') return;
    try { localStorage.removeItem('jv-saved-' + mode); } catch (e) {}
    try { sessionStorage.removeItem('jarvis-src'); } catch (e) {}
    $('#jvSrc').value = SAMPLE[mode];
    showFound();
    syncSrcUi(mode);
    $('#jvSrcStatus').textContent = 'Reset to default';
  };
  $('#jvSrc').addEventListener('input', function () { showFound(); syncSrcUi(mode); try { sessionStorage.setItem('jarvis-src', JSON.stringify({ mode: mode, text: $('#jvSrc').value })); } catch (e) {} });
  $('#jvFound').addEventListener('click', function (e) {
    var xb = e.target.closest('[data-skip]');
    if (xb) { var sk = skippedMap(); sk[xb.dataset.skip] = true; T.store('jv-skip-' + mode, sk); showFound(); return; }
    if (e.target.closest('#jvRestoreSkills')) { try { localStorage.removeItem('jv-skip-' + mode); } catch (err) {} showFound(); }
  });
  ['#jvTrack', '#jvQuery', '#jvRev'].forEach(function (s) { $(s).addEventListener('input', countMatches); });
  $('#jvGo').onclick = function () { startInterview(); };
  $('#jvTalkGo').onclick = startTalk;
  $('#jvCodeGo').onclick = function () { startCoding(); };
  $('#jvAskForm').addEventListener('submit', function (e) { e.preventDefault(); ask($('#jvAskIn').value); });
  $('#jvAskMic').onclick = askMic;
  $('#jvAskSpk').onclick = function () { speakAnswers = !speakAnswers; T.store('jv-speak', speakAnswers); paintSpk(); if (!speakAnswers) hush(); };
  $('#jvSugg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) ask(b.textContent); });
  $('#jvOrb').onclick = function () { if (!S) return; if (S.paused) return pauseToggle(false); if (S.state === 'speaking') hush(); else if (S.state === 'listening' && turn) finishTurn(($('#jvCapMe').textContent || '').trim()); };
  $('#jvMute').onclick = function () {
    if (!S) return; Ear.muted = !Ear.muted; $('#jvMute').classList.toggle('off', Ear.muted);
    if (Ear.muted) { ears.pause(); if (S.state === 'listening') setState('paused'); $('#jvTypeBar').hidden = false; }
    else if (turn && !S.paused) { setState('listening'); ears.resume(); }
  };
  $('#jvPause').onclick = function () { pauseToggle(); };
  $('#jvTypeB').onclick = function () { $('#jvTypeBar').hidden = !$('#jvTypeBar').hidden; if (!$('#jvTypeBar').hidden) $('#jvTyped').focus(); };
  $('#jvSend').onclick = function () { var v = $('#jvTyped').value.trim(); if (!v || !turn) return; $('#jvTyped').value = ''; finishTurn(v); };
  $('#jvTyped').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#jvSend').click(); });
  $('#jvHint').onclick = function () { if (S && turn && S.state === 'listening') { var t = turn; ears.pause(); hint().then(function () { if (turn === t) { setState('listening'); ears.resume(); } }); } };
  $('#jvSkip').onclick = function () { if (!S) return; hush(); if (turn) finishTurn('skip'); };
  $('#jvEnd').onclick = function () { if (!S) return; S.ended = true; hush(); cancelTurn(); finish(); };
  $('#jvTBtn').onclick = function () { $('#jvDrawer').hidden = !$('#jvDrawer').hidden; };
  $('#jvAgain').onclick = function () { $('#jvReport').hidden = true; reset(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  $('#jvSave').onclick = function () {
    if (!S) return; var n = 0;
    S.res.forEach(function (x) { if (x.it.q && x.s.total < 6 && T.progress[x.it.q[3]] !== 'review') { T.mark(x.it.q[3], 'review'); n++; } });
    $('#jvSaved').textContent = n ? n + ' question' + (n > 1 ? 's' : '') + ' added to Review later.' : 'Nothing new to add.';
  };
  $('[data-notes-dl]').onclick = function () { if (S && S.md) download(S.md); };
  $('[data-notes-copy]').onclick = function () { var b = this; if (S && S.md && navigator.clipboard) navigator.clipboard.writeText(S.md).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); }); };
  $('#jvHistList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var row = b.closest('.jv-hrow'), i = +row.dataset.i, s = sessions()[i]; if (!s) return;
    if (b.dataset.act === 'view') { var box = row.querySelector('.jv-notes'); box.hidden = !box.hidden; if (!box.hidden) box.innerHTML = mdHtml(s.md); b.textContent = box.hidden ? 'View' : 'Hide'; }
    if (b.dataset.act === 'dl') download(s.md, s.at);
    if (b.dataset.act === 'del' && confirm('Delete these notes? This cannot be undone.')) { var l = sessions(); l.splice(i, 1); T.store('jv-sessions', l); paintHistory(); }
  });
  $('#jvCReview').onclick = codeReview; $('#jvCHint').onclick = codeHint; $('#jvCSol').onclick = codeSolution;
  $('#jvCNext').onclick = function () { hush(); cancelTurn(); nextProblem(); };
  $('#jvCStop').onclick = function () { if (C) C.hands = false; hush(); cancelTurn(); finish(); if (!S || S.done) { $('#jvIde').hidden = true; $('#jvCodeSetup').hidden = false; } };
  $('#jvCMic').onclick = codeMic;
  $('#jvEdReset').onclick = function () { if (C && C.it) editorValue(starterFor(C.it.info.java, C.it.title)); };
  $('#jvEd').addEventListener('keydown', function (e) { if (e.key === 'Tab' && !CM) { e.preventDefault(); var t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '    ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 4; } });
  $('#jvVoice').addEventListener('change', function () { voiceNote(); T.store('jv-voice', $('#jvVoice').value); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S && !S.done && !$('#jvVm').hidden) $('#jvEnd').click(); });
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; } else $('#jvVoice').innerHTML = '<option value="">Not available</option>';
  paintSpk(); paintHistory(); paintEngines();

  T.bank().then(function (b) {
    bank = b;
    $$('[data-jv-bankn]').forEach(function (e) { e.textContent = b.q.length.toLocaleString(); });
    $('#jvTrack').innerHTML = '<option value="">All tracks</option>' + b.tracks.map(function (t) { return '<option value="' + t[0] + '">' + esc(t[1]) + '</option>'; }).join('');
    csSets();
    var tr = params.get('track'); if (tr && b.tracks.some(function (t) { return t[0] === tr; })) $('#jvTrack').value = tr;
    var qs = params.get('q'), m = params.get('mode'), x = params.get('x');
    if (qs) pinned = b.q.find(function (q) { return q[3] === qs; }) || null;
    if (pinned && trackId(pinned) === 'cs' && x === 'coding') { setMode('topic'); var p = pinned; pinned = null; startCoding(p); return; }
    if (pinned) {
      $('#jvPicked').hidden = false;
      $('#jvPicked').innerHTML = '<b>Practising:</b> ' + esc(pinned[0]) + ' <span class="muted">· ' + esc(trackName(pinned)) + '</span>' + (trackId(pinned) === 'cs' ? ' · <button type="button" class="jv-link" id="jvPinCode">Practise it as a coding problem</button>' : '');
      setMode(m === 'code' ? 'code' : 'topic');
      $('#jvSrcBox').hidden = true; $('#jvTopicBox').hidden = true;
      var pc = $('#jvPinCode'); if (pc) pc.onclick = function () { var p = pinned; pinned = null; $('#jvPicked').hidden = true; startCoding(p); };
      showX('interview');
    } else {
      setMode(/^(resume|jd|topic|code)$/.test(m) ? m : 'resume');
      if (x === 'coding' || x === 'talk') showX(x);
    }
  }).catch(function () { $$('[data-jv-bankn]').forEach(function (e) { e.textContent = '5,000+'; }); if (location.protocol === 'file:') $('#jvFileWarn').hidden = false; });

  window.JarvisVoice = { get state() { return S; }, finishTurn: finishTurn, readAnswer: readAnswer, Brain: Brain, reviewJava: reviewJava, javaFeatures: javaFeatures, ask: ask };
})();
