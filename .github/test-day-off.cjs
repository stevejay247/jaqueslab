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
