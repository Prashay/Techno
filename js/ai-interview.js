(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const app = window.TechnoAII = window.TechnoAII || {};
  const levelNames = { 1: 'L1 · Screen', 2: 'L2 · Working', 3: 'L3 · Senior', 4: 'L4 · Staff' };
  const groupNames = { foundations: 'Foundations', models: 'Models', applications: 'Applications', agents: 'Agents', production: 'Production', rounds: 'Interview rounds' };
  const roleMarks = ['LLM', 'AG', 'EV', 'DB', 'FD', 'DX', 'GPU'];
  let interviewData = null;
  let questionPage = 1;
  let scenarioPage = 1;
  let currentRole = 'all';
  let activePhase = null;
  let activeLesson = null;
  let activeScenario = null;
  let catalogShown = 60;
  let projectsShown = 18;
  const pageSize = 24;

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function inline(text, basePath) {
    const pattern = /!?(\[([^\]]+)\])\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*/g;
    let out = '';
    let last = 0;
    let match;
    while ((match = pattern.exec(text))) {
      out += escapeHtml(text.slice(last, match.index));
      if (match[3] !== undefined) {
        const label = match[2];
        const href = match[3].trim().replace(/^<|>$/g, '');
        if (/^(https?:|mailto:|javascript:)/i.test(href)) out += `<span class="aii-link-text" title="Reference link: ${escapeHtml(href)}">${escapeHtml(label)}</span>`;
        else out += `<a href="#curriculum" class="aii-local-link" data-source-base="${escapeHtml(basePath || '')}" data-source-href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
      } else if (match[4] !== undefined) out += `<code>${escapeHtml(match[4])}</code>`;
      else if (match[5] !== undefined) out += `<strong>${escapeHtml(match[5])}</strong>`;
      else if (match[6] !== undefined) out += `<strong>${escapeHtml(match[6])}</strong>`;
      else if (match[7] !== undefined) out += `<em>${escapeHtml(match[7])}</em>`;
      last = pattern.lastIndex;
    }
    out += escapeHtml(text.slice(last));
    return out;
  }

  function renderMarkdown(markdown = '', basePath = '') {
    const lines = String(markdown).replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '').replace(/\r/g, '').split('\n');
    const html = [];
    let paragraph = [];
    let list = '';
    let code = null;
    let table = [];
    const flushParagraph = () => { if (paragraph.length) html.push(`<p>${inline(paragraph.join(' '), basePath)}</p>`); paragraph = []; };
    const flushList = () => { if (list) { html.push(`</${list}>`); list = ''; } };
    const flushTable = () => {
      if (!table.length) return;
      const rows = table.filter(line => !/^\s*\|?\s*:?-{3,}/.test(line)).map(line => line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(cell => cell.trim()));
      if (rows.length) html.push(`<div class="aii-table-scroll"><table><tbody>${rows.map((row, i) => `<tr>${row.map(cell => i === 0 ? `<th>${inline(cell, basePath)}</th>` : `<td>${inline(cell, basePath)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      table = [];
    };
    for (const line of lines) {
      const fence = line.match(/^\s*```(.*)$/);
      if (fence) {
        flushParagraph(); flushList(); flushTable();
        if (code === null) code = { lang: fence[1].trim(), lines: [] };
        else { html.push(`<pre class="aii-code"><code${code.lang ? ` data-language="${escapeHtml(code.lang)}"` : ''}>${escapeHtml(code.lines.join('\n'))}</code></pre>`); code = null; }
        continue;
      }
      if (code) { code.lines.push(line); continue; }
      if (/^\s*\|.*\|\s*$/.test(line)) { flushParagraph(); flushList(); table.push(line); continue; }
      flushTable();
      if (!line.trim()) { flushParagraph(); flushList(); continue; }
      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) { flushParagraph(); flushList(); const n = Math.min(heading[1].length + 1, 6); html.push(`<h${n}>${inline(heading[2].replace(/\s+#+\s*$/, ''), basePath)}</h${n}>`); continue; }
      if (/^\s*>/.test(line)) { flushParagraph(); flushList(); html.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ''), basePath)}</blockquote>`); continue; }
      const item = line.match(/^\s*(?:[-*+]\s+|(\d+)\.\s+)(.*)$/);
      if (item) {
        flushParagraph();
        const nextList = item[1] ? 'ol' : 'ul';
        if (list !== nextList) { flushList(); list = nextList; html.push(`<${list}>`); }
        html.push(`<li>${inline(item[2], basePath)}</li>`); continue;
      }
      flushList(); paragraph.push(line.trim());
    }
    if (code) html.push(`<pre class="aii-code"><code>${escapeHtml(code.lines.join('\n'))}</code></pre>`);
    flushParagraph(); flushList(); flushTable();
    return html.join('');
  }

  function levelNumber(meta) { return Number(meta?.level || 1); }
  function sourcePathJoin(base, href) {
    const target = href.split('#')[0].split('?')[0];
    if (!target) return '';
    const baseDir = (base || '').replace(/\/[^/]*$/, '');
    let parts = (target.startsWith('/') ? target.slice(1) : `${baseDir}/${target}`).split('/');
    const normalized = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') normalized.pop(); else normalized.push(part);
    }
    return normalized.join('/').replace(/\/$/, '');
  }

  async function addScript(src) {
    if (document.querySelector(`script[data-content-src="${CSS.escape(src)}"]`)) {
      const key = src.includes('/phases/') ? src.split('/').pop().replace(/\.js.*/, '') : 'interviews';
      if ((src.includes('/phases/') && app.phases?.[key]) || (src.includes('/interviews.js') && app.interviews) || (src.includes('/learning-paths.js') && app.learningPaths) || (src.includes('/practice.js') && app.practice)) return;
    }
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.dataset.contentSrc = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load local data chunk: ${src}`));
      document.head.appendChild(script);
    });
  }

  function refreshDropdown(select) {
    const host = select?.parentElement;
    if (!host?.classList.contains('aii-select')) return;
    const trigger = $('.aii-select-trigger', host);
    const menu = $('.aii-select-menu', host);
    const current = select.selectedOptions[0];
    trigger.querySelector('.aii-select-value').textContent = current?.textContent?.trim() || 'Choose…';
    menu.innerHTML = [...select.options].map((option, index) => `<button class="aii-select-option${option.selected ? ' is-selected' : ''}" type="button" role="option" aria-selected="${option.selected}" data-option-index="${index}"${option.disabled ? ' disabled' : ''}><span>${escapeHtml(option.textContent.trim())}</span>${option.selected ? '<span class="aii-select-check" aria-hidden="true">✓</span>' : ''}</button>`).join('');
    $$('.aii-select-option', menu).forEach(item => item.addEventListener('click', () => {
      const option = select.options[Number(item.dataset.optionIndex)];
      if (!option || option.disabled) return;
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      refreshDropdown(select);
      host.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
    }));
  }

  function enhanceDropdown(select) {
    if (!select || select.dataset.dropdownEnhanced) return;
    const label = select.getAttribute('aria-label') || select.labels?.[0]?.textContent?.trim() || 'Select an option';
    const host = document.createElement('div');
    host.className = 'aii-select';
    select.before(host);
    host.append(select);
    select.classList.add('aii-native-select');
    select.dataset.dropdownEnhanced = 'true';
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    const id = `aii-select-menu-${Math.random().toString(36).slice(2, 9)}`;
    host.insertAdjacentHTML('beforeend', `<button class="aii-select-trigger" type="button" aria-label="${escapeHtml(label)}" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}"><span class="aii-select-value"></span><span class="aii-select-chevron" aria-hidden="true">⌄</span></button><div class="aii-select-menu" id="${id}" role="listbox" aria-label="${escapeHtml(label)}" hidden></div>`);
    const trigger = $('.aii-select-trigger', host);
    const menu = $('.aii-select-menu', host);
    const open = () => { $$('.aii-select.is-open').forEach(item => { if (item !== host) { item.classList.remove('is-open'); $('.aii-select-menu', item).hidden = true; $('.aii-select-trigger', item).setAttribute('aria-expanded', 'false'); } }); host.classList.add('is-open'); menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); $('.aii-select-option.is-selected', menu)?.scrollIntoView({ block: 'nearest' }); };
    trigger.addEventListener('click', () => host.classList.contains('is-open') ? (host.classList.remove('is-open'), menu.hidden = true, trigger.setAttribute('aria-expanded', 'false')) : open());
    trigger.addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); open(); const options = $$('.aii-select-option:not(:disabled)', menu); const selected = Math.max(0, options.findIndex(item => item.classList.contains('is-selected'))); (event.key === 'ArrowUp' ? options[Math.max(0, selected - 1)] : event.key === 'ArrowDown' ? options[Math.min(options.length - 1, selected + 1)] : options[selected])?.focus(); }
      if (event.key === 'Escape') { host.classList.remove('is-open'); menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
    });
    menu.addEventListener('keydown', event => {
      const options = $$('.aii-select-option:not(:disabled)', menu); const index = options.indexOf(document.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); options[Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); (event.key === 'Home' ? options[0] : options.at(-1))?.focus(); }
      else if (event.key === 'Escape') { host.classList.remove('is-open'); menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); trigger.focus(); }
    });
    refreshDropdown(select);
  }

  function enhanceDropdowns(root = document) {
    $$('select', root).forEach(enhanceDropdown);
  }

  document.addEventListener('click', event => {
    $$('.aii-select.is-open').forEach(host => {
      if (host.contains(event.target)) return;
      host.classList.remove('is-open');
      $('.aii-select-menu', host).hidden = true;
      $('.aii-select-trigger', host).setAttribute('aria-expanded', 'false');
    });
  });

  function localLessonLink(sourcePath) {
    const found = app.catalog?.lessonIndex.find(lesson => lesson.sourcePath === sourcePath);
    return found ? `aii-curriculum.html?phase=${encodeURIComponent(found.phase)}&lesson=${encodeURIComponent(found.id)}` : 'aii-curriculum.html';
  }

  function renderHomeExtras() {
    const home = app.catalog?.home;
    const paths = $('#starterPathGrid');
    if (paths && home) paths.innerHTML = home.starterPaths.map((path, index) => {
      const icon = ['i-layers', 'i-cpu', 'i-route', 'i-boxes'][index % 4];
      return `<article class="aii-starter-path" style="--path-color:${escapeHtml(path.color)}"><div class="aii-starter-path-top"><span class="aii-path-number">0${index + 1}</span><span class="aii-starter-path-icon"><svg class="i"><use href="#${icon}"/></svg></span><span class="eyebrow">STARTER ROUTE</span></div><h3>${escapeHtml(path.title)}</h3><p>${escapeHtml(path.summary)}</p><a href="${localLessonLink(path.startPath)}">Start with ${escapeHtml(path.startTitle)} <b>↗</b></a></article>`;
    }).join('');
    const projects = $('#homeProjects');
    if (projects && home) projects.innerHTML = home.projects.map(project => `<details class="aii-project-card"><summary><span class="aii-project-icon"><svg class="i"><use href="#i-code"/></svg></span><span><small>PROJECT CHALLENGE</small><b>${escapeHtml(project.title)}</b></span><span class="aii-role-arrow">＋</span></summary><div class="aii-prose">${renderMarkdown(project.content, project.sourcePath)}</div></details>`).join('');
  }

  async function renderLearningPaths() {
    const grid = $('#learningPathGrid');
    try {
      await addScript('data/ai-interview-content/learning-paths.js');
      const paths = app.learningPaths?.paths || [];
      $('#pathCount').textContent = `${paths.length} complete learning paths`;
      grid.innerHTML = paths.map((path, index) => {
        const data = path.data || {};
        const textFields = ['mission', 'decisionPrompt', 'boundary', 'timeNote', 'portfolioProof', 'completionClaim'];
        const fields = textFields.filter(key => data[key]).map(key => `<section><h3>${escapeHtml(key.replace(/[A-Z]/g, m => ` ${m.toLowerCase()}`).replace(/^./, c => c.toUpperCase()))}</h3><p>${escapeHtml(Array.isArray(data[key]) ? data[key].join(' · ') : data[key])}</p></section>`).join('');
        const lessonRows = (data.lessons || []).map(lesson => `<a class="aii-path-lesson" href="${localLessonLink(lesson.path)}"><span>${String(lesson.order || '').padStart(2, '0')}</span><b>${escapeHtml(lesson.title || lesson.path?.split('/').pop()?.replaceAll('-', ' ') || 'Lesson')}</b><small>${lesson.minutes || ''} min${lesson.required === false ? ' · optional' : ''}</small><em>${escapeHtml(lesson.checkpoint || '')}</em></a>`).join('');
        const listFields = ['responsibilities', 'goodFitIf', 'prerequisites', 'projects', 'readinessCriteria', 'quickStart', 'optionalLessons'];
        const lists = listFields.filter(key => Array.isArray(data[key]) && data[key].length).map(key => `<section><h3>${escapeHtml(key.replace(/[A-Z]/g, m => ` ${m.toLowerCase()}`).replace(/^./, c => c.toUpperCase()))}</h3><ul>${data[key].map(value => `<li>${escapeHtml(typeof value === 'string' ? value : [value.title, value.description, value.path].filter(Boolean).join(' — ') || JSON.stringify(value))}</li>`).join('')}</ul></section>`).join('');
        return `<details class="aii-path-card"><summary><span class="aii-path-number">${String(index + 1).padStart(2,'0')}</span><span><small>${escapeHtml(path.kind)} · ${path.estimatedMinutes} MIN</small><b>${escapeHtml(path.title)}</b><em>${escapeHtml(path.summary)}</em></span><span class="aii-role-arrow">＋</span></summary><div class="aii-path-detail aii-prose">${fields}${lists}${lessonRows ? `<section><h3>Path lessons</h3><div class="aii-path-lesson-list">${lessonRows}</div></section>` : ''}<details><summary>Complete source data</summary><pre class="aii-code"><code>${escapeHtml(JSON.stringify(data, null, 2))}</code></pre></details></div></details>`;
      }).join('');
      const career = $('#careerPractice');
      if (career && app.learningPaths.careerPractice) career.innerHTML = `<details class="aii-path-card"><summary><span class="aii-path-number">+</span><span><small>CAREER GUIDE</small><b>Career Practice</b><em>Reference material for structuring practical learning.</em></span><span class="aii-role-arrow">＋</span></summary><div class="aii-prose">${renderMarkdown(app.learningPaths.careerPractice, app.learningPaths.careerPracticePath)}</div></details>`;
    } catch (error) { grid.innerHTML = `<div class="aii-empty">${escapeHtml(error.message)}</div>`; }
  }

  function renderPractice() {
    const data = app.practice || { tasks: [], quizzes: [] };
    const taskGrid = $('#codingTaskGrid');
    const quizGrid = $('#quizGrid');
    let taskLimit = 12;
    let quizLimit = 16;
    const moreButton = (grid, total, shown, next) => {
      grid.parentElement.querySelector('.aii-load-more')?.remove();
      if (shown >= total) return;
      const button = document.createElement('button');
      button.className = 'aii-load-more'; button.type = 'button'; button.textContent = `Show more · ${total - shown} remaining`;
      button.addEventListener('click', next); grid.after(button);
    };
    const drawTasks = () => {
      const query = ($('#practiceSearch')?.value || '').toLowerCase();
      const difficulty = $('#practiceDifficulty')?.value || 'all';
      const visible = data.tasks.filter(task => (!query || `${task.title} ${task.summary} ${(task.tags || []).join(' ')}`.toLowerCase().includes(query)) && (difficulty === 'all' || task.difficulty.toLowerCase() === difficulty));
      $('#taskCount').textContent = `${visible.length} of ${data.tasks.length} coding tasks`;
      const shown = visible.slice(0, taskLimit);
      taskGrid.innerHTML = shown.map(task => {
        const priority = { 'problem.md': 0, 'starter.py': 1, 'starter.ts': 1, 'starter.rs': 1, 'tests.py': 2, 'solution.py': 3, 'hints.md': 4 };
        const files = [...task.files].sort((a, b) => (priority[a.name] ?? 5) - (priority[b.name] ?? 5));
        return `<details class="aii-task-card"><summary><span class="aii-path-number">{ }</span><span><small>${escapeHtml(task.difficulty)} · ${task.minutes} min · ${escapeHtml(task.kind)}</small><b>${escapeHtml(task.title)}</b><em>${escapeHtml(task.summary)}</em></span><span class="aii-role-arrow">＋</span></summary><div class="aii-task-files">${files.map((file, index) => `<details class="aii-task-file"${index === 0 ? ' open' : ''}><summary>${escapeHtml(file.name)}</summary><div class="aii-prose">${/\.md$/i.test(file.name) ? renderMarkdown(file.text, file.sourcePath) : `<pre class="aii-code"><code>${escapeHtml(file.text)}</code></pre>`}</div></details>`).join('')}</div></details>`;
      }).join('') || '<div class="aii-empty">No matching tasks. Try another search.</div>';
      moreButton(taskGrid, visible.length, shown.length, () => { taskLimit += 12; drawTasks(); });
    };
    const drawQuizzes = () => {
      const query = ($('#quizSearch')?.value || '').toLowerCase();
      const visible = data.quizzes.filter(quiz => !query || `${quiz.title} ${quiz.phase} ${JSON.stringify(quiz.questions)}`.toLowerCase().includes(query));
      $('#quizCount').textContent = `${visible.length} of ${data.quizzes.length} lesson quizzes`;
      const shown = visible.slice(0, quizLimit);
      quizGrid.innerHTML = shown.map(quiz => `<details class="aii-task-card aii-quiz-card"><summary><span class="aii-path-number">?</span><span><small>${escapeHtml(quiz.phase.replaceAll('-', ' '))} · ${(quiz.questions || []).length} questions</small><b>${escapeHtml(quiz.title)}</b></span><span class="aii-role-arrow">＋</span></summary><div class="aii-quiz-questions">${(quiz.questions || []).map((question, i) => `<article><b>${String(i + 1).padStart(2, '0')} · ${escapeHtml(question.question || question.prompt || '')}</b>${question.options ? `<ol>${question.options.map((option, n) => `<li${n === question.correct ? ' class="is-correct"' : ''}>${escapeHtml(option)}</li>`).join('')}</ol>` : ''}${question.explanation ? `<p>${escapeHtml(question.explanation)}</p>` : ''}</article>`).join('')}</div></details>`).join('') || '<div class="aii-empty">No matching quizzes.</div>';
      moreButton(quizGrid, visible.length, shown.length, () => { quizLimit += 16; drawQuizzes(); });
    };
    drawTasks(); drawQuizzes();
    $('#practiceSearch')?.addEventListener('input', () => { taskLimit = 12; drawTasks(); }); $('#practiceDifficulty')?.addEventListener('change', () => { taskLimit = 12; drawTasks(); }); $('#quizSearch')?.addEventListener('input', () => { quizLimit = 16; drawQuizzes(); });
  }

  function renderCertifications() {
    const data = app.certifications;
    if (!data) return;
    const claudeLogo = `<svg class="aii-claude-logo" viewBox="0 0 48 48" role="img" aria-label="Claude"><g fill="currentColor">${Array.from({ length: 16 }, (_, i) => `<rect x="22.1" y="2.5" width="3.8" height="14" rx="1.9" transform="rotate(${i * 22.5} 24 24)"/>`).join('')}</g></svg>`;
    const mcpaLogo = '<svg class="aii-mcpa-logo" viewBox="0 0 48 48" role="img" aria-label="MCP"><path d="M14 15 24 9l10 6v12l-10 6-10-6zM14 15l10 6 10-6M24 21v12"/><circle cx="14" cy="15" r="3"/><circle cx="24" cy="9" r="3"/><circle cx="34" cy="15" r="3"/><circle cx="14" cy="27" r="3"/><circle cx="24" cy="33" r="3"/><circle cx="34" cy="27" r="3"/></svg>';
    $('#certStats').innerHTML = `<span><b>${data.stats.tracks}</b> learning tracks</span><span><b>${data.stats.uniqueLessons}</b> unique certification lessons</span><span><b>${data.stats.practiceQuestions}</b> original practice questions</span>`;
    $('#certMethod').innerHTML = data.method.map((item, index) => `<article class="aii-cert-method-card"><span>0${index + 1}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
    $('#certificationGroups').innerHTML = data.groups.map((group, groupIndex) => `<section class="aii-cert-group${groupIndex === 0 ? ' is-claude-group' : ' is-mcpa-group'}" id="${groupIndex === 0 ? 'claude-curriculum' : 'mcpa-curriculum'}" style="--provider:${escapeHtml(group.color)}"><header class="aii-cert-group-head"><span class="aii-cert-provider-mark">${group.provider === 'Anthropic' ? `${claudeLogo}<span class="aii-claude-wordmark">Claude</span>` : mcpaLogo}</span><div><span class="eyebrow">${escapeHtml(group.provider)}</span><h2>${escapeHtml(group.title)}</h2><p>${escapeHtml(group.summary)}</p><span class="aii-cert-group-note">${group.tracks.length} tracks <i></i> ${group.tracks.reduce((sum, track) => sum + track.lessons, 0)} lesson placements <i></i> shared route content</span></div></header><div class="aii-cert-track-grid">${group.tracks.map((track, index) => `<details class="aii-cert-track"><summary><span class="aii-cert-track-logo">${group.provider === 'Anthropic' ? claudeLogo : mcpaLogo}</span><span class="aii-cert-track-title"><small class="aii-cert-track-code">${escapeHtml(track.code)}</small><b>${escapeHtml(track.title)}</b><em>${track.lessons} lessons <i></i> ${track.domains.length} domains</em></span><span class="aii-cert-track-toggle"><span>View path</span><b>＋</b></span></summary><div class="aii-cert-track-body"><p class="aii-cert-track-summary">${escapeHtml(track.summary)}</p><div class="aii-cert-profile"><article><small>WHO THIS PATH IS FOR</small><p>${escapeHtml(track.audience || '')}</p></article><article><small>BACKGROUND TO BRING</small><ul>${(track.prerequisites || []).map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></article></div><div class="aii-cert-content-head"><span class="eyebrow">BLUEPRINT COVERAGE</span><h3>Domains and objectives</h3><p>Domain weights follow the public blueprint; open a domain to see the objectives taught by this path.</p></div><div class="aii-cert-domain-list">${track.domains.map((domain, d) => `<details class="aii-cert-domain"><summary><span class="aii-cert-domain-index">${String(d + 1).padStart(2,'0')}</span><span>${escapeHtml(domain.name)}</span><span class="aii-cert-domain-count">${domain.weight}% <i></i> ${domain.scope.length} objectives</span><b class="aii-cert-domain-plus">＋</b></summary><ul>${domain.scope.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></details>`).join('')}</div><section class="aii-cert-lessons"><div class="aii-cert-lessons-head"><div><span class="eyebrow">ORDERED SEQUENCE</span><h3>Complete lesson path</h3></div><span>${track.topics.length} lessons</span></div><ol>${track.topics.map((topic, lessonIndex) => `<li><span>${String(lessonIndex + 1).padStart(2,'0')}</span><b>${escapeHtml(topic)}</b></li>`).join('')}</ol></section></div></details>`).join('')}</div></section>`).join('');
    $('#certDisclaimer').innerHTML = `<span class="aii-cert-disclaimer-mark">i</span><div><b>Independent preparation</b><p>${escapeHtml(data.disclaimer)}</p></div>`;
  }

  function renderPhaseGrid() {
    const grid = $('#phaseGrid');
    if (!grid || !app.catalog) return;
    grid.innerHTML = app.catalog.phases.map((phase, i) => `<button class="aii-phase-card" type="button" data-phase="${escapeHtml(phase.id)}"><span class="aii-phase-number">${String(i + 1).padStart(2, '0')}</span><span class="aii-phase-copy"><b>${escapeHtml(phase.title.replace(/^Phase\s+\d+\s*:\s*/i, ''))}</b><small>${phase.lessons} lessons · course source</small></span><span class="aii-phase-arrow">↗</span></button>`).join('');
  }

  function renderCatalog(reset = false) {
    const results = $('#lessonCatalogResults');
    if (!results || !app.catalog) return;
    if (reset) catalogShown = 60;
    const query = ($('#catalogSearch')?.value || '').trim().toLowerCase();
    const selectedPhase = $('#catalogPhase')?.value || 'all';
    const selectedType = $('#catalogType')?.value || 'all';
    const selectedLanguage = $('#catalogLanguage')?.value || 'all';
    const selectedContent = $('#catalogContent')?.value || 'all';
    const phaseMap = new Map(app.catalog.phases.map(phase => [phase.id, phase]));
    let lessons = app.catalog.lessonIndex.map(lesson => {
      const phase = phaseMap.get(lesson.phase);
      const metadata = app.catalogDetails?.[`${lesson.phase}/${lesson.id}`] || {};
      const lessonNo = lesson.id.match(/^\d+/)?.[0] || '00';
      return { ...lesson, phaseTitle: phase?.title || lesson.phase, number: `${lesson.phase.slice(0, 2)}.${lessonNo.padStart(2, '0')}`, metadata };
    }).filter(lesson => {
      const meta = lesson.metadata;
      const text = `${lesson.number} ${lesson.title} ${lesson.phaseTitle} ${meta.type || ''} ${(meta.languages || []).join(' ')} ${(meta.files || []).join(' ')}`.toLowerCase();
      if (selectedPhase !== 'all' && lesson.phase !== selectedPhase) return false;
      if (selectedType !== 'all' && meta.type !== selectedType) return false;
      if (selectedLanguage !== 'all' && !(meta.languages || []).includes(selectedLanguage)) return false;
      if (selectedContent === 'reading' && !(meta.files || []).some(file => file === 'docs/en.md')) return false;
      if (selectedContent === 'code' && !(meta.files || []).some(file => file.startsWith('code/'))) return false;
      if (selectedContent === 'quiz' && !(meta.files || []).some(file => /quiz\.json$/i.test(file))) return false;
      if (selectedContent === 'extra' && !(meta.files || []).some(file => !/^docs\/en\.md$/i.test(file))) return false;
      return !query || text.includes(query);
    });
    const sort = $('#catalogSort')?.value || 'course';
    if (sort === 'az') lessons.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'za') lessons.sort((a, b) => b.title.localeCompare(a.title));
    const shown = lessons.slice(0, catalogShown);
    results.innerHTML = shown.map(lesson => {
      const meta = lesson.metadata;
      const languages = (meta.languages || []).slice(0, 3);
      const extras = (meta.languages || []).length - languages.length;
      const assets = meta.files || [];
      const assetSummary = [assets.some(file => file === 'docs/en.md') ? 'Reading' : '', assets.some(file => file.startsWith('code/')) ? 'Code' : '', assets.some(file => /quiz\.json$/i.test(file)) ? 'Quiz' : ''].filter(Boolean);
      return `<article class="aii-catalog-row"><span class="aii-catalog-number">${escapeHtml(lesson.number)}</span><button class="aii-catalog-title" type="button" data-phase="${escapeHtml(lesson.phase)}" data-catalog-lesson="${escapeHtml(lesson.id)}"><b>${escapeHtml(lesson.title)}</b><small>${escapeHtml(lesson.phaseTitle.replace(/^Phase\s+\d+\s*:\s*/i, ''))}${meta.time ? ` · ${escapeHtml(meta.time)}` : ''}</small></button><span class="aii-catalog-type">${escapeHtml(meta.type || 'Lesson')}</span><span class="aii-catalog-languages">${languages.length ? languages.map(language => `<i>${escapeHtml(language)}</i>`).join('') : '<i>Conceptual</i>'}${extras > 0 ? `<i>+${extras}</i>` : ''}</span><span class="aii-catalog-assets"><b>${meta.complete ? 'Available' : 'Indexed'}</b><small>${assets.length} local files${assetSummary.length ? ` · ${assetSummary.join(' · ')}` : ''}</small></span><button class="aii-catalog-open" type="button" data-phase="${escapeHtml(lesson.phase)}" data-catalog-lesson="${escapeHtml(lesson.id)}" aria-label="Open ${escapeHtml(lesson.title)}">Open <span>↗</span></button></article>`;
    }).join('');
    const status = $('#catalogStatus');
    if (status) status.textContent = `Showing ${shown.length} of ${lessons.length} matching lessons · ${app.catalog.lessonIndex.length} total`;
    const more = $('#catalogMore');
    if (more) { more.hidden = shown.length >= lessons.length; more.textContent = `Show ${Math.min(60, lessons.length - shown.length)} more lessons`; }
  }

  function setupCatalogFilters() {
    if (!$('#lessonCatalogResults') || !app.catalog) return;
    const phaseSelect = $('#catalogPhase');
    app.catalog.phases.forEach(phase => {
      const option = document.createElement('option');
      option.value = phase.id;
      option.textContent = phase.title.replace(/^Phase\s+\d+\s*:\s*/i, '');
      phaseSelect.append(option);
    });
    const catalogDetails = Object.values(app.catalogDetails || {});
    const types = [...new Set(catalogDetails.map(item => item.type).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const languages = [...new Set(catalogDetails.flatMap(item => item.languages || []))].sort((a, b) => a.localeCompare(b));
    types.forEach(value => $('#catalogType').insertAdjacentHTML('beforeend', `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`));
    languages.forEach(value => $('#catalogLanguage').insertAdjacentHTML('beforeend', `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`));
    ['catalogSearch', 'catalogPhase', 'catalogType', 'catalogLanguage', 'catalogContent', 'catalogSort'].forEach(id => {
      const control = $(`#${id}`);
      control?.addEventListener(id === 'catalogSearch' ? 'input' : 'change', () => renderCatalog(true));
    });
    $('#catalogReset')?.addEventListener('click', () => {
      $('#catalogSearch').value = '';
      ['catalogPhase', 'catalogType', 'catalogLanguage', 'catalogContent', 'catalogSort'].forEach(id => {
        const select = $(`#${id}`);
        select.selectedIndex = 0;
        refreshDropdown(select);
      });
      renderCatalog(true);
      $('#catalogSearch').focus();
    });
    $('#catalogMore')?.addEventListener('click', () => { catalogShown += 60; renderCatalog(); });
    renderCatalog(true);
  }

  function renderProjectLevels() {
    const host = $('#projectLevelCards');
    if (!host || !app.projects) return;
    host.innerHTML = app.projects.levels.map(level => {
      const count = app.projects.projects.filter(project => project.level === level.level).length;
      return `<button class="aii-project-level-card" type="button" data-project-level="${level.level}" style="--project-color:${escapeHtml(level.color)}"><span class="aii-project-level-icon"><svg class="i"><use href="#${escapeHtml(level.icon)}"/></svg></span><span class="aii-project-level-no">LEVEL 0${level.level}</span><b>${escapeHtml(level.name)}</b><small>${escapeHtml(level.description)}</small><em>${count} projects <span>↘</span></em></button>`;
    }).join('');
  }

  function renderProjects(reset = false) {
    const host = $('#projectResults');
    if (!host || !app.projects) return;
    if (reset) projectsShown = 18;
    const query = ($('#projectSearch')?.value || '').trim().toLowerCase();
    const levelFilter = $('#projectLevel')?.value || 'all';
    const languageFilter = $('#projectLanguage')?.value || 'all';
    const sourceFilter = $('#projectSource')?.value || 'all';
    const levelMap = new Map(app.projects.levels.map(level => [level.level, level]));
    const filtered = app.projects.projects.filter(project => {
      const searchText = [project.title, project.tagline, project.summary, project.youWillBuild, project.levelName, project.source, ...(project.skills || []), ...(project.languages || []), ...(project.stages || []).flatMap(stage => [stage.title, stage.summary, ...(stage.concepts || [])])].join(' ').toLowerCase();
      if (levelFilter !== 'all' && String(project.level || 'community') !== levelFilter) return false;
      if (languageFilter !== 'all' && !(project.languages || []).includes(languageFilter)) return false;
      if (sourceFilter !== 'all' && (project.source || 'core') !== sourceFilter) return false;
      return !query || searchText.includes(query);
    });
    const visible = filtered.slice(0, projectsShown);
    const groups = [...new Set(visible.map(project => project.level || 0))].sort((a, b) => a - b);
    host.innerHTML = groups.map(levelNo => {
      const level = levelMap.get(levelNo);
      const items = visible.filter(project => (project.level || 0) === levelNo);
      return `<section class="aii-project-group" style="--project-color:${escapeHtml(level?.color || '#b98ed6')}"><header><span>${level ? `LEVEL 0${levelNo}` : 'COMMUNITY PROJECTS'}</span><h3>${escapeHtml(level?.name || 'Community')}</h3><small>${escapeHtml(level?.description || 'Built and shared by the community.')}</small></header><div class="aii-project-card-grid">${items.map(project => {
        const stages = project.stages || [];
        const langs = project.languages || [];
        const sources = project.source === 'community' ? 'Community' : 'Core';
        const reasons = project.languageReasons || [];
        const prereqs = (project.prerequisites || []).map(item => typeof item === 'string' ? `<li>${escapeHtml(item)}</li>` : `<li>${item.path ? `<a href="${localLessonLink(item.path)}">${escapeHtml(item.title || item.path)}</a>` : escapeHtml(item.title || '')}</li>`).join('');
        const useCases = (project.usefulFor || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');
        const skills = (project.skills || []).map(item => `<span>${escapeHtml(item)}</span>`).join('');
        const stageList = stages.map((stage, index) => `<li><span>${String(index + 1).padStart(2, '0')}</span><div><b>${escapeHtml(stage.title)}</b><p>${escapeHtml(stage.summary || '')}</p><small>${stage.hours ? `${stage.hours}h · ` : ''}${escapeHtml(stage.difficulty || 'core')}${stage.concepts?.length ? ` · ${escapeHtml(stage.concepts.join(' · '))}` : ''}</small></div></li>`).join('');
        const demoCommand = project.demo?.command ? (Array.isArray(project.demo.command) ? project.demo.command.join(' ') : project.demo.command) : '';
        const author = project.author?.name ? `<span class="aii-project-author">${escapeHtml(project.author.name)}${project.author.github ? ` · @${escapeHtml(project.author.github)}` : ''}</span>` : '';
        return `<details class="aii-project-item" style="--project-color:${escapeHtml(level?.color || '#b98ed6')}"><summary><span class="aii-project-item-icon"><svg class="i"><use href="#${escapeHtml(level?.icon || 'i-briefcase')}"/></svg></span><span class="aii-project-item-main"><small>${escapeHtml(sources)}${project.status ? ` · ${escapeHtml(project.status)}` : ''}</small><b>${escapeHtml(project.title)}</b><em>${escapeHtml(project.tagline || project.summary || '')}</em></span><span class="aii-project-item-meta"><b>${stages.length} stages</b><small>~${escapeHtml(String(project.hours || '—'))}h · ${escapeHtml(langs.join(' · ') || 'No language')}</small></span><span class="aii-project-item-toggle">＋</span></summary><div class="aii-project-detail"><p class="aii-project-summary">${escapeHtml(project.summary || project.tagline || '')}</p>${project.youWillBuild ? `<section class="aii-project-outcome"><small>WHAT YOU WILL BUILD</small><p>${escapeHtml(project.youWillBuild)}</p></section>` : ''}${author ? `<div class="aii-project-byline">${author}</div>` : ''}<div class="aii-project-detail-grid">${useCases ? `<section><small>USEFUL FOR</small><ul>${useCases}</ul></section>` : ''}${prereqs ? `<section><small>PREREQUISITES</small><ul>${prereqs}</ul></section>` : ''}</div>${skills ? `<section class="aii-project-skills"><small>ENGINEERING SKILLS</small><div>${skills}</div></section>` : ''}${reasons.length ? `<section class="aii-project-language-notes"><small>WHY THESE LANGUAGES</small>${reasons.map(item => `<p><b>${escapeHtml(item.language)}</b> ${escapeHtml(item.why)}</p>`).join('')}</section>` : ''}<section class="aii-project-stages"><div class="aii-project-stages-head"><div><small>BUILD ROUTE</small><h4>Project stages</h4></div><span>${stages.length} steps</span></div><ol>${stageList}</ol></section>${demoCommand ? `<section class="aii-project-demo"><small>DEMO COMMAND · ${escapeHtml(project.demo.cwd || 'project root')}</small><code>${escapeHtml(demoCommand)}</code></section>` : ''}<div class="aii-project-footer"><span>${escapeHtml(project.id)}</span><a href="aii-curriculum.html">Open course lessons ↗</a></div></div></details>`;
      }).join('')}</div></section>`;
    }).join('');
    $('#projectResultCount').textContent = `Showing ${visible.length} of ${filtered.length} projects · ${app.projects.projects.length} bundled locally`;
    $('#projectCount').textContent = `${filtered.length} projects`;
    const more = $('#projectMore');
    if (more) { more.hidden = visible.length >= filtered.length; more.textContent = `Show ${Math.min(18, filtered.length - visible.length)} more projects`; }
  }

  function setupProjectFilters() {
    if (!$('#projectResults') || !app.projects) return;
    const levelSelect = $('#projectLevel');
    app.projects.levels.forEach(level => {
      const option = document.createElement('option');
      option.value = String(level.level);
      option.textContent = `Level ${level.level} · ${level.name}`;
      levelSelect.append(option);
    });
    const languages = [...new Set(app.projects.projects.flatMap(project => project.languages || []))].sort((a, b) => a.localeCompare(b));
    languages.forEach(value => $('#projectLanguage').insertAdjacentHTML('beforeend', `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`));
    renderProjectLevels();
    ['projectSearch', 'projectLevel', 'projectLanguage', 'projectSource'].forEach(id => {
      const control = $(`#${id}`);
      control?.addEventListener(id === 'projectSearch' ? 'input' : 'change', () => renderProjects(true));
    });
    $('#projectReset')?.addEventListener('click', () => {
      $('#projectSearch').value = '';
      ['projectLevel', 'projectLanguage', 'projectSource'].forEach(id => { const select = $(`#${id}`); select.selectedIndex = 0; refreshDropdown(select); });
      renderProjects(true);
      $('#projectSearch').focus();
    });
    $('#projectMore')?.addEventListener('click', () => { projectsShown += 18; renderProjects(); });
    $$('.aii-project-level-card').forEach(button => button.addEventListener('click', () => {
      $('#projectLevel').value = button.dataset.projectLevel;
      refreshDropdown($('#projectLevel'));
      renderProjects(true);
      $('#projectCatalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    renderProjects(true);
  }

  async function openPhase(phaseId, lessonId = null) {
    const reader = $('#phaseReader');
    if (!reader) return;
    reader.hidden = false;
    reader.innerHTML = '<div class="aii-loading"><span></span>Loading this local phase…</div>';
    try {
      await addScript(`data/ai-interview-content/phases/${encodeURIComponent(phaseId)}.js`);
      const phase = app.phases?.[phaseId];
      if (!phase) throw new Error('Phase data is missing.');
      activePhase = phaseId;
      const summary = phase.content.replace(/^#.*\n/, '').split('\n').filter(Boolean).slice(0, 3).join('\n');
      reader.innerHTML = `<div class="aii-reader-head"><div><span class="eyebrow">${escapeHtml(phase.id.replace(/^\d+-/, '').replaceAll('-', ' ').toUpperCase())}</span><h3>${escapeHtml(phase.title.replace(/^Phase\s+\d+\s*:\s*/i, ''))}</h3><p>${phase.lessons.length} complete lesson units in this phase.</p></div><button class="aii-reader-close" type="button" aria-label="Close phase">×</button></div><div class="aii-reader-summary aii-prose">${renderMarkdown(summary, `phases/${phase.id}/README.md`)}</div><div class="aii-lesson-layout"><div class="aii-lesson-list"><label class="aii-lesson-search"><svg class="i"><use href="#i-search"/></svg><input type="search" placeholder="Find a lesson…" aria-label="Find a lesson"></label><div class="aii-lesson-items">${phase.lessons.map((lesson, i) => `<button class="aii-lesson-item${lesson.id === lessonId ? ' on' : ''}" type="button" data-lesson="${escapeHtml(lesson.id)}"><span>${String(i + 1).padStart(2, '0')}</span><b>${escapeHtml(lesson.title)}</b></button>`).join('')}</div></div><article class="aii-lesson-content" id="lessonContent"><div class="aii-empty">Choose a lesson to open its full reading, code, and checks.</div></article></div>`;
      $$('.aii-lesson-item', reader).forEach(button => button.addEventListener('click', () => openLesson(button.dataset.lesson)));
      $('.aii-reader-close', reader).addEventListener('click', () => { reader.hidden = true; reader.innerHTML = ''; });
      $('.aii-lesson-search', reader).querySelector('input').addEventListener('input', event => {
        const query = event.target.value.toLowerCase();
        $$('.aii-lesson-item', reader).forEach(button => { button.hidden = !button.textContent.toLowerCase().includes(query); });
      });
      if (lessonId) openLesson(lessonId);
    } catch (error) { reader.innerHTML = `<div class="aii-empty">${escapeHtml(error.message)}</div>`; }
  }

  function openLesson(lessonId, fileName = 'docs/en.md') {
    const phase = app.phases?.[activePhase];
    const lesson = phase?.lessons.find(item => item.id === lessonId);
    const target = $('#lessonContent');
    if (!lesson || !target) return;
    activeLesson = lesson;
    $$('.aii-lesson-item').forEach(button => button.classList.toggle('on', button.dataset.lesson === lessonId));
    const files = lesson.files.length ? lesson.files : [{ name: 'docs/en.md', sourcePath: `${lesson.sourcePath}/docs/en.md`, text: '' }];
    const initial = files.find(file => file.name === fileName) || files.find(file => file.name === 'docs/en.md') || files[0];
    target.innerHTML = `<div class="aii-lesson-title"><span class="eyebrow">${escapeHtml(lesson.sourcePath)}</span><h3>${escapeHtml(lesson.title)}</h3></div><div class="aii-file-tabs" role="tablist" aria-label="Lesson files">${files.map((file, i) => `<button class="aii-file-tab${file === initial ? ' on' : ''}" type="button" role="tab" aria-selected="${file === initial}" data-file="${i}">${escapeHtml(file.name)}</button>`).join('')}</div><div class="aii-file-view" id="lessonFileView"></div>`;
    const showFile = file => {
      $$('.aii-file-tab', target).forEach(tab => { const on = Number(tab.dataset.file) === files.indexOf(file); tab.classList.toggle('on', on); tab.setAttribute('aria-selected', String(on)); });
      const view = $('#lessonFileView', target);
      const markdown = /\.md$/i.test(file.name);
      view.className = `aii-file-view${markdown ? ' aii-prose' : ' aii-raw-file'}`;
      view.innerHTML = markdown ? renderMarkdown(file.text, file.sourcePath) : `<div class="aii-file-label">${escapeHtml(file.name)}</div><pre class="aii-code"><code>${escapeHtml(file.text)}</code></pre>`;
    };
    $$('.aii-file-tab', target).forEach(tab => tab.addEventListener('click', () => showFile(files[Number(tab.dataset.file)])));
    showFile(initial);
  }

  function levelLabel(level) { return levelNames[level] || `L${level}`; }
  function getVisibleQuestions() {
    const query = ($('#questionSearch')?.value || '').trim().toLowerCase();
    const domain = $('#domainFilter')?.value || 'all';
    const card = $('#cardFilter')?.value || 'all';
    const level = $('#levelFilter')?.value || 'all';
    const role = $('#roleFilter')?.value || currentRole;
    return (interviewData?.questions || []).filter(item =>
      (domain === 'all' || item.domain === domain) &&
      (card === 'all' || item.card === card) &&
      (level === 'all' || String(item.level) === level) &&
      (role === 'all' || (interviewData.roles.find(r => r.id === role)?.cards || []).includes(item.card)) &&
      (!query || item._search.includes(query))
    );
  }

  function splitAnswer(content) {
    const clean = String(content).replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '').trim();
    const headings = [...clean.matchAll(/^##\s+/gm)];
    const firstHeading = headings.length ? headings[0].index : clean.length;
    return { prompt: clean.slice(0, firstHeading).trim(), answer: clean.slice(firstHeading).trim() };
  }

  function metadataPanel(item, isScenario = false) {
    const meta = item.metadata || {};
    const rows = Object.entries(meta).map(([key, value]) => {
      const values = Array.isArray(value) ? value : [value];
      const rendered = values.map(raw => {
        const text = String(raw);
        if (key === 'roles') {
          const role = interviewData?.roles.find(entry => entry.id === text);
          return `<span class="aii-meta-chip">${escapeHtml(role?.title || text)}</span>`;
        }
        if (key === 'lessons' && text.startsWith('phases/')) {
          return `<a class="aii-local-link" href="#curriculum" data-source-base="${escapeHtml(item.sourcePath)}" data-source-href="../../../${escapeHtml(text)}">${escapeHtml(text.split('/').slice(-1)[0].replaceAll('-', ' '))}</a>`;
        }
        if (key === 'related' && text.includes('/')) {
          return `<a class="aii-local-link" href="#question-bank" data-source-base="${escapeHtml(item.sourcePath)}" data-source-href="../${escapeHtml(text)}.md">${escapeHtml(text.split('/').slice(-1)[0].replaceAll('-', ' '))}</a>`;
        }
        return `<span class="aii-meta-chip">${escapeHtml(text)}</span>`;
      }).join(' ');
      return `<div class="aii-meta-row"><b>${escapeHtml(key.replaceAll('-', ' '))}</b><span>${rendered}</span></div>`;
    }).join('');
    return `<details class="aii-metadata"><summary>${isScenario ? 'Scenario metadata' : 'Question metadata, tags &amp; source mapping'}</summary><div>${rows}</div></details>`;
  }

  const domainCards = [
    { id: 'foundations', icon: 'i-layers', color: '#8b9bff', title: 'Foundations', text: 'Math, neural networks, and the transformer concepts behind modern AI.' },
    { id: 'models', icon: 'i-cpu', color: '#46c7ad', title: 'Models', text: 'Training, post-training, inference, and GPU memory.' },
    { id: 'applications', icon: 'i-spark', color: '#c38bea', title: 'Applications', text: 'RAG, prompting, evaluation, and multimodal systems.' },
    { id: 'agents', icon: 'i-network', color: '#58b6db', title: 'Agents', text: 'Agent loops, protocols, multi-agent systems, and sandboxes.' },
    { id: 'production', icon: 'i-cloud', color: '#e38d72', title: 'Production', text: 'Operate model services: releases, cost, capacity, and safety.' },
    { id: 'rounds', icon: 'i-mic', color: '#e4b849', title: 'Interview rounds', text: 'System design, coding, and behavioral questions.' }
  ];

  function renderDomainCards() {
    const grid = $('#domainCards');
    if (!grid || !interviewData) return;
    const topicCards = Object.values(interviewData.cards).filter(card => card.group && card.id !== card.group);
    const cardFilter = $('#cardFilter');
    cardFilter.innerHTML = '<option value="all">All question cards</option>' + topicCards.map(card => `<option value="${escapeHtml(card.id)}">${escapeHtml(card.title)}</option>`).join('');
    enhanceDropdown(cardFilter);
    refreshDropdown(cardFilter);
    grid.innerHTML = domainCards.map((domain, index) => {
      const topics = topicCards.filter(card => card.group === domain.id);
      const count = interviewData.questions.filter(item => item.domain === domain.id).length;
      const topicMarkup = topics.map(card => {
        const questions = interviewData.questions.filter(item => item.card === card.id);
        const total = card.id === 'scenarios' ? interviewData.scenarios.length : questions.length;
        const levels = [1,2,3,4].map(level => questions.filter(item => item.level === level).length);
        return `<button class="aii-topic-card" type="button" data-topic-card="${escapeHtml(card.id)}" data-topic-domain="${domain.id}" style="--domain-color:${domain.color}"><span class="aii-topic-card-head"><span class="aii-topic-card-icon"><svg class="i"><use href="#${card.id === 'scenarios' ? 'i-flame' : domain.icon}"/></svg></span><span class="aii-topic-count">${total} ${card.id === 'scenarios' ? 'scenarios' : 'questions'}</span></span><b>${escapeHtml(card.title)}</b><span class="aii-topic-summary">${escapeHtml(card.summary)}</span><span class="aii-topic-levels">${levels.map((levelTotal, i) => `<i class="level-${i+1}" style="--level-fill:${questions.length ? Math.round(levelTotal / questions.length * 100) : 0}%"></i>`).join('')}</span><span class="aii-topic-level-labels"><span>L1 ${levels[0]}</span><span>L2 ${levels[1]}</span><span>L3 ${levels[2]}</span><span>L4 ${levels[3]}</span></span></button>`;
      }).join('');
      return `<section class="aii-domain-group" style="--domain-color:${domain.color}"><div class="aii-domain-group-head"><button class="aii-domain-heading" type="button" data-domain-card="${domain.id}"><span class="aii-domain-icon"><svg class="i"><use href="#${domain.icon}"/></svg></span><span><b>${escapeHtml(domain.title)}</b><small>${escapeHtml(domain.text)}</small></span><span class="aii-domain-total">${count}<small>questions</small></span></button><span class="aii-domain-index">DOMAIN 0${index + 1}</span></div><div class="aii-topic-grid">${topicMarkup}</div></section>`;
    }).join('');
    grid.addEventListener('click', event => {
      const topic = event.target.closest('[data-topic-card]');
      const domainCard = event.target.closest('[data-domain-card]');
      if (!topic && !domainCard) return;
      const domainFilter = $('#domainFilter');
      const filter = $('#cardFilter');
      domainFilter.value = topic ? topic.dataset.topicDomain : domainCard.dataset.domainCard;
      filter.value = topic ? topic.dataset.topicCard : 'all';
      $('#questionSearch').value = '';
      $('#levelFilter').value = 'all';
      $('#roleFilter').value = 'all';
      currentRole = 'all';
      refreshDropdown(domainFilter);
      refreshDropdown(filter);
      refreshDropdown($('#levelFilter'));
      refreshDropdown($('#roleFilter'));
      if (topic?.dataset.topicCard === 'scenarios') {
        $('#scenarios').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      renderQuestionBank(true);
      $('#question-bank').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function questionCard(item) {
    const parts = splitAnswer(item.content);
    const icon = domainCards.find(domain => domain.id === item.domain) || domainCards[0];
    return `<article class="aii-question" data-qid="${escapeHtml(item.id)}" style="--domain-color:${icon.color}"><div class="aii-question-top"><span class="aii-domain-icon aii-question-icon"><svg class="i"><use href="#${icon.icon}"/></svg></span><span class="aii-question-domain">${escapeHtml(item.cardTitle)}</span><span class="aii-question-level">${escapeHtml(levelLabel(item.level))}</span><span class="aii-question-role">${item.minutes} min</span></div><div class="aii-prompt aii-prose">${renderMarkdown(parts.prompt, item.sourcePath)}</div><button class="aii-reveal" type="button" aria-expanded="false"><span>Try it first</span><b>Reveal complete answer ↓</b></button><div class="aii-answer aii-prose" hidden>${renderMarkdown(parts.answer, item.sourcePath)}${metadataPanel(item)}</div></article>`;
  }

  function renderQuestionBank(reset = false) {
    if (reset) questionPage = 1;
    const all = getVisibleQuestions();
    const grid = $('#questionGrid');
    if (!grid) return;
    $('#questionCount').textContent = `${all.length} of ${interviewData.questions.length} questions`;
    $('#emptyState').hidden = all.length > 0;
    const start = (questionPage - 1) * pageSize;
    grid.innerHTML = all.slice(0, start + pageSize).map(questionCard).join('');
    addMoreButton(grid, all.length, start + pageSize, () => { questionPage++; renderQuestionBank(); });
  }

  function addMoreButton(grid, total, shown, onClick) {
    const old = $('.aii-load-more', grid.parentElement);
    old?.remove();
    if (shown >= total) return;
    const button = document.createElement('button');
    button.className = 'aii-load-more';
    button.type = 'button';
    button.textContent = `Show ${Math.min(pageSize, total - shown)} more · ${total - shown} remaining`;
    button.addEventListener('click', onClick);
    grid.after(button);
  }

  function renderRoles() {
    const grid = $('#roleFilters');
    const filter = $('#roleFilter');
    if (!grid || !interviewData) return;
    const roles = interviewData.roles;
    grid.innerHTML = `<button class="aii-role${currentRole === 'all' ? ' on' : ''}" type="button" data-role="all"><span class="aii-role-mark" style="--role-color:#e7bd48">AI</span><span><b>All roles</b><small>Explore all seven role-specific paths</small></span><span class="aii-role-arrow">↗</span></button>` + roles.map((role, i) => `<button class="aii-role${currentRole === role.id ? ' on' : ''}" type="button" data-role="${escapeHtml(role.id)}"><span class="aii-role-mark" style="--role-color:${['#e6bb45','#5fb5a8','#b98ed6','#5ea7d5','#ea826e','#82a0e5','#dda853'][i]}">${escapeHtml(roleMarks[i] || 'AI')}</span><span><b>${escapeHtml(role.title)}</b><small>${escapeHtml(role.summary)} · ${role.count} cards</small></span><span class="aii-role-arrow">↗</span></button>`).join('');
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-role]');
      if (!button) return;
      currentRole = button.dataset.role;
      filter.value = currentRole;
      refreshDropdown(filter);
      if ($('#cardFilter')) { $('#cardFilter').value = 'all'; refreshDropdown($('#cardFilter')); }
      $$('.aii-role', grid).forEach(item => item.classList.toggle('on', item === button));
      renderQuestionBank(true);
      $('#question-bank').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    filter.innerHTML = '<option value="all">All role paths</option>' + roles.map(role => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.title)}</option>`).join('');
    enhanceDropdown(filter);
    refreshDropdown(filter);
  }

  function renderLoops() {
    const grid = $('#loopGrid');
    if (!grid || !interviewData) return;
    const loops = interviewData.loops || [];
    $('#loopCount').textContent = `${loops.length} role loop${loops.length === 1 ? '' : 's'}`;
    $('#interview-loops').hidden = loops.length === 0;
    grid.innerHTML = loops.map(loop => {
      const role = interviewData.roles.find(entry => entry.id === loop.id);
      return `<article class="aii-loop-card"><div class="aii-question-top"><span class="aii-question-domain">${escapeHtml(role?.title || loop.id)}</span><span class="aii-question-level">${loop.minutes} min total</span></div><h3>${escapeHtml(loop.title)}</h3><div class="aii-prose">${renderMarkdown(loop.content, loop.sourcePath)}</div></article>`;
    }).join('');
  }

  function getVisibleScenarios() {
    const query = ($('#scenarioSearch')?.value || '').trim().toLowerCase();
    const level = $('#scenarioLevel')?.value || 'all';
    return (interviewData?.scenarios || []).filter(item => (level === 'all' || String(item.level) === level) && (!query || item._search.includes(query)));
  }

  function scenarioCard(item) {
    const files = item.files.length ? item.files : [{ name: 'README.md', sourcePath: item.sourcePath, text: '' }];
    return `<article class="aii-question aii-scenario-card" data-sid="${escapeHtml(item.id)}" style="--domain-color:#e38d72"><div class="aii-question-top"><span class="aii-domain-icon aii-question-icon"><svg class="i"><use href="#i-flame"/></svg></span><span class="aii-question-domain">INCIDENT · ${escapeHtml(files.length)} evidence files</span><span class="aii-question-level">${escapeHtml(levelLabel(item.level))}</span><span class="aii-question-role">${item.minutes} min</span></div><h3>${escapeHtml(item.title)}</h3><button class="aii-reveal" type="button" aria-expanded="false"><span>Read the full incident</span><b>Open evidence &amp; walkthrough ↓</b></button><div class="aii-answer" hidden>${metadataPanel(item,true)}<div class="aii-file-tabs" role="tablist" aria-label="Incident evidence">${files.map((file, i) => `<button class="aii-file-tab${i === 0 ? ' on' : ''}" type="button" data-file="${i}">${escapeHtml(file.name)}</button>`).join('')}</div><div class="aii-scenario-file aii-prose"></div></div></article>`;
  }

  function renderScenarios(reset = false) {
    if (reset) scenarioPage = 1;
    const all = getVisibleScenarios();
    const grid = $('#scenarioGrid');
    if (!grid) return;
    $('#scenarioCount').textContent = `${all.length} of ${interviewData.scenarios.length} scenarios`;
    $('#scenarioEmpty').hidden = all.length > 0;
    const start = (scenarioPage - 1) * pageSize;
    grid.innerHTML = all.slice(0, start + pageSize).map(scenarioCard).join('');
    addMoreButton(grid, all.length, start + pageSize, () => { scenarioPage++; renderScenarios(); });
  }

  function setupContentInteractions() {
    document.addEventListener('click', event => {
      const reveal = event.target.closest('.aii-reveal');
      if (reveal) {
        const answer = $('.aii-answer', reveal.parentElement);
        const open = reveal.getAttribute('aria-expanded') !== 'true';
        reveal.setAttribute('aria-expanded', String(open));
        answer.hidden = !open;
        reveal.querySelector('b').textContent = open ? 'Hide answer ↑' : 'Reveal complete answer ↓';
        return;
      }
      const phaseButton = event.target.closest('[data-phase]');
      if (phaseButton) {
        const lessonId = phaseButton.dataset.catalogLesson || null;
        openPhase(phaseButton.dataset.phase, lessonId).then(() => {
          if (lessonId) $('#phaseReader')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }
      const sourceLink = event.target.closest('[data-source-href]');
      if (sourceLink) {
        event.preventDefault();
        const resolved = sourcePathJoin(sourceLink.dataset.sourceBase, sourceLink.dataset.sourceHref);
        const questionPath = resolved.match(/^interviews\/questions\/([^/]+)\/([^/]+)(?:\.md)?$/);
        if (questionPath && interviewData && $('#questionGrid')) {
          const cardId = questionPath[1];
          const questionId = questionPath[2];
          $('#cardFilter').value = cardId;
          const target = interviewData.questions.find(item => item.id === questionId);
          $('#questionSearch').value = questionId.toLowerCase() === 'readme' ? '' : (target ? target.title : questionId.replaceAll('-', ' '));
          renderQuestionBank(true);
          $('#question-bank').scrollIntoView({ behavior: 'smooth' });
          return;
        }
        const scenarioPath = resolved.match(/^interviews\/scenarios\/([^/]+)/);
        if (scenarioPath && interviewData && $('#scenarioGrid')) {
          const target = interviewData.scenarios.find(item => item.id === scenarioPath[1]);
          if (target) {
            $('#scenarioSearch').value = target.title;
            renderScenarios(true);
            $('#scenarios').scrollIntoView({ behavior: 'smooth' });
          }
          return;
        }
        const index = app.catalog?.lessonIndex.find(item => resolved === item.sourcePath || resolved.startsWith(`${item.sourcePath}/`) || item.sourcePath.startsWith(`${resolved}/`));
        if (index) { window.location.href = `aii-curriculum.html?phase=${encodeURIComponent(index.phase)}&lesson=${encodeURIComponent(index.id)}`; }
        else {
          const phase = app.catalog?.phases.find(item => resolved.startsWith(`phases/${item.id}`));
          if (phase) window.location.href = `aii-curriculum.html?phase=${encodeURIComponent(phase.id)}`;
        }
        return;
      }
      const scenario = event.target.closest('.aii-scenario-card');
      if (scenario && event.target.closest('.aii-file-tab')) {
        const button = event.target.closest('.aii-file-tab');
        const item = interviewData.scenarios.find(entry => entry.id === scenario.dataset.sid);
        if (!item) return;
        const file = item.files[Number(button.dataset.file)];
        $$('.aii-file-tab', scenario).forEach(tab => tab.classList.toggle('on', tab === button));
        $('.aii-scenario-file', scenario).innerHTML = /\.md$/i.test(file.name) ? renderMarkdown(file.text, file.sourcePath) : `<div class="aii-file-label">${escapeHtml(file.name)}</div><pre class="aii-code"><code>${escapeHtml(file.text)}</code></pre>`;
      }
    });
    document.addEventListener('click', event => {
      const card = event.target.closest('.aii-scenario-card');
      if (!card || event.target.closest('.aii-file-tab')) return;
      const reveal = event.target.closest('.aii-reveal');
      if (!reveal) return;
      const item = interviewData?.scenarios.find(entry => entry.id === card.dataset.sid);
      const answer = $('.aii-answer', card);
      if (answer && !answer.hidden && item) {
        const file = item.files[0];
        $('.aii-scenario-file', card).innerHTML = /\.md$/i.test(file.name) ? renderMarkdown(file.text, file.sourcePath) : `<pre class="aii-code"><code>${escapeHtml(file.text)}</code></pre>`;
      }
    });
  }

  function makePracticeRound() {
    const visible = getVisibleQuestions();
    const chosen = [...visible].sort(() => Math.random() - .5).slice(0, Math.min(5, visible.length));
    const live = $('#roundLive');
    if (!chosen.length) return;
    let position = 0;
    const draw = () => {
      const item = chosen[position];
      const parts = splitAnswer(item.content);
      live.innerHTML = `<div class="aii-round-top"><span>AI INTERVIEW PRACTICE</span><span>QUESTION ${position + 1} / ${chosen.length}</span></div><div class="aii-round-track"><i style="width:${((position + 1) / chosen.length) * 100}%"></i></div><div class="aii-round-question aii-prose">${renderMarkdown(parts.prompt, item.sourcePath)}</div><div class="aii-round-actions"><button type="button" data-show-answer>Reveal complete answer</button><button type="button" data-next-question>${position === chosen.length - 1 ? 'Finish round' : 'Next question →'}</button></div><div class="aii-round-answer aii-prose" hidden>${renderMarkdown(parts.answer, item.sourcePath)}</div>`;
      live.hidden = false;
      $('#roundIntro').hidden = true;
      $('[data-show-answer]', live).addEventListener('click', () => { $('.aii-round-answer', live).hidden = false; });
      $('[data-next-question]', live).addEventListener('click', () => {
        position++;
        if (position >= chosen.length) {
          live.innerHTML = `<div class="aii-round-done"><span class="aii-role-mark">✓</span><h3>Round complete.</h3><p>Review any question, then choose a new role or run another round.</p><button type="button" class="btn primary" id="restartRound">Start another round</button></div>`;
          $('#restartRound').addEventListener('click', () => { live.hidden = true; $('#roundIntro').hidden = false; makePracticeRound(); });
        } else draw();
      });
    };
    draw();
  }

  function setupFilters() {
    ['questionSearch', 'domainFilter', 'cardFilter', 'levelFilter', 'roleFilter'].forEach(id => {
      const control = $(`#${id}`);
      control?.addEventListener(id.includes('Search') ? 'input' : 'change', () => {
        if (id === 'roleFilter') currentRole = control.value;
        renderQuestionBank(true);
      });
    });
    ['scenarioSearch', 'scenarioLevel'].forEach(id => {
      const control = $(`#${id}`);
      control?.addEventListener(id.includes('Search') ? 'input' : 'change', () => renderScenarios(true));
    });
    $('#startRound')?.addEventListener('click', makePracticeRound);
    document.addEventListener('keydown', event => {
      if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { event.preventDefault(); ($('#projectSearch') || $('#catalogSearch') || $('#questionSearch'))?.focus(); }
    });
  }

  function installResourceMenu() {
    const nav = $('#nav');
    if (!nav) return;
    const links = [
      ['home','Home','i-home','#828fff','ai-interview.html'],
      ['curriculum','Lesson Catalog','i-layers','#36b5a0','aii-curriculum.html'],
      ['projects','Projects','i-briefcase','#d7a14b','aii-projects.html'],
      ['learning-paths','Learning Paths','i-route','#b98ed6','aii-learning-paths.html'],
      ['practice','Practice','i-code','#5ba6d7','aii-practice.html'],
      ['mock-practice','Mock Practice','i-mic','#e4b849','aii-mock-practice.html'],
      ['certifications','Certifications','i-trophy','#e87956','aii-certifications.html'],
      ['skills','Skills','i-spark','#b98ed6'],
      ['manuals','Manuals','i-doc','#5ba6d7'],
      ['roadmap','Roadmap','i-route','#46b89d'],
      ['cheatsheets','Cheat sheets','i-layers','#e4b849'],
      ['landscape','Landscape','i-compass','#e87956']
    ];
    const active = document.body.dataset.aiView;
    const pathFor = view => view === 'home' ? 'ai-interview.html' : `aii-${view}.html`;
    links.forEach(([view,label,icon,color,path]) => {
      path = path || pathFor(view);
      let a = [...nav.querySelectorAll('a')].find(item => item.getAttribute('href') === path);
      if (!a) {
        a = document.createElement('a');
        a.href = path;
        a.innerHTML = `<span class="ni"><svg class="i"><use href="#${icon}"/></svg></span><span class="nl">${label}</span>`;
        nav.append(a);
      }
      a.style.setProperty('--c',color);
      a.title = label;
      if (view === 'skills' || view === 'manuals' || view === 'roadmap' || view === 'cheatsheets' || view === 'landscape') a.dataset.resourceView = view;
      const isActive = active === view || (view === 'home' && active === 'ai-interview');
      if (isActive) { a.classList.add('on'); a.setAttribute('aria-current','page'); }
    });
  }

  async function init() {
    installResourceMenu();
    renderPhaseGrid();
    setupCatalogFilters();
    setupProjectFilters();
    renderHomeExtras();
    setupContentInteractions();
    setupFilters();
    enhanceDropdowns();
    const view = document.body.dataset.aiView;
    if (view === 'curriculum') {
      const params = new URLSearchParams(location.search);
      const phaseId = params.get('phase');
      if (phaseId && app.catalog?.phases.some(phase => phase.id === phaseId)) openPhase(phaseId, params.get('lesson'));
      return;
    }
    if (view === 'learning-paths') { renderLearningPaths(); return; }
    if (view === 'practice') {
      try { await addScript('data/ai-interview-content/practice.js'); renderPractice(); }
      catch (error) { $('#codingTaskGrid').innerHTML = `<div class="aii-empty">${escapeHtml(error.message)}</div>`; }
      return;
    }
    if (view === 'certifications') { renderCertifications(); return; }
    if (view !== 'mock-practice') return;
    try {
      await addScript('data/ai-interview-content/interviews.js');
      interviewData = app.interviews;
      interviewData.questions.forEach(item => { item._search = `${item.title} ${item.cardTitle} ${item.content}`.toLowerCase(); });
      interviewData.scenarios.forEach(item => { item._search = `${item.title} ${item.files.map(file => file.text).join(' ')}`.toLowerCase(); });
      const sourceGuide = $('#interviewSourceGuide');
      if (sourceGuide) sourceGuide.innerHTML = renderMarkdown(interviewData.guide, interviewData.guideSourcePath);
      const cardsGuide = $('#interviewCardGuides');
      if (cardsGuide) cardsGuide.innerHTML = interviewData.cardGuides.map(guide => {
        const card = interviewData.cards[guide.id] || { title: guide.id.replaceAll('-', ' ') };
        return `<details class="aii-card-guide"><summary>${escapeHtml(card.title)}</summary><div class="aii-prose">${renderMarkdown(guide.content, guide.sourcePath)}</div></details>`;
      }).join('');
      const scenarioGuide = $('#scenarioSourceGuide');
      if (scenarioGuide) scenarioGuide.innerHTML = renderMarkdown(interviewData.scenarioGuide, 'interviews/scenarios/README.md');
      const requestedRole = new URLSearchParams(location.search).get('role');
      if (requestedRole && interviewData.roles.some(role => role.id === requestedRole)) currentRole = requestedRole;
      renderRoles();
      renderDomainCards();
      renderLoops();
      renderQuestionBank(true);
      renderScenarios(true);
      $('#aiiLoading')?.remove();
    } catch (error) {
      $('#questionGrid').innerHTML = `<div class="aii-empty">${escapeHtml(error.message)} The bundled content is stored locally in this project.</div>`;
    }
  }

  init();
})();
