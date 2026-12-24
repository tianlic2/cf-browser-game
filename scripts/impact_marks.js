// Surface decals share a single instanced draw. Each slot contains triangles cut
// directly from the visible receiver, with XY in decal UV space and Z in metres.
import * as THREE from 'three';
import { impactGeometryBlocks } from './impact_geometry.js';

const ROWS=8,VERTICES=96,LIFT=.0008;
const marks=['stone','metal','wood','cloth'];
let sharedMaps;

function pigmentMaps(){
  if(sharedMaps)return sharedMaps;
  const loader=new THREE.TextureLoader(),loads=[];
  function load(name,colorSpace){
    let texture;
    const url=new URL('../assets/impact-marks/'+name+'.png?v=2',import.meta.url);
    loads.push(new Promise((resolve,reject)=>{
      texture=loader.load(url.href,resolve,undefined,reject);
    }));
    texture.colorSpace=colorSpace;
    // The baker encodes atlas row zero at V=0, including the signed Y slope.
    texture.flipY=false;
    texture.anisotropy=4;
    return texture;
  }
  const color=load('pigment',THREE.SRGBColorSpace),response=load('surface',THREE.NoColorSpace);
  const ready=Promise.all(loads).then(()=>{sharedMaps.loaded=true;},error=>{
    console.warn('弹痕图集加载失败',error);
  });
  sharedMaps={color,response,ready,loaded:false};
  return sharedMaps;
}

function clip(poly,axis,bound,sign) {
  const out=[];
  for(let j=0;j<poly.length;j++){
    const a=poly[(j+poly.length-1)%poly.length],b=poly[j];
    const from=sign*(a.getComponent(axis)-bound),to=sign*(b.getComponent(axis)-bound);
    if((from<0)!==(to<0))out.push(a.clone().lerp(b,from/(from-to)));
    if(to>=0)out.push(b);
  }
  return out;
}

const localBox=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.024),new THREE.Vector3(.5,.5,.024));
function receiverTriangles(hit,matrix,instanceWorld) {
  const {object}=hit, g=object.geometry, p=g?.attributes.position;
  if(!p)return [];
  const world=object.isInstancedMesh && hit.instanceId!=null?instanceWorld:object.matrixWorld;
  const proj=new THREE.Matrix4().copy(matrix).invert().multiply(world);
  const region=localBox.clone().applyMatrix4(proj.clone().invert());
  const index=g.index, tri=[], v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  const cross=new THREE.Vector3(),edge=new THREE.Vector3(),box=new THREE.Box3();
  for(const b of impactGeometryBlocks(g)){
    if(!region.intersectsBox(b.bounds))continue;
    for(let j=b.start;j+2<b.end;j+=3){
      for(let h=0;h<3;h++)v[h].fromBufferAttribute(p,index?index.getX(j+h):j+h);
      if(!box.setFromPoints(v).intersectsBox(region))continue;
      for(const a of v)a.applyMatrix4(proj);
      if(!box.setFromPoints(v).intersectsBox(localBox))continue;
      cross.subVectors(v[1],v[0]).cross(edge.subVectors(v[2],v[0]));
      // XY are in decal diameters; reject sides perpendicular to the hit.
      if(Math.abs(cross.z)<.00001 || Math.abs(cross.z)*.22 < Math.hypot(cross.x,cross.y))continue;
      let poly=v;
      for(let axis=0;axis<3 && poly.length>=3;axis++){
        const limit=axis===2?.024:.5;
        poly=clip(poly,axis,-limit,1);poly=clip(poly,axis,limit,-1);
      }
      const order=cross.z<0?-1:1;
      for(let h=1;h+1<poly.length;h++){
        const pts=[poly[0],poly[order<0?h+1:h],poly[order<0?h:h+1]];
        const area=Math.abs((pts[1].x-pts[0].x)*(pts[2].y-pts[0].y)-(pts[2].x-pts[0].x)*(pts[1].y-pts[0].y));
        if(area>1e-7)tri.push({v:pts.map(a=>a.clone()),area});
      }
    }
  }
  if(tri.length>VERTICES/3)tri.sort((a,b)=>b.area-a.area);
  return tri.slice(0,VERTICES/3);
}

export function createImpactMarks(limit){
  const data=new Float32Array(VERTICES*limit*4);
  const shapes=new THREE.DataTexture(data,VERTICES,limit,THREE.RGBAFormat,THREE.FloatType);
  shapes.name='impact-receiver-triangles';shapes.needsUpdate=true;
  // gl_VertexID addresses the corresponding receiver triangle in each slot.
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(VERTICES*3),3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(VERTICES*3),3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(VERTICES*2),2));
  const state=new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('markState',state);
  const baked=new THREE.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('markBaked',baked);
  const heat=new THREE.InstancedBufferAttribute(new Float32Array(limit),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('markHeat',heat);
  const receiverLight={value:null};
  const maps=pigmentMaps();
  const material=new THREE.MeshStandardMaterial({map:maps.color,normalMap:maps.response,
    transparent:true,opacity:.97,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,flatShading:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uMarkShape={value:shapes};
    shader.uniforms.uReceiverLight=receiverLight;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      uniform highp sampler2D uMarkShape;
      uniform sampler2D uReceiverLight;
      attribute float instanceTile,instanceOpacity,markHeat;
      attribute vec4 markState;
      attribute vec3 markBaked;
      varying float vInstanceOpacity;
      varying vec3 vScorch;
      varying vec3 vReceiverLight;
      varying vec3 vMarkLight;`).replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 contactVertex=texelFetch(uMarkShape,ivec2(gl_VertexID,int(markState.x)),0).xyz;
      vMapUv=(contactVertex.xy+.5+vec2(mod(instanceTile,4.),floor(instanceTile/4.)))/vec2(4.,8.);
      vNormalMapUv=vMapUv;vScorch=vec3(contactVertex.xy,markHeat);
      vInstanceOpacity=instanceOpacity;vMarkLight=markState.yzw;
      vReceiverLight=texture2D(uReceiverLight,markBaked.xy).rgb*markBaked.z;`)
      .replace('#include <begin_vertex>','vec3 transformed=contactVertex;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying float vInstanceOpacity;
      varying vec3 vScorch;
      varying vec3 vReceiverLight;
      varying vec3 vMarkLight;`)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= vInstanceOpacity; if (diffuseColor.a<.002) discard;')
      .replace('#include <roughnessmap_fragment>',`vec4 relief=texture2D(normalMap,vMapUv);
        float roughnessFactor=max(.19,relief.a*(1.-.45*vMarkLight.z));`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=relief.b;')
      .replace('#include <normal_fragment_maps>',`vec2 slope=relief.rg*2.-1.;
        normal=normalize(tbn*vec3(slope,sqrt(max(.001,1.-dot(slope,slope)))));`)
      .replace('#include <opaque_fragment>',`
        if(vScorch.z<0.){
          vec2 p=vScorch.xy;
          float a=atan(p.y,p.x+.0001),r=length(p);
          float rim=abs(r-(.14+.022*cos(a*5.)));
          float veins=pow(max(0.,cos(a*5.+13.*r)),24.)*(1.-smoothstep(.09,.30,r));
          outgoingLight*=.38+.62*smoothstep(.11,.27,r);
          outgoingLight+=vec3(2.8,.46,.022)*(exp(-rim*55.)+veins)*(-vScorch.z-.08);
        }else if(vScorch.z>0.){
          vec2 p=vScorch.xy;
          float r=length(p)+.023*sin(atan(p.y,p.x+.0001)*7.)+.013*sin(68.*p.x+51.*p.y);
          float rim=exp(-abs(r-.134)*23.);
          vec3 arc=mix(vec3(.98,.36,.064),vec3(.12,.56,1.6),smoothstep(.32,.79,vScorch.z));
          outgoingLight*=mix(vec3(.42,.54,.69),vec3(1.),smoothstep(.11,.34,r));
          outgoingLight+=arc*rim*(vScorch.z-.08)*3.4;
        }
        #include <opaque_fragment>`)
      .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        irradiance*=mix(.18,1.,vMarkLight.x);
        irradiance+=vReceiverLight+vec3(1.78,1.40,.87)*vMarkLight.y;
        #ifdef USE_ENVMAP
          iblIrradiance*=mix(.12,1.,vMarkLight.x);
          radiance*=mix(.15,1.,vMarkLight.x);
        #endif`);
  };
  material.customProgramCacheKey=()=>'deformed-impact-receiver-v3';
  const pose=new THREE.Object3D();
  function stamp(mark,slot,hit,q,size,surface,finish,wet,lighting,normal,stretch){
    if(!maps.loaded)return false;
    pose.position.copy(hit.point);
    pose.quaternion.copy(q);
    pose.scale.set(size,size*stretch,1);
    pose.updateMatrix();
    const triangles=receiverTriangles(hit,pose.matrix,hit.object.isInstancedMesh?hitWorld(hit):null);
    if(!triangles.length)return false;
    pose.position.addScaledVector(normal,LIFT);pose.updateMatrix();mark.matrix.copy(pose.matrix);
    const start=slot*VERTICES*4;
    data.fill(0,start,start+VERTICES*4);
    let k=start;
    for(const tri of triangles)for(const v of tri.v){v.toArray(data,k);k+=4;}
    shapes.needsUpdate=true;
    const column=Math.max(0,marks.indexOf(surface));
    let row=Math.floor(Math.random()*ROWS);
    if(surface==='metal'){
      const painted=['cargo','cargo-doors','service-cabinet','bulkhead-plate','bulkhead-skirt'].includes(finish);
      row=row%4+(painted?4:0);
    }
    mark.tile=row*4+column;
    const p=pose.position;
    mark.sky=lighting?.skyVisibilityAt?.(p.x+normal.x*.14,p.y+normal.y*.14,p.z+normal.z*.14)??1;
    mark.lamp=lighting?.compartmentLightAt?.(p.x,p.y,p.z)??0;
    mark.wet=wet?1:0;
    // The ship's surfaces share a baked atlas. Sample at the resolved hit,
    // so exposed fibres and primer pick up the same indirect light as the panel.
    const receiver=hit.object.material;
    mark.bakedGain=0;
    if(lighting && receiver.lightMap && hit.uv1){
      receiverLight.value=receiver.lightMap;
      mark.bakedU=hit.uv1.x;mark.bakedV=hit.uv1.y;mark.bakedGain=receiver.lightMapIntensity;
    }
    return true;
  }
  const world=new THREE.Matrix4();
  function hitWorld(hit){hit.object.getMatrixAt(hit.instanceId??0,world);return world.premultiply(hit.object.matrixWorld);}
  return {geometry,material,state,baked,heat,stamp,ready:maps.ready};
}
