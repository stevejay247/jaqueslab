(()=>{
'use strict';
const {DAY,day,minutes,calculate,calendar}=Rota;
const id=name=>document.getElementById(name);
const fmt=(d,opts={weekday:'short',day:'numeric',month:'short'})=>new Date(d*86400000).toLocaleDateString('en-GB',{...opts,timeZone:'UTC'});
const when=t=>fmt(Math.floor(t/DAY))+' '+String(Math.floor(t%DAY/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/London'});
const year=Number(today.slice(0,4));
for(let n=year-5;n<=year+10;n++)id('year').add(new Option(n,n));
id('year').value=year+(today.slice(5)>='11-01'?1:0);
const profiles=[],result=id('results'),days=['Friday','Saturday','Sunday','Monday'];
const field=(p,s)=>p.querySelector('.'+s);
const code=p=>field(p,'pattern').value==='custom'?field(p,'code').value.toUpperCase():field(p,'pattern').value;
function show(node,on){
  node.hidden=!on;
  node.querySelectorAll('input,select').forEach(el=>el.disabled=!on);
}
function update(){
  result.hidden=true;id('error').textContent='';
  profiles.forEach((p,i)=>{
    const enabled=i<Number(id('count').value);
    show(p,enabled);
    if(!enabled)return;
    show(field(p,'custom'),field(p,'pattern').value==='custom');
    const pattern=code(p);
    show(field(p,'day'),pattern.includes('D'));
    show(field(p,'night'),pattern.includes('N'));
    const view=field(p,'patternView');view.replaceChildren();
    for(const c of pattern){
      const tag=document.createElement('span');
      tag.textContent=c==='D'?'Day':c==='N'?'Night':c==='O'?'Off':'?';
      tag.className=tag.textContent;view.append(tag);
    }
  });
  id('windowText').textContent='Weekend · '+days[+id('sd').value+1]+' '+id('st').value+' to '+days[+id('ed').value+1]+' '+id('et').value;
}
for(const name of ['Rota A','Rota B']){
  const p=id('profile').content.firstElementChild.cloneNode(true);
  p.querySelector('legend').textContent=name;
  if(profiles.length)field(p,'pattern').value='DDDDOOOO';
  id('profiles').append(p);profiles.push(p);
}
id('rota').addEventListener('input',update);
id('rota').addEventListener('change',update);
update();
function read(p){
  const pattern=code(p);
  const times=s=>[...field(p,s).querySelectorAll('input')].map(el=>minutes(el.value));
  const person={anchor:day(field(p,'anchor').value),pattern,D:times('day'),N:times('night')};
  const name=p.querySelector('legend').textContent;
  if(!/[DN]/.test(pattern))throw Error(name+' needs at least one working shift.');
  for(const type of ['D','N']){
    if(!pattern.includes(type))continue;
    const [start,end]=person[type];
    if(start===end)throw Error(name+' needs different start and end times for each shift.');
    if(end<start){
      for(let i=0;i<pattern.length;i++){
        const next=pattern[(i+1)%pattern.length];
        if(pattern[i]===type&&next!=='O'&&end>person[next][0])throw Error(name+' has overlapping shifts after cycle day '+(i+1)+'. Check the times.');
      }
    }
  }
  return person;
}
function save(rows){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([calendar(rows)],{type:'text/calendar;charset=utf-8'}));
  a.download='weekends-off-'+id('year').value+'.ics';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function display(rows,num){
  const free=rows.filter(r=>r.status==='free'),spill=rows.filter(r=>r.spill).length;
  const labels={free:'Fully free',one:'Work on one day',several:'Work on two or more days'};
  const combined=num===2;
  let html='<small>'+id('year').value+' · '+id('windowText').textContent+'</small><h2>'+free.length+' of '+rows.length+' weekends free'+(combined?' together':'')+'</h2>';
  if(combined){
    const totals=[0,1].map(i=>rows.filter(r=>!r.work[i].length).length);
    html+='<p>Rota A has '+totals[0]+' free weekends. Rota B has '+totals[1]+'. The breakdown below counts work on either rota.</p>';
  }
  html+='<div class="stats">'+Object.entries(labels).map(([k,l])=>'<div class="'+k+'"><strong>'+rows.filter(r=>r.status===k).length+'</strong>'+l+'</div>').join('')+'</div>';
  if(spill)html+='<p><b>'+spill+(spill===1?' weekend looks':' weekends look')+' free if you only check shift starts.</b> An earlier shift runs into each of these weekends. We’ve counted them as worked.</p>';
  if(free.length)html+='<button type="button" class="btn" id="export">Download free weekends (.ics)</button><p class="hint">Includes all '+free.length+' free weekends in local time. Import once to avoid duplicates.</p>';
  else html+='<p>Try adjusting the weekend hours to see when a shorter break might work.</p>';
  html+='<label class="filter">Show weekends<select id="filter"><option value="all">All weekends</option><option value="free">Fully free</option><option value="one">Work on one day</option><option value="several">Work on two or more days</option><option value="spill">Only an earlier shift overlaps</option></select></label><div id="dates" aria-live="polite"></div>';
  result.innerHTML=html;
  if(free.length)id('export').onclick=()=>save(rows);
  function list(){
    const choice=id('filter').value;
    const visible=rows.filter(r=>choice==='all'||r.status===choice||(choice==='spill'&&r.spill));
    let out='',month='';
    for(const r of visible){
      const m=fmt(r.sat,{month:'long'});
      if(m!==month){out+='<h3>'+m+'</h3>';month=m;}
      const text=fmt(Math.floor(r.start/DAY))+' – '+fmt(Math.floor((r.end-1)/DAY));
      const title='<b>'+text+'</b><span class="'+r.status+'">'+labels[r.status]+'</span>';
      if(r.status==='free')out+='<div class="weekrow">'+title+'</div>';
      else{
        out+='<details><summary class="weekrow">'+title+'</summary>';
        r.work.forEach((work,i)=>{
          out+='<p><b>Rota '+(i?'B':'A')+'</b><br>'+(work.map(([s,e])=>when(s)+' – '+when(e)).join('<br>')||'Free')+'</p>';
        });
        out+='</details>';
      }
    }
    id('dates').innerHTML='<p>'+visible.length+' of '+rows.length+' weekends shown. Select a worked weekend to see the full shifts.</p>'+out;
  }
  id('filter').onchange=list;list();
  result.hidden=false;result.focus({preventScroll:true});result.scrollIntoView({block:'start'});
}
id('rota').onsubmit=e=>{
  e.preventDefault();update();
  try{
    const people=profiles.slice(0,Number(id('count').value)).map(read);
    const start=Number(id('sd').value)*DAY+minutes(id('st').value);
    const end=Number(id('ed').value)*DAY+minutes(id('et').value);
    display(calculate(Number(id('year').value),people,start,end),people.length);
  }catch(e){id('error').textContent=e.message;id('error').focus();}
};
id('example').onclick=()=>{
  id('rota').reset();
  if(![...id('year').options].some(o=>o.value==='2027'))id('year').add(new Option('2027','2027'));
  id('year').value='2027';field(profiles[0],'anchor').value='2027-01-01';
  update();id('rota').requestSubmit();
};
})();
