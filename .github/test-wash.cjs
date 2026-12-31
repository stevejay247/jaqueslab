const assert=require('node:assert/strict');
const {loads,clock,overlap,timing,costs,difference}=require('../eco-vs-quick-wash-calculator/costs.js');
const flat={dual:false,high:25,low:25,water:0};
const eco={name:'Eco',reading:70,cycles:100,start:780,duration:180,runs:4,cyclesPerBatch:1,litres:48,cheapEnergy:null};
const quick={...eco,name:'Quick',reading:0.45,cycles:1,runs:8,duration:30,cyclesPerBatch:2,litres:30};
const eq=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
eq(costs(flat,eco).annual[0],3640);eq(costs(flat,quick).annual[1],4680);
eq(difference(costs(flat,eco).annual,costs(flat,quick).annual).saving[0],1040);
eq(costs({...flat,water:4.5},eco).water,21.6);
assert.equal(loads(6,3),2);assert.equal(loads(6.1,3),3);
assert.equal(clock('23:59'),1439);
const dual={...flat,dual:true,open:780,close:960,low:10};
eq(costs(dual,eco).cycle[0],7);
eq(costs(dual,{...eco,start:960}).cycle[0],17.5);
const mixed={...eco,start:840};
const r=costs(dual,mixed);eq(r.cycle[0],7);eq(r.cycle[1],17.5);
eq(costs(dual,{...mixed,cheapEnergy:0.5}).cycle[1],10);
assert.throws(()=>costs(dual,{...mixed,cheapEnergy:1}));
assert.equal(difference(r.cycle,[12,12]).winner,'Uncertain');
assert.equal(difference([12,12],[12,12]).winner,'Tie');
assert.equal(difference([12,14],[3,9]).winner,'Quick');
assert.deepEqual(timing(dual,{...quick,start:930}),{minutes:30,full:1,partial:0});
eq(costs(dual,{...quick,start:930}).cycle[0],7.875);
assert.equal(overlap(1380,420,1380,360),420);
assert.equal(overlap(0,480,1380,360),360);
assert.equal(overlap(1380,120,0,120),60);
assert.throws(()=>overlap(0,1,300,300));
let seed=179;const rand=()=>seed=seed*16807%2147483647;
for(let i=0;i<2000;i++){
 const a=rand()%1440,b=1+rand()%1440,x=rand()%1440,y=(x+1+rand()%1439)%1440;
 let actual=0;
 for(let n=a;n<a+b;n++){
   const m=n%1440;
   if(x<y?m>=x&&m<y:m>=x||m<y)actual++;
 }
 assert.equal(overlap(a,b,x,y),actual);
}
console.log('2,000 tariff comparisons plus cost, capacity, and boundary tests passed');
