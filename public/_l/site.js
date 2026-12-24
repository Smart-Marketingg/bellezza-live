/* Bellezza: reels, gallery and the new-client offer form */
(function(){
  'use strict';
  var d=document, $$=function(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s))}, $=function(s,c){return (c||d).querySelector(s)};
  var calm=matchMedia('(prefers-reduced-motion: reduce)').matches, net=navigator.connection||{}, save=net.saveData||/(^|-)(2g|3g)$/.test(net.effectiveType||'');
  var av1=!!d.createElement('video').canPlayType&&d.createElement('video').canPlayType('video/mp4; codecs="av01.0.08M.08"')==='probably';

  /* reels: load and play only while on screen */
  var figs=$$('[data-reel]'), seen=[], off=calm||save, all=$('[data-reels-toggle]');
  function sync(){figs.forEach(function(f){var v=$('video',f);if(!v)return;
    if(!off&&seen.indexOf(f)>-1&&d.visibilityState==='visible'){
      if(!v.src){v.addEventListener('playing',function(){v.classList.add('is-on')},{once:true});
        v.addEventListener('error',function(){if(v.src.indexOf('.av1')>0){v.src=v.dataset.h264;sync()}});v.src=av1?v.dataset.av1:v.dataset.h264}
      var p=v.play();p&&p.catch&&p.catch(function(){});
    }else if(!v.paused)v.pause()})}
  if(figs.length&&'IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){var i=seen.indexOf(e.target);if(e.isIntersecting&&i<0)seen.push(e.target);else if(!e.isIntersecting&&i>-1)seen.splice(i,1)});sync()},{threshold:.35});
    figs.forEach(function(f){io.observe(f)});d.addEventListener('visibilitychange',sync);
    if(all){var lab=function(){all.setAttribute('aria-pressed',String(off));$('span',all).textContent=off?'Play videos':'Pause videos'};lab();all.addEventListener('click',function(){off=!off;lab();sync()})}
  }

  /* gallery */
  var g=$('[data-gal]');
  if(g){
    var items=$$('button',g), more=$('[data-more]'), cat='', shown=36, cur=0, lb=$('[data-lb]');
    var list=function(){return items.filter(function(b){return !cat||b.dataset.c===cat})};
    var draw=function(){var l=list();items.forEach(function(b){b.hidden=true});l.slice(0,shown).forEach(function(b){b.hidden=false});more.hidden=l.length<=shown};
    $$('[data-flt]').forEach(function(b){b.addEventListener('click',function(){cat=b.dataset.flt;shown=36;$$('[data-flt]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});draw()})});
    more.addEventListener('click',function(){var n=shown;shown+=36;draw();var x=list()[n];x&&x.focus({preventScroll:true})});draw();
    var show=function(i){var l=list();cur=(i+l.length)%l.length;var s=$('img',l[cur]),t=$('img',lb);t.srcset=s.srcset;t.sizes='100vw';t.src=s.src;t.alt=s.alt};
    if(lb&&lb.showModal){
      items.forEach(function(b){b.addEventListener('click',function(){show(list().indexOf(b));lb.showModal()})});
      $('[data-lb-x]',lb).addEventListener('click',function(){lb.close()});$('[data-lb-p]',lb).addEventListener('click',function(){show(cur-1)});$('[data-lb-n]',lb).addEventListener('click',function(){show(cur+1)});
      lb.addEventListener('click',function(e){if(e.target===lb)lb.close()});lb.addEventListener('close',function(){var b=list()[cur];b&&!b.hidden&&b.focus()});
      lb.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')show(cur-1);if(e.key==='ArrowRight')show(cur+1)});
      var x0=null;lb.addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});lb.addEventListener('touchend',function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>45)show(cur+(dx<0?1:-1))});
    }
  }

  /* new-client 50% off: its own form. The service name is what the Client Manager uses to file it in its own column. */
  var f=$('[data-offer-form]');
  if(f){
    var msg=$('[data-offer-msg]',f), pass=$('[data-pass]'), dock=$('[data-dock]');
    if(dock&&'IntersectionObserver' in window)new IntersectionObserver(function(e){dock.classList.toggle('is-away',e[0].isIntersecting)},{threshold:.12}).observe($('#claim'));
    f.addEventListener('submit',function(e){
      e.preventDefault();var el=f.elements,bad=[],svc=($('input[name="svc"]:checked',f)||{}).value||'';
      $$('input',f).forEach(function(i){i.removeAttribute('aria-invalid')});
      if(!el.name.value.trim())bad.push(el.name);
      if(el.phone.value.replace(/\D/g,'').length<10)bad.push(el.phone);
      if(el.email.value&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.email.value))bad.push(el.email);
      if(!el.isnew.checked)bad.push(el.isnew);if(!el.mention.checked)bad.push(el.mention);
      if(bad.length){bad.forEach(function(i){i.setAttribute('aria-invalid','true')});msg.className='form__msg is-warn';
        msg.textContent=bad[0]===el.isnew?'This offer is for new clients only. Please tick the box if that’s you.':bad[0]===el.mention?'Please tick the box to confirm you’ll mention the offer.':'Please check your name and mobile number.';bad[0].focus();return}
      var b=$('button[type="submit"]',f);b.disabled=true;msg.className='form__msg';msg.textContent='Sending…';
      var meta=window.bzMeta?window.bzMeta():{};meta.page='/new-client-offer';
      fetch('/api/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'quick',name:el.name.value.trim(),phone:el.phone.value.trim(),email:el.email.value.trim(),service:'50% off new client: '+svc,client:'New client',notes:'NEW CLIENT OFFER: 50% off '+svc.toLowerCase()+'. Says they have never been to Bellezza and will mention the offer when they come in.',website:el.website.value,meta:meta})})
      .then(function(r){return r.json().catch(function(){return{ok:false}})}).then(function(r){if(!r.ok)throw 0;
        $('[data-pass-svc]').textContent=svc;f.hidden=true;pass.hidden=false;pass.focus();window.bzTrack&&window.bzTrack('submit',{f:'new-client-offer'})})
      .catch(function(){msg.className='form__msg is-warn';msg.innerHTML='We couldn’t send that just now. Please call <a href="tel:+17325086375">(732) 508-6375</a> and ask for the new client offer.'})
      .then(function(){b.disabled=false});
    });
  }
})();
