"""Render the initial positions of the interactive topic graph. No remote data or libraries."""
from html import escape
from math import dist

W, H = 560, 436

def publication_label(p):
    label = f'{p["year"]} · {p["title"]}'
    if p['kind'] == 'chapter':
        label += ' · In ' + p['venue']
    return label

# x, y, label position, line breaks, ink
HUBS = {
    'testing':      (280, 215, 215, ('Software', 'Testing'), '#07583f'),
    'adaptive':     (81,  150, 39,  ('Adaptive', 'systems'), '#337a57'),
    'architecture': (280, 77,  20,  ('Architecture &', 'development'), '#536f47'),
    'ai':           (479, 150, 39,  ('AI & language', 'models'), '#167069'),
    'quality':      (415, 333, 409, ('Quality &', 'code analysis'), '#336753'),
    'methods':      (145, 333, 409, ('Education &', 'research methods'), '#857335'),
}

# Coordinates are editorial, not a measure of similarity or citation counts.
# The hub assigned for layout must be a real subject of the paper.
PLACEMENT = {
    'testing': {
        'Valentim2026Generation': (368,201),
        'Marshall2026Review': (340,137),
        'Siqueira2021Testing': (219,145),
        'Siqueira2020Fault': (194,180),
        'Siqueira2018Strategy': (190,242),
        'Siqueira2016Challenges': (233,278),
        'Goncalves2026Authorization': (312,296),
    },
    'adaptive': {
        'Siqueira2025Performance': (126,91),
        'Siqueira2023Controllers': (159,130),
        'Siqueira2020Micro': (49,96),
        'SanMartin2020Drifts': (36,189),
        'Serikawa2016Monitor': (77,227),
        'Serikawa2015Monitor': (126,193),
    },
    'architecture': {
        'Siqueira2013SOA': (219,57),
        'Siqueira2013WCF': (280,128),
        'Siqueira2013CLR': (341,57),
    },
    'ai': {
        'Oliveira2026Bot': (401,130),
        'Oliveira2026ArcAssist': (434,91),
        'Silva2026Static': (519,103),
        'Goncalves2026SecContext': (518,204),
        'Siqueira2026Metadata': (447,212),
    },
    'quality': {
        'Assis2026HTTPie': (369,249),
        'Silva2026Complexity': (472,286),
        'Awawdeh2026WCAG': (484,359),
    },
    'methods': {
        'Ferrari2017Estudos': (69,353),
        'Rocha2026Chess': (49,285),
        'Loureiro2016Design': (101,281),
        'Oliveira2026DevEvolution': (248,351),
    },
}

def position(x,y):
    return f'left:{100*x/W:.4f}%;top:{100*y/H:.4f}%'

def network(papers, topics):
    assert set(topics)==set(HUBS)
    mapped = {pid:(key,xy) for key,group in PLACEMENT.items() for pid,xy in group.items()}
    missing = set(p['id'] for p in papers)-set(mapped)
    if missing:
        raise ValueError(f'Choose graph positions in graph.py for {sorted(missing)}')
    wires, branches, secondary, controls = [], [], [], []
    for key, (x,y,ly,words,ink) in HUBS.items():
        if key!='testing':
            wires.append(f'<path class="spoke" data-hub="{key}" d="M280 215 L{x} {y}"/>')
        title = escape(topics[key])
        delta = (ly-y)*100/W
        style = f'{position(x,y)};--lift:{delta:.3f}cqw;--tone:{ink}'
        controls.append(f'<button type="button" class="hub {key}" data-key="{key}" '
                        f'aria-label="{title}" aria-pressed="false" style="{style}">'
                        f'<span>{escape(words[0])}<br>{escape(words[1])}</span></button>')
    for p in papers:
        key, (x,y) = mapped[p['id']]
        assert key in p['topics'], p['id']
        ink = HUBS[key][-1]
        for topic in p['topics']:
            u,v = HUBS[topic][:2]
            main = topic==key
            # Long cross-links appear only on the selected paper.
            edge = 'branch' if main else 'cross'
            dx = 0
            dy = 0
            if main:
                path=f'M{u} {v} L{x} {y}'
            else:
                if key=='testing' and y>=180: dy=25
                elif max(v,y)<220: dy=-40
                elif min(v,y)>220: dy=42
                elif u+x<W: dx=-66
                else: dx=66
                span=dist((x,y),(u,v))
                if span < 214:
                    edge+=' nearby'
                if span>320:
                    # The two multi-topic studies cross below the center.
                    path=(f'M{u} {v} C311 297 198 346 137 240 Q110 205 {x} {y}' if x<55 else
                          f'M{u} {v} C320 312 220 354 {x} {y}')
                else:
                    path=f'M{u} {v} Q{(x+u)/2+dx} {(y+v)/2+dy} {x} {y}'
            (branches if main else secondary).append(
                f'<path class="{edge}" data-hub="{topic}" data-ref="{p["id"]}" d="{path}" stroke="{HUBS[topic][-1]}"/>')
        label=escape(publication_label(p))
        controls.append(f'<button class="paper-node" type="button" data-ref="{p["id"]}" '
                        f'aria-label="{label}" aria-controls="paper-info" '
                        f'style="{position(x,y)};--tone:{ink}"></button>')
    return (f'<div class="network" id="publication-map" role="group" aria-label="Publication map centered on Software Testing" hidden>'
            f'<svg viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false">'
            +'\n'.join(wires+branches+secondary)+'</svg>\n'+'\n'.join(controls)+'</div>')
