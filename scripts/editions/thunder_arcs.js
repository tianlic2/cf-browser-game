// Surface discharges for the Thunder collection. Each electrical path uses two
// independent, time-keyed noise fields. Forks take their start from a sampled
// node on the live path, so the contacts stay together even on a moving rig.
import * as T from 'three';

const {sin, cos, abs, pow, floor}=Math;
const {lerp, clamp, smoothstep}=T.MathUtils;
const PI=Math.PI;
const surfaces={
  rifle:[[0,.031,.039,-.009],[.23,.052,.063],[.62,.048,.057],[.84,.04,.046],[1,.025,.028]],
  pistol:[[0,.076,.078],[.20,.094,.091],[.76,.087,.083],[1,.077,.065]],
  blade:[[0,.041,.048],[.24,.044,.072],[.65,.036,.078],[.89,.023,.05],[1,.002,.01]],
};

// Project an instanced quad around each line segment. Round ends close corners
// even when a filament turns back on itself or points almost into the camera.
const vertexShader=`
  attribute vec3 startPoint, endPoint;
  attribute vec4 signal;
  uniform vec2 screenSize;
  varying vec2 lineCoord;
  varying vec4 lightData;
  varying float glint;
  void main(){
    vec4 a=projectionMatrix*modelViewMatrix*vec4(startPoint,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(endPoint,1.);
    if(min(a.w,b.w)<.009){
      gl_Position=vec4(2.,2.,2.,1.);
      lineCoord=vec2(0.); lightData=vec4(0.); glint=0.;
      return;
    }
    vec2 d=.5*screenSize*(b.xy/b.w-a.xy/a.w);
    float span=length(d);
    vec2 axis=span<.01 ? vec2(1.,0.) : d/span;
    float scale=clamp(screenSize.y/900.,.65,1.8);
    float density=projectionMatrix[1][1]*screenSize.y*length(modelViewMatrix[0].xyz)/(a.w+b.w);
    float radius=signal.x*clamp(.30*scale+.00049*density,.48*scale,1.03*scale);
    glint=signal.w;
    float halfWidth=max(1.75,radius*(glint>.5?13.:9.));
    vec2 corner=halfWidth*vec2(uv.x*2.-1.,uv.y);
    vec2 offset=axis*corner.x+vec2(-axis.y,axis.x)*corner.y;
    vec4 p=mix(a,b,uv.x);
    p.xy+=offset*2.*p.w/screenSize;
    gl_Position=p;
    lineCoord=(corner+vec2(span*uv.x,0.))*p.w;
    lightData=vec4(span,radius,signal.y,signal.z);
  }`;
const fragmentShader=`
  varying vec2 lineCoord;
  varying vec4 lightData;
  varying float glint;
  void main(){
    vec2 q=lineCoord*gl_FragCoord.w;
    float span=lightData.x;
    float radius=lightData.y;
    vec2 edge=vec2(max(abs(q.x-span*.5)-span*.5,0.),q.y);
    float d=length(edge);
    float r=d/radius;
    float core=1.-smoothstep(radius*.57-.47,radius*.57+.47,d);
    float ion=exp(-.54*r*r);
    float mist=exp(-.068*r*r);
    float alpha=lightData.z;
    vec3 plasma=mix(vec3(.055,.47,1.),vec3(.42,.14,1.),lightData.w);
    vec3 light=vec3(.91,.98,1.)*core+plasma*.84*ion;
    light+=vec3(.039,.145,.61)*mist;
    if(glint>.5){
      float ray=exp(-2.4*min(abs(q.x),abs(q.y))/radius-.29*r);
      light+=vec3(.36,.68,1.)*(.74*ray+.09*exp(-.023*r*r));
    }else{
      // Prevent visible knots where adjacent halos overlap.
      float overlap=smoothstep(.0,1.4,min(q.x,span-q.x)/radius);
      alpha*=mix(.44,1.,overlap)*mix(.36,1.,smoothstep(.0,1.25,span));
    }
    if(lightData.w<-.5)light=vec3(1.,.78,.37)*core+vec3(.99,.43,.056)*(ion+.52*mist);
    gl_FragColor=vec4(light*alpha,clamp(alpha*(.74*core+.31*ion+.10*mist),0.,.96));
  }`;

// z0, z1, angular contact positions (0 at the crest), lane priority.
// Longer discharge paths appear only as the ornament surges.
const patterns=[
  [.04,.267,-1.36,-.67,0],[.245,.531,-.93,-1.48,1],[.497,.805,-1.38,-.61,0],
  [.73,.942,-.78,-1.61,1],[.094,.346,1.46,.66,0],[.298,.606,.63,1.43,1],
  [.556,.792,1.35,.88,0],[.753,.953,.73,1.46,1],
  [.097,.363,.38,-.36,1],[.36,.59,-.56,.52,0],[.635,.872,.32,-.50,1],
  [.138,.607,-.70,-1.03,2],[.391,.874,1.32,.70,2],[.28,.737,.30,-.5,2],
];
const N=20,F=8;
const slots=patterns.length*(N+2*F+4);
function batch(capacity){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,-1,0,1,1,-1,1,1],2));
  geo.setIndex([0,2,1,2,3,1]);
  const data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*10),10);
  data.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('startPoint',new T.InterleavedBufferAttribute(data,3,0));
  geo.setAttribute('endPoint',new T.InterleavedBufferAttribute(data,3,3));
  geo.setAttribute('signal',new T.InterleavedBufferAttribute(data,4,6));
  const screenSize=new T.Vector2(1440,900),viewport=new T.Vector4();
  const mat=new T.ShaderMaterial({
    name:'Thunder · cold plasma',vertexShader,fragmentShader,
    uniforms:{screenSize:{value:screenSize}},side:T.DoubleSide,transparent:true,
    depthTest:true,depthWrite:false,toneMapped:false,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  });
  const root=new T.Mesh(geo,mat);
  root.name='thunder-arcs';root.frustumCulled=false;root.renderOrder=12;
  root.raycast=()=>{};
  root.onBeforeRender=renderer=>{
    renderer.getCurrentViewport(viewport);
    screenSize.set(viewport.z,viewport.w);
  };
  let count=0;
  function segment(a,b,width,energy,tint,star=0){
    if(energy<.012)return;
    const values=data.array,i=count++*10;
    a.toArray(values,i);b.toArray(values,i+3);
    values[i+6]=width;values[i+7]=energy;values[i+8]=tint;values[i+9]=star;
  }
  function flush(){
    geo.instanceCount=count;
    data.needsUpdate=true;count=0;
  }
  return {root,segment,flush};
}

// Deterministic 1D hash. Time is sampled directly, so animation is stable
// under slow motion, a paused frame, or switching to a previously hidden item.
function hash(k){
  k=Math.imul(k^(k>>>16),0x7feb352d);
  k=Math.imul(k^(k>>>15),0x846ca68b);
  return ((k^(k>>>16))>>>0)/2147483648-1;
}
function jagged(k,i){
  const a=i>>2,b=i>>1;
  return lerp(hash(k+a),hash(k+a+1),(i&3)*.25)*.95+
    lerp(hash(k+b+37),hash(k+b+38),(i&1)*.5)*.74+hash(k+77+i)*.67;
}
function rough(k,i,blend){
  return lerp(jagged(k,i),jagged(k+613,i),blend);
}
function sampleSurface(profile,z,s,c,point){
  let n=1;
  while(n<profile.length-1&&z>profile[n][0])n++;
  const a=profile[n-1],b=profile[n];
  const f=clamp((z-a[0])/(b[0]-a[0]),0,1);
  const cy=lerp(a[3]??0,b[3]??0,f);
  return point.set(Math.sign(s)*pow(abs(s),.66)*lerp(a[1],b[1],f),
    cy+Math.sign(c)*pow(abs(c),.66)*(lerp(a[2],b[2],f)-cy),z);
}

// An optional profile lists [z, half width, crest height, centre height]
// stations in ascending order in the attached object's normalized space.
export function createThunderArcs(kind,profile=surfaces[kind]){
  const {root,segment,flush}=batch(slots+(kind==='rifle'?6*18:0));
  const nodes=Array.from({length:N+1},()=>new T.Vector3());
  const tip=new T.Vector3(),spark=new T.Vector3(),last=new T.Vector3();
  const size=kind==='pistol'?1.34:kind==='blade'?.86:1;
  const envelope=Float32Array.from({length:N+1},(_,i)=>pow(sin(PI*i/N),.59));
  // Six paths of thirteen segments, one flash and four sparks each. The contacts
  // move with the M4's actual hinges, still in the existing GPU batch.
  const lens=new T.Vector3(0,41/637,-3/637);
  function crownArcs(time,{vanes,power,surge}){
    const phase=time*11,clock=floor(phase),fade=smoothstep(phase-clock,.07,.93);
    for(let j=0;j<6;j++){
      const a=vanes[j].contact,b=j%3===2?lens:vanes[j+1].contact;
      const glow=power*(.15+.74*pow(.5+.5*sin(time*6.3+j*1.23),3));
      const key=clock*613+31*j;
      last.copy(a);
      segment(a,a,1.93,.49*power+.46*glow,.055,1);
      if(surge>.03){
        for(let n=0;n<4;n++){
          // Material shed at the electrode follows the blade, then burns out.
          const seed=421*j+173*n,flight=time*2.7+hash(seed)*3.;
          const age=flight-floor(flight),side=vanes[j].side;
          tip.set(side*(.024+.028*hash(seed+2)),.066+.044*hash(seed+5),.034*hash(seed+7));
          spark.copy(a).addScaledVector(tip,age);
          spark.y-=.021*age*age;
          tip.multiplyScalar(.069).add(spark);
          segment(spark,tip,1.28,surge*(1.-age*age)*1.56,-1);
        }
      }
      for(let n=1;n<=13;n++){
        const t=n/13,lift=(n===13?0:.009)*sin(PI*t);
        tip.lerpVectors(a,b,t);
        tip.x+=lift*rough(key,n,fade);
        tip.y+=lift*(.52+rough(key+112,n,fade));
        tip.z-=lift*(.72+rough(key+20,n,fade));
        segment(last,tip,.88+.28*power,glow,.18);
        last.copy(tip);
      }
    }
  }
  function update(time,charge=0,contacts){
    const power=clamp(charge,0,1);
    for(let lane=0;lane<patterns.length;lane++){
      const [start,end,from,to,rank]=patterns[lane];
      if(rank===2&&power<.02)continue;
      const phase=lane*17.1;
      const cycle=time*(5.36+.93*cos(phase))+phase;
      const wave=.5+.5*sin(cycle*.738+1.8*sin(cycle*.43));
      const supply=rank===2?power*.95:rank===1?
        .75*smoothstep(wave,.25,.90)+power*.56:
        .41+.41*wave+.38*power;
      if(supply<.02)continue;
      const z0=start+.029*sin(phase+time*3.45);
      const z1=end+.031*cos(phase*.41+time*3.26);
      const clock=time*(6.3+1.4*sin(phase))+phase;
      const key=11291*lane+613*floor(clock);
      const blend=smoothstep(clock-floor(clock),.04,.99);
      const tint=.06+.81*(.5+.5*sin(phase+time*1.9));
      const width=(1+.32*power)*(rank===2?1.24:1);
      const rise=size*(.018+.007*sin(cycle)+.028*power)*(rank===2?1.52:1.);
      const amp=size*(.009+.005*power);
      const travel=cycle*.64;
      for(let i=0;i<=N;i++){
        const u=i/N;
        const lift=envelope[i];
        const along=u+.023*lift*rough(key+367,i,blend);
        const theta=lerp(from,to,u)+.24*sin(phase+u*5.1+time*2.8);
        const x=sin(theta),y=cos(theta);
        const p=sampleSurface(profile,lerp(z0,z1,along),x,y,nodes[i]);
        const dr=(rise+amp*rough(key,i,blend))*lift-.004;
        const side=amp*rough(key+189,i,blend)*lift;
        p.x+=x*dr+y*side;p.y+=y*dr-x*side;
        if(i>0){
          const tracer=pow(.5+.5*cos(u*6-travel),4);
          segment(nodes[i-1],p,width*(.94+.14*hash(89+i*23+lane)),supply*(.88+.56*tracer),tint);
        }
      }
      for(let j=0;j<2;j++){
        const index=j===0?6:14;
        const weight=supply*(.15+.85*smoothstep(.5+.5*cos(cycle*1.15+j*3.3),.24,.78));
        const t=j===0?1:-1;
        const rootPoint=nodes[index];
        last.copy(rootPoint);
        if(weight>.02){
          const a=lerp(from,to,index/N)+t*.79;
          const branchKey=key+98+j*143;
          const dz=(j===0?.087:.057)*(.93+.25*sin(cycle*.8));
          for(let i=1;i<=F;i++){
            const u=i/F;
            const stem=size*(.049+.037*power)*u;
            tip.set(rootPoint.x+sin(a)*stem+rough(branchKey,i,blend)*amp*.62,
              rootPoint.y+cos(a)*stem+rough(branchKey+223,i,blend)*amp*.59,
              rootPoint.z+dz*u*t+.006*hash(i+lane));
            segment(last,tip,width*(.73-.41*u),weight*(1.2-.98*u),1.-tint*.7);
            last.copy(tip);
          }
        }
        // A contact bead and an occasional loose ion, never a screen overlay.
        const lock=nodes[j===0?2:N-2];
        segment(lock,lock,1.42*width,supply*(.41+.19*sin(travel+t)),tint,1);
        const age=cycle*.36+j*.65-floor(cycle*.36+j*.65);
        spark.copy(rootPoint);
        spark.x+=size*age*t*(.018+.034*power);
        spark.y+=size*age*(.047+.074*power);
        spark.z+=age*.063;
        segment(spark,spark,.76*width,sin(age*PI)*weight*(.36+.52*power),.26,1);
      }
    }
    if(contacts?.power>.01&&kind==='rifle')crownArcs(time,contacts);
    flush();
  }
  update(0,0);
  return {root,update};
}
