// Use local calendar minutes. Wall-clock boundaries repeat across UK clock changes.
// Ranges include their start and exclude their end, so a midnight finish is clear.
const Rota=(()=>{
  const DAY=1440;
  const day=s=>Date.parse(s+'T00:00:00Z')/86400000;
  const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
  const mod=(x,n)=>((x%n)+n)%n;
  const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
  function shifts(p,start,end){
    const result=[];
    // A shift starting before the weekend can run into the first morning.
    for(let d=Math.floor(start/DAY)-1;d*DAY<end;d++){
      const type=p.pattern[mod(d-p.anchor,p.pattern.length)];
      if(type==='O')continue;
      const [from,to]=p[type];
      const a=d*DAY+from,b=d*DAY+to+(to<from?DAY:0);
      if(b>start && a<end)result.push([a,b]);
    }
    return result;
  }
  function calculate(year,people,from=0,to=2*DAY){
    const jan=day(year+'-01-01'),limit=day((year+1)+'-01-01');
    const rows=[];
    for(let sat=jan+mod(2-jan,7);sat<limit;sat+=7){
      const start=sat*DAY+from,end=sat*DAY+to;
      const work=people.map(p=>shifts(p,start,end));
      const all=work.flat();
      const dates=new Set();
      for(const [a,b] of all){
        for(let d=Math.floor(Math.max(a,start)/DAY);d*DAY<Math.min(b,end);d++)dates.add(d);
      }
      const status=!all.length?'free':dates.size===1?'one':'several';
      const spill=all.length>0 && all.every(([a])=>a<start);
      rows.push({sat,start,end,work,status,spill});
    }
    return rows;
  }
  function calendar(rows){
    const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
    const compact=d=>iso(d).replaceAll('-','');
    const time=t=>compact(Math.floor(t/DAY))+'T'+String(Math.floor(t%DAY/60)).padStart(2,'0')+String(t%60).padStart(2,'0')+'00';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JaquesLab//Weekends Off//EN'];
    for(const {start,end,status} of rows){
      if(status!=='free')continue;
      const full=start%DAY===0&&end%DAY===0;
      const value=t=>full?';VALUE=DATE:'+compact(t/DAY):':'+time(t);
      lines.push('BEGIN:VEVENT','UID:weekend-'+start+'-'+end+'@jaqueslab.uk','DTSTAMP:'+stamp,
        'DTSTART'+value(start),'DTEND'+value(end),'SUMMARY:Weekend off','TRANSP:TRANSPARENT','END:VEVENT');
    }
    return [...lines,'END:VCALENDAR',''].join('\r\n');
  }
  return {DAY,day,iso,minutes,calculate,calendar,shifts};
})();
if(typeof module!=='undefined')module.exports=Rota;
