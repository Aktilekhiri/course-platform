// Public certificate check by number. Shows data only if the holder turned the check on in their profile.
(function(){
  var NG=window.NG, f=document.getElementById('vf'); if(!NG||!f) return;
  var en=function(){return document.documentElement.lang==='en'}, tr=function(a,b){return en()?b:a};
  var inp=document.getElementById('vc'), out=document.getElementById('vr');
  function show(ok,lines){out.textContent=''; var b=document.createElement('b'); b.textContent=lines[0]; b.style.color=ok?'var(--ok,#4fe3a1)':'var(--bad,#ff8a8a)'; out.appendChild(b);
    lines.slice(1).forEach(function(t){var p=document.createElement('div'); p.textContent=t; p.style.marginTop='6px'; out.appendChild(p)})}
  function check(){var v=inp.value.trim(); if(!v){show(false,[tr('Введите номер.','Enter a number.')]);return}
    out.textContent=tr('Проверяю…','Checking…');
    NG.sb.rpc('verify_certificate',{p_code:v}).then(function(r){
      var c=r.data&&r.data[0];
      if(r.error||!c){show(false,[tr('Сертификат не найден','Certificate not found'),tr('Номер неверный, или владелец не разрешил проверку.','The number is wrong, or the holder has not allowed the check.')]);return}
      var d=c.issued_at?new Date(c.issued_at).toLocaleDateString():'—';
      show(c.status==='approved',[c.status==='approved'?tr('Сертификат действителен','Certificate is valid'):tr('Сертификат отозван','Certificate was revoked'),
        tr('Владелец: ','Holder: ')+c.holder, tr('Курс: ','Course: ')+c.course, tr('Дата выдачи: ','Issued: ')+d]);
    });
  }
  f.onsubmit=function(e){e.preventDefault(); check()};
  var q=new URLSearchParams(location.search).get('n'); if(q){inp.value=q.slice(0,40); check()}
})();
