'use strict';

const printCV = document.getElementById('print-cv');
if (printCV) {
  printCV.hidden = false;
  printCV.addEventListener('click', () => window.print());
}

const filters = document.getElementById('filters');
if (filters) {
  const query = document.getElementById('query');
  const topic = document.getElementById('topic');
  const kind = document.getElementById('kind');
  const total = document.getElementById('total');
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const years = [...document.querySelectorAll('#catalog .year')];
  const papers = [...document.querySelectorAll('#catalog li')].map(el => ({
    el, text: normalize(el.closest('.year').querySelector('h2').textContent + ' ' + el.textContent + ' ' + el.dataset.authors),
    topics: el.dataset.topics.split(' '), type: el.dataset.kind
  }));
  const dots = [...document.querySelectorAll('.mark')];
  const update = () => {
    const terms = normalize(query.value.trim()).split(/\s+/);
    const ids = new Set();
    for (const p of papers) {
      p.el.hidden = !!((topic.value && !p.topics.includes(topic.value)) ||
        (kind.value && p.type !== kind.value) || terms.some(t => !p.text.includes(t)));
      if (!p.el.hidden) ids.add(p.el.id);
    }
    years.forEach(year => { year.hidden = !year.querySelector('li:not([hidden])'); });
    dots.forEach(dot => {dot.classList.toggle('dim', !ids.has(dot.hash.slice(1)));});
    total.hidden = ids.size === papers.length;
    total.textContent = ids.size ? ids.size + ' of ' + papers.length + ' publications' :
      'No matching publications. Clear the filters or try a different search.';
  };
  filters.hidden = false;
  filters.addEventListener('input', update);
  filters.addEventListener('change', update);
  filters.addEventListener('reset', e => {
    e.preventDefault();
    query.value = topic.value = kind.value = '';
    update();
  });
  filters.addEventListener('submit', e => e.preventDefault());
  function reveal(id) {
    const paper = document.getElementById(id);
    if (paper?.hidden) filters.reset();
  }
  dots.forEach(dot => dot.addEventListener('click', () => reveal(dot.hash.slice(1))));
  window.addEventListener('hashchange', () => reveal(location.hash.slice(1)));
  window.addEventListener('pageshow', () => {update(); reveal(location.hash.slice(1));});
  update();
}
