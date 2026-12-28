'use strict';

(() => {
  const diagram = one('#adaptive-system');
  const el = name => one('#as-' + name, diagram);
  const show = (id, text) => { el(id).textContent = text; };
  const ns = diagram.namespaceURI;
  const viewport = one('#diagram-viewport');
  const zoom = one('#zoom-architecture');
  const small = matchMedia('screen and (max-width: 1030px)');
  const phone = matchMedia('screen and (max-width: 565px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const viewBox = diagram.getAttribute('viewBox');
  const seek = one('#news-seek'), play = one('#news-play');
  const prev = one('#news-prev'), next = one('#news-next');
  const detail = one('#news-example');
  // Leave each result visible after the messages reach their destination.
  const periods = [4800,5100,5400,5300,5200,5500,6500];
  const travel =  [4000,4200,3300,4900,4800,4200,3100];
  // Each proposal has a fixed slot. The first error freezes that trace for reading.
  const visitMs = 1050, holdMs = 5100;
  const swapMs = 2700; // Short lead-in, exchange, then a fresh check of all four writes.
  const comparison = one('#oracle-runs');
  const compareButton = one('#compare-orders');
  let runs = [];
  const speed = one('#news-speed');
  const buttons = all('#news-scenarios button');
  const globalIndex = buttons.findIndex(b => b.dataset.scenario === 'global');
  const description = one('#news-description');
  let current = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
  let inView = !('IntersectionObserver' in window);
  const standardSteps = periods.map((_,i)=>i);
  const globalSteps = [0,1,2,3,'repair',4,5,6];
  let timeline, cursor, repairing;
  let state, stage, elapsed = 0, playing = false, frame = null, lastTick;
  let packets = [], illustrationFrame = -1, lastObservation;

  function setZoom(on) {
    viewport.classList.toggle('enlarged-diagram', on);
    viewport.tabIndex = on ? 0 : -1;
    press(zoom, on);
    zoom.textContent = on ? 'Fit diagram to screen' : 'Enlarge diagram';
  }
  function layout() {
    diagram.toggleAttribute('data-compact', small.matches);
    diagram.setAttribute('viewBox', small.matches ? '0 0 780 1152' : viewBox);
    setZoom(false);
    if (state) { prepareFlow(); draw(progress()); }
  }
  small.addEventListener('change', layout);
  zoom.hidden = false;
  zoom.addEventListener('click', () => {
    const enlarge = !viewport.classList.contains('enlarged-diagram');
    setZoom(enlarge);
    viewport.scrollIntoView({block:'start'});
    if (enlarge) viewport.focus({preventScroll:true});
  });


  const {simulate, names, sources, judge} = CoffeeGraph;
  const byId = id => document.getElementById(id);
  const sourcePicker = byId('changed-source');
  const challenge = byId('graph-problem');
  const challengeButton = byId('open-problem');
  const scenarioPicker = byId('phone-scenario');
  for (const button of buttons) {
    scenarioPicker.add(new Option(button.textContent.replace(/ update$/, ''), button.dataset.scenario));
  }
  scenarioPicker.addEventListener('change', () => selectScenario(scenarioPicker.selectedIndex));
  const shortOptions = all('option[data-short]', sourcePicker).map(full => ({
    full, brief: new Option(full.dataset.short, full.value)
  }));
  function phoneLayout() {
    const narrow = phone.matches;
    byId('news-scenarios').hidden = narrow;
    byId('scenario-picker').hidden = !narrow;
    // Switch the actual option so the native menu recalculates its width after rotation.
    const source = sourcePicker.value;
    for (const {full, brief} of shortOptions) {
      if (narrow) full.replaceWith(brief);
      else brief.replaceWith(full);
    }
    sourcePicker.value = source;
    // Put the version next to the icon to leave a full line for each service name.
    for (const name of sources) {
      const version = byId('v-' + name);
      if (narrow) {
        version.setAttribute('x', '22');
        version.setAttribute('y', '-19');
      } else {
        version.removeAttribute('x');
        version.removeAttribute('y');
      }
    }
    labelActions();
    if (runs.length) {
      illustrationFrame = null;
      drawComparison(progress());
    }
  }
  const orderText = list => list.join(' → ');
  const title = s => s.global ? 'Global' : 'Selective';
  const pair = records => `Water v${records.Decision.refs.Water} + Crop v${records.Decision.refs.Crop}`;
  const countText = s => s.plan.count === 1 ? '1 valid order' : `${s.plan.count} valid orders`;
  const steps = [4,5,6];
  function narrate(s) {
    const {source, other, branch, global, scenario} = s;
    return [
      ['A new field observation',`The ${source} service records “${s.observation}”. Which other records must the assistant update?`,
        'New observation',source+' · '+s.observation],
      ['Breadth-first search',global ?
        `Follow the arrows from ${source}. A global update adds ${other}, even though the search never reaches it.` :
        `Follow the arrows from ${source} to ${branch}, then Decision. A selective update leaves ${other} untouched.`,
        'Reachable records', ''],
      ['Topological sorting',global ?
        'Kahn’s algorithm picks a ready service. Water and Crop can run in either order. Decision waits for both.' :
        `Kahn’s algorithm schedules ${branch} after ${source}. Decision reads the new ${branch} and the retained ${other}.`,
        'One legal execution',''],
      repairing ? ['Correcting solution C','Swap Crop and Decision so that Crop is ready before Decision reads it.','',''] :
      [global ? 'Three solutions, one test oracle' : 'How many orders work?',global ?
        'Water and Crop can swap places. Both must be ready before Decision.' :
        `Only one order works. ${branch} needs the new ${source} record, and Decision needs the new ${branch} record.`,
        countText(s),''],
      ['Run the update',global ?
        'The meta-controller runs the corrected order. The first test checks that all four required records advance by one revision.' :
        `The meta-controller coordinates the update. The first test checks all ${s.required.length} required revisions. It can miss an unrelated write.`,
        'Required revisions',s.required.join(' · ')],
      ['Check the inputs',scenario === 'stale' ?
        `Decision used ${branch} v2 instead of v3. The reply says “OK”, but the facts still contain the old reading.` :
        'Decision combines facts from Water and Crop. The model summarizes the facts. The test checks the input versions and evidence.',
        'Versions read by Decision',pair(s.after)],
      ['Check what stayed intact',scenario === 'extra' ?
        `The reply says “OK”, yet ${other} moved from v2 to v3. The selective update should have preserved the entire record.` :
        scenario === 'stale' ? 'All unrelated records stayed intact. The input test still fails. A successful response alone misses that defect.' :
        global ? 'The other three sources stayed intact. Both branches were refreshed, even where the facts stayed the same.' :
        `Four records stayed intact, including ${other} v2. A global refresh would also have updated ${other}.`,
        'Response · OK',s.checks.every(Boolean) ? 'All three checks pass' : 'One check fails']
    ];
  }
  function labelActions() {
    const noun = phone.matches ? 'orders' : 'three solutions';
    compareButton.textContent = repairing ? (phone.matches ? 'Replay swap' : 'Replay correction') :
      (comparison.hidden ? 'Compare ' : 'Replay ') + noun;
    challengeButton.textContent = !challenge.hidden ? 'Back to simulation' :
      phone.matches ? 'Try the challenge' : 'Try the programming challenge';
  }
  function prepareComparison(s) {
    const comparing = stage === 3 && s.global;
    detail.hidden = comparing;
    comparison.hidden = !comparing;
    comparison.parentElement.classList.toggle('comparing',comparing);
    labelActions();
    comparison.replaceChildren();
    runs = [];
    if (!comparing) return;
    runs = CoffeeGraph.compareOrders(s).map(({order,failure},i) => {
      const letter = 'ABC'[i];
      const lane = document.createElement('div');
      lane.className = 'order-lane';
      const header = document.createElement('div');
      const status = document.createElement('span');
      header.className = 'order-header';
      const title = document.createTextNode('Solution '+letter);
      header.append(title,status);
      const writes = document.createElement('div');
      writes.className = 'order-writes';
      const tokens = order.map((name,index) => {
        const token = document.createElement('span');
        token.textContent = name;
        if (index > 0) {
          const arrow = document.createElement('span');
          arrow.textContent = '→';
          arrow.className = 'order-arrow';
          writes.append(arrow);
        }
        writes.append(token);
        return token;
      });
      lane.append(header,writes);
      comparison.append(lane);
      const correction = repairing ? CoffeeGraph.correctOrder(s,{order,failure}) : null;
      return {lane, title, status, tokens, order, letter, failure, correction};
    });
  }

  // Use the playback clock for the swap, so pause, speed, and replay also control the labels.
  function swapWrites(run,time) {
    const swapped = time >= swapMs;
    const index = run.failure.index;
    const left = run.tokens[index], right = run.tokens[index+1];
    const t = Math.max(0,Math.min(1,(time-400)/(swapMs-650)));
    if (run.showFixed !== swapped) {
      const order = swapped ? run.correction.order : run.order;
      left.textContent = order[index];
      right.textContent = order[index+1];
      run.showFixed = swapped;
    }
    const moving = t > 0 && !swapped;
    const arrow = left.nextElementSibling;
    run.lane.classList.toggle('exchanging',moving);
    if (moving) {
      // Align the outside edges even though “Crop” and “Decision” have different widths.
      const x = t*t*(3-2*t);
      const lift = Math.sin(Math.PI*t)*left.offsetHeight*(phone.matches ? .76 : .57);
      const gap = right.offsetLeft-left.offsetLeft;
      const distance = gap+right.offsetWidth-left.offsetWidth;
      left.style.transform = `translate(${distance*x}px,${lift}px)`;
      right.style.transform = `translate(${-gap*x}px,${-lift}px)`;
      arrow.style.opacity = Math.abs(2*x-1);
    } else if (left.style.transform) {
      left.style.transform = right.style.transform = arrow.style.opacity = '';
    }
    return swapped;
  }

  function drawComparison(progress) {
    const width = runs[0].order.length+1;
    const time = progress*comparisonTime();
    const retry = repairing && swapWrites(runs.at(-1),time);
    const swapping = repairing && !retry;
    const beat = repairing ? (runs.length-1)*width + (retry ? Math.floor((time-swapMs)/visitMs) : width) :
      Math.floor(time/visitMs);
    const key = swapping ? 'swapping' : beat;
    if (illustrationFrame === key) return;
    illustrationFrame = key;
    const activeIndex = Math.min(runs.length-1, Math.floor(beat/width));
    const proposals = runs.map(run=>retry && run.correction ? {...run,...run.correction} : run);
    const active = proposals[activeIndex];
    for (const [i,run] of proposals.entries()) {
      const position = beat - i*width;
      const end = run.failure?.index ?? run.order.length;
      const finished = position >= end;
      const rejected = finished && Boolean(run.failure);
      const exchanging = swapping && Boolean(run.correction);
      if (run.correction) {
        run.title.data = retry ? 'Corrected C' : 'Solution C';
        run.lane.classList.toggle('swapping',exchanging);
      }
      run.lane.classList.toggle('checking',position >= 0 && !finished);
      run.lane.classList.toggle('accepted',finished && !rejected);
      run.lane.classList.toggle('rejected',rejected);
      run.tokens.forEach((token,j) => {
        token.classList.toggle('read',j < Math.min(position,end));
        token.classList.toggle('current',!finished && j === position);
        token.classList.toggle('invalid',rejected && j === end);
        token.classList.toggle('late',rejected && run.order[j] === run.failure.requires);
      });
      run.status.textContent = exchanging ? 'Swapping…' : position < 0 ? 'Waiting' :
        !finished ? 'Checking…' :
        rejected ? '✕ Rejected' : '✓ Accepted';
    }
    const position = beat - activeIndex*width;
    const error = active.failure && position >= active.failure.index ? active.failure : null;
    const completed = active.order.slice(0,error ? error.index : position);
    // Each proposal starts from the same snapshot. A rejected write never changes a version.
    for (const n of state.required) {
      const node = byId('rec-'+n);
      const done = completed.includes(n);
      node.classList.toggle('visiting',!error && n === active.order[position]);
      node.classList.toggle('written',done);
      node.classList.toggle('blocked',n === error?.record);
      node.classList.toggle('late',n === error?.requires);
      if (n !== state.source) byId('v-'+n).textContent = 'v'+(done ? state.after : state.before)[n].version;
    }
    for (const n of CoffeeGraph.parents.Decision) {
      byId('action-'+n).textContent = 'Step '+(1+active.order.indexOf(n));
      byId('use-'+n).classList.toggle('blocked',!swapping && n === error?.requires);
      if (swapping && n === error.requires) byId('action-'+n).textContent = 'Step 4 → 3';
    }
    el('stop-mark').setAttribute('visibility',error && !swapping ? 'visible' : 'hidden');
    const accepted = position >= active.order.length && !error;
    el('competitive').classList.toggle('accepted',accepted);
    el('competitive').classList.toggle('rejected',Boolean(error) && !swapping);
    show('count',swapping ? 'Fixing C' : error ? active.letter+' rejected' :
      accepted ? active.letter+' accepted' : retry ? 'Checking C' : 'Solution '+active.letter);
    const trace = one('#news-trace');
    trace.classList.toggle('order-error',Boolean(error) && !swapping);
    trace.classList.toggle('order-fixed',retry && accepted);
    const [heading,rule] = narrate(state)[stage];
    let text = phone.matches ? 'Water and Crop can run in either order before Decision.' : rule;
    if (swapping) {
      byId('fact-Decision').textContent = 'Step 3 → 4';
      if (phone.matches) text = 'Move Crop to step 3 so Decision can read its update.';
    } else if (error) {
      const {index,record,requires} = error;
      const from = state.before[requires].version, to = state.after[requires].version;
      const path = byId('use-'+requires);
      const point = path.getPointAtLength(path.getTotalLength()/2);
      el('stop-mark').setAttribute('transform',`translate(${point.x} ${point.y})`);
      byId('fact-Decision').textContent = `Needs ${requires} v${to}`;
      text = phone.matches ?
        `${active.letter} fails at step ${index+1}. ${record} needs ${requires} v${to}, but only v${from} is ready.` :
        `${active.letter} fails at step ${index+1}. ${record} needs ${requires} v${to}, but only v${from} is ready. Move ${requires} before ${record}.`;
    } else {
      byId('fact-Decision').textContent = pair(completed.includes('Decision') ? state.after : state.before);
      if (retry) {
        if (phone.matches) {
          text = accepted ? 'C now matches A. The same oracle accepts it.' :
            'The oracle checks C again, with Decision last.';
        } else {
          text = accepted ? 'The oracle accepts C. It now matches A, with both Water and Crop ready before Decision.' :
            'The same oracle checks C again. Crop now runs third and Decision runs last.';
        }
      }
    }
    trace.textContent = text;
    show('description',heading+'. '+text);
  }

  function inspectResult(s) {
    const intact = s.preserved.length;
    const values = [
      [`${s.required.length} of ${s.required.length} records refreshed.`,''],
      [pair(s.after), s.checks[1] ? 'New reading included.' : `Obsolete ${s.branch} input.`],
      [`${intact} of ${s.kept.length} records unchanged.`,s.global ? 'Other sources preserved.' : s.checks[2] ? `${s.other} stays at v2.` : `${s.other} must stay at v2.`]
    ];
    values.forEach(([a,b],i) => {
      byId(`test-${i+1}-a`).textContent = a;
      byId(`test-${i+1}-b`).textContent = b;
    });
  }
  function prepareFlow() {
    const s = state;
    const x = 106 + 188*sources.indexOf(s.source);
    el('reading').setAttribute('d', `M${x} 573V514`);
    el('probe-3').setAttribute('d',small.matches ? 'M697 387H750' : 'M772 496H825');
    el('packets').replaceChildren();
    all('.hot,.broken',diagram).forEach(n => n.classList.remove('hot','broken'));
    packets = [];
    function send(id, from, to, kind = 'data') {
      const path = byId(id);
      path.classList.add(kind === 'bad' ? 'broken' : 'hot');
      const dot = document.createElementNS(ns,'circle');
      dot.setAttribute('fill', {data:'#08725e',command:'#216a9d',bad:'#ba4d1c',test:'#c07a0e'}[kind]);
      dot.setAttribute('r', reduced.matches ? '6' : '8');
      dot.setAttribute('stroke','white');
      dot.setAttribute('stroke-width','2.3');
      el('packets').append(dot);
      const length = small.matches && id.startsWith('as-probe') ? 750 - path.getPointAtLength(0).x : path.getTotalLength();
      packets.push({path, dot, from, to, length});
    }
    if (stage === 0) send('as-reading',0,.75);
    if (stage === 1) {
      send('use-'+s.source,0,.43);
      send('use-'+s.branch,.43,.91);
    }
    if (stage === 2) {
      send('order-'+s.branch,0,.48,'command');
      if (s.global) send('order-'+s.other,0,.48,'command');
      send('order-Decision',.53,.93,'command');
    }
    if (runs.length && !reduced.matches) {
      // A branch sends its value to Decision during its own visit in each order.
      const duration = comparisonTime();
      const proposals = repairing ? [runs.at(-1).correction] : runs;
      for (const [i,run] of proposals.entries()) {
        const start = repairing ? swapMs : i*(run.order.length+1)*visitMs;
        for (const name of CoffeeGraph.parents.Decision) {
          const index = run.order.indexOf(name);
          if (run.failure && index >= run.failure.index) continue;
          const at = start + index*visitMs;
          send('use-'+name,at/duration,(at+visitMs)/duration);
        }
      }
    }
    if (stage === 4) {
      for (const parent of sources) {
        const branch = CoffeeGraph.parents.Water.includes(parent) ? 'Water' : 'Crop';
        if (s.order.includes(branch)) send('use-'+parent,0,.32);
      }
      send('use-Water',.32,.64);
      send('use-Crop',.32,.64);
      send('as-probe-1',.65,.98,'test');
    }
    if (stage === 5) {
      send('summary-call',.02,.38,'command');
      if (s.scenario === 'stale') send('use-'+s.branch,.03,.43,'bad');
      send('as-probe-2',.44,.92,s.checks[1] ? 'test' : 'bad');
    }
    if (stage === 6) send('as-probe-3',0,.58,s.checks[2] ? 'test' : 'bad');
  }


  function observe(progress) {
    const s = state;
    const checking = progress < [0,0,0,0,.98,.92,.58][stage];
    const written = stage < 4 ? (stage > 0 || progress >= .75 ? 1 : 0) :
      stage > 4 || progress >= .64 ? s.order.length : progress >= .32 ? s.order.length - 1 : 1;
    const reached = stage === 1 ? (progress < .43 ? 1 : progress < .91 ? 2 : 3) : 0;
    const key = [checking,written,reached].join('-');
    if (lastObservation === key) return;
    lastObservation = key;
    const updates = s.order.slice(0,written);
    if (stage === 6) {
      one('b',detail).textContent = checking ? 'Checking preserved records…' :
        s.checks.every(Boolean) ? 'All three checks pass' : 'One check fails';
    }
    for (const name of names) {
      const record = byId('rec-'+name);
      const changed = updates.includes(name);
      const value = changed ? s.after[name] : s.before[name];
      byId('v-'+name).textContent = 'v'+value.version;
      if (sources.includes(name)) byId('fact-'+name).textContent = value.facts[name];
      if (name === 'Decision') byId('fact-Decision').textContent = pair(changed ? s.after : s.before);
      record.classList.toggle('changed',changed);
      const check = one('.preserved-check',record);
      if (check) {
        check.setAttribute('visibility',stage===6 && !checking && s.kept.includes(name) ? 'visible' : 'hidden');
        check.setAttribute('href',s.preserved.includes(name) ? '#as-pass' : '#as-fail');
      }
      record.classList.toggle('marked',stage === 1 ? s.plan.reachable.slice(0,reached).includes(name) :
        (stage === 2 || stage === 3) && s.required.includes(name));
      record.classList.toggle('fault',s.scenario === 'extra' && name === s.other && stage === 6 ||
        s.scenario === 'stale' && name === 'Decision' && stage >= 5);
    }
    steps.forEach((at,i) => {
      const test = el('test-' + (i+1));
      const isPending = stage < at || (at === stage && checking);
      const verdict = s.checks[i] ? 'Pass' : 'Fail';
      test.classList.toggle('pending',isPending);
      test.classList.toggle('checking',at === stage);
      test.classList.toggle('bad',!isPending && !s.checks[i]);
      el('badge-'+(i+1)).classList.toggle('checking',at === stage);
      one('use',test).setAttribute('href',s.checks[i] ? '#as-pass' : '#as-fail');
      one('.as-result',test).textContent = stage < at ? 'Waiting' : isPending ? 'Checking…' : verdict;
      if (at === stage) {
        one('#news-result').textContent = `Test ${i+1} · ${isPending ? 'Checking…' : verdict}`;
        one('#news-result').classList.toggle('fail', !isPending && !s.checks[i]);
      }
    });
  }
  function draw(progress) {
    observe(progress);
    for (const {path, dot, from, to, length} of packets) {
      const pos = (progress-from)/(to-from);
      if (pos < 0 || pos >= 1) {
        dot.setAttribute('visibility','hidden');
        continue;
      }
      const point = path.getPointAtLength(length*pos);
      dot.setAttribute('visibility','visible');
      dot.setAttribute('transform',`translate(${point.x} ${point.y})`);
    }
    if (runs.length) {
      drawComparison(progress);
    } else if (stage === 1 || stage === 2 || stage === 3) {
      const plan = state.plan;
      const line = stage === 1 ? plan.reachable : plan.order;
      const end = stage === 3 ? line.length : Math.min(line.length,1+Math.floor(progress*line.length));
      const text = orderText(line.slice(0,end));
      if (text !== illustrationFrame) {
        one('b',detail).textContent = text;
        illustrationFrame = text;
      }
    }
  }
  function render() {
    const s = state;
    prepareComparison(s);
    el('competitive').classList.remove('accepted','rejected');
    el('stop-mark').setAttribute('visibility','hidden');
    one('#news-trace').classList.remove('order-error','order-fixed');
    for (const node of all('.visiting,.written,.blocked,.late',diagram)) {
      node.classList.remove('visiting','written','blocked','late');
    }
    const [heading, body, label, value] = narrate(s)[stage];
    one('#news-step').textContent = heading;
    one('#news-result').textContent = stage >= 1 && stage <= 3 && !runs.length ? 'Competitive programming' : '';
    one('#news-result').classList.remove('fail');
    one('#news-trace').textContent = body;
    detail.replaceChildren(document.createElement('small'),document.createElement('b'));
    one('small',detail).textContent = label;
    one('b',detail).textContent = value;
    one('#news-index').textContent = `${cursor+1} / ${timeline.length}`;
    seek.max = timeline.length-1;
    seek.value = cursor;
    seek.setAttribute('aria-valuetext', `${cursor+1} of ${timeline.length}, ${heading}`);
    prev.disabled = cursor === 0;
    next.disabled = cursor === timeline.length-1;
    diagram.dataset.step = stage;
    show('event', `New observation · ${s.source} · ${s.observation}`);
    show('policy',`${title(s)} · ${s.required.length} records`);
    show('count',countText(s));
    for (const name of ['Water','Crop']) byId('action-'+name).textContent = s.required.includes(name) ? 'Refresh' : 'Keep';
    show('description',`Coffee farm, meta-controller and seven microservices. ${heading}${heading.endsWith('?') ? '' : '.'} ${body}`);
    inspectResult(s);
    illustrationFrame = lastObservation = null;
    prepareFlow();
    draw(progress());
  }

  function comparisonTime() {
    const trialMs = visitMs*(runs[0].order.length+1);
    return repairing ? swapMs+trialMs : runs.length*trialMs;
  }
  function progress() {
    if (!playing && elapsed === 0) return 1;
    return Math.min(1, elapsed / (runs.length ? comparisonTime() : travel[stage]));
  }
  function schedule() {
    if (!playing || !inView || document.hidden) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    } else if (frame === null) {
      lastTick = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = null;
    elapsed += Math.max(0,now - lastTick) * Number(speed.value);
    lastTick = now;
    if (elapsed >= (runs.length ? comparisonTime()+holdMs : periods[stage])) {
      if (cursor === timeline.length-1) {
        selectScenario((current + 1) % buttons.length);
        return;
      }
      moveTo(cursor+1);
      render();
    } else {
      draw(progress());
    }
    frame = requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    playing = on;
    play.textContent = on ? 'Pause' : 'Play';
    diagram.toggleAttribute('data-playing', on);
    description.setAttribute('aria-live', on ? 'off' : 'polite');
    lastTick = performance.now();
    schedule();
  }
  function moveTo(index) {
    cursor = index;
    repairing = timeline[index] === 'repair';
    stage = repairing ? 3 : timeline[index];
    elapsed = 0;
  }
  function jump(to, autoplay = false) {
    moveTo(timeline.indexOf(to));
    setPlaying(autoplay);
    render();
  }
  function selectScenario(index, start = 0) {
    current = index;
    scenarioPicker.selectedIndex = current;
    buttons.forEach((button,i) => press(button,i === current));
    state = simulate(sourcePicker.value,buttons[current].dataset.scenario);
    timeline = state.global ? globalSteps : standardSteps;
    jump(start,challenge.hidden);
    if (!challenge.hidden) resetProblem();
  }
  function showFlow() {
    const line = one('.scenario-line');
    const top = line.getBoundingClientRect().top;
    if (top < -10 || (top > 88 && viewport.getBoundingClientRect().bottom > innerHeight)) {
      line.scrollIntoView({block:'start'});
    }
  }
  play.addEventListener('click', () => {
    if (!playing) showFlow();
    setPlaying(!playing);
  });
  prev.addEventListener('click', () => jump(timeline[cursor-1]));
  next.addEventListener('click', () => jump(timeline[cursor+1]));
  seek.addEventListener('input', () => jump(timeline[Number(seek.value)]));
  reduced.addEventListener('change', () => {
    prepareFlow();
    draw(progress());
  });
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      schedule();
    });
    visibility.observe(viewport);
  }

  let answer = [], alternate = false, resume = false;
  const accepted = new Set();
  const verdict = byId('judgment');
  function refreshAnswer() {
    byId('answer').textContent = orderText(answer) || 'Choose a record to begin.';
    byId('undo').disabled = byId('clear').disabled = !answer.length;
    verdict.textContent = '';
    for (const item of all('#records button')) item.disabled = answer.includes(item.textContent);
    for (const key of names) {
      byId('rec-'+key).classList.toggle('picked',answer.includes(key));
      byId('v-'+key).textContent = answer.includes(key) ? '#' + (answer.indexOf(key)+1) : '';
    }
  }
  function resetProblem() {
    answer = [];
    alternate = false;
    accepted.clear();
    byId('solution').textContent = 'Show a valid order';
    byId('problem-rule').textContent = `${state.source} changed. ` + (state.global ?
      'Global policy. Rebuild all three derived records.' :
      'Selective policy. Rebuild only direct and indirect dependents of that source.');
    show('count','Your turn');
    for(const n of ['Water','Crop']) byId('action-'+n).textContent = '';
    refreshAnswer();
  }
  function add(name) {
    if (!answer.includes(name)) answer.push(name);
    refreshAnswer();
  }
  for (const name of names) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click',()=>add(name));
    byId('records').append(button);
  }
  function evaluate() {
    const error = judge(state.source,state.global,answer);
    verdict.classList.toggle('rejected',Boolean(error));
    if (error) {
      verdict.textContent = error;
      return;
    }
    accepted.add(orderText(answer));
    if (state.global) {
      alternate = answer[1] === state.plan.order[1];
      byId('solution').textContent = 'Show the other order';
      verdict.textContent = accepted.size === 2 ?
        'Both orders accepted. Water and Crop are independent. Decision needs both.' :
        'Accepted. Can you swap two records and still pass the same tests?';
    } else {
      verdict.textContent = 'Accepted. This is the only order that preserves every unrelated record.';
    }
  }
  byId('judge').addEventListener('click',evaluate);
  byId('clear').addEventListener('click',()=>{answer=[];refreshAnswer();});
  byId('undo').addEventListener('click',()=>{answer.pop();refreshAnswer();});
  byId('solution').addEventListener('click',()=>{
    answer = [...state.plan.orders[alternate ? 1 : 0]];
    refreshAnswer();
    evaluate();
  });
  function setMode(open) {
    if (open) resume = playing;
    challenge.hidden = !open;
    compareButton.hidden = open;
    one('.flow-console').hidden = open;
    challengeButton.setAttribute('aria-expanded',String(open));
    diagram.classList.toggle('solving',open);
    show('try',open ? 'Check order' : 'Try it →');
    el('competitive').setAttribute('aria-label', open ? 'Check order in diagram' : 'Try competitive programming');
    for (const n of names) byId('rec-'+n).setAttribute('aria-label', (open ? 'Add ' : 'Inspect ')+n);
    if (open) {
      jump(0);
      resetProblem();
    } else {
      for (const n of names) byId('rec-'+n).classList.remove('picked');
      jump(0,resume);
    }
  }
  challengeButton.addEventListener('click',()=>setMode(challenge.hidden));
  sourcePicker.addEventListener('change',()=>selectScenario(current));
  diagram.setAttribute('role','group');
  function inspect(to) {
    if (!challenge.hidden) setMode(false);
    jump(to);
    showFlow();
  }
  for (const node of all('[data-stage]',diagram)) {
    const key = node.id.startsWith('rec-') ? node.id.slice(4) : null;
    if (key && key !== 'Decision') {
      const badge = document.createElementNS(ns,'use');
      badge.classList.add('preserved-check');
      badge.setAttribute('x',sources.includes(key)? '60' : '73');
      badge.setAttribute('y',sources.includes(key)? '-44' : '-36');
      badge.setAttribute('aria-hidden','true');
      node.append(badge);
    }
    const label = key || one('.as-name,.as-test-name',node).textContent;
    node.setAttribute('role','button');
    node.setAttribute('tabindex','0');
    node.setAttribute('aria-label',node === el('competitive') ? 'Try competitive programming' : 'Inspect '+label);
    function activate() {
      if (node === el('competitive')) {
        if (challenge.hidden) setMode(true);
        else evaluate();
        showFlow();
        return;
      }
      if (key && !challenge.hidden) return add(key);
      if (key && sources.includes(key)) {
        sourcePicker.value = key;
        selectScenario(current);
      }
      inspect(Number(node.dataset.stage));
    }
    node.addEventListener('click',activate);
    node.addEventListener('keydown',event=>{
      if(event.key === 'Enter' || event.key === ' ') {event.preventDefault(); activate();}
    });
  }
  steps.forEach((at,i)=>el('badge-'+(i+1)).addEventListener('click',()=>inspect(at)));
  for (const b of all('#research-map [data-inspect]')) b.addEventListener('click',()=>inspect(Number(b.dataset.inspect)));
  layout();
  phoneLayout();
  phone.addEventListener('change',phoneLayout);
  byId('coffee-options').hidden=false;
  one('.flow-console').hidden=false;
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{
    selectScenario(i);
    showFlow();
  }));
  compareButton.addEventListener('click',()=>{
    if (repairing) jump('repair',true);
    else selectScenario(globalIndex,3);
    showFlow();
  });
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo === 'orders' || demo === 'repair') {
    selectScenario(globalIndex,3);
    if (demo === 'repair') {
      elapsed = comparisonTime();
      draw(1);
    }
  } else selectScenario(current);
})();
