// Profile: "My certificates" list from the database (replaces the placeholder row when the user has certificates).
(function(){
  var NG=window.NG, box=document.getElementById('mycerts'); if(!NG||!box) return;
  var en=function(){return document.documentElement.lang==='en'};
  function L(ru,en_){var s=document.createElement('span'); s.dataset.ru=ru; s.dataset.en=en_; s.textContent=en()?en_:ru; return s}
  function fmt(code){return 'NG-'+String(code||'').toUpperCase().match(/.{1,4}/g).join('-')}
  function day(d){d=new Date(d); return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear()}
  NG.onUser(function(u){
    NG.sb.from('certificates').select('code,status,issued_at,holder_name,course:courses(title_ru,title_en)').eq('user_id',u.id)
      .in('status',['approved','revoked']).order('issued_at',{ascending:false}).then(function(r){
      if(r.error||!r.data||!r.data.length) return;
      box.textContent='';
      r.data.forEach(function(c){
        var t=c.course||{}, row=document.createElement('div'); row.className='row';
        var ic=document.createElementNS('http://www.w3.org/2000/svg','svg'); ic.setAttribute('class','ico'); ic.setAttribute('aria-hidden','true');
        var us=document.createElementNS('http://www.w3.org/2000/svg','use'); us.setAttribute('href','#i-cert'); ic.appendChild(us); row.appendChild(ic);
        var g=document.createElement('div'); g.className='grow'; var b=document.createElement('b'); b.appendChild(L(t.title_ru||t.title_en||'—',t.title_en||t.title_ru||'—')); g.appendChild(b);
        var sm=document.createElement('small'); sm.textContent=fmt(c.code)+' · '+(c.issued_at?day(c.issued_at):'—'); g.appendChild(sm); row.appendChild(g);
        var st=document.createElement('span');
        if(c.status==='revoked'){st.className='badge b-bad'; st.appendChild(L('Отозван','Revoked'))}
        else if(!c.holder_name){st.className='badge b-warn'; st.appendChild(L('Укажите имя','Add your name'))}
        else {st.className='badge b-good'; st.appendChild(L('Выдан','Issued'))}
        row.appendChild(st);
        var a=document.createElement('a'); a.className='btn sm ghost'; a.href='certificate.html?c='+encodeURIComponent(fmt(c.code)); a.appendChild(L('Открыть','Open')); row.appendChild(a);
        box.appendChild(row);
      });
      var sb=document.getElementById('mycertsample'); if(sb) sb.hidden=true;
    });
  });
})();
