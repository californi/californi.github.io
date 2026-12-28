'use strict';
const {names, sources, simulate, judge, compareOrders, correctOrder} = require('./assets/coffee-graph.js');
const assert = require('node:assert/strict');
const svg = require('node:fs').readFileSync(__dirname + '/assets/adaptive-system.svg','utf8');
const ids = new Set(Array.from(svg.matchAll(/ id="([^"]+)"/g),m=>m[1]));
for (const id of ['as-stop-mark','as-stop','as-reading','as-packets','summary-call','as-probe-1','as-probe-2','as-probe-3',
                  ...names.map(n=>'rec-'+n), ...names.map(n=>'v-'+n),
                  ...names.filter(n=>n!=='Decision').map(n=>'use-'+n),
                  ...names.filter(n=>!sources.includes(n)).map(n=>'order-'+n)]) {
  assert.ok(ids.has(id),'Missing diagram element '+id);
}
const home = require('node:fs').readFileSync(__dirname + '/templates/index.html','utf8');
const examples = [...home.matchAll(/<li><strong>(Accepted|Rejected)<\/strong> ([^<]+)<\/li>/g)];
assert.equal(examples.length,3);
for (const [,expected,output] of examples) {
  assert.equal(judge('Climate',true,output.split(' → '))===null,expected==='Accepted');
}
let orders = 0, simulations = 0;
const cases = {local:[true,true,true],global:[true,true,true],extra:[true,true,false],stale:[true,false,true]};
for (const source of sources) {
  for (const [name, checks] of Object.entries(cases)) {
    const s = simulate(source,name);
    assert.deepEqual(s.checks, checks);
    assert.deepEqual(s.preserved,s.kept.filter(k=>name!=='extra'||k!==s.other));
    assert.equal(s.after.Decision.version,3);
    assert.equal(s.after.Decision.facts[source]===s.observation,name!=='stale');
    assert.equal(s.after[s.other].version,['global','extra'].includes(name)?3:2);
    assert.equal(judge(source,s.global,s.plan.order),null);
    assert.ok(judge(source,s.global,[...s.plan.order,source]));
    simulations++;
  }
  for (const global of [false,true]) {
    const branch = ['Climate','Irrigation'].includes(source) ? 'Water':'Crop';
    const expected = global ?
      [[source,'Water','Crop','Decision'],[source,'Crop','Water','Decision']] : [[source,branch,'Decision']];
    let accepted=0;
    function enumerate(sequence,unused) {
      const valid = judge(source,global,sequence)===null;
      assert.equal(valid,expected.some(v=>v.join()===sequence.join()));
      orders++;
      if (valid) accepted++;
      for (const n of unused) enumerate([...sequence,n],unused.filter(m=>m!==n));
    }
    enumerate([],names);
    const state = simulate(source,global?'global':'local');
    const plan = state.plan;
    const trials = compareOrders(state);
    assert.deepEqual(trials.filter(t=>!t.failure).map(t=>t.order),expected);
    if (global) {
      assert.equal(trials.length,3);
      const {order,failure} = trials[2];
      assert.deepEqual(order,[source,'Water','Decision','Crop']);
      assert.equal(failure.index,2);
      assert.equal(failure.record,'Decision');
      assert.equal(failure.requires,'Crop');
      assert.equal(failure.message,judge(source,true,order));
      assert.deepEqual(order.slice(0,failure.index),[source,'Water']);
      assert.equal(state.before[failure.requires].version,2);
      assert.equal(state.after[failure.requires].version,3);
      const fixed = correctOrder(state,trials[2]);
      assert.equal(fixed.failure,null);
      assert.equal(judge(source,true,fixed.order),null);
      assert.deepEqual(fixed.order,trials[0].order);
      assert.deepEqual(order,[source,'Water','Decision','Crop']);
      assert.equal(correctOrder(state,trials[0]),null);
      assert.equal(new Set([...plan.orders, fixed.order].map(path=>path.join())).size,2);
      const reversed = [source,'Crop','Decision','Water'];
      const other = correctOrder(state,{order:reversed,failure:{index:2,requires:'Water'}});
      assert.deepEqual(other.order,trials[1].order);
      assert.equal(other.failure,null);
      if (source==='Climate') assert.deepEqual(trials.map(t=>t.order.join(' → ')),examples.map(m=>m[2]));
    } else {
      assert.equal(trials.length,1);
    }
    assert.equal(accepted,plan.count);
    assert.deepEqual(plan.orders,expected);
    for (const path of plan.orders) {
      assert.equal(judge(source,global,path),null);
      const tooEarly = path.slice();
      const decision = tooEarly.pop();
      tooEarly.splice(-1,0,decision);
      assert.match(judge(source,global,tooEarly),/would read the old/);
    }
  }
}
console.log('Verified',simulations,'scenarios and',orders,'ordered subsets.');
