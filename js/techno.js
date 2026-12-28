/* Techno site script: theme, progress, level tabs, search palette and Jarvis.
   Everything runs in the browser; progress is kept in localStorage. */
(function () {
  'use strict';
  var ROOT = document.body.getAttribute('data-root') || '';
  var D = document;

  function store(key, val) {
    try {
      if (val === undefined) { var v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ic(n, c) { return '<svg class="i' + (c ? ' ' + c : '') + '"><use href="#i-' + n + '"/></svg>'; }
  window.Techno = { root: ROOT, store: store, esc: esc, ic: ic };

  /* ---------- appearance: Classic dark/light + 8 skins (css/skins.css) ---------- */
  var SKINS = [
    ['classic-dark', 'Classic dark', 'The original Techno look', 'dark'],
    ['obsidian', 'Obsidian', 'Pure black, 3D card, word reveal', 'dark'],
    ['wireframe', 'Wireframe', 'Line drawings that draw themselves', 'dark'],
    ['noir', 'Noir editorial', 'Dark serif, warm red', 'dark'],
    ['neon', 'Neon grid', 'Moving grid, red glow', 'dark'],
    ['classic-light', 'Classic light', 'The original, light', 'light'],
    ['editorial', 'Editorial', 'Paper and serif', 'light'],
    ['bento', 'Bento', 'Tiles, graphite and red', 'light'],
    ['swiss', 'Swiss grid', 'Big type, yellow', 'light'],
    ['calm', 'Calm study', 'Warm, sage green', 'light']
  ];
  var HTML = D.documentElement;
  function currentSkin() {
    var s = HTML.getAttribute('data-skin');
    if (s) return s;
    var t = HTML.getAttribute('data-theme');
    var dark = t ? t === 'dark' : !matchMedia('(prefers-color-scheme: light)').matches;
    return dark ? 'classic-dark' : 'classic-light';
  }
  function setSkin(id) {
    var def = SKINS.filter(function (s) { return s[0] === id; })[0];
    if (!def) return;
    var classic = id.indexOf('classic') === 0;
    if (classic) HTML.removeAttribute('data-skin'); else HTML.setAttribute('data-skin', id);
    HTML.setAttribute('data-theme', def[3]);
    try { localStorage.setItem('techno-skin', classic ? 'classic' : id); localStorage.setItem('techno-theme', def[3]); } catch (e) {}
    D.querySelectorAll('.ap-o').forEach(function (o) { o.setAttribute('aria-checked', String(o.dataset.skin === id)); });
    D.dispatchEvent(new CustomEvent('techno:skin', { detail: id }));
  }
  Techno.setSkin = setSkin;
  var apEl = null;
  function buildPanel() {
    var cur = currentSkin();
    var opt = function (s) {
      return '<button type="button" class="ap-o" role="radio" data-skin="' + s[0] + '" aria-checked="' + (s[0] === cur) + '">' +
        '<span class="ap-sw ap-sw-' + s[0] + '" aria-hidden="true"></span><b>' + s[1] + '</b><small>' + s[2] + '</small></button>';
    };
    var group = function (mode) { return SKINS.filter(function (s) { return s[3] === mode; }).map(opt).join(''); };
    var scrim = D.createElement('div'); scrim.className = 'ap-scrim'; scrim.setAttribute('data-ap-close', '');
    apEl = D.createElement('aside'); apEl.className = 'ap'; apEl.setAttribute('role', 'dialog'); apEl.setAttribute('aria-label', 'Appearance'); apEl.tabIndex = -1;
    apEl.innerHTML = '<div class="ap-h"><h2>Appearance</h2><button type="button" class="ap-x" data-ap-close aria-label="Close">\u2715</button></div>' +
      '<p class="ap-sub">Pick a look for Techno. It applies to every page and is remembered on this device.</p>' +
      '<div class="ap-g">Dark</div><div class="ap-opts" role="radiogroup" aria-label="Dark looks">' + group('dark') + '</div>' +
      '<div class="ap-g">Light</div><div class="ap-opts" role="radiogroup" aria-label="Light looks">' + group('light') + '</div>';
    D.body.appendChild(scrim); D.body.appendChild(apEl);
    D.querySelectorAll('[data-ap-close]').forEach(function (c) { c.addEventListener('click', closePanel); });
    apEl.querySelectorAll('.ap-o').forEach(function (o) { o.addEventListener('click', function () { setSkin(o.dataset.skin); }); });
  }
  var apOpener = null;
  function openPanel(e) {
    if (!apEl) buildPanel();
    apOpener = e && e.currentTarget;
    D.body.classList.add('ap-open');
    var on = apEl.querySelector('[aria-checked="true"]') || apEl;
    setTimeout(function () { on.focus(); }, 60);
  }
  function closePanel() {
    D.body.classList.remove('ap-open');
    if (apOpener) apOpener.focus();
  }
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D.body.classList.contains('ap-open')) closePanel(); });
  D.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.setAttribute('aria-label', 'Appearance');
    b.setAttribute('title', 'Appearance');
    b.addEventListener('click', openPanel);
  });

  /* ---------- home page effects for the skins (text is never changed) ---------- */
  var home = D.getElementById('v-home');
  if (home) {
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var h1 = home.querySelector('.hero h1');
    var em = h1 && h1.querySelector('em');
    var emText = em ? em.textContent : '';
    var typeTimer = null;
    // wrap each word of the headline (em kept whole) so CSS can reveal them one by one
    var splitWords = function () {
      if (!h1 || h1.classList.contains('sk-split')) return;
      h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
      var n = 0;
      var walk = function (parent) {
        Array.prototype.slice.call(parent.childNodes).forEach(function (node) {
          if (node.nodeType === 1) { walk(node); return; }
          if (node.nodeType !== 3) return;
          var frag = D.createDocumentFragment();
          node.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (!part.trim()) { frag.appendChild(D.createTextNode(part)); return; }
            var w = D.createElement('span'); w.className = 'sk-w'; w.setAttribute('aria-hidden', 'true'); w.style.setProperty('--n', n++);
            var inner = D.createElement('span'); inner.textContent = part; w.appendChild(inner); frag.appendChild(w);
          });
          parent.replaceChild(frag, node);
        });
      };
      walk(h1);
      // keep punctuation that directly follows a word (e.g. the comma after the highlighted phrase) on the same line as that word
      Array.prototype.slice.call(h1.querySelectorAll('.sk-w')).forEach(function (w) {
        var prev = w.previousSibling;
        if (!prev || prev.nodeType !== 1 || !/^[,.;:!?…)]/.test(w.textContent)) return;
        var last = prev.classList && prev.classList.contains('sk-w') ? prev : prev.lastElementChild;
        if (!last) return;
        var nb = D.createElement('span'); nb.className = 'sk-nb';
        last.parentNode.insertBefore(nb, last); nb.appendChild(last);
        w.classList.add('sk-p'); nb.appendChild(w);
      });
      h1.classList.add('sk-split');
      if (em) emHTML = em.innerHTML;
    };
    // Neon: the highlighted phrase types itself in
    var emHTML = em ? em.innerHTML : '';
    var typed = false;
    var stopTyping = function () {
      if (typeTimer) clearTimeout(typeTimer); typeTimer = null;
      if (em && typed) { em.innerHTML = emHTML; em.classList.remove('sk-typing'); typed = false; }
    };
    var typeEm = function () {
      if (!em || reduce) return;
      stopTyping(); typed = true; em.textContent = ''; em.classList.add('sk-typing');
      var i = 0;
      (function step() {
        em.textContent = emText.slice(0, ++i);
        if (i < emText.length) typeTimer = setTimeout(step, 55);
        else typeTimer = setTimeout(function () { em.classList.remove('sk-typing'); }, 1600);
      })();
    };
    // numbers count up to their real value, then the original text is put back exactly
    var countUp = function () {
      if (reduce) return;
      home.querySelectorAll('.hero .stat b').forEach(function (b) {
        var orig = b.dataset.orig || b.textContent; b.dataset.orig = orig;
        var m = orig.match(/^([\d,]+)(.*)$/); if (!m) return;
        var to = parseInt(m[1].replace(/,/g, ''), 10), t0 = performance.now();
        (function f(t) {
          var p = Math.min(1, (t - t0) / 1300), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
          b.textContent = p < 1 ? v.toLocaleString('en-US') + m[2] : orig;
          if (p < 1) requestAnimationFrame(f);
        })(t0);
      });
    };
    // Obsidian: the preview card tilts toward the pointer
    var stage = home.querySelector('.hero .stage');
    if (stage && !reduce) {
      stage.addEventListener('pointermove', function (e) {
        if (HTML.getAttribute('data-skin') !== 'obsidian' || innerWidth < 760) return;
        var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        stage.style.transform = 'perspective(1400px) rotateX(' + (6 - y * 8) + 'deg) rotateY(' + (x * 10) + 'deg)';
      });
      stage.addEventListener('pointerleave', function () { stage.style.transform = ''; });
    }
    var runSkin = function () {
      var s = HTML.getAttribute('data-skin');
      stopTyping(); if (stage) stage.style.transform = '';
      if (!s) return;
      if (s === 'obsidian' || s === 'noir') splitWords();
      if (s === 'neon') typeEm();
      countUp();
    };
    runSkin();
    D.addEventListener('techno:skin', runSkin);
  }

  /* ---------- progress + streak ---------- */
  var progress = store('techno-progress') || {};
  Techno.progress = progress;
  Techno.mark = function (slug, state) {
    if (!slug) return;
    if (progress[slug] === state) delete progress[slug]; else progress[slug] = state;
    store('techno-progress', progress);
    var days = store('techno-days') || [];
    var today = new Date().toISOString().slice(0, 10);
    if (days.indexOf(today) < 0) { days.push(today); store('techno-days', days.slice(-400)); }
    paintStreak();
  };
  function paintStreak() {
    var days = (store('techno-days') || []).slice().sort();
    var n = 0, d = new Date();
    for (;;) {
      var k = d.toISOString().slice(0, 10);
      if (days.indexOf(k) >= 0) { n++; d.setDate(d.getDate() - 1); }
      else if (n === 0 && k === new Date().toISOString().slice(0, 10)) { d.setDate(d.getDate() - 1); }
      else break;
    }
    D.querySelectorAll('[data-streak]').forEach(function (s) { s.textContent = n; });
  }
  paintStreak();

  var qid = D.body.getAttribute('data-qid');
  D.querySelectorAll('[data-mark]').forEach(function (b) {
    function paint() { b.classList.toggle('primary', progress[qid] === b.dataset.mark); }
    b.addEventListener('click', function () { Techno.mark(qid, b.dataset.mark); D.querySelectorAll('[data-mark]').forEach(function (x) { x.classList.toggle('primary', progress[qid] === x.dataset.mark); }); });
    paint();
  });

  /* ---------- level tabs on question pages ---------- */
  D.querySelectorAll('[data-tabs]').forEach(function (box) {
    box.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        box.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
        D.querySelectorAll('.lvpane').forEach(function (p) { p.hidden = p.dataset.l !== b.dataset.l; });
      });
    });
  });
  if (window.hljs) D.querySelectorAll('.prose pre code').forEach(function (el) { try { window.hljs.highlightElement(el); } catch (e) {} });
  /* code wraps instead of scrolling: each source line becomes its own block, and the wrapped part of a long line
     hangs 2 characters past that line's own indent, so the code's structure stays readable on a phone */
  function lineCode(el) {
    if (el.querySelector('.cl') || el.closest('.mermaid')) return;
    var html = el.innerHTML.replace(/\n$/, ''), open = [], out = [], cur = '';
    if (html.indexOf('\n') < 0 || /<(?!\/?span\b)[a-z\/]/i.test(html)) return;   // one line, or markup we must not split
    var re = /(<span\b[^>]*>)|(<\/span>)|(\n)|([^<\n]+|<(?!\/?span\b)[^>]*>)/g, m;
    while ((m = re.exec(html))) {
      if (m[1]) { open.push(m[1]); cur += m[1]; }
      else if (m[2]) { open.pop(); cur += m[2]; }
      else if (m[3]) { out.push(cur + open.map(function () { return '</span>'; }).join('')); cur = open.join(''); }
      else cur += m[4];
    }
    out.push(cur + open.map(function () { return '</span>'; }).join(''));
    el.innerHTML = out.map(function (ln) {
      var lead = (ln.replace(/<[^>]*>/g, '').match(/^[ \t]*/) || [''])[0].replace(/\t/g, '    ').length;
      if (lead) ln = ln.replace(/^((?:<span\b[^>]*>)*)([ \t]+)/, '$1<span class="ci">$2</span>');
      return '<span class="cl" style="--ind:' + lead + 'ch">' + (ln || ' ') + '</span>';
    }).join('');
  }
  function lineAll(root) {
    (root.querySelectorAll ? root : D).querySelectorAll('pre code, pre.aii-code, .aii-project-demo code').forEach(function (el) {
      if (el.tagName === 'PRE' && el.querySelector('code')) return;
      lineCode(el);
    });
  }
  lineAll(D);
  // pages that draw their code later (AI interview, learning) get the same treatment when it appears
  if (window.MutationObserver) {
    var lcT; new MutationObserver(function () { clearTimeout(lcT); lcT = setTimeout(function () { lineAll(D); }, 120); }).observe(D.body, { childList: true, subtree: true });
  }
  /* ---------- motion that also works on phones and tablets ----------
     1. cards animate in when they scroll into view (not only once at page load)
     2. touch screens have no hover, so every :hover effect is copied to a .sk-hov class, given to the card in the
        middle of the screen while scrolling and to the card being touched
     3. Obsidian's home card tilt follows scrolling on small screens */
  (function motion() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return;
    var inPage = function (el) { return !el.closest('header,footer,nav,.appbar,dialog'); };
    var REV = '.panel,.ccard,.mode,.track,.hc-t,.planc,.wk,.exp,.comp,.claim,.round,.say,figure.mmd,.tbl,pre,.sec-head,.trow,.qrow,.next a,.vrow,.stat,.planc,.q-card,.company-card,.aii-card,.track-card,.path-card,.continue-card,.diagram,.callout,.table-wrap,.keypoints,.interview-box,.aii-phase-card,.aii-home-link,.aii-home-resource,.aii-starter-path,.aii-project-card,.aii-stack-card,.aii-task-card,.aii-project-item,.aii-project-level-card,.ci-side-card,.hero-strip,.controls-card,.table-wrapper';
    var SKIP = '.hero,.tl-drawer,.tl-tracks,.jv,.ap,.pal-box,.lightbox,[hidden]';
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.filter(function (e) { return e.isIntersecting; }).sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; }).forEach(function (e) {
        var el = e.target; io.unobserve(el);
        el.style.setProperty('--rd', Math.min(k++ * 70, 420) + 'ms'); el.classList.add('in');
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    var reveal = function (root) {
      var list = root.matches && root.matches(REV) ? [root] : [];
      if (root.querySelectorAll) list = list.concat([].slice.call(root.querySelectorAll(REV)));
      list.forEach(function (el) {
        if (el.dataset.rv || !inPage(el) || el.closest(SKIP) || (el.parentElement && el.parentElement.closest(REV))) return;
        el.dataset.rv = 1; el.classList.add('sk-rv'); io.observe(el);
      });
    };
    D.addEventListener('animationend', function (e) { if (e.animationName === 'sk-reveal') e.target.classList.remove('sk-rv', 'in'); });
    reveal(D.body);
    new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) reveal(n); }); }); })
      .observe(D.body, { childList: true, subtree: true });

    if (matchMedia('(hover: hover)').matches) return;
    // copy every :hover rule to .sk-hov (same-origin stylesheets only)
    var copy = function (list, add) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r.cssRules && !r.selectorText) { try { copy(r.cssRules, function (t) { r.insertRule(t, r.cssRules.length); }); } catch (e) {} continue; }
        if (r.selectorText && r.selectorText.indexOf(':hover') >= 0) { try { add(r.cssText.replace(/:hover/g, '.sk-hov')); } catch (e) {} }
      }
    };
    [].forEach.call(D.styleSheets, function (s) { try { var rs = s.cssRules; var n = rs.length; copy([].slice.call(rs, 0, n), function (t) { s.insertRule(t, s.cssRules.length); }); } catch (e) {} });
    var HOV = '.mode,.hc-t,a.panel,.track,.ccard,.ccard summary,.planc,.trow,.qrow,.comp,.exp,.wk,.next a,a.vrow,.track-card,.path-card,.unit-link,.aii-phase-card,.aii-task-card,.aii-project-item,.aii-project-card,.aii-home-link,.q-card,.company-card';
    var cur = [], tick = 0;
    var setHov = function (els) { cur.forEach(function (x) { if (els.indexOf(x) < 0) x.classList.remove('sk-hov'); }); els.forEach(function (x) { x.classList.add('sk-hov'); }); cur = els; };
    var centre = function () {
      tick = 0;
      var y = innerHeight * 0.5, x = innerWidth * 0.5, hit = D.elementFromPoint(x, y), els = [];
      for (var el = hit; el && el !== D.body; el = el.parentElement) if (el.matches(HOV) && inPage(el)) els.push(el);
      setHov(els);
    };
    addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(centre); }, { passive: true });
    D.addEventListener('touchstart', function (e) {
      var els = []; for (var el = e.target; el && el !== D.body; el = el.parentElement) if (el.matches && el.matches(HOV) && inPage(el)) els.push(el);
      if (els.length) setHov(els);
    }, { passive: true });

    // Obsidian: the home card leans back and straightens as it scrolls into the middle of the screen
    var st = D.querySelector('#v-home .hero .stage');
    if (st) {
      var lean = function () {
        if (HTML.getAttribute('data-skin') !== 'obsidian') { st.style.transform = ''; return; }
        var r = st.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * 0.9)));
        st.style.transform = 'perspective(1200px) rotateX(' + ((1 - p) * 22).toFixed(2) + 'deg) scale(' + (0.94 + p * 0.06).toFixed(3) + ')';
      };
      var lt = 0; addEventListener('scroll', function () { if (!lt) lt = requestAnimationFrame(function () { lt = 0; lean(); }); }, { passive: true });
      D.addEventListener('techno:skin', lean); addEventListener('load', lean); addEventListener('resize', lean); setTimeout(lean, 300); lean();
    }
  })();

  /* ---------- local-only extras (git-ignored local-media/, present only on the owner's PC) ---------- */
  var lx = D.getElementById('localExtra');
  if (lx && window.LOCAL_EXTRA) {
    lx.innerHTML = '<div class="block"><span class="eyebrow">' + ic('network', 'sm') + 'Guide · local copy</span><div class="prose">' + window.LOCAL_EXTRA + '</div></div>';
    lx.hidden = false;
    var fb = D.querySelector('[data-local-fallback]'); if (fb) fb.hidden = true;
  }

  /* ---------- tables: wide tables become stacked cards on phones, each cell labelled with its column name ---------- */
  D.querySelectorAll('main .tbl table, main .prose table, .table-wrap table, .aii-table-scroll table').forEach(function (t) {
    var heads = [].map.call(t.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    if (!heads.length) { var fr = t.querySelector('tr'); if (fr && fr.querySelector('th')) heads = [].map.call(fr.children, function (c) { return c.textContent.trim(); }); }
    if (heads.length < 3) return;
    t.classList.add('tstack');
    t.querySelectorAll('tbody tr').forEach(function (tr) { [].forEach.call(tr.children, function (td, i) { if (heads[i]) td.setAttribute('data-th', heads[i]); }); });
  });

  /* ---------- full-screen glass viewer for image diagrams ---------- */
  D.addEventListener('click', function (e) {
    var z = e.target.closest('.glass-zoom, .prose img.dia');
    if (!z) return;
    var img = z.tagName === 'IMG' ? z : z.querySelector('img');
    if (!img) return;
    e.preventDefault();
    var lb = D.createElement('div');
    lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', img.alt || 'Diagram');
    lb.innerHTML = '<img src="' + img.getAttribute('src') + '" alt="' + esc(img.alt || '') + '"><button class="icon-btn lb-x" type="button" aria-label="Close">' + ic('x') + '</button>';
    function close() { lb.remove(); D.removeEventListener('keydown', onKey); }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    lb.addEventListener('click', close);
    D.addEventListener('keydown', onKey);
    D.body.appendChild(lb);
  });

  /* ---------- diagrams: Mermaid sources render as themed SVG, only on pages that have them ---------- */
  var mmds = D.querySelectorAll('pre.mermaid');
  function cssVar(n) { return getComputedStyle(D.documentElement).getPropertyValue(n).trim(); }
  function isDark() {
    var t = D.documentElement.getAttribute('data-theme');
    return t ? t === 'dark' : !matchMedia('(prefers-color-scheme: light)').matches;
  }
  function mmdInit() {
    var dark = isDark();
    window.mermaid.initialize({
      startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: '"Geist Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace',
      themeVariables: {
        darkMode: dark, fontSize: '14px',
        background: 'transparent',
        primaryColor: dark ? '#1b1d24' : '#f3f4fb', primaryBorderColor: cssVar('--accent') || '#5e6ad2', primaryTextColor: cssVar('--fg') || '#f7f8f8',
        secondaryColor: dark ? '#16241f' : '#eef8f4', tertiaryColor: dark ? '#221c2c' : '#f6f1fd',
        lineColor: cssVar('--muted') || '#8a8f98', textColor: cssVar('--fg-2') || '#d0d6e0',
        noteBkgColor: dark ? '#2a2414' : '#fff7e6', noteTextColor: cssVar('--fg') || '#f7f8f8', noteBorderColor: cssVar('--warn') || '#e0a43a',
        actorBkg: dark ? '#1b1d24' : '#f3f4fb', actorBorder: cssVar('--accent') || '#5e6ad2', actorTextColor: cssVar('--fg') || '#f7f8f8',
        signalColor: cssVar('--fg-2') || '#d0d6e0', signalTextColor: cssVar('--fg-2') || '#d0d6e0',
        labelBoxBkgColor: dark ? '#1b1d24' : '#f3f4fb', labelBoxBorderColor: cssVar('--accent') || '#5e6ad2',
        clusterBkg: dark ? 'rgba(255,255,255,.03)' : 'rgba(20,20,40,.03)', clusterBorder: cssVar('--line-strong') || '#34343a',
        edgeLabelBackground: dark ? '#111217' : '#ffffff',
        // timeline / journey section colours
        cScale0: dark ? '#262a45' : '#e6e8fb', cScale1: dark ? '#1f3530' : '#e3f4ee', cScale2: dark ? '#2e2540' : '#efe8fb',
        cScale3: dark ? '#262a45' : '#e6e8fb', cScale4: dark ? '#1f3530' : '#e3f4ee', cScale5: dark ? '#2e2540' : '#efe8fb',
        cScale6: dark ? '#262a45' : '#e6e8fb', cScale7: dark ? '#1f3530' : '#e3f4ee',
        cScaleLabel0: cssVar('--fg'), cScaleLabel1: cssVar('--fg'), cScaleLabel2: cssVar('--fg'), cScaleLabel3: cssVar('--fg'),
        cScaleLabel4: cssVar('--fg'), cScaleLabel5: cssVar('--fg'), cScaleLabel6: cssVar('--fg'), cScaleLabel7: cssVar('--fg')
      }
    });
  }
  function mmdRun(nodes) {
    var todo = [].filter.call(nodes, function (n) { return !n.dataset.done && n.offsetParent !== null; });
    if (!todo.length || !window.mermaid) return;
    todo.forEach(function (n) { n.dataset.done = '1'; });
    window.mermaid.run({ nodes: todo, suppressErrors: true }).then(fitWide, fitWide);
  }
  // every diagram fits its frame: never wider than its own drawing, never wider than the screen (no sideways scroll)
  function fitWide() {
    D.querySelectorAll('figure.mmd svg').forEach(function (svg) {
      var fig = svg.closest('figure'), vb = svg.viewBox && svg.viewBox.baseVal;
      if (!fig) return;
      fig.classList.remove('scrolls');
      svg.style.width = '100%'; svg.style.height = 'auto';
      svg.style.maxWidth = vb && vb.width ? Math.round(vb.width) + 'px' : '100%';
    });
  }
  if (mmds.length) {
    mmds.forEach(function (n) { n.dataset.src = n.textContent; });
    var ms = D.createElement('script');
    ms.src = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';
    ms.onload = function () {
      window.mermaid.initialize({ startOnLoad: false });   // stop Mermaid auto-rendering before our theme is set
      // wait for the icon fonts so Mermaid measures labels with their icons
      var fontsReady = (D.fonts && D.fonts.load) ? Promise.all([
        D.fonts.load('900 16px "Font Awesome 6 Free"'), D.fonts.load('400 16px "Font Awesome 6 Brands"'),
        D.fonts.load('500 14px "Geist Mono"')]).catch(function () {}) : Promise.resolve();
      var timeout = new Promise(function (r) { setTimeout(r, 2500); });
      Promise.race([fontsReady, timeout]).then(function () { mmdInit(); mmdRun(D.querySelectorAll('pre.mermaid')); });
    };
    D.head.appendChild(ms);
    // diagrams inside hidden level tabs render when their tab is shown
    D.querySelectorAll('[data-tabs] button').forEach(function (b) { b.addEventListener('click', function () { setTimeout(function () { mmdRun(D.querySelectorAll('pre.mermaid')); }, 0); }); });
    // re-colour when the appearance changes
    D.addEventListener('techno:skin', function () {
      if (!window.mermaid) return;
      setTimeout(function () {
        D.querySelectorAll('pre.mermaid').forEach(function (n) { n.removeAttribute('data-processed'); delete n.dataset.done; n.innerHTML = ''; n.textContent = n.dataset.src; });
        mmdInit(); mmdRun(D.querySelectorAll('pre.mermaid'));
      }, 30);
    });
  }

  if (window.renderMathInElement) D.querySelectorAll('.prose').forEach(function (el) {
    try { window.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], ignoredTags: ['pre', 'code', 'script'], throwOnError: false }); } catch (e) {}
  });

  /* ---------- question bank (lazy) ---------- */
  var bankP = null;
  Techno.bank = function () {
    if (!bankP) bankP = new Promise(function (resolve, reject) {
      if (window.TECHNO_BANK) { resolve(window.TECHNO_BANK); return; }
      var s = D.createElement('script');
      s.src = ROOT + 'data/questions.js';
      s.onload = function () { window.TECHNO_BANK ? resolve(window.TECHNO_BANK) : reject(new Error('empty bank')); };
      s.onerror = function () { bankP = null; reject(new Error('bank did not load')); };
      D.head.appendChild(s);
    });
    return bankP;
  };
  function tokens(s) { return String(s).toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').split(' ').filter(function (w) { return w.length > 1 && STOP.indexOf(w) < 0; }); }
  var STOP = ['what', 'is', 'are', 'the', 'a', 'an', 'how', 'do', 'does', 'you', 'in', 'of', 'to', 'and', 'or', 'for', 'with', 'why', 'can', 'we', 'it', 'on', 'between', 'difference', 'explain', 'me', 'about'];
  Techno.search = function (db, query, limit) {
    var qt = tokens(query); if (!qt.length) return [];
    var res = [];
    db.q.forEach(function (q, i) {
      var t = q[0].toLowerCase(), s = 0;
      qt.forEach(function (w) { if (t.indexOf(w) >= 0) s += (new RegExp('\\b' + w.replace(/[+#]/g, '\\$&') + '\\b').test(t) ? 3 : 1); });
      if (t.indexOf(query.toLowerCase().trim()) >= 0) s += 6;
      if (s) res.push([s + (q[5] === 1 ? 0.5 : 0) - t.length / 400, i]);
    });
    res.sort(function (a, b) { return b[0] - a[0]; });
    var seen = {}, out = [];
    for (var k = 0; k < res.length && out.length < (limit || 20); k++) {
      var q = db.q[res[k][1]];
      if (seen[q[4]]) continue; seen[q[4]] = 1; out.push(res[k][1]);
    }
    return out;
  };
  var LVN = { b: ['Beginner', 'j'], i: ['Intermediate', 'm'], a: ['Advanced', 's'] };
  Techno.LVN = LVN;
  function qLink(db, i) {
    var q = db.q[i], c = db.clusters[q[1]], t = db.tracks[c[1]], l = LVN[q[2]];
    return '<a class="sres" href="' + ROOT + 'q/' + q[3] + '.html"><span class="tile" style="--c:var(--c' + t[3] + ')">' + ic(t[2]) + '</span><span class="st2"><b>' + esc(q[0]) + '</b><small>' + esc(t[1]) + ' · ' + esc(c[0]) + '</small></span><span class="lv ' + l[1] + '">' + l[0].slice(0, 3).toUpperCase() + '</span></a>';
  }
  Techno.qLink = qLink;

  /* ---------- search palette (Ctrl K) ---------- */
  var pal = D.createElement('div');
  pal.className = 'palette'; pal.hidden = true;
  pal.innerHTML = '<div class="pal-box" role="dialog" aria-label="Search questions"><label class="searchbox" for="palIn">' + ic('search') + '<input id="palIn" type="search" placeholder="Search 4,000+ interview questions…" autocomplete="off"><span class="kbd">Esc</span></label><div class="pal-res" id="palRes"><p class="muted pal-hint">Try "hashmap", "saga", "kafka ordering" or "tell me about yourself".</p></div></div>';
  D.body.appendChild(pal);
  var palIn = pal.querySelector('input'), palRes = pal.querySelector('#palRes'), pT;
  function openPal() { pal.hidden = false; palIn.focus(); Techno.bank(); }
  function closePal() { pal.hidden = true; }
  pal.addEventListener('click', function (e) { if (e.target === pal) closePal(); });
  palIn.addEventListener('input', function () {
    clearTimeout(pT);
    pT = setTimeout(function () {
      Techno.bank().then(function (db) {
        var r = Techno.search(db, palIn.value, 30);
        palRes.innerHTML = r.length ? r.map(function (i) { return qLink(db, i); }).join('') : '<p class="muted pal-hint">No questions match. Try fewer words.</p>';
      }).catch(function () { palRes.innerHTML = '<p class="muted pal-hint">The question bank did not load. Reload the page.</p>'; });
    }, 120);
  });
  D.querySelectorAll('[data-search]').forEach(function (b) { b.addEventListener('click', openPal); });

  /* ---------- Jarvis ---------- */
  /* Jarvis hub (ai-prep.html): voice search, mock interview, coding round. On a question page it opens on that question. */
  function voiceURL(mode, extra) {
    var qid = D.body.getAttribute('data-qid');
    return ROOT + 'ai-prep.html' + (qid ? '?q=' + encodeURIComponent(qid) + (extra || '') : mode ? '?mode=' + mode : '');
  }
  Techno.voiceURL = voiceURL;
  (function voiceEntries() {
    function btn(label, href, primary, icon) {
      var a = D.createElement('a'); a.className = 'btn' + (primary ? ' primary' : ''); a.href = href;
      a.innerHTML = ic(icon || 'mic') + label; return a;
    }
    var acts = D.querySelector('.panel.actions');
    if (acts && D.body.getAttribute('data-qid')) {
      acts.appendChild(btn('Answer it out loud', voiceURL()));
      if (D.body.getAttribute('data-track') === 'cs' && D.querySelector('article pre code')) acts.appendChild(btn('Practise coding it', voiceURL('', '&x=coding'), false, 'code'));
    }
    [['cvRun', 'cvText', 'resume'], ['jdRun', 'jdText', 'jd']].forEach(function (p) {
      var run = D.getElementById(p[0]), src = D.getElementById(p[1]);
      if (!run || !src) return;
      var b = btn('Interview me by voice', voiceURL(p[2]));
      b.style.marginLeft = '8px';
      b.addEventListener('click', function () { try { sessionStorage.setItem('jarvis-src', JSON.stringify({ mode: p[2], text: src.value })); } catch (e) {} });
      run.insertAdjacentElement('afterend', b);
    });
  })();
  var jHTML = '<button class="jfab" type="button" data-jarvis aria-label="Open Jarvis" title="Ask Jarvis (Ctrl J)"><span class="orb"><span class="core">' + ic('spark') + '</span></span><span class="jl">Ask Jarvis</span><span class="kbd">Ctrl J</span></button>' +
    '<div class="jscrim" hidden></div><aside class="jdrawer" hidden aria-label="Jarvis assistant">' +
    '<div class="jhead"><span class="orb lg" style="--s:44px"><span class="core">' + ic('spark') + '</span></span><div><h3>Jarvis</h3><small><span class="live" style="font-size:12px">Ready</span> · your interview copilot</small></div><button class="icon-btn" type="button" data-jspk aria-pressed="false" title="Read Jarvis replies aloud" aria-label="Read replies aloud">' + ic('play') + '</button><a class="icon-btn" data-jvoice href="' + voiceURL() + '" title="Open Jarvis voice mode" aria-label="Open Jarvis voice mode">' + ic('spark') + '</a><button class="icon-btn x" type="button" data-jclose aria-label="Close Jarvis">' + ic('x') + '</button></div>' +
    '<div class="jctx">' + ic('doc', 'sm') + '<span>Looking at: <b data-jctx></b></span></div>' +
    '<div class="jmodes"><button type="button" class="on" data-m="explain">' + ic('bulb') + 'Explain</button><button type="button" data-m="quiz">' + ic('target') + 'Quiz me</button><button type="button" data-m="mock">' + ic('mic') + 'Mock round</button><button type="button" data-m="plan">' + ic('cal') + 'Plan</button></div>' +
    '<div class="jthread" data-jthread></div><div class="jsugg" data-jsugg></div>' +
    '<div class="jcomp"><div class="jbox"><label for="jInput" class="sr">Message Jarvis</label><button class="icon-btn" type="button" data-jmic title="Ask by voice" aria-label="Ask by voice" style="flex-shrink:0">' + ic('mic') + '</button><textarea id="jInput" rows="1" placeholder="Ask or tap the mic, e.g. kafka ordering"></textarea><button class="btn primary" type="button" data-jsend aria-label="Send" style="padding:8px 12px">' + ic('arrow') + '</button></div>' +
    '<div class="jfoot"><span>' + ic('lock', 'sm') + 'Runs in your browser on the Techno question bank</span></div></div></aside>';
  var holder = D.createElement('div'); holder.innerHTML = jHTML;
  while (holder.firstChild) D.body.appendChild(holder.firstChild);
  var jD = D.querySelector('.jdrawer'), jS = D.querySelector('.jscrim'), jT = D.querySelector('[data-jthread]'), jIn = D.getElementById('jInput');
  var mode = 'explain', mock = null;
  var SUGG = {
    explain: ['Explain this page simply', 'HashMap internals', 'Saga vs 2PC', 'What is RAG?'],
    quiz: ['Quiz me on this track', 'Only Advanced questions', 'Quiz my review list'],
    mock: ['Start a 5-question round', 'Advanced round', 'Behavioural round', 'Voice interview'],
    plan: ['What should I do today?', 'Show my progress']
  };
  function ctxName() {
    var h = D.querySelector('main h1, main h2');
    return h ? h.textContent.trim().slice(0, 70) : D.title;
  }
  function say(who, h) {
    var me = who === 'me';
    jT.insertAdjacentHTML('beforeend', '<div class="msg' + (me ? ' me' : '') + '"><span class="av">' + ic(me ? 'user' : 'spark') + '</span><span class="who2">' + (me ? 'YOU' : 'JARVIS') + '</span><div class="b">' + h + '</div></div>');
    jT.scrollTop = jT.scrollHeight;
    if (!me && jSpeak) speakOut(h);
  }
  /* voice in the Jarvis chat: speak replies, and listen with the browser's speech recognition */
  var jSpeak = store('jv-chat-speak') === true, jRec = null;
  function speakOut(html) {
    if (!window.speechSynthesis) return;
    var d = D.createElement('div'); d.innerHTML = html;
    d.querySelectorAll('.score,.sres-list a:nth-child(n+4)').forEach(function (e) { e.remove(); });
    d.querySelectorAll('.sres-list a').forEach(function (a) { a.textContent = (a.querySelector('b') || a).textContent + '. '; });
    var text = d.textContent.replace(/\s+/g, ' ').trim().slice(0, 420);
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find(function (x) { return x.name === store('jv-voice'); });
    if (v) u.voice = v; speechSynthesis.speak(u);
  }
  function paintJSpk() { var b = D.querySelector('[data-jspk]'); if (b) { b.setAttribute('aria-pressed', jSpeak); b.style.color = jSpeak ? 'var(--fg)' : 'var(--subtle)'; b.style.borderColor = jSpeak ? 'var(--glass-line-hi)' : ''; } }
  function jListen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, b = D.querySelector('[data-jmic]');
    if (!SR) { location.href = voiceURL(); return; }   // no browser speech recognition: use the full voice page (on-device engines)
    if (jRec) { jRec.stop(); return; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    jRec = new SR(); jRec.lang = 'en-IN'; jRec.interimResults = true; jRec.continuous = false;
    b.style.background = 'var(--bad)'; b.style.color = '#fff';
    var finalT = '';
    jRec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) finalT = t; } jIn.value = t; };
    jRec.onend = function () { b.style.background = ''; b.style.color = ''; jRec = null; if ((finalT || jIn.value).trim()) send(finalT || jIn.value); };
    jRec.onerror = function () { jIn.placeholder = 'Microphone unavailable. Type your question.'; };
    try { jRec.start(); } catch (e) { jRec = null; }
  }
  function sugg() {
    var box = D.querySelector('[data-jsugg]');
    box.innerHTML = SUGG[mode].map(function (s) { return '<button type="button">' + s + '</button>'; }).join('');
    box.querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (b.textContent === 'Voice interview') location.href = voiceURL(); else send(b.textContent); }; });
  }
  function pick(db, filter, n) {
    var pool = []; db.q.forEach(function (q, i) { if (filter(q)) pool.push(i); });
    var out = [];
    while (pool.length && out.length < n) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  }
  function trackIdx(db) {
    var id = D.body.getAttribute('data-track');
    for (var i = 0; i < db.tracks.length; i++) if (db.tracks[i][0] === id) return i;
    return -1;
  }
  function explainHere() {
    var pane = D.querySelector('.lvpane[data-l="j"]') || D.querySelector('.prose');
    if (!pane) return false;
    var p = pane.querySelector('p, li');
    if (!p) return false;
    say('j', '<b>In short:</b> ' + esc(p.textContent.trim()).slice(0, 600) + (D.querySelector('.lvpane[data-l="s"]') ? '<br><br>Switch the answer to <b>Advanced</b> for the deep version.' : ''));
    return true;
  }
  function reply(text) {
    Techno.bank().then(function (db) {
      var t = text.toLowerCase();
      if (mode === 'plan' || /progress|today|plan/.test(t)) {
        var done = 0, rev = 0; Object.keys(progress).forEach(function (k) { if (progress[k] === 'done') done++; else rev++; });
        var per = db.tracks.map(function () { return [0, 0]; }), idx = {};
        db.q.forEach(function (q) { var tr = db.clusters[q[1]][1]; per[tr][1]++; if (progress[q[3]] === 'done') per[tr][0]++; });
        var weak = per.map(function (p, i) { return [p[0] / p[1], i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3);
        say('j', '<b>Your progress:</b> ' + done + ' questions you can explain, ' + rev + ' to review.<br><br><b>Today, try:</b><br>' + weak.map(function (w) { var tr = db.tracks[w[1]]; return ic(tr[2], 'sm') + ' <a href="' + ROOT + 'topics.html#' + tr[0] + '">' + esc(tr[1]) + '</a> (' + Math.round(w[0] * 100) + '% done)'; }).join('<br>'));
        return;
      }
      if (mode === 'quiz') {
        var ti = trackIdx(db), adv = /advanced/.test(t), revOnly = /review/.test(t);
        var one = pick(db, function (q) { return (revOnly ? progress[q[3]] === 'review' : (ti < 0 || db.clusters[q[1]][1] === ti)) && (!adv || q[2] === 'a') && q[5] === 1; }, 1)[0];
        if (one === undefined) { say('j', 'Nothing to quiz yet. Mark some questions "Review later" first.'); return; }
        var q = db.q[one];
        say('j', '<b>Quiz:</b> ' + esc(q[0]) + '<br><br>Answer aloud or in your head, then check: <a href="' + ROOT + 'q/' + q[3] + '.html">open the answer</a>.<div class="score" style="margin-top:10px"><button class="chip" type="button" data-qk="' + q[3] + '" data-s="done">' + ic('check') + 'I knew it</button><button class="chip" type="button" data-qk="' + q[3] + '" data-s="review">' + ic('bookmark') + 'Review later</button></div>');
        bindChips(); return;
      }
      if (mode === 'mock') {
        if (!mock || /start|round/.test(t)) {
          var ti2 = trackIdx(db), beh = /behaviou?r/.test(t), lvl = /advanced/.test(t) ? 'a' : null;
          var beT = -1; db.tracks.forEach(function (tr, i) { if (tr[0] === 'behavioural') beT = i; });
          mock = { qs: pick(db, function (q) { var tr = db.clusters[q[1]][1]; return (beh ? tr === beT : (ti2 < 0 || tr === ti2)) && (!lvl || q[2] === lvl); }, 5), n: 0, notes: [] };
          say('j', 'Mock round started: 5 questions. Answer each in the box (or aloud), then press Send.<br><br><b>Q1.</b> ' + esc(db.q[mock.qs[0]][0]));
          return;
        }
        mock.notes.push(text.length);
        mock.n++;
        if (mock.n < mock.qs.length) { say('j', (text.length < 80 ? 'Try adding an example or a trade-off next time. ' : 'Good depth. ') + '<br><br><b>Q' + (mock.n + 1) + '.</b> ' + esc(db.q[mock.qs[mock.n]][0])); return; }
        say('j', '<b>Round complete.</b> Compare your answers with these:<br>' + mock.qs.map(function (i) { return '• <a href="' + ROOT + 'q/' + db.q[i][3] + '.html">' + esc(db.q[i][0]) + '</a>'; }).join('<br>'));
        mock = null; return;
      }
      if (/this page|simply|explain it/.test(t) && explainHere()) return;
      var r = Techno.search(db, text, 5);
      if (!r.length) { say('j', 'I could not find that in the question bank. Try other words, or open <a href="' + ROOT + 'topics.html">Topics</a>.'); return; }
      say('j', 'Here is what the bank has on that:' + '<div class="sres-list">' + r.map(function (i) { return qLink(db, i); }).join('') + '</div>');
    }).catch(function () { say('j', 'I could not load the question bank. Check your connection and try again.'); });
  }
  function bindChips() {
    jT.querySelectorAll('[data-qk]:not([data-b])').forEach(function (b) {
      b.dataset.b = 1;
      b.onclick = function () { Techno.mark(b.dataset.qk, b.dataset.s); b.parentNode.innerHTML = '<span class="muted">Saved. Ask for another one.</span>'; };
    });
  }
  function send(text) { if (!text || !text.trim()) return; say('me', esc(text)); jIn.value = ''; setTimeout(function () { reply(text); }, 200); }
  function openJ() {
    D.querySelector('[data-jctx]').textContent = ctxName();
    jD.hidden = false; jS.hidden = false;
    if (!jT.children.length) say('j', 'Hi! Pick a mode above, or ask about any topic. I search the 4,000+ questions in the bank and track what you have practised.');
    sugg(); setTimeout(function () { jIn.focus(); }, 50); Techno.bank();
  }
  function closeJ() { jD.hidden = true; jS.hidden = true; }
  Techno.openJarvis = openJ;
  D.addEventListener('click', function (e) { var b = e.target.closest('[data-jarvis]'); if (b) { e.preventDefault(); openJ(); } });
  D.querySelector('[data-jclose]').onclick = closeJ; jS.onclick = closeJ;
  D.querySelector('[data-jsend]').onclick = function () { send(jIn.value); };
  D.querySelector('[data-jmic]').onclick = jListen;
  D.querySelector('[data-jspk]').onclick = function () { jSpeak = !jSpeak; store('jv-chat-speak', jSpeak); paintJSpk(); if (!jSpeak && window.speechSynthesis) speechSynthesis.cancel(); };
  paintJSpk();
  jIn.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(jIn.value); } });
  D.querySelectorAll('.jmodes button').forEach(function (b) {
    b.onclick = function () { mode = b.dataset.m; mock = null; D.querySelectorAll('.jmodes button').forEach(function (x) { x.classList.toggle('on', x === b); }); sugg(); };
  });

  /* ---------- mode dropdown (phones only: CSS hides the .mode-switch row and shows this) ---------- */
  (function () {
    var sw = D.querySelector('.mode-switch');
    if (!sw || sw.parentNode.querySelector('.mode-dd')) return;
    var cur = sw.querySelector('a.on') || sw.querySelector('a');
    var wrap = D.createElement('div');
    wrap.className = 'mode-dd';
    wrap.innerHTML = '<button type="button" class="mode-dd-btn" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="mode-dd-val"></span><span class="mode-dd-chev" aria-hidden="true"></span></button>' +
      '<div class="mode-dd-menu" role="listbox" aria-label="Choose a mode" hidden></div>';
    var btn = wrap.querySelector('.mode-dd-btn');
    var menu = wrap.querySelector('.mode-dd-menu');
    btn.querySelector('.mode-dd-val').textContent = cur ? cur.textContent.trim() : 'Choose a mode';
    sw.querySelectorAll('a').forEach(function (a) {
      var o = D.createElement('a');
      o.href = a.getAttribute('href');
      o.className = 'mode-dd-opt' + (a === cur ? ' is-on' : '');
      o.setAttribute('role', 'option');
      if (a === cur) o.setAttribute('aria-selected', 'true');
      o.textContent = a.textContent.trim();
      menu.appendChild(o);
    });
    function setOpen(open) {
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      wrap.classList.toggle('is-open', open);
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(menu.hidden); });
    D.addEventListener('click', function (e) { if (!wrap.contains(e.target)) setOpen(false); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    sw.insertAdjacentElement('afterend', wrap);
  })();

  /* ---------- menu (phones: panel; laptops: icons collapse) ---------- */
  var menuBtn = D.querySelector('[data-menu]');
  function setMenu(open) {
    D.body.classList.toggle('menu-open', open);
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function (e) { e.stopPropagation(); setMenu(!D.body.classList.contains('menu-open')); });
    D.addEventListener('click', function (e) { if (D.body.classList.contains('menu-open') && !e.target.closest('#nav')) setMenu(false); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- shortcuts ---------- */
  D.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    if ((e.ctrlKey || e.metaKey) && k === 'j') { e.preventDefault(); jD.hidden ? openJ() : closeJ(); }
    if (k === 'escape') { if (!pal.hidden) closePal(); if (!jD.hidden) closeJ(); }
  });
})();
