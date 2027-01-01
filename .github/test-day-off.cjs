const assert=require('node:assert/strict');
const D=require('../best-day-off-work-calculator/compare');
const data=require('../best-day-off-work-calculator/holidays.json');
const cal=D.calendar(2027,'england-and-wales',data);
const run=(options={})=>D.compare([cal],{days:4,hours:9,goal:'weekends',policy:'extra',allowance:180,...options});
assert.deepEqual(run().filter(r=>r.best).map(r=>[r.off[0],r.free,r.weekends]),[[0,159,52],[4,163,52]]);
assert.equal(run({goal:'maxWork'})[0].off[0],2);
assert.equal(run({policy:'pool'}).find(r=>r.off[0]===4).balance,126);
assert.equal(run({policy:'lieu'}).find(r=>r.off[0]===0).balance,45);
assert.ok(run({policy:'work'}).every(r=>!r.closed));
for(const region of Object.keys(data)){
 for(let y=2027;y<=2029;y++) assert.deepEqual(D.project(y,region),[...D.calendar(y,region,data).dates].map(D.iso));
 const calendars=Array.from({length:5},(_,i)=>D.calendar(2027+i,region,data));
 assert.ok(calendars[4].estimated);
 for(const days of [3,4])for(const policy of ['extra','lieu','pool','work']){
  const rows=D.compare(calendars,{days,policy,hours:8,allowance:200,goal:'free'});
  assert.equal(rows.length,days===3?10:5);
  for(const r of rows){
   assert.equal(r.free+r.work,1826);
   r.years.forEach((a,i)=>{
    const dates=calendars[i].dates;
    const free=Array.from({length:a.free+a.work},(_,j)=>{
     const d=Date.UTC(a.y,0,1)/86400000+j;
     return (d+3)%7>=5||r.off.includes((d+3)%7)||(policy!=='work'&&dates.has(d));
    });
    assert.equal(a.free,free.filter(Boolean).length);
    assert.equal(a.weekends,free.filter((v,j)=>(new Date(Date.UTC(a.y,0,j+1)).getUTCDay()===6)&&free[j+1]&&(free[j-1]||free[j+2])).length);
   });
  }
 }
}
console.log('Day off checks passed');
// Check a seven-day rota independently against the dates in a leap year.
const leap=D.calendar(2028,'northern-ireland',data);
for(const [days,n] of [[3,35],[4,35],[5,21],[6,7]]){
  const base={days,seven:true,policy:'pool',hours:7.5,allowance:180};
  for(const goal of ['full','weekends','onDuty','free','longest','maxWork','balance']){
    const rows=D.compare([leap],{...base,goal});
    assert.equal(new Set(rows.map(r=>r.off.join(','))).size,n);
    const optimum=(goal==='maxWork'?Math.min:Math.max)(...rows.map(r=>r[goal]));
    for(const r of rows){
      assert.equal(r.best,r[goal]===optimum);
      assert.equal(r.off.length,7-days);
      const dates=Array.from({length:366},(_,j)=>Date.UTC(2028,0,j+1)/86400000);
      const wd=d=>(new Date(d*86400000).getUTCDay()+6)%7;
      const free=dates.map(d=>r.off.includes(wd(d))||leap.dates.has(d));
      const full=dates.filter((d,i)=>wd(d)===5&&free[i]&&free[i+1]);
      assert.equal(r.full,full.length);
      assert.equal(r.weekends,full.filter(d=>free[d-dates[0]-1]||free[d-dates[0]+2]).length);
      assert.equal(r.onDuty,[...leap.dates].filter(d=>!r.off.includes(wd(d))).length);
      assert.equal(r.free,free.filter(Boolean).length);
      assert.equal(r.balance,180-7.5*r.onDuty);
    }
  }
}
assert.equal(run({days:5}).length,1);
assert.equal(run({days:5,seven:true,policy:'work',goal:'onDuty'})[0].onDuty,8);
console.log('Weekend, bank holiday, leave, and pattern ranking checks passed');
{
  const sue=[327,327,327,327,327,0,0];
  const propose=(week,opts={})=>D.propose([cal],week,{days:4,keep:true,policy:'extra',goal:'free',...opts});
  const {before,rows}=propose(sue);
  assert.equal(before.minutes,1635);
  assert.equal(rows.length,5);
  for(const row of rows)assert.deepEqual(row.week.filter(Boolean),[409,409,409,408]);
  assert.equal(propose(sue,{keep:false}).rows[0].minutes,1308);
  assert.deepEqual(D.pay(1635,15),[408.75,1771.25,21255]);
  assert.deepEqual(D.pay(1308,15),[327,1417,17004]);
  const uneven=[360,360,360,360,195,0,0];
  const reduced=propose(uneven,{goal:'minutes',keep:false,policy:'pool',allowance:180});
  assert.deepEqual(reduced.rows[0].removed,[4]);
  assert.equal(reduced.rows[0].minutes,1440);
  assert.equal(reduced.before.balance,137.5);
  assert.equal(reduced.rows[0].balance,144);
  assert.equal(propose(uneven,{fixed:[4]}).rows.length,4);
  assert.equal(propose(sue,{days:5,swap:true,seven:true}).rows.length,21);
  assert.equal(propose(sue,{days:1}).rows.length,0);
  console.log('Daily hours, gross pay, fixed days, and swaps passed');
}
