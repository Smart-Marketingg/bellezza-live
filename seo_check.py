import re,json,sys,urllib.request as u
from concurrent.futures import ThreadPoolExecutor as T
B=sys.argv[1]
P=['/','/lash-extensions','/lash-lift','/brow-lamination','/threading-tinting','/waxing','/facials','/hydralips','/makeup-application','/services','/specials','/about','/team','/faq','/first-visit','/contact','/gallery','/gift-cards','/thank-you','/eyelashconsentform']
def g(p): return p,u.urlopen(u.Request(B+p,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read().decode()
for p,h in T(6).map(g,P):
    ty=[]
    for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>',h,re.S):
        try: ty.append(json.loads(x)['@type'])
        except Exception as e: ty.append('BAD '+str(e))
    t=re.search('<title>(.*?)</title>',h)[1]; d=re.search('name="description" content="([^"]*)',h)[1]
    print(p,len(t),len(d),t,'|',re.sub('<[^>]+>','',re.search('<h1.*?</h1>',h,re.S)[0]),'|',re.search('canonical" href="([^"]*)',h)[1],ty,'kopke' if 'Kopke' in h else '','left' if re.search(r'\d+ left',h) else '','234' if '234 ' in h else '','track' if 'tracking.js' in h else '-','lift%d'%h.count('/lash-lift"'),'brow%d'%h.count('/brow-lamination"'),'filesusr' if 'filesusr' in h else '')
