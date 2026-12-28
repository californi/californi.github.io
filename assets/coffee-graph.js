'use strict';

// One observation, seven versioned records. No network or model calls.
const CoffeeGraph = (() => {
  const parents = {
    Climate: [], Irrigation: [], Vision: [], Disease: [],
    Water: ['Climate', 'Irrigation'], Crop: ['Vision', 'Disease'],
    Decision: ['Water', 'Crop']
  };
  const names = Object.keys(parents);
  const derived = names.filter(k => parents[k].length);
  const sources = names.filter(k => !parents[k].length);
  const readings = {
    Climate: ['24 °C', '38 °C'], Irrigation: ['32% moisture','26% moisture'],
    Vision: ['Clear leaf','Leaf spots'], Disease: ['No flag','Risk flag']
  };
  const children = Object.fromEntries(names.map(k => [k, names.filter(n => parents[n].includes(k))]));
  const bit = name => 1 << names.indexOf(name);
  const mask = list => list.reduce((m,n) => m | bit(n),0);

  // Find exactly the descendants of the event source. Unchanged sources never enter the queue.
  function bfs(source) {
    const queue = [source], seen = new Set(queue);
    for (let i = 0; i < queue.length; i++) {
      for (const child of children[queue[i]]) {
        if (!seen.has(child)) {
          seen.add(child);
          queue.push(child);
        }
      }
    }
    return queue;
  }

  // The triggering write comes first. Retained parents are already available.
  function schedule(source, global) {
    const reachable = bfs(source);
    const targets = global ? [source, ...derived] : reachable;
    const indegree = Object.fromEntries(targets.map(n => [n, parents[n].filter(p => targets.includes(p)).length]));
    const order = [], frontiers = [];
    while (order.length < targets.length) {
      const ready = order.length ? targets.filter(n => indegree[n] === 0 && !order.includes(n)) : [source];
      if (!ready.length) throw new Error('Circular record dependencies');
      frontiers.push(ready);
      const record = ready[0];
      order.push(record);
      for (const child of children[record]) indegree[child]--;
    }
    // Count linear extensions by memoizing sets of completed writes.
    const required = mask(targets), memo = new Map();
    function count(done) {
      if (done === required) return 1;
      if (memo.has(done)) return memo.get(done);
      let total = 0;
      for (const n of targets) {
        if (done & bit(n)) continue;
        const needs = mask(parents[n]) & required;
        if ((needs & done) === needs) total += count(done | bit(n));
      }
      memo.set(done,total);
      return total;
    }
    // This graph branches only after the source write. Either ready branch may go first.
    const orders = frontiers[1].map(first => [source,first,...order.slice(1).filter(n=>n!==first)]);
    return {reachable, targets, frontiers, order, orders, count:count(bit(source))};
  }

  // Independent contract for the judge. Accept any order that respects the dependencies.
  function contract(source, global) {
    const branch = ['Climate','Irrigation'].includes(source) ? 'Water' : 'Crop';
    const other = branch === 'Water' ? 'Crop' : 'Water';
    const required = global ? [source,'Water','Crop','Decision'] : [source,branch,'Decision'];
    return {branch, other, required, kept:names.filter(k => !required.includes(k))};
  }
  // Report the first invalid write, so the animation and the challenge stop at the same point.
  function checkOrder(source, global, list) {
    const {required} = contract(source,global);
    const fail = (index,message,requires=null) => ({index,record:list[index],requires,message});
    if (list[0] !== source) return fail(0,`Start with ${source}, the only new observation.`);
    const done = new Set();
    for (const [i,name] of list.entries()) {
      if (!required.includes(name)) return fail(i,`${name} must stay unchanged. Remove it from your order.`);
      if (done.has(name)) return fail(i,`${name} was already updated. Use each record only once.`);
      const wait = parents[name].find(k => required.includes(k) && !done.has(k));
      if (wait) return fail(i,`${name} would read the old ${wait} record. Update ${wait} first.`,wait);
      done.add(name);
    }
    const missing = required.filter(n => !done.has(n));
    return missing.length ? fail(list.length,`Still missing ${missing.join(' and ')}.`) : null;
  }
  function judge(source, global, list) {
    return checkOrder(source,global,list)?.message ?? null;
  }

  function compareOrders({source, global, plan}) {
    const proposals = [...plan.orders];
    if (global) {
      // C has the right records but attempts Decision one write too early.
      const early = [...plan.order];
      const decision = early.pop();
      early.splice(-1,0,decision);
      proposals.push(early);
    }
    return proposals.map(order => ({order, failure:checkOrder(source,global,order)}));
  }

  // Use the dependency reported by the oracle. Preserve the original rejected submission.
  function correctOrder({source,global}, {order,failure}) {
    if (!failure?.requires) return null;
    const i = failure.index, j = order.indexOf(failure.requires);
    if (j !== i+1) return null;
    const fixed = order.slice();
    [fixed[i],fixed[j]] = [fixed[j],fixed[i]];
    return {order:fixed, failure:checkOrder(source,global,fixed)};
  }

  function merge(name, version, records) {
    const refs = Object.fromEntries(parents[name].map(n => [n,records[n].version]));
    const facts = Object.assign({},...parents[name].map(n => records[n].facts));
    return {version, refs, facts};
  }
  function snapshot() {
    const records = {};
    for (const source of sources) {
      records[source] = {version:1, refs:{}, facts:{[source]:readings[source][0]}};
    }
    for (const n of derived) records[n] = merge(n,2,records);
    return records;
  }
  function simulate(source, scenario) {
    const global = scenario === 'global';
    const {branch,other,required,kept} = contract(source,global);
    const plan = schedule(source,global);
    const before = snapshot(), after = {...before};
    const order = [...plan.order];
    if (scenario === 'extra') order.splice(-1,0,other);
    for (const name of order) {
      if (name === source) {
        after[name] = {version:before[name].version+1, refs:{}, facts:{[name]:readings[name][1]}};
      } else {
        const stale = scenario === 'stale' && name === 'Decision';
        after[name] = merge(name, before[name].version+1,
          stale ? {...after, [branch]:before[branch]} : after);
      }
    }
    const fresh = required.every(n => after[n].version === before[n].version + 1);
    const inputs = derived.every(n => parents[n].every(p => after[n].refs[p] === after[p].version));
    const facts = derived.every(n => {
      const expected = Object.assign({},...parents[n].map(k => after[k].facts));
      return Object.keys(expected).length === Object.keys(after[n].facts).length &&
        Object.keys(expected).every(k => expected[k] === after[n].facts[k]);
    });
    const preserved = kept.filter(n => JSON.stringify(before[n]) === JSON.stringify(after[n]));
    return {source, global, branch, other, required, kept, plan, before, after, order, scenario,
      observation:readings[source][1], preserved, checks:[fresh,inputs && facts,preserved.length === kept.length]};
  }
  return {parents,names,sources,simulate,judge,schedule,compareOrders,correctOrder};
})();
if (typeof module === 'object' && module.exports) module.exports = CoffeeGraph;
