"""Rebuild the interactive figure and the two self-contained SVG editions.

Each stop identifies a publication record. Years come from publications.json.
The two tracks are ordered by publication year, not drawn to a shared timescale.
"""
from html import escape as esc

DARK='#103d36'
GREEN='#08634e'
BLUE='#285d78'
INK='#203e39'
MUTED='#46645e'
HAIR='#c4d6cd'
WHITE='#ffffff'

# Source labels in English and Portuguese. | marks a deliberate line break.
LANES = [
    ('Software testing', 'Teste de Software', 'Master’s degree · UFSCar, 2016', 'Mestrado · UFSCar, 2016', GREEN, [
        ('Siqueira2016Challenges','Testing|challenges','Desafios|de teste','SAST'),
        ('Siqueira2018Strategy','Combined test|strategies','Estratégias de|teste combinadas','SBQS'),
        ('Siqueira2020Fault','Fault types in|adaptive systems','Tipos de defeitos|em sistemas adaptativos','ICSTW'),
        ('Siqueira2021Testing','Review of testing|approaches','Revisão de|abordagens de teste','STVR')]),
    ('Architecture of adaptive systems', 'Arquitetura de sistemas adaptativos', 'PhD · UFSCar, 2022', 'Doutorado · UFSCar, 2022', BLUE, [
        ('Serikawa2015Monitor','Monitor|modules','Módulos do|monitor','ELAS'),
        ('Serikawa2016Monitor','Monitor|design smells','Problemas|no monitor','SBCARS'),
        ('SanMartin2020Drifts','Architectural|drift','Desvios de|arquitetura','SANER'),
        ('Siqueira2020Micro','Flexible|controllers','Controladores|flexíveis','ACSOS'),
        ('Siqueira2023Controllers','Controllers as|microservices','Controle por|microsserviços','SEAMS'),
        ('Siqueira2025Performance','Controller|performance','Desempenho|do controlador','ACM TAAS')])
]
RECENT=[
    ('Valentim2026Generation','Test generation','Geração de testes','Comparing traditional methods with|language models in Python and Java','Comparação entre técnicas tradicionais|e modelos de linguagem em Python e Java','SBQS'),
    ('Marshall2026Review','Language models in testing','Modelos de linguagem em teste','A scoping review of how researchers|use large language models to test software','Mapeamento do uso de grandes modelos|de linguagem em Teste de Software','VEM'),
    ('Siqueira2026Metadata','Kubernetes validation','Validação em Kubernetes','Identifying issues in commands generated|by Mixtral before they run','Análise de comandos gerados pelo Mixtral|para identificar problemas antes da execução','VEM')
]
CASES=[
    ('coffee','Coffee farming','Cafeicultura','How does switching language models affect advice to growers?','Como a troca de um modelo de linguagem afeta a recomendação?'),
    ('ufla-em-codigo','Competitive programming','Programação competitiva','Which tests reveal faults in solutions an online judge accepts?','Como revelar defeitos em soluções aceitas pelo juiz automático?')
]
def heading(pt):
    return 'Teste de Software em sistemas adaptativos' if pt else 'Software testing for adaptive systems'
def lead(pt):
    if pt:
        return 'No mestrado, estudei como testar sistemas adaptativos. No doutorado, investiguei os controladores flexíveis que gerenciam as adaptações.'
    return 'My master’s research examined how to test adaptive systems. My PhD focused on the flexible controllers that manage adaptation.'
def goal(pt):
    return ('Teste de regressão|em tempo de execução' if pt else 'Runtime regression|testing')
def question(pt):
    if pt:
        return 'Após uma adaptação, como um|microcontrolador de software|poderia selecionar e repetir testes|sem interromper o serviço?'
    return 'After an adaptation, how could|a software micro-controller|select and rerun tests without|interrupting the service?'
def description(pt):
    if pt:
        return 'Estudos sobre estratégias de teste e controladores flexíveis fundamentam uma proposta de 2023 para testar sistemas durante a execução. O estudo de 2025 avaliou os controladores. Os trabalhos de 2026 tratam de geração de testes e validação com modelos de linguagem.'
    return 'Studies of testing strategies and flexible controllers inform a 2023 proposal for runtime regression testing. The 2025 study evaluated controller performance. Separate 2026 publications cover language models in testing and validation.'

def svg(pubs, pt=False, inline=False):
    papers={r['id']:r for r in pubs}
    def lang(a,b): return b if pt else a
    def text(x,y,s,size,ink=INK,*,weight=400,face='sans',align='start',spacing=0,step=None,kind=''):
        style='Georgia,serif' if face=='serif' else 'Arial,sans-serif'
        rows=s.split('|')
        return ''.join(f'<text class="rt-{face} {kind}" x="{x}" y="{y+i*(step or size+5)}" text-anchor="{align}" fill="{ink}" font-size="{size}" font-weight="{weight}" font-family="{style}" letter-spacing="{spacing}">{esc(line)}</text>' for i,line in enumerate(rows))
    def path(d,col,w,attr=''):
        return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {attr}/>'
    def cap(x,y,s,col=MUTED,sz=14):
        return text(x,y,s.upper(),sz,col,weight=700,spacing=1.5)
    def rect(x,y,w,h,c,rad=0):
        return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rad}" fill="{c}"/>'
    def line(y):
        return path(f'M 36 {y} H 1244',HAIR,1.2)
    def linked(key,content):
        p=papers[key]
        url=('publications.html#'+key) if inline else ('https://doi.org/'+p['doi'] if p.get('doi') else 'https://californi.github.io/publications.html#'+key)
        label=esc(f'{p["year"]} · {p["title"]}',quote=True)
        return f'<a class="rt-work" href="{url}" aria-label="{label}"><title>{label}</title>{content}</a>'
    def project(key,what,title):
        if not inline:
            return f'<g>{what}</g>'
        return f'<a class="rt-work" href="projects.html#{key}" aria-label="{esc(title,quote=True)}">{what}</a>'
    header=0 if inline else 123
    body=710
    tail=0 if inline else 60
    h=header+body+tail
    parts=[f'<svg xmlns="http://www.w3.org/2000/svg" class="rt-map" width="1280" height="{h}" viewBox="0 0 1280 {h}" lang="{lang("en","pt-BR")}" role="group" aria-labelledby="rt-title rt-desc">',
           f'<title id="rt-title">{esc(heading(pt))}</title><desc id="rt-desc">{esc(description(pt))}</desc>',
           rect(0,0,1280,h,WHITE)]
    add=parts.append
    if not inline:
        add(cap(36,36,'Bento Rafael Siqueira  /  UFLA',GREEN))
        add(text(1244,36,lang('Research overview   ·   2015–2026','Trajetória de pesquisa   ·   2015–2026'),17,MUTED,align='end'))
        add(text(34,86,heading(pt),43,DARK,face='serif',spacing=-1))
        add(line(111))
    add(f'<g transform="translate(0 {header})">')
    # Solid branches encode contributions. Only the proposed direction is dashed.
    for n,(hen,hpt,den,dpt,color,items) in enumerate(LANES):
        offset=210*n
        y=offset+103
        shape='circle' if not n else 'square'
        add(f'<g role="group" aria-label="{esc(lang(hen,hpt))}">')
        add(text(35,offset+38,lang(hen,hpt),29,color,face='serif',spacing=-.6))
        add(text(769,offset+37,lang(den,dpt),17,color,align='end',weight=600))
        add(path(f'M 38 {y} H 769 C 825 {y} 796 208 848 208',color,3.5))
        for j,(key,t,u,venue) in enumerate(items):
            x=118+188*j if not n else 86+126*j
            year=str(papers[key]['year'])
            title=lang(t,u)
            marker=(f'<circle cx="{x}" cy="{y}" r="9" fill="white" stroke="{color}" stroke-width="3.5"/><circle cx="{x}" cy="{y}" r="3.6" fill="{color}"/>' if shape=='circle'
                    else f'<rect x="{x-8}" y="{y-8}" width="16" height="16" rx="2" fill="white" stroke="{color}" stroke-width="3.5"/>'+rect(x-3.5,y-3.5,7,7,color))
            content=rect(x-(91 if not n else 61),y-44,182 if not n else 122,137,'transparent')+text(x,y-21,year,19,color,weight=700,align='middle')+marker
            content+=text(x,y+33,title,(17 if not pt else 16) if not n else 16,INK,weight=500,align='middle',step=21,kind='rt-label')
            content+=text(x,y+80,venue,14.5,color,weight=600,align='middle',spacing=.6)
            add(linked(key,content))
        add('</g>')
    add(f'<circle cx="848" cy="208" r="6.8" fill="{DARK}"/>')
    add(path('M 858 208 H 898',DARK,2.8,'stroke-dasharray="6 6"'))
    add(f'<path d="M 895 202 L 906 208 L 895 214 Z" fill="{DARK}"/>')
    # The question is prospective. A date on the panel records the proposal, not a result.
    panel=rect(910,13,334,391,'#edf5f0',4)+rect(910,13,4,391,GREEN)
    panel+=cap(936,47,lang('Proposed in 2023','Proposta de 2023'),GREEN,13.5)
    panel+=text(936,85,goal(pt),29 if pt else 31,DARK,face='serif',spacing=-.65,step=45,kind='rt-label')
    panel+=path('M 936 158 H 1218','#aecbc0',1.2)
    panel+=text(936,206,question(pt),18,INK,step=26)
    panel+=path('M 936 349 H 1218','#aecbc0',1.2)
    panel+=text(936,381,lang('Early-stage research','Pesquisa em fase inicial'),17,GREEN,weight=700)
    add(project('adaptive-services',panel,lang('Runtime regression testing · Research project','Teste de regressão em tempo de execução')))
    add(line(427))
    add(cap(36,462,lang('Selected publications in 2026','Publicações selecionadas de 2026'),GREEN))
    for j,(key,a,b,dd,ee,venue) in enumerate(RECENT):
        assert papers[key]['year']==2026
        x=[36,445,852][j]
        if j: add(path(f'M {x-20} 482 v 93',HAIR,1.1))
        c=rect(x,478,386,101,'transparent')
        c+=text(x,504,lang(a,b),23 if not pt else 21,DARK,face='serif',spacing=-.45,kind='rt-label')
        c+=text(x,532,lang(dd,ee),16.5 if pt else 17,INK,step=22)
        c+=text(x,580,venue,14.5,MUTED,weight=700,spacing=.5)
        add(linked(key,c))
    add(line(602))
    add(cap(36,638,lang('Current applications','Aplicações atuais'),GREEN))
    for j,(key,t,u,d,e) in enumerate(CASES):
        x=[36,652][j]
        label=lang(t,u)
        c=rect(x,648,570,60,'transparent')+text(x,670,label,19,DARK,weight=700,kind='rt-label')
        c+=text(x,696,lang(d,e),17,INK)
        add(project(key,c,label))
    if not inline:
        add(line(722))
        add(text(36,750,lang('Based on Figure 4 of the 2023 research proposal. Each track shows selected publications in chronological order.','Adaptação da Figura 4 da proposta de 2023. Cada sequência apresenta publicações em ordem cronológica.'),15,MUTED))
        add(text(1244,750,'Bento Rafael Siqueira',15,GREEN,weight=600,align='end'))
    add('</g></svg>')
    return '\n'.join(parts)

def compact(pubs):
    # Reflow into native links with large hit areas on phones. No scaled-down text.
    papers={p['id']:p for p in pubs}
    out=['<div class="rt-small">']
    for i,(label,_,degree,_,color,rows) in enumerate(LANES):
        out.append(f'<div class="rt-track rt-track-{i}"><h3>{label}</h3><p>{degree}</p><ol>')
        for key,l,_,venue in rows:
            paper=papers[key]
            out.append(f'<li><a href="publications.html#{key}"><time>{paper["year"]}</time><span>{esc(l.replace("|"," "))}</span><small>{venue}</small></a></li>')
        out.append('</ol></div>')
    out.append(f'<div class="rt-question"><p>Proposed in 2023 · Early-stage research</p><h3><a href="projects.html#adaptive-services">{goal(False).replace("|"," ")}</a></h3><p>{question(False).replace("|"," ")}</p></div>')
    out.append('<h3>Selected publications in 2026</h3>')
    for key,t,_,desc,_,venue in RECENT:
        out.append(f'<p><a href="publications.html#{key}">{t}</a> · {venue}<br>{esc(desc.replace("|"," "))}</p>')
    out.append('<h3>Current applications</h3>')
    for key,label,_,desc,_ in CASES:
        out.append(f'<p><a href="projects.html#{key}">{label}</a><br>{desc}</p>')
    return '\n'.join(out+['</div>'])

def section(pubs):
    return f'''<section class="wrap rt-section" id="research-path" aria-labelledby="rt-heading">
  <div class="heading-row"><h2 id="rt-heading">{heading(False)}</h2><a download="Bento-Siqueira-Research.svg" href="assets/research-path.svg">Download figure (SVG) ↓</a></div>
  <p class="rt-intro">{lead(False)}</p>
  <figure class="rt-figure">
    {svg(pubs,inline=True)}
    {compact(pubs)}
    <figcaption>Adapted from Figure 4 of my 2023 proposal. Select a publication or project to read more.</figcaption>
  </figure>
</section>'''
