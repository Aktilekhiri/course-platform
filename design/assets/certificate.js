// Certificate page: shows the signed-in student's real certificate (name, course, date, number, QR),
// asks once for the name to print, and prints an A4 PDF. Without a certificate it shows a sample.
(function(){
  var NG=window.NG, sheet=document.getElementById('cert'); if(!sheet) return;
  var en=function(){return document.documentElement.lang==='en'}, tr=function(a,b){return en()?b:a};
  var $=function(id){return document.getElementById(id)};
  var SVG='http://www.w3.org/2000/svg';
  function setL(e,ru,en_){e.dataset.ru=ru; e.dataset.en=en_; e.textContent=en()?en_:ru}
  function fmt(code){return 'NG-'+String(code||'').toUpperCase().match(/.{1,4}/g).join('-')}
  function norm(s){return String(s||'').replace(/^\s*ng/i,'').replace(/[^0-9a-z]/gi,'').toLowerCase()}
  function vurl(code){return new URL('verify.html'+(code?'?n='+encodeURIComponent(fmt(code)):''),location.href).href}
  function day(d){d=new Date(d); return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear()}
  function mods(n){var a=n%10,b=n%100, w=(a===1&&b!==11)?'модуль':(a>=2&&a<=4&&(b<12||b>14))?'модуля':'модулей';
    return [n+' '+w+' · финальный проект принят преподавателем', n+' module'+(n===1?'':'s')+' · final project approved by a teacher']}
  var BAD=/[0-9<>{}@#$%^&*=+_\/\\|~"]/;
  function clean(v){return String(v||'').trim().replace(/\s+/g,' ')}

  // Background: two bands of fine waves and a faint rosette, like on printed certificates.
  (function(){
    var g=$('cbg'), d='';
    for(var k=0;k<12;k++){ var p='', y0=16+k*1.15, y1=194-k*1.15;
      for(var x=0;x<=297;x+=3){ p+=(x?'L':'M')+x+' '+(y0+3.2*Math.sin(x/14+k*.55)).toFixed(2) }
      d+=p; p='';
      for(var x2=0;x2<=297;x2+=3){ p+=(x2?'L':'M')+x2+' '+(y1+3.2*Math.sin(x2/14-k*.55)).toFixed(2) }
      d+=p }
    var w=document.createElementNS(SVG,'path'); w.setAttribute('d',d); w.setAttribute('fill','none'); w.setAttribute('stroke','#1E50E0'); w.setAttribute('stroke-opacity','.07'); w.setAttribute('stroke-width','.22'); g.appendChild(w);
    var R=52,r=7,dd=30,ro='';
    for(var i=0;i<=1400;i++){ var t=i/1400*Math.PI*2*r; ro+=(i?'L':'M')+(148.5+(R-r)*Math.cos(t)+dd*Math.cos((R-r)/r*t)).toFixed(2)+' '+(108+(R-r)*Math.sin(t)-dd*Math.sin((R-r)/r*t)).toFixed(2) }
    var o=document.createElementNS(SVG,'path'); o.setAttribute('d',ro); o.setAttribute('fill','none'); o.setAttribute('stroke','#00B4E6'); o.setAttribute('stroke-opacity','.06'); o.setAttribute('stroke-width','.25'); g.appendChild(o);
  })();

  // Seal with the logo and ring text.
  (function(){
    var s=$('cseal');
    s.innerHTML='<defs><linearGradient id="ngcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E50E0"/><stop offset="1" stop-color="#00B4E6"/></linearGradient>'+
      '<path id="ngcr" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0"/></defs>'+
      '<circle cx="50" cy="50" r="48" fill="#fff" stroke="url(#ngcg)" stroke-width="2.4"/>'+
      '<circle cx="50" cy="50" r="44.5" fill="none" stroke="#0B1B4D" stroke-width=".5"/>'+
      '<circle cx="50" cy="50" r="31" fill="none" stroke="url(#ngcg)" stroke-width="1"/>'+
      '<circle cx="50" cy="50" r="28.5" fill="none" stroke="#0B1B4D" stroke-width=".35" stroke-dasharray="1 1.4"/>'+
      '<text font-family="Unbounded,sans-serif" font-weight="700" font-size="7" fill="#0B1B4D"><textPath href="#ngcr" startOffset="0" textLength="236" lengthAdjust="spacing">NEXTGEN · CERTIFIED · NEXTGEN · CERTIFIED ·</textPath></text>'+
      '<image href="assets/logo.png" x="31" y="31" width="38" height="38"/>';
  })();

  function qr(url){
    var box=$('cqr'); box.textContent='';
    if(typeof qrcode!=='function') return;
    var q=qrcode(0,'M'); q.addData(url); q.make();
    var n=q.getModuleCount(), d='';
    for(var y=0;y<n;y++) for(var x=0;x<n;x++) if(q.isDark(y,x)) d+='M'+x+' '+y+'h1v1h-1z';
    var s=document.createElementNS(SVG,'svg'); s.setAttribute('viewBox','-1 -1 '+(n+2)+' '+(n+2)); s.setAttribute('shape-rendering','crispEdges');
    s.setAttribute('role','img'); s.setAttribute('aria-label',tr('QR-код проверки','Verification QR code'));
    var p=document.createElementNS(SVG,'path'); p.setAttribute('d',d); p.setAttribute('fill','#0B1B4D'); s.appendChild(p); box.appendChild(s);
  }

  function fit(){ var e=$('cname'), fs=4.4; e.style.fontSize=fs+'cqw';
    while(e.scrollWidth>e.clientWidth+1&&fs>2){fs-=.2; e.style.fontSize=fs.toFixed(1)+'cqw'} }

  var me=null, pub=false, certs=[], cur=null, nmods=10;

  function stamp(ru,en_,bad){var s=$('cstamp'); if(!ru){s.hidden=true;return} s.hidden=false; s.classList.toggle('bad',!!bad); setL(s,ru,en_)}
  function hint(ru,en_){setL($('chint'),ru,en_)}
  function plain(e,t){delete e.dataset.ru; delete e.dataset.en; e.textContent=t}

  function render(){
    var c=cur, nm=$('cname'), live=clean($('cin').value);
    if(!c){
      setL(nm,'Имя Фамилия','Full Name'); nm.classList.add('ph');
      setL($('ccourse'),'Website with AI','Website with AI');
      var m=mods(10); setL($('cmeta'),m[0],m[1]);
      setL($('cdate'),'ДД.ММ.ГГГГ','DD.MM.YYYY'); $('cno').textContent='NG-0000-0000-0000';
      qr(vurl('')); stamp('ОБРАЗЕЦ','SAMPLE');
      hint('Это образец. Свой сертификат вы получите, когда преподаватель примет финальный проект.','This is a sample. You get your own certificate when a teacher approves your final project.');
      $('cform').hidden=true; $('clink').hidden=true; $('cpdf').disabled=false; $('cpub').hidden=true; fit(); return;
    }
    var name=c.holder_name||live, mine=me&&c.user_id===me.id, ask=mine&&!c.holder_name&&c.status==='approved';
    if(name){plain(nm,name); nm.classList.remove('ph')} else {setL(nm,'Ваше имя','Your name'); nm.classList.add('ph')}
    var t=c.course||{}; setL($('ccourse'),t.title_ru||t.title_en||'—',t.title_en||t.title_ru||'—');
    var m2=mods(nmods); setL($('cmeta'),m2[0],m2[1]);
    plain($('cdate'),c.issued_at?day(c.issued_at):'—'); $('cno').textContent=fmt(c.code);
    qr(vurl(c.code));
    $('cform').hidden=!ask;
    if(c.status==='revoked'){ stamp('ОТОЗВАН','REVOKED',true); hint('Этот сертификат отозван.','This certificate was revoked.') }
    else if(ask){ stamp(''); hint('Остался один шаг: укажите имя для сертификата.','One step left: enter the name for your certificate.') }
    else { stamp(''); hint(mine?'Ваш сертификат. Скачайте PDF или отправьте ссылку для проверки.':'Сертификат студента.', mine?'Your certificate. Download the PDF or share the verification link.':'A student\'s certificate.') }
    $('cpdf').disabled=c.status!=='approved'||!c.holder_name;
    $('clink').hidden=c.status!=='approved'||!c.holder_name;
    $('cpub').hidden=!(mine&&!pub&&c.status==='approved');
    document.title=tr('Сертификат ','Certificate ')+fmt(c.code)+' — NextGen';
    fit();
  }

  function pick(){ var b=$('cpick'); b.textContent=''; b.hidden=certs.length<2;
    certs.forEach(function(c){ var x=document.createElement('button'); x.type='button'; x.className='btn sm'+(c===cur?'':' ghost');
      var t=c.course||{}; setL(x,t.title_ru||t.title_en||'—',t.title_en||t.title_ru||'—');
      x.onclick=function(){cur=c; $('cin').value=''; load()}; b.appendChild(x) }) }

  function load(){ pick(); render();
    if(cur) NG.sb.from('modules').select('id',{count:'exact',head:true}).eq('course_id',cur.course_id).then(function(r){ if(!r.error&&r.count){nmods=r.count; render()} }) }

  function say(ru,en_,bad){var s=$('cst'); setL(s,ru,en_); s.style.color=bad?'var(--bad,#ff8a8a)':'inherit'}

  $('cin').oninput=function(){ if(cur&&!cur.holder_name) render() };
  $('csave').onclick=function(){
    var v=clean($('cin').value);
    if(v.length<2||v.length>80||BAD.test(v)) return say('Напишите имя и фамилию буквами: от 2 до 80 символов, без цифр и значков.','Use letters only: 2 to 80 characters, no digits or symbols.',1);
    if(!$('cok').checked) return say('Отметьте, что проверили написание.','Tick the box to confirm the spelling.',1);
    var b=this; b.disabled=true;
    NG.sb.rpc('set_certificate_name',{p_id:cur.id,p_name:v}).then(function(r){ b.disabled=false;
      if(r.error) return say('Не удалось сохранить имя. Если оно уже сохранено, обновите страницу.','Could not save the name. If it was saved already, reload the page.',1);
      cur.holder_name=v; say('Имя сохранено.','Name saved.'); render() });
  };
  $('cpdf').onclick=function(){ print() };
  $('clink').onclick=function(){ if(!cur) return; var u=vurl(cur.code);
    var done=function(){say('Ссылка для проверки скопирована.','Verification link copied.')};
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done,function(){say(u,u)}); else say(u,u) };

  render();
  if(!NG) return;
  NG.onUser(function(u){ me=u;
    NG.sb.from('profiles').select('cert_public').eq('id',u.id).maybeSingle().then(function(x){ pub=!!(x.data&&x.data.cert_public); if(cur) render() });
    var q=new URLSearchParams(location.search).get('c'), sel='id,user_id,code,status,issued_at,holder_name,course_id,course:courses(title_ru,title_en)';
    var p=NG.sb.from('certificates').select(sel).in('status',['approved','revoked']).order('issued_at',{ascending:false});
    p=q?p.eq('code',norm(q)):p.eq('user_id',u.id);
    p.then(function(r){
      if(r.error||!r.data||!r.data.length){ if(q) hint('Сертификат с таким номером не найден в вашем аккаунте. Чужой сертификат можно проверить на странице проверки.','No certificate with this number in your account. Check someone else\'s certificate on the verification page.'); return }
      certs=r.data; cur=certs[0]; load();
    });
  });
})();
