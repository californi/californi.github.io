"""Check the published HTML, bibliography, and all internal links offline."""
from html.parser import HTMLParser
from html import escape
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
program_name='Graduate Program in Computer Science (PPGCC/UFLA)'
affiliation=home.src.split('<div class="affiliation">',1)[1].split('</div>',1)[0]
assert affiliation.count('</p>') == 3 and '<p class="graduate-role">Permanent faculty member,' in affiliation
affiliation_text = re.sub(r'<[^>]+>', '', affiliation)
assert affiliation_text.index('Undergraduate teaching in Artificial Intelligence') < affiliation_text.index('Permanent faculty member, ' + program_name)
assert affiliation_text.lower().count('faculty member') == 1
assert 'href="https://icet.ufla.br/graduacao/inteligencia-artificial"' in affiliation
cv_intro = cv.src.split('<p class="contact-links">', 1)[0].split('<h1>Curriculum vitae</h1>', 1)[1]
assert cv_intro.index('>undergraduate technology program in Artificial Intelligence</a>') < cv_intro.index('Permanent faculty member,')
for page in (home, cv):
    assert page.src.count('>'+program_name+'</a>') == 1
    assert 'Permanent faculty member, <a href="https://sigaa.ufla.br/' in page.src
    assert 'undergraduate technology program in Artificial Intelligence' in page.src
    assert 'Distributed Systems Development (GAC130)' in page.src
    assert 'data structures, distributed systems and parallel programming' in page.src
    assert 'Computer Science' in page.src and 'Software Engineering' in page.src
teaching = cv.src.split('<section id="teaching">', 1)[1].split('<h3>Earlier teaching', 1)[0]
assert 'Embedded Systems Prototyping (GAC129) · Undergraduate technology program in Artificial Intelligence' in teaching
assert 'Computer Science' not in teaching and 'Desenvolvimento de Sistemas Distribuídos (GAC130)' in teaching
assert len(records)==len(re.findall('^@',bib,re.M))==pubpage.src.count('class="paper-title"')
assert bib.count('{')==bib.count('}')
assert projpage.elements.count('article')==len(projects)
selected=home.src.split('<div id="highlights">',1)[1].split('<div id="recent"',1)[0]
assert selected.count('class="paper-title"')==sum(bool(r.get('featured')) for r in records)
for record in records:
    assert (escape(record['title']) in selected)==bool(record.get('featured')),record['id']
assert pages['index.html'].src.split('<div id="recent"')[1].split('</section>')[0].count('class="paper-title"')==sum(p['year']==max(record['year'] for record in records) for p in records)
# Preserve links to the four project records, including older bookmarks.
assert {'research', 'research-map', 'projects'} <= set(home.ids)
assert 'assets/research-path.svg' in home.links and 'research-path' in home.ids
assert not any(path.startswith('assets/research/') for path in home.links)
import agenda
items=[r for group in agenda.SOURCES for r in group[3]]
assert len(items)==len(set(items))==12
assert set(items)=={r['id'] for r in records if r['year']==2026} - {'Rocha2026Chess'}
assert len([r for r in records if r['year']==2026])==13
assert 'Rocha2026Chess' in pubpage.ids
trail=home.src.split('id="research-path"',1)[1].split('</section>',1)[0]
for key in items:
    assert 'href="publications.html#'+key+'"' in trail
for key,*_ in agenda.APPLICATIONS+agenda.SOURCES:
    assert trail.count('aria-controls="plan-'+key+'"')==1
    assert trail.count('href="#plan-'+key+'"')>=1
    assert trail.count('id="plan-'+key+'"')==1
# The same study template is used for the four projects and three topics.
project_ids={row[0] for row in agenda.APPLICATIONS}
assert trail.count('Proposed study · ')==len(agenda.APPLICATIONS)+len(agenda.SOURCES)
for key,titles,*_ in agenda.APPLICATIONS+agenda.SOURCES:
    panel=trail.split('id="plan-'+key+'"',1)[1].split('</article>',1)[0]
    assert 'Proposed study · '+titles[0]+'</p>' in panel
    headings=['What to measure']+(['Project'] if key in project_ids else [])+['Related work']
    assert re.findall(r'<h4>(.*?)</h4>',panel)==headings
    assert re.search(r'</h3><p>[^<>]+</p><h4>What to measure</h4><p>[^<>]+</p>',panel)
    assert 'ag-criteria' not in panel
assert set(agenda.ILLUSTRATIONS)==set(agenda.HUBS)-{'testing'}
for key,(width,alt) in agenda.ILLUSTRATIONS.items():
    assert trail.count('data-illustration="'+key+'"')==1
    assert len(alt)>40
    assert (root/'assets'/'agenda'/(key+'.webp')).stat().st_size>10000
    assert (root/'assets'/'agenda'/(key+'-sm.webp')).stat().st_size>10000
assert set(items)==set(agenda.PAPERS)
assert trail.count('class="paper-node agenda-paper"')==len(items)
assert trail.count('class="hub context agenda-hub"')==4
assert trail.count('class="hub subject agenda-hub"')==3
assert trail.count('class="hub testing agenda-hub"')==1
for pid in items:
    assert trail.count('aria-controls="plan-'+pid+'"')==1
    assert trail.count('id="plan-'+pid+'"')==1
assert (root/'assets/research-agenda.svg').read_text().strip()==agenda.diagram()
assert {p[0] for p in agenda.APPLICATIONS}=={p['id'] for p in projects if 'present' in p['period']}
for key,*_ in agenda.APPLICATIONS:
    assert trail.count('href="projects.html#'+key+'"')==1
profile = home.src.split('<div class="biography"',1)[1].split('</div>',1)[0]
for anchor, project in [('coffee-farming','coffee'), ('competitive-programming','ufla-em-codigo'),
                        ('animal-welfare','animal-welfare'), ('intelligent-services','adaptive-services')]:
    assert f'id="{anchor}" href="projects.html#{project}"' in profile
assert 'Interactive example' not in projpage.src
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
    if p.get('schedule'):
        assert all(escape(p['schedule']) in page.src for page in (cv,projpage))
    if p['id'] in project_ids:
        assert 'projects.html#'+p['id'] in cv.src.split('<section id="research">')[1].split('</section>')[0]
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
profile=json.loads(ldjson[1])
assert profile['@type']=='Person'
assert profile['affiliation']['name']==program_name
for page in (home,cv):
    assert escape(profile['affiliation']['url'])+'">'+program_name+'</a>' in page.src
assert '<a href="#research-path">automated test case generation</a>' in home.src
assert 'automated test case generation' in cv.src.split('<section id="research">',1)[1].split('</p>',1)[0]
keywords=cv.src.split('<summary>Research keywords</summary><p>',1)[1].split('</p>',1)[0].split(' · ')
assert keywords[:3]==['Software testing','Automated test case generation','Test case selection']
assert keywords==profile['knowsAbout'][1:1+len(keywords)]
assert len(ElementTree.parse(root/'sitemap.xml').getroot())==len(pages)
print('Checked',len(records),'publications and',len(projects),'projects.')
