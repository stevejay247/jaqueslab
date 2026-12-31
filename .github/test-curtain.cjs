const assert = require('node:assert/strict');
const {plan} = require('../curtain-hook-spacing-calculator/spacing.js');
const run = options => plan({mode:'pockets',pair:true,size:61,outer:0,inner:0,count:9,basis:'each',...options});
assert.deepEqual(run().panels.map(p=>p.marks),[[1,9,16,24,31,39,46,54,61],[1,8,16,23,31,38,46,53,61]]);
assert.deepEqual(run({basis:'total',count:18}),run());
assert.throws(()=>run({basis:'total',count:17}));
assert.throws(()=>run({size:8}));
assert.throws(()=>run({size:9,outer:1}));
assert.throws(()=>run({count:1}));
assert.throws(()=>run({size:12.5}));
assert.equal(run({mode:'cm',size:120,outer:5,inner:5,basis:'gap',gap:10}).count,12);
assert.equal(run({mode:'in',size:4.2,basis:'gap',gap:0.6}).count,8);
assert.equal(run({basis:'gap',gap:8}).count,9);
for(let size=5;size<=110;size++) for(let count=2;count<=size-3;count++){
  const [l,r]=run({size,count,outer:2,inner:1}).panels;
  assert.equal(l.marks[0],3);
  assert.equal(l.marks.at(-1),size-1);
  assert.equal(new Set(l.marks).size,count);
  assert.deepEqual(r.marks,l.marks.slice().reverse().map(x=>size+1-x));
  assert.ok(Math.max(...l.skips)-Math.min(...l.skips)<=1);
}
console.log('Curtain calculations passed');
