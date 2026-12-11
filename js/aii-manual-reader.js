(() => {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const use = id => `<svg class="i"><use href="#${id}"/></svg>`;
  const navItems = [
    ['Home','i-home','#828fff','ai-interview.html'],['Lesson Catalog','i-layers','#36b5a0','aii-curriculum.html'],['Projects','i-briefcase','#d7a14b','aii-projects.html'],['Learning Paths','i-route','#b98ed6','aii-learning-paths.html'],['Practice','i-code','#5ba6d7','aii-practice.html'],['Mock Practice','i-mic','#e4b849','aii-mock-practice.html'],['Certifications','i-trophy','#e87956','aii-certifications.html'],['Skills','i-spark','#b98ed6','aii-skills.html'],['Manuals','i-doc','#5ba6d7','aii-manuals.html'],['Roadmap','i-route','#46b89d','aii-roadmap.html'],['Cheat sheets','i-layers','#e4b849','aii-cheatsheets.html'],['Landscape','i-compass','#e87956','aii-landscape.html']
  ];
  const nav = document.querySelector('#nav');
  if (nav) nav.innerHTML = navItems.map(([label,icon,color,href]) => `<a href="${href}" class="${label==='Manuals'?'on':''}" style="--c:${color}" ${label==='Manuals'?'aria-current="page"':''}><span class="ni">${use(icon)}</span><span class="nl">${label}</span></a>`).join('');
  const manualMap = {
    'a2a-101':{title:'A2A 101',file:'a2a-101',pdf:'aiefs-manual-a2a-101.pdf'},
    'agent-substrate-101':{title:'Agent Substrate 101',file:'agent-substrate-101',pdf:'aiefs-manual-agent-substrate-101.pdf'},
    'docker-sandboxes-101':{title:'Docker Sandboxes and Docker Agent 101',file:'docker-sandboxes-101',pdf:'aiefs-manual-docker-sandboxes-101.pdf'},
    'langchain-101':{title:'LangChain 101',file:'langchain-101',pdf:'aiefs-manual-langchain-101.pdf'},
    'miles-101':{title:'Miles 101',file:'miles-101',pdf:'aiefs-manual-miles-101.pdf'},
    'reverse-engineering-101':{title:'Reverse Engineering 101',file:'reverse-engineering-101',pdf:'aiefs-manual-reverse-engineering-101.pdf'},
    'sglang-101':{title:'SGLang 101',file:'sglang-101',pdf:'aiefs-manual-sglang-101.pdf'},
    'vllm-101':{title:'vLLM 101',file:'vllm-101',pdf:'aiefs-manual-vllm-101.pdf'}
  };
  const diagramScenes = {
    'a2a-101':{title:'A2A task exchange',client:['planner','client agent · reads 3 cards'],lanes:[['test-runner','port 41241 · skill run-tests','task 954267b7','TASK_STATE_COMPLETED','summary.json · 13 passed','SendMessage'],['code-reviewer','port 41242 · review-diff','task 80bc7784','TASK_STATE_INPUT_REQUIRED','review.json · 1 finding','SendMessage · answer'],['deployer','port 41243 · skill deploy','task a31361b3','TASK_STATE_AUTH_REQUIRED','build live on staging','SendMessage · SubscribeToTask']],operator:'operator · approves gated deploys'},
    'agent-substrate-101':{title:'Agent Substrate task lifecycle',client:['planner','client agent · assigns work'],lanes:[['test-runner','remote worker · runs tests','task 31ac905e','TASK_STATE_WORKING','summary.json · test results','SendMessage'],['code-reviewer','remote worker · inspects diff','task 7bd19420','TASK_STATE_INPUT_REQUIRED','review.json · findings','ResumeActor'],['deployer','remote worker · stages release','task d45c2a17','TASK_STATE_COMPLETED','deployment · verified','SendMessage · ResumeActor']],operator:'operator · authorizes production actions'},
    'docker-sandboxes-101':{title:'Isolated agent execution',client:['coding agent','task planner · prepares inputs'],lanes:[['policy check','sandbox config · mounts and limits','run 9f2c4d01','POLICY_APPROVED','network and resource boundary','Create sandbox'],['build worker','isolated container · runs code','run 4b71a820','PROCESS_RUNNING','logs · exit code · artifacts','Execute task'],['reviewer','host-side verifier · checks output','run 83c02f6b','RESULT_ACCEPTED','approved files only','Collect artifacts']],operator:'host · protected from sandbox access'},
    'langchain-101':{title:'Agent execution and state',client:['user request','message · context · input'],lanes:[['agent model','create_agent · selects next action','run 05d10c82','MODEL_RESPONSE','tool call or final answer','Invoke model'],['tool runtime','middleware · validates action','run 7f8c24b1','TOOL_COMPLETED','tool output added to state','Call tool'],['graph runner','checkpoint · resumes workflow','run e311ad60','RUN_COMPLETED','final response · saved state','Continue graph']],operator:'human approval · interrupts continue with updated state'},
    'miles-101':{title:'GRPO training run',client:['training job','prompts · policy · config'],lanes:[['rollout workers','sample multiple completions','batch 1a7c9e30','ROLLOUTS_READY','candidate responses · token log','Generate'],['reward model','score and group candidates','batch 4de218c5','REWARDS_COMPUTED','rewards · normalized advantages','Score'],['policy trainer','apply GRPO update · checkpoint','step 8f03a471','UPDATE_COMPLETED','checkpoint · evaluation metrics','Optimize']],operator:'trainer · reviews metrics before scaling'},
    'reverse-engineering-101':{title:'Evidence-backed reverse engineering',client:['known binary','build · inputs · expected behavior'],lanes:[['static analyzer','strings · symbols · call graph','case 1920b6e1','ARTIFACT_MAPPED','function map · references','Inspect'],['analyst agent','tests a behavior hypothesis','case 52ea713d','HYPOTHESIS_REVIEW','trace · evidence links','Trace'],['rebuild runner','recreates and compares behavior','case c7204a8b','CLAIM_VERIFIED','reproducible proof · notes','Rebuild · prove']],operator:'reviewer · accepts claims with evidence'},
    'sglang-101':{title:'SGLang request path',client:['inference client','prompt · generation settings'],lanes:[['router','selects a healthy serving worker','req 326bd9a1','REQUEST_ROUTED','worker · queue position','Route'],['scheduler','packs prefill and decode work','req 91a47e22','BATCH_RUNNING','KV blocks · active tokens','Schedule'],['GPU worker','RadixAttention · streams tokens','req e84f50c7','STREAM_COMPLETED','generated tokens · usage','Generate · stream']],operator:'serving operator · monitors queue and cache'},
    'vllm-101':{title:'vLLM request lifecycle',client:['API client','prompt · sampling parameters'],lanes:[['API server','validate · tokenize · enqueue','req 72ac1980','REQUEST_QUEUED','request id · tokenized input','Submit'],['engine scheduler','budget tokens · allocate KV blocks','req b316e204','BATCH_RUNNING','paged cache · scheduled tokens','Schedule'],['GPU executor','prefill · decode · detokenize','req d58a3f91','RESPONSE_STREAMING','text · finish reason · usage','Generate · stream']],operator:'serving operator · tunes batch and memory limits'}
  };
  function renderDiagram(scene, color) {
    const lanes = scene.lanes.map(([agent, detail, task, state, output, action], index) => `<div class="aii-sequence-lane" style="--lane-index:${index}"><article class="aii-sequence-agent"><span>REMOTE AGENT · 0${index + 1}</span><strong>${esc(agent)}</strong><small>${esc(detail)}</small></article><div class="aii-sequence-wire"><b>${esc(action)}</b><i></i><span>›</span></div><article class="aii-sequence-task"><strong>${esc(task)}</strong><span class="aii-sequence-state">${esc(state)}</span><small>${esc(output)}</small></article></div>`).join('');
    return `<section class="aii-box-diagram aii-sequence-diagram" style="--resource-color:${color || '#5ba6d7'}" aria-label="${esc(scene.title)} animated diagram"><header class="aii-box-diagram-head"><div><span class="aii-diagram-label">SYSTEM DIAGRAM</span><h2>${esc(scene.title)}</h2></div><span class="aii-diagram-status">LIVE SEQUENCE <i></i></span></header><div class="aii-sequence-columns"><span>CLIENT AGENT</span><span>REMOTE AGENTS</span><span>TASK · STATE · OUTPUT</span></div><div class="aii-sequence-board"><article class="aii-sequence-client"><span>CLIENT AGENT</span><strong>${esc(scene.client[0])}</strong><small>${esc(scene.client[1])}</small></article><div class="aii-sequence-lanes">${lanes}</div></div><footer class="aii-sequence-operator"><span>APPROVAL GATE</span><strong>${esc(scene.operator)}</strong><i>↓</i></footer></section>`;
  }
  const id = new URLSearchParams(location.search).get('manual');
  const manual = manualMap[id];
  const host = document.querySelector('#manualReader');
  const data = window.TechnoAII?.resources?.manuals?.find(x => x.title === manual?.title);
  const pdf = document.querySelector('#readerPdf');
  if (!manual || !data) {
    host.innerHTML = '<div class="aii-empty">Choose a manual from the local catalog.</div>';
  } else {
    document.title = `${manual.title} · Techno Manual`;
    pdf.href = `data/ai-interview-content/manuals/pdf/${manual.pdf}`;
    host.innerHTML = `<header class="aii-manual-document-head" style="--resource-color:${data.color || '#5ba6d7'}"><div class="aii-resource-card-head"><span class="aii-resource-icon">${use(data.icon)}</span><span class="aii-resource-group">${esc(data.product)}</span><span class="aii-resource-version">Edition ${esc(data.edition)}</span></div><h1>${esc(manual.title)}</h1><p>${esc(data.description)}</p><div class="aii-manual-reader-meta"><span>${data.parts} parts</span><span>${data.sections} sections</span><span>${data.figures} figures</span><span>${esc(data.edition)}</span></div></header>${renderDiagram(diagramScenes[id], data.color)}<div id="manualContent" class="aii-manual-content"><div class="aii-loading"><span></span>Loading the local text…</div></div>`;
    const script = document.createElement('script');
    script.src = `data/ai-interview-content/manuals/${manual.file}.js`;
    script.onload = () => {
      const payload = window.TechnoAII?.manuals?.[id];
      const content = document.querySelector('#manualContent');
      if (payload?.markdown) content.innerHTML = renderMarkdown(payload.markdown, manual.file);
      else content.innerHTML = '<div class="aii-empty">The local manual text is not bundled yet.</div>';
    };
    script.onerror = () => { const content=document.querySelector('#manualContent'); if(content) content.innerHTML='<div class="aii-empty">This manual text is not available offline yet.</div>'; };
    document.body.append(script);
  }
  function inline(text) {
    let out = esc(text);
    out = out.replace(/`([^`]+)`/g,'<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/_([^_]+)_/g,'<em>$1</em>');
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label)=>label);
    return out;
  }
  function renderMarkdown(markdown, manualId) {
    const lines = String(markdown).replace(/^---\s*\n[\s\S]*?\n---\s*\n/,'').replace(/\r/g,'').split('\n');
    const html=[]; let paragraph=[], list='', code=null, table=[];
    const flushP=()=>{if(paragraph.length){html.push(`<p>${inline(paragraph.join(' '))}</p>`);paragraph=[];}};
    const flushL=()=>{if(list){html.push(`</${list}>`);list='';}};
    const flushT=()=>{if(!table.length)return;const rows=table.filter(x=>!/^\s*\|?\s*:?-{3,}/.test(x)).map(x=>x.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(y=>y.trim()));if(rows.length)html.push(`<div class="aii-table-scroll"><table><tbody>${rows.map((r,i)=>`<tr>${r.map(c=>i===0?`<th>${inline(c)}</th>`:`<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);table=[];};
    for(const line of lines){
      const fence=line.match(/^\s*```(.*)$/); if(fence){flushP();flushL();flushT();if(code===null)code={lang:fence[1].trim(),lines:[]};else{html.push(`<pre class="aii-code"><code>${esc(code.lines.join('\n'))}</code></pre>`);code=null;}continue;}
      if(code){code.lines.push(line);continue;}
      if(/^\s*\|.*\|\s*$/.test(line)){flushP();flushL();table.push(line);continue;} flushT();
      if(!line.trim()){flushP();flushL();continue;}
      const heading=line.match(/^(#{1,6})\s+(.+)$/); if(heading){flushP();flushL();const n=Math.min(heading[1].length+1,6);html.push(`<h${n}>${inline(heading[2].replace(/\s+#+\s*$/,''))}</h${n}>`);continue;}
      const img=line.match(/^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/); if(img){flushP();flushL();const src=img[2].replace(/^.*\//,'');html.push(`<figure class="aii-manual-inline-figure"><img loading="lazy" src="data/ai-interview-content/manuals/assets/${manualId}/${esc(src)}" alt="${esc(img[1])}"><figcaption>${esc(img[1])}</figcaption></figure>`);continue;}
      if(/^\s*>/.test(line)){flushP();flushL();html.push(`<blockquote>${inline(line.replace(/^\s*>\s?/,''))}</blockquote>`);continue;}
      const item=line.match(/^\s*(?:[-*+]\s+|(\d+)\.\s+)(.*)$/);if(item){flushP();const kind=item[1]?'ol':'ul';if(list!==kind){flushL();list=kind;html.push(`<${list}>`);}html.push(`<li>${inline(item[2])}</li>`);continue;}
      if(/^\s*---+\s*$/.test(line)){flushP();flushL();html.push('<hr>');continue;}
      flushL();paragraph.push(line.trim());
    }
    if(code)html.push(`<pre class="aii-code"><code>${esc(code.lines.join('\n'))}</code></pre>`);flushP();flushL();flushT();
    return html.join('');
  }
})();
