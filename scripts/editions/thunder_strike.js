// World-space lightning. Each flash has its own fractured channel, side
// leaders and current paths along the floor. All offsets are in scene units.
import * as T from 'three';

const height=1.02, life=.86, poolSize=4;
const sky=26;
const blueLight=`
  uniform float age,accent,zeus,reach;
  const vec3 blue=vec3(.078,.342,1.);
  const vec3 ice=vec3(.44,.85,1.);
  const vec3 violet=vec3(.49,.23,.99);
  const vec3 hot=vec3(.99,1.,1.);
  float fade(float a,float b,float t){return 1.-smoothstep(a,b,t);}
  float strike(float peak,float fall){
    return smoothstep(peak-.025,peak,age)*exp(-max(0.,age-peak)*fall);
  }
  float energy(){return zeus>.5?1.27*strike(.064,24.)+.58*strike(.114,35.)+.91*strike(.211,22.):strike(.078,14.)+.84*strike(.209,19.);}
`;

// Two vertices per node, including the tiny branches. Topology and random
// offsets change only on award. The return stroke retraces the first path.
function channel(){
  const geometry=new T.BufferGeometry();
  const capacity=1600;
  function attribute(name,n){
    const a=new T.BufferAttribute(new Float32Array(capacity*2*n),n);
    a.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,a);
    return a;
  }
  const pos=attribute('position',3),axis=attribute('axis',3),data=attribute('params',4);
  const indices=new T.BufferAttribute(new Uint16Array(capacity*6),1);
  indices.setUsage(T.DynamicDrawUsage);
  geometry.setIndex(indices);
  const points=()=>Array.from({length:129},()=>new T.Vector3());
  const core=points(),fork=points(),twig=points();
  let seed=1,count=0,face=0,ceiling=sky;
  function unit(){
    seed=(1664525*seed+1013904223)>>>0;
    return seed/4294967296;
  }
  function signed(){return unit()*2-1}
  function split(arr,i,j,amount,flat){
    if(j-i<2)return;
    const mid=(i+j)>>1,p=arr[mid];
    p.addVectors(arr[i],arr[j]).multiplyScalar(.5);
    p.x+=amount*signed();
    p.z+=amount*signed();
    if(!flat){
      const limit=arr===core?.24*(arr[j].y-arr[i].y):.39*amount;
      p.y=Math.max(-.976,p.y+Math.min(.39*amount,limit)*signed());
    }
    split(arr,i,mid,amount*.59,flat);
    split(arr,mid,j,amount*.59,flat);
  }
  function strip(arr,n,size,brightness,type){
    for(let i=0;i<=n;i++){
      const a=arr[i?i-1:0],b=arr[i<n?i+1:n],p=arr[i],k=count++*2;
      const taper=type===0?1:Math.sqrt(1-.94*i/n);
      const w=size*taper*(.88+.23*unit());
      for(let s=0;s<2;s++){
        pos.setXYZ(k+s,p.x,Math.min(p.y,ceiling),p.z);
        axis.setXYZ(k+s,b.x-a.x,b.y-a.y,b.z-a.z);
        data.setXYZW(k+s,s*2-1,w,brightness*taper,type);
      }
      if(i){
        indices.setXYZ(face,k-2,k-1,k);
        indices.setXYZ(face+3,k-1,k+1,k);
        face+=6;
      }
    }
  }
  function shape(key,ultimate,top){
    ceiling=ultimate?top:Infinity;seed=key;count=0;face=0;
    core[0].set(0,0,0);
    const scale=top/sky;
    core[128].set(signed()*3.2*scale,top,signed()*3.2*scale);
    split(core,0,128,1.96*scale,false);
    strip(core,128,ultimate?.18:.242,1.,0);
    if(ultimate){
      // A faint adjacent channel follows the ionised path on the return stroke.
      for(let i=0;i<=128;i++){
        const spread=.105*Math.sin(Math.PI*i/128)*Math.sqrt(scale);
        twig[i].copy(core[i]);twig[i].x+=spread*(1+.4*signed());twig[i].z+=spread*signed();
      }
      strip(twig,128,.073,.89,4);
    }
    // Bias bifurcations towards the lower, most visible reach of the arc.
    const branches=ultimate?Math.ceil(8+12*scale):15;
    for(let i=0;i<branches;i++){
      const a=core[5+Math.floor(113*((i+.28)/branches)**1.63)];
      const r=.68+unit()*Math.min(3.1,.32+a.y*.39);
      const angle=i*2.39996+signed()*.47;
      fork[0].copy(a);
      fork[16].set(a.x+Math.cos(angle)*r,Math.max(-.52,a.y-r*(.37+unit())),a.z+Math.sin(angle)*r);
      split(fork,0,16,.22*r,false);
      strip(fork,16,.091+.041*unit(),.87,1);
      for(let j=0;j<2;j++){
        const from=fork[3+Math.floor(unit()*10)];
        const bend=angle+(j?1:-1)*(.44+.63*unit());
        twig[0].copy(from);
        twig[8].set(from.x+Math.cos(bend)*r*.38,Math.max(-.73,from.y-.24*r),from.z+Math.sin(bend)*r*.38);
        split(twig,0,8,r*.092,false);
        strip(twig,8,.058,.69,1);
      }
    }
    for(let i=0;i<10;i++){
      const angle=i*.628319+signed()*.23,x=Math.cos(angle),z=Math.sin(angle);
      const r=.18+unit()*.68;
      fork[0].copy(core[0]);
      fork[16].set(x*r,-.994,z*r);
      split(fork,0,16,.21,false);
      strip(fork,16,.119,.94,2);
      twig[0].copy(fork[16]);
      twig[16].set(x*(r+.57+unit()*.81),-.994,z*(r+.62+unit()*.82));
      split(twig,0,16,.24,true);
      strip(twig,16,.085,.88,3);
    }
    geometry.setDrawRange(0,face);
    pos.needsUpdate=axis.needsUpdate=data.needsUpdate=indices.needsUpdate=true;
  }
  return {geometry,shape};
}

const wireVertex=`
  attribute vec3 axis;
  attribute vec4 params;
  varying vec4 arc;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 tangent=mat3(modelViewMatrix)*axis;
    vec3 across=cross(p.xyz,tangent);
    float bloom=.73+.49*energy();
    p.xyz+=across/max(.000001,length(across))*params.x*params.y*bloom;
    arc=vec4(params.x,params.z,params.w,position.y);
    gl_Position=projectionMatrix*p;
  }`;
const wireFragment=`
  varying vec4 arc;
  void main(){
    float y=arc.w,dist=abs(arc.x);
    float ground=step(1.5,arc.z)*step(arc.z,3.5),branch=step(.5,arc.z)*step(arc.z,1.5);
    float travel=.052*(1.-clamp(y/reach,0.,1.))+.011*branch+.008*ground;
    float onset=smoothstep(travel,travel+.012,age);
    float leader=fade(.054,.104,age);
    float sweep=exp(-abs(age-.192-.0013*max(y,0.))*85.);
    float power=energy()+.41*sweep+.43*leader+.094;
    if(zeus>.5){
      float retrace=step(3.5,arc.z);
      onset*=mix(1.,smoothstep(.18,.2,age),retrace);
      power=(energy()+.42*sweep+.28*leader+.09*exp(-age*4.))*
        (1.-branch*(.18+.32*smoothstep(.11,.24,age)));
    }
    float brightness=arc.y*power*(1.+.14*accent);
    float edge=clamp(fwidth(arc.x),.003,.5);
    float width=mix(.062+.076*power,.039+.048*power,zeus);
    float core=fade(width-edge*.51,width+edge*.51,dist);
    float blueBand=exp(-5.6*dist),glow=fade(.04,1.,dist);
    float tint=ground*.19+branch*.34+.12*accent;
    vec3 color=mix(blue,violet,tint)+ice*blueBand*.89;
    color=mix(color,vec3(.025,.22,1.)+ice*blueBand*.92,zeus);
    color=mix(color,hot,core);
    float alpha=(glow*.34+blueBand*1.46+core)*brightness;
    float cool=fade(.26,.55+.16*ground,age);
    float close=mix(.52,1.,smoothstep(.42,1.52,1./gl_FragCoord.w));
    gl_FragColor=vec4(color,min(1.,alpha)*onset*cool*close);
  }`;

const flashVertex=`
  varying vec2 square;
  void main(){
    square=position.xy;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy*1.38;
    gl_Position=projectionMatrix*p;
  }`;
const flashFragment=`
  varying vec2 square;
  void main(){
    float r=length(square);
    float charge=energy();
    float d=length(square*vec2(1.,5.));
    float glare=exp(-6.*r)*2.17+exp(-5.*d)*.67;
    float beam=exp(-59.*abs(square.y))*exp(-2.3*abs(square.x));
    float heart=exp(-17.*r);
    beam*=1.-.94*zeus;
    float v=glare+.92*beam+2.1*heart;
    vec3 col=mix(blue,ice,min(1.,v*.5))+hot*heart+ice*beam*.43;
    float close=mix(.22,1.,smoothstep(.44,2.44,1./gl_FragCoord.w));
    float alpha=v*charge*(.87+.21*accent);
    gl_FragColor=vec4(col,min(1.,alpha)*fade(.76,1.,r)*close);
  }`;

const poolVertex=`
  varying vec2 floorUV;
  void main(){
    floorUV=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*2.14,-.998,position.y*2.14,1.);
  }`;
const poolFragment=`
  varying vec2 floorUV;
  void main(){
    float r=length(floorUV);
    float t=max(0.,age-.064);
    float a=atan(floorUV.y,floorUV.x+.00001);
    float ripples=.012*sin(a*17.+t*5.)+.018*cos(a*8.-6.*t);
    float radius=.91*(1.-exp(-6.4*t));
    float aa=clamp(fwidth(r),.003,.05);
    float arc=abs(r+radius*ripples-radius);
    float outer=exp(-arc/(.007+.6*aa));
    float inner=exp(-abs(r+.45*ripples-radius*.66)/(.012+aa));
    float falloff=fade(.08,.58,t);
    float broken=.39+.61*pow(abs(sin(7.*a+15.*t)),2.);
    float flash=energy();
    float hotSpot=exp(-4.7*r)*flash;
    float rim=(outer*1.26+.51*inner)*falloff*broken;
    float spill=exp(-3.6*r)*exp(-5.*t);
    rim*=1.-zeus; inner*=1.-zeus;
    vec3 color=mix(blue,ice,min(1.,hotSpot+rim))+.62*hot*hotSpot+.17*violet*inner;
    float alpha=2.42*hotSpot+rim+spill;
    gl_FragColor=vec4(color,min(1.,alpha)*smoothstep(.001,.022,t)*fade(.85,.99,r));
  }`;

// Sparks travel through the actual volume, rather than a camera-facing disk.
function sparkGeometry(){
  const coords=[],idx=[];
  for(let i=0;i<76;i++){
    for(let j=0;j<3;j++){
      const k=coords.length/3;
      coords.push(-1,j*.5,i, 1,j*.5,i);
      if(j)idx.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  const g=new T.BufferGeometry().setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  return g;
}
const sparkVertex=`
  uniform float seed;
  varying vec3 glow;
  void main(){
    vec3 s=fract((position.z+.37)*vec3(.618034,.754878,.414214)+seed);
    float crown=step(.29,s.z);
    float angle=s.x*6.2831853;
    float v=age-.077-.084*s.y-.109*step(.72,s.y);
    float t=max(0.,v-position.y*(.015+.038*s.z));
    float r=(.038+crown*.21)+(1.-exp(-3.4*t))*(.33+1.39*s.z);
    float y=mix(.0,-.98,crown)+t*(.4+4.27*s.y+1.9*crown)-9.3*t*t;
    vec3 p=vec3(cos(angle)*r,y,sin(angle)*r);
    vec3 dir=vec3(cos(angle)*exp(-3.4*t),.24*(.4+4.27*s.y+1.9*crown-18.6*t),sin(angle)*exp(-3.4*t));
    p.y=min(p.y,reach);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec3 across=cross(eye.xyz,mat3(modelViewMatrix)*dir);
    float width=(1.-.54*zeus)*(.011+.027*s.y)*(1.-.74*position.y);
    eye.xyz+=across/max(.00001,length(across))*width*position.x;
    float alpha=smoothstep(.0,.026,v)*fade(.13+.13*s.x,.48+.13*s.y,v)*smoothstep(-1.,-.94,y);
    glow=vec3(position.x,position.y,alpha);
    gl_Position=projectionMatrix*eye;
  }`;
const sparkFragment=`
  varying vec3 glow;
  void main(){
    float edge=abs(glow.x);
    float h=exp(-5.*edge)*fade(.02,1.,glow.y);
    vec3 color=mix(ice,blue,glow.y)+1.2*hot*h;
    gl_FragColor=vec4(color,glow.z*min(1.,h+.91*(1.-edge)*(1.-glow.y)));
  }`;

function surface(name,geometry,uniforms,vs,fs,order,add=false){
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:blueLight+vs,fragmentShader:blueLight+fs,
    transparent:true,depthWrite:false,depthTest:true,
    blending:add?T.AdditiveBlending:T.NormalBlending,
    side:T.DoubleSide,forceSinglePass:true,toneMapped:false
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='thunder-'+name;mesh.frustumCulled=false;mesh.renderOrder=order;
  return mesh;
}

// A double crack followed by low, turbulent echoes. Prepare one PCM gesture
// during scene setup so the first flash does not stall the render loop.
function thunder(sfx){
  const rate=32000,samples=new Float32Array(Math.floor(rate*1.63));
  let key=0x84b91a92,low=0,sub=0,middle=0,rolling=0;
  function noise(){
    key=(1664525*key+1013904223)>>>0;
    return key/2147483648-1;
  }
  for(let i=0;i<samples.length;i++){
    const t=i/rate,x=noise();
    low+=.023*(x-low);
    sub+=.006*(x-sub);
    middle+=.27*(x-middle);
    rolling+=.001*(noise()-rolling);
    const attack=t-.057,echo=t-.196;
    const snap=attack<0?0:Math.min(1,attack*680)*Math.exp(-attack*32);
    const returnSnap=echo<0?0:Math.min(1,echo*780)*Math.exp(-echo*37);
    const body=(low-sub)*3.7+.092*Math.sin(253*t+12*Math.sin(t*6.));
    const air=(middle-low)*1.37+.36*(x-middle);
    const rumble=Math.min(1,Math.max(0.,attack*19))*Math.exp(-t*2.18)*(.72+Math.abs(rolling)*17);
    const peak=snap+.78*returnSnap;
    samples[i]=.76*Math.tanh(body*(rumble+peak)+air*(peak+.28*rumble))*Math.min(1,(samples.length-1-i)/1940);
  }
  const voices=new Set();
  let buffer=null;
  function play(head){
    const c=sfx?.ctx;
    if(c?.state!=='running'||!sfx.enabled||sfx.muted||!sfx.master||voices.size>=poolSize)return;
    if(!buffer){
      buffer=c.createBuffer(1,samples.length,rate);
      buffer.getChannelData(0).set(samples);
    }
    const src=c.createBufferSource(),gain=c.createGain();
    src.buffer=buffer;
    src.playbackRate.value=.99+noise()*.043;
    gain.gain.value=(head?.91:.78)/Math.sqrt(1+voices.size);
    src.connect(gain).connect(sfx.master);
    const handle={src,gain};
    voices.add(handle);
    src.onended=()=>{voices.delete(handle);src.disconnect();gain.disconnect();};
    src.start();
  }
  function stop(){
    for(const {src,gain} of voices){
      const now=src.context.currentTime;
      gain.gain.setTargetAtTime(0,now,.002);
      src.stop(now+.012);
    }
    voices.clear();
  }
  return {play,stop};
}

export function createThunderStrike(scene,sfx,contact){
  let reports=[];
  function clap(head){
    const ctx=sfx?.ctx;
    if(ctx?.state!=='running'||!sfx.enabled||sfx.muted)return;
    const now=ctx.currentTime;
    reports=reports.filter(h=>!h.stopped&&h.at+h.dur>now);
    if(reports.length>=3)reports.shift().stop(.06);
    for(const h of reports)h.gain.gain.setTargetAtTime(.12,now,.05);
    const voice=sfx._sample?.('zeus_strike',{vol:head?.96:.87,rate:head?1.02:.97,rateJitter:.03,volJitter:.02,wet:.06});
    if(voice)reports.push(voice);
    else audio.play(head);
  }
  const light=new T.PointLight(0x74baff,0,5.6,2);
  light.name='zeus-flash';scene.add(light);
  const audio=thunder(sfx);
  const plane=new T.PlaneGeometry(2,2),embers=sparkGeometry();
  const slots=Array.from({length:poolSize},()=>{
    const mesh=new T.Group(),path=channel();
    const uniforms={zeus:{value:0},reach:{value:sky},age:{value:0},seed:{value:0},accent:{value:0}};
    mesh.name='thunder-strike';mesh.visible=false;
    mesh.add(surface('ground',plane,uniforms,poolVertex,poolFragment,5,true),
      surface('channel',path.geometry,uniforms,wireVertex,wireFragment,6),
      surface('contact',plane,uniforms,flashVertex,flashFragment,7,true),
      surface('crown',embers,uniforms,sparkVertex,sparkFragment,8,true));
    scene.add(mesh);
    return {mesh,path,uniforms,start:0};
  });
  let next=0,serial=0;
  function award(feetPosition,time,head=false,ultimate=false,intensity=2){
    if(ultimate)clap(head);
    if(!intensity)return;
    if(!feetPosition||!Number.isFinite(time))return;
    const e=slots[next];next=(next+1)%slots.length;
    const key=Math.imul(++serial,0x9e3779b1)>>>0;
    const hit=ultimate?contact?.(feetPosition):null;
    const top=hit?T.MathUtils.clamp(hit.ceiling-hit.floor-height,.15,sky):sky;
    e.uniforms.reach.value=top;e.uniforms.zeus.value=ultimate?1:0;
    e.path.shape(key,ultimate,top);
    e.mesh.position.copy(feetPosition);
    e.mesh.position.y=(hit?.floor??feetPosition.y)+height;
    e.mesh.visible=true;e.start=time;
    e.uniforms.age.value=0;
    e.uniforms.seed.value=key/4294967296;
    e.uniforms.accent.value=head?1:0;
    if(!ultimate)audio.play(head);
  }
  // Camera-facing widths are derived from the current modelViewMatrix,
  // keeping the point of contact fixed under camera translation and rotation.
  function update(time,camera){
    light.intensity=0;
    for(const e of slots){
      if(!e.mesh.visible)continue;
      const age=time-e.start;
      if(age<0||age>=life){e.mesh.visible=false;continue;}
      e.uniforms.age.value=age;
      if(e.uniforms.zeus.value&&age<.44){
        const pulse=(t,k)=>T.MathUtils.smoothstep(age,t-.025,t)*Math.exp(-Math.max(0,age-t)*k);
        const power=28*(1.27*pulse(.064,24)+.58*pulse(.114,35)+.91*pulse(.211,22));
        if(power>light.intensity){light.position.copy(e.mesh.position);light.intensity=power;}
      }
    }
  }
  function clear(){
    for(const e of slots)e.mesh.visible=false;
    light.intensity=0;
    for(const h of reports)h.stop();reports.length=0;
    audio.stop();
  }
  // Prepare one complete set of shared shader programs behind the loading screen.
  function warmup(renderer,camera){renderer.compile(slots[0].mesh,camera,scene);}
  return {award,update,clear,warmup};
}
