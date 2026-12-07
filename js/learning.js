(function(){
  'use strict';
  var courses=window.TechnoLearningCourses||[],groups=[];
  courses.forEach(function(c){var g=groups.find(function(x){return x.name===c.group});if(!g){g={name:c.group,items:[]};groups.push(g)}g.items.push(c)});
  var pathGroups={foundations:['Start here','Core CS','Theory'],backend:['Interview prep','Systems','Languages & runtimes','Web & cloud'],systems:['Systems','Web & cloud']};
  var filters=document.getElementById('trackFilters'),catalog=document.getElementById('trackCatalog'),search=document.getElementById('learnSearch'),count=document.getElementById('trackCount'),empty=document.getElementById('noTracks');
  var selected='All tracks',started={};
  try{started=JSON.parse(localStorage.getItem('techno-learning-started')||'{}')}catch(e){}
  var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var total=courses.length;
  filters.innerHTML='<button type="button" class="on" data-group="All tracks">All tracks <span>'+total+'</span></button>'+groups.map(function(g){return '<button type="button" data-group="'+esc(g.name)+'">'+esc(g.name)+' <span>'+g.items.length+'</span></button>'}).join('');
  function render(){
    var q=search.value.trim().toLowerCase(),shown=0;
    catalog.innerHTML=groups.map(function(g){
      if(selected!=='All tracks'&&((pathGroups[selected]&&pathGroups[selected].indexOf(g.name)<0)||(!pathGroups[selected]&&selected!==g.name)))return '';
      var items=g.items.filter(function(x){return !q||x.name.toLowerCase().indexOf(q)>=0||g.name.toLowerCase().indexOf(q)>=0||x.description.toLowerCase().indexOf(q)>=0});
      if(!items.length)return '';
      shown+=items.length;
      return '<section class="track-group"><h3 class="track-group-head">'+esc(g.name)+'</h3><div class="track-grid">'+items.map(function(x){var done=!!started[x.slug];return '<a class="track-card'+(done?' started':'')+'" href="learning-track.html?track='+encodeURIComponent(x.slug)+'" data-track="'+x.slug+'"><span class="track-mark">'+(done?'✓':'<svg class="i sm"><use href="#i-'+x.icon+'"/></svg>')+'</span><span class="track-info"><strong>'+esc(x.name)+'</strong><small>'+x.lessons+' lessons · original notes & practice'+(done?' · in your learning':'')+'</small></span><span class="track-open" aria-hidden="true">→</span></a>'}).join('')+'</div></section>';
    }).join('');
    count.textContent=shown+' track'+(shown===1?'':'s');empty.hidden=shown>0;
  }
  search.addEventListener('input',render);
  catalog.addEventListener('click',function(e){var a=e.target.closest('a[data-track]');if(!a)return;started[a.dataset.track]=true;try{localStorage.setItem('techno-learning-started',JSON.stringify(started))}catch(err){}});
  document.addEventListener('keydown',function(e){if((e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))&&!e.altKey){var el=document.activeElement;if(el&&/INPUT|TEXTAREA/.test(el.tagName))return;e.preventDefault();search.focus()}});
  var params=new URLSearchParams(location.search),path=params.get('path');
  if(path&&pathGroups[path]){filters.insertAdjacentHTML('afterbegin','<button type="button" data-group="'+path+'" class="on">'+({foundations:'Foundations path',backend:'Backend path',systems:'Systems path'}[path])+'</button>');selected=path;}
  filters.addEventListener('click',function(e){var b=e.target.closest('button[data-group]');if(!b)return;selected=b.dataset.group;filters.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b)});render()});
  try{var last=JSON.parse(localStorage.getItem('techno-learning-last')||'null');if(last){var lc=courses.find(function(c){return c.slug===last.track});if(lc){var ix=Math.max(0,Math.min(lc.units.length-1,Number(last.lesson)||0));document.getElementById('continueTitle').textContent=lc.units[ix];document.getElementById('continueMeta').innerHTML=esc(lc.name)+' <span>·</span> Lesson '+(ix+1)+' of '+lc.lessons;document.getElementById('continueLink').href='learning-track.html?track='+encodeURIComponent(lc.slug)+'&lesson='+ix}}}catch(e){}
  render();
})();
