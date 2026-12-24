// SEO data per page. Every fact comes from the client's own site and price list.
export const FAQ={
 '/lash-extensions':[
  ['How much do eyelash extensions cost in Ocean Township?','At Bellezza, natural-coverage sets are $198 classic, $238 hybrid and $312 volume. Full coverage is $238, $288 and $358. Fills start at $63.'],
  ['How long do lash extensions last?','Lash extensions typically last 3-6 weeks, depending on your natural lash cycle and how well you care for them. Fills are recommended every 2-4 weeks.'],
  ['What is the difference between classic, hybrid and volume lashes?','Classic is one extension on each natural lash and looks the most natural. Volume uses hand made fans of thinner, lighter lashes for a dramatic look. Hybrid is a 50/50 blend of the two and is our most popular set.'],
  ['Can I get a fill if another salon did my lashes?','Yes. At least 30% of the lashes must still be on. The first fill is a 1.5-hour appointment: $88 classic, $108 hybrid or $123 volume.'],
  ['How long does a full set take?','Plan to relax with your eyes closed for about 60–100 minutes, depending on the set.']],
 '/threading-tinting':[
  ['How much is eyebrow threading at Bellezza?','Eyebrow threading is $20. Eyebrow tinting is $20, and eyebrow shaping and tinting together is $40. Full face threading is $54.'],
  ['Do you thread more than eyebrows?','Yes. We also thread the upper lip, lower lip, chin, forehead, side burns, cheeks and full face, from $8.'],
  ['How long does a brow or lash tint last?','Up to 6 weeks. Our tint formula has a plant and vegetable base.'],
  ['Who does the threading?','Yogi Suthar is our brow artist, in our studio at 883 W Park Ave in Ocean Township, NJ.']],
 '/waxing':[
  ['How long does waxing last?','You can expect results to last from two to eight weeks. Waxing removes the hair from the root, so skin stays smooth longer than with shaving.'],
  ['How much is facial waxing?','Eyebrows are $20, upper lip $10, chin $10 and full face $54. Body waxing is priced by area: call (732) 508-6375 for a price.'],
  ['How do I prepare for a wax?','Exfoliate your skin the day before and avoid using lotions the day of your wax.']],
 '/facials':[
  ['How much is a facial at Bellezza?','60-minute facials are $120, the Bellezza Microdermabrasion Facial is $142, and the 30-minute Express Diamond Tip Microdermabrasion is $98.'],
  ['Which facial is right for my skin?','Hydra Glow is made for dry or dull skin, Acne Clear for breakouts and congestion, and Age-Defy to firm and smooth. The Signature Facial is customized to your skin.'],
  ['What happens during a facial?','A Bellezza facial can include skin analysis, steam, cleansing, microdermabrasion, a mask with ice globes, a custom serum, LED and moisturizer.']],
 '/lash-lift':[
  ['How much is a lash lift in Ocean Township?','At Bellezza a lash lift is $113 with serum included. A lash lift and tint together is $163.'],
  ['How long does a lash lift last?','Up to 6-8 weeks.'],
  ['What is the difference between a lash lift and lash extensions?','A lash lift is a perm that lifts and curls your own lashes. Extensions add synthetic lashes to your natural ones for more length and fullness, and need fills every 2-4 weeks.'],
  ['Can I add a tint?','Yes. A lash tint is $53 on its own, or $163 together with the lift. The tint lasts up to 6 weeks.']],
 '/brow-lamination':[
  ['How much is brow lamination in Ocean Township?','Brow lamination at Bellezza is $150, with complimentary brow threading, tinting and serum.'],
  ['How long does brow lamination last?','Laminated brows are designed to last between 4-8 weeks.'],
  ['Is threading or tinting extra?','No. Brow threading, tinting and serum are included in the $150 price.']],
};
const L='Eyelash extensions';
export const OFFERS={
 '/lash-extensions':[L,[['Classic set, natural coverage',198],['Classic set, full coverage',238],['Hybrid set, natural coverage',238],['Hybrid set, full coverage',288],['Volume set, natural coverage',312],['Volume set, full coverage',358]]],
 '/threading-tinting':['Eyebrow threading and tinting',[['Eyebrow threading',20],['Eyebrow tinting',20],['Eyebrow shaping and tinting',40],['Full face threading',54],['Eyelash tinting',53]]],
 '/waxing':['Waxing',[['Eyebrow waxing',20],['Upper lip waxing',10],['Chin waxing',10],['Full face waxing',54]]],
 '/facials':['Facials',[['Bellezza Microdermabrasion Facial',142],['Bellezza Signature Facial',120],['Hydra Glow Facial',120],['Acne Clear Facial',120],['Age-Defy Facial',120],['Diamond Tip Microdermabrasion (Express)',98]]],
 '/hydralips':['Hydra Lips treatment',[['Hydra Lips',99]]],
 '/makeup-application':['Makeup application',[['Makeup application',85]]],
 '/lash-lift':['Lash lift and tint',[['Lash lift',113],['Lash lift and tint',163],['Lash tint',53]]],
 '/brow-lamination':['Brow lamination',[['Brow lamination',150]]],
};
export const H1={'/lash-extensions':'Eyelash extensions in Ocean Township.','/threading-tinting':'Eyebrow threading &amp; tinting.','/waxing':'Waxing in Ocean Township.','/facials':'Facials in Ocean Township.','/hydralips':'Hydra Lips treatment.'};
export const TITLE={
 '/lash-extensions':['Eyelash Extensions in Ocean Township, NJ | Bellezza','Classic, hybrid and volume eyelash extensions in Ocean Township, NJ from $198, with fills from $63. See every price and request your set at Bellezza.'],
 '/threading-tinting':['Eyebrow Threading in Ocean Township, NJ | Bellezza','Eyebrow threading $20 and brow tinting $20 in Ocean Township, NJ, near Asbury Park and Long Branch. See all face threading prices and request a visit.'],
};
const img=(p,alt,w,h)=>`<img src="${p}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${alt}">`;
const menu=r=>`<ul class="menu">${r.map(([n,p,t])=>`<li><span class="menu__n">${n}</span><span class="menu__p">${p}</span>${t?`<span class="menu__d">${t}</span>`:''}</li>`).join('')}</ul>`;
const page=o=>`<section class="ph" data-hero aria-label="${o.h1}"><div class="wrap ph__in"><div><nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="/">Home</a></li><li><a href="/services">Services</a></li><li>${o.name}</li></ol></nav><p class="caps">${o.name}</p><h1 id="h1" class="ph__h">${o.h1}</h1><p class="ph__lede">${o.lede}</p><div class="ph__cta"><a class="btn btn--pink btn--lg" href="/contact#book">Request an appointment</a><a class="btn btn--glass btn--lg" href="tel:+17325086375">Call (732) 508-6375</a></div></div><figure class="ph__fig">${o.hero.replace('loading="lazy"','fetchpriority="high"')}</figure></div></section>
<section class="ed" id="prices" aria-labelledby="h-p"><div class="wrap ed__grid"><figure class="ed__fig">${o.fig}<figcaption>${o.cap}</figcaption></figure><div class="ed__copy"><p class="caps">Prices</p><h2 id="h-p" class="h2">${o.h2}</h2>${menu(o.menu)}<div class="ed__acts"><a class="btn btn--ink" href="/contact#book">${o.cta}</a><a class="tlink" href="${o.next[0]}">${o.next[1]}</a></div></div></div></section>
<!--faq-->`;
export const NEW={
 '/lash-lift':{name:'Lash lift &amp; tint',title:'Lash Lift & Tint in Ocean Township, NJ | Bellezza',desc:'Lash lift $113 or lash lift and tint $163 in Ocean Township, NJ. Lifts and curls your own lashes for up to 6-8 weeks. Request a visit at Bellezza.',
  main:page({name:'Lash lift &amp; tint',h1:'Lash lift &amp; tint in Ocean Township.',lede:'A low maintenance lash perm that lifts, curls and enhances your own natural lashes for up to 6-8 weeks. Add a tint for a darker, more defined look.',hero:img('/assets/img/lift-result-800-v2.webp','Lifted, tinted natural lashes after a lash lift',1600,2000),fig:img('/assets/live/gallery-10-800.webp','Lash lift at Bellezza',800,1000),cap:'Lash lift at Bellezza',h2:'Lash lift menu.',menu:[['Lash Lift','$113','Includes serum.'],['Lash Lift &amp; Tint','$163','Serum included.'],['Lash Tint','$53','Plant and vegetable base. Lasts up to 6 weeks.']],cta:'Request a lash lift',next:['/lash-extensions','Compare lash extensions']})},
 '/brow-lamination':{name:'Brow lamination',title:'Brow Lamination in Ocean Township, NJ | Bellezza',desc:'Brow lamination in Ocean Township, NJ for $150, with brow threading, tinting and serum included. Fuller, fluffier brows for 4-8 weeks at Bellezza.',
  main:page({name:'Brow lamination',h1:'Brow lamination in Ocean Township.',lede:'Thick, fluffy brows with more definition, color and shape. Brow threading, tinting and serum are all included, and results are designed to last 4-8 weeks.',hero:img('/assets/live/svc-brows-800.webp','Brow service at Bellezza',1000,1250),fig:img('/assets/live/gallery-14-800.webp','Eyebrow shaping at Bellezza',800,1000),cap:'Brows at Bellezza',h2:'Brow lamination.',menu:[['Brow Lamination','$150','Complimentary brow threading, tinting and serum.'],['Eyebrow Shaping &amp; Tinting','$40'],['Eyebrow Threading','$20'],['Eyebrow Tinting','$20']],cta:'Request brow lamination',next:['/threading-tinting','See threading and tinting']})},
};
