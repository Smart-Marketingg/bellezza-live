"""Self-host the brand fonts (latin + latin-ext) so the page never shifts when Google Fonts swap in.
Usage: python3 _src/fonts.py <google-fonts-css-file>   (fetch the css2 URL with a Chrome user agent first)
Writes assets/fonts/*.woff2 and assets/fonts/fonts.css."""
import os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'fonts')
css = open(sys.argv[1], encoding='utf-8').read()
blocks = re.findall(r'/\* ([\w-]+) \*/\s*@font-face \{(.*?)\}', css, re.S)
out = []
for subset, body in blocks:
    if subset not in ('latin', 'latin-ext'):
        continue
    fam = re.search(r"font-family: '([^']+)'", body).group(1)
    style = re.search(r'font-style: (\w+)', body).group(1)
    weight = re.search(r'font-weight: ([\d ]+);', body).group(1).strip()
    st = re.search(r'font-stretch: ([\d% ]+);', body)
    stretch = st.group(1).strip() if st else ''
    url = re.search(r'url\((.*?)\)', body).group(1)
    rng = re.search(r'unicode-range: (.*?);', body).group(1)
    name = f"{fam.lower().replace(' ', '-')}-{weight.replace(' ', '-')}{'-italic' if style == 'italic' else ''}-{subset}.woff2"
    path = os.path.join(OUT, name)
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    out.append(f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};" + (f'font-stretch:{stretch};' if stretch else '') + "font-display:swap;"
               f"src:url(/assets/fonts/{name}) format('woff2');unicode-range:{rng}}}")
open(os.path.join(OUT, 'fonts.css'), 'w').write('\n'.join(out) + '\n')
print(len(out), 'faces')
