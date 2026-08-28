import os, re, json, glob
from bs4 import BeautifulSoup

HTML='scrape/html'; TXT='scrape/text'; META='scrape/meta'
os.makedirs(TXT, exist_ok=True)
pages=[]
for f in sorted(glob.glob(HTML+'/*.html')):
    slug=os.path.basename(f)[:-5]
    raw=open(f,encoding='utf-8',errors='replace').read()
    soup=BeautifulSoup(raw,'lxml')
    for t in soup(['script','style','noscript','svg']): t.decompose()
    def m(name,attr='name'):
        e=soup.find('meta',attrs={attr:name})
        return e.get('content','').strip() if e else ''
    title=soup.title.get_text(strip=True) if soup.title else ''
    heads=[(h.name,h.get_text(' ',strip=True)) for h in soup.find_all(['h1','h2','h3','h4']) if h.get_text(strip=True)]
    imgs=[]
    for im in soup.find_all('img'):
        src=im.get('src') or im.get('data-src') or ''
        if src: imgs.append({'src':src,'alt':im.get('alt','')})
    links=sorted({a['href'] for a in soup.find_all('a',href=True)})
    body=soup.body or soup
    text=re.sub(r'\n{3,}','\n\n', body.get_text('\n',strip=True))
    open(f'{TXT}/{slug}.txt','w',encoding='utf-8').write(
        f"URL-SLUG: {slug}\nTITLE: {title}\nDESC: {m('description')}\n{'='*70}\n{text}\n")
    pages.append({'slug':slug,'title':title,'description':m('description'),
        'keywords':m('keywords'),'og_image':m('og:image','property'),
        'headings':heads,'n_images':len(imgs),'images':imgs,
        'links':links,'text_len':len(text),'html_len':len(raw)})
json.dump(pages,open(META+'/pages.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(f"{len(pages)} Seiten extrahiert")
for p in pages:
    print(f"  {p['slug']:42s} {p['text_len']:6d} Zeichen  {p['n_images']:3d} Bilder  {len(p['headings']):3d} Headings")
