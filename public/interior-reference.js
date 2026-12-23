/* Reference-led, provisional visual finishes. Not a fire-safety or construction design. */
export async function createInteriorReference({THREE, scene, model, groups, lights, renderer}) {
  const root=new THREE.Group();root.name='OLO reference finishes';scene.add(root);
  const roof=new THREE.Group();roof.name='Timber roof lining';root.add(roof);
  const white=new THREE.Group();white.name='Sprinklers white';root.add(white);
  const timber=new THREE.Group();timber.name='Sprinklers timber-clad';root.add(timber);
  const owned=[],textures=[];
  const loader=new THREE.TextureLoader();
  const load=async(file,color)=>{
    const t=await loader.loadAsync(new URL(`models/quality-v2/maps/${file}`,location.href).href);
    t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());textures.push(t);return t;
  };
  const [map,normalMap,roughnessMap]=await Promise.all([load('pine_basecolor.jpg',true),load('pine_normal_gl.jpg',false),load('pine_roughness.jpg',false)]);
  const wood=new THREE.MeshStandardMaterial({name:'Reference honey timber lining',map,normalMap,roughnessMap,normalScale:new THREE.Vector2(.08,.08),color:0xdcc4a1,roughness:.9,metalness:0,side:THREE.DoubleSide,vertexColors:true,envMapIntensity:.3});
  // Retain photographic grain without the worn-floor scan's strong dark striping.
  wood.roughnessMap=null;wood.roughness=.94;
  wood.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', 'sampledDiffuseColor.rgb = mix(vec3(0.66,0.49,0.31), sampledDiffuseColor.rgb, 0.24); diffuseColor *= sampledDiffuseColor;'));};
  wood.customProgramCacheKey=()=> 'olo-subtle-honey-roof-v1';
  const casing=wood.clone();casing.vertexColors=false;casing.color.set(0xb58b59);
  const pipeMat=new THREE.MeshStandardMaterial({name:'Reference white pipe enamel',color:0xeeeae1,roughness:.5,metalness:.08});
  const headMat=new THREE.MeshStandardMaterial({name:'Exposed sprinkler heads',color:0xc4b796,roughness:.35,metalness:.55});
  const valveMat=new THREE.MeshStandardMaterial({color:0x52534b,roughness:.55,metalness:.45});
  owned.push(wood,casing,pipeMat,headMat,valveMat);
  // Tapered strips, physically scaled photographic grain, tiny open seams and staggered end joints.
  const pos=[],uv=[],colors=[],N=112,inner=.79,outer=5.46;
  const height=r=>2.40+(outer-r)*1.70/(outer-inner)-.035;
  function quad(vertices,coords,shade){
    for(const i of [0,1,2,0,2,3]){pos.push(...vertices[i]);uv.push(...coords[i]);colors.push(shade,shade,shade);}
  }
  for(let i=0;i<N;i++){
    const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,phase=(i*.61803398875)%1;
    let r=inner;let segment=0;
    while(r<outer){
      const end=Math.min(outer,r+(segment===0?.65+phase*.65:1.24));
      const r0=r+.0015,r1=end-.0015;
      const aa=a+.0015/r0,bb=b-.0015/r0;
      const point=(radius,angle)=>[radius*Math.cos(angle),height(radius),radius*Math.sin(angle)];
      const w0=r0*(bb-aa)/.179,w1=r1*(b-a-.003/r1)/.179;
      const v0=(r-inner)*1.063/.740+phase,v1=(end-inner)*1.063/.740+phase;
      quad([point(r0,aa),point(r1,a+.0015/r1),point(r1,b-.0015/r1),point(r0,bb)],[[0,v0],[0,v1],[w1,v1],[w0,v0]],.91+((i*17)%11)*.009);
      r=end;segment++;
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const lining=new THREE.Mesh(geometry,wood);lining.name='112 radial timber board strips';lining.layers.set(1);roof.add(lining);
  // Warm only the upper painted structure; retain wall lattice, furniture and canvas materials.
  const recolored=[];model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material)||!/neutral off-white painted structure/.test(o.material.name))return;
    const p=o.geometry.getAttribute('position'),rgb=new Float32Array(p.count*3),v=new THREE.Vector3(),honey=new THREE.Color(0xcba776);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      const c=v.y>2.385?honey:new THREE.Color(0xffffff);rgb.set([c.r,c.g,c.b],i*3);
    }
    o.geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));o.material.vertexColors=true;o.material.needsUpdate=true;recolored.push(o.name);
  });
  const cylinders=[],heads=[],cases=[],valves=[];
  const v=(r,a,y)=>new THREE.Vector3(r*Math.cos(a),y,r*Math.sin(a));
  const segment=(array,a,b,radius)=>{const d=new THREE.Vector3().subVectors(b,a);array.push({p:a.clone().add(b).multiplyScalar(.5),q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()),s:new THREE.Vector3(radius,d.length(),radius)});};
  // Closed ring and eight rising branches. All dimensions are visual approximations only.
  for(let i=0;i<96;i++){
    const a=i*Math.PI*2/96,b=(i+1)*Math.PI*2/96;
    segment(cylinders,v(5.1,a,2.28),v(5.1,b,2.28),.020);
    segment(cases,v(5.1,a,2.28),v(5.1,b,2.28),.045);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4+.12;
    const start=v(5.1,a,2.28),end=v(1.05,a,3.72);segment(cylinders,start,end,.018);
    for(const r of [1.4,3.35,4.9]){
      const y=2.28+(5.1-r)*1.44/4.05,p=v(r,a,y);
      segment(cylinders,p,p.clone().add(new THREE.Vector3(0,-.075,0)),.013);
      heads.push({p:p.clone().add(new THREE.Vector3(0,-.083,0)),q:new THREE.Quaternion(),s:new THREE.Vector3(.033,.009,.033)});
    }
  }
  const riser=v(5.05,-.35,0);segment(cylinders,riser.clone().setY(.18),riser.clone().setY(2.28),.025);
  segment(cylinders,riser.clone().setY(2.28),v(5.1,-.35,2.28),.025);
  valves.push({p:riser.clone().setY(1.18),q:new THREE.Quaternion(),s:new THREE.Vector3(.11,.20,.09)});
  function instances(parent,name,items,geo,material){
    const mesh=new THREE.InstancedMesh(geo,material,items.length),m=new THREE.Matrix4();
    items.forEach((it,i)=>{m.compose(it.p,it.q,it.s);mesh.setMatrixAt(i,m);});
    mesh.name=name;mesh.layers.set(1);mesh.instanceMatrix.needsUpdate=true;parent.add(mesh);return mesh;
  }
  instances(white,'White ring branches and riser',cylinders,new THREE.CylinderGeometry(1,1,1,10),pipeMat);
  instances(white,'Exposed heads',heads,new THREE.CylinderGeometry(1,1,1,10),headMat);
  instances(white,'Riser valve',valves,new THREE.BoxGeometry(1,1,1),valveMat);
  // The casing option adds timber only around the perimeter; heads/branches/riser remain exposed.
  instances(timber,'Timber perimeter casing',cases,new THREE.BoxGeometry(2,1,2),casing);
  for(const light of Object.values(lights).flat())if(light?.isLight)light.layers.enable(1);
  const bounce=new THREE.HemisphereLight(0xffe8ca,0x927555,.75);bounce.layers.set(1);root.add(bounce);
  // Sixteen thin floor chairs near the perimeter, facing the clear shared centre.
  // Existing functional groups remain the source of visibility, not a second toggle system.
  const supplements=[];
  function roundedBox(w,h,d,r){
    const g=new THREE.BoxGeometry(w,h,d,8,6,8),p=g.attributes.position;
    const v=new THREE.Vector3(),c=new THREE.Vector3(),delta=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);c.set(Math.max(-w/2+r,Math.min(w/2-r,v.x)),Math.max(-h/2+r,Math.min(h/2-r,v.y)),Math.max(-d/2+r,Math.min(d/2-r,v.z)));
      delta.subVectors(v,c).normalize().multiplyScalar(r);v.copy(c).add(delta);p.setXYZ(i,v.x,v.y,v.z);
    }
    g.computeVertexNormals();return g;
  }
  let fabric;
  groups.Furniture_Seating.traverse(o=>{if(o.isMesh){o.visible=false;for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(/upholstery/.test(m.name))fabric=m.clone();}});
  fabric=fabric||new THREE.MeshStandardMaterial();fabric.name='Reference warm greige upholstery';fabric.color.set(0xe1d2b8);fabric.roughness=1;fabric.envMapIntensity=.2;owned.push(fabric);
  const seam=fabric.clone();seam.color.set(0x8e8677);owned.push(seam);
  const seats=[],backs=[],seatSeams=[],backSeams=[];
  for(let i=0;i<16;i++){
    const a=Math.PI*2*i/16+.12,r=4.05,rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-Math.PI/2-a);
    const centre=v(r,a,.085),backOffset=new THREE.Vector3(0,.275,-.25).applyQuaternion(rotation);
    const lean=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/15);
    seats.push({p:centre,q:rotation,s:new THREE.Vector3(1,1,1)});
    backs.push({p:centre.clone().add(backOffset),q:rotation.clone().multiply(lean),s:new THREE.Vector3(1,1,1)});
    seatSeams.push({p:centre.clone().add(new THREE.Vector3(0,.022,0)),q:rotation,s:new THREE.Vector3(1,1,1)});
    backSeams.push({p:centre.clone().add(backOffset).add(new THREE.Vector3(0,.17,0)),q:rotation.clone().multiply(lean),s:new THREE.Vector3(1,1,1)});
  }
  supplements.push(instances(groups.Furniture_Seating,'16 thin upholstered seat pads',seats,roundedBox(.56,.085,.64,.036),fabric));
  supplements.push(instances(groups.Furniture_Seating,'16 gently leaning low backs',backs,roundedBox(.56,.58,.065,.029),fabric));
  supplements.push(instances(groups.Furniture_Seating,'Seat edge stitched seams',seatSeams,roundedBox(.561,.0025,.641,.0012),seam));
  supplements.push(instances(groups.Furniture_Seating,'Back stitched seams',backSeams,roundedBox(.561,.0025,.066,.0012),seam));
  supplements.forEach(o=>{o.castShadow=true;o.receiveShadow=true;});
  // Three paper lanterns: softly flattened globes, fine horizontal ribs and visible cords.
  groups.Lighting_Globes.traverse(o=>{if(o.isMesh)o.visible=false;});
  const paper=new THREE.MeshStandardMaterial({name:'Warm paper pendants',color:0xffeed2,roughness:1,emissive:0xffd79a,emissiveIntensity:.4});
  const paperRib=new THREE.MeshStandardMaterial({color:0xcab895,roughness:1});const cord=new THREE.MeshStandardMaterial({color:0x80766a,roughness:.9});owned.push(paper,paperRib,cord);
  const lanterns=[],ribs=[],cords=[];
  lights.globes[2].position.set(0,2.60,-.6);
  for(const [i,x,z,y] of [[0,-1.8,-.8,2.72],[1,1.8,-.8,2.82],[2,0,-.6,2.60]]){
    const radius=i===2?.23:.29;
    lanterns.push({p:new THREE.Vector3(x,y,z),q:new THREE.Quaternion(),s:new THREE.Vector3(radius,radius*1.12,radius)});
    for(let j=1;j<15;j++){
      const lat=j*Math.PI/15,rr=Math.sin(lat)*radius;
      ribs.push({p:new THREE.Vector3(x,y+Math.cos(lat)*radius*1.12,z),q:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2),s:new THREE.Vector3(rr,rr,rr)});
    }
    segment(cords,new THREE.Vector3(x,y+radius*1.12,z),new THREE.Vector3(x,height(Math.hypot(x,z))-.03,z),.004);
  }
  supplements.push(instances(groups.Lighting_Globes,'Three warm paper pendants',lanterns,new THREE.SphereGeometry(1,32,24),paper));
  supplements.push(instances(groups.Lighting_Globes,'Fine paper lantern ribs',ribs,new THREE.TorusGeometry(1,.005,4,48),paperRib));
  supplements.push(instances(groups.Lighting_Globes,'Pendant cords',cords,new THREE.CylinderGeometry(1,1,1,6),cord));
  const stats={seating:{count:16,radius:4.05,seat:[.56,.64,.085],back:[.56,.065,.58],leanDegrees:12},paperPendants:3,version:'reference-timber-v1' ,visualProposalOnly:true,roof:{visible:true,strips:N,vertices:pos.length/3,recolored},sprinkler:'white',visibility:{},exposedHeads:heads.length,extraDrawCalls:12};
  function apply(state){
    white.visible=state.sprinkler!=='none';timber.visible=state.sprinkler==='timberclad';
    bounce.intensity=state.light==='day'?.72:.36;
    bounce.color.set(state.style==='cool'?0xe7ecf0:0xffe8ca);
    stats.sprinkler=state.sprinkler;stats.visibility={white:white.visible,timberclad:timber.visible,heads:white.visible};stats.roof.visible=roof.visible;
  }
  return {stats,apply,dispose(){root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});supplements.forEach(o=>{o.geometry.dispose();o.parent?.remove(o);});owned.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());scene.remove(root);}};
}
