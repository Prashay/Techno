(() => {
  'use strict';
  const $ = (q, root=document) => root.querySelector(q);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const use = name => `<svg class="i"><use href="#${name}"/></svg>`;
  const data = window.TechnoAII?.resources || {};
  const page = document.body.dataset.aiView;
  const search = $('#resourceSearch');
  const filter = $('#resourceFilter');
  const grid = $('#resourceGrid');
  const stats = $('#resourceStats');

  function skillView() {
    const items = data.skills || [];
    const groups = [...new Set(items.map(x => x.group))];
    if (filter) filter.innerHTML = '<option value="all">All skill groups</option>' + groups.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    const query = (search?.value || '').toLowerCase(); const selected = filter?.value || 'all';
    const shown = items.filter(x => (selected === 'all' || x.group === selected) && `${x.name} ${x.description} ${x.group} ${x.say}`.toLowerCase().includes(query));
    stats.innerHTML = `<span><b>${items.length}</b> maintained skills</span><span><b>7</b> work groups</span><span><b>1</b> portable skill format</span><button class="aii-download-button" type="button" data-download-skills>Download skill data · JSON</button>`;
    grid.innerHTML = shown.map(x => `<article class="aii-resource-card" style="--resource-color:#b98ed6"><div class="aii-resource-card-head"><span class="aii-resource-icon">${use(x.icon)}</span><span class="aii-resource-group">${esc(x.group)}</span><span class="aii-resource-version">v${esc(x.version)}</span></div><h2>/${esc(x.name)}</h2><p>${esc(x.description)}</p><div class="aii-resource-meta"><span><b>Try saying</b>${esc(x.say)}</span><span><b>Writes or returns</b>${esc(x.writes)}</span></div><div class="aii-resource-actions"><code>/ ${esc(x.name)}</code><a class="aii-download-link" href="data/ai-interview-content/skills/${encodeURIComponent(x.name)}/SKILL.md" download="${esc(x.name)}-SKILL.md">Download SKILL.md</a><button type="button" data-copy="npx skills add rohitg00/ai-engineering-from-scratch --skill ${esc(x.name)}">Copy install command</button></div></article>`).join('');
    if (!shown.length) grid.innerHTML = '<div class="aii-empty">No skills match this search.</div>';
  }

  function manualView() {
    const items = data.manuals || []; const query = (search?.value || '').toLowerCase();
    const manualFiles = {
      'A2A 101':{id:'a2a-101',pdf:'aiefs-manual-a2a-101.pdf'},
      'Agent Substrate 101':{id:'agent-substrate-101',pdf:'aiefs-manual-agent-substrate-101.pdf'},
      'Docker Sandboxes and Docker Agent 101':{id:'docker-sandboxes-101',pdf:'aiefs-manual-docker-sandboxes-101.pdf'},
      'LangChain 101':{id:'langchain-101',pdf:'aiefs-manual-langchain-101.pdf'},
      'Miles 101':{id:'miles-101',pdf:'aiefs-manual-miles-101.pdf'},
      'Reverse Engineering 101':{id:'reverse-engineering-101',pdf:'aiefs-manual-reverse-engineering-101.pdf'},
      'SGLang 101':{id:'sglang-101',pdf:'aiefs-manual-sglang-101.pdf'},
      'vLLM 101':{id:'vllm-101',pdf:'aiefs-manual-vllm-101.pdf'}
    };
    const shown = items.filter(x => `${x.title} ${x.product} ${x.description} ${x.topics}`.toLowerCase().includes(query));
    stats.innerHTML = `<span><b>${items.length}</b> technical manuals</span><span><b>${items.reduce((a,x)=>a+x.parts,0)}</b> parts</span><span><b>${items.reduce((a,x)=>a+x.figures,0)}</b> figures</span>`;
    grid.innerHTML = shown.map((x,i) => {const file=manualFiles[x.title];return `<details class="aii-resource-card aii-manual-card" style="--resource-color:${['#58b6db','#46c7ad','#e87956','#b98ed6','#e4b849','#8b9bff','#d7a14b','#79c68b'][i]}"><summary><span class="aii-resource-card-head"><span class="aii-resource-icon">${use(x.icon)}</span><span class="aii-resource-group">${esc(x.product)}</span><span class="aii-resource-index">${String(i+1).padStart(2,'0')}</span></span><h2>${esc(x.title)}</h2><p>${esc(x.description)}</p><figure class="aii-manual-visual"><img src="${esc(x.gif || x.image)}" alt="${esc(x.gif ? `${x.title} animated figure` : x.alt)}" loading="lazy"><figcaption>${x.gif ? 'Manual figure · GIF' : 'Manual figure'}</figcaption></figure><span class="aii-resource-metrics"><span>${x.parts} parts</span><span>${x.sections} sections</span><span>${x.figures} figures</span><span>Edition ${esc(x.edition)}</span></span><span class="aii-resource-expand">Explore contents <b>＋</b></span></summary><div class="aii-manual-actions"><a href="aii-manual-reader.html?manual=${encodeURIComponent(file.id)}">Read manual <span>↗</span></a><a href="data/ai-interview-content/manuals/pdf/${encodeURIComponent(file.pdf)}" download="${esc(file.pdf)}">Download PDF <span>↓</span></a></div><div class="aii-resource-expanded"><h3>Inside this manual</h3><p>${esc(x.topics)}</p><figure class="aii-manual-diagram"><img src="${esc(x.image)}" alt="${esc(x.alt)}" loading="lazy"><figcaption>Technical figure · ${esc(x.product)}</figcaption></figure><div class="aii-resource-note">Manual text, figures, and downloads are stored in this Techno project.</div></div></details>`}).join('');
    if (!shown.length) grid.innerHTML = '<div class="aii-empty">No manuals match this search.</div>';
  }

  function cheatsheetView() {
    const items = data.cheatGroups || []; const query = (search?.value || '').toLowerCase();
    const shown = items.filter(x => `${x.title} ${x.topics}`.toLowerCase().includes(query));
    stats.innerHTML = `<span><b>156</b> posters</span><span><b>61</b> concepts</span><span><b>43</b> commands &amp; APIs</span><span><b>28</b> comparisons</span><span><b>10</b> debugging guides</span><span><b>6</b> manuals · <b>8</b> projects</span>`;
    grid.innerHTML = shown.map((x,i) => `<details class="aii-resource-card aii-cheat-card" style="--resource-color:${x.color}"><summary><span class="aii-resource-card-head"><span class="aii-resource-icon">${use(x.icon)}</span><span class="aii-resource-group">TOPIC COLLECTION</span><span class="aii-resource-index">${String(i+1).padStart(2,'0')}</span></span><h2>${esc(x.title)}</h2><p>${esc(x.topics)}</p><span class="aii-resource-metrics"><span>${x.count} posters</span><span>Quick reference cards</span></span><span class="aii-resource-expand">View topic coverage <b>＋</b></span></summary><div class="aii-resource-expanded"><h3>${esc(x.title)} · ${x.count} posters</h3><p>${esc(x.topics)}</p><a class="aii-resource-local-link" href="aii-curriculum.html">Browse related lessons ${use('i-arrow')}</a></div></details>`).join('');
    if (!shown.length) grid.innerHTML = '<div class="aii-empty">No topic collections match this search.</div>';
  }

  function roadmapView() {
    const phases = window.TechnoAII?.catalog?.phases || []; const query = (search?.value || '').toLowerCase();
    const zones = [
      {title:'Foundations',note:'Set up, math, and core machine learning',start:0,end:4,color:'#8b9bff',icon:'i-layers'},
      {title:'Model systems',note:'Deep learning, vision, language, and generative models',start:5,end:9,color:'#58b6db',icon:'i-cpu'},
      {title:'LLM engineering',note:'LLMs, multimodal systems, tools, and agent engineering',start:10,end:14,color:'#b98ed6',icon:'i-network'},
      {title:'Autonomy and production',note:'Multi-agent systems, operations, safety, and capstones',start:15,end:19,color:'#e4b849',icon:'i-cloud'}
    ];
    const selected = phases.filter(x => `${x.title} ${x.id}`.toLowerCase().includes(query));
    stats.innerHTML = `<span><b>${phases.length}</b> connected phases</span><span><b>${phases.reduce((n,x)=>n+x.lessons,0)}</b> lessons</span><span>Progress stays on this device</span>`;
    grid.innerHTML = zones.map((zone,zi) => {
      const items = selected.filter(x => Number(x.id.slice(0,2)) >= zone.start && Number(x.id.slice(0,2)) <= zone.end);
      if (!items.length) return '';
      return `<section class="aii-roadmap-zone" style="--resource-color:${zone.color}"><header><span class="aii-resource-icon">${use(zone.icon)}</span><div><small>ROADMAP ZONE 0${zi+1}</small><h2>${esc(zone.title)}</h2><p>${esc(zone.note)}</p></div></header><div class="aii-roadmap-cards">${items.map((x,i) => `<a class="aii-resource-card aii-phase-card" href="aii-curriculum.html?phase=${encodeURIComponent(x.id)}"><span class="aii-phase-no">${x.id.slice(0,2)}</span><span class="aii-phase-content"><small>${x.lessons} lessons · phase ${Number(x.id.slice(0,2))}</small><b>${esc(x.title.replace(/^Phase \d+:\s*/,''))}</b><em>Open the local phase catalog and explore its lesson sequence.</em></span>${use('i-arrow')}</a>`).join('')}</div></section>`;
    }).join('');
  }

  function landscapeView() {
    const items = data.landscape || []; const query = (search?.value || '').toLowerCase();
    const shown = items.filter(x => `${x.title} ${x.summary} ${x.samples.join(' ')}`.toLowerCase().includes(query));
    stats.innerHTML = `<span><b>1,036</b> tools in the reference map</span><span><b>56</b> categories</span><span><b>429</b> open source</span><span>Grouped by what each tool does</span>`;
    const logoSlugs = {Anthropic:'anthropic','Hugging Face':'huggingface',OpenAI:'openai',Qwen:'qwen',CoreWeave:'coreweave',RunPod:'runpod',Cursor:'cursor',Cline:'cline',Continue:'continue',Langfuse:'langfuse',Phoenix:'arize',Promptfoo:'promptfoo',Qdrant:'qdrant',Weaviate:'weaviate',Milvus:'milvus',LanceDB:'lancedb',Unstructured:'unstructured', 'Cohere Rerank':'cohere',LangGraph:'langchain',Mastra:'mastra',E2B:'e2b',Daytona:'daytona',MCP:'modelcontextprotocol',A2A:'google',Whisper:'openai','ElevenLabs':'elevenlabs',fal:'fal',Runway:'runway','Twelve Labs':'twelvelabs',Dify:'dify',n8n:'n8n',Zapier:'zapier','Open WebUI':'openwebui',Voiceflow:'voiceflow',Simular:'simular'};
    grid.innerHTML = shown.map((x,i) => `<article class="aii-resource-card aii-landscape-card" style="--resource-color:${x.color}"><div class="aii-resource-card-head"><span class="aii-resource-icon">${use(x.icon)}</span><span class="aii-resource-group">AI ENGINEERING LANDSCAPE</span><span class="aii-resource-index">${String(i+1).padStart(2,'0')}</span></div><h2>${esc(x.title)}</h2><p>${esc(x.summary)}</p><div class="aii-landscape-stats"><span><b>${x.categories}</b> categories</span><span><b>${x.tools}</b> tools</span></div><div class="aii-tool-logos">${x.samples.map(raw => {const name=raw.trim(),slug=logoSlugs[name];return `<span title="${esc(name)}" class="${slug?'has-logo':''}">${slug?`<img src="images/company-logos/${slug}.svg" alt="${esc(name)} logo" loading="lazy" onerror="this.remove();this.parentElement.classList.remove('has-logo')">`:''}<b>${esc(name.slice(0,2).toUpperCase())}</b><small>${esc(name)}</small></span>`}).join('')}</div><div class="aii-resource-note">Company and product marks are bundled with Techno; local initials remain as fallback.</div></article>`).join('');
    if (!shown.length) grid.innerHTML = '<div class="aii-empty">No landscape areas match this search.</div>';
  }

  const renderers = {skills:skillView,manuals:manualView,roadmap:roadmapView,cheatsheets:cheatsheetView,landscape:landscapeView};
  const draw = () => renderers[page]?.();
  search?.addEventListener('input', draw); filter?.addEventListener('change', draw);
  function downloadFile(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], {type}));
    const link = document.createElement('a'); link.href = url; link.download = filename; link.hidden = true;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  grid?.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.hasAttribute('data-download-skills')) {
      downloadFile('techno-ai-skills.json', JSON.stringify(data.skills || [], null, 2), 'application/json;charset=utf-8'); return;
    }
    if (!button.hasAttribute('data-copy')) return;
    navigator.clipboard?.writeText(button.dataset.copy).then(() => { button.textContent = 'Copied'; setTimeout(() => button.textContent = 'Copy install command', 1400); });
  });
  draw();
})();
