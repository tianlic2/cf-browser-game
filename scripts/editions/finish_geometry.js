import * as T from 'three';

// One ordered stream per victim. Luminous strokes use premultiplied emission,
// solid facets can also absorb the background (especially the black hole).
// All dimensions are in metres, with the local +Z axis towards the shooter.
export function finishMaterial(){
  return new T.ShaderMaterial({
    name:'ultimate-impact',transparent:true,depthWrite:false,depthTest:true,
    side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec4 ink;
      attribute vec3 brush;
      varying vec4 pigment;
      varying vec3 shape;
      varying float proximity;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        proximity=smoothstep(.34,1.85,-p.z);
        pigment=ink;shape=brush;
      }`,
    fragmentShader:`
      varying vec4 pigment;
      varying vec3 shape;
      varying float proximity;
      void main(){
        vec2 p=shape.xy;
        float r=length(p),k=shape.z;
        float a=1.,cover=pigment.w;
        vec3 c=pigment.rgb;
        if(k>3.5){
          // Occluding disc, photon ring and Doppler-brightened limb.
          float rim=r-.68;
          float ring=exp(-abs(rim)*39.);
          float arc=.6+.4*p.y;
          cover*=1.-smoothstep(-.018,.01,rim);
          c=(c*(ring+exp(-abs(rim)*10.)*.29)+vec3(1.,.83,.96)*ring*ring*arc);
        }else if(k>2.5){
          vec2 q=abs(p);
          a=exp(-6.*r)+exp(-min(q.x,q.y)*69.-r*3.)*1.7;
        }else if(k>1.5){
          a=exp(-5.6*r*r);
        }else if(k>.5){
          float d=abs(p.y);
          a=.29*exp(-5.*d*d)+.89*exp(-52.*d*d);
        }
        if(k>1.5)a*=1.-smoothstep(.83,1.,r);
        gl_FragColor=vec4(c*a,cover*a)*proximity;
      }`
  });
}

const capacity=2048;
export function strokeBatch(material){
  const g=new T.BufferGeometry();
  const data=new T.InterleavedBuffer(new Float32Array(capacity*4*10),10);
  data.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
  g.setAttribute('ink',new T.InterleavedBufferAttribute(data,4,3));
  g.setAttribute('brush',new T.InterleavedBufferAttribute(data,3,7));
  const indices=new Uint16Array(capacity*6);
  for(let i=0;i<capacity;i++){
    const a=4*i;
    indices.set([a,a+1,a+2,a,a+2,a+3],6*i);
  }
  g.setIndex(new T.BufferAttribute(indices,1));
  g.setDrawRange(0,0);
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.renderOrder=9;mesh.visible=false;
  const buffer=data.array;
  let count=0,fade=1;
  function quad(a,b,c,d,color,amount,opacity=0,brush=0){
    if(amount<.001||count>=capacity)return;
    const energy=fade*amount/255;
    const red=(color>>16)*energy,green=((color>>8)&255)*energy,blue=(color&255)*energy;
    let v=count++*40;
    for(let j=0;j<4;j++){
      const p=j===0?a:j===1?b:j===2?c:d;
      buffer[v++]=p[0];buffer[v++]=p[1];buffer[v++]=p[2];
      buffer[v++]=red;buffer[v++]=green;buffer[v++]=blue;buffer[v++]=opacity*fade;
      buffer[v++]=j===0||j===3?-1:1;buffer[v++]=j<2?-1:1;buffer[v++]=brush;
    }
  }
  function spot([x,y,z],radius,color,energy,type=2,aspect=1){
    const h=radius*aspect;
    quad([x-radius,y-h,z],[x+radius,y-h,z],[x+radius,y+h,z],[x-radius,y+h,z],
      color,energy,type===4?1:0,type);
  }
  // A camera-facing cross section per knot, with a continuous centreline.
  function stroke(points,width,color,energy,taper=0){
    let left,right;
    for(let i=0;i<points.length;i++){
      const a=points[i-1]||points[i],b=points[i+1]||points[i];
      const [x,y,z]=points[i],dx=b[0]-a[0],dy=b[1]-a[1];
      const w=width*(1-taper+taper*Math.sin(Math.PI*i/(points.length-1)));
      const s=w/Math.max(.0001,Math.sqrt(dx*dx+dy*dy));
      const l=[x-dy*s,y+dx*s,z],r=[x+dy*s,y-dx*s,z];
      if(i)quad(left,l,r,right,color,energy,0,1);
      left=l;right=r;
    }
  }
  function shard(a,b,r,c,k){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const f=r/Math.max(.0001,Math.sqrt(dx*dx+dy*dy));
    const x=a[0]+dx*.38,y=a[1]+dy*.38,z=a[2]+dz*.38;
    const mid=[x+dy*f*.21,y-dx*f*.21,z+r*.67];
    const l=[x-dy*f,y+dx*f,z],h=[x+dy*f,y-dx*f,z];
    quad(a,l,mid,mid,c,k*.41,.52);
    quad(mid,l,b,b,c,k*.89,.36);
    quad(a,mid,h,h,c,k*.84,.41);
    quad(mid,b,h,h,c,k*.26,.63);
  }
  function begin(alpha){count=0;fade=alpha}
  function commit(){
    mesh.visible=count>0;g.setDrawRange(0,count*6);
    data.clearUpdateRanges();data.addUpdateRange(0,count*40);data.needsUpdate=true;
  }
  return {mesh,quad,spot,stroke,shard,begin,commit};
}
