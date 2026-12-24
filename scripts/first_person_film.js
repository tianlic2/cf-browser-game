// The world, hit rays, HUD and scope always keep their own unjittered projection.
// Only the transparent foreground is accumulated, in linear light.
import * as T from 'three';
import {alignAssembly} from './editions/metal.js';

const offsets=[[1/16,-3/16],[-1/16,3/16],[5/16,1/16],[-3/16,-5/16],
  [-5/16,5/16],[-7/16,-1/16],[3/16,7/16],[7/16,-7/16]];

// RG = displacement in physical pixels, BA = current and previous eye depth
// (metres). Previous clip coordinates must be divided *after* interpolation.
const velocityVertex=`
  uniform mat4 priorMVP;
  varying vec4 oldClip;
  #ifdef FLEX
    attribute vec3 priorPosition;
  #endif
  void main(){
    #ifdef FLEX
      oldClip=priorMVP*vec4(priorPosition,1.);
    #else
      oldClip=priorMVP*vec4(position,1.);
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const velocityFragment=`
  varying vec4 oldClip;
  uniform vec2 viewport,jitter;
  void main(){
    vec2 oldPixel=(.5+.5*oldClip.xy/max(.01,oldClip.w))*viewport;
    vec2 travel=gl_FragCoord.xy-jitter-oldPixel;
    gl_FragColor=vec4(clamp(travel,vec2(-512.),vec2(512.)),1./gl_FragCoord.w,oldClip.w);
  }`;

// A single draw per opaque part, reusing its GPU position/index buffers.
// The hands and sleeves deform on the CPU, so their previous local position
// must also be retained. A rigid object matrix alone loses all finger motion.
function movingPart(source,uniforms){
  const src=source.geometry,pos=src.attributes.position;
  const geo=new T.BufferGeometry().setAttribute('position',pos).setIndex(src.index);
  const flex=!!source.userData.viewArms;
  const priorMVP=new T.Matrix4();
  let prior,version=-1;
  if(flex){
    prior=new T.BufferAttribute(new Float32Array(pos.array.length),3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('priorPosition',prior);
  }
  const shader=new T.ShaderMaterial({
    name:'view motion',defines:flex?{FLEX:1}:{},vertexShader:velocityVertex,fragmentShader:velocityFragment,
    uniforms:{priorMVP:{value:priorMVP},viewport:uniforms.viewport,jitter:uniforms.jitter}
  });
  const mesh=new T.Mesh(geo,shader);
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
  function save(projection){
    priorMVP.multiplyMatrices(projection,source.matrixWorld);
    if(prior&&version!==pos.version){
      prior.array.set(pos.array);prior.needsUpdate=true;
      version=pos.version;
    }
  }
  return {source,mesh,save,flex,bounds:localBounds(src,flex),frame:-1,prepare(projection,reset){
    if(reset)save(projection);
    mesh.matrix.copy(source.matrixWorld);mesh.matrixWorldNeedsUpdate=true;
    geo.setDrawRange(src.drawRange.start,src.drawRange.count);
    shader.side=source.material.side??T.FrontSide;
  }};
}

const screenVertex=`
  uniform vec2 extent;
  void main(){
    // Clip only the resolves. Geometry and refraction keep full-screen UVs.
    gl_Position=vec4(mix(vec2(extent.x,-1.),vec2(1.,extent.y),position.xy),0.,1.);
  }`;
const shared=`
  uniform vec2 texel,viewport;
  uniform sampler2D beauty,motion;
  vec2 uv(vec2 p){return clamp(p,vec2(.5),viewport-.5)*texel;}
  float peak(vec3 c){return max(max(c.x,c.y),c.z);}
`;

// Opposing depth taps cancel the slope of a continuous surface. Occlusion
// falls off over a few centimetres, so a remote silhouette cannot darken a palm.
const resolveShader=shared+`
  uniform sampler2D history,lastMotion;
  uniform float valid,focal;
  float arc(float z,float d,float radius){
    float dz=z-d;
    return smoothstep(.0006,radius*.56,dz)*(1.-smoothstep(radius,radius*3.,dz));
  }
  float pairAO(vec2 p,vec2 axis,float z,float radius){
    float a=texture2D(motion,uv(p+axis)).z,b=texture2D(motion,uv(p-axis)).z;
    float slope=(a*b>0.)?max(0.,min(max(a-z,b-z),radius*.9)):0.;
    return arc(z-slope,a,radius)+arc(z-slope,b,radius);
  }
  void main(){
    vec2 p=gl_FragCoord.xy;
    vec4 now=texture2D(beauty,p*texel);
    vec4 v=texture2D(motion,p*texel);
    vec4 a=texture2D(beauty,uv(p+vec2(1,0))),b=texture2D(beauty,uv(p-vec2(1,0)));
    vec4 c=texture2D(beauty,uv(p+vec2(0,1))),d=texture2D(beauty,uv(p-vec2(0,1)));
    vec4 hi=max(now,max(max(a,b),max(c,d)));
    if(hi.a<=0. && peak(hi.rgb)<=0.){gl_FragColor=vec4(0.);return;}
    vec4 lo=min(now,min(min(a,b),min(c,d)));
    if(v.z>0.){
      float r=clamp(focal*.0048/v.z,2.,13.);
      float shade=pairAO(p,vec2(r,0),v.z,.010)+pairAO(p,vec2(0,r),v.z,.010)
        +pairAO(p,vec2(r,r)*1.24,v.z,.018)+pairAO(p,vec2(-r,r)*1.24,v.z,.018);
      now.rgb*=max(.59,1.-.075*shade);
    }else if(now.a>0.||peak(now.rgb)>0.){
      // Transparent arcs and muzzle sprites have no stable surface to track.
      gl_FragColor=now;return;
    }
    vec2 old=p-v.xy;
    float speed=length(v.xy);
    if(valid==0.||speed>50.||any(lessThan(old,vec2(.5)))||any(greaterThan(old,viewport-.5))){
      gl_FragColor=now;return;
    }
    vec4 h=texture2D(history,old*texel);
    vec4 prev=texture2D(lastMotion,old*texel);
    float match=1.-smoothstep(.002+.006*v.z,.008+.018*v.z,abs(prev.z-v.w));
    // Stationary subpixel wires show a different depth on alternate
    // samples. Accumulate both sides of a stationary depth discontinuity.
    match=max(match,1.-smoothstep(.10,.63,max(speed,length(prev.xy))));
    // Preserve fractional coverage on static edges, reject newly uncovered
    // pixels when a wrist or the magazine sweeps across the receiver.
    if(hi.a-lo.a>.9 && (prev.z==0.||v.z==0.))
      match=max(match,1.-smoothstep(.18,1.45,max(speed,length(prev.xy))));
    float flicker=abs(peak(now.rgb)-peak(h.rgb));
    float reactive=smoothstep(.16,.94,flicker)*smoothstep(.52,1.28,peak(hi.rgb));
    float w=valid*match*(1.-reactive*smoothstep(.07,.72,speed))*mix(.84,.27,smoothstep(.22,8.,speed));
    vec4 limited=clamp(h,min(now,lo),hi);
    gl_FragColor=mix(now,limited,w);
  }`;

// Quarter-resolution highlight extraction, followed by a tent in the final
// pass. A soft knee prevents the muzzle or a moving edge from switching on/off.
const brightShader=shared+`
  vec3 bright(vec2 xy){
    vec3 c=texture2D(beauty,uv(xy)).rgb;
    float x=peak(c),k=clamp(x-.55,0.,.8);
    return min(c,vec3(7.))*(max(k*k*.625,x-.95)/max(.01,x));
  }
  void main(){
    vec2 p=gl_FragCoord.xy*4.;
    vec3 radiance=bright(p+vec2(1,1))+bright(p+vec2(-1,1))
      +bright(p-vec2(1,1))+bright(p+vec2(1,-1));
    gl_FragColor=vec4(.25*radiance,1.);
  }`;

const finishShader=shared+`
  uniform sampler2D halo;
  uniform vec2 glowTexel;
  uniform float shutter;
  vec3 glow(vec2 p){
    return texture2D(halo,clamp(p*.25,vec2(.5),ceil(viewport*.25)-.5)*glowTexel).rgb;
  }
  void main(){
    vec2 p=gl_FragCoord.xy;
    vec4 col=texture2D(beauty,p*texel);
    vec3 bloom=.28*glow(p)+.18*(glow(p+vec2(5,5))+glow(p-vec2(5,5))
      +glow(p+vec2(5,-5))+glow(p+vec2(-5,5)));
    if(col.a==0.&&peak(col.rgb)+peak(bloom)<.0005)discard;
    vec4 v=texture2D(motion,p*texel);
    vec2 travel=v.xy*shutter;
    float dist=length(travel);
    if(dist>.65 && v.z>0.){
      // A short virtual shutter. Do not smear other depths, e.g. a rail
      // hidden behind the passing magazine, or sample the game world.
      vec2 tap=travel*min(1.,10./dist)*.2;
      float count=1.;
      for(int i=-2;i<=2;i++){
        if(i==0)continue;
        vec2 q=uv(p+float(i)*tap);
        float z=texture2D(motion,q).z;
        float weight=1.-smoothstep(.004,.018+v.z*.015,abs(v.z-z));
        col+=texture2D(beauty,q)*weight;
        count+=weight;
      }
      col/=count;
    }
    float a=clamp(col.a,0.,1.);
    vec3 linear=max(vec3(0.),col.rgb)/max(.06,a);
    gl_FragColor=vec4(linear*1.12+bloom*.084,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Premultiplied compositing keeps soft edges off the sky/ground clean.
    gl_FragColor.rgb=gl_FragColor.rgb*a+(1.-a)*min(vec3(.55),bloom*.105+col.rgb*step(a,.001));
  }`;


// Bound the post quad in eye space. A sleeve or stock that passes
// behind the eye can only be visible above the bottom frustum plane.
// Split long rigid parts into runs of triangles and retain their boxes.
// The two deforming sleeves consist of connected rows with a UV seam.
function localBounds(src,flex){
  const attr=src.attributes.position,points=attr.array;
  const stride=flex?(src.userData.sleeveStride||attr.count)*5:src.index?attr.count:600;
  const overlap=src.userData.sleeveStride||0;
  const boxes=[];
  let version=-1;
  return ()=>{
    if(attr.version===version)return boxes;
    version=attr.version;
    for(let j=0,i=0;j<attr.count;j+=stride,i++){
      let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X;
      const stop=3*Math.min(j+stride+overlap,attr.count);
      for(let k=3*j;k<stop;k+=3){
        x=Math.min(x,points[k]);y=Math.min(y,points[k+1]);z=Math.min(z,points[k+2]);
        X=Math.max(X,points[k]);Y=Math.max(Y,points[k+1]);Z=Math.max(Z,points[k+2]);
      }
      const b=boxes[i]??=new T.Box3();
      b.min.set(x,y,z);b.max.set(X,Y,Z);
    }
    return boxes;
  };
}

function expand(extent,part,mvp,scratch){
  for(const box of part.bounds()){
    // Use the x/y projection scales but keep depth linear until after clipping.
    scratch.copy(box).applyMatrix4(mvp);
    const x=scratch.min.x,y=scratch.max.y,far=-scratch.min.z;
    const near=Math.max(.01,-scratch.max.z,x,-y);
    if(far<near)continue;
    extent.x=Math.min(extent.x,x/near);
    extent.y=Math.max(extent.y,y/near);
  }
}

function target(name,width,height,depthBuffer=false,nearest=false){
  const filter=nearest?T.NearestFilter:T.LinearFilter;
  const rt=new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType,depthBuffer,minFilter:filter,magFilter:filter,generateMipmaps:false
  });
  rt.texture.name='view-'+name;
  return rt;
}
function buffers(w,h){
  return {
    color:target('color',w,h,true),
    velocity:[target('velocity-0',w,h,true,true),target('velocity-1',w,h,true,true)],
    history:[target('history-0',w,h),target('history-1',w,h)],
    glow:target('highlights',Math.ceil(w/4),Math.ceil(h/4))
  };
}

// Capture scene radiance at eye height. Finish all six faces at one
// position before publishing the prefiltered result. A turn in place
// changes the lookup direction and never schedules a new capture.
class ViewRadiance {
  constructor(renderer){
    this.renderer=renderer;
    const cube=new T.WebGLCubeRenderTarget(64,{type:T.HalfFloatType,minFilter:T.LinearFilter});
    this.rig=new T.CubeCamera(.12,190,cube);
    this.rig.coordinateSystem=renderer.coordinateSystem;
    this.rig.updateCoordinateSystem();
    this.prefilter=new T.PMREMGenerator(renderer);
    this.count=0;this.face=0;this.wait=0;this.fade=0;
    // Cross-fade filtered radiance, never the six unfiltered capture faces.
    // Both textures have identical CubeUV packing and linear HDR storage.
    this.mix=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,depthTest:false,toneMapped:false
    }));
    this.mix.frustumCulled=false;
    this.flat=new T.Camera();
  }
  // First use of a linear render target compiles a separate world
  // program on some drivers. Render one complete probe behind loading,
  // including the filter shaders, before starting the weapon animation.
  prime(world,view,spawn,eyeHeight,outdoor){
    const eye={position:new T.Vector3().fromArray(spawn)};
    eye.position.y+=eyeHeight;
    this.face=0;this.fresh=false;this.fade=0;this.wait=0;
    for(let pass=0;pass<7;pass++)this.sample(world,view,eye,outdoor,0,true);
    this.wait=0;
  }
  sample(world,view,eye,outdoor,dt,loading=false){
    const r=this.renderer,rig=this.rig;
    if(this.sky!==world.environment||(this.fresh&&view.environment!==this.display.texture)){
      this.sky=world.environment;
      this.face=0;this.wait=0;this.fresh=false;this.fade=0;
      view.environment=this.sky;
    }
    if(this.fade>0){
      const last=r.getRenderTarget();
      const interval=Math.min(this.fade,dt);
      this.mix.material.opacity=interval/this.fade;
      try{
        r.setRenderTarget(this.display);
        r.render(this.mix,this.flat);
      }finally{r.setRenderTarget(last);}
      this.fade-=interval;
    }
    this.wait-=dt;
    if(!loading&&(this.wait>0||dt>.035||r.shadowMap.needsUpdate||r.shadowMap.autoUpdate))return;
    // Discard an unfinished cube after a teleport, e.g. a respawn.
    if(this.face&&rig.position.distanceToSquared(eye.position)>64)this.face=0;
    if(!this.face){
      const raised=Math.abs(rig.position.y-eye.position.y)>2;
      if(this.fresh&&!raised&&rig.position.distanceToSquared(eye.position)<64)return;
      rig.position.copy(eye.position);
      rig.updateMatrixWorld(true);
    }
    const previous=r.getRenderTarget(),camera=rig.children[this.face];
    try{
      if(this.face<6){
        r.setRenderTarget(rig.renderTarget,this.face);
        r.clear();
        outdoor?.begin(r,camera,null,world);
        r.render(world,camera);
        this.face++;
        this.wait=.052;
      }else{
        this.filtered=this.prefilter.fromCubemap(rig.renderTarget.texture,this.filtered);
        if(!this.display){
          this.display=target('radiance',this.filtered.width,this.filtered.height);
          this.display.texture.mapping=T.CubeUVReflectionMapping;
          this.mix.material.map=this.filtered.texture;
        }
        if(this.fresh)this.fade=.22;
        else{
          this.mix.material.opacity=1;
          r.setRenderTarget(this.display);r.clear();
          r.render(this.mix,this.flat);
        }
        view.environment=this.display.texture;
        this.face=0;this.count++;this.fresh=true;this.wait=.8;
      }
    }finally{
      outdoor?.restore();
      r.setRenderTarget(previous);
    }
  }
}

export class FirstPersonFilm {
  constructor(renderer,scene,camera,sun,recovery){
    this.renderer=renderer;this.scene=scene;this.camera=camera;this.sun=sun;
    this.supported=!recovery&&renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
    this.frame=0;this.age=0;this.restarts=0;
    this.mvp=new T.Matrix4();this.box=new T.Box3();this.axis=new T.Matrix4();this.flex=0;
    this.bounds=new T.Vector4();
    this.baseProjection=new T.Matrix4();
    this.frameOfReference={value:new T.Matrix3()};
    this.background=new T.Color();
    this.aligned=new WeakSet();
    this.proxies=new WeakMap();this.active=[];
    this.vectors=new T.Scene();
    const u=this.u={};
    for(const k of ['viewport','jitter','texel','glowTexel','extent'])u[k]={value:new T.Vector2()};
    for(const k of ['motion','lastMotion','history','beauty','halo'])u[k]={value:null};
    u.valid={value:0};u.focal={value:1};u.shutter={value:0};
    const quad=new T.BufferGeometry();
    quad.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,1,1,0],3));
    quad.setIndex([0,1,2,2,1,3]);
    const pass=(name,fragmentShader,final=false)=>new T.ShaderMaterial({
      name,uniforms:u,vertexShader:screenVertex,fragmentShader,depthTest:false,depthWrite:false,
      toneMapped:final,transparent:final,blending:final?T.CustomBlending:T.NoBlending,
      blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
    });
    this.resolve=pass('view TAA',resolveShader);
    this.highlight=pass('view bloom',brightShader);
    this.composite=pass('view film',finishShader,true);
    this.screen=new T.Mesh(quad,this.resolve);
    this.screen.frustumCulled=false;
    this.flatCamera=new T.Camera();
    this.prepareMesh=mesh=>{
      if(mesh.isSprite&&mesh.material.opacity===0)return;
      if(mesh.isSprite||mesh.isPoints||mesh.isLine||mesh.isInstancedMesh||mesh.isSkinnedMesh){
        u.extent.value.set(-1,1);return;
      }
      if(!mesh.isMesh)return;
      const mat=mesh.material;
      if(!mat||!mesh.geometry.attributes.position||!mesh.geometry.drawRange.count)return;
      if(mat.transparent||mat.isShaderMaterial||mesh.geometry.attributes.position.isInterleavedBufferAttribute){
        u.extent.value.set(-1,1);return;
      }
      if(mesh.userData.viewArms||mat.name==='workshop'){
        if(Array.isArray(mat))for(const m of mat)this.align(m);
        else this.align(mat);
      }
      if(!this.enabled)return;
      if(!mesh.castShadow&&!mat.isMeshStandardMaterial){
        u.extent.value.set(-1,1);return;
      }
      // The same animated node can carry two independently forged meshes.
      let variants=this.proxies.get(mesh);
      if(!variants)this.proxies.set(mesh,variants=new WeakMap());
      let record=variants.get(mesh.geometry);
      if(!record){
        record=movingPart(mesh,u);
        variants.set(mesh.geometry,record);
        this.vectors.add(record.mesh);
      }
      record.mesh.visible=true;this.active.push(record);
    };
  }
  prepare(world,map,eyeHeight){
    if(!this.supported||!map.spawns?.player?.length)return;
    this.probe??=new ViewRadiance(this.renderer);
    this.probe.prime(world,this.scene,map.spawns.player[0],eyeHeight,map.outdoor);
    this.reset();
  }
  align(material){
    if(this.aligned.has(material))return;
    alignAssembly(material,this.frameOfReference);
    this.aligned.add(material);
  }
  stats(){
    return {active:!!this.age,supported:this.supported,frame:this.frame,age:this.age,
      resets:this.restarts,shadow:this.sun.shadow.map?.width||0,
      parts:this.active.length,deforming:this.flex,viewport:this.u.viewport.value.toArray(),
      jitter:this.u.jitter.value.toArray(),shutter:this.u.shutter.value,
      captures:this.probe?.count||0,extent:this.u.extent.value.toArray()};
  }
  reset(){
    if(this.age)this.restarts++;
    this.age=0;
  }
  releaseTargets(){
    const b=this.buffers;
    if(b){
      for(const rt of [b.color,...b.velocity,...b.history,b.glow])rt.dispose();
      this.buffers=null;
      for(const key of ['beauty','history','motion','lastMotion','halo'])this.u[key].value=null;
      this.u.viewport.value.set(0,0);
    }
    this.reset();
  }
  ensure(w,h){
    const {renderer:r,u}=this;
    const {width,height}=r.domElement;
    if(!this.buffers||this.buffers.color.width!==width||this.buffers.color.height!==height){
      this.releaseTargets();
      this.buffers=buffers(width,height);
      u.texel.value.set(1/width,1/height);
      const glow=this.buffers.glow;
      u.glowTexel.value.set(1/glow.width,1/glow.height);
    }
    if(u.viewport.value.x!==w||u.viewport.value.y!==h){
      this.reset();
      u.viewport.value.set(w,h);
      const b=this.buffers;
      for(const rt of [b.color,...b.velocity,...b.history])rt.viewport.set(0,0,w,h);
      b.glow.viewport.set(0,0,Math.ceil(w/4),Math.ceil(h/4));
    }
  }
  draw(rt,material){
    this.renderer.setRenderTarget(rt);
    if(rt)this.renderer.clear(true,false,false);
    this.screen.material=material;
    this.renderer.render(this.screen,this.flatCamera);
  }
  render(worldCamera,weapon,dt,paused,world,outdoor,scale){
    const {renderer:r,scene,camera,sun,u}=this;
    this.frameOfReference.value.setFromMatrix4(worldCamera.matrixWorld);
    const vp=r.getCurrentViewport(this.bounds);
    // Reuse the map's sustained load signal. Keep the native colour pass
    // and use direct rendering during recovery or at the lowest settings.
    this.enabled=this.supported&&vp.z>0&&vp.w>0&&scale>.721;
    if(this.enabled&&!paused&&scale>=.84&&dt>0){
      this.probe?.sample(world,scene,worldCamera,outdoor,dt);
    }
    if(this.probe&&scale<.84&&this.probe.rig.position.distanceToSquared(worldCamera.position)>144)
      scene.environment=world.environment;
    if(this.weapon!==weapon||this.env!==scene.environment||dt<=0||dt>.10||paused!==this.paused)this.reset();
    this.weapon=weapon;this.env=scene.environment;this.paused=paused;
    for(const part of this.active)part.mesh.visible=false;
    this.active.length=0;u.extent.value.set(0,0);
    scene.traverseVisible(this.prepareMesh);
    const pending=r.shadowMap.needsUpdate;
    if(sun.castShadow)sun.shadow.needsUpdate=r.shadowMap.needsUpdate=true;
    if(!this.enabled){
      if(this.buffers)this.releaseTargets();
      this.reset();
      try{r.render(scene,camera);}finally{r.shadowMap.needsUpdate=pending;}
      return;
    }
    const previous=r.getRenderTarget(),alpha=r.getClearAlpha();
    r.getClearColor(this.background);
    this.baseProjection.copy(camera.projectionMatrix);
    try{
      this.ensure(vp.z,vp.w);
      const {color,history,velocity,glow}=this.buffers;
      const idx=this.frame&1;
      const [jx,jy]=offsets[this.age%offsets.length];
      u.jitter.value.set(jx,jy);
      camera.projectionMatrix.elements[8]-=2*jx/vp.z;
      camera.projectionMatrix.elements[9]-=2*jy/vp.w;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      r.setClearColor(0,0);
      r.setRenderTarget(color);r.clear();r.render(scene,camera);
      // The first pass just updated the view hierarchy, including attachment
      // transforms, hand deformation and the current magazine draw range.
      this.flex=0;
      this.axis.makeScale(this.baseProjection.elements[0],this.baseProjection.elements[5],1);
      for(const part of this.active){
        if(u.extent.value.x>-1||u.extent.value.y<1){
          this.mvp.multiplyMatrices(this.axis,part.source.matrixWorld);
          expand(u.extent.value,part,this.mvp,this.box);
        }
        part.prepare(this.baseProjection,!this.age||part.frame!==this.frame-1);
        if(part.flex)this.flex++;
      }
      // Cover the jitter, resolve kernel and glow footprint as well.
      u.extent.value.x=Math.max(-1,u.extent.value.x-40/vp.z);
      u.extent.value.y=Math.min(1,u.extent.value.y+40/vp.w);
      r.setRenderTarget(velocity[idx]);r.clear();r.render(this.vectors,camera);
      for(const part of this.active){
        part.save(this.baseProjection);
        part.frame=this.frame;
      }
      u.valid.value=this.age?1:0;
      u.focal.value=this.baseProjection.elements[5]*vp.w*.5;
      u.shutter.value=this.age&&!paused?Math.min(.48,.0042/dt):0;
      u.beauty.value=color.texture;u.motion.value=velocity[idx].texture;
      u.lastMotion.value=velocity[1-idx].texture;u.history.value=history[1-idx].texture;
      this.draw(history[idx],this.resolve);
      u.beauty.value=history[idx].texture;
      this.draw(glow,this.highlight);
      u.halo.value=glow.texture;
      this.draw(previous,this.composite);
      this.age++;this.frame++;
    }finally{
      r.setRenderTarget(previous);r.setClearColor(this.background,alpha);
      r.shadowMap.needsUpdate=pending;
      camera.projectionMatrix.copy(this.baseProjection);
      camera.projectionMatrixInverse.copy(this.baseProjection).invert();
    }
  }
}
