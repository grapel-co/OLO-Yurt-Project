/* OLO — one local, progressively enhanced photo → approach → interior journey. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const enhancedInterior = params.get('quality') !== 'baseline';
  let interiorQuality = null, interiorReference = null;
  let presentation = params.get('mode') === 'planning' ? 'planning' : 'illustration';
  document.body.dataset.presentation = presentation;
  const options = {view:['front','side','center'], light:['day','night'], display:['tv','projector','none'], style:['program','warm','cool','globes'], sprinkler:['none','white','timberclad']};
  const state = {view:'front',light:'day',display:'tv',style:'globes',sprinkler:'white',ac:true,cabinets:true,seating:true,table:true};
  for (const [key, values] of Object.entries(options)) if (values.includes(params.get(key))) state[key] = params.get(key);
  const names = {day:'יום',night:'לילה',front:'מהכניסה',side:'מהצד',center:'במרכז',tv:'טלוויזיה',projector:'מקרן ומסך',none:'ללא מסך'};
  const groupNames = ['Structure','Equipment_AC','Equipment_Cabinets','Equipment_TV','Equipment_Projector','Equipment_Screen','Furniture_Seating','Furniture_Table','Lighting_Ceiling','Lighting_Wall','Lighting_Globes'];
  let stage = 'exterior', readiness = 'idle', scene = null, camera = null, renderer = null, model = null;
  let THREE, groups = {}, lights = {}, environmentTarget, skies = {}, observer;
  let loadingPromise = null, updateCount = 0, renderedFrames = 0, pendingFrame = 0;
  let yaw = 0, pitch = 0.01, lastError = null, loadAttempt = 0, fallbackToken = 0;
  const video = $('approach-video');
  const illustrations = window.createOLOIllustrations({announce, initial:params.get('sprinkler')});
  const api = {
    get ready(){return readiness === 'ready';}, get readiness(){return readiness;},
    get presentation(){return presentation;}, get illustration(){return illustrations.stats;}, setPresentation,
    get stage(){return stage;}, get state(){return {...state};}, get scene(){return scene;},
    get camera(){return camera;}, get renderer(){return renderer;}, get groups(){return groups;},
    get groupVisibility(){return Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.visible]));},
    get cameraAngle(){return {yaw,pitch};}, get updateCount(){return updateCount;},
    get renderedFrames(){return renderedFrames;}, get error(){return lastError;},
    get videoDuration(){return Number.isFinite(video.duration)?video.duration:null;},
    get reference(){return interiorReference?.stats || null;}, get lights(){return lights;}, get quality(){return interiorQuality?.stats || {version:'baseline'};}, setStage, setState, retry:()=>loadInterior(true)
  };
  window.OLO = api;

  function announce(text){$('journey-status').textContent = text;}
  function focusInterior(){const canvas = $('canvas-host').querySelector('canvas'); if (canvas && stage === 'interior' && presentation === 'planning' && readiness === 'ready') canvas.focus({preventScroll:true});}
  function setStage(next, {play = false, focus = true} = {}) {
    if (!['exterior','approach','interior'].includes(next)) return;
    const previous = stage;
    stage = next;
    document.body.dataset.stage = next;
    if (next !== 'approach') video.pause();
    for (const id of ['exterior','approach','interior']) $(id).hidden = id !== next;
    document.querySelectorAll('[data-step]').forEach(el => {
      if (el.dataset.step === next) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current');
    });
    $('journey-actions').hidden = next === 'exterior';
    $('interior-panel').hidden = next !== 'interior';
    $('failure').hidden = next !== 'interior' || readiness !== 'fallback';
    $('video-error').hidden = true;
    $('page-title').textContent = next === 'interior' ? 'כאן אפשר לדמיין אחרת.' : 'מקום להיכנס אליו.';
    $('intro-text').textContent = next === 'interior' ? 'להביט סביב. לשנות את האור. לבחור מה נכנס למרחב.' : 'מתחילים במקום עצמו. ממשיכים בשביל. נכנסים פנימה ומגלים איך המרחב יכול להרגיש.';
    $('stage-label').textContent = {exterior:'צילום מהשטח',approach:'בדרך אל היורט',interior:'הצעת תכנון פנים'}[next];
    if (next === 'exterior') announce('צילום מהשטח. הסיור מתחיל בלחיצה שלכם.');
    if (next === 'approach') {
      video.preload = 'metadata';
      if (video.readyState === 0) video.load();
      announce('סרטון הגישה. בסיומו עוברים להצעת הפנים; אפשר גם לדלג בכל רגע.');
      if (play) video.play().catch(() => announce('לחצו על ניגון בסרטון, או היכנסו ישר פנימה.'));
      // Preload the local model during the approach, without revealing another UI.
      loadInterior();
    }
    if (next === 'interior') {
      if (previous === 'approach') {
        $('interior').classList.remove('handoff');
        void $('interior').offsetWidth;
        $('interior').classList.add('handoff');
      }
      loadInterior();
      updateUI();
      resize();
      if (focus) { if (readiness === 'ready') focusInterior(); else $('journey').focus({preventScroll:true}); }
    }
    if (focus && next === 'approach') video.focus({preventScroll:true});
    if (focus && next === 'exterior') $('start-tour').focus({preventScroll:true});
  }
  $('start-tour').addEventListener('click',()=>setStage('approach',{play:!matchMedia('(prefers-reduced-motion: reduce)').matches}));
  $('skip-exterior').addEventListener('click',()=>setStage('interior'));
  $('skip-video').addEventListener('click',()=>setStage('interior'));
  $('return-exterior').addEventListener('click',()=>setStage('exterior'));
  $('replay-tour').addEventListener('click',()=>{video.currentTime=0;setStage('approach',{play:!matchMedia('(prefers-reduced-motion: reduce)').matches});});
  video.addEventListener('ended',()=>setStage('interior'));
  video.addEventListener('loadedmetadata',()=>{
    if (Number.isFinite(video.duration)) $('video-caption').textContent = `בדרך אל היורט · ${Math.round(video.duration)} שניות`;
  });
  video.addEventListener('error',()=>{if(stage === 'approach') $('video-error').hidden=false;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) video.pause();else invalidate();});
  $('retry').addEventListener('click',()=>loadInterior(true));

  function setPresentation(value) {
    if (!['illustration','planning'].includes(value)) return;
    presentation=value; document.body.dataset.presentation=value;
    updateUI();
    if(value==='planning'&&stage==='interior')loadInterior();
  }
  document.querySelectorAll('button[data-presentation]').forEach(b=>b.addEventListener('click',()=>setPresentation(b.dataset.presentation)));
  function setState(patch) {
    if(presentation==='illustration'){
      if(Object.keys(patch).length===1&&['white','timberclad'].includes(patch.sprinkler))return illustrations.selectPipe(patch.sprinkler);
      return false;
    }
    for (const [key,value] of Object.entries(patch)) {
      if (options[key]?.includes(value)) state[key]=value;
      if (['ac','cabinets','seating','table'].includes(key) && typeof value === 'boolean' && readiness === 'ready') state[key]=value;
    }
    if (readiness === 'ready') applyState();
    updateUI();
  }
  document.querySelectorAll('[data-setting]').forEach(b=>b.addEventListener('click',()=>{if(!b.disabled)setState({[b.dataset.setting]:b.dataset.value});}));
  document.querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>{if(!b.disabled)setState({[b.dataset.toggle]:!state[b.dataset.toggle]});}));
  function updateUI() {
    document.querySelectorAll('button[data-presentation]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.presentation===presentation)));
    if(presentation==='illustration'){
      $('canvas-host').hidden=true; $('preview').hidden=true; $('look-controls').hidden=true; $('loading').hidden=true; $('failure').hidden=true;
      $('interior').setAttribute('aria-busy','false');
      if(stage==='interior')illustrations.show();else illustrations.hide();
      $('interaction-hint').textContent='הדמיות איכותיות שיצר בעל הפרויקט באמצעות AI. בחרו גמר ספרינקלרים או הגדילו לפרטים. זהו מבט קבוע, לא סיור תלת־ממדי.';
      $('interior-panel').querySelector('.eyebrow').textContent='המחשת פנים ריאליסטית';
      $('interior-panel').querySelector('h2').textContent='כך המרחב יכול להרגיש.';
      if(stage==='interior'){
        $('intro-text').textContent='שתי חלופות עיצוב במבט איכותי. לתכנון חופשי אפשר לעבור לתלת־ממד.';
        if(!illustrations.stats.pending)announce('הדמיית AI · מבט קבוע ביום · ציוד וריהוט כפי שמופיעים בתמונה.');
      }
      return;
    }
    illustrations.hide();
    $('interior-panel').querySelector('.eyebrow').textContent='כלי תכנון אינטראקטיבי';
    $('interior-panel').querySelector('h2').textContent='המרחב, בדרך שלכם.';
    const ready = readiness === 'ready';
    document.querySelectorAll('[data-setting]').forEach(b=>{
      const key=b.dataset.setting,value=b.dataset.value;
      b.setAttribute('aria-pressed',String(state[key]===value));
      b.disabled = !ready && (key === 'style' || key === 'sprinkler' || value === 'none' || value === 'center');
    });
    document.querySelectorAll('[data-toggle]').forEach(b=>{b.disabled=!ready;b.setAttribute('aria-pressed',String(state[b.dataset.toggle]));});
    $('look-controls').hidden=!ready;
    $('canvas-host').hidden=!ready;
    $('preview').hidden=ready;
    $('render-badge').textContent=ready?'תלת־ממד חי · הצעת תכנון':'תמונה מרונדרת · תצוגת גיבוי';
    $('interaction-hint').textContent=ready?'גררו כדי להביט סביב, או השתמשו במקשי החצים כשהמבט ממוקד. נקודת המבט נשארת בתוך היורט.':'תצוגה מרונדרת מוכנה. ניתן להחליף יום, זווית ומסך; סיבוב וציוד עצמאי דורשים תלת־ממד.';
    if (!ready) updateFallback();
    if (stage === 'interior') {
      if (ready) announce(interiorQuality?.stats.pending ? 'מעדכן תאורה…' : `${names[state.light]} · ${names[state.view]} · ${names[state.display]} · גרירה למבט חופשי`);
      else if(readiness === 'loading') announce('טוענים מודל תלת־ממדי. בינתיים מוצגת תמונה מרונדרת.');
      else announce('תצוגת גיבוי מרונדרת — ללא סיבוב חופשי או שינוי ציוד עצמאי.');
    }
  }
  function updateFallback() {
    const view=state.view==='side'?'side':'front';
    const display=state.display==='projector'?'projector':'tv';
    const src=`realism/${view}_${state.light}_${display}.webp`;
    const token=++fallbackToken;
    const image=new Image();
    image.onload=()=>{if(token!==fallbackToken)return;$('preview').src=src;$('preview').alt=`תמונה מרונדרת מוכנה — ${names[view]}, ${names[state.light]}, ${names[display]}. אין סיבוב חופשי בתצוגה זו.`;};
    image.onerror=()=>{if(token===fallbackToken) announce('גם תמונת הגיבוי לא נטענה. אפשר לנסות שוב או לחזור לחוץ.');};
    image.src=src;
  }
  async function loadInterior(force=false) {
    if(presentation!=='planning'){updateUI();return;}
    if (readiness === 'ready' && !force) {resize();return;}
    if (loadingPromise) return loadingPromise;
    if (readiness === 'fallback' && !force) return;
    const attempt=++loadAttempt;
    readiness='loading';lastError=null;
    $('loading').hidden=false;
    $('failure').hidden=true;
    $('interior').setAttribute('aria-busy','true');
    updateUI();
    loadingPromise=(async()=>{
      try {
        THREE=await import('three');
        const [{GLTFLoader},{RoomEnvironment}]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/environments/RoomEnvironment.js')]);
        if (!renderer) setupRenderer(RoomEnvironment);
        if (renderer.getContext().isContextLost()) throw new Error('WebGL context unavailable');
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),45000);
        let data;
        try {
          const modelURL=enhancedInterior?'models/quality-v2/yurt.glb':'models/yurt.glb';
          const response=await fetch(modelURL,{signal:controller.signal,cache:force?'reload':'default'});
          if(!response.ok)throw new Error(`GLB HTTP ${response.status}`);
          data=await response.arrayBuffer();
        } finally {clearTimeout(timeout);}
        const gltf=await new GLTFLoader().parseAsync(data,new URL('models/',location.href).href);
        if(attempt!==loadAttempt)return;
        const found={};
        for (const name of groupNames) {const group=gltf.scene.getObjectByName(name);if(!group) throw new Error(`Model group missing: ${name}`);found[name]=group;}
        if(interiorReference){interiorReference.dispose();interiorReference=null;}
        if(interiorQuality){interiorQuality.dispose();interiorQuality=null;}
        if(model){scene.remove(model);disposeModel(model);}
        model=gltf.scene;groups=found;
        model.traverse(obj=>{
          if(obj.isLight) obj.visible=false; // Controlled, calibrated browser lighting, not exported Blender lamps.
          if(!obj.isMesh)return;
          obj.castShadow=true;obj.receiveShadow=true;
          const materials=Array.isArray(obj.material)?obj.material:[obj.material];
          for(const material of materials){
            if(material.map)material.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
            if(material.isMeshStandardMaterial) material.envMapIntensity=0.65;
          }
        });
        scene.add(model);
        if(enhancedInterior){
          const {createInteriorQuality}=await import('./interior-quality.js');
          interiorQuality=await createInteriorQuality({THREE,renderer,model,groups,scene,lights,invalidate});
          await interiorQuality.apply(state);
        }
        if(enhancedInterior){
          const {createInteriorReference}=await import('./interior-reference.js');
          interiorReference=await createInteriorReference({THREE,scene,model,groups,lights,renderer});
        }
        readiness='ready';
        $('failure').hidden=true;
        applyState(true);
        updateUI();resize();
      } catch(error) {
        console.warn('OLO interior unavailable:',error);
        readiness='fallback';lastError=String(error?.message||error);
        $('failure-message').textContent='התלת־ממד אינו זמין כרגע במכשיר הזה, או שהמודל לא נטען. מוצגת תמונת הדמיה מוכנה במקום סיור חי.';
        $('failure').hidden=stage!=='interior';
        updateUI();
      } finally {
        $('loading').hidden=true;
        $('interior').setAttribute('aria-busy','false');
        loadingPromise=null;
      }
    })();
    return loadingPromise;
  }
  function disposeModel(root){root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();}});}
  function setupRenderer(RoomEnvironment) {
    const candidate=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer=candidate;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.05;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(67,1,0.06,60);
    camera.layers.enable(1);
    camera.rotation.order='YXZ';
    const canvas=renderer.domElement;
    canvas.tabIndex=0;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','הדמיית פנים חיה. גררו לסיבוב המבט. מקשי חצים למבט, Home לאיפוס.');
    $('canvas-host').replaceChildren(canvas);
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();readiness='fallback';lastError='WebGL context lost';
      $('failure-message').textContent='תצוגת התלת־ממד הופסקה על ידי המכשיר. אפשר לנסות לטעון אותה שוב.';
      $('failure').hidden=stage!=='interior';updateUI();
    });
    canvas.addEventListener('webglcontextrestored',()=>{readiness='idle';loadInterior(true);});
    lights.hemisphere=new THREE.HemisphereLight(0xdbe9fa,0x8b7253,1.0);scene.add(lights.hemisphere);
    lights.daylight=new THREE.DirectionalLight(0xffedcd,2.8);
    lights.daylight.position.set(3.4,7,4.5);lights.daylight.castShadow=true;
    Object.assign(lights.daylight.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:0.5,far:22});
    lights.daylight.shadow.mapSize.set(1024,1024);lights.daylight.shadow.normalBias=.035;lights.daylight.shadow.bias=-.00015;
    scene.add(lights.daylight);
    lights.ceiling=new THREE.SpotLight(0xffdfb8,42,14,1.2,.55,2);
    lights.ceiling.position.set(0,3.55,0);lights.ceiling.target.position.set(0,0,0);
    lights.ceiling.castShadow=true;lights.ceiling.shadow.mapSize.set(1024,1024);
    lights.ceiling.shadow.normalBias=.025;lights.ceiling.shadow.bias=-.0001;
    scene.add(lights.ceiling,lights.ceiling.target);
    lights.walls=[];
    for(const [x,z] of [[-3.7,-2.9],[3.7,-2.9],[-3.7,2.9],[3.7,2.9]]){
      const l=new THREE.PointLight(0xffbe7e,8,7,2);l.position.set(x,2.2,z);scene.add(l);lights.walls.push(l);
    }
    lights.globes=[];
    for(const [x,z] of [[-1.8,-.8],[1.8,-.8],[0,1.8]]){const l=new THREE.PointLight(0xffe2bd,12,8,2);l.position.set(x,2.65,z);scene.add(l);lights.globes.push(l);}
    const env=new RoomEnvironment();
    const pmrem=new THREE.PMREMGenerator(renderer);
    environmentTarget=pmrem.fromScene(env,0.04);
    scene.environment=environmentTarget.texture;
    env.dispose();pmrem.dispose();
    skies.day=makeSky(['#7193ac','#dce5db','#c8bea4']);skies.night=makeSky(['#060f25','#162b39','#29392d']);
    setupLook(canvas);
    observer=new ResizeObserver(resize);observer.observe($('viewport'));
    window.addEventListener('resize',resize,{passive:true});
  }
  function makeSky(colors){
    const canvas=document.createElement('canvas');canvas.width=16;canvas.height=128;
    const ctx=canvas.getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,128);
    colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));ctx.fillStyle=gradient;ctx.fillRect(0,0,16,128);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.EquirectangularReflectionMapping;return texture;
  }
  function visibility(name,visible){if(groups[name])groups[name].visible=visible;}
  let appliedView=null;
  function applyState(reset=false) {
    if(readiness!=='ready')return;
    visibility('Equipment_AC',state.ac);visibility('Equipment_Cabinets',state.cabinets);
    visibility('Furniture_Seating',state.seating);visibility('Furniture_Table',state.table);
    visibility('Equipment_TV',state.display==='tv');
    visibility('Equipment_Projector',state.display==='projector');visibility('Equipment_Screen',state.display==='projector');
    const ceiling=state.style==='program'||state.style==='cool';
    const wall=state.style==='program'||state.style==='warm';
    const globes=state.style==='globes';
    visibility('Lighting_Ceiling',ceiling);visibility('Lighting_Wall',wall);visibility('Lighting_Globes',globes);
    if(interiorReference)interiorReference.apply(state);
    const day=state.light==='day';
    scene.background=day?skies.day:skies.night;
    scene.environmentIntensity=day?0.55:0.13;
    lights.hemisphere.intensity=day?1.4:0.22;
    lights.hemisphere.color.set(day?0xdceafb:0x7184a7);
    lights.daylight.intensity=day?2.6:0.08;
    lights.daylight.color.set(day?0xffedcd:0x91b2e9);
    lights.ceiling.intensity=ceiling?(state.style==='cool'?55:42):0;
    lights.ceiling.color.set(state.style==='cool'?0xdcecff:0xffdfb8);
    lights.walls.forEach(l=>{l.intensity=wall?(state.style==='warm'?17:11):0;l.color.set(state.style==='warm'?0xffb86a:0xffd4a1);});
    lights.globes.forEach(l=>{l.intensity=globes?18:0;});
    for(const [name,color,strength] of [['Lighting_Ceiling',state.style==='cool'?0xdcecff:0xffdfb8,.45],['Lighting_Wall',0xffbd7b,.5],['Lighting_Globes',0xffdfb1,.65]]){
      groups[name].traverse(o=>{if(!o.isMesh)return;for(const m of (Array.isArray(o.material)?o.material:[o.material])){
        if(!m.isMeshStandardMaterial)continue;
        // Only emissive lamp surfaces; mounts retain their exported material.
        if(m.emissive && (m.emissive.getHex()!==0 || /bulb|emiss|light|globe|opal|led/i.test(m.name))){m.emissive.set(color);m.emissiveIntensity=strength;}
      }});
    }
    renderer.toneMappingExposure=day?1.0:1.12;
    if(interiorQuality)interiorQuality.apply(state).then(()=>{invalidate();updateUI();}).catch(error=>{
      lastError=String(error);announce('מפת התאורה לא נטענה. נסו מצב אחר או טענו מחדש.');
    });
    if(reset||appliedView!==state.view){
      const points={front:[0,1.55,3.5,0,.01],side:[3.2,1.55,1.8,.56,.015],center:[0,1.55,.1,0,.04]};
      const [x,y,z,angle,elevation]=points[state.view];camera.position.set(x,y,z);yaw=angle;pitch=elevation;appliedView=state.view;
    }
    updateCount++;updateCamera();
  }
  function updateCamera(){if(!camera)return;pitch=Math.max(-1.05,Math.min(1.05,pitch));yaw=((yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;camera.rotation.set(pitch,yaw,0,'YXZ');invalidate();}
  function moveLook(direction){
    if(readiness!=='ready')return;
    if(direction==='left')yaw+=.18;if(direction==='right')yaw-=.18;if(direction==='up')pitch+=.13;if(direction==='down')pitch-=.13;
    updateCount++;updateCamera();
  }
  document.querySelectorAll('[data-look]').forEach(b=>b.addEventListener('click',()=>moveLook(b.dataset.look)));
  $('reset-look').addEventListener('click',()=>{appliedView=null;applyState(true);});
  function setupLook(canvas){
    let pointer=null,lastX=0,lastY=0;
    canvas.addEventListener('pointerdown',e=>{
      if(readiness!=='ready'||(e.pointerType==='mouse'&&e.button!==0))return;
      pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(pointer);canvas.classList.add('dragging');canvas.focus({preventScroll:true});
    });
    canvas.addEventListener('pointermove',e=>{
      if(pointer!==e.pointerId)return;
      yaw-=(e.clientX-lastX)*.004;pitch-=(e.clientY-lastY)*.004;lastX=e.clientX;lastY=e.clientY;updateCount++;updateCamera();
    });
    const end=()=>{pointer=null;canvas.classList.remove('dragging');};
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
    canvas.addEventListener('keydown',e=>{
      const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
      if(keys[e.key]){e.preventDefault();moveLook(keys[e.key]);}
      if(e.key==='Home'){e.preventDefault();appliedView=null;applyState(true);}
    });
  }
  function resize(){
    if(!renderer||!camera)return;
    const box=$('viewport').getBoundingClientRect();if(!box.width||!box.height)return;
    renderer.setSize(Math.round(box.width),Math.round(box.height),false);camera.aspect=box.width/box.height;camera.updateProjectionMatrix();invalidate();
  }
  function invalidate(){
    if(pendingFrame||presentation!=='planning'||readiness!=='ready'||stage!=='interior'||document.hidden)return;
    pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;if(presentation==='planning'&&readiness==='ready'&&stage==='interior'){renderer.render(scene,camera);renderedFrames++;}});
  }
  updateUI();
  // Old validated view/light/display links arrive at the same canonical shell.
  if(['view','light','display'].some(key=>options[key].includes(params.get(key))))setStage('interior',{focus:false});
})();
