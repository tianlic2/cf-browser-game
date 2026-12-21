import * as T from 'three';

// Seamless density, fine grit and a directional light gradient. Bake once,
// without consuming random numbers from the simulation.
function powderMap(){
  const n=128,bytes=new Uint8Array(n*n*4),field=new Float32Array(n*n);
  let seed=9341;
  for(let grid=4,amp=.52;grid<=n;grid*=2,amp*=.57){
    const v=Float32Array.from({length:grid*grid},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296-.5;
    });
    const at=(x,y)=>v[(y%grid)*grid+(x%grid)];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*grid/n,w=y*grid/n,i=Math.floor(u),j=Math.floor(w);
      const a=T.MathUtils.smoothstep(u-i,0,1),b=T.MathUtils.smoothstep(w-j,0,1);
      const lo=at(i,j)*(1-a)+at(i+1,j)*a,hi=at(i,j+1)*(1-a)+at(i+1,j+1)*a;
      field[y*n+x]+=(lo*(1-b)+hi*b)*amp;
    }
  }
  for(let i=0;i<field.length;i++){
    const slope=field[(i+n*3)%field.length]-field[(i+n*n-n*3)%field.length];
    bytes[4*i]=T.MathUtils.clamp(128+field[i]*320,0,255);
    bytes[4*i+1]=T.MathUtils.clamp(128+slope*540,0,255);
    bytes[4*i+2]=seed>>>24;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    bytes[4*i+3]=255;
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;return tex;
}

const limit=72;
export function impactDust(scene,camera){
  const plane=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.index=plane.index;geo.setAttribute('position',plane.attributes.position);
  const attr=name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(limit*4),4);
    geo.setAttribute(name,a);return a.setUsage(T.DynamicDrawUsage);
  };
  const centre=attr('centre'),shape=attr('shape'),motion=attr('motion');
  const material=new T.ShaderMaterial({
    name:'mineral powder',transparent:true,depthWrite:false,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),density:{value:powderMap()}},
    vertexShader:`
      attribute vec4 centre,shape,motion;
      varying vec2 st;
      varying vec4 puff;
      varying float timber;
      #include <fog_pars_vertex>
      void main(){
        vec4 mvPosition=modelViewMatrix*vec4(centre.xyz,1.);
        float c=cos(shape.z),s=sin(shape.z);
        vec2 xy=mat2(c,s,-s,c)*(position.xy*shape.xy);
        mvPosition.xy+=xy;
        gl_Position=projectionMatrix*mvPosition;
        st=position.xy;
        puff=vec4(motion.xyz,shape.w*smoothstep(.24,1.15,-mvPosition.z));
        timber=centre.w;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform sampler2D density;
      varying vec2 st;
      varying vec4 puff;
      varying float timber;
      #include <fog_pars_fragment>
      void main(){
        vec2 q=st+vec2(puff.y,puff.y*.37);
        vec3 curl=texture2D(density,q*.67+vec2(.06,-.18)*puff.x).rgb;
        vec3 grit=texture2D(density,q*1.38+.14*curl.rg+vec2(.14,.04)*puff.x).rgb;
        float d=length(st)*2.;
        float mass=.69*curl.r+.31*grit.r;
        float edge=1.-smoothstep(.34,1.,d);
        float veil=smoothstep(.14,.76,mass+.24-.43*d-puff.x*.11);
        float a=puff.w*edge*veil*(.83+.34*grit.b);
        if(a<.003)discard;
        vec3 pigment=mix(vec3(.69,.628,.515),vec3(.59,.354,.152),timber);
        float light=.54+.60*curl.g+.26*grit.g+.21*(1.-mass);
        gl_FragColor=vec4(pigment*light*puff.z,min(a,.87));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const batch=new T.Mesh(geo,material);
  batch.name='impact-powder';batch.visible=false;batch.frustumCulled=false;
  batch.raycast=()=>{};scene.add(batch);
  const pool=Array.from({length:limit},()=>({origin:new T.Vector3(),velocity:new T.Vector3(),life:0,t:0}));
  let cursor=0,seed=113;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const direction=new T.Vector3(),cross=new T.Vector3();
  function spray(pos,n,incoming,wood){
    const dist=camera?camera.position.distanceTo(pos):6;
    if(dist>58)return;
    if(incoming)direction.copy(incoming).projectOnPlane(n);
    else direction.set(0,0,0);
    const skim=direction.length();
    if(skim<.12)direction.set(Math.abs(n.y)>.9?1:0,1,0).projectOnPlane(n);
    direction.normalize();cross.crossVectors(n,direction);
    let overlap=0;
    for(const p of pool)if(p.t<p.life&&p.t<.34&&p.origin.distanceToSquared(pos)<.24)overlap++;
    const far=dist>25,scale=(wood?.81:1.06)*T.MathUtils.clamp(.55+.145*dist,.62,1.45);
    const opacity=(wood?.82:1)*T.MathUtils.clamp(dist*.42,.53,1)/(1+.095*overlap);
    const count=far?2:overlap>=6?3:wood?4:5;
    const phase=rand()*6.283;
    for(let i=0;i<count;i++){
      // Reuse an expired slot before evicting an old cloud under crossfire.
      for(let j=0;j<limit&&pool[cursor].t<pool[cursor].life;j++)cursor=(cursor+1)%limit;
      const p=pool[cursor];cursor=(cursor+1)%limit;
      const core=i===0,haze=i===1;
      p.t=0;p.life=(core?.22:haze?1.08:.43)*(wood?.83:1)*(.87+.25*rand());
      p.origin.copy(pos);p.wood=wood;p.seed=rand()*16;
      const a=phase+i*2.4,spread=core?.18:haze?.25:1.94+rand()*2.15;
      p.velocity.copy(n).multiplyScalar(core?2.8:haze?.72:1.1+1.6*rand())
        .addScaledVector(direction,Math.cos(a)*spread+skim*(haze?.68:1.85))
        .addScaledVector(cross,Math.sin(a)*spread);
      p.drag=core?16:haze?5:9;
      p.size=scale*(core?.56:haze?.98:.29+rand()*.20);
      p.lift=(haze?.56:core?.25:.37)*(1-Math.abs(n.y));
      p.angle=rand()*6.283;p.spin=(rand()-.5)*1.8;
      p.alpha=opacity*(core?.91:haze?.57:.76);
      p.aspect=core?.84:haze?.9:.56+rand()*.29;
      p.shade=(core?1.23:haze?.84:.71+.44*rand())*(pos.y< -3?.56:1);
    }
  }
  function update(dt){
    let i=0;
    for(const p of pool){
      if(p.t>=p.life)continue;
      p.t+=dt;if(p.t>=p.life)continue;
      const t=p.t,f=t/p.life,d=(1-Math.exp(-p.drag*t))/p.drag;
      const w=p.size*(.25+.48*(1-Math.exp(-15*t))+.48*f);
      const a=p.alpha*Math.min(1,t/.018)*(1-f)**1.35;
      centre.setXYZW(i,p.origin.x+p.velocity.x*d,p.origin.y+p.velocity.y*d+p.lift*t,
        p.origin.z+p.velocity.z*d,Number(p.wood));
      shape.setXYZW(i,w,w*p.aspect,p.angle+p.spin*t,a);
      motion.setXYZW(i,f,p.seed,p.shade,1);i++;
    }
    batch.visible=i>0;geo.instanceCount=i;
    if(i)centre.needsUpdate=shape.needsUpdate=motion.needsUpdate=true;
  }
  function clear(){for(const p of pool)p.t=p.life;batch.visible=false;geo.instanceCount=0}
  clear();return {spray,update,clear,count:()=>geo.instanceCount};
}
