// The source scan, attribution and build steps are in
// assets/lingyin/hall-preview/ruins-icon.md. No remote textures.
import * as T from 'three';
import {makeGLTFLoader} from './gltf.js';
import {indexTransportMesh} from './transport_geometry_index.js';

function gilding(leaf){
  const m=new T.MeshStandardMaterial({name:'ruins-sculpted-gilt',roughness:.53,metalness:.63});
  m.customProgramCacheKey=()=> 'ruins-worn-leaf-2';
  m.onBeforeCompile=s=>{
    s.uniforms.goldLeaf={value:leaf};
    const vary='varying vec3 carving; varying vec4 wear;\n';
    s.vertexShader=vary+'attribute vec4 _finish;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncarving=position;wear=_finish;');
    s.fragmentShader=vary+'uniform sampler2D goldLeaf;\n'+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      vec3 w=pow(abs(N),vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      // Linear finish map. R is relief, G roughness, B leaf loss.
      vec3 p=carving*1.56;
      vec3 leaf=texture2D(goldLeaf,p.zy).rgb*w.x+texture2D(goldLeaf,p.xz).rgb*w.y
               +texture2D(goldLeaf,p.xy).rgb*w.z;
      vec2 track=carving.xy+carving.z*vec2(.67,.24);
      vec3 chips=texture2D(goldLeaf,track*.36).rgb;
      vec3 scale=texture2D(goldLeaf,track*4.7).rgb;
      float channel=wear.a*255./64.;
      float zone=floor(channel+.001);
      float detail=clamp((channel-zone)*1.016,0.,1.);
      float hair=1.-step(.5,abs(zone-2.));
      float skin=1.-step(.5,abs(zone-1.));
      float pearl=step(2.5,zone);
      float ao=wear.r;
      float cut=max(0.,wear.b-.50);
      float sheltered=clamp((1.-ao)*.93+.58*cut,0.,1.);
      float dust=pow(max(0.,N.y),2.)*(1.-.63*skin);
      float tide=1.-smoothstep(.1,1.36,carving.y);
      float grain=.57*scale.r+.43*leaf.r-.5;
      float loss=.49*chips.b+.44*leaf.b+.29*scale.b+.27*grain
          +.155*sheltered+.033*dust+.031*tide;
      float rubbed=smoothstep(.27,.407,loss-.046*skin);
      float clay=smoothstep(.356,.423,loss-.06*skin);
      float stain=smoothstep(.31,.56,chips.b+.19*sheltered+.078*tide);
      vec3 lacquer=mix(vec3(.096,.028,.013),vec3(.022,.064,.05),stain);
      vec3 gold=mix(vec3(.625,.344,.123),vec3(.25,.102,.033),rubbed);
      vec3 body=mix(gold,lacquer,clay);
      vec3 curls=mix(vec3(.015,.024,.030),vec3(.095,.065,.035),smoothstep(.19,.41,loss));
      body=mix(body,curls,hair);
      body=mix(body,vec3(.60,.48,.26),pearl);
      body*=.96+.94*grain-.29*cut;
      body*=1.-detail*mix(.28,.96,skin);
      diffuseColor.rgb=mix(body,vec3(.135,.104,.069),dust*.31);
      roughnessFactor=clamp(.395+.12*rubbed+.17*clay+.16*dust+.11*hair
        +.78*(leaf.g-.55)+.43*grain-.039*skin,.30,.89);
      metalnessFactor=mix(.812,.17,clay)*(.99-.44*dust-.29*hair);
      // Screen-space gradients of a real-world relief in metres. Filtering
      // removes the grain at long range without breaking the silhouette.
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      vec3 a=cross(ty,normal),b=cross(normal,tx);
      float det=dot(tx,a);
      float relief=(leaf.r*.00182+chips.b*.002+scale.r*.00123-.00113*clay)*(1.-.53*skin);
      vec3 grad=(dFdx(relief)*a+dFdy(relief)*b)*sign(det);
      normal=normalize(normal-grad/max(0.00000001,abs(det)));
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      // The global environment is outdoor sky. A recessed shrine sees
      // mostly dark rafters, the open front and the missing west roof bay.
      vec3 wn=inverseTransformDirection(normal,viewMatrix);
      vec3 view=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 R=reflect(-view,wn);
      vec3 bay=normalize(vec3(-.72,.68,.55));
      float exposure=wear.g;
      float front=max(0.,dot(wn,vec3(.26,-.25,.89)));
      float key=max(0.,dot(wn,bay))*exposure;
      float occ=.11+.89*ao*ao;
      float seam=1.-detail*skin*.78;
      float seat=smoothstep(.128,.49,carving.y-.078*abs(carving.x));
      reflectedLight.indirectSpecular*=occ*(.074+.14*max(0.,R.z));
      reflectedLight.indirectDiffuse*=occ*.47;
      reflectedLight.directDiffuse*=.56+.27*ao;
      reflectedLight.directSpecular*=.46+.37*ao;
      // Large angular light sources in the reflected direction. The bright
      // arc follows the view as one walks past; it is absent under the chin.
      float sheen=pow(max(0.,dot(R,bay)),mix(17.,3.,roughnessFactor));
      float entry=pow(max(0.,dot(R,normalize(vec3(.34,.01,1.)))),5.);
      vec3 bounce=vec3(.78,.81,.85)*key+vec3(.123,.106,.085)*front;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*occ*(bounce+.048)*(.35+.28*(1.-metalnessFactor));
      reflectedLight.indirectSpecular+=material.specularColor*occ*(
        vec3(1.,.96,.92)*sheen*exposure*1.41+vec3(.20,.18,.16)*entry);
      reflectedLight.indirectSpecular*=seam*(.42+.58*seat);
      reflectedLight.indirectDiffuse*=.36+.64*seat;
      float shelter=mix(.28,1.,seat)*mix(.46,1.,ao);
      reflectedLight.directDiffuse*=shelter;
      reflectedLight.directSpecular*=shelter*seam;
    `);
  };
  return m;
}

export async function installIcon(root,obstacles,z){
  const asset=file=>new URL('../assets/lingyin/hall-preview/'+file,import.meta.url).href;
  const [file,leaf]=await Promise.all([makeGLTFLoader().loadAsync(asset('ruins-icon.glb')),
    new T.TextureLoader().loadAsync(asset('gilt-leaf-finish.webp'))]);
  leaf.wrapS=leaf.wrapT=T.RepeatWrapping;
  const levels=['Near','Middle','Far'].map(key=>file.scene.getObjectByName(key).geometry);
  const m=gilding(leaf),mesh=new T.Mesh(levels[1],m);
  mesh.name='ruins-clay-scan';mesh.position.set(0,2.395,z);
  mesh.userData.impactSurface='stone';mesh.castShadow=true;mesh.receiveShadow=true;
  // Keep a single stable medium-mesh ray target regardless of camera zoom.
  const proxy=new T.Mesh(levels[1],m);
  proxy.matrixWorld=mesh.matrixWorld;
  indexTransportMesh(proxy);
  mesh.raycast=(ray,hits)=>{
    const first=hits.length;
    proxy.raycast(ray,hits);
    for(let i=first;i<hits.length;i++)hits[i].object=mesh;
  };
  obstacles.push(mesh);root.add(mesh);
  const focus=new T.Vector3(0,4.57,z+.5);
  const reference=Math.tan(75*Math.PI/360);
  let current=1;
  const update=camera=>{
    if(!camera)return;
    const magnification=camera.isPerspectiveCamera?Math.max(1,reference*camera.projectionMatrix.elements[5]):1;
    const distance=camera.position.distanceTo(focus)/magnification;
    const next=distance<(current===0?14:12)?0:distance<(current===2?30:34)?1:2;
    if(current!==next){current=next;mesh.geometry=levels[next];}
  };
  // Both sanctuaries share immutable decoded buffers, never a mesh or a finish.
  update.carving={levels,leaf};
  return update;
}
