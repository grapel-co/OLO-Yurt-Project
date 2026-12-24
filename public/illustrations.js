/* User-created AI illustrations, fixed configurations. Not a live reconstruction. */
'use strict';
window.createOLOIllustrations = ({announce, initial='white'}) => {
  const $=id=>document.getElementById(id);
  const pipes={white:'צנרת לבנה חשופה',timberclad:'צנרת בחיפוי עץ'};
  const lights={globes:'אהילים כדוריים',cylinders:'גלילים שחורים'};
  const key=(pipe,light)=>light==='cylinders'?`cylinders-${pipe}`:pipe;
  const states={};
  for(const [pipe,pipeLabel] of Object.entries(pipes)){
    for(const [light,lightLabel] of Object.entries(lights)){
      const base=pipe==='white'?'white':'timber';
      states[key(pipe,light)]={pipe,light,src:`assets/illustrations/${light==='cylinders'?'cylinders-':''}${base}.webp`,label:`${lightLabel} · ${pipeLabel}`};
    }
  }
  let current=null, requested=Object.hasOwn(pipes,initial)?initial:'white', token=0, pending=false, failure=null,zoom=1;
  const image=$('illustration-image'), viewer=$('illustration-view'), dialog=$('illustration-dialog');
  function sync(){
    document.querySelectorAll('[data-image-state]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.imageState===states[current]?.pipe)));
    document.querySelectorAll('[data-image-light]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.imageLight===states[current]?.light)));
    $('illustration-error').hidden=!failure;
    viewer.setAttribute('aria-busy',String(pending));
    $('illustration-open').disabled=!current||pending;
    if(document.body.dataset.presentation==='illustration')$('render-badge').textContent=pending?'טוענים הדמיה איכותית…':'הדמיית AI · מבט קבוע';
  }
  async function select(next){
    if(!states[next])return false;
    requested=next;const thisToken=++token;failure=null;
    if(current===next&&image.complete&&image.naturalWidth){pending=false;sync();return true;}
    pending=true;sync();
    const candidate=new Image();candidate.decoding='async';
    try{
      await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('image timeout')),15000);candidate.onload=()=>{clearTimeout(timeout);resolve();};candidate.onerror=()=>{clearTimeout(timeout);reject(new Error('image unavailable'));};candidate.src=states[next].src;});
      await candidate.decode();
      if(thisToken!==token)return false;
      image.src=states[next].src;image.alt=`הדמיית תכנון מבוססת AI שיצר בעל הפרויקט — ${states[next].label}. יום, ציוד וריהוט קבועים כפי שמופיעים בתמונה.`;
      current=next;pending=false;sync();
      if(dialog.open){const zoomImage=$('illustration-zoom-image');zoomImage.src=image.src;zoomImage.alt=image.alt;$('illustration-dialog-title').textContent=states[next].label;resetZoom();}
      if(document.body.dataset.presentation==='illustration'&&document.body.dataset.stage==='interior')announce(`${states[next].label} · הדמיית AI · מבט קבוע ביום. להגדלה לחצו על התמונה.`);
      return true;
    }catch(error){
      if(thisToken!==token)return false;
      pending=false;failure=String(error.message);sync();
      if(document.body.dataset.presentation==='illustration')announce('התמונה לא נטענה. אפשר לנסות שוב או לעבור לתכנון בתלת־ממד.');return false;
    }
  }
  function setZoom(value){zoom=Math.max(1,Math.min(3,value));const img=$('illustration-zoom-image');img.style.width=`${zoom*100}%`;img.style.height=`${zoom*100}%`;$('illustration-zoom-value').textContent=`${Math.round(zoom*100)}%`;}
  function resetZoom(){setZoom(1);$('illustration-zoom-surface').scrollTo(0,0);}
  function open(){if(!current||pending)return;$('illustration-zoom-image').src=image.src;$('illustration-zoom-image').alt=image.alt;$('illustration-dialog-title').textContent=states[current].label;resetZoom();dialog.showModal();}
  function selectPipe(pipe){return Object.hasOwn(pipes,pipe)?select(key(pipe,states[requested].light)):false;}
  document.querySelectorAll('[data-image-state]').forEach(b=>b.addEventListener('click',()=>selectPipe(b.dataset.imageState)));
  document.querySelectorAll('[data-image-light]').forEach(b=>b.addEventListener('click',()=>select(key(states[requested].pipe,b.dataset.imageLight))));
  $('illustration-retry').addEventListener('click',()=>select(requested));
  $('illustration-open').addEventListener('click',open);
  image.addEventListener('click',open);image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
  $('illustration-close').addEventListener('click',async()=>{if(document.fullscreenElement===dialog)await document.exitFullscreen();dialog.close();});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  $('illustration-zoom-in').addEventListener('click',()=>setZoom(zoom+.25));
  $('illustration-zoom-out').addEventListener('click',()=>setZoom(zoom-.25));
  $('illustration-zoom-reset').addEventListener('click',resetZoom);
  $('illustration-fullscreen').setAttribute('aria-pressed','false');
  $('illustration-fullscreen').addEventListener('click',()=>{const active=dialog.classList.toggle('fills-window');$('illustration-fullscreen').setAttribute('aria-pressed',String(active));});
  return {
    show(){viewer.hidden=false;if(!current&&!pending)select(requested);else sync();},
    hide(){viewer.hidden=true;if(dialog.open)dialog.close();},select,selectPipe,
    get stats(){return {current,requested,pending,error:failure,zoom,sourceKind:'user-created AI illustration',fixedView:true,dimensions:[image.naturalWidth,image.naturalHeight]};}
  };
};
