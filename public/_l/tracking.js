/* Bellezza tags: GA4, Meta Pixel, CallRail. Runs only on the live domain.
   Google Ads (AW-840517731) is left out on purpose: no ads run, and that tag also feeds G-EWR99X28F7 and AW-11368557995,
   which are not Bellezza's. Before ads restart, unlink those destinations or use a clean tag.
   Conversion labels: form _MbLCP3GyYsBEOOQ5ZAD, call ATZ9CN3N0MIBEOOQ5ZAD. */
(function(){
  var C={ga4:'G-2ZBY54YHD2',pixel:'1023439999366831',
         callrail:'https://cdn.callrail.com/companies/478949881/c5fb7a7c42f6d518fd37/12/swap.js'};
  if(location.hostname!=='www.blashbeautyspa.com')return;
  var w=window,d=document;
  function load(src){var s=d.createElement('script');s.async=true;s.src=src;d.head.appendChild(s)}
  w.dataLayer=w.dataLayer||[];w.gtag=w.gtag||function(){w.dataLayer.push(arguments)};
  if(C.ga4){gtag('js',new Date());gtag('config',C.ga4);load('https://www.googletagmanager.com/gtag/js?id='+C.ga4)}
  if(!w.fbq){var n=w.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};w._fbq=n;n.push=n;n.loaded=true;n.version='2.0';n.queue=[];load('https://connect.facebook.net/en_US/fbevents.js')}
  fbq('init',C.pixel);fbq('track','PageView');
  load(C.callrail);
  function lead(kind){
    fbq('track','Lead',{content_name:kind});
    if(C.ga4)gtag('event','generate_lead',{form:kind,send_to:C.ga4});
  }
  function hook(){
    var o=w.bzTrack;
    w.bzTrack=function(ev,x){try{if(ev==='submit')lead((x&&x.f)||'form')}catch(e){}return o&&o.apply(this,arguments)};
  }
  if(d.readyState==='complete')hook();else w.addEventListener('load',hook);
  var last=0;
  d.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('a[href^="tel:"],a[data-ctc-listener-id],a[href*="company.site"]');if(!t)return;
    if(Date.now()-last<1500)return;last=Date.now();
    if(/company\.site/.test(t.href)){fbq('trackCustom','GiftCardClick');if(C.ga4)gtag('event','gift_card_click',{send_to:C.ga4});return}
    fbq('track','Contact');if(C.ga4)gtag('event','click_to_call',{send_to:C.ga4});
  },true);
})();
