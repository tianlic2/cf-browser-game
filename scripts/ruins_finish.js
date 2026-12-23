import * as T from 'three';

// Both maps share the same UVs, dimensions and repeat sampling. Keep the
// original RGB normals and store linear roughness in the unused alpha lane.
// Use unassociated RGBA bytes: a visible canvas would premultiply the normals.
export async function packDetails(materials){
  if(!T.ShaderChunk.normal_fragment_maps.includes('texture2D( normalMap, vNormalMapUv ).xyz'))return;
  const done=new Map();
  for(const {normalMap,roughnessMap} of Object.values(materials)){
    if(!normalMap||!roughnessMap||normalMap.isDataTexture||done.has(normalMap))continue;
    const n=normalMap.image,r=roughnessMap.image;
    normalMap.updateMatrix();roughnessMap.updateMatrix();
    if(!normalMap.matrix.equals(roughnessMap.matrix)||
       normalMap.wrapS!==roughnessMap.wrapS||normalMap.wrapT!==roughnessMap.wrapT)continue;
    if(n.width!==r.width||n.height!==r.height||normalMap.channel!==roughnessMap.channel||
       normalMap.flipY!==roughnessMap.flipY||normalMap.colorSpace!==T.NoColorSpace||
       roughnessMap.colorSpace!==T.NoColorSpace)continue;
    // Yield only during asset preparation. Keep the match loop free of
    // canvas readbacks, even when a second material uses the same pair.
    await new Promise(resolve=>setTimeout(resolve,0));
    try{
      const c=document.createElement('canvas');c.width=n.width;c.height=n.height;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      if(!ctx)break;
      function pixels(image){
        ctx.globalCompositeOperation='copy';
        ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,c.width,c.height).data;
      }
      const bytes=pixels(n),rough=pixels(r);
      for(let i=3;i<bytes.length;i+=4)bytes[i]=rough[i-2];
      const t=new T.DataTexture(new Uint8Array(bytes.buffer),c.width,c.height);
      for(const key of ['wrapS','wrapT','flipY','magFilter','minFilter','generateMipmaps','channel','anisotropy'])t[key]=normalMap[key];
      t.offset.copy(normalMap.offset);
      t.repeat.copy(normalMap.repeat);
      t.center.copy(normalMap.center);
      t.rotation=normalMap.rotation;
      t.name='estate-detail-'+done.size;
      t.needsUpdate=true;
      done.set(normalMap,{t,roughnessMap});
      c.width=c.height=0;
    }catch{
      // Browser pixel access can be restricted. Keep the original maps.
      break;
    }
  }
  for(const m of Object.values(materials)){
    const a=done.get(m.normalMap);
    if(a&&a.roughnessMap===m.roughnessMap){
      m.normalMap=a.t;
      m.roughnessMap=null;
      m.userData.packedGrain=true;
    }
  }
}
export const packedDetail={
  normal:T.ShaderChunk.normal_fragment_maps.replaceAll(
    'texture2D( normalMap, vNormalMapUv ).xyz','estateGrain.xyz'),
  roughness:'vec4 estateGrain=texture2D(normalMap,vNormalMapUv);\nfloat roughnessFactor=roughness*estateGrain.a;'
};
export function samplePackedDetail(shader){
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',packedDetail.roughness)
    .replace('#include <normal_fragment_maps>',packedDetail.normal);
}

export async function estateFinish(){
  const loader=new T.TextureLoader(),cache=new Map(),materials={};
  const base=new URL('../assets/lingyin/temple-textures/',import.meta.url);
  function texture(file,srgb=false){
    if(!file)return;
    if(!cache.has(file))cache.set(file,loader.loadAsync(new URL(file,base).href).then(t=>{
      if(srgb)t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;
      return t;
    }));
    return cache.get(file);
  }
  const field={value:null},quality={value:1};
  const wear=grainMap(),metal=castFinish(wear);
  const types={
    court:['courtyard',0xb9b9b2,.99,.72],
    paving:['courtyard',0xb9b8b0,.92,.61],
    stone:['stone',0xb4b9bf,.83,.74],rock:['stone',0x858074,.96,1.1],
    plaster:['plaster',0xfbf2da,.98,.69],brick:['courtyard',0x8d7867,1,.86],
    wood:['wood',0xc7b49f,.89,.55],red:['wood-red',0xe9beb9,.74,.6],teal:['wood-teal',0x9fc3bd,.75,.58],
    ridge:['stone',0x777973,.88,.6],roof:['roof',0x7990a4,.65,.79],
    bronze:['metal',0xb39068,.67,.29,.72],gold:['metal',0xffc56d,.52,.22,.84],
    dark:['wood',0x63594e,.87,.42],moss:['forest-ground',0x728345,1,.6],soil:['forest-ground',0xab9574,1,.64]
  };
  await Promise.all(Object.entries(types).map(async([id,[src,color,roughness,strength,metalness=0]])=>{
    const grain=src.startsWith('wood')?'wood':src,ext=src==='forest-ground'?'.jpg':'.webp';
    const [map,normalMap,roughnessMap]=src==='metal'?metal:await Promise.all([texture(src+'-albedo'+ext,true),
      texture(grain+'-normal'+ext),['roof','forest-ground'].includes(grain)?null:texture(grain+'-roughness.webp')]);
    const m=new T.MeshStandardMaterial({color,map,normalMap,roughnessMap,metalness,roughness,vertexColors:true,side:T.DoubleSide,
      normalScale:new T.Vector2(strength,strength)});
    materials[id]=m;m.name=id;
  }));
  await packDetails(materials);
  const maps={field,quality,wear:{value:wear},court:{value:null},contact:{value:null},earth:{value:materials.soil.map},earthNormal:{value:materials.soil.normalMap}};
  for(const [id,mat] of Object.entries(materials))ageMaterial(mat,id,maps);
  return {materials,field,quality,
    bake(brushes){maps.court.value=maps.contact.value=groundMap(brushes);},
    prepareRender(renderer){bakeCourtSky(renderer,maps);}
  };
}

// The walls, posts and floors share an octave texture. Channels contain
// small irregular chips, broad areas of moisture and vertical wash marks.
function grainMap(){
  const n=512,a=new Uint8Array(n*n*4);
  let seed=2741;
  function noise(w,h){
    const row=Float32Array.from({length:w*h},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
    return (x,y)=>{
      const u=x*w/n,v=y*h/n,dx=u%1,dy=v%1,s=u|0,t=v|0,l=(s+1)%w,m=(t+1)%h;
      return (row[t*w+s]*(1-dx)+row[t*w+l]*dx)*(1-dy)+(row[m*w+s]*(1-dx)+row[m*w+l]*dx)*dy;
    };
  }
  const detail=noise(n,n),a1=noise(6,6),a2=noise(19,19),a3=noise(72,72),a4=noise(156,7);
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){
    const m=a1(x,y),f=a2(x,y),h=a3(x,y),d=detail(x,y);
    a[i++]=255*(m*.19+f*.21+h*.34+d*.26);
    a[i++]=255*(m*.63+f*.26+h*.11);
    a[i++]=255*(a4(x,y)*.54+m*.46);
    a[i++]=255*d;
  }
  const t=new T.DataTexture(a,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
  return t;
}

// Cast surfaces have correlated dark pits and scattering. Fine polishing
// runs along the local U axis, with a wrapped derivative at the tile seam.
// Reuse the estate's deterministic wear field; no external material files.
function castFinish(wear){
  const {data,width:n}=wear.image,mask=n-1;
  const tone=new Uint8Array(data.length),slope=new Uint8Array(data.length);
  const height=new Float32Array(n*n);
  for(let i=0;i<n*n;i++){
    const j=i*4,x=i&mask,y=i/n|0;
    const u=x/16,j0=Math.floor(u),t=u-j0;
    const row=(data[4*(j0+y*n)+3]*(1-t)+data[4*((j0+1)%32+y*n)+3]*t)/255;
    const grit=data[j+3]/255,cloud=data[j+1]/255;
    const pit=T.MathUtils.smoothstep(.37*cloud+.43*grit+.2*data[j]/255,.665,.91);
    const scratch=Math.max(0,row-.68)*(.4+.6*grit);
    height[i]=.054*grit+.09*cloud-.49*pit-.9*scratch;
    const value=Math.round(174+57*(cloud-.5)+23*grit-86*pit-28*scratch);
    tone[j]=tone[j+1]=tone[j+2]=value;tone[j+3]=255;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+y*n,j=i*4;
    const dx=height[((x-1)&mask)+y*n]-height[((x+1)&mask)+y*n];
    const dy=height[x+((y-1)&mask)*n]-height[x+((y+1)&mask)*n];
    const inv=127/Math.sqrt(1+dx*dx+dy*dy);
    slope[j]=128+dx*inv;slope[j+1]=128+dy*inv;slope[j+2]=128+inv;slope[j+3]=255;
  }
  function tile(bytes,color){
    const t=new T.DataTexture(bytes,n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
    return t;
  }
  return [tile(tone,true),tile(slope,false),wear];
}

// The upper side of every court face is horizontal at y=0. Its view-
// independent sky access only changes when the masonry is rebuilt. Store
// both quality levels beside the original contact and footpath channels.
// Glints, wet normals, direct shadows and muzzle flashes stay per pixel.
function bakeCourtSky(renderer,maps){
  if(!renderer.capabilities.isWebGL2||maps.court.value!==maps.contact.value)return;
  const {width,height}=maps.contact.value.image;
  const target=new T.WebGLRenderTarget(width,height,{depthBuffer:false});
  target.texture.name='ruins-court-daylight';
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending,
    uniforms:{courtMask:maps.contact,estateShell:maps.field},
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform highp sampler3D estateShell;
      uniform sampler2D courtMask;
      varying vec2 coord;
      void main(){
        vec2 loc=(coord-.5)*vec2(60.,80.);
        vec3 cell=vec3(loc.x,0.,loc.y)*3.+vec3(90.,12.,120.);
        vec3 unitCell=1./vec3(textureSize(estateShell,0));
        float wall=textureLod(estateShell,(cell+vec3(0.,2.15,0.))*unitCell,1.59).r;
        float roof=textureLod(estateShell,(cell+vec3(0.,8.4,0.))*unitCell,3.2).r;
        float joint=textureLod(estateShell,(cell+vec3(0.,1.57,0.))*unitCell,1.04).r;
        float access=.45+.55*exp(-wall*2.38-roof*3.86);
        vec4 cover=texture2D(courtMask,coord);
        gl_FragColor=vec4(cover.r,access,cover.b,access*(1.-.26*joint));
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
  const dirty=renderer.shadowMap.needsUpdate;
  try{
    renderer.shadowMap.needsUpdate=false;
    renderer.setRenderTarget(target);
    renderer.render(quad,new T.OrthographicCamera(-1,1,1,-1,0,1));
    maps.court.value=target.texture;
  }finally{
    renderer.setRenderTarget(previous,face,mip);
    renderer.shadowMap.needsUpdate=dirty;
    quad.geometry.dispose();material.dispose();
    if(maps.court.value!==target.texture)target.dispose();
  }
}

// R and G are contact terms for the lower court and raised stone floor.
// B encodes foot traffic from the palace gates, crossings and cloisters.
// It controls the boundary between the flags and exposed woodland soil.
function groundMap(brushes){
  const w=768,h=1024,dx=60/w,dz=80/h;
  const a=new Uint8Array(w*h*4);a.fill(255);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)*dx-30,z=(j+.5)*dz-40;
    const line=(u,v,lo,hi,width)=>Math.max(lo-v,v-hi,Math.abs(u)-width);
    const path=Math.min(line(x,z,-38,39,3.7),line(x-19.5,z,-16,17,3.42),
      line(x+18,z,-19,17,1.89),line(x-12.97,z,-28,20,1.06),
      line(x+12.97,z,-28,19,1.04),line(z-3.45,x,-21,23,1.45),line(z-16.5,x,-20,22,1.53),
      line(z+26.02,x,-18,20,1.14),line(z+32,x,-18,18,1.5),line(z+14,x,10,28,1.53),
      line(z-13.765,x,20,28,1.27),line(z+20.46,x,-23,-13,1.1),line(x+15.67,z,-27,-18,.98),
      line(x,z,19.3,29,7.6),line(z+2.95,x,-10,10,1.35));
    a[(j*w+i)*4+2]=Math.min(255,Math.max(0,139-path*84));
  }
  for(const b of brushes)for(let level=0;level<2;level++){
    const y=level?1.28:0;
    if(b.h<y+.04||b.y0>y+.4)continue;
    const r=Math.min(1.75,(b.h-y)*.62+.18);
    const xmax=Math.min(w,Math.ceil((b.x+b.hx+30+r)/dx)),zmax=Math.min(h,Math.ceil((b.z+b.hz+40+r)/dz));
    for(let j=Math.max(0,Math.floor((b.z-b.hz+40-r)/dz));j<zmax;j++){
      for(let i=Math.max(0,Math.floor((b.x-b.hx+30-r)/dx));i<xmax;i++){
        const x=(i+.5)*dx-30,z=(j+.5)*dz-40;
        let d=Math.hypot(Math.max(0,Math.abs(x-b.x)-b.hx),Math.max(0,Math.abs(z-b.z)-b.hz),Math.max(0,b.y0-y));
        if(b.planes)for(const p of b.planes)if(!p[1])d=Math.max(d,p[0]*x+p[2]*z-p[3]);
        const idx=(j*w+i)*4+level;
        a[idx]=Math.min(a[idx],255*(1-.54*Math.exp(-9*d)-.27*Math.max(0,1-d/r)**2));
      }
    }
  }
  const t=new T.DataTexture(a,w,h);
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}

function ageMaterial(m,id,maps){
  const timber=['wood','red','teal'].includes(id);
  const ground=id==='court',floor=id==='paving',alloy=id==='bronze'||id==='gold';
  const lime=id==='plaster'||id==='brick';
  const kind=alloy?'alloy':id==='ridge'||id==='stone'?id:timber||floor||ground||lime||id==='roof'||id==='rock'?id:'mineral';
  m.customProgramCacheKey=()=> 'ruins-autumn-'+kind+(m.userData.packedGrain?'-packed':'');
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{grainPattern:maps.wear,courtMask:ground?maps.court:maps.contact,estateShell:maps.field,estateQuality:maps.quality,
      earthColor:maps.earth,earthDetail:maps.earthNormal});
    shader.vertexShader='varying vec3 vGarden;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvGarden=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`varying vec3 vGarden;
      uniform sampler2D grainPattern,courtMask,earthColor,earthDetail;
      uniform highp sampler3D estateShell;
      uniform float estateQuality;
      `+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 loc=vGarden;
      vec2 surface=${ground||floor?'loc.xz':'vec2(loc.x+loc.z,loc.y+.27*loc.z)'};
      ${timber?`
        if(loc.x>27.9 && abs(loc.z)<16.2)
          surface=loc.y<.025?vec2(loc.z,loc.x)*1.33:surface*1.6;
      `:''}
      vec4 grit=texture2D(grainPattern,surface*.38);
      vec4 seep=texture2D(grainPattern,surface*.121);
      float roughPatch=grit.r*.73+seep.g*.27;
      float baseY=(abs(loc.x)<11.52 && abs(loc.z+14.)<7.02 && loc.y>=1.27)?1.28:0.;
      float foot=(1.-smoothstep(.02,.18+grit.g*.87,loc.y-baseY))*smoothstep(-.46,-.04,loc.y);
      float algae=smoothstep(.59,.755,roughPatch+.132*foot);
      float damp=0.;
      ${timber?`
        float stripped=smoothstep(.551,.668,roughPatch*.73+grit.b*.27+foot*.072);
        ${id==='red'?`
        float flakes=smoothstep(.592,.679,.42*grit.r+.22*seep.r+.36*grit.b+.065*foot);
        float exposed=1.-smoothstep(4.6,6.4,loc.y);
        stripped=mix(stripped,flakes,.82*exposed);
        `:''}
        vec3 oak=vec3(.098,.061,.034)*(.42+.87*grit.b);
        diffuseColor.rgb=mix(diffuseColor.rgb*${id==='red'?'1.59':id==='teal'?'1.95':'1.45'},oak,stripped);
        diffuseColor.rgb+=vec3(.013,.008,.005);
        ${id==='red'?`
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.258,.185,.124)*(.55+.52*grit.a),flakes*.69*exposed);
        `:''}
        diffuseColor.rgb*=mix(.62,1.04,smoothstep(.08,.98,grit.b*.68+seep.r*.32));
        diffuseColor.rgb*=.70+.43*grit.b+.29*seep.g-.26*foot;
        `:alloy?`
        diffuseColor.rgb=mix(diffuseColor.rgb*.96,vec3(.047,.119,.094),smoothstep(.59,.78,roughPatch+.086*foot));
        `:`
        diffuseColor.rgb*=.54+grit.r*.42+.52*seep.g;
        diffuseColor.rgb*=1.-.19*foot;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.096,.031)*(.37+grit.a),algae*.86);
      `}
      ${lime?`
        // Rising damp collects above the stone skirt, rain leaches narrow
        // vertical streaks. Keep the direction upright on both wall axes.
        float tide=1.-smoothstep(.23,1.84,loc.y-.35*seep.g+.56*(grit.r-.5));
        float runnel=smoothstep(.41,.79,.61*grit.b+.39*seep.b);
        float bloom=smoothstep(.51,.72,.43*grit.r+.26*seep.g+.19*runnel+.27*tide);
        diffuseColor.rgb*=1.-.31*runnel-.33*tide;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.065,.024)*(.42+grit.a),bloom*.77);
        ${id==='brick'?`
          if(loc.y<1.74 && (abs(loc.x)>27.32 || abs(loc.z)>38.32 || abs(loc.z-24.)<.31)){
            vec2 bed=vec2((loc.x+loc.z)/.35,(loc.y-1.74)/.154);
            bed.x+=.5*mod(floor(bed.y),2.);
            vec2 grout=abs(fract(bed)-.5);
            vec2 fade=max(vec2(.012),fwidth(bed));
            vec2 joint=smoothstep(vec2(.481,.46)-fade,vec2(.481,.46)+fade,grout);
            diffuseColor.rgb*=1.-.53*max(joint.x,joint.y)*(1.-smoothstep(.21,.53,fade.y));
          }
        `:''}
      `:''}
      ${id==='roof'?`
        float lichen=smoothstep(.59,.744,.54*grit.r+.46*seep.g+.096*foot);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.081,.028)*(.52+grit.a),lichen*.67);
      `:''}
      ${ground||floor?`
        vec4 cover=texture2D(courtMask,loc.xz/vec2(60.,80.)+.5);
        float shade=${ground?'cover.r':'mix(1.,cover.g,smoothstep(1.23,1.28,loc.y))'};
        ${ground?`
        float paving=smoothstep(.24,.66,cover.b+1.24*(roughPatch-.5)+.5*(seep.g-.5)-.29*(1.-shade));
        vec2 dirtUV=loc.xz*.207;
        vec3 soil=texture2D(earthColor,dirtUV).rgb;
        soil*=mix(vec3(.47,.48,.28),vec3(1.08,.91,.66),grit.g);
        // Disturbed soil and damp moss feather into the surviving flags.
        float verge=1.-smoothstep(.18,.83,cover.b+.26*(grit.g-.5));
        float bedMoss=smoothstep(.47,.72,roughPatch+.19*verge+.19*(1.-shade)-.094);
        soil*=mix(vec3(.87,.79,.67),vec3(.33,.51,.21),bedMoss);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.67,.36),bedMoss*verge);
        diffuseColor.rgb=mix(soil,diffuseColor.rgb,paving);
        float rain=seep.g*.54+grit.g*.21+grit.r*.15+.1*seep.r;
        damp=paving*smoothstep(.414,.628,rain)*smoothstep(.15,.8,shade);
        diffuseColor.rgb*=mix(vec3(.61,.63,.62),vec3(.64,.735,.848),paving);
        `:''}
        diffuseColor.rgb*=shade*(1.-.38*damp);
        ${floor?`
          vec2 aisle=abs(loc.xz-vec2(0.,-14.));
          float interior=(1.-smoothstep(4.9,7.,aisle.y))*(1.-smoothstep(9.,11.45,aisle.x));
          float landing=1.-smoothstep(.02,.59,abs(loc.y-1.28));
          float wetEdge=smoothstep(.46,.71,seep.g*.4+grit.r*.27+grit.g*.33-.24*shade+.13);
          damp=wetEdge*interior*landing;
          diffuseColor.rgb*=1.-.24*interior-.31*damp;
        `:''}
      `:''}
    `)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(grit.g-.45)*.15,.36,.98);
      ${ground||floor?`
      float polished=smoothstep(.42,.74,grit.r*.71+grit.g*.29);
      roughnessFactor=mix(max(roughnessFactor,.79),.59-.21*polished,damp);
      float grout=1.-smoothstep(.023,.145,sampledDiffuseColor.g);
      roughnessFactor=mix(roughnessFactor,.93,grout);
      damp*=1.-grout;
      `:''}`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      ${ground?`
      vec3 soilN=texture2D(earthDetail,dirtUV).xyz*2.-1.;
      normal=normalize(mix(normalize(tbn*vec3(soilN.xy*.72,soilN.z)),normal,paving));
`:''}
    `)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      ${ground||floor?`
      // Porous stone darkens with moisture. Limit glints to broken
      // microfacets, keeping mortar and soil matte at grazing angles.
      reflectedLight.indirectSpecular*=.16+.54*damp;
      reflectedLight.directSpecular*=.14+.41*damp;
      `:''}
      ${timber||floor||alloy||id==='stone'?`
      // Warm light returned by the pierced west wall, the silk screen and
      // the sunlit landing. Each term falls off in the original world frame.
      if(abs(loc.x)<12. && abs(loc.z+14.)<11. && loc.y>0.){
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 silk=vec3(clamp(loc.x,-2.11,2.11),3.3,-15.86)-loc;
        vec3 slit=vec3(-4.72,3.68,-16.72)-loc;
        float warm=max(0.,dot(N,normalize(silk))+.18)/(1.+.39*dot(silk,silk));
        float west=max(0.,dot(N,normalize(slit))+.29)/(1.+.11*dot(slit,slit));
        vec3 doorway=vec3(0.,2.14,-6.35)-loc;
        float threshold=max(.0,dot(N,normalize(doorway))+.3)/(1.+.083*dot(doorway,doorway));
        vec3 bounce=(vec3(1.,.575,.241)*(2.16*warm+1.94*west)+vec3(.68,.58,.47)*threshold);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce;
        ${floor?`
        vec2 bayDist=abs(abs(loc.xz-vec2(0.,-14.))-vec2(4.44,3.34));
        float contact=1.-smoothstep(.23,1.1,length(bayDist));
        reflectedLight.indirectDiffuse*=1.-.62*contact;
        reflectedLight.indirectDiffuse+=vec3(.039,.021,.008)*warm*shade;
        `:''}
        ${id==='stone'?`
        float steps=step(abs(loc.x),3.81)*step(3.77,-loc.z)*step(-loc.z,7.04)*step(loc.y,1.284);
        float riser=smoothstep(.012,.139,mod(loc.y+.002,.16));
        float bevel=smoothstep(.31,.72,N.y)*(1.-smoothstep(.86,1.,N.y));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*steps*(bevel*vec3(.53,.45,.37)
          +vec3(.68,.621,.53)*(.36+.78*riser)*max(0.,N.z));
        `:''}
      }
      `:''}
      ${id==='ridge'||id==='roof'||timber?`
      float eaves=1.-smoothstep(3.,13.,length((loc-vec3(0.,5.7,-7.88))*vec3(.68,1.,1.5)));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.52,.46,.401)*eaves;
      `:''}
      ${id==='ridge'||id==='roof'?`
        vec3 tileN=inverseTransformDirection(normal,viewMatrix);
        vec3 eye=normalize(cameraPosition-loc);
        float skyFacing=clamp(tileN.y*.76+.37,0.,1.);
        float sheen=pow(1.-clamp(dot(eye,tileN),0.,1.),2.);
        float worn=smoothstep(.18,.73,grit.r*.77+seep.g*.23);
        reflectedLight.indirectSpecular+=vec3(.046,.061,.079)*skyFacing*sheen*(.37+.84*worn);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.54,.69,.84)*skyFacing;
      `:''}
      ${timber||alloy?`
      // A warm floor bounce keeps the lower brackets readable in deep shade.
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.284,.237,.192)*(1.-smoothstep(1.,11.,loc.y));
      float lanternWell=1.-smoothstep(1.7,5.,length(loc-vec3(0.,8.,-15.86)));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.79,.512,.296)*lanternWell;
      `:''}

      // The sun already uses a depth map. Scale only diffuse sky and
      // environment reflections by structural cover, never direct sun.
      vec3 worldN=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      float skyAccess=1.;
      if(estateQuality>.5 && abs(loc.x)<29. && abs(loc.z)<39. && loc.y<14.){
        ${ground&&maps.court.value!==maps.contact.value?`
        if(worldN.y>.999 && abs(loc.y)<.001){
          skyAccess=estateQuality>1.5?cover.a:cover.g;
        }else`:''}{
          vec3 cell=loc*3.+vec3(90.,12.,120.);
          vec3 unitCell=1./vec3(textureSize(estateShell,0));
          float wall=textureLod(estateShell,(cell+worldN*2.15)*unitCell,1.59).r;
          float roof=textureLod(estateShell,(cell+worldN*2.4+vec3(0.,6.,0.))*unitCell,3.2).r;
          skyAccess=.45+.55*exp(-wall*2.38-roof*3.86);
          if(estateQuality>1.5){
            float joint=textureLod(estateShell,(cell+worldN*1.57)*unitCell,1.04).r;
            skyAccess*=1.-.26*joint;
          }
        }
      }
      reflectedLight.indirectDiffuse*=skyAccess*vec3(.93,.975,1.046);
      reflectedLight.indirectSpecular*=skyAccess;
      ${alloy?`
      float verdigris=smoothstep(.505,.718,.6*seep.g+.4*roughPatch);
      reflectedLight.indirectSpecular*=mix(vec3(.91,.94,1.),vec3(.38,.72,.68),verdigris);
      reflectedLight.indirectDiffuse+=vec3(.018,.061,.045)*verdigris;
      `:''}
      ${id==='stone'?`
      // The light-grey return of the courtyard reaches below the tread lip.
      if(abs(loc.x)<3.8 && abs(loc.z+14.)>6.99 && abs(loc.z+14.)<10.21
        && loc.y<1.29 && loc.y>0. && abs(worldN.z)>.8){
        float lip=smoothstep(.0,.053,.16-mod(loc.y,.16));
        reflectedLight.indirectDiffuse+=vec3(.032,.038,.045)*(.4+.6*lip)*(.41+roughPatch);
      }
      `:''}
      ${id==='stone'||id==='rock'?`
      // Blue-green return from the shallow grotto pool; continuous
      // waterline darkening follows the submerged lower wall.
      vec2 well=abs(loc.xz-vec2(-18.,-11.5));
      float pool=(1.-smoothstep(4.25,5.6,well.x))*(1.-smoothstep(7.,8.6,well.y))
        *(1.-smoothstep(-2.8,.09,loc.y));
      float stain=1.-smoothstep(-3.12,-2.43,loc.y-.37*(grit.g-.5));
      reflectedLight.indirectDiffuse+=pool*vec3(.009,.04,.053)*(.68-.43*worldN.y)*(.59+grit.r);
      reflectedLight.indirectDiffuse*=1.-.37*pool*stain;
      `:''}
      ${timber? `
        float seal=(1.-stripped)*(1.-foot);
        vec3 eyeRay=normalize(cameraPosition-loc);
        float glancing=pow(1.-clamp(dot(eyeRay,worldN),0.,1.),3.);
        reflectedLight.indirectSpecular+=vec3(.075,.068,.055)*glancing*seal*skyAccess;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.34,.212,.102)*(1.-max(0.,worldN.y))*skyAccess;
      `:''}
      ${ground||floor?`
        float openPath=clamp(.59+worldN.y*.41,.0,1.);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.072,.125,.181)*shade*skyAccess*openPath;
      `:''}
    `);
    if(m.userData.packedGrain)samplePackedDetail(shader);
  };
}

export {grainMap};
