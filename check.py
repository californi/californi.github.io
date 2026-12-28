"""Check the published HTML, bibliography, and all internal links offline."""
from html.parser import HTMLParser
from pathlib import Path
import re
import json
from urllib.parse import urlparse, unquote
from xml.etree import ElementTree

root = Path(__file__).resolve().parent
records = json.loads((root/'data/publications.json').read_text())
projects = json.loads((root/'data/projects.json').read_text())
bib = (root/'publications.bib').read_text()
class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links, self.ids, self.elements = [], [], []
        self.src = path.read_text()
        self.feed(self.src)
        self.close()
        assert self.elements.count('h1') == 1
        assert len(self.ids) == len(set(self.ids))
        assert '<html lang="en">' in self.src
        assert not re.search(r'127\.0\.|localhost|/Users/|file:|gmail\.com|drive\.google\.com',self.src)
    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        self.elements.append(tag)
        if 'id' in attr:
            self.ids.append(attr['id'])
        self.links.extend(attr[k] for k in ('src','href') if k in attr)
        if 'srcset' in attr:
            self.links.extend(item.strip().split()[0] for item in attr['srcset'].split(','))
        for attribute in ('aria-controls', 'aria-describedby', 'aria-labelledby'):
            self.links.extend('#'+ref for ref in attr.get(attribute, '').split())
        if tag == 'img':
            assert {'width', 'height', 'alt'} <= attr.keys(), attr
pages = {n:Page(root/n) for n in ('index.html','cv.html','publications.html','projects.html','repositories.html')}
for filename,page in pages.items():
    assert 'main-nav' in page.ids and page.src.count('aria-current="page"') == 1, filename
    for link in page.links:
        u = urlparse(link)
        if u.scheme in ('https','mailto','data'):
            continue
        assert not u.scheme,link
        dest = (u.path or filename) if u.path != './' else 'index.html'
        assert (root/dest).is_file(),link
        if u.fragment:
            assert u.fragment in pages[dest].ids,(filename,link)
    print(filename, len(page.links), 'links and references')
for css in (root/'assets').glob('*.css'):
    for url in re.findall(r'url\(([^)]+)\)', css.read_text()):
        url = url.strip(' "\'')
        if url.startswith('data:image/svg+xml,'):
            ElementTree.fromstring(unquote(url.split(',',1)[1]))
            continue
        path = urlparse(url).path
        assert (css.parent/path).is_file(), (css, path)
for svg in [root/'templates/icons.svg', *(root/'assets').glob('*.svg')]:
    ElementTree.parse(svg)
home = pages['index.html']
assert 'assets/bento-siqueira.avif' in home.links and home.links.count('assets/bento-siqueira.png') == 2
assert home.elements.count('picture') == 1 and home.elements.count('dialog') == 2
pubpage = pages['publications.html']
projpage = pages['projects.html']
cv = pages['cv.html']
assert len(records)==len(re.findall('^@',bib,re.M))==pubpage.src.count('class="paper-title"')
assert bib.count('{')==bib.count('}')
assert projpage.elements.count('article')==len(projects)
assert len([r for r in records if r.get('featured')])==pages['index.html'].src.split('<div id="recent"')[0].count('class="paper-title"')
assert pages['index.html'].src.split('<div id="recent"')[1].split('</section>')[0].count('class="paper-title"')==sum(p['year']==max(record['year'] for record in records) for p in records)
assert len([p for p in projects if p['period'].endswith('present')])==pages['index.html'].src.count('<li><a href="projects.html#')
for page in (pages['index.html'],pubpage):
    assert {'reset-layout','toggle-motion','map-hint','expand-map','map-dialog','close-map'}.issubset(page.ids)
    assert 'id="toggle-motion" hidden>Pause motion</button>' in page.src
    assert page.src.index('assets/graph.js') < page.src.index('assets/site.js')
    assert page.src.count('class="hub testing"') == 1
    assert page.src.count('class="spoke"') == 5
for p in records:
    key=p['id']
    for page in (pages['index.html'],pubpage):
        assert page.src.count(f'class="paper-node" type="button" data-ref="{key}"')==1
        edges = re.findall(rf'<path class="([^"]+)" data-hub="([^"]+)" data-ref="{key}"',page.src)
        assert sorted(hub for _,hub in edges)==sorted(p['topics'])
        assert sum(kind=='branch' for kind,_ in edges)==1
    assert key in pubpage.ids and 'publications.html#'+key in cv.links
    assert pubpage.links.count('#'+key)==len(p['topics'])
    assert '{'+key+',\n' in bib
    if p['kind']=='chapter':
        entry=bib.split('@incollection{'+key+',\n',1)[1].split('\n}',1)[0]
        assert 'editor = {'+' and '.join(p['editors'])+'}' in entry
        for field in ('isbn','chapter','pages'):
            assert field+' = {'+p[field]+'}' in entry
        assert 'note = {Digital ISBN '+p['eisbn']+'}' in entry
        assert p['isbn'] != p['eisbn']
        for field,label in (('isbn','Print'),('eisbn','Digital')):
            digits=p[field].replace('-','')
            assert len(digits)==13 and sum(int(c)*(1 if i%2==0 else 3) for i,c in enumerate(digits))%10==0
            for page in (home,pubpage,cv):
                assert f'<b>{label} ISBN</b> <bdi>{p[field]}</bdi>' in page.src
        for page in (home,pubpage,cv):
            assert p['book_url'] in page.links and p['venue'] in page.src
            assert p['pages'].replace('--','–') in page.src
        assert all(p['summary'] in page.src for page in (home,pubpage))
for p in projects:
    assert p['id'] in projpage.ids and 'projects.html#'+p['id'] in cv.links
    assert p['original'] in projpage.src
repositories = json.loads((root/'data/repositories.json').read_text())
repository_catalog = pages['repositories.html']
assert repository_catalog.elements.count('article') == len(repositories)
for repository in repositories:
    rid, paper = repository['id'], repository['paper']
    assert rid in repository_catalog.ids and 'publications.html#'+paper in repository_catalog.links
    assert 'repositories.html#'+rid in pubpage.links
    repo_url = 'https://github.com/californi/'+repository['repository']
    assert repo_url in repository_catalog.links and repo_url+'/tree/'+repository['sha'] in repository_catalog.links
    if repository.get('project'):
        assert 'projects.html#'+repository['project'] in repository_catalog.links
        assert 'repositories.html#'+rid in projpage.links
ldjson=re.search(r'application/ld\+json">(.*?)</script>',pages['index.html'].src,re.S)
assert json.loads(ldjson[1])['@type']=='Person'
assert len(ElementTree.parse(root/'sitemap.xml').getroot())==len(pages)
print('Checked',len(records),'publications and',len(projects),'projects.')
