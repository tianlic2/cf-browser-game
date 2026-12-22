import * as T from 'three';
import {distantPatrolGeometry} from './sentinel_uniform.js';

// Static, world-space batches only. Keep the original geometry for raycasts,
// shadow generation and other cameras. Keep cell indices immutable on the GPU.
// Panning the camera only changes which index ranges are submitted.
const buildings = new Set(['court','gate','library','cloister','walls','sanctum','joinery',
  'belfry','memorial','heights','grotto']);
const landscape = new Set(['ruins-understorey','ruins-canopy','ruins-distant-forest',
  'ruins-distant-trunks','ruins-venerable-trees','ruins-leaf-drifts','ruins-meadow',
  'ruins-trailing-ivy','ruins-ravine','ruins-ravine-pines','ruins-mountain-ridges']);
const identity = new T.Matrix4();

// These kit meshes already share the same world coordinates and material.
// Share a buffer per finish, even when several wings are in view. The
// original meshes keep their local indices, draw ranges and ray trees.
function combine(items) {
  const g=new T.BufferGeometry();
  let vertices=0,count=0;
  for(const {source} of items){
    vertices+=source.attributes.position.count;
    count+=source.index?.count??source.attributes.position.count;
  }
  for(const [name,attr] of Object.entries(items[0].source.attributes)){
    const data=new attr.array.constructor(vertices*attr.itemSize);
    let offset=0;
    for(const {source} of items){
      const a=source.attributes[name];
      data.set(a.array,offset);
      offset+=a.array.length;
    }
    g.setAttribute(name,new T.BufferAttribute(data,attr.itemSize,attr.normalized));
  }
  const ids=vertices<65535?new Uint16Array(count):new Uint32Array(count);
  let base=0,cursor=0;
  for(const {source} of items){
    const src=source.index?.array,n=source.attributes.position.count;
    for(let i=0,limit=src?src.length:n;i<limit;i++)ids[cursor++]=base+(src?src[i]:i);
    base+=n;
  }
  g.setIndex(new T.BufferAttribute(ids,1));
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

function partition(source, pitch, margin) {
  const pos=source.attributes.position.array, indices=source.index.array;
  const bins=new Map();
  // The centroid only chooses a bin. Cull against the union of the actual
  // vertices, including any long triangles crossing the cell boundary.
  const inv=1/(pitch*3);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=Math.floor((pos[a]+pos[b]+pos[c])*inv);
    const y=Math.floor((pos[a+1]+pos[b+1]+pos[c+1])*inv);
    const z=Math.floor((pos[a+2]+pos[b+2]+pos[c+2])*inv);
    const key=x+1024*(z+1024*y);
    let bin=bins.get(key);
    if(!bin){
      bin={bounds:new T.Box3(),faces:[],x,z};
      bins.set(key,bin);
    }
    const {min,max}=bin.bounds;
    for(let j=i;j<i+3;j++){
      const k=indices[j]*3,px=pos[k],py=pos[k+1],pz=pos[k+2];
      min.x=Math.min(min.x,px);min.y=Math.min(min.y,py);min.z=Math.min(min.z,pz);
      max.x=Math.max(max.x,px);max.y=Math.max(max.y,py);max.z=Math.max(max.z,pz);
      bin.faces.push(indices[j]);
    }
  }
  if(bins.size<2)return null;
  const ranges=indices.length>=36000?Array.from({length:4},()=>({start:0,count:0,materialIndex:0})):null;
  const {min,max}=source.boundingBox;
  const across=max.x-min.x>1.65*(max.z-min.z);
  const cells=ranges?cluster(Array.from(bins.values())):
    Array.from(bins.values()).sort((a,b)=>across?a.x-b.x||a.z-b.z:a.z-b.z||a.x-b.x);
  const draw=new T.BufferGeometry(),ids=new indices.constructor(indices.length);
  let offset=0;
  for(const cell of cells){
    cell.bounds.expandByScalar(margin);
    cell.start=offset;
    ids.set(cell.faces,offset);
    offset+=cell.faces.length;
    cell.end=offset;
    cell.faces=null;
  }
  for(const [key,attr] of Object.entries(source.attributes))draw.setAttribute(key,attr);
  draw.setIndex(new T.BufferAttribute(ids,1));
  draw.boundingBox=source.boundingBox;draw.boundingSphere=source.boundingSphere;
  return {cells,draw,ranges};
}

// Order the large patches by spatial neighbourhood. A single range from
// the first to the last visible bin can otherwise include an entire hidden
// wing of the temple. Keep contiguous small gaps to amortize draw overhead.
function cluster(cells){
  if(cells.length<=2)return cells;
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const c of cells){
    x0=Math.min(x0,c.x);x1=Math.max(x1,c.x);z0=Math.min(z0,c.z);z1=Math.max(z1,c.z);
  }
  cells.sort(x1-x0>z1-z0?(a,b)=>a.x-b.x||a.z-b.z:(a,b)=>a.z-b.z||a.x-b.x);
  const mid=cells.length>>1;
  return cluster(cells.slice(0,mid)).concat(cluster(cells.slice(mid)));
}

// At most three extra draws per large material. Reuse the existing buffer,
// group records and material, including on rapid 180 degree turns.
function select({cells,draw,ranges},frustum){
  let first=0,last=cells.length-1;
  while(first<=last&&!frustum.intersectsBox(cells[first].bounds))first++;
  draw.groups.length=0;
  if(first>last){draw.setDrawRange(0,0);return;}
  while(last>first&&!frustum.intersectsBox(cells[last].bounds))last--;
  const start=cells[first].start;
  draw.setDrawRange(start,cells[last].end-start);
  if(!ranges||draw.drawRange.count<18000)return;
  let end=cells[first].end,n=0;
  for(let i=first+1;i<=last;i++){
    const cell=cells[i];
    if(i!==last&&!frustum.intersectsBox(cell.bounds))continue;
    const gap=cell.start-end;
    if(gap>=13500){
      // Retain the three largest invisible intervals in submission order.
      let slot=n;
      if(n===3){
        slot=ranges[0].count<ranges[1].count?0:1;
        if(ranges[2].count<ranges[slot].count)slot=2;
      }
      if(n<3||gap>ranges[slot].count){
        const record=ranges[slot];
        for(;slot<n-1;slot++)ranges[slot]=ranges[slot+1];
        record.start=end;record.count=gap;
        ranges[slot]=record;
        if(n<3)n++;
      }
    }
    end=cell.end;
  }
  if(!n)return;
  let offset=start;
  for(let i=0;i<=n;i++){
    const record=ranges[i];
    const stop=i<n?record.start:end;
    const next=stop+record.count;
    record.start=offset;record.count=stop-offset;
    draw.groups.push(record);
    offset=next;
  }
}

// The directional pass already writes a 24-bit depth attachment. On WebGL2
// keep that attachment sampleable, alongside Three's packed colour map for
// characters and other materials. No extra shadow pass or per-frame copy.
//
// Three r160's PCFSoft kernel along either axis is [1-f, 1, 1, f] / 3.
// Two linearly filtered depth comparisons reproduce those weights, so the
// 4x4 footprint takes four filtered lookups instead of 16 RGBA unpacks.
const compareSun=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 1 && defined( SHADOWMAP_TYPE_PCF_SOFT )
  uniform highp sampler2DShadow estateSun;
  float filteredSun(vec2 size, float bias, vec4 coord){
    vec3 p=coord.xyz/coord.w;
    p.z+=bias;
    if(any(lessThan(p.xy,vec2(0.))) || any(greaterThan(p,vec3(1.))))return 1.;
    vec2 f=fract(p.xy*size+.5);
    vec2 a=2.-f, b=1.+f;
    vec2 lo=p.xy+(-f-1.+1./a)/size;
    vec2 hi=p.xy+(1.-f+f/b)/size;
    vec2 rows=vec2(
      a.x*texture(estateSun,vec3(lo,p.z))+b.x*texture(estateSun,vec3(hi.x,lo.y,p.z)),
      a.x*texture(estateSun,vec3(lo.x,hi.y,p.z))+b.x*texture(estateSun,vec3(hi,p.z)));
    return dot(rows,vec2(a.y,b.y))*(1./9.);
  }
#endif
`;
const packedSun='getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
const lights=T.ShaderChunk.lights_fragment_begin;
const filteredLights=lights.replace(packedSun,
  'filteredSun( directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] )');
function sunReceivers(batches){
  const depth={value:null};
  const receivers=new Set();
  for(const {items,material} of batches){
    if(items.some(i=>i.mesh.receiveShadow)&&(material.isMeshStandardMaterial||material.isMeshLambertMaterial))
      receivers.add(material);
  }
  function attach(material){
    const prepare=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
      prepare.call(this,shader,renderer);
      // The hall extends the original wood and masonry shaders.
      if(shader.uniforms.estateSun||!shader.fragmentShader.includes('#include <lights_fragment_begin>'))return;
      shader.uniforms.estateSun=depth;
      shader.fragmentShader=compareSun+shader.fragmentShader.replace('#include <lights_fragment_begin>',`
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 1 && defined( SHADOWMAP_TYPE_PCF_SOFT )
          ${filteredLights}
        #else
          #include <lights_fragment_begin>
        #endif`);
    };
    material.customProgramCacheKey=()=>key+'-depth-pcf';
    material.needsUpdate=true;
  }
  return (renderer,shadow)=>{
    if(!renderer.capabilities.isWebGL2||renderer.shadowMap.type!==T.PCFSoftShadowMap||
       filteredLights===lights)return;
    const {x:w,y:h}=shadow.mapSize;
    if(!shadow.map?.depthTexture||shadow.map.depthTexture.compareFunction!==T.LessEqualCompare){
      // Only replace a conventional renderbuffer on estate entry. Leave
      // the colour attachment's format and sampling unchanged across maps.
      const texture=new T.DepthTexture(w,h,T.UnsignedIntType);
      texture.compareFunction=T.LessEqualCompare;
      texture.magFilter=texture.minFilter=T.LinearFilter;
      texture.name='estate-sun-depth';
      shadow.map?.dispose();
      shadow.map=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:texture});
      renderer.shadowMap.needsUpdate=true;
    }
    if(!depth.value)for(const material of receivers)attach(material);
    depth.value=shadow.map.depthTexture;
  };
}

export function outdoorBatches(root){
  const batches=[],byMaterial=new Map(),frustum=new T.Frustum(),clip=new T.Matrix4();
  root.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||!mesh.matrixWorld.equals(identity))return;
    const natural=landscape.has(mesh.name);
    if(!natural&&!buildings.has(mesh.name.split('-')[0]))return;
    const source=mesh.geometry,position=source.attributes.position;
    if(!position||position.itemSize!==3||position.isInterleavedBufferAttribute||
       mesh.material.transparent||Array.isArray(mesh.material)||source.groups.length)return;
    // The alpha atlas has gutters and mipmaps. Extreme anisotropy on each
    // overlapping leaf card costs far more than on the open courtyard.
    const material=mesh.material;
    if(natural&&material.map)material.map.userData.estateFilter=4;
    if(material.normalMap)material.normalMap.userData.estateFilter=8;
    if(material.roughnessMap)material.roughnessMap.userData.estateFilter=4;
    const item={mesh,source,material,parent:mesh.parent};
    const kit=!natural&&mesh.parent.name==='ruins-'+mesh.name.split('-')[0]&&
      mesh.receiveShadow&&mesh.renderOrder===0&&mesh.layers.mask===1&&
      source.drawRange.start===0&&source.drawRange.count===Infinity&&
      Object.keys(source.attributes).length===4&&
      ['position','normal','uv','color'].every(name=>source.attributes[name]?.isBufferAttribute);
    if(kit){
      const materialGroup=byMaterial.get(material);
      if(materialGroup)materialGroup.push(item);
      else byMaterial.set(material,[item]);
    }else addBatch([item],natural);
  });
  for(const items of byMaterial.values())addBatch(items,false);

  function addBatch(items,natural){
    const merged=items.length>1;
    const source=merged?combine(items):items[0].source;
    if(!source.boundingBox)source.computeBoundingBox();
    if(!source.boundingSphere)source.computeBoundingSphere();
    const margin=natural ? .28 : .025;
    const box=source.boundingBox.clone().expandByScalar(margin);
    const big=source.index?.count>=9000&&source.drawRange.start===0&&source.drawRange.count===Infinity;
    const part=big?partition(source,natural?5:4,margin):null;
    const material=items[0].material;
    batches.push({items,box,part,draw:part?part.draw:source,material,groupMaterial:[material]});
  }

  const changed=[],actors=[],originals=new WeakMap(),distant=new WeakSet();
  const dome=root.getObjectByName('ruins-morning-sky');
  let skyScene=null,sky=null;
  function restore(){
    if(skyScene){skyScene.background=sky;skyScene=null;}
    for(const item of changed){
      item.mesh.visible=true;
      item.mesh.geometry=item.source;
      item.mesh.material=item.material;
    }
    changed.length=0;
    for(const mesh of actors)mesh.geometry=originals.get(mesh);
    actors.length=0;
  }
  function begin(renderer,camera,enemies,scene){
    if(!root.visible||!camera.isPerspectiveCamera||renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate)return;
    // The opaque dawn dome covers the whole far plane. Avoid rendering the
    // same cubemap underneath it. Environment lighting remains unchanged.
    if(scene?.background&&dome?.visible&&dome.parent===root&&dome.layers.test(camera.layers)&&
       scene.background===dome.material.uniforms.clouds.value){
      skyScene=scene;sky=scene.background;scene.background=null;
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // If an object is removed or its visibility changes, fall back to its
    // unmodified group instead of drawing the missing piece in the union.
    batch:for(const {items,box,part,draw,material,groupMaterial} of batches){
      for(const {mesh,source,parent} of items){
        if(!mesh.visible||mesh.parent!==parent||!parent?.visible||mesh.geometry!==source||
           mesh.material!==material||!mesh.matrixWorld.equals(identity))continue batch;
      }
      const inView=frustum.intersectsBox(box);
      if(inView&&part)select(part,frustum);
      if(inView&&!part&&items.length===1)continue;
      for(const item of items){
        if(item===items[0]&&inView&&draw.drawRange.count){
          item.mesh.geometry=draw;
          if(draw.groups.length)item.mesh.material=groupMaterial;
        }else item.mesh.visible=false;
        changed.push(item);
      }
    }
    if(!enemies)return;
    const magnification=camera.projectionMatrix.elements[5];
    for(const enemy of enemies){
      if(!enemy.group.visible||!enemy.rig)continue;
      const threshold=(distant.has(enemy)?14:17)*magnification;
      if(magnification>2||enemy.group.position.distanceToSquared(camera.position)<threshold*threshold){
        distant.delete(enemy);
        continue;
      }
      distant.add(enemy);
      for(const mesh of enemy.rig.meshes){
        const far=distantPatrolGeometry(mesh.geometry);
        if(!far||!mesh.visible)continue;
        originals.set(mesh,mesh.geometry);
        actors.push(mesh);
        mesh.geometry=far;
      }
    }
  }
  return {begin,restore,prepareSun:sunReceivers(batches)};
}
