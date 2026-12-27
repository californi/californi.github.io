"""Check the published HTML, bibliography, and all internal links offline."""
from html.parser import HTMLParser
from pathlib import Path
import re
import json
from urllib.parse import urlparse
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
pages = {n:Page(root/n) for n in ('index.html','cv.html','publications.html','projects.html')}
for filename,page in pages.items():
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
    assert {'reset-layout','toggle-motion','map-hint'}.issubset(page.ids)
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
for p in projects:
    assert p['id'] in projpage.ids and 'projects.html#'+p['id'] in cv.links
    assert p['original'] in projpage.src
ldjson=re.search(r'application/ld\+json">(.*?)</script>',pages['index.html'].src,re.S)
assert json.loads(ldjson[1])['@type']=='Person'
assert len(ElementTree.parse(root/'sitemap.xml').getroot())==len(pages)
print('Checked',len(records),'publications and',len(projects),'projects.')
