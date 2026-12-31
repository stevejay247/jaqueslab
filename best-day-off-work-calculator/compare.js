const DaysOff = (() => {
  const day = (year,month,date) => Date.UTC(year,month-1,date)/86400000;
  const weekday = d => (d+3)%7;
  const iso = d => new Date(d*86400000).toISOString().slice(0,10);
  // Gregorian Easter (Meeus/Jones/Butcher).
  function easter(y) {
    const a=y%19,b=Math.floor(y/100),c=y%100;
    const h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30;
    const l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7;
    const n=h+l-7*Math.floor((a+11*h+22*l)/451)+114;
    return day(y,Math.floor(n/31),n%31+1);
  }
  function project(y,region) {
    const dates=new Set();
    function fixed(month,date) {
      let d=day(y,month,date);
      while(weekday(d)>4 || dates.has(d)) d++;
      dates.add(d);
    }
    const first=m=>day(y,m,1)+(7-weekday(day(y,m,1)))%7;
    const last=m=>day(y,m+1,0)-weekday(day(y,m+1,0));
    const scot=region==='scotland';
    fixed(1,1);
    if(scot) {fixed(1,2);fixed(11,30);}
    if(region==='northern-ireland'){fixed(3,17);fixed(7,12);}
    dates.add(easter(y)-2);
    if(!scot) dates.add(easter(y)+1);
    dates.add(first(5)); dates.add(last(5)); dates.add(scot?first(8):last(8));
    fixed(12,25); fixed(12,26);
    return [...dates].sort((a,b)=>a-b).map(iso);
  }
  function calendar(y,region,data) {
    const dates=data?.[region]?.events?.map(e=>e.date).filter(s=>s.startsWith(y+'-')) || [];
    const estimated=!dates.some(s=>s.startsWith(y+'-12-')) || dates.length<7;
    return {y,estimated,dates:new Set((estimated?project(y,region):dates).map(s=>Date.parse(s+'T00:00:00Z')/86400000))};
  }
  function patterns(days) {
    const result=[];
    for(let mask=1;mask<32;mask++){
      const off=[0,1,2,3,4].filter(i=>mask&(1<<i));
      if(off.length===5-days) result.push(off);
    }
    return result;
  }
  function yearStats(off,cal,opts) {
    const {y,dates}=cal;
    const {policy,hours,allowance}=opts;
    let work=0,closed=0,rest=0,weekends=0,longest=0,run=0,streak=0,maxWork=0,first=0;
    const begin=day(y,1,1),end=day(y+1,1,1);
    for(let d=begin;d<end;d++){
      const w=weekday(d),scheduled=w<5&&!off.includes(w);
      const holiday=dates.has(d);
      if(holiday&&!scheduled) rest++;
      const closure=holiday&&scheduled&&policy!=='work';
      if(closure) closed++;
      if(scheduled&&!closure){
        work++; run=0; maxWork=Math.max(maxWork,++streak);
      } else {
        streak=0; run++;
        if(run>longest){longest=run;first=d-run+1;}
        // Count once, on Sunday if Friday was free, otherwise on Monday.
        if((w===6&&run>=3)||(w===0&&run===3)) weekends++;
      }
    }
    const balance=policy==='pool'?allowance-closed*hours:policy==='lieu'?rest*hours:0;
    return {y,work,closed,rest,weekends,longest,first,maxWork,balance,free:end-begin-work};
  }
  function compare(cals,opts){
    const rows=patterns(opts.days).map(off=>{
      const years=cals.map(c=>yearStats(off,c,opts));
      const total=k=>years.reduce((n,a)=>n+a[k],0);
      const max=k=>Math.max(...years.map(a=>a[k]));
      return {off,years,work:total('work'),free:total('free'),closed:total('closed'),balance:total('balance'),
        weekends:total('weekends'),longest:max('longest'),maxWork:max('maxWork')};
    });
    const score=r=>opts.goal==='maxWork'?-r.maxWork:r[opts.goal];
    rows.sort((a,b)=>score(b)-score(a));
    for(const r of rows) r.best=Math.abs(score(r)-score(rows[0]))<1e-7;
    return rows;
  }
  return {compare,patterns,calendar,project,iso};
})();
if(typeof module!=='undefined')module.exports=DaysOff;
