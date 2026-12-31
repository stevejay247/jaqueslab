// Calendar days, independent of device time zone and daylight saving.
const day = s => Date.parse(s+'T00:00:00Z')/86400000;
const iso = d => new Date(d*86400000).toISOString().slice(0,10);
const weekday = d => (d+3)%7; // Monday = 0
const cycle = (d,p) => ((d-p.anchor)%p.pattern.length+p.pattern.length)%p.pattern.length;
function leaveYear(d,p){
  const date=iso(d);
  return Number(date.slice(0,4))-(date.slice(5)<p.renew);
}
function makeDays(start,end,people,avoid,required){
  return Array.from({length:end-start+1},(_,i)=>{
    const d=start+i;
    const scheduled=people.map(p=>p.pattern[cycle(d,p)]==='1');
    const work=people.map((p,i)=>scheduled[i] && !p.holidays.has(d));
    // Only credit a holiday when it replaces a scheduled shift.
    const saved=people.map((p,i)=>scheduled[i] && p.holidays.has(d));
    const year=people.map(p=>leaveYear(d,p)-leaveYear(start,p));
    return {d,work,saved,year,busy:work.some(Boolean),blocked:avoid.has(d),must:required.has(d)};
  });
}
function budget(d,p){return d.year.map((y,i)=>p[i].limits[y]);}
function spend(date,spent,prev){
  return date.work.map((w,i)=>(prev && prev.year[i]===date.year[i]?spent[i]:0)+Number(w));
}
function within(cost,cap){return cost.every((v,i)=>v<=cap[i]);}
const sum=a=>a.reduce((x,y)=>x+y,0);
function single(days,people,mode){
  const required=days.filter(d=>d.must);
  let best=null;
  for(let i=0;i<days.length;i++){
    if(required.length && days[i].d>required[0].d)break;
    let paid=0,cost=[];
    for(let j=i;j<days.length&&!days[j].blocked;j++){
      const x=days[j],len=j-i+1;
      cost=spend(x,cost,j===i?null:days[j-1]);
      if(!within(cost,budget(x,people))) break;
      paid+=sum(x.work);
      if(required.length && x.d<required.at(-1).d)continue;
      if(mode==='fortnight'&&len!==14)continue;
      if(!best||len>best.len||(len===best.len&&paid<best.paid))best={len,paid,ranges:[[days[i].d,x.d]]};
    }
  }
  return best?.ranges||null;
}
// Each break covers consecutive work dates with all adjoining shared rest days.
// Leave at least one working or excluded date between breaks. At each boundary
// retain the best result per pair of current-year balances, dropping expired years.
function optimise(days,people,mode){
  if(days.some(x=>x.must&&x.blocked))return null;
  if(mode==='longest'||mode==='fortnight')return single(days,people,mode);
  const n=days.length, states=Array.from({length:n+1},()=>new Map());
  function keep(index,cost,score,prev,range){
    const active=cost.map((v,i)=>index<n&&index>0&&days[index].year[i]===days[index-1].year[i]?v:0);
    const key=active[0]*1000+(active[1]||0);
    if((states[index].get(key)?.score??-Infinity)<score)
      states[index].set(key,{cost:active,score,prev,range});
  }
  keep(0,people.map(()=>0),0,null,null);
  for(let i=0;i<n;i++){
    if(!states[i].size)continue;
    const choices=[];
    let paid=0,sat=false,forced=false,bankDays=0,optional=false;
    for(let j=i;j<n&&!days[j].blocked;j++){
      const x=days[j],next=days[j+1];
      paid+=sum(x.work);forced ||= x.must;
      if(x.saved.some(Boolean))bankDays++;
      if(x.busy&&!x.must)optional=true;
      if(weekday(x.d)===6&&j>i)sat=true;
      if(next&&!next.blocked&&!next.busy)continue;
      if(next?.must)continue;
      const len=j-i+1,weekend=sat&&len>=3;
      if(!forced && (!paid||len<3||(mode==='weekends'&&!weekend)))continue;
      // A required date can stand alone, but never pad it with unrelated leave.
      if(mode==='bank'&&!bankDays&&(!forced||optional))continue;
      // A year has at most 366 dates and 732 person-days. Prefer holiday coverage,
      // then total time off, lower leave cost and, for ties, more even breaks.
      const score=mode==='bank'
        ? (bankDays*1000000+len*1000-paid)*1000000-paid*paid
        : (mode==='weekends'&&weekend?1000000:0)+len*1000-paid;
      choices.push({j,score,range:[days[i].d,x.d]});
    }
    let skip=i;
    while(skip<n&&!days[skip].busy&&!days[skip].blocked&&!days[skip].must)skip++;
    for(const state of states[i].values()){
      if(!days[skip]?.must)keep(Math.min(skip+1,n),state.cost.map((v,k)=>days[i].year[k]===days[skip]?.year[k]?v:0),state.score,state,null);
      let cost=state.cost,at=0;
      for(let j=i;at<choices.length;j++){
        const x=days[j];
        cost=spend(x,cost,j===i?x:days[j-1]);
        if(!within(cost,budget(x,people)))break;
        if(j!==choices[at].j)continue;
        const choice=choices[at++];
        const remaining=cost.map((v,k)=>x.year[k]===days[j+1]?.year[k]?v:0);
        keep(Math.min(n,j+2),remaining,state.score+choice.score,state,choice.range);
      }
    }
    states[i].clear();
  }
  let state=states[n].get(0);
  if(!state)return null;
  const ranges=[];
  for(;state;state=state.prev)if(state.range)ranges.push(state.range);
  return ranges.reverse();
}
if(typeof module!=='undefined')module.exports={day,iso,weekday,leaveYear,makeDays,optimise};
