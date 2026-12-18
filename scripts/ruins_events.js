// Transient local reactions. They follow the game clock, never timers,
// and never add to the navigation graph or the weapon's target list.
import * as T from 'three';

function acoustics(audio){
  const live=new Set(),sounds=new Map();
  let ringAt=-10,stepAt=-10,drumAt=-10,chimeAt=-10;
  function buffer(kind){
    if(sounds.has(kind))return sounds.get(kind);
    const rate=22050,length=kind==='bell'?4.7:kind==='drum'?2.4:kind==='chime'?1.4:kind==='drop'?.31:.38;
    const data=audio.ctx.createBuffer(1,Math.ceil(rate*length),rate),out=data.getChannelData(0);
    // An unequal pair of low partials gives the beating of cast bronze.
    const modes=kind==='bell'?[[99,.22,1.67],[101,.23,1.81],[203,.19,1.1],[265,.114,.77],
      [454,.17,.61],[672,.086,.45],[911,.059,.38],[1524,.041,.21]]:
      kind==='drum'?[[174,.34,.61],[278,.18,.37],[517,.14,.65],[798,.097,.33],[1435,.081,.104]]:
      kind==='chime'?[[293.66,.30,.52],[440,.14,.39],[587.3,.20,.33],[590,.12,.35],[882,.09,.22]]:
      kind==='wood'?[[106,.29,.047],[179,.29,.051],[402,.065,.036]]:[];
    let low=0,prev=0;
    for(let i=0;i<out.length;i++){
      const t=i/rate,u=t*6.2831853;
      const noise=Math.random()*2-1;
      low+=.19*(noise-low);
      let mix=0;
      for(let k=0;k<modes.length;k++){
        const mode=modes[k];
        mix+=mode[1]*Math.sin(mode[0]*u)*Math.exp(-t/mode[2]);
      }
      if(kind==='drum'){
        // A wooden pawl clicks more slowly as the spindle comes to rest.
        const tooth=(1-(1-t/3.2)**3)*15;
        mix+=.24*noise*Math.exp(-62*(tooth%1)-t);
      }else if(kind==='wood'){
        mix+=.58*low*Math.exp(-t*23);
        mix+=.057*Math.sin(u*(534-380*t)+Math.sin(215*t)*1.5)*Math.exp(-((t-.114)**2)*237);
      }else if(kind==='water'){
        mix+=(low*1.6+.23*(noise-prev))*Math.exp(-t*13);
        for(let j=0;j<6;j++){
          const v=t-.027*j;
          if(v>0)mix+=.089*Math.sin(v*(2400+j*1039+v*31100))*Math.exp(-v*59);
        }
      }else if(kind==='drop'){
        mix=.5*Math.sin(u*(722+2121*t))*Math.exp(-32*t)+.31*low*Math.exp(-57*t);
      }
      prev=noise;
      out[i]=mix*Math.min(1,t*380,(length-t)*23);
    }
    sounds.set(kind,data);return data;
  }
  function play(kind,x,y,z,volume,local=false){
    if(!audio?.ready()||audio.muted||live.size>=12)return;
    const ctx=audio.ctx,now=ctx.currentTime;
    if(kind==='bell'){
      if(now-ringAt<.68)return;
      ringAt=now;
    }else if(kind==='drum'){
      if(now-drumAt<.32)return;
      drumAt=now;
    }else if(kind==='chime'){
      if(now-chimeAt<.18)return;
      chimeAt=now;
    }else if(!local){
      if(now-stepAt<.046)return;
      stepAt=now;
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer(kind);
    if(kind!=='bell'&&kind!=='drum'&&kind!=='chime')source.playbackRate.value=.93+Math.random()*.146;
    gain.gain.value=volume;
    source.connect(gain);
    if(local)audio.send(gain,.12);
    else audio.out3d(gain,x,y,z,kind==='bell'?.55:.19);
    source.onended=()=>{live.delete(source);source.disconnect();gain.disconnect();};
    live.add(source);source.start();
  }
  return {play,clear(){
    ringAt=stepAt=drumAt=chimeAt=-10;
    for(const s of live)s.stop();
    live.clear();
  }};
}

// One dynamic batch, nine small jackdaws with an articulated wrist, tail
// and two wing panels. Each bird takes off at a different phase.
function roost(root){
  const count=9,vertices=14,geo=new T.BufferGeometry(),ids=[];
  const attr=new T.BufferAttribute(new Float32Array(count*vertices*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  for(let j=0;j<count;j++){
    const base=j*vertices;
    ids.push(base,base+1,base+2,base+1,base+2,base+3,base+3,base+4,base+5);
    for(let s=0;s<2;s++){
      const a=base+6+s*4;
      ids.push(base+1+s,base+3,a,base+3,a,a+1,a,a+1,a+2,a+1,a+2,a+3);
    }
  }
  geo.setIndex(ids);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x302e28,side:T.DoubleSide}));
  mesh.name='ruins-jackdaws';mesh.visible=false;mesh.frustumCulled=false;root.add(mesh);
  let takeoff=-50;
  function start(p,t){
    if(t-takeoff<21||p.y<-.8)return;
    const perch=p.z>17?[4.4,6.25,24]:p.x>10?[17,8,-21]:p.z< -17?[-20,8,-25]:[-18,8.73,1];
    if((p.x-perch[0])**2+(p.z-perch[2])**2>22*22)return;
    mesh.position.set(...perch);
    mesh.rotation.y=perch[0]>0?-.84:.83;
    takeoff=t;
  }
  function update(t){
    const age=t-takeoff;
    mesh.visible=age>=0&&age<6.4;
    if(!mesh.visible)return;
    for(let j=0;j<count;j++){
      const f=Math.max(0,age-.067*j),phase=j*16.34+f*(26+j*.57);
      const scale=.85+.12*Math.cos(j*43),x=(1+1.56*f)*Math.cos(j*16)+f*.52,
        y=(1-Math.exp(-2.2*f))*2.06+(1.45+j*.27)*f+.044*Math.sin(phase),
        z=-(4.2+.41*j)*f+.67*Math.sin(j*13);
      let i=j*vertices;
      function pt(a,b,c){attr.setXYZ(i++,x+a*scale,y+b*scale,z+c*scale);}
      pt(0,.041,-.193);pt(-.062,.01,-.036);pt(.062,.01,-.036);pt(0,-.026,.141);
      pt(-.076,-.034,.212);pt(.076,-.034,.212);
      const beat=Math.sin(phase)*(.91-.48*Math.min(1,f*.35)),flap=beat+.48*Math.cos(phase);
      for(let side=-1;side<=1;side+=2){
        const w=side*.24*Math.cos(beat),h=.233*Math.sin(beat);
        pt(w,h,-.122);pt(w,h,.079);
        pt(w+side*.231*Math.cos(flap),h+.23*Math.sin(flap),-.012);
        pt(w+side*.169*Math.cos(flap),h+.21*Math.sin(flap),.095);
      }
    }
    attr.needsUpdate=true;
  }
  return {start,update,reset(){mesh.visible=false;takeoff=-50;}};
}

// Ash and a few loose chips fall at the nearest broken eave after a blast.
function debris(root){
  const dust=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshLambertMaterial({color:0x786552}),26);
  dust.visible=false;dust.name='ruins-eave-chips';dust.frustumCulled=false;root.add(dust);
  const eaves=[[-7.71,4.86,-7.4,0],[16.96,3.45,1.31,.136],[-4.7,4.41,25,.48],[17.9,6.72,-17,3.6]];
  const m=new T.Matrix4(),v=new T.Vector3();
  let when=-10,level=0;
  function start(p,t){
    if(t-when<2.4)return;
    for(const [x,y,z,ground] of eaves){
      if((x-p.x)**2+(z-p.z)**2>7.1**2||p.y<ground-.4||p.y>y)continue;
      when=t;level=ground;dust.position.set(x,y,z);break;
    }
  }
  function update(t){
    const age=t-when;
    dust.visible=age>=0&&age<1.74;
    if(!dust.visible)return;
    for(let i=0;i<dust.count;i++){
      const f=age-(i%7)*.082,r=.012+.024*(i%5)/4,dy=level-dust.position.y;
      const size=f<0?0:r*Math.min(1,(1.74-age)*4);
      m.makeRotationY(f*(5+i*.21)).scale(v.set(size*1.41,size*.47,size));
      m.setPosition((.98+f*.45)*Math.cos(i*1.421),Math.max(dy,-4.9*f*f),(.38+f*.32)*Math.sin(i*2.414));
      dust.setMatrixAt(i,m);
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  return {start,update,reset(){when=-10;dust.visible=false;}};
}

export function templeEvents(root,audio,wheel){
  const bell=root.getObjectByName('ruins-bell-casting');
  const pivot=new T.Vector3(-18,3.59,1),birds=roost(root),chips=debris(root),sound=acoustics(audio);
  let struck=-20,last=-1,direction=1,active=true;
  let turned=-20,spin=0,phase=0;
  return {
    shot:birds.start,
    chime(p){if(active)sound.play('chime',p.x,p.y,p.z,.30);},
    blast(p,t){birds.start(p,t);chips.start(p,t);},
    hit(hit,t){
      if(wheel&&hit.object?.parent===wheel){
        if(t-turned<.16)return;
        turned=t;phase=wheel.rotation.y;
        spin=hit.point.x<wheel.position.x?1:-1;
        sound.play('drum',wheel.position.x,wheel.position.y,wheel.position.z,.39);
        return;
      }
      if(hit.object?.parent!==bell||t-struck<.31)return;
      struck=t;direction=hit.point.z<1?1:-1;
      sound.play('bell',-18,1.94,1,.55);
    },
    // Suppress the steel resonance on timber and in shallow water.
    foot(x,y,z,local){
      const wet=y> -3.6&&y< -3.11&&x< -13.5&&x> -19.2&&z< -6.98&&z> -18.8;
      const wood=(x>27.98&&Math.abs(z)<16.2)||(x>2.4&&z< -12.82&&z> -24.9&&y>(x<15?1.29:.01));
      if(wet||wood)sound.play(wet?'water':'wood',x,y+.12,z,local?.32:.38,local);
      return wet||wood;
    },
    update(t,camera){
      if(!active)return;
      if(spin){
        const u=Math.min(1,Math.max(0,(t-turned)/3.2));
        wheel.rotation.y=phase+spin*Math.PI*1.25*(1-(1-u)**3);
        wheel.updateMatrixWorld(true);
        if(u===1)spin=0;
      }
      const a=t-struck;
      if(a<4.4||bell.rotation.x){
        bell.rotation.x=a>=4.4?0:direction*.014*Math.sin(a*4.34)*Math.exp(-a*1.05);
        bell.position.copy(pivot).applyQuaternion(bell.quaternion).negate().add(pivot);
        bell.updateMatrixWorld(true);
      }
      birds.update(t);chips.update(t);
      const p=camera?.position;
      if(p&&last>0&&t-last<.25&&p.y<1.4&&p.y> -4.4&&Math.abs(p.x+17)<6&&Math.abs(p.z+13)<8){
        if(Math.floor(t/2.67)>Math.floor(last/2.67))sound.play('drop',-18.27,-3.1,-15.91,.12);
        if(Math.floor((t+.39)/2.31)>Math.floor((last+.39)/2.31))sound.play('drop',-17.86,-3.1,-10.91,.08);
      }
      last=t;
    },
    reset(playing=false){
      active=playing;
      sound.clear();birds.reset();chips.reset();struck=-20;last=-1;
      turned=-20;spin=0;
      if(wheel){wheel.rotation.y=0;wheel.updateMatrixWorld(true);}
      bell.rotation.x=0;bell.position.set(0,0,0);bell.updateMatrixWorld(true);
    }
  };
}
