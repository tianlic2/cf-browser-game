import * as T from 'three';

// One ordered stream per victim. Luminous strokes use premultiplied emission,
// solid facets can also absorb the background (especially the black hole).
// All dimensions are in metres, with the local +Z axis towards the shooter.
// One immutable 16 KiB tile for the plume, accretion disc and feather grain.
let grain;
function grainMap(){
  if(grain)return grain;
  const data=new Uint8Array(128*128);
  let seed=80119;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  grain=new T.DataTexture(data,128,128,T.RedFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  return grain;
}
export function finishMaterial(){
  return new T.ShaderMaterial({
    uniforms:{grain:{value:grainMap()}},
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
      // Brush 5 = smoke, 6 = lensed disc, 7 = vanes, 8 = crystal, 9 = fire.
      uniform sampler2D grain;
      float noiseAt(vec2 p){return texture2D(grain,p/128.).r;}
      float clouds(vec2 p){
        mat2 turn=mat2(1.68,1.24,-1.24,1.68);
        return noiseAt(p)*.54+noiseAt(turn*p)*.27+noiseAt(turn*turn*p)*.13+noiseAt(turn*turn*turn*p)*.06;
      }
      float lineGlow(float d,float w){return exp(-abs(d)*w);}
      void surface(vec2 p,float k,vec4 inkColor){
        float t=(fract(k)-.1)*2.5;
        vec3 col=inkColor.rgb;
        float opacity=inkColor.a;
        float r=length(p);
        if(k<7.){
          if(r>1.)discard;
          float soft=1.-smoothstep(.64,1.,r);
          if(k<6.){
            // Turbulent plume advects upwards. Keep thin curls at its edge.
            vec2 uv=vec2(p.x,p.y-t*.97);
            float n=clouds(uv*3.7+clouds(uv*2.+t)*2.4);
            float d=max(0.,n*1.54-.26-.59*r);
            col*=d*d*soft*1.8;
            opacity*=d*soft;
          }else{
            // Tilted orbit. Lens the far half over the shadow and pass
            // the near half in front of it. Dust spirals at differential speeds.
            vec2 v=mat2(.96,-.28,.28,.96)*p;
            float warp=sqrt(max(0.,.135-v.x*v.x));
            float y=v.y-(v.y>0.?warp*.94:-warp*.44);
            vec2 disc=vec2(v.x,y*4.8);
            float d=length(disc);
            vec2 spiral=vec2(3.*d-t*1.5,43.*d);
            float n=clouds(spiral+disc*4.);
            float gas=exp(-abs(d-.52)*4.5)*(.25+1.65*n*n);
            float shadow=1.-smoothstep(.298,.313,r);
            float rim=lineGlow(r-.31,78.);
            float corona=lineGlow(r-.314,11.);
            float streak=gas*(1.-shadow*smoothstep(-.13,-.015,v.y))*(1.+.77*v.x);
            col=soft*(col*(streak+corona*.54+rim)+inkColor.b*vec3(1.,.73,.72)*(rim+streak*streak));
            opacity*=max(shadow,min(1.,streak*soft));
          }
        }else{
          // Continuous root-to-tip coordinates across the whole swept strip.
          float u=p.x,v=abs(p.y);
          float ridge=lineGlow(v,21.)+lineGlow(v-1.,32.);
          float n=clouds(vec2(u*9.-t*5.,p.y*2.5+u*3.));
          if(k>9.){
            float s=smoothstep(.18,.83,n+.23*(1.-v)-.2*v)*(1.-smoothstep(.74,1.,v));
            col*=s*(.3+2.35*n)+ridge*.14;
            col+=vec3(1.,.72,.24)*s*s*inkColor.r*(1.-v)*.9;
            opacity*=s;
          }else if(k<8.){
            float rib=lineGlow(fract(u*23.-v*.82)-.5,8.);
            float glint=lineGlow(u-t*1.46+.12*v,19.);
            col*=.18+.7*u+ridge+rib*.25+.36*n;
            col+=vec3(1.,.81,.42)*inkColor.r*(ridge*.55+glint);
          }else{
            float facet=abs(fract(u*5.+v*.71)-.5);
            float glint=lineGlow(u+.17*p.y-fract(t*1.5),20.);
            col*=.17+facet*.94+.43*n+.32*p.y+ridge*.84;
            col+=vec3(.74,.93,1.)*inkColor.b*(glint*.83+ridge*.66);
          }
        }
        gl_FragColor=vec4(col,opacity)*proximity;
      }

      void main(){
        vec2 p=shape.xy;
        if(shape.z>4.5){surface(p,shape.z,pigment);return;}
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
  function quad(a,b,c,d,color,amount,opacity=0,brush=0,u0=-1,u1=1){
    if(amount<.001||count>=capacity)return;
    const energy=fade*amount/255;
    const red=(color>>16)*energy,green=((color>>8)&255)*energy,blue=(color&255)*energy;
    let v=count++*40;
    for(let j=0;j<4;j++){
      const p=j===0?a:j===1?b:j===2?c:d;
      buffer[v++]=p[0];buffer[v++]=p[1];buffer[v++]=p[2];
      buffer[v++]=red;buffer[v++]=green;buffer[v++]=blue;buffer[v++]=opacity*fade;
      buffer[v++]=j===0||j===3?u0:u1;buffer[v++]=j<2?-1:1;buffer[v++]=brush;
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
