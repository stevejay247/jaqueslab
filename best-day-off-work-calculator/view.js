(() => {
  const el=id=>document.getElementById(id);
  const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const label=r=>r.off.map(i=>names[i]).join(' and ');
  const short=r=>r.off.map(i=>names[i].slice(0,3)).join(' + ');
  const fmt=n=>Number(n.toFixed(2)).toLocaleString('en-GB');
  const date=d=>new Date(d*86400000).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
  const now=new Date().toLocaleDateString('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit'}).split('/');
  const current=Number(now[1]),base=current+(Number(now[0])>=10?1:0);
  for(let i=current;i<base+5;i++)el('period').add(new Option(i,i));
  el('period').add(new Option(base+'–'+(base+4)+' (five years)','all'));
  el('period').value=base;
  const notes={
    extra:'A holiday replaces a scheduled workday. There’s no extra credit if you’re already off.',
    pool:'Each closure uses a full scheduled day from your annual hours. A holiday on a rest day costs nothing.',
    lieu:'You get scheduled bank holidays off and one full working day in credit for each holiday on a rest day.',
    work:'Your normal pattern continues through bank holidays without a closure or extra credit.'
  };
  let data,live=false,selected='';
  function focusPlan(){el('result').focus();el('result').scrollIntoView();}
  function render(){
    const days=Number(el('pattern').value[0]), hours=el('hours').valueAsNumber/days;
    const policy=el('policy').value, pool=policy==='pool', flexible=pool||policy==='lieu';
    el('pool').hidden=el('allowance').disabled=!pool;
    el('allowance').required=pool;
    el('policyNote').textContent=notes[policy];
    el('goal').options[4].disabled=!flexible;
    if(!flexible&&el('goal').value==='balance')el('goal').value='weekends';
    el('hours').max=days*24;
    el('daily').textContent=hours>0&&hours<=24?fmt(hours)+' paid hours per working day, split equally.':'Enter weekly hours for '+days+' equal days.';
    el('output').hidden=el('ranking').hidden=true;
    if(!el('settings').checkValidity()){
      el('headline').textContent=el('hours').validity.valid?'Enter your agreed annual allowance in hours.':'Check your weekly hours. Each day must be more than zero and at most 24 hours.';
      return;
    }
    if(!data)return;
    const allowance=el('allowance').valueAsNumber;
    const goal=el('goal').value,period=el('period').value;
    const years=period==='all'?Array.from({length:5},(_,i)=>base+i):[Number(period)];
    const cals=years.map(y=>DaysOff.calendar(y,el('region').value,data));
    const estimates=cals.filter(c=>c.estimated).map(c=>c.y);
    const range=years.length>1?base+'–'+(base+4):period;
    el('source').textContent=(live?'GOV.UK calendar':data?.[el('region').value]?'Saved GOV.UK calendar':'Official dates unavailable')+(estimates.length?' · Estimated years: '+estimates.join(', ')+'. Check dates before making plans.':' · Published dates for '+range+'.');
    const rows=DaysOff.compare(cals,{days,hours,policy,goal,allowance});
    const best=rows.filter(r=>r.best);
    const balanceLabel=pool?'Leave left':'Lieu credit';
    const metric={weekends:'long weekends',free:'fixed days off',longest:'days off in a row',maxWork:'days at work in a row at most',balance:'flexible hours'}[goal];
    const stats=r=>[[r.work,'Workdays'],[r.free,'Fixed days off'],[r.weekends,'Long weekends'],[r.longest,'Longest break (days)'],[r.maxWork,'Work run (days)'],flexible?[fmt(r.balance)+' h',balanceLabel]:[r.closed,'Closures on workdays']];
    el('output').hidden=el('ranking').hidden=false;
    el('options').innerHTML=rows.map(r=>'<button type="button" class="option"><strong>'+(r.best?'★ ':'')+short(r)+' off</strong>'+stats(r).map(([n,t])=>'<span>'+n+'<small>'+t+'</small></span>').join('')+'</button>').join('');
    el('accounting').textContent='Workdays are counted before booking optional leave. '+(flexible?'Hours are summed across the selected years. Negative hours mean closures exceed the allowance. ':'')+'Work run means the most consecutive days worked.';
    function display(r){
      selected=short(r);
      const heading=best.length===rows.length?'All patterns tie':best.length>1?'Joint best · '+best.length+' patterns':'Best match';
      el('headline').innerHTML='<small>'+range+(estimates.length?' · Includes estimates':'')+' · '+(r.best?heading:'Selected pattern')+'</small><h2>'+label(r)+' off</h2><p>'+fmt(r[goal])+' '+metric+'. '+(r.best?(best.length>1?(best.length===rows.length?'Every pattern gives the same result for this priority.':'Joint winners: '+best.map(short).join(' / ')+'.'):'This pattern ranks first for your priority.'):'Top score: '+fmt(best[0][goal])+' ('+short(best[0])+' off).')+'</p>';
      el('strip').innerHTML=names.map((name,i)=>{
        const off=i>4||r.off.includes(i);
        return '<span class="'+(off?'off':'')+'">'+name.slice(0,3)+'<b>'+(off?'Off':'Work')+'</b></span>';
      }).join('');
      el('figures').innerHTML=stats(r).map(([n,t])=>'<div><strong>'+n+'</strong>'+t+'</div>').join('');
      const rest=r.years.reduce((sum,a)=>sum+a.rest,0);
      el('insight').textContent=policy==='work'?'Bank holidays have no effect on this pattern.':r.closed+' bank holidays replace working days. '+rest+' fall on days you already have off.'+(pool?' Closures use '+fmt(r.closed*hours)+' hours.':'')+(r.years.some(a=>a.balance<0)?' Your allowance falls short in at least one year. Check with HR.':'');
      el('breakdown').innerHTML='<b>'+short(r)+' off · '+fmt(hours)+' hours per day</b>'+r.years.map((a,i)=>'<p><b>'+a.y+(cals[i].estimated?' (estimate)':'')+'</b> · '+a.work+' workdays · '+a.free+' days off · '+a.weekends+' long weekends<br>Longest break: '+date(a.first)+' to '+date(a.first+a.longest-1)+' ('+a.longest+' days)'+(flexible?'<br>'+balanceLabel+': '+fmt(a.balance)+' hours':'')+'</p>').join('');
      el('dates').innerHTML='<b>'+label(r)+' off</b>'+cals.map(c=>'<p><b>'+c.y+(c.estimated?' (estimate)':'')+'</b><br>'+[...c.dates].map(d=>date(d)+' · '+(r.off.includes((d+3)%7)||(d+3)%7>=5?'Already off':policy==='work'?'Working':'Closure')).join('<br>')+'</p>').join('');
      el('options').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',rows[i]===r));
    }
    el('options').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{display(rows[i]);focusPlan();});
    display(rows.find(r=>short(r)===selected)||best[0]);
  }
  el('settings').oninput=e=>{
    selected='';
    if(e.target===el('pattern'))el('hours').value=({'3':22.5,'4':30,'3c':37.5,'4c':37.5})[e.target.value];
    render();
  };
  el('settings').onsubmit=e=>{e.preventDefault();focusPlan();};
  el('resetPlan').onclick=()=>{selected='';el('settings').reset();el('period').value=base;render();};
  async function read(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
    try{
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error();
      const json=await response.json();
      for(const region of ['england-and-wales','scotland','northern-ireland']){
        if(!Array.isArray(json[region]?.events)||!json[region].events.length)throw Error();
      }
      return json;
    }finally{clearTimeout(timer);}
  }
  render();
  read('holidays.json').then(json=>{if(!live){data=json;render();}}).catch(()=>{if(!data){data={};render();}});
  read('https://www.gov.uk/bank-holidays.json').then(json=>{
    live=true;
    const old=data;
    data=json;
    if(!old||JSON.stringify(old)!==JSON.stringify(json))render();
    else el('source').textContent=el('source').textContent.replace('Saved GOV.UK','GOV.UK');
  }).catch(()=>{});
})();
