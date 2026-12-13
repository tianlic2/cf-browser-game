import * as T from 'three';
// A local-space winged crown struck from two-tone gold. Build one shared
// relief and unfold the pinions about their roots in the vertex shader.
function insignia(star,moon,solar){
  const pts=[],colors=[],sections=[];
  const gold=[1,.66,.15],sun=[1,.96,.69],shade=[.52,.19,.028],amber=[.8,.32,.025],glint=[1,.89,.46];
  function kite(a,b,c,d,section,palette=[sun,gold,shade,gold]){
    const v=[a,b,c,d],mid=[0,0];
    for(const p of v){mid[0]+=p[0]/4;mid[1]+=p[1]/4;}
    for(let i=0;i<4;i++){
      for(const p of [mid,v[i],v[(i+1)%4]]){
        pts.push(p[0],p[1],.01*section);
        colors.push(...palette[i]);sections.push(section);
      }
    }
  }
  if(solar){
    // Twelve spindle rays around a faceted central crown.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,at=(r,d=0)=>[r*Math.cos(a+d),r*Math.sin(a+d)];
      kite(at(.32),at(.405,-.138),at(i%3?.54:.69),at(.405,.138),0,[amber,gold,sun,glint]);
      kite(at(.27,-.26),at(.315,-.24),at(.315,.24),at(.27,.26),0);
    }
    for(const s of [-1,1])kite([0,-.106],[s*.16,-.086],[s*.208,.12],[s*.076,.046],0);
    kite([0,-.098],[.087,.04],[0,.204],[-.087,.04],0);
  }else if(moon){
    // Overlapping faceted crescents around a three-point diadem.
    for(const s of [-1,1]){
      const arc=(t,inner)=>[s*(.52*Math.sin(t)-inner*.118*Math.sin(t)),.58*Math.cos(t)];
      for(let i=0;i<16;i++){
        const a=.32+i*.166,b=a+.166;
        kite(arc(a,0),arc(b,0),arc(b,1),arc(a,1),0,[gold,sun,shade,amber]);
      }
      kite([0,-.16],[s*.27,-.08],[s*.362,.222],[s*.12,.041],0);
      kite([0,-.246],[s*.237,-.17],[s*.252,-.117],[0,-.18],0,[gold,glint,amber,shade]);
    }
    kite([0,-.124],[.135,.04],[0,.36],[-.135,.04],0);
    kite([0,-.49],[.074,-.35],[0,-.27],[-.074,-.35],0);
  }else if(star){
    // Eight cut rays with a second orbit of smaller floating diamonds.
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,point=(r,offset=0)=>[r*Math.cos(a+offset),r*Math.sin(a+offset)];
      kite(point(.035),point(.196,-.39),point(j%2?.36:.565),point(.196,.39),0,
        [shade,gold,sun,amber]);
      kite(point(.368,.393),point(.49,.296),point(.64,.393),point(.49,.49),0);
    }
    kite([0,-.144],[.144,0],[0,.144],[-.144,0],0,[gold,sun,glint,amber]);
  }else{
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const h=.37-j*.116;
      kite([s*.115,.034-j*.033],[s*(.49-j*.047),h-.13],[s*(.85-j*.09),h+.082],[s*(.57-j*.061),h-.145],j+1);
      kite([s*.24,.083-j*.042],[s*.41,h-.155],[s*(.6-j*.054),h-.045],[s*.38,h-.195],j+1,[glint,amber,shade,gold]);
    }
    kite([0,-.14],[s*.137,-.076],[s*.245,.217],[0,.018],0);
    kite([0,-.22],[s*.17,-.148],[s*.189,-.082],[0,-.138],0);
    kite([s*.226,.25],[s*.257,.292],[s*.223,.36],[s*.194,.295],0);
  }
  kite([0,-.086],[.114,.084],[0,.38],[-.114,.084],0);
  kite([0,-.048],[.063,.084],[0,.262],[-.063,.084],0,[amber,glint,sun,amber]);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('section',new T.Float32BufferAttribute(sections,1));return geo;
}

const relief={
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,vertexColors:true,
  vertexShader:`
    attribute float section;uniform float age;varying vec3 col;
    void main(){
      vec3 p=position;col=color;
      if(section>0.){
        float t=smoothstep(.024*section,.24+.024*section,age);
        p.x*=.15+.85*t;p.y-=(1.-t)*abs(p.x)*1.3;
        p.y+=.095*sin(age*8.+section*.29)*abs(p.x);
      }
      col+=.63*exp(-18.*abs(abs(p.x)-age*1.34));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    varying vec3 col;uniform float age;
    void main(){gl_FragColor=vec4(col,1.-smoothstep(.58,.91,age));}`
};
const halo={
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    varying vec2 p;uniform float age;
    float edge(float x,float w){return exp(-abs(x)/w);}
    void main(){
      float r=length(p),a=atan(p.y,p.x);
      float pulse=.1+.43*(1.-exp(-7.*age));
      float line=edge(r-pulse,.012)+edge(r-pulse+.054,.004);
      float tick=smoothstep(.81,.93,cos(48.*a+age*3.))*edge(r-pulse-.04,.031);
      float beam=edge(p.x,.025)*edge(p.y,.43)+edge(p.y,.015)*edge(p.x,.65);
      vec3 col=vec3(1.,.46,.05)*(edge(r-.19,.23)+beam)*.85;
      col+=vec3(1.,.81,.33)*(line+tick+beam*.42);
      for(int i=0;i<26;i++){
        float k=float(i),ang=k*2.4+.55*age;
        float d=fract(k*.49);
        vec2 q=p-(.18+.8*d)*smoothstep(0.,.64,age)*vec2(cos(ang),sin(ang));
        q.y+=age*age*.59;
        col+=vec3(1.,.75,.27)*edge(length(q*vec2(1.,.43)),.011);
      }
      gl_FragColor=vec4(col,(1.-smoothstep(.44,1.,age))*(1.-smoothstep(.91,1.15,r)));
    }`
};

export function createRegaliaFX(scene,style='wing'){
  const star=style==='star',moon=style==='moon',solar=style==='solar';
  const geo=insignia(star,moon,solar),plane=new T.PlaneGeometry(2.32,2.32);
  let cursor=0,last=-Infinity;
  const slots=Array.from({length:4},()=>{
    const group=new T.Group(),age={value:0};
    group.name=solar?'imperial-solar-award':moon?'imperial-moon-award':star?'imperial-star-award':'regalia-award';
    const glow=new T.Mesh(plane,new T.ShaderMaterial({...halo,uniforms:{age}}));
    const badge=new T.Mesh(geo,new T.ShaderMaterial({...relief,uniforms:{age}}));
    glow.renderOrder=5;badge.renderOrder=6;group.add(glow,badge);group.visible=false;
    return {group,age,badge,start:-Infinity,height:0};
  });
  function retire(slot){slot.group.visible=false;slot.group.removeFromParent();}
  return {
    award(position,time,head){
      const slot=slots[cursor++%slots.length];
      slot.group.position.copy(position);slot.height=position.y+(head?1.88:1.56);
      slot.group.position.y=slot.height;
      slot.start=last=time;slot.age.value=0;slot.group.visible=true;
      if(!slot.group.parent)scene.add(slot.group);
    },
    update(time,camera){
      for(const slot of slots){
        if(!slot.group.visible)continue;
        const u=(time-slot.start)/1.08;
        if(u>=1||u<0){retire(slot);continue;}
        slot.age.value=u;
        if(solar)slot.badge.rotation.y=1.52*(1.-T.MathUtils.smoothstep(u,0,.24));
        if(star)slot.badge.rotation.z=-Math.PI*.5*(1.-T.MathUtils.smoothstep(u,0,.34));
        if(moon)slot.badge.scale.x=.12+.88*T.MathUtils.smoothstep(u,0,.23);
        slot.group.quaternion.copy(camera.quaternion);
        slot.group.position.y=slot.height+.53*Math.sqrt(u);
        const size=T.MathUtils.clamp(.151*camera.position.distanceTo(slot.group.position),moon?.22:.38,3.4);
        slot.group.scale.setScalar(size*(.35+.65*T.MathUtils.smoothstep(u,0,.14)));
      }
    },
    pulse:time=>Math.exp(-4*Math.abs(time-last)),
    clear(){for(const slot of slots)if(slot.group.visible)retire(slot);last=-Infinity;}
  };
}
