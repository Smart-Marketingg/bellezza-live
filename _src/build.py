"""Build the Bellezza homepage preview.
Usage: python3 _src/build.py
Reads content/site.json, content/services.json, _src/images.json, _src/film/hero.json.
Writes index.html, 404.html, robots.txt, _headers (preview = noindex)."""
import json, os, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p: json.load(open(os.path.join(ROOT, p)))
SITE, SVC, IMG = J('content/site.json'), J('content/services.json'), J('_src/images.json')
FILM = J('_src/film/hero.json') if os.path.exists(os.path.join(ROOT, '_src/film/hero.json')) else None
V = '20261112b'
E = html.escape
NOW = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5)))


def img(name, alt, sizes='100vw', cls='', eager=False, extra=''):
    W, H, widths = IMG[name]
    src = f'/assets/img/{name}-{widths[0]}.webp'
    srcset = ', '.join(f'/assets/img/{name}-{w}.webp {w}w' for w in widths)
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    c = f' class="{cls}"' if cls else ''
    return (f'<img{c} src="{src}" srcset="{srcset}" sizes="{sizes}" width="{W}" height="{H}" {load} decoding="async" '
            f'alt="{E(alt)}"{extra}>')


def money(n):
    return f'${n:,}'


ICON = {
    'phone': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z"/></svg>',
    'pin': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    'cal': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm12 8H5v10h14z"/></svg>',
    'ig': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.3A4.7 4.7 0 1 0 16.7 12 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 3-3 3 3 0 0 1-3 3zm6-7.9a1.1 1.1 0 1 1-1.1-1.1A1.1 1.1 0 0 1 18 7.1zM21.9 8a5.5 5.5 0 0 0-1.5-3.9A5.5 5.5 0 0 0 16.5 2.6C15 2.5 9 2.5 7.5 2.6a5.5 5.5 0 0 0-3.9 1.5A5.5 5.5 0 0 0 2.1 8C2 9.5 2 14.5 2.1 16a5.5 5.5 0 0 0 1.5 3.9 5.5 5.5 0 0 0 3.9 1.5c1.5.1 7.5.1 9 0a5.5 5.5 0 0 0 3.9-1.5 5.5 5.5 0 0 0 1.5-3.9c.1-1.5.1-6.5 0-8zm-2 9.6a3 3 0 0 1-1.7 1.7c-1.2.5-4 .4-5.2.4s-4.1.1-5.2-.4a3 3 0 0 1-1.7-1.7c-.5-1.2-.4-4-.4-5.3s-.1-4.1.4-5.2A3 3 0 0 1 6 5.4c1.2-.5 4-.4 5.3-.4s4.1-.1 5.2.4a3 3 0 0 1 1.7 1.7c.5 1.2.4 4 .4 5.2s.1 4.1-.4 5.3z"/></svg>',
    'fb': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8.5V6.6c0-.8.5-1 .9-1H17V2h-3.1C10.5 2 9.8 4.6 9.8 6.3v2.2H8V12h1.8v10H14V12h2.8l.4-3.5z"/></svg>',
    'arrow': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 5.3 19.9 12l-6.7 6.7-1.4-1.4 4.3-4.3H4v-2h12.1l-4.3-4.3z"/></svg>',
    'star': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>',
    'pause': '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pause" d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z"/><path class="i-play" d="M8 5v14l11-7z"/></svg>',
    'plus': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
}
STARS = '<span class="stars" aria-hidden="true">' + ICON['star'] * 5 + '</span>'

# lash look pictograms: one stroke (classic), stroke + fan (hybrid), fan (volume)
def picto(kind):
    if kind == 'classic':
        g = ''.join(f'<path d="M{8 + i * 9} 30 q 1 -12 5 -20"/>' for i in range(5))
    elif kind == 'hybrid':
        g = ''
        for i in range(5):
            x = 8 + i * 9
            if i % 2:
                g += f'<path d="M{x} 30 q -1 -11 -4 -18"/><path d="M{x} 30 q 1 -12 3 -20"/><path d="M{x} 30 q 3 -11 8 -17"/>'
            else:
                g += f'<path d="M{x} 30 q 1 -12 5 -20"/>'
    else:
        g = ''
        for i in range(5):
            x = 8 + i * 9
            g += f'<path d="M{x} 30 q -2 -10 -6 -17"/><path d="M{x} 30 q -1 -11 -2 -19"/><path d="M{x} 30 q 1 -12 3 -20"/><path d="M{x} 30 q 3 -11 7 -18"/>'
    return f'<svg class="picto" viewBox="0 0 54 34" aria-hidden="true"><path class="picto__lid" d="M2 31 Q27 36 52 31"/>{g}</svg>'


# ------------------------------------------------------------------ chrome
NAV = [('#lashes', 'Lash sets'), ('#services', 'Brows & skin'), ('#first-visit', 'First visit'), ('#team', 'Team'), ('#visit', 'Visit')]


def header():
    nav = ''.join(f'<a href="{h}">{t}</a>' for h, t in NAV)
    sheet = ''.join(f'<a href="{h}" data-close>{t}<span>{ICON["arrow"]}</span></a>' for h, t in NAV)
    return f'''<a class="skip" href="#main">Skip to content</a>
<header class="hd" data-hd>
  <div class="hd__in wrap">
    <a class="hd__logo" href="/" aria-label="Bellezza Lash &amp; Beauty Spa, home"><span class="logo" aria-hidden="true"></span></a>
    <nav class="hd__nav" aria-label="Main">{nav}</nav>
    <div class="hd__act">
      <a class="hd__tel" href="tel:{SITE["tel"]}">{ICON["phone"]}<span>{SITE["phone"]}</span></a>
      <a class="btn btn--pink hd__cta" href="#book">Request an appointment</a>
      <button class="hd__menu" type="button" popovertarget="sheet" aria-label="Open menu"><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="sheet" id="sheet" popover>
  <div class="sheet__top"><span class="logo" aria-hidden="true"></span><button type="button" class="sheet__x" popovertarget="sheet" popovertargetaction="hide" aria-label="Close menu">{ICON["plus"]}</button></div>
  <nav class="sheet__nav" aria-label="Menu">{sheet}</nav>
  <div class="sheet__foot">
    <a class="btn btn--pink" href="#book" data-close>Request an appointment</a>
    <a class="btn btn--line" href="tel:{SITE["tel"]}">Call {SITE["phone"]}</a>
  </div>
</div>'''


def footer():
    hours = ''.join(f'<li><span>{d}</span><span>{fmt_hours(o, c)}</span></li>' for d, o, c in SITE['hours'])
    return f'''<footer class="ft">
  <div class="wrap ft__grid">
    <div class="ft__brand">
      <span class="logo logo--ft" role="img" aria-label="Bellezza Lash &amp; Beauty Spa"></span>
      <p>Lash extensions, lash lifts, brows, facials and more in Ocean Township, NJ, since {SITE["since"]}.</p>
      <div class="ft__social"><a href="{SITE["instagram"]}" aria-label="Instagram">{ICON["ig"]}</a><a href="{SITE["facebook"]}" aria-label="Facebook">{ICON["fb"]}</a></div>
    </div>
    <div>
      <h2 class="caps">Visit</h2>
      <p>{SITE["street"]}<br>{SITE["plaza"]}<br>{SITE["town"]}, {SITE["state"]} {SITE["zip"]}</p>
      <p><a href="tel:{SITE["tel"]}">{SITE["phone"]}</a><br><a href="mailto:{SITE["email"]}">{SITE["email"]}</a></p>
    </div>
    <div>
      <h2 class="caps">Hours</h2>
      <ul class="ft__hours">{hours}</ul>
    </div>
    <div>
      <h2 class="caps">Explore</h2>
      <ul class="ft__links">{''.join(f'<li><a href="{h}">{t}</a></li>' for h, t in NAV)}<li><a href="#faq">FAQ &amp; policies</a></li><li><a href="{SITE["academy"]}">360 Lash Academy</a></li></ul>
    </div>
  </div>
  <div class="wrap ft__base"><span>&copy; {NOW.year} Bellezza Lash &amp; Beauty Spa</span><span>Website by Smart Marketing</span></div>
</footer>
<nav class="dock" data-dock aria-label="Quick actions">
  <a href="tel:{SITE["tel"]}">{ICON["phone"]}<span>Call</span></a>
  <a class="dock__main" href="#book">{ICON["cal"]}<span>Request</span></a>
  <a href="{SITE["maps"]}">{ICON["pin"]}<span>Directions</span></a>
</nav>'''


def fmt_t(t):
    h, m = map(int, t.split(':'))
    s = f'{(h - 1) % 12 + 1}' + (f':{m:02d}' if m else '')
    return s + (' AM' if h < 12 else ' PM')


def fmt_hours(o, c):
    return 'Closed' if not o else f'{fmt_t(o)} – {fmt_t(c)}'


# ------------------------------------------------------------------ sections
def hero():
    f = FILM
    phone = panels = ''
    if f:
        p = f['phone']
        phone = (f'<div class="hero__film hero__film--phone" data-film="phone">'
                 f'<picture><source media="(min-width: 900px)" srcset="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">'
                 f'<img class="hero__poster" src="{p["poster"]}" width="720" height="1280" alt="" fetchpriority="high"></picture>'
                 f'<video muted playsinline loop preload="none" data-av1="{p["av1"]}" data-h264="{p["h264"]}" aria-hidden="true"></video></div>')
        cells = ''
        for i, (pn, label) in enumerate(zip(f['panels'], ('The craft', 'The look', 'The studio'))):
            pri = 'fetchpriority="high"' if i == 1 else 'loading="eager"'
            cells += (f'<figure class="pan pan--{i}" data-film="panel" data-offset="{[0, 1.4, 2.3][i]}">'
                      f'<picture><source media="(max-width: 899px)" srcset="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">'
                      f'<img class="hero__poster" src="{pn["poster"]}" width="608" height="1080" alt="" {pri}></picture>'
                      f'<video muted playsinline loop preload="none" data-av1="{pn["av1"]}" data-h264="{pn["h264"]}" aria-hidden="true"></video>'
                      f'<figcaption>{label}</figcaption></figure>')
        panels = f'<div class="hero__panels" aria-hidden="true">{cells}</div>'
    r = SITE['rating']
    return f'''<section class="hero" aria-labelledby="h-hero" data-hero>
  {phone}
  <div class="hero__in wrap">
    <div class="hero__copy">
      <div class="neon" aria-hidden="true"><span class="neon__logo"></span></div>
      <p class="caps hero__kick">Ocean Township, NJ <i></i> Since {SITE["since"]}</p>
      <h1 id="h-hero" class="hero__h"><span class="hero__h1">It&rsquo;s all about the eyes.</span><span class="hero__h2">Lash extensions, lash lifts, brows and facials at Bellezza Lash &amp; Beauty Spa.</span></h1>
      <div class="hero__cta">
        <a class="btn btn--pink btn--lg" href="#book">Request an appointment</a>
        <a class="btn btn--glass btn--lg" href="#lashes">See lash prices</a>
      </div>
      <a class="hero__rate" href="#reviews">{STARS}<b>{r["value"]}</b><span>from {r["count"]} Google reviews</span></a>
    </div>
    {panels}
  </div>
  <button class="hero__pause" type="button" data-film-toggle aria-pressed="false" aria-label="Pause the background video">{ICON["pause"]}</button>
</section>'''


def specials():
    s = SITE['specials']
    rows = ''
    for it in s['items']:
        if 'price' in it:
            price = f'<span class="sp__now">{money(it["price"])}</span><s class="sp__was"><span class="vh">Regular price </span>{money(it["regular"])}</s>'
        else:
            price = f'<span class="sp__now">${it["off"]} off</span>'
        rows += f'<li><span class="sp__name">{E(it["name"])}</span><span class="sp__price">{price}</span></li>'
    end = datetime.datetime.fromisoformat(s['ends'])
    return f'''<section class="sp" aria-labelledby="h-sp" data-expires="{s["ends"]}">
  <div class="wrap sp__in">
    <div class="sp__head"><h2 id="h-sp" class="sp__h">{E(s["title"])}</h2><p class="sp__end">Through {end.strftime("%B")} {end.day}</p></div>
    <ul class="sp__list">{rows}</ul>
    <a class="btn btn--ink" href="#book" data-service="November special">Request a special</a>
  </div>
</section>'''


def shed_svg(n=36):
    """An upper lash line drawn as an arc with n extensions. Each lash gets a seeded 'shed day' (5-40),
    so the illustration thins out the same way every time as the days-since-visit slider moves."""
    import math, random
    rnd = random.Random(11)
    A, C, B = (16, 64), (150, 22), (304, 50)
    days = [rnd.uniform(5, 40) for _ in range(n)]
    out = []
    for i in range(n):
        t = 0.04 + 0.92 * i / (n - 1)
        px = (1 - t) ** 2 * A[0] + 2 * (1 - t) * t * C[0] + t ** 2 * B[0]
        py = (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * C[1] + t ** 2 * B[1]
        tx = 2 * (1 - t) * (C[0] - A[0]) + 2 * t * (B[0] - C[0])
        ty = 2 * (1 - t) * (C[1] - A[1]) + 2 * t * (B[1] - C[1])
        m = math.hypot(tx, ty); tx, ty = tx / m, ty / m
        nx, ny = ty, -tx                      # normal pointing up
        L = 13 + 15 * t ** 1.1
        qx, qy = px + nx * L * .62, py + ny * L * .62
        ex, ey = px + nx * L + tx * L * .42, py + ny * L + ty * L * .42
        out.append(f'<path data-d="{days[i]:.1f}" d="M{px:.1f} {py:.1f}Q{qx:.1f} {qy:.1f} {ex:.1f} {ey:.1f}"/>')
    lid = f'<path class="shed__lid" d="M{A[0]} {A[1]}Q{C[0]} {C[1]} {B[0]} {B[1]}"/>'
    return f'<svg viewBox="0 0 320 76" data-shed>{lid}<g class="shed__lashes">{"".join(out)}</g></svg>'


def find_set():
    L = SVC['lashes']
    looks = ''
    for i, lk in enumerate(L['looks']):
        chk = ' checked' if lk['id'] == 'hybrid' else ''
        looks += (f'<label class="opt opt--look"><input type="radio" name="look" value="{lk["id"]}"{chk}>'
                  f'<span class="opt__box">{picto(lk["id"])}<b>{lk["name"]}</b><small>{lk["label"]}</small></span></label>')
    covs = ''
    for c in L['coverage']:
        chk = ' checked' if c['id'] == 'natural' else ''
        pct = '60–70%' if c['id'] == 'natural' else '90–100%'
        covs += (f'<label class="opt opt--cov"><input type="radio" name="cov" value="{c["id"]}"{chk}>'
                 f'<span class="opt__box"><b>{c["name"].split()[0]}</b><small>{pct} of your lashes</small></span></label>')
    p0 = L['prices']['natural']['hybrid']
    lashes = shed_svg()
    return f'''<section class="fs" id="lashes" aria-labelledby="h-fs" data-set>
  <div class="wrap fs__grid">
    <div class="fs__head">
      <p class="caps">Lash extensions</p>
      <h2 id="h-fs" class="h2">Find your set.</h2>
      <p class="lede">Three looks, two coverages and one clear price list. Pick yours and see the price of a new set and every fill.</p>
    </div>
    <figure class="fs__stage">
      {img("lash-closed", "A finished set of lash extensions, eyes closed", "(min-width: 1100px) 40vw, 100vw", "fs__photo")}
      <figcaption class="fs__count"><span>Up to</span> <b data-set-count>70</b> <span>extensions per eye</span></figcaption>
    </figure>
    <form class="fs__ui" data-set-form onsubmit="return false">
      <fieldset class="fs__step"><legend><span class="n">1</span> Pick your look</legend><div class="opts opts--3">{looks}</div></fieldset>
      <fieldset class="fs__step"><legend><span class="n">2</span> Pick your coverage</legend><div class="opts opts--2">{covs}</div></fieldset>
      <div class="board" aria-live="polite">
        <div class="board__main"><span class="caps">New set</span><span class="board__price" data-set-price>{money(p0[0])}</span></div>
        <ul class="board__fills">
          <li><span>Week 1 fill</span><b data-fill="1">{money(p0[1])}</b></li>
          <li><span>Week 2 fill</span><b data-fill="2">{money(p0[2])}</b></li>
          <li><span>Week 3 fill</span><b data-fill="3">{money(p0[3])}</b></li>
        </ul>
        <p class="board__text" data-set-text>{E(L["looks"][1]["text"])}</p>
      </div>
      <fieldset class="fs__step fs__clock"><legend><span class="n">3</span> Already wearing lashes? Find your fill price</legend>
        <div class="shed" aria-hidden="true">{lashes}<span class="shed__note">Illustration: lashes shed naturally between fills</span></div>
        <label class="clock"><span class="vh">Days since your last lash appointment</span>
          <input type="range" min="1" max="28" value="10" step="1" data-days aria-describedby="clock-out">
        </label>
        <div class="clock__scale" aria-hidden="true"><span>Week 1</span><span>Week 2</span><span>Week 3</span><span>4+</span></div>
        <p class="clock__out" id="clock-out" data-clock-out aria-live="polite"></p>
      </fieldset>
      <div class="fs__cta">
        <a class="btn btn--pink btn--lg" href="#book" data-set-cta>Request this set</a>
        <details class="fs__other"><summary>Coming from another salon?</summary><p>{E(L["first_fill_other_salon"]["text"])}</p>
          <ul class="mini">{''.join(f'<li><span>{k.title()}</span><b>{money(v)}</b></li>' for k, v in L["first_fill_other_salon"].items() if k != "text")}</ul></details>
      </div>
      <p class="fine">Upgrades = cost of fill + $30. Full coverage: + $15 for every additional 30 minutes. Week ranges are a guide: your artist confirms the price at your visit.</p>
    </form>
  </div>
  <script type="application/json" id="set-data">{json.dumps({"looks": L["looks"], "prices": L["prices"], "count": {"natural": 70, "full": 120}})}</script>
</section>'''


SVC_PHOTO = {'lift': ('lift-result', 'Lifted, tinted natural lashes after a lash lift'),
             'brows': ('brow-threading', 'Brow threading at Bellezza'),
             'skin': ('facial-steam', 'A facial with steam at Bellezza'),
             'lips': ('lips-mask', 'A Hydra Lips treatment with a lip mask'),
             'face': ('threading-face', 'Facial threading at Bellezza')}


def services():
    rows, figs = '', ''
    for i, g in enumerate(SVC['menu']):
        low = min(p for _, p in g['items'])
        items = ''.join(f'<li><span>{E(n)}</span><b>{money(p)}</b></li>' for n, p in g['items'])
        extra = ''
        if g['id'] == 'skin':
            steps = ''.join(f'<li>{E(s)}</li>' for s in SVC['facial_steps'])
            extra = f'<p class="caps sv__stepsh">A Bellezza facial, step by step</p><ol class="sv__steps">{steps}</ol>'
        ph, alt = SVC_PHOTO[g['id']]
        rows += f'''<details class="sv__row" name="svc" data-svc="{g["id"]}"{" open" if i == 0 else ""}>
  <summary><span class="sv__n">0{i + 1}</span><span class="sv__name">{E(g["group"])}</span><span class="sv__from">from {money(low)}</span><span class="sv__x" aria-hidden="true">{ICON["plus"]}</span></summary>
  <div class="sv__body">
    <div class="sv__ph">{img(ph, alt, "(min-width: 900px) 1px, 90vw")}</div>
    <div><p>{E(g["text"])}</p><ul class="mini">{items}</ul>{extra}
    <a class="tlink" href="#book" data-service="{E(g["group"])}">Request {E(g["group"].lower())} {ICON["arrow"]}</a></div>
  </div>
</details>'''
        figs += f'<figure class="sv__fig" data-fig="{g["id"]}"{" data-on" if i == 0 else ""}>{img(ph, alt, "(min-width: 900px) 38vw, 1px")}</figure>'
    return f'''<section class="sv dark" id="services" aria-labelledby="h-sv">
  <div class="wrap sv__grid">
    <div class="sv__head">
      <p class="caps">More than lashes</p>
      <h2 id="h-sv" class="h2">Brows, skin, lips and more.</h2>
      <p class="lede">Every price is right here, the same as at the front desk.</p>
    </div>
    <div class="sv__list">{rows}</div>
    <div class="sv__stage" aria-hidden="true">{figs}</div>
  </div>
</section>'''


def first_visit():
    steps = [
        ('Tell us the look you want', 'Natural, fluffy or full glam: we help you choose classic, hybrid or volume, and natural or full coverage, for your eyes.'),
        ('Lie back and relax', 'Plan to rest with your eyes closed for about 60–100 minutes while your artist works lash by lash.'),
        ('The mirror moment', 'Open your eyes and take a look. If anything isn&rsquo;t right, tell us within two to three days and we&rsquo;ll fix it free within a week.'),
        ('Keep them happy', 'Keep them dry for 24 hours, skip oil-based products and waterproof mascara, and come back for a fill every 2–4 weeks.'),
    ]
    li = ''.join(f'<li><span class="fv__n">{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></li>' for i, (t, d) in enumerate(steps))
    return f'''<section class="fv" id="first-visit" aria-labelledby="h-fv">
  <div class="wrap fv__grid">
    <figure class="fv__photo">{img("lash-placing", "A Bellezza artist placing lash extensions with gold tweezers", "(min-width: 900px) 42vw, 100vw")}</figure>
    <div class="fv__copy">
      <p class="caps">New to lashes?</p>
      <h2 id="h-fv" class="h2">Your first set, start to finish.</h2>
      <ol class="fv__steps">{li}</ol>
      <a class="btn btn--ink" href="#book" data-service="First full set">Book your first set</a>
    </div>
  </div>
</section>'''


def team():
    cards = ''
    for m in SITE['team']:
        if m['photo']:
            ph = img(m['photo'], f'{m["name"]}, {m["role"].split(" · ")[0]} at Bellezza', '(min-width: 1100px) 22vw, (min-width: 700px) 30vw, 66vw')
        else:
            ph = f'<span class="tm__mono" aria-hidden="true">{m["first"][0]}</span>'
        cards += f'<li class="tm__card"><div class="tm__ph">{ph}</div><h3>{E(m["name"])}</h3><p>{E(m["role"])}</p></li>'
    return f'''<section class="tm" id="team" aria-labelledby="h-tm">
  <div class="wrap">
    <div class="tm__head">
      <div><p class="caps">Since {SITE["since"]}</p><h2 id="h-tm" class="h2">Meet the team.</h2></div>
      <p class="lede">Ten years in Ocean Township, and the artists our clients ask for by name.</p>
    </div>
    <ul class="tm__list snap" id="team-list">{cards}</ul>
    <div class="dots" data-dots-for="team-list" aria-hidden="true"></div>
    <p class="tm__academy">Gina, Allison and Francy also train lash artists at <a href="{SITE["academy"]}">360 Lash Academy</a>, which holds its classes right here at Bellezza.</p>
  </div>
</section>'''


def reviews():
    themes = [
        ('Natural lashes that last', 'Clients who have had their lashes done here for years say their own lashes stay healthy, and people compliment how natural they look.'),
        ('Nervous first-timers, put at ease', 'First-timers who put off extensions for years say the team made them comfortable and gave them exactly the natural look they asked for.'),
        ('Brows by Yogi', 'Precise threading and tinting with a light, fast touch, and a mini head massage at the end.'),
        ('Clean, calm and relaxing', 'A spotless, welcoming studio that&rsquo;s so relaxing some clients nearly doze off.'),
    ]
    cards = ''.join(f'<li><h3>{t}</h3><p>{d}</p></li>' for t, d in themes)
    r = SITE['rating']
    return f'''<section class="rv" id="reviews" aria-labelledby="h-rv">
  <div class="wrap rv__grid">
    <div class="rv__score">
      <p class="caps">Google reviews</p>
      <p class="rv__big" id="h-rv"><b>{r["value"]}</b>{STARS}</p>
      <p>From {r["count"]} reviews on Google.</p>
      <a class="btn btn--ink" href="https://www.google.com/maps/search/?api=1&amp;query=Bellezza+Lash+%26+Beauty+Spa+Ocean+Township+NJ">Read the reviews</a>
    </div>
    <div>
      <h2 class="rv__h">What clients mention most</h2>
      <ul class="rv__list">{cards}</ul>
    </div>
  </div>
</section>'''


def life():
    shots = [('neon-tweezers', 'Allison at the neon Bellezza sign, tweezers in hand'), ('book-pads', 'Eye pads reading Book your lashes @ Bellezza on the slat wall'),
             ('iced-coffee', 'Heart sunglasses, an iced coffee and the pink Bellezza sweatshirt'), ('lash-tweezers', 'Gold tweezers picking a lash from the palette'),
             ('merch', 'Bellezza sweatshirts and tanks on the rack'), ('logo-wall', 'The Bellezza wall at reception')]
    li = ''.join(f'<li>{img(n, a, "(min-width: 900px) 22vw, 60vw")}</li>' for n, a in shots)
    return f'''<section class="lf" aria-labelledby="h-lf">
  <div class="wrap lf__head">
    <h2 id="h-lf" class="h2">Life at Bellezza.</h2>
    <a class="tlink" href="{SITE["instagram"]}">{ICON["ig"]} Follow {SITE["instagram_handle"]}</a>
  </div>
  <ul class="lf__row" data-lf>{li}</ul>
</section>'''


SERVICE_OPTIONS = [
    ('Lash extensions', ['Classic set', 'Hybrid set', 'Volume set', 'Lash fill', 'First fill (from another salon)']),
    ('Lashes & brows', ['Lash lift & tint', 'Lash lift', 'Lash tint', 'Brow lamination', 'Eyebrow shaping & tinting', 'Threading or waxing']),
    ('Skin & more', ['Facial', 'Microdermabrasion facial', 'Hydra Lips', 'Makeup application']),
    ('Other', ['November special', 'Something else / not sure']),
]


def book():
    opts = ''.join(f'<optgroup label="{g}">' + ''.join(f'<option>{o}</option>' for o in os_) + '</optgroup>' for g, os_ in SERVICE_OPTIONS)
    days = ''.join(f'<label class="chip"><input type="checkbox" name="days" value="{d}"><span>{d}</span></label>' for d, o, c in SITE['hours'] if o)
    hours = ''.join(f'<li data-day="{i}"><span>{d}</span><span>{fmt_hours(o, c)}</span></li>' for i, (d, o, c) in enumerate(SITE['hours']))
    return f'''<section class="bk dark" id="book" aria-labelledby="h-bk">
  <div class="wrap bk__grid">
    <div class="bk__form">
      <p class="caps">Appointments</p>
      <h2 id="h-bk" class="h2">Request an appointment.</h2>
      <p class="lede">Tell us what you&rsquo;d like and when, and the front desk will text or call to confirm. In a hurry? Call <a href="tel:{SITE["tel"]}">{SITE["phone"]}</a>.</p>
      <form class="form" data-form action="/api/request" method="post" novalidate>
        <div class="f2">
          <label class="fld"><span>Name</span><input name="name" autocomplete="name" required></label>
          <label class="fld"><span>Mobile</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>
        </div>
        <label class="fld"><span>Email <i>(optional)</i></span><input name="email" type="email" autocomplete="email"></label>
        <label class="fld"><span>Service</span><select name="service" data-service-select required><option value="">Choose a service</option>{opts}</select></label>
        <div class="fld"><span>Have you been to Bellezza before?</span>
          <div class="seg"><label><input type="radio" name="client" value="New client" required><span>I&rsquo;m new</span></label><label><input type="radio" name="client" value="Returning client"><span>I&rsquo;ve been before</span></label></div></div>
        <div class="fld"><span>Days that work <i>(optional)</i></span><div class="chips">{days}</div></div>
        <div class="fld"><span>Time of day <i>(optional)</i></span>
          <div class="seg"><label><input type="radio" name="time" value="Morning"><span>Morning</span></label><label><input type="radio" name="time" value="Afternoon"><span>Afternoon</span></label><label><input type="radio" name="time" value="Evening"><span>Evening</span></label></div></div>
        <label class="fld"><span>Anything we should know? <i>(optional)</i></span><textarea name="notes" rows="2"></textarea></label>
        <label class="hp" aria-hidden="true">Leave empty<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="btn btn--pink btn--lg" type="submit">Send request</button>
        <p class="form__msg" data-form-msg role="status" aria-live="polite"></p>
        <p class="fine">A credit card is required to reserve your appointment. Please cancel at least 24 hours ahead.</p>
      </form>
    </div>
    <aside class="bk__visit" id="visit" aria-labelledby="h-visit">
      <figure class="bk__photo">{img("storefront", "The Bellezza Lash & Beauty Spa storefront in CobbleStone Village", "(min-width: 900px) 30vw, 100vw")}</figure>
      <h2 id="h-visit" class="h3">Visit us</h2>
      <p class="bk__open" data-open-now></p>
      <p>{SITE["street"]}, {SITE["plaza"]}<br>{SITE["town"]}, {SITE["state"]} {SITE["zip"]}</p>
      <ul class="hours" data-hours>{hours}</ul>
      <div class="bk__links">
        <a class="btn btn--line" href="tel:{SITE["tel"]}">{ICON["phone"]} {SITE["phone"]}</a>
        <a class="btn btn--line" href="{SITE["maps"]}">{ICON["pin"]} Directions</a>
      </div>
      <p class="bk__gift"><b>Gift cards</b> make a lovely present. Ask at the front desk or call us.</p>
    </aside>
  </div>
</section>'''


def faq():
    q = ''.join(f'<details class="qa"><summary>{E(a)}<span aria-hidden="true">{ICON["plus"]}</span></summary><p>{E(b)}</p></details>' for a, b in SITE['faq'])
    pol = ''.join(f'<li><b>{E(a)}</b><span>{E(b)}</span></li>' for a, b in SITE['policies'])
    return f'''<section class="fq" id="faq" aria-labelledby="h-fq">
  <div class="wrap fq__grid">
    <div><p class="caps">Good to know</p><h2 id="h-fq" class="h2">Questions, answered.</h2>
      <ul class="pol">{pol}</ul></div>
    <div class="fq__list">{q}</div>
  </div>
</section>'''


def schema():
    days = {'Mon': 'Monday', 'Tue': 'Tuesday', 'Wed': 'Wednesday', 'Thu': 'Thursday', 'Fri': 'Friday', 'Sat': 'Saturday', 'Sun': 'Sunday'}
    oh = [{'@type': 'OpeningHoursSpecification', 'dayOfWeek': days[d], 'opens': o, 'closes': c} for d, o, c in SITE['hours'] if o]
    return json.dumps({
        '@context': 'https://schema.org', '@type': 'BeautySalon', 'name': SITE['name'],
        'url': 'https://www.blashbeautyspa.com/', 'telephone': SITE['phone'], 'email': SITE['email'],
        'image': 'https://www.blashbeautyspa.com/assets/img/og.jpg',
        'address': {'@type': 'PostalAddress', 'streetAddress': SITE['street'], 'addressLocality': SITE['town'], 'addressRegion': SITE['state'], 'postalCode': SITE['zip'], 'addressCountry': 'US'},
        'areaServed': ['Ocean Township', 'Oakhurst', 'Asbury Park', 'Long Branch', 'Eatontown', 'Deal'],
        'openingHoursSpecification': oh, 'sameAs': [SITE['instagram'], SITE['facebook']], 'foundingDate': str(SITE['since']),
    }, separators=(',', ':'))


def head(title, desc):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#151113">
<meta property="og:type" content="website"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}">
<meta property="og:image" content="/assets/img/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon-48.png" sizes="48x48"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/dm-serif-display-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/host-grotesk-300-800-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/fonts/fonts.css?v={V}">
<link rel="stylesheet" href="/assets/css/site.css?v={V}">
<script>document.documentElement.classList.add('js');</script>
<script type="application/ld+json">{schema()}</script>
</head>'''


def page():
    title = 'Lash Extensions, Brows & Facials in Ocean Township, NJ | Bellezza Lash & Beauty Spa'
    desc = ('Bellezza Lash & Beauty Spa in Ocean Township, NJ: classic, hybrid and volume lash extensions, lash lifts, brow lamination, '
            'threading, facials and Hydra Lips. Rated 4.8 on Google. Request an appointment or call (732) 508-6375.')
    sp = specials() if datetime.datetime.fromisoformat(SITE['specials']['ends']) > NOW else ''
    body = '\n'.join([hero(), sp, find_set(), services(), first_visit(), team(), reviews(), life(), book(), faq()])
    return f'''{head(title, desc)}
<body>
{header()}
<main id="main">
{body}
</main>
{footer()}
<script src="/assets/js/site.js?v={V}" defer></script>
</body>
</html>
'''


def notfound():
    return f'''{head('Page not found | Bellezza Lash & Beauty Spa', 'This page moved. Find lash extensions, brows, facials and more at Bellezza Lash & Beauty Spa, Ocean Township NJ.')}
<body class="nf">
{header()}
<main id="main" class="nf__main wrap">
  <p class="caps">404</p><h1 class="h2">This page took a little break.</h1>
  <p class="lede">The page you were looking for isn&rsquo;t here. Try one of these instead.</p>
  <p class="nf__links"><a class="btn btn--pink" href="/#lashes">Lash prices</a> <a class="btn btn--line" href="/#book">Request an appointment</a> <a class="btn btn--line" href="tel:{SITE["tel"]}">Call {SITE["phone"]}</a></p>
</main>
{footer()}
<script src="/assets/js/site.js?v={V}" defer></script>
</body>
</html>
'''


if __name__ == '__main__':
    open(os.path.join(ROOT, 'index.html'), 'w').write(page())
    open(os.path.join(ROOT, '404.html'), 'w').write(notfound())
    open(os.path.join(ROOT, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')
    open(os.path.join(ROOT, '_headers'), 'w').write('/*\n  X-Robots-Tag: noindex, nofollow\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n')
    print('built index.html, 404.html')
