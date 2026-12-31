const assert=require('node:assert/strict');
const {calculate,calendar,day,iso,DAY}=require('../weekends-off-calculator/rota.js');
const rota={anchor:day('2027-01-01'),pattern:'DDNNOOOO',D:[420,1140],N:[1140,420]};
const free=rows=>rows.filter(r=>r.status==='free');
const demo=calculate(2027,[rota]);
assert.equal(free(demo).length,13);
assert.deepEqual(demo.filter(r=>r.spill).map(r=>iso(r.sat)),['2027-02-06','2027-04-03','2027-05-29','2027-07-24','2027-09-18','2027-11-13']);
assert.equal((calendar(demo).match(/BEGIN:VEVENT/g)||[]).length,13);
assert.equal(free(calculate(2027,[rota],420)).length,19);
const weekday={...rota,pattern:'DDDDDOO',anchor:day('2027-01-04')};
const friday={...weekday,pattern:'OOOONOO'};
const sunday={...weekday,pattern:'OOOOOON'};
assert.equal(free(calculate(2027,[weekday])).length,52);
assert.equal(free(calculate(2027,[friday])).length,0);
assert.equal(free(calculate(2027,[{...friday,N:[1140,0]}])).length,52);
assert.equal(free(calculate(2027,[sunday])).length,0);
assert.equal(free(calculate(2027,[sunday],0,DAY+1140)).length,52);
assert.equal(free(calculate(2027,[weekday,friday])).length,0);
assert.equal(calculate(2022,[friday])[0].spill,true);
assert.equal(calculate(2022,[friday]).length,53);
assert.equal(iso(calculate(2022,[sunday]).at(-1).sat),'2022-12-31');
assert.equal(calculate(2022,[sunday]).at(-1).status,'one');
assert(calendar(calculate(2022,[weekday])).includes('DTEND;VALUE=DATE:20230102'));
assert(calendar(calculate(2027,[weekday],-5*60,DAY+1200)).includes('DTSTART:20270101T190000'));
// Check each actual calendar date against an independent half-hour grid.
for(let y=2026;y<=2030;y++)for(const pattern of ['DDNNOOOO','NNNNOOOO','DDOODDDOODDOOO','DDDNNNOOOO','NOD']){
  const p={...rota,pattern};
  for(const r of calculate(y,[p],-360,DAY+1200)){
    const busy=new Set();
    for(let t=r.start;t<r.end;t+=30){
      const d=Math.floor(t/DAY),clock=t%DAY;
      const startDate=clock<420?d-1:d;
      const shift=pattern[((startDate-p.anchor)%pattern.length+pattern.length)%pattern.length];
      if(shift===(clock>=420&&clock<1140?'D':'N'))busy.add(d);
    }
    assert.equal(r.status,busy.size===0?'free':busy.size===1?'one':'several');
  }
}
console.log('Weekend tests passed');
