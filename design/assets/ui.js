// Тема и язык: хранятся в localStorage, без библиотек.
(function(){
  var r=document.documentElement, g=function(k,d){try{return localStorage.getItem(k)||d}catch(e){return d}}, s=function(k,v){try{localStorage.setItem(k,v)}catch(e){}};
  var theme=g('ng-theme',matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'), lang=g('ng-lang','ru');
  function apply(){
    r.dataset.theme=theme; r.lang=lang;
    document.querySelectorAll('[data-ru]').forEach(function(e){e.textContent=e.dataset[lang]||e.dataset.ru});
    document.querySelectorAll('[data-ph-ru]').forEach(function(e){e.placeholder=e.dataset[lang==='en'?'phEn':'phRu']});
    var b=document.getElementById('lang'); if(b) b.textContent=lang==='ru'?'EN':'RU';
  }
  apply();
  var cur=location.pathname.split('/').pop()||'index.html'; document.querySelectorAll('.links a,.mobile-menu a').forEach(function(a){if(a.getAttribute('href')===cur){a.classList.add('on');a.setAttribute('aria-current','page')}});
  document.addEventListener('click',function(e){
    var t=e.target.closest('[data-act]'); if(!t) return;
    if(t.dataset.act==='theme'){theme=theme==='dark'?'light':'dark';s('ng-theme',theme);apply()}
    if(t.dataset.act==='lang'){lang=lang==='ru'?'en':'ru';s('ng-lang',lang);apply()}
    if(t.dataset.act==='menu'){var m=document.getElementById('mm');m.classList.toggle('open');t.setAttribute('aria-expanded',m.classList.contains('open'))}
    if(t.dataset.act==='sub'){document.querySelectorAll('.subm').forEach(function(x){x.classList.remove('on')});t.classList.add('on')}
  });
})();

// ===== Motion: micro-interactions. No libraries; everything is skipped when the user asks for reduced motion. =====
(function(){
  var RM=matchMedia('(prefers-reduced-motion: reduce)'), FINE=matchMedia('(hover: hover) and (pointer: fine)');
  var still=function(){return RM.matches};
  var M=window.NGM={still:still};
  var EASE='cubic-bezier(.22,1,.36,1)', SPRING='cubic-bezier(.34,1.56,.64,1)';

  // 03 Number counter: counts from 0 (or the current number) up to `to`.
  M.count=function(el,to,dur){to=+to||0; if(still()){el.textContent=to;return}
    var from=+el.dataset.n||0, t0=performance.now(); dur=dur||900; el.dataset.n=to;
    (function f(t){var k=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-k,3); el.textContent=Math.round(from+(to-from)*e); if(k<1) requestAnimationFrame(f)})(t0)};

  // 10 FLIP: remember positions, change the DOM, then animate every element from its old place.
  M.flip=function(els,change){var r=new Map(); els.forEach(function(e){r.set(e,e.getBoundingClientRect())}); change();
    if(still()) return; els.forEach(function(e){var a=r.get(e), b=e.getBoundingClientRect(); if(!a) return; var dx=a.left-b.left, dy=a.top-b.top;
      if(dx||dy) e.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:420,easing:EASE})})};

  // 08 Expanding button: new content, width animates from old to new.
  M.expand=function(btn,html){var w0=btn.getBoundingClientRect().width; btn.innerHTML=html; if(still()) return;
    var w1=btn.getBoundingClientRect().width; if(Math.abs(w1-w0)<1) return;
    btn.animate([{width:w0+'px'},{width:w1+'px'}],{duration:380,easing:SPRING});
    var m=btn.querySelector('.more'); if(m) m.animate([{opacity:0,transform:'translateX(-6px)'},{opacity:1,transform:'none'}],{duration:300,delay:80,easing:EASE,fill:'backwards'})};
  M.label=function(btn,text){var w0=btn.getBoundingClientRect().width; btn.textContent=text; if(still()) return;
    var w1=btn.getBoundingClientRect().width; if(Math.abs(w1-w0)>1) btn.animate([{width:w0+'px'},{width:w1+'px'}],{duration:320,easing:EASE})};

  // 13 Animated undo: toast with a countdown; commit runs only if nobody pressed "Undo".
  M.undo=function(text,undoText,onUndo,onCommit,ms){ms=ms||5000; var t=document.getElementById('ng-undo');
    if(t&&t._commit) t._commit(); if(!t){t=document.createElement('div'); t.id='ng-undo'; t.setAttribute('role','status'); t.setAttribute('aria-live','polite'); document.body.appendChild(t)}
    t.textContent=''; var s=document.createElement('span'); s.textContent=text; var b=document.createElement('button'); b.type='button'; b.textContent=undoText; var bar=document.createElement('i');
    t.appendChild(s); t.appendChild(b); t.appendChild(bar); requestAnimationFrame(function(){t.classList.add('on')});
    var done=false, hide=function(){t.classList.remove('on'); t._commit=null};
    var bar_=still()?null:bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:ms,easing:'linear',fill:'forwards'});
    var timer=setTimeout(function(){t._commit()},ms);
    addEventListener('pagehide',function(){if(t._commit) t._commit()},{once:true});   // leaving the page = no undo
    t._commit=function(){if(done) return; done=true; clearTimeout(timer); hide(); onCommit()};
    b.onclick=function(){if(done) return; done=true; clearTimeout(timer); if(bar_) bar_.cancel(); hide(); onUndo()}};

  // Collapse an element to nothing (used before undo) and back.
  M.collapse=function(el,back){if(still()){el.hidden=!back;return Promise.resolve()}
    if(back){el.hidden=false; var h=el.getBoundingClientRect().height; return el.animate([{height:'0px',opacity:0,transform:'scale(.97)'},{height:h+'px',opacity:1,transform:'none'}],{duration:380,easing:EASE}).finished}
    var h0=el.getBoundingClientRect().height; el.style.overflow='hidden';
    return el.animate([{height:h0+'px',opacity:1},{height:'0px',opacity:0,marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px'}],{duration:340,easing:EASE}).finished.then(function(){el.hidden=true; el.style.overflow=''})};

  // 04 + 12 Expanding cards: <details> open/close with height animation that can be reversed mid-way.
  document.addEventListener('click',function(e){var s=e.target.closest('summary'); if(!s||still()) return; var d=s.parentElement; if(!d||d.tagName!=='DETAILS') return;
    if(e.target.closest('button,a,input,.drag')&&e.target.closest('button,a,input,.drag')!==s) return;
    e.preventDefault(); var cs=getComputedStyle(d), closedH=s.getBoundingClientRect().height+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth);
    var start=d.getBoundingClientRect().height, closing=d._anim?d._dir==='open':d.open;
    if(d._anim) d._anim.cancel(); d.style.overflow='hidden';
    if(!closing){d.open=true} var end=closing?closedH:(d.style.height='auto',d.scrollHeight+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth)); d.style.height='';
    d._dir=closing?'close':'open';
    d._anim=d.animate([{height:start+'px'},{height:end+'px'}],{duration:closing?300:420,easing:EASE});
    d._anim.onfinish=function(){d._anim=null; if(closing) d.open=false; d.style.overflow=''};
  });

  // 02 Tab indicator: a pill (phone tab bar) or a line (desktop menu) slides to the active item.
  function tabs(box,line){var links=[].slice.call(box.querySelectorAll('a')); if(!links.length) return; var on=box.querySelector('a.on,a[aria-current=page]');
    var ind=document.createElement('span'); ind.className='ind'; ind.setAttribute('aria-hidden','true'); box.insertBefore(ind,box.firstChild);
    var key='ng-tab-'+(line?'l':'t');
    function place(a,instant){if(!a||!a.offsetParent){ind.style.opacity=0;return} var br=box.getBoundingClientRect(), r=a.getBoundingClientRect();
      if(line){var tx=a.querySelector('span:last-child')||a, rr=tx.getBoundingClientRect(); r={left:rr.left,width:rr.width}}
      if(instant){ind.style.transition='none'} ind.style.opacity=1; ind.style.width=r.width+'px'; ind.style.transform='translateX('+(r.left-br.left)+'px)';
      if(instant){ind.getBoundingClientRect(); ind.style.transition=''}}
    var prev=null; try{prev=links[+sessionStorage.getItem(key)]}catch(e){}
    if(prev&&on&&prev!==on&&!still()){place(prev,true); requestAnimationFrame(function(){requestAnimationFrame(function(){place(on)})})} else place(on,true);
    links.forEach(function(a,i){a.addEventListener('click',function(){try{sessionStorage.setItem(key,on?links.indexOf(on):i)}catch(e){}})});
    if(line){box.addEventListener('mouseover',function(e){var a=e.target.closest('a'); if(a&&!a.hidden) place(a)}); box.addEventListener('mouseleave',function(){place(on)})}
    addEventListener('resize',function(){place(on,true)});
  }
  function boot(){document.querySelectorAll('.tabbar').forEach(function(b){tabs(b,false)}); document.querySelectorAll('header .links').forEach(function(b){tabs(b,true)})}
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();

  // 05 Magnetic buttons (first screen) and 06 spotlight on cards: mouse only.
  if(FINE.matches){
    document.addEventListener('pointermove',function(e){if(still()) return;
      var c=e.target.closest('.glass.hov'); if(c){var r=c.getBoundingClientRect(); c.style.setProperty('--mx',(e.clientX-r.left)+'px'); c.style.setProperty('--my',(e.clientY-r.top)+'px')}
      document.querySelectorAll('.hero .btn').forEach(function(b){var r=b.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2, dx=e.clientX-cx, dy=e.clientY-cy, d=Math.hypot(dx,dy), R=Math.max(r.width,r.height)*.9;
        b.style.translate=d<R?(dx*.28).toFixed(1)+'px '+(dy*.38).toFixed(1)+'px':''});
    },{passive:true});
  }
})();
