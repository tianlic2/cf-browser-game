// Presentation velocities, not changes to hitscan damage or weapon balance.
export function enemyRoundProfile(id='ak') {
  const key=id.replace(/^cfv_/,'');
  const speed=/m4|scar|aug|famas/.test(key)?880:/barrett|m200|awp|awm|scout|hbr7/.test(key)?820:
    /deagle|pistol|usp|elite|m1911/.test(key)?330:715;
  return {speed,segment:speed*.0045,radius:.004,nearRadius:2.5};
}
export function closestBulletPass(start,end,listener,speed=715) {
  const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z,lengthSq=dx*dx+dy*dy+dz*dz;
  if(!(lengthSq>=1)||!(speed>0)||!Number.isFinite(speed))return null;
  const u=((listener.x-start.x)*dx+(listener.y-start.y)*dy+(listener.z-start.z)*dz)/lengthSq;
  // Endpoints are impacts, not a completed flypast. Never extend through cover.
  if(u<=0||u>=1)return null;
  const x=start.x+dx*u,y=start.y+dy*u,z=start.z+dz*u;
  const distance=Math.hypot(listener.x-x,listener.y-y,listener.z-z),length=Math.sqrt(lengthSq),along=length*u;
  if(distance<.12||distance>2.5||along<1)return null;
  const pass={x,y,z,distance,along,speed,delay:along/speed+distance/343,
    dx:dx/length,dy:dy/length,dz:dz/length,before:Math.min(4,along),after:Math.min(8,length-along),
    supersonic:speed>343,shock:null};
  // First arrival minimizes flight time plus sound propagation time. The
  // pressure front comes from slightly upstream, the wake from the crossing.
  if(pass.supersonic){
    const lead=distance/Math.sqrt((speed/343)**2-1);
    if(lead<along){
      const path=Math.hypot(distance,lead);
      pass.shock={x:x-pass.dx*lead,y:y-pass.dy*lead,z:z-pass.dz*lead,
        distance:path,delay:(along-lead)/speed+path/343};
    }
  }
  return pass;
}

// Use a sample from *inside* this frame's travel interval. A close incoming
// round can otherwise be entirely behind the eye by the next render. Take
// its last readable approach, never bend the line or change time of impact.
export function enemyExposure(tracer, camera, previous, travel) {
  const {start,dir,distance}=tracer;
  const contact=previous<distance && travel>=distance;
  if(previous>=distance || travel<=previous)return travel;
  if(!camera)return contact?distance:travel;
  const eye=camera.position,back=camera.matrixWorld.elements;
  // A side-on or receding round should still reach a visible wall on time.
  if(dir.x*back[8]+dir.y*back[9]+dir.z*back[10]<.6)return contact?distance:travel;
  const x=eye.x-start.x,y=eye.y-start.y,z=eye.z-start.z;
  const along=x*dir.x+y*dir.y+z*dir.z;
  const offsetSq=Math.max(0,x*x+y*y+z*z-along*along);
  if(offsetSq<12.25 && along>previous && along<=distance+.1){
    const approach=along-Math.max(.94,Math.sqrt(offsetSq)*1.52);
    if(previous<approach && approach<travel)return approach;
  }
  // If a frame jumped across a solid surface, show the tip meeting it once.
  return contact?distance:travel;
}
