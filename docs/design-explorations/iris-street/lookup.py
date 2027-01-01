"""Public data only. Never send resume contents to a search service."""
import base64, json, html, os, re, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode, urlsplit, parse_qs, unquote
from html.parser import HTMLParser

def fetch(url, timeout=3, headers=()):
    return subprocess.check_output(['/usr/bin/curl','-fsS','--max-time',str(timeout),
        '--max-filesize','2000000',*headers,url],stderr=subprocess.DEVNULL).decode('utf8','replace')

def jobs(params):
    try:
        return json.loads(fetch('https://irisjobs.live/api/jobs?'+urlencode(params),7))
    except (ValueError,subprocess.SubprocessError):
        return {'jobs':[]}

def snapshot():
    terms=['','software engineer','product manager','frontend','backend','data analyst','data scientist','machine learning','design','sales','marketing','finance','operations','recruiter','intern','customer success','consultant','security','mechanical','nurse','legal','content','teacher','devops']
    unique={}
    with ThreadPoolExecutor(3) as pool:
        for group in pool.map(lambda term:jobs({'q':term}),terms):
            for j in group['jobs']:
                unique[j['id']]=j
    if len(unique)>15:
        Path(__file__).with_name('openings.json').write_text(json.dumps(list(unique.values()),ensure_ascii=False))
    print(len(unique),'distinct jobs')

def slug(value):
    m=re.fullmatch(r'(?:https?://)?(?:[a-z]{2,3}\.)?linkedin\.com/in/([\w-]{2,100})/?(?:[?#].*)?',unquote(value.strip()),re.I)
    return m[1].lower() if m else ''

def clean(value):
    return ' '.join(html.unescape(re.sub('<[^>]*>',' ',value)).split())[:420]

class Profile(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta={}
    def handle_starttag(self,tag,attrs):
        if tag=='meta':
            a=dict(attrs)
            self.meta[a.get('property',a.get('name'))]=a.get('content','')

def public_results(query):
    key=os.environ.get('BRAVE_SEARCH_API_KEY')
    if key:
        url='https://api.search.brave.com/res/v1/web/search?'+urlencode({'q':query})
        import urllib.request
        request=urllib.request.Request(url,headers={'X-Subscription-Token':key})
        with urllib.request.urlopen(request,timeout=3) as response:
            for result in json.load(response).get('web',{}).get('results',[]):
                yield result['url'],result['title'],result.get('description','')
        return
    page=fetch('https://www.bing.com/search?'+urlencode({'q':query}),2)
    for item in re.findall(r'<li class="b_algo".*?</li>',page,re.S):
        match=re.search(r'<h2[^>]*>.*?<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>',item,re.S)
        if not match: continue
        url=html.unescape(match[1])
        code=parse_qs(urlsplit(url).query).get('u',[''])[0]
        if code.startswith('a1'):
            url=base64.urlsafe_b64decode(code[2:]+'===').decode('utf8','ignore')
        yield url,match[2],' '.join(re.findall(r'<p[^>]*>(.*?)</p>',item,re.S))

def profiles(value):
    handle=slug(value)
    name=' '.join(re.findall(r"[\w'-]+",value.lower()))
    if not handle and (not name or any(c in value for c in '/:@')): return []
    found={}
    def add(identifier,title,summary,source):
        title=clean(title).split('|')[0].strip()
        person=re.split(r' [-–—] ',title)[0]
        if not identifier or not person or 'linkedin' in person.lower(): return
        if handle and identifier!=handle: return
        if not handle and not set(name.split()[:2]).issubset(set(person.lower().split())): return
        found[identifier]=dict(name=person,headline=title[len(person):].strip(' -–—') or clean(summary)[:140],
            summary=clean(summary),url='https://www.linkedin.com/in/'+identifier,source=source)
    # Use an existing public bio only when its linked identity matches.
    about=(Path(__file__).resolve().parents[3]/'public/about/index.html').read_text()
    for section in re.findall(r'<section[^>]*>(.*?)</section>',about,re.S):
        link=re.search(r'href="(https://www.linkedin.com/in/[^"]+)"',section)
        bio=re.search(r'<figcaption><b>(.*?)</b><small>(.*?)</small>',section)
        if not link or not bio: continue
        identifier=slug(link[1])
        if handle!=identifier and (handle or not name.startswith(clean(bio[1]).lower())): continue
        add(identifier,clean(bio[1])+' - '+clean(bio[2]),clean(section),'Iris About page')
    if found: return list(found.values())
    if handle:
        try:
            parser=Profile()
            parser.feed(fetch('https://www.linkedin.com/in/'+handle+'/',1.4))
            add(handle,parser.meta.get('og:title',''),parser.meta.get('og:description') or parser.meta.get('description',''),'Public LinkedIn profile')
        except (ValueError,subprocess.SubprocessError): pass
    if not found:
        try:
            for url,title,summary in public_results('site:linkedin.com/in/ '+(handle or name)):
                add(slug(url),title,summary,'Public search snippet')
        except (ValueError,KeyError,OSError,subprocess.SubprocessError): pass
    return list(found.values())[:5]

if __name__=='__main__': snapshot()
