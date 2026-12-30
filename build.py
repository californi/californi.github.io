"""Rebuild GitHub Pages from the English profile and curated academic records."""
from pathlib import Path
from graph import network, publication_label
import agenda
from html import escape as esc
from collections import Counter
from itertools import groupby
import json
import re

root = Path(__file__).resolve().parent
def load(name):
    return json.loads((root / ('data/'+name+'.json')).read_text(encoding='utf-8'))
def save(name, content):
    if name.endswith('.html'):
        content=content.replace('href="./"', 'href="index.html"').replace('href="./#', 'href="index.html#')
    (root/name).write_text(re.sub(r'[ \t]+\n', '\n', content.rstrip())+'\n',encoding='utf-8')
def escbib(value):
    return str(value).replace('&', r'\&').replace('%',r'\%').replace('_',r'\_')
pubs=load('publications')
projects=load('projects')
research_keywords=['Software testing', 'Automated test case generation', 'Test case selection', 'Software quality', 'Adaptive systems']
program={'@type':'Organization', 'name':'Graduate Program in Computer Science (PPGCC/UFLA)',
         'url':'https://sigaa.ufla.br/sigaa/public/programa/apresentacao.jsf?id=1836&lc=en_US'}
graduate_role=f'Permanent faculty member, <a href="{esc(program["url"])}">{esc(program["name"])}</a>'
repositories=load('repositories')
repository_by_paper={r['paper']:r for r in repositories}
byid={p['id']:p for p in pubs}
topics={'testing':'Software testing', 'adaptive':'Adaptive systems', 'architecture':'Architecture & development',
        'quality':'Quality & code analysis', 'ai':'AI & language models','methods':'Education & research methods'}
kinds={'journal':'Journal articles','paper':'Full conference papers','abstract':'Conference abstracts',
       'chapter':'Book chapters','magazine':'Magazine articles'}
bibtypes={'paper':'inproceedings','abstract':'inproceedings','chapter':'incollection','journal':'article','magazine':'article'}
assert len(pubs)==len(byid) and len({p['id'] for p in projects})==len(projects)
assert len({p['title'] for p in pubs})==len(pubs)
project_ids = {p['id'] for p in projects}
assert len(repositories) == len(repository_by_paper) == len({r['id'] for r in repositories})
for repository in repositories:
    assert repository['paper'] in byid and byid[repository['paper']].get('doi')
    assert not repository.get('project') or repository['project'] in project_ids
    assert re.fullmatch(r'[A-Za-z0-9_.-]+', repository['repository'])
    assert re.fullmatch(r'[a-z0-9-]+', repository['id'])
    assert re.fullmatch(r'[0-9a-f]{40}', repository['sha'])
assert all(set(p['topics'])<=set(topics) and p['topics'] for p in pubs)
assert all(key in byid for p in projects for key in p.get('papers',[]))
pubs.sort(key=lambda p:-p['year'])
active=[p for p in projects if p['period'].endswith('present')]
finished=[p for p in projects if p not in active]

def bib(p):
    kind=bibtypes[p['kind']]
    fields={'author':' and '.join(p['authors']),'title':'{'+p['title']+'}','year':p['year'],
            'journal' if kind=='article' else 'booktitle':p.get('bibvenue',p['venue'])}
    if p['kind']=='chapter':
        # Citations already have a chapter field. Keep the Lattes label on screen.
        fields['title']='{'+p['title'].removeprefix('Capítulo '+p['chapter']+': ')+'}'
        fields['editor']=' and '.join(p['editors'])
        fields['url']=p['book_url']
    for k in ('publisher','address','edition','volume','number','articleno','numpages','chapter','pages','isbn','doi','url'):
        if k in p: fields[k]=p[k]
    # Keep the print ISBN machine-readable and the digital ISBN in a standard BibTeX field.
    if p.get('eisbn'): fields['note']='Digital ISBN '+p['eisbn']
    if p['kind']=='abstract': fields['note']='Conference abstract'
    if p.get('lang')=='pt-BR': fields['language']='Portuguese'
    return '@'+kind+'{'+p['id']+',\n'+',\n'.join('  '+k+' = {'+(str(v) if k in ('url','doi') else escbib(v))+'}' for k,v in fields.items())+'\n}'
save('publications.bib','\n\n'.join(map(bib,pubs)))

def name(s):
    family,given=s.split(', ')
    if family=='Siqueira': return '<strong>Bento R. Siqueira</strong>'
    return esc(' '.join(w[0]+'.' if not w.islower() else w for w in given.split())+' '+family)
def names(p,field='authors'):
    a=[name(s) for s in p[field]]
    counts=Counter(a)
    for i,value in enumerate(a):
        if counts[value]>1:
            family,given=p[field][i].split(', ')
            a[i]=esc(given+' '+family)
    if len(a)==1: return a[0]
    return ', '.join(a[:-1])+(', ' if len(a)>2 else ' ')+'and '+a[-1]
def book(p):
    return f'In <cite lang="pt-BR"><a href="{esc(p["book_url"])}">{esc(p["venue"])}</a></cite>'

def book_isbns(p):
    items = ' '.join(f'<span><b>{label} ISBN</b> <bdi>{esc(p[key])}</bdi></span>'
                     for key,label in (('isbn','Print'),('eisbn','Digital')) if p.get(key))
    return f'<span class="book-isbns">{items}</span>' if items else ''

def venue(p):
    v='<cite>'+esc(p['venue'])+'</cite>'
    if p['kind']=='journal':
        return v+f', {p["volume"]}({p["number"]}), '+('Article '+p['articleno'] if 'articleno' in p else p['pages'])
    if p['kind']=='chapter':
        v=f'{esc(p["address"])}, {esc(p["publisher"])}, {p["year"]}'
        if p['edition']=='1': v+=' · 1st ed.'
    if p['kind']=='abstract': v+=' · Abstract'
    if p['kind']=='magazine': v+=' · Magazine article'
    if p.get('pages'): v+=' · pp. '+p['pages'].replace('--','–')
    return v
def pub(p,home=False):
    key=p['id']
    title=esc(p['title'])
    lang=' lang="pt-BR"' if p.get('lang') else ''
    search_names=esc(' '.join(p['authors']).replace(',',''))
    attrs='' if home else f' id="{key}" data-authors="{search_names}" data-kind="{p["kind"]}" data-topics="{" ".join(p["topics"])}" tabindex="-1"'
    if p['kind']=='chapter':
        # The compact reader on the home page only shows the title.
        head=(f'<span class="paper-title"><span{lang}>{title}</span> '
              f'<span class="chapter-book">{book(p)}</span></span>')
        return f'''        <li{attrs}>
          {head}
          <p class="authors">{names(p)}</p>
          <p class="chapter-note"><em>{esc(p["translation"])}</em> · {esc(p["summary"])}</p>
          <p class="venue">Edited by {names(p,'editors')}.<br>{venue(p)} {book_isbns(p)}</p>
        </li>'''
    url=p.get('url') if not p.get('program') else None
    head=(f'<a class="paper-title" href="{esc(url)}"{lang}>{title}</a>' if url else
          f'<span class="paper-title"{lang}>{title}</span>')
    alt=f'\n          <p class="translation">{esc(p["translation"])}</p>' if p.get('translation') else ''
    links=[]
    for k,label in [('open','Open access'),('artifact','Test files'),('program','Program')]:
        if k in p:
            u=p['url'] if k=='program' else p[k]
            links.append(f'<a href="{esc(u)}" aria-label="{label} for {title}">{label}</a>')
    if key in repository_by_paper:
        repository = repository_by_paper[key]
        links.append(f'<a href="repositories.html#{repository["id"]}" aria-label="Code and materials for {title}">Code &amp; materials</a>')
    return f'''        <li{attrs}>
          {head}{alt}
          <p class="authors">{names(p)}</p>
          <p class="venue">{venue(p)}{" " if links else ""}{" ".join(links)}</p>
        </li>'''
def years(records,home=False):
    h='h3' if home else 'h2'
    parts=[]
    for yr,items in groupby(records, key=lambda p:p['year']):
        articles='\n'.join(pub(p,home) for p in items)
        parts.append(f'''    <div class="year">
      <{h}>{yr}</{h}>
      <ul>
{articles}
      </ul>
    </div>''')
    return '\n'.join(parts)
def topic_plot(home=False):
    years_sorted=sorted({p['year'] for p in pubs})
    layout=' '.join(f'{2 if sum(p["year"]==year for p in pubs)>6 else 1}fr' for year in years_sorted)
    cells=['<span></span>']+[f'<span class="plot-year" data-date="{y}">{y}</span>' for y in years_sorted]
    for i,(key,topic) in enumerate(topics.items()):
        cells.append(f'<span class="topic-name" data-key="{key}">{esc(topic)}</span><span class="strip">')
        for y in years_sorted:
            dots=[]
            for p in pubs:
                if y==p['year'] and key in p['topics']:
                    label=esc(f'{topic} · {publication_label(p)}')
                    dots.append(f'<a href="#{p["id"]}" class="mark series-{i}" aria-label="{label}" title="{label}"></a>')
            cells.append(f'<span class="dotgroup" data-year="{y}">' + ''.join(dots) + '</span>')
        cells.append('</span>')
    viewbar = '''<div class="viewbar" hidden>
      <div class="switches" role="group" aria-label="Publication views">
        <button type="button" aria-pressed="true" data-mode="clusters">By topic</button>
        <button type="button" aria-pressed="false" data-mode="timeline">Timeline</button>
        <button type="button" aria-pressed="false" data-mode="list">List only</button>
      </div>
      <a href="#filters">Search and filter</a>
    </div>
    '''
    matrix=f'''<div class="matrix" style="--years:{layout}">{"".join(cells)}</div>
      <svg class="threads" aria-hidden="true" hidden></svg>'''
    if home:
        viewbar=matrix=''
    more = f'<button type="button" id="more-paper" aria-expanded="false" aria-controls="paper-info">Details</button>' if home else ''
    return f'''<div id="explore"{" hidden" if home else ""}>
    {viewbar}
    <figure class="plot">
      <div class="atlas">
      {network(pubs,topics)}
      {matrix}
      </div>
      <div class="reader" hidden>
        <div class="pager">
          <button type="button" id="prev-paper" aria-label="Previous publication">{icon('arrow')}<span>Prev</span></button>
          <span id="paper-index"></span>
          <button type="button" id="next-paper" aria-label="Next publication"><span>Next</span>{icon('arrow')}</button>
        </div>
        <div id="paper-info" aria-live="polite" aria-atomic="true"></div>
        {more}
        <a id="find-paper" href="{'publications.html' if home else ''}#catalog">Find in list {icon('arrow')}</a>
        <button type="button" id="reset-topic" hidden>All topics</button>
      </div>
      <figcaption><span id="map-hint">Each dot links to one publication. A work can appear in more than one topic.</span>
        <span class="map-controls">
          <button type="button" id="toggle-motion" hidden>Pause motion</button>
          <button type="button" id="reset-layout" disabled>Reset layout</button>
          <button type="button" id="expand-map" aria-haspopup="dialog" hidden>Full screen</button>
        </span>
        <span class="map-tip" hidden>Tap a topic to filter or a dot to read. Drag to move.</span>
      </figcaption>
    </figure>
    <dialog id="map-dialog" aria-labelledby="map-dialog-title">
      <div class="map-heading">
        <h2 id="map-dialog-title">Publication map</h2>
        <button type="button" id="close-map" autofocus>Close</button>
      </div>
    </dialog>
    </div>'''
def options(items):
    return ''.join(f'<option value="{k}">{esc(v)}</option>' for k,v in items.items())

def icon(name):
    return f'<svg class="icon {name}" aria-hidden="true" focusable="false"><use href="#i-{name}"/></svg>'

def head_assets(graph=False,cv=False):
    styles=['style','academic']
    if graph:
        styles+=['explore','graph']
    if cv:
        styles+=['cv']
    tags=['<meta name="theme-color" content="#faf9f3">',
          '<link rel="icon" type="image/svg+xml" href="assets/mark.svg">',
          '<link rel="preload" href="assets/fonts/dmsans.woff2" as="font" type="font/woff2" crossorigin>',
          '<link rel="preload" href="assets/fonts/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>']
    revisions = {'explore': 34, 'graph': 18, 'academic': 20, 'cv': 16}
    tags += [f'<link rel="stylesheet" href="assets/{style}.css?v={revisions.get(style, 15)}">' for style in styles]
    if graph:
        tags.append('<link rel="stylesheet" href="assets/graph-mobile.css?v=1" media="screen and (max-width: 640px)">')
        tags.append('<script defer src="assets/graph.js?v=14"></script>')
    tags.append(f'<script defer src="assets/site.js?v={26 if graph else 24}"></script>')
    return '\n  '.join(tags)

def header(path):
    home=path=='./'
    items=[('About','./'),('Publications','publications.html'),('Projects','projects.html'),('Code','repositories.html'),
           ('Teaching','#teaching' if home else 'cv.html#teaching'),('CV','cv.html')]
    links=[]
    for label,url in items:
        active=' aria-current="page"' if url==path else ''
        if label=='CV':
            label=icon('cv')+'CV'
            active+=' class="cv-link" aria-label="Curriculum vitae"'
        links.append(f'<a href="{url}"{active}>{label}</a>')
    return f'''<a class="skip" href="#main">Skip to content</a>
{(root/'templates/icons.svg').read_text().strip()}
<header class="masthead">
  <div class="wrap">
    <a class="byline" href="./" aria-label="Bento Rafael Siqueira, home">
      <img src="assets/mark.svg" width="44" height="37" alt="">
      <span>Bento <span class="middle">Rafael </span>Siqueira</span>
    </a>
    <button type="button" class="menu-toggle" hidden aria-expanded="false" aria-controls="main-nav">{icon('menu')}{icon('cross')} Menu</button>
    <nav id="main-nav" aria-label="Main">{''.join(links)}</nav>
  </div>
</header>'''

def footer(home=False):
    first='<a href="cv.html">Academic CV in English</a>' if home else '<a href="./">Profile</a>'
    return f'''<footer><div class="wrap">
  <a class="signature" href="./"><img src="assets/mark.svg" width="34" height="28" alt="">Bento Rafael Siqueira</a>
  {first}
  <a href="https://lattes.cnpq.br/3238780932820205" hreflang="pt-BR">Lattes CV in Portuguese</a>
  <a href="#top">Back to top {icon('arrow')}</a>
</div></footer>'''

def page(title,description,path,body,cv=False):
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} · Bento Rafael Siqueira</title>
  <link rel="canonical" href="https://californi.github.io/{path}">
  <meta name="description" content="{esc(description)}">
  {head_assets(graph=path=='publications.html',cv=cv)}
</head>
<body id="top" class="subpage{' resume' if cv else ''}">
{header(path)}
<main id="main" class="wrap">
{body}
</main>
{footer()}
</body>
</html>'''
counts=Counter(p['kind'] for p in pubs)
summary=', '.join([str(counts[k])+' '+v for k,v in [('journal','journal articles'),('paper','full conference papers'),('abstract','conference abstract' if counts['abstract']==1 else 'conference abstracts'),('chapter','book chapter')]])+f' and {counts["magazine"]} magazine articles.'
catalog=f'''  <div class="page-title"><h1>Publications</h1><a href="publications.bib" download>Download BibTeX</a></div>
  <p>{summary}</p>
  {topic_plot()}
  <form id="filters" role="search" hidden>
    <label>Search<input type="search" id="query" placeholder="Title, author, venue or year"></label>
    <label>Topic<select id="topic"><option value="">All topics</option>{options(topics)}</select></label>
    <label>Type<select id="kind"><option value="">All types</option>{options(kinds)}</select></label>
    <button type="reset">Clear</button>
  </form>
  <div id="year-filter" hidden></div>
  <p id="total" role="status" hidden></p>
  <div id="catalog">
{years(pubs)}
  </div>'''
save('publications.html',page('Publications','All publications by Bento Rafael Siqueira, with a topic map, filters, and BibTeX.','publications.html',catalog))

def project(p):
    extra=''
    if p.get('papers'):
        links=''.join(f'<li><a href="publications.html#{k}">{esc(byid[k]["title"])}</a> ({byid[k]["year"]})</li>' for k in p['papers'])
        extra=f'<p>Related reading</p><ul>{links}</ul>'
    project_repositories = [r for r in repositories if r.get('project') == p['id']]
    code = ''
    if project_repositories:
        links = ''.join(f'<li><a href="repositories.html#{r["id"]}">{esc(r["title"])}</a> · {esc(r["role"])}</li>'
                        for r in project_repositories)
        code = f'<p class="funding">Code and materials</p><ul>{links}</ul>'
    repository = f'<p><a href="{esc(p["repository"])}">Project on GitHub</a></p>' if p.get('repository') else ''
    details=f'<p class="funding">{esc(p["details"])}</p>' if 'details' in p else ''
    return f'''    <article id="{p["id"]}" class="project">
      <div class="dates">{p["period"]}</div>
      <div>
        <h3>{esc(p["title"])}</h3>
        <p class="project-role">{esc(p["role"])} · {esc(p["type"])}</p>
        <p>{esc(' '.join(filter(None, (p.get('schedule'), p['description']))))}</p>
        {details}{code}
        {repository}
        <details><summary>Project details</summary>
          <p lang="pt-BR"><cite>{esc(p["original"])}</cite></p>
          <p>With {esc(p["team"])}.</p>{extra}
        </details>
      </div>
    </article>'''
projectBody='''  <div class="page-title"><h1>Projects</h1><a href="#completed">Completed projects</a></div>
  <p>Research, technology development and community outreach.</p>'''
for title,group in [('Current',active),('Completed',finished)]:
    projectBody+=f'\n  <section class="group" id="{title.lower()}"><h2>{title}</h2>\n'+'\n'.join(map(project,group))+'\n  </section>'
save('projects.html',page('Projects','Ongoing and completed projects in research, technology development and outreach.','projects.html',projectBody))


def repository_entry(r):
    paper = byid[r['paper']]
    repo_url = f'https://github.com/californi/{r["repository"]}'
    paper_url = paper['url'] if r.get('publisher_link') else f'https://doi.org/{paper["doi"]}'
    paper_label = 'Publisher record' if r.get('publisher_link') else 'Paper DOI'
    project = ''
    if r.get('project'):
        p = next(p for p in projects if p['id'] == r['project'])
        project = f'<p class="funding">Project · <a href="projects.html#{p["id"]}">{esc(p["title"])}</a></p>'
    return f"""    <article class="project" id="{r['id']}">
      <div class="dates">{esc(r['role'])}</div>
      <div>
        <h3>{esc(r['title'])}</h3>
        <p>{esc(r['description'])}</p>
        <p class="funding"><a href="publications.html#{paper['id']}">{esc(paper['title'])}</a> · {paper['year']}</p>
        {project}
        <ul class="repository-links">
          <li><a href="{esc(paper_url)}">{paper_label}</a></li>
          <li><a href="{repo_url}">GitHub repository</a></li>
          <li><a href="{repo_url}/tree/{r['sha']}">Reviewed snapshot <code>{r['sha'][:7]}</code></a></li>
        </ul>
      </div>
    </article>"""

repository_body = """  <div class="page-title"><h1>Code and research artifacts</h1><a href="https://github.com/californi">GitHub profile</a></div>
  <p>Software and materials for selected publications. The snapshots identify the revisions listed here.</p>
  <section class="group repository-catalog" aria-label="Research artifacts">
""" + '\n'.join(map(repository_entry, repositories)) + '\n  </section>'
save('repositories.html', page('Code and research artifacts',
    'Selected research software and artifacts by Bento Rafael Siqueira and collaborators.',
    'repositories.html', repository_body))

def render(name,values):
    template=(root/'templates'/name).read_text(encoding='utf-8')
    for k,v in values.items():
        template=template.replace('{{'+k+'}}',str(v))
    assert '{{' not in template, name
    return template
latest_year=max(p['year'] for p in pubs)
latest=sorted((p for p in pubs if p['year']==latest_year),key=lambda p:(p['venue'],p['title']))
records=''.join(pub(p).replace(' id="',' data-date="'+str(p['year'])+'" id="',1) for p in pubs)
save('assets/research-agenda.svg',agenda.diagram())
save('index.html',render('index.html',{'agenda':agenda.section(pubs,projects),'head_assets':head_assets(graph=True),'header':header('./'),'footer':footer(True),
    'graduate_role':graduate_role,'program_json':json.dumps(program),
    'subjects':json.dumps(['Software engineering', *research_keywords, 'Code analysis', 'Language models']),
    **{'icon_'+name:icon(name) for name in ('github','orcid','linkedin','cap','mail','expand','cross','arrow')},
    'graph':topic_plot(True),'records':records,'latest':years(latest, True),'latest_year':latest_year,
    'selected':years([p for p in pubs if p.get('featured')],True),'total':len(pubs)}))
def cv_publication(p):
    lang=' lang="pt-BR"' if p.get('lang') else ''
    title=f'<a href="publications.html#{p["id"]}"{lang}>{esc(p["title"])}</a>'
    if p['kind']=='chapter':
        return (f'      <dt>{p["year"]}</dt><dd id="cv-{p["id"]}">{title} '
                f'({esc(p["translation"])}). {book(p)}. {venue(p)}. {book_isbns(p)}</dd>')
    return f'      <dt>{p["year"]}</dt><dd>{title} · {venue(p)}</dd>'

cvbib='\n'.join(map(cv_publication,pubs))
def cv_project(p):
    schedule = f'. {esc(p["schedule"])}' if p.get('schedule') else ''
    return f'      <dt>{esc(p["period"])}</dt><dd><a href="projects.html#{p["id"]}">{esc(p["title"])}</a> · {esc(p["role"])}{schedule}</dd>'

cvprojects='\n'.join(map(cv_project,projects))
cv=render('cv.html',{'cvbib':cvbib,'cvprojects':cvprojects,'total':len(pubs),'projects':len(projects),
    'graduate_role':graduate_role,'keywords':' · '.join(map(esc,research_keywords))})
save('cv.html',page('Curriculum vitae','Bento Rafael Siqueira, permanent faculty member of PPGCC/UFLA. Research on software testing, automated test case generation and test selection.','cv.html',cv,cv=True))
save('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('  <url><loc>https://californi.github.io/'+url+'</loc></url>\n' for url in ('','publications.html','projects.html','repositories.html','cv.html'))+'</urlset>')
print('Publications',len(pubs),dict(counts),'Projects',len(active),'+',len(finished))
