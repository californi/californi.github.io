'use strict';

// Use the SVG's coordinate system for the simulation, including the HTML buttons.
// The server-rendered layout is both the starting equilibrium and the reset point.
function enableGraphDrag(map, reset, options = {}) {
  const svg = map.querySelector('svg');
  const {width: W, height: originalH} = svg.viewBox.baseVal;
  const compact = matchMedia('screen and (max-width: 640px)');
  let H = originalH, portrait = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hubs = new Map(), papers = new Map();
  // Original positions, solved targets, displayed layout and idle offsets stay separate.
  const points = Array.from(map.querySelectorAll('button'), el => {
    const x = parseFloat(el.style.left)*W/100, y = parseFloat(el.style.top)*H/100;
    const label = el.querySelector('span');
    const p = {el, label, x, y, ox:x, oy:y, sx:x, sy:y, fx:0, fy:0, initial:el.style.cssText,
      lift:parseFloat(el.style.getPropertyValue('--lift'))*W/100};
    if (label) hubs.set(el.dataset.key, p);
    else papers.set(el.dataset.ref, p);
    return p;
  });
  const center = hubs.get('testing');
  const movable = points.filter(p => p !== center);
  const topics = movable.filter(p => p.label);
  const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const edges = Array.from(map.querySelectorAll('path'), el => {
    const {hub,ref} = el.dataset;
    const a = ref ? hubs.get(hub) : center, b = ref ? papers.get(ref) : hubs.get(hub);
    const cross = el.classList.contains('cross');
    if (!cross) b.parent = a;
    const d = el.getAttribute('d');
    // Interpolate the original Bézier handles between the moving endpoints.
    const handles = [...d.matchAll(/([MCQL]?)(-?[\d.]+) (-?[\d.]+)/g)]
      .map(([,command,x,y]) => ({command,x:+x,y:+y}));
    return {el, a,b,d,handles, length:distance(a,b), strength:cross ? .018 : ref ? .22 : .055};
  });

  // Portrait starting positions on a 300 × 414 grid. Membership still comes
  // from the primary edges, so each publication has one button in both views.
  const seeds = options.seeds || {
    testing:      [[150,207],[213,187],[164,144],[119,155],[86,213],[106,258],[151,275],[193,260]],
    architecture: [[150,65],[109,75],[134,111],[190,78]],
    adaptive:     [[62,105],[20,105],[22,158],[21,222],[60,259],[69,171],[92,120]],
    ai:           [[239,104],[201,134],[247,161],[281,122],[280,199],[233,230]],
    methods:      [[73,336],[33,294],[30,343],[82,290],[126,325]],
    quality:      [[227,336],[193,311],[264,276],[269,331]]
  };
  const origins = new Map();
  for (const [key, hub] of hubs) {
    const [site,...slots] = seeds[key];
    origins.set(hub,site);
    const group = [...papers.values()].filter(p => p.parent === hub);
    group.forEach((p,i) => origins.set(p, slots[i] || [p.ox*300/W, p.oy*414/originalH]));
  }

  let held, drag, frame = 0, dirty = false, last = 0, blockClick = false;
  const mobility = p => p === center || p === held ? 0 : p.label ? .45 : 1;
  function measure() {
    const scale = W/map.getBoundingClientRect().width;
    for (const p of points) {
      p.r = Math.max(p.el.offsetWidth*scale/2, p.label ? 25 : 19);
      // Reserve the full finger target plus the maximum displacement from drift.
      if (portrait) p.r = p.el.offsetWidth*scale/2 + (p.label ? 6 : 9);
      if (p === center) p.r += 6;
      else if (p.label) {
        p.w = p.label.offsetWidth*scale/2 + 4;
        p.h = p.label.offsetHeight*scale/2 + 2;
      }
    }
    topics.sort((a,b) => b.w-a.w);
  }

  // A link behaves like a damped spring. The same projection with a minimum
  // distance separates crowded nodes. The center and the grabbed point never yield.
  function constrain(a,b,d,goal,weight) {
    const f = mobility(a), g = mobility(b);
    if (!f && !g) return;
    const correction = (goal-d)*weight/(f+g);
    const dx = (d ? (b.x-a.x)/d : 1)*correction, dy = (d ? (b.y-a.y)/d : 0)*correction;
    a.x -= f*dx; a.y -= f*dy;
    b.x += g*dx; b.y += g*dy;
  }
  function contain(p) {
    p.x = clamp(p.x,p.r,W-p.r);
    p.y = clamp(p.y,p.r,H-p.r);
    const d = distance(center,p), min = center.r+p.r+2;
    if (d < min) {
      const angle = Math.atan2(p.y-center.y,p.x-center.x);
      p.x = center.x+min*Math.cos(angle);
      p.y = center.y+min*Math.sin(angle);
    }
  }

  // When the preferred location is blocked, sample outward to the first
  // available gap. Label rectangles use the actual font and viewport sizes.
  function nearest(p,clear) {
    for (let d=4;d<=W;d+=4) {
      for (let i=0;i<24;i++) {
        const angle = i*Math.PI/12;
        const x = p.x+d*Math.cos(angle), y = p.y+d*Math.sin(angle);
        if (clear(x,y)) return [x,y];
      }
    }
    return [p.x,p.y];
  }

  function placeLabels(fixed) {
    const placed = [];
    for (const p of topics) {
      const clear = (x,y) => x>=p.w && y>=p.h && x<=W-p.w && y<=H-p.h &&
        placed.every(q => Math.abs(x-q.lx)>=q.w+p.w || Math.abs(y-q.ly)>=q.h+p.h) &&
        fixed.every(q => {
          const dx = Math.max(0,Math.abs(x-q.x)-p.w);
          const dy = Math.max(0,Math.abs(y-q.y)-p.h);
          return dx*dx+dy*dy >= (portrait || q === center ? q.r : q.label ? 20 : 16)**2;
        });
      const gap = (p.h+(portrait ? p.r+3 : 24))*Math.sign(p.lift);
      const side = p.w + (portrait ? p.r+3 : 24);
      const sites = [[0,portrait ? gap : p.lift],[0,gap],[0,-gap],[side,0],[-side,0]];
      for (const dx of [-p.w*.65,p.w*.65,-p.w,p.w]) {
        sites.push([dx,gap],[dx,-gap]);
      }
      const options = sites.map(([dx,dy]) => [clamp(p.x+dx,p.w,W-p.w),clamp(p.y+dy,p.h,H-p.h)]);
      const best = options.findIndex(([x,y]) => clear(x,y));
      [p.lx,p.ly] = best<0 ? nearest(p,clear) : options[best];
      placed.push(p);
    }
  }

  function clearOverlaps() {
    const fixed = [...hubs.values()];
    if (held && !held.label) fixed.push(held);
    placeLabels(fixed);
    for (const p of papers.values()) {
      if (p === held) continue;
      const clear = (x,y) => x>=p.r && y>=p.r && x<=W-p.r && y<=H-p.r &&
        topics.every(q => {
          const dx = Math.max(0, Math.abs(x-q.lx)-q.w);
          const dy = Math.max(0, Math.abs(y-q.ly)-q.h);
          return portrait ? dx*dx+dy*dy >= p.r*p.r : dx>=13 || dy>=13;
        }) &&
        fixed.every(q => (x-q.x)**2+(y-q.y)**2 >=
          (portrait ? q.r+p.r : (q === center ? q.r : q.label ? 21 : 15)+15)**2);
      if (!clear(p.x,p.y)) [p.x,p.y] = nearest(p,clear);
      fixed.push(p);
    }
  }

  function relax() {
    // Move the local cluster with its hub while allowing the papers to fan out.
    for (const p of movable) {
      if (p === held) continue;
      const a = p.parent;
      const k = p.label ? .022 : .08;
      p.x += k*(p.startX+a.x-a.startX-p.x);
      p.y += k*(p.startY+a.y-a.startY-p.y);
    }
    for (const e of edges) constrain(e.a,e.b,distance(e.a,e.b),portrait ? e.portraitLength : e.length,e.strength);
    for (let pass=0;pass<3;pass++) {
      for (let i=0;i<movable.length;i++) {
        const a = movable[i];
        for (let j=0;j<i;j++) {
          const b = movable[j], d = distance(a,b);
          const min = a.label && b.label ? 128 : a.r+b.r+3;
          if (d<min) constrain(a,b,d,min,1);
          else if (!pass && d<min+26) constrain(a,b,d,min+26,.055);
        }
      }
      for (const p of movable) contain(p);
    }
  }

  // Resolve a new target only when the pointer or the viewport changes.
  // Keep the solution separate from the displayed coordinates so a tight
  // space cannot cause a label or paper to oscillate between two locations.
  function solve() {
    for (const p of movable) if (p !== held) {
      p.x = p.startX;
      p.y = p.startY;
    }
    for (let i=0;i<24;i++) relax();
    clearOverlaps();
    dirty = false;
  }

  function tick(now) {
    frame = 0;
    if (dirty) solve();
    const dt = Math.max(6,Math.min(50,now-last));
    last = now;
    let moving = false;
    for (const p of movable) {
      const dx = p.x-p.sx, dy = p.y-p.sy;
      const follow = !reduce.matches && p !== held && Math.hypot(dx,dy)>.2;
      const amount = follow ? 1-Math.exp(-dt/(p.label ? 68 : 90)) : 1;
      p.sx += amount*dx;
      p.sy += amount*dy;
      moving ||= follow;
    }
    draw();
    if (moving) frame = requestAnimationFrame(tick);
    else if (!drag) {
      map.classList.remove('moving');
      syncMotion();
    }
  }
  function settle() {
    dirty = true;
    if (!frame) {
      last = performance.now()-8;
      frame = requestAnimationFrame(tick);
      syncMotion();
    }
  }

  function draw() {
    for (const p of movable) {
      p.el.style.left = p.sx*100/W+'%';
      p.el.style.top = p.sy*100/H+'%';
      if (p.label) {
        const x = clamp(p.sx+p.lx-p.x,p.w,W-p.w);
        const y = clamp(p.sy+p.ly-p.y,p.h,H-p.h);
        p.el.style.setProperty('--shift',(x-p.sx)*100/W+'cqw');
        p.el.style.setProperty('--lift',(y-p.sy)*100/W+'cqw');
      }
    }
    drawEdges();
  }
  function drawEdges() {
    for (const {el,a,b,handles} of edges) {
      if (portrait) {
        const x=a.sx+a.fx, y=a.sy+a.fy, u=b.sx+b.fx, v=b.sy+b.fy;
        const command = handles.length === 2 ? 'L' :
          'Q'+((x+u)/2-(v-y)*.14).toFixed(2)+' '+((y+v)/2+(u-x)*.14).toFixed(2)+' ';
        el.setAttribute('d','M'+x.toFixed(2)+' '+y.toFixed(2)+' '+command+u.toFixed(2)+' '+v.toFixed(2));
        continue;
      }
      el.setAttribute('d',handles.map((h,i) => {
        const t = i/(handles.length-1);
        const x = h.x+(1-t)*(a.sx+a.fx-a.ox)+t*(b.sx+b.fx-b.ox);
        const y = h.y+(1-t)*(a.sy+a.fy-a.oy)+t*(b.sy+b.fy-b.oy);
        return h.command+clamp(x,0,W).toFixed(2)+' '+clamp(y,0,H).toFixed(2);
      }).join(' '));
    }
  }

  // Float only the visible diagram, without running the force solver or
  // changing where the visitor placed a node. Text stays still for reading.
  const motion = options.motion || document.querySelector('#toggle-motion');
  let visible = false, paused = false, idleFrame = 0, previous = 0, time = 0;
  function offset(p,x,y) {
    p.fx = x;
    p.fy = y;
    const tx = x*100/W, ty = y*100/W;
    p.el.style.translate = `${tx}cqw ${ty}cqw`;
    if (p.label) p.label.style.translate = `${-tx}cqw ${-ty}cqw`;
  }
  function float(now) {
    idleFrame = requestAnimationFrame(float);
    if (now-previous < 32) return;
    time += Math.min(now-previous,80)/1000;
    previous = now;
    // Start automatically in both modes, with a smaller range for reduced motion.
    const amplitude = 2.3328 * Math.min(1,time/1.2) * (reduce.matches ? .65 : 1);
    for (let i=0;i<movable.length;i++) {
      const p = movable[i];
      // A paper shares some of its topic's drift and has its own rhythm.
      const phase = i*2.4;
      const speed = .56+(i%7)*.042;
      const x = Math.sin(time*speed*.83+phase);
      const y = Math.cos(time*speed+phase);
      offset(p, p.parent.fx*.32+amplitude*x*(p.label ? 1.15 : 1.5),
                p.parent.fy*.32+amplitude*y*(p.label ? 1.7 : 2.15));
    }
    drawEdges();
  }
  function syncMotion() {
    const play = visible && !document.hidden && !paused && !drag && !frame;
    if (play && !idleFrame) {
      previous = performance.now();
      idleFrame = requestAnimationFrame(float);
    } else if (!play && idleFrame) {
      cancelAnimationFrame(idleFrame);
      idleFrame = 0;
    }
  }
  const plot = map.closest('.plot');
  const dialog = options.inline ? null : document.querySelector('#map-dialog');
  const expand = options.inline ? null : document.querySelector('#expand-map');
  // A deliberate tap should also reveal the selected title on a short screen.
  // Clicks from dragging are suppressed by the map's capturing listener below.
  map.addEventListener('click', e => {
    if (options.inline || !compact.matches || !e.target.closest('.paper-node:enabled') ||
        e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const title = plot.querySelector('#paper-info .paper-title');
    if (title && title.getBoundingClientRect().bottom > window.innerHeight)
      title.scrollIntoView({block:'nearest',behavior:reduce.matches ? 'instant' : 'smooth'});
  });
  function controls() {
    const action = paused ? 'Resume' : 'Pause';
    motion.textContent = compact.matches ? action : action+' motion';
    motion.setAttribute('aria-label',action+' motion');
    motion.classList.toggle('paused',paused);
    reset.textContent = compact.matches ? 'Reset' : 'Reset layout';
    reset.setAttribute('aria-label','Reset layout');
    if (options.inline) return;
    expand.hidden = !compact.matches || dialog.open || !dialog.showModal;
    plot.querySelector('.map-tip').hidden = !compact.matches;
  }
  motion.hidden = false;
  controls();
  motion.addEventListener('click', () => {
    paused = !paused;
    controls();
    syncMotion();
  });
  document.addEventListener('visibilitychange',syncMotion);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .01;
      syncMotion();
    },{threshold:.01}).observe(map);
  } else visible = true;
  syncMotion();

  function start(p) {
    measure();
    for (const point of points) {
      point.startX = point.x = point.sx;
      point.startY = point.y = point.sy;
    }
    held = p;
    reset.disabled = false;
    map.classList.add('moving');
  }
  function position(p,x,y) {
    p.x = x; p.y = y;
    contain(p);
    settle();
  }

  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    const p = drag.p;
    if (p === center) {
      if (Math.hypot(dx,dy)>=5) blockClick = true;
      return;
    }
    if (!drag.active) {
      if (Math.hypot(dx,dy)<5) return;
      drag.active = true;
      start(p);
      p.el.classList.add('grabbed');
    }
    position(p,p.startX+dx*drag.scale,p.startY+dy*drag.scale);
  }
  function end(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    if (e.type === 'pointerup') move(e);
    if (drag.active) {
      drag.p.el.classList.remove('grabbed');
      blockClick = true;
    }
    if (!frame) map.classList.remove('moving');
    drag = null;
    syncMotion();
  }
  map.addEventListener('pointerdown', () => {blockClick = false;}, true);
  map.addEventListener('click', e => {
    if (blockClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      blockClick = false;
    }
  },true);
  const arrows = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  for (const p of points) {
    p.el.addEventListener('pointerdown', e => {
      if (drag || !e.isPrimary || e.button !== 0 || p.el.disabled) return;
      p.el.setPointerCapture(e.pointerId);
      drag = {p, id:e.pointerId, x:e.clientX, y:e.clientY, scale:W/map.getBoundingClientRect().width};
      syncMotion();
    });
    if (p === center) continue;
    p.el.setAttribute('aria-keyshortcuts',Object.keys(arrows).join(' '));
    p.el.addEventListener('keydown', e => {
      const arrow = arrows[e.key];
      if (!arrow || e.altKey || e.metaKey || e.ctrlKey || drag) return;
      e.preventDefault();
      start(p);
      position(p,p.x+arrow[0]*12,p.y+arrow[1]*12);
    });
  }
  map.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) map.addEventListener(type,end);
  window.addEventListener('blur',end);
  let previousSize = '';
  function resizeGraph(force = false) {
    const bounds = map.getBoundingClientRect();
    if (!bounds.width || !bounds.height || drag) return;
    const size = [bounds.width,bounds.height,compact.matches].join('/');
    if (!force && previousSize === size) return;
    previousSize = size;
    const oldHeight = H, wasPortrait = portrait;
    portrait = compact.matches;
    H = portrait ? W*bounds.height/bounds.width : originalH;
    svg.setAttribute('viewBox', '0 0 '+W+' '+H);
    if (!portrait && !wasPortrait) {
      if (!reset.disabled) {measure(); contain(held); settle();}
      return;
    }
    cancelAnimationFrame(frame);
    frame = 0;
    map.classList.remove('moving');
    const retain = wasPortrait && portrait && !reset.disabled;
    if (!retain) {
      reset.disabled = true;
      held = null;
    }
    for (const p of points) {
      const [x,y] = origins.get(p);
      p.x = portrait ? x*W/300 : p.ox;
      p.y = portrait ? y*H/414 : p.oy;
      if (!retain) {
        p.el.style.cssText = p.initial;
        if (p.label) p.label.style.removeProperty('translate');
        p.fx = p.fy = 0;
      }
    }
    for (const e of edges) e.portraitLength = distance(e.a,e.b);
    if (portrait) {
      center.el.style.top = '50%';
      measure();
      if (retain) {
        for (const p of movable) {
          p.x = p.sx;
          p.y = p.sy*H/oldHeight;
          contain(p);
        }
        for (const p of points) {p.startX = p.x; p.startY = p.y;}
        solve();
      } else {
        clearOverlaps();
      }
    }
    for (const p of points) {p.sx = p.x; p.sy = p.y;}
    if (portrait) draw();
    else for (const e of edges) e.el.setAttribute('d',e.d);
    dirty = false;
    syncMotion();
  }
  reset.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    drag = held = null;
    time = 0;
    map.classList.remove('moving');
    for (const p of movable) {
      p.el.classList.remove('grabbed');
      p.x = p.sx = p.ox; p.y = p.sy = p.oy;
      p.fx = p.fy = 0;
      p.el.style.cssText = p.initial;
      if (p.label) p.label.style.removeProperty('translate');
    }
    for (const e of edges) e.el.setAttribute('d',e.d);
    reset.disabled = true;
    if (portrait) resizeGraph(true);
    else syncMotion();
  });

  // Move the original figure into the top layer. Selection, filters, playback
  // and the user's node positions belong to that figure in both presentations.
  let inlineTop;
  function closeMap() {
    if (!dialog?.open) return;
    dialog.close();
    dialog.before(plot);
    controls();
    resizeGraph(true);
    if (!expand.hidden) {
      expand.focus({preventScroll:true});
      // Moving the figure and filtering the list can both change scroll anchoring.
      const delta = map.getBoundingClientRect().top - inlineTop;
      window.scrollBy({top:delta,behavior:'instant'});
    }
  }
  expand?.addEventListener('click', () => {
    inlineTop = map.getBoundingClientRect().top;
    dialog.append(plot);
    dialog.showModal();
    dialog.scrollTop = 0;
    controls();
    resizeGraph(true);
  });
  dialog?.querySelector('#close-map').addEventListener('click',closeMap);
  dialog?.addEventListener('cancel', e => {e.preventDefault(); closeMap();});
  dialog?.addEventListener('click',e => {
    const link = e.target.closest('a');
    if (link && link.hash && link.pathname === location.pathname) closeMap();
  });
  compact.addEventListener('change', () => {
    if (!compact.matches) closeMap();
    controls();
    resizeGraph();
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => resizeGraph()).observe(map);
  else window.addEventListener('resize', () => resizeGraph());
  document.fonts?.ready.then(() => {if (compact.matches) resizeGraph(true);});
  resizeGraph();
}
