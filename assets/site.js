'use strict';

const one = (q, parent = document) => parent.querySelector(q);
const all = (q, parent = document) => Array.from(parent.querySelectorAll(q));
const press = (button, flag) => button.setAttribute('aria-pressed', String(flag));
const menu = one('.menu-toggle');
if (menu) {
  const toggle = open => menu.setAttribute('aria-expanded',String(open));
  menu.hidden = false;
  menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) toggle(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggle(false);
      menu.focus();
    }
  });
}

const portrait = one('.portrait a');
const dialog = one('.enlarged');
if (portrait && dialog?.showModal) {
  portrait.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    one('img',dialog).src = portrait.href;
    dialog.showModal();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

const printCV = one('#print-cv');
if (printCV) {
  printCV.hidden = false;
  printCV.addEventListener('click', () => window.print());
}

// Use ordinary buttons and real links so the content is usable with a keyboard.
function choices(group, change) {
  if (!group) return;
  group.hidden = false;
  const buttons = all('button', group);
  for (const button of buttons) button.addEventListener('click', () => {
    for (const item of buttons) press(item, item === button);
    change(button);
  });
  change(buttons.find(b => b.getAttribute('aria-pressed') === 'true'));
}
choices(one('#collections'), button => {
  for (const section of all('#highlights, #recent')) {
    section.hidden = section.id !== button.getAttribute('aria-controls');
  }
});
choices(one('#oracle'), button => {
  for (const route of all('#oracle .routes > :not(.ends)')) {
    route.classList.toggle('selected', route.classList.contains(button.dataset.route));
  }
  const exact = button.dataset.match === 'true';
  const shortest = button.dataset.cost === '4';
  one('#verdict').textContent = exact
    ? 'Both judges accept this route. It matches the reference and has minimum cost.'
    : shortest
      ? 'A judge that checks for an exact match rejects this route. A shortest-path oracle accepts it because it also costs 4.'
      : 'Both judges reject this route. It reaches D, but its cost of 6 exceeds the minimum of 4.';
});

if (one('.network')) explore();
function explore() {
  const filters = one('#filters');
  const home = !filters;
  const map = one('.network');
  const hubs = all('.hub',map);
  const nodes = all('.paper-node',map);
  const paths = all('path[data-ref]',map);
  const spokes = all('.spoke',map);
  const clearTopic = one('#reset-topic');
  const query = one('#query');
  const topic = one('#topic') || {value:''};
  const kind = one('#kind');
  const total = one('#total');
  const yearFilter = one('#year-filter');
  const plot = one('.plot');
  const reader = one('.reader');
  const info = one('#paper-info');
  const find = one('#find-paper');
  const more = one('#more-paper');
  function expandReader(open) {
    if (!more) return;
    reader.classList.toggle('expanded',open);
    more.textContent=open ? 'Less' : 'Details';
    more.setAttribute('aria-expanded',String(open));
  }
  more?.addEventListener('click',()=>expandReader(!reader.classList.contains('expanded')));
  const atlas = one('.atlas');
  const lines = one('.threads');
  const caption = one('#map-hint', plot);
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const years = all('#catalog .year');
  const records = home ? all('li',one('#map-references').content) : all('#catalog li');
  const papers = records.map(el => {
    const year = el.dataset.date || one('h2', el.closest('.year')).textContent;
    return {el, id: el.id, year, topics: el.dataset.topics.split(' '), type: el.dataset.kind,
      text: normalize([year, el.textContent, el.dataset.authors].join(' '))};
  });
  const byId = new Map(papers.map(p => [p.id,p]));
  const dots = all('.mark');

  let matches = papers;
  let selected = null;
  let year = '';
  let mode = '';
  let pinned = false;
  let frame = 0;
  if (!home) {
    filters.hidden = one('.viewbar').hidden = false;
    lines.removeAttribute('hidden');
  }
  one('#explore').hidden = reader.hidden = map.hidden = false;
  clearTopic.addEventListener('click', () => {topic.value='';update();});
  for (const hub of hubs) {
    hub.addEventListener('click', () => {
      topic.value = topic.value===hub.dataset.key ? '' : hub.dataset.key;
      update();
    });
  }

  function toggleLabel(el, act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = el.textContent;
    b.addEventListener('click', act);
    el.replaceChildren(b);
    return b;
  }
  const labels = all('.topic-name').map(el => {
    const key = el.dataset.key;
    const b = toggleLabel(el, () => {
      topic.value = topic.value === key ? '' : key;
      update();
    });
    return {b, key};
  });
  const dates = all('.plot-year').map(el => {
    const date = el.dataset.date;
    const b = toggleLabel(el, () => {
      year = year === date ? '' : date;
      update();
    });
    return {b,date};
  });
  for (const cell of all('.dotgroup:not(:empty)')) {
    const date = cell.dataset.year;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'yearpick';
    b.textContent = date;
    b.addEventListener('click', () => {
      year = year === date ? '' : date;
      update();
    });
    dates.push({b,date});
    cell.append(b);
  }
  // Only connect dots that represent the exact same publication.
  function layout() {
    if (home || mode!=='timeline') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      lines.replaceChildren();
      if (!selected || plot.hidden) return;
      const origin = atlas.getBoundingClientRect();
      const points = all('.mark.chosen', atlas).map(dot => {
        const box = dot.getBoundingClientRect();
        return [box.left + box.width/2 - origin.left,box.top + box.height/2 - origin.top];
      });
      if (!points.length) return;
      const [x,y] = points[0];
      for (const [u,v] of points.slice(1)) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const a = (x+u)/2, b = (y+v)/2;
        const bend = Math.min(28, Math.hypot(x-u,y-v)/7);
        path.setAttribute('d','M'+x+','+y+' Q'+(a+(x===u?bend:0))+','+(b-bend)+' '+u+','+v);
        lines.append(path);
      }
    });
  }
  function show(paper) {
    const changed = selected !== paper;
    selected = paper;
    const pos = matches.indexOf(paper);
    const activeTopics = paper?.topics || [];
    for (const hub of hubs) {
      press(hub, topic.value===hub.dataset.key);
      hub.classList.toggle('related',activeTopics.includes(hub.dataset.key));
    }
    for (const spoke of spokes) spoke.classList.toggle('active',activeTopics.includes(spoke.dataset.hub));
    for (const path of paths) path.classList.toggle('active',path.dataset.ref===paper?.id);
    for (const node of nodes) {
      const selected = node.dataset.ref===paper?.id;
      press(node,selected);
      node.classList.toggle('chosen',selected);
    }
    one('#paper-index').textContent = (pos+1)+' / '+matches.length;
    for (const b of all('.pager button')) b.disabled = matches.length < 2;
    dots.forEach(dot => {
      const active = !!paper && dot.hash === '#'+paper.id;
      dot.classList.toggle('chosen',active);
      press(dot, active);
    });
    if (!paper) {
      info.textContent = 'No publications match these filters.';
      find.hidden = true;
    } else if (changed) {
      const date = document.createElement('div');
      date.className = 'read-year';
      date.textContent = paper.year;
      info.replaceChildren(date,...Array.from(paper.el.children, el => el.cloneNode(true)));
      find.hidden = false;
      find.href = (home?'publications.html':'')+'#'+paper.id;
      const tags = document.createElement('p');
      tags.className = 'paper-topics';
      tags.textContent = paper.topics.map(k => hubs.find(b=>b.dataset.key===k).getAttribute('aria-label')).join(' · ');
      info.append(tags);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && info.animate)
        info.animate([{opacity:.45,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:180});
    }
    layout();
  }
  function move(amount) {
    if (!matches.length) return;
    pinned = true;
    show(matches[(matches.indexOf(selected)+amount+matches.length) % matches.length]);
  }
  one('#prev-paper').addEventListener('click', () => move(-1));
  one('#next-paper').addEventListener('click', () => move(1));
  function update() {
    const terms = normalize(query?.value.trim() || '').split(/\s+/);
    matches = papers.filter(p => {
      p.el.hidden = !!((topic.value && !p.topics.includes(topic.value)) || (year && p.year!==year) ||
        (kind?.value && p.type !== kind.value) || terms.some(t => !p.text.includes(t)));
      return !p.el.hidden;
    });
    years.forEach(section => {section.hidden = !one('li:not([hidden])',section);});
    dots.forEach(dot => {
      const hidden = byId.get(dot.hash.slice(1)).el.hidden;
      dot.classList.toggle('dim',hidden);
      dot.setAttribute('aria-disabled',String(hidden));
      dot.tabIndex = hidden ? -1 : 0;
    });
    dates.forEach(d => press(d.b,year===d.date));
    labels.forEach(t => press(t.b,topic.value===t.key));
    for (const node of nodes) {
      node.disabled = byId.get(node.dataset.ref).el.hidden;
    }
    for (const path of paths) path.classList.toggle('dim',byId.get(path.dataset.ref).el.hidden);
    clearTopic.hidden = !topic.value;
    if (home) {
      const active = hubs.find(h => h.dataset.key===topic.value);
      caption.textContent = active ? active.getAttribute('aria-label')+' · '+matches.length+' '+(matches.length===1?'paper':'papers') : 'Drag nodes or select a topic.';
    }
    if (yearFilter) yearFilter.hidden = !year;
    yearFilter?.replaceChildren();
    if (year) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.textContent = 'Year '+year+' ×';
      clear.setAttribute('aria-label','Clear year '+year);
      clear.onclick = () => {year='';update();query.focus({preventScroll:true});};
      yearFilter.append(clear);
    }
    if (total) total.hidden = matches.length === papers.length;
    if (total) total.textContent = matches.length ? matches.length+' of '+papers.length+' publications' :
      'No matches. Clear the filters or try another search.';
    pinned = false;
    show(matches.includes(selected) ? selected : matches[0]);
  }
  for (const dot of [...dots, ...nodes]) {
    const paper = byId.get(dot.dataset.ref || dot.hash.slice(1));
    dot.removeAttribute('title');
    if (dot.hash) dot.setAttribute('role','button');
    dot.setAttribute('aria-controls','paper-info');
    dot.addEventListener('pointerenter', e => {
      if (!map.classList.contains('moving') && !pinned && !paper.el.hidden && e.pointerType==='mouse' && selected!==paper) show(paper);
    });
    dot.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (paper.el.hidden) return;
      pinned = true;
      show(paper);
    });
    if (dot.hash) dot.addEventListener('keydown', e => {
      if (e.key===' ') {e.preventDefault(); dot.click();}
    });
  }
  atlas.addEventListener('pointerleave', () => { pinned=false; });
  const hint = 'Drag dots or topics to rearrange the map. Select a dot to preview a paper or a topic to filter.';
  if (typeof enableGraphDrag === 'function') enableGraphDrag(map, one('#reset-layout'));
  if (home) {
    one('#explore').dataset.view = 'clusters';
    find.childNodes[0].textContent='View record ';
    for (const node of nodes) {
      node.addEventListener('focus',()=>{
        const paper = byId.get(node.dataset.ref);
        if (node.matches(':focus-visible') && !paper.el.hidden) show(paper);
      });
    }
    update();
    return;
  }
  filters.addEventListener('input', update);
  filters.addEventListener('change', update);
  filters.addEventListener('reset', e => {
    e.preventDefault();
    query.value = topic.value = kind.value = year = '';
    update();
  });
  filters.addEventListener('submit', e => e.preventDefault());
  function reveal() {
    const p = byId.get(location.hash.slice(1));
    if (p?.el.hidden) filters.reset();
    if (p) show(p);
  }
  window.addEventListener('hashchange', reveal);
  window.addEventListener('pageshow', () => {update();reveal();});
  window.addEventListener('resize',layout);
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(atlas);
  document.fonts?.ready.then(layout);
  choices(one('.viewbar .switches'), b => {
    mode = b.dataset.mode;
    one('#explore').dataset.view = mode;
    plot.hidden = mode==='list';
    caption.textContent = mode==='clusters'
      ? hint
      : 'Select a year or topic to filter the list. Each dot opens a publication preview.';
    pinned=false;
    layout();
  });
  update();
  reveal();
}
