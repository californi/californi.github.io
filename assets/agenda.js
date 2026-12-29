'use strict';
(() => {
  const root = document.querySelector('.ag-section');
  if (!root) return;
  const map = root.querySelector('#agenda-graph');
  const reader = root.querySelector('.ag-reader');
  const close = root.querySelector('.ag-close');
  const panels = [...reader.querySelectorAll('.ag-detail')];
  const nodes = [...map.querySelectorAll('button')];
  const paths = [...map.querySelectorAll('path')];
  const links = paths.filter(p=>p.dataset.ref);
  const figure=root.querySelector('.ag-figure');
  const art=figure.querySelector('.ag-illustration');
  const illustrations=new Map([...figure.querySelectorAll('template[data-illustration]')].map(t=>[t.dataset.illustration,t]));
  const narrow = matchMedia('screen and (max-width:940px)');
  const activeKey = node => node.dataset.key || node.dataset.ref;
  const item = key => nodes.find(n=>activeKey(n)===key);
  let current='testing', last;
  // Mobile positions on the same 300 × 414 grid as the publication map.
  const seeds = {
    testing:[[150,207]],
    code:[[48,114],[18,68],[83,86],[26,168]],
    models:[[150,61],[111,40],[189,40],[147,128],[108,115],[194,93]],
    quality:[[250,114],[217,65],[282,76],[277,169],[229,164]],
    'ufla-em-codigo':[[44,244]], 'animal-welfare':[[256,244]],
    'adaptive-services':[[92,341]], coffee:[[208,341]]
  };
  function mark(key) {
    const all = key==='testing';
    const refs = new Set(), topics = new Set();
    if (item(key)?.dataset.ref) refs.add(key);
    else if (!all) {
      topics.add(key);
      for (const l of links) if (l.dataset.hub===key) refs.add(l.dataset.ref);
    }
    for (const l of links) if (refs.has(l.dataset.ref)) topics.add(l.dataset.hub);
    for (const n of nodes) {
      n.classList.toggle('chosen',n.dataset.ref===key);
      n.classList.toggle('related',topics.has(n.dataset.key));
      n.classList.toggle('faded',!all && !!n.dataset.ref && !refs.has(n.dataset.ref));
    }
    for (const el of paths) {
      const {hub,ref}=el.dataset;
      const active = ref ? refs.has(ref) && (!el.classList.contains('cross') ||
        hub===key || key===ref || (item(key)?.classList.contains('subject') && hub!==key)) : topics.has(hub);
      el.classList.toggle('active',active);
      el.classList.toggle('dim',!all && !active);
    }
  }
  function illustrate(key) {
    const template=illustrations.get(key);
    if (art.dataset.current===key) return;
    art.dataset.current=key;
    art.replaceChildren();
    art.hidden=!template;
    figure.classList.toggle('has-art',Boolean(template));
    if (template) {
      const image=template.content.querySelector('img').cloneNode(true);
      image.addEventListener('error',()=>{
        if (art.firstChild!==image) return;
        art.hidden=true;
        figure.classList.remove('has-art');
      },{once:true});
      art.append(image);
    }
  }
  function showSelection() {
    if (narrow.matches) {
      (art.hidden ? reader : art).scrollIntoView({block:'start'});
      return;
    }
    if (!art.hidden) {
      // Keep the illustration and the question together, with as much graph
      // visible as possible, even on a laptop with limited vertical space.
      const bottom = art.getBoundingClientRect().bottom;
      const top = map.getBoundingClientRect().top;
      const delta = bottom - innerHeight + 14;
      if (top < 0) window.scrollBy(0,top-12);
      else if (delta > 0) window.scrollBy(0,Math.min(delta,top-12));
      return;
    }
    const box=reader.getBoundingClientRect();
    if (box.top<0 || box.top+Math.min(220,box.height)>innerHeight)
      reader.scrollIntoView({block:'start'});
  }
  function choose(key, move=false) {
    const panel=panels.find(p=>p.id==='plan-'+key);
    if (!panel) return;
    current=key;
    panels.forEach(p=>p.hidden=p!==panel);
    nodes.forEach(n=>n.setAttribute('aria-pressed',String(activeKey(n)===key)));
    mark(key);
    illustrate(key);
    close.hidden=key==='testing';
    if (move) {
      const fromMap = map.contains(document.activeElement);
      if (narrow.matches || !fromMap) panel.focus({preventScroll:true});
      showSelection();
    }
  }
  function pick(key) {
    last=item(key);
    choose(key,true);
    history.replaceState(null,'',key==='testing'?'#research-path':'#plan-'+key);
  }
  function fromHash() {
    const key=location.hash.slice(6);
    const detail=location.hash.startsWith('#plan-') && item(key);
    choose(detail?key:'testing');
    if (detail) {
      if (!narrow.matches) root.scrollIntoView({block:'start'});
      showSelection();
    }
  }
  function dismiss() {
    choose('testing');
    history.replaceState(null,'','#research-path');
    (last || item('testing')).focus({preventScroll:true});
    if (narrow.matches || map.getBoundingClientRect().top<0) map.scrollIntoView({block:'center'});
  }
  for(const n of nodes) {
    n.addEventListener('click',()=>pick(activeKey(n)));
    n.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!e.buttons)mark(activeKey(n));});
    n.addEventListener('pointerleave',()=>mark(current));
  }
  reader.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#plan-"]');
    if(!a||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey) return;
    e.preventDefault();
    pick(a.hash.slice(6));
  });
  close.addEventListener('click',dismiss);
  root.addEventListener('keydown',e=>{if(e.key==='Escape' && current!=='testing')dismiss();});
  window.addEventListener('hashchange',fromHash);
  map.hidden=false;
  root.querySelector('figcaption').hidden=false;
  enableGraphDrag(map,root.querySelector('#ag-reset'),{inline:true,seeds,motion:root.querySelector('#ag-motion')});
  fromHash();
  // The native fragment jump happens after deferred scripts on direct links.
  if (location.hash.startsWith('#plan-')) {
    const initial=location.hash;
    window.addEventListener('load',()=>{
      if (location.hash===initial) requestAnimationFrame(fromHash);
    },{once:true});
  }
})();
