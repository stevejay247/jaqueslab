const assert=require('node:assert/strict');
const {day,weekday,makeDays,optimise}=require('../annual-leave-maximiser/engine.js');
function score(days,range,mode,ps){
 if(!range)return -Infinity;
 const dates=new Set(range.flatMap(([s,e])=>Array.from({length:e-s+1},(_,i)=>s+i)));
 const balances=ps.map(p=>[...p.limits]);
 let total=0;
 for(const d of days){
   if(d.must&&!dates.has(d.d)||dates.has(d.d)&&d.blocked)return -Infinity;
   if(dates.has(d.d))for(let i=0;i<ps.length;i++)if(d.work[i]&&--balances[i][d.year[i]]<0)return -Infinity;
 }
 for(const [s,e] of range){
   const ds=days.filter(x=>x.d>=s&&x.d<=e);
   const leave=ds.reduce((a,x)=>a+x.work.filter(Boolean).length,0);
   const weekend=ds.length>=3&&ds.slice(1).some(x=>weekday(x.d)===6);
   if(!ds.some(x=>x.must)&&(!leave||ds.length<3||mode==='weekends'&&!weekend))return -Infinity;
   total+=1000*ds.length-leave+(weekend&&mode==='weekends'?1e6:0)
 }
 return total
}
let seed=23456;function rnd(n){seed=seed*16807%2147483647;return seed%n}
for(let t=0;t<500;t++){
 const a=day('2027-03-27'),b=a+9;
 const people=Array.from({length:1+rnd(2)},()=>({pattern:['1111100','1100','0111001','11110000'][rnd(4)],anchor:a+rnd(6),holidays:new Set([a+rnd(10)]),renew:['04-01','01-01','03-30'][rnd(3)],limits:[rnd(5),rnd(5)]}));
 const ds=makeDays(a,b,people,new Set([a+rnd(13)]),new Set([a+rnd(22)]));
 for(const mode of ['total','weekends']){
 let best=-Infinity;
 const choices=ds.filter(d=>!d.blocked&&d.busy);
 for(let m=0;m<2**choices.length;m++){
  const selected=new Set(choices.filter((x,i)=>m&(1<<i)));
  let ranges=[];
  for(const x of ds){
    if(x.blocked||x.busy&&!selected.has(x))continue;
    if(ranges.at(-1)?.[1]===x.d-1)ranges.at(-1)[1]=x.d;
    else ranges.push([x.d,x.d]);
  }
  ranges=ranges.filter(([s,e])=>ds.some(x=>x.d>=s&&x.d<=e&&(x.busy||x.must)));
  best=Math.max(best,score(ds,ranges,mode,people))
 }
 const solution=optimise(ds,people,mode);
 if(score(ds,solution,mode,people)!==best)console.log(people,solution,ds.map(x=>[x.d,x.work,x.year,x.must,x.blocked]));
 assert.equal(score(ds,solution,mode,people),best,'case '+t+' '+mode);
 }
}
console.log('1000 exhaustive comparisons passed')
