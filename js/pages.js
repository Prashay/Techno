/* Page logic for the redesigned Techno pages (home, topics, JD, resume, behavioural, AI, plans).
   Each block runs only when its elements exist on the current page. */
(function () {
  'use strict';
  var T = window.Techno, D = document, ROOT = T.root;
  var $ = function (id) { return D.getElementById(id); };
  var esc = T.esc;
  function ic(n, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '"><use href="#i-' + n + '"/></svg>'; }
  function tile(n, c, cls) { return '<span class="tile' + (cls ? ' ' + cls : '') + '" style="--c:var(--c' + c + ')">' + ic(n) + '</span>'; }
  var LV = { b: ['Beginner', 'j', 'var(--ok)'], i: ['Intermediate', 'm', 'var(--warn)'], a: ['Advanced', 's', 'var(--bad)'] };

  /* ---------- home: demo answer card ---------- */
  var demo = $('demoCard');
  if (demo) {
    var ans = {
      j: 'An array of buckets. The key\'s hashCode picks the bucket; entries in the same bucket form a linked list. get() finds the bucket, then compares keys with equals().',
      m: 'Table of Node&lt;K,V&gt; buckets, default capacity 16, load factor 0.75. The hash spreads high bits; index = hash &amp; (n-1). On resize the table doubles.',
      s: 'Since Java 8 a bucket with 8+ entries (table ≥ 64) becomes a red-black tree, so worst-case lookup is O(log n). Not thread-safe: concurrent resize can lose entries.'
    };
    var demoAns = $('demoAns'); demoAns.innerHTML = ans.m;
    demo.querySelectorAll('.levels button').forEach(function (b) {
      b.addEventListener('click', function () {
        demo.querySelectorAll('.levels button').forEach(function (x) { x.classList.toggle('on', x === b); });
        demoAns.innerHTML = ans[b.dataset.l];
      });
    });
  }

  /* ---------- home: tracks + top 20 from the bank ---------- */
  /* layout switch: "map" (default) or "explorer"; same content in both */
  var home = $('v-home'), cardsMode = 'map';
  try { if (localStorage.getItem('techno-homecards') === 'explorer') cardsMode = 'explorer'; } catch (e) {}
  var drawTracks = null;
  function setCards(m, animate) {
    cardsMode = m;
    if (home) home.setAttribute('data-cards', m);
    D.querySelectorAll('.hc-switch [data-cards]').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.cards === m)); });
    try { localStorage.setItem('techno-homecards', m); } catch (e) {}
    if (drawTracks) drawTracks(animate);
  }
  if (home && $('trackGrid')) {
    setCards(cardsMode, false);
    D.querySelectorAll('.hc-switch [data-cards]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.cards !== cardsMode) setCards(b.dataset.cards, true); }); });
  }

  /* Top 20 level tabs (shown in Explorer) */
  var top20 = $('top20');
  if (top20 && home) {
    var rows = top20.querySelectorAll('a.trow'), cnt = { all: rows.length, j: 0, m: 0, s: 0 };
    rows.forEach(function (a) { var l = a.querySelector('.lv'); var k = l ? ['j', 'm', 's'].filter(function (c) { return l.classList.contains(c); })[0] : ''; a.dataset.lv = k || ''; if (k) cnt[k]++; });
    var tabs = D.createElement('div');
    tabs.className = 'hc-tabs'; tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = [['all', 'All'], ['j', LV.b[0]], ['m', LV.i[0]], ['s', LV.a[0]]].map(function (x, i) { return '<button type="button" role="tab" data-f="' + x[0] + '" aria-selected="' + (i === 0) + '">' + x[1] + '<i>' + cnt[x[0]] + '</i></button>'; }).join('');
    top20.parentNode.insertBefore(tabs, top20);
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      tabs.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      rows.forEach(function (a) { a.hidden = b.dataset.f !== 'all' && a.dataset.lv !== b.dataset.f; });
    });
    /* show the first 5 questions; the rest scroll inside the card */
    var capTop20 = function () {
      top20.scrollTo({ top: 0, behavior: 'instant' });
      top20.style.maxHeight = '';
      top20.classList.remove('hc-cap', 'hc-end');
      var vis = [].filter.call(rows, function (a) { return !a.hidden; });
      if (vis.length <= 5) return;
      var fifth = vis[4], box = top20.getBoundingClientRect(), r = fifth.getBoundingClientRect();
      var h = Math.ceil(r.bottom - box.top + parseFloat(getComputedStyle(top20).paddingBottom || 0));
      if (h >= top20.scrollHeight) return;
      top20.style.maxHeight = h + 'px';
      top20.scrollTo({ top: 0, behavior: 'instant' });
      top20.classList.add('hc-cap');
    };
    top20.addEventListener('scroll', function () { top20.classList.toggle('hc-end', top20.scrollTop + top20.clientHeight >= top20.scrollHeight - 4); }, { passive: true });
    tabs.addEventListener('click', function () { requestAnimationFrame(capTop20); });
    var capT; window.addEventListener('resize', function () { clearTimeout(capT); capT = setTimeout(capTop20, 120); });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(capTop20);
    D.addEventListener('techno:skin', function () { setTimeout(capTop20, 60); });
    capTop20();
    new MutationObserver(function () { if (cardsMode === 'map') rows.forEach(function (a) { a.hidden = false; }); requestAnimationFrame(capTop20); }).observe(home, { attributes: true, attributeFilter: ['data-cards'] });
  }

  if ($('trackGrid') || $('top20')) {
    T.bank().then(function (d) {
      if ($('trackGrid')) {
        var tc = d.tracks.map(function () { return 0; }), cc = d.tracks.map(function () { return {}; }), lv = d.tracks.map(function () { return { b: 0, i: 0, a: 0 }; }), done = d.tracks.map(function () { return 0; });
        d.q.forEach(function (q) { var t = d.clusters[q[1]][1]; tc[t]++; cc[t][q[1]] = 1; lv[t][q[2]]++; if (T.progress[q[3]] === 'done') done[t]++; });
        var grid = $('trackGrid'), sel = 0;
        var ncl = function (i) { var n = Object.keys(cc[i]).length; return n + ' topic cluster' + (n === 1 ? '' : 's') + ' · ' + done[i] + ' done'; };
        var mini = function (i) { return '<div class="lvbar" title="Beginner ' + lv[i].b + ' · Intermediate ' + lv[i].i + ' · Advanced ' + lv[i].a + '">' + ['b', 'i', 'a'].map(function (x) { return '<i style="width:' + (lv[i][x] / tc[i] * 100) + '%;background:' + LV[x][2] + '"></i>'; }).join('') + '</div>'; };
        var lvl = function (i) { return '<span class="lvl"><b class="j">' + lv[i].b + '</b><b class="m">' + lv[i].i + '</b><b class="s">' + lv[i].a + '</b></span>'; };
        /* map: tile size follows question count; top up small tiles so the grid has no holes */
        var size = tc.map(function (n) { return n >= 550 ? 'xl' : n >= 250 ? 'l' : 'm'; });
        var cells = function () { return size.reduce(function (s, z) { return s + (z === 'xl' ? 4 : z === 'l' ? 2 : 1); }, 0); };
        var small = tc.map(function (n, i) { return i; }).filter(function (i) { return size[i] === 'm'; }).sort(function (a, b) { return tc[b] - tc[a]; });
        while (cells() % 12 && small.length) size[small.shift()] = 'l';
        var detail = function (i) {
          var t = d.tracks[i], s = tc[i];
          return '<a class="hc-dt track hc-in" href="topics.html#' + t[0] + '" style="--c:var(--c' + t[3] + ')"><div class="th">' + tile(t[2], t[3], 't3d') + '<div><h4>' + esc(t[1]) + '</h4><p class="subs">' + ncl(i) + '</p></div></div>' +
            '<div class="hc-nums"><div><b>' + s + '</b><span>questions</span></div><div><b>' + Object.keys(cc[i]).length + '</b><span>topic clusters</span></div><div><b>' + done[i] + '</b><span>done</span></div></div>' +
            '<div class="hc-lv">' + ['b', 'i', 'a'].map(function (x) { return '<div class="row" style="--lc:' + LV[x][2] + '"><span>' + LV[x][0] + '</span><div class="tr"><i data-w="' + (lv[i][x] / s * 100) + '"></i></div><b>' + lv[i][x] + '</b></div>'; }).join('') + '</div></a>';
        };
        var showDetail = function (i) {
          sel = i;
          grid.querySelectorAll('.hc-it').forEach(function (a) { a.classList.toggle('on', +a.dataset.k === i); });
          var box = grid.querySelector('.hc-dbox'); box.innerHTML = detail(i);
          requestAnimationFrame(function () { requestAnimationFrame(function () { box.querySelectorAll('[data-w]').forEach(function (b) { b.style.width = b.dataset.w + '%'; }); }); });
        };
        drawTracks = function (animate) {
          var a = animate === false ? '' : ' hc-in';
          grid.className = 'hc-tracks';
          if (cardsMode === 'explorer') {
            grid.innerHTML = '<div class="panel hc-ex' + a + '"><div class="hc-ls">' + d.tracks.map(function (t, i) {
              return '<a class="hc-it" href="topics.html#' + t[0] + '" data-k="' + i + '" style="--c:var(--c' + t[3] + ')">' + tile(t[2], t[3]) + '<span>' + esc(t[1]) + '</span><em>' + tc[i] + '</em></a>';
            }).join('') + '</div><div class="hc-dbox"></div></div>';
            var ls = grid.querySelector('.hc-ls');
            ls.addEventListener('pointerover', function (e) { var it = e.target.closest('.hc-it'); if (it && e.pointerType === 'mouse' && +it.dataset.k !== sel) showDetail(+it.dataset.k); });
            ls.addEventListener('focusin', function (e) { var it = e.target.closest('.hc-it'); if (it && +it.dataset.k !== sel) showDetail(+it.dataset.k); });
            ls.addEventListener('click', function (e) { var it = e.target.closest('.hc-it'); if (it && +it.dataset.k !== sel) { e.preventDefault(); showDetail(+it.dataset.k); } });
            showDetail(sel);
          } else {
            grid.innerHTML = '<div class="hc-map">' + d.tracks.map(function (t, i) {
              return '<a class="panel hc-t ' + size[i] + a + '" href="topics.html#' + t[0] + '" style="--c:var(--c' + t[3] + ');--k:' + i + '"><div class="th">' + tile(t[2], t[3]) + '<h4>' + esc(t[1]) + '</h4></div><div class="hn">' + tc[i] + '<small>q</small></div><p class="subs">' + ncl(i) + '</p>' + mini(i) + lvl(i) + '</a>';
            }).join('') + '</div>';
          }
        };
        drawTracks(false);
      }
      if ($('top20')) {
        $('top20').querySelectorAll('a.trow[data-find]').forEach(function (a) {
          var r = T.search(d, a.dataset.find, 1);
          if (r.length) a.href = 'q/' + d.q[r[0]][3] + '.html';
        });
      }
    });
  }

  /* ---------- topics: explorer ---------- */
  if ($('clusterList')) {
    var DB = null, GV = {}, st = { track: 0, level: 'all', src: 'all', ver: 'all', q: '' }, PAGE = 40;
    /* four layouts of the same list: keynote (numbered rows), library (cards), wall (tiles + drawer), index (one ruled table) */
    var TLS = ['keynote', 'library', 'wall', 'index'], tl = 'keynote', lastTitle = '';
    try { var tls = localStorage.getItem('techno-topicslayout'); if (TLS.indexOf(tls) >= 0) tl = tls; } catch (e) {}
    var view = $('v-topics');
    var setTl = function (m) {
      tl = m; view.setAttribute('data-tl', m);
      $('fLayout').querySelectorAll('button').forEach(function (b) { var on = b.dataset.tl === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      try { localStorage.setItem('techno-topicslayout', m); } catch (e) {}
    };
    setTl(tl);
    $('fLayout').querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (b.dataset.tl === tl) return; closeDr(); setTl(b.dataset.tl); if (DB) render(); }; });
    var dr = D.createElement('aside'), scrim = D.createElement('div');
    dr.className = 'tl-drawer'; dr.setAttribute('aria-label', 'Topic cluster'); dr.setAttribute('aria-hidden', 'true'); scrim.className = 'tl-scrim';
    D.body.appendChild(scrim); D.body.appendChild(dr);
    var closeDr = function () { D.body.classList.remove('tl-open'); dr.setAttribute('aria-hidden', 'true'); D.querySelectorAll('#clusterList .ccard.on').forEach(function (x) { x.classList.remove('on'); }); };
    scrim.onclick = closeDr;
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D.body.classList.contains('tl-open')) closeDr(); });
    var inc = function (q) {
      var c = DB.clusters[q[1]];
      if (st.level !== 'all' && q[2] !== st.level) return false;
      if (st.q) { if (q[0].toLowerCase().indexOf(st.q) < 0 && c[0].toLowerCase().indexOf(st.q) < 0) return false; }
      else if (c[1] !== st.track) return false;
      return true;
    };
    var seg = function (id, items, cur, key) {
      var el = $(id);
      el.innerHTML = items.map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + (x[0] === cur ? 'on' : '') + '">' + (x[2] ? '<span class="d" style="background:' + x[2] + '"></span>' : '') + x[1] + ' <span class="n">' + x[3] + '</span></button>'; }).join('');
      el.querySelectorAll('button').forEach(function (b) { b.onclick = function () { st[key] = b.dataset.v; render(); }; });
    };
    var stIcon = function (slug) {
      var s = T.progress[slug];
      return s === 'done' ? '<span class="st done">' + ic('check') + '</span>' : s === 'review' ? '<span class="st rev">' + ic('bookmark') + '</span>' : '<span class="st"></span>';
    };
    var render = function () {
      var Tr = DB.tracks, C = DB.clusters, Q = DB.q;
      var tc = Tr.map(function () { return 0; });
      Q.forEach(function (q) { tc[C[q[1]][1]]++; });
      $('sideNav').innerHTML = '<div class="grp"><span class="eyebrow">' + ic('layers', 'sm') + '16 tracks · ' + Q.length.toLocaleString() + ' questions</span><div class="tl-tracks">' + Tr.map(function (t, i) { return '<a href="#' + t[0] + '" data-t="' + i + '" class="' + (i === st.track && !st.q ? 'on' : '') + '"><span class="nm">' + tile(t[2], t[3]) + esc(t[1]) + '</span><span>' + tc[i] + '</span></a>'; }).join('') + '</div></div>';
      var onT = $('sideNav').querySelector('.tl-tracks a.on'), trk = onT && onT.parentElement;
      if (onT && trk.scrollWidth > trk.clientWidth) trk.scrollLeft = onT.offsetLeft - trk.offsetLeft - 16;
      var count = function (over) {
        var o = Object.assign({}, st, over), n = 0;
        Q.forEach(function (q) { var c = C[q[1]]; if (o.level !== 'all' && q[2] !== o.level) return; if (o.q) { if (q[0].toLowerCase().indexOf(o.q) < 0 && c[0].toLowerCase().indexOf(o.q) < 0) return; } else if (c[1] !== o.track) return; n++; });
        return n;
      };
      seg('fLevel', [['all', 'All levels', '', count({ level: 'all' })], ['b', 'Beginner', LV.b[2], count({ level: 'b' })], ['i', 'Intermediate', LV.i[2], count({ level: 'i' })], ['a', 'Advanced', LV.a[2], count({ level: 'a' })]], st.level, 'level');
      var groups = {}, order = [], lvc = { b: 0, i: 0, a: 0 }, seenG = {}, nver = 0;
      Q.forEach(function (q, qi) {
        if (!inc(q)) return;
        if (st.ver === 'multi' && GV[q[4]].length < 2) return;
        var key = q[1] + ':' + q[4]; if (seenG[key]) return; seenG[key] = 1;
        lvc[q[2]]++; if (GV[q[4]].length > 1) nver++;
        if (!groups[q[1]]) { groups[q[1]] = []; order.push(q[1]); } groups[q[1]].push(qi);
      });
      seg('fVer', [['all', 'All questions', '', ''], ['multi', 'Only questions with versions', 'var(--accent)', '']], st.ver, 'ver');
      var total = lvc.b + lvc.i + lvc.a, t = Tr[st.track];
      $('tEyebrow').innerHTML = st.q ? ic('search', 'sm') + 'Search · all tracks' : ic(t[2], 'sm') + 'Track';
      var ttl = st.q ? ('Results for "' + st.q + '"') : t[1];
      $('tTitle').textContent = ttl;
      if (ttl !== lastTitle) { lastTitle = ttl; $('tTitle').classList.remove('tl-t'); void $('tTitle').offsetWidth; $('tTitle').classList.add('tl-t'); }
      $('tMeta').innerHTML = '<span style="display:inline-flex;gap:5px;align-items:center">' + ic('msg-q', 'sm') + '<b>' + total + '</b> questions</span><span style="display:inline-flex;gap:5px;align-items:center;color:var(--accent-hi)">' + ic('git', 'sm') + '<b>' + nver + '</b> with versions</span><span style="display:inline-flex;gap:5px;align-items:center">' + ic('layers', 'sm') + '<b>' + order.length + '</b> topic clusters</span><span style="display:inline-flex;gap:5px;align-items:center">' + ic('clock', 'sm') + 'about <b>' + Math.max(1, Math.round(total * 4 / 60)) + ' h</b></span>';
      var RC = 2 * Math.PI * 58, off = 0;
      $('tRing').innerHTML = total ? '<svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="58" class="bg"/>' + ['b', 'i', 'a'].map(function (k) { var len = lvc[k] / total * RC, o = off; off += len; return lvc[k] ? '<circle cx="66" cy="66" r="58" class="sg" style="stroke:' + LV[k][2] + ';--len:' + Math.max(len - 4, 1).toFixed(1) + '" stroke-dashoffset="' + (-o).toFixed(1) + '"/>' : ''; }).join('') + '</svg><b>' + total + '</b>' : '';
      $('tLvBar').innerHTML = total ? ['b', 'i', 'a'].map(function (k) { return '<i title="' + LV[k][0] + ' ' + lvc[k] + '" style="width:' + (lvc[k] / total * 100) + '%;background:' + LV[k][2] + '"></i>'; }).join('') : '';
      var list = $('clusterList');
      if (!order.length) {
        list.innerHTML = '<div class="empty"><svg class="art" viewBox="0 0 120 80" aria-hidden="true"><rect class="il-s2 il-ln" x="14" y="12" width="70" height="52" rx="8"/><rect class="il-s3" x="24" y="24" width="40" height="6" rx="3"/><rect class="il-s3" x="24" y="36" width="30" height="5" rx="2.5"/><circle class="il-s il-ln" cx="84" cy="54" r="16"/><path class="il-ln nofill" d="m95 65 12 12" stroke-width="3"/></svg><b>No questions match these filters.</b><span>Try another level or source, or clear the search.</span></div>';
        return;
      }
      order.sort(function (a, b) { return groups[b].length - groups[a].length; });
      list.innerHTML = order.map(function (ci, k) {
        var c = C[ci], qs = groups[ci], l = { b: 0, i: 0, a: 0 }; qs.forEach(function (qi) { l[Q[qi][2]]++; });
        var mini = ['b', 'i', 'a'].map(function (x) { return '<i style="width:' + (l[x] / qs.length * 100) + '%;background:' + LV[x][2] + '"></i>'; }).join('');
        var open = tl === 'wall' ? false : (tl === 'library' || tl === 'index') ? true : (k < 2 || st.q);
        var box = '<div class="cbox"><div class="cbig">' + qs.length + '<small>questions</small></div>' + ['b', 'i', 'a'].map(function (x) { return '<div class="crow"><span>' + LV[x][0] + '</span><span class="tr"><i style="width:' + (l[x] / qs.length * 100) + '%;background:' + LV[x][2] + '"></i></span><b>' + l[x] + '</b></div>'; }).join('') + '</div>';
        return '<details class="ccard" data-c="' + ci + '" style="--k:' + Math.min(k, 12) + '"' + (open ? ' open' : '') + '><summary>' + tile(Tr[c[1]][2], Tr[c[1]][3]) + '<div><h4>' + esc(c[0]) + '</h4><div class="cm">' + (st.q ? '<span>' + esc(Tr[c[1]][1]) + '</span>' : '') + '<span class="mini">' + mini + '</span></div></div><span class="cnt">' + qs.length + '</span><svg class="i chev"><use href="#i-chev"/></svg></summary><div class="cbody"><div class="qs" data-shown="0"></div>' + box + '</div></details>';
      }).join('');
      list.querySelectorAll('details').forEach(function (d) {
        var fill = function () { var box = d.querySelector('.qs'); if (box.dataset.shown !== '0') return; more(d, groups[+d.dataset.c], tl === 'library' ? 4 : 0); };
        if (d.open) fill();
        d.addEventListener('toggle', function () { if (d.open) fill(); });
        d.querySelector('summary').addEventListener('click', function (e) {
          if (tl === 'index') { e.preventDefault(); return; }
          if (tl !== 'wall') return;
          e.preventDefault();
          var ci = +d.dataset.c, c = C[ci], qs = groups[ci];
          list.querySelectorAll('.ccard.on').forEach(function (x) { x.classList.remove('on'); }); d.classList.add('on');
          dr.innerHTML = '<button type="button" class="tl-x" aria-label="Close">' + ic('x') + '</button><div class="eyebrow" style="display:flex;gap:6px;align-items:center">' + ic(Tr[c[1]][2], 'sm') + esc(Tr[c[1]][1]) + '</div><h2>' + esc(c[0]) + '</h2>' + d.querySelector('.cm').outerHTML + '<div class="qs" data-shown="0"></div>';
          dr.querySelector('.tl-x').onclick = closeDr;
          more(dr, qs);
          dr.scrollTop = 0; dr.setAttribute('aria-hidden', 'false'); D.body.classList.add('tl-open');
          dr.querySelector('.tl-x').focus({ preventScroll: true });
        });
      });
    };
    var more = function (d, qs, first) {
      var box = d.querySelector('.qs'), n = +box.dataset.shown, end = Math.min(qs.length, n + (first || PAGE));
      var old = box.querySelector('.more'); if (old) old.remove();
      var h = '';
      for (var k = n; k < end; k++) {
        var q = DB.q[qs[k]], lv = LV[q[2]], vs = GV[q[4]], vi = vs.indexOf(qs[k]);
        var link = '<a class="qt" href="q/' + q[3] + '.html">' + esc(q[0]) + '</a>';
        var vb = vs.length > 1 ? '<button type="button" class="vbadge" aria-expanded="false">' + ic('git', 'sm') + 'V' + (vi + 1) + ' of ' + vs.length + '</button>' : '';
        h += '<div class="qrow"><span class="id">#' + (qs[k] + 1) + '</span>' + link + '<span class="r">' + vb + '<span class="lv ' + lv[1] + '">' + lv[0].slice(0, 3).toUpperCase() + '</span>' + stIcon(q[3]) + '</span></div>';
        if (vs.length > 1) h += '<div class="vpanel" hidden>' + vs.map(function (x, i) { var v = DB.q[x], c = DB.clusters[v[1]], l = LV[v[2]]; return '<a class="vrow' + (x === qs[k] ? ' cur' : '') + '" href="q/' + v[3] + '.html"><b>Version ' + (i + 1) + '</b><span class="vt">' + esc(v[0]) + '<small>' + esc(DB.tracks[c[1]][1]) + ' · ' + esc(c[0]) + (v[5] === 1 ? ' · full answer' : ' · question only') + '</small></span><span class="lv ' + l[1] + '">' + l[0].slice(0, 3).toUpperCase() + '</span></a>'; }).join('') + '</div>';
      }
      box.insertAdjacentHTML('beforeend', h); box.dataset.shown = end;
      box.querySelectorAll('.vbadge:not([data-b])').forEach(function (b) { b.dataset.b = 1; b.onclick = function () { var p = b.closest('.qrow').nextElementSibling; p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }; });
      if (end < qs.length) { var b = D.createElement('button'); b.type = 'button'; b.className = 'more'; b.textContent = 'Show ' + Math.min(PAGE, qs.length - end) + ' more of ' + (qs.length - end); b.onclick = function () { more(d, qs); }; box.appendChild(b); }
    };
    var fromHash = function () {
      var h = location.hash.slice(1);
      DB.tracks.forEach(function (t, i) { if (t[0] === h) { st.track = i; st.q = ''; $('qSearch').value = ''; } });
    };
    T.bank().then(function (d) {
      DB = d; d.q.forEach(function (q, qi) { (GV[q[4]] = GV[q[4]] || []).push(qi); });
      fromHash(); render();
      addEventListener('hashchange', function () { closeDr(); fromHash(); render(); scrollTo(0, 0); });
    }).catch(function () {
      $('tTitle').textContent = 'Could not load the question bank';
      $('clusterList').innerHTML = '<div class="empty"><b>The question bank did not load.</b><span>Reload the page to try again.</span></div>';
    });
    var sT;
    $('qSearch').addEventListener('input', function (e) { clearTimeout(sT); var v = e.target.value.trim().toLowerCase(); sT = setTimeout(function () { st.q = v; if (DB) render(); }, 150); });
    D.addEventListener('keydown', function (e) { if (e.key === '/' && D.activeElement.tagName !== 'INPUT' && D.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); $('qSearch').focus(); } });
  }

  /* ---------- skill dictionary shared by JD and resume prep ---------- */
  var SKILLS = [
    ['Core Java', /core java|java ?(8|11|17|21|25)|\bjava\b/i, 'cup', 3, 'java'],
    ['Collections', /collection|hashmap|data structure/i, 'layers', 1, 'hashmap'],
    ['Multithreading', /multithread|concurren|thread|parallel/i, 'git', 6, 'thread'],
    ['JVM & GC', /jvm|garbage|\bgc\b|memory tuning|heap/i, 'cpu', 4, 'garbage'],
    ['Spring Boot', /spring ?boot|spring\b/i, 'leaf', 2, 'spring boot'],
    ['JPA / Hibernate', /hibernate|jpa|orm/i, 'db', 5, 'hibernate'],
    ['REST design', /rest|api design|http/i, 'plug', 1, 'rest'],
    ['Microservices', /microservice|distributed system/i, 'boxes', 2, 'microservice'],
    ['Kafka', /kafka|event stream|event-driven/i, 'boxes', 2, 'kafka'],
    ['RabbitMQ', /rabbit|message queue|\bmq\b/i, 'boxes', 2, 'queue'],
    ['SQL / PostgreSQL', /sql|postgres|mysql|oracle|query optimi/i, 'db', 5, 'sql'],
    ['MongoDB', /mongo|nosql/i, 'db', 5, 'mongodb'],
    ['Redis caching', /redis|cach/i, 'zap', 4, 'cache'],
    ['Transactions', /transaction|acid|isolation/i, 'db', 5, 'transaction'],
    ['Docker', /docker|container/i, 'cloud', 5, 'docker'],
    ['Kubernetes', /kubernetes|\bk8s\b|helm/i, 'cloud', 5, 'kubernetes'],
    ['CI/CD', /ci\/cd|jenkins|pipeline|github actions/i, 'cloud', 5, 'ci/cd'],
    ['AWS / Cloud', /aws|azure|gcp|cloud/i, 'cloud', 5, 'aws'],
    ['System design', /system design|scalab|high[- ]throughput|low latency|architecture/i, 'network', 5, 'design'],
    ['Payments', /payment|fintech|ledger|upi/i, 'network', 5, 'payment'],
    ['Design patterns', /design pattern|solid|clean code|lld|low[- ]level/i, 'shapes', 3, 'pattern'],
    ['Security / OAuth', /security|oauth|jwt|sso|auth/i, 'shield', 4, 'oauth'],
    ['Testing', /junit|mockito|testing|tdd|unit test/i, 'check', 2, 'test'],
    ['React / Frontend', /react|angular|javascript|typescript|frontend|next\.?js/i, 'layout', 6, 'react'],
    ['LLM / RAG', /llm|rag|genai|gen ai|generative|openai|prompt|vector/i, 'spark', 6, 'rag'],
    ['Mentoring & leadership', /mentor|lead|stakeholder|communicat|ownership/i, 'users', 4, 'tell me about a time']
  ];
  function coverage(d, query) {
    var r = T.search(d, query, 25), done = 0;
    r.forEach(function (i) { if (T.progress[d.q[i][3]] === 'done') done++; });
    return { total: r.length, done: done, ids: r };
  }

  /* ---------- JD prep ---------- */
  if ($('jdText')) {
    var runJD = function () {
      T.bank().then(function (d) {
        var text = $('jdText').value, days = parseInt($('days').value, 10) || 7;
        var found = SKILLS.filter(function (s) { return s[1].test(text); });
        var rows = found.map(function (s) { var c = coverage(d, s[4]); var pct = c.total ? c.done / c.total : 0; return { s: s, c: c, pct: pct, state: pct >= 0.6 ? 'have' : pct > 0 ? 'part' : 'gap' }; });
        var counts = { have: 0, part: 0, gap: 0 }; rows.forEach(function (r) { counts[r.state]++; });
        var ready = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.pct; }, 0) / rows.length * 100) : 0;
        var circ = 213.6;
        $('jdRing').innerHTML = '<circle class="bg" cx="42" cy="42" r="34"/><circle class="fg" cx="42" cy="42" r="34" stroke-dasharray="' + circ + '" stroke-dashoffset="' + (circ * (1 - ready / 100)).toFixed(1) + '"/><text x="42" y="49" text-anchor="middle">' + ready + '%</text>';
        $('jdLegend').innerHTML = '<span style="color:var(--ok)">' + ic('check', 'sm') + counts.have + ' ready</span><span style="color:var(--warn)">' + ic('half', 'sm') + counts.part + ' partial</span><span style="color:var(--bad)">' + ic('x', 'sm') + counts.gap + ' gaps</span>';
        $('jdFound').textContent = found.length + ' found';
        $('jdGaps').textContent = counts.gap + ' gaps';
        var sIc = { have: 'check', part: 'half', gap: 'x' };
        $('skills').innerHTML = rows.length ? rows.map(function (r) { return '<span class="skill ' + r.state + '">' + ic(sIc[r.state]) + esc(r.s[0]) + '</span>'; }).join('') : '<span class="muted">No known skills found. Paste the full job description.</span>';
        var order = { gap: 0, part: 1, have: 2 };
        rows.sort(function (a, b) { return order[a.state] - order[b.state]; });
        var hours = 0;
        $('planRows').innerHTML = rows.filter(function (r) { return r.state !== 'have'; }).slice(0, Math.max(3, days)).map(function (r, k) {
          var left = r.c.total - r.c.done, h = Math.max(1, Math.round(left * 6 / 60)); hours += h;
          var first = r.c.ids[0] !== undefined ? 'q/' + d.q[r.c.ids[0]][3] + '.html' : 'topics.html';
          return '<div class="plan-row">' + tile(r.s[2], r.s[3]) + '<span><span class="pri">' + (r.state === 'gap' ? 'P1' : 'P2') + ' · day ' + Math.min(days, k + 1) + '</span><a href="' + first + '">' + esc(r.s[0]) + ': ' + left + ' questions to practise</a></span><div class="bar"><i style="width:' + Math.round(r.pct * 100) + '%"></i></div><span class="mono muted">' + h + ' h</span></div>';
        }).join('') || '<p class="muted" style="padding-top:10px">Nothing left to plan. You have practised every skill in this JD.</p>';
        $('jdPlanTitle').textContent = days + '-day plan, gaps first';
        $('jdHours').textContent = hours + ' h total';
      });
    };
    $('jdRun').addEventListener('click', runJD);
    runJD();
  }

  /* ---------- resume prep ---------- */
  if ($('cvText')) {
    var file = $('cvFile');
    if (file) file.addEventListener('change', function () {
      var f = file.files[0]; if (!f) return;
      if (/\.txt$|\.md$/i.test(f.name)) { var r = new FileReader(); r.onload = function () { $('cvText').value = r.result; runCV(); }; r.readAsText(f); }
      else { $('cvOut').innerHTML = '<div class="claim"><b>PDF text can\'t be read in the browser yet.</b><span class="muted">Copy the text from your PDF and paste it into the box.</span></div>'; }
    });
    var runCV = function () {
      T.bank().then(function (d) {
        var lines = $('cvText').value.split(/\n/).map(function (l) { return l.replace(/^[\s•*\-–]+/, '').trim(); }).filter(function (l) { return l.length > 20 && /[a-z]/i.test(l) && !/·\s*\d{4}/.test(l); });
        var claims = lines.map(function (l) {
          var probes = [], hi = false;
          if (/\d+\s*%|\d+x|\d+k|\d+\s*(ms|req|rps|users)/i.test(l)) { probes.push('How did you measure that number, before and after? Which tool?'); hi = true; }
          if (/reduc|improv|optimi|faster|latency/i.test(l)) probes.push('What was the bottleneck, and what else did you try first?');
          if (/led|lead|migrat|own|architect/i.test(l)) { probes.push('What went wrong, and what would you change now?'); hi = true; }
          if (/built|design|develop|wrote|creat/i.test(l)) probes.push('Walk me through the design. Where would it break at 10x load?');
          if (/test|coverage/i.test(l)) probes.push('Which tests caught real bugs? What did you not test?');
          if (!probes.length) probes.push('What exactly was your part, and what did the team do?');
          var skills = SKILLS.filter(function (s) { return s[1].test(l); }).slice(0, 3);
          var rel = []; skills.forEach(function (s) { T.search(d, s[4], 2).forEach(function (i) { if (rel.indexOf(i) < 0) rel.push(i); }); });
          return { l: l, probes: probes.slice(0, 3), hi: hi, skills: skills, rel: rel.slice(0, 4) };
        }).sort(function (a, b) { return (b.hi ? 1 : 0) - (a.hi ? 1 : 0); });
        var n = claims.reduce(function (a, c) { return a + c.probes.length + c.rel.length; }, 0);
        $('cvSummary').textContent = n + ' likely questions from ' + claims.length + ' claims';
        $('cvOut').innerHTML = claims.map(function (c) {
          var s = c.skills[0] || ['', '', 'msg-q', 3];
          return '<div class="claim"><div class="ch">' + tile(s[2], s[3]) + '<q>' + esc(c.l) + '</q><span class="risk lv ' + (c.hi ? 's">HIGH PROBE' : 'm">MEDIUM') + '</span></div><ul>' + c.probes.map(function (p) { return '<li>' + ic('chev', 'sm') + esc(p) + '</li>'; }).join('') + c.rel.map(function (i) { return '<li>' + ic('chev', 'sm') + '<a href="q/' + d.q[i][3] + '.html">' + esc(d.q[i][0]) + '</a></li>'; }).join('') + '</ul>' + (c.skills.length ? '<div class="asked">' + c.skills.map(function (k) { return '<span class="tag">' + esc(k[0]) + '</span>'; }).join('') + '</div>' : '') + '</div>';
        }).join('') || '<div class="claim"><span class="muted">Paste your resume bullet points to see the questions they lead to.</span></div>';
      });
    };
    $('cvRun').addEventListener('click', runCV);
    runCV();
  }

  /* ---------- experiences (format examples until real reports arrive) ---------- */
  if ($('expList')) {
    var rIcon = { OA: ['terminal', 5], LLD: ['shapes', 3], HLD: ['network', 5], 'Bar raiser': ['trophy', 6], 'Tech 1': ['code', 1], 'Tech 2': ['boxes', 2], Manager: ['users', 4], HR: ['user', 4], Tech: ['code', 1], Coding: ['terminal', 5], Managerial: ['users', 4] };
    var exps = [
      ['Product company', 'SDE II · Backend', '4.5 yrs', 'Bengaluru', 'Example', 'ok', 'Selected', 'trophy', 1, [['OA', '2 DSA, 90 min'], ['LLD', 'Parking lot, extensible pricing'], ['HLD', 'Design order notifications'], ['Bar raiser', 'Leadership principles, 2 STAR stories']], ['Design a parking lot', 'Notification service', 'Tell me about a time you failed']],
      ['Fintech', 'Senior Java Developer', '6 yrs', 'Noida', 'Example', 'wait', 'Awaiting result', 'clock', 2, [['Tech 1', 'HashMap, CompletableFuture, Streams'], ['Tech 2', 'Kafka exactly-once, idempotent payments'], ['Manager', 'Incident handling, team conflict'], ['HR', 'Notice period, expectations']], ['How HashMap works internally', 'Avoid double payment', 'Kafka delivery guarantees']],
      ['IT services', 'Java Full Stack', '2 yrs', 'Pune', 'Example', 'bad', 'Not selected', 'x', 3, [['Tech', 'OOP, SQL joins, Boot annotations'], ['Coding', 'Reverse words, find duplicates'], ['Managerial', 'Why switch, relocation'], ['HR', 'Offer discussion']], ['@SpringBootApplication', 'SQL joins', 'String immutable']]
    ];
    $('expList').innerHTML = exps.map(function (e) {
      return '<article class="panel exp"><div class="exp-h"><div class="who">' + tile('building', e[8], 'lg') + '<div><b>' + e[0] + ' · ' + e[1] + '</b><small><span>' + ic('briefcase', 'sm') + e[2] + '</span><span>' + ic('pin', 'sm') + e[3] + '</span><span class="tag">FORMAT EXAMPLE</span></small></div></div><span class="outcome ' + e[5] + '">' + ic(e[7], 'sm') + e[6] + '</span></div><div class="rounds">' + e[9].map(function (r, i) { var x = rIcon[r[0]] || ['chat', 1]; return '<div class="round"><div class="rh">' + tile(x[0], x[1]) + '<b>' + (i + 1) + '. ' + r[0] + '</b></div><span class="muted">' + r[1] + '</span></div>'; }).join('') + '</div><div class="asked"><span class="eyebrow" style="margin-right:4px">Asked</span>' + e[10].map(function (a) { return '<a class="chip" href="topics.html" data-find="' + esc(a) + '">' + ic('msg-q') + esc(a) + '</a>'; }).join('') + '</div></article>';
    }).join('');
    T.bank().then(function (d) {
      $('expList').querySelectorAll('[data-find]').forEach(function (a) { var r = T.search(d, a.dataset.find, 1); if (r.length) a.href = 'q/' + d.q[r[0]][3] + '.html'; });
    });
  }

  /* ---------- behavioural ---------- */
  if ($('comps')) {
    var comps = [['Ownership & failure', 'alert', 4, ['Tell me about a time you failed.', 'A decision you regret.', 'When you missed a deadline.']], ['Conflict & influence', 'users', 1, ['How do you handle conflict in the team?', 'You disagreed with your manager.', 'Convincing without authority.']], ['Motivation', 'heart', 3, ['Tell me about yourself.', 'Why this company?', 'How to talk about a layoff.']], ['Leadership & mentoring', 'compass', 2, ['You helped a junior grow.', 'Leading without a title.', 'Raising the quality bar.']], ['Ambiguity & pressure', 'zap', 6, ['A production incident you handled.', 'Requirements that kept changing.', 'Trade-off under a deadline.']], ['Questions to ask them', 'msg-q', 5, ['What is your team\'s biggest challenge right now?', 'How long does an engineer usually stay?', 'What did the last incident teach you?']]];
    $('comps').innerHTML = comps.map(function (c) { return '<div class="panel comp"><div class="chd">' + tile(c[1], c[2]) + '<h4>' + c[0] + '</h4></div><ul>' + c[3].map(function (q) { return '<li>' + q + '</li>'; }).join('') + '</ul><a class="cf" href="topics.html#behavioural">' + ic('arrow', 'sm') + 'Practise in the Behavioural track</a></div>'; }).join('');
  }

  /* ---------- AI page ---------- */
  if ($('aiTracks')) {
    var ai = [['How an LLM works', 'cpu', 1, 'Tokens, transformers, context window, temperature, training', 'llm'], ['RAG & vector search', 'db', 5, 'Chunking, embeddings, pgvector, re-ranking, evaluation', 'rag'], ['AI agents & tool use', 'spark', 6, 'What an agent is, tool calling, MCP, guardrails', 'agent'], ['AI coding assistants & production', 'leaf', 2, 'Coding with AI, inference, cost and latency, AI projects', 'inference']];
    T.bank().then(function (d) {
      $('aiTracks').innerHTML = ai.map(function (t) { var n = T.search(d, t[4], 200).length; return '<a class="panel track" href="topics.html#ai"><div class="th">' + tile(t[1], t[2]) + '<h4>' + t[0] + '</h4><span class="count">' + n + ' q</span></div><p class="subs">' + t[3] + '</p></a>'; }).join('');
    });
  }

  /* ---------- plans ---------- */
  if ($('weeks')) {
    var wks = [['System design basics', 'network', 5, 'system-design'], ['Microservices, Kafka, DBs', 'boxes', 2, 'microservices'], ['Case studies I', 'building', 3, 'system-design'], ['Case studies II', 'building', 3, 'system-design'], ['Core Java deep dive', 'cup', 3, 'core-java'], ['Spring + LLD', 'leaf', 2, 'spring'], ['Full stack + cloud', 'cloud', 5, 'devops'], ['Harder systems + behavioural', 'users', 4, 'behavioural']];
    var plan = T.store('techno-plan') || {};
    var paint = function () {
      var doneW = 0, cur = -1;
      $('weeks').innerHTML = wks.map(function (w, i) {
        var d = '', n = 0;
        for (var k = 0; k < 7; k++) { var on = plan[i + '-' + k]; if (on) n++; d += '<button type="button" class="day' + (on ? ' d' : '') + '" data-k="' + i + '-' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="Week ' + (i + 1) + ' day ' + (k + 1) + '"></button>'; }
        if (n === 7) doneW++; else if (cur < 0) cur = i;
        return '<div class="panel wk"><div class="wh">' + tile(w[1], w[2]) + '<div><span class="wn">WEEK ' + (i + 1) + (cur === i ? ' · NOW' : '') + '</span><h4><a href="topics.html#' + w[3] + '">' + w[0] + '</a></h4></div></div><div class="days">' + d + '</div></div>';
      }).join('');
      $('road').innerHTML = wks.map(function (w, i) { var c = i < doneW ? 'done' : (i === cur ? 'now' : ''); return '<div class="ms ' + c + '"><span class="pin">' + (i < doneW ? ic('check') : ic(w[1])) + '</span><span>W' + (i + 1) + '</span></div>'; }).join('');
      $('road').style.setProperty('--prog', (doneW / 7 * 88) + '%');
      $('planTitle').textContent = '8-week plan · week ' + (cur < 0 ? 8 : cur + 1) + ' of 8';
      $('weeks').querySelectorAll('.day').forEach(function (b) { b.onclick = function () { if (plan[b.dataset.k]) delete plan[b.dataset.k]; else plan[b.dataset.k] = 1; T.store('techno-plan', plan); paint(); }; });
    };
    paint();
  }
})();
