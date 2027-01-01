(() => {
  const el=id=>document.getElementById(id);
  const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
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
    lieu:'You get scheduled bank holidays off and one average working day in credit for each holiday on a rest day.',
    work:'Your normal pattern continues through bank holidays without a closure or extra credit.'
  };
  let data,live=false,selected='';
  const form=el('settings');
  const list=items=>new Intl.ListFormat('en-GB',{style:'long'}).format(items.map(i=>names[i]));
  const duration=m=>m===0?'0h':(Math.floor(m/60)?Math.floor(m/60)+'h':'')+(m%60?' '+m%60+'m':'');
  const money=n=>Math.abs(n).toLocaleString('en-GB',{style:'currency',currency:'GBP'});
  const signed=(v,format)=>Math.abs(v)<1e-8?'No change':(v>0?'+':'−')+format(Math.abs(v));
  const days=names.map((name,i)=>{
    const row=document.createElement('div');
    row.className='day';
    row.innerHTML='<label><input type="checkbox" class="working" '+(i<5?'checked':'')+' aria-label="Work '+name+'">'+name.slice(0,3)+'</label>'+
      '<input type="number" min="0" max="24" required value="7" aria-label="'+name+' hours">'+
      '<input type="number" min="0" max="59" required value="30" aria-label="'+name+' minutes">'+
      '<input type="checkbox" aria-label="Keep '+name+' fixed">';
    el('week').append(row);
    return [...row.querySelectorAll('input')];
  });
  const choices=names.map(name=>{
    const label=document.createElement('label');
    const box=document.createElement('input');
    box.type='checkbox';
    label.append(box,name);
    el('dayChoices').append(label);
    return box;
  });
  let keep=true;
  const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([title,...cells])=>'<tr><th scope="row">'+title+'</th>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const goals={weekends:'Long weekends',full:'Full weekends',onDuty:'Bank holidays on workdays',longest:'Longest break (days)',free:'Days off before booking leave',maxWork:'Longest work run (days)',balance:'Leave left (hours)',minutes:'Weekly paid hours',work:'Workdays'};
  function focusPlan(){el('result').focus();el('result').scrollIntoView();}
  function render(){
    const currentWeek=days.map(([on,h,m,fixed])=>{
      h.disabled=m.disabled=fixed.disabled=!on.checked;
      return on.checked?h.valueAsNumber*60+m.valueAsNumber:0;
    });
    const count=days.filter(([on])=>on.checked).length;
    const fixed=days.flatMap(([on,h,m,lock],i)=>on.checked&&lock.checked?[i]:[]);
    const sum=currentWeek.reduce((a,b)=>a+b,0);
    const aim=el('aim').value,swap=aim==='swap',both=!swap&&el('hoursMode').value==='both';
    const compress=both?keep:el('hoursMode').value==='keep';
    el('total').textContent=Number.isFinite(sum)?count+(count===1?' day · ':' days · ')+duration(sum)+' per week ('+fmt(sum/60)+' hours)':'Enter hours and minutes for each working day.';
    el('targetWrap').hidden=aim!=='reduce';
    if(el('target').options.length!==Math.max(0,count-1)){
      const previousTarget=Number(el('target').value);
      el('target').replaceChildren();
      for(let n=count-1;n>0;n--)el('target').add(new Option(n+' '+(n===1?'day':'days'),n));
      if(previousTarget>0&&previousTarget<count)el('target').value=previousTarget;
    }
    const target=swap?count:aim==='one'?count-1:Number(el('target').value);
    const single=!swap&&count>=2&&target===count-1;
    const picker=el('dayOff');
    el('dayWrap').hidden=picker.disabled=!single;
    const available=days.flatMap(([on],i)=>on.checked&&!fixed.includes(i)?[i]:[]);
    if(picker.dataset.days!==available.join(',')){
      const previous=picker.value;
      picker.length=1;
      for(const i of available)picker.add(new Option(names[i],i));
      picker.dataset.days=available.join(',');
      picker.value=available.some(i=>String(i)===previous)?previous:'';
    }
    const needed=count-target;
    const multi=!swap&&target>0&&needed>1;
    el('multiDays').hidden=!multi;
    if(multi&&picker.value!=='')choices[Number(picker.value)].checked=true;
    if(!single)picker.value='';
    const picked=[];
    choices.forEach((box,i)=>{
      box.parentElement.hidden=!available.includes(i);
      if(!multi||!available.includes(i)||picked.length>=needed)box.checked=false;
      if(box.checked)picked.push(i);
    });
    for(const box of choices)box.disabled=!multi||box.parentElement.hidden||(!box.checked&&picked.length===needed);
    el('pickHelp').textContent='Choose '+needed+' days off. The calculator will suggest any you leave open.';
    el('clearDays').hidden=!picked.length;
    el('pickStatus').textContent=picked.length+' of '+needed+' selected.';

    el('scopeWrap').hidden=!swap;
    if(count>5)el('scope').value='7';
    el('scope').options[0].disabled=count>5;
    el('hoursWrap').hidden=swap;
    el('tabs').hidden=!both;
    for(const id of ['keep','drop'])el(id).setAttribute('aria-pressed',String(keep===(id==='keep')));
    el('rule').textContent=swap?'Days you keep retain their hours. Hours from days you swap move to the new days in Monday-to-Sunday order.':both?'Switch between keeping and dropping hours in the results.':compress?'Your weekly hours are shared as evenly as possible across the remaining days, to the minute.':'Only the hours on the days you remove are lost. Your other days stay the same.';
    const policy=el('policy').value,pool=policy==='pool',flexible=pool||policy==='lieu';
    el('pool').hidden=el('allowance').disabled=el('nextAllowance').disabled=!pool;
    el('policyNote').textContent=notes[policy]+(!flexible?' To compare leave hours, choose a deduction or time back.':'');
    goals.balance=pool?'Leave left (hours)':'Lieu credit (hours)';
    const leave=el('goal').querySelector('[value=balance]');
    leave.disabled=!flexible;
    leave.textContent=policy==='lieu'?'Most hours back in lieu':'Most leave hours left';
    if(!flexible&&el('goal').value==='balance')el('goal').value='weekends';
    const fail=message=>{
      el('warning').textContent=message;
      el('output').hidden=el('ranking').hidden=true;
      if(both)el('output').hidden=false;
      for(const node of el('output').children)if(node.id!=='tabs')node.hidden=true;
    };
    if(!count||(!swap&&count<2))return fail('Tick at least two working days to take a day off.');
    if(!form.checkValidity())return fail(pool&&!el('allowance').validity.valid?'Enter your current annual leave allowance in hours.':'Check the hours, minutes, and pay fields. Use whole hours and minutes, and up to two decimal places for pay.');
    const bad=days.findIndex(([on],i)=>on.checked&&(currentWeek[i]<1||currentWeek[i]>1440));
    if(bad!==-1)return fail('Enter between 1 minute and 24 hours for '+names[bad]+', or untick that day.');
    if(fixed.length>target)return fail('You’ve fixed more days than you want to work. Untick a fixed day or change your aim.');
    if(!data)return fail('Loading holiday dates…');
    const goal=el('goal').value,period=el('period').value;
    const years=period==='all'?Array.from({length:5},(_,i)=>base+i):[Number(period)];
    const cals=years.map(y=>DaysOff.calendar(y,el('region').value,data));
    const estimates=cals.filter(c=>c.estimated).map(c=>c.y);
    const range=years.length>1?base+'–'+(base+4):period;
    const opt={days:target,seven:el('scope').value==='7',keep:compress,swap,policy,goal,fixed,allowance:el('allowance').valueAsNumber,nextAllowance:el('nextAllowance').value===''?null:el('nextAllowance').valueAsNumber};
    const {before,rows}=DaysOff.propose(cals,currentWeek,opt);
    if(!rows.length)return fail(swap?'Your fixed days fall outside this working week. Try “Any of seven days”.':'The new week would need more than 24 hours in a day. Drop hours or work more days.');
    el('warning').textContent='';
    for(const node of el('output').children)if(node.id!=='tabs')node.hidden=false;
    el('output').hidden=el('ranking').hidden=false;
    el('source').textContent=(live?'GOV.UK calendar':'Saved GOV.UK calendar')+(estimates.length?' · Estimated years '+estimates.join(', ')+'.':' · Published dates for '+range+'.');
    const rate=el('rate').value===''?null:el('rate').valueAsNumber;
    const pay=m=>DaysOff.pay(m,rate);
    const matches=rows.filter(r=>r.best).length;
    const title=r=>swap?(r.removed.length?list(r.off)+' off':'Keep your current days'):list(r.removed)+' off';
    const score=r=>goal==='minutes'?duration(r.minutes):fmt(r[goal]);
    el('patternCount').textContent=rows.length===1?'One possible pattern':rows.length+' possible patterns';
    el('options').innerHTML=rows.map(r=>'<button type="button" class="option"><strong>'+(r.best?'★ ':'')+title(r)+'</strong><span>'+goals[goal]+' · '+score(r)+'</span><span>'+duration(r.minutes)+' a week'+(rate===null?'':' · '+money(pay(r.minutes)[2])+' a year')+'</span></button>').join('');
    function display(r){
      selected=r.off.join(',');
      const badge=rows.length===1?'Only available pattern':!r.best?'Selected pattern':matches===1?'Best match':'Joint best · '+matches+' patterns';
      const tiedDays=rows.filter(other=>other.best&&other!==r).map(other=>other.removed[0]);
      const tieNote=!swap&&target===count-1?list(tiedDays)+(tiedDays.length===1?' gives':' give')+' you the same result.':'Other starred patterns give the same result for this priority.';
      const note=swap&&!r.removed.length?'This is your current working week.':r.best&&matches>1?tieNote:!r.best?'Top choice for this priority: '+title(rows[0])+'.':'';
      el('headline').innerHTML='<small>'+badge+' · '+range+(estimates.length?' · Includes estimates':'')+'</small><h2>'+title(r)+'</h2><p>'+goals[goal]+' · '+score(before)+' → '+score(r)+'. '+note+'</p>';
      const timeCell=n=>n?duration(n):'Off';
      el('changes').innerHTML=table(['Your week','Now','Proposed'],[
        ...names.map((name,i)=>[name,timeCell(currentWeek[i]),timeCell(r.week[i])]),
        ['Paid time',duration(sum),duration(r.minutes)],['Workdays',count,target]])+
        '<p>Weekly hours · <b>'+signed(r.minutes-sum,duration)+'</b></p>';
      if(rate===null)el('salary').innerHTML='<h3>Gross pay</h3><p>Enter your hourly wage in step 1 to see weekly, monthly, and annual pay.</p>';
      else{
        const a=pay(sum),b=pay(r.minutes);
        el('salary').innerHTML='<h3>Gross pay at '+money(rate)+'/hour</h3>'+table(['Period','Now','Proposed','Change'],['Week','Month','Year'].map((name,i)=>[name,money(a[i]),money(b[i]),signed(b[i]-a[i],money)]))+'<p>Before deductions, assuming 52 paid weeks at the same hourly rate. Monthly figures are averages.</p>';
      }
      if(both&&compress){
        const lost=r.removed.reduce((n,i)=>n+currentWeek[i],0);
        el('salary').insertAdjacentHTML('beforeend','<p>Dropping the hours instead would mean <b>'+duration(lost)+' less per week</b>'+(rate===null?'':' and <b>'+money(pay(lost)[2])+' less gross pay per year</b>')+'.</p>');
      }
      const metrics=['work','free','full','weekends','longest','maxWork','onDuty'];
      if(flexible)metrics.push('balance');
      el('figures').innerHTML='<h3>Time off · '+range+'</h3>'+table(['Measure','Now','Proposed','Change'],metrics.map(k=>[goals[k],fmt(before[k]),fmt(r[k]),signed(r[k]-before[k],fmt)]));
      el('insight').textContent='Leave you still have to book is excluded. '+(pool?'Each closure uses the hours scheduled on that day. ':'')+(r.years.some(a=>a.balance<0)?'Your proposed allowance falls short in at least one year. Check with HR.':'');
      el('breakdown').innerHTML=r.years.map((a,i)=>'<p><b>'+a.y+(cals[i].estimated?' (estimate)':'')+'</b> · '+a.work+' workdays · '+a.free+' days off · '+a.full+' full weekends · '+a.weekends+' long weekends<br>Longest break: '+date(a.first)+' to '+date(a.first+a.longest-1)+' ('+a.longest+' days)'+(flexible?'<br>'+goals.balance+' · '+fmt(a.balance):'')+'</p>').join('');
      el('dates').innerHTML=cals.map(c=>'<p><b>'+c.y+(c.estimated?' (estimate)':'')+'</b><br>'+[...c.dates].map(d=>date(d)+' · '+(!r.week[(d+3)%7]?'Already off':policy==='work'?'Working':'Closure')).join('<br>')+'</p>').join('');
      el('options').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',rows[i]===r));
    }
    el('options').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
      if(single)picker.value=String(rows[i].removed[0]);
      if(multi){
        choices.forEach((box,d)=>box.checked=rows[i].removed.includes(d));
        render();
      }else display(rows[i]);
      focusPlan();
    });
    const choice=single
      ?rows.find(r=>String(r.removed[0])===picker.value)
      :multi?rows.find(r=>picked.every(i=>r.removed.includes(i)))
      :rows.find(r=>r.off.join(',')===selected);
    if(multi&&choice){
      const suggested=choice.removed.filter(i=>!picked.includes(i));
      el('pickStatus').textContent+=suggested.length?' Suggested for you · '+list(suggested)+'.':' Untick a day to change it.';
    }
    display(choice||rows[0]);
  }
  el('clearDays').onclick=()=>{
    choices.forEach(box=>box.checked=false);
    render();
    choices.find(box=>!box.disabled)?.focus();
  };
  form.oninput=e=>{
    if(e.target.id!=='rate')selected='';
    if(e.target.id==='aim'&&days.slice(5).some(([on])=>on.checked))el('scope').value='7';
    render();
  };
  form.onsubmit=e=>{e.preventDefault();focusPlan();};
  for(const id of ['keep','drop'])el(id).onclick=()=>{keep=id==='keep';render();};
  function reset(){
    form.reset();el('period').value=base;selected='';keep=true;el('target').replaceChildren();
  }
  el('resetPlan').onclick=()=>{reset();render();};
  el('example').onclick=()=>{
    reset();
    for(const [on,h,m] of days)if(on.checked){h.value=5;m.value=27;}
    el('hoursMode').value='both';el('goal').value='free';
    render();form.scrollIntoView();
  };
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
