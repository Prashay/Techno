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
    host.innerHTML = `<header class="aii-manual-document-head" style="--resource-color:${data.color || '#5ba6d7'}"><div class="aii-resource-card-head"><span class="aii-resource-icon">${use(data.icon)}</span><span class="aii-resource-group">${esc(data.product)}</span><span class="aii-resource-version">Edition ${esc(data.edition)}</span></div><h1>${esc(manual.title)}</h1><p>${esc(data.description)}</p><div class="aii-manual-reader-meta"><span>${data.parts} parts</span><span>${data.sections} sections</span><span>${data.figures} figures</span><span>${esc(data.edition)}</span></div></header><figure class="aii-reader-plate"><img src="${esc(data.image)}" alt="${esc(data.alt)}"><figcaption>Manual figure · ${esc(data.product)}</figcaption></figure><div id="manualContent" class="aii-manual-content"><div class="aii-loading"><span></span>Loading the local text…</div></div>`;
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
