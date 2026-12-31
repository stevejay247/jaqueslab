(() => {
  const el=id=>document.getElementById(id);
  const form=el('settings'),model=el('model');
  const m=cm=>(cm/100).toFixed(2)+' m';
  const cm=id=>Math.round(el(id).valueAsNumber*100);
  const models=Garden.models;
  models.forEach(([name],i)=>model.add(new Option(name,i)));
  model.add(new Option('Enter my own diameter',models.length));
  model.options[3].defaultSelected=true;
  function setup(input){
    input.type='number';
    input.required=true;
    input.step='0.01';
    input.min=['standing','wind','sx','sy'].includes(input.id)||input.className==='offset'?0:0.01;
    input.max=50;
  }
  form.querySelectorAll('input').forEach(setup);
  const setMode=(id,show)=>{
    el(id).hidden=!show;
    el(id).querySelectorAll('input').forEach(i=>i.disabled=!show);
  };
  function addBlock(){
    const box=document.createElement('fieldset');
    box.innerHTML='<legend></legend><label>Type<select><option>Shed</option><option>Tree</option><option>Wall</option><option>Fence</option><option>Excluded area</option></select></label><div class="fields"><label>From left (m)<input class="offset" value="0"></label><label>From top (m)<input class="offset" value="0"></label><label>Width (m)<input value="1"></label><label>Depth (m)<input value="1"></label></div><button type="button" class="quiet">Remove</button>';
    box.querySelectorAll('input').forEach(setup);
    box.querySelector('button').onclick=()=>{box.remove();render();};
    el('blocks').append(box);
    render();
    box.querySelector('select').focus();
  }
  function draw(g,p,d,arms,state){
    const {w,h,blocks}=g,{x,y}=p,r=d/2,R=r+g.clearance;
    const left=Math.min(0,x-R),top=Math.min(0,y-R);
    const width=Math.max(w,x+R)-left,height=Math.max(h,y+R)-top;
    const unit=Math.max(width,height)/400;
    const ink='#00694f';
    let svg='<svg id="garden" role="img" aria-label="Garden viewed from above, '+m(w)+' wide by '+m(h)+' deep. Pole '+m(x)+' from left and '+m(y)+' from top." viewBox="'+[left-16*unit,top-16*unit,width+32*unit,height+32*unit].join(' ')+'">';
    svg+='<rect width="'+w+'" height="'+h+'" fill="#e2f2df" stroke="#568567" stroke-width="'+2*unit+'"/>';
    blocks.forEach((b,i)=>{
      svg+='<rect x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" fill="#a16b4c" stroke="#73432e" stroke-width="'+unit+'"/>';
      svg+='<text x="'+(b.x+b.w/2)+'" y="'+(b.y+b.h/2)+'" fill="white" text-anchor="middle" dominant-baseline="central" font-size="'+Math.min(20*unit,b.w,b.h)+'">'+(i+1)+'</text>';
    });
    svg+='<g transform="translate('+x+' '+y+')" stroke-width="'+2*unit+'"><circle r="'+R+'" fill="#f4cc541c" stroke="#315a92" stroke-dasharray="'+6*unit+'"/><circle r="'+(r+g.wind)+'" fill="#eeb83524" stroke="#975f05" stroke-dasharray="'+3*unit+'"/><circle r="'+r+'" stroke="'+ink+'" fill="'+ink+'" fill-opacity=".12"/>';
    if(arms){
      const points=Array.from({length:arms},(_,i)=>[Math.cos(i*2*Math.PI/arms-0.8)*r,Math.sin(i*2*Math.PI/arms-0.8)*r]);
      for(const scale of [.35,.55,.75,.95])svg+='<polygon points="'+points.map(([a,b])=>[a*scale,b*scale].join(',')).join(' ')+'" fill="none" stroke="'+ink+'" stroke-width="'+unit+'"/>';
      points.forEach(([a,b])=>svg+='<line x2="'+a+'" y2="'+b+'" stroke="'+ink+'" stroke-width="'+3*unit+'"/>');
    }
    el('graphic').innerHTML=svg+'<circle r="'+6*unit+'" fill="#102d2b" stroke="white"/></g></svg>';
    const garden=el('garden');
    garden.onclick=e=>{
      const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(garden.getScreenCTM().inverse());
      if(q.x<0||q.y<0||q.x>w||q.y>h)return;
      el('sx').value=Math.round(q.x)/100;el('sy').value=Math.round(q.y)/100;
      el('position').value='fixed';render();
    };
  }
  const titles={fits:'Fits with your clearance',tight:'Turns, but needs more space',blocked:'Touches or crosses an obstacle or boundary'};
  function render(){
    const own=+model.value===models.length,mode=el('position').value;
    setMode('own',own);setMode('socket',mode==='fixed');
    if(own)el('diameter').dataset.used='yes';
    const boxes=[...el('blocks').children];
    el('add').disabled=boxes.length>=8;
    boxes.forEach((box,i)=>box.querySelector('legend').textContent='Obstacle '+(i+1));
    const error=msg=>{
      el('plan').hidden=el('compare').hidden=true;
      el('headline').textContent=msg;
    };
    if(!own&&!(cm('diameter')>0&&cm('diameter')<=5000))delete el('diameter').dataset.used;
    if(!form.checkValidity())return error('Check the measurements. Enter metres up to 50, with at most two decimal places. Widths, depths, and diameters must be positive.');
    const w=cm('width'),h=cm('depth'),standing=cm('standing'),wind=cm('wind'),clearance=standing+wind;
    const blocks=boxes.map(box=>{
      const [x,y,w,h]=[...box.querySelectorAll('input')].map(i=>Math.round(i.valueAsNumber*100));
      return {x,y,w,h,name:box.querySelector('select').value};
    });
    const bad=blocks.findIndex(b=>b.x+b.w>w||b.y+b.h>h);
    if(bad>=0)return error('Obstacle '+(bad+1)+' extends outside the garden. Check its size and offsets.');
    const g={w,h,blocks,clearance,standing,wind};
    if(mode==='fixed'&&(cm('sx')>w||cm('sy')>h))return error('The socket must be inside the garden.');
    const p=mode==='best'?Garden.best(g):Garden.nearest(g,mode==='centre'?w/2:cm('sx'),mode==='centre'?h/2:cm('sy'));
    const list=own||el('diameter').dataset.used?[...models,['Your airer',cm('diameter'),0]]:models;
    const [name,d,arms]=list[+model.value];
    const {gap,spare,state}=Garden.fit(p.radius,d,clearance);
    const max=Math.max(0,Math.floor(2*(p.radius-clearance)+1e-8));
    const position=n=>Number((n/100).toFixed(3))+' m';
    const space=n=>Number((n+1e-9).toFixed(1))+' cm';
    const message=gap<=0?'The arms touch or cross the nearest edge.':Math.abs(spare)<1e-8?'This uses exactly the space you allowed.':spare<0?(gap<wind?'The wind allowance reaches beyond the available space.':'After allowing for wind, only '+space(gap-wind)+' remains for standing.')+' You need '+space(-spare)+' more on the tightest side.':space(spare)+' to spare beyond your chosen clearance.';
    el('plan').hidden=el('compare').hidden=false;
    el('headline').innerHTML='<small>'+name+' · '+m(d)+' turning circle</small><h2>'+titles[state]+'</h2><p>'+message+'</p><div class="numbers"><div><b>'+m(max)+'</b>Max. diameter with clearance</div><div><b>'+m(d+2*clearance)+'</b>Space needed across</div></div><p>Each side allows '+wind+' cm for wind plus '+standing+' cm to stand, '+clearance+' cm in total.</p>';
    el('location').textContent='Socket: '+position(p.x)+' from the left and '+position(p.y)+' from the top. Nearest limit: '+p.limit+' ('+space(p.radius)+' away).';
    draw(g,p,d,arms,state);
    el('choices').replaceChildren();
    list.forEach(([label,diam],i)=>{
      const f=Garden.fit(p.radius,diam,clearance);
      const b=document.createElement('button');
      b.type='button';b.className='choice '+f.state;
      b.setAttribute('aria-pressed',i===+model.value);
      b.innerHTML='<b>'+label+'</b><span>'+m(diam)+' circle · '+m(diam+2*clearance)+' needed</span><strong>'+({fits:'Fits',tight:'Short of clearance',blocked:'Obstructed'})[f.state]+'</strong>';
      b.onclick=()=>{model.value=i;render();focusPlan();};
      el('choices').append(b);
    });
  }
  function focusPlan(){el('result').focus();el('result').scrollIntoView();}
  el('print').onclick=()=>window.print();
  el('optimise').onclick=()=>{el('position').value='best';render();focusPlan();};
  el('add').onclick=addBlock;
  form.oninput=render;
  form.onsubmit=e=>{e.preventDefault();focusPlan();};
  form.onreset=()=>{delete el('diameter').dataset.used;el('blocks').replaceChildren();setTimeout(render,0);};
  render();
})();
