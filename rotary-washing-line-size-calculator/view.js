(() => {
  const el=id=>document.getElementById(id);
  const form=el('settings'),model=el('model');
  const slider=el('units');
  const imperial=()=>slider.value==='1';
  function feet(n,down=false){
    const tenths=(down?Math.floor:Math.round)(n/2.54*10+1e-8);
    return Math.floor(tenths/120)+' ft '+(tenths%120)/10+' in';
  }
  // Round displayed metres up to the next centimetre, keeping exact values for fit checks.
  const metres=n=>(Math.ceil(n-1e-9)/100).toFixed(2);
  const m=n=>imperial()?feet(n):metres(n)+' m';
  const space=n=>imperial()?(n<30.48?Number((n/2.54).toFixed(1))+' in':feet(n)):Number((n+1e-9).toFixed(1))+' cm';
  const modelName=name=>imperial()?name.replace(/(\d+) m\b/,(_,n)=>feet(n*100)):name;
  const models=Garden.models;
  models.forEach(([name],i)=>model.add(new Option(name,i)));
  model.add(new Option('Enter my own diameter',models.length));
  model.options[3].defaultSelected=true;

  // Preserve the underlying measurement when switching between rounded displays.
  const dimensions=new WeakMap();
  const cm=id=>dimensions.get(el(id)).value;
  function display(input,value){
    const field=dimensions.get(input);
    field.value=value;
    field.title.textContent=field.name+(imperial()?'':' (m)');
    field.wrap.classList.toggle('imperial',imperial());
    field.extra.hidden=!imperial();
    field.inches.disabled=!imperial()||input.disabled;
    input.setAttribute('aria-label',field.name+(imperial()?' in feet':' in metres'));
    input.step=imperial()?'1':'any';
    input.min=imperial()||field.zero?0:0.000001;
    input.max=imperial()?164:50;
    input.required=!imperial();
    input.setCustomValidity('');
    field.inches.setCustomValidity('');
    const total=Math.round(value/2.54*100);
    input.value=Number.isFinite(value)?(imperial()?Math.floor(total/1200):metres(value)):'';
    field.inches.value=Number.isFinite(value)?total%1200/100:'';
  }
  function setup(input){
    const label=input.parentElement;
    const name=label.firstChild.textContent.replace(' (m)','');
    const zero=['standing','wind','sx','sy'].includes(input.id)||input.className==='offset';
    const wrap=document.createElement('div');
    wrap.className='measure';
    label.before(wrap);
    wrap.append(label);
    const title=document.createElement('span');
    label.firstChild.replaceWith(title);
    input.type='number';
    input.classList.add('dimension');
    const extra=document.createElement('label');
    extra.innerHTML='<span>Inches</span><input type="number" min="0" max="11.999999" step="any" placeholder="0">';
    const inches=extra.querySelector('input');
    inches.setAttribute('aria-label',name+' in inches');
    wrap.append(extra);
    dimensions.set(input,{wrap,title,name,zero,extra,inches});
    function update(){
      const field=dimensions.get(input);
      const blank=!input.value&&(!imperial()||!inches.value);
      const raw=imperial()?(Number(input.value)*12+Number(inches.value))*2.54:Number(input.value)*100;
      field.value=blank?NaN:Number(raw.toFixed(6));
      input.setCustomValidity('');
      if(blank||(!zero&&raw<=0)||raw>5000){
        input.setCustomValidity('Enter a valid '+name.toLowerCase()+'.');
      }
      if(!input.validity.valid||(imperial()&&!inches.validity.valid))field.value=NaN;
    }
    input.addEventListener('input',update);
    input.addEventListener('blur',()=>{
      if(!imperial()&&Number.isFinite(dimensions.get(input).value)){
        input.value=metres(dimensions.get(input).value);
      }
    });
    inches.addEventListener('input',update);
    display(input,Number(input.defaultValue)*100);
  }
  form.querySelectorAll('input').forEach(setup);
  function unitsChanged(reset=false){
    const useFeet=imperial();
    slider.setAttribute('aria-valuetext',useFeet?'Imperial':'Metric');
    el('unitBar').classList.toggle('feet',useFeet);
    for(const input of form.querySelectorAll('.dimension')){
      display(input,reset?Number(input.defaultValue)*100:dimensions.get(input).value);
    }
    for(const node of document.querySelectorAll('[data-imperial]')){
      if(!node.dataset.metric)node.dataset.metric=node.textContent;
      node.textContent=useFeet?node.dataset.imperial:node.dataset.metric;
    }
    models.forEach(([name,diam],i)=>{
      const title=modelName(name);
      model.options[i].textContent=title;
      const row=document.querySelector('article tbody').rows[i];
      row.querySelector('a').textContent=title;
      row.cells[1].textContent=m(diam);
    });
    render();
  }
  slider.oninput=()=>unitsChanged();
  for(const button of el('unitBar').querySelectorAll('button')){
    button.onclick=()=>{slider.value=button.value;unitsChanged();};
  }
  const setMode=(id,show)=>{
    el(id).hidden=!show;
    el(id).querySelectorAll('input').forEach(i=>i.disabled=!show||i.parentElement.hidden);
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
      display(el('sx'),Math.round(q.x));display(el('sy'),Math.round(q.y));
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
    if(!form.checkValidity()||[...form.querySelectorAll('.dimension')].some(i=>!i.disabled&&!Number.isFinite(dimensions.get(i).value))){
      return error(imperial()?'Enter whole feet and fewer than 12 inches, up to 164 ft 0.5 in. Widths, depths, and diameters must be positive.':'Enter metres up to 50. Widths, depths, and diameters must be positive.');
    }
    const w=cm('width'),h=cm('depth'),standing=cm('standing'),wind=cm('wind'),clearance=standing+wind;
    const blocks=boxes.map(box=>{
      const [x,y,w,h]=[...box.querySelectorAll('.dimension')].map(i=>dimensions.get(i).value);
      return {x,y,w,h,name:box.querySelector('select').value};
    });
    const bad=blocks.findIndex(b=>b.x+b.w>w+1e-8||b.y+b.h>h+1e-8);
    if(bad>=0)return error('Obstacle '+(bad+1)+' extends outside the garden. Check its size and offsets.');
    const g={w,h,blocks,clearance,standing,wind};
    if(mode==='fixed'&&(cm('sx')>w||cm('sy')>h))return error('The socket must be inside the garden.');
    const p=mode==='best'?Garden.best(g):Garden.nearest(g,mode==='centre'?w/2:cm('sx'),mode==='centre'?h/2:cm('sy'));
    const list=own||el('diameter').dataset.used?[...models,['Your airer',cm('diameter'),0]]:models;
    const [name,d,arms]=list[+model.value];
    const {gap,spare,state}=Garden.fit(p.radius,d,clearance);
    const max=Math.max(0,Math.floor(2*(p.radius-clearance)+1e-8));
    const position=m;
    const maximum=imperial()?feet(Math.max(0,2*(p.radius-clearance)),true):m(max);
    const message=state==='blocked'?'The arms touch or cross the nearest edge.':Math.abs(spare)<1e-8?'This uses exactly the space you allowed.':spare<0?(gap<wind?'The wind allowance reaches beyond the available space.':'After allowing for wind, only '+space(gap-wind)+' remains for standing.')+' You need '+space(-spare)+' more on the tightest side.':space(spare)+' to spare beyond your chosen clearance.';
    el('plan').hidden=el('compare').hidden=false;
    el('headline').innerHTML='<small>'+modelName(name)+' · '+m(d)+' turning circle</small><h2>'+titles[state]+'</h2><p>'+message+'</p><div class="numbers"><div><b>'+maximum+'</b>Max. diameter with clearance</div><div><b>'+m(d+2*clearance)+'</b>Space needed across</div></div><p>Each side allows '+space(wind)+' for wind plus '+space(standing)+' to stand, '+space(clearance)+' altogether.</p>';
    el('location').textContent='Socket: '+position(p.x)+' from the left and '+position(p.y)+' from the top. Nearest limit: '+p.limit+' ('+space(p.radius)+' away).';
    draw(g,p,d,arms,state);
    el('choices').replaceChildren();
    list.forEach(([label,diam],i)=>{
      const f=Garden.fit(p.radius,diam,clearance);
      const b=document.createElement('button');
      b.type='button';b.className='choice '+f.state;
      b.setAttribute('aria-pressed',i===+model.value);
      b.innerHTML='<b>'+modelName(label)+'</b><span>'+m(diam)+' circle · '+m(diam+2*clearance)+' needed</span><strong>'+({fits:'Fits',tight:'Short of clearance',blocked:'Obstructed'})[f.state]+'</strong>';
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
  form.onreset=()=>{delete el('diameter').dataset.used;el('blocks').replaceChildren();setTimeout(()=>unitsChanged(true),0);};
  unitsChanged();
})();
