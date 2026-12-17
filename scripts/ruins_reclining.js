// The horizontal figure has its own relief and baked visibility field.
// Asset provenance and rebuild commands are in ruins-nirvana.md.
import * as T from 'three';
import {makeGLTFLoader} from './gltf.js';
import {indexTransportMesh} from './transport_geometry_index.js';

export async function loadCarving(){
  const asset=file=>new URL('../assets/lingyin/hall-preview/'+file,import.meta.url).href;
  const [model,marl]=await Promise.all([
    makeGLTFLoader().loadAsync(asset('ruins-nirvana.glb')),
    new T.TextureLoader().loadAsync(asset('ruins-marl.png'))
  ]);
  marl.wrapS=marl.wrapT=T.RepeatWrapping;
  const levels=['Near','Middle','Far'].map(name=>model.scene.getObjectByName(name).geometry);
  return {levels,marl};
}

function limestone(stone,marl){
  const m=new T.MeshStandardMaterial({name:'ruins-waterworn-limestone',roughness:.85});
  m.customProgramCacheKey=()=> 'ruins-marl-relief-1';
  m.onBeforeCompile=s=>{
    s.uniforms.bedrock={value:stone.map};
    s.uniforms.minerals={value:marl};
    s.uniforms.roughStone={value:stone.roughnessMap};
    const vary='varying vec3 rockP; varying vec4 cutStone, exposureField;\n';
    s.vertexShader=vary+'attribute vec4 _visibility, _carving;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrockP=position;cutStone=_carving;exposureField=_visibility;');
    s.fragmentShader=vary+`
      uniform sampler2D bedrock, minerals, roughStone;
      vec3 rockSample(sampler2D tex, vec3 uv, vec3 w){
        return texture2D(tex,uv.zy).rgb*w.x+texture2D(tex,uv.xz).rgb*w.y+texture2D(tex,uv.xy).rgb*w.z;
      }
    `+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      vec3 w=pow(abs(N),vec3(4.)); w/=max(.001,dot(w,vec3(1.)));
      float ambient=exposureField.x;
      float rounded=smoothstep(.51,.86,exposureField.z);
      float groove=1.-smoothstep(.15,.48,exposureField.z);
      float seam=clamp((1.-ambient)*.68+groove*.54,0.,1.);
      float cloth=cutStone.r, hair=cutStone.g;
      float face=clamp(1.-cloth-hair,0.,1.);
      // A common bed of stone crosses the breaks between hand, wrist and
      // tunic. Sand inclusions, spalls and calcite have independent scales.
      vec3 p=rockP;
      vec3 block=rockSample(bedrock,p*.404,w);
      vec3 rough=rockSample(roughStone,p*.404,w);
      vec3 chip=rockSample(minerals,p*.82,w);
      vec3 sand=rockSample(minerals,p*2.36+vec3(.09,.26,.58),w);
      vec2 plane=vec2(p.z+.42*p.x,p.y-.33*p.x);
      vec3 scale=texture2D(minerals,plane*vec2(.257,.221)).rgb;
      vec3 seep=texture2D(minerals,plane*vec2(.88,.113)+.11*scale.rb).rgb;
      float grain=dot(block,vec3(.27,.61,.12));
      float scar=smoothstep(.025,.15,.145-grain);
      float pocket=smoothstep(.29,.69,.64-chip.r+.22*(.5-sand.r)+.12*seam);
      float salts=smoothstep(.69,.86,sand.g+.63*(chip.b-.44)+.52*(scale.b-.43));
      float tide=1.-smoothstep(-3.04,-2.47,p.y+.29*(chip.b-.49)+.18*(scale.b-.47));
      float wash=smoothstep(.37,.84,1.-seep.b+.42*(.45-scale.b)+.17*seam);
      float damp=clamp(.84*tide+.49*wash+.22*seam,0.,1.);
      float chalk=clamp(.87+1.4*(grain-.135)+.61*(chip.g-.5)+.43*(scale.b-.45)
                    +.69*(sand.g-.5)+.12*rounded-.23*groove-.32*pocket-.24*scar,.25,1.49);
      // Exposed skin was burnished more finely than the coarser robe.
      chalk=mix(chalk,.95,.21*face+.069*cloth);
      vec3 body=mix(vec3(.303,.283,.233),vec3(.383,.347,.286),face);
      body=mix(body,vec3(.098,.092,.077),hair);
      // Remnants of ferric ochre are confined to the raised selvage,
      // rubbed through at crests. They use the actual curved fold mask.
      float ground=cutStone.b*smoothstep(.22,.76,.47*scale.b+.49*chip.g+.26*seep.g-.31*rounded);
      body=mix(body,vec3(.402,.225,.083),ground*.79);
      body*=chalk*cutStone.a;
      body=mix(body,vec3(.082,.063,.037)*chalk,clamp(wash*.35+.11*seam,0.,.53));
      body+=vec3(.102,.097,.082)*salts*(.53+.47*rounded);
      float ledge=smoothstep(.16,.8,N.y)*smoothstep(-2.1,-.78,p.y);
      float moss=smoothstep(.68,.87,1.-scale.b*.57-chip.b*.34+.21*ledge+.19*tide+.08*seam);
      body=mix(body,vec3(.071,.083,.037)*(.47+chip.g),moss*(.14+.62*ledge+.47*tide));
      diffuseColor.rgb=body*(1.-.39*damp);
      roughnessFactor=clamp(.565+.31*rough.g+.23*(chip.g-.5)+.14*pocket-.069*rounded-.36*damp,.283,.96);
      // Screen derivatives of metric relief avoid seams at the tri-planar
      // transitions. High frequencies disappear with the mip chain.
      float h=(chip.r*.0068+sand.r*.00163+grain*.0074-.0018*pocket-.0016*scar)
               *(1.-.24*face-.13*rounded);
      vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
      vec3 a=cross(v,normal),b=cross(normal,u);
      float det=dot(u,a);
      vec3 slope=(a*dFdx(h)+b*dFdy(h))*sign(det)/max(abs(det),1.e-8);
      normal=normalize(normal-slope*min(1.,.41/max(length(slope),.001)));
    `)
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      vec3 wallN=inverseTransformDirection(normal,viewMatrix);
      vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 R=reflect(-eye,wallN);
      float sky=exposureField.y;
      float seat=smoothstep(-3.023,-2.711,p.y)*smoothstep(-21.64,-20.33,p.x);
      float cavity=(.089+.911*ambient*(.2+.8*ambient))*(.13+.87*seat);
      // The upper slit admits a broad cool key; warm masonry on the
      // sun-facing lip and blue-green pool each have a smaller source.
      float slit=smoothstep(-18.16,-15.24,p.z)*(1.-smoothstep(-11.32,-8.49,p.z));
      vec3 dir=normalize(vec3(.465,.802,.375));
      float key=max(0.,dot(wallN,dir))*sky;
      float rim=max(0.,dot(wallN,normalize(vec3(-.54,.82,.22))));
      float pool=max(0.,dot(wallN,vec3(.42,-.84,-.25)));
      float entry=max(0.,dot(wallN,vec3(.54,.07,-.84)));
      reflectedLight.indirectDiffuse*=vec3(.138,.15,.161)*cavity;
      reflectedLight.indirectSpecular*=.045*cavity;
      reflectedLight.directDiffuse*=.48*(.32+.68*ambient);
      reflectedLight.directSpecular*=.65*ambient;
      vec3 sunWell=vec3(.71,.759,.807)*key*(.24+.76*slit);
      vec3 edge=vec3(.72,.573,.394)*rim*slit;
      vec3 bounce=vec3(.053,.149,.131)*pool+vec3(.14,.143,.124)*entry;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*((sunWell+edge)*(.23+.77*cavity)
          +(bounce+.065)*cavity);
      float spec=pow(max(0.,dot(R,dir)),mix(57.,4.,roughnessFactor));
      reflectedLight.indirectSpecular+=material.specularColor*vec3(.83,.935,1.)*
          spec*sky*cavity*(.21+slit)*(.55+1.42*damp);
    `);
  };
  return m;
}

export function reclining(root,obstacles,stone,{levels,marl}){
  const group=new T.Group();group.name='ruins-reclining';root.add(group);
  const m=limestone(stone,marl),mesh=new T.Mesh(levels[1],m);
  mesh.name='ruins-nirvana';mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.userData.impactSurface='stone';
  // One stationary ray target for every zoom. The pool relief and bed
  // masks also project this middle level once at map creation.
  const proxy=new T.Mesh(levels[1],m);proxy.matrixWorld=mesh.matrixWorld;
  indexTransportMesh(proxy);
  mesh.raycast=(ray,hits)=>{
    const start=hits.length;
    proxy.raycast(ray,hits);
    for(let i=start;i<hits.length;i++)hits[i].object=mesh;
  };
  group.add(mesh);obstacles.push(mesh);
  const box=new T.Box3(new T.Vector3(-21.52,-3.024,-17.63),new T.Vector3(-19.26,-.47,-6.91));
  const reference=Math.tan(75*Math.PI/360);
  let current=1;
  return camera=>{
    if(!camera)return;
    const magnification=camera.isPerspectiveCamera?Math.max(1,reference*camera.projectionMatrix.elements[5]):1;
    const d=box.distanceToPoint(camera.position)/magnification;
    const next=d<(current===0?8:6.6)?0:d<(current===2?14:17)?1:2;
    if(next!==current){mesh.geometry=levels[next];current=next;}
  };
}
