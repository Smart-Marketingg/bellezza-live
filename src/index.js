// Bellezza Lash & Beauty Spa: launch layer in front of the site Adnan built.
// The pages, forms (/api) and Client Manager (/admin) still come from ORIGIN; this adds polish, SEO, redirects and tags.
import {FAQ,OFFERS,H1,TITLE,NEW} from './pages.js';
import {OFFER,OFFERPAGE,home,gallery,specials,films,swap} from './home.js';
import {COURSE,COURSEPAGE,courseLd,courseNav} from './course.js';
import {crmJs,crmCss} from './crm.js';
import {handleCrm,handleCollect,crmReady} from './crm-api.js';
import {handleRequest} from './request.js';
import {handleConsent} from './consent.js';
import {wording,text,MOVED,HELD} from './wording.js';
NEW[OFFER]=OFFERPAGE;NEW[COURSE]=COURSEPAGE;
const ORIGIN='https://bellezza-lash-beauty-spa.pages.dev', HOST='www.blashbeautyspa.com', SITE='https://'+HOST, V='14';
const GIFT=`<p class="lede">Pick an amount and check out securely with PayPal or Venmo. We email the gift card, so you can forward it or print it out.</p><div class="gcs"><a class="gc" href="https://store26385233.company.site/#!/~/cart/create=%7B%22gotoCheckout%22%3Atrue%2C%22products%22%3A%5B%7B%22id%22%3A182382953%2C%22quantity%22%3A1%2C%22options%22%3A%7B%22Amount%22%3A%22%2450%22%7D%7D%5D%7D"><span class="gc__t">Gift card</span><img src="/assets/img/logo-640-v2.webp" width="280" height="82" alt="Bellezza Lash &amp; Beauty Spa" loading="lazy" decoding="async"><span class="gc__b"><b>$50</b><i>Buy the $50 card</i></span></a><a class="gc" href="https://store26385233.company.site/#!/~/cart/create=%7B%22gotoCheckout%22%3Atrue%2C%22products%22%3A%5B%7B%22id%22%3A182382953%2C%22quantity%22%3A1%2C%22options%22%3A%7B%22Amount%22%3A%22%24100%22%7D%7D%5D%7D"><span class="gc__t">Gift card</span><img src="/assets/img/logo-640-v2.webp" width="280" height="82" alt="Bellezza Lash &amp; Beauty Spa" loading="lazy" decoding="async"><span class="gc__b"><b>$100</b><i>Buy the $100 card</i></span></a></div><p class="gift__note">Checkout opens in our secure gift card store. The card is emailed after we confirm the order.</p>`;
const GOOGLE_VERIFY='oa876zGSPUUNGlhSw8WEjvsrx27Xy2NSwQ89JIEM-Rw';
const REDIR={'/our-services':'/services','/facial':'/facials','/eyelash-extension':'/lash-extensions','/eyelash-extentions':'/lash-extensions','/eyelash-extensions':'/lash-extensions','/copy-of-home-1':'/','/home':'/','/about-us':'/about','/contact-us':'/contact','/book-online':'/contact','/eyelash-consent-form':'/eyelashconsentform','/cancellation-policy':'/faq#cancellation','/eyebrow-threading':'/threading',...MOVED,'/_l/bellezza-service-prices.pdf':'/lash-extensions#prices','/_l/bellezza-lash-aftercare-guide.pdf':'/_l/bellezza-lash-aftercare-guide-v2.pdf'};
const PRIVATE=/^\/(admin|api|eyelashconsentform|eyelashliftconsentform|covidconsentform|thank-you)(\/|\.|$)/;
const CSP="default-src 'self'; script-src 'self' 'sha256-/x7W7R75k8Roq0WaVRQX9blP4OufE5xbAdzklGxsgpw=' https://www.googletagmanager.com https://connect.facebook.net https://*.callrail.com; style-src 'self'; img-src 'self' data: https:; font-src 'self'; media-src 'self'; connect-src 'self' https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://*.googletagmanager.com https://*.doubleclick.net https://www.google.com https://www.facebook.com https://connect.facebook.net https://*.callrail.com; frame-src https://www.googletagmanager.com https://www.facebook.com; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://www.facebook.com; frame-ancestors 'none'; upgrade-insecure-requests";
const esc=s=>s.replace(/&(?!\w+;)/g,'&amp;').replace(/"/g,'&quot;');
const ld=o=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
const faqHtml=(p,l)=>`<section class="blk faqx" id="questions" aria-labelledby="h-q"><div class="wrap"><div><p class="caps">Good to know</p><h2 id="h-q" class="h2">Questions, answered.</h2></div><div>${l.map(([q,a])=>`<details class="qa"><summary>${q}<span aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg></span></summary><p>${a}</p></details>`).join('')}</div></div></section>`;

function polish(h,p){
  const nw=NEW[p];
  if(nw){
    h=h.replaceAll(' aria-current="page"','');
    h=h.replace(/<main id="main"[^>]*>[\s\S]*<\/main>/,()=>`<main id="main" tabindex="-1">${nw.main}${p===OFFER||p===COURSE?'':(h.match(/<section class="rv"[\s\S]*?<\/section>/)||[''])[0]+(h.match(/<section class="cta"[\s\S]*?<\/section>/)||[''])[0]}</main>`);
    if(p===OFFER)h=h.replace(/(<a class="dock__main" href=")[^"]*("[^>]*>[\s\S]*?<span>)[^<]*/,'$1#claim$2Get offer').replace(/(id="main"|<header[\s\S]*?<\/header>)/,m=>m.replace(/is-(?:on|cur|here|active)\b/g,''));
    h=h.replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${SITE+p}">`).replace(/(property="og:url" content=")[^"]*/,`$1${SITE+p}`)
       .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(m,j)=>/"BeautySalon","name"|"@type":"BeautySalon"/.test(j.slice(0,120))?m:'');
    h=h.replace('</head>',ld({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['Home','/'],...(p===COURSE?[]:[p===OFFER?['Specials','/specials']:['Services','/services']]),[nw.name.replace('&amp;','&'),p]].map(([n,u],i)=>({'@type':'ListItem',position:i+1,name:n,item:SITE+u}))})+'</head>');
  }
  const t=nw?[nw.title,nw.desc]:TITLE[p];
  if(t){
    const [a,b]=t.map(esc);
    h=h.replace(/<title>[^<]*<\/title>/,()=>`<title>${a}</title>`).replace(/(<meta name="description" content=")[^"]*/,(m,x)=>x+b)  // functions, because prices like $198 are read as $1 in a replacement string
       .replace(/((?:property="og:title"|name="twitter:title") content=")[^"]*/g,(m,x)=>x+a).replace(/((?:property="og:description"|name="twitter:description") content=")[^"]*/g,(m,x)=>x+b);
  }
  if(H1[p])h=h.replace(/(<h1 id="h1" class="ph__h">)[^<]*/,`$1${H1[p]}`);
  h=h.replace(/<li><h3>Rebecca Kopke<\/h3>[\s\S]*?<\/li>/g,'')                       // a course description, not a review
     .replace(/<p class="offer__left">[^<]*<\/p>/g,'<p class="spx__reg">Regular price $20</p>')  // no made-up "12 left" counters
     .replace(/"left":\s*"[^"]*",?/g,'')
     .replaceAll('From 234 Google','From 238 Google').replaceAll('from 234 Google','from 238 Google').replaceAll('From 234 reviews','From 238 reviews')
     .replaceAll('This course will show you how to shape and tint eyebrows to create the full and fluffy brow look. ','')
     .replaceAll('(min-width: 560px) 46vw, 100vw','46vw')
     .replace(/https:\/\/[\w-]+\.filesusr\.com\/ugd\/816b0d_[\w]+\.pdf/g,'/_l/bellezza-lash-aftercare-guide.pdf')
     .replace(/https:\/\/[\w-]+\.filesusr\.com\/ugd\/7198b8_[\w]+\.pdf/g,'/_l/bellezza-service-prices.pdf');
  if(p==='/')h=h.replace('<span class="hero__h2">Stunning lashes in the blink of an eye.</span>','<span class="hero__h2">Stunning lashes in the blink of an eye. Lash extensions, brows and facials in Ocean Township, NJ.</span>');
  h=h.replace(/(<a class="btn[^>]*>)Learn more<\/a>/g,'$1See the workshop</a>');
  if(p==='/gift-cards')h=h.replace(/(<a class="btn[^>]*href=")https:\/\/www\.blashbeautyspa\.com\/gift-cards(">Buy a gift card)/,(m,a,b)=>a+'#buy'+b)
     .replace(/<p class="lede">Simply click the gift card below[\s\S]*?<\/p>\s*<div class="vf__acts">[\s\S]*?<\/div>/,()=>GIFT);
  // link the brow styling page from the menus and the services page
  h=h.replace(/(<div class="hd__ddm" id="dd-services">[\s\S]*?<a href="\/threading-tinting"[^>]*>[^<]*<\/a>)/,'$1<a href="/brow-sculpt-style">Brow Sculpt &amp; Style</a>');
  h=h.replace(/(<div class="sheet__sub"[^>]*aria-label="Service pages">[\s\S]*?<a href="\/threading-tinting"[^>]*>[^<]*<\/a>)/,'$1<a href="/brow-sculpt-style" data-close>Brow Sculpt &amp; Style</a>')
     .replace(/(<li><a href="\/threading-tinting"[^>]*>Threading &amp; tinting<\/a><\/li>)/,'$1<li><a href="/brow-sculpt-style">Brow Sculpt &amp; Style</a></li>');
  h=courseNav(h,p);
  if(p===COURSE)h=h.replace('</head>',()=>ld(courseLd(SITE))+'</head>');
  if(p==='/')h=home(h);
  if(p==='/gallery')h=gallery(h);
  if(p==='/specials')h=specials(h);
  h=swap(films(h,p));
  // the offer has its own form, so it is not a choice in the appointment forms
  h=h.replace(/<option>(?:November special|A current special)<\/option>/g,'').replaceAll('/assets/img/og-v1.jpg','/_l/m/og-2026.jpg').replaceAll('The Bellezza Lash &amp; Beauty Spa logo on the reception wall','The Bellezza Lash &amp; Beauty Spa team in Ocean Township');
  let head='';
  const f=FAQ[p];
  if(f){
    const s=faqHtml(p,f);
    if(h.includes('<!--faq-->'))h=h.replace('<!--faq-->',()=>s);
    else{const i=['id="our-services"','id="get-in-touch"','id="reviews"'].map(k=>h.indexOf(k)).filter(i=>i>0).sort((a,b)=>a-b)[0];
      if(i){const j=h.lastIndexOf('<section',i);h=h.slice(0,j)+s+h.slice(j)}}
    head+=ld({'@context':'https://schema.org','@type':'FAQPage','@id':SITE+p+'#faq',mainEntity:f.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))});
  }
  const o=OFFERS[p];
  if(o)h=h.replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"Service"[\s\S]*?<\/script>/,'');
  if(o)head+=ld({'@context':'https://schema.org','@type':'Service','@id':SITE+p+'#service',name:o[0],serviceType:o[0],url:SITE+p,provider:{'@id':SITE+'/#salon'},areaServed:['Ocean Township','Oakhurst','Asbury Park','Long Branch','Eatontown','Deal'].map(n=>({'@type':'City',name:n+', NJ'})),offers:o[1].map(([n,x])=>({'@type':'Offer',name:n,price:String(x),priceCurrency:'USD'}))});
  h=h.replace(/("@type":"BeautySalon","name":"[^"]*",)/,'$1"priceRange":"$$$$","geo":{"@type":"GeoCoordinates","latitude":40.263435,"longitude":-74.046022},');
  if(p==='/')head=`<meta name="google-site-verification" content="${GOOGLE_VERIFY}">`+head;
  if(p==='/thank-you')h=h.replace(/<meta name="robots" content="[^"]*">/,'<meta name="robots" content="noindex, follow">');
  head+=`<link rel="stylesheet" href="/_l/polish.css?v=${V}">`;
  if(!PRIVATE.test(p))head+=`<script src="/_l/tracking.js?v=${V}" defer></script><script src="/_l/site.js?v=${V}" defer></script>`;
  return wording(h.replace('</head>',()=>head+'</head>'));
}

export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url), live=url.hostname===HOST;
    let p=url.pathname.length>1?url.pathname.replace(/\/+$/,'')||'/':'/';
    if(url.hostname==='blashbeautyspa.com')return Response.redirect(SITE+url.pathname+url.search,301);
    if(p==='/llms.txt'||p==='/BingSiteAuth.xml'||(p.startsWith('/_l/')&&!REDIR[p])){
      const a=await env.ASSETS.fetch(request), r=new Response(a.body,a);
      r.headers.set('strict-transport-security','max-age=31536000');
      if(p.endsWith('.pdf')||!live)r.headers.set('x-robots-tag','noindex');
      if(url.search)r.headers.set('cache-control','public, max-age=31536000, immutable');
      else if(/^\/_l\/[mp]\//.test(p))r.headers.set('cache-control','public, max-age=2592000');
      if(r.status>=400)r.headers.set('cache-control','no-store');
      return r;
    }
    const low=p.toLowerCase();
    let to=REDIR[low]||(low.startsWith('/online-store')||low.startsWith('/gift-cards/')?'/gift-cards':low.startsWith('/_files/')&&low.endsWith('.pdf')?'/lash-extensions#prices':null);
    if(HELD[low])return Response.redirect(url.origin+HELD[low]+url.search,302); // lash lifting is on hold, see wording.js
    if(to){const [a,b]=to.split('#');return Response.redirect(url.origin+a+url.search+(b?'#'+b:''),301)}
    // Client Manager back end (crm/): our own Google Sheet and script. Without these settings the calls go to the old back end, as before.
    if(crmReady(env)){
      const f=p==='/api/crm'?handleCrm:p==='/api/request'?handleRequest:p==='/api/collect'?handleCollect:p==='/api/consent'?handleConsent:null;
      if(f){const r=await f(request,env,ctx.waitUntil.bind(ctx)), a=new Response(r.body,r);a.headers.set('x-robots-tag','noindex, nofollow');a.headers.set('x-crm-backend','own');a.headers.set('strict-transport-security','max-age=31536000');return a}
    }
    // everything else comes from the site Adnan built
    const up=new Request(ORIGIN+(NEW[p]?'/hydralips':p==='/threading'?'/threading-tinting':url.pathname)+url.search,request), hd=new Headers(up.headers);
    for(const k of ['origin','referer']){const v=hd.get(k);if(v&&v.startsWith(url.origin))hd.set(k,v.replace(url.origin,ORIGIN))}
    hd.delete('if-none-match');hd.delete('if-modified-since');
    const res=await fetch(new Request(up,{headers:hd,redirect:'manual'}));
    const out=new Headers(res.headers), loc=out.get('location');
    if(loc)out.set('location',loc.replace(ORIGIN,url.origin));
    out.delete('report-to');out.delete('nel');out.set('strict-transport-security','max-age=31536000');
    const priv=PRIVATE.test(p);
    if(res.ok&&request.method==='GET'&&(p==='/admin/admin.js'||p==='/admin/admin.css')){
      const t=await res.text(), c=p.endsWith('.js')?crmJs(t):{ok:true,js:t+crmCss};
      out.delete('etag');out.delete('last-modified');out.delete('content-length');out.set('cache-control','no-cache');out.set('x-crm-offer',c.ok?'on':'off');out.set('x-robots-tag','noindex, nofollow');
      return new Response(c.js,{status:200,headers:out});
    }
    if(live&&!/^\/(admin|api)/.test(p)&&p!=='/thank-you')out.delete('x-robots-tag');else out.set('x-robots-tag','noindex, nofollow');
    if(p==='/sitemap.xml'&&res.ok){
      const day='2026-12-24', x=text((await res.text()).replace(/<url>(?:(?!<\/url>)[\s\S])*eyelashliftconsentform[\s\S]*?<\/url>\s*/,'')).replace(/<lastmod>[^<]*/g,'<lastmod>'+day).replace('</urlset>',Object.keys(NEW).map(u=>`  <url><loc>${SITE+u}</loc><lastmod>${day}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n`).join('')+'</urlset>');
      out.delete('etag');out.delete('content-length');return new Response(x,{status:200,headers:out});
    }
    if(p==='/site.webmanifest'&&res.ok){out.delete('etag');out.delete('content-length');return new Response(text(await res.text()),{status:200,headers:out})}
    if(/^\/(admin|api)/.test(p)||!(out.get('content-type')||'').includes('text/html')||!res.body||request.method!=='GET')return new Response(res.body,{status:res.status,headers:out});
    out.delete('etag');out.delete('content-length');out.delete('last-modified');
    if(!priv)out.set('content-security-policy',CSP);
    out.set('cache-control','public, max-age=0, must-revalidate');
    const html=await res.text();
    return new Response(res.status===200?polish(html,p):wording(courseNav(html,p).replace('</head>',`<link rel="stylesheet" href="/_l/polish.css?v=${V}"></head>`)),{status:res.status,headers:out});
  }
};
