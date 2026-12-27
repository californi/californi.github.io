'use strict';

const one = (q, parent = document) => parent.querySelector(q);
const all = (q, parent = document) => Array.from(parent.querySelectorAll(q));
const press = (button, flag) => button.setAttribute('aria-pressed', String(flag));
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
  const exact = button.dataset.match === 'true';
  const shortest = button.dataset.cost === '4';
  one('#verdict').textContent = exact
    ? 'Both judges accept this route. It matches the reference and has minimum cost.'
    : shortest
      ? 'A judge that checks for an exact match rejects this route. A shortest-path oracle accepts it because it also costs 4.'
      : 'Both judges reject this route. It reaches D, but its cost of 6 exceeds the minimum of 4.';
});

if (one('#filters')) explore();
function explore() {
  const filters = one('#filters');
  const query = one('#query');
  const topic = one('#topic');
  const kind = one('#kind');
  const total = one('#total');
  const yearFilter = one('#year-filter');
  const plot = one('.plot');
  const reader = one('.reader');
  const info = one('#paper-info');
  const find = one('#find-paper');
  const atlas = one('.atlas');
  const lines = one('.threads');
  const caption = one('figcaption', plot);
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const years = all('#catalog .year');
  const papers = all('#catalog li').map(el => {
    const year = one('h2', el.closest('.year')).textContent;
    return {el, id: el.id, year, topics: el.dataset.topics.split(' '), type: el.dataset.kind,
      text: normalize([year, el.textContent, el.dataset.authors].join(' '))};
  });
  const byId = new Map(papers.map(p => [p.id,p]));
  const dots = all('.mark');
  const groups = all('.strip');
  let matches = papers;
  let selected = null;
  let year = '';
  let mode = '';
  let pinned = false;
  let frame = 0;
  filters.hidden = one('.viewbar').hidden = reader.hidden = false;
  lines.removeAttribute('hidden');

  function toggleLabel(el, act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = el.textContent;
    b.addEventListener('click', act);
    el.replaceChildren(b);
    return b;
  }
  const labels = all('.topic-name').map((el,i) => {
    el.style.setProperty('--row', i<3 ? 2 : 4);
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
  for (const group of groups) {
    const count = all('.mark', group).length;
    group.style.setProperty('--cols',count < 5 ? 2 : count > 9 ? 4 : 3);
  }
  // Only connect dots that represent the exact same publication.
  function layout() {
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
      find.href = '#'+paper.id;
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
    const terms = normalize(query.value.trim()).split(/\s+/);
    matches = papers.filter(p => {
      p.el.hidden = !!((topic.value && !p.topics.includes(topic.value)) || (year && p.year!==year) ||
        (kind.value && p.type !== kind.value) || terms.some(t => !p.text.includes(t)));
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
    yearFilter.hidden = !year;
    yearFilter.replaceChildren();
    if (year) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.textContent = 'Year '+year+' ×';
      clear.setAttribute('aria-label','Clear year '+year);
      clear.onclick = () => {year='';update();query.focus({preventScroll:true});};
      yearFilter.append(clear);
    }
    total.hidden = matches.length === papers.length;
    total.textContent = matches.length ? matches.length+' of '+papers.length+' publications' :
      'No matches. Clear the filters or try another search.';
    pinned = false;
    show(matches.includes(selected) ? selected : matches[0]);
  }
  for (const dot of dots) {
    const paper = byId.get(dot.hash.slice(1));
    dot.removeAttribute('title');
    dot.setAttribute('role','button');
    dot.setAttribute('aria-controls','paper-info');
    dot.addEventListener('pointerenter', e => {
      if (!pinned && !paper.el.hidden && e.pointerType==='mouse' && selected!==paper) show(paper);
    });
    dot.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (paper.el.hidden) return;
      pinned = true;
      show(paper);
    });
    dot.addEventListener('keydown', e => {
      if (e.key===' ') {e.preventDefault(); dot.click();}
    });
  }
  atlas.addEventListener('pointerleave', () => { pinned=false; });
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
      ? 'Select a topic to filter the list. Select a dot to see a publication and its other topics.'
      : 'Select a year or topic to filter the list. Each dot opens a publication preview.';
    pinned=false;
    layout();
  });
  update();
  reveal();
}
