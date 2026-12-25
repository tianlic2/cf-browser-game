import * as T from 'three';

// Sample the actual cutting edge of the public axe, in rig space. Expand
// perpendicular to its projected motion so both sweeps and chops stay visible.
export function axeSweep(view){
  const passes={
    combo_1:{start:.19,end:.61},combo_2:{start:.24,end:.69},
    bigshot:{start:.32,end:.57,heavy:true}
  };
  const {clip,seconds,gun}=view,steps=48;
  const positions=[],across=[],coords=[],indices=[];
  const inv=view.root.matrixWorld.clone().invert(),p=new T.Vector3();
  // The axe is canted in its resting pose. Its uppermost visible point
  // is the poll, so locate the vertex at the honed edge in tool space.
  let tip=0,minimum=Infinity;
  for(let i=0;i<gun.geometry.attributes.position.count;i++){
    const distance=gun.getVertexPosition(i,p).distanceToSquared(view.anchors.muzzle.position);
    if(distance<minimum){minimum=distance;tip=i}
  }
  for(const [name,pass] of Object.entries(passes)){
    const path=[];
    for(let i=0;i<=steps;i++){
      view.sample(name,T.MathUtils.lerp(pass.start,pass.end,i/steps)*view.duration(name));
      path.push(gun.getVertexPosition(tip,new T.Vector3()).applyMatrix4(gun.matrixWorld).applyMatrix4(inv));
    }
    pass.first=indices.length;
    for(let i=0;i<=steps;i++){
      const n=positions.length/3;
      p.subVectors(path[Math.min(i+2,steps)],path[Math.max(i-2,0)]);
      for(const s of [-1,1]){
        positions.push(...path[i].toArray());across.push(...p.toArray());coords.push(i/steps,s);
      }
      if(i<steps)indices.push(n,n+1,n+2,n+2,n+1,n+3);
    }
  }
  view.sample(clip,seconds);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  geo.setAttribute('across',new T.Float32BufferAttribute(across,3));
  geo.setIndex(indices);
  const uniforms={tint:{value:new T.Vector3()},front:{value:0},lifetime:{value:1},width:{value:1},clock:{value:0}};
  const material=new T.ShaderMaterial({
    name:'thunder-sweep',uniforms,depthTest:true,depthWrite:false,transparent:true,
    side:T.DoubleSide,forceSinglePass:true,premultipliedAlpha:true,toneMapped:false,
    vertexShader:`
      attribute vec3 across;
      uniform float width;
      varying vec2 sweep;
      void main(){
        sweep=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 t=mat3(modelViewMatrix)*across;
        vec2 d=t.xy*(-p.z)+p.xy*t.z;
        p.xy+=vec2(-d.y,d.x)/max(1.e-6,length(d))*uv.y*(-p.z)*.132*width;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float front,lifetime,width,clock;
      varying vec2 sweep;
      float hash(float x){
        x=fract(x*.1031);
        x*=x+33.33;
        return fract(x*(x+x))-.5;
      }
      float jag(float t,float seed){
        float x=floor(t)+seed;
        return mix(hash(x),hash(x+1.),fract(t));
      }
      float path(float t,float key){
        return .53*jag(t*24.,key)+.28*jag(t*55.,key+31.)+.121*jag(t*118.,key+11.);
      }
      void main(){
        float t=sweep.x, y=sweep.y;
        float age=(front-t)*lifetime;
        float stepTime=clock*11.;
        float key=109.*floor(stepTime);
        float fade=smoothstep(0.,.095,t)*(1.-smoothstep(.89,1.,t))*
          (1.-smoothstep(.04,1.,age))*smoothstep(0.,.035,age);
        float lift=smoothstep(0.,.12,age);
        float bolt=mix(path(t,key),path(t,key+109.),smoothstep(.08,.95,fract(stepTime)))*lift;
        float d=abs(y-bolt);
        float local=t*8.5;
        float branch=fract(local);
        float side=sign(hash(floor(local)+37.));
        float fork=side*branch*(.79+.44*jag(local*6.,5.));
        float echo=abs(y-bolt-fork*lift);
        float aa=clamp(fwidth(y),.005,.073);
        float core=1.-smoothstep(.008,.021+aa,d);
        float fringe=exp(-14.*d),mist=exp(-6.*y*y);
        float twig=(1.-smoothstep(.53,1.,branch))*(1.-smoothstep(.43,.95,age));
        float thread=1.-smoothstep(.002,.012+aa,echo);
        float pulse=pow(max(0.,cos(42.*t-15.*age)),10.);
        float spark=pulse*exp(-12.*d);
        float hot=core+twig*.98*thread+.82*spark;
        float ion=fringe+.53*twig*exp(-17.*echo);
        vec3 blue=mix(vec3(.05,.39,1.),vec3(.33,.11,1.),smoothstep(.03,.79,age));
        vec3 light=vec3(.84,.972,1.)*hot+blue*(1.33*ion+.33*mist)
            +vec3(.23,.78,1.)*exp(-32.*abs(y))*.36;
        float alpha=min(1.,hot+.76*ion+.18*mist);
        if(tint.x>=0.){
          float ribbon=exp(-6.*abs(y));
          light=tint*(ribbon+.34*mist)+vec3(1.)*exp(-64.*abs(y));
          alpha=.91*ribbon+.27*mist;
        }
        gl_FragColor=vec4(light,alpha)*fade*(1.-smoothstep(.79,1.,abs(y)))*width;
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='thunder-sweep';mesh.frustumCulled=false;
  mesh.visible=false;mesh.renderOrder=11;mesh.raycast=()=>{};
  view.root.add(mesh);
  const colors={imperial:[1,.53,.047],eclipse:[.54,.15,1],aurora:[.09,.94,1],thunder:[-1,0,0]};
  return (skin,name,phase,interval,time)=>{
    mesh.visible=false;
    const pass=passes[name];
    if(!colors[skin]||!pass||!(interval>0))return;
    phase=view.sweepPhase??phase;
    const linger=pass.heavy ? .255 : .18;
    if(phase<=pass.start||phase>=pass.end+linger/interval)return;
    uniforms.tint.value.fromArray(colors[skin]);
    const end=Math.min(pass.end,view.trailLimit??1);
    const count=Math.round(steps*(end-pass.start)/(pass.end-pass.start));
    geo.setDrawRange(pass.first,count*6);
    uniforms.front.value=(phase-pass.start)/(pass.end-pass.start);
    uniforms.lifetime.value=(pass.end-pass.start)*interval/linger;
    uniforms.width.value=pass.heavy?1.26:1;
    uniforms.clock.value=time;
    mesh.visible=true;
  };
}
