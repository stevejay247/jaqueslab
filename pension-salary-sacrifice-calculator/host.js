(()=>{
  const panel=document.getElementById('pension-panel');
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(event.source!==panel.contentWindow||event.origin!=='null'||msg?.type!=='jl-size')return;
    if(!Number.isInteger(msg.height)||msg.height<200||msg.height>18000)return;
    panel.style.height=msg.height+6+'px';
    if(Number.isInteger(msg.focus)&&msg.focus>=0&&msg.focus<msg.height){
      window.scrollTo(0,window.scrollY+panel.getBoundingClientRect().top+msg.focus-20);
    }
  });
  panel.src='panel.html';
})();
