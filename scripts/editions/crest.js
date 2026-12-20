import * as T from 'three';
import {chaseFinish} from './intaglio.js';
import {rolled,chase,cutStone,lustre,luminousWire} from './relief.js';

const colours={
  eclipse:[0x20132f,0x9970cf,0xecd3ff,0x9537e5,0xe1a1ff],
  solar:[0x361c1e,0xe49b3c,0xffe9b2,0xd13f0c,0xffbf52],
  imperial:[0x540d20,0xe3a048,0xffefc9,0xc10920,0xffb57b],
  aurora:[0x162755,0x57b3c5,0xd3faff,0x12add0,0x86fff9],
  thunder:[0x0c1e35,0xc27634,0xc5e7ff,0x156dee,0x65eaff]
};

export function crest(view,id,style,lv,assembly,fit){
  const group=new T.Group(),badge=new T.Group();
  group.name='evolution-'+style+'-'+lv;badge.name='engraved-magazine';
  group.scale.setScalar(.001);badge.scale.setScalar(.001);
  const body=assembly(group),mag=assembly(badge);
  const pistol=id==='cfv_deagle',heavy=id==='barrett',ak=id==='ak',final=lv===7;
  const themed=pistol&&final&&(style==='aurora'||style==='thunder');
  const [base,alloy,pearl,stone,glint]=themed?(style==='thunder'?
    [0x0a1932,0xdeaa56,0xb4d3e7,0x0a409e,0x39befd]:[0x241647,0xdcb477,0xb2d7f8,0x8241cb,0x6fe6ff]):colours[style];
  const dark=lustre(base,.36),gold=lustre(alloy,.24),silver=lustre(pearl,.21);
  const gem=lustre(stone,.16,true),ink=lustre(0x0c101b,.42);
  const light=luminousWire(glint);
  const rim=final?silver:gold,both=[-1,1],tau=2*Math.PI;
  const [guard,comb,barrel,foot]=fit;
  function set(dst,m,x,pts,d=2,b=.45,r=4){
    const g=rolled(pts,d,b,r);
    if(!x)dst.add(g,m,-d/2,0,0);
    else for(const s of both)dst.add(g.clone(),m,s*x-d/2,0,0);
  }
  function ring(dst,m,x,a,y,r,w,span=tau,start=0,ratio=1,tilt=0){
    const g=new T.TorusGeometry(r,w,6,Math.max(12,Math.ceil(span*7)),span)
      .rotateZ(start).scale(1,ratio,1).rotateY(Math.PI/2).rotateX(tilt);
    for(const s of both)dst.add(g.clone(),m,s*x,y,-a);
  }
  function dial(dst,x,a,y,r){
    for(const s of both)dst.add(new T.CylinderGeometry(r,r*.96,r*.25,32),dark,s*x,y,-a,0,0,s*Math.PI/2);
    ring(dst,gold,x+r*.14,a,y,r*.96,r*.077);
    ring(dst,silver,x+r*.18,a,y,r*.78,r*.033);
    cutStone(dst,gem,x+r*.21,a,y,r*.65,r*.65,r*.33);
    for(let j=0;j<8;j++){
      const t=tau*j/8;
      cutStone(dst,j%2?gold:light,x+r*.21,a+.868*r*Math.cos(t),y+.868*r*Math.sin(t),r*.052,r*.052,r*.06);
    }
  }
  // The raised ribs stop short of the feed lips. The grip medallion on the
  // pistol stays on its frame while the magazine base moves independently.
  const [u,y0,v,y1,d]=foot,D=pistol?6:heavy?15:10;
  const edge=[u-2,y0+3,u+3,y0-D,v-9,y1-D-2,v+4,y1-D*.56,v+2,y1+4];
  set(mag,dark,0,edge,d*2+4,.95,5);
  chase(mag,rim,d+2,[[u,y0+1,.4],[u+6,y0-D*.44,2.2],[v-9,y1-D*.6,2],[v+3,y1+1,.4]],1.6);
  const [ma,my,mr]=pistol?[-8,-19,8.6]:heavy?[151,-35,20]:ak?[156,-57,15]:[116,-49,14];
  const basePart=pistol?body:mag;
  dial(basePart,d+2,ma,my,mr);
  for(const s of both){
    const dx=pistol?5:heavy?51:ak?18:8,dy=pistol?27:heavy?28:44;
    chase(basePart,rim,d+1.3,[[ma+s*mr*.7,my-s*mr*.67,.35],[ma+s*mr*.9+dx*.36*s,my-s*mr*1.4,mr*.18],
      [ma+s*dx,my-s*dy,.24]],1.4);
  }
  if(comb){
    const [a,b,y,w]=comb,L=b-a,H=heavy?29:23;
    set(body,dark,0,[a,y-4,a+9,y+8,a+.4*L,y+H*.56,b-32,y+8,b,y-3,b-30,y-10,a+12,y-17],w*2+2,1.1,12);
    for(const s of [0,1]){
      const offset=s?10:0;
      chase(body,s?gold:rim,w+2,[[a-6,y-33-offset,.3],[a+18,y-2-offset,5],[a+L*.48,y+6-offset,3.5],[b-5,y-5-offset,.3]],3);
    }
    const ornamentX=a+.32*L;
    ring(body,gold,w+2,ornamentX,y-H,16,1.35,4.55,-.63);
    cutStone(body,gem,w+2.3,ornamentX,y-H,7,11,4);
    chase(body,rim,w+2,[[ornamentX-11,y-H-11,.2],[ornamentX+12,y-H-12,2.3],[b-31,y-H+4,3.7],[b+12,y-9,.15]],2);
  }
  // Turned collars are coaxial with the original bore. Expose the barrel
  // between them, using swept ribs rather than a rectangular outer housing.
  if(barrel){
    const [a,b,y,r]=barrel,L=(b-a)*(final?.96:.66),R=r*(heavy?1.38:1.43);
    const band=(m,t,l,r1,r2)=>body.add(new T.CylinderGeometry(r2,r1,l,32),m,0,y,-t-l/2,-Math.PI/2);
    band(dark,a,L,R*.89,R*.72);
    for(const f of [0,.12,.74,.91]){
      const t=a+L*f;
      band(gold,t,4,R,R*1.07);band(rim,t+4,2,R*1.08,R*.98);
      band(ink,t+6,2,R*.97,R*.93);
    }
    for(const s of both)chase(body,rim,R*.87,[[a-4,y,.35],[a+L*.24,y+s*R*.61,3],[a+L*.68,y+s*R*.45,2.5],[a+L,y,.35]],2.1);
    if(heavy){
      for(const [t,r] of [[-92,30],[237,34],[264,35],[282,34]]){
        for(const [i,m] of [gold,ink,rim].entries())
          body.add(new T.TorusGeometry(r,i===0?2.3:1.2,7,48),m,0,175,-t-i*3.7);
      }
      for(let i=0;i<20;i++){
        const t=i*tau/20;
        body.add(new T.CylinderGeometry(1.35,1.35,21,6),i%5?gold:silver,30*Math.cos(t),175+30*Math.sin(t),83,Math.PI/2);
      }
    }
  }else{
    set(body,dark,0,[91,47,122,41,183,51,203,48,194,34,166,28,131,26,106,32],31,.85,7);
    chase(body,rim,16,[[96,43,.12],[116,33,2.3],[157,31,2.6],[190,39,1.3],[203,48,.15]],1.2);
    chase(body,gold,16.7,[[128,39,.1],[160,36,1],[187,42,.18]],.8);
  }
  const [a,b,cy,h,w]=guard,L=b-a;
  const [cx,hy,off,r]=pistol?[42,66,18,13]:heavy?[109,89,37,32]:ak?[81,76,25,25]:[60,78,25,24];
  const C=(m,pts,depth=2,offset=0)=>chase(body,m,off+offset,pts.map(([x,y,z])=>[cx+x*r,hy+y*r,z*r]),depth);
  C(dark,[[-3.25,.16,.02],[-1.55,.34,.45],[0,0,.92],[1.32,.04,.51],[3,.32,.02]],3);
  for(const s of both)C(s>0?rim:gold,[[-3.4,s*.22,.01],[-1.64,s*.53,.087],[0,s*.91,.11],[1.4,s*.52,.09],[3.32,s*.04,.01]],1.6,2.6);
  dial(body,off+3,cx,hy,r);
  // The side banks pivot about their real bearing, perpendicular to the
  // exposed guard. All profiles are described in the local elevation.
  const pivot=new T.Group();pivot.name='crest-drive';group.add(pivot);
  pivot.position.set(0,cy,-(a+.61*L));
  const drive=assembly(pivot);
  let wheel;
  const W=w+3,A=L*.5,H=pistol?15:h*.78;
  const arch=(m,points,x=0,depth=2.5)=>chase(drive,m,W+x,points.map(([u,v,r])=>[u*A,v*H,r*H]),depth);
  for(const s of both){
    const path=[[-1.22,.28*s,.01],[-.76,.73*s,.21],[-.16,.76*s,.17],[.53,.58*s,.12],[.79,.04*s,.01]];
    arch(dark,path,0,3.2);
    arch(rim,path.map(([x,y,w])=>[x,y,w*.45]),2.8,1.6);
  }
  const hub=H*.67;
  // Recessed bearing connects both side banks to the original handguard.
  for(const s of both){
    drive.add(new T.CylinderGeometry(hub*.86,hub*1.13,13,32),ink,s*(W-1),0,0,0,0,-s*Math.PI/2);
    drive.add(new T.CylinderGeometry(hub*.88,hub*.9,3,32),gold,s*(W+4),0,0,0,0,-s*Math.PI/2);
  }
  if(style==='eclipse'){
    // Offset, open crescents expose the dark centre through the split.
    for(const s of both){
      arch(gold,[[-1.15,0,.01],[-.74,.37*s,.1],[-.31,.35*s,.07],[.32,-.08*s,.01]],2);
      arch(light,[[-.99,.05*s,.01],[-.51,.2*s,.032],[-.22,.16*s,.01]],4,1);
    }
    if(ak){
      // Split crescent bridging the squared gas block to the barrel collar.
      set(body,dark,0,[352,78,384,103,402,111,429,101,455,86,431,76,378,68],47,.9,11);
      for(const s of both){
        chase(body,rim,24,[[345,84,.1],[383,88+20*s,4],[413,88+18*s,3],[454,86,.1]],2.8);
        chase(body,gold,25,[[360,86,.2],[396,88+12*s,2],[434,86,.1]],2);
      }
      cutStone(body,gem,26,394,87,14,7,4);
    }
    const count=final?3:1;
    for(let j=0;j<count;j++){
      const R=H*(1.05+j*.53);
      ring(drive,j===0?gold:silver,W+4+j*1.75,-j*H*.62,0,R,1.45+j*.32,4.57,.97,.79,-.3);
      ring(drive,j===0?light:gold,W+5+j*1.75,-j*H*.62,0,R-3.3,.74,3.52,1.27,.79,-.3);
    }
    if(final){
      arch(rim,[[.63,-.39,.02],[.13,.78,.12],[-.57,.96,.09],[-1.24,.61,.01]],6,3);
      arch(gem,[[.62,-.24,.01],[.12,.66,.07],[-.55,.85,.05],[-1.18,.59,.01]],8,2);
    }
  }else if(style==='solar'){
    wheel=new T.Group();pivot.add(wheel);
    const sun=assembly(wheel);
    if(final)for(let j=0;j<18;j++){
      const t=tau*j/18;
      const polar=(angle,r,w)=>[Math.cos(angle)*r,Math.sin(angle)*r,w];
      chase(sun,j%2?gold:rim,W+3,[polar(t,18,1),polar(t+.18,33,4.3),polar(t+.23,j%2?41:48,.4)],3);
    }
    sun.finish();
    for(const [i,R] of (final?[26,38,50]:[25,31]).entries())
      ring(drive,i===1?light:gold,W+5,0,0,R,i===1?1:2.5);
    for(const s of both)arch(rim,[[-1.17,.1*s,.01],[-.78,.48*s,.16],[-.19,.2*s,.09],[.68,.1*s,.01]],4);
  }else if(style==='imperial'){
    // Keep the scrollwork on the side of the slide, below the sight line.
    for(const s of both){
      arch(gold,[[-1.15,0,.01],[-.68,s*.27,.105],[-.29,s*.5,.09],[.24,s*.47,.06],[.71,0,.01]],3.2,1.7);
      if(final)arch(rim,[[-.98,0,.01],[-.63,s*.13,.04],[-.36,s*.26,.06],[-.18,0,.01]],5,1);
    }
  }else if(style==='aurora'){
    const R=H*(final?1.39:1);
    ring(drive,rim,W+5,0,0,R,1.25);
    ring(drive,light,W+6,0,0,R*1.7,.79,tau,0,.31,.34);
    if(final){
      ring(drive,gold,W+7,0,0,R*1.89,1.33,tau,0,.44,-.53);
      for(const s of both)cutStone(drive,gem,W+8,s*R*1.61,-s*R*.83,3,3,2);
    }
  }else{
    for(let i=0;i<5;i++){
      const t=-.95+i*.34;
      arch(gold,[[t+.21,.62,.03],[t+.01,.12,.1],[t+.16,-.14,.081],[t,-.64,.02]],2,2);
    }
    for(const s of both){
      arch(rim,[[-1.13,.38*s,.01],[-.4,.87*s,.14],[.41,.8*s,.1],[.83,.27*s,.01]],4);
      if(final&&!pistol){
        arch(silver,[[-1.22,.18*s,.01],[-.71,1.27*s,.14],[.12,1.19*s,.13],[.8,.36*s,.01]],5);
        arch(light,[[-1.08,.31*s,.01],[-.67,1.12*s,.045],[.25,1.02*s,.04],[.63,.47*s,.01]],6,1);
      }
    }
  }
  if(themed&&style==='thunder'){
    // Follow the checked grip and slide. Leave the bore and sights clear.
    set(body,dark,20,[-37,-61,-29,-12,-17,17,11,24,3,-52,-10,-63],3);
    chase(body,gold,22,[[-32,-56,.1],[-20,3,2.1],[-7,16,2.4],[9,19,.16]],1.5);
    chase(body,silver,22,[[-32,-61,.1],[-8,-56,2.6],[2,-21,1.7],[10,17,.1]],1.7);
    chase(body,light,23,[[1,10,.1],[-19,-22,1.7],[-9,-18,1.3],[-22,-49,.1]],1);
    cutStone(body,gem,23,-13,-19,6,10,3);
    for(const s of both){
      arch(gold,[[-1.05,.03,.1],[-.51,s*.32,.12],[-.55,s*.15,.04],[-.15,s*.53,.05]],5,1.4);
      arch(light,[[-1.04,.03,.01],[-.59,s*.19,.064],[-.63,s*.05,.04],[-.18,s*.34,.01]],6,1);
    }
  }
  dial(drive,W+7,0,0,hub);
  body.finish();drive.finish();mag.finish();
  let polish;
  if(themed){
    const mats=new Set();
    for(const root of [group,badge])root.traverse(o=>{if(o.isMesh)mats.add(o.material)});
    polish=chaseFinish(style==='thunder'?'zeus':'genesis',mats,light,null,view);
  }
  view.body.add(group);view.body.getObjectByName('magazine').add(badge);
  return {group,badge,step(time,stage,fx){
    polish?.(time,stage,fx);
    const clip=view.clip,t=T.MathUtils.clamp(view.seconds/view.duration(clip),0,1);
    const load=clip==='reload'?Math.sin(t*Math.PI):0,draw=clip==='select'?(1-t)**2:0;
    const kick=clip.startsWith('fire')?Math.exp(-view.seconds*19):0;
    const heat=.25*stage,energy=fx*.5;
    if(wheel)wheel.rotation.x=energy*time*.31+.48*load;
    pivot.rotation.x=.11*load-.13*draw+.047*kick;
    pivot.scale.setScalar(1+.035*load+.04*heat*energy);
    gem.emissiveIntensity=.17+energy*(.12+.21*heat+.42*kick+.22*load);
    light.emissiveIntensity=.24+energy*(.17+.12*Math.sin(time*2.1)+.36*heat+.6*kick);
  }};
}
