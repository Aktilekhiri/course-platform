// Sign-in and partner request. Uses only the public key from config.js.
(function(){
  var C=window.NEXTGEN; if(!C||!window.supabase) return;
  var sb=window.supabase.createClient(C.supabaseUrl,C.supabaseKey);
  var en=function(){return document.documentElement.lang==='en'};
  var say=function(ru,e,bad){var s=document.getElementById('st'); if(!s) return; s.textContent=en()?e:ru; s.style.color=bad?'var(--bad,#ff8a8a)':'inherit'};
  var back=location.href.replace(/[^\/]*$/,'')+'dashboard.html';
  // Sign-in errors come back in the URL (query or hash). Show them on the login page so they are not lost.
  var q=new URLSearchParams(location.search.slice(1)+'&'+location.hash.slice(1));
  var perr=q.get('error_description')||q.get('error');
  var onLogin=/login\.html$/.test(location.pathname);
  if(perr&&!onLogin){ location.replace(location.href.replace(/[^\/]*$/,'')+'login.html?err='+encodeURIComponent(perr)); return }
  if(onLogin){ var e0=perr||new URLSearchParams(location.search).get('err'); if(e0) say('Не удалось войти: '+e0,'Sign-in failed: '+e0,1) }
  sb.auth.getSession().then(function(r){ if(r.data.session && onLogin) location.replace(back) });
  document.addEventListener('click',function(e){
    var t=e.target.closest('[data-act]'); if(!t) return;
    if(t.dataset.act==='google'||t.dataset.act==='telegram'||t.dataset.act==='magic'){
      var cb=document.getElementById('cons'), ag=document.getElementById('age');
      if(cb&&!cb.checked){say('Примите Условия использования.','Please accept the Terms of use.',1);return}
      if(ag&&!ag.checked){say('NextGen доступен с 14 лет.','NextGen is available from age 14.',1);return}
      try{localStorage.setItem('ng-consent-pending',CV)}catch(e){}
    }
    if(t.dataset.act==='google'){
      sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:back}}).then(function(r){ if(r.error) say('Не удалось начать вход. Попробуйте ещё раз.','Could not start sign-in. Try again.',1) });
    }
    if(t.dataset.act==='telegram'){
      sb.auth.signInWithOAuth({provider:'custom:telegram',options:{redirectTo:back}}).then(function(r){ if(r.error) say('Вход через Telegram пока не доступен. Попробуйте Google.','Telegram sign-in is not available yet. Try Google.',1) });
    }
    if(t.dataset.act==='magic'){
      var em=document.getElementById('em'); if(!em||!em.value||!em.checkValidity()){say('Введите e-mail.','Enter your email.',1);return}
      sb.auth.signInWithOtp({email:em.value,options:{emailRedirectTo:back}}).then(function(r){
        if(r.error) say('Не удалось отправить письмо. Проверьте адрес и попробуйте позже.','Could not send the email. Check the address and try later.',1);
        else say('Ссылка отправлена. Откройте письмо.','Link sent. Check your inbox.');
      });
    }
  });

  var ROLE={student:['Студент','Student'],instructor:['Преподаватель','Instructor'],guest:['Гость','Guest'],admin:['Администратор','Admin']};

  var CV=C.consentVersion||'v1';
  function pending(){try{return localStorage.getItem('ng-consent-pending')===CV}catch(e){return false}}
  function clearPending(){try{localStorage.removeItem('ng-consent-pending')}catch(e){}}
  // Основание для работы платформы — договор (Условия использования), а не согласие. Пишем в журнал: условия приняты и возраст 14+.
  function record(u,done){sb.from('consent_log').insert(['terms','age_14_plus'].map(function(p){return {user_id:u.id,purpose:p,consent_version:CV,policy_version:CV,status:'given'}})).then(function(){clearPending();if(done) done()})}
  // Выбор роли при первом входе. Если миграция 011 ещё не применена, запрос вернёт ошибку и окно не покажется.
  function roleGate(u){
    sb.from('profiles').select('role_chosen').eq('id',u.id).maybeSingle().then(function(r){
      if(r.error||!r.data||r.data.role_chosen!==false) return;
      var o=document.createElement('div'); o.setAttribute('role','dialog'); o.setAttribute('aria-modal','true'); o.style.cssText='position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.6);overflow:auto';
      var c=document.createElement('div'); c.className='glass pad'; c.style.cssText='max-width:520px;width:100%;display:grid;gap:12px;background:var(--bg,#0b1220)';
      var h=document.createElement('h2'); h.style.margin='0'; h.textContent=en()?'Who are you here?':'Кто вы на NextGen?';
      var m=document.createElement('p'); m.className='muted'; m.style.margin='0'; m.setAttribute('role','status');
      var R=[['instructor','Преподаватель','Teacher','Создаёте курсы и проверяете работы. Курс виден всем только после проверки администратором.','You create courses and review work. A course becomes public only after an admin approves it.'],
             ['student','Студент','Student','Проходите курсы, сдаёте задания, получаете сертификат.','You take courses, submit tasks and get a certificate.'],
             ['guest','Гость','Guest','Только смотрите курсы. Без записи на курс и без заданий.','You only browse courses. No enrolment and no tasks.']];
      var btns=R.map(function(x){var b=document.createElement('button'); b.type='button'; b.className='btn ghost'; b.style.cssText='display:grid;gap:4px;text-align:left;justify-content:stretch;height:auto;padding:14px 16px';
        var t=document.createElement('b'); t.style.fontSize='17px'; t.textContent=en()?x[2]:x[1]; var d=document.createElement('span'); d.style.cssText='font-weight:400;opacity:.8'; d.textContent=en()?x[4]:x[3]; b.appendChild(t); b.appendChild(d);
        b.onclick=function(){btns.forEach(function(q){q.disabled=true}); m.style.color='inherit'; m.textContent=en()?'Saving…':'Сохраняю…';
          sb.rpc('choose_role',{r:x[0]}).then(function(y){ if(y.error){btns.forEach(function(q){q.disabled=false}); m.style.color='var(--bad,#ff8a8a)'; m.textContent=en()?'Could not save the role. Try again.':'Не удалось сохранить роль. Попробуйте ещё раз.'} else location.reload() })};
        return b});
      var n=document.createElement('small'); n.className='muted'; n.textContent=en()?'You can change this later.':'Роль можно будет сменить позже.';
      [h].concat(btns,[m,n]).forEach(function(e){c.appendChild(e)}); o.appendChild(c); document.body.appendChild(o);
    });
  }
  function overlay(u){
    var o=document.createElement('div'); o.setAttribute('role','dialog'); o.setAttribute('aria-modal','true'); o.style.cssText='position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.6)';
    var c=document.createElement('div'); c.className='glass pad'; c.style.cssText='max-width:480px;display:grid;gap:14px;background:var(--bg,#0b1220)';
    var h=document.createElement('h2'); h.textContent=en()?'NextGen terms':'Условия NextGen'; h.style.margin='0';
    function box(parts){var l=document.createElement('label'); l.style.cssText='display:flex;gap:10px;align-items:flex-start';
      var k=document.createElement('input'); k.type='checkbox'; k.style.cssText='width:20px;min-height:20px;flex:none'; l.appendChild(k);
      var sp=document.createElement('span'); parts.forEach(function(p){ if(typeof p==='string') sp.appendChild(document.createTextNode(p)); else {var a=document.createElement('a'); a.href=p[0]; a.target='_blank'; a.rel='noopener'; a.textContent=p[1]; a.style.textDecoration='underline'; sp.appendChild(a)} });
      l.appendChild(sp); return [l,k]}
    var t=box(en()?['I accept the ',['terms.html','Terms of use'],' and have read the ',['privacy.html','Privacy Policy']]:['Я принимаю ',['terms.html','Условия использования'],' и прочитал(а) ',['privacy.html','Политику конфиденциальности']]);
    var g=box([en()?'I am 14 or older':'Мне исполнилось 14 лет']);
    var m=document.createElement('p'); m.className='muted'; m.style.margin='0'; m.setAttribute('role','status');
    var r=document.createElement('div'); r.className='btns';
    var ok=document.createElement('button'); ok.className='btn'; ok.textContent=en()?'Accept and continue':'Принять и продолжить';
    var no=document.createElement('button'); no.className='btn ghost'; no.textContent=en()?'Sign out':'Выйти';
    ok.onclick=function(){ if(!t[1].checked){m.textContent=en()?'Accept the Terms of use to continue.':'Чтобы продолжить, примите Условия использования.';return}
      if(!g[1].checked){m.textContent=en()?'NextGen is available from age 14.':'NextGen доступен с 14 лет.';return}
      ok.disabled=true; record(u,function(){o.remove(); roleGate(u)}) };
    no.onclick=function(){sb.auth.signOut().then(function(){location.href='index.html'})};
    r.appendChild(ok); r.appendChild(no); [h,t[0],g[0],m,r].forEach(function(x){c.appendChild(x)}); o.appendChild(c); document.body.appendChild(o); t[1].focus();
  }
  function consentGate(u){
    if(/(privacy|terms|partner-terms|verify)\.html$/.test(location.pathname)) return;
    sb.from('consent_log').select('status,consent_version').eq('user_id',u.id).eq('purpose','terms').order('given_at',{ascending:false}).limit(1).then(function(r){
      if(r.error) return;
      var l=r.data&&r.data[0];
      if(l&&l.status==='given'&&l.consent_version===CV){roleGate(u);return}
      if(pending()) record(u,function(){roleGate(u)}); else overlay(u);
    });
  }
  var cbs=[], me=null; window.NG={sb:sb,onUser:function(f){me?f(me.u,me.role):cbs.push(f)}};
  function face(box,url,txt){ if(!box) return; box.textContent=''; if(url){var i=new Image(); i.alt=''; i.referrerPolicy='no-referrer'; i.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block'; i.onerror=function(){box.textContent=txt}; i.src=url; box.appendChild(i)} else box.textContent=txt }
  sb.auth.getSession().then(function(r){
    var ss=r.data.session, who=document.getElementById('who'), pn=document.getElementById('pn');
    if(!ss){ if(pn||document.querySelector('[data-auth]')) location.replace('login.html'); return }
    consentGate(ss.user);
    var u=ss.user, md=u.user_metadata||{}, nm='user', ini='U';
    if(who){who.href='profile.html'}
    sb.from('profiles').select('role,avatar_url,full_name').eq('id',u.id).maybeSingle().then(function(x){
      nm=(x.data&&x.data.full_name)||'user'; ini=nm.charAt(0).toUpperCase(); if(who) who.querySelector('.wn').textContent=nm.split(' ')[0]; document.querySelectorAll('.signin').forEach(function(l){l.textContent=nm.split(' ')[0];l.href='profile.html'});
      var role=(x.data&&x.data.role)||'student', av=(x.data&&x.data.avatar_url)||md.avatar_url||md.picture||null, t=ROLE[role];
      document.querySelectorAll('.adm').forEach(function(a){a.hidden=role!=='admin'}); document.querySelectorAll('.ins').forEach(function(a){a.hidden=!(role==='admin'||role==='instructor')});
      if(who&&av){var ic=who.querySelector('svg'); if(ic){var s=document.createElement('span'); s.style.cssText='width:22px;height:22px;border-radius:50%;overflow:hidden;display:inline-block;flex:none'; ic.replaceWith(s); face(s,av,'')}}
      if(pn){
        pn.textContent=nm; document.getElementById('pe').textContent=u.email||''; face(document.getElementById('pa'),av,ini);
        var b=document.getElementById('pr'); if(b&&t) b.textContent=t[en()?1:0];
      }
      me={u:u,role:role}; cbs.splice(0).forEach(function(f){f(u,role)});
    });
    var pf=document.getElementById('photo');
    if(pf) pf.addEventListener('change',function(){
      var f=pf.files[0]; if(!f) return;
      if(!/^image\/(jpeg|png|webp)$/.test(f.type)){say('Нужна картинка JPG, PNG или WebP.','Use a JPG, PNG or WebP image.',1);return}
      var im=new Image(); im.onload=function(){
        var n=256, c=document.createElement('canvas'); c.width=c.height=n; var s=Math.min(im.width,im.height);
        c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,n,n);
        c.toBlob(function(bl){
          var path=u.id+'/avatar.jpg';
          sb.storage.from('avatars').upload(path,bl,{upsert:true,contentType:'image/jpeg'}).then(function(x){
            if(x.error){say('Не удалось загрузить фото.','Could not upload the photo.',1);return}
            var url=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
            sb.from('profiles').update({avatar_url:url}).eq('id',u.id).then(function(y){
              if(y.error){say('Фото загружено, но не сохранено в профиле.','Photo uploaded but not saved to your profile.',1);return}
              face(document.getElementById('pa'),url,ini); say('Фото обновлено.','Photo updated.');
            });
          });
        },'image/jpeg',.85);
      };
      im.onerror=function(){say('Не удалось прочитать картинку.','Could not read the image.',1)};
      im.src=URL.createObjectURL(f);
    });
  });
  document.addEventListener('click',function(e){ if(e.target.closest('[data-act=out]')) sb.auth.signOut().then(function(){location.href='index.html'}) });
  var f=document.getElementById('pf');
  if(f) f.addEventListener('submit',function(e){
    e.preventDefault();
    var g=function(n){return f.elements[n].value.trim()};
    if(!f.elements.consent.checked){say('Нужно согласие с политикой и условиями.','Please accept the privacy policy and terms.',1);return}
    var b=f.querySelector('button'); b.disabled=true;
    sb.from('partner_applications').insert({name:g('name'),email:g('email'),telegram:g('telegram')||null,topic:g('topic'),description:g('description')||null,consent:true}).then(function(r){
      b.disabled=false;
      if(r.error) say('Не удалось отправить ('+(r.error.code||r.error.message)+'). Напишите нам на почту или в Telegram.','Could not send ('+(r.error.code||r.error.message)+'). Contact us by email or Telegram.',1);
      else {f.reset(); say('Заявка отправлена. Мы свяжемся с вами.','Request sent. We will contact you.');}
    });
  });
})();
