import * as T from 'three';
import {banks} from './canal_plan.js';

export function willows(k,root,rand,materials,garden,clock){
  const mat=new T.MeshStandardMaterial({map:garden,normalMap:materials.wood.normalMap,
    normalScale:new T.Vector2(.12,.12),roughnessMap:materials.plaster.roughnessMap,roughness:.82,
    side:T.DoubleSide,alphaTest:.46,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.tWind=clock;
    s.vertexShader='attribute float sway; uniform float tWind;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float phase=tWind*1.35+position.x*.84+position.z*.49;
        transformed.xz+=sway*vec2(.057*sin(phase)+.021*cos(phase*1.82),.034*cos(phase*.94));`);
    // A little transmitted sky light through the outermost leaves.
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*.126;`);
  };
  const p=[],uv=[],c=[],ix=[],wind=[];
  function spray(x,y,z,w,h,a,tilt,id=0){
    const off=p.length/3,dx=Math.cos(a),dz=Math.sin(a);
    const slope=(rand()-.5)*w*.29,flip=rand()<.5,shade=.71+.44*rand();
    for(let j=0;j<=3;j++){
      const f=j/3,lean=tilt*(1-(1-f)**3);
      for(const side of [-1,1]){
        const u=w*side*.5;
        p.push(x+dx*u-dz*lean,y-f*h+side*slope,z+dz*u+dx*lean);
        uv.push((id%2)*.5+.005+(flip?side<0:side>0)*.49,1-(id>>1)*.5-.006-f*.488);
        const v=shade*(1-f*.27);
        c.push(v*.85,v,v*.96);wind.push(id===0?f*f:id===1?.4:.13*f);
      }
      const q=off+j*2;if(j<3)ix.push(q,q+1,q+2,q+1,q+3,q+2);
    }
  }
  banks((kind,x,z,r,d,i)=>{
    if(kind==='houses'){
      // Planting stays tight to the plinth and above doorways.
      for(const side of [-1,1]){
        for(let j=0;j<4;j++){
          const a=x+(j-1.5)*.26;
          spray(a,.52+rand()*.25,z+side*(d*.5+.16),.65+rand()*.32,.73,rand()*.55,.17*side,j===1?2:1);
        }
      }
    }
    if(kind!=='groves')return;
    const tall=i===7||i===8,h=tall?6.55:r*3.26,reach=tall?3.34:r*1.52;
    const top=[x+.16,h*.51,z-.19];
    k.pipe([x,-.08,z],top,.169*r,'dark',9,.096*r);
    k.hit(x,h*.25,z,.264*r,h*.51,.264*r).walkable=false;
    for(let j=0;j<9;j++){
      const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a),len=reach*(.39+rand()*.67);
      const joint=[top[0]+dx*len*.42,h*(.58+rand()*.27),top[2]+dz*len*.43];
      const last=[x+dx*len,h*(.73+rand()*.37),z+dz*len];
      k.pipe(top,joint,.076*r,'dark',6,.05*r);k.pipe(joint,last,.05*r,'dark',5,.017*r);
      for(let n=0;n<4;n++){
        const drop=Math.max(.66,Math.min(last[1]-1.94,(.24+rand()*.46)*h));
        spray(last[0]+rand()-.5,last[1]+rand()*.47,last[2]+rand()-.5,1.08+rand()*1.9,
          n===0?1.4:drop,a+n*1.12,n%2?.61:-.67,n===0?1:0);
      }
    }
  });
  for(const sx of [-1,1])for(const sz of [-1,1]){
    // White hydrangeas climb the return walls of the four waterfront shops.
    for(const anchor of [5,16]){
      const inward=anchor===5?1:-1;
      for(let i=0;i<6;i++){
        const x=sx*(10.15+i*.44),z=sz*(anchor-inward*.62);
        const h=4.04+rand()*.44;
        spray(x,h,z,1.18,1.32+rand()*.94,.26*rand(),-inward*sz*.24,3);
        spray(x,h+.62,z,1.14,1.18,.62*rand(),-inward*sz*.35,i%3?2:1);
        if(i<3)spray(sx*9.62,4.39,sz*(anchor+inward*(i*.52)),1.54,1.5,1.57,sx*.43,2);
      }
    }
    for(let i=0;i<13;i++){
      const x=sx*(5+rand()*39),z=sz*(32+rand()*6);
      for(let j=0;j<4;j++)spray(x+rand()*4,10+rand()*5,z,5.6,5.2,j*.56,1.2,1);
    }
    for(const x of [2.8,4.8,5.22]){
      const h=Math.min(1.8,(9-x)*.31);
      spray(x*sx,h+.14,sz*3.29,.86,.65+rand()*.6,.16,sz*.12,3);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('sway',new T.Float32BufferAttribute(wind,1));
  for(const [name,arr,n] of [['position',p,3],['uv',uv,2],['color',c,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
  geo.setIndex(ix);geo.computeVertexNormals();
  const leaves=new T.Mesh(geo,mat);leaves.name='canal-willow';leaves.receiveShadow=true;leaves.castShadow=true;root.add(leaves);
}

export function weather(root,lamps,clock,rand){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),r=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [t,v] of [[0,.71],[.16,.35],[.52,.084],[1,0]])r.addColorStop(t,'rgba(255,167,74,'+v+')');
  ctx.fillStyle=r;ctx.fillRect(0,0,128,128);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3));
  const glow=new T.Points(g,new T.PointsMaterial({size:2.04,map:new T.CanvasTexture(c),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:.47}));
  glow.name='canal-halos';root.add(glow);
  const rain=new T.BufferGeometry(),lines=[];
  for(let i=0;i<3200;i++){
    const x=rand()*38,y=rand()*11,z=rand()*38;
    lines.push(x,y,z,x,y+.24,z);
  }
  rain.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const drops=new T.LineSegments(rain,new T.ShaderMaterial({uniforms:{t:clock},transparent:true,depthWrite:false,
    vertexShader:`uniform float t; varying float a;
    void main(){
      vec3 p=position; float len=mod(float(gl_VertexID),2.);
      float base=position.y-len*.24;
      p.xz=mod(p.xz-cameraPosition.xz+vec2(.43,.13)*t,38.)-19.+cameraPosition.xz;
      p.y=mod(base-t*9.,11.)+len*.24;
      p.x-=len*.017;
      float d=length(cameraPosition-p);
      bool dry=abs(p.x)<8.4&&abs(p.z+21.)<2.65&&p.y<4.1;
      dry=dry||(abs(p.x)>7.86&&abs(p.x)<10.1&&abs(p.z)>5.&&abs(p.z)<16.&&p.y<6.7);
      a=dry?0.:smoothstep(.7,4.,d)*(1.-smoothstep(11.,19.,d))*.16;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.72,.83,.94,a);}`}));
  drops.name='canal-drizzle';drops.frustumCulled=false;root.add(drops);
  return {glow,drops};
}

// Both planes use the projection from their own last capture. Stagger
// refreshes so only one extra scene pass is submitted in a frame.
export function canalWater(root,sky,clock,quality,wet,drops){
  const rt=new T.WebGLRenderTarget(576,324),mirror=new T.PerspectiveCamera();
  const projection=new T.Matrix4(),dir=new T.Vector3(),up=new T.Vector3(0,1,0);
  const ready={value:0},water=new T.Mesh(new T.PlaneGeometry(12.1,142),new T.ShaderMaterial({
    uniforms:{clouds:{value:sky},t:clock,projection:{value:projection},ref:{value:rt.texture},ready},
    vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p;uniform samplerCube clouds; uniform float t,ready;uniform sampler2D ref;uniform mat4 projection;
      void main(){
        vec2 x=p.xz;
        x+=vec2(sin(x.x*2.33+x.y*1.37+t*.4),cos(x.y*2.63-x.x*.24-t*.26))*.079;
        x+=vec2(sin(x.y*8.2+t*.83),cos(x.x*6.1-t*.79))*.036;
        vec3 look=normalize(cameraPosition-p);
        float a=sin(x.x*10.+x.y*17.-t*2.1)+sin(x.x*16.-x.y*27.+t*1.7)+.5*sin(x.x*19.+x.y*43.+t*3.);
        float b=sin(x.y*7.-t*1.4+x.x*2.)+cos(x.x*23.+x.y*32.+t*2.);
        vec2 q=p.xz*1.42;vec2 cell=floor(q);
        vec3 seed=fract(cell.xyx*vec3(.1031,.1030,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        float h=fract((seed.x+seed.y)*seed.z);
        vec2 offset=vec2(fract(47.*h),fract(31.*h))*.44-.22;
        float f=fract(t*(.76+.63*fract(h*12.))+h),d=length(fract(q)-.5-offset)-(.2+.1*h)*f;
        float ring=(1.-smoothstep(.0,.023,abs(d)))*(1.-f)*smoothstep(.18,.87,h);
        vec4 clip=projection*vec4(p,1.);
        vec2 uv=clip.xy/max(.001,clip.w)*.5+.5+vec2(a*.003,b*.008+ring*.015);
        vec3 env=texture2D(ref,clamp(uv,.002,.998)).rgb;
        float mask=smoothstep(0.,.08,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)))*ready;
        float shore=1.-smoothstep(4.2,6.1,abs(p.x));
        vec3 normal=normalize(vec3(.043*a,1.,.041*b+ring*.09));
        vec3 r=reflect(-look,normal);
        vec3 sky=textureCube(clouds,vec3(-r.x,r.yz)).rgb;
        float fresnel=.0204+.9796*pow(1.-clamp(dot(normal,look),0.,1.),5.);
        vec3 color=mix(vec3(.016,.043,.052)*(.42+.58*shore),mix(sky*.55,env,mask),fresnel);
        color+=vec3(.12,.18,.19)*(ring*.19);
        color=mix(color,vec3(.22,.33,.41),smoothstep(28.,75.,distance(cameraPosition,p)));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  water.rotation.x=-Math.PI/2;water.position.y=-.59;water.name='canal-river';root.add(water);
  const bank=new T.Box3(new T.Vector3(-6.1,-.79,-43),new T.Vector3(6.1,-.41,43)),frustum=new T.Frustum();
  const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4();
  const oldView=new T.Vector4(),oldScissor=new T.Vector4();
  const road=new T.WebGLRenderTarget(512,288),pavers=[];
  wet.roadLight.value=road.texture;
  root.traverse(o=>{if(o.material?.name==='paving')pavers.push(o)});
  const surface=(target,proj,active,height)=>({target,proj,active,height,
    eye:new T.Vector3(),rotation:new T.Quaternion(),last:-Infinity,fov:0});
  const river=surface(rt,projection,ready,-.59),street=surface(road,wet.roadVP.value,wet.roadReady,0);
  quality.streetReflections=0;
  function reflect(renderer,scene,camera,force,ms){
    const now=performance.now(),eye=camera.position;
    camera.updateMatrixWorld();camera.getWorldDirection(dir);
    projectionTemp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const riverVisible=eye.y>0&&Math.abs(eye.x)<27&&frustum.setFromProjectionMatrix(projectionTemp).intersectsBox(bank);
    const groundVisible=eye.y>0&&dir.y<.42&&quality.hdr&&quality.level>0;
    if(!riverVisible)ready.value=0;
    if(!groundVisible)wet.roadReady.value=0;
    function priority(s,interval){
      if(!s.active.value||eye.distanceToSquared(s.eye)>4||Math.abs(camera.quaternion.dot(s.rotation))<.96||s.fov!==camera.fov)return Infinity;
      const still=eye.distanceToSquared(s.eye)<.001&&Math.abs(camera.quaternion.dot(s.rotation))>.99996;
      return (now-s.last)/(still?330:ms>30?180:interval);
    }
    const a=riverVisible?priority(river,[145,76,48][quality.level]):0;
    const b=groundVisible?priority(street,quality.level===2?64:96):0;
    if(Math.max(a,b)<1)return;
    const ground=b>a,s=ground?street:river;
    const {target:rt,proj:projection,active:readyFlag,height}=s;
    const w=ground?(quality.level===2?704:512):[384,576,832][quality.level];
    if(rt.width!==w||rt.texture.type!==quality.type){
      if(rt.width===w)rt.dispose();
      rt.texture.type=quality.type;rt.setSize(w,w*9/16);
    }
    mirror.position.set(eye.x,2*height-eye.y,eye.z);
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1).reflect(up);
    mirror.lookAt(dir.reflect(up).add(mirror.position));
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    const e=mirror.projectionMatrix.elements;e[0]*=.86;e[5]*=.86;mirror.updateMatrixWorld();
    // Oblique near plane keeps foundations and submerged geometry out of the water.
    plane.set(up,-height-.01).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const dot=clip.dot(corner);
    if(dot<.0001)return;
    clip.multiplyScalar(2/dot);
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const prev=renderer.getRenderTarget(),test=renderer.getScissorTest(),auto=renderer.autoClear;
    renderer.getViewport(oldView);renderer.getScissor(oldScissor);
    const shadow=renderer.shadowMap.needsUpdate,show=water.visible,rain=drops.visible;
    const hidden=ground?pavers.filter(m=>m.visible):[];
    try{
      for(const m of hidden)m.visible=false;
      drops.visible=water.visible=false;renderer.autoClear=false;renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(rt);renderer.setScissorTest(false);
      renderer.clear();renderer.render(scene,mirror);if(ground)quality.streetReflections++;else quality.reflections++;
      s.eye.copy(eye);s.rotation.copy(camera.quaternion);s.last=now;s.fov=camera.fov;readyFlag.value=1;
    }finally{
      for(const m of hidden)m.visible=true;
      drops.visible=rain;water.visible=show;renderer.autoClear=auto;renderer.shadowMap.needsUpdate=shadow;
      renderer.setRenderTarget(prev);renderer.setViewport(oldView);renderer.setScissor(oldScissor);renderer.setScissorTest(test);
    }
  }
  reflect.release=()=>{rt.dispose();road.dispose();ready.value=wet.roadReady.value=0};
  return reflect;
}
const projectionTemp=new T.Matrix4();
