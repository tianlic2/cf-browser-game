import * as T from 'three';

// The first-person camera is fixed at the origin. Its sky must rotate with
// the world camera. Gallery and dropped models already have a world view.
const sky=T.ShaderChunk.envmap_physical_pars_fragment
  .replace('envMap, worldNormal,','envMap, finishFrame * worldNormal,')
  .replace('envMap, reflectVec,','envMap, finishFrame * reflectVec,');
export function orientSky(shader,frame){
  if(!frame||!shader.fragmentShader.includes("#include <envmap_physical_pars_fragment>"))return;
  shader.uniforms.finishFrame=frame;
  shader.fragmentShader='#define FIELD_FINISH\nuniform mat3 finishFrame;\n'+shader.fragmentShader
    .replace('#include <envmap_physical_pars_fragment>',sky);
}

// Apply the same transform to each independently moving ornament. Preserve
// existing cache keys, including those used by the underlying service finish.
export function alignAssembly(material,frame){
  if(!frame||!material.isMeshStandardMaterial)return;
  const original=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-field-sky';
  material.onBeforeCompile=function(s,r){
    original.call(this,s,r);
    orientSky(s,frame);
  };
}

// One mipmapped surface for both long panels and small reliefs. The red
// channel follows the brushing, green holds isolated burnished streaks,
// blue breaks up the polish over longer distances. Units are millimetres.
let sheet;
export function satinMap(){
  if(sheet)return sheet;
  const n=512,data=new Uint8Array(n*n*4);
  let seed=73693;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const field=Float32Array.from({length:32*32},random);
  const at=(x,y)=>field[(x&31)+32*(y&31)];
  const mix=(a,b,k)=>a+(b-a)*k;
  for(let y=0;y<n;y++){
    const line=random(),v=y/16,j=Math.floor(v);
    let rake=random();
    for(let x=0;x<n;x++){
      const u=x/16,i=Math.floor(u),k=4*(x+y*n);
      if(random()<.046)rake=random();
      data[k]=255*(.46*line+.27*random()+.27*rake);
      data[k+2]=255*mix(mix(at(i,j),at(i+1,j),u-i),mix(at(i,j+1),at(i+1,j+1),u-i),v-j);
      data[k+3]=255;
    }
  }
  for(let i=0;i<620;i++){
    const x=Math.floor(random()*n),y=random()*n,slope=(random()-.5)*.77;
    const len=3+random()**3*40,shine=70+random()*180;
    for(let j=0;j<len;j++){
      const k=4*(((x+j)&511)+n*(Math.floor(y+j*slope)&511));
      data[k+1]=shine*Math.sin(Math.PI*j/len);
    }
  }
  sheet=new T.DataTexture(data,n,n);
  sheet.name='brushed-alloy';sheet.wrapS=sheet.wrapT=T.RepeatWrapping;
  sheet.minFilter=T.LinearMipmapLinearFilter;sheet.magFilter=T.LinearFilter;
  sheet.generateMipmaps=true;sheet.anisotropy=4;sheet.needsUpdate=true;
  return sheet;
}

export const satinGLSL=`
  uniform sampler2D brushedAlloy;
  vec3 brushing(vec3 mm){
    vec2 uv=vec2(-mm.z+.47*mm.x,mm.y+.64*mm.x+.017*mm.z);
    vec3 s=texture2D(brushedAlloy,uv/vec2(158.,58.)).rgb;
    return s-vec3(.5,.008,.5);
  }
`;
