(function(){
  'use strict';
  var list=window.TechnoLearningCourses||[],root=document.getElementById('courseRoot');
  var params=new URLSearchParams(location.search),slug=params.get('track')||'foundations';
  var course=list.find(function(x){return x.slug===slug})||list[0];
  var lessons=course.lessonData||course.units.map(function(title,i){return {title:title,position:i+1,minutes:5,description:'',difficulty:'',sections:[],keyIdeas:[],practice:[]}});
  var current=Math.max(0,Math.min(lessons.length-1,parseInt(params.get('lesson')||'0',10)||0)),done={},articles=window.TechnoLearningArticles||{};
  try{done=JSON.parse(localStorage.getItem('techno-learning-progress')||'{}')}catch(e){}
  if(!Array.isArray(done[course.slug]))done[course.slug]=[];
  var esc=function(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var icon=function(n,cls){return '<svg class="i'+(cls?' '+cls:'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'};
  function persist(){try{localStorage.setItem('techno-learning-progress',JSON.stringify(done));localStorage.setItem('techno-learning-started',JSON.stringify(Object.keys(done).reduce(function(o,k){o[k]=done[k].length>0||k===course.slug;return o},{})));localStorage.setItem('techno-learning-last',JSON.stringify({track:course.slug,lesson:current}))}catch(e){}}
  function progress(){return lessons.length?Math.round(done[course.slug].length/lessons.length*100):0}
  function loadArticles(callback){
    if(articles&&Object.keys(articles).length){callback();return}
    var script=document.createElement('script');script.src='data/learning-content/'+encodeURIComponent(course.slug)+'.js?v=full-lessons-20261207';
    script.onload=function(){articles=window.TechnoLearningArticles||{};callback()};
    script.onerror=function(){articles={};callback()};document.head.appendChild(script);
  }
  function wireArticle(){
    root.querySelectorAll('.code-tabs').forEach(function(group){
      var tabs=group.querySelectorAll('[role="tab"]'),panels=group.querySelectorAll(':scope > [role="tabpanel"]');
      tabs.forEach(function(tab,index){tab.addEventListener('click',function(){tabs.forEach(function(t,i){t.setAttribute('aria-selected',String(i===index));t.dataset.active=String(i===index)});panels.forEach(function(p,i){if(i===index)p.removeAttribute('hidden');else p.setAttribute('hidden','')})})});
      group.querySelectorAll('.copy-btn').forEach(function(btn){btn.addEventListener('click',function(){var pre=btn.parentElement.querySelector('pre'),code=pre?pre.innerText:'';if(!code)return;var doneCopy=function(){btn.dataset.copied='true';btn.setAttribute('aria-label','Code copied');window.setTimeout(function(){btn.dataset.copied='false';btn.setAttribute('aria-label','Copy code')},1200)};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code).then(doneCopy).catch(function(){fallbackCopy(code,doneCopy)});else fallbackCopy(code,doneCopy)})});
    });
    root.querySelectorAll('.viz').forEach(function(viz){
      var cells=Array.prototype.slice.call(viz.querySelectorAll('.cellrow-cell')),message=viz.querySelector('.viz-message'),counter=viz.querySelector('.viz-count'),range=viz.querySelector('input[type="range"]'),buttons=viz.querySelectorAll('.viz-btn'),step=0,timer=null,total=Math.max(1,Math.ceil(cells.length/2));
      function drawStep(){if(cells.length){cells.forEach(function(c){c.classList.remove('is-hl')});var left=step%cells.length,right=(cells.length-1-step%cells.length);cells[left].classList.add('is-hl');if(cells[right])cells[right].classList.add('is-hl')}if(counter)counter.textContent=(step+1)+' / '+(range?Number(range.max||total)+1:total);if(range)range.value=String(step);if(message&&cells.length>1)message.textContent='Step '+(step+1)+' of '+total+': compare the marked values, then move the pointer that can safely discard candidates.'}
      if(range)range.addEventListener('input',function(){step=Number(range.value)||0;drawStep()});
      buttons.forEach(function(btn){btn.addEventListener('click',function(){var label=(btn.getAttribute('aria-label')||'').toLowerCase();if(label==='reset'){step=0;if(timer){clearInterval(timer);timer=null}drawStep();return}if(label==='play'||label==='pause'){if(timer){clearInterval(timer);timer=null;btn.setAttribute('aria-label','Play')}else{btn.setAttribute('aria-label','Pause');timer=setInterval(function(){step=(step+1)%total;drawStep()},1100)}return}if(timer){clearInterval(timer);timer=null}step=(step+(label.indexOf('previous')>=0?-1:1)+total)%total;drawStep()})});
    });
  }
  function fallbackCopy(text,doneCopy){var area=document.createElement('textarea');area.value=text;area.style.position='fixed';area.style.opacity='0';document.body.appendChild(area);area.select();try{document.execCommand('copy');doneCopy()}finally{area.remove()}}
  function draw(){
    var lesson=lessons[current],article=articles[lesson.slug]||{},p=progress(),isDone=done[course.slug].indexOf(current)>=0;
    var body=article.html||'<div class="lesson-unavailable"><p>The detailed content for this lesson is not available in the local bundle yet. The topic outline is included in this track.</p></div>';
    body=body.replace(/<div\b[^>]*class="lesson-complete"[^>]*>[\s\S]*?<\/div>/i,'').replace(/<nav\b[^>]*class="pager"[^>]*>[\s\S]*?<\/nav>/i,'');
    if(!/class="qa-q"/.test(body))body+='<section class="interview-box techno-understanding"><div class="interview-head">Check your understanding</div><details class="qa" open><summary><span class="qa-badge">Q</span><span class="qa-q">'+esc(lesson.question||('How would you explain '+lesson.title+' with a concrete example?'))+'</span><span class="diff-pill">practice</span></summary><div class="qa-a"><p>'+esc(lesson.explanation||('Explain the core idea of '+lesson.title+', trace a small example, and mention a boundary case.'))+'</p></div></details></section>';
    body=body.replace(/<a\b[^>]*href=(['"])(?:https?:)?\/\/[^'"]+\1[^>]*>([\s\S]*?)<\/a>/gi,'<span class="learning-inline-reference">$2</span>');
    body=body.replace(/Interview questions/gi,'Check your understanding').replace(/Interview Q&amp;A/gi,'Check your understanding');
    body=body.replace(/href=(['"])\/([^'\"]+)\1/g,function(full,quote,path){
      var parts=path.split('/').filter(Boolean),targetTrack=parts[0],targetSlug=parts.slice(1).join('/');
      var targetCourse=list.find(function(c){return c.slug===targetTrack});
      if(targetCourse&&targetSlug){var targetIndex=targetCourse.lessonData.findIndex(function(x){return x.slug===targetSlug});if(targetIndex>=0)return 'href='+quote+'learning-track.html?track='+encodeURIComponent(targetTrack)+'&lesson='+targetIndex+quote}
      if(targetCourse)return 'href='+quote+'learning-track.html?track='+encodeURIComponent(targetTrack)+'&lesson=0'+quote;
      return 'href='+quote+'#'+quote;
    });
    document.title=lesson.title+' · '+course.name+' · Techno Learning';
    root.innerHTML='<div class="course-crumb"><a href="learning.html">Learning</a><span>/</span><a href="learning.html#tracks">'+esc(course.group)+'</a><span>/</span><span>'+esc(course.name)+'</span></div>'+ 
      '<section class="course-hero"><div class="course-icon">'+icon(course.icon,'lg')+'</div><div class="course-heading"><span class="eyebrow">'+esc(course.group.toUpperCase())+' · LEARNING TRACK</span><h1>'+esc(course.name)+'</h1><p>'+esc(course.description)+'</p><div class="course-meta"><span>'+lessons.length.toLocaleString()+' lessons</span><i></i><span>Lesson '+(current+1)+' of '+lessons.length+'</span></div></div><div class="course-progress"><div class="progress-label"><span>Your progress</span><b>'+p+'%</b></div><div class="progress-rail"><i style="width:'+p+'%"></i></div><small>'+done[course.slug].length+' of '+lessons.length+' lessons complete</small></div></section>'+ 
      '<div class="course-layout"><aside class="unit-sidebar"><div class="unit-sidebar-head"><span class="eyebrow">COURSE CONTENT</span><b>'+lessons.length+' lessons</b></div><div class="unit-list">'+lessons.map(function(u,i){return '<button type="button" class="unit-link'+(i===current?' on':'')+(done[course.slug].indexOf(i)>=0?' done':'')+'" data-unit="'+i+'"><span class="unit-num">'+(done[course.slug].indexOf(i)>=0?icon('check','sm'):String(i+1).padStart(2,'0'))+'</span><span class="unit-title">'+esc(u.title)+'</span><span class="unit-time">'+(u.minutes||5)+'m</span></button>'}).join('')+'</div><div class="unit-sidebar-foot"><span class="eyebrow">KEEP GOING</span><p>Short sessions add up. Your progress stays on this device.</p></div></aside>'+ 
      '<article class="lesson-panel"><header class="source-lesson-head"><h2>'+esc(lesson.title)+'</h2><p class="source-lesson-desc">'+esc(lesson.description||'')+'</p><div class="source-lesson-meta">'+(lesson.difficulty?'<span class="source-difficulty">'+esc(lesson.difficulty)+'</span>':'')+'<span>'+esc(String(lesson.minutes||5))+' min read</span><span>Lesson '+(lesson.position||current+1)+' of '+lessons.length+'</span><span class="source-meta-learning">Learning guide</span></div></header><div class="lesson-source-content"><div class="lesson-prose">'+body+'</div></div><div class="lesson-actions"><button type="button" class="btn complete-btn'+(isDone?' complete':'')+'" data-complete>'+icon('check','sm')+(isDone?'Completed':'Mark as complete')+'</button>'+(current<lessons.length-1?'<button type="button" class="btn learn-primary next-btn" data-next>Next lesson '+icon('arrow','sm')+'</button>':'<a class="btn learn-primary next-btn" href="learning.html#tracks">Track complete · All tracks '+icon('arrow','sm')+'</a>')+'</div><nav class="lesson-pager" aria-label="Lesson navigation">'+(current>0?'<button class="text-link" type="button" data-prev>← Previous lesson</button>':'<span></span>')+'<span>'+String(current+1).padStart(3,'0')+' / '+String(lessons.length).padStart(3,'0')+'</span>'+(current<lessons.length-1?'<button class="text-link" type="button" data-next>Next lesson →</button>':'')+'</nav></article></div>';
    root.querySelectorAll('[data-unit]').forEach(function(b){b.addEventListener('click',function(){current=Number(b.dataset.unit);syncUrl();draw();root.querySelector('.lesson-panel').scrollIntoView({behavior:'smooth',block:'start'})})});
    root.querySelector('[data-complete]').addEventListener('click',function(){var ix=done[course.slug].indexOf(current);if(ix<0)done[course.slug].push(current);else done[course.slug].splice(ix,1);persist();draw()});
    root.querySelectorAll('[data-next]').forEach(function(b){b.addEventListener('click',function(){current=Math.min(current+1,lessons.length-1);syncUrl();draw();window.scrollTo({top:0,behavior:'smooth'})})});
    var prev=root.querySelector('[data-prev]');if(prev)prev.addEventListener('click',function(){current=Math.max(0,current-1);syncUrl();draw();window.scrollTo({top:0,behavior:'smooth'})});
    wireArticle();persist();
  }
  function syncUrl(){history.replaceState(null,'','learning-track.html?track='+encodeURIComponent(course.slug)+'&lesson='+current)}
  loadArticles(draw);
})();
