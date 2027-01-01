(()=>{
'use strict';
const el=id=>document.getElementById(id), form=el('leave'),result=el('result');
const fields=(p,s)=>[...p.querySelectorAll(s)];
const value=id=>el(id).value;
const read=id=>day(value(id));
const format=(d,options={day:'numeric',month:'short',year:'numeric'})=>new Date(d*86400000).toLocaleDateString('en-GB',{timeZone:'UTC',...options});
const pad=n=>String(n).padStart(2,'0');
const ukToday=()=>day(new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/London'}));
const today=ukToday(),first=today+1;
const year=Number(iso(first).slice(0,4));
const month=d=>day(iso(d).slice(0,7)+'-01');
const interval=(s,e)=>Array.from({length:e-s+1},(_,i)=>s+i);
const label=(s,e)=>format(s)+(s===e?'':' – '+format(e));
const profiles=[],edit=new Map();
let data,last,view,current,worker;
function fail(msg){
  el('error').textContent=msg;el('error').focus();
}
function reset(){
  if(worker){worker.terminate();worker=null;}
  el('go').textContent='Find my best dates →';
  result.hidden=true;el('error').textContent='';
}
function reveal(node,on){
  node.hidden=!on;
  fields(node,'input,select').forEach(f=>f.disabled=!on);
}
function selectYear(y){
  el('from').value=iso(Math.max(day(y+'-01-01'),first));
  el('to').value=y+'-12-31';
  sync();
}
function sync(){
  reset();
  const a=read('from'),b=read('to');
  profiles.forEach((p,i)=>{
    const f=s=>p.querySelector('.'+s);
    const enabled=i<Number(value('party'));
    reveal(p,enabled);
    if(!enabled)return;
    const mode=f('pattern').value;
    reveal(f('week'),mode==='week');
    reveal(f('rotation'),mode!=='week');
    reveal(f('custom'),mode==='custom');
    const m=Number(f('month').value);
    f('renew').max=new Date(Date.UTC(2025,m,0)).getUTCDate();
    const renew=pad(m)+'-'+pad(f('renew').value);
    reveal(f('next'),Number.isFinite(a+b)&&leaveYear(a,{renew})!==leaveYear(b,{renew}));
    if(!data)return;
    const events=data[f('region').value].events.filter(e=>day(e.date)>=Math.max(a,first)&&day(e.date)<=b);
    f('holidays').replaceChildren();
    for(const e of events){
      const l=document.createElement('label'),box=document.createElement('input');
      l.className='inline';box.type='checkbox';box.value=e.date;
      box.checked=p.overrides.get(e.date)??f('bank').checked;
      box.onchange=()=>p.overrides.set(e.date,box.checked);
      l.append(box,format(day(e.date))+' · '+e.title);f('holidays').append(l);
    }
    if(!events.length)f('holidays').textContent='No bank holidays in this period.';
  });
}
function profile(i){
  const p=el('profile').content.firstElementChild.cloneNode(true);
  profiles.push(p);el('people').append(p);
  p.overrides=new Map();
  const f=s=>p.querySelector('.'+s);
  p.querySelector('legend').textContent=i?'Person 2':'You';
  f('week').innerHTML=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((name,j)=>'<label><input type="checkbox" '+(j<5?'checked':'')+'><span>'+name+'</span></label>').join('');
  f('month').innerHTML=interval(1,12).map(n=>'<option value="'+n+'">'+format(day('2025-'+pad(n)+'-01'),{month:'long'})+'</option>').join('');
  f('anchor').value=iso(today);
  for(const name of ['region','bank'])f(name).onchange=()=>{p.overrides.clear();sync();};
  f('allow').onchange=()=>{f('balance').value=f('allow').value;f('next input').value=f('allow').value;};
  for(const name of ['month','renew','pattern'])f(name).onchange=sync;
}
function addRange(type='avoid',s='',e=''){
  reset();
  const row=document.createElement('div');row.className='range';
  row.innerHTML='<label>Preference<select><option value="avoid">Avoid</option><option value="must">Must include</option><option value="school">School holiday</option></select></label><label>First day<input type="date" required></label><label>Last day<input type="date" required></label><button type="button" class="quiet">Remove</button>';
  el('ranges').append(row);row.querySelector('select').value=type;
  const [a,b]=fields(row,'input');a.value=s;b.value=e;
  a.onchange=()=>{if(!b.value)b.value=a.value;};
  row.querySelector('button').onclick=()=>{row.remove();reset();};
  return row;
}
el('school').onchange=()=>{
  if(value('school')!=='any'&&!fields(el('ranges'),'select').some(x=>x.value==='school'))addRange('school');
};
el('add').onclick=()=>addRange(value('school')==='any'?'avoid':'school');
form.addEventListener('input',reset);
el('goal').onchange=()=>{el('goalHint').hidden=value('goal')!=='bank';};
for(const id of ['party','from','to'])el(id).onchange=sync;
profile(0);profile(1);
function person(p){
  const v=s=>p.querySelector('.'+s).value;
  let pattern=v('pattern'),anchor=day(v('anchor'));
  if(pattern==='week'){
    pattern=fields(p,'.week input').map(el=>Number(el.checked)).join('');
    anchor=4; // 5 January 1970 was a Monday
  }else if(pattern==='custom')pattern=v('code').toUpperCase().replaceAll('W','1').replaceAll('O','0');
  const events=data[v('region')].events.filter(e=>day(e.date)>=read('from')&&day(e.date)<=read('to'));
  return {pattern,anchor,renew:pad(v('month'))+'-'+pad(v('renew')),
    limits:[+v('balance'),+v('next input')],allow:+v('allow'),
    events:new Map(events.map(e=>[day(e.date),e.title])),
    holidays:new Set(fields(p,'.holidays input:checked').map(x=>day(x.value)))};
}
function run(keepMonth=false){
  reset();
  const a=read('from'),b=read('to');
  if(a<=ukToday())return fail('Choose a start date from tomorrow onwards (UK time).');
  if(!Number.isFinite(a+b)||b>last||b<a||b-a>=366)return fail('Choose 1 to 366 days within the available bank holiday calendar.');
  const people=profiles.slice(0,+value('party')).map(person);
  for(const p of people){
    if(leaveYear(b,p)-leaveYear(a,p)>1)return fail('Choose a period that includes only one renewal per person.');
    if(!p.pattern.includes('1'))return fail('Choose at least one working day for each person.');
    if(p.limits[0]>p.allow||(leaveYear(a,p)!==leaveYear(b,p)&&p.limits[1]>p.allow))return fail('Available leave cannot exceed the annual allowance. Include any carry-over in the allowance.');
  }
  const avoided=new Set(),must=new Set(),school=new Set();
  for(const r of fields(form,'.range')){
    const [s,e]=fields(r,'input').map(x=>day(x.value));
    if(e<s||s<a||e>b)return fail('Keep each date range inside the planning period, with the first date before or on the last.');
    const target={avoid:avoided,must,school}[r.querySelector('select').value];
    interval(s,e).forEach(d=>target.add(d));
  }
  if(value('school')!=='any'&&!school.size)return fail('Add at least one school holiday date range.');
  if(value('school')==='any'&&school.size)return fail('Choose whether to avoid or target your school holiday dates.');
  if(value('school')!=='any')for(const d of interval(a,b))if(school.has(d)===(value('school')==='avoid'))avoided.add(d);
  for(const [d,action] of edit)if(d>=a&&d<=b)(action==='must'?must:avoided).add(d);
  const days=makeDays(a,b,people,avoided,must);
  const mode=value('goal');
  current={a,b,days,people,mode};
  if(!keepMonth)view=month(a);
  el('go').textContent='Comparing dates…';
  function done(ranges){
    if(worker)worker.terminate();
    worker=null;el('go').textContent='Find my best dates →';
    current.ranges=ranges||[];
    current.selected=new Set(current.ranges.flatMap(([s,e])=>interval(s,e)));
    if(!keepMonth&&ranges?.length)view=month(ranges[0][0]);
    render();
    result.hidden=false;result.focus({preventScroll:true});
    if(!keepMonth||result.getBoundingClientRect().top>innerHeight)result.scrollIntoView({block:'start'});
    else el('month').scrollIntoView({block:'center'});
  }
  const fallback=()=>done(optimise(days,people,mode));
  try{
    worker=new Worker('search.js');
    worker.onmessage=e=>done(e.data);worker.onerror=fallback;
    worker.postMessage({days,people,mode});
  }catch{fallback();}
}
form.onsubmit=e=>{e.preventDefault();run();};
function updateEdit(){
  el('edits').textContent=edit.size?edit.size+' calendar date changes applied.':'';
  el('undo').hidden=!edit.size;
}
function change(d,action){
  if(action)edit.set(d,action);else edit.delete(d);
  updateEdit();run(true);
}
el('undo').onclick=()=>{edit.clear();updateEdit();if(form.reportValidity())run();};
function render(){
  const {ranges,selected,people,days,a,b,mode}=current;
  const names=['You','Person 2'];
  const bookings=people.map((p,i)=>days.filter(x=>selected.has(x.d)&&x.work[i]));
  const balances=people.map((p,i)=>interval(0,leaveYear(b,p)-leaveYear(a,p)).map(y=>{
    const used=bookings[i].filter(x=>x.year[i]===y).length;
    return '<div><b>'+names[i]+' · '+format(day((leaveYear(a,p)+y)+'-'+p.renew))+'</b><br>'+used+' to request of '+p.limits[y]+' available<br><strong>'+(p.limits[y]-used)+(p.limits[y]-used===1?' day':' days')+' of leave left</strong></div>';
  }).join('')).join('');
  let html='<small>YOUR PLAN</small><h2 aria-live="polite">'+(ranges.length?selected.size+' days off'+(people.length===2?' together':'')+' across '+ranges.length+(ranges.length===1?' break':' breaks'):'No matching break')+'</h2>';
  if(!ranges.length&&mode==='bank')html+='<p>There’s no eligible bank holiday break within these dates and balances. Check which holidays you get off, extend the search period, or choose “Most long weekends” for ordinary weekends.</p>';
  else if(!ranges.length)html+='<p>Try more leave, a longer search period, or fewer restrictions. Check for required dates that are also excluded.</p>';
  else html+='<p>Days off include rest days inside each break. These dates are suggestions, pending approval.</p>';
  if(mode==='bank'&&ranges.length){
    const count=days.filter(x=>selected.has(x.d)&&x.saved.some(Boolean)).length;
    html+='<p><b>'+count+(count===1?' bank holiday':' bank holidays')+' included</b> · Each date counts once, even if both people have it off.</p>';
  }
  html+='<h3>Leave by year starting</h3><div class="balances">'+balances+'</div>';
  html+='<div class="calendar"><div class="inline month"><button id="prevMonth" aria-label="Previous month">←</button><h3 id="month"></h3><button id="nextMonth" aria-label="Next month">→</button></div><div id="dates"></div><div class="key inline"><span class="work">Work</span><span class="off">Rest</span><span class="book">Request leave</span><span class="holiday">Bank holiday</span><span class="blocked">Excluded</span></div><p class="hint">Outlined dates form your breaks. A dot marks a bank holiday for either calendar. Pick a date to see each person’s plan or find an alternative.</p><div id="action" aria-live="polite"></div></div>';
  if(ranges.length){
    html+='<div class="inline"><button class="btn" id="save">Download breaks (.ics)</button>'+people.map((_,i)=>'<button class="quiet" data-person="'+i+'">'+names[i]+' · Leave dates (.ics)</button>').join('')+'</div><h3 class="listTitle">Dates to request</h3>';
    for(const [s,e] of ranges){
      html+='<div class="break"><b>'+label(s,e)+' · '+(e-s+1)+' days</b>';
      const holidays=days.filter(x=>x.d>=s&&x.d<=e&&x.saved.some(Boolean));
      for(const x of holidays){
        const titles=new Set(),who=[];
        x.saved.forEach((saved,i)=>{
          if(saved){titles.add(people[i].events.get(x.d));who.push(names[i]);}
        });
        // Holiday titles come from the public feed and are rendered as plain text.
        const title=document.createElement('strong');
        title.textContent=[...titles].join(' / ');
        html+='<p class="hint">Bank holiday · '+title.outerHTML+' · '+format(x.d)+(people.length===2?' · '+who.join(' and '):'')+'</p>';
      }
      if(mode==='bank'&&!holidays.length)html+='<p class="hint">Included because you requested these dates.</p>';
      bookings.forEach((list,i)=>{
        const dates=list.filter(x=>x.d>=s&&x.d<=e);
        html+='<p>'+names[i]+' ('+dates.length+') · '+(dates.map(x=>format(x.d,{weekday:'short',day:'numeric',month:'short'})).join(', ')||'No leave needed')+'</p>';
      });
      html+='<button class="quiet" data-s="'+s+'" data-e="'+e+'">Exclude this break</button></div>';
    }
  }
  result.innerHTML=html;
  el('prevMonth').onclick=()=>{view=month(view-1);draw();};
  el('nextMonth').onclick=()=>{view=month(view+32);draw();};
  fields(result,'[data-s]').forEach(btn=>btn.onclick=()=>{
    for(const d of interval(+btn.dataset.s,+btn.dataset.e))edit.set(d,'avoid');
    updateEdit();run();
  });
  if(ranges.length){
    el('save').onclick=()=>download(ranges,'breaks');
    fields(result,'[data-person]').forEach((btn,i)=>{
      btn.disabled=!bookings[i].length;
      btn.onclick=()=>download(bookings[i].map(x=>[x.d,x.d]),'leave-'+(i+1));
    });
  }
  draw();
}
function draw(){
  const {days,a,b,people,selected}=current;
  el('month').textContent=format(view,{month:'long',year:'numeric'});
  el('prevMonth').disabled=view<=month(a);el('nextMonth').disabled=view>=month(b);
  el('action').replaceChildren();
  const dates=el('dates');
  dates.innerHTML=['Mo','Tu','We','Th','Fr','Sa','Su'].map(t=>'<b>'+t+'</b>').join('');
  for(const d of interval(view,month(view+32)-1)){
    const x=days[d-a],button=document.createElement('button');
    if(d===view)button.style.gridColumnStart=weekday(d)+1;
    button.textContent=Number(iso(d).slice(-2));
    if(!x)button.disabled=true;
    else{
      const bank=people.some(p=>p.events.has(d));
      const kind=x.blocked?'blocked':selected.has(d)&&x.busy?'book':x.busy?'work':bank?'holiday':'off';
      button.className=kind+(selected.has(d)?' chosen':'')+(bank?' dot':'');
      const info=people.map((p,i)=>(i?'Person 2':'You')+' · '+(x.work[i]?(selected.has(d)?'Request leave':'Work'):p.holidays.has(d)?'Bank holiday off':'Rest day')+(p.events.has(d)?' ('+p.events.get(d)+')':'')).join(' / ');
      button.setAttribute('aria-label',format(d)+' '+info+(x.blocked?' excluded':''));
      button.onclick=()=>{
        const panel=el('action');panel.replaceChildren();
        const title=document.createElement('b');title.textContent=format(d);
        const p=document.createElement('p');p.textContent=info;
        panel.append(title,p);
        const actions=document.createElement('div');actions.className='inline';panel.append(actions);
        for(const [text,action] of [['Include date','must'],['Exclude date','avoid'],['Clear change','']]){
          if(!action&&!edit.has(d))continue;
          const btn=document.createElement('button');btn.textContent=text;btn.className='quiet';
          btn.onclick=()=>change(d,action);actions.append(btn);
        }
        panel.scrollIntoView({block:'nearest'});
      };
    }
    dates.append(button);
  }
}
function download(ranges,type){
  const compact=d=>iso(d).replaceAll('-','');
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JaquesLab//Annual Leave//EN'];
  for(const [s,e] of ranges)lines.push('BEGIN:VEVENT','UID:'+type+'-'+s+'-'+e+'@jaqueslab.uk','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+compact(s),'DTEND;VALUE=DATE:'+compact(e+1),'SUMMARY:'+(type==='breaks'?'Proposed break':'Request annual leave'),'STATUS:TENTATIVE','END:VEVENT');
  lines.push('END:VCALENDAR','');
  const link=document.createElement('a');link.download='jaqueslab-'+type+'.ics';
  link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
async function init(){
  for(const url of ['https://www.gov.uk/bank-holidays.json','holidays.json']){
    try{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),5000);
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal}).finally(()=>clearTimeout(timer));
      if(!response.ok)continue;
      const info=await response.json();
      const lists=['england-and-wales','scotland','northern-ireland'].map(k=>info[k].events);
      const lastYear=Math.min(...lists.map(list=>Math.max(...list.filter(x=>x.date.slice(5,7)==='12').map(x=>Number(x.date.slice(0,4))))));
      if(!(lastYear>=year))continue;
      data=info;last=day(lastYear+'-12-31');
      for(const id of ['from','to']){el(id).min=iso(first);el(id).max=iso(last);}
      for(let y=year;y<=lastYear;y++){
        const btn=document.createElement('button');btn.type='button';btn.className='quiet';btn.textContent=y===year&&iso(first).slice(5)!=='01-01'?'Rest of '+y:String(y);
        btn.onclick=()=>selectYear(y);el('years').append(btn);
      }
      el('source').textContent=(url==='holidays.json'?'Using saved GOV.UK dates. Confirm any changes before booking.':'Bank holidays from GOV.UK.')+' Plan up to 366 days starting tomorrow (UK time).';
      el('go').disabled=false;
      selectYear(Math.min(lastYear,year+(day(year+'-12-31')-today<90?1:0)));return;
    }catch{}
  }
  fail('Bank holiday dates are unavailable. Please reload the page.');
}
init();
})();
