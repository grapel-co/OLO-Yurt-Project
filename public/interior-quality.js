/* Local photographic PBR + Cycles diffuse lighting. Keeps the existing journey and groups. */
export async function createInteriorQuality({THREE, renderer, model, groups, scene, lights, invalidate}) {
  const base = new URL('models/quality-v2/', location.href);
  const response = await fetch(new URL('manifest.json', base));
  if (!response.ok) throw new Error(`Quality manifest HTTP ${response.status}`);
  const manifest = await response.json();
  const loader = new THREE.TextureLoader(), cache = new Map(), baked = [], owned = [];
  const stats = {version:manifest.version, ready:false, pending:false, stateKey:null, materials:[], floorVertices:0, lightmapsLoaded:0, errors:[]};
  let token=0;
  const list=m=>Array.isArray(m)?m:[m];
  function texture(file, color, settings={}, lightmap=false) {
    const key=JSON.stringify([file,color,settings,lightmap]);
    if(!cache.has(key))cache.set(key,loader.loadAsync(new URL(file,base).href).then(t=>{
      t.flipY=false;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
      t.channel=lightmap?1:0;
      t.wrapS=THREE[settings.wrapS||'RepeatWrapping'];t.wrapT=THREE[settings.wrapT||'RepeatWrapping'];
      t.repeat.set(...(settings.repeat||[1,1]));
      t.generateMipmaps=!lightmap;t.minFilter=lightmap?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
      t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;owned.push(t);return t;
    }));
    return cache.get(key);
  }
  function staticDiffuseOnly(material) {
    material.userData.oloBakedStatic=true;
    material.aoMap=null;
    // r187 no longer multiplies lightMap response by PI. Our bake stores E/PI.
    material.lightMapIntensity=8*Math.PI;
    material.onBeforeCompile=shader=>{
      let maps=THREE.ShaderChunk.lights_fragment_maps;
      maps=maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );','');
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',
        'irradiance = vec3(0.0);\niblIrradiance = vec3(0.0);\n'+maps);
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);');
    };
    material.customProgramCacheKey=()=> 'olo-baked-static-r187-v2';
    material.needsUpdate=true;baked.push(material);
  }
  function floorUV(mesh) {
    const original=mesh.geometry.getAttribute('uv');if(!original)return;
    const uv=original.clone(),pos=mesh.geometry.getAttribute('position'),index=mesh.geometry.index;
    mesh.geometry.setAttribute('uv',uv);mesh.updateWorldMatrix(true,false);
    const points=new Array(pos.count),v=new THREE.Vector3();
    const phase=(board,center)=>{const s=Math.sin(board*17.138+center*43.71)*43758.5453;return s-Math.floor(s)};
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);points[i]=[v.x,v.z];
      uv.setXY(i,Math.max(0,Math.min(1,original.getX(i))),-v.z/.740+phase(Math.round(v.x/.18),0));
    }
    const count=index?index.count:pos.count;
    for(let i=0;i<count;i+=3){
      const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);
      let slope=null,intercept;
      for(let j=1;j<3;j++){
        const dv=original.getY(ids[j])-original.getY(ids[0]);
        if(Math.abs(dv)<1e-5)continue;
        const dz=points[ids[j]][1]-points[ids[0]][1];
        if(Math.abs(dz)<.05)continue;
        slope=dz/dv;intercept=points[ids[0]][1]-slope*original.getY(ids[0]);break;
      }
      if(slope===null||Math.abs(slope)>4||Math.abs(slope)<.1)continue;
      const middle=intercept+slope*.5,board=Math.round(points[ids[0]][0]/.18),offset=phase(board,Math.round(middle*1000)/1000);
      ids.forEach(id=>uv.setY(id,original.getY(id)*Math.abs(slope)/.740+offset));
    }
    uv.needsUpdate=true;stats.floorVertices+=pos.count;
  }
  model.updateMatrixWorld(true);
  const meshJobs=[];
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    obj.material=Array.isArray(obj.material)?obj.material.map(m=>m.clone()):obj.material.clone();
    const belongsTo = root=>{let n=obj;while(n){if(n===root)return true;n=n.parent}return false};
    const isStructure=!!groups.Structure&&belongsTo(groups.Structure);
    const isTable=!!groups.Furniture_Table&&belongsTo(groups.Furniture_Table);
    obj.layers.set(isStructure?0:1);
    for(const material of list(obj.material)){
      const recommendation=isTable&&material.name==='GLB natural oak grain'
        ? ['table_wood',{...manifest.materials.pine,repeat:[1,1],wrapS:'RepeatWrapping',normalScale:[.10,.10]}]
        : Object.entries(manifest.materials).find(([,r])=>r.materialNames.includes(material.name));
      if(recommendation){
        const [kind,r]=recommendation;
        if(kind==='pine')floorUV(obj);
        if(kind==='table_wood'){
          const uv=obj.geometry.getAttribute('uv').clone(),p=obj.geometry.getAttribute('position');
          for(let i=0;i<p.count;i++)uv.setXY(i,p.getZ(i)/.179,p.getX(i)/.740);
          obj.geometry.setAttribute('uv',uv);uv.needsUpdate=true;
        }
        const settings={wrapS:r.wrapS,wrapT:r.wrapT,repeat:kind==='pine'?[1,1]:r.repeat};
        meshJobs.push(Promise.all([
          texture(r.maps.basecolor,true,settings),texture(r.maps.normal,false,settings),texture(r.maps.roughness,false,settings)
        ]).then(([map,normal,roughness])=>{
          material.map=map;material.normalMap=normal;material.roughnessMap=roughness;
          material.color.set('#ffffff');material.roughness=1;material.metalness=0;
          material.normalMapType=THREE.TangentSpaceNormalMap;material.normalScale.set(...r.normalScale);
          material.envMapIntensity=kind==='pine'?.35:kind==='painted_wood'?.65:.12;material.needsUpdate=true;
          stats.materials.push({kind,name:material.name,hasNormal:true,hasRoughness:true});
        }));
      }
      const isThinPaint=/painted structure/.test(material.name);
      if(isThinPaint)material.envMapIntensity=.65;
      if(isStructure&&/ivory woven canvas|oak floor image grain/.test(material.name)){
        if(!obj.geometry.getAttribute('uv1'))throw new Error(`Quality UV1 missing: ${obj.name}`);
        staticDiffuseOnly(material);
      }
    }
  });
  await Promise.all(meshJobs);
  // Only removable objects cast onto this restrained contact catcher. Static shadows are baked.
  const catcher=new THREE.Mesh(new THREE.CircleGeometry(5.40,128),new THREE.ShadowMaterial({opacity:.17,depthWrite:false}));
  catcher.name='OLO dynamic equipment contacts';catcher.rotation.x=-Math.PI/2;catcher.position.y=.001;
  catcher.receiveShadow=true;catcher.renderOrder=1;scene.add(catcher);
  lights.daylight.shadow.camera.layers.set(1);lights.ceiling.shadow.camera.layers.set(1);
  function dynamic(state) {
    const day=state.light==='day',ceiling=['program','cool'].includes(state.style),wall=['program','warm'].includes(state.style),globes=state.style==='globes';
    scene.environmentIntensity=day?.22:.07;
    lights.hemisphere.intensity=day?.30:.10;
    lights.daylight.intensity=day?1.7:.015;
    lights.ceiling.intensity=ceiling?(state.style==='cool'?24:20):0;
    lights.walls.forEach(l=>l.intensity=wall?(state.style==='warm'?9:6):0);
    lights.globes.forEach(l=>l.intensity=globes?10:0);
    renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=day?1.0:1.4;
  }
  async function apply(state) {
    const current=++token,key=`${state.light}_${state.style}`,entry=manifest.states[key];
    if(!entry)throw new Error(`Quality light state missing: ${key}`);
    dynamic(state);
    if(stats.stateKey===key&&!stats.pending){invalidate();return;}
    stats.pending=true;
    try{
      const map=await texture(entry.file,true,{wrapS:'ClampToEdgeWrapping',wrapT:'ClampToEdgeWrapping'},true);
      if(current!==token)return;
      for(const material of baked){const first=!material.lightMap;material.lightMap=map;material.lightMapIntensity=entry.scale*Math.PI;if(first)material.needsUpdate=true;}
      stats.stateKey=key;stats.lightmapsLoaded=Array.from(cache.keys()).filter(k=>k.includes('lightmaps/')).length;
      stats.ready=true;invalidate();
    }catch(error){if(current===token)stats.errors.push(String(error));throw error}
    finally{if(current===token)stats.pending=false}
  }
  return {stats,apply,dispose(){++token;owned.forEach(t=>t.dispose());scene.remove(catcher);catcher.geometry.dispose();catcher.material.dispose();}};
}
