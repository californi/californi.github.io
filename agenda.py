"""Bilingual research overview. The questions and study designs are prospective.
The lists of related publications are thematic, not claims about study subjects.
"""
from html import escape as h

# Key, titles, brief labels, study links, research question, study and measures.
SOURCES = [
    ('code', ('Code analysis','Análise de código'),
     ('Static analysis, code complexity|and bug fixes','Análise estática, complexidade|do código e correção de defeitos'),
     ['Assis2026HTTPie','Silva2026Static','Silva2026Complexity'],
     'What can the code tell us about where to focus testing?',
     'Compare ways to select tests after a code change. Use code structure, dependencies and the history of earlier changes to identify which parts of the system may be affected.',
     'Compare the faults each strategy reveals or misses and the time it takes to select and run the tests.'),
    ('quality', ('Software quality','Qualidade de software'),
     ('Measurement, accessibility,|security and access control','Medição de software, acessibilidade,|segurança e controle de acesso'),
     ['Oliveira2026DevEvolution','Awawdeh2026WCAG','Goncalves2026Authorization','Goncalves2026SecContext'],
     'Which aspects of software quality can tests assess?',
     'Compare how different testing techniques assess correctness, reliability, accessibility and security. For each attribute, define what users should be able to do and what could go wrong.',
     'Measure the proportion of known defects each technique reveals for each quality attribute and the effort needed to run the tests.'),
    ('models', ('AI models','Modelos de IA'),
     ('Language models for testing,|validation and architecture','Modelos de linguagem na geração|de testes, validação de comandos|e decisões de arquitetura'),
     ['Valentim2026Generation','Marshall2026Review','Siqueira2026Metadata','Oliveira2026ArcAssist','Oliveira2026Bot'],
     'How can AI models contribute to software testing?',
     'Compare test suites that developers create with and without help from language models. Examine which behaviors the tests cover and whether they check the expected results.',
     'Compare the faults each suite reveals, how often tests reject correct behavior and the effort needed to review the tests.')
]
# Each application has a testing question, a short rationale, evaluation criteria and related reading.
APPLICATIONS = [
    ('adaptive-services',('Intelligent services','Serviços inteligentes'),
     ('When a system adapts at runtime, which|regression tests should run again?','Quais testes de regressão repetir quando|o sistema se adapta em tempo de execução?'),
     'After a service is replaced, compare rerunning all tests with selecting only those that exercise affected interactions. A dedicated testing micro-controller could use dependencies between services to select those tests.',
     'Compare the faults detected and missed by each strategy, the time spent testing and the impact on the running system.',
     ['Oliveira2026ArcAssist','Silva2026Complexity','Siqueira2025Performance']),
    ('coffee',('AI for coffee farming','IA na cafeicultura'),
     ('How reliable is the advice that AI assistants|give coffee growers and cooperatives?', 'Como avaliar a confiabilidade das orientações|de IA para produtores e cooperativas?'),
     'Compare how different combinations of large and small language models (LLMs and SLMs) respond to the same questions from coffee growers and cooperatives. Vary the growing conditions and the information available.',
     'Assess how often the advice fits the conditions, remains consistent across equivalent questions and acknowledges uncertainty when information is incomplete.',
     ['Siqueira2026Metadata','Marshall2026Review','Oliveira2026Bot']),
    ('ufla-em-codigo',('Competitive programming','Programação competitiva'),
     ('Are different solutions correct and efficient|across the full range of inputs?', 'As soluções são corretas e eficientes|para toda a faixa de entradas?'),
     'Compare solutions to the same problem using inputs that vary in size and structure. Include boundary cases and check each result against the problem’s constraints, allowing for multiple valid answers.',
     'Compare how often each solution produces a valid result and how its execution time and memory use change as inputs grow.',
     ['Valentim2026Generation','Assis2026HTTPie','Silva2026Static']),
    ('animal-welfare',('Information systems','Sistemas de informação'),
     ('Does the system enforce business rules and|keep data consistent across workflows?', 'O sistema aplica as regras de negócio e mantém|os dados consistentes entre processos?'),
     'Compare tests of individual operations with tests of complete workflows. Vary user roles and the order in which people and services update shared records.',
     'Compare how often each approach detects business rule violations, inconsistent records and unauthorized access.',
     ['Goncalves2026Authorization','Goncalves2026SecContext','Awawdeh2026WCAG'])
]
QUESTION=('How can we automatically generate tests that reveal faults?', 'Como gerar automaticamente testes que revelem defeitos?')
DESC=('Research on automated test case generation and test selection draws on 2026 work in code analysis, software quality and AI. Applications include intelligent services, AI for coffee farming, competitive programming and information systems.',
      'A pesquisa em geração automática e seleção de casos de teste parte de trabalhos de 2026 sobre análise de código, qualidade de software e IA. As aplicações incluem serviços inteligentes, IA na cafeicultura, programação competitiva e sistemas de informação.')
# The desktop map and the downloadable figure use the same positions.
# Each small dot is a publication, each open circle is an application.
W,H=660,508
INK='#103b36'
GREEN='#07583f'
HUBS={
 'testing':(330,254,254,('Software|Testing','Teste de|Software'),GREEN),
 'code':(130,143,55,('Code analysis','Análise de código'),'#396d80'),
 'models':(330,81,21,('AI models','Modelos de IA'),'#11736c'),
 'quality':(530,143,55,('Software quality','Qualidade de software'),'#867033'),
 'ufla-em-codigo':(82,288,347,('Competitive|programming','Programação|competitiva'),GREEN),
 'adaptive-services':(212,419,473,('Intelligent|services','Serviços|inteligentes'),GREEN),
 'coffee':(448,419,473,('AI for coffee|farming','IA na|cafeicultura'),GREEN),
 'animal-welfare':(578,288,347,('Information|systems','Sistemas de|informação'),GREEN)
}
DOTS={'code':[(68,108),(188,107),(86,203)],
      'models':[(277,54),(387,54),(361,142),(260,111),(401,109)],
      'quality':[(466,107),(591,106),(592,192),(497,202)]}
PAPERS={pid:(key,*xy) for key,_,__,ids,*_ in SOURCES for pid,xy in zip(ids,DOTS[key])}
# Curves only indicate a potential connection. Stronger edges appear on selection.
def cross():
    for k,_,__,___,____,refs in APPLICATIONS:
        u,v=HUBS[k][:2]
        for ref in refs:
            if ref not in PAPERS: continue
            _,x,y=PAPERS[ref]
            bend= -1 if u<W/2 else 1
            mx=(x+u)/2+bend*(45 if abs(y-v)<220 else 107)
            mid=(y+v)/2-(35 if abs(x-u)>220 else 0)
            if k=='adaptive-services' and x<150: mx=204
            if abs(x-u)>310: mx=330
            d=f'M{u} {v} Q{mx} {mid} {x} {y}'
            yield k,ref,d
def diagram(pt=False):
    i=int(pt)
    def loc(a,b): return (a,b)[i]
    body=[]
    add=body.append
    def text(x,y,t,size=18,col=INK,weight=400,anchor='middle',serif=False,space=0):
        face='Georgia, serif' if serif else 'Arial, sans-serif'
        lines=t.split('|')
        for n,line in enumerate(lines):
            ty= y+(n-(len(lines)-1)/2)*(size+4)+size*.34
            add(f'<text font-family="{face}" font-weight="{weight}" text-anchor="{anchor}" font-size="{size}" letter-spacing="{space}" fill="{col}" x="{x}" y="{ty:g}">{h(line)}</text>')
    def dot(x,y,r,c,stroke='none',sw=0):
        add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{stroke}" stroke-width="{sw}"/>')
    def path(d,c,w=2,extra=''):
        add(f'<path d="{d}" fill="none" stroke-linecap="round" stroke="{c}" stroke-width="{w}" {extra}/>')
    add(f'<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="1008" viewBox="0 0 1320 1008" role="img" lang="{loc("en","pt-BR")}" aria-labelledby="title desc"><title id="title">{QUESTION[i]}</title><desc id="desc">{DESC[i]}</desc><rect width="1320" height="100%" fill="white"/>')
    text(44,40,'BENTO RAFAEL SIQUEIRA   /   UFLA',15,GREEN,700,'start',space=1.45)
    text(1276,40,loc('SOFTWARE ENGINEERING   /   RESEARCH AGENDA','ENGENHARIA DE SOFTWARE   /   AGENDA DE PESQUISA'),15,'#536864',700,'end',space=1.3)
    text(660,101,QUESTION[i],43,serif=True,space=-.9)
    path('M44 144H1276','#c9d9d2',1)
    add('<g transform="translate(165 170) scale(1.5)">')
    for k,(x,y,ly,title,c) in HUBS.items():
        if k!='testing':path(f'M330 254 L{x} {y}','#87ac9a',2.25)
    for key,ref,d in cross():
        if ref in NEAR:
            path(d,'#bad1c6',1.2,'stroke-dasharray="2 4"')
    for ref,(key,x,y) in PAPERS.items():
        u,v,_,__,ink=HUBS[key]
        path(f'M{u} {v} L{x} {y}',ink,1.6,'opacity=".57"')
        dot(x,y,7.3,ink,'white',2)
    for k,(x,y,ly,name,c) in HUBS.items():
        if k=='testing':
            dot(x,y,71,'#e7f2ec')
            dot(x,y,64,'white','#75a28d',1.5)
            dot(x,y,60,c)
            text(x,y,name[i],20,'white',700)
        elif k in DOTS:
            dot(x,y,20,'#eaf1eb')
            dot(x,y,14,c,'white',2.5)
            text(x,ly,name[i],16.5,c,700)
        else:
            dot(x,y,20,'#e7f2ec')
            dot(x,y,13.5,'white',GREEN,2.6)
            dot(x,y,5.7,GREEN)
    add('</g>')
    # Queries are attached to the four project nodes in the static edition.
    questions={
     'adaptive-services':('Which regression tests should run|after an adaptation?','Quais testes de regressão repetir|após uma adaptação?'),
     'coffee':('How reliable is the advice|from AI assistants?','As orientações da IA são|confiáveis para a cafeicultura?'),
     'ufla-em-codigo':('Are different solutions|correct and efficient?','As soluções são corretas|e eficientes?'),
     'animal-welfare':('Does the system enforce rules|and keep data consistent?','O sistema respeita as regras|e mantém os dados consistentes?')}
    for idx,(key,t,*_) in enumerate(APPLICATIONS):
        x,y,_,__,___=HUBS[key]
        u=165+1.5*x
        v=170+1.5*y
        text(u, v+60, t[i],23,GREEN,700)
        text(u, v+110, questions[key][i],18,'#39524c')
    path('M44 951H1276','#c9d9d2',1)
    dot(111,978,7,'#11736c')
    text(130,978,loc('2026 publication','Publicação de 2026'),16,anchor='start')
    dot(452,978,10,'white',GREEN,2)
    dot(452,978,4,GREEN)
    text(473,978,loc('Current project','Projeto atual'),16,anchor='start')
    path('M790 978H830','#709889',2,'stroke-dasharray="3 5"')
    text(846,978,loc('Potential research connection','Possível aplicação da pesquisa'),16,anchor='start')
    add('</svg>')
    return '\n'.join(body)

def network(papers):
    def pos(x,y,c):return f'left:{x/W*100:.4f}%;top:{y/H*100:.4f}%;--tone:{c}'
    edges,buttons=[],[]
    for k,(x,y,ly,label,col) in HUBS.items():
        kind='testing' if k=='testing' else 'subject' if k in DOTS else 'context'
        if kind!='testing':
            edges.append(f'<path class="spoke agenda-ray" data-hub="{k}" d="M330 254 L{x} {y}"/>')
        name=label[0].replace('|',' ')
        desc={'testing':'Overview','subject':'Research topic','context':'Project'}[kind]
        buttons.append(f'<button class="hub {kind} agenda-hub" type="button" data-key="{k}" style="{pos(x,y,col)};--lift:{100*(ly-y)/W:.4f}cqw" aria-label="{desc} · {name}" aria-pressed="false" aria-controls="plan-{k}"><span>{label[0].replace("|","<br>")}</span></button>')
    for k,ref,d in cross():
        # Cross-links are highlighted on demand. The default map only shows
        # short, local curves to keep the labels and the centre unobstructed.
        near=' nearby' if ref in NEAR else ''
        edges.append(f'<path class="cross{near}" data-ref="{ref}" data-hub="{k}" d="{d}" stroke="#327960"/>')
    for ref,(k,x,y) in PAPERS.items():
        u,v,_,__,ink=HUBS[k]
        edges.append(f'<path class="branch" data-ref="{ref}" data-hub="{k}" stroke="{ink}" d="M{u} {v} L{x} {y}"/>')
        a=h(papers[ref]['title'])
        buttons.append(f'<button class="paper-node agenda-paper" data-ref="{ref}" type="button" title="{a}" aria-label="2026 · {a}" aria-controls="plan-{ref}" aria-pressed="false" style="{pos(x,y,ink)}"></button>')
    return f'''<div id="agenda-graph" class="network" role="group" aria-label="Research agenda centered on Software Testing" aria-describedby="agenda-help" hidden>
      <svg viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false">{''.join(edges)}</svg>
      {''.join(buttons)}</div>'''
NEAR={'Assis2026HTTPie','Silva2026Static','Silva2026Complexity','Oliveira2026ArcAssist','Oliveira2026Bot','Goncalves2026Authorization','Goncalves2026SecContext','Siqueira2026Metadata'}

# Each image is an original conceptual illustration. Templates keep unselected
# images out of the initial download and make the images available offline.
ILLUSTRATIONS = {
    'coffee': (2022, 'Two robots labeled LLM and SLM exchange information between a coffee grower and a cooperative representative. A check mark represents a test of their combined advice.'),
    'ufla-em-codigo': (2021, 'Different inputs feed two algorithms. A magnifying glass, stopwatch and memory chips represent checks on correctness, execution time and memory use.'),
    'animal-welfare': (2021, 'User badges and a key connect to a workflow and a database, illustrating tests of permissions, business rules and data integrity.'),
    'adaptive-services': (2020, 'A robotic arm swaps one module in a network. A highlighted route shows which interactions a regression test could check after adaptation.'),
    'code': (2021, 'A researcher uses a magnifying glass to trace a branch in the source code and marks a line to test.'),
    'quality': (2021, 'A checklist, an accessibility symbol and a lock illustrate tests of accessibility and access permissions in a web application.'),
    'models': (2021, 'A robot representing a language model offers candidate test cases to a researcher for review.')
}
def illustrations():
    def version(key):
        return '?v=2' if key in ('coffee','animal-welfare','ufla-em-codigo') else ''
    return ''.join(
        f'<template data-illustration="{key}"><img src="assets/agenda/{key}-sm.webp{version(key)}" '
        f'srcset="assets/agenda/{key}-sm.webp{version(key)} 1000w, assets/agenda/{key}.webp{version(key)} {width}w" '
        f'sizes="(max-width: 640px) 92vw, (max-width: 940px) 650px, (max-width: 1300px) 50vw, 610px" '
        f'width="{width}" height="778" alt="{h(alt)}" decoding="async"></template>'
        for key,(width,alt) in ILLUSTRATIONS.items())

def section(pubs,projects):
    papers={p['id']:p for p in pubs}
    proj={p['id']:p for p in projects}
    panels=[]
    def entry(key,label,heading,body):
        panels.append(f'<article class="ag-detail" id="plan-{key}" aria-labelledby="title-{key}" tabindex="-1"><p class="ag-caption">{h(label)}</p><h3 id="title-{key}">{h(heading)}</h3>{body}</article>')
    def brief(ref):
        pub=papers[ref]
        return f'<li><a href="publications.html#{ref}">{h(pub["title"])}</a> <span>{pub["year"]}</span></li>'
    def navitem(key,name):
        return f'<a href="#plan-{key}">{h(name)}</a>'
    def ref_list(heading,refs):
        return f'<h4>{heading}</h4><ul>{"".join(brief(r) for r in refs)}</ul>'
    def read_more(label,items):
        return '<h4>'+label+'</h4><ul>'+''.join('<li>'+navitem(key,name)+'</li>' for key,name in items)+'</ul>'
    questions=[]
    for k,t,q,*_ in APPLICATIONS:
        s=q[0].replace('|',' ')
        questions.append(f'<li><a href="#plan-{k}"><strong>{h(t[0])}</strong> {h(s)}</a></li>')
    entry('testing','Software Engineering · Software Testing',QUESTION[0],
          '<p>A system’s code, architecture and behavior can guide which test cases to generate and which to run. The goal is to compare strategies by the faults their tests reveal, the faults they miss and the cost of running the tests.</p><ul class="ag-questions">'+''.join(questions)+'</ul>')
    def study_entry(key,title,question,study,measure,refs):
        body=f'<p>{h(study)}</p><h4>What to measure</h4><p>{h(measure)}</p>'
        if key in proj:
            body+=f'<h4>Project</h4><p><a href="projects.html#{key}">{h(proj[key]["title"])}</a></p>'
        entry(key,'Proposed study · '+title,question,body+ref_list('Related work',refs))
    for k,t,desc,refs,question,study,measure in SOURCES:
        study_entry(k,t[0],question,study,measure,refs)
        for ref in refs:
            targets=[(key,name[0]) for key,name,*_rest,ids in APPLICATIONS if ref in ids]
            body=f'<p>{h(papers[ref]["venue"])} · <a href="publications.html#{ref}">Publication record ↗</a></p><h4>Research direction · {navitem(k,t[0])}</h4><p>{h(question)}</p>'
            if targets:body+=read_more('Possible applications',targets)
            entry(ref,'2026 publication · '+t[0],papers[ref]['title'],body)
    for k,t,q,study,measure,refs in APPLICATIONS:
        study_entry(k,t[0],q[0].replace('|',' '),study,measure,refs)
    return f'''<section class="wrap ag-section" id="research-path" aria-labelledby="ag-heading">
  <div class="heading-row"><h2 id="ag-heading">Research agenda</h2><a href="assets/research-agenda.svg" download="Bento-Siqueira-Agenda.svg">Download graph (SVG) ↓</a></div>
  <div class="ag-layout">
    <div class="ag-figure">
      <figure class="ag-plot">
      {network(papers)}
      <noscript><img width="1320" height="1008" src="assets/research-agenda.svg" alt="{h(DESC[0])}"></noscript>
      <figcaption hidden>
        <div class="ag-controls"><div class="ag-key"><span>2026 publication</span><span>Project</span></div>
        <div><button type="button" id="ag-motion">Pause motion</button><button type="button" id="ag-reset" disabled>Reset layout</button></div></div>
        <p id="agenda-help">Select a node to explore the research or drag it to rearrange the graph. Dotted lines suggest possible applications.</p>
      </figcaption>
      </figure>
      <div class="ag-illustration" hidden></div>
      {illustrations()}
    </div>
    <div class="ag-reader">
      <button class="ag-close" type="button" hidden>← Research overview</button>
      <div class="ag-panels" aria-live="polite">{''.join(panels)}</div>
    </div>
  </div>
  <details class="ag-past"><summary>Background in adaptive systems and microservices</summary>
  <p>My <a href="publications.html#Siqueira2016Challenges">master’s research</a> examined the challenges of testing adaptive systems. During my PhD, I studied <a href="publications.html#Siqueira2020Micro">flexible controllers</a>. Our later work evaluated <a href="publications.html#Siqueira2023Controllers">controllers built with microservices</a> and their <a href="publications.html#Siqueira2025Performance">performance</a>. I’m now exploring how such controllers could select regression tests at runtime.</p>
  <a href="assets/research-path.svg">View the earlier research timeline (SVG)</a></details>
</section>'''
