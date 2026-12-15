// Instructor cabinet and course editor. Rights are enforced by Row Level Security.
(function(){
  var NG=window.NG; if(!NG) return; var sb=NG.sb, q=new URLSearchParams(location.search);
  var en=function(){return document.documentElement.lang==='en'}, tr=function(a,b){return en()?b:a};
  var $=function(id){return document.getElementById(id)};
  var el=function(t,c,x){var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e};
  var ST={draft:['Черновик','Draft','b-mute'],pending:['На проверке','In review','b-warn'],published:['Опубликован','Published','b-good']};
  var CATS=[['IT','ИТ','IT'],['Math','Математика','Math'],['Exams','Экзамены','Exams'],['Language','Языки','Languages'],['Other','Другое','Other']];
  var LANGS=[['ru','Русский','Russian'],['en','English','English'],['ky','Кыргызча','Kyrgyz'],['other','Другой','Other']];
  function note(t,bad){var n=$('cst'); if(!n) return; n.textContent=t; n.style.color=bad?'var(--bad,#ff8a8a)':'inherit'}
  // Плавающее уведомление: видно на любом месте страницы (aria-live для скринридеров).
  function toast(t,bad){var n=document.getElementById('ng-toast'); if(!n){n=document.createElement('div'); n.id='ng-toast'; n.setAttribute('role','status'); n.setAttribute('aria-live','polite'); document.body.appendChild(n)}
    n.textContent=(bad?'✕ ':'✓ ')+t; n.className=(bad?'bad ':'')+'on'; clearTimeout(n._t); n._t=setTimeout(function(){n.className=bad?'bad':''},3500)}
  // Кнопка: «Сохраняю…» → «✓ Сохранено» / возврат при ошибке.
  var M=window.NGM||{}, set=function(b,t){M.label?M.label(b,t):b.textContent=t};
  function busy(b){var lbl=b.textContent; b.disabled=true; set(b,tr('Сохраняю…','Saving…')); b.classList.add('wait');
    return function(ok,keep){b.classList.remove('wait'); b.disabled=!!keep; if(ok){set(b,tr('✓ Сохранено','✓ Saved')); b.classList.add('done'); setTimeout(function(){set(b,lbl); b.classList.remove('done')},2200)} else set(b,lbl)}}
  // 10 + 11: modules can be dragged by the handle (or moved with arrow keys); the others make room with a FLIP animation.
  function reorderable(box,locked,save){
    var items=function(){return [].slice.call(box.children).filter(function(x){return x.tagName==='DETAILS'&&!x.hidden&&!x.dataset.gone})};
    var order=function(){return items().map(function(d){return d.dataset.id})};
    var flip=M.flip||function(e,f){f()};
    function moveTo(d,idx){var list=items(), others=list.filter(function(x){return x!==d}); flip(list,function(){box.insertBefore(d,others[idx]||null)})}
    box.addEventListener('pointerdown',function(e){var h=e.target.closest('.drag'); if(!h||locked||e.button>0) return; e.preventDefault(); e.stopPropagation();
      var d=h.closest('details'), before=order(), y0=e.clientY, top=d.offsetTop; d.classList.add('dragging'); try{h.setPointerCapture(e.pointerId)}catch(x){}
      function mv(ev){var dy=ev.clientY-y0; d.style.transform='translateY('+dy+'px)';
        var mid=top+dy+d.offsetHeight/2, others=items().filter(function(x){return x!==d}), idx=0;
        others.forEach(function(o){if(o.offsetTop+o.offsetHeight/2<mid) idx++});
        if(items().indexOf(d)!==idx){d.style.transform='none'; var t0=d.offsetTop; flip(others,function(){box.insertBefore(d,others[idx]||null)}); var t1=d.offsetTop; y0+=t1-t0; top=t1; d.style.transform='translateY('+(ev.clientY-y0)+'px)'}}
      function up(ev){h.removeEventListener('pointermove',mv); h.removeEventListener('pointerup',up); h.removeEventListener('pointercancel',up);
        var dy=ev.clientY-y0; d.classList.remove('dragging'); d.style.transform='';
        if(dy&&d.animate&&!(M.still&&M.still())) d.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
        if(order().join()!==before.join()) save(order(),before)}
      h.addEventListener('pointermove',mv); h.addEventListener('pointerup',up); h.addEventListener('pointercancel',up)});
    box.addEventListener('click',function(e){if(e.target.closest('.drag')) e.preventDefault()});   // the handle does not open the card
    var kt=null, kb=null;
    box.addEventListener('keydown',function(e){var h=e.target.closest('.drag'); if(!h||locked||(e.key!=='ArrowUp'&&e.key!=='ArrowDown')) return; e.preventDefault();
      var d=h.closest('details'), i=items().indexOf(d), j=i+(e.key==='ArrowUp'?-1:1); if(j<0||j>=items().length) return;
      if(!kb) kb=order(); moveTo(d,j); h.focus(); clearTimeout(kt); kt=setTimeout(function(){var b=kb; kb=null; if(order().join()!==b.join()) save(order(),b)},700)});
    return {items:items, restore:function(ids){var list=items(); flip(list,function(){ids.forEach(function(id){var d=box.querySelector('details[data-id="'+id+'"]'); if(d) box.appendChild(d)})})}};
  }
  function field(label,name,val,kind,max){
    var l=el('label'); l.appendChild(document.createTextNode(label));
    var i=el(kind==='area'?'textarea':'input'); i.name=name; i.maxLength=max||200; i.value=val||''; if(kind==='area') i.rows=6; l.appendChild(i); return l}
  function choice(label,name,opts,val){
    var l=el('label'); l.appendChild(document.createTextNode(label)); var s=el('select'); s.name=name;
    opts.forEach(function(o){var x=el('option',null,en()?o[2]:o[1]); x.value=o[0]; if(o[0]===val) x.selected=true; s.appendChild(x)}); l.appendChild(s); return l}
  function vals(f){var o={}; Array.prototype.forEach.call(f.elements,function(e){if(e.name) o[e.name]=e.value.trim()}); return o}
  function slug(t){return (t||'course').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'course'}
  function yt(u){var m=/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/.exec(u||''); return m&&m[1]}

  NG.onUser(function(u,role){
    if(role!=='instructor'&&role!=='admin'){location.replace('profile.html');return}
    if($('cab')){ $('cab').hidden=false; cabinet(u) }
    if($('ed')){ $('ed').hidden=false; editor(u,role) }
  });

  function cabinet(u){
    var nf=$('nf'); nf.appendChild(field(tr('Название (RU)','Title (RU)'),'title_ru','','text',120));
    nf.appendChild(field(tr('Название (EN)','Title (EN)'),'title_en','','text',120));
    nf.appendChild(choice(tr('Категория','Category'),'category',CATS,'IT')); nf.appendChild(choice(tr('Язык курса','Course language'),'language',LANGS,'ru'));
    var b=el('button','btn',tr('Создать курс','Create course')); b.type='submit'; nf.appendChild(b);
    $('newc').addEventListener('click',function(){nf.hidden=!nf.hidden});
    nf.addEventListener('submit',function(e){e.preventDefault(); var v=vals(nf);
      if(!v.title_ru&&!v.title_en){note(tr('Введите название.','Enter a title.'),1);return}
      b.disabled=true;
      sb.from('courses').insert({slug:slug(v.title_en||'course')+'-'+Math.random().toString(36).slice(2,7),owner_id:u.id,title_ru:v.title_ru||null,title_en:v.title_en||null,category:v.category,language:v.language,status:'draft'}).select('id').single().then(function(r){
        b.disabled=false; if(r.error){note(tr('Не удалось создать курс.','Could not create the course.'),1);return} location.href='edit.html?id='+r.data.id});
    });
    sb.from('courses').select('id,title_ru,title_en,status').eq('owner_id',u.id).order('created_at',{ascending:false}).then(function(r){
      var box=$('mine'); box.textContent='';
      if(r.error){note(tr('Не удалось загрузить курсы.','Could not load courses.'),1);return}
      if(!r.data.length) box.appendChild(el('p','muted',tr('У вас пока нет курсов. Нажмите «Создать курс».','You have no courses yet. Press “Create course”.')));
      r.data.forEach(function(c){var a=el('a','row'); a.href='edit.html?id='+c.id; a.style.textDecoration='none'; var g=el('div','grow'); g.appendChild(el('b',null,(en()?c.title_en||c.title_ru:c.title_ru||c.title_en)||'—')); a.appendChild(g);
        var s=ST[c.status]; a.appendChild(el('span','badge '+s[2],s[en()?1:0])); box.appendChild(a)});
    });
  }

  function editor(u,role){
    var id=q.get('id'), admin=role==='admin';
    Promise.all([sb.from('courses').select('*').eq('id',id).maybeSingle(),sb.from('modules').select('*').eq('course_id',id).order('position')]).then(function(r){
      var c=r[0].data; if(!c){note(tr('Курс не найден.','Course not found.'),1);return}
      var ms=r[1].data||[], locked=c.status==='published'&&!admin;
      var cf=$('cf'); cf.textContent='';
      [['title_ru',tr('Название (RU)','Title (RU)'),120],['title_en',tr('Название (EN)','Title (EN)'),120]].forEach(function(k){cf.appendChild(field(k[1],k[0],c[k[0]],'text',k[2]))});
      [['description_ru',tr('Описание (RU)','Description (RU)')],['description_en',tr('Описание (EN)','Description (EN)')]].forEach(function(k){cf.appendChild(field(k[1],k[0],c[k[0]],'area',2000))});
      if('syllabus_ru' in c){[['syllabus_ru',tr('Syllabus (RU)','Syllabus (RU)')],['syllabus_en','Syllabus (EN)']].forEach(function(k){cf.appendChild(field(k[1],k[0],c[k[0]],'area',20000))});
        cf.appendChild(el('small','muted',tr('Формат: «## Заголовок», «### Подзаголовок», «- пункт», «1. пункт», таблица строками «| а | б |» (вторая строка «|---|---|»). Остальное обычный текст.','Format: "## Heading", "### Subheading", "- item", "1. item", a table as "| a | b |" rows (second row "|---|---|"). The rest is plain text.')))}
      cf.appendChild(choice(tr('Категория','Category'),'category',CATS,c.category)); cf.appendChild(choice(tr('Язык курса','Course language'),'language',LANGS,c.language));
      var sv=el('button','btn',tr('Сохранить курс','Save course')); sv.type='submit'; cf.appendChild(sv);
      Array.prototype.forEach.call(cf.elements,function(e){e.disabled=locked});
      cf.onsubmit=function(e){e.preventDefault(); var v=vals(cf);
        var done=busy(sv); sb.from('courses').update(Object.assign({title_ru:v.title_ru||null,title_en:v.title_en||null,description_ru:v.description_ru||null,description_en:v.description_en||null,category:v.category,language:v.language},('syllabus_ru' in c)?{syllabus_ru:v.syllabus_ru||null,syllabus_en:v.syllabus_en||null}:{})).eq('id',id).then(function(x){var msg=x.error?tr('Не удалось сохранить.','Could not save.'):tr('Сохранено.','Saved.'); done(!x.error,locked); toast(msg,!!x.error); note(msg,!!x.error)})};
      // status actions
      var sa=$('sa'); sa.textContent=''; var s=ST[c.status]; sa.appendChild(el('span','badge '+s[2],s[en()?1:0]));
      function act(label,to,primary){var b=el('button','btn sm'+(primary?'':' ghost'),label); b.addEventListener('click',function(){sb.from('courses').update({status:to}).eq('id',id).then(function(x){if(x.error) note(tr('Не удалось сменить статус.','Could not change the status.'),1); else location.reload()})}); sa.appendChild(b)}
      if(c.status==='draft') act(tr('Отправить на проверку','Send for review'),'pending',1);
      if(c.status==='pending') act(tr('Вернуть в черновик','Back to draft'),'draft');
      if(c.status==='published'&&!admin) act(tr('Снять с публикации для правки','Unpublish to edit'),'draft');
      if(admin&&c.status!=='published') act(tr('Опубликовать','Publish'),'published',1);
      if(admin&&c.status==='published') act(tr('Снять с публикации','Unpublish'),'draft');
      if(c.status==='published'){var pv=el('a','btn sm ghost',tr('Открыть на сайте','View on site')); pv.href='c.html?c='+encodeURIComponent(c.slug); sa.appendChild(pv)}
      // modules
      var box=$('mods'); box.textContent='';
      var MF=[['title_ru','Название (RU)','Title (RU)','text',120],['title_en','Название (EN)','Title (EN)','text',120],['video_url','Ссылка на YouTube (unlisted)','YouTube link (unlisted)','text',200],
        ['theory_ru','Теория (RU)','Theory (RU)','area',20000],['theory_en','Теория (EN)','Theory (EN)','area',20000],['practice_ru','Практика (RU)','Practice (RU)','area',5000],['practice_en','Практика (EN)','Practice (EN)','area',5000],
        ['homework_ru','Домашнее задание (RU)','Homework (RU)','area',5000],['homework_en','Домашнее задание (EN)','Homework (EN)','area',5000]];
      ms.forEach(function(m,i){
        var d=el('details','glass pad'); d.dataset.id=m.id; var sm=el('summary'); sm.style.cssText='display:flex;align-items:center;gap:12px;cursor:pointer';
        var hd=el('button','drag','⋮⋮'); hd.type='button'; hd.disabled=locked; hd.setAttribute('aria-label',tr('Перетащить модуль (или стрелки ↑ ↓)','Drag the module (or arrow keys ↑ ↓)')); hd.title=hd.getAttribute('aria-label');
        var mt=el('span','mt'); mt.dataset.title=(en()?m.title_en||m.title_ru:m.title_ru||m.title_en)||'—'; mt.textContent=(i+1)+'. '+mt.dataset.title; sm.appendChild(hd); sm.appendChild(mt); d.appendChild(sm);
        var f=el('form'); f.style.cssText='display:grid;gap:10px;margin-top:12px';
        MF.forEach(function(k){f.appendChild(field(tr(k[1],k[2]),k[0],m[k[0]],k[3],k[4]))});
        var row=el('div','btns'), b=el('button','btn sm',tr('Сохранить модуль','Save module')); b.type='submit'; var x=el('button','btn sm ghost',tr('Удалить','Delete')); x.type='button'; row.appendChild(b); row.appendChild(x); f.appendChild(row);
        Array.prototype.forEach.call(f.elements,function(e){e.disabled=locked});
        f.onsubmit=function(e){e.preventDefault(); var v=vals(f);
          if(v.video_url&&!yt(v.video_url)){note(tr('Нужна ссылка на YouTube.','A YouTube link is required.'),1);return}
          var o={}; MF.forEach(function(k){o[k[0]]=v[k[0]]||null}); if(v.video_url) o.video_url='https://youtu.be/'+yt(v.video_url);
          var done=busy(b); sb.from('modules').update(o).eq('id',m.id).then(function(r2){done(!r2.error,locked); var msg=r2.error?tr('Не удалось сохранить модуль.','Could not save the module.'):tr('Модуль сохранён.','Module saved.'); note(msg,!!r2.error); toast(msg,!!r2.error)})};
        x.addEventListener('click',function(){ var nm=m.title_ru||m.title_en||'';
          if(!M.undo){ if(!confirm(tr('Удалить модуль «','Delete module “')+nm+tr('»? Это нельзя отменить.','”? This cannot be undone.'))) return;
            sb.from('modules').delete().eq('id',m.id).then(function(r2){if(r2.error) note(tr('Не удалось удалить.','Could not delete.'),1); else location.reload()}); return}
          d.dataset.gone='1'; var gone=M.collapse(d); renum();
          M.undo(tr('Модуль «'+nm+'» удалён','Module “'+nm+'” deleted'),tr('Отменить','Undo'),
            function(){gone.then(function(){delete d.dataset.gone; M.collapse(d,true); renum()})},
            function(){sb.from('modules').delete().eq('id',m.id).then(function(r2){ if(r2.error){gone.then(function(){delete d.dataset.gone; M.collapse(d,true); renum()}); note(tr('Не удалось удалить.','Could not delete.'),1); toast(tr('Не удалось удалить модуль.','Could not delete the module.'),1)} else {gone.then(function(){d.remove()}); ms=ms.filter(function(z){return z.id!==m.id})} })});
        });
        d.appendChild(f); box.appendChild(d);
      });
      var ro=reorderable(box,locked,function(ids,before){
        sb.rpc('reorder_modules',{p_course:id,p_ids:ids}).then(function(r2){ if(r2.error){ro.restore(before); renum(); toast(tr('Не удалось сохранить порядок.','Could not save the order.'),1)} else {renum(); toast(tr('Порядок модулей сохранён.','Module order saved.'))} })});
      function renum(){ro.items().forEach(function(d,i){var t=d.querySelector('.mt'); if(t) t.textContent=(i+1)+'. '+t.dataset.title})}
      var add=$('addm'); add.disabled=locked;
      add.onclick=function(){add.disabled=true; var pos=ms.length?Math.max.apply(null,ms.map(function(m){return m.position}))+1:1;
        sb.from('modules').insert({course_id:id,position:pos,title_ru:tr('Новый модуль','New module')}).then(function(r2){if(r2.error){add.disabled=false;note(tr('Не удалось добавить модуль.','Could not add the module.'),1)} else location.reload()})};
      if(locked) note(tr('Курс опубликован. Чтобы править, снимите его с публикации.','The course is published. Unpublish it to edit.'));
    });
  }
})();
