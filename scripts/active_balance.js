// Reduced-coordinate active body. Angles/displacements are relative to
// the animated joints. Only a live impulse wakes the coupled drives.
const clamp=(x,m)=>Math.max(-m,Math.min(m,x));
const pitch=0,roll=1,twist=2,nod=3,tip=4,knee=5,hipX=6,hipZ=7,wrist=8,stock=9;
const frequency=[24,23,22,31,30,19,18,18,27,25];
const limits=[.23,.235,.29,.34,.31,.16,.093,.092,.27,.225];
const step=1/120;
export class ActiveBalance {
  constructor(){
    this.q=new Float32Array(10);this.v=new Float32Array(10);
    this.reset();
  }
  reset(){
    this.q.fill(0);this.v.fill(0);this.ticks=this.carry=0;
    this.stepX=this.stepZ=this.instability=0;
  }
  strike(h,lever,yaw){
    const leg=h.leg,head=h.head,g=h.gain*(h.axe?.32:1);
    const side=clamp(lever,1),arm=leg||head?0:Math.abs(side);
    const v=this.v,x=h.x*g,z=h.z*g;
    // Moment arm about the spine, plus direct impulses at the neck and knee.
    const torso=leg?1.6:head?5.3:7.8;
    v[pitch]+=z*torso-g*h.y*2;
    v[roll]-=x*torso;
    v[twist]+=g*h.torque*(leg?3:10.3);
    v[nod]+=z*(head?18:leg?.9:4.5);
    v[tip]-=x*(head?17:leg?.6:4.5);
    v[knee]+=g*(leg?5.9:1.13);
    v[hipX]+=x*(leg?2.9:1.35);
    v[hipZ]+=z*(leg?2.6:1.14);
    v[wrist]+=g*(side*arm*8-2.1*h.x);
    v[stock]+=g*(arm*6.7+(leg?2:.65));
    const drive=h.axe?1.86:h.gain*(leg?1.32:head?1.15:.78);
    this.instability=Math.min(1,this.instability+drive*.57);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    this.stepX=clamp(this.stepX+drive*(h.x*c+h.z*s),2.45);
    this.stepZ=clamp(this.stepZ+drive*(h.z*c-h.x*s),2.45);
    this.ticks=49;
  }
  advance(dt){
    if(!this.ticks||!dt)return;
    if(dt+this.carry+1e-8>=this.ticks*step){this.reset();return}
    this.carry+=dt;
    const q=this.q,v=this.v;
    for(let n=0;n<12&&this.carry+1e-9>=step;n++){
      this.carry-=step;
      if(!--this.ticks){this.reset();break}
      // Transfer angular momentum across the neck and weapon grip.
      const a=step*(95*(q[pitch]-q[nod])+5*(v[pitch]-v[nod]));
      const b=step*(95*(q[roll]-q[tip])+5*(v[roll]-v[tip]));
      const d=step*(131*(q[twist]-q[wrist])+4*(v[twist]-v[wrist]));
      v[nod]+=a;v[pitch]-=.18*a;v[tip]+=b;v[roll]-=.18*b;v[wrist]+=d;v[twist]-=.23*d;
      for(let j=0;j<10;j++){
        const w=frequency[j];
        v[j]-=step*w*(w*q[j]+(j===knee?1.64:1.24)*v[j]);
        const pos=q[j]+step*v[j];
        q[j]=clamp(pos,limits[j]);
        if(Math.abs(pos)>limits[j]||(j===knee&&pos<0)){v[j]*=-.08;if(j===knee&&pos<0)q[j]=0}
      }
      this.stepX*=.937;this.stepZ*=.937;this.instability*=.953;
    }
    if(this.carry>=step)this.carry%=step;
  }
  // The passive solver starts from the rendered pose and remaining motion.
  transfer(rag,yaw){
    if(!this.ticks)return;
    const c=Math.cos(yaw),s=Math.sin(yaw),v=this.v;
    for(const body of rag.parts){
      const h=clamp(body.p.y-rag.hips.p.y,.7);
      const localX=v[hipX]-h*v[roll],localZ=v[hipZ]+h*v[pitch];
      body.vel.x+=clamp(this.stepX+.35*(localX*c+localZ*s),1);
      body.vel.z+=clamp(this.stepZ+.35*(localZ*c-localX*s),1);
      body.vel.y-=clamp(v[knee]*.32,.6);
      body.spin.y+=clamp(v[twist]*.4,1.7);
    }
  }
}

// Work only on the resolved segment, never on an imagined continuation
// behind cover. The short lateral check rejects shots across a thin wall.
export function suppressAlong(actors,start,end,power,clear,skip,impacts){
  const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
  const len2=dx*dx+dy*dy+dz*dz;
  if(len2<.04)return;
  candidates: for(const e of actors){
    if(e.dead||e===skip||e.passLock>0)continue;
    const p=e.group.position,y=p.y+(e.crouching?1.03:1.42);
    const u=((p.x-start.x)*dx+(y-start.y)*dy+(p.z-start.z)*dz)/len2;
    if(u<=0||u>=1)continue;
    const x=start.x+u*dx,z=start.z+u*dz,h=start.y+u*dy;
    const r2=(x-p.x)**2+(h-y)**2+(z-p.z)**2;
    if(r2>2.25)continue;
    // A through-hit is still a direct impact, never a second near miss.
    if(impacts)for(const hit of impacts)if(hit.object.userData.enemy===e)continue candidates;
    if(!clear(x,h,z,p.x,y,p.z))continue;
    e.pressurize(power*(1-.53*Math.sqrt(r2)),x-p.x,z-p.z);
  }
}
