// Service names and workshop wording requested by Gina on 2026-12-27 (New Jersey rules).
// Runs last on every page, because the base pages come from another project and still carry the old names.
// HOLD: lash lifting is unpublished until Gina hears from the Board. "Lash Curl Enhancement" is the name she has in mind;
// do not publish it until she confirms the service and its description.
const A='(?:&amp;|&)';
const re=(s,f='g')=>new RegExp(s.replaceAll('&&',A),f);
export const COLOR='Temporary cosmetic brow makeup that adds color and definition to your brows. No dye and no henna.';
export const SCULPT='Temporary, non-chemical brow styling that shapes and defines your brows.';
export const LICENSE='All participants must hold a valid cosmetology and hairstyling license or esthetician (skin care specialist) license to attend our 360 Lash Workshop. Upon successful completion of the workshop, participants will receive a Certificate of Completion.';
export const NOTLICENSE='The workshop does not provide a professional license and does not qualify an unlicensed individual to perform lash services.';
export const MOVED={'/threading-tinting':'/threading','/brow-lamination':'/brow-sculpt-style'};
// temporary (302) while lash lifting is on hold
export const HELD={'/lash-lift':'/lash-extensions','/lash-lifts':'/lash-extensions','/eyelashliftconsentform':'/eyelashconsentform','/copy-of-eyelash-consent-form':'/eyelashconsentform'};
const li=(n,p,d)=>`<li><span class="menu__n">${n}</span><span class="menu__p">${p}</span>${d?`<span class="menu__d">${d}</span>`:''}</li>`;
const BROWS=[li('Brow Color Enhancement','Call for price',COLOR),li('<a href="/brow-sculpt-style">Brow Sculpt &amp; Style</a>','Call for price',SCULPT)].join('');
const BAD=/tint|henna|laminat|lash[ -]?lift|lifted/i;

// structured data: drop the retired services, rename what is left
function ld(o){
  if(Array.isArray(o))return o.map(ld).filter(x=>x!==null);
  if(!o||typeof o!=='object')return typeof o==='string'?text(o):o;
  const n=o['@type']==='Offer'?(o.itemOffered?.name||o.name||''):o['@type']==='Question'?o.name:'';
  if(n&&BAD.test(n))return null;
  return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,ld(v)]).filter(([,v])=>v!==null));
}
// phrases, used in copy, descriptions and structured data alike
export function text(s){
  return s.replaceAll('/threading-tinting','/threading').replaceAll('/brow-lamination','/brow-sculpt-style')
    .replace(/and tailored brow tints/g,'and brow color enhancement')
    .replace(/lash extensions, lash lifts, brow lamination, threading/gi,m=>(m[0]==='L'?'L':'l')+'ash extensions, eyebrow threading, brow styling')
    .replace(/(lash extensions), lash lifts,/gi,'$1,')
    .replace(re('Threading && Tinting in Ocean Township'),'Eyebrow Threading in Ocean Township')
    .replace(/Eyebrow threading, brow and lash tinting, brow lamination and facial waxing/g,'Eyebrow threading, brow styling and facial waxing')
    .replace(re('Our services also include threading && tinting,'),'Our services also include eyebrow threading,')
    .replace(/50% off eyebrow threading and eyebrow tinting/g,'50% off eyebrow threading for new clients')
    .replace(re('Threading && tinting'),'Eyebrow threading')
    .replace(/Brow lamination/gi,'Brow Sculpt &amp; Style')
    .replace(/360 Lash Extension Course/g,'360 Lash Workshop');
}
export function wording(h){
  // structured data first, so names are matched before they are renamed
  h=h.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g,(m,a,j,b)=>{try{return a+JSON.stringify(ld(JSON.parse(j))).replaceAll('&amp;','&').replace(/</g,'\\u003c')+b}catch(e){return m}});
  // services page and the brow block on the threading and waxing pages
  h=h.replace(/<section class="ed ed--flip blk--soft" id="lift"[\s\S]*?<\/section>\s*/,'')
    .replace(/(<section class="ed" id="brows"[\s\S]*?<\/section>)/,s=>s
      .replace(/<p class="caps">[^<]*<\/p>/,'<p class="caps">Brows</p>').replace(/(<h2 id="h-brows"[^>]*>)[^<]*/,'$1Threading &amp; brow styling.')
      .replace(/<p class="lede">[\s\S]*?<\/p>/,'<p class="lede">Start with precise eyebrow threading, then add temporary brow color or styling for a more defined look.</p>')
      .replace(/<ul class="menu">[\s\S]*?<\/ul>/,u=>`<ul class="menu">${(u.match(/<li><span class="menu__n">Eyebrow Threading<\/span>[\s\S]*?<\/li>/)||[''])[0]}${BROWS}</ul>`))
    .replace(/(<section class="ed[^"]*" id=")tinting(" aria-labelledby=")h-tint("[\s\S]*?<\/section>)/,(m,a,b,c)=>a+'brow-styling'+b+'h-bs'+c
      .replace(/<p class="caps">[^<]*<\/p>/,'<p class="caps">Brows</p>').replace(/<h2 id="h-tint"([^>]*)>[^<]*/,'<h2 id="h-bs"$1>Brow color &amp; styling.')
      .replace(/<ul class="menu">[\s\S]*?<\/ul>/,()=>`<ul class="menu">${BROWS}</ul>`));
  if(h.includes('id="brows"'))for(const [a,b] of [['03','02'],['04','03'],['05','04'],['06','05'],['07','06'],['08','07'],['09','08']])h=h.replace(`<span class="ed__num" aria-hidden="true">${a}</span>`,`<span class="ed__num" aria-hidden="true">${b}</span>`);
  // lash extensions page
  h=h.replace(/<li id="lash-lift">[\s\S]*?<\/ul>\s*<\/li>\s*/,'').replace(re('Fills, upgrades && lash lift'),'Fills &amp; upgrades')
    .replace(/<p class="lede"><a href="\/_l\/bellezza-service-prices\.pdf">[^<]*<\/a><\/p>/,'')
    .replace(/<li>Do not perm or tint your lashes[^<]*<\/li>/,'').replaceAll('/_l/bellezza-lash-aftercare-guide.pdf','/_l/bellezza-lash-aftercare-guide-v2.pdf');
  // FAQ entries about held or retired services
  h=h.replace(/<details\b[^>]*>\s*<summary[^>]*>(?:(?!<\/summary>)[\s\S])*?(?:lash lift|laminated)[\s\S]*?<\/details>\s*/gi,'');
  // menus, jump links, footer
  h=h.replace(/<li><a href="[^"]*(?:#lift|lash-lift|eyelashliftconsentform)"[^>]*>[^<]*<\/a><\/li>/g,'').replace(/<a href="[^"]*(?:lash-lift|eyelashliftconsentform)"[^>]*>[^<]*<\/a>/g,'');
  // request forms
  h=h.replace(re('<option>(?:Lash lift && tint|Lash lift|Lash tint)</option>'),'').replace(/<option>Brow lamination<\/option>/g,'<option>Brow Sculpt &amp; Style</option>')
    .replace(re('<option>Eyebrow shaping && tinting</option>'),'<option>Brow Color Enhancement</option>').replace(re('data-service="Eyebrow shaping && tinting"'),'data-service="Threading or waxing"');
  // a client review that names the retired brow service (we never edit a client's words, so it comes off)
  h=h.replace(/<li><h3>Marilynn Laws<\/h3>[\s\S]*?<\/li>/g,'');
  // threading page intro
  h=h.replace(/ Pair it with a custom brow tint[\s\S]*?defined look\.<\/p>/,' Add Brow Color Enhancement or Brow Sculpt &amp; Style for a temporary, more defined look.</p>');
  // 360 Lash Workshop, on the About and Team pages
  h=h.replace(/<section class="blk dark" aria-labelledby="h-academy">[\s\S]*?<\/section>/,s=>s
    .replace(/<p class="caps">Class<\/p>/,'<p class="caps">For licensed professionals</p>').replace(/(<h2 id="h-academy"[^>]*>)[^<]*/,'$1360 Lash Workshop.')
    .replace(/<p>Through hands-on training[\s\S]*?<\/p>\s*/,'')
    .replace(/<p class="lede">[\s\S]*?<\/p>/,()=>`<p class="lede">Our 360 Lash Workshop is designed for licensed beauty professionals ready to master the art of creating flawless, custom lash looks. Through hands-on training and expert guidance, you&rsquo;ll learn application techniques, styling, lash health, and client care. Gina, Allison and Francy teach it right here at Bellezza.</p><div class="lic"><h3>Before you register</h3><p>${LICENSE}</p><p>${NOTLICENSE}</p></div>`));
  h=h.replaceAll('>See the course','>See the workshop');
  // everything that is left, outside the structured data
  return h.split(/(<script type="application\/ld\+json">[\s\S]*?<\/script>)/).map((x,i)=>i%2?x:text(x)).join('');
}
